"use strict";

const form = document.getElementById("scrape-form");
const urlInput = document.getElementById("url");
const startBtn = document.getElementById("start-btn");
const errorBox = document.getElementById("error");
const progressBox = document.getElementById("progress");
const statusLabel = document.getElementById("status-label");
const chapterLabel = document.getElementById("chapter-label");
const barFill = document.getElementById("bar-fill");
const stats = document.getElementById("stats");
const logBox = document.getElementById("log");
const chapterListBox = document.getElementById("chapter-list");
const downloadBox = document.getElementById("download");
const downloadLink = document.getElementById("download-link");
const downloadCbzLink = document.getElementById("download-cbz-link");
const downloadReceipt = document.getElementById("download-receipt");
const detailManifests = document.getElementById("detail-manifests");
const imageResolutionInput = document.getElementById("image-resolution");
const imageResolutionValue = document.getElementById("image-resolution-value");
const jobActionsBox = document.getElementById("job-actions");
const pauseBtn = document.getElementById("pause-btn");
const detailTitle = document.getElementById("detail-title");
const detailMeta = document.getElementById("detail-meta");
const jobsNewBtn = document.getElementById("jobs-new");
const jobsListBox = document.getElementById("jobs-list");
const jobsEmpty = document.getElementById("jobs-empty");
const archiveToggle = document.getElementById("archive-toggle");
const archiveListBox = document.getElementById("archive-list");
const archiveCount = document.getElementById("archive-count");
const archiveDeleteModal = document.getElementById("archive-delete-modal");
const archiveDeleteText = document.getElementById("archive-delete-text");
const archiveDeleteCancel = document.getElementById("archive-delete-cancel");
const archiveDeleteConfirm = document.getElementById("archive-delete-confirm");
const throttleStatusBox = document.getElementById("throttle-status");
const throttleProfileLabel = document.getElementById("throttle-profile");
const throttleDetailLabel = document.getElementById("throttle-detail");
const throttleCooldownLabel = document.getElementById("throttle-cooldown");
const firstChapterBox = document.getElementById("first-chapter");
const firstChapterForm = document.getElementById("first-chapter-form");
const firstChapterUrlInput = document.getElementById("first-chapter-url");
const firstChapterBtn = document.getElementById("first-chapter-btn");
const retryBox = document.getElementById("retry");
const retryBtn = document.getElementById("retry-btn");
const debugLogBox = document.getElementById("debug-log");
const debugClearBtn = document.getElementById("debug-clear");
const detectedBox = document.getElementById("detected");
const detectedKind = document.getElementById("detected-kind");
const sourcesPanel = document.getElementById("sources-panel");
const sourcesTitle = document.getElementById("sources-title");
const sourcesSummary = document.getElementById("sources-summary");
const sourcesAuto = document.getElementById("sources-auto");
const sourcesCancel = document.getElementById("sources-cancel");
const sourcesStart = document.getElementById("sources-start");
const sourceListBox = document.getElementById("source-list");
const chapterSourceListBox = document.getElementById("chapter-source-list");
const sourceControls = document.getElementById("source-controls");
const reviewListBox = document.getElementById("review-list");
const addChapterForm = document.getElementById("add-chapter-form");
const addChapterUrlInput = document.getElementById("add-chapter-url");
const addChapterNumberInput = document.getElementById("add-chapter-number");
const addChapterBtn = document.getElementById("add-chapter-btn");
const reviewCoverUrlInput = document.getElementById("review-cover-url");
const coverApplyBtn = document.getElementById("cover-apply-btn");
const coverApplyStatus = document.getElementById("cover-apply-status");
const coverFileInput = document.getElementById("cover-file");
const coverUploadStatus = document.getElementById("cover-upload-status");
const coverPreview = document.getElementById("cover-preview");
const resumeBox = document.getElementById("resume");
const resumeBtn = document.getElementById("resume-btn");
const detailGapsBox = document.getElementById("detail-gaps");
const detailGapsText = document.getElementById("detail-gaps-text");
const detailGapsBtn = document.getElementById("detail-gaps-btn");
const retryModal = document.getElementById("retry-modal");
const retryModalDesc = document.getElementById("retry-modal-desc");
const retryListBox = document.getElementById("retry-list");
const retryCancelBtn = document.getElementById("retry-cancel");
const retryRescanBtn = document.getElementById("retry-rescan");
const retrySelectedBtn = document.getElementById("retry-selected");
const duplicateModal = document.getElementById("duplicate-modal");
const duplicateText = document.getElementById("duplicate-text");
const duplicateArchiveBtn = document.getElementById("duplicate-archive");
const duplicateCancelBtn = document.getElementById("duplicate-cancel");
const duplicateContinueBtn = document.getElementById("duplicate-continue");
const jobsImportBtn = document.getElementById("jobs-import");
const importModal = document.getElementById("import-modal");
const importText = document.getElementById("import-text");
const importProgress = document.getElementById("import-progress");
const importIssues = document.getElementById("import-issues");
const importCancelBtn = document.getElementById("import-cancel");
const importStartBtn = document.getElementById("import-start");

const settingsBtn = document.getElementById("settings-btn");
const settingsMenu = document.getElementById("settings-menu");
const settingsClose = document.getElementById("settings-close");
const settingsApply = document.getElementById("settings-apply");
const startChapterInput = document.getElementById("start-chapter");
const endChapterInput = document.getElementById("end-chapter");
const chapterHyperlinksToggle = document.getElementById("chapter-hyperlinks");
const settingsModal = document.getElementById("settings-modal");
const settingsModalConfirm = document.getElementById("settings-modal-confirm");
const settingsModalCancel = document.getElementById("settings-modal-cancel");

const JOBS_KEY = "manhwa-downloader-jobs";
const DRAFTS_KEY = "manhwa-downloader-drafts";
const ARCHIVE_KEY = "manhwa-downloader-archive";
const SERIES_KEY = "manhwa-downloader-series";
const ARCHIVE_TTL_MS = 60 * 60 * 1000;
const ARCHIVE_DISCOVERY_TTL_MS = 10 * 60 * 1000;
const ARCHIVE_DISCOVERY_MAX = 3;
const ARCHIVE_LIMIT = 100;
const SERIES_LIMIT = 100;
const COVER_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
const ACTIVE_JOB_KEY = "manhwa-downloader-active-job";
const IMPORT_MAX_URLS = 20;
const ARCHIVE_META_FIELDS = [
  "artifacts",
  "validation",
  "warnings",
  "providers",
  "providerIds",
  "sourceUrls",
  "settingsSnapshot",
  "pdfPageCount",
  "cbzEntryCount",
  "imageCount",
  "chaptersInExport",
];
const archiveStartMeta = new Map();
const DEFAULT_SETTINGS = {
  startChapter: "",
  endChapter: "",
  concurrency: "auto",
  delay: "auto",
  globalThrottleProfile: "balanced",
  chapterHyperlinks: true,
  exportFormat: "pdf",
  imageResolutionScale: 1,
};

let settings = { ...DEFAULT_SETTINGS };
let draftSettings = { ...settings };
let settingsApplied = false;
let jobEventSource = null;
let debugEventSource = null;
let debugPollTimer = null;
let jobsPollTimer = null;
let pollingJobs = false;
let pendingConcurrency = null;
let pendingDiscovery = null;
let reviewState = null;
let sourceState = null;
let addChapterNumberAutoFilled = false;
let activeJobId = null;
let lastDebugId = 0;
let autoDiscoverTimer = null;
let discoveryGeneration = 0;
let archiveRerun = null;
let activeArchiveId = null;
let pendingArchiveDeleteId = null;
let currentDetailGapKeys = [];
let lastArchiveRenderCount = null;
let archiveDiscoveryActive = 0;
let pendingDuplicate = null;
let pendingImport = null;
let modalReturnFocus = null;
const jobs = new Map();
const chapterRows = new Map();
const archiveDiscoveryCache = new Map();
const archiveDiscoveryQueue = [];

function show(el) { el.classList.remove("hidden"); }
function hide(el) { el.classList.add("hidden"); }

function activeModalElement() {
  for (const modal of [duplicateModal, importModal, retryModal, archiveDeleteModal, settingsModal]) {
    if (modal && !modal.classList.contains("hidden")) return modal;
  }
  return null;
}

function rememberModalFocus() {
  modalReturnFocus = document.activeElement;
}

function restoreModalFocus() {
  if (modalReturnFocus && document.contains(modalReturnFocus)) modalReturnFocus.focus();
  modalReturnFocus = null;
}

function trapModalFocus(event, modal) {
  const focusables = [...modal.querySelectorAll("button:not([disabled]), textarea:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")]
    .filter((el) => el.offsetParent !== null);
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (!modal.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
    return;
  }
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function fitSourceTitle() {
  if (!sourcesTitle || sourcesTitle.clientWidth === 0) return;
  sourcesTitle.style.fontSize = "";
  for (const size of [14, 13, 12, 11]) {
    sourcesTitle.style.fontSize = `${size}px`;
    if (sourcesTitle.scrollWidth <= sourcesTitle.clientWidth) return;
  }
  sourcesTitle.style.fontSize = "11px";
}

function applyDetectedChapterNumber() {
  const url = addChapterUrlInput.value.trim();
  if (!url) {
    if (addChapterNumberAutoFilled) addChapterNumberInput.value = "";
    addChapterNumberAutoFilled = false;
    return;
  }
  if (!addChapterNumberAutoFilled && addChapterNumberInput.value.trim() !== "") return;
  const detected = extractReviewChapterNumber(url);
  addChapterNumberInput.value = detected === null ? "" : String(detected);
  addChapterNumberAutoFilled = detected !== null;
}

function normalizedSettings(value) {
  const merged = { ...DEFAULT_SETTINGS, ...(value || {}) };
  merged.chapterHyperlinks = merged.chapterHyperlinks !== false;
  if (!["safe", "balanced", "fast"].includes(merged.globalThrottleProfile)) {
    merged.globalThrottleProfile = "balanced";
  }
  if (!["pdf", "cbz", "both"].includes(merged.exportFormat)) merged.exportFormat = "pdf";
  const scale = Number(merged.imageResolutionScale);
  if (!Number.isFinite(scale)) {
    merged.imageResolutionScale = 1;
  } else {
    merged.imageResolutionScale = [1, 1.25, 1.5, 1.75, 2].reduce((best, step) =>
      Math.abs(step - scale) < Math.abs(best - scale) ? step : best,
    );
  }
  return merged;
}

function updateSettings(value) {
  const normalized = normalizedSettings(value);
  normalized.startChapter = null;
  normalized.endChapter = null;
  return normalized;
}

function resetSettingsApplied() {
  settingsApplied = false;
  settingsApply.textContent = "Apply";
  settingsApply.classList.remove("applied");
}

function markSettingsApplied() {
  settingsApplied = true;
  settingsApply.textContent = "✓ Applied!";
  settingsApply.classList.add("applied");
}

function renderSettings() {
  startChapterInput.value = draftSettings.startChapter ?? "";
  endChapterInput.value = draftSettings.endChapter ?? "";
  chapterHyperlinksToggle.setAttribute("aria-checked", String(draftSettings.chapterHyperlinks !== false));
  const scale = normalizedSettings(draftSettings).imageResolutionScale;
  if (imageResolutionInput) imageResolutionInput.value = String(scale);
  if (imageResolutionValue) {
    imageResolutionValue.textContent = scale === 1 ? "1× (current)" : `${scale}×`;
  }
  for (const key of ["exportFormat", "concurrency", "delay", "globalThrottleProfile"]) {
    const value = String(draftSettings[key] ?? (key === "exportFormat" ? "pdf" : "auto"));
    const label = document.getElementById(`${key}-value`);
    if (label) {
      label.textContent =
        key === "exportFormat"
          ? value === "pdf"
            ? "PDF"
            : value === "cbz"
              ? "CBZ"
              : "Both"
          : key === "globalThrottleProfile"
            ? value.charAt(0).toUpperCase() + value.slice(1)
            : value === "auto"
              ? "Auto"
              : key === "delay"
                ? `${value}ms`
                : value;
    }
    for (const option of document.querySelectorAll(`[data-select="${key}"] .select-option`)) {
      option.setAttribute("aria-selected", String(option.dataset.value === value));
    }
  }
}

function openSettings() {
  draftSettings = { ...settings };
  resetSettingsApplied();
  renderSettings();
  show(settingsMenu);
  settingsBtn.setAttribute("aria-expanded", "true");
}

function closeSettings() {
  hide(settingsMenu);
  if (!settingsModal.classList.contains("hidden")) {
    hide(settingsModal);
    restoreModalFocus();
  }
  closeAllSelects();
  pendingConcurrency = null;
  draftSettings = { ...settings };
  renderSettings();
  settingsBtn.setAttribute("aria-expanded", "false");
}

function closeAllSelects(except = null) {
  for (const root of document.querySelectorAll(".custom-select")) {
    if (root === except) continue;
    const options = root.querySelector(".select-options");
    const trigger = root.querySelector(".select-trigger");
    if (options) hide(options);
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  }
}

function applySetting(key, value) {
  draftSettings[key] = value;
  resetSettingsApplied();
  renderSettings();
}

function commitSettings() {
  const committed = normalizedSettings(draftSettings);
  settings = committed;
  draftSettings = { ...committed };
  const draft = activeDraft();
  if (draft) {
    draft.settings = { ...committed };
    syncActiveDraft();
  }
  markSettingsApplied();
  renderSettings();
}

function setupCustomSelect(key) {
  const root = document.querySelector(`.custom-select[data-select="${key}"]`);
  if (!root) return;
  const trigger = root.querySelector(".select-trigger");
  const optionsBox = root.querySelector(".select-options");
  const options = [...root.querySelectorAll(".select-option")];

  trigger.addEventListener("click", () => {
    const willOpen = optionsBox.classList.contains("hidden");
    closeAllSelects(root);
    if (willOpen) {
      show(optionsBox);
      trigger.setAttribute("aria-expanded", "true");
      const selected = options.find((option) => option.dataset.value === String(draftSettings[key]));
      (selected || options[0])?.focus();
    } else {
      hide(optionsBox);
      trigger.setAttribute("aria-expanded", "false");
    }
  });

  for (const option of options) {
    option.addEventListener("click", () => {
      hide(optionsBox);
      trigger.setAttribute("aria-expanded", "false");
      const value = option.dataset.value;
      if (key === "concurrency" && (value === "3" || value === "4") && String(draftSettings.concurrency) !== value) {
        pendingConcurrency = value;
        modalReturnFocus = trigger;
        show(settingsModal);
        settingsModalConfirm.focus();
        return;
      }
      applySetting(key, value);
    });
  }

  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      hide(optionsBox);
      trigger.setAttribute("aria-expanded", "false");
      trigger.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const index = options.indexOf(document.activeElement);
    if (index === -1) return;
    event.preventDefault();
    const delta = event.key === "ArrowDown" ? 1 : -1;
    options[(index + delta + options.length) % options.length].focus();
  });
}

settingsBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  const openSelect = document.querySelector(".custom-select .select-options:not(.hidden)");
  if (openSelect) {
    closeAllSelects();
    return;
  }
  if (settingsMenu.classList.contains("hidden")) openSettings();
  else closeSettings();
});
settingsClose.addEventListener("click", () => closeSettings());
settingsApply.addEventListener("click", () => {
  commitSettings();
  closeAllSelects();
});
settingsModalCancel.addEventListener("click", (event) => {
  event.stopPropagation();
  pendingConcurrency = null;
  hide(settingsModal);
  restoreModalFocus();
  renderSettings();
});
settingsModalConfirm.addEventListener("click", (event) => {
  event.stopPropagation();
  if (pendingConcurrency) applySetting("concurrency", pendingConcurrency);
  pendingConcurrency = null;
  hide(settingsModal);
  restoreModalFocus();
});
startChapterInput.addEventListener("input", () => applySetting("startChapter", startChapterInput.value.trim()));
endChapterInput.addEventListener("input", () => applySetting("endChapter", endChapterInput.value.trim()));
chapterHyperlinksToggle.addEventListener("click", () => {
  applySetting("chapterHyperlinks", chapterHyperlinksToggle.getAttribute("aria-checked") !== "true");
});
imageResolutionInput?.addEventListener("input", () => {
  applySetting("imageResolutionScale", Number(imageResolutionInput.value));
});
setupCustomSelect("exportFormat");
setupCustomSelect("concurrency");
setupCustomSelect("delay");
setupCustomSelect("globalThrottleProfile");

document.addEventListener("click", (event) => {
  if (!duplicateModal.classList.contains("hidden")) {
    if (event.target === duplicateModal) closeDuplicateModal();
    return;
  }
  if (!importModal.classList.contains("hidden")) {
    if (event.target === importModal) closeImportModal();
    return;
  }
  if (!retryModal.classList.contains("hidden")) {
    if (event.target === retryModal) closeRetryModal();
    return;
  }
  const modalOpen = !settingsModal.classList.contains("hidden");
  const clickedSettings = settingsMenu.contains(event.target);
  const clickedSelect = Boolean(event.target.closest(".custom-select"));
  const openSelect = document.querySelector(".custom-select .select-options:not(.hidden)");

  if (modalOpen) {
    if (!settingsModal.contains(event.target) && !clickedSelect) {
      pendingConcurrency = null;
      hide(settingsModal);
      restoreModalFocus();
      renderSettings();
    }
    return;
  }

  if (openSelect && !clickedSelect) {
    closeAllSelects();
    return;
  }

  if (!settingsMenu.classList.contains("hidden") && !clickedSettings) {
    closeSettings();
    return;
  }

  if (!clickedSelect) closeAllSelects();
});

document.addEventListener("keydown", (event) => {
  const modal = activeModalElement();
  if (event.key === "Tab") {
    if (modal) trapModalFocus(event, modal);
    return;
  }
  if (event.key !== "Escape") return;
  if (!duplicateModal.classList.contains("hidden")) {
    closeDuplicateModal();
    return;
  }
  if (!importModal.classList.contains("hidden")) {
    closeImportModal();
    return;
  }
  if (!retryModal.classList.contains("hidden")) {
    closeRetryModal();
    return;
  }
  if (!archiveDeleteModal.classList.contains("hidden")) {
    closeArchiveDeleteModal();
    return;
  }
  if (!settingsModal.classList.contains("hidden")) {
    pendingConcurrency = null;
    hide(settingsModal);
    restoreModalFocus();
    renderSettings();
    return;
  }
  const openSelect = document.querySelector(".custom-select .select-options:not(.hidden)");
  if (openSelect) {
    closeAllSelects();
    return;
  }
  if (!settingsMenu.classList.contains("hidden")) closeSettings();
});

renderSettings();

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function kindLabel(kind) {
  if (kind === "asura") return "Asura Scans";
  if (kind === "atsu") return "Atsu.moe";
  return "Generic site";
}

function isValidHttpUrl(value) {
  try {
    return /^https?:$/.test(new URL(value).protocol);
  } catch {
    return false;
  }
}

function logicalChapterNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return Math.floor(number);
}

function uniqueChapterNumbers(values) {
  const seen = new Set();
  for (const value of values || []) {
    const number = logicalChapterNumber(value);
    if (number !== null) seen.add(number);
  }
  return [...seen].sort((a, b) => a - b);
}

function seriesKeyFromUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const parts = url.pathname.split("/").filter(Boolean);
    if (host.includes("asurascans.com")) {
      const index = parts.findIndex((part) => part.toLowerCase() === "comics");
      if (index >= 0 && parts[index + 1]) return `asura:${parts[index + 1]}`;
    }
    if (host.includes("atsu.moe")) {
      const index = parts.findIndex((part) => ["manga", "novel"].includes(part.toLowerCase()));
      if (index >= 0 && parts[index + 1]) return `atsu:${parts[index + 1]}`;
    }
    return `${host}:${parts.slice(0, 2).join("/") || "/"}`;
  } catch {
    return String(value).trim();
  }
}

