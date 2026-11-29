"use strict";

const fs = require("fs");
const path = require("path");
const express = require("express");
const sharp = require("sharp");
const config = require("../config");
const { parseInputUrl } = require("../scraper/parse");
const { normalizeCoverUrl } = require("../scraper/cover");
const generic = require("../scraper/generic");
const asura = require("../scraper/asura");
const atsu = require("../scraper/atsu");
const { discoveryStore } = require("../jobs/discoveryStore");
const { runJob, buildPdf, buildCbz } = require("../jobs/runner");
const { selectedFormats } = require("../jobs/formats");
const { providerReliability } = require("../jobs/providerReliability");
const { validateArtifact, validationReasons } = require("../jobs/artifactValidation");
const {
  normalizeChapterRange,
  logicalChapterNumber,
  inChapterRange,
} = require("../chapterRange");
const { normalizeSpeedSettings } = require("../jobs/speedController");
const { normalizeProfile } = require("../jobs/globalThrottle");
const {
  debugLog,
  getDebugLog,
  debugPdfDownloaded,
  debugCbzDownloaded,
  subscribe: subscribeDebug,
} = require("../debug");
const { sanitizeFilename } = require("../util");
const { clearJobTempFiles, artifactPath } = require("../jobs/store");
const { persistence } = require("../jobs/persistence");

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function openArtifact(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, "r");
  } catch (err) {
    return { error: err };
  }
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      fs.closeSync(fd);
      const error = new Error("Artifact is not a regular file.");
      error.code = "ENOENT";
      return { error };
    }
    return { fd, stat };
  } catch (err) {
    try {
      fs.closeSync(fd);
    } catch {}
    return { error: err };
  }
}

function streamArtifact(res, filePath, filename, format, fd, stat, done) {
  const stream = fs.createReadStream(filePath, { fd, autoClose: true });
  let settled = false;
  const finish = (err) => {
    if (settled) return;
    settled = true;
    if (err && !stream.destroyed) stream.destroy();
    done(err || null);
  };
  res.status(200);
  res.attachment(filename);
  res.type(format === "cbz" ? "application/zip" : "application/pdf");
  res.setHeader("Content-Length", stat.size);
  stream.on("error", finish);
  res.on("error", finish);
  res.on("finish", () => finish(null));
  res.on("close", () => {
    if (!res.writableFinished) finish(new Error("Download connection closed early."));
  });
  stream.pipe(res);
}

function normalizeBoolean(value, fallback) {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0") return false;
  }
  return fallback;
}

const EXPORT_FORMATS = ["pdf", "cbz", "both"];
const IMAGE_RESOLUTION_STEPS = [1, 1.25, 1.5, 1.75, 2];

function normalizeExportFormat(value) {
  const format = typeof value === "string" ? value.trim().toLowerCase() : "";
  return EXPORT_FORMATS.includes(format) ? format : "pdf";
}

function normalizeImageResolutionScale(value) {
  const scale = typeof value === "string" ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(scale)) return 1;
  return IMAGE_RESOLUTION_STEPS.reduce(
    (best, step) => (Math.abs(step - scale) < Math.abs(best - scale) ? step : best),
    1,
  );
}

function requestOptions(body) {
  return {
    range: normalizeChapterRange(body),
    settings: {
      ...normalizeSpeedSettings(body.settings || {}),
      globalThrottleProfile: normalizeProfile(body.settings?.globalThrottleProfile),
      chapterHyperlinks: normalizeBoolean(body.settings?.chapterHyperlinks, true),
      exportFormat: normalizeExportFormat(body.settings?.exportFormat),
      imageResolutionScale: normalizeImageResolutionScale(body.settings?.imageResolutionScale),
    },
  };
}

function publicChapterOption(option) {
  return {
    providerId: option.providerId,
    providerName: option.providerName,
    chapterId: option.chapterId,
    number: option.number,
    sourceNumber: option.sourceNumber ?? option.number,
    title: option.title,
    pageCount: option.pageCount,
    url: option.url,
  };
}

function normalizeHttpUrl(value, label) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function normalizeChapterKeys(value, { allowPrologue = false } = {}) {
  if (value == null) return null;
  if (!Array.isArray(value)) throw new Error("Chapter keys must be a list.");
  const keys = new Set();
  const minimum = allowPrologue ? 0 : 1;
  for (const entry of value) {
    const number = logicalChapterNumber(entry);
    if (number !== null && number >= minimum) keys.add(number);
  }
  return keys.size > 0 ? [...keys].sort((a, b) => a - b) : null;
}

