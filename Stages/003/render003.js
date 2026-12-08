// Stages/003/render003.js // Updated: 2026-12-08 (Direct scorpion.jpg Reference + 3-Column Island Slicer + 1s Death)
"use strict";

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

function getSnakeFrameIndex003(e) {
  if (e.state === "COILED") return 0;
  if (e.state === "ALERT") return 1;
  const cycle = [2, 3, 4, 3];
  const idx = Math.floor((e.animTimer || 0) * 9) % cycle.length;
  return cycle[idx];
}

function drawSnakeEnemy003(e) {
  const frames = getSnakeFrames003();
  const frameIdx = getSnakeFrameIndex003(e);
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
// Column 1 (top->bottom): 4 walking frames
// Column 2 (top->bottom): 4 attacking + recovery frames (with green poison stinger)
// Column 3 (top-right):   Death appearance (shown for 1.0 sec then vanishes)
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

  // 8-connected flood fill from outer borders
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

  // Clear faint near-white JPEG compression artifacts and feather anti-aliased edge pixels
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

  // 2D Connected-Component Island Extraction (isolates each scorpion frame cleanly without
  // clipping Col 2 Row 3's extended poison stinger against Col 3 Row 1's dead scorpion)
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

  // Merge nearby fragments (venom droplets, broken claws/legs, motion ticks) into parent scorpion
  const maxGapX = Math.max(14, Math.round(w * 0.032));
  const maxGapY = Math.max(12, Math.round(h * 0.032));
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

    // Compute horizontal center of the lower body/legs so extended tail thrusts anchor cleanly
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

  // Partition into Column 1 (left: walk), Column 2 (middle: attack+recovery), Column 3 (right: death)
  const scorpions = blobs.filter(b => (b.maxX - b.minX + 1) >= w * 0.08 && (b.maxY - b.minY + 1) >= h * 0.06);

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

  const walkFrames = col1Boxes.map(cropBox);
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
  const slices = getScorpionSlices003();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  // Keep death appearance visible for 1.0 second, then vanish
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

  let activeAttackPhase = null; // 0: ready, 1: windup, 2: thrust, 3: recover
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
    } else {
      const walkIdx = Math.floor((e.animTimer || 0) * 10) % slices.walk.length;
      frame = slices.walk[walkIdx];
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

    // Vivid green venom aura at the stinger tip during Col 2 Row 2 (wind-up) & Row 3 (thrust)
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
  const belowDeckH = s.isNarrow ? 34 : 44;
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
// BOOK 003 READINESS CHECK (Backgrounds, Coins JPEG, Bridge, Snake, Scorpion JPG)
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

  return bgOk && coinsOk && pathOk && snakeOk && scorpOk;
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
    if (e.kind === "snake") {
      return drawSnakeEnemy003(e);
    }
    if (e.kind === "scorpion") {
      return drawScorpionEnemy003(e);
    }
    return false;
  },

  drawBack(scr) {
    if (scr && !Number.isFinite(scr._loadStartMs003)) {
      scr._loadStartMs003 = performance.now();
      scr._settledFrames003 = 0;
    }

    const camY = syncVerticalCamera003(scr);
    const worldW = scr?.worldW || (typeof W === "number" ? W : 984);
    const worldH = scr?.worldH || (typeof H === "number" ? H : 621);
    const wallW = scr ? BOOK003_CFG.wallW : 0;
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
    // Render defeated scorpions using Column 3 for 1.0 second, then vanish
    const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
    for (const e of (scr?.enemies || [])) {
      if (e && e.kind === "scorpion" && (!e.alive || e.hp <= 0 || e.state === "DEAD")) {
        if (Math.abs(now - (e._drawnTime003 || -999)) > 0.005) {
          drawScorpionEnemy003(e);
        }
      }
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

    if (typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY") {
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
