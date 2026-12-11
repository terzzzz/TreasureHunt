// Stages/003/runtime.js // Updated: 2026-12-10 (Unified Asset Slicers, Load Gate, Enemy Stat Boost, onScreenLoad & Book 003 Registration)
"use strict";

const STAGE003_ENEMY_HP_MULT = 2.5;

const STAGE003_BASE_URL = (() => {
  try {
    if (document.currentScript && document.currentScript.src) {
      return new URL("./", document.currentScript.src).href;
    }
  } catch (_) {}
  return new URL("./Stages/003/", window.location.href).href;
})();

function resolveStage003AssetUrl(relPath) {
  try {
    return new URL(relPath, STAGE003_BASE_URL).href;
  } catch (_) {
    return `./Stages/003/${relPath}`;
  }
}

function trackStage003Image(img) {
  if (img && typeof window !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.track(img);
  }
  return img;
}

function applyStage003EnemyHpBoost(e) {
  if (!e || e._hpBoosted003 || !e.alive || !(e.maxHp > 0)) return;
  e._hpBoosted003 = true;
  const boostedMax = Math.max(e.maxHp + 25, Math.round(e.maxHp * STAGE003_ENEMY_HP_MULT));
  const delta = boostedMax - e.maxHp;
  e.maxHp = boostedMax;
  if (e.hp > 0) e.hp += delta;
}

// ============================================================================
// UNIFIED WHITE-BACKGROUND FLOOD-FILL & TRIMMER
// ============================================================================
function floodFillRemoveWhiteBg003(img, opts = {}) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

  const whiteThreshold = opts.whiteThreshold ?? 232;
  const chromaTol = opts.chromaTol ?? 24;
  const edgeThreshold = opts.edgeThreshold ?? 198;
  const eightWay = Boolean(opts.eightWay);

  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  octx.drawImage(img, 0, 0, w, h);

  const imgData = octx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const visited = new Uint8Array(w * h);
  const stack = [];

  const isBgWhite = (idx) => {
    const p4 = idx * 4;
    if (d[p4 + 3] < 24) return true;
    const minC = Math.min(d[p4], d[p4 + 1], d[p4 + 2]);
    const maxC = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
    return minC >= whiteThreshold && (maxC - minC) <= chromaTol;
  };

  for (let x = 0; x < w; x++) {
    stack.push(x, (h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    stack.push(y * w, y * w + (w - 1));
  }

  while (stack.length > 0) {
    const idx = stack.pop();
    if (visited[idx]) continue;
    visited[idx] = 1;
    if (!isBgWhite(idx)) continue;

    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (eightWay) {
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = ny * w + nx;
          if (!visited[nIdx]) stack.push(nIdx);
        }
      }
    } else {
      if (x > 0 && !visited[idx - 1]) stack.push(idx - 1);
      if (x < w - 1 && !visited[idx + 1]) stack.push(idx + 1);
      if (y > 0 && !visited[idx - w]) stack.push(idx - w);
      if (y < h - 1 && !visited[idx + w]) stack.push(idx + w);
    }
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p4 = idx * 4;
      if (d[p4 + 3] === 0) continue;
      const touchesTransparent =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0;
      const minC = Math.min(d[p4], d[p4 + 1], d[p4 + 2]);
      const maxC = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
      if (touchesTransparent && minC >= edgeThreshold && (maxC - minC) <= 34) {
        const keep = Math.max(0, Math.min(1, (whiteThreshold + 6 - minC) / Math.max(1, whiteThreshold + 6 - edgeThreshold)));
        d[p4 + 3] = Math.round(d[p4 + 3] * keep);
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
  return { canvas: off, data: d, w, h };
}

function cleanAndTrimSingleSprite003(img, opts = {}) {
  const res = floodFillRemoveWhiteBg003(img, opts);
  if (!res) return null;
  const { canvas: off, data: d, w, h } = res;

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX >= minX && maxY >= minY) {
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const trimmed = document.createElement("canvas");
    trimmed.width = cw;
    trimmed.height = ch;
    trimmed.getContext("2d").drawImage(off, minX, minY, cw, ch, 0, 0, cw, ch);
    return trimmed;
  }
  return off;
}

