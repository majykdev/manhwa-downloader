"use strict";

const { test } = require("node:test");
const assert = require("node:assert");

const {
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
  normalizeExportFormat,
  normalizeImageResolutionScale,
} = require("../src/routes/api");

test("publicDiscovery exposes a common chapter list with cover and keys", () => {
  const discovery = {
    kind: "generic",
    title: "Example",
    coverUrl: "https://example.com/cover.jpg",
    requestedRange: { startChapter: null, endChapter: null },
    providers: [],
    log: ["found chapters"],
    chapters: [
      { key: "0", number: 0, label: "Prologue", url: "https://example.com/chapter/0", options: [] },
      { key: "1", number: 1, label: "Chapter 1", url: "https://example.com/chapter/1", options: [] },
    ],
  };

  const result = publicDiscovery(discovery, "token123");
  assert.strictEqual(result.detectedKind, "generic");
  assert.strictEqual(result.discoveryToken, "token123");
  assert.strictEqual(result.coverUrl, "https://example.com/cover.jpg");
  assert.deepStrictEqual(
    result.chapters.map((chapter) => chapter.key),
    ["0", "1"],
  );
  assert.strictEqual(result.chapters[1].label, "Chapter 1");
  assert.deepStrictEqual(result.defaults.excludedPartKeys, []);
});

test("makeAsuraPreview builds prologue and numbered chapter URLs", () => {
  const chapters = makeAsuraPreview(
    { firstChapter: 1, lastChapter: 3 },
    { slug: "example-series" },
  );
  assert.deepStrictEqual(
    chapters.map((chapter) => chapter.url),
    [
      "https://asurascans.com/comics/example-series/chapter/0",
      "https://asurascans.com/comics/example-series/chapter/1",
      "https://asurascans.com/comics/example-series/chapter/2",
      "https://asurascans.com/comics/example-series/chapter/3",
    ],
  );
});

test("makeGenericPreview keeps discovered URLs and chapter numbers", () => {
  const chapters = makeGenericPreview({
    chapters: [
      { url: "https://example.com/chapter/1", num: 1 },
      { url: "https://example.com/chapter/7", num: 7 },
    ],
  });
  assert.deepStrictEqual(chapters.map((chapter) => chapter.key), ["1", "7"]);
  assert.deepStrictEqual(chapters.map((chapter) => chapter.label), ["Chapter 1", "Chapter 7"]);
});

test("normalizeChapterEdits validates URLs and scans added chapter numbers", () => {
  const edits = normalizeChapterEdits(
    {
      chapterUrlOverrides: { "1": "https://mirror.example/chapter/1" },
      addedChapters: [{ url: "https://example.com/chapter/9" }],
    },
    { startChapter: null, endChapter: null },
  );

  assert.deepStrictEqual(edits.overrides, { "1": "https://mirror.example/chapter/1" });
  assert.strictEqual(edits.added.length, 1);
  assert.strictEqual(edits.added[0].number, 9);
  assert.strictEqual(edits.added[0].key, "added:9");
});

test("normalizeChapterEdits rejects invalid custom chapter URLs", () => {
  assert.throws(
    () => normalizeChapterEdits({ chapterUrlOverrides: { "1": "javascript:alert(1)" } }, {}),
    /Invalid custom chapter URL/,
  );
});

test("normalizeExcludedPartKeys validates and deduplicates subchapter keys", () => {
  assert.deepStrictEqual(normalizeExcludedPartKeys(["2:2.5", "2:2.5", "40:40"]), ["2:2.5", "40:40"]);
  assert.throws(() => normalizeExcludedPartKeys("2:2.5"), /Excluded part keys must be a list/);
  assert.throws(() => normalizeExcludedPartKeys(["javascript"]), /must look like/);
});

test("buildPreviewJobSpec applies overrides, added chapters, and custom prologue", () => {
  const discovery = {
    title: "Example",
    coverUrl: "https://example.com/cover.jpg",
    chapters: [
      { key: "0", number: 0, label: "Prologue", url: "https://example.com/chapter/0" },
      { key: "1", number: 1, label: "Chapter 1", url: "https://example.com/chapter/1" },
      { key: "3", number: 3, label: "Chapter 3", url: "https://example.com/chapter/3" },
    ],
  };
  const edits = normalizeChapterEdits(
    {
      chapterUrlOverrides: {
        "1": "https://mirror.example/chapter/1",
        "0": "https://mirror.example/chapter/0",
      },
      addedChapters: [{ url: "https://example.com/chapter/2" }],
    },
    { startChapter: null, endChapter: null },
  );

  const spec = buildPreviewJobSpec(discovery, edits, { startChapter: null, endChapter: null });
  assert.deepStrictEqual(spec.chapterUrls, [
    "https://mirror.example/chapter/1",
    "https://example.com/chapter/2",
    "https://example.com/chapter/3",
  ]);
  assert.strictEqual(spec.prologueUrl, "https://mirror.example/chapter/0");
  assert.deepStrictEqual(
    spec.chapterMeta.map((meta) => meta.label),
    ["Chapter 1", "Chapter 2", "Chapter 3"],
  );
});