function normalizeRetryChapterUrlOverrides(value, allowedKeys = null) {
  if (value == null) return {};
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Chapter URL overrides must be an object.");
  }
  const allowed = allowedKeys ? new Set(allowedKeys.map(Number)) : null;
  const overrides = {};
  for (const [key, rawUrl] of Object.entries(value)) {
    const number = Number(key);
    if (!Number.isInteger(number) || number < 0) {
      throw new Error(`Invalid chapter key "${key}".`);
    }
    if (allowed && !allowed.has(number)) {
      throw new Error(`Chapter ${number} is not selected for retry.`);
    }
    const url = normalizeHttpUrl(rawUrl, `Chapter ${number}`);
    if (!url) throw new Error(`Invalid custom chapter URL for chapter ${number}.`);
    overrides[String(number)] = url;
  }
  return overrides;
}

function chapterSpecKeyForNumber(job, number) {
  for (const [key, meta] of Object.entries(job.chapterMeta || {})) {
    if (Number(meta?.number) === number) return key;
  }
  if (Object.prototype.hasOwnProperty.call(job.chapterUrls || {}, String(number))) {
    return String(number);
  }
  if (Array.isArray(job.chapterUrls) && Number.isInteger(number) && job.chapterUrls[number]) {
    return String(number);
  }
  return null;
}

function applyRetryChapterUrlOverrides(job, overrides = {}) {
  for (const [key, url] of Object.entries(overrides)) {
    const number = Number(key);
    const specKey = chapterSpecKeyForNumber(job, number) ?? String(number);
    if (Array.isArray(job.chapterUrls)) {
      const index = Number(specKey);
      if (Number.isInteger(index) && index >= 0) job.chapterUrls[index] = url;
    } else {
      if (!job.chapterUrls || typeof job.chapterUrls !== "object") job.chapterUrls = {};
      job.chapterUrls[specKey] = url;
    }
    const meta = job.chapterMeta?.[specKey];
    if (meta) meta.url = url;
    if (number === 0) job.prologueUrl = url;
    if (job.chapterParts) delete job.chapterParts[specKey];
    if (job.chapters?.[key]) job.chapters[key].url = url;
  }
}

function filterJobSpec(spec, keys) {
  if (!keys) return spec;
  const wanted = new Set(keys);
  const chapterUrls = {};
  const chapterMeta = {};
  const chapterParts = {};
  for (const [index, url] of Object.entries(spec.chapterUrls || {})) {
    const number = logicalChapterNumber(spec.chapterMeta?.[index]?.number ?? index);
    if (number === null || !wanted.has(number)) continue;
    chapterUrls[number] = url;
    if (spec.chapterMeta?.[index]) chapterMeta[number] = spec.chapterMeta[index];
    if (spec.chapterParts?.[index]) chapterParts[number] = spec.chapterParts[index];
  }
  return { ...spec, chapterUrls, chapterMeta, chapterParts };
}