// ============================================================================
// CONNECTED-COMPONENT SPRITE SHEET SLICERS (Snake, Scorpion, Dartman, SandWorm)
// ============================================================================
function extractMergedBlobs003(d, w, h, opts = {}) {
  const maxLuma = opts.maxLuma ?? 255;
  const fg = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p4 = i * 4;
    if (d[p4 + 3] > 32 && (maxLuma >= 255 || Math.min(d[p4], d[p4 + 1], d[p4 + 2]) < maxLuma)) {
      fg[i] = 1;
    }
  }

  const seen = new Uint8Array(w * h);
  const blobs = [];
  const q = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (!fg[start] || seen[start]) continue;

      seen[start] = 1;
      q.length = 0;
      q.push(start);

      let minX = x, maxX = x, minY = y, maxY = y, area = 0;
      while (q.length > 0) {
        const cur = q.pop();
        area++;
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (fg[nIdx] && !seen[nIdx]) {
              seen[nIdx] = 1;
              q.push(nIdx);
            }
          }
        }
      }

      if (area >= 4) blobs.push({ minX, minY, maxX, maxY });
    }
  }

  const maxGapX = opts.maxGapX ?? Math.max(16, Math.round(w * 0.024));
  const maxGapY = opts.maxGapY ?? Math.max(14, Math.round(h * 0.022));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < blobs.length; i++) {
      for (let j = i + 1; j < blobs.length; j++) {
        const a = blobs[i];
        const b = blobs[j];
        const gapX = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
        const gapY = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
        if (gapX <= maxGapX && gapY <= maxGapY) {
          a.minX = Math.min(a.minX, b.minX);
          a.minY = Math.min(a.minY, b.minY);
          a.maxX = Math.max(a.maxX, b.maxX);
          a.maxY = Math.max(a.maxY, b.maxY);
          blobs.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  return blobs;
}

function cropAnchoredSpriteBox003(off, d, w, h, box, anchorStartFrac = 0.52) {
  const x0 = Math.max(0, box.minX - 1);
  const y0 = Math.max(0, box.minY - 1);
  const x1 = Math.min(w - 1, box.maxX + 1);
  const y1 = Math.min(h - 1, box.maxY + 1);
  const cw = Math.max(1, x1 - x0 + 1);
  const ch = Math.max(1, y1 - y0 + 1);

  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  canvas.getContext("2d").drawImage(off, x0, y0, cw, ch, 0, 0, cw, ch);

  let sumX = 0;
  let weight = 0;
  const legStartY = y0 + Math.floor(ch * anchorStartFrac);
  for (let py = legStartY; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      if (d[(py * w + px) * 4 + 3] > 64) {
        sumX += (px - x0);
        weight++;
      }
    }
  }
  canvas._bodyAnchorX = weight > 0 ? (sumX / weight) / cw : 0.5;
  return canvas;
}

function sliceSnakeSheet003(img) {
  const res = floodFillRemoveWhiteBg003(img, { whiteThreshold: 230, edgeThreshold: 206 });
  if (!res) return null;
  const { canvas: off, data: d, w, h } = res;

  const rowHasPixels = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    let count = 0;
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 28) count++;
    }
    if (count >= 6) rowHasPixels[y] = 1;
  }

  const bands = [];
  let inBand = false;
  let bandStart = 0;
  for (let y = 0; y < h; y++) {
    if (rowHasPixels[y] && !inBand) {
      inBand = true;
      bandStart = y;
    } else if (!rowHasPixels[y] && inBand) {
      if (y - bandStart >= 12) bands.push({ y0: bandStart, y1: y - 1 });
      inBand = false;
    }
  }
  if (inBand && h - bandStart >= 12) bands.push({ y0: bandStart, y1: h - 1 });

  const frameSlices = bands.length === 5
    ? bands
    : [0, 1, 2, 3, 4].map(i => ({
        y0: Math.floor((i * h) / 5),
        y1: Math.floor(((i + 1) * h) / 5) - 1
      }));

  return frameSlices.map(({ y0, y1 }) => {
    let minX = w, minY = y1, maxX = -1, maxY = y0;
    for (let y = y0; y <= y1; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 22) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      minX = 0; maxX = w - 1; minY = y0; maxY = y1;
    }
    const cw = Math.max(1, maxX - minX + 1);
    const ch = Math.max(1, maxY - minY + 1);
    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = cw;
    frameCanvas.height = ch;
    frameCanvas.getContext("2d").drawImage(off, minX, minY, cw, ch, 0, 0, cw, ch);
    return frameCanvas;
  });
}