test("applyEditsToAtsuSpec replaces whole chapters, parts, and added chapters", () => {
  const spec = {
    chapterUrls: ["https://atsu.moe/read/a/1", "https://atsu.moe/read/a/2"],
    chapterMeta: [
      { number: 1, label: "1", url: "https://atsu.moe/read/a/1" },
      { number: 2, label: "2 (2 + 2.5)", detail: "Chapters 2 + 2.5", parts: [2, 2.5], partNumbers: [2, 2.5], combined: true },
    ],
    chapterParts: {
      1: ["https://atsu.moe/read/a/2", "https://atsu.moe/read/a/2-5"],
    },
    prologueUrl: "https://atsu.moe/read/a/0",
  };
  const edits = normalizeChapterEdits(
    {
      chapterUrlOverrides: {
        "1": "https://other.example/chapter/1",
        "2:2.5": "https://other.example/chapter/2-5",
        "0": "https://other.example/chapter/0",
      },
      addedChapters: [{ url: "https://example.com/chapter/9" }],
    },
    { startChapter: null, endChapter: null },
  );

  applyEditsToAtsuSpec(spec, edits);
  assert.strictEqual(spec.chapterUrls[0], "https://other.example/chapter/1");
  assert.strictEqual(spec.chapterParts[1][1], "https://other.example/chapter/2-5");
  assert.strictEqual(spec.prologueUrl, "https://other.example/chapter/0");
  assert.strictEqual(spec.chapterUrls[2], "https://example.com/chapter/9");
});

test("publicDiscovery exposes discovered chapter numbers for gap checks", () => {
  const discovery = {
    kind: "asura",
    title: "Example",
    requestedRange: { startChapter: null, endChapter: null },
    providers: [],
    log: [],
    raw: { chapterNumbers: [0, 1, 2, 3] },
    chapters: [
      { key: "0", number: 0, label: "Prologue", url: "https://example.com/chapter/0", options: [] },
      { key: "1", number: 1, label: "Chapter 1", url: "https://example.com/chapter/1", options: [] },
    ],
  };
  assert.deepStrictEqual(publicDiscovery(discovery, "token").chapterNumbers, [0, 1, 2, 3]);
  assert.deepStrictEqual(discoveryChapterNumbers(discovery, []), [0, 1, 2, 3]);
});

test("normalizeChapterKeys and filterJobSpec keep only requested logical chapters", () => {
  assert.deepStrictEqual(normalizeChapterKeys([1, "2", 2.9, "bad", 0]), [1, 2]);
  assert.throws(() => normalizeChapterKeys("1"), /list/);

  const spec = {
    chapterUrls: {
      1: "https://example.com/chapter/1",
      2: "https://example.com/chapter/2",
      3: "https://example.com/chapter/3",
    },
    chapterMeta: {
      1: { number: 1 },
      2: { number: 2 },
      3: { number: 3 },
    },
    chapterParts: {},
  };
  assert.deepStrictEqual(Object.keys(filterJobSpec(spec, [2]).chapterUrls), ["2"]);
});

test("export format settings normalize to PDF, CBZ, or both", () => {
  assert.strictEqual(normalizeExportFormat("PDF"), "pdf");
  assert.strictEqual(normalizeExportFormat(" cbz "), "cbz");
  assert.strictEqual(normalizeExportFormat("Both"), "both");
  assert.strictEqual(normalizeExportFormat("epub"), "pdf");
  assert.strictEqual(normalizeExportFormat(null), "pdf");
});

test("image resolution settings normalize to fixed steps", () => {
  assert.strictEqual(normalizeImageResolutionScale("1"), 1);
  assert.strictEqual(normalizeImageResolutionScale(1.3), 1.25);
  assert.strictEqual(normalizeImageResolutionScale("1.9"), 2);
  assert.strictEqual(normalizeImageResolutionScale(5), 2);
  assert.strictEqual(normalizeImageResolutionScale("bad"), 1);
});

test("retry URL overrides validate keys and http(s) links", () => {
  const overrides = normalizeRetryChapterUrlOverrides(
    { 2: " https://example.com/chapter/2 " },
    [2],
  );
  assert.deepStrictEqual(overrides, { 2: "https://example.com/chapter/2" });
  assert.deepStrictEqual(normalizeRetryChapterUrlOverrides(null, [2]), {});
  assert.throws(
    () => normalizeRetryChapterUrlOverrides({ 3: "https://example.com/3" }, [2]),
    /not selected/,
  );
  assert.throws(
    () => normalizeRetryChapterUrlOverrides({ 2: "ftp://example.com/2" }, [2]),
    /Invalid custom chapter URL/,
  );
  assert.deepStrictEqual(normalizeRetryChapterKeysWithPrologue(), [0, 1]);
});

function normalizeRetryChapterKeysWithPrologue() {
  return normalizeChapterKeys([0, 1], { allowPrologue: true });
}

test("applying a retry URL override replaces a single chapter link and clears Atsu parts", () => {
  const job = {
    chapterUrls: ["https://atsu.moe/read/a/1a", "https://atsu.moe/read/a/2"],
    chapterMeta: [
      { number: 1, url: "https://atsu.moe/read/a/1a" },
      { number: 2, url: "https://atsu.moe/read/a/2" },
    ],
    chapterParts: {
      0: ["https://atsu.moe/read/a/1a", "https://atsu.moe/read/a/1b"],
      1: ["https://atsu.moe/read/a/2"],
    },
    chapters: {
      1: { status: "skipped", reason: "locked/premium" },
    },
  };

  applyRetryChapterUrlOverrides(job, { 1: "https://example.com/replacement/1" });

  assert.strictEqual(job.chapterUrls[0], "https://example.com/replacement/1");
  assert.strictEqual(job.chapterMeta[0].url, "https://example.com/replacement/1");
  assert.strictEqual(job.chapterParts[0], undefined);
  assert.strictEqual(job.chapters[1].url, "https://example.com/replacement/1");
  assert.strictEqual(job.chapterUrls[1], "https://atsu.moe/read/a/2");
});
