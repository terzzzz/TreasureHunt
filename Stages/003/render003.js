// Stages/003/render003.js // Updated: 2026-12-10 (Clamped Bridge Support Legs + Sand Worm Boss, Mucus Ball/Puddle & Slow HUD)
"use strict";

const STAGE003_ENEMY_HP_MULT = 2.5; // Increases snake, scorpion & dartman life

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
// SUBTERRANEAN SHAFT BACKGROUND IMAGES (Stages/003/bg/)
// ============================================================================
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

  if (entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
    return entry.img;
  }

  for (const k of ["bg001", "bg002", "bg003", "bg004"]) {
    const alt = STAGE003_BG_CACHE[k];
    if (alt && alt.img && alt.img.complete && alt.img.naturalWidth > 0) {
      return alt.img;
    }
  }
  return null;
}

for (const k of ["bg001", "bg002", "bg003", "bg004"]) {
  getDirectStage003Bg(k);
}

// ============================================================================
// BOOK 003 CUSTOM COINS PICKUP SPRITE (Stages/003/coins.jpeg)
// ============================================================================
const STAGE003_PICKUP_CACHE = {
  coins: {
    src: resolveStage003AssetUrl("coins.jpeg"),
    img: null,
    canvas: null,
    failed: false
  }
};

function cleanWhiteBgAndTrimCoins003(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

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
    const r = d[p4];
    const g = d[p4 + 1];
    const b = d[p4 + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return minC >= 232 && (maxC - minC) <= 22;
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
    if (x > 0 && !visited[idx - 1]) stack.push(idx - 1);
    if (x < w - 1 && !visited[idx + 1]) stack.push(idx + 1);
    if (y > 0 && !visited[idx - w]) stack.push(idx - w);
    if (y < h - 1 && !visited[idx + w]) stack.push(idx + w);
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p4 = idx * 4;
      if (d[p4 + 3] === 0) continue;
      const minC = Math.min(d[p4], d[p4 + 1], d[p4 + 2]);
      const maxC = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
      if (minC >= 205 && (maxC - minC) <= 36) {
        const keep = Math.max(0, Math.min(1, (242 - minC) / 37));
        d[p4 + 3] = Math.round(d[p4 + 3] * keep);
      }
    }
  }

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

  octx.putImageData(imgData, 0, 0);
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

function getCleanCoinsSprite003() {
  const entry = STAGE003_PICKUP_CACHE.coins;
  if (!entry || entry.failed) return null;
  if (entry.canvas) return entry.canvas;

  if (!entry.img) {
    const img = new Image();
    img.onerror = () => {
      entry.failed = true;
      img._loadFailed = true;
    };
    img.src = entry.src;
    entry.img = trackStage003Image(img);
  }

  if (entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.canvas = cleanWhiteBgAndTrimCoins003(entry.img);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.canvas;
}

getCleanCoinsSprite003();

function drawStage003CoinsPickup(p, bob) {
  const sprite = getCleanCoinsSprite003();
  if (!sprite) return false;

  const t = (typeof game !== "undefined" ? game.elapsedTime : 0) + p.x * 0.019 + p.y * 0.013;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6.0);

  const aspect = sprite.width / Math.max(1, sprite.height);
  const drawW = Math.max(Math.round(p.w * 1.75), 44);
  const drawH = Math.max(16, Math.round(drawW / Math.max(0.5, aspect)));
  const drawX = Math.round(p.x + (p.w - drawW) * 0.5);
  const drawY = Math.round(p.y + p.h - drawH + bob * 0.65);
  const cx = drawX + drawW * 0.5;
  const cy = drawY + drawH * 0.55;

  ctx.save();
  const glowR = Math.max(drawW, drawH) * (0.64 + pulse * 0.14);
  const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
  aura.addColorStop(0.0, `rgba(251, 191, 36, ${0.34 + pulse * 0.20})`);
  aura.addColorStop(0.6, `rgba(52, 211, 153, ${0.14 + pulse * 0.10})`);
  aura.addColorStop(1.0, "rgba(217, 119, 6, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
  ctx.restore();

  if (typeof drawFourPointSparkle === "function") {
    for (const sp of [
      { rx: 0.36, ry: 0.32, speed: 3.1, offset: 0.0 },
      { rx: 0.68, ry: 0.44, speed: 2.8, offset: 2.1 }
    ]) {
      const wave = Math.sin(t * sp.speed + sp.offset);
      if (wave > 0.3) {
        const intensity = (wave - 0.3) / 0.7;
        drawFourPointSparkle(
          drawX + drawW * sp.rx,
          drawY + drawH * sp.ry,
          2.2 + intensity * 3.2,
          0.45 + intensity * 0.55
        );
      }
    }
  }

  return true;
}

// ============================================================================
// BOOK 003 5-FRAME SNAKE SPRITE SHEET (Stages/003/snake.png)
// ============================================================================
const STAGE003_SNAKE_SPRITE = {
  candidates: [
    resolveStage003AssetUrl("snake.png"),
    resolveStage003AssetUrl("snake.jpeg"),
    resolveStage003AssetUrl("snake.jpg")
  ],
  img: null,
  frames: null,
  failed: false
};

function sliceSnakeSheet003(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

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
    return minC >= 230 && (maxC - minC) <= 24;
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
    if (x > 0 && !visited[idx - 1]) stack.push(idx - 1);
    if (x < w - 1 && !visited[idx + 1]) stack.push(idx + 1);
    if (y > 0 && !visited[idx - w]) stack.push(idx - w);
    if (y < h - 1 && !visited[idx + w]) stack.push(idx + w);
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p4 = idx * 4;
      if (d[p4 + 3] === 0) continue;
      const minC = Math.min(d[p4], d[p4 + 1], d[p4 + 2]);
      const maxC = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
      if (minC >= 206 && (maxC - minC) <= 34) {
        const keep = Math.max(0, Math.min(1, (240 - minC) / 34));
        d[p4 + 3] = Math.round(d[p4 + 3] * keep);
      }
    }
  }

  octx.putImageData(imgData, 0, 0);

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
      if (y - bandStart >= 12) {
        bands.push({ y0: bandStart, y1: y - 1 });
      }
      inBand = false;
    }
  }
  if (inBand && h - bandStart >= 12) {
    bands.push({ y0: bandStart, y1: h - 1 });
  }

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

