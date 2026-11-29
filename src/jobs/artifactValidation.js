"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const yauzl = require("yauzl");

const PAGE_RE = /\/Type\s*\/Page\b/g;

function tempArtifactPath(outputPath) {
  const dir = path.dirname(outputPath);
  const base = path.basename(outputPath);
  return path.join(dir, `${base}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`);
}

function removeTempArtifact(tempPath) {
  try {
    fs.rmSync(tempPath, { force: true });
  } catch {}
}

function commitArtifact(tempPath, outputPath) {
  fs.renameSync(tempPath, outputPath);
}

async function pdfInfo(filePath, expected = {}) {
  const reasons = [];
  const stat = fs.statSync(filePath);
  if (!stat.size) reasons.push("PDF file is empty.");

  const fd = fs.openSync(filePath, "r");
  const headSize = Math.min(1024, stat.size);
  const head = Buffer.alloc(headSize);
  fs.readSync(fd, head, 0, headSize, 0);
  const tailSize = Math.min(4096, stat.size);
  const tail = Buffer.alloc(tailSize);
  fs.readSync(fd, tail, 0, tailSize, Math.max(0, stat.size - tailSize));
  fs.closeSync(fd);

  const headerOk = head.includes("%PDF-");
  const trailerOk = tail.includes("%%EOF");
  if (!headerOk) reasons.push("PDF header is missing.");
  if (!trailerOk) reasons.push("PDF trailer is missing.");

  let pageCount = 0;
  let carry = "";
  for await (const chunk of fs.createReadStream(filePath, { encoding: "utf8", highWaterMark: 65536 })) {
    const text = carry + chunk;
    const matches = [...text.matchAll(PAGE_RE)];
    for (const match of matches) {
      if (match.index + match[0].length > carry.length) pageCount += 1;
    }
    const lastEnd = matches.length
      ? matches[matches.length - 1].index + matches[matches.length - 1][0].length
      : 0;
    carry = text.slice(Math.max(lastEnd, text.length - 32));
  }

  const expectedPages = Number(expected.pages) || 0;
  if (pageCount < 1) reasons.push("PDF has no readable pages.");
  if (expectedPages > 0 && pageCount < expectedPages) {
    reasons.push(`PDF has ${pageCount} pages; expected at least ${expectedPages}.`);
  }

  return {
    ok: reasons.length === 0,
    format: "pdf",
    sizeBytes: stat.size,
    pageCount,
    expectedPages,
    headerOk,
    trailerOk,
    checkedAt: Date.now(),
    reasons,
  };
}

async function cbzInfo(filePath, expected = {}) {
  const reasons = [];
  const stat = fs.statSync(filePath);
  if (!stat.size) reasons.push("CBZ file is empty.");
  if (!stat.size) {
    return {
      ok: false,
      format: "cbz",
      sizeBytes: 0,
      entryCount: 0,
      expectedEntries: Number(expected.entries) || 0,
      checkedAt: Date.now(),
      reasons,
    };
  }

  const result = await new Promise((resolve, reject) => {
    let entryCount = 0;
    let settled = false;
    let zipRef = null;
    let closed = false;
    const closeZip = () => {
      if (!zipRef || closed) return;
      closed = true;
      try {
        zipRef.close();
      } catch {}
    };
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      if (err) closeZip();
      if (err) reject(err);
      else resolve(value);
    };
    yauzl.open(filePath, { lazyEntries: true, autoClose: false }, (openErr, zip) => {
      if (openErr) return finish(openErr);
      zipRef = zip;
      zip.on("error", finish);
      zip.on("entry", (entry) => {
        if (/\/$/.test(entry.fileName)) {
          zip.readEntry();
          return;
        }
        entryCount += 1;
        zip.openReadStream(entry, (streamErr, stream) => {
          if (streamErr) return finish(streamErr);
          stream.on("error", finish);
          stream.on("end", () => zip.readEntry());
          stream.resume();
        });
      });
      zip.on("end", () => {
        closeZip();
        finish(null, entryCount);
      });
      zip.readEntry();
    });
  }).catch((err) => {
    reasons.push(`CBZ archive is unreadable: ${err.message}`);
    return 0;
  });

  const expectedEntries = Number(expected.entries) || 0;
  if (result < 1) reasons.push("CBZ archive has no readable files.");
  if (expectedEntries > 0 && result !== expectedEntries) {
    reasons.push(`CBZ has ${result} files; expected ${expectedEntries}.`);
  }

  return {
    ok: reasons.length === 0,
    format: "cbz",
    sizeBytes: stat.size,
    entryCount: result,
    expectedEntries,
    checkedAt: Date.now(),
    reasons,
  };
}

async function validateArtifact(filePath, format, expected = {}) {
  const normalized = String(format || "").toLowerCase();
  if (normalized === "pdf") return pdfInfo(filePath, expected);
  if (normalized === "cbz") return cbzInfo(filePath, expected);
  return {
    ok: false,
    format: normalized,
    sizeBytes: 0,
    checkedAt: Date.now(),
    reasons: [`Unsupported artifact format: ${format}`],
  };
}

function validationReasons(validation) {
  if (!validation) return [];
  return Array.isArray(validation.reasons) ? validation.reasons : [];
}

module.exports = {
  tempArtifactPath,
  removeTempArtifact,
  commitArtifact,
  validateArtifact,
  validationReasons,
};
