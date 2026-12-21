// js/scoreboard.js — UNBOUND SEEKERS Global Scoreboard (Stages × 16 Boards × Top 100)
"use strict";

const SCOREBOARD_API_URL = "https://script.google.com/macros/s/AKfycbyWETo6Kn9b__EvAXFPUHGQAMDSGQw92SZiL4zNOlJQL0jNb0MCUqh9RIrYaph3Axdt/exec";
const MAX_BOARD_RANKS = 100;
const PAGE_CHUNK_SIZE = 30;
const CARD_BASE_W = 880;
const CARD_BASE_H = 550;
const SUBMIT_TIMEOUT_MS = 30000; // 30s timeout -> auto-retrieve current table
const FETCH_TIMEOUT_MS = 15000;  // 15s timeout for table reads

const SCOREBOARD_STAGES = [
  { id: "001", label: "Stage 001 · Ink Ruins" },
  { id: "002", label: "Stage 002 · Snow Peak" },
  { id: "003", label: "Stage 003 · In the Sand" },
  { id: "004", label: "Stage 004 · Mega Mall" },
  { id: "005", label: "Stage 005 · Limestone Cavern" }
];

const SCOREBOARD_BOARDS = [
  // 5 Easy (5C1)
  { key: "E_ASTHMA",                   shortCode: "A",   tier: "EASY",   label: "Easy · Asthma" },
  { key: "E_BLIND",                    shortCode: "B",   tier: "EASY",   label: "Easy · Blind" },
  { key: "E_DEAF",                     shortCode: "D",   tier: "EASY",   label: "Easy · Deaf" },
  { key: "E_PROSTHESIS",               shortCode: "P",   tier: "EASY",   label: "Easy · Prosthesis" },
  { key: "E_TREMOR",                   shortCode: "T",   tier: "EASY",   label: "Easy · Tremor" },
  // 10 Medium (5C3)
  { key: "M_ASTHMA+BLIND+DEAF",        shortCode: "ABD", tier: "MEDIUM", label: "Med · Asthma + Blind + Deaf" },
  { key: "M_ASTHMA+BLIND+PROSTHESIS",  shortCode: "ABP", tier: "MEDIUM", label: "Med · Asthma + Blind + Prosthesis" },
  { key: "M_ASTHMA+BLIND+TREMOR",      shortCode: "ABT", tier: "MEDIUM", label: "Med · Asthma + Blind + Tremor" },
  { key: "M_ASTHMA+DEAF+PROSTHESIS",   shortCode: "ADP", tier: "MEDIUM", label: "Med · Asthma + Deaf + Prosthesis" },
  { key: "M_ASTHMA+DEAF+TREMOR",       shortCode: "ADT", tier: "MEDIUM", label: "Med · Asthma + Deaf + Tremor" },
  { key: "M_ASTHMA+PROSTHESIS+TREMOR", shortCode: "APT", tier: "MEDIUM", label: "Med · Asthma + Prosthesis + Tremor" },
  { key: "M_BLIND+DEAF+PROSTHESIS",    shortCode: "BDP", tier: "MEDIUM", label: "Med · Blind + Deaf + Prosthesis" },
  { key: "M_BLIND+DEAF+TREMOR",        shortCode: "BDT", tier: "MEDIUM", label: "Med · Blind + Deaf + Tremor" },
  { key: "M_BLIND+PROSTHESIS+TREMOR",  shortCode: "BPT", tier: "MEDIUM", label: "Med · Blind + Prosthesis + Tremor" },
  { key: "M_DEAF+PROSTHESIS+TREMOR",   shortCode: "DPT", tier: "MEDIUM", label: "Med · Deaf + Prosthesis + Tremor" },
  // 1 Hard (5C5)
  { key: "H_ALL5",                     shortCode: "ALL", tier: "HARD",   label: "Hard · All 5 Traits" }
];

function normalizeScoreStageId(stageId) {
  const raw = String(stageId || (typeof game !== "undefined" && game.stageId) || "001").trim();
  const num = parseInt(raw, 10);
  if (!Number.isFinite(num) || num < 1 || num > 999) return "001";
  return String(num).padStart(3, "0");
}

