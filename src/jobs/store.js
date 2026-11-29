"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const config = require("../config");
const { globalThrottle } = require("./globalThrottle");
const { persistence: defaultPersistence } = require("./persistence");
const { selectedFormats } = require("./formats");

/**
 * In-memory job registry. Suitable for a single server instance
 * (Render/Railway/Fly web service). Swap for Redis if scaling to
 * multiple instances.
 */
class JobStore {
  constructor({ persistence = defaultPersistence, restore = true, persist = true, dataDir } = {}) {
    this.jobs = new Map();
    this.listeners = new Map();
    this.persistence = persistence;
    this.persist = persist;
    this.dataDir = dataDir || persistence.dataDir || config.DATA_DIR;
    this._ticker = setInterval(() => this._sweep(), 60_000);
    this._ticker.unref?.();
    if (restore) this.restore();
  }

  restore() {
    for (const saved of this.persistence.loadJobs()) {
      if (saved.status === "running" || saved.status === "queued") {
        saved.status = "failed";
        saved.phase = "interrupted";
        saved.error = "Interrupted by restart; resume available.";
        saved.finishedAt = Date.now();
        saved.resumable = true;
      }
      saved.userPaused = false;
      saved.downloadPaused = false;
      saved.activeDownloads = 0;
      saved.pauseWaiters = [];
      this.jobs.set(saved.id, saved);
      this.persistence.saveJob(saved);
    }
  }

  _persist(job) {
    if (this.persist) this.persistence.saveJob(job);
  }

  create(initial = {}) {
    const createdAt = Date.now();
    const job = {
      id: crypto.randomBytes(8).toString("hex"),
      url: null,
      slug: null,
      title: null,
      coverUrl: null,
      coverPath: null,
      uploadedCoverPath: null,
      coverDimensions: null,
      kind: "asura",
      medium: null,
      chapterUrls: null,
      chapterMeta: [],
      firstChapterUrl: null,
      prologueUrl: null,
      hasPrologue: false,
      status: "queued", // queued | running | complete | failed
      phase: "discovering",
      resumable: false,
      seriesKey: null,
      settings: null,
      speed: null,
      startChapter: null,
      endChapter: null,
      partialPaths: [],
      tempCleaned: false,
      activeDownloads: 0,
      downloadPaused: false,
      userPaused: false,
      pauseWaiters: [],
      logSeq: 0,
      currentChapter: null,
      totalChapters: null,
      firstChapter: null,
      lastChapter: null,
      currentPage: 0,
      skipped: 0,
      locked: 0,
      pages: 0,
      log: [],
      chapters: {},
      tmpDir: null,
      error: null,
      pdfPath: null,
      cbzPath: null,
      artifacts: { pdf: null, cbz: null },
      validation: { status: "not-built", reasons: [], checkedAt: null },
      warnings: [],
      providers: [],
      sourceUrls: [],
      settingsSnapshot: null,
      pdfPageCount: 0,
      cbzEntryCount: 0,
      imageCount: 0,
      chaptersInExport: 0,
      createdAt,
      finishedAt: null,
      ...initial,
    };
    job.log = (job.log || []).map((entry) => {
      if (entry && typeof entry.message === "string") {
        job.logSeq = Math.max(job.logSeq, Number(entry.id) || 0);
        return entry;
      }
      return { id: ++job.logSeq, at: createdAt, message: String(entry) };
    });
    this.jobs.set(job.id, job);
    this._persist(job);
    return job;
  }

  get(id) {
    return this.jobs.get(id) || null;
  }