function loadSeriesHistory() {
  let data = [];
  try {
    data = JSON.parse(localStorage.getItem(SERIES_KEY) || "[]");
  } catch {}
  if (!Array.isArray(data)) return [];
  return data.filter((record) => record && record.key);
}

function persistSeriesHistory(records) {
  try {
    localStorage.setItem(SERIES_KEY, JSON.stringify(records.slice(0, SERIES_LIMIT)));
  } catch {}
}

function getSeriesRecord(key) {
  if (!key) return null;
  return loadSeriesHistory().find((record) => record.key === key) || null;
}

function upsertSeriesRecord(record) {
  if (!record?.key) return null;
  const records = loadSeriesHistory();
  const index = records.findIndex((entry) => entry.key === record.key);
  if (index >= 0) records[index] = { ...records[index], ...record };
  else records.unshift(record);
  persistSeriesHistory(records);
  return record;
}

function collectArchiveDownloadedKeys(key) {
  const numbers = [];
  for (const record of loadArchive()) {
    const recordKey = record.detail?.seriesKey || seriesKeyFromUrl(record.url);
    if (recordKey !== key) continue;
    for (const chapter of record.detail?.chapters || []) {
      if (chapter.status !== "done") continue;
      numbers.push(chapter.number ?? chapter.chapter);
    }
  }
  return uniqueChapterNumbers(numbers);
}

function seriesGapsFor(key, expected) {
  const record = getSeriesRecord(key);
  const expectedNumbers = uniqueChapterNumbers(
    expected?.length ? expected : record?.expectedChapterKeys,
  );
  if (expectedNumbers.length === 0) return [];
  const downloaded = new Set([
    ...(record?.downloadedChapterKeys || []),
    ...collectArchiveDownloadedKeys(key),
  ]);
  return expectedNumbers.filter((number) => !downloaded.has(number));
}

function rememberSeriesDiscovery({ key, url, title, chapterNumbers }) {
  if (!key) return null;
  const record = getSeriesRecord(key) || {
    key,
    expectedChapterKeys: [],
    knownChapterKeys: [],
    downloadedChapterKeys: [],
  };
  if (url) record.url = url;
  if (title) record.title = title;
  record.expectedChapterKeys = uniqueChapterNumbers([
    ...(record.expectedChapterKeys || []),
    ...(chapterNumbers || []),
  ]);
  record.lastSyncAt = Date.now();
  return upsertSeriesRecord(record);
}

function rememberSeriesStart(payload, expectedChapterKeys) {
  const key = payload.seriesKey || seriesKeyFromUrl(payload.url);
  if (!key) return;
  const record = getSeriesRecord(key) || {
    key,
    expectedChapterKeys: [],
    knownChapterKeys: [],
    downloadedChapterKeys: [],
  };
  record.url = payload.url || record.url;
  record.expectedChapterKeys = uniqueChapterNumbers([
    ...(record.expectedChapterKeys || []),
    ...(expectedChapterKeys || []),
  ]);
  record.knownChapterKeys = uniqueChapterNumbers([
    ...(record.knownChapterKeys || []),
    ...(payload.includeChapterKeys || []),
  ]);
  record.settings = { ...settings };
  if (payload.coverToken) record.coverToken = payload.coverToken;
  else if (payload.coverUrl) record.coverToken = null;
  if (payload.coverUrl) record.coverUrl = payload.coverUrl;
  record.lastSyncAt = Date.now();
  upsertSeriesRecord(record);
}

function updateSeriesFromSnapshot(snap) {
  const key = snap.seriesKey || seriesKeyFromUrl(jobs.get(snap.id)?.url || urlInput.value);
  if (!key) return;
  const chapters = snap.chapters || [];
  const allNumbers = chapters.map((chapter) => chapter.number ?? chapter.chapter);
  const doneNumbers = chapters
    .filter((chapter) => chapter.status === "done")
    .map((chapter) => chapter.number ?? chapter.chapter);
  const record = getSeriesRecord(key) || {
    key,
    expectedChapterKeys: [],
    knownChapterKeys: [],
    downloadedChapterKeys: [],
  };
  record.url = record.url || jobs.get(snap.id)?.url || urlInput.value;
  record.title = snap.title || record.title;
  record.expectedChapterKeys = uniqueChapterNumbers([
    ...(record.expectedChapterKeys || []),
    ...allNumbers,
  ]);
  record.knownChapterKeys = uniqueChapterNumbers([
    ...(record.knownChapterKeys || []),
    ...allNumbers,
  ]);
  record.downloadedChapterKeys = uniqueChapterNumbers([
    ...(record.downloadedChapterKeys || []),
    ...doneNumbers,
  ]);
  record.lastSyncAt = Date.now();
  upsertSeriesRecord(record);
}

function showTemporaryDetailStatus(message) {
  if (!detailMeta || progressBox.classList.contains("hidden")) return;
  const previous = detailMeta.textContent;
  detailMeta.textContent = message;
  setTimeout(() => {
    if (detailMeta.textContent === message) detailMeta.textContent = previous;
  }, 3500);
}

function renderDetailGaps(snap, url) {
  if (!detailGapsBox) return;
  const key = snap.seriesKey || seriesKeyFromUrl(url);
  const chapters = (snap.chapters || []).map((chapter) => chapter.number ?? chapter.chapter);
  const expected = uniqueChapterNumbers([...(getSeriesRecord(key)?.expectedChapterKeys || []), ...chapters]);
  const gaps = key ? seriesGapsFor(key, expected) : [];
  currentDetailGapKeys = gaps;
  if (gaps.length === 0) {
    detailGapsText.textContent = "";
    hide(detailGapsBox);
    return;
  }
  detailGapsText.textContent = `Missing ${gaps.length} chapter${gaps.length === 1 ? "" : "s"}: ${gaps.slice(0, 12).join(", ")}${gaps.length > 12 ? "…" : ""}`;
  show(detailGapsBox);
}

function setCoverApplyStatus(message, applied = false) {
  coverApplyStatus.textContent = message;
  coverApplyStatus.classList.toggle("applied", applied);
}

function applyCoverUrl() {
  if (!reviewState) return;
  const value = reviewCoverUrlInput.value.trim();
  if (value && !isValidHttpUrl(value)) {
    setError("Cover image URL must be a valid http(s) URL.");
    setCoverApplyStatus("Invalid cover URL", false);
    return;
  }
  clearError();
  const detected = reviewState.detectedCoverUrl || "";
  reviewState.appliedCoverUrl = value && value !== detected ? value : null;
  reviewState.coverToken = null;
  if (coverPreview) coverPreview.classList.add("hidden");
  if (coverUploadStatus) {
    coverUploadStatus.textContent = "";
    coverUploadStatus.classList.remove("applied");
  }
  if (value) {
    setCoverApplyStatus(value === detected ? "Detected cover applied" : "Cover applied", true);
  } else {
    setCoverApplyStatus(detected ? "Using detected cover" : "No cover", Boolean(detected));
  }
  syncActiveDraft();
}

async function uploadCoverFile(file) {
  if (!reviewState || !file) return;
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    setError("Choose a JPG, PNG, or WebP cover image.");
    return;
  }
  if (file.size > COVER_UPLOAD_MAX_BYTES) {
    setError("Cover image must be 5 MB or smaller.");
    return;
  }
  clearError();
  if (coverUploadStatus) coverUploadStatus.textContent = "Uploading…";
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read that image."));
      reader.readAsDataURL(file);
    });
    const res = await fetch("/api/covers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl }),
    });
    const body = await readJson(res);
    if (!res.ok) {
      setError(body.error || "Could not upload the cover image.");
      if (coverUploadStatus) coverUploadStatus.textContent = "";
      return;
    }
    reviewState.coverToken = body.coverToken;
    reviewState.appliedCoverUrl = null;
    reviewCoverUrlInput.value = "";
    if (coverPreview) {
      coverPreview.src = dataUrl;
      coverPreview.classList.remove("hidden");
    }
    if (coverUploadStatus) {
      coverUploadStatus.textContent = "Cover uploaded";
      coverUploadStatus.classList.add("applied");
    }
    setCoverApplyStatus("Local cover applied", true);
    syncActiveDraft();
  } catch (err) {
    debugClient("error", `Cover upload failed: ${err.message}`);
    setError("Could not upload the cover image.");
    if (coverUploadStatus) coverUploadStatus.textContent = "";
  }
}

function extractReviewChapterNumber(url) {
  try {
    const path = new URL(url).pathname;
    const patterns = [
      /\/chapters?[/-](\d+(?:\.\d+)?)/i,
      /\/chap(?:ter)?[/-](\d+(?:\.\d+)?)/i,
      /\/c\/(\d+(?:\.\d+)?)/i,
      /\/episodes?[/-](\d+(?:\.\d+)?)/i,
      /(\d+(?:\.\d+)?)\/?$/,
    ];
    for (const pattern of patterns) {
      const match = path.match(pattern);
      if (match) return Number(match[1]);
    }
  } catch {}
  return null;
}

function findReviewChapter(chapters, key) {
  for (const chapter of chapters || []) {
    if (chapter.key === key) return chapter;
    const part = findReviewChapter(chapter.parts || [], key);
    if (part) return part;
  }
  return null;
}

function isPartEnabled(key) {
  return !sourceState || !sourceState.partEnabled.has(key) || sourceState.partEnabled.get(key) !== false;
}

function initializePartState(state) {
  state.partEnabled = new Map();
  state.disabledParts = new Set(state.defaults?.excludedPartKeys || []);
  for (const chapter of state.chapters || []) {
    for (const part of chapter.parts || []) {
      state.partEnabled.set(part.key, !state.disabledParts.has(part.key));
    }
  }
}

function syncDisabledParts() {
  const disabled = new Set();
  for (const [key, enabled] of sourceState.partEnabled) {
    if (!enabled) disabled.add(key);
  }
  sourceState.disabledParts = disabled;
}

function enforcePartSelection(recentKey) {
  for (const group of sourceState.chapters || []) {
    if (!group.parts || group.parts.length === 0) continue;
    const enabled = group.parts.filter((part) => isPartEnabled(part.key));
    if (enabled.length > 0) continue;
    const main = group.parts.find((part) => Number(part.number) === Number(group.number));
    const fallback = main || group.parts.find((part) => part.key === recentKey) || group.parts[0];
    sourceState.partEnabled.set(fallback.key, true);
  }
}

function renderReviewChapters() {
  if (!reviewState) {
    reviewListBox.innerHTML = "";
    syncActiveDraft();
    return;
  }

  const openKeys = new Set(
    [...reviewListBox.querySelectorAll("details.review-parts[open]")].map((details) => details.dataset.key),
  );
  const rows = [];
  const rowHtml = (chapter, part = false) => {
    const url = chapter.customUrl || chapter.url || "";
    const rescanTarget = Boolean(
      reviewState.includeKeys?.some((key) => Number(key) === Number(chapter.number)),
    );
    const badge = chapter.added ? "Added" : chapter.customUrl ? "Custom" : rescanTarget ? "Rescan" : "";
    const enabled = part ? isPartEnabled(chapter.key) : true;
    const toggle = part
      ? `<label class="part-toggle"><input type="checkbox" data-part-toggle="${escapeHtml(chapter.key)}" ${enabled ? "checked" : ""} />Include</label>`
      : "";
    return `<div class="ch-row review-row${part ? " part" : ""}${part && !enabled ? " excluded" : ""}" data-key="${escapeHtml(chapter.key)}">
      <span class="ch-num">${escapeHtml(chapter.label)}</span>
      <span class="ch-provider">${escapeHtml(badge)}</span>
      <span class="review-url${chapter.customUrl ? " custom" : ""}" title="${escapeHtml(url)}">${escapeHtml(url)}</span>
      <span class="ch-status ready">Ready</span>
      ${toggle}
      <button type="button" class="ch-edit" data-key="${escapeHtml(chapter.key)}">Edit link</button>
    </div>`;
  };

  for (const chapter of reviewState.chapters) {
    rows.push(rowHtml(chapter));
    const parts = chapter.parts || [];
    if (parts.length === 0) continue;
    const included = parts.filter((part) => isPartEnabled(part.key)).length;
    rows.push(`<details class="review-parts" data-key="${escapeHtml(chapter.key)}"${openKeys.has(chapter.key) ? " open" : ""}>
      <summary>Subchapters (${included}/${parts.length} included)</summary>
      ${parts.map((part) => rowHtml(part, true)).join("")}
    </details>`);
  }

  reviewListBox.innerHTML = rows.join("");
  for (const button of reviewListBox.querySelectorAll(".ch-edit")) {
    button.addEventListener("click", () => {
      const row = button.closest(".review-row");
      beginChapterEdit(button.dataset.key, row);
    });
  }
  for (const input of reviewListBox.querySelectorAll("[data-part-toggle]")) {
    input.addEventListener("change", () => {
      if (!sourceState) return;
      sourceState.partEnabled.set(input.dataset.partToggle, input.checked);
      enforcePartSelection(input.dataset.partToggle);
      syncDisabledParts();
      renderReviewChapters();
      renderChapterSourceList();
    });
  }
  syncActiveDraft();
}

function beginChapterEdit(key, row) {
  if (!reviewState || !row) return;
  const chapter = findReviewChapter(reviewState.chapters, key);
  if (!chapter) return;

  const existing = reviewListBox.querySelector(".review-edit-form");
  if (existing) existing.remove();

  const form = document.createElement("form");
  form.className = "review-edit-form";
  form.innerHTML = `<input type="url" required autocomplete="off" value="${escapeHtml(chapter.customUrl || chapter.url || "")}" aria-label="Custom chapter URL" /><button type="submit">Save</button><button type="button" class="sources-cancel">Cancel</button>`;
  const input = form.querySelector("input");
  form.querySelector(".sources-cancel").addEventListener("click", () => form.remove());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!isValidHttpUrl(value)) {
      setError("Chapter link must be a valid http(s) URL.");
      input.focus();
      return;
    }
    chapter.customUrl = value;
    reviewState.overrides[key] = value;
    clearError();
    renderReviewChapters();
  });
  row.insertAdjacentElement("afterend", form);
  input.focus();
  input.select();
}

function addReviewChapter(event) {
  event.preventDefault();
  if (!reviewState) return;
  clearError();

  const url = addChapterUrlInput.value.trim();
  if (!isValidHttpUrl(url)) {
    setError("Chapter link must be a valid http(s) URL.");
    addChapterUrlInput.focus();
    return;
  }

  const manual = addChapterNumberInput.value.trim();
  const number = manual === "" ? extractReviewChapterNumber(url) : Number(manual);
  if (!Number.isFinite(number) || number < 0) {
    setError("Could not find a chapter number. Enter one manually.");
    addChapterNumberInput.focus();
    return;
  }

  const key = number === 0 ? "0" : `added:${number}`;
  if (findReviewChapter(reviewState.chapters, key)) {
    setError(`Chapter ${number} is already listed. Use Edit link instead.`);
    return;
  }

  reviewState.chapters.push({
    key,
    number,
    label: number === 0 ? "Prologue" : `Chapter ${number}`,
    url,
    customUrl: url,
    added: true,
    combined: false,
    parts: null,
  });
  reviewState.chapters.sort((a, b) => {
    const an = Number.isFinite(Number(a.number)) ? Number(a.number) : Number.MAX_SAFE_INTEGER;
    const bn = Number.isFinite(Number(b.number)) ? Number(b.number) : Number.MAX_SAFE_INTEGER;
    return an - bn;
  });
  addChapterUrlInput.value = "";
  addChapterNumberInput.value = "";
  addChapterNumberAutoFilled = false;
  renderReviewChapters();
}

function readChapterRange(values = settings) {
  const parse = (value, label) => {
    if (value === undefined || value === null || String(value).trim() === "") return null;
    const n = Number(value);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
      throw new Error(`${label} must be a whole chapter number of 0 or greater.`);
    }
    return n;
  };
  const startChapter = parse(values.startChapter, "Start chapter");
  const endChapter = parse(values.endChapter, "End chapter");
  if (startChapter !== null && endChapter !== null && startChapter > endChapter) {
    throw new Error("Start chapter cannot be greater than end chapter.");
  }
  return { startChapter, endChapter };
}

function requestBody(extra = {}, values = settings) {
  const normalized = normalizedSettings(values);
  const range = readChapterRange(normalized);
  return {
    ...range,
    settings: {
      concurrency: normalized.concurrency,
      delay: normalized.delay,
      globalThrottleProfile: normalized.globalThrottleProfile,
      chapterHyperlinks: normalized.chapterHyperlinks,
      exportFormat: normalized.exportFormat,
      imageResolutionScale: normalized.imageResolutionScale,
    },
    ...extra,
  };
}

function buildScrapePayload(overrides = {}) {
  if (!reviewState || !reviewState.token) {
    throw new Error("This chapter preview expired. Search again.");
  }
  const draft = activeDraft();
  const sourceUrl = draft?.url || urlInput.value.trim() || null;
  const extra = {
    url: sourceUrl,
    seriesKey: draft?.seriesKey || (sourceUrl ? seriesKeyFromUrl(sourceUrl) : null),
    discoveryToken: reviewState.token,
    chapterUrlOverrides: { ...reviewState.overrides },
    addedChapters: reviewState.chapters
      .filter((chapter) => chapter.added)
      .map((chapter) => ({
        number: chapter.number,
        url: chapter.customUrl || chapter.url,
        label: chapter.label,
      })),
    coverUrl: reviewState.appliedCoverUrl || reviewState.detectedCoverUrl || undefined,
    coverToken: reviewState.coverToken || undefined,
    ...(Array.isArray(reviewState.includeKeys) && reviewState.includeKeys.length > 0
      ? { includeChapterKeys: [...reviewState.includeKeys] }
      : {}),
    ...overrides,
  };
  if (sourceState) {
    extra.sourceOrder = [...sourceState.order];
    extra.enabledSourceIds = [...sourceState.enabled];
    extra.chapterOverrides = { ...sourceState.overrides };
    extra.excludedPartKeys = [...sourceState.disabledParts];
  }
  return requestBody(extra);
}

function handleErrorResponse(res, body) {
  debugClient("warn", `Request responded ${res.status}`);
  for (const entry of body.log || []) {
    const message = typeof entry === "string" ? entry : entry.message;
    debugClient("info", `discovery: ${message}`);
  }
  if (body.code === "NEED_FIRST_CHAPTER") {
    setError(body.error || "Could not find the first chapter.");
    show(firstChapterBox);
    firstChapterUrlInput.focus();
    return;
  }
  setError(body.error || "Request failed.");
}

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

function resetComposer() {
  hide(firstChapterBox);
  hide(sourcesPanel);
  hide(detectedBox);
  reviewListBox.innerHTML = "";
  reviewCoverUrlInput.value = "";
  setCoverApplyStatus("", false);
  if (coverFileInput) coverFileInput.value = "";
  if (coverPreview) {
    coverPreview.removeAttribute("src");
    coverPreview.classList.add("hidden");
  }
  if (coverUploadStatus) {
    coverUploadStatus.textContent = "";
    coverUploadStatus.classList.remove("applied");
  }
  pendingDiscovery = null;
  reviewState = null;
  sourceState = null;
}