// Stage 001 -> original names (e.g. "M_ASTHMA+BLIND+DEAF")
// Stage 002+ -> simplified S00n_{CODE} (e.g. "S002_ABD", "S002_B", "S002_ALL")
function toSheetBoardKey(stageId, baseBoardKey) {
  const id = normalizeScoreStageId(stageId);
  const parsed = splitSheetBoardKey(baseBoardKey, id);
  const boardDef = SCOREBOARD_BOARDS.find(b => b.key === parsed.baseKey) || SCOREBOARD_BOARDS[1];

  if (id === "001") return boardDef.key;
  return `S${id}_${boardDef.shortCode}`;
}

function splitSheetBoardKey(fullOrBaseKey, fallbackStageId = null) {
  const raw = String(fullOrBaseKey || "E_BLIND").trim();
  const shortMatch = raw.match(/^S(\d{3})_([A-Z]+)$/);
  if (shortMatch) {
    const stageId = normalizeScoreStageId(shortMatch[1]);
    const found = SCOREBOARD_BOARDS.find(b => b.shortCode === shortMatch[2]);
    return {
      stageId,
      baseKey: found ? found.key : "E_BLIND"
    };
  }
  return {
    stageId: normalizeScoreStageId(fallbackStageId),
    baseKey: SCOREBOARD_BOARDS.some(b => b.key === raw) ? raw : "E_BLIND"
  };
}

function resolveBoardKeyFromTraits(traitsObj) {
  const active = Object.keys(traitsObj || {})
    .filter(k => Boolean(traitsObj[k]))
    .map(k => k.toUpperCase())
    .sort();

  if (active.length === 1) return "E_" + active[0];
  if (active.length === 3) return "M_" + active.join("+");
  if (active.length === 5) return "H_ALL5";
  return null;
}

