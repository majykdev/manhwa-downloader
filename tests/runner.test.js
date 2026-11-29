"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const sharp = require("sharp");

const { buildPdf, processChapter } = require("../src/jobs/runner");

function countPdfPages(pdfPath) {
  const raw = fs.readFileSync(pdfPath).toString("latin1");
  return (raw.match(/\/Type\s*\/Page\b/g) || []).filter((m) => !m.includes("Pages")).length;
}

function pageSizes(raw) {
  return (raw.match(/\/MediaBox\s*\[[^\]]+\]/g) || []).map((match) =>
    match
      .slice(match.indexOf("[") + 1, -1)
      .trim()
      .split(/\s+/)
      .slice(2)
      .map(Number),
  );
}

test("buildPdf includes a saved cover as the first page and counts it", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "asura-runner-test-"));
  const out = path.join(dir, "out.pdf");
  const chapterDir = path.join(dir, "chap-1");
  fs.mkdirSync(chapterDir, { recursive: true });

  const page = await sharp({
    create: { width: 200, height: 300, channels: 3, background: "rgb(20, 40, 60)" },
  })
    .jpeg()
    .toBuffer();
  const cover = await sharp({
    create: { width: 300, height: 450, channels: 3, background: "rgb(90, 30, 60)" },
  })
    .jpeg()
    .toBuffer();

  fs.writeFileSync(path.join(chapterDir, "000.img"), page);
  fs.writeFileSync(
    path.join(chapterDir, "meta.json"),
    JSON.stringify([{ file: "000.img", width: 200, height: 300 }]),
  );
  fs.writeFileSync(path.join(dir, "cover.img"), cover);
  fs.writeFileSync(path.join(dir, "cover.meta.json"), JSON.stringify({ width: 300, height: 450 }));

  const job = {
    title: "Test Comic",
    kind: "asura",
    tmpDir: dir,
    chapters: { 1: { label: "1", status: "done" } },
    pages: 0,
    currentPage: 0,
  };

  const result = await buildPdf(null, job, out);
  assert.strictEqual(result.pages, 2);
  assert.strictEqual(job.pages, 2);
  assert.strictEqual(countPdfPages(out), 4);
  const sizes = pageSizes(fs.readFileSync(out).toString("latin1"));
  assert.ok(sizes.some((size) => size[0] === 390 && size[1] === 585));
  assert.ok(sizes.some((size) => size[0] === 390 && size[1] === 552));
});

function retryTestStore() {
  const log = [];
  return {
    log,
    setChapter(job, key, patch) {
      const current = job.chapters[key] || {
        status: "pending",
        pagesDone: 0,
        pagesTotal: 0,
        reason: null,
      };
      job.chapters[key] = { ...current, ...patch };
    },
    pushLog(_job, message) {
      log.push(String(message));
    },
    async waitForResume() {},
  };
}

function retryTestJob() {
  return {
    id: "retry-test",
    lastChapter: 3,
    chapters: {
      3: { label: "3", status: "pending", pagesDone: 0, pagesTotal: 0, reason: null },
    },
    skipped: 0,
    locked: 0,
    pages: 0,
    settings: {},
  };
}

test("processChapter retries a locked final chapter before skipping it", async () => {
  const store = retryTestStore();
  const job = retryTestJob();
  let calls = 0;

  await processChapter(store, job, 3, {}, () => {}, {
    fetcher: async () => {
      calls += 1;
      return { images: [], locked: true, blocked: false, notFound: false };
    },
    retryPolicy: { retries: 2, baseDelayMs: 0, respectCooldown: false },
  });

  assert.strictEqual(calls, 3);
  assert.strictEqual(job.locked, 1);
  assert.strictEqual(job.skipped, 1);
  assert.strictEqual(job.chapters[3].status, "skipped");
  assert.strictEqual(job.chapters[3].reason, "locked/premium");
  assert.strictEqual(store.log.filter((line) => line.includes("retrying")).length, 2);
  assert.match(store.log[0], /3: locked\/premium; retrying \(2\/3\)/);
});

test("processChapter retries rate-limited chapters before skipping them", async () => {
  const store = retryTestStore();
  const job = retryTestJob();
  let calls = 0;

  await processChapter(store, job, 3, {}, () => {}, {
    fetcher: async () => {
      calls += 1;
      throw Object.assign(new Error("too many requests"), { status: 429 });
    },
    retryPolicy: { retries: 2, baseDelayMs: 0, respectCooldown: false },
  });

  assert.strictEqual(calls, 3);
  assert.strictEqual(job.skipped, 1);
  assert.strictEqual(job.chapters[3].reason, "load failed (429)");
  assert.strictEqual(store.log.filter((line) => line.includes("retrying")).length, 2);
});

test("processChapter retries captcha-blocked chapters before skipping them", async () => {
  const store = retryTestStore();
  const job = retryTestJob();
  let calls = 0;

  await processChapter(store, job, 3, {}, () => {}, {
    fetcher: async () => {
      calls += 1;
      return { images: [], locked: false, blocked: true, notFound: false };
    },
    retryPolicy: { retries: 2, baseDelayMs: 0, respectCooldown: false },
  });

  assert.strictEqual(calls, 3);
  assert.strictEqual(job.skipped, 1);
  assert.strictEqual(job.chapters[3].reason, "blocked by captcha");
  assert.strictEqual(store.log.filter((line) => line.includes("retrying")).length, 2);
});