function getSnakeFrames003() {
  const entry = STAGE003_SNAKE_SPRITE;
  if (entry.failed) return null;
  if (entry.frames) return entry.frames;

  if (!entry.img) {
    const tryLoad = (idx) => {
      if (idx >= entry.candidates.length) {
        entry.failed = true;
        return;
      }
      const img = new Image();
      img.onerror = () => {
        img._loadFailed = true;
        tryLoad(idx + 1);
      };
      img.src = entry.candidates[idx];
      entry.img = trackStage003Image(img);
    };
    tryLoad(0);
  }

  if (entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.frames = sliceSnakeSheet003(entry.img);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.frames;
}

getSnakeFrames003();

function getSnakeFrameIndex003(e, now) {
  if (e.state === "COILED") return 0;
  if (e.state === "ALERT") return 1;
  const cycle = [2, 3, 4, 3];
  const timer = (e.animTimer || 0) > 0 ? e.animTimer : now;
  const idx = Math.floor(timer * 9) % cycle.length;
  return cycle[idx];
}

function drawSnakeEnemy003(e) {
  applyStage003EnemyHpBoost(e);
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const frames = getSnakeFrames003();
  const frameIdx = getSnakeFrameIndex003(e, now);
  const frame = frames && frames[frameIdx] ? frames[frameIdx] : null;
  const facing = e.facing === -1 ? -1 : 1;

  ctx.save();
  const anchorX = e.x + (facing === 1 ? e.w - 38 : 38);
  const floorY = e.y + e.h;

  ctx.translate(anchorX, floorY);
  if (facing === -1) ctx.scale(-1, 1);

  if (frame) {
    const targetH = frameIdx === 0 ? 25 : (frameIdx === 1 ? 26 : 21);
    const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const drawX = Math.round(38 - drawW);
    const drawY = -targetH + 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawW, targetH);

    if (e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#1e1b18";
    ctx.fillRect(-34, -14, 70, 14);
    ctx.fillStyle = "#facc15";
    for (let sx = -28; sx <= 24; sx += 14) {
      ctx.fillRect(sx, -13, 6, 12);
    }
  }
  ctx.restore();

  if (e.hp < e.maxHp || e.state !== "COILED") {
    const barW = 46;
    const barX = Math.round(e.x + (e.w - barW) * 0.5);
    const barY = Math.round(e.y - 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : "#22c55e";
    ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
  }

  if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }

  return true;
}

// ============================================================================
// BOOK 003 3-COLUMN SCORPION SPRITE SHEET (Stages/003/scorpion.jpg)
// ============================================================================
const STAGE003_SCORPION_SPRITE = {
  src: resolveStage003AssetUrl("scorpion.jpg"),
  img: null,
  slices: null, // { walk: [4], strike: [4], dead: canvas }
  failed: false
};

function sliceScorpionSheet003(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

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
    return minC >= 224 && (maxC - minC) <= 28;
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
  }

  for (let i = 0; i < w * h; i++) {
    const p4 = i * 4;
    if (d[p4 + 3] === 0) continue;
    const minC = Math.min(d[p4], d[p4 + 1], d[p4 + 2]);
    const maxC = Math.max(d[p4], d[p4 + 1], d[p4 + 2]);
    if (minC >= 208 && (maxC - minC) <= 24) {
      d[p4 + 3] = 0;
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
      if (touchesTransparent && minC >= 182 && (maxC - minC) <= 34) {
        const keep = Math.max(0, Math.min(1, (214 - minC) / 32));
        d[p4 + 3] = Math.round(d[p4 + 3] * keep);
      }
    }
  }

  octx.putImageData(imgData, 0, 0);

  const fg = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p4 = i * 4;
    if (d[p4 + 3] > 64 && Math.min(d[p4], d[p4 + 1], d[p4 + 2]) < 204) {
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

      if (area >= 4) {
        blobs.push({ minX, minY, maxX, maxY });
      }
    }
  }

  const maxGapX = Math.max(14, Math.round(w * 0.032));
  const maxGapY = Math.max(10, Math.round(h * 0.024));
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

  const cropBox = ({ minX, minY, maxX, maxY }) => {
    const x0 = Math.max(0, minX - 1);
    const y0 = Math.max(0, minY - 1);
    const x1 = Math.min(w - 1, maxX + 1);
    const y1 = Math.min(h - 1, maxY + 1);
    const cw = Math.max(1, x1 - x0 + 1);
    const ch = Math.max(1, y1 - y0 + 1);

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    canvas.getContext("2d").drawImage(off, x0, y0, cw, ch, 0, 0, cw, ch);

    let sumX = 0;
    let weight = 0;
    const legStartY = y0 + Math.floor(ch * 0.45);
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
  };

  const scorpions = blobs.filter(b => (b.maxX - b.minX + 1) >= w * 0.08 && (b.maxY - b.minY + 1) >= h * 0.05);

  const col1Boxes = scorpions
    .filter(b => (b.minX + b.maxX) * 0.5 < w * 0.30)
    .sort((a, b) => a.minY - b.minY);
  const col2Boxes = scorpions
    .filter(b => {
      const cx = (b.minX + b.maxX) * 0.5;
      return cx >= w * 0.30 && cx < w * 0.66;
    })
    .sort((a, b) => a.minY - b.minY);
  const col3Boxes = scorpions
    .filter(b => (b.minX + b.maxX) * 0.5 >= w * 0.66)
    .sort((a, b) => a.minY - b.minY);

  let walkFrames = col1Boxes.map(cropBox);
  if (walkFrames.length < 4) {
    const col1W = Math.floor(w * 0.28);
    walkFrames = [0, 1, 2, 3].map(r =>
      cropBox({
        minX: 0,
        maxX: col1W,
        minY: Math.floor((r * h) / 4),
        maxY: Math.floor(((r + 1) * h) / 4) - 1
      })
    );
  }

  const strikeFrames = col2Boxes.map(cropBox);
  const deadFrames = col3Boxes.map(cropBox);

  if (walkFrames.length === 0) return null;

  return {
    walk: walkFrames,
    strike: [
      strikeFrames[0] || walkFrames[0],
      strikeFrames[1] || strikeFrames[0] || walkFrames[0],
      strikeFrames[2] || strikeFrames[1] || walkFrames[0],
      strikeFrames[3] || strikeFrames[0] || walkFrames[0]
    ],
    dead: deadFrames[0] || walkFrames[0]
  };
}

function getScorpionSlices003() {
  const entry = STAGE003_SCORPION_SPRITE;
  if (!entry || entry.failed) return null;
  if (entry.slices) return entry.slices;

  if (!entry.img) {
    const img = new Image();
    img.onerror = () => {
      entry.failed = true;
      img._loadFailed = true;
    };
    img.src = entry.src;
    entry.img = trackStage003Image(img);
  }

  if (entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.slices = sliceScorpionSheet003(entry.img);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.slices;
}

getScorpionSlices003();

function drawScorpionEnemy003(e) {
  applyStage003EnemyHpBoost(e);
  const slices = getScorpionSlices003();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  let deadAlpha = 1.0;
  if (isDead) {
    if (!Number.isFinite(e._deathStartTime003)) {
      e._deathStartTime003 = now;
    }
    const deadElapsed = Math.max(0, now - e._deathStartTime003);
    if (deadElapsed >= 1.0) {
      e.deadTimer = 0;
      return true;
    }
    e.deadTimer = Math.max(e.deadTimer || 0, 1.0 - deadElapsed);
    if (deadElapsed > 0.78) {
      deadAlpha = Math.max(0, (1.0 - deadElapsed) / 0.22);
    }
  }

  const facing = e.facing === -1 ? -1 : 1;
  const st = e.state || "PATROL";
  let frame = null;
  let targetH = 38;

  const isReady = st === "STRIKE_READY";
  const isWindup = st === "STRIKE_WINDUP" || st === "WINDUP" || st === "CHARGE";
  const isThrust = st === "STRIKE_THRUST" || st === "STRIKE" || st === "ATTACK";
  const isRecover = st === "STRIKE_RECOVER" || st === "RECOVER";
  const isGenericAttack = !isDead && (st === "ATTACK" || (e.attackTimer || 0) > 0 || (e.strikeTimer || 0) > 0);

  let activeAttackPhase = null;
  if (!isDead) {
    if (isReady) activeAttackPhase = 0;
    else if (isWindup) activeAttackPhase = 1;
    else if (isThrust && st !== "ATTACK") activeAttackPhase = 2;
    else if (isRecover) activeAttackPhase = 3;
    else if (isGenericAttack) {
      if (!Number.isFinite(e._attackStartTime003)) e._attackStartTime003 = now;
      const tAtk = now - e._attackStartTime003;
      if (tAtk < 0.14) activeAttackPhase = 0;
      else if (tAtk < 0.44) activeAttackPhase = 1;
      else if (tAtk < 0.74) activeAttackPhase = 2;
      else activeAttackPhase = 3;
    } else {
      e._attackStartTime003 = NaN;
    }
  }

  const prevX = Number.isFinite(e._lastX003) ? e._lastX003 : e.x;
  const dx = Math.abs(e.x - prevX);
  e._lastX003 = e.x;

  const isMoving = !isDead && activeAttackPhase === null && (
    dx > 0.05 ||
    Math.abs(e.vx || 0) > 1 ||
    st === "PATROL" ||
    st === "CHASE" ||
    st === "WALK"
  );

  if (!Number.isFinite(e._walkClock003)) {
    e._walkClock003 = 0;
  }
  const dtFrame = Number.isFinite(e._lastRenderTime003)
    ? Math.max(0, Math.min(0.1, now - e._lastRenderTime003))
    : 0.016;
  e._lastRenderTime003 = now;

  if (isMoving) {
    e._walkClock003 += dtFrame * 9.5 + dx * 0.18;
  }

  if (slices) {
    if (isDead) {
      frame = slices.dead;
      targetH = 31;
    } else if (activeAttackPhase === 0) {
      frame = slices.strike[0];
      targetH = 34;
    } else if (activeAttackPhase === 1) {
      frame = slices.strike[1];
      targetH = 38;
    } else if (activeAttackPhase === 2) {
      frame = slices.strike[2];
      targetH = 29;
    } else if (activeAttackPhase === 3) {
      frame = slices.strike[3];
      targetH = 37;
    } else if (isMoving) {
      const walkIdx = Math.floor(e._walkClock003) % slices.walk.length;
      frame = slices.walk[walkIdx];
      targetH = 38;
    } else {
      frame = slices.walk[0];
      targetH = 38;
    }
  }

  ctx.save();
  if (isDead) {
    ctx.globalAlpha = deadAlpha;
  }

  const centerX = e.x + e.w * 0.5;
  const floorY = e.y + e.h;

  ctx.translate(centerX, floorY);
  if (facing === -1) ctx.scale(-1, 1);

  if (frame) {
    const drawnW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5;
    const drawX = Math.round(-drawnW * anchorRatio);
    const drawY = -targetH + 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawnW, targetH);

    if (!isDead && e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawnW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;

    if (!isDead && (activeAttackPhase === 1 || activeAttackPhase === 2)) {
      const isStrikeThrust = activeAttackPhase === 2;
      const tipX = isStrikeThrust ? (drawX + drawnW - 6) : (drawX + Math.round(drawnW * 0.16));
      const tipY = isStrikeThrust ? (drawY + Math.round(targetH * 0.44)) : (drawY + 7);
      const pulse = 0.75 + 0.25 * Math.sin(now * 28);

      const aura = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, isStrikeThrust ? 13 : 9);
      aura.addColorStop(0.0, `rgba(134, 239, 172, ${0.88 * pulse})`);
      aura.addColorStop(0.5, `rgba(34, 197, 94, ${0.50 * pulse})`);
      aura.addColorStop(1.0, "rgba(22, 163, 74, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(tipX, tipY, isStrikeThrust ? 13 : 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = isDead ? "#374151" : (e.hurtTimer > 0 ? "#ef4444" : "#18181b");
    ctx.fillRect(-26, -24, 52, 24);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-18, -22, 36, 4);
  }
  ctx.restore();

  if (!isDead && (e.hp < e.maxHp || e.state !== "PATROL")) {
    const barW = 48;
    const barX = Math.round(e.x + (e.w - barW) * 0.5);
    const barY = Math.round(e.y - 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = (e.stunTimer || 0) > 0
      ? "#fde047"
      : (activeAttackPhase !== null ? "#4ade80" : "#f59e0b");
    ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
  }

  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }

  e._drawnTime003 = now;
  return true;
}

// ============================================================================
// BOOK 003 3-ROW DARTMAN SPRITE SHEET (Stages/003/dartman.png)
// Row 1 (top, 4 frames):    Walking frames
// Row 2 (middle, 3 frames): Unholster blowgun -> Aim -> Shoot poison dart
// Row 3 (bottom, 3 frames): Stagger/drop blowgun -> Falling -> Collapsed dead
// ============================================================================
const STAGE003_DARTMAN_SPRITE = {
  src: resolveStage003AssetUrl("dartman.png"),
  img: null,
  slices: null, // { walk: [4], shoot: [3], dead: [3] }
  failed: false
};

const STAGE003_DART_PROJECTILE_SPRITE = {
  candidates: [
    resolveStage003AssetUrl("dart.png"),
    resolveStage003AssetUrl("dart.jpeg"),
    resolveStage003AssetUrl("dart.jpg")
  ],
  img: null,
  canvas: null,
  failed: false
};

function cleanSpriteBgAndTrim003(img, whiteThreshold = 232) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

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
    return minC >= whiteThreshold && (maxC - minC) <= 24;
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
    if (x > 0 && !visited[idx - 1]) stack.push(idx - 1);
    if (x < w - 1 && !visited[idx + 1]) stack.push(idx + 1);
    if (y > 0 && !visited[idx - w]) stack.push(idx - w);
    if (y < h - 1 && !visited[idx + w]) stack.push(idx + w);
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
      if (touchesTransparent && minC >= 195 && (maxC - minC) <= 32) {
        const keep = Math.max(0, Math.min(1, (238 - minC) / 43));
        d[p4 + 3] = Math.round(d[p4 + 3] * keep);
      }
    }
  }

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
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

