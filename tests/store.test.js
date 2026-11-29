"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { JobStore, clearJobTempFiles, cleanupTransientFiles } = require("../src/jobs/store");

function makeArtifacts() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "asura-dl-test-"));
  const pdfPath = path.join(dir, "book.pdf");
  fs.writeFileSync(path.join(dir, "001.img"), "image");
  fs.writeFileSync(pdfPath, "pdf");
  return { dir, pdfPath };
}

test("user pause exposes a paused snapshot and blocks waiters until resumed", async () => {
  const store = new JobStore();
  const job = store.create({ status: "running", phase: "scraping" });

  assert.strictEqual(store.snapshot(job.id).paused, false);
  store.setUserPause(job, true);
  assert.strictEqual(store.snapshot(job.id).paused, true);
  assert.strictEqual(store.snapshot(job.id).userPaused, true);

  let resumed = false;
  const waiter = store.waitForResume(job).then(() => {
    resumed = true;
  });
  await Promise.resolve();
  assert.strictEqual(resumed, false);

  store.setUserPause(job, false);
  await waiter;
  assert.strictEqual(resumed, true);
  assert.strictEqual(store.snapshot(job.id).paused, false);
});

test("snapshot exposes source links for skipped chapters", (t) => {
  const store = new JobStore({ persist: false, restore: false });
  t.after(() => clearInterval(store._ticker));
  const job = store.create({
    url: "https://example.com/series",
    chapterUrls: {
      1: "https://example.com/chapter/1",
      2: "https://example.com/chapter/2",
    },
    chapterParts: {
      2: ["https://example.com/chapter/2a", "https://example.com/chapter/2b"],
    },
    chapters: {
      2: { status: "skipped", reason: "locked/premium" },
    },
  });

  const snap = store.snapshot(job.id);
  assert.strictEqual(snap.url, "https://example.com/series");
  assert.strictEqual(snap.chapterUrls[1], "https://example.com/chapter/1");
  assert.strictEqual(snap.chapters[0].url, "https://example.com/chapter/2");
  assert.strictEqual(snap.chapters[0].sourcePartCount, 2);
  assert.deepStrictEqual(snap.retryable, [2]);

  const indexed = store.create({
    chapterUrls: ["https://example.com/chapter/1"],
    chapterMeta: [{ number: 1 }],
    chapters: { 1: { status: "skipped", reason: "locked/premium" } },
  });
  assert.strictEqual(store.snapshot(indexed.id).chapters[0].url, "https://example.com/chapter/1");
});

test("clearJobTempFiles removes temp images but keeps the final PDF", (t) => {
  const { dir, pdfPath } = makeArtifacts();
  const partialPath = path.join(dir, "partial-1.pdf");
  fs.writeFileSync(partialPath, "partial");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const store = new JobStore();
  const job = store.create({ tmpDir: dir, pdfPath, partialPaths: [partialPath] });

  clearJobTempFiles(job);

  assert.strictEqual(fs.existsSync(pdfPath), true);
  assert.strictEqual(fs.existsSync(path.join(dir, "001.img")), false);
  assert.strictEqual(fs.existsSync(partialPath), false);
  assert.deepStrictEqual(job.partialPaths, []);
  assert.strictEqual(job.tempCleaned, true);
});

test("clearJobTempFiles removes temp images but keeps final PDF and CBZ", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "asura-dl-dual-test-"));
  const pdfPath = path.join(dir, "book.pdf");
  const cbzPath = path.join(dir, "book.cbz");
  fs.writeFileSync(path.join(dir, "001.img"), "image");
  fs.writeFileSync(pdfPath, "pdf");
  fs.writeFileSync(cbzPath, "cbz");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const store = new JobStore();
  const job = store.create({ tmpDir: dir, pdfPath, cbzPath });
  clearJobTempFiles(job);

  assert.strictEqual(fs.existsSync(pdfPath), true);
  assert.strictEqual(fs.existsSync(cbzPath), true);
  assert.strictEqual(fs.existsSync(path.join(dir, "001.img")), false);
  assert.strictEqual(job.tempCleaned, true);
});

test("running snapshots expose only the selected partial download format", (t) => {
  const store = new JobStore();
  t.after(() => clearInterval(store._ticker));
  const job = store.create({
    status: "running",
    tmpDir: "/tmp/unused",
    settings: { exportFormat: "cbz" },
    chapters: { 1: { status: "done" } },
  });

  const snap = store.snapshot(job.id);
  assert.deepStrictEqual(snap.downloads, {
    cbz: `/api/jobs/${job.id}/download?format=cbz`,
  });
  assert.strictEqual(snap.downloadUrl, null);
  assert.strictEqual(snap.partialDownload, true);
});