  snapshot(id) {
    const j = this.get(id);
    if (!j) return null;
    const completed = getCompletedChapterCount(j);
    const runningExportable =
      j.status === "running" && !j.tempCleaned && completed > 0;
    const downloads = {};
    const invalidOutput = j.validation?.status === "invalid";
    if (j.status === "complete") {
      if (j.pdfPath && !invalidOutput) downloads.pdf = `/api/jobs/${j.id}/download?format=pdf`;
      if (artifactPath(j, "cbz") && !invalidOutput) downloads.cbz = `/api/jobs/${j.id}/download?format=cbz`;
    } else if (runningExportable) {
      for (const format of selectedFormats(j)) {
        downloads[format] = `/api/jobs/${j.id}/download?format=${format}`;
      }
    }
    const chapterData = Object.values(j.chapters || {});
    const chapterUrls = normalizeChapterUrlMap(j.chapterUrls);
    const chapterParts = normalizeChapterPartsMap(j.chapterParts);
    const urlForChapter = (number) => {
      if (chapterUrls[String(number)]) return chapterUrls[String(number)];
      for (const [key, meta] of Object.entries(j.chapterMeta || {})) {
        if (Number(meta?.number) === number && chapterUrls[key]) return chapterUrls[key];
      }
      return null;
    };
    const partsForChapter = (number) => {
      if (chapterParts[String(number)]) return chapterParts[String(number)];
      for (const [key, meta] of Object.entries(j.chapterMeta || {})) {
        if (Number(meta?.number) === number && chapterParts[key]) return chapterParts[key];
      }
      return null;
    };
    const providerNames = uniqueStrings([
      ...(j.providers || []).map((p) => p.name || p.provider || p),
      ...chapterData.map((data) => data.provider),
    ]);
    const providerIds = uniqueStrings([
      ...(j.providers || []).map((p) => p.id || p.providerId),
      ...chapterData.flatMap((data) => data.providerIds || (data.providerId ? [data.providerId] : [])),
    ]);
    return {
      id: j.id,
      url: j.url || null,
      status: j.status,
      phase: j.phase,
      resumable: Boolean(j.resumable && getResumableKeys(j).length > 0),
      seriesKey: j.seriesKey || null,
      paused: Boolean(j.userPaused || j.downloadPaused),
      userPaused: Boolean(j.userPaused),
      downloadPaused: Boolean(j.downloadPaused),
      tempCleaned: Boolean(j.tempCleaned),
      settings: j.settings,
      speed: j.speed || null,
      throttle: globalThrottle.snapshot(),
      title: j.title,
      slug: j.slug,
      kind: j.kind,
      medium: j.medium,
      startChapter: j.startChapter,
      endChapter: j.endChapter,
      currentChapter: j.currentChapter,
      totalChapters: j.totalChapters,
      firstChapter: j.firstChapter,
      lastChapter: j.lastChapter,
      hasPrologue: j.hasPrologue,
      currentPage: j.currentPage,
      pages: j.pages,
      skipped: j.skipped,
      locked: j.locked,
      completedChapters: completed,
      retryable: getRetryable(j),
      chapterUrls,
      chapterParts,
      chapters: Object.entries(j.chapters)
        .map(([ch, data]) => ({
          chapter: Number(ch),
          ...data,
          url: urlForChapter(Number(ch)),
          sourceParts: partsForChapter(Number(ch)),
          sourcePartCount: partsForChapter(Number(ch))?.length || 0,
        }))
        .sort((a, b) => a.chapter - b.chapter),
      log: j.log.slice(-100),
      lastLogId: j.logSeq,
      error: j.error,
      createdAt: j.createdAt,
      finishedAt: j.finishedAt,
      downloads,
      downloadUrl: downloads.pdf ? `/api/jobs/${j.id}/download` : null,
      artifacts: j.artifacts || { pdf: null, cbz: null },
      validation: j.validation || { status: "not-built", reasons: [], checkedAt: null },
      warnings: j.warnings || [],
      providers: providerNames,
      providerIds,
      sourceUrls: j.sourceUrls?.length ? j.sourceUrls : sourceUrlsFromJob(j),
      settingsSnapshot: j.settingsSnapshot || j.settings || null,
      pdfPageCount: j.pdfPageCount || 0,
      cbzEntryCount: j.cbzEntryCount || 0,
      imageCount: j.imageCount || 0,
      chaptersInExport: j.chaptersInExport || completed,
      partialDownload: runningExportable,
    };
  }