function resetDetailState() {
  logBox.innerHTML = "";
  chapterListBox.innerHTML = "";
  chapterRows.clear();
  hide(chapterListBox);
  hide(logBox);
  hide(downloadBox);
  if (detailManifests) {
    detailManifests.innerHTML = "";
    hide(detailManifests);
  }
  if (downloadReceipt) {
    downloadReceipt.textContent = "";
    hide(downloadReceipt);
  }
  hide(jobActionsBox);
  hide(retryBox);
  hide(resumeBox);
  hide(detailGapsBox);
  hide(progressBox);
  stats.innerHTML = "";
  detailTitle.textContent = "";
  detailMeta.textContent = "";
}

function appendDebug(level, message) {
  const nearBottom =
    debugLogBox.scrollHeight - debugLogBox.scrollTop - debugLogBox.clientHeight < 24;
  const div = document.createElement("div");
  div.className = level === "error" ? "error" : level === "warn" ? "warn" : "";
  div.textContent = message;
  debugLogBox.appendChild(div);
  while (debugLogBox.childElementCount > 200) debugLogBox.firstElementChild.remove();
  if (nearBottom) debugLogBox.scrollTop = debugLogBox.scrollHeight;
}

function debugClient(level, message) {
  appendDebug(level, `[client ${new Date().toLocaleTimeString()}] ${message}`);
}

function setError(msg) {
  errorBox.textContent = msg;
  show(errorBox);
  debugClient("error", msg);
}

function clearError() {
  errorBox.textContent = "";
  hide(errorBox);
}

function classify(line) {
  const t = line.toLowerCase();
  if (t.includes("fatal")) return "err";
  if (t.includes("skipped") || t.includes("locked") || t.includes("not found") || t.includes("retrying") || t.includes("failed")) return "warn";
  return "";
}

function renderLog(log, state) {
  if (!log || log.length === 0) return;
  show(logBox);
  for (let i = 0; i < log.length; i++) {
    const entry = log[i];
    const message = typeof entry === "string" ? entry : entry.message;
    let key;
    if (typeof entry === "object" && entry.id != null) key = `id:${entry.id}`;
    else key = `index:${i}`;
    if (!state || state.logSeen.has(key)) continue;
    state.logSeen.add(key);
    const cls = classify(message);
    const div = document.createElement("div");
    div.textContent = message;
    div.className = cls;
    logBox.appendChild(div);
    if (cls === "err" || cls === "warn") appendDebug(cls, `chapter: ${message}`);
  }
  logBox.scrollTop = logBox.scrollHeight;
}

function currentChapterText(snap) {
  const total = snap.totalChapters || 0;
  if (snap.currentChapter === null || snap.currentChapter === undefined) {
    return total > 0 ? `${total} chapters` : "";
  }
  const active = (snap.chapters || []).find(
    (chapter) => Number(chapter.chapter) === Number(snap.currentChapter),
  );
  const raw = active?.label ?? snap.currentChapter;
  const text = String(raw);
  if (/^(chapter|prologue)\b/i.test(text)) return text;
  return `Chapter ${text}`;
}

function maxChapterNumber(snap) {
  const values = [snap.lastChapter, snap.endChapter];
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  let max = null;
  for (const chapter of snap.chapters || []) {
    const raw = chapter.label ?? chapter.chapter ?? chapter.number;
    const match = typeof raw === "string" ? raw.match(/\d+(?:\.\d+)?/) : null;
    const number = match ? Number(match[0]) : Number(raw);
    if (Number.isFinite(number)) max = max === null ? number : Math.max(max, number);
  }
  if (max !== null) return max;
  if (snap.firstChapter && snap.totalChapters) {
    return Number(snap.firstChapter) + Number(snap.totalChapters) - 1;
  }
  return snap.totalChapters || 0;
}

function detailDownloads(snap) {
  const fallbackPartial = Boolean(snap?.partialDownload);
  const configured = String(snap?.settings?.exportFormat || "").toLowerCase();
  const allowed = ["pdf", "cbz"].includes(configured) ? configured : null;
  const result = {};
  const add = (format, url, partial) => {
    const normalized = String(format || "pdf").toLowerCase();
    if (!url || !["pdf", "cbz"].includes(normalized) || result[normalized]) return;
    if (allowed && normalized !== allowed) return;
    result[normalized] = { url, partial: Boolean(partial) };
  };
  if (Array.isArray(snap?.downloads)) {
    for (const entry of snap.downloads) {
      if (typeof entry === "string") add("pdf", entry, fallbackPartial);
      else add(entry?.format, entry?.url, entry?.partial ?? fallbackPartial);
    }
  } else if (snap?.downloads && typeof snap.downloads === "object") {
    for (const [format, entry] of Object.entries(snap.downloads)) {
      if (typeof entry === "string") add(format, entry, fallbackPartial);
      else add(format || entry?.format, entry?.url, entry?.partial ?? fallbackPartial);
    }
  }
  add("pdf", snap?.downloadUrl, snap?.partialDownload);
  return result;
}

function downloadLabel(format, partial) {
  const name = format === "cbz" ? "CBZ" : "PDF";
  return `${partial ? "Download partial " : "Download "}${name}`;
}

function downloadActionHtml(downloads, attribute, id, className) {
  const links = [];
  for (const format of ["pdf", "cbz"]) {
    const entry = downloads[format];
    if (!entry) continue;
    links.push(
      `<a class="${className}" href="${escapeHtml(entry.url)}" data-${attribute}="${escapeHtml(id)}" data-format="${format}" data-partial="${entry.partial ? "true" : "false"}" download>${downloadLabel(format, entry.partial)}</a>`,
    );
  }
  return links.join("");
}

function fallbackDownloadName(id, format, partial) {
  const state = jobs.get(id);
  const record = archiveRecord(id);
  const raw = state?.snap?.title || record?.title || state?.title || "comic";
  const base = String(raw).replace(/[\\/:*?"<>|]+/g, "_").trim() || "comic";
  const ext = format === "cbz" ? "cbz" : "pdf";
  return `${base}${partial ? "-partial" : ""}.${ext}`;
}

function responseDownloadName(res, fallback) {
  const disposition = res.headers?.get?.("content-disposition") || "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {}
  }
  const plain = disposition.match(/filename="?([^";]+)"?/i);
  return plain ? plain[1].trim() : fallback;
}

function receiptSource(id) {
  const state = id ? jobs.get(id) : jobs.get(activeJobId);
  const record = id ? archiveRecord(id) : archiveRecord(activeArchiveId);
  return {
    snap: state?.snap || record?.detail || null,
    detail: record?.detail || null,
    state: state || null,
    record: record || null,
  };
}

function showDownloadReceipt({ filename, format = "pdf", partial = false, id = null } = {}) {
  if (!downloadReceipt) return;
  const source = receiptSource(id);
  const { snap, detail, state, record } = source;
  const formatLabel = format === "cbz" ? "CBZ" : "PDF";
  const chapterCount = Number(
    detail?.chaptersInExport ?? snap?.chaptersInExport ?? record?.chaptersInExport ??
      snap?.totalChapters ?? record?.totalChapters ?? state?.chapterCount ?? 0,
  ) || 0;
  const count = Number(
    format === "cbz"
      ? detail?.cbzEntryCount ?? snap?.cbzEntryCount ?? record?.cbzEntryCount ?? snap?.imageCount ?? snap?.pages ?? 0
      : detail?.pdfPageCount ?? snap?.pdfPageCount ?? record?.pdfPageCount ?? snap?.imageCount ?? snap?.pages ?? 0,
  ) || 0;
  const details = [
    `${partial ? "partial" : "final"} ${formatLabel}`,
    chapterCount > 0 ? `${chapterCount} chapter${chapterCount === 1 ? "" : "s"}` : null,
    count > 0 ? `${count} ${format === "cbz" ? (count === 1 ? "entry" : "entries") : count === 1 ? "page" : "pages"}` : null,
  ].filter(Boolean);
  const time = new Date().toLocaleTimeString();
  const message = `Download started at ${time}: ${filename || "file"} was saved as a ${details.join(", ")}.`;
  downloadReceipt.textContent = message;
  show(downloadReceipt);
  debugClient("info", message);
}

