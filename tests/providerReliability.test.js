"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { createProviderReliability } = require("../src/jobs/providerReliability");

function withReliability(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "provider-reliability-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return createProviderReliability(dir);
}

test("provider reliability records outcomes with dedupe", (t) => {
  const reliability = withReliability(t);
  assert.strictEqual(
    reliability.recordOutcome({
      jobId: "job1",
      chapterKey: 1,
      providerIds: ["a", "b"],
      status: "done",
    }),
    true,
  );
  assert.strictEqual(
    reliability.recordOutcome({
      jobId: "job1",
      chapterKey: 1,
      providerIds: ["a", "b"],
      status: "skipped",
      reason: "no pages found",
    }),
    false,
  );
  assert.strictEqual(
    reliability.recordOutcome({
      jobId: "job2",
      chapterKey: 1,
      providerIds: ["a"],
      status: "skipped",
      reason: "blocked by captcha",
    }),
    true,
  );
  assert.strictEqual(
    reliability.recordOutcome({
      jobId: "job2",
      chapterKey: 2,
      providerIds: ["b"],
      status: "skipped",
      reason: "locked/premium",
    }),
    true,
  );

  const summary = reliability.summary(["a", "b"]);
  assert.strictEqual(summary.a.successes, 1);
  assert.strictEqual(summary.a.failures, 1);
  assert.strictEqual(summary.a.reasons["blocked by captcha"], 1);
  assert.strictEqual(summary.a.reasons.failed, undefined);
  assert.strictEqual(summary.b.successes, 1);
  assert.strictEqual(summary.b.skipped, 1);
  assert.strictEqual(summary.b.reasons["locked/premium"], 1);
});

test("provider reliability reloads from disk", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "provider-reliability-reload-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const first = createProviderReliability(dir);
  first.recordOutcome({
    jobId: "job1",
    chapterKey: 1,
    providerIds: ["x"],
    status: "done",
  });
  const second = createProviderReliability(dir);
  assert.strictEqual(second.summary(["x"]).x.successes, 1);
  assert.strictEqual(fs.existsSync(path.join(dir, "provider-reliability.json")), true);
});