  pushLog(job, message) {
    if (job.log.length > 1000) job.log.shift();
    const entry = { id: ++job.logSeq, at: Date.now(), message: String(message) };
    job.log.push(entry);
    this._emit(job);
  }

  setPhase(job, phase) {
    if (job.phase === phase) return;
    job.phase = phase;
    this._persist(job);
    this._emit(job, true);
  }

  markQueued(job) {
    job.status = "queued";
    job.phase = "queued";
    this._persist(job);
    this._emit(job, true);
  }

  subscribe(jobId, listener) {
    if (!this.listeners.has(jobId)) this.listeners.set(jobId, new Set());
    this.listeners.get(jobId).add(listener);
    return () => {
      const listeners = this.listeners.get(jobId);
      if (!listeners) return;
      listeners.delete(listener);
      if (listeners.size === 0) this.listeners.delete(jobId);
    };
  }

  _emit(job, force = false) {
    const listeners = this.listeners.get(job.id);
    if (!listeners || listeners.size === 0) return;
    const now = Date.now();
    if (!force && now - (job._lastEmitAt || 0) < 120) return;
    job._lastEmitAt = now;
    const snapshot = this.snapshot(job.id);
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch {}
    }
  }

  beginDownload(job) {
    job.activeDownloads = (Number(job.activeDownloads) || 0) + 1;
  }

  endDownload(job) {
    job.activeDownloads = Math.max(0, (Number(job.activeDownloads) || 0) - 1);
  }

  setDownloadPause(job, paused) {
    job.downloadPaused = Boolean(paused);
    if (!job.downloadPaused && !job.userPaused) this._wakeWaiters(job);
    this._persist(job);
    this._emit(job, true);
  }

  setUserPause(job, paused) {
    job.userPaused = Boolean(paused);
    if (!job.userPaused && !job.downloadPaused) this._wakeWaiters(job);
    this._persist(job);
    this._emit(job, true);
  }

  _wakeWaiters(job) {
    const waiters = job.pauseWaiters.splice(0);
    for (const resolve of waiters) resolve();
  }

  waitForResume(job) {
    if (!job.downloadPaused && !job.userPaused) return Promise.resolve();
    return new Promise((resolve) => {
      (job.pauseWaiters ||= []).push(resolve);
    });
  }

  setChapter(job, ch, patch) {
    if (!job.chapters[ch]) {
      job.chapters[ch] = { status: "pending", pagesDone: 0, pagesTotal: 0, reason: null };
    }
    Object.assign(job.chapters[ch], patch);
    this._persist(job);
    this._emit(job);
  }

  /// Chapters that are safe to retry.
  findRetryable(job, chapterKeys = null) {
    return getRetryable(job, chapterKeys);
  }

  finish(
    job,
    status,
    {
      error,
      pdfPath,
      cbzPath,
      resumable = false,
      artifacts,
      validation,
      warnings,
      settingsSnapshot,
      pdfPageCount,
      cbzEntryCount,
      imageCount,
      chaptersInExport,
    } = {},
  ) {
    job.status = status;
    job.error = error || null;
    if (pdfPath) job.pdfPath = pdfPath;
    if (cbzPath) job.cbzPath = cbzPath;
    if (artifacts) job.artifacts = artifacts;
    if (validation) job.validation = validation;
    if (warnings) job.warnings = warnings;
    if (settingsSnapshot) job.settingsSnapshot = settingsSnapshot;
    if (Number.isFinite(pdfPageCount)) job.pdfPageCount = pdfPageCount;
    if (Number.isFinite(cbzEntryCount)) job.cbzEntryCount = cbzEntryCount;
    if (Number.isFinite(imageCount)) job.imageCount = imageCount;
    if (Number.isFinite(chaptersInExport)) job.chaptersInExport = chaptersInExport;
    job.resumable = Boolean(resumable && status === "failed");
    job.finishedAt = Date.now();
    this._persist(job);
    this._emit(job, true);
  }

  _sweep() {
    const now = Date.now();
    for (const job of this.jobs.values()) {
      const done = job.status === "complete" || job.status === "failed";
      if (done && !job.activeDownloads && now - job.finishedAt > config.JOB_TTL_MS) {
        removeJobArtifacts(job);
        if (job.uploadedCoverPath) this.persistence.deleteCoverUpload(job.uploadedCoverPath);
        this.persistence.deleteJob(job.id);
        this.jobs.delete(job.id);
      }
      // Abandoned queued/running jobs (e.g. crashed process mid-run)
      if (!done && now - job.createdAt > config.JOB_TTL_MS * 2) {
        job.status = "failed";
        job.phase = "interrupted";
        job.error = "Interrupted before completion; resume available.";
        job.finishedAt = now;
        job.resumable = true;
        this._persist(job);
      }
    }
    cleanupTransientFiles({ jobs: this.jobs.values(), dataDir: this.dataDir });
  }
}

