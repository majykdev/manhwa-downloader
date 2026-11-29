"use strict";

const { test } = require("node:test");
const assert = require("node:assert");

const {
  classifyFetchOutcome,
  retryDelayMs,
  MAX_BACKOFF_MS,
} = require("../src/jobs/chapterRetry");

test("chapter retry classification covers locked, captcha, and rate-limit statuses", () => {
  assert.strictEqual(classifyFetchOutcome({ outcome: { locked: true, images: [] } }), "locked");
  assert.strictEqual(classifyFetchOutcome({ outcome: { blocked: true } }), "rate-limit");
  for (const status of [403, 429, 503, 520]) {
    assert.strictEqual(classifyFetchOutcome({ error: { status } }), "rate-limit");
  }
  assert.strictEqual(classifyFetchOutcome({ error: { status: 404 } }), null);
  assert.strictEqual(classifyFetchOutcome({ outcome: { notFound: true } }), null);
  assert.strictEqual(classifyFetchOutcome({ outcome: { images: [] } }), null);
});

test("chapter retry backoff grows, respects cooldown, and caps", () => {
  assert.strictEqual(retryDelayMs(1, { baseDelayMs: 2000 }), 2000);
  assert.strictEqual(retryDelayMs(2, { baseDelayMs: 2000 }), 4000);
  assert.strictEqual(
    retryDelayMs(2, { baseDelayMs: 2000, cooldownRemainingMs: 9000 }),
    9000,
  );
  assert.strictEqual(retryDelayMs(10, { baseDelayMs: 2000 }), MAX_BACKOFF_MS);
});