test("running snapshots expose both partial formats for the both setting", (t) => {
  const store = new JobStore();
  t.after(() => clearInterval(store._ticker));
  const job = store.create({
    status: "running",
    tmpDir: "/tmp/unused",
    settings: { exportFormat: "both" },
    chapters: { 1: { status: "done" } },
  });

  const snap = store.snapshot(job.id);
  assert.deepStrictEqual(snap.downloads, {
    pdf: `/api/jobs/${job.id}/download?format=pdf`,
    cbz: `/api/jobs/${job.id}/download?format=cbz`,
  });
});

test("snapshot exposes PDF and CBZ download URLs for completed exports", (t) => {
  const store = new JobStore();
  const job = store.create({
    status: "complete",
    pdfPath: "/tmp/book.pdf",
    cbzPath: "/tmp/book.cbz",
  });
  t.after(() => clearInterval(store._ticker));

  const snap = store.snapshot(job.id);
  assert.deepStrictEqual(snap.downloads, {
    pdf: `/api/jobs/${job.id}/download?format=pdf`,
    cbz: `/api/jobs/${job.id}/download?format=cbz`,
  });
  assert.strictEqual(snap.downloadUrl, `/api/jobs/${job.id}/download`);
  assert.strictEqual(snap.partialDownload, false);
});

test("resumable snapshots require unfinished chapters", (t) => {
  const store = new JobStore();
  t.after(() => clearInterval(store._ticker));
  const empty = store.create({ status: "failed", resumable: true });
  const pending = store.create({
    status: "failed",
    resumable: true,
    chapters: { 1: { status: "done" }, 2: { status: "skipped", reason: "download failed" } },
  });

  assert.strictEqual(store.snapshot(empty.id).resumable, false);
  assert.strictEqual(store.snapshot(pending.id).resumable, true);
});

test("create normalizes initial log strings and exposes speed snapshots", () => {
  const store = new JobStore();
  const speed = { concurrency: 4, delayMs: 400, auto: true };
  const job = store.create({
    log: ["Selected 3 chapters."],
    speed,
  });

  const snap = store.snapshot(job.id);
  assert.strictEqual(snap.log.length, 1);
  assert.strictEqual(typeof snap.log[0], "object");
  assert.strictEqual(snap.log[0].message, "Selected 3 chapters.");
  assert.strictEqual(snap.log[0].id, 1);
  assert.strictEqual(snap.lastLogId, 1);
  assert.deepStrictEqual(snap.speed, speed);

  store.setPhase(job, "done");
  assert.strictEqual(store.snapshot(job.id).phase, "done");
});

test("sweep deletes artifacts and the entry of an expired finished job", (t) => {
  const { dir, pdfPath } = makeArtifacts();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const store = new JobStore();
  const job = store.create({
    status: "complete",
    tmpDir: dir,
    pdfPath,
    finishedAt: Date.now() - 7_200_000,
  });

  store._sweep();

  assert.strictEqual(store.get(job.id), null);
  assert.strictEqual(fs.existsSync(dir), false);
  assert.strictEqual(fs.existsSync(pdfPath), false);
});

test("sweep keeps artifacts when a stale running job is marked resumable", (t) => {
  const { dir, pdfPath } = makeArtifacts();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const store = new JobStore();
  const job = store.create({
    status: "running",
    tmpDir: dir,
    pdfPath,
    createdAt: Date.now() - 14_400_000,
  });

  store._sweep();

  const failed = store.get(job.id);
  assert.strictEqual(failed.status, "failed");
  assert.match(failed.error, /resume available/);
  assert.strictEqual(failed.resumable, true);
  assert.strictEqual(fs.existsSync(dir), true);
  assert.strictEqual(fs.existsSync(pdfPath), true);
});

test("sweep keeps artifacts while a download is active", (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "asura-sweep-test-"));
  const { dir, pdfPath } = makeArtifacts();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const store = new JobStore({ persist: false, restore: false, dataDir });
  t.after(() => clearInterval(store._ticker));
  const job = store.create({
    status: "complete",
    tmpDir: dir,
    pdfPath,
    finishedAt: Date.now() - 7_200_000,
  });

  store.beginDownload(job);
  store._sweep();

  assert.strictEqual(store.get(job.id), job);
  assert.strictEqual(job.activeDownloads, 1);
  assert.strictEqual(fs.existsSync(pdfPath), true);

  store.endDownload(job);
  store._sweep();

  assert.strictEqual(store.get(job.id), null);
  assert.strictEqual(fs.existsSync(pdfPath), false);
});