module.exports = {
  JobStore,
  removeJobArtifacts,
  clearJobTempFiles,
  cleanupTransientFiles,
  artifactPath,
};

function getCompletedChapterCount(job) {
  return Object.values(job.chapters || {}).filter((data) => data.status === "done").length;
}

function artifactPath(job, format) {
  const wanted = format === "cbz" ? "cbz" : "pdf";
  const primary = wanted === "cbz" ? job.cbzPath : job.pdfPath;
  if (primary && fs.existsSync(primary)) return primary;
  for (const candidate of [job.pdfPath, job.cbzPath].filter(Boolean)) {
    const inferred = candidate.replace(/\.(pdf|cbz)$/i, `.${wanted}`);
    if (inferred === candidate || !fs.existsSync(inferred)) continue;
    if (wanted === "cbz") job.cbzPath = inferred;
    else job.pdfPath = inferred;
    return inferred;
  }
  return primary || null;
}

function removeJobArtifacts(job) {
  if (job.tmpDir) {
    try {
      fs.rmSync(job.tmpDir, { recursive: true, force: true });
    } catch {}
  }
  for (const partialPath of job.partialPaths || []) {
    try {
      fs.rmSync(partialPath, { force: true });
    } catch {}
  }
  const artifacts = [job.pdfPath, job.cbzPath];
  if (job.pdfPath && !job.cbzPath) {
    artifacts.push(job.pdfPath.replace(/\.pdf$/i, ".cbz"));
  }
  for (const artifact of artifacts) {
    if (!artifact) continue;
    try {
      fs.rmSync(artifact, { force: true });
    } catch {}
  }
}

function clearJobTempFiles(job) {
  if (!job.tmpDir || !fs.existsSync(job.tmpDir)) return;
  const artifacts = [job.pdfPath, job.cbzPath];
  if (job.pdfPath && !job.cbzPath) {
    artifacts.push(job.pdfPath.replace(/\.pdf$/i, ".cbz"));
  }
  const keep = new Set(artifacts.filter(Boolean).map((artifact) => path.resolve(artifact)));
  for (const entry of fs.readdirSync(job.tmpDir)) {
    const fullPath = path.join(job.tmpDir, entry);
    if (keep.has(path.resolve(fullPath))) continue;
    try {
      fs.rmSync(fullPath, { recursive: true, force: true });
    } catch {}
  }
  job.partialPaths = [];
  job.tempCleaned = true;
}

function collectTmpFiles(dir, found = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTmpFiles(fullPath, found);
    else if (entry.isFile() && entry.name.endsWith(".tmp")) found.push(fullPath);
  }
  return found;
}

function removePathForCleanup(target, result, key) {
  try {
    let stat = null;
    try {
      stat = fs.lstatSync(target);
    } catch {}
    fs.rmSync(target, { recursive: true, force: true });
    result[key] += 1;
    if (stat && stat.isFile()) result.bytes += stat.size;
  } catch {}
}