function sanitizePlayerName(raw) {
  return String(raw || "")
    .replace(/[^A-Za-z0-9_\-.!@#$+*?]/g, "")
    .slice(0, 10);
}

function detectClientOS() {
  const ua = navigator.userAgent || "";
  const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  if (/iPhone|iPod/.test(ua)) return "iOS";
  if (/iPad/.test(ua) || (platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPadOS";
  if (/Android/i.test(ua)) return "Android";
  if (/Win/i.test(platform) || /Windows/i.test(ua)) return "Windows";
  if (/Mac/i.test(platform) || /Mac OS X/i.test(ua)) return "macOS";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/Linux/i.test(platform) || /Linux/i.test(ua)) return "Linux";
  return "Other";
}

function detectHostingPlatform() {
  const ref = (document.referrer || "").toLowerCase();
  const host = (window.location.hostname || "").toLowerCase();
  const combined = ref + " " + host;

  if (combined.includes("plicy.net")) return "PLiCy";
  if (combined.includes("itch.io") || combined.includes("itch.zone") || combined.includes("hwcdn.net")) return "itch.io";
  if (combined.includes("gamejolt.com") || combined.includes("gamejolt.net")) return "GameJolt";
  if (combined.includes("github.io")) return "GitHub";
  return "Web";
}

function computeScoreSignature(boardKey, name, score, floorBeaten) {
  const raw = `UBS_V1|${boardKey}|${name}|${score}|${floorBeaten}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function getDefaultPlayerName() {
  try {
    const params = new URLSearchParams(window.location.search);
    const gjUser = params.get("gjapi_username");
    if (gjUser) return sanitizePlayerName(gjUser);
  } catch (_) {}

  try {
    return sanitizePlayerName(localStorage.getItem("ub_last_name") || "");
  } catch (_) {
    return "";
  }
}

function saveLastPlayerName(name) {
  try {
    localStorage.setItem("ub_last_name", name);
  } catch (_) {}
}

async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, controller ? { ...options, signal: controller.signal } : options);
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const ScoreboardUI = (() => {
  const boardCache = new Map();
  let activeStageId = "001";
  let activeBaseKey = "E_BLIND";
  let highlightRank = null;
  let rootEl = null;
  let cardEl = null;
  let retryTimer = null;

  function getActiveSheetKey() {
    return toSheetBoardKey(activeStageId, activeBaseKey);
  }

  function isPortraitMode() {
    return window.innerHeight > window.innerWidth || window.innerWidth < 760;
  }

  function applyResponsiveScale() {
    if (!cardEl || !isOpen()) return;
    const portrait = isPortraitMode();
    cardEl.classList.toggle("ub-sb-portrait", portrait);

    if (portrait) {
      cardEl.style.transform = "none";
      return;
    }

    const availW = Math.max(300, window.innerWidth - 16);
    const availH = Math.max(240, window.innerHeight - 16);
    const scale = Math.min(1, availW / CARD_BASE_W, availH / CARD_BASE_H);
    cardEl.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : "none";
  }

  function ensureStageOption(stageId) {
    const stageSel = rootEl.querySelector("#ub-sb-stage-select");
    if (![...stageSel.options].some(o => o.value === stageId)) {
      const opt = document.createElement("option");
      opt.value = stageId;
      opt.textContent = `Stage ${stageId}`;
      stageSel.appendChild(opt);
    }
    stageSel.value = stageId;
  }

  function populateBoardDropdown(tierFilter, preferredBaseKey) {
    const boardSel = rootEl.querySelector("#ub-sb-board-select");
    const filtered = tierFilter === "ALL"
      ? SCOREBOARD_BOARDS
      : SCOREBOARD_BOARDS.filter(b => b.tier === tierFilter);

    boardSel.innerHTML = filtered
      .map(b => `<option value="${b.key}">${b.label}</option>`)
      .join("");

    if (preferredBaseKey && filtered.some(b => b.key === preferredBaseKey)) {
      boardSel.value = preferredBaseKey;
    } else if (filtered.length > 0) {
      boardSel.value = filtered[0].key;
    }
    return boardSel.value;
  }

  function ensureModalDOM() {
    if (rootEl) return rootEl;

    const style = document.createElement("style");
    style.textContent = `
      #ub-sb-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(15, 23, 42, 0.88);
        display: none;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        padding: 8px;
        box-sizing: border-box;
        font-family: "Courier New", Consolas, monospace;
        color: #f8fafc;
      }
      #ub-sb-card {
        width: ${CARD_BASE_W}px;
        height: ${CARD_BASE_H}px;
        flex-shrink: 0;
        transform-origin: center center;
        background: #1e293b;
        border: 2px solid #facc15;
        border-radius: 6px;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.65);
        display: flex;
        flex-direction: column;
        padding: 14px 16px;
        box-sizing: border-box;
        gap: 10px;
      }
      #ub-sb-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }
      #ub-sb-controls {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 1;
        min-width: 0;
      }
      #ub-sb-title-badge {
        color: #facc15;
        font-size: 14px;
        white-space: nowrap;
      }
      .ub-sb-select {
        background: #0f172a;
        color: #facc15;
        border: 1px solid #475569;
        padding: 5px 7px;
        font-family: inherit;
        font-size: 12px;
        border-radius: 4px;
      }
      #ub-sb-close {
        background: #dc2626;
        color: #ffffff;
        border: none;
        padding: 6px 12px;
        font-family: inherit;
        font-size: 13px;
        font-weight: bold;
        cursor: pointer;
        border-radius: 4px;
        white-space: nowrap;
      }
      #ub-sb-submit-box {
        background: #0f172a;
        border: 1px solid #facc15;
        border-radius: 4px;
        padding: 8px 10px;
        display: none;
        flex-direction: column;
        gap: 6px;
      }
      #ub-sb-run-summary {
        font-size: 12px;
        color: #e2e8f0;
        line-height: 1.35;
      }
      #ub-sb-submit-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      #ub-sb-name-input {
        width: 136px;
        background: #1e293b;
        color: #ffffff;
        border: 1px solid #facc15;
        border-radius: 3px;
        padding: 5px 8px;
        font-family: inherit;
        font-size: 14px;
        font-weight: bold;
        box-sizing: border-box;
      }
      #ub-sb-submit-btn {
        background: #16a34a;
        color: #ffffff;
        border: none;
        border-radius: 3px;
        padding: 6px 14px;
        font-family: inherit;
        font-size: 13px;
        font-weight: bold;
        cursor: pointer;
        white-space: nowrap;
      }
      #ub-sb-submit-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      #ub-sb-submit-msg {
        font-size: 12px;
        color: #facc15;
      }
      #ub-sb-scroll {
        flex: 1;
        overflow-y: auto;
        overflow-x: hidden;
        border: 1px solid #334155;
        background: #0f172a;
      }
      #ub-sb-table {
        width: 820px;
        table-layout: fixed;
        border-collapse: collapse;
        font-size: 13px;
      }
      #ub-sb-table th {
        position: sticky;
        top: 0;
        z-index: 2;
        background: #334155;
        color: #facc15;
        padding: 7px 6px;
        border-bottom: 1px solid #475569;
        white-space: nowrap;
      }
      #ub-sb-table td {
        padding: 6px 6px;
        border-bottom: 1px solid #1e293b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #ub-sb-table .col-rank  { width: 62px;  text-align: left; }
      #ub-sb-table .col-name  { width: 128px; text-align: left; font-weight: bold; }
      #ub-sb-table .col-score { width: 122px; text-align: right; color: #fde047; }
      #ub-sb-table .col-floor { width: 74px;  text-align: center; }
      #ub-sb-table .col-os    { width: 96px;  text-align: center; color: #cbd5e1; }
      #ub-sb-table .col-site  { width: 96px;  text-align: center; color: #38bdf8; }
      #ub-sb-table .col-time  { width: 242px; text-align: right; color: #94a3b8; }
      #ub-sb-table tr:nth-child(even) { background: rgba(30, 41, 59, 0.45); }
      #ub-sb-table tr.ub-me {
        background: rgba(250, 204, 21, 0.24);
        color: #fef08a;
        font-weight: bold;
      }
      #ub-sb-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: #94a3b8;
      }
      #ub-sb-foot-actions {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
      }
      .ub-sb-foot-btn {
        background: #334155;
        color: #f8fafc;
        border: 1px solid #475569;
        border-radius: 3px;
        padding: 3px 9px;
        font-family: inherit;
        font-size: 11px;
        cursor: pointer;
        white-space: nowrap;
      }

      /* Native Mobile Portrait Reflow (avoids 0.42x desktop shrink on 540w/390w screens) */
      #ub-sb-card.ub-sb-portrait {
        width: calc(100vw - 16px);
        max-width: 540px;
        height: calc(100dvh - 20px);
        max-height: 920px;
        padding: 12px;
        gap: 9px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-header {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-rows: auto auto auto;
        gap: 7px;
        align-items: center;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-controls {
        display: contents;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-title-badge {
        grid-column: 1;
        grid-row: 1;
        font-size: 17px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-close {
        grid-column: 2;
        grid-row: 1;
        min-height: 38px;
        padding: 8px 14px;
        font-size: 14px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-stage-select,
      #ub-sb-card.ub-sb-portrait #ub-sb-tier-select {
        min-height: 38px;
        font-size: 13.5px;
        padding: 6px 8px;
        width: 100%;
        box-sizing: border-box;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-stage-select {
        grid-column: 1;
        grid-row: 2;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-tier-select {
        grid-column: 2;
        grid-row: 2;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-board-select {
        grid-column: 1 / -1;
        grid-row: 3;
        min-height: 40px;
        font-size: 14px;
        padding: 7px 9px;
        width: 100%;
        box-sizing: border-box;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-submit-box {
        padding: 10px;
        gap: 8px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-run-summary {
        font-size: 13px;
        word-break: break-word;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-name-input {
        flex: 1;
        min-width: 132px;
        height: 42px;
        font-size: 16px;
        padding: 6px 10px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-submit-btn {
        height: 42px;
        padding: 0 16px;
        font-size: 14px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-submit-msg {
        flex-basis: 100%;
        font-size: 12.5px;
        line-height: 1.35;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-scroll {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-table {
        width: 720px;
        font-size: 14px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-table th {
        padding: 9px 6px;
        font-size: 13px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-table td {
        padding: 9px 6px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-rank  { width: 54px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-name  { width: 118px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-score { width: 108px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-floor { width: 64px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-os    { width: 84px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-site  { width: 84px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-table .col-time  { width: 208px; }
      #ub-sb-card.ub-sb-portrait #ub-sb-footer {
        flex-wrap: wrap;
        font-size: 12.5px;
        gap: 6px;
      }
      #ub-sb-card.ub-sb-portrait #ub-sb-status {
        order: 3;
        flex-basis: 100%;
        font-size: 12px;
      }
      #ub-sb-card.ub-sb-portrait .ub-sb-foot-btn {
        min-height: 36px;
        padding: 6px 12px;
        font-size: 13px;
      }
    `;
    document.head.appendChild(style);

    rootEl = document.createElement("div");
    rootEl.id = "ub-sb-overlay";
    rootEl.innerHTML = `
      <div id="ub-sb-card">
        <div id="ub-sb-header">
          <div id="ub-sb-controls">
            <strong id="ub-sb-title-badge">TOP 100</strong>
            <select id="ub-sb-stage-select" class="ub-sb-select">
              ${SCOREBOARD_STAGES.map(s => `<option value="${s.id}">${s.label}</option>`).join("")}
            </select>
            <select id="ub-sb-tier-select" class="ub-sb-select">
              <option value="ALL">All Tiers (16)</option>
              <option value="EASY">Easy (5)</option>
              <option value="MEDIUM">Medium (10)</option>
              <option value="HARD">Hard (1)</option>
            </select>
            <select id="ub-sb-board-select" class="ub-sb-select"></select>
          </div>
          <button id="ub-sb-close" type="button">CLOSE [ESC]</button>
        </div>

        <div id="ub-sb-submit-box">
          <div id="ub-sb-run-summary"></div>
          <div id="ub-sb-submit-row">
            <input id="ub-sb-name-input" type="text" maxlength="10" autocomplete="off" spellcheck="false" placeholder="Name (10 max)" />
            <button id="ub-sb-submit-btn" type="button">POST SCORE</button>
            <span id="ub-sb-submit-msg"></span>
          </div>
        </div>

        <div id="ub-sb-scroll">
          <table id="ub-sb-table">
            <thead>
              <tr>
                <th class="col-rank">#</th>
                <th class="col-name">NAME</th>
                <th class="col-score">SCORE</th>
                <th class="col-floor">FLOOR</th>
                <th class="col-os">OS</th>
                <th class="col-site">SITE</th>
                <th class="col-time">END TIME (GMT)</th>
              </tr>
            </thead>
            <tbody id="ub-sb-tbody"></tbody>
          </table>
        </div>

        <div id="ub-sb-footer">
          <span id="ub-sb-count-info">0 players</span>
          <span id="ub-sb-status">Scroll down to load more</span>
          <div id="ub-sb-foot-actions">
            <button id="ub-sb-refresh-btn" class="ub-sb-foot-btn" type="button">REFRESH</button>
            <button id="ub-sb-top-btn" class="ub-sb-foot-btn" type="button">TOP ^</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(rootEl);
    cardEl = rootEl.querySelector("#ub-sb-card");

    const stageSel = rootEl.querySelector("#ub-sb-stage-select");
    const tierSel = rootEl.querySelector("#ub-sb-tier-select");
    const boardSel = rootEl.querySelector("#ub-sb-board-select");
    stageSel.value = activeStageId;
    populateBoardDropdown("ALL", activeBaseKey);

    stageSel.addEventListener("change", () => {
      highlightRank = null;
      selectBoard(activeBaseKey, { keepTierFilter: true, stageId: stageSel.value });
    });

    tierSel.addEventListener("change", () => {
      highlightRank = null;
      const nextKey = populateBoardDropdown(tierSel.value, null);
      selectBoard(nextKey, { keepTierFilter: true, stageId: stageSel.value });
    });

    boardSel.addEventListener("change", () => {
      highlightRank = null;
      selectBoard(boardSel.value, { keepTierFilter: true, stageId: stageSel.value });
    });

    const nameInput = rootEl.querySelector("#ub-sb-name-input");
    nameInput.addEventListener("input", () => {
      const cleaned = sanitizePlayerName(nameInput.value);
      if (nameInput.value !== cleaned) nameInput.value = cleaned;
    });

    const scrollBox = rootEl.querySelector("#ub-sb-scroll");
    scrollBox.addEventListener("scroll", () => {
      const nearBottom = scrollBox.scrollTop + scrollBox.clientHeight >= scrollBox.scrollHeight - 60;
      if (nearBottom) loadMoreRows(getActiveSheetKey());
    });

    rootEl.querySelector("#ub-sb-refresh-btn").addEventListener("click", () => {
      refreshCurrentBoard();
    });

    rootEl.querySelector("#ub-sb-top-btn").addEventListener("click", () => {
      scrollBox.scrollTop = 0;
    });

    rootEl.querySelector("#ub-sb-close").addEventListener("click", close);

    window.addEventListener("keydown", (e) => {
      if (!isOpen()) return;
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    }, true);

    window.addEventListener("resize", applyResponsiveScale);
    return rootEl;
  }

  function getBoardState(sheetKey) {
    if (!boardCache.has(sheetKey)) {
      boardCache.set(sheetKey, {
        rows: [],
        total: 0,
        nextOffset: 0,
        hasMore: true,
        loading: false,
        reqToken: 0,
        lastError: ""
      });
    }
    return boardCache.get(sheetKey);
  }

  function renderRows(sheetKey) {
    const el = ensureModalDOM();
    const state = getBoardState(sheetKey);
    const tbody = el.querySelector("#ub-sb-tbody");
    const countEl = el.querySelector("#ub-sb-count-info");
    const statusEl = el.querySelector("#ub-sb-status");

    tbody.innerHTML = state.rows.map(r => {
      const isMe = highlightRank !== null && r.rank === highlightRank;
      return `
        <tr class="${isMe ? "ub-me" : ""}">
          <td class="col-rank">${isMe ? ">" : ""}${r.rank}</td>
          <td class="col-name">${escapeHtml(r.name)}</td>
          <td class="col-score">${Number(r.score).toLocaleString()}</td>
          <td class="col-floor">${r.floorBeaten}F</td>
          <td class="col-os">${escapeHtml(r.os)}</td>
          <td class="col-site">${escapeHtml(r.platform || "Web")}</td>
          <td class="col-time">${escapeHtml(r.endedAtGmt)}</td>
        </tr>
      `;
    }).join("");

    const shownTotal = Math.min(MAX_BOARD_RANKS, state.total || state.rows.length);
    countEl.textContent = shownTotal > 0
      ? `Showing ${state.rows.length} of ${shownTotal.toLocaleString()} (Top ${MAX_BOARD_RANKS})`
      : "0 records";

    if (state.loading) {
      const endIdx = Math.min(MAX_BOARD_RANKS, state.nextOffset + PAGE_CHUNK_SIZE);
      statusEl.textContent = `Loading #${state.nextOffset + 1}–#${endIdx}...`;
    } else if (state.lastError) {
      statusEl.textContent = `Load error: ${state.lastError} (click REFRESH)`;
    } else if (state.rows.length === 0) {
      statusEl.textContent = "No records yet — be the first!";
    } else if (state.hasMore && state.rows.length < MAX_BOARD_RANKS) {
      const nextCount = Math.min(PAGE_CHUNK_SIZE, MAX_BOARD_RANKS - state.rows.length);
      statusEl.textContent = `Scroll down to load next ${nextCount}`;
    } else {
      statusEl.textContent = `End of Top ${MAX_BOARD_RANKS} leaderboard`;
    }
  }

  async function loadMoreRows(sheetKey) {
    const state = getBoardState(sheetKey);
    if (state.loading || !state.hasMore) return;

    const remaining = MAX_BOARD_RANKS - state.rows.length;
    if (remaining <= 0) {
      state.hasMore = false;
      renderRows(sheetKey);
      return;
    }

    state.loading = true;
    state.lastError = "";
    const token = ++state.reqToken;
    const reqLimit = Math.min(PAGE_CHUNK_SIZE, remaining);
    renderRows(sheetKey);

    try {
      const url = `${SCOREBOARD_API_URL}?board=${encodeURIComponent(sheetKey)}&offset=${state.nextOffset}&limit=${reqLimit}&_t=${Date.now()}`;
      const res = await fetchWithTimeout(url, { cache: "no-store" }, FETCH_TIMEOUT_MS);
      const data = await res.json();

      if (boardCache.get(sheetKey) !== state || state.reqToken !== token) return;
      if (!data.ok) throw new Error(data.error || "Failed to load");

      const incoming = (Array.isArray(data.rows) ? data.rows : [])
        .filter(r => !Number.isFinite(Number(r.rank)) || Number(r.rank) <= MAX_BOARD_RANKS)
        .slice(0, Math.max(0, MAX_BOARD_RANKS - state.rows.length));
      state.rows.push(...incoming);
      state.total = Math.min(MAX_BOARD_RANKS, data.total || state.rows.length);
      state.nextOffset = Math.min(MAX_BOARD_RANKS, data.nextOffset || state.rows.length);
      state.hasMore = incoming.length > 0 && Boolean(data.hasMore) && state.rows.length < MAX_BOARD_RANKS;
    } catch (err) {
      if (boardCache.get(sheetKey) !== state || state.reqToken !== token) return;
      state.lastError = err.message || "Network error";
      state.hasMore = false;
    } finally {
      if (boardCache.get(sheetKey) === state && state.reqToken === token) {
        state.loading = false;
        if (getActiveSheetKey() === sheetKey) renderRows(sheetKey);
      }
    }
  }

  async function checkTop100Eligibility(sheetKey, score) {
    const url = `${SCOREBOARD_API_URL}?board=${encodeURIComponent(sheetKey)}&offset=${MAX_BOARD_RANKS - 1}&limit=1&_t=${Date.now()}`;
    const res = await fetchWithTimeout(url, { cache: "no-store" }, FETCH_TIMEOUT_MS);
    const data = await res.json();
    if (!data || !data.ok) throw new Error((data && data.error) || "Eligibility check failed");

    const total = Number(data.total || 0);
    const rows = Array.isArray(data.rows) ? data.rows : [];
    if (total < MAX_BOARD_RANKS || rows.length === 0) {
      return { eligible: true, total, cutoffScore: null };
    }
    const cutoffScore = Number(rows[0].score || 0);
    return {
      eligible: score > cutoffScore,
      total,
      cutoffScore
    };
  }

  async function selectBoard(boardKey, opts = {}) {
    const parsed = splitSheetBoardKey(boardKey, opts.stageId);
    activeStageId = parsed.stageId;
    activeBaseKey = parsed.baseKey;
    const sheetKey = getActiveSheetKey();

    const el = ensureModalDOM();
    ensureStageOption(activeStageId);
    if (!opts.keepTierFilter) {
      el.querySelector("#ub-sb-tier-select").value = "ALL";
      populateBoardDropdown("ALL", activeBaseKey);
    } else {
      el.querySelector("#ub-sb-board-select").value = activeBaseKey;
    }
    el.querySelector("#ub-sb-scroll").scrollTop = 0;

    const state = getBoardState(sheetKey);
    renderRows(sheetKey);
    if (state.rows.length === 0 && state.hasMore) {
      await loadMoreRows(sheetKey);
    }
  }

  async function refreshCurrentBoard(expectedMinTotal = 0) {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    const targetSheetKey = getActiveSheetKey();
    const targetStage = activeStageId;
    const targetBase = activeBaseKey;
    boardCache.delete(targetSheetKey);
    await selectBoard(targetBase, { keepTierFilter: true, stageId: targetStage });

    const state = getBoardState(targetSheetKey);
    if (expectedMinTotal > 0 && state.rows.length === 0 && getActiveSheetKey() === targetSheetKey) {
      retryTimer = setTimeout(async () => {
        if (!isOpen() || getActiveSheetKey() !== targetSheetKey) return;
        boardCache.delete(targetSheetKey);
        await selectBoard(targetBase, { keepTierFilter: true, stageId: targetStage });
      }, 1200);
    }
  }

  function openVictorySubmit(gameState, heroState) {
    const el = ensureModalDOM();
    const stageId = normalizeScoreStageId(gameState?.stageId);
    const baseKey = resolveBoardKeyFromTraits(heroState.traits);
    const baseFloors = Math.max(1, Math.floor(gameState.transitions || 0));
    const bossBonus = (gameState.bossDefeated || gameState.room?.roomType === "TREASURE" || gameState.room?.isFinal) ? 1 : 0;
    const floorBeaten = Number.isFinite(gameState.floorBeaten) ? gameState.floorBeaten : (baseFloors + bossBonus);
    const score = Math.max(0, Math.floor(gameState.score || 0));
    const os = detectClientOS();
    const platform = detectHostingPlatform();

    el.style.display = "flex";
    applyResponsiveScale();

    const submitBox = el.querySelector("#ub-sb-submit-box");
    const summaryEl = el.querySelector("#ub-sb-run-summary");
    const submitBtn = el.querySelector("#ub-sb-submit-btn");
    const msgEl = el.querySelector("#ub-sb-submit-msg");
    const nameInput = el.querySelector("#ub-sb-name-input");

    if (!baseKey) {
      submitBox.style.display = "none";
      selectBoard("E_BLIND", { stageId });
      return;
    }

    const sheetBoardKey = toSheetBoardKey(stageId, baseKey);

    submitBox.style.display = "flex";
    nameInput.style.display = "none";
    submitBtn.style.display = "none";
    submitBtn.disabled = true;
    nameInput.value = getDefaultPlayerName();
    summaryEl.textContent = `STAGE ${stageId} (${sheetBoardKey})  |  SCORE: ${score.toLocaleString()}  |  FLOOR: ${floorBeaten}F  |  OS: ${os}  |  SITE: ${platform}`;
    msgEl.textContent = `Checking Top ${MAX_BOARD_RANKS} eligibility...`;

    let isSubmitting = false;

    const runEligibilityCheck = async () => {
      submitBtn.onclick = null;
      nameInput.style.display = "none";
      submitBtn.style.display = "none";
      submitBtn.disabled = true;
      msgEl.textContent = `Checking Top ${MAX_BOARD_RANKS} eligibility...`;

      try {
        const check = await checkTop100Eligibility(sheetBoardKey, score);
        if (!isOpen()) return;

        if (!check.eligible) {
          nameInput.style.display = "none";
          submitBtn.style.display = "none";
          submitBtn.disabled = true;
          msgEl.textContent = `Outside Top ${MAX_BOARD_RANKS} — need > ${Number(check.cutoffScore || 0).toLocaleString()} pts to sign your name.`;
          return;
        }

        nameInput.style.display = "";
        submitBtn.style.display = "";
        submitBtn.textContent = "POST SCORE";
        submitBtn.disabled = false;
        msgEl.textContent = check.cutoffScore !== null
          ? `Top ${MAX_BOARD_RANKS} Qualified! (Beats #${MAX_BOARD_RANKS}: ${check.cutoffScore.toLocaleString()}) — Allowed: A-Z, a-z, 0-9, _ - . ! @ # $ + * ?`
          : `Top ${MAX_BOARD_RANKS} Qualified! Allowed: A-Z, a-z, 0-9, _ - . ! @ # $ + * ?`;

        submitBtn.onclick = handlePostScore;
        if (!isPortraitMode()) {
          setTimeout(() => nameInput.focus(), 50);
        }
      } catch (err) {
        if (!isOpen()) return;
        nameInput.style.display = "none";
        submitBtn.style.display = "";
        submitBtn.textContent = "RETRY CHECK";
        submitBtn.disabled = false;
        msgEl.textContent = `Could not verify Top ${MAX_BOARD_RANKS} cutoff (${err.message || "Network error"}).`;
        submitBtn.onclick = () => runEligibilityCheck();
      }
    };

    const handlePostScore = async () => {
      if (isSubmitting) return;
      isSubmitting = true;

      const cleanName = sanitizePlayerName(nameInput.value) || "SEEKER";
      saveLastPlayerName(cleanName);
      submitBtn.disabled = true;
      msgEl.textContent = "Posting score (auto-refreshing in 30s if slow)...";

      try {
        const sig = computeScoreSignature(sheetBoardKey, cleanName, score, floorBeaten);
        const res = await fetchWithTimeout(
          SCOREBOARD_API_URL,
          {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
              boardKey: sheetBoardKey,
              name: cleanName,
              score,
              floorBeaten,
              os,
              platform,
              sig
            })
          },
          SUBMIT_TIMEOUT_MS
        );
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Submit failed");

        const rankedInTop100 = Boolean(data.rank && Number(data.rank) <= MAX_BOARD_RANKS);
        highlightRank = rankedInTop100 ? Number(data.rank) : null;
        const shownTotal = Math.min(MAX_BOARD_RANKS, Number(data.total || 0));
        msgEl.textContent = rankedInTop100
          ? `Rank #${data.rank} of ${shownTotal} (${data.record.endedAtGmt})`
          : `Outside Top ${MAX_BOARD_RANKS} — not listed on the leaderboard.`;

        await refreshCurrentBoard(shownTotal || 1);
      } catch (err) {
        msgEl.textContent = `${err.message} — retrieving current table...`;
        await refreshCurrentBoard(0);

        const state = getBoardState(sheetBoardKey);
        const savedRow = state.rows.find(
          r => r.name === cleanName && Number(r.score) === score && Number(r.floorBeaten) === floorBeaten
        );

        if (savedRow && Number(savedRow.rank) <= MAX_BOARD_RANKS) {
          highlightRank = savedRow.rank;
          renderRows(sheetBoardKey);
          msgEl.textContent = `Saved! Rank #${savedRow.rank} of ${Math.min(MAX_BOARD_RANKS, state.total)} (${savedRow.endedAtGmt})`;
        } else {
          submitBtn.disabled = false;
          msgEl.textContent = `${err.message} — table refreshed. Click POST SCORE to retry.`;
        }
      } finally {
        isSubmitting = false;
      }
    };

    selectBoard(baseKey, { stageId });
    runEligibilityCheck();
  }

  function openBrowser(initialBoardKey = "E_BLIND", initialStageId = null) {
    const el = ensureModalDOM();
    highlightRank = null;
    el.querySelector("#ub-sb-submit-box").style.display = "none";
    el.style.display = "flex";
    applyResponsiveScale();
    const parsed = splitSheetBoardKey(initialBoardKey, initialStageId);
    selectBoard(parsed.baseKey, { stageId: parsed.stageId });
  }

  function close() {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (rootEl) rootEl.style.display = "none";
  }

  function isOpen() {
    return Boolean(rootEl && rootEl.style.display === "flex");
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));
  }

  return { openVictorySubmit, openBrowser, close, isOpen };
})();