async function downloadFile(link, id, options = {}) {
  const format = link.dataset.format || options.format || "pdf";
  const partial = link.dataset.partial === "true" || Boolean(options.partial);
  const url = link.href || options.url;
  const fallback = options.filename || fallbackDownloadName(id, format, partial);
  let res;
  try {
    res = await fetch(url, { credentials: "same-origin" });
  } catch (err) {
    debugClient("error", `Download request failed: ${err.message}`);
    setError("Network error while downloading the file.");
    return;
  }
  if (!res.ok) {
    const body = await readJson(res);
    handleErrorResponse(res, body);
    return;
  }
  let blob;
  try {
    blob = await res.blob();
  } catch (err) {
    debugClient("error", `Could not read downloaded file: ${err.message}`);
    setError("Could not read the downloaded file.");
    return;
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = responseDownloadName(res, fallback);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  const receipt = { filename: anchor.download, format, partial, id };
  showDownloadReceipt(receipt);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  if (!partial && options.onComplete) {
    try {
      await options.onComplete(receipt);
    } catch (err) {
      debugClient("error", `Download completion failed: ${err.message}`);
    }
  }
}

async function downloadFromDetailLink(link) {
  if (!link || !link.href || link.href === "#") return;
  const id = activeJobId;
  await downloadFile(link, id, {
    onComplete:
      id && jobs.get(id) && !jobs.get(id).draft
        ? async (receipt) => {
            try {
              await archiveJob(id, { archivedBy: "download" });
            } finally {
              showDownloadReceipt(receipt);
            }
          }
        : null,
  });
}

function manifestSource(id) {
  const state = jobs.get(id) || (id ? null : jobs.get(activeJobId));
  const record = archiveRecord(id) || (id ? null : archiveRecord(activeArchiveId));
  const activeId = id || activeJobId || activeArchiveId || null;
  const captured = activeId ? archiveStartMeta.get(activeId) : null;
  if (!state && !record && !captured) return null;
  const snap = state?.snap || record?.detail || null;
  return {
    id: activeId,
    title: snap?.title || record?.title || captured?.title || state?.title || "Untitled export",
    url: state?.url || captured?.url || record?.url || urlInput.value || null,
    status: snap?.status || state?.status || record?.status || null,
    seriesKey: snap?.seriesKey || state?.seriesKey || captured?.seriesKey || record?.seriesKey || record?.detail?.seriesKey || null,
    snap,
    state,
    record,
  };
}

function manifestChapterEntries(source) {
  const { snap, state, record } = source;
  const detail = record?.detail || snap || {};
  const review = state?.review || record?.review || null;
  const payload = record?.payload || (state?.draft ? archivePayloadFromDraft(state) : null);
  const entries = new Map();
  const add = (number, label, url) => {
    if (!url) return;
    const key = `${number ?? ""}:${url}`;
    if (entries.has(key)) return;
    entries.set(key, {
      number: logicalChapterNumber(number) ?? (number != null ? number : null),
      label: label || null,
      url: String(url),
    });
  };
  for (const chapter of review?.chapters || []) {
    add(chapter.number ?? chapter.chapter, chapter.label, chapter.customUrl || chapter.url);
    for (const part of chapter.parts || []) {
      add(part.number ?? part.chapter, part.label, part.customUrl || part.url);
    }
  }
  for (const chapter of payload?.addedChapters || []) {
    add(chapter.number, chapter.label, chapter.url);
  }
  for (const [key, url] of Object.entries(payload?.chapterUrlOverrides || {})) {
    add(key.startsWith("added:") ? Number(key.slice(6)) : logicalChapterNumber(key), null, url);
  }
  for (const chapter of detail.chapters || []) {
    add(chapter.number ?? chapter.chapter, chapter.label, chapter.url || chapter.sourceUrl);
  }
  return [...entries.values()].sort((a, b) => {
    const an = Number(a.number);
    const bn = Number(b.number);
    if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
    return String(a.url).localeCompare(String(b.url));
  });
}

function manifestSourceUrls(source, payload) {
  const urls = [];
  const add = (value) => {
    const url = typeof value === "string" ? value : value?.url;
    if (url && !urls.includes(url)) urls.push(url);
  };
  for (const url of archiveMetaValue(source.record, "sourceUrls") || source.snap?.sourceUrls || []) add(url);
  add(source.url);
  add(payload?.url);
  add(payload?.firstChapterUrl);
  return urls;
}

function buildManifestData(id) {
  const source = manifestSource(id);
  if (!source) return null;
  const { snap, state, record } = source;
  const detail = record?.detail || snap || {};
  const payload = record?.payload || (state?.draft ? archivePayloadFromDraft(state) : null);
  const generatedAt = new Date().toISOString();
  return {
    generatedAt,
    id: source.id,
    title: source.title,
    url: source.url,
    status: source.status,
    seriesKey: source.seriesKey,
    sourceUrls: manifestSourceUrls(source, payload),
    chapters: manifestChapterEntries(source),
    chapterUrlOverrides: payload?.chapterUrlOverrides || record?.review?.overrides || {},
    providers: {
      names: archiveMetaValue(record, "providers") || snap?.providers || [],
      ids: archiveMetaValue(record, "providerIds") || snap?.providerIds || [],
    },
    settingsSnapshot:
      archiveMetaValue(record, "settingsSnapshot") ||
      snap?.settingsSnapshot ||
      snap?.settings ||
      record?.settings ||
      state?.settings ||
      null,
    artifacts: archiveMetaValue(record, "artifacts") || snap?.artifacts || null,
    validation: archiveMetaValue(record, "validation") || snap?.validation || null,
    warnings: archiveMetaValue(record, "warnings") || snap?.warnings || [],
    counts: {
      chapters: Number(
        archiveMetaValue(record, "chaptersInExport") ?? snap?.chaptersInExport ?? snap?.totalChapters ?? 0,
      ) || 0,
      pages: Number(archiveMetaValue(record, "pdfPageCount") ?? snap?.pdfPageCount ?? 0) || 0,
      entries: Number(archiveMetaValue(record, "cbzEntryCount") ?? snap?.cbzEntryCount ?? 0) || 0,
      images: Number(archiveMetaValue(record, "imageCount") ?? snap?.imageCount ?? 0) || 0,
    },
    timestamps: {
      createdAt: record?.createdAt || snap?.createdAt || null,
      finishedAt: record?.finishedAt || snap?.finishedAt || null,
      generatedAt,
    },
  };
}

function manifestText(manifest) {
  const lines = [
    `Manifest for ${manifest.title}`,
    `Generated: ${manifest.generatedAt}`,
    `Status: ${manifest.status || "unknown"}`,
    `Source: ${manifest.url || "none"}`,
    `Series key: ${manifest.seriesKey || "unknown"}`,
    "",
    "Source URLs:",
    ...(manifest.sourceUrls.length ? manifest.sourceUrls.map((url) => `  - ${url}`) : ["  (none)"]),
    "",
    "Chapters:",
    ...(manifest.chapters.length
      ? manifest.chapters.map((chapter) =>
          `  - ${chapter.label || (chapter.number != null ? `Chapter ${chapter.number}` : "Chapter")}: ${chapter.url}`,
        )
      : ["  (none)"]),
    "",
    `Providers: ${manifest.providers.names.join(", ") || "none"}${manifest.providers.ids.length ? ` (${manifest.providers.ids.join(", ")})` : ""}`,
    `Settings: ${settingsSummary(manifest.settingsSnapshot) || "default"}`,
    `Validation: ${manifest.validation?.status || "unknown"}`,
    `Warnings: ${manifest.warnings.length}`,
    ...manifest.warnings.map((warning) => `  - ${warning}`),
    `Artifacts: ${["pdf", "cbz"]
      .map((format) => {
        const artifact = manifest.artifacts?.[format];
        return artifact ? `${format.toUpperCase()} ${formatBytes(artifact.sizeBytes) || "unknown size"}` : null;
      })
      .filter(Boolean)
      .join(" · ") || "none"}`,
    `Counts: ${manifest.counts.chapters} chapters · ${manifest.counts.pages} pages · ${manifest.counts.entries} entries · ${manifest.counts.images} images`,
    `Created: ${manifest.timestamps.createdAt || "unknown"}`,
    `Finished: ${manifest.timestamps.finishedAt || "unknown"}`,
  ];
  return `${lines.join("\n")}\n`;
}

function downloadManifest(link, id, format) {
  const manifest = buildManifestData(id);
  if (!manifest) {
    setError("No export data is available for this manifest.");
    return;
  }
  const json = format !== "txt";
  const content = json ? `${JSON.stringify(manifest, null, 2)}\n` : manifestText(manifest);
  const blob = new Blob([content], { type: json ? "application/json" : "text/plain" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  const base = String(manifest.title).replace(/[\\/:*?"<>|]+/g, "_").trim() || "export";
  anchor.download = `${base}-manifest.${json ? "json" : "txt"}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  debugClient("info", `Manifest download started: ${anchor.download}`);
  link?.blur();
}

function manifestLinkHtml(id, className) {
  if (!id) return "";
  return ["json", "txt"]
    .map(
      (format) =>
        `<a class="${className}" href="#" data-manifest="${escapeHtml(id)}" data-manifest-format="${format}" aria-label="Download ${format.toUpperCase()} manifest" download>${format.toUpperCase()} manifest</a>`,
    )
    .join("");
}

function bindManifestLinks(root) {
  if (!root) return;
  for (const link of root.querySelectorAll("[data-manifest]")) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      downloadManifest(link, link.dataset.manifest, link.dataset.manifestFormat);
    });
    link.addEventListener("keydown", (event) => event.stopPropagation());
  }
}

function renderDetail(snap, state, { archived = false } = {}) {
  show(progressBox);
  const total = snap.totalChapters || 0;
  const done = snap.completedChapters ?? 0;
  detailTitle.textContent = snap.title || snap.slug || "Untitled export";
  const meta = [kindLabel(snap.kind)];
  if (snap.startChapter !== null || snap.endChapter !== null) {
    const start = snap.startChapter ?? "first";
    const end = snap.endChapter ?? "last";
    meta.push(`Chapters ${start}–${end}`);
  }
  detailMeta.textContent = meta.join(" · ");

  barFill.style.width = total > 0 ? `${(Math.min(1, done / total) * 100).toFixed(1)}%` : "100%";
  barFill.style.animation = total > 0 ? "" : "none";

  if (snap.status === "running" && snap.paused) {
    statusLabel.textContent = "Paused";
    chapterLabel.textContent = currentChapterText(snap);
  } else if (snap.status === "running") {
    if (snap.phase === "assembling") {
      statusLabel.textContent = "Assembling PDF…";
      chapterLabel.textContent = `${done} / ${total} chapters scraped`;
    } else if (snap.phase === "discovering") {
      statusLabel.innerHTML = `<span class="spin"></span> Locating chapters…`;
      chapterLabel.textContent = "";
    } else {
      statusLabel.textContent = `Downloading ${currentChapterText(snap)}`;
      chapterLabel.textContent = `${done} / ${total} chapters`;
    }
  } else if (snap.status === "complete") {
    statusLabel.textContent = "Complete";
    chapterLabel.textContent = `${total} chapters`;
  } else if (snap.status === "failed") {
    statusLabel.textContent = "Failed";
    chapterLabel.textContent = total > 0 ? `${total} chapters` : "";
  } else {
    statusLabel.textContent = snap.status;
    chapterLabel.textContent = total > 0 ? `${total} chapters` : "";
  }

  const badges = [];
  if (snap.pages) badges.push(`<span class="badge ok">${snap.pages} pages</span>`);
  if (snap.skipped) badges.push(`<span class="badge warn">${snap.skipped} skipped</span>`);
  if (snap.locked) badges.push(`<span class="badge warn">${snap.locked} locked</span>`);
  stats.innerHTML = badges.join(" ");

  renderChapters(snap.chapters || [], snap.currentChapter);
  renderLog(snap.log, state);

  const downloads = detailDownloads(snap);
  if (downloads.pdf || downloads.cbz) {
    show(downloadBox);
    for (const [format, link] of [["pdf", downloadLink], ["cbz", downloadCbzLink]]) {
      if (!link) continue;
      if (downloads[format]) {
        link.href = downloads[format].url;
        link.dataset.format = format;
        link.dataset.partial = String(Boolean(downloads[format].partial));
        link.textContent = downloadLabel(format, downloads[format].partial);
        show(link);
      } else {
        hide(link);
      }
    }
  } else {
    hide(downloadBox);
    if (downloadLink) hide(downloadLink);
    if (downloadCbzLink) hide(downloadCbzLink);
  }

  const manifestId = snap.id || (archived ? activeArchiveId || jobs.get(activeJobId)?.archivedFrom : activeJobId);
  if (detailManifests && manifestId) {
    detailManifests.innerHTML = manifestLinkHtml(manifestId, "detail-manifest-link");
    show(detailManifests);
    bindManifestLinks(detailManifests);
  } else if (detailManifests) {
    detailManifests.innerHTML = "";
    hide(detailManifests);
  }

  if (!archived && snap.status === "running") {
    show(jobActionsBox);
    pauseBtn.textContent = snap.userPaused ? "Resume export" : "Pause export";
  } else {
    hide(jobActionsBox);
  }

  if (!archived && snap.status === "failed" && snap.resumable) {
    show(resumeBox);
    resumeBtn.textContent = snap.phase === "interrupted"
      ? "Resume after restart"
      : "Resume from last completed chapter";
  } else {
    hide(resumeBox);
  }

  if (
    !archived &&
    (snap.status === "complete" || snap.status === "failed") &&
    (snap.tempCleaned || snap.retryable?.length > 0)
  ) {
    show(retryBox);
    retryBtn.textContent = snap.tempCleaned
      ? "Rebuild PDF from source"
      : `Retry ${snap.retryable.length} skipped chapter(s)`;
  } else {
    hide(retryBox);
  }

  const detailUrl = archived
    ? archiveRecord(activeArchiveId)?.url || snap.url || urlInput.value
    : jobs.get(activeJobId)?.url || snap.url || urlInput.value;
  if (snap.status === "complete" || snap.status === "failed") {
    renderDetailGaps(snap, detailUrl);
  } else {
    currentDetailGapKeys = [];
    if (detailGapsText) detailGapsText.textContent = "";
    if (detailGapsBox) hide(detailGapsBox);
  }
}

function renderChapters(chapters, activeChapter) {
  if (!chapters || chapters.length === 0) {
    chapterListBox.innerHTML = "";
    chapterRows.clear();
    hide(chapterListBox);
    return;
  }

  show(chapterListBox);
  const seen = new Set();
  for (const ch of chapters) {
    const key = Number(ch.chapter);
    seen.add(key);
    let row = chapterRows.get(key);
    if (!row) {
      row = document.createElement("div");
      row.className = "ch-row";
      row.innerHTML = `<span class="ch-num"></span><span class="ch-provider"></span><span class="ch-bar-holder"></span><span class="ch-status"></span>`;
      chapterRows.set(key, row);
    }
    const num = row.querySelector(".ch-num");
    const provider = row.querySelector(".ch-provider");
    const holder = row.querySelector(".ch-bar-holder");
    const statusEl = row.querySelector(".ch-status");

    const rawLabel = ch.label !== undefined && ch.label !== null ? ch.label : ch.chapter;
    const label = ch.prologue ? "Prologue" : /^(chapter|prologue)\b/i.test(String(rawLabel)) ? String(rawLabel) : `Chapter ${rawLabel}`;
    num.textContent = label;
    provider.textContent = ch.provider || "";

    const barPct = ch.pagesTotal > 0 ? (ch.pagesDone / ch.pagesTotal * 100) : 0;
    if (ch.status === "scraping") {
      holder.innerHTML = `<div class="ch-bar"><div class="ch-bar-fill" style="width:${barPct.toFixed(1)}%"></div></div>`;
    } else if (ch.status === "done") {
      holder.innerHTML = `<div class="ch-bar"><div class="ch-bar-fill" style="width:100%"></div></div>`;
    } else {
      holder.innerHTML = `<div class="ch-bar"></div>`;
    }

    let statusText = ch.status;
    if (ch.status === "skipped" && ch.reason) statusText = ch.reason;
    if (ch.status === "scraping" && ch.pagesTotal > 0) statusText = `${ch.pagesDone}/${ch.pagesTotal}`;
    statusEl.textContent = statusText;
    statusEl.className = `ch-status ${ch.status === "skipped" ? "skipped" : ch.status === "locked" ? "locked" : ch.status}`;
    row.classList.toggle("active", key === activeChapter);
    chapterListBox.appendChild(row);
  }

  for (const [key, row] of chapterRows) {
    if (seen.has(key)) continue;
    row.remove();
    chapterRows.delete(key);
  }

  const activeRow = chapterListBox.querySelector(".ch-row.active");
  if (activeRow) activeRow.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function scheduleAutoDiscovery() {
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  const generation = ++discoveryGeneration;
  const draft = activeDraft();
  if (!draft) return;
  const value = urlInput.value.trim();
  if (draft.url !== value) resetComposer();
  draft.url = value;
  draft.error = null;
  draft.phase = value ? "ready" : "blank";
  draft.title = draftTitleFromUrl(value);
  syncActiveDraft();
  if (!value || !isValidHttpUrl(value)) return;
  autoDiscoverTimer = setTimeout(() => {
    if (generation !== discoveryGeneration) return;
    const current = activeDraft();
    if (!current || current.id !== draft.id || current.url !== value) return;
    startScrape(null, { auto: true });
  }, 700);
}

async function startScrape(firstChapterUrl, { auto = false } = {}) {
  const generation = ++discoveryGeneration;
  if (!auto) archiveRerun = null;
  clearError();
  resetComposer();

  const url = urlInput.value.trim();
  const draft = activeDraft();
  if (draft) {
    draft.url = url;
    draft.error = null;
    draft.phase = url ? "ready" : "blank";
    draft.title = draftTitleFromUrl(url);
    syncActiveDraft();
  }
  if (!url) return;

  let body;
  try {
    body = requestBody({ url, firstChapterUrl: firstChapterUrl || undefined });
  } catch (err) {
    setError(err.message);
    markActiveDraftError(err.message);
    openSettings();
    return;
  }

  if (!auto) {
    startBtn.disabled = true;
    startBtn.textContent = "Finding chapters…";
  }

  try {
    const res = await fetch("/api/discover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await readJson(res);
    if (generation !== discoveryGeneration) return;
    if (!res.ok) {
      const message = result.error || "Could not find chapters.";
      if (archiveRerun?.generation === generation) archiveRerun = null;
      markActiveDraftError(message);
      handleErrorResponse(res, result);
      return;
    }

    detectedKind.textContent = kindLabel(result.detectedKind);
    show(detectedBox);

    pendingDiscovery = result;
    reviewState = reviewFromDiscovery(result);
    const detectedCoverUrl = reviewState.detectedCoverUrl;
    reviewCoverUrlInput.value = detectedCoverUrl;
    setCoverApplyStatus(detectedCoverUrl ? "Detected cover applied" : "No cover found", Boolean(detectedCoverUrl));
    const seriesKey = seriesKeyFromUrl(url);
    rememberSeriesDiscovery({
      key: seriesKey,
      url,
      title: result.title || hostLabel(url),
      chapterNumbers: result.chapterNumbers || result.chapters.map((chapter) => chapter.number),
    });
    for (const line of result.log || []) debugClient("info", `discovery: ${line}`);

    if ((result.providers || []).length > 0) {
      renderSources(result);
      show(sourceControls);
      show(sourcesAuto);
    } else {
      sourceState = null;
      hide(sourceControls);
      hide(sourcesAuto);
      sourcesTitle.textContent = result.title || "this series";
      sourcesSummary.textContent = `${reviewState.chapters.length} chapters found`;
    }

    if (reviewState.chapters.length === 0) {
      setError("No chapters found. Try a direct chapter link or add one manually.");
    }
    if (draft?.draft && activeJobId === draft.id) {
      draft.title = `Job - ${result.title || hostLabel(url)}`;
      draft.phase = "review";
      draft.error = null;
    }
    renderReviewChapters();
    show(sourcesPanel);
    fitSourceTitle();
    syncActiveDraft();
    if (archiveRerun?.generation === generation) applyArchiveRerun();
  } catch (err) {
    if (generation !== discoveryGeneration) return;
    if (archiveRerun?.generation === generation) archiveRerun = null;
    markActiveDraftError("Network error while finding chapters.");
    debugClient("error", `POST /api/discover: ${err.message}`);
    setError("Network error while finding chapters.");
  } finally {
    if (!auto && generation === discoveryGeneration) {
      startBtn.disabled = false;
      startBtn.textContent = "Find chapters";
    }
  }
}

function cloneValue(value) {
  return value === null || value === undefined ? null : JSON.parse(JSON.stringify(value));
}

function hostLabel(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "New Job";
  }
}

function draftTitleFromUrl(value) {
  return value ? `Job - ${hostLabel(value)}` : "New Job";
}

function activeDraft() {
  const state = jobs.get(activeJobId);
  return state?.draft ? state : null;
}

function serializeSources(state) {
  if (!state) return null;
  return {
    token: state.token,
    order: [...state.order],
    enabled: [...state.enabled],
    overrides: { ...state.overrides },
    providers: [...state.providers.entries()],
    chapters: cloneValue(state.chapters),
    defaults: { ...state.defaults },
    partEnabled: [...state.partEnabled.entries()],
    disabledParts: [...state.disabledParts],
  };
}

function hydrateSources(data) {
  if (!data) return null;
  return {
    token: data.token,
    order: [...(data.order || [])],
    enabled: new Set(data.enabled || []),
    overrides: { ...(data.overrides || {}) },
    providers: new Map(data.providers || []),
    chapters: cloneValue(data.chapters) || [],
    defaults: { ...(data.defaults || {}) },
    partEnabled: new Map(data.partEnabled || []),
    disabledParts: new Set(data.disabledParts || []),
  };
}

function archiveMetadataFromSnapshot(snap) {
  const meta = {};
  if (!snap) return meta;
  for (const field of ARCHIVE_META_FIELDS) {
    const value = snap[field];
    if (value === undefined || value === null) continue;
    if (["artifacts", "validation", "settingsSnapshot"].includes(field)) {
      const copy = cloneValue(value);
      if (copy !== null && copy !== undefined) meta[field] = copy;
    } else if (["warnings", "providers", "providerIds", "sourceUrls"].includes(field)) {
      if (Array.isArray(value)) {
        meta[field] = value.slice(0, 100).map((entry) =>
          typeof entry === "string" ? entry : String(entry?.name || entry?.url || entry?.id || ""),
        );
      }
    } else if (Number.isFinite(Number(value))) {
      meta[field] = Number(value);
    }
  }
  return meta;
}

function archiveMetadataDefaults() {
  return {
    artifacts: null,
    validation: null,
    warnings: [],
    providers: [],
    providerIds: [],
    sourceUrls: [],
    settingsSnapshot: null,
    pdfPageCount: 0,
    cbzEntryCount: 0,
    imageCount: 0,
    chaptersInExport: 0,
  };
}

function backfillArchiveMetadata(record) {
  if (!record) return record;
  for (const field of ARCHIVE_META_FIELDS) {
    if (record[field] === undefined && record.detail?.[field] !== undefined) {
      record[field] = cloneValue(record.detail[field]);
    }
  }
  return record;
}

function normalizeArchiveMetadata(record) {
  backfillArchiveMetadata(record);
  Object.assign(record, archiveMetadataDefaults(), record);
  return record;
}

function archiveMetaValue(record, field) {
  return record?.[field] ?? record?.detail?.[field];
}

function formatBytes(value) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function settingsSummary(value) {
  if (!value || typeof value !== "object") return "";
  const parts = [];
  const format = String(value.exportFormat || "").toLowerCase();
  if (["pdf", "cbz", "both"].includes(format)) parts.push(format.toUpperCase());
  const profile = value.globalThrottleProfile ? String(value.globalThrottleProfile) : "";
  if (profile) parts.push(profile.charAt(0).toUpperCase() + profile.slice(1));
  const scale = Number(value.imageResolutionScale);
  if (Number.isFinite(scale) && scale > 0) parts.push(`${scale}×`);
  return parts.join(" · ");
}

function archiveRowMeta(record) {
  const parts = [];
  const artifacts = archiveMetaValue(record, "artifacts") || {};
  const sizes = ["pdf", "cbz"]
    .map((format) => {
      const size = formatBytes(artifacts[format]?.sizeBytes);
      return size ? `${format.toUpperCase()} ${size}` : null;
    })
    .filter(Boolean);
  if (sizes.length) parts.push(sizes.join(" · "));
  const pages = Number(archiveMetaValue(record, "pdfPageCount")) || 0;
  const entries = Number(archiveMetaValue(record, "cbzEntryCount")) || 0;
  const images = Number(archiveMetaValue(record, "imageCount")) || 0;
  const counts = [];
  if (pages) counts.push(`${pages} pages`);
  if (entries) counts.push(`${entries} entries`);
  if (!pages && !entries && images) counts.push(`${images} images`);
  if (counts.length) parts.push(counts.join(" · "));
  const chapters = Number(
    archiveMetaValue(record, "chaptersInExport") ?? record?.totalChapters ?? record?.detail?.totalChapters ?? 0,
  ) || 0;
  if (chapters) parts.push(`${chapters} chapters`);
  const providers = archiveMetaValue(record, "providers") || [];
  if (providers.length) {
    const names = providers.slice(0, 2).map((provider) => String(provider));
    parts.push(`${names.join(", ")}${providers.length > 2 ? ` +${providers.length - 2}` : ""}`);
  }
  const warnings = archiveMetaValue(record, "warnings") || [];
  if (warnings.length) {
    parts.push(`${warnings.length} warning${warnings.length === 1 ? "" : "s"}`);
  }
  const summary = settingsSummary(
    archiveMetaValue(record, "settingsSnapshot") ||
      archiveMetaValue(record, "settings") ||
      record?.settings ||
      null,
  );
  if (summary) parts.push(`settings: ${summary}`);
  return parts.slice(0, 6).join(" · ");
}

function sanitizeArchiveDetail(snap) {
  if (!snap) return null;
  const meta = archiveMetadataFromSnapshot(snap);
  return {
    id: snap.id || null,
    url: snap.url || null,
    title: snap.title || null,
    slug: snap.slug || null,
    kind: snap.kind || null,
    status: snap.status || null,
    phase: snap.phase || null,
    resumable: Boolean(snap.resumable),
    seriesKey: snap.seriesKey || null,
    paused: Boolean(snap.paused),
    userPaused: Boolean(snap.userPaused),
    currentChapter: snap.currentChapter ?? null,
    firstChapter: snap.firstChapter ?? null,
    lastChapter: snap.lastChapter ?? null,
    startChapter: snap.startChapter ?? null,
    endChapter: snap.endChapter ?? null,
    totalChapters: snap.totalChapters ?? null,
    completedChapters: snap.completedChapters ?? 0,
    pages: snap.pages ?? 0,
    skipped: snap.skipped ?? 0,
    locked: snap.locked ?? 0,
    downloadUrl: snap.downloadUrl || null,
    partialDownload: Boolean(snap.partialDownload),
    downloads: cloneValue(snap.downloads),
    settings: snap.settings ? { ...snap.settings } : null,
    retryable: Array.isArray(snap.retryable) ? snap.retryable.slice(0, 100) : [],
    tempCleaned: Boolean(snap.tempCleaned),
    finishedAt: snap.finishedAt || null,
    error: snap.error || null,
    artifacts: meta.artifacts ?? null,
    validation: meta.validation ?? null,
    warnings: meta.warnings ?? [],
    providers: meta.providers ?? [],
    providerIds: meta.providerIds ?? [],
    sourceUrls: meta.sourceUrls ?? [],
    chapterUrls: cloneValue(snap.chapterUrls || {}),
    settingsSnapshot: meta.settingsSnapshot ?? (snap.settings ? { ...snap.settings } : null),
    pdfPageCount: meta.pdfPageCount ?? 0,
    cbzEntryCount: meta.cbzEntryCount ?? 0,
    imageCount: meta.imageCount ?? 0,
    chaptersInExport: meta.chaptersInExport ?? 0,
    chapters: (snap.chapters || []).slice(-100).map((chapter) => ({ ...chapter })),
    log: (snap.log || []).slice(-100).map((entry) =>
      typeof entry === "string" ? entry : { ...entry },
    ),
  };
}

function sanitizeArchivePayload(payload) {
  const copy = cloneValue(payload) || {};
  delete copy.discoveryToken;
  return copy;
}

function sanitizeArchiveReview(state) {
  if (!state) return null;
  return {
    chapters: (state.chapters || []).map((chapter) => ({
      key: chapter.key,
      number: chapter.number,
      label: chapter.label,
      url: chapter.url,
      customUrl: chapter.customUrl,
      added: Boolean(chapter.added),
    })),
    overrides: { ...(state.overrides || {}) },
    detectedCoverUrl: state.detectedCoverUrl || null,
    appliedCoverUrl: state.appliedCoverUrl || null,
    coverToken: state.coverToken || null,
  };
}

function sanitizeArchiveSources(state) {
  if (!state) return null;
  return {
    order: [...(state.order || [])],
    enabled: [...(state.enabled || [])],
    overrides: { ...(state.overrides || {}) },
    defaults: { ...(state.defaults || {}) },
    disabledParts: [...(state.disabledParts || [])],
  };
}

function archivePayloadFromDraft(draft) {
  if (!draft?.url) return null;
  const payload = {
    ...draft.settings,
    url: draft.url,
    seriesKey: draft.seriesKey || seriesKeyFromUrl(draft.url),
    settings: { ...draft.settings },
  };
  if (draft.review) {
    payload.chapterUrlOverrides = { ...(draft.review.overrides || {}) };
    payload.addedChapters = (draft.review.chapters || [])
      .filter((chapter) => chapter.added)
      .map((chapter) => ({
        number: chapter.number,
        url: chapter.customUrl || chapter.url,
        label: chapter.label,
      }));
    payload.coverUrl = draft.review.appliedCoverUrl || draft.review.detectedCoverUrl || undefined;
    if (draft.review.coverToken) payload.coverToken = draft.review.coverToken;
  }
  if (draft.sources) {
    payload.sourceOrder = [...(draft.sources.order || [])];
    payload.enabledSourceIds = [...(draft.sources.enabled || [])];
    payload.chapterOverrides = { ...(draft.sources.overrides || {}) };
    payload.excludedPartKeys = [...(draft.sources.disabledParts || [])];
  }
  return payload;
}

function loadArchive() {
  let data = [];
  try {
    data = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || "[]");
  } catch {}
  if (!Array.isArray(data)) return [];
  return data
    .filter((record) => record && record.id)
    .sort((a, b) => (b.finishedAt || b.createdAt || 0) - (a.finishedAt || a.createdAt || 0));
}

function visibleArchiveRecords() {
  return loadArchive().filter((record) => !record.inJobs);
}

function persistArchive(records) {
  const hidden = records.filter((record) => record.inJobs);
  const visible = records.filter((record) => !record.inJobs).slice(0, ARCHIVE_LIMIT);
  try {
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify([...hidden, ...visible]));
  } catch {}
}

function forgetArchiveDiscovery(record) {
  if (!record) return;
  archiveDiscoveryCache.delete(archiveCacheKey(record));
  archiveDiscoveryCache.delete(record.id);
}

function markArchiveInJobs(id) {
  const records = loadArchive();
  const index = records.findIndex((record) => record.id === id);
  if (index < 0) return null;
  records[index].inJobs = true;
  forgetArchiveDiscovery(records[index]);
  persistArchive(records);
  renderArchive();
  return records[index];
}

function markArchiveVisible(id) {
  const records = loadArchive();
  const index = records.findIndex((record) => record.id === id);
  if (index < 0) return null;
  records[index].inJobs = false;
  persistArchive(records);
  renderArchive();
  return records[index];
}

function archiveRecord(id) {
  return loadArchive().find((record) => record.id === id) || null;
}

function upsertArchiveRecord(record) {
  const records = loadArchive();
  const index = records.findIndex((entry) => entry.id === record.id);
  if (index >= 0) records[index] = { ...records[index], ...record };
  else records.unshift(record);
  persistArchive(records);
  renderArchive();
}

function captureArchiveStart(jobId, payload, draft, sourceArchiveId = null) {
  const url = payload.url || draft?.url || "";
  const captured = {
    id: jobId,
    url,
    title: pendingDiscovery?.title
      ? `Job - ${pendingDiscovery.title}`
      : draft?.title || draftTitleFromUrl(url),
    kind: pendingDiscovery?.detectedKind || "generic",
    seriesKey: payload.seriesKey || seriesKeyFromUrl(url),
    createdAt: Date.now(),
    settings: { ...DEFAULT_SETTINGS, ...settings },
    startChapter: payload.startChapter ?? settings.startChapter ?? null,
    endChapter: payload.endChapter ?? settings.endChapter ?? null,
    firstChapterUrl: payload.firstChapterUrl || null,
    payload: sanitizeArchivePayload(payload),
    review: sanitizeArchiveReview(reviewState),
    sources: sanitizeArchiveSources(sourceState),
  };
  if (sourceArchiveId && sourceArchiveId !== jobId) {
    const source = archiveRecord(sourceArchiveId);
    if (source) {
      for (const field of ["url", "title", "seriesKey", "firstChapterUrl", "payload", "review", "sources"]) {
        if (!captured[field] && source[field]) captured[field] = cloneValue(source[field]);
      }
      if (captured.startChapter == null && source.startChapter != null) {
        captured.startChapter = source.startChapter;
      }
      if (captured.endChapter == null && source.endChapter != null) {
        captured.endChapter = source.endChapter;
      }
      captured.settings = { ...(source.settings || {}), ...captured.settings };
      captured.inJobs = true;
      forgetArchiveDiscovery(source);
      persistArchive(loadArchive().filter((record) => record.id !== sourceArchiveId));
    }
  }
  archiveStartMeta.set(jobId, captured);
  const existing = archiveRecord(jobId);
  if (existing) {
    existing.inJobs = true;
    forgetArchiveDiscovery(existing);
    if (!existing.url && captured.url) existing.url = captured.url;
    if (!existing.payload && captured.payload) existing.payload = captured.payload;
    if (!existing.review && captured.review) existing.review = captured.review;
    if (!existing.sources && captured.sources) existing.sources = captured.sources;
    if (existing.startChapter == null && captured.startChapter != null) {
      existing.startChapter = captured.startChapter;
    }
    if (existing.endChapter == null && captured.endChapter != null) {
      existing.endChapter = captured.endChapter;
    }
    if (!existing.firstChapterUrl && captured.firstChapterUrl) {
      existing.firstChapterUrl = captured.firstChapterUrl;
    }
    normalizeArchiveMetadata(existing);
    upsertArchiveRecord(existing);
    return;
  }
  const record = {
    ...captured,
    inJobs: true,
    status: "running",
    finishedAt: null,
    downloadUrl: null,
    downloads: null,
    paused: false,
    totalChapters: 0,
    ...archiveMetadataDefaults(),
  };
  normalizeArchiveMetadata(record);
  upsertArchiveRecord(record);
}

function updateArchiveFromSnapshot(snap) {
  const record = archiveRecord(snap.id);
  if (!record) return;
  record.title = snap.title || record.title || "Untitled export";
  record.status = snap.status || record.status;
  record.kind = snap.kind || record.kind;
  record.seriesKey = snap.seriesKey || record.detail?.seriesKey || record.seriesKey || seriesKeyFromUrl(record.url);
  if (snap.settings) record.settings = normalizedSettings(snap.settings);
  record.paused = Boolean(snap.paused);
  record.detail = sanitizeArchiveDetail(snap);
  Object.assign(record, archiveMetadataFromSnapshot(snap));
  normalizeArchiveMetadata(record);
  record.downloadUrl = snap.downloadUrl || record.downloadUrl || null;
  record.downloads = cloneValue(snap.downloads) || record.downloads || null;
  record.totalChapters = snap.totalChapters ?? record.totalChapters;
  if ((snap.status === "complete" || snap.status === "failed") && !record.finishedAt) {
    record.finishedAt = snap.finishedAt || Date.now();
  }
  upsertArchiveRecord(record);
}

function archiveDownloadUrl(record, format = "pdf") {
  const downloads = detailDownloads(record.detail || record);
  return downloads[format]?.url || null;
}

function archiveDownloadValid(record, format = "pdf") {
  return Boolean(
    archiveDownloadUrl(record, format) &&
      record.finishedAt &&
      Date.now() - record.finishedAt < ARCHIVE_TTL_MS,
  );
}

async function archiveJob(id, { pause = false, archivedBy = "user" } = {}) {
  const state = jobs.get(id);
  if (!state || state.archived) return;
  let pausedByArchive = false;
  if (
    pause &&
    !state.draft &&
    state.snap?.status === "running" &&
    !state.snap.userPaused
  ) {
    pausedByArchive = true;
    try {
      const res = await fetch(`/api/jobs/${id}/pause`, { method: "POST" });
      if (res.ok) handleSnapshot(await readJson(res));
    } catch (err) {
      debugClient("warn", `Could not pause ${id} before archiving: ${err.message}`);
    }
  }
  const snap = state.snap;
  const captured = archiveStartMeta.get(id);
  const sourceId = state.archivedFrom;
  const source = sourceId && sourceId !== id ? archiveRecord(sourceId) : null;
  const archiveId = source ? sourceId : id;
  if (source) {
    forgetArchiveDiscovery(source);
    persistArchive(loadArchive().filter((record) => record.id !== sourceId && record.id !== id));
  }
  const sourceRecord = source ? cloneValue(source) : null;
  const existing = archiveRecord(archiveId) || sourceRecord;
  const url = state.draft ? state.url || "" : captured?.url || existing?.url || "";
  const record = existing ? { ...existing, id: archiveId } : {
    id: archiveId,
    title: snap?.title || captured?.title || state.title || "Untitled export",
    url,
    status: snap?.status || state.status || "draft",
    kind: snap?.kind || captured?.kind || null,
    seriesKey: snap?.seriesKey || captured?.seriesKey || state.seriesKey || seriesKeyFromUrl(url),
    createdAt: snap?.createdAt || captured?.createdAt || state.createdAt || Date.now(),
    finishedAt: snap?.status === "complete" || snap?.status === "failed"
      ? snap.finishedAt || Date.now()
      : null,
    downloadUrl: snap?.downloadUrl || null,
    downloads: cloneValue(snap?.downloads),
    paused: pausedByArchive || Boolean(snap?.paused),
    detail: sanitizeArchiveDetail(snap),
    ...archiveMetadataDefaults(),
    ...archiveMetadataFromSnapshot(snap),
    totalChapters: snap?.totalChapters || state.chapterCount || 0,
    settings: state.draft
      ? { ...state.settings }
      : captured?.settings
        ? { ...captured.settings }
        : { ...settings },
    startChapter: captured?.startChapter ?? state.settings?.startChapter ?? null,
    endChapter: captured?.endChapter ?? state.settings?.endChapter ?? null,
    firstChapterUrl: captured?.firstChapterUrl || null,
    payload: state.draft ? archivePayloadFromDraft(state) : captured?.payload || null,
    review: state.draft ? sanitizeArchiveReview(state.review) : captured?.review || null,
    sources: state.draft ? sanitizeArchiveSources(state.sources) : captured?.sources || null,
    archivedBy,
  };
  record.inJobs = false;
  if (!record.archivedBy) record.archivedBy = archivedBy;
  if (!record.url && url) record.url = url;
  if (!record.payload && captured?.payload) record.payload = captured.payload;
  if (!record.review && captured?.review) record.review = captured.review;
  if (!record.sources && captured?.sources) record.sources = captured.sources;
  if (record.startChapter == null && captured?.startChapter != null) {
    record.startChapter = captured.startChapter;
  }
  if (record.endChapter == null && captured?.endChapter != null) {
    record.endChapter = captured.endChapter;
  }
  if (!record.firstChapterUrl && captured?.firstChapterUrl) {
    record.firstChapterUrl = captured.firstChapterUrl;
  }
  normalizeArchiveMetadata(record);
  if (snap) {
    record.title = snap.title || record.title;
    record.status = snap.status;
    record.downloadUrl = snap.downloadUrl || record.downloadUrl;
    record.downloads = cloneValue(snap.downloads) || record.downloads || null;
    if (snap.settings) record.settings = normalizedSettings(snap.settings);
    record.paused = pausedByArchive || Boolean(snap.paused);
    record.detail = sanitizeArchiveDetail(snap);
    Object.assign(record, archiveMetadataFromSnapshot(snap));
    record.totalChapters = snap.totalChapters ?? record.totalChapters;
    if ((snap.status === "complete" || snap.status === "failed") && !record.finishedAt) {
      record.finishedAt = snap.finishedAt || Date.now();
    }
  }
  state.archived = true;
  upsertArchiveRecord(record);
  removeJob(id);
  if (jobs.size === 0) {
    if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
    archiveRerun = null;
    activeArchiveId = null;
    discoveryGeneration += 1;
    clearError();
    resetComposer();
    urlInput.value = "";
    createDraftJob();
  }
}

function openArchivedJob(id) {
  const record = archiveRecord(id);
  if (!record) return;
  markArchiveInJobs(id);
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  archiveRerun = null;
  discoveryGeneration += 1;
  clearError();
  const draft = createDraftJob({ select: false });
  draft.url = record.url || "";
  draft.title = record.title || draftTitleFromUrl(draft.url);
  draft.settings = normalizedSettings(record.settings);
  draft.review = cloneValue(record.review);
  draft.sources = hydrateSources(record.sources);
  draft.seriesKey = record.seriesKey || record.detail?.seriesKey || seriesKeyFromUrl(draft.url);
  draft.coverUrl = record.review?.appliedCoverUrl || record.review?.detectedCoverUrl || null;
  draft.chapterCount = record.totalChapters || record.review?.chapters?.length || 0;
  draft.detail = cloneValue(record.detail);
  draft.archivedFrom = id;
  selectJob(draft.id);
  activeArchiveId = id;
  renderArchive();
}

function deleteArchivedJob(id) {
  const record = archiveRecord(id);
  if (record) {
    archiveDiscoveryCache.delete(archiveCacheKey(record));
    archiveDiscoveryCache.delete(record.id);
  }
  persistArchive(loadArchive().filter((record) => record.id !== id));
  for (const state of jobs.values()) {
    if (state.archivedFrom === id) state.archivedFrom = null;
  }
  if (activeArchiveId === id) activeArchiveId = null;
  persistDrafts();
  renderArchive();
}

function openArchiveDeleteModal(id) {
  const record = archiveRecord(id);
  if (!record) return;
  pendingArchiveDeleteId = id;
  archiveDeleteText.textContent = `Delete "${record.title || "Untitled export"}" from this browser's archive?`;
  rememberModalFocus();
  show(archiveDeleteModal);
  archiveDeleteConfirm.focus();
}

function closeArchiveDeleteModal() {
  pendingArchiveDeleteId = null;
  hide(archiveDeleteModal);
  restoreModalFocus();
}

function normalizedSeriesKey(value) {
  return String(value || "").trim().toLowerCase();
}

function chapterKeySignature(keys) {
  const values = [];
  for (const entry of keys || []) {
    const value = entry && typeof entry === "object" ? entry.number ?? entry.chapter : entry;
    if (value == null || value === "") continue;
    const number = Number(value);
    values.push(Number.isFinite(number) && number >= 0 ? String(number) : String(value).trim().toLowerCase());
  }
  return [...new Set(values)]
    .sort((a, b) => {
      const an = Number(a);
      const bn = Number(b);
      if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
      return a.localeCompare(b);
    })
    .join(",");
}

function candidateChapterKeys(candidate) {
  if (!candidate) return [];
  const detail = candidate.detail || candidate.snap || null;
  if (detail?.chapters?.length) return detail.chapters.map((chapter) => chapter.number ?? chapter.chapter);
  const review = candidate.review || null;
  if (review?.chapters?.length) return review.chapters.map((chapter) => chapter.number ?? chapter.chapter);
  return candidate.payload?.includeChapterKeys || [];
}

function findDuplicateMatches({ seriesKey, chapterKeys } = {}) {
  const key = normalizedSeriesKey(seriesKey);
  const signature = chapterKeySignature(chapterKeys);
  if (!key || !signature) return [];
  const matches = [];
  for (const record of visibleArchiveRecords()) {
    const recordKey = normalizedSeriesKey(
      record.seriesKey || record.detail?.seriesKey || seriesKeyFromUrl(record.url),
    );
    if (recordKey !== key) continue;
    if (chapterKeySignature(candidateChapterKeys(record)) !== signature) continue;
    matches.push({ id: record.id, title: record.title || "Untitled export", source: "archive" });
  }
  for (const [id, state] of jobs) {
    if (state.draft || !state.snap) continue;
    const stateKey = normalizedSeriesKey(
      state.snap.seriesKey || state.seriesKey || seriesKeyFromUrl(state.url),
    );
    if (stateKey !== key) continue;
    if (chapterKeySignature(candidateChapterKeys({ snap: state.snap, review: state.review })) !== signature) {
      continue;
    }
    matches.push({
      id,
      title: state.snap.title || state.title || "Untitled export",
      source: "job",
    });
  }
  return matches.slice(0, 5);
}

function openDuplicateModal(payload, matches) {
  pendingDuplicate = { payload: payload || null, matches: matches || [] };
  const first = pendingDuplicate.matches[0];
  const count = pendingDuplicate.matches.length;
  duplicateText.textContent = count === 1
    ? `An export for this series and chapter set already exists: ${first?.title || "Untitled export"}. Start another export only if you want a separate copy.`
    : `${count} exports for this series and chapter set already exist, including ${first?.title || "Untitled export"}. Start another export only if you want a separate copy.`;
  rememberModalFocus();
  show(duplicateModal);
  duplicateArchiveBtn.focus();
}

function closeDuplicateModal() {
  pendingDuplicate = null;
  hide(duplicateModal);
  restoreModalFocus();
}

function parseImportList(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const seen = new Set();
  const existing = new Set();
  for (const state of jobs.values()) {
    if (state.url) existing.add(String(state.url).toLowerCase());
  }
  for (const record of visibleArchiveRecords()) {
    if (record.url) existing.add(String(record.url).toLowerCase());
  }
  const urls = [];
  const issues = [];
  for (const line of lines) {
    if (!isValidHttpUrl(line)) {
      issues.push(`${line} — invalid URL`);
      continue;
    }
    const key = line.toLowerCase();
    if (seen.has(key)) {
      issues.push(`${line} — duplicate in list`);
      continue;
    }
    seen.add(key);
    if (urls.length >= IMPORT_MAX_URLS) {
      issues.push(`${line} — skipped, limit is ${IMPORT_MAX_URLS} URLs`);
      continue;
    }
    if (existing.has(key)) {
      issues.push(`${line} — already queued or archived`);
      continue;
    }
    urls.push(line);
  }
  return { urls, issues };
}

function renderImportIssues(issues) {
  importIssues.innerHTML = issues.length
    ? `<div class="import-issues-title">Skipped entries</div>${issues
        .map((issue) => `<div class="import-issue">${escapeHtml(issue)}</div>`)
        .join("")}`
    : "";
  if (issues.length) show(importIssues);
  else hide(importIssues);
}

function openImportModal() {
  importText.value = "";
  importProgress.textContent = "";
  importCancelBtn.textContent = "Cancel";
  importStartBtn.disabled = false;
  renderImportIssues([]);
  rememberModalFocus();
  show(importModal);
  importText.focus();
}

function closeImportModal(cancel = true) {
  if (cancel && pendingImport) pendingImport.cancelled = true;
  hide(importModal);
  importStartBtn.disabled = false;
  importCancelBtn.textContent = "Cancel";
  restoreModalFocus();
}

async function importUrlList() {
  if (pendingImport?.running) return;
  const parsed = parseImportList(importText.value);
  renderImportIssues(parsed.issues);
  if (parsed.urls.length === 0) {
    importProgress.textContent = parsed.issues.length
      ? `No links to import. ${parsed.issues.length} skipped.`
      : "Paste at least one valid URL.";
    return;
  }
  const task = { cancelled: false, running: true };
  pendingImport = task;
  importStartBtn.disabled = true;
  importCancelBtn.textContent = "Stop";
  const drafts = [];
  try {
    for (let i = 0; i < parsed.urls.length; i += 1) {
      if (task.cancelled) break;
      const url = parsed.urls[i];
      importProgress.textContent = `Discovering ${i + 1} of ${parsed.urls.length}: ${hostLabel(url)}`;
      const draft = createDraftJob({ select: false });
      drafts.push(draft);
      draft.url = url;
      draft.title = draftTitleFromUrl(url);
      draft.seriesKey = seriesKeyFromUrl(url);
      draft.phase = "ready";
      draft.error = null;
      draft.updatedAt = Date.now();
      persistDrafts();
      renderJobsList();
      try {
        const body = requestBody({ url }, settings);
        const res = await fetch("/api/discover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const result = await readJson(res);
        if (!res.ok) throw new Error(result.error || `Discovery failed (HTTP ${res.status}).`);
        const { review, sources } = discoveryStates(result);
        if (sources) initializePartState(sources);
        draft.discovery = cloneValue(result);
        draft.review = cloneValue(review);
        draft.sources = serializeSources(sources);
        draft.coverUrl = review.detectedCoverUrl || null;
        draft.chapterCount = review.chapters.length;
        draft.title = `Job - ${result.title || hostLabel(url)}`;
        draft.phase = "review";
        rememberSeriesDiscovery({
          key: draft.seriesKey,
          url,
          title: result.title || hostLabel(url),
          chapterNumbers: result.chapterNumbers || review.chapters.map((chapter) => chapter.number),
        });
      } catch (err) {
        draft.phase = "error";
        draft.error = err.message || "Could not discover this link.";
        debugClient("error", `Import failed for ${url}: ${draft.error}`);
      }
      draft.updatedAt = Date.now();
      persistDrafts();
      persistJobs();
      renderJobsList();
    }
  } catch (err) {
    debugClient("error", `Queue import stopped: ${err.message}`);
    importProgress.textContent = `Import failed: ${err.message}`;
  } finally {
    task.running = false;
    if (pendingImport === task) pendingImport = null;
    importStartBtn.disabled = false;
    importCancelBtn.textContent = "Cancel";
  }
  if (task.cancelled) {
    importProgress.textContent = `Import stopped. ${drafts.length} draft${drafts.length === 1 ? "" : "s"} kept.`;
    return;
  }
  const failed = drafts.filter((draft) => draft.phase === "error").length;
  const selected = drafts.find((draft) => draft.phase === "review") || drafts[0];
  importProgress.textContent = task.cancelled
    ? `Import stopped. ${drafts.length} draft${drafts.length === 1 ? "" : "s"} kept.`
    : `Imported ${drafts.length - failed} of ${drafts.length} link${drafts.length === 1 ? "" : "s"}${failed ? ` · ${failed} failed` : ""}.`;
  closeImportModal(false);
  if (selected) selectJob(selected.id);
}

function archiveCacheKey(record) {
  return record.seriesKey || record.detail?.seriesKey || seriesKeyFromUrl(record.url) || record.id;
}

function expectedKeysFromDiscovery(result) {
  const values = result?.chapterNumbers?.length
    ? result.chapterNumbers
    : (result?.chapters || []).map((chapter) => chapter.number ?? chapter.chapter);
  return uniqueChapterNumbers(values);
}

function archiveUpdateKeys(record, key, result) {
  const expected = expectedKeysFromDiscovery(result);
  const current = getSeriesRecord(key);
  const downloaded = new Set([
    ...(current?.downloadedChapterKeys || []),
    ...collectArchiveDownloadedKeys(key),
  ]);
  const known = new Set([...(current?.knownChapterKeys || []), ...downloaded]);
  const gaps = seriesGapsFor(key, expected);
  return uniqueChapterNumbers([...expected.filter((number) => !known.has(number)), ...gaps]);
}

function drainArchiveDiscoveryQueue() {
  while (archiveDiscoveryActive < ARCHIVE_DISCOVERY_MAX && archiveDiscoveryQueue.length > 0) {
    const task = archiveDiscoveryQueue.shift();
    archiveDiscoveryActive += 1;
    task();
  }
}

function queueArchiveDiscoveryCheck(cacheKey, record, key) {
  if (archiveDiscoveryCache.has(cacheKey)) return;
  archiveDiscoveryCache.set(cacheKey, {
    state: "checking",
    checkedAt: Date.now(),
    newKeys: [],
    discoveryResult: null,
  });
  const task = async () => {
    try {
      if (!archiveRecord(record.id)) return;
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody({ url: record.url }, updateSettings(record.settings))),
      });
      const result = await readJson(res);
      if (!res.ok) throw new Error(result.error || `HTTP ${res.status}`);
      const newKeys = archiveUpdateKeys(record, key, result);
      archiveDiscoveryCache.set(cacheKey, {
        state: newKeys.length ? "available" : "upToDate",
        checkedAt: Date.now(),
        newKeys,
        discoveryResult: result,
      });
    } catch (err) {
      archiveDiscoveryCache.set(cacheKey, {
        state: "error",
        checkedAt: Date.now(),
        newKeys: [],
        discoveryResult: null,
      });
      debugClient("warn", `Archive update check failed for ${record.title || record.id}: ${err.message}`);
    } finally {
      archiveDiscoveryActive -= 1;
      renderArchive();
      drainArchiveDiscoveryQueue();
    }
  };
  if (archiveDiscoveryActive < ARCHIVE_DISCOVERY_MAX) {
    archiveDiscoveryActive += 1;
    task();
  } else {
    archiveDiscoveryQueue.push(task);
  }
}

function renderArchive() {
  if (!archiveListBox) return;
  const records = visibleArchiveRecords();
  if (lastArchiveRenderCount !== null && records.length > lastArchiveRenderCount) {
    if (archiveToggle && archiveListBox.classList.contains("hidden")) {
      show(archiveListBox);
      archiveToggle.setAttribute("aria-expanded", "true");
    }
  }
  lastArchiveRenderCount = records.length;
  if (archiveCount) archiveCount.textContent = String(records.length);
  if (records.length === 0) {
    archiveListBox.innerHTML = '<div class="jobs-empty">No archived jobs yet.</div>';
    return;
  }
  const rows = [];
  for (const record of records) {
    const statusText =
      record.status === "complete"
        ? "✓ Done"
        : record.status === "failed"
          ? "Failed"
          : record.status === "running"
            ? record.paused
              ? "Paused"
              : "Running"
            : "Archived";
    const statusClass =
      record.status === "complete"
        ? "done"
        : record.status === "failed"
          ? "failed"
          : record.status === "running" && record.paused
            ? "paused"
            : "";
    const actions = [];
    const downloads = detailDownloads(record.detail || record);
    for (const format of ["pdf", "cbz"]) {
      if (!archiveDownloadValid(record, format)) continue;
      actions.push(
        `<a class="archive-row-download" href="${escapeHtml(downloads[format].url)}" data-archive-download="${escapeHtml(record.id)}" data-format="${format}" data-partial="${downloads[format].partial ? "true" : "false"}" download>${downloadLabel(format, downloads[format].partial)}</a>`,
      );
    }
    if (!archiveDownloadValid(record) && record.url) {
      actions.push(
        `<button type="button" class="archive-row-rerun" data-archive-rerun="${escapeHtml(record.id)}">Rerun</button>`,
      );
    }
    const terminal = record.status === "complete" || record.status === "failed";
    let updateKey = null;
    if (terminal && record.url) {
      updateKey = archiveCacheKey(record);
      const cached = archiveDiscoveryCache.get(updateKey);
      if (!cached || Date.now() - cached.checkedAt >= ARCHIVE_DISCOVERY_TTL_MS) {
        queueArchiveDiscoveryCheck(updateKey, record, updateKey);
      }
      const current = archiveDiscoveryCache.get(updateKey);
      if (current?.state === "available" && current.newKeys.length > 0) {
        actions.push(
          `<button type="button" class="archive-row-rerun" data-archive-update="${escapeHtml(record.id)}" title="Download ${current.newKeys.length} new chapter${current.newKeys.length === 1 ? "" : "s"}">Update</button>`,
        );
      } else if (current?.state === "checking") {
        actions.push('<span class="archive-row-hint">Checking…</span>');
      } else if (current?.state === "upToDate") {
        actions.push('<span class="archive-row-hint">Up to date</span>');
      }
    }
    actions.push(manifestLinkHtml(record.id, "archive-row-manifest"));
    actions.push(
      `<button type="button" class="archive-row-delete" data-archive-delete="${escapeHtml(record.id)}" aria-label="Delete archived job" title="Delete archived job">×</button>`,
    );
    const selected = activeArchiveId === record.id;
    const metaText = archiveRowMeta(record);
    const label = `${record.title || "Untitled export"}, ${statusText}${metaText ? `, ${metaText}` : ""}${selected ? ", selected" : ""}`;
    rows.push(`<div class="archive-row${selected ? " selected" : ""}" data-id="${escapeHtml(record.id)}" role="button" tabindex="0" aria-pressed="${selected}" aria-label="${escapeHtml(label)}">
      <span class="archive-row-title" title="${escapeHtml(record.title)}">${escapeHtml(record.title)}</span>
      ${metaText ? `<span class="archive-row-meta" title="${escapeHtml(metaText)}">${escapeHtml(metaText)}</span>` : ""}
      <span class="archive-row-status ${statusClass}">${escapeHtml(statusText)}</span>
      <span class="archive-row-actions">${actions.join("")}</span>
    </div>`);
  }
  archiveListBox.innerHTML = rows.join("");
  for (const row of archiveListBox.querySelectorAll(".archive-row")) {
    row.addEventListener("click", () => openArchivedJob(row.dataset.id));
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openArchivedJob(row.dataset.id);
    });
  }
  for (const link of archiveListBox.querySelectorAll("[data-archive-download]")) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      downloadFile(link, link.dataset.archiveDownload);
    });
    link.addEventListener("keydown", (event) => event.stopPropagation());
  }
  for (const button of archiveListBox.querySelectorAll("[data-archive-rerun]")) {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      rerunArchivedJob(button.dataset.archiveRerun);
    });
    button.addEventListener("keydown", (event) => event.stopPropagation());
  }
  for (const button of archiveListBox.querySelectorAll("[data-archive-update]")) {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const record = archiveRecord(button.dataset.archiveUpdate);
      if (!record) return;
      const key = record.seriesKey || record.detail?.seriesKey || seriesKeyFromUrl(record.url);
      const cacheKey = archiveCacheKey(record);
      const cached = archiveDiscoveryCache.get(cacheKey);
      const options = {
        title: record.title,
        seriesKey: key,
        settings: record.settings,
        archiveCacheKey: cacheKey,
        archiveId: record.id,
      };
      if (cached?.state === "available" && cached.discoveryResult && cached.newKeys.length > 0) {
        options.discoveryResult = cached.discoveryResult;
        options.includeKeys = cached.newKeys;
      }
      updateSeries(record.url, options);
    });
    button.addEventListener("keydown", (event) => event.stopPropagation());
  }
  for (const button of archiveListBox.querySelectorAll("[data-archive-delete]")) {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openArchiveDeleteModal(button.dataset.archiveDelete);
    });
    button.addEventListener("keydown", (event) => event.stopPropagation());
  }
  bindManifestLinks(archiveListBox);
}