test("cleanupTransientFiles removes stale temp files but keeps final artifacts", (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "asura-cleanup-test-"));
  const jobsDir = path.join(dataDir, "jobs");
  const uploadsDir = path.join(dataDir, "uploads");
  fs.mkdirSync(jobsDir);
  fs.mkdirSync(uploadsDir);

  const tmpDir = path.join(jobsDir, "done-abc");
  fs.mkdirSync(tmpDir);
  const pdfPath = path.join(tmpDir, "book.pdf");
  const cbzPath = path.join(tmpDir, "book.cbz");
  const imagePath = path.join(tmpDir, "001.img");
  const artifactTmpPath = path.join(tmpDir, "book.pdf.123.deadbeef.tmp");
  const partialPath = path.join(tmpDir, "partial-1.pdf");
  fs.writeFileSync(pdfPath, "pdf");
  fs.writeFileSync(cbzPath, "cbz");
  fs.writeFileSync(imagePath, "image");
  fs.writeFileSync(artifactTmpPath, "tmp");
  fs.writeFileSync(partialPath, "partial");

  const jsonTmpPath = path.join(jobsDir, "stale.json.123.deadbeef.tmp");
  const uploadTmpPath = path.join(uploadsDir, "cover.jpg.123.deadbeef.tmp");
  fs.writeFileSync(jsonTmpPath, "json tmp");
  fs.writeFileSync(uploadTmpPath, "upload tmp");

  const orphanDir = path.join(jobsDir, "orphan-xyz");
  fs.mkdirSync(orphanDir);
  fs.writeFileSync(path.join(orphanDir, "001.img"), "image");

  const runningDir = path.join(jobsDir, "running-xyz");
  fs.mkdirSync(runningDir);
  const runningImagePath = path.join(runningDir, "002.img");
  const runningTmpPath = path.join(runningDir, "book.pdf.456.deadbeef.tmp");
  fs.writeFileSync(runningImagePath, "image");
  fs.writeFileSync(runningTmpPath, "tmp");
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const result = cleanupTransientFiles({
    jobs: [
      {
        status: "complete",
        tmpDir,
        pdfPath,
        cbzPath,
        partialPaths: [partialPath],
        activeDownloads: 0,
      },
      { status: "running", tmpDir: runningDir, partialPaths: [], activeDownloads: 0 },
    ],
    dataDir,
    now: Date.now() + 120_000,
  });

  assert.strictEqual(fs.existsSync(pdfPath), true);
  assert.strictEqual(fs.existsSync(cbzPath), true);
  assert.strictEqual(fs.existsSync(imagePath), false);
  assert.strictEqual(fs.existsSync(artifactTmpPath), false);
  assert.strictEqual(fs.existsSync(partialPath), false);
  assert.strictEqual(fs.existsSync(jsonTmpPath), false);
  assert.strictEqual(fs.existsSync(uploadTmpPath), false);
  assert.strictEqual(fs.existsSync(orphanDir), false);
  assert.strictEqual(fs.existsSync(runningImagePath), true);
  assert.strictEqual(fs.existsSync(runningTmpPath), true);
  assert.strictEqual(result.partialFiles, 1);
  assert.strictEqual(result.orphanDirs, 1);
  assert.ok(result.tmpFiles >= 2);
  assert.ok(result.jobTempEntries >= 2);
});

test("aggressive cleanup removes in-progress temp artifacts but keeps images", (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "asura-cleanup-aggressive-"));
  const jobsDir = path.join(dataDir, "jobs");
  fs.mkdirSync(jobsDir);
  const runningDir = path.join(jobsDir, "running-abc");
  fs.mkdirSync(runningDir);
  const imagePath = path.join(runningDir, "002.img");
  const tmpPath = path.join(runningDir, "book.pdf.123.deadbeef.tmp");
  fs.writeFileSync(imagePath, "image");
  fs.writeFileSync(tmpPath, "tmp");
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const result = cleanupTransientFiles({
    jobs: [{ status: "running", tmpDir: runningDir, partialPaths: [], activeDownloads: 0 }],
    dataDir,
    aggressive: true,
  });

  assert.strictEqual(fs.existsSync(imagePath), true);
  assert.strictEqual(fs.existsSync(tmpPath), false);
  assert.ok(result.tmpFiles >= 1);
});