function cleanupTransientFiles({ jobs = [], dataDir = config.DATA_DIR, aggressive = false, now = Date.now() } = {}) {
  const result = { tmpFiles: 0, partialFiles: 0, jobTempEntries: 0, orphanDirs: 0, bytes: 0 };
  const jobList = [...jobs];
  const jobsDir = path.join(dataDir, "jobs");
  const uploadsDir = path.join(dataDir, "uploads");

  for (const dir of [dataDir, jobsDir, uploadsDir]) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isDirectory() || !entry.name.endsWith(".tmp")) continue;
      const fullPath = path.join(dir, entry.name);
      if (!aggressive) {
        try {
          if (now - fs.statSync(fullPath).mtimeMs < 60_000) continue;
        } catch {
          continue;
        }
      }
      removePathForCleanup(fullPath, result, "tmpFiles");
    }
  }

  for (const job of jobList) {
    for (const partialPath of job.partialPaths || []) {
      if (partialPath) removePathForCleanup(partialPath, result, "partialFiles");
    }
    const done = job.status === "complete" || job.status === "failed";
    if (!job.tmpDir || !fs.existsSync(job.tmpDir)) continue;
    if (!done || job.activeDownloads > 0) {
      if (aggressive) {
        for (const tempFile of collectTmpFiles(job.tmpDir)) {
          removePathForCleanup(tempFile, result, "tmpFiles");
        }
      }
      continue;
    }
    const before = fs.readdirSync(job.tmpDir).length;
    clearJobTempFiles(job);
    const after = fs.existsSync(job.tmpDir) ? fs.readdirSync(job.tmpDir).length : 0;
    result.jobTempEntries += Math.max(0, before - after);
  }

  const referenced = new Set(jobList.map((job) => job.tmpDir).filter(Boolean).map((dir) => path.resolve(dir)));
  let dirEntries = [];
  try {
    dirEntries = fs.readdirSync(jobsDir, { withFileTypes: true });
  } catch {}
  for (const entry of dirEntries) {
    if (!entry.isDirectory()) continue;
    const fullPath = path.join(jobsDir, entry.name);
    if (referenced.has(path.resolve(fullPath))) continue;
    removePathForCleanup(fullPath, result, "orphanDirs");
  }

  return result;
}

function getResumableKeys(job) {
  return Object.entries(job.chapters || {})
    .filter(([, data]) => data.status !== "done" && !/locked\/premium/.test(data.reason || ""))
    .map(([key]) => Number(key))
    .sort((a, b) => a - b);
}

function getRetryable(job, chapterKeys = null) {
  const allowed = chapterKeys && new Set(chapterKeys.map(Number));
  return Object.entries(job.chapters || {})
    .filter(([, d]) => d.status === "skipped")
    .filter(([ch]) => !allowed || allowed.has(Number(ch)))
    .map(([ch]) => Number(ch))
    .sort((a, b) => a - b);
}

function uniqueStrings(values) {
  return [...new Set(values.filter(Boolean).map(String))];
}

function normalizeChapterUrlMap(value) {
  const urls = {};
  if (Array.isArray(value)) {
    value.forEach((url, index) => {
      if (typeof url === "string" && url.trim()) urls[String(index)] = url;
    });
  } else if (value && typeof value === "object") {
    for (const [key, url] of Object.entries(value)) {
      if (typeof url === "string" && url.trim()) urls[String(key)] = url;
    }
  }
  return urls;
}

function normalizeChapterPartsMap(value) {
  const parts = {};
  if (!value || typeof value !== "object") return parts;
  for (const [key, urls] of Object.entries(value)) {
    if (!Array.isArray(urls)) continue;
    const cleaned = urls.filter((url) => typeof url === "string" && url.trim());
    if (cleaned.length > 0) parts[String(key)] = cleaned;
  }
  return parts;
}

function sourceUrlsFromJob(job) {
  const urls = [];
  if (job.url) urls.push(job.url);
  if (job.prologueUrl) urls.push(job.prologueUrl);
  for (const url of Object.values(job.chapterUrls || {})) urls.push(url);
  for (const parts of Object.values(job.chapterParts || {})) {
    for (const url of parts || []) urls.push(url);
  }
  return uniqueStrings(urls);
}