function parseCoverDataUrl(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/^data:image\/(?:jpe?g|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const buffer = Buffer.from(match[1].replace(/\s/g, ""), "base64");
  if (buffer.length === 0 || buffer.length > config.COVER_UPLOAD_MAX_BYTES) return null;
  return buffer;
}

function chapterPreviewLabel(number) {
  const n = Number(number);
  if (n === 0) return "Prologue";
  return Number.isFinite(n) ? `Chapter ${n}` : "Chapter";
}

function includePreviewGroup(group, range) {
  const number = Number(group?.number);
  if (!Number.isFinite(number) || number < 0) return false;
  if (number === 0) return range.startChapter === null || range.startChapter === 0;
  return inChapterRange(number, range, { logical: true });
}

function syntheticOption(kind, number, url) {
  return {
    providerId: kind,
    providerName: kind === "asura" ? "Asura Scans" : "Direct",
    chapterId: null,
    number,
    sourceNumber: number,
    title: null,
    pageCount: null,
    url,
  };
}

function simplePreview(key, number, url, label) {
  return {
    key,
    number,
    label: label || chapterPreviewLabel(number),
    url,
    combined: false,
    parts: null,
    options: [syntheticOption("generic", number, url)],
  };
}

function makeAtasuPreview(discovery) {
  const groups = atsu.logicalChapters(discovery.chapters || []);
  return groups.map((group) => {
    const parts = group.combined
      ? group.parts.map((part) => ({
          ...part,
          key: `${group.number}:${part.number}`,
          label: chapterPreviewLabel(part.number),
          url: part.options?.[0]?.url || null,
          options: (part.options || []).map(publicChapterOption),
        }))
      : null;
    return {
      ...group,
      key: String(group.number),
      label: group.combined ? chapterPreviewLabel(group.number) : chapterPreviewLabel(group.number),
      url: group.options?.[0]?.url || parts?.[0]?.url || null,
      parts,
      options: (group.options || []).map(publicChapterOption),
    };
  });
}

function makeGenericPreview(discovery) {
  return (discovery.chapters || []).map((chapter, index) => {
    const number = Number.isFinite(chapter.num) ? chapter.num : null;
    return simplePreview(
      number === null ? `chapter:${index}` : String(number),
      number,
      chapter.url,
      number === null ? `Chapter ${index + 1}` : chapterPreviewLabel(number),
    );
  });
}

function makeAsuraPreview(discovery, parsed) {
  const chapters = [
    simplePreview("0", 0, asura.chapterUrl(parsed.slug, 0), "Prologue"),
  ];
  const first = Number(discovery.firstChapter);
  const last = Math.min(Number(discovery.lastChapter) || first, 5000);
  for (let number = first; Number.isFinite(number) && number <= last; number += 1) {
    chapters.push(simplePreview(String(number), number, asura.chapterUrl(parsed.slug, number)));
  }
  return chapters;
}

function publicPreviewGroup(group) {
  const preview = {
    key: group.key || String(group.number),
    number: group.number,
    label: group.label || chapterPreviewLabel(group.number),
    url: group.url || group.options?.[0]?.url || null,
    combined: Boolean(group.combined),
    options: (group.options || []).map(publicChapterOption),
  };
  if (group.combined) {
    preview.parts = (group.parts || []).map((part) => publicPreviewGroup(part));
  }
  return preview;
}

function discoveryChapterNumbers(discovery, chapters) {
  const numbers = new Set();
  for (const group of chapters) {
    const number = logicalChapterNumber(group.number);
    if (number !== null) numbers.add(number);
    for (const part of group.parts || []) {
      const partNumber = logicalChapterNumber(part.number);
      if (partNumber !== null) numbers.add(partNumber);
    }
  }
  for (const number of discovery.raw?.chapterNumbers || []) {
    const normalized = logicalChapterNumber(number);
    if (normalized !== null) numbers.add(normalized);
  }
  return [...numbers].sort((a, b) => a - b);
}

function publicDiscovery(discovery, token) {
  const chapters = (discovery.chapters || [])
    .filter((group) => includePreviewGroup(group, discovery.requestedRange || {}))
    .map(publicPreviewGroup);
  const reliability = providerReliability.summary(
    (discovery.providers || []).map((provider) => provider.id),
  );

  return {
    supported: true,
    detectedKind: discovery.kind,
    discoveryToken: token,
    title: discovery.title,
    coverUrl: discovery.coverUrl || null,
    medium: discovery.medium || null,
    providers: (discovery.providers || []).map((provider) => ({
      ...provider,
      reliability: reliability[provider.id] || null,
    })),
    chapters,
    chapterNumbers: discoveryChapterNumbers(discovery, chapters),
    defaults: {
      sourceOrder: (discovery.providers || []).map((provider) => provider.id),
      enabledSourceIds: (discovery.providers || []).map((provider) => provider.id),
      chapterOverrides: {},
      excludedPartKeys: [],
    },
    log: discovery.log || [],
  };
}

function normalizeChapterEdits(body, range) {
  const rawOverrides = body?.chapterUrlOverrides;
  if (rawOverrides != null && (typeof rawOverrides !== "object" || Array.isArray(rawOverrides))) {
    throw new Error("Chapter URL overrides must be an object.");
  }
  const overrides = {};
  for (const [key, value] of Object.entries(rawOverrides || {})) {
    const url = normalizeHttpUrl(value, `Chapter ${key}`);
    if (!url) throw new Error(`Invalid custom chapter URL for "${key}".`);
    overrides[String(key)] = url;
  }

  const rawAdded = body?.addedChapters;
  if (rawAdded != null && !Array.isArray(rawAdded)) {
    throw new Error("Added chapters must be a list.");
  }
  const added = [];
  const seen = new Set();
  for (const entry of rawAdded || []) {
    const url = normalizeHttpUrl(entry?.url, "Added chapter");
    if (!url) throw new Error("Added chapters need a valid http(s) URL.");
    let number = Number(entry?.number);
    if (!Number.isFinite(number) || number < 0) {
      number = Number(generic.extractChapterNum(url));
    }
    if (!Number.isFinite(number) || number < 0) {
      throw new Error("Could not find a chapter number in that URL.");
    }
    const key = String(number);
    if (seen.has(key)) continue;
    seen.add(key);
    added.push({
      key: number === 0 ? "0" : `added:${number}`,
      number,
      label: entry?.label || chapterPreviewLabel(number),
      url,
    });
  }

  return {
    overrides,
    added: added.filter((chapter) => includePreviewGroup(chapter, range)),
  };
}

function normalizeExcludedPartKeys(value) {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error("Excluded part keys must be a list.");
  }
  const keys = new Set();
  for (const entry of value) {
    if (typeof entry !== "string" || !/^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/.test(entry)) {
      throw new Error("Excluded part keys must look like \"2:2.5\".");
    }
    keys.add(entry);
  }
  return [...keys];
}