function rerunArchivedJob(id) {
  const record = archiveRecord(id);
  if (!record) return;
  if (!record.url) {
    setError("No saved URL for this archived job.");
    return;
  }
  clearError();
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  markArchiveInJobs(id);
  const draft = createDraftJob({ select: true });
  draft.archivedFrom = id;
  draft.url = record.url;
  draft.seriesKey = record.seriesKey || record.detail?.seriesKey || seriesKeyFromUrl(record.url);
  draft.settings = { ...DEFAULT_SETTINGS, ...(record.settings || {}) };
  draft.title = record.title || draftTitleFromUrl(record.url);
  urlInput.value = record.url;
  settings = normalizedSettings(draft.settings);
  draftSettings = { ...settings };
  renderSettings();
  archiveRerun = {
    generation: discoveryGeneration + 1,
    sourceArchiveId: id,
    review: cloneValue(record.review),
    sources: cloneValue(record.sources),
    payload: cloneValue(record.payload),
  };
  syncActiveDraft();
  startScrape(null, { auto: true });
}

function applyArchiveRerun() {
  const rerun = archiveRerun;
  if (!rerun) return;
  const sourceArchiveId = rerun.sourceArchiveId || null;
  archiveRerun = null;
  if (reviewState && rerun.review) {
    for (const saved of rerun.review.chapters || []) {
      const target =
        (reviewState.chapters || []).find((chapter) => saved.key && chapter.key === saved.key) ||
        (reviewState.chapters || []).find(
          (chapter) => saved.number != null && Number(chapter.number) === Number(saved.number),
        );
      if (target) {
        if (saved.customUrl) target.customUrl = saved.customUrl;
        if (saved.added) {
          target.added = true;
          target.label = saved.label || target.label;
        }
      } else if (saved.added && saved.url) {
        reviewState.chapters.push({ ...saved, customUrl: saved.customUrl || saved.url });
      }
    }
    const cover = rerun.review.appliedCoverUrl || rerun.payload?.coverUrl;
    if (rerun.review.coverToken || rerun.payload?.coverToken) {
      reviewState.coverToken = rerun.review.coverToken || rerun.payload.coverToken;
      setCoverApplyStatus("Saved cover upload applied", true);
      if (coverUploadStatus) coverUploadStatus.textContent = "Saved cover upload applied";
    } else if (cover && isValidHttpUrl(cover)) {
      reviewState.appliedCoverUrl = cover;
      reviewCoverUrlInput.value = cover;
      setCoverApplyStatus("Cover applied", true);
    }
  }
  if (sourceState && rerun.sources) {
    if (rerun.sources.order?.length) sourceState.order = [...rerun.sources.order];
    if (rerun.sources.enabled) sourceState.enabled = new Set(rerun.sources.enabled);
    if (rerun.sources.overrides) sourceState.overrides = { ...rerun.sources.overrides };
    if (rerun.sources.disabledParts) {
      sourceState.disabledParts = new Set(rerun.sources.disabledParts);
      initializePartState(sourceState);
      for (const key of sourceState.partEnabled.keys()) {
        sourceState.partEnabled.set(key, !sourceState.disabledParts.has(key));
      }
    }
  }
  renderReviewChapters();
  if (sourceState) {
    renderSourceList();
    renderChapterSourceList();
  }
  syncActiveDraft();
  let payload;
  try {
    payload = buildScrapePayload();
  } catch (err) {
    setError(err.message);
    return;
  }
  startJob(payload, { sourceArchiveId });
}