function sliceScorpionSheet003(img) {
  const res = floodFillRemoveWhiteBg003(img, {
    whiteThreshold: 224,
    chromaTol: 28,
    edgeThreshold: 182,
    eightWay: true
  });
  if (!res) return null;
  const { canvas: off, data: d, w, h } = res;

  for (let i = 0; i < w * h; i++) {
    const p4 = i * 4;
    if (d[p4 + 3] === 0) continue;
    const minC = Math.min(d[p4], d[p4 + 1], d[p4 + 2]);
    const maxC = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
    if (minC >= 208 && (maxC - minC) <= 24) d[p4 + 3] = 0;
  }
  off.getContext("2d").putImageData(new ImageData(d, w, h), 0, 0);

  const blobs = extractMergedBlobs003(d, w, h, {
    maxLuma: 204,
    maxGapX: Math.max(14, Math.round(w * 0.032)),
    maxGapY: Math.max(10, Math.round(h * 0.024))
  });
  const figures = blobs.filter(b => (b.maxX - b.minX + 1) >= w * 0.08 && (b.maxY - b.minY + 1) >= h * 0.05);

  const col1 = figures.filter(b => (b.minX + b.maxX) * 0.5 < w * 0.30).sort((a, b) => a.minY - b.minY).map(b => cropAnchoredSpriteBox003(off, d, w, h, b, 0.45));
  const col2 = figures.filter(b => {
    const cx = (b.minX + b.maxX) * 0.5;
    return cx >= w * 0.30 && cx < w * 0.66;
  }).sort((a, b) => a.minY - b.minY).map(b => cropAnchoredSpriteBox003(off, d, w, h, b, 0.45));
  const col3 = figures.filter(b => (b.minX + b.maxX) * 0.5 >= w * 0.66).sort((a, b) => a.minY - b.minY).map(b => cropAnchoredSpriteBox003(off, d, w, h, b, 0.45));

  let walk = col1;
  if (walk.length < 4) {
    const col1W = Math.floor(w * 0.28);
    walk = [0, 1, 2, 3].map(r => cropAnchoredSpriteBox003(off, d, w, h, {
      minX: 0,
      maxX: col1W,
      minY: Math.floor((r * h) / 4),
      maxY: Math.floor(((r + 1) * h) / 4) - 1
    }, 0.45));
  }
  if (!walk.length) return null;

  return {
    walk,
    strike: [col2[0] || walk[0], col2[1] || col2[0] || walk[0], col2[2] || col2[1] || walk[0], col2[3] || col2[0] || walk[0]],
    dead: col3[0] || walk[0]
  };
}

function sliceThreeRowSheet003(img, opts = {}) {
  const res = floodFillRemoveWhiteBg003(img, {
    whiteThreshold: opts.whiteThreshold ?? 234,
    chromaTol: 22,
    edgeThreshold: 200,
    eightWay: true
  });
  if (!res) return null;
  const { canvas: off, data: d, w, h } = res;

  const blobs = extractMergedBlobs003(d, w, h);
  const minWFrac = opts.minWFrac ?? 0.06;
  const minHFrac = opts.minHFrac ?? 0.08;
  const anchorStartFrac = opts.anchorStartFrac ?? 0.55;
  const figures = blobs.filter(b => (b.maxX - b.minX + 1) >= w * minWFrac && (b.maxY - b.minY + 1) >= h * minHFrac);

  const row1 = figures.filter(b => (b.minY + b.maxY) * 0.5 < h * 0.34).sort((a, b) => a.minX - b.minX).map(b => cropAnchoredSpriteBox003(off, d, w, h, b, anchorStartFrac));
  const row2 = figures.filter(b => {
    const cy = (b.minY + b.maxY) * 0.5;
    return cy >= h * 0.34 && cy < h * 0.67;
  }).sort((a, b) => a.minX - b.minX).map(b => cropAnchoredSpriteBox003(off, d, w, h, b, anchorStartFrac));
  const row3 = figures.filter(b => (b.minY + b.maxY) * 0.5 >= h * 0.67).sort((a, b) => a.minX - b.minX).map(b => cropAnchoredSpriteBox003(off, d, w, h, b, anchorStartFrac));

  if (!row1.length) return null;
  return {
    walk: row1,
    shoot: [row2[0] || row1[0], row2[1] || row2[0] || row1[0], row2[2] || row2[1] || row1[0], row2[3] || row2[0] || row1[0]],
    dead: [row3[0] || row1[0], row3[1] || row3[0] || row1[0], row3[2] || row3[1] || row1[0], row3[3] || row3[2] || row3[0] || row1[0]]
  };
}

