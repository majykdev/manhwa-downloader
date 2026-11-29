"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const config = require("../config");

const MAX_SEEN = 5000;
const MAX_RECENT = 20;

function blankProvider() {
  return {
    successes: 0,
    failures: 0,
    skipped: 0,
    reasons: {},
    lastSuccessAt: null,
    lastFailureAt: null,
    recent: [],
  };
}

function createProviderReliability(dataDir = config.DATA_DIR) {
  const filePath = path.join(dataDir, "provider-reliability.json");
  fs.mkdirSync(dataDir, { recursive: true });

  function read() {
    try {
      const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (!data || typeof data !== "object") throw new Error("bad reliability file");
      return {
        providers: data.providers && typeof data.providers === "object" ? data.providers : {},
        seen: Array.isArray(data.seen) ? data.seen : [],
      };
    } catch {
      return { providers: {}, seen: [] };
    }
  }

  function write(data) {
    const temp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(data));
    fs.renameSync(temp, filePath);
  }

  function recordOutcome({ jobId, chapterKey, providerIds, status, reason, at = Date.now() }) {
    const ids = [...new Set((Array.isArray(providerIds) ? providerIds : [providerIds]).filter(Boolean).map(String))];
    if (!jobId || chapterKey == null || ids.length === 0) return false;

    const data = read();
    const key = `${jobId}:${chapterKey}`;
    if (data.seen.includes(key)) return false;
    data.seen.push(key);
    if (data.seen.length > MAX_SEEN) data.seen.splice(0, data.seen.length - MAX_SEEN);

    const normalizedReason = reason ? String(reason) : "failed";
    const storedReason = status === "done" ? null : normalizedReason;
    for (const id of ids) {
      const entry = data.providers[id] || blankProvider();
      if (status === "done") {
        entry.successes += 1;
        entry.lastSuccessAt = at;
      } else if (/locked\/premium/i.test(normalizedReason)) {
        entry.skipped += 1;
      } else {
        entry.failures += 1;
        entry.lastFailureAt = at;
      }
      if (storedReason) entry.reasons[storedReason] = (entry.reasons[storedReason] || 0) + 1;
      entry.recent.push({ jobId, chapterKey, status, reason: storedReason, at });
      if (entry.recent.length > MAX_RECENT) entry.recent.splice(0, entry.recent.length - MAX_RECENT);
      data.providers[id] = entry;
    }
    write(data);
    return true;
  }

  function summary(providerIds = null) {
    const data = read();
    const ids = providerIds
      ? [...new Set((Array.isArray(providerIds) ? providerIds : [providerIds]).filter(Boolean).map(String))]
      : Object.keys(data.providers);
    const result = {};
    for (const id of ids) {
      const entry = data.providers[id] || blankProvider();
      result[id] = {
        successes: entry.successes || 0,
        failures: entry.failures || 0,
        skipped: entry.skipped || 0,
        reasons: entry.reasons || {},
        lastSuccessAt: entry.lastSuccessAt || null,
        lastFailureAt: entry.lastFailureAt || null,
        recent: Array.isArray(entry.recent) ? entry.recent.slice(-5) : [],
      };
    }
    return result;
  }

  return { filePath, recordOutcome, summary, read, write };
}

module.exports = { createProviderReliability, providerReliability: createProviderReliability() };