function serializeDraft(state) {
  return {
    id: state.id,
    draft: true,
    title: state.title || "New Job",
    url: state.url || "",
    seriesKey: state.seriesKey || seriesKeyFromUrl(state.url),
    settings: { ...state.settings },
    discovery: cloneValue(state.discovery),
    review: cloneValue(state.review),
    sources: serializeSources(state.sources),
    coverUrl: state.coverUrl || null,
    chapterCount: state.chapterCount || 0,
    detail: cloneValue(state.detail),
    archivedFrom: state.archivedFrom || null,
    phase: state.phase || "blank",
    error: state.error || null,
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
  };
}

function persistDrafts() {
  const data = {};
  for (const [id, state] of jobs) {
    if (state.draft) data[id] = serializeDraft(state);
  }
  try {
    sessionStorage.setItem(DRAFTS_KEY, JSON.stringify(data));
  } catch {}
}

function restoreDrafts() {
  let data = {};
  try {
    data = JSON.parse(sessionStorage.getItem(DRAFTS_KEY) || "{}");
  } catch {}
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  for (const [id, record] of Object.entries(data)) {
    if (!id.startsWith("draft:") || jobs.has(id)) continue;
    jobs.set(id, {
      ...record,
      id,
      draft: true,
      status: "draft",
      logSeen: new Set(),
      settings: { ...DEFAULT_SETTINGS, ...(record.settings || {}) },
    });
  }
}

