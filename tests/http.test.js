"use strict";

const { test } = require("node:test");
const assert = require("node:assert");

const { fetchPageSmart, htmlFromFetchResult } = require("../src/scraper/http");
const { globalThrottle } = require("../src/jobs/globalThrottle");

test("htmlFromFetchResult converts buffers to strings", () => {
  assert.strictEqual(
    htmlFromFetchResult({ status: 200, data: Buffer.from("<html></html>") }, "https://site.test"),
    "<html></html>",
  );
});

test("htmlFromFetchResult reports fetch errors with status and code", () => {
  assert.throws(
    () => htmlFromFetchResult({ error: 503, status: 503, data: "" }, "https://site.test"),
    (err) => {
      assert.match(err.message, /Could not fetch https:\/\/site\.test: 503/);
      assert.strictEqual(err.status, 503);
      assert.strictEqual(err.code, 503);
      return true;
    },
  );
});

test("htmlFromFetchResult reports Cloudflare blocks", () => {
  assert.throws(
    () =>
      htmlFromFetchResult(
        { status: 403, data: Buffer.from(""), cloudflareBlock: true },
        "https://site.test",
      ),
    (err) => {
      assert.match(err.message, /blocked by Cloudflare/);
      assert.strictEqual(err.cloudflareBlock, true);
      return true;
    },
  );
});

test("htmlFromFetchResult rejects empty responses", () => {
  assert.throws(
    () => htmlFromFetchResult({ status: 200, data: "   " }, "https://site.test"),
    /Empty response from https:\/\/site\.test/,
  );
});

test("fetchPageSmart preserves a safe body on failed requests", async () => {
  const original = globalThrottle.run;
  globalThrottle.run = async () => {
    const err = new Error("offline");
    err.code = "ENOTFOUND";
    throw err;
  };
  try {
    const res = await fetchPageSmart("https://site.test", { attempts: 1 });
    assert.strictEqual(res.error, "ENOTFOUND");
    assert.strictEqual(res.data, "");
    assert.deepStrictEqual(res.headers, {});
  } finally {
    globalThrottle.run = original;
  }
});