function getCleanDartSprite003() {
  const entry = STAGE003_DART_PROJECTILE_SPRITE;
  if (!entry || entry.failed) return null;
  if (entry.canvas) return entry.canvas;

  if (!entry.img) {
    const tryLoad = (idx) => {
      if (idx >= entry.candidates.length) {
        entry.failed = true;
        return;
      }
      const img = new Image();
      img.onerror = () => {
        img._loadFailed = true;
        tryLoad(idx + 1);
      };
      img.src = entry.candidates[idx];
      entry.img = trackStage003Image(img);
    };
    tryLoad(0);
  }

  if (entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.canvas = cleanSpriteBgAndTrim003(entry.img, 232);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.canvas;
}

getCleanDartSprite003();

function sliceThreeRowSheet003(img, opts = {}) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

  const whiteThreshold = opts.whiteThreshold ?? 234;
  const minWFrac = opts.minWFrac ?? 0.06;
  const minHFrac = opts.minHFrac ?? 0.08;
  const anchorStartFrac = opts.anchorStartFrac ?? 0.55;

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
    return minC >= whiteThreshold && (maxC - minC) <= 22;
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
      if (touchesTransparent && minC >= 200 && (maxC - minC) <= 30) {
        const keep = Math.max(0, Math.min(1, (240 - minC) / 40));
        d[p4 + 3] = Math.round(d[p4 + 3] * keep);
      }
    }
  }

  octx.putImageData(imgData, 0, 0);

  // 2D Connected-Component Island Extraction
  const fg = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] > 32) fg[i] = 1;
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

      if (area >= 4) {
        blobs.push({ minX, minY, maxX, maxY });
      }
    }
  }

  const maxGapX = Math.max(16, Math.round(w * 0.024));
  const maxGapY = Math.max(14, Math.round(h * 0.022));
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

  const cropBox = ({ minX, minY, maxX, maxY }) => {
    const x0 = Math.max(0, minX - 1);
    const y0 = Math.max(0, minY - 1);
    const x1 = Math.min(w - 1, maxX + 1);
    const y1 = Math.min(h - 1, maxY + 1);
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
  };

  const figures = blobs.filter(b => (b.maxX - b.minX + 1) >= w * minWFrac && (b.maxY - b.minY + 1) >= h * minHFrac);

  const row1Boxes = figures
    .filter(b => (b.minY + b.maxY) * 0.5 < h * 0.34)
    .sort((a, b) => a.minX - b.minX);
  const row2Boxes = figures
    .filter(b => {
      const cy = (b.minY + b.maxY) * 0.5;
      return cy >= h * 0.34 && cy < h * 0.67;
    })
    .sort((a, b) => a.minX - b.minX);
  const row3Boxes = figures
    .filter(b => (b.minY + b.maxY) * 0.5 >= h * 0.67)
    .sort((a, b) => a.minX - b.minX);

  const row1 = row1Boxes.map(cropBox);
  const row2 = row2Boxes.map(cropBox);
  const row3 = row3Boxes.map(cropBox);

  if (row1.length === 0) return null;
  return { row1, row2, row3 };
}

function sliceDartmanSheet003(img) {
  const parsed = sliceThreeRowSheet003(img, {
    whiteThreshold: 234,
    minWFrac: 0.06,
    minHFrac: 0.08,
    anchorStartFrac: 0.55
  });
  if (!parsed) return null;
  const { row1: walkFrames, row2: shootFrames, row3: deadFrames } = parsed;
  return {
    walk: walkFrames,
    shoot: [
      shootFrames[0] || walkFrames[0],
      shootFrames[1] || shootFrames[0] || walkFrames[0],
      shootFrames[2] || shootFrames[1] || walkFrames[0]
    ],
    dead: [
      deadFrames[0] || walkFrames[0],
      deadFrames[1] || deadFrames[0] || walkFrames[0],
      deadFrames[2] || deadFrames[1] || deadFrames[0] || walkFrames[0]
    ]
  };
}