function createDraftJob({ select = true } = {}) {
  const id = `draft:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const now = Date.now();
  const state = {
    id,
    draft: true,
    status: "draft",
    title: "New Job",
    url: "",
    seriesKey: null,
    settings: { ...DEFAULT_SETTINGS },
    discovery: null,
    review: null,
    sources: null,
    coverUrl: null,
    chapterCount: 0,
    detail: null,
    archivedFrom: null,
    phase: "blank",
    error: null,
    createdAt: now,
    updatedAt: now,
    logSeen: new Set(),
  };
  jobs.set(id, state);
  persistJobs();
  persistDrafts();
  renderJobsList();
  if (select) selectJob(id);
  return state;
}

function syncActiveDraft() {
  const draft = activeDraft();
  if (!draft) return;
  draft.url = urlInput.value.trim();
  draft.seriesKey = draft.seriesKey || seriesKeyFromUrl(draft.url);
  draft.discovery = cloneValue(pendingDiscovery);
  draft.review = cloneValue(reviewState);
  draft.sources = serializeSources(sourceState);
  draft.coverUrl = reviewState?.appliedCoverUrl || reviewState?.detectedCoverUrl || null;
  draft.chapterCount = reviewState?.chapters?.length || pendingDiscovery?.chapters?.length || 0;
  if (pendingDiscovery?.title) draft.title = `Job - ${pendingDiscovery.title}`;
  else if (draft.url && draft.title === "New Job") draft.title = draftTitleFromUrl(draft.url);
  else if (!draft.url) draft.title = "New Job";
  if (draft.phase !== "error") {
    draft.phase = draft.review ? "review" : draft.url ? "ready" : "blank";
  }
  draft.updatedAt = Date.now();
  persistDrafts();
  persistJobs();
  renderJobsList();
}

function markActiveDraftError(message) {
  const draft = activeDraft();
  if (!draft) return;
  draft.phase = "error";
  draft.error = message;
  syncActiveDraft();
}

function hydrateDraftIntoComposer(state) {
  clearError();
  resetComposer();
  urlInput.value = state.url || "";
  const savedSettings = normalizedSettings(state.settings);
  settings = savedSettings;
  draftSettings = { ...savedSettings };
  renderSettings();
  pendingDiscovery = cloneValue(state.discovery);
  reviewState = cloneValue(state.review);
  sourceState = hydrateSources(state.sources);
  if (state.detail) {
    renderDetail(state.detail, { logSeen: new Set() }, { archived: true });
  } else {
    resetDetailState();
  }
  if (!reviewState) return;
  detectedKind.textContent = kindLabel(pendingDiscovery?.detectedKind);
  show(detectedBox);
  reviewCoverUrlInput.value = reviewState.appliedCoverUrl || reviewState.detectedCoverUrl || "";
  if (reviewState.coverToken) {
    setCoverApplyStatus("Saved cover upload applied", true);
    if (coverUploadStatus) coverUploadStatus.textContent = "Saved cover upload applied";
  }
  renderReviewChapters();
  show(sourcesPanel);
  if (sourceState) {
    show(sourceControls);
    show(sourcesAuto);
    sourcesTitle.textContent = pendingDiscovery?.title || "this series";
    sourcesSummary.textContent = `${sourceState.chapters.length} chapters · ${sourceState.providers.size} providers`;
    renderSourceList();
    renderChapterSourceList();
  } else {
    hide(sourceControls);
    hide(sourcesAuto);
    sourcesTitle.textContent = pendingDiscovery?.title || "this series";
    sourcesSummary.textContent = `${reviewState.chapters.length} chapters found`;
  }
}

function convertDraftToServerJob(draftId, serverId) {
  const entries = [...jobs.entries()];
  const index = entries.findIndex(([id]) => id === draftId);
  const realState = {
    id: serverId,
    logSeen: new Set(),
    status: null,
    archivedFrom: jobs.get(draftId)?.archivedFrom || null,
  };
  if (index >= 0) entries.splice(index, 1, [serverId, realState]);
  else entries.push([serverId, realState]);
  jobs.clear();
  for (const [id, state] of entries) jobs.set(id, state);
  activeJobId = serverId;
  persistJobs();
  persistDrafts();
}

function persistJobs() {
  try {
    sessionStorage.setItem(JOBS_KEY, JSON.stringify([...jobs.keys()]));
    if (activeJobId) sessionStorage.setItem(ACTIVE_JOB_KEY, activeJobId);
    else sessionStorage.removeItem(ACTIVE_JOB_KEY);
  } catch {}
}

function restoreJobs() {
  restoreDrafts();
  let ids = [];
  try {
    ids = JSON.parse(sessionStorage.getItem(JOBS_KEY) || "[]");
  } catch {}
  if (!Array.isArray(ids)) ids = [];
  for (const id of ids) {
    if (typeof id === "string" && !jobs.has(id)) {
      jobs.set(id, { id, logSeen: new Set(), status: null });
    }
  }
  if (jobs.size === 0) createDraftJob({ select: false });
  let active = null;
  try {
    active = sessionStorage.getItem(ACTIVE_JOB_KEY);
  } catch {}
  if (!active || !jobs.has(active)) active = [...jobs.keys()][jobs.size - 1];
  selectJob(active);
  pollAllJobs();
}

function jobState(id) {
  let state = jobs.get(id);
  if (!state) {
    state = { id, logSeen: new Set(), status: null };
    jobs.set(id, state);
  }
  return state;
}

function removeJob(id) {
  archiveStartMeta.delete(id);
  const wasActive = activeJobId === id;
  jobs.delete(id);
  if (wasActive) {
    activeJobId = null;
    closeJobEvents();
    resetDetailState();
  }
  const remaining = [...jobs.keys()];
  if (wasActive && remaining.length > 0) selectJob(remaining[remaining.length - 1]);
  persistJobs();
  persistDrafts();
  renderJobsList();
}

function jobStatusText(snap) {
  if (snap.status === "running" && snap.paused) return "Paused";
  if (snap.status === "complete") return "✓ Done";
  if (snap.status === "failed") return "Failed";
  return snap.status;
}

function jobRowMeta(snap) {
  const total = snap.totalChapters || 0;
  const done = snap.completedChapters ?? 0;
  if (snap.status === "complete") return `${total} chapters`;
  if (snap.status === "failed") return snap.error || "Failed";
  if (snap.currentChapter === null || snap.currentChapter === undefined) {
    if (snap.phase === "discovering") return "Locating chapters…";
    return total > 0 ? `${done} / ${total} chapters` : "Preparing…";
  }
  if (total === 0) return currentChapterText(snap);
  return `${currentChapterText(snap)} / Max chap ${maxChapterNumber(snap)}`;
}

function renderThrottleStatus(snap) {
  const throttle = snap?.throttle;
  if (!throttleStatusBox) return;
  if (!throttle) {
    hide(throttleStatusBox);
    return;
  }
  show(throttleStatusBox);
  if (throttleProfileLabel) throttleProfileLabel.textContent = throttle.label || "Balanced";
  if (throttleDetailLabel) {
    throttleDetailLabel.textContent =
      `${throttle.effectiveConcurrency} chapters · ${throttle.effectiveImageConcurrency} images/host · ${throttle.pageDelayMs}ms`;
  }
  if (throttleCooldownLabel) {
    const cooling = Boolean(throttle.rateLimited || throttle.cooldownRemainingMs > 0);
    throttleCooldownLabel.classList.toggle("hidden", !cooling);
    throttleCooldownLabel.textContent = throttle.cooldownRemainingMs > 0
      ? `Cooling down ${Math.ceil(throttle.cooldownRemainingMs / 1000)}s…`
      : "Backing off";
  }
}

function renderJobsList() {
  const activeStates = [...jobs.values()].filter((state) => state.snap?.status !== "complete");
  if (activeStates.length === 0) {
    jobsListBox.innerHTML = '<div class="jobs-empty">No exports yet.</div>';
    if (throttleStatusBox) hide(throttleStatusBox);
    renderArchive();
    return;
  }
  const rows = [];
  for (const state of activeStates) {
    const snap = state.snap;
    const id = state.id;
    let title;
    let statusText;
    let statusClass = "";
    let meta;
    let pct = 0;
    let showBar = false;
    const actions = [];

    if (state.draft) {
      title = state.title || "New Job";
      statusText = state.phase === "error" ? "Error" : "Not started";
      statusClass = "draft";
      meta = state.error || (state.url ? `${hostLabel(state.url)}${state.chapterCount ? ` · ${state.chapterCount} chapters` : ""}` : "Add a link to begin");
    } else {
      title = snap?.title || snap?.slug || "Untitled export";
      const status = snap?.status || "queued";
      statusText = snap ? jobStatusText(snap) : "Queued";
      statusClass = snap?.paused ? "paused" : status === "complete" ? "done" : status === "failed" ? "failed" : "";
      meta = snap ? jobRowMeta(snap) : "Waiting for status…";
      pct = snap?.totalChapters
        ? Math.min(1, (snap.completedChapters || 0) / snap.totalChapters) * 100
        : 0;
      showBar = status === "running";
      const jobDownloads = detailDownloads(snap);
      actions.push(downloadActionHtml(jobDownloads, "download", id, "job-row-download"));
      actions.push(manifestLinkHtml(id, "job-row-manifest"));
      if (status === "running") {
        actions.push(`<button type="button" class="job-row-pause" data-pause="${escapeHtml(id)}">${snap?.userPaused ? "Resume" : "Pause"}</button>`);
      }
      if (status === "failed" && snap?.resumable) {
        actions.push(`<button type="button" class="job-row-pause" data-resume="${escapeHtml(id)}">Resume</button>`);
      }
    }

    actions.push(`<button type="button" class="job-row-archive" data-archive="${escapeHtml(id)}" aria-label="Archive job" title="Archive job">×</button>`);
    const selected = id === activeJobId;
    const rowLabel = `${title}, ${statusText}${meta ? `, ${meta}` : ""}${selected ? ", selected" : ""}`;
    rows.push(`<div class="job-row${selected ? " selected" : ""}" data-id="${escapeHtml(id)}" role="button" tabindex="0" aria-pressed="${selected}" aria-label="${escapeHtml(rowLabel)}">
      <div class="job-row-top">
        <span class="job-row-title" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
        <span class="job-row-status ${statusClass}">${escapeHtml(statusText)}</span>
      </div>
      <div class="job-row-meta">${escapeHtml(meta)}</div>
      ${showBar ? `<div class="bar"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>` : ""}
      <div class="job-row-actions">${actions.join("")}</div>
    </div>`);
  }
  jobsListBox.innerHTML = rows.join("");

  for (const row of jobsListBox.querySelectorAll(".job-row")) {
    row.addEventListener("click", () => selectJob(row.dataset.id));
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectJob(row.dataset.id);
      }
    });
  }
  for (const button of jobsListBox.querySelectorAll("[data-pause]")) {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      if (activeJobId !== button.dataset.pause) selectJob(button.dataset.pause);
      await toggleJobPause();
    });
  }
  for (const button of jobsListBox.querySelectorAll("[data-resume]")) {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      if (activeJobId !== button.dataset.resume) selectJob(button.dataset.resume);
      await continueJob(button.dataset.resume);
    });
  }
  for (const link of jobsListBox.querySelectorAll("[data-download]")) {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      downloadFile(link, link.dataset.download, {
        onComplete: async (receipt) => {
          try {
            await archiveJob(link.dataset.download, { archivedBy: "download" });
          } finally {
            showDownloadReceipt(receipt);
          }
        },
      });
    });
  }
  for (const button of jobsListBox.querySelectorAll("[data-archive]")) {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      await archiveJob(button.dataset.archive, { pause: true });
    });
  }
  bindManifestLinks(jobsListBox);
  renderArchive();
}

function selectJob(id) {
  if (!jobs.has(id)) return;
  const changed = activeJobId !== id;
  activeJobId = id;
  activeArchiveId = null;
  persistJobs();
  if (changed) {
    closeJobEvents();
    resetDetailState();
  }
  const state = jobs.get(id);
  if (state.draft) {
    resetDetailState();
    if (changed) hydrateDraftIntoComposer(state);
    renderJobsList();
    return;
  }
  if (changed) {
    settings = { ...DEFAULT_SETTINGS };
    draftSettings = { ...settings };
    resetSettingsApplied();
    renderSettings();
  }
  if (state.snap) {
    renderDetail(state.snap, state);
    renderThrottleStatus(state.snap);
  }
  renderJobsList();
  if (state.snap?.status === "running" && (!jobEventSource || changed)) connectJobEvents(id);
}

function handleSnapshot(snap) {
  const state = jobState(snap.id);
  const previousStatus = state.status;
  state.snap = snap;
  state.status = snap.status;
  updateSeriesFromSnapshot(snap);
  updateArchiveFromSnapshot(snap);
  if (previousStatus !== "failed" && snap.status === "failed") {
    setError(snap.error || "Job failed.");
  } else if (previousStatus === "failed" && snap.status !== "failed") {
    clearError();
  }
  if (activeJobId === snap.id) renderDetail(snap, state);
  renderThrottleStatus(snap);
  renderJobsList();
  if (snap.status !== "running" && activeJobId === snap.id) closeJobEvents();
}

async function fetchJobSnapshot(id) {
  if (jobs.get(id)?.draft) return;
  let res;
  try {
    res = await fetch(`/api/jobs/${id}`);
  } catch (err) {
    debugClient("warn", `Poll failed for ${id}: ${err.message}`);
    return;
  }
  if (res.status === 404) {
    removeJob(id);
    return;
  }
  if (!res.ok) {
    debugClient("warn", `GET /api/jobs/${id} responded ${res.status}`);
    return;
  }
  try {
    handleSnapshot(await res.json());
  } catch (err) {
    debugClient("warn", `Bad snapshot for ${id}: ${err.message}`);
  }
}

function ensurePolling() {
  if (jobsPollTimer) clearTimeout(jobsPollTimer);
  const pollable = [...jobs.values()].filter((state) => !state.draft);
  if (pollable.length === 0) {
    jobsPollTimer = null;
    return;
  }
  const hasActive = pollable.some((state) => !state.snap || state.snap.status === "running");
  jobsPollTimer = setTimeout(pollAllJobs, hasActive ? 1000 : 3000);
}

async function pollAllJobs() {
  if (pollingJobs) {
    ensurePolling();
    return;
  }
  pollingJobs = true;
  try {
    await Promise.all(
      [...jobs.values()].filter((state) => !state.draft).map((state) => fetchJobSnapshot(state.id)),
    );
  } finally {
    pollingJobs = false;
    ensurePolling();
  }
}

function connectJobEvents(jobId) {
  closeJobEvents();
  if (!window.EventSource) return;
  const source = new EventSource(`/api/jobs/${jobId}/events`);
  source.onmessage = (event) => {
    let snap;
    try {
      snap = JSON.parse(event.data);
    } catch {
      return;
    }
    handleSnapshot(snap);
  };
  source.onerror = () => {
    source.close();
    if (jobEventSource === source) jobEventSource = null;
  };
  jobEventSource = source;
}

function closeJobEvents() {
  if (jobEventSource) {
    jobEventSource.close();
    jobEventSource = null;
  }
}

async function toggleJobPause() {
  if (!activeJobId) return;
  const snap = jobs.get(activeJobId)?.snap;
  if (!snap || snap.status !== "running") return;
  const action = snap.userPaused ? "resume" : "pause";
  pauseBtn.disabled = true;
  try {
    const res = await fetch(`/api/jobs/${activeJobId}/${action}`, { method: "POST" });
    const updated = await readJson(res);
    if (!res.ok) {
      setError(updated.error || `Could not ${action} job.`);
      return;
    }
    handleSnapshot(updated);
  } catch (err) {
    debugClient("error", `POST /api/jobs/${activeJobId}/${action}: ${err.message}`);
    setError(`Network error while trying to ${action} the job.`);
  } finally {
    pauseBtn.disabled = false;
  }
}

async function startJob(payload, options = {}) {
  if (options.allowDuplicate) debugClient("info", "Starting export despite a matching archive or job.");
  const draftId = activeDraft()?.id || null;
  const draftState = draftId ? jobs.get(draftId) : null;
  startBtn.disabled = true;
  startBtn.textContent = "Starting…";
  let started = false;

  try {
    const res = await fetch("/api/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await readJson(res);
    if (!res.ok) {
      const draft = draftId ? jobs.get(draftId) : null;
      if (draft?.draft) {
        draft.phase = "error";
        draft.error = body.error || "Could not start export.";
        syncActiveDraft();
      }
      handleErrorResponse(res, body);
      return;
    }
    hide(firstChapterBox);
    hide(sourcesPanel);
    const id = body.jobId;
    rememberSeriesStart(
      payload,
      pendingDiscovery?.chapterNumbers || payload.includeChapterKeys || [],
    );
    const sourceArchiveId = options.sourceArchiveId || draftState?.archivedFrom || null;
    captureArchiveStart(id, payload, draftState, sourceArchiveId);
    if (draftId && jobs.get(draftId)?.draft) convertDraftToServerJob(draftId, id);
    else jobState(id);
    selectJob(id);
    await fetchJobSnapshot(id);
    ensurePolling();
    started = true;
  } catch (err) {
    const draft = draftId ? jobs.get(draftId) : null;
    if (draft?.draft) {
      draft.phase = "error";
      draft.error = "Network error while starting the job.";
      syncActiveDraft();
    }
    debugClient("error", `POST /api/scrape: ${err.message}`);
    setError("Network error while starting the job.");
  } finally {
    startBtn.disabled = false;
    startBtn.textContent = "Find chapters";
  }
  return started;
}

async function pollDebug() {
  try {
    const res = await fetch("/api/debug/log");
    if (!res.ok) return;
    const body = await res.json();
    for (const entry of body.entries || []) {
      if (!entry || entry.id <= lastDebugId) continue;
      lastDebugId = entry.id;
      const time = new Date(entry.at).toLocaleTimeString();
      appendDebug(entry.level, `[server ${time}] ${entry.message}`);
    }
  } catch {}
}

function connectDebugEvents() {
  if (!window.EventSource) {
    debugPollTimer = setInterval(pollDebug, 1000);
    return;
  }
  const source = new EventSource("/api/debug/events");
  source.onmessage = (event) => {
    let entry;
    try {
      entry = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!entry || entry.id <= lastDebugId) return;
    lastDebugId = entry.id;
    const time = new Date(entry.at).toLocaleTimeString();
    appendDebug(entry.level, `[server ${time}] ${entry.message}`);
  };
  source.onerror = () => {
    source.close();
    if (!debugPollTimer) debugPollTimer = setInterval(pollDebug, 1000);
  };
  debugEventSource = source;
}

connectDebugEvents();
renderArchive();
restoreJobs();

function reliabilityHint(reliability) {
  if (!reliability) return "";
  return [
    ["ok", reliability.successes],
    ["failed", reliability.failures],
    ["skipped", reliability.skipped],
  ]
    .filter(([, value]) => Number(value) > 0)
    .map(([label, value]) => `${Number(value)} ${label}`)
    .join(" · ");
}

function reviewFromDiscovery(result) {
  const detectedCoverUrl = isValidHttpUrl(result.coverUrl || "") ? result.coverUrl : "";
  return {
    token: result.discoveryToken,
    chapters: (result.chapters || []).map((chapter) => ({ ...chapter })),
    overrides: {},
    includeKeys: null,
    detectedCoverUrl,
    appliedCoverUrl: null,
  };
}

function sourcesFromDiscovery(data) {
  if (!(data.providers || []).length) return null;
  return {
    token: data.discoveryToken,
    order: [...(data.defaults?.sourceOrder || [])],
    enabled: new Set(data.defaults?.enabledSourceIds || []),
    overrides: { ...(data.defaults?.chapterOverrides || {}) },
    providers: new Map(data.providers.map((provider) => [provider.id, provider])),
    chapters: data.chapters || [],
    defaults: data.defaults || {},
  };
}

function discoveryStates(result) {
  return { review: reviewFromDiscovery(result), sources: sourcesFromDiscovery(result) };
}

function renderSources(data) {
  sourceState = sourcesFromDiscovery(data);
  if (!sourceState) return;
  initializePartState(sourceState);
  sourcesTitle.textContent = data.title || "this series";
  sourcesSummary.textContent = `${sourceState.chapters.length} chapters · ${data.providers.length} providers`;
  renderSourceList();
  renderChapterSourceList();
}

function renderSourceList() {
  const order = sourceState.order;
  let html = "";
  for (let i = 0; i < order.length; i++) {
    const provider = sourceState.providers.get(order[i]);
    if (!provider) continue;
    const hint = reliabilityHint(provider.reliability);
    html += `<div class="source-row">
      <label>
        <input type="checkbox" data-source="${escapeHtml(provider.id)}" ${sourceState.enabled.has(provider.id) ? "checked" : ""} />
        <span>
          <span class="source-name">${escapeHtml(provider.name)}</span>
          <span class="source-meta">${provider.chapterCount} chapters · score ${provider.score}${hint ? ` · ${hint}` : ""}</span>
        </span>
      </label>
      <div class="source-moves">
        <button type="button" class="source-move" data-move="up" data-index="${i}" ${i === 0 ? "disabled" : ""} aria-label="Move ${escapeHtml(provider.name)} up">↑</button>
        <button type="button" class="source-move" data-move="down" data-index="${i}" ${i === order.length - 1 ? "disabled" : ""} aria-label="Move ${escapeHtml(provider.name)} down">↓</button>
      </div>
    </div>`;
  }
  sourceListBox.innerHTML = html;

  for (const input of sourceListBox.querySelectorAll('input[type="checkbox"]')) {
    input.addEventListener("change", () => {
      if (input.checked) sourceState.enabled.add(input.dataset.source);
      else sourceState.enabled.delete(input.dataset.source);
      renderChapterSourceList();
    });
  }
  for (const button of sourceListBox.querySelectorAll(".source-move")) {
    button.addEventListener("click", () => {
      const i = Number(button.dataset.index);
      const j = button.dataset.move === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
      renderSourceList();
      renderChapterSourceList();
    });
  }
  syncActiveDraft();
}

function orderedProviderIds() {
  const ids = [...sourceState.order];
  for (const provider of sourceState.providers.values()) {
    if (!ids.includes(provider.id)) ids.push(provider.id);
  }
  return ids;
}

function defaultProviderFor(group) {
  const ids = orderedProviderIds();
  const groupOptions = Array.isArray(group.options) ? group.options : [];
  for (const id of ids) {
    if (sourceState.enabled.has(id) && groupOptions.some((option) => option.providerId === id)) {
      return id;
    }
  }
  return groupOptions.find((option) => ids.includes(option.providerId))?.providerId || groupOptions[0]?.providerId || "";
}

function renderSourceSelect(group, prefix = "", disabled = false) {
  const ids = orderedProviderIds();
  const key = group.key || String(group.number);
  const selected = sourceState.overrides[key] ?? defaultProviderFor(group);
  const groupOptions = Array.isArray(group.options) ? group.options : [];
  const options = ids
    .map((id) => groupOptions.find((option) => option.providerId === id))
    .filter(Boolean)
    .concat(groupOptions.filter((option) => !ids.includes(option.providerId)));
  const optionHtml = options
    .map((option) => {
      const provider = sourceState.providers.get(option.providerId);
      const name = option.providerName || provider?.name || option.providerId;
      const suffix = sourceState.enabled.has(option.providerId) ? "" : " (disabled)";
      const hint = reliabilityHint(provider?.reliability);
      return `<option value="${escapeHtml(option.providerId)}" title="${escapeHtml(`${name}${hint ? ` · ${hint}` : ""}`)}" ${option.providerId === selected ? "selected" : ""}>${escapeHtml(name + suffix)}</option>`;
    })
    .join("");
  return `<div class="chapter-source-row${disabled ? " disabled" : ""}">
    <span>${prefix}${group.number === 0 ? "Prologue" : `Ch. ${group.number}`}</span>
    <select data-chapter="${escapeHtml(key)}" ${disabled ? "disabled" : ""}>${optionHtml}</select>
  </div>`;
}

function renderChapterSourceList() {
  let html = "";
  for (const group of sourceState.chapters) {
    if (group.combined) {
      const partsText = group.parts.map((part) => part.number).join(" + ");
      html += `<div class="chapter-source-row combined-title"><span><b>Ch. ${group.number} (combined)</b> — ${escapeHtml(partsText)}</span></div>`;
      for (const part of group.parts) {
        html += renderSourceSelect(part, "↳ ", !isPartEnabled(part.key));
      }
    } else {
      html += renderSourceSelect(group);
    }
  }
  chapterSourceListBox.innerHTML = html;

  for (const select of chapterSourceListBox.querySelectorAll("select")) {
    select.addEventListener("change", () => {
      sourceState.overrides[select.dataset.chapter] = select.value;
      syncActiveDraft();
    });
  }
  syncActiveDraft();
}

async function updateSeries(urlOverride, options = {}) {
  const url = (urlOverride || urlInput.value).trim();
  if (!url) {
    setError("Paste a series link first.");
    return;
  }
  const key = options.seriesKey || seriesKeyFromUrl(url);
  const archiveId = options.archiveId || null;
  const values = updateSettings(options.settings || settings);
  if (options.settings) {
    settings = values;
    draftSettings = { ...values };
    renderSettings();
  }
  const record = getSeriesRecord(key) || {
    key,
    url,
    title: options.title || draftTitleFromUrl(url),
    expectedChapterKeys: [],
    knownChapterKeys: [],
    downloadedChapterKeys: [],
  };
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  const generation = ++discoveryGeneration;
  archiveRerun = null;
  activeArchiveId = null;
  clearError();
  debugClient("info", `Checking for new chapters: ${url}`);
  try {
    let result = options.discoveryResult || null;
    if (!result) {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody({ url }, values)),
      });
      result = await readJson(res);
      if (generation !== discoveryGeneration) return;
      if (!res.ok) {
        handleErrorResponse(res, result);
        return;
      }
    }
    if (generation !== discoveryGeneration) return;

    const expected = expectedKeysFromDiscovery(result);
    rememberSeriesDiscovery({
      key,
      url,
      title: result.title || options.title || hostLabel(url),
      chapterNumbers: expected,
    });
    const current = getSeriesRecord(key) || record;
    const downloaded = new Set([
      ...(current.downloadedChapterKeys || []),
      ...collectArchiveDownloadedKeys(key),
    ]);
    const known = new Set([...(current.knownChapterKeys || []), ...downloaded]);
    const gaps = seriesGapsFor(key, expected);
    const newKeys = options.includeKeys
      ? uniqueChapterNumbers(options.includeKeys)
      : uniqueChapterNumbers([
          ...expected.filter((number) => !known.has(number)),
          ...gaps,
        ]);

    if (newKeys.length === 0) {
      const message = `No new chapters found${options.title ? ` for ${options.title}` : ""}`;
      debugClient("info", message);
      showTemporaryDetailStatus("Already up to date");
      return;
    }

    debugClient(
      "info",
      options.reviewOnly
        ? `Rescanned ${newKeys.length} chapter${newKeys.length === 1 ? "" : "s"}; waiting for review…`
        : `Starting ${newKeys.length} chapter${newKeys.length === 1 ? "" : "s"}…`,
    );
    if (archiveId) markArchiveInJobs(archiveId);
    const draft = createDraftJob({ select: true });
    draft.archivedFrom = archiveId;
    draft.url = url;
    draft.seriesKey = key;
    draft.settings = { ...values };
    urlInput.value = url;
    pendingDiscovery = result;
    const detectedCoverUrl = isValidHttpUrl(result.coverUrl || "") ? result.coverUrl : "";
    const savedCover = isValidHttpUrl(current.coverUrl || "") ? current.coverUrl : null;
    const wanted = new Set(newKeys);
    const reviewOverrides = {};
    for (const [chapterKey, chapterUrl] of Object.entries(options.chapterUrlOverrides || {})) {
      if (wanted.has(Number(chapterKey))) reviewOverrides[String(chapterKey)] = chapterUrl;
    }
    reviewState = {
      token: result.discoveryToken,
      chapters: (result.chapters || [])
        .map((chapter) => ({ ...chapter }))
        .filter((chapter) => !options.reviewOnly || wanted.has(Number(chapter.number))),
      overrides: reviewOverrides,
      includeKeys: options.reviewOnly ? [...newKeys] : null,
      detectedCoverUrl,
      appliedCoverUrl: savedCover,
      coverToken: current.coverToken || null,
    };
    sourceState = null;
    detectedKind.textContent = kindLabel(result.detectedKind);
    show(detectedBox);
    hide(firstChapterBox);
    hide(sourceControls);
    hide(sourcesAuto);
    reviewCoverUrlInput.value = savedCover || detectedCoverUrl;
    setCoverApplyStatus(
      reviewState.coverToken
        ? "Saved cover upload applied"
        : savedCover
          ? "Saved cover applied"
          : detectedCoverUrl
            ? "Detected cover applied"
            : "No cover found",
      Boolean(reviewState.coverToken || savedCover || detectedCoverUrl),
    );
    syncActiveDraft();
    if (options.reviewOnly) {
      renderReviewChapters();
      show(sourcesPanel);
      showTemporaryDetailStatus("Review failed chapters");
      return true;
    }
    hide(sourcesPanel);

    const payload = buildScrapePayload({ includeChapterKeys: newKeys, seriesKey: key });
    const started = await startJob(payload, { sourceArchiveId: archiveId });
    if (!started && archiveId) markArchiveVisible(archiveId);
    if (started && options.archiveCacheKey) {
      const cached = archiveDiscoveryCache.get(options.archiveCacheKey) || {
        checkedAt: Date.now(),
        discoveryResult: null,
      };
      cached.state = "upToDate";
      cached.newKeys = [];
      cached.checkedAt = Date.now();
      archiveDiscoveryCache.set(options.archiveCacheKey, cached);
    }
    if (started) {
      debugClient("info", `Started ${newKeys.length} chapter${newKeys.length === 1 ? "" : "s"}`);
    }
  } catch (err) {
    if (generation !== discoveryGeneration) return;
    debugClient("error", `Series update failed: ${err.message}`);
    setError("Network error while checking for new chapters.");
  }
}

async function continueJob(id = activeJobId) {
  if (!id) return;
  resumeBtn.disabled = true;
  resumeBtn.textContent = "Resuming…";
  try {
    const res = await fetch(`/api/jobs/${id}/continue`, { method: "POST" });
    const body = await readJson(res);
    if (!res.ok) {
      setError(body.error || "Could not resume that job.");
      return;
    }
    hide(downloadBox);
    hide(retryBox);
    hide(resumeBox);
    clearError();
    await fetchJobSnapshot(id);
    selectJob(id);
    ensurePolling();
  } catch (err) {
    debugClient("error", `Resume request failed: ${err.message}`);
    setError("Network error while resuming.");
  } finally {
    resumeBtn.disabled = false;
    resumeBtn.textContent = "Resume from last completed chapter";
  }
}

function retryChapterLabel(number, chapter) {
  if (Number(number) === 0) return "Prologue";
  const raw = String(chapter?.label ?? number).trim();
  if (/^\d+$/.test(raw)) return `Chapter ${raw}`;
  return /^(chapter|prologue)\b/i.test(raw) ? raw : `Chapter ${raw || number}`;
}

function openRetryModal() {
  if (!activeJobId) return;
  const snap = jobs.get(activeJobId)?.snap;
  if (!snap) return;
  const rebuilding = Boolean(snap.tempCleaned);
  const chapters = snap.chapters || [];
  const retryable = snap.retryable || [];
  const numbers = rebuilding
    ? chapters
        .map((chapter) => Number(chapter.chapter ?? chapter.number))
        .filter((number) => Number.isFinite(number))
    : retryable.map(Number);
  if (numbers.length === 0) return;
  retryModalDesc.textContent = rebuilding
    ? "Replace any chapter link before rebuilding from source. Other settings stay the same."
    : "Select the chapters to fetch again, or replace a chapter link below. Other chapters stay as they are.";
  retryRescanBtn.classList.toggle("hidden", rebuilding);
  retryListBox.innerHTML = numbers
    .map((number) => {
      const chapter = chapters.find(
        (entry) => Number(entry.chapter) === Number(number) || Number(entry.number) === Number(number),
      );
      const url = chapter?.url || "";
      const label = retryChapterLabel(number, chapter);
      const reason = rebuilding ? "Rebuild from source" : chapter?.reason || "skipped";
      return `<div class="retry-row" data-number="${escapeHtml(number)}">
        <label class="retry-main"><input type="checkbox" data-retry-key value="${escapeHtml(number)}" checked /><span>${escapeHtml(label)}<small>${escapeHtml(reason)}</small></span></label>
        <div class="retry-link">
          <input class="retry-url-input" type="url" data-original="${escapeHtml(url)}" value="${escapeHtml(url)}" placeholder="No saved direct link" aria-label="${escapeHtml(label)} URL" />
          <button type="button" class="retry-reset" data-reset-url>Reset</button>
        </div>
      </div>`;
    })
    .join("");
  for (const button of retryListBox.querySelectorAll("[data-reset-url]")) {
    button.addEventListener("click", () => {
      const input = button.closest(".retry-row")?.querySelector(".retry-url-input");
      if (input) input.value = input.dataset.original || "";
    });
  }
  rememberModalFocus();
  show(retryModal);
  retrySelectedBtn.focus();
}

function closeRetryModal() {
  hide(retryModal);
  restoreModalFocus();
}

function readRetryRows({ requireSelection = true } = {}) {
  const chapterKeys = [];
  const chapterUrlOverrides = {};
  for (const row of retryListBox.querySelectorAll(".retry-row")) {
    const checkbox = row.querySelector("[data-retry-key]");
    const input = row.querySelector(".retry-url-input");
    if (!checkbox || !input) continue;
    const checked = checkbox.checked;
    if (checked) chapterKeys.push(Number(checkbox.value));
    const value = input.value.trim();
    const original = input.dataset.original || "";
    if (value && !isValidHttpUrl(value)) {
      setError("Chapter link must be a valid http(s) URL.");
      input.focus();
      return null;
    }
    if (value && value !== original && (!requireSelection || checked)) {
      chapterUrlOverrides[checkbox.value] = value;
    }
  }
  if (requireSelection && chapterKeys.length === 0) {
    setError("Select at least one chapter to retry.");
    return null;
  }
  return { chapterKeys, chapterUrlOverrides };
}

async function retryJob(chapterKeys = null, options = {}) {
  if (!activeJobId) return;
  const jobId = activeJobId;
  const settings = typeof options === "boolean" ? { rebuild: options } : options || {};
  const rebuild = Boolean(settings.rebuild);
  const chapterUrlOverrides = settings.chapterUrlOverrides || {};
  retryBtn.disabled = true;
  retryBtn.textContent = "Retrying…";
  retrySelectedBtn.disabled = true;
  retryRescanBtn.disabled = true;
  try {
    const body = {};
    if (chapterKeys && chapterKeys.length > 0) body.chapterKeys = chapterKeys;
    if (Object.keys(chapterUrlOverrides).length > 0) body.chapterUrlOverrides = chapterUrlOverrides;
    const hasBody = Object.keys(body).length > 0;
    const res = await fetch(`/api/jobs/${jobId}/retry`, {
      method: "POST",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(body) : undefined,
    });
    const result = await readJson(res);
    if (!res.ok) {
      debugClient("error", `Retry responded ${res.status}: ${result.error || "unknown error"}`);
      setError(result.error || "Could not retry.");
      return;
    }
    closeRetryModal();
    hide(downloadBox);
    hide(retryBox);
    hide(resumeBox);
    clearError();
    await fetchJobSnapshot(jobId);
    selectJob(jobId);
    ensurePolling();
  } catch (err) {
    debugClient("error", `Retry request failed: ${err.message}`);
    setError("Network error while retrying.");
  } finally {
    retryBtn.disabled = false;
    retryBtn.textContent = "Retry skipped chapters";
    retrySelectedBtn.disabled = false;
    retryRescanBtn.disabled = false;
  }
}

async function rescanFailedChapters() {
  if (!activeJobId) return;
  const state = jobs.get(activeJobId);
  const snap = state?.snap;
  if (!snap) return;
  const failed = (snap.retryable || []).map(Number);
  if (failed.length === 0) return;
  const selection = readRetryRows({ requireSelection: false });
  if (!selection) return;
  const url = snap.url || state?.url || urlInput.value;
  if (!url) {
    setError("This job has no series link to rescan.");
    return;
  }
  retryRescanBtn.disabled = true;
  closeRetryModal();
  clearError();
  try {
    const opened = await updateSeries(url, {
      title: snap.title,
      seriesKey: snap.seriesKey || seriesKeyFromUrl(url),
      settings: snap.settingsSnapshot || snap.settings || settings,
      includeKeys: failed,
      chapterUrlOverrides: selection.chapterUrlOverrides,
      reviewOnly: true,
      archiveId: state?.archivedFrom || null,
    });
    if (opened) ensurePolling();
  } finally {
    retryRescanBtn.disabled = false;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  archiveRerun = null;
  startScrape();
});

urlInput.addEventListener("input", scheduleAutoDiscovery);

archiveToggle?.addEventListener("click", () => {
  const willOpen = archiveListBox.classList.contains("hidden");
  if (willOpen) show(archiveListBox);
  else hide(archiveListBox);
  archiveToggle.setAttribute("aria-expanded", String(willOpen));
});

archiveDeleteCancel?.addEventListener("click", () => closeArchiveDeleteModal());
archiveDeleteConfirm?.addEventListener("click", () => {
  if (!pendingArchiveDeleteId) return;
  deleteArchivedJob(pendingArchiveDeleteId);
  closeArchiveDeleteModal();
});
archiveDeleteModal?.addEventListener("click", (event) => {
  if (event.target === archiveDeleteModal) closeArchiveDeleteModal();
});

jobsNewBtn.addEventListener("click", () => {
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  archiveRerun = null;
  activeArchiveId = null;
  discoveryGeneration += 1;
  clearError();
  resetComposer();
  urlInput.value = "";
  createDraftJob();
  urlInput.focus();
});

pauseBtn.addEventListener("click", () => toggleJobPause());

firstChapterForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const fc = firstChapterUrlInput.value.trim();
  if (!fc) return;
  firstChapterBtn.disabled = true;
  firstChapterBtn.textContent = "Retrying…";
  startScrape(fc).finally(() => {
    firstChapterBtn.disabled = false;
    firstChapterBtn.textContent = "Continue";
  });
});

addChapterForm.addEventListener("submit", addReviewChapter);
addChapterUrlInput.addEventListener("input", applyDetectedChapterNumber);
addChapterNumberInput.addEventListener("input", () => {
  addChapterNumberAutoFilled = false;
});
window.addEventListener("resize", fitSourceTitle);

coverApplyBtn.addEventListener("click", applyCoverUrl);
reviewCoverUrlInput.addEventListener("input", () => {
  if (!reviewState) return;
  if (errorBox.textContent.includes("Cover image URL")) clearError();
  reviewState.appliedCoverUrl = null;
  const value = reviewCoverUrlInput.value.trim();
  const detected = reviewState.detectedCoverUrl || "";
  if (value && value === detected) {
    setCoverApplyStatus("Detected cover applied", true);
  } else if (value) {
    setCoverApplyStatus("Click Apply to use this URL", false);
  } else {
    setCoverApplyStatus(detected ? "Using detected cover" : "No cover", Boolean(detected));
  }
  syncActiveDraft();
});

sourcesAuto.addEventListener("click", () => {
  if (!pendingDiscovery || !sourceState) return;
  const defaults = pendingDiscovery.defaults || {};
  sourceState.order = [...(defaults.sourceOrder || [])];
  sourceState.enabled = new Set(defaults.enabledSourceIds || []);
  sourceState.overrides = {};
  sourceState.defaults = defaults;
  initializePartState(sourceState);
  renderSourceList();
  renderReviewChapters();
  renderChapterSourceList();
});

sourcesCancel.addEventListener("click", () => {
  if (autoDiscoverTimer) clearTimeout(autoDiscoverTimer);
  discoveryGeneration += 1;
  hide(sourcesPanel);
  hide(sourceControls);
  hide(detectedBox);
  reviewListBox.innerHTML = "";
  reviewCoverUrlInput.value = "";
  setCoverApplyStatus("", false);
  if (coverFileInput) coverFileInput.value = "";
  if (coverPreview) {
    coverPreview.removeAttribute("src");
    coverPreview.classList.add("hidden");
  }
  if (coverUploadStatus) {
    coverUploadStatus.textContent = "";
    coverUploadStatus.classList.remove("applied");
  }
  urlInput.value = "";
  pendingDiscovery = null;
  reviewState = null;
  sourceState = null;
  startBtn.disabled = false;
  startBtn.textContent = "Find chapters";
  syncActiveDraft();
});

sourcesStart.addEventListener("click", () => {
  if (!reviewState) return;
  if (!reviewState.token) {
    setError("This chapter preview expired. Search again.");
    return;
  }
  syncActiveDraft();

  let payload;
  try {
    payload = buildScrapePayload();
  } catch (err) {
    setError(err.message);
    openSettings();
    return;
  }
  const intentional = Boolean(archiveRerun || payload.includeChapterKeys?.length);
  if (!intentional) {
    const chapterKeys = [
      ...(reviewState.chapters || []).map((chapter) => chapter.number ?? chapter.chapter),
      ...(payload.addedChapters || []).map((chapter) => chapter.number),
      ...Object.keys(payload.chapterUrlOverrides || {}).map((key) =>
        key.startsWith("added:") ? Number(key.slice(6)) : Number(key),
      ),
    ];
    const matches = findDuplicateMatches({
      seriesKey: payload.seriesKey || seriesKeyFromUrl(payload.url),
      chapterKeys,
    });
    if (matches.length) {
      openDuplicateModal(payload, matches);
      return;
    }
  }
  hide(sourcesPanel);
  startJob(payload);
});

duplicateCancelBtn.addEventListener("click", () => closeDuplicateModal());
duplicateArchiveBtn.addEventListener("click", () => {
  const match = pendingDuplicate?.matches?.[0];
  closeDuplicateModal();
  if (!match) return;
  if (match.source === "job" && jobs.has(match.id)) {
    selectJob(match.id);
    return;
  }
  if (archiveListBox.classList.contains("hidden")) {
    show(archiveListBox);
    archiveToggle?.setAttribute("aria-expanded", "true");
  }
  openArchivedJob(match.id);
  const row = [...archiveListBox.querySelectorAll(".archive-row")].find(
    (entry) => entry.dataset.id === match.id,
  );
  if (row) {
    row.scrollIntoView({ block: "nearest" });
    row.focus();
  }
});
duplicateContinueBtn.addEventListener("click", () => {
  const payload = pendingDuplicate?.payload;
  closeDuplicateModal();
  if (!payload) return;
  hide(sourcesPanel);
  startJob(payload, { allowDuplicate: true });
});

jobsImportBtn?.addEventListener("click", () => openImportModal());
importCancelBtn.addEventListener("click", () => closeImportModal());
importStartBtn.addEventListener("click", () => importUrlList());

retryBtn.addEventListener("click", () => openRetryModal());
retryCancelBtn.addEventListener("click", () => closeRetryModal());
retryRescanBtn.addEventListener("click", () => rescanFailedChapters());
retrySelectedBtn.addEventListener("click", () => {
  const selection = readRetryRows();
  if (!selection) return;
  const rebuilding = Boolean(jobs.get(activeJobId)?.snap?.tempCleaned);
  retryJob(selection.chapterKeys, {
    rebuild: rebuilding,
    chapterUrlOverrides: selection.chapterUrlOverrides,
  });
});
resumeBtn.addEventListener("click", () => continueJob());
coverFileInput.addEventListener("change", () => {
  const file = coverFileInput.files?.[0];
  uploadCoverFile(file).finally(() => {
    coverFileInput.value = "";
  });
});
detailGapsBtn.addEventListener("click", () => {
  if (!currentDetailGapKeys.length) return;
  const snap = jobs.get(activeJobId)?.snap || archiveRecord(activeArchiveId)?.detail;
  const url = archiveRecord(activeArchiveId)?.url || jobs.get(activeJobId)?.url || urlInput.value;
  updateSeries(url, {
    title: snap?.title || archiveRecord(activeArchiveId)?.title,
    seriesKey: snap?.seriesKey || seriesKeyFromUrl(url),
    settings: archiveRecord(activeArchiveId)?.settings,
    includeKeys: currentDetailGapKeys,
    archiveId: activeArchiveId || jobs.get(activeJobId)?.archivedFrom || null,
  });
});
for (const link of [downloadLink, downloadCbzLink]) {
  link?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    downloadFromDetailLink(link);
  });
}
debugClearBtn.addEventListener("click", () => {
  debugLogBox.innerHTML = "";
});