function buildPreviewJobSpec(discovery, edits, range) {
  const chapters = (discovery.chapters || [])
    .filter((chapter) => includePreviewGroup(chapter, range))
    .filter((chapter) => Number(chapter.number) !== 0);
  const byNumber = new Map();
  for (const chapter of chapters) {
    byNumber.set(String(chapter.number), { ...chapter });
  }
  for (const chapter of edits.added) {
    if (Number(chapter.number) === 0) continue;
    const key = String(chapter.number);
    const existing = byNumber.get(key);
    byNumber.set(key, existing ? { ...existing, url: chapter.url, label: chapter.label } : { ...chapter });
  }

  const final = [...byNumber.values()].sort((a, b) => Number(a.number) - Number(b.number));
  const chapterUrls = [];
  const chapterMeta = [];
  for (const chapter of final) {
    const override = edits.overrides[chapter.key] || edits.overrides[String(chapter.number)];
    const url = override || chapter.url;
    if (!url) continue;
    chapterUrls.push(url);
    chapterMeta.push({
      number: Number.isFinite(Number(chapter.number)) ? Number(chapter.number) : undefined,
      label: chapter.label || chapterPreviewLabel(chapter.number),
      url,
    });
  }

  const prologue = (discovery.chapters || []).find((chapter) => Number(chapter.number) === 0);
  const addedPrologue = edits.added.find((chapter) => Number(chapter.number) === 0);
  const prologueOverride = edits.overrides["0"] || edits.overrides[prologue?.key];
  const prologueUrl = prologueOverride || addedPrologue?.url || prologue?.url || null;

  return {
    title: discovery.title,
    coverUrl: discovery.coverUrl || null,
    chapterUrls,
    chapterMeta,
    chapterParts: {},
    prologueUrl,
    log: [`Selected ${chapterMeta.length} chapters.`],
  };
}

function applyEditsToAtsuSpec(spec, edits) {
  for (let i = 0; i < spec.chapterUrls.length; i += 1) {
    const meta = spec.chapterMeta[i] || {};
    const number = meta.number;
    const wholeOverride = edits.overrides[String(number)];
    if (wholeOverride) {
      spec.chapterUrls[i] = wholeOverride;
      delete spec.chapterParts[i];
      Object.assign(meta, {
        label: chapterPreviewLabel(number),
        detail: null,
        parts: null,
        partNumbers: null,
        combined: false,
      });
      continue;
    }
    const parts = spec.chapterParts[i];
    const partNumbers = meta.partNumbers || meta.parts || [];
    if (Array.isArray(parts) && partNumbers.length > 0) {
      for (let p = 0; p < partNumbers.length; p += 1) {
        const override = edits.overrides[`${number}:${partNumbers[p]}`];
        if (!override) continue;
        parts[p] = override;
        if (p === 0) spec.chapterUrls[i] = override;
      }
    }
  }

  for (const chapter of edits.added) {
    if (Number(chapter.number) === 0) {
      spec.prologueUrl = edits.overrides["0"] || chapter.url;
      continue;
    }
    const override = edits.overrides[chapter.key];
    spec.chapterUrls.push(override || chapter.url);
    spec.chapterMeta.push({
      number: chapter.number,
      label: chapter.label || chapterPreviewLabel(chapter.number),
      url: override || chapter.url,
    });
  }

  if (edits.overrides["0"]) spec.prologueUrl = edits.overrides["0"];
  return spec;
}