function getDartmanSlices003() {
  const entry = STAGE003_DARTMAN_SPRITE;
  if (!entry || entry.failed) return null;
  if (entry.slices) return entry.slices;

  if (!entry.img) {
    const img = new Image();
    img.onerror = () => {
      entry.failed = true;
      img._loadFailed = true;
    };
    img.src = entry.src;
    entry.img = trackStage003Image(img);
  }

  if (entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.slices = sliceDartmanSheet003(entry.img);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.slices;
}

getDartmanSlices003();

function drawDartmanEnemy003(e) {
  applyStage003EnemyHpBoost(e);
  const slices = getDartmanSlices003();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  let deadStage = 0;
  let deadAlpha = 1.0;
  if (isDead) {
    if (!Number.isFinite(e._deathStartTime003)) {
      e._deathStartTime003 = now;
    }
    const deadElapsed = Math.max(0, now - e._deathStartTime003);
    if (deadElapsed >= 1.25) {
      e.deadTimer = 0;
      return true;
    }
    e.deadTimer = Math.max(e.deadTimer || 0, 1.25 - deadElapsed);
    if (deadElapsed < 0.22) deadStage = 0;
    else if (deadElapsed < 0.44) deadStage = 1;
    else deadStage = 2;

    if (deadElapsed > 0.98) {
      deadAlpha = Math.max(0, (1.25 - deadElapsed) / 0.27);
    }
  }

  const facing = e.facing === -1 ? -1 : 1;
  const st = e.state || "PATROL";

  let shootPhase = null;
  if (!isDead) {
    if (st === "DART_DRAW" || st === "DRAW") {
      shootPhase = 0;
    } else if (st === "DART_AIM" || st === "AIM" || st === "WINDUP" || st === "CHARGE") {
      shootPhase = 1;
    } else if (st === "DART_FIRE" || st === "FIRE" || st === "SHOOT" || st === "ATTACK") {
      if (!Number.isFinite(e._shootStartTime003)) e._shootStartTime003 = now;
      const tShoot = now - e._shootStartTime003;
      if (tShoot < 0.16) shootPhase = 0;
      else if (tShoot < 0.46) shootPhase = 1;
      else shootPhase = 2;
    } else if ((e.shootTimer || 0) > 0 || (e.attackTimer || 0) > 0) {
      if (!Number.isFinite(e._shootStartTime003)) e._shootStartTime003 = now;
      const tShoot = now - e._shootStartTime003;
      if (tShoot < 0.16) shootPhase = 0;
      else if (tShoot < 0.46) shootPhase = 1;
      else shootPhase = 2;
    } else {
      e._shootStartTime003 = NaN;
    }
  }

  const prevX = Number.isFinite(e._lastX003) ? e._lastX003 : e.x;
  const dx = Math.abs(e.x - prevX);
  e._lastX003 = e.x;

  const isMoving = !isDead && shootPhase === null && (
    dx > 0.05 ||
    Math.abs(e.vx || 0) > 1 ||
    st === "PATROL" ||
    st === "CHASE" ||
    st === "WALK"
  );

  if (!Number.isFinite(e._walkClock003)) {
    e._walkClock003 = 0;
  }
  const dtFrame = Number.isFinite(e._lastRenderTime003)
    ? Math.max(0, Math.min(0.1, now - e._lastRenderTime003))
    : 0.016;
  e._lastRenderTime003 = now;

  if (isMoving) {
    e._walkClock003 += dtFrame * 8.5 + dx * 0.16;
  }

  let frame = null;
  let targetH = 58;
  if (slices) {
    if (isDead) {
      frame = slices.dead[deadStage];
      targetH = deadStage === 0 ? 56 : (deadStage === 1 ? 43 : 27);
    } else if (shootPhase !== null) {
      frame = slices.shoot[shootPhase];
      targetH = 57;
    } else if (isMoving) {
      const walkIdx = Math.floor(e._walkClock003) % slices.walk.length;
      frame = slices.walk[walkIdx];
      targetH = 58;
    } else {
      frame = slices.walk[0];
      targetH = 58;
    }
  }

  ctx.save();
  if (isDead) {
    ctx.globalAlpha = deadAlpha;
  }

  const centerX = e.x + e.w * 0.5;
  const floorY = e.y + e.h;

  ctx.translate(centerX, floorY);
  if (facing === -1) ctx.scale(-1, 1);

  if (frame) {
    const drawnW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5;
    const drawX = Math.round(-drawnW * anchorRatio);
    const drawY = -targetH + 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawnW, targetH);

    if (!isDead && e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawnW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;

    if (!isDead && (shootPhase === 1 || shootPhase === 2)) {
      const muzzleX = drawX + drawnW - (shootPhase === 2 ? 9 : 2);
      const muzzleY = drawY + Math.round(targetH * 0.24);
      const pulse = 0.75 + 0.25 * Math.sin(now * 28);
      const r = shootPhase === 2 ? 10 : 6;
      const aura = ctx.createRadialGradient(muzzleX, muzzleY, 1, muzzleX, muzzleY, r);
      aura.addColorStop(0.0, `rgba(134, 239, 172, ${0.85 * pulse})`);
      aura.addColorStop(0.55, `rgba(34, 197, 94, ${0.42 * pulse})`);
      aura.addColorStop(1.0, "rgba(22, 163, 74, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(muzzleX, muzzleY, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = isDead ? "#57534e" : (e.hurtTimer > 0 ? "#ef4444" : "#a88b6c");
    ctx.fillRect(-14, -52, 28, 52);
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(-12, -48, 24, 5);
  }
  ctx.restore();

  if (!isDead && (e.hp < e.maxHp || e.state !== "PATROL")) {
    const barW = 48;
    const barX = Math.round(e.x + (e.w - barW) * 0.5);
    const barY = Math.round(e.y - 12);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = (e.stunTimer || 0) > 0
      ? "#fde047"
      : (shootPhase !== null ? "#4ade80" : "#f59e0b");
    ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
  }

  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }

  e._drawnTime003 = now;
  return true;
}

// ============================================================================
// BOOK 003 POISON DART PROJECTILE RENDERER (Stages/003/dart.png + Green Trail)
// ============================================================================
function drawPoisonDartProjectile003(proj) {
  if (!proj) return false;
  const kind = proj.kind || proj.type || "";
  if (kind && kind !== "dart" && kind !== "poison_dart" && proj.owner !== "dartman") {
    return false;
  }

  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const dartSprite = getCleanDartSprite003();
  const cx = proj.x + (proj.w || 18) * 0.5;
  const cy = proj.y + (proj.h || 6) * 0.5;
  const vx = Number.isFinite(proj.vx) ? proj.vx : (proj.facing === -1 ? -320 : 320);
  const vy = Number.isFinite(proj.vy) ? proj.vy : 0;
  const angle = Math.atan2(vy, vx);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  const trailGrad = ctx.createLinearGradient(-26, 0, 8, 0);
  trailGrad.addColorStop(0.0, "rgba(34, 197, 94, 0)");
  trailGrad.addColorStop(0.65, "rgba(74, 222, 128, 0.34)");
  trailGrad.addColorStop(1.0, "rgba(187, 247, 208, 0.72)");
  ctx.fillStyle = trailGrad;
  ctx.beginPath();
  ctx.moveTo(-26, -3.5);
  ctx.lineTo(8, -1.2);
  ctx.lineTo(8, 1.2);
  ctx.lineTo(-26, 3.5);
  ctx.closePath();
  ctx.fill();

  if (dartSprite) {
    const drawW = 24;
    const drawH = Math.max(7, Math.round(drawW * (dartSprite.height / Math.max(1, dartSprite.width))));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(dartSprite, Math.round(-drawW * 0.5), Math.round(-drawH * 0.5), drawW, drawH);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = "#14532d";
    ctx.fillRect(-10, -1, 18, 2);
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(-4, -1);
    ctx.lineTo(-4, 1);
    ctx.lineTo(-11, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#bbf7d0";
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(13, 0);
    ctx.lineTo(8, 2);
    ctx.closePath();
    ctx.fill();
  }

  const pulse = 0.7 + 0.3 * Math.sin(now * 32);
  const tipGlow = ctx.createRadialGradient(10, 0, 0.5, 10, 0, 6);
  tipGlow.addColorStop(0.0, `rgba(187, 247, 208, ${0.9 * pulse})`);
  tipGlow.addColorStop(1.0, "rgba(34, 197, 94, 0)");
  ctx.fillStyle = tipGlow;
  ctx.beginPath();
  ctx.arc(10, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  proj._drawnTime003 = now;
  return true;
}

// ============================================================================
// BOOK 003 SAND WORM BOSS (70% Larger 248x116 Sprite + Procedural Fallback)
// Row 1 (top, 4 frames):    Slither / Walk cycle
// Row 2 (middle, 4 frames): Windup -> Open Mouth & Spit Mucus (t=0.30s) -> Recoil -> Recover
// Row 3 (bottom, 4 frames): 4-Frame Dying Sequence over 1.8s
// ============================================================================
const STAGE003_SANDWORM_SPRITE = {
  candidates: [
    resolveStage003AssetUrl("sandworm.png"),
    resolveStage003AssetUrl("sandworm.jpeg"),
    resolveStage003AssetUrl("sandworm.jpg")
  ],
  img: null,
  slices: null, // { walk: [4], shoot: [4], dead: [4] }
  failed: false
};

function sliceSandWormSheet003(img) {
  const parsed = sliceThreeRowSheet003(img, {
    whiteThreshold: 232,
    minWFrac: 0.08,
    minHFrac: 0.07,
    anchorStartFrac: 0.50
  });
  if (!parsed) return null;
  const { row1: walkFrames, row2: shootFrames, row3: deadFrames } = parsed;
  return {
    walk: walkFrames,
    shoot: [
      shootFrames[0] || walkFrames[0],
      shootFrames[1] || shootFrames[0] || walkFrames[0],
      shootFrames[2] || shootFrames[1] || walkFrames[0],
      shootFrames[3] || shootFrames[0] || walkFrames[0]
    ],
    dead: [
      deadFrames[0] || walkFrames[0],
      deadFrames[1] || deadFrames[0] || walkFrames[0],
      deadFrames[2] || deadFrames[1] || walkFrames[0],
      deadFrames[3] || deadFrames[2] || deadFrames[0] || walkFrames[0]
    ]
  };
}

function getSandWormSlices003() {
  const entry = STAGE003_SANDWORM_SPRITE;
  if (!entry || entry.failed) return null;
  if (entry.slices) return entry.slices;

  if (!entry.img) {
    const tryLoad = (idx) => {
      if (idx >= entry.candidates.length) {
        entry.failed = true;
        return;
      }
      const img = new Image();
      img.onerror = () => {
        img._loadFailed = true;
        tryLoad(idx + 1);
      };
      img.src = entry.candidates[idx];
      entry.img = trackStage003Image(img);
    };
    tryLoad(0);
  }

  if (entry.img && entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.slices = sliceSandWormSheet003(entry.img);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.slices;
}

getSandWormSlices003();

function drawProceduralSandWorm003(e, now, isDead, shootPhase, deadStage) {
  // Visual dimensions documented in procgen003.js: 248x116 (70% larger Sand Worm Boss)
  const animT = (e.animTimer || 0) > 0 ? e.animTimer : now * 7.5;
  const collapseRatio = isDead ? (deadStage === 0 ? 0.92 : (deadStage === 1 ? 0.72 : (deadStage === 2 ? 0.50 : 0.34))) : 1.0;
  const isHurt = !isDead && (e.hurtTimer || 0) > 0;

  // 7 overlapping armored carapace segments from tail (-126) to head (+82)
  const segCount = 7;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1); // 0 = tail, 1 = neck/head base
    const segX = -114 + i * 31;
    const waveOffset = isDead
      ? Math.sin(i * 1.4 + deadStage * 1.8) * (8 - deadStage * 2)
      : Math.sin(animT * 1.1 - i * 0.85) * (5.5 * (1 - t * 0.35));
    const baseRx = 22 + Math.sin(t * Math.PI * 0.82) * 18;
    const baseRy = (26 + Math.sin(t * Math.PI * 0.82) * 26) * collapseRatio;
    const segY = -baseRy + 2 + waveOffset * 0.45;

    // Carapace shadow & body gradient
    const segGrad = ctx.createLinearGradient(segX, segY - baseRy, segX, segY + baseRy);
    if (isHurt) {
      segGrad.addColorStop(0.0, "#fca5a5");
      segGrad.addColorStop(0.5, "#ef4444");
      segGrad.addColorStop(1.0, "#7f1d1d");
    } else if (isDead) {
      segGrad.addColorStop(0.0, "#78716c");
      segGrad.addColorStop(0.6, "#57534e");
      segGrad.addColorStop(1.0, "#292524");
    } else {
      segGrad.addColorStop(0.0, "#f59e0b");
      segGrad.addColorStop(0.32, "#b45309");
      segGrad.addColorStop(0.78, "#78350f");
      segGrad.addColorStop(1.0, "#451a03");
    }

    ctx.fillStyle = segGrad;
    ctx.beginPath();
    ctx.ellipse(segX, segY, baseRx, Math.max(8, baseRy), 0, 0, Math.PI * 2);
    ctx.fill();

    // Segment ridge outline
    ctx.strokeStyle = "#1c0a00";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Golden-amber dorsal chitin band
    if (!isDead) {
      ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(segX, segY, Math.max(6, baseRy - 5), -Math.PI * 0.72, -Math.PI * 0.18);
      ctx.stroke();
    }

    // Dorsal horn spike on segments 1..5
    if (i >= 1 && i <= 5 && collapseRatio > 0.45) {
      const spikeH = (12 + Math.sin(t * Math.PI) * 8) * collapseRatio;
      ctx.fillStyle = isHurt ? "#fee2e2" : (isDead ? "#a8a29e" : "#fef3c7");
      ctx.beginPath();
      ctx.moveTo(segX - 6, segY - baseRy + 3);
      ctx.lineTo(segX - 2, segY - baseRy - spikeH);
      ctx.lineTo(segX + 7, segY - baseRy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#290d03";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Massive Armored Head & Cavernous Jaw Collar (centered near x = +86)
  const shootRecoilX = shootPhase === 0 ? -10 : (shootPhase === 1 ? 8 : (shootPhase === 2 ? -4 : 0));
  const headX = 86 + shootRecoilX;
  const headRy = 52 * collapseRatio;
  const headY = -headRy + 1;

  // Outer armored head hood
  const headGrad = ctx.createRadialGradient(headX - 8, headY - 12, 6, headX, headY, 54);
  if (isHurt) {
    headGrad.addColorStop(0.0, "#fecaca");
    headGrad.addColorStop(1.0, "#991b1b");
  } else if (isDead) {
    headGrad.addColorStop(0.0, "#78716c");
    headGrad.addColorStop(1.0, "#292524");
  } else {
    headGrad.addColorStop(0.0, "#d97706");
    headGrad.addColorStop(0.65, "#92400e");
    headGrad.addColorStop(1.0, "#451a03");
  }
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 36, Math.max(12, headRy), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1c0a00";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Jaw opening scale (opens wide during SHOOT frames 0..2)
  const jawOpen = isDead
    ? 0.45
    : (shootPhase === 0 ? 1.18 : (shootPhase === 1 ? 1.32 : (shootPhase === 2 ? 0.95 : 0.72 + 0.08 * Math.sin(animT * 1.6))));
  const mouthX = headX + 18;
  const mouthRx = 16 * Math.max(0.65, jawOpen * 0.85);
  const mouthRy = Math.max(8, 25 * collapseRatio * jawOpen);

  // Flesh lip ring
  ctx.fillStyle = isDead ? "#44403c" : "#9f1239";
  ctx.beginPath();
  ctx.ellipse(mouthX, headY, mouthRx + 4, mouthRy + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1c0a00";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Deep gullet interior
  ctx.fillStyle = isDead ? "#1c1917" : "#2e0814";
  ctx.beginPath();
  ctx.ellipse(mouthX + 1, headY, mouthRx, mouthRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Concentric curved fangs around the maw
  const fangCount = 8;
  ctx.fillStyle = isDead ? "#d6d3d1" : "#fefce8";
  for (let f = 0; f < fangCount; f++) {
    const ang = (f / fangCount) * Math.PI * 2;
    const fxOuter = mouthX + Math.cos(ang) * (mouthRx + 1);
    const fyOuter = headY + Math.sin(ang) * (mouthRy + 1);
    const fxTip = mouthX + Math.cos(ang) * (mouthRx * 0.45);
    const fyTip = headY + Math.sin(ang) * (mouthRy * 0.45);
    const perpX = -Math.sin(ang) * 3.2;
    const perpY = Math.cos(ang) * 3.2;

    ctx.beginPath();
    ctx.moveTo(fxOuter - perpX, fyOuter - perpY);
    ctx.lineTo(fxTip, fyTip);
    ctx.lineTo(fxOuter + perpX, fyOuter + perpY);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing green mucus charge inside the maw during SHOOT windup & fire
  if (!isDead && (shootPhase === 0 || shootPhase === 1)) {
    const pulse = 0.78 + 0.22 * Math.sin(now * 30);
    const orbR = shootPhase === 0 ? 11 : 16;
    const mucusGlow = ctx.createRadialGradient(mouthX + 4, headY, 2, mouthX + 4, headY, orbR + 6);
    mucusGlow.addColorStop(0.0, `rgba(220, 252, 231, ${0.95 * pulse})`);
    mucusGlow.addColorStop(0.55, `rgba(74, 222, 128, ${0.78 * pulse})`);
    mucusGlow.addColorStop(1.0, "rgba(22, 163, 74, 0)");
    ctx.fillStyle = mucusGlow;
    ctx.beginPath();
    ctx.arc(mouthX + 4, headY, orbR + 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSandWormBoss003(e) {
  const slices = getSandWormSlices003();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";

  // 4-frame dying sequence over 1.8s (matching stepSandWormBoss003 in physics003.js), then 0.45s fade-out
  let deadStage = 0;
  let deadAlpha = 1.0;
  if (isDead) {
    const deathT = Number.isFinite(e.deathTimer) ? e.deathTimer : 0;
    if (deathT < 0.45) deadStage = 0;
    else if (deathT < 0.90) deadStage = 1;
    else if (deathT < 1.35) deadStage = 2;
    else deadStage = 3;

    if (e.state === "DEAD" || deathT >= 1.8) {
      if (!Number.isFinite(e._deadFadeStart003)) {
        e._deadFadeStart003 = now;
      }
      const fadeElapsed = Math.max(0, now - e._deadFadeStart003);
      if (fadeElapsed >= 0.45) {
        return true;
      }
      deadAlpha = Math.max(0, 1 - fadeElapsed / 0.45);
    }
  }

  // 4-frame shoot sequence over 0.88s (Frame 2 = index 1 fires at t = 0.30s)
  let shootPhase = null;
  if (!isDead && e.state === "SHOOT") {
    const tShoot = Math.max(0, e.shootTimer || 0);
    if (tShoot < 0.22) shootPhase = 0;
    else if (tShoot < 0.44) shootPhase = 1;
    else if (tShoot < 0.66) shootPhase = 2;
    else shootPhase = 3;
  }

  const facing = e.facing === -1 ? -1 : 1;
  const centerX = e.x + e.w * 0.5;
  const floorY = e.y + e.h;

  ctx.save();
  if (isDead) {
    ctx.globalAlpha = deadAlpha;
  }

  ctx.translate(centerX, floorY);
  if (facing === -1) ctx.scale(-1, 1);

  if (slices) {
    let frame = slices.walk[0];
    let targetH = 116;

    if (isDead) {
      frame = slices.dead[deadStage];
      targetH = deadStage === 0 ? 118 : (deadStage === 1 ? 98 : (deadStage === 2 ? 74 : 52));
    } else if (shootPhase !== null) {
      frame = slices.shoot[shootPhase];
      targetH = shootPhase === 1 ? 120 : 116;
    } else {
      const walkIdx = Math.floor(e.animTimer || 0) % slices.walk.length;
      frame = slices.walk[walkIdx];
      targetH = 116;
    }

    const drawnW = Math.max(216, Math.round(targetH * (frame.width / Math.max(1, frame.height))));
    const anchorRatio = Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5;
    const drawX = Math.round(-drawnW * anchorRatio);
    const drawY = -targetH + 2;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawnW, targetH);

    if (!isDead && e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawnW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;

    // Green mucus charge glow at mouth opening during SHOOT frames 0 & 1
    if (!isDead && (shootPhase === 0 || shootPhase === 1)) {
      const mouthX = drawX + Math.round(drawnW * 0.88);
      const mouthY = drawY + Math.round(targetH * 0.48);
      const pulse = 0.78 + 0.22 * Math.sin(now * 30);
      const r = shootPhase === 1 ? 22 : 14;
      const aura = ctx.createRadialGradient(mouthX, mouthY, 2, mouthX, mouthY, r);
      aura.addColorStop(0.0, `rgba(220, 252, 231, ${0.92 * pulse})`);
      aura.addColorStop(0.55, `rgba(74, 222, 128, ${0.65 * pulse})`);
      aura.addColorStop(1.0, "rgba(22, 163, 74, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(mouthX, mouthY, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    drawProceduralSandWorm003(e, now, isDead, shootPhase, deadStage);
  }

  ctx.restore();

  // Boss HP bar & title above the Sand Worm
  if (!isDead) {
    const barW = 168;
    const barH = 7;
    const barX = Math.round(centerX - barW * 0.5);
    const barY = Math.round(e.y - 22);

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 1, barY - 1, barW + 2, barH + 2);

    const hpFrac = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
    ctx.fillStyle = (e.stunTimer || 0) > 0
      ? "#fde047"
      : (shootPhase !== null ? "#4ade80" : "#ef4444");
    ctx.fillRect(barX, barY, Math.round(barW * hpFrac), barH);

    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef3c7";
    ctx.fillText(e.name || "SAND WORM 沙蟲巨獸", centerX, barY - 4);
    ctx.restore();
  }

  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }

  e._drawnTime003 = now;
  return true;
}

// ============================================================================
// BOOK 003 SAND WORM MUCUS BALL & PUDDLE RENDERER (4 States: Fly, Squish, Splash, Puddle)
// ============================================================================
function drawWormMucusBall003(b, now) {
  if (!b) return;
  const cx = b.x + (b.w || 32) * 0.5;
  const cy = b.y + (b.h || 32) * 0.5;
  const r = (b.w || 32) * 0.5;

  ctx.save();

  if (b.state === "PUDDLE") {
    // Frame 4: Bubbling green slime puddle on ground (1.5s duration, fades smoothly in last 0.3s)
    const alpha = Math.max(0, Math.min(1, (b.puddleTimer || 0) / 0.30));
    const floorY = b.y + (b.h || 32);
    const puddleRx = (b.w || 32) * 0.72 + 5; // Matches the +10px padded slow zone in physics003.js
    const puddleRy = 5.5;

    ctx.globalAlpha = alpha;
    ctx.translate(cx, floorY - 2);

    // Outer toxic slime puddle
    const pudGrad = ctx.createRadialGradient(0, -1, 2, 0, 0, puddleRx);
    pudGrad.addColorStop(0.0, "#86efac");
    pudGrad.addColorStop(0.55, "#22c55e");
    pudGrad.addColorStop(1.0, "#14532d");
    ctx.fillStyle = pudGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, puddleRx, puddleRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#bbf7d0";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Animated rising & popping surface bubbles
    for (let i = 0; i < 4; i++) {
      const cycle = ((now * 2.6 + i * 0.37) % 1);
      const bx = ((i - 1.5) / 2) * puddleRx * 1.15;
      const by = -2 - cycle * 6;
      const br = (1.8 + (i % 2) * 1.1) * (1 - cycle * 0.55);
      ctx.fillStyle = `rgba(220, 252, 231, ${0.85 * (1 - cycle)})`;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(0.8, br), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  if (b.state === "IMPACT_AIR" || b.state === "IMPACT_GROUND") {
    // Frame 2 (Squish: progress < 0.5) -> Frame 3 (Splash: progress >= 0.5) over 0.28s
    const progress = 1 - Math.max(0, Math.min(1, (b.impactTimer || 0) / 0.28));
    const impactY = b.state === "IMPACT_GROUND" ? (b.y + (b.h || 32) - 6) : cy;
    ctx.translate(cx, impactY);

    if (progress < 0.5) {
      // Frame 2: Compressed squish blob
      const p2 = progress / 0.5;
      const sx = 1.25 + p2 * 0.35;
      const sy = 0.70 - p2 * 0.22;
      ctx.scale(sx, sy);

      const squishGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      squishGrad.addColorStop(0.0, "#dcfce7");
      squishGrad.addColorStop(0.55, "#4ade80");
      squishGrad.addColorStop(1.0, "#15803d");
      ctx.fillStyle = squishGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Frame 3: Radial slime splash burst
      const p3 = (progress - 0.5) / 0.5;
      ctx.globalAlpha = Math.max(0, 1 - p3 * 0.85);
      const spread = r * (0.9 + p3 * 1.15);

      ctx.fillStyle = "#4ade80";
      for (let k = 0; k < 7; k++) {
        const ang = b.state === "IMPACT_GROUND"
          ? (-Math.PI * (0.1 + (k / 6) * 0.8))
          : ((k / 7) * Math.PI * 2);
        const dx = Math.cos(ang) * spread;
        const dy = Math.sin(ang) * spread;
        const dropR = Math.max(2, (5.5 - p3 * 3));
        ctx.beginPath();
        ctx.arc(dx, dy, dropR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    return;
  }

  // Frame 1: Flying mouth-sized 32x32 mucus ball ("FLY")
  const vx = b.vx || 0;
  const vy = b.vy || 0;
  const angle = Math.atan2(vy, vx);
  const wobble = Math.sin(now * 22 + b.x * 0.06) * 0.09;

  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Toxic slime wake trail behind the orb
  const wakeGrad = ctx.createLinearGradient(-r * 2.3, 0, 0, 0);
  wakeGrad.addColorStop(0.0, "rgba(34, 197, 94, 0)");
  wakeGrad.addColorStop(0.6, "rgba(74, 222, 128, 0.36)");
  wakeGrad.addColorStop(1.0, "rgba(187, 247, 208, 0.72)");
  ctx.fillStyle = wakeGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 2.3, -r * 0.42);
  ctx.lineTo(0, -r * 0.88);
  ctx.lineTo(0, r * 0.88);
  ctx.lineTo(-r * 2.3, r * 0.42);
  ctx.closePath();
  ctx.fill();

  // Slightly elongated viscous sphere
  ctx.scale(1.08 + wobble, 0.94 - wobble);

  const orbGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
  orbGrad.addColorStop(0.0, "#dcfce7");
  orbGrad.addColorStop(0.38, "#4ade80");
  orbGrad.addColorStop(0.78, "#16a34a");
  orbGrad.addColorStop(1.0, "#14532d");
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#86efac";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Internal toxic bubbles & glossy highlight
  ctx.fillStyle = "rgba(240, 253, 244, 0.75)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.28, r * 0.16, -0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(187, 247, 208, 0.55)";
  ctx.beginPath();
  ctx.arc(r * 0.28, r * 0.22, r * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ============================================================================
// WOODEN BRIDGE PLATFORM SPRITE (path002.jpg exclusively — clean flat plank deck)
// ============================================================================
const STAGE003_PATH_CACHE = {
  path002: {
    src: resolveStage003AssetUrl("path002.jpg"),
    deckRatio: 0.16,
    img: null,
    canvas: null,
    failed: false
  }
};

function cleanWhiteBgAndTrim003(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= 0 || h <= 0) return null;

  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  octx.drawImage(img, 0, 0, w, h);

  const imgData = octx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < w * h; i++) {
    const p4 = i * 4;
    const r = d[p4];
    const g = d[p4 + 1];
    const b = d[p4 + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    if (minC >= 224 && (maxC - minC) <= 24) {
      d[p4 + 3] = 0;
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
      if (touchesTransparent && minC >= 185) {
        d[p4 + 3] = 75;
      }
    }
  }

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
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

function getCleanPathSprite003() {
  const entry = STAGE003_PATH_CACHE.path002;
  if (!entry || entry.failed) return null;
  if (entry.canvas) return entry.canvas;

  if (!entry.img) {
    const img = new Image();
    img.onerror = () => {
      entry.failed = true;
      img._loadFailed = true;
    };
    img.src = entry.src;
    entry.img = trackStage003Image(img);
  }

  if (entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.canvas = cleanWhiteBgAndTrim003(entry.img);
    } catch (_) {
      entry.failed = true;
      entry.img._loadFailed = true;
    }
  }
  return entry.canvas;
}

getCleanPathSprite003();

function drawWoodenBridgeShelf003(s) {
  const sprite = getCleanPathSprite003();

  if (!sprite) {
    ctx.save();
    ctx.fillStyle = "#5c3416";
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = "#9a5b25";
    ctx.fillRect(s.x, s.y, s.w, 4);
    ctx.strokeStyle = "#1c0d04";
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    ctx.restore();
    return;
  }

  const deckRatio = STAGE003_PATH_CACHE.path002.deckRatio;
  const floorH = (typeof BOOK003_CFG !== "undefined" && BOOK003_CFG.floorH) ? BOOK003_CFG.floorH : 34;
  const worldH = (typeof game !== "undefined" && game.worldH) ? game.worldH : 621;
  const floorTop = worldH - floorH;
  const maxVisualBelow = Math.max(22, floorTop - s.y - 60);
  const belowDeckH = Math.min(s.isNarrow ? 34 : 44, maxVisualBelow);
  const drawH = Math.round(belowDeckH / Math.max(0.2, 1 - deckRatio));
  const drawW = Math.max(120, Math.round(drawH * (sprite.width / Math.max(1, sprite.height))));
  const drawY = Math.round(s.y - drawH * deckRatio);
  const stepX = Math.max(84, drawW - 16);

  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x, drawY - 4, s.w, drawH + 8);
  ctx.clip();

  for (let tx = s.x; tx < s.x + s.w; tx += stepX) {
    ctx.drawImage(sprite, Math.round(tx), drawY, drawW, drawH);
  }

  ctx.strokeStyle = "rgba(28, 13, 4, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x + 1, s.y);
  ctx.lineTo(s.x + 1, s.y + s.h);
  ctx.moveTo(s.x + s.w - 1, s.y);
  ctx.lineTo(s.x + s.w - 1, s.y + s.h);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// BOOK 003 READINESS CHECK (Backgrounds, Coins, Bridge, Snake, Scorpion, Dartman, SandWorm)
// ============================================================================
function areStage003AssetsReady(scr) {
  const bgKey = scr?.bgTemplate || "bg001";
  const bgEntry = STAGE003_BG_CACHE[bgKey] || STAGE003_BG_CACHE.bg001;
  const bgOk = !bgEntry || bgEntry.failed || (bgEntry.img && bgEntry.img.complete && bgEntry.img.naturalWidth > 0);

  const coinsCanvas = getCleanCoinsSprite003();
  const coinsOk = Boolean(coinsCanvas) || STAGE003_PICKUP_CACHE.coins.failed;

  const pathCanvas = getCleanPathSprite003();
  const pathOk = Boolean(pathCanvas) || STAGE003_PATH_CACHE.path002.failed;

  const snakeFrames = getSnakeFrames003();
  const snakeOk = Boolean(snakeFrames) || STAGE003_SNAKE_SPRITE.failed;

  const scorpSlices = getScorpionSlices003();
  const scorpOk = Boolean(scorpSlices) || STAGE003_SCORPION_SPRITE.failed;

  const dartmanSlices = getDartmanSlices003();
  const dartmanOk = Boolean(dartmanSlices) || STAGE003_DARTMAN_SPRITE.failed;

  const sandwormSlices = getSandWormSlices003();
  const sandwormOk = Boolean(sandwormSlices) || STAGE003_SANDWORM_SPRITE.failed;

  return bgOk && coinsOk && pathOk && snakeOk && scorpOk && dartmanOk && sandwormOk;
}

if (typeof window !== "undefined" && window.StageLoadGate) {
  window.StageLoadGate.registerCheck((scr) => {
    if (!scr || (typeof game !== "undefined" && game.book !== 3 && game.stage !== "003")) return true;
    return areStage003AssetsReady(scr);
  });
}

// ============================================================================
// BACKGROUND & CAMERA HELPERS
// ============================================================================
function getStage003BgDrawable(scr) {
  const key = scr?.bgTemplate || "bg001";
  const stageAssets =
    (typeof STAGE_BG_IMAGES !== "undefined" && STAGE_BG_IMAGES["003"]) ||
    (typeof STAGE_ASSETS !== "undefined" && STAGE_ASSETS["003"]?.bgs) ||
    (typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.stageBgs?.["003"]) ||
    null;

  if (stageAssets && stageAssets[key]) {
    const raw = stageAssets[key];
    const drawable = typeof unwrapRenderDrawable === "function" ? unwrapRenderDrawable(raw) : raw;
    if (drawable && ((drawable.naturalWidth || 0) > 0 || (drawable.width || 0) > 0 && drawable.tagName === "CANVAS")) {
      return drawable;
    }
  }

  return getDirectStage003Bg(key);
}

function syncVerticalCamera003(scr) {
  const state = typeof game !== "undefined" ? game.state : "TITLE";
  const inGameplay = state === "PLAY" || state === "VICTORY_WALK";
  const worldH = scr?.worldH || (typeof H === "number" ? H : 621);
  const viewH = GAME_CAMERA.viewH || (typeof H === "number" ? H : 621);

  if (!scr || !inGameplay || worldH <= viewH || typeof hero === "undefined" || !hero || !Number.isFinite(hero.y)) {
    GAME_CAMERA.y = 0;
    return 0;
  }

  const focusY = hero.y + (hero.h || 54) * 0.5 + 48;
  const targetY = Math.max(0, Math.min(worldH - viewH, focusY - viewH * 0.45));

  if (!Number.isFinite(scr._camY003) || (scr._settledFrames003 || 0) < 2) {
    scr._camY003 = targetY;
  } else {
    scr._camY003 += (targetY - scr._camY003) * 0.14;
  }

  const camY = Math.round(scr._camY003);
  GAME_CAMERA.y = camY;
  return camY;
}

function drawNotebookHeaderPinned003(camY) {
  if (typeof getDeviceDateTimeStrings !== "function") return;
  const { dateStr, timeStr } = getDeviceDateTimeStrings();
  const floorLabel = game.roomType === "BOSS"
    ? "SANDWORM LAIR 沙蟲巢穴 サンドワームの巣"
    : (game.roomType === "TREASURE"
      ? "TREASURE VAULT 寶物庫 宝物庫"
      : (game.transitions === 0
        ? "ENTRY 入口 入口"
        : `DEPTH ${String(game.transitions).padStart(2, "0")} 層 階`));
  const roomTag = `IN THE SAND 黃沙地穴 — ${floorLabel}`;

  const camX = Math.round(GAME_CAMERA.x || 0);
  const viewW = GAME_CAMERA.viewW || 984;
  const compact = viewW < 640;
  const boxMargin = compact ? 12 : 24;
  const textInset = compact ? 18 : 34;
  const barY = camY + 30;

  ctx.save();
  ctx.fillStyle = "rgba(28, 19, 10, 0.78)";
  ctx.fillRect(camX + boxMargin, barY, viewW - boxMargin * 2, 22);
  ctx.strokeStyle = "rgba(245, 158, 11, 0.48)";
  ctx.lineWidth = 1;
  ctx.strokeRect(camX + boxMargin, barY, viewW - boxMargin * 2, 22);

  ctx.fillStyle = "rgba(254, 243, 199, 0.92)";
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(compact ? `DATE: ${dateStr}` : `DATE 日付: ${dateStr}`, camX + textInset, barY + 15);

  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = compact ? "bold 10.5px sans-serif" : "bold 12px sans-serif";
  ctx.fillText(roomTag, camX + viewW * 0.5, barY + 15);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(254, 243, 199, 0.92)";
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";
  ctx.fillText(compact ? `TIME: ${timeStr}` : `TIME 時刻: ${timeStr}`, camX + viewW - textInset, barY + 15);
  ctx.restore();
}

const stage003Renderer = {
  isDarkDungeon: () => true,

  drawPickup(p, bob) {
    if (p && (p.type === "coin" || p.type === "crown")) {
      return drawStage003CoinsPickup(p, bob);
    }
    return false;
  },

  drawEnemy(e) {
    if (!e) return false;
    if (e.kind === "sandworm") {
      return drawSandWormBoss003(e);
    }
    if (e.kind === "snake") {
      return drawSnakeEnemy003(e);
    }
    if (e.kind === "scorpion") {
      return drawScorpionEnemy003(e);
    }
    if (e.kind === "dartman") {
      return drawDartmanEnemy003(e);
    }
    return false;
  },

  drawProjectile(proj) {
    return drawPoisonDartProjectile003(proj);
  },

  drawEnemyProjectile(proj) {
    return drawPoisonDartProjectile003(proj);
  },

  drawBack(scr) {
    if (scr && !Number.isFinite(scr._loadStartMs003)) {
      scr._loadStartMs003 = performance.now();
      scr._settledFrames003 = 0;
    }

    const camY = syncVerticalCamera003(scr);
    const worldW = scr?.worldW || (typeof W === "number" ? W : 984);
    const worldH = scr?.worldH || (typeof H === "number" ? H : 621);
    const wallW = scr ? ((typeof BOOK003_CFG !== "undefined" && BOOK003_CFG.wallW) ? BOOK003_CFG.wallW : 177) : 0;
    const shaftX = wallW;
    const shaftW = Math.max(320, worldW - wallW * 2);

    const grad = ctx.createLinearGradient(0, 0, 0, worldH);
    grad.addColorStop(0.0, "#3b220f");
    grad.addColorStop(0.5, "#261509");
    grad.addColorStop(1.0, "#140b04");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldW, worldH);

    const bgDrawable = getStage003BgDrawable(scr);
    if (bgDrawable) {
      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.drawImage(bgDrawable, shaftX, 0, shaftW, worldH);
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = "rgba(0, 0, 0, 0.20)";
      ctx.fillRect(shaftX, 0, shaftW, worldH);
      ctx.fillStyle = "rgba(20, 11, 4, 0.12)";
      ctx.fillRect(shaftX, 0, shaftW, worldH);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = "rgba(254, 243, 199, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 52; y <= worldH - 28; y += 24) {
      ctx.moveTo(shaftX + 8, y + 0.5);
      ctx.lineTo(shaftX + shaftW - 8, y + 0.5);
    }
    ctx.moveTo(worldW * 0.5, 0);
    ctx.lineTo(worldW * 0.5, worldH);
    ctx.stroke();
    ctx.restore();

    if (scr) {
      drawNotebookHeaderPinned003(camY);
    }
  },

  drawLandscape(scr) {
    if (!scr) return;

    for (const prop of (scr.canyonProps || [])) {
      ctx.save();
      if (prop.kind === "timber_post") {
        ctx.fillStyle = "#451a03";
        ctx.fillRect(prop.x, prop.y, 11, prop.h);
        ctx.strokeStyle = "#1c0a00";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(prop.x, prop.y, 11, prop.h);
        ctx.beginPath();
        ctx.moveTo(prop.x + 11, prop.y + 18);
        ctx.lineTo(prop.x + 26, prop.y + 2);
        ctx.stroke();
      } else if (prop.kind === "stone_pillar") {
        const ph = Math.max(44, prop.maxH || 72);
        ctx.fillStyle = "rgba(120, 83, 48, 0.55)";
        ctx.fillRect(prop.x - 12, prop.y - ph, 24, ph);
        ctx.fillRect(prop.x - 16, prop.y - 8, 32, 8);
      } else if (prop.kind === "clay_pots") {
        ctx.fillStyle = "#9a3412";
        ctx.strokeStyle = "#290d03";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(prop.x - 8, prop.y - 9, 8, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(prop.x + 7, prop.y - 7, 6, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const s of (scr.solids || [])) {
      if (!s.isBoundary && !s.isBottomFloor) {
        drawWoodenBridgeShelf003(s);
        continue;
      }

      ctx.save();
      ctx.fillStyle = s.isBoundary ? "#241307" : "#6b3e1b";
      ctx.fillRect(s.x, s.y, s.w, s.h);

      if (s.isBoundary && s.h > 100) {
        ctx.strokeStyle = "rgba(180, 115, 55, 0.16)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let sy = 48; sy < s.h - 24; sy += 38) {
          ctx.moveTo(s.x + 8, sy);
          ctx.lineTo(s.x + s.w - 8, sy + (sy % 76 === 0 ? 5 : -5));
        }
        ctx.stroke();

        const innerEdgeX = s.x === 0 ? s.w - 4 : s.x;
        ctx.fillStyle = "#5c3314";
        ctx.fillRect(innerEdgeX, s.y, 4, s.h);
      }

      if (s.isBottomFloor) {
        ctx.fillStyle = "#d97706";
        ctx.fillRect(s.x, s.y, s.w, 4);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(s.x, s.y, s.w, 1.5);
      }

      ctx.strokeStyle = "#120802";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      ctx.restore();
    }
  },

  drawFront(scr) {
    const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;

    // Render defeated scorpions, dartmen & Sand Worm Boss during post-death frames before vanishing
    for (const e of (scr?.enemies || [])) {
      if (!e || (e.alive && e.hp > 0 && e.state !== "DYING" && e.state !== "DEAD")) continue;
      if (Math.abs(now - (e._drawnTime003 || -999)) <= 0.005) continue;
      if (e.kind === "sandworm") {
        drawSandWormBoss003(e);
      } else if (e.kind === "scorpion") {
        drawScorpionEnemy003(e);
      } else if (e.kind === "dartman") {
        drawDartmanEnemy003(e);
      }
    }

    // Render any active poison darts if not already drawn by the main projectile pass
    const projLists = [scr?.enemyProjectiles, scr?.projectiles, scr?.darts];
    for (const list of projLists) {
      if (!Array.isArray(list)) continue;
      for (const proj of list) {
        if (!proj || proj.dead || proj.alive === false) continue;
        if (Math.abs(now - (proj._drawnTime003 || -999)) <= 0.005) continue;
        drawPoisonDartProjectile003(proj);
      }
    }

    // Render Sand Worm mucus balls (ground puddles first, then flying/impacting orbs on top)
    if (Array.isArray(scr?.mucusBalls) && scr.mucusBalls.length > 0) {
      for (const b of scr.mucusBalls) {
        if (b && b.state === "PUDDLE") drawWormMucusBall003(b, now);
      }
      for (const b of scr.mucusBalls) {
        if (b && b.state !== "PUDDLE") drawWormMucusBall003(b, now);
      }
    }

    // Sticky slime coating around hero boots when slowed by Sand Worm mucus
    if (typeof hero !== "undefined" && hero && (hero.mucusSlowTimer || 0) > 0 && game.state === "PLAY") {
      const hw = hero.w || 36;
      const hh = hero.h || 54;
      const footY = hero.y + hh;
      ctx.save();
      ctx.fillStyle = "rgba(74, 222, 128, 0.55)";
      ctx.beginPath();
      ctx.ellipse(hero.x + hw * 0.5, footY - 2, hw * 0.44, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const dropY = footY - 8 + ((now * 18 + i * 5) % 8);
        const dropX = hero.x + 8 + i * (hw - 16) * 0.5;
        ctx.fillStyle = "#86efac";
        ctx.beginPath();
        ctx.arc(dropX, dropY, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const dust = SAND_DUST_SYSTEM.motes;
    if (dust && dust.length > 0) {
      ctx.save();
      for (const m of dust) {
        ctx.fillStyle = `rgba(253, 224, 71, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const camX = Math.round(GAME_CAMERA.x || 0);
    const camY = Math.round(GAME_CAMERA.y || 0);
    const viewW = GAME_CAMERA.viewW || 984;

    const isPoisoned = typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY";
    const isMucusSlowed = typeof hero !== "undefined" && hero && (hero.mucusSlowTimer || 0) > 0 && game.state === "PLAY";

    if (isPoisoned) {
      const rem = Math.max(0, Number(hero.poisonTimer ?? 15));
      const boxW = 220;
      const boxX = camX + viewW * 0.5 - boxW * 0.5;
      const boxY = camY + 58;

      ctx.save();
      ctx.fillStyle = "rgba(20, 83, 45, 0.88)";
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 1.5;
      ctx.fillRect(boxX, boxY, boxW, 22);
      ctx.strokeRect(boxX, boxY, boxW, 22);

      ctx.fillStyle = "#bbf7d0";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`POISON 中毒 (-3 HP / ${rem.toFixed(1)}s)`, camX + viewW * 0.5, boxY + 15);
      ctx.restore();
    }

    if (isMucusSlowed) {
      const slowRem = Math.max(0, Number(hero.mucusSlowTimer || 0));
      const boxW = 248;
      const boxX = camX + viewW * 0.5 - boxW * 0.5;
      const boxY = camY + (isPoisoned ? 84 : 58);

      ctx.save();
      ctx.fillStyle = "rgba(26, 46, 5, 0.90)";
      ctx.strokeStyle = "#a3e635";
      ctx.lineWidth = 1.5;
      ctx.fillRect(boxX, boxY, boxW, 22);
      ctx.strokeRect(boxX, boxY, boxW, 22);

      ctx.fillStyle = "#ecfccb";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`MUCUS SLOW 黏液減速 (-20% SPD / ${slowRem.toFixed(1)}s)`, camX + viewW * 0.5, boxY + 15);
      ctx.restore();
    }

    if (scr && scr.poisonHealedBannerTimer > 0) {
      const alpha = Math.min(1, scr.poisonHealedBannerTimer * 1.5);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(6, 78, 59, 0.88)";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.fillRect(camX + viewW * 0.5 - 155, camY + 64, 310, 30);
      ctx.strokeRect(camX + viewW * 0.5 - 155, camY + 64, 310, 30);

      ctx.fillStyle = "#a7f3d0";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("POISON HEALED • 毒素已解除 • 毒解除", camX + viewW * 0.5, camY + 84);
      ctx.restore();
    }

    if (scr) {
      if (!Number.isFinite(scr._loadStartMs003)) {
        scr._loadStartMs003 = performance.now();
        scr._settledFrames003 = 0;
      }
      const elapsedMs = performance.now() - scr._loadStartMs003;
      const assetsReady = areStage003AssetsReady(scr);
      if (assetsReady) {
        scr._settledFrames003 = (scr._settledFrames003 || 0) + 1;
      } else {
        scr._settledFrames003 = 0;
      }

      if (elapsedMs <= 1200 && (!assetsReady || scr._settledFrames003 < 2)) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = "#080604";
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        if (elapsedMs > 160) {
          ctx.fillStyle = "rgba(254, 243, 199, 0.72)";
          ctx.font = "bold 13px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("LOADING...", ctx.canvas.width * 0.5, ctx.canvas.height * 0.5);
        }
        ctx.restore();
      }
    }
  }
};

window.STAGE_RENDERERS["003"] = stage003Renderer;