// ============================================================================
// 4-PANEL BOXED BOSS & MUCUS SHEET SLICER (boss_worm_*.jpeg)
// ============================================================================
function detectGridBorders003(d, w, h) {
  const isBorderPx = (idx) => {
    const r = d[idx], g = d[idx + 1], b = d[idx + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return maxC < 205 && (maxC - minC) < 28;
  };

  const hRows = [];
  const xStep = Math.max(8, Math.floor(w / 90));
  const xStart = Math.floor(w * 0.06);
  const xEnd = Math.floor(w * 0.94);
  const hSampleCount = Math.max(1, Math.floor((xEnd - xStart) / xStep));
  for (let y = 0; y < h; y++) {
    let hits = 0;
    for (let x = xStart; x < xEnd; x += xStep) {
      if (isBorderPx((y * w + x) * 4)) hits++;
    }
    if (hits >= hSampleCount * 0.78) hRows.push(y);
  }

  const vCols = [];
  const yTop = hRows.length >= 2 ? hRows[0] + 4 : Math.floor(h * 0.30);
  const yBot = hRows.length >= 2 ? hRows[hRows.length - 1] - 4 : Math.floor(h * 0.68);
  const yStep = Math.max(4, Math.floor((yBot - yTop) / 24));
  const vSampleCount = Math.max(1, Math.floor((yBot - yTop) / yStep));
  for (let x = 0; x < w; x++) {
    let hits = 0;
    for (let y = yTop; y < yBot; y += yStep) {
      if (isBorderPx((y * w + x) * 4)) hits++;
    }
    if (hits >= vSampleCount * 0.78) vCols.push(x);
  }

  const groupAdjacent = (arr, gap = 6) => {
    const groups = [];
    for (const v of arr) {
      const last = groups[groups.length - 1];
      if (last && v - last[last.length - 1] <= gap) last.push(v);
      else groups.push([v]);
    }
    return groups.map(g => ({ min: g[0], max: g[g.length - 1] }));
  };

  const hGroups = groupAdjacent(hRows);
  const vGroups = groupAdjacent(vCols);

  if (hGroups.length >= 2 && vGroups.length >= 5) {
    const innerTop = hGroups[0].max + 5;
    const innerBottom = hGroups[hGroups.length - 1].min - 5;
    if (innerBottom > innerTop + 32) {
      const cells = [];
      for (let i = 0; i < 4; i++) {
        const x0 = vGroups[i].max + 5;
        const x1 = vGroups[i + 1].min - 5;
        if (x1 > x0 + 24) {
          cells.push({ x0, y0: innerTop, x1, y1: innerBottom });
        }
      }
      if (cells.length === 4) return cells;
    }
  }

  // Exact ratio fallback matching 2720x1530 / 1584x672 sheets
  const fbTop = Math.round(h * 0.295);
  const fbBot = Math.round(h * 0.682);
  const marginX = Math.round(w * 0.022);
  const cellW = Math.floor((w - marginX * 2) / 4);
  return [0, 1, 2, 3].map(i => ({
    x0: marginX + i * cellW + 5,
    y0: fbTop,
    x1: marginX + (i + 1) * cellW - 5,
    y1: fbBot
  }));
}

function sliceFourPanelBoxedSheet003(img, opts = {}) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w < 40 || h < 40) return null;

  const probe = document.createElement("canvas");
  probe.width = w;
  probe.height = h;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  pctx.drawImage(img, 0, 0, w, h);

  const rawData = pctx.getImageData(0, 0, w, h).data;
  const cells = detectGridBorders003(rawData, w, h);
  const anchorStartFrac = opts.anchorStartFrac ?? 0.45;
  const frames = [];

  for (const cell of cells) {
    const cw = cell.x1 - cell.x0 + 1;
    const ch = cell.y1 - cell.y0 + 1;
    const cellCanvas = document.createElement("canvas");
    cellCanvas.width = cw;
    cellCanvas.height = ch;
    cellCanvas.getContext("2d").drawImage(probe, cell.x0, cell.y0, cw, ch, 0, 0, cw, ch);

    const cleaned = floodFillRemoveWhiteBg003(cellCanvas, {
      whiteThreshold: opts.whiteThreshold ?? 228,
      chromaTol: opts.chromaTol ?? 26,
      edgeThreshold: opts.edgeThreshold ?? 194,
      eightWay: Boolean(opts.eightWay)
    });
    if (!cleaned) continue;

    const { canvas: off, data: d, w: ow, h: oh } = cleaned;
    let minX = ow, minY = oh, maxX = -1, maxY = -1;
    for (let y = 0; y < oh; y++) {
      for (let x = 0; x < ow; x++) {
        if (d[(y * ow + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX >= minX && maxY >= minY) {
      frames.push(cropAnchoredSpriteBox003(off, d, ow, oh, { minX, minY, maxX, maxY }, anchorStartFrac));
    }
  }

  return frames.length === 4 ? frames : null;
}

// ============================================================================
// BOOK 003 ASSET CACHE & LAZY GETTERS (window.STAGE003_ASSETS)
// ============================================================================
function createLazySpriteSlot003(candidates, processor) {
  return {
    candidates: Array.isArray(candidates) ? candidates : [candidates],
    img: null,
    processed: null,
    failed: false,
    get() {
      if (this.failed) return null;
      if (this.processed) return this.processed;
      if (!this.img) {
        const tryLoad = (idx) => {
          if (idx >= this.candidates.length) {
            this.failed = true;
            return;
          }
          const img = new Image();
          img.onerror = () => {
            img._loadFailed = true;
            tryLoad(idx + 1);
          };
          img.src = this.candidates[idx];
          this.img = trackStage003Image(img);
        };
        tryLoad(0);
      }
      if (this.img && this.img.complete && this.img.naturalWidth > 0) {
        try {
          this.processed = processor(this.img);
        } catch (_) {
          this.failed = true;
          this.img._loadFailed = true;
        }
      }
      return this.processed;
    }
  };
}

const STAGE003_BG_CACHE = {
  bg001: { src: resolveStage003AssetUrl("bg/bg001.jpeg"), img: null, failed: false },
  bg002: { src: resolveStage003AssetUrl("bg/bg002.jpeg"), img: null, failed: false },
  bg003: { src: resolveStage003AssetUrl("bg/bg003.png"),  img: null, failed: false },
  bg004: { src: resolveStage003AssetUrl("bg/bg004.jpeg"), img: null, failed: false }
};

function getDirectStage003Bg(key) {
  const entry = STAGE003_BG_CACHE[key] || STAGE003_BG_CACHE.bg001;
  if (!entry) return null;
  if (!entry.img && !entry.failed) {
    const img = new Image();
    img.onerror = () => {
      entry.failed = true;
      img._loadFailed = true;
    };
    img.src = entry.src;
    entry.img = trackStage003Image(img);
  }
  if (entry.img && entry.img.complete && entry.img.naturalWidth > 0) return entry.img;
  for (const k of ["bg001", "bg002", "bg003", "bg004"]) {
    const alt = STAGE003_BG_CACHE[k];
    if (alt && alt.img && alt.img.complete && alt.img.naturalWidth > 0) return alt.img;
  }
  return null;
}

const STAGE003_SLOTS = {
  coins: createLazySpriteSlot003(resolveStage003AssetUrl("coins.jpeg"), (img) => cleanAndTrimSingleSprite003(img, { whiteThreshold: 232, edgeThreshold: 205 })),
  path002: createLazySpriteSlot003(resolveStage003AssetUrl("path002.jpg"), (img) => cleanAndTrimSingleSprite003(img, { whiteThreshold: 224, edgeThreshold: 185 })),
  dart: createLazySpriteSlot003([resolveStage003AssetUrl("dart.png"), resolveStage003AssetUrl("dart.jpeg"), resolveStage003AssetUrl("dart.jpg")], (img) => cleanAndTrimSingleSprite003(img, { whiteThreshold: 232, edgeThreshold: 195 })),
  snake: createLazySpriteSlot003([resolveStage003AssetUrl("snake.png"), resolveStage003AssetUrl("snake.jpeg"), resolveStage003AssetUrl("snake.jpg")], sliceSnakeSheet003),
  scorpion: createLazySpriteSlot003(resolveStage003AssetUrl("scorpion.jpg"), sliceScorpionSheet003),
  dartman: createLazySpriteSlot003(resolveStage003AssetUrl("dartman.png"), (img) => sliceThreeRowSheet003(img, { whiteThreshold: 234, minWFrac: 0.06, minHFrac: 0.08, anchorStartFrac: 0.55 })),
  bossWalk: createLazySpriteSlot003(resolveStage003AssetUrl("boss_worm_walk.jpeg"), (img) => sliceFourPanelBoxedSheet003(img, { whiteThreshold: 230, anchorStartFrac: 0.50 })),
  bossShoot: createLazySpriteSlot003(resolveStage003AssetUrl("boss_worm_shoot.jpeg"), (img) => sliceFourPanelBoxedSheet003(img, { whiteThreshold: 230, anchorStartFrac: 0.50 })),
  bossDead: createLazySpriteSlot003(resolveStage003AssetUrl("boss_worm_dead.jpeg"), (img) => sliceFourPanelBoxedSheet003(img, { whiteThreshold: 230, anchorStartFrac: 0.50 })),
  mucusball: createLazySpriteSlot003(resolveStage003AssetUrl("boss_worm_mucusball.jpeg"), (img) => sliceFourPanelBoxedSheet003(img, { whiteThreshold: 232, chromaTol: 30, edgeThreshold: 190 })),
  treasure1: createLazySpriteSlot003(resolveStage003AssetUrl("treasure001.png"), (img) => cleanAndTrimSingleSprite003(img, { whiteThreshold: 236, edgeThreshold: 205 })),
  treasure2: createLazySpriteSlot003(resolveStage003AssetUrl("treasure002.png"), (img) => cleanAndTrimSingleSprite003(img, { whiteThreshold: 236, edgeThreshold: 205 })),
  treasure3: createLazySpriteSlot003(resolveStage003AssetUrl("treasure003.png"), (img) => cleanAndTrimSingleSprite003(img, { whiteThreshold: 236, edgeThreshold: 205 }))
};

for (const k of ["bg001", "bg002", "bg003", "bg004"]) getDirectStage003Bg(k);
for (const slot of Object.values(STAGE003_SLOTS)) slot.get();

function areStage003AssetsReady(scr) {
  const bgKey = scr?.bgTemplate || "bg001";
  const bgEntry = STAGE003_BG_CACHE[bgKey] || STAGE003_BG_CACHE.bg001;
  const bgOk = !bgEntry || bgEntry.failed || (bgEntry.img && bgEntry.img.complete && bgEntry.img.naturalWidth > 0);
  if (!bgOk) return false;

  const requiredKeys = ["coins", "path002", "dart", "snake", "scorpion", "dartman"];
  if (scr?.roomType === "BOSS") {
    requiredKeys.push("bossWalk", "bossShoot", "bossDead", "mucusball");
  } else if (scr?.roomType === "TREASURE" || scr?.isFinal) {
    requiredKeys.push("treasure1", "treasure2", "treasure3");
  }

  for (const key of requiredKeys) {
    const slot = STAGE003_SLOTS[key];
    if (slot && !slot.get() && !slot.failed) return false;
  }
  return true;
}

const STAGE003_ASSETS = {
  deckRatio: 0.16,
  applyEnemyHpBoost: applyStage003EnemyHpBoost,
  getBg: getDirectStage003Bg,
  getCoins: () => STAGE003_SLOTS.coins.get(),
  getPath: () => STAGE003_SLOTS.path002.get(),
  getDart: () => STAGE003_SLOTS.dart.get(),
  getSnakeFrames: () => STAGE003_SLOTS.snake.get(),
  getScorpionSlices: () => STAGE003_SLOTS.scorpion.get(),
  getDartmanSlices: () => STAGE003_SLOTS.dartman.get(),
  getSandWormSlices: () => {
    const walk = STAGE003_SLOTS.bossWalk.get();
    const shoot = STAGE003_SLOTS.bossShoot.get();
    const dead = STAGE003_SLOTS.bossDead.get();
    if (!walk || !shoot || !dead) return null;
    return { walk, shoot, dead };
  },
  getMucusBallFrames: () => STAGE003_SLOTS.mucusball.get(),
  getTreasureSprites: () => {
    const t1 = STAGE003_SLOTS.treasure1.get();
    const t2 = STAGE003_SLOTS.treasure2.get();
    const t3 = STAGE003_SLOTS.treasure3.get();
    const list = [t1, t2, t3].filter(Boolean);
    return list.length ? [t1 || list[0], t2 || list[0], t3 || list[0]] : null;
  },
  areAssetsReady: areStage003AssetsReady
};

const BOOK003_META = {
  id: "003",
  bookNo: "BOOK 03",

  titleEn: "IN THE SAND",
  titleZh: "黃沙地穴",
  titleJp: "砂穴ダイブ",
  subtitle: "DESCENDING SHAFTS • LOW TUNNELS • VENOM FOES",
  themeColor: "#c88a3e",
  accentColor: "#166534",
  coverStem: "book",
  coverTheme: "amber",

  stageName: "IN THE SAND 黃沙地穴",
  scoreLabel: "Stage 003 · In the Sand",

  layoutFile: null,
  musicFile: "music003.mp3",
  backgroundKeys: ["bg001", "bg002", "bg003", "bg004"],

  timeLimit: 600
};

if (typeof window !== "undefined") {
  window.STAGE003_ASSETS = STAGE003_ASSETS;
  if (window.StageLoadGate) {
    window.StageLoadGate.registerCheck((scr) => {
      const sid = String(
        (scr && scr.stageId) ||
        (typeof game !== "undefined" && (game.stageId || game.stage || game.book)) ||
        ""
      ).padStart(3, "0");
      if (!scr || sid !== "003") return true;
      return areStage003AssetsReady(scr);
    });
  }
}

if (typeof globalThis !== "undefined" && globalThis.UBBooks && typeof globalThis.UBBooks.register === "function") {
  const reg = globalThis.UBBooks;
  const existing = typeof reg.list === "function"
    ? reg.list()
    : (typeof reg.getAll === "function" ? reg.getAll() : (reg.books || reg._books || []));
  const alreadyRegistered =
    (typeof reg.get === "function" && (reg.get("003") || reg.get(3))) ||
    (Array.isArray(existing) && existing.some((b) => b && (String(b.id).padStart(3, "0") === "003" || Number(b.book) === 3)));

  if (!alreadyRegistered) {
    const bookScriptUrl = resolveStage003AssetUrl("book.js");
    reg.register(bookScriptUrl, { ...BOOK003_META });
  }
}

const stage003Generators = {
  generateStart: (...args) => generateStart003(...args),
  generateFloor: (...args) => generateFloor003(...args),
  generateBoss: (...args) => generateBoss003(...args),
  generateVault: (...args) => generateVault003(...args)
};

const existingRenderer003 =
  globalThis.UBBookRuntimes?.get("003")?.renderer ||
  (typeof window !== "undefined" ? window.STAGE_RENDERERS?.["003"] : null) ||
  null;

(globalThis.UBBookRuntimes ||= new Map()).set("003", {
  id: "003",
  stageName: "IN THE SAND 黃沙地穴",
  bgm: "music/music003.mp3",
  renderer: existingRenderer003,
  onScreenLoad(scr) {
    if (scr && (scr.roomType === "START" || (typeof game !== "undefined" && game.transitions === 0)) && Array.isArray(scr.enemies)) {
      scr.enemies = scr.enemies.filter((e) => e && e.kind === "alien");
    }
  },
  generators: stage003Generators,
  physics: {
    isActive: (scr) => typeof isSandStageActive003 === "function" && isSandStageActive003(scr),
    stepEnemy: (e, scr, atkMult, playerSawEnemy) =>
      typeof stepEnemy003 === "function" ? stepEnemy003(e, scr, atkMult, playerSawEnemy) : false,
    stepWeather: (scr) => {
      if (typeof stepWeather003 === "function") stepWeather003(scr);
    },
    onEnemyDamaged: (enemy) => {
      if (typeof onEnemyDamaged003 === "function") onEnemyDamaged003(enemy);
    }
  },
  sprites() {
    return {};
  }
});

if (globalThis.UBBooks?.registerCartridge) {
  globalThis.UBBooks.registerCartridge("003", {
    mode: "CLASSIC_ACTION",
    generators: stage003Generators
  });
}