function createApiRouter(store) {
  const router = express.Router();

  router.post(
    "/covers",
    asyncHandler(async (req, res) => {
      const buffer = parseCoverDataUrl(req.body?.dataUrl);
      if (!buffer) {
        return res.status(400).json({ error: "Invalid or oversized cover image." });
      }
      let prepared;
      try {
        prepared = await sharp(buffer)
          .rotate()
          .resize({ width: 1600, withoutEnlargement: true })
          .jpeg({ quality: 90 })
          .toBuffer();
      } catch {
        return res.status(400).json({ error: "Cover image could not be read." });
      }
      const coverToken = persistence.saveCoverUpload(prepared);
      res.status(201).json({ coverToken });
    }),
  );

  router.post(
    "/discover",
    asyncHandler(async (req, res) => {
      const { url, firstChapterUrl } = req.body || {};
      let range;
      let settings;
      try {
        const options = requestOptions(req.body || {});
        range = options.range;
        settings = options.settings;
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      let parsed;
      try {
        parsed = parseInputUrl(url);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      const log = [];
      let discovery;
      let chapters;
      try {
        if (parsed.kind === "atsu") {
          discovery = await atsu.discoverSeries(parsed, firstChapterUrl || null, (m) => log.push(m));
          if (!discovery.needFirstChapter) chapters = makeAtasuPreview(discovery);
        } else if (parsed.kind === "generic") {
          discovery = await generic.discoverSeries(
            parsed.sourceUrl,
            firstChapterUrl || null,
            (m) => log.push(m),
          );
          if (!discovery.needFirstChapter) chapters = makeGenericPreview(discovery);
        } else {
          discovery = await asura.discoverRange(
            parsed.slug,
            range.startChapter ?? null,
            (m) => log.push(m),
            range.endChapter ?? null,
          );
          chapters = makeAsuraPreview(discovery, parsed);
        }
      } catch (err) {
        debugLog("error", `Discovery failed for ${parsed.sourceUrl}: ${err.message}`);
        return res.status(400).json({ error: err.message });
      }
      if (discovery.needFirstChapter) {
        return res.status(422).json({
          code: "NEED_FIRST_CHAPTER",
          error:
            "Could not find the first chapter on that page. Paste the direct link to the first chapter below.",
          log,
        });
      }

      const preview = {
        kind: parsed.kind,
        sourceUrl: parsed.kind === "asura" ? parsed.baseUrl : parsed.sourceUrl,
        slug: parsed.slug || null,
        mangaId: discovery.mangaId || parsed.slug || null,
        medium: discovery.medium || null,
        title: discovery.title || parsed.slug || "comic",
        coverUrl: discovery.coverUrl || null,
        firstChapterUrl: discovery.firstChapterUrl || firstChapterUrl || null,
        chapters,
        providers: discovery.providers || [],
        raw: discovery,
        log,
        requestedRange: range,
        requestedSettings: settings,
      };
      const token = discoveryStore.create(preview);
      res.json(publicDiscovery(preview, token));
    }),
  );

  router.post(
    "/scrape",
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const { url, firstChapterUrl, discoveryToken } = body;
      let range;
      let settings;
      try {
        const options = requestOptions(body);
        range = options.range;
        settings = options.settings;
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      const storedDiscovery = discoveryToken ? discoveryStore.get(discoveryToken) : null;
      if (discoveryToken && !storedDiscovery) {
        return res.status(400).json({ error: "Source selection expired. Search again." });
      }
      const hasExplicitRange =
        body.startChapter !== undefined && body.startChapter !== null && body.startChapter !== "" ||
        body.endChapter !== undefined && body.endChapter !== null && body.endChapter !== "";
      let effectiveRange = hasExplicitRange ? range : storedDiscovery?.requestedRange || range;
      let includeChapterKeys;
      try {
        includeChapterKeys = normalizeChapterKeys(body.includeChapterKeys);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      const wantedKeys = includeChapterKeys ? new Set(includeChapterKeys) : null;
      if (wantedKeys && !storedDiscovery && !hasExplicitRange) {
        effectiveRange = {
          startChapter: Math.min(...includeChapterKeys),
          endChapter: Math.max(...includeChapterKeys),
        };
      }
      const customCoverUrl = body.coverUrl
        ? normalizeCoverUrl(normalizeHttpUrl(body.coverUrl, "Cover"))
        : null;
      if (body.coverUrl && !customCoverUrl) {
        return res.status(400).json({ error: "Cover image URL must be http(s)." });
      }
      const uploadedCoverPath = body.coverToken
        ? persistence.getCoverPath(body.coverToken)
        : null;
      if (body.coverToken && !uploadedCoverPath) {
        debugLog("warn", "Saved cover upload is no longer available; using detected cover instead.");
      }
      let edits;
      let excludedPartKeys;
      try {
        edits = normalizeChapterEdits(body, effectiveRange);
        excludedPartKeys = normalizeExcludedPartKeys(body.excludedPartKeys);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      let job;

      if (storedDiscovery) {
        const discovery = storedDiscovery;
        let spec;
        if (discovery.kind === "atsu") {
          spec = atsu.buildJobSpec(discovery, {
            sourceOrder: body.sourceOrder,
            enabledSourceIds: body.enabledSourceIds,
            chapterOverrides: body.chapterOverrides,
            excludedPartKeys,
            ...effectiveRange,
          });
          applyEditsToAtsuSpec(spec, edits);
        } else {
          spec = buildPreviewJobSpec(discovery, edits, effectiveRange);
        }
        spec = filterJobSpec(spec, includeChapterKeys);
        if (Object.keys(spec.chapterUrls || {}).length === 0) {
          return res.status(400).json({ error: "No chapters matched that range." });
        }
        job = store.create({
          url: discovery.sourceUrl,
          kind: discovery.kind,
          slug: discovery.kind === "asura" ? discovery.slug : discovery.mangaId,
          medium: discovery.medium,
          title: discovery.title,
          coverUrl: uploadedCoverPath ? null : customCoverUrl || spec.coverUrl || discovery.coverUrl || null,
          uploadedCoverPath,
          seriesKey: body.seriesKey || null,
          chapterUrls: spec.chapterUrls,
          chapterMeta: spec.chapterMeta,
          chapterParts: spec.chapterParts || {},
          prologueUrl: spec.prologueUrl,
          firstChapterUrl: discovery.firstChapterUrl || null,
          settings,
          startChapter: effectiveRange.startChapter,
          endChapter: effectiveRange.endChapter,
          log: [...(discovery.log || []), ...(spec.log || [])],
        });
      } else {
        let parsed;
        try {
          parsed = parseInputUrl(url);
        } catch (err) {
          return res.status(400).json({ error: err.message });
        }

        if (parsed.kind === "generic") {
          const discoveryLog = [];
          let disc;
          try {
            disc = await generic.discoverSeries(parsed.sourceUrl, firstChapterUrl || null, (m) =>
              discoveryLog.push(m),
            );
          } catch (err) {
            debugLog("error", `Discovery failed for ${parsed.sourceUrl}: ${err.message}`);
            return res.status(400).json({ error: err.message });
          }
          if (disc.needFirstChapter) {
            return res.status(422).json({
              code: "NEED_FIRST_CHAPTER",
              error:
                "Could not find the first chapter on that page. Paste the direct link to the first chapter below.",
              log: discoveryLog,
            });
          }
          const chapters = (disc.chapters || []).filter((chapter) => {
            if (!inChapterRange(chapter.num, effectiveRange)) return false;
            if (!wantedKeys) return true;
            const number = logicalChapterNumber(chapter.num);
            return number !== null && wantedKeys.has(number);
          });
          if (chapters.length === 0) {
            return res.status(400).json({ error: "No chapters matched that range." });
          }
          job = store.create({
            url: parsed.sourceUrl,
            kind: "generic",
            title: disc.title,
            coverUrl: uploadedCoverPath ? null : customCoverUrl || disc.coverUrl || null,
            uploadedCoverPath,
            seriesKey: body.seriesKey || null,
            chapterUrls: chapters.map((c) => c.url),
            chapterMeta: chapters.map((c) => ({
              number: Number.isFinite(c.num) ? c.num : undefined,
            })),
            firstChapterUrl: disc.firstChapterUrl,
            settings,
            startChapter: effectiveRange.startChapter,
            endChapter: effectiveRange.endChapter,
            log: discoveryLog,
          });
        } else if (parsed.kind === "atsu") {
          const discoveryLog = [];
          let discovery;
          try {
            discovery = await atsu.discoverSeries(parsed, firstChapterUrl || null, (m) =>
              discoveryLog.push(m),
            );
          } catch (err) {
            debugLog("error", `Atsu discovery failed for ${parsed.sourceUrl}: ${err.message}`);
            return res.status(400).json({ error: err.message });
          }
          if (discovery.needFirstChapter) {
            return res.status(422).json({
              code: "NEED_FIRST_CHAPTER",
              error:
                "Could not find the first chapter on that page. Paste the direct link to the first chapter below.",
              log: discoveryLog,
            });
          }
          discovery.log = discoveryLog;
          let spec = atsu.buildJobSpec(discovery, { ...effectiveRange });
          spec = filterJobSpec(spec, includeChapterKeys);
          if (Object.keys(spec.chapterUrls || {}).length === 0) {
            return res.status(400).json({ error: "No chapters matched that range." });
          }
          job = store.create({
            url: discovery.sourceUrl,
            kind: "atsu",
            slug: discovery.mangaId,
            medium: discovery.medium,
            title: discovery.title,
            coverUrl: uploadedCoverPath ? null : customCoverUrl || spec.coverUrl || discovery.coverUrl || null,
            uploadedCoverPath,
            seriesKey: body.seriesKey || null,
            chapterUrls: spec.chapterUrls,
            chapterMeta: spec.chapterMeta,
            chapterParts: spec.chapterParts,
            prologueUrl: spec.prologueUrl,
            settings,
            startChapter: effectiveRange.startChapter,
            endChapter: effectiveRange.endChapter,
            log: [...discoveryLog, ...spec.log],
          });
        } else {
          job = store.create({
            url: parsed.sourceUrl,
            kind: "asura",
            slug: parsed.slug,
            firstChapter: parsed.chapter ?? null,
            coverUrl: uploadedCoverPath ? null : customCoverUrl || null,
            uploadedCoverPath,
            seriesKey: body.seriesKey || null,
            settings,
            startChapter: effectiveRange.startChapter,
            endChapter: effectiveRange.endChapter,
          });
        }
      }

      setImmediate(() => runJob(store, job));
      res.status(202).json({ jobId: job.id });
    }),
  );

  router.post(
    "/jobs/:id/continue",
    asyncHandler(async (req, res) => {
      const job = store.get(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found." });
      if (!job.resumable) return res.status(409).json({ error: "Job has no saved progress." });
      if (job.status === "running") return res.status(409).json({ error: "Job is already running." });
      const pending = Object.entries(job.chapters || {})
        .filter(
          ([, data]) =>
            data.status !== "done" && !/locked\/premium/.test(data.reason || ""),
        )
        .map(([key]) => Number(key));
      if (pending.length === 0) {
        return res.status(409).json({ error: "There is no remaining work to resume." });
      }
      job.userPaused = false;
      job.downloadPaused = false;
      job.error = null;
      store.markQueued(job);
      store.pushLog(job, `Resuming ${pending.length} unfinished chapter(s)…`);
      setImmediate(() => runJob(store, job, { continueJob: true }));
      res.status(202).json({ jobId: job.id });
    }),
  );

  router.post(
    "/jobs/:id/retry",
    asyncHandler(async (req, res) => {
      const job = store.get(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found." });
      if (job.status !== "complete" && job.status !== "failed") {
        return res.status(409).json({ error: "Job has not finished yet." });
      }
      let requestedKeys;
      try {
        requestedKeys = normalizeChapterKeys(req.body?.chapterKeys, { allowPrologue: true });
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      const rebuilding = Boolean(job.tempCleaned || job.validation?.status === "invalid");
      const allKeys = Object.keys(job.chapters || {})
        .map(Number)
        .filter((number) => Number.isFinite(number));
      const retryable = rebuilding ? allKeys : store.findRetryable(job, requestedKeys);
      if (!rebuilding && retryable.length === 0) {
        return res
          .status(409)
          .json({ error: "No retryable chapters. Use resume for unfinished work." });
      }
      let overrides;
      try {
        overrides = normalizeRetryChapterUrlOverrides(
          req.body?.chapterUrlOverrides,
          rebuilding ? allKeys : retryable,
        );
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
      const overrideCount = Object.keys(overrides).length;
      if (overrideCount > 0) {
        applyRetryChapterUrlOverrides(job, overrides);
        store.pushLog(job, `Replaced ${overrideCount} chapter link(s) before retry…`);
      }
      if (rebuilding) {
        job.tempCleaned = false;
        job.resumable = false;
        job.hasPrologue = false;
        job.pages = 0;
        job.currentPage = 0;
        job.skipped = 0;
        job.locked = 0;
        job.pdfPath = null;
        job.cbzPath = null;
        job.artifacts = { pdf: null, cbz: null };
        job.validation = { status: "not-built", reasons: [], checkedAt: null };
        for (const data of Object.values(job.chapters || {})) {
          data.status = "pending";
          data.pagesDone = 0;
          data.pagesTotal = 0;
          data.reason = null;
        }
        store.markQueued(job);
        const formats = selectedFormats(job);
        store.pushLog(
          job,
          `Rebuilding ${formats.map((format) => format.toUpperCase()).join(" + ")} from source after temp cleanup…`,
        );
        setImmediate(() => runJob(store, job));
        res.status(202).json({ jobId: job.id });
        return;
      }
      job.resumable = false;
      store.markQueued(job);
      store.pushLog(job, `Retrying ${retryable.length} chapter(s)…`);
      setImmediate(() => runJob(store, job, { retry: true, retryKeys: retryable }));
      res.status(202).json({ jobId: job.id });
    }),
  );

  router.post(
    "/jobs/:id/pause",
    asyncHandler(async (req, res) => {
      const job = store.get(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found." });
      if (job.status !== "running") {
        return res.status(409).json({ error: "Only exporting jobs can be paused." });
      }
      if (!job.userPaused) store.pushLog(job, "Paused by user.");
      store.setUserPause(job, true);
      res.json(store.snapshot(job.id));
    }),
  );

  router.post(
    "/jobs/:id/resume",
    asyncHandler(async (req, res) => {
      const job = store.get(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found." });
      if (job.status !== "running" || !job.userPaused) {
        return res.status(409).json({ error: "Job is not paused." });
      }
      store.setUserPause(job, false);
      store.pushLog(job, "Resumed by user.");
      res.json(store.snapshot(job.id));
    }),
  );

  router.get(
    "/debug/log",
    (_req, res) => {
      res.json({ entries: getDebugLog() });
    },
  );

  router.get(
    "/debug/events",
    (req, res) => {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();
      const send = (entry) => res.write(`data: ${JSON.stringify(entry)}\n\n`);
      const unsubscribe = subscribeDebug(send);
      const heartbeat = setInterval(() => res.write(": ping\n\n"), 15_000);
      req.on("close", () => {
        clearInterval(heartbeat);
        unsubscribe();
      });
    },
  );

  router.get(
    "/jobs/:id",
    asyncHandler(async (req, res) => {
      const snap = store.snapshot(req.params.id);
      if (!snap) return res.status(404).json({ error: "Job not found." });
      res.json(snap);
    }),
  );

  router.get(
    "/jobs/:id/events",
    (req, res) => {
      const snap = store.snapshot(req.params.id);
      if (!snap) return res.status(404).json({ error: "Job not found." });
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();
      const send = (update) => res.write(`data: ${JSON.stringify(update)}\n\n`);
      send(snap);
      const unsubscribe = store.subscribe(req.params.id, send);
      const heartbeat = setInterval(() => res.write(": ping\n\n"), 15_000);
      req.on("close", () => {
        clearInterval(heartbeat);
        unsubscribe();
      });
    },
  );

  router.get(
    "/jobs/:id/download",
    asyncHandler(async (req, res) => {
      const job = store.get(req.params.id);
      if (!job) return res.status(404).json({ error: "Job not found." });
      const requested = typeof req.query?.format === "string" ? req.query.format.trim().toLowerCase() : "";
      const format = requested === "cbz" ? "cbz" : "pdf";
      const ext = format === "cbz" ? "cbz" : "pdf";
      const baseName = sanitizeFilename(job.title || job.slug || "comic");
      const title = job.title || job.slug || "comic";

      const finalPath = artifactPath(job, format);
      if (job.status === "complete" && finalPath) {
        if (!fs.existsSync(finalPath)) {
          return res.status(409).json({
            code: "ARTIFACT_MISSING",
            error: `The final ${format.toUpperCase()} export is missing on disk.`,
          });
        }
        let validation = job.validation;
        if (!validation || validation.status === "not-built" || validation.status == null) {
          let checked;
          try {
            checked = await validateArtifact(finalPath, format, {
              pages: job.pdfPageCount || 0,
              entries: job.cbzEntryCount || 0,
            });
          } catch (err) {
            return res.status(409).json({
              code: "ARTIFACT_UNREADABLE",
              error: `Could not validate the final ${format.toUpperCase()} export: ${err.message}`,
            });
          }
          validation = {
            status: checked.ok ? "valid" : "invalid",
            reasons: validationReasons(checked),
            checkedAt: checked.checkedAt,
            formats: { ...(job.validation?.formats || {}), [format]: checked.ok ? "valid" : "invalid" },
          };
          job.validation = validation;
        }
        if (validation.status === "invalid") {
          return res.status(409).json({
            code: "ARTIFACT_INVALID",
            error: `The final ${format.toUpperCase()} export failed validation.`,
            validation,
          });
        }
        const filename = `${baseName}.${ext}`;
        const opened = openArtifact(finalPath);
        if (opened.error) {
          const missing = opened.error.code === "ENOENT";
          return res.status(409).json({
            code: missing ? "ARTIFACT_MISSING" : "ARTIFACT_UNREADABLE",
            error: missing
              ? `The final ${format.toUpperCase()} export is missing on disk.`
              : `Could not open the final ${format.toUpperCase()} export: ${opened.error.message}`,
          });
        }
        store.beginDownload(job);
        return streamArtifact(res, finalPath, filename, format, opened.fd, opened.stat, (err) => {
          store.endDownload(job);
          if (err) {
            debugLog("error", `Failed to send ${format.toUpperCase()} for job ${job.id}: ${err.code || err.message}`);
            return;
          }
          if (format === "cbz") debugCbzDownloaded(job.id, title, filename);
          else debugPdfDownloaded(job.id, title, filename);
          clearJobTempFiles(job);
        });
      }

      if (!selectedFormats(job).includes(format)) {
        return res.status(409).json({ error: `${format.toUpperCase()} export is not selected for this job.` });
      }

      const snap = store.snapshot(job.id);
      if (snap.completedChapters > 0 && job.tmpDir) {
        const partialPath = path.join(job.tmpDir, `partial-${Date.now()}-${format}.${ext}`);
        (job.partialPaths ||= []).push(partialPath);
        store.setDownloadPause(job, true);
        try {
          if (format === "cbz") {
            await buildCbz(store, job, partialPath, { partial: true, doneOnly: true });
          } else {
            await buildPdf(store, job, partialPath, { partial: true, doneOnly: true });
          }
        } catch (err) {
          job.partialPaths = (job.partialPaths || []).filter((p) => p !== partialPath);
          try {
            fs.rmSync(partialPath, { force: true });
          } catch {}
          throw err;
        } finally {
          store.setDownloadPause(job, false);
        }
        const filename = `${baseName}-partial.${ext}`;
        return res.download(partialPath, filename, (err) => {
          if (err) {
            debugLog("error", `Failed to send partial ${format.toUpperCase()} for job ${job.id}: ${err.message}`);
          } else if (format === "cbz") {
            debugCbzDownloaded(job.id, title, filename);
          } else {
            debugPdfDownloaded(job.id, title, filename);
          }
          job.partialPaths = (job.partialPaths || []).filter((p) => p !== partialPath);
          try {
            fs.rmSync(partialPath, { force: true });
          } catch {}
        });
      }

      return res.status(409).json({ error: `${format.toUpperCase()} is not ready yet.` });
    }),
  );

  return router;
}

module.exports = {
  createApiRouter,
  normalizeExportFormat,
  normalizeImageResolutionScale,
  publicDiscovery,
  makeAsuraPreview,
  makeGenericPreview,
  normalizeChapterEdits,
  normalizeChapterKeys,
  normalizeRetryChapterUrlOverrides,
  applyRetryChapterUrlOverrides,
  normalizeExcludedPartKeys,
  filterJobSpec,
  discoveryChapterNumbers,
  buildPreviewJobSpec,
  applyEditsToAtsuSpec,
};
