"use strict";

const RATE_LIMIT_STATUSES = new Set([403, 429, 503, 520]);
const MAX_BACKOFF_MS = 15_000;

function isRateLimitError(err) {
  if (!err) return false;
  const status = Number(err.status ?? err.response?.status);
  return RATE_LIMIT_STATUSES.has(status) || Boolean(err.cloudflareBlock);
}

function classifyFetchOutcome({ error = null, outcome = null } = {}) {
  if (error && isRateLimitError(error)) return "rate-limit";
  if (outcome && outcome.blocked) return "rate-limit";
  if (outcome && outcome.locked) return "locked";
  return null;
}

function retryDelayMs(attempt, { baseDelayMs = 0, cooldownRemainingMs = 0 } = {}) {
  const step = Math.max(0, Math.floor(Number(attempt) || 1) - 1);
  const exponential = Math.max(0, Number(baseDelayMs) || 0) * 2 ** step;
  const cooldown = Math.max(0, Number(cooldownRemainingMs) || 0);
  return Math.min(MAX_BACKOFF_MS, Math.max(exponential, cooldown));
}

module.exports = {
  RATE_LIMIT_STATUSES,
  MAX_BACKOFF_MS,
  isRateLimitError,
  classifyFetchOutcome,
  retryDelayMs,
};
