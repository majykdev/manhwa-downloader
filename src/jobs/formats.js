"use strict";

function selectedFormats(job) {
  const value = job?.settings?.exportFormat;
  const format = typeof value === "string" ? value.trim().toLowerCase() : "pdf";
  const normalized = ["pdf", "cbz", "both"].includes(format) ? format : "pdf";
  if (normalized === "both") return ["pdf", "cbz"];
  if (normalized === "cbz" || (!job?.pdfPath && job?.cbzPath)) return ["cbz"];
  return ["pdf"];
}

module.exports = { selectedFormats };
