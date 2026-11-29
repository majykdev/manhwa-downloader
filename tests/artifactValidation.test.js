"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  tempArtifactPath,
  removeTempArtifact,
  commitArtifact,
  validateArtifact,
} = require("../src/jobs/artifactValidation");
const { CbzBuilder } = require("../src/cbz/builder");

function validPdf() {
  return "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";
}

function withTempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "artifact-validation-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("atomic temp helpers rename and clean up", (t) => {
  const dir = withTempDir(t);
  const target = path.join(dir, "book.pdf");
  const temp = tempArtifactPath(target);
  fs.writeFileSync(temp, "bytes");
  commitArtifact(temp, target);
  assert.strictEqual(fs.existsSync(target), true);
  assert.strictEqual(fs.existsSync(temp), false);
  removeTempArtifact(temp);
  assert.strictEqual(fs.existsSync(temp), false);
});

test("PDF validation accepts a readable structural PDF", async (t) => {
  const dir = withTempDir(t);
  const target = path.join(dir, "book.pdf");
  fs.writeFileSync(target, validPdf());
  const result = await validateArtifact(target, "pdf", { pages: 1 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.pageCount, 1);
  assert.strictEqual(result.headerOk, true);
  assert.strictEqual(result.trailerOk, true);
});

test("PDF validation rejects empty, truncated, and short PDFs", async (t) => {
  const dir = withTempDir(t);
  const empty = path.join(dir, "empty.pdf");
  const truncated = path.join(dir, "truncated.pdf");
  const short = path.join(dir, "short.pdf");
  fs.writeFileSync(empty, "");
  fs.writeFileSync(truncated, validPdf().replace("%%EOF", ""));
  fs.writeFileSync(short, validPdf());

  const emptyResult = await validateArtifact(empty, "pdf");
  assert.strictEqual(emptyResult.ok, false);
  assert.match(emptyResult.reasons.join(" "), /empty/);

  const truncatedResult = await validateArtifact(truncated, "pdf");
  assert.strictEqual(truncatedResult.ok, false);
  assert.match(truncatedResult.reasons.join(" "), /trailer/);

  const shortResult = await validateArtifact(short, "pdf", { pages: 2 });
  assert.strictEqual(shortResult.ok, false);
  assert.match(shortResult.reasons.join(" "), /expected at least 2/);
});

test("CBZ validation accepts a built archive and rejects corrupt files", async (t) => {
  const dir = withTempDir(t);
  const target = path.join(dir, "book.cbz");
  const builder = new CbzBuilder(target);
  await builder.addBuffer("001.jpg", Buffer.from("image"));
  await builder.finish();

  const result = await validateArtifact(target, "cbz", { entries: 1 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.entryCount, 1);
  assert.strictEqual(fs.readdirSync(dir).some((name) => name.includes(".tmp")), false);

  const corrupt = path.join(dir, "corrupt.cbz");
  fs.writeFileSync(corrupt, "not a zip");
  const corruptResult = await validateArtifact(corrupt, "cbz");
  assert.strictEqual(corruptResult.ok, false);
  assert.match(corruptResult.reasons.join(" "), /unreadable/);
});
