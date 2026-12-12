// js/render_utils.js //
"use strict";

const _hitFlashBuffer = (() => {
  const c = document.createElement("canvas");
  return { canvas: c, ctx: c.getContext("2d") };
})();

const _coinsShineBuffer = (() => {
  const c = document.createElement("canvas");
  return { canvas: c, ctx: c.getContext("2d") };
})();

const _stageCoinsCache = Object.create(null);

/**
- Draws a red-tinted flash silhouette of `src` at `(dx, dy, dw, dh)` using `_hitFlashBuffer`
- to indicate hit feedback on damaged enemies.
 */
function drawRedFlashSprite(src, dx, dy, dw, dh, alpha = 0.72) {
  const sw = src.naturalWidth || src.width;
  const sh = src.naturalHeight || src.height;
  if (!sw || !sh) return;

  if (_hitFlashBuffer.canvas.width !== sw || _hitFlashBuffer.canvas.height !== sh) {
    _hitFlashBuffer.canvas.width = sw;
    _hitFlashBuffer.canvas.height = sh;
  }

  const tctx = _hitFlashBuffer.ctx;
  tctx.save();
  tctx.globalCompositeOperation = "source-over";
  tctx.clearRect(0, 0, sw, sh);
  tctx.drawImage(src, 0, 0, sw, sh);
  tctx.globalCompositeOperation = "source-atop";
  tctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
  tctx.fillRect(0, 0, sw, sh);
  tctx.restore();

  ctx.drawImage(_hitFlashBuffer.canvas, dx, dy, dw, dh);
}

/**
- Resolves the active stage folder key from `game.stageId` or `stageManager`, zero-padding
- numeric IDs to three digits (defaulting to `"001"`).
 */
function getCurrentStageFolderKey() {
  if (typeof game !== "undefined" && game && game.stageId) {
    const gStr = String(game.stageId).trim();
    if (gStr !== "") return /^\d+$/.test(gStr) ? gStr.padStart(3, "0") : gStr;
  }
  if (typeof stageManager !== "undefined" && stageManager) {
    const raw = stageManager.stageId
      || stageManager.currentStageId
      || stageManager.id
      || (stageManager.data && (stageManager.data.stageId || stageManager.data.id));
    if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
      const str = String(raw).trim();
      return /^\d+$/.test(str) ? str.padStart(3, "0") : str;
    }
  }
  return "001";
}

/**
- Flood-fills away near-white background pixels starting from the image edges, feathers
- 1px white fringe pixels, and returns a tightly cropped offscreen canvas.
 */
function stripNearWhiteBorderAndTrim(rawSrc, bgThreshold = 222, edgeThreshold = 195) {
  const sw = rawSrc.naturalWidth || rawSrc.width;
  const sh = rawSrc.naturalHeight || rawSrc.height;
  if (!sw || !sh) return null;

  const work = document.createElement("canvas");
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext("2d", { willReadFrequently: true });

  let imgData;
  try {
    if (rawSrc instanceof HTMLCanvasElement) {
      const sctx = rawSrc.getContext("2d", { willReadFrequently: true });
      imgData = sctx.getImageData(0, 0, sw, sh);
    } else {
      wctx.drawImage(rawSrc, 0, 0, sw, sh);
      imgData = wctx.getImageData(0, 0, sw, sh);
    }
  } catch (_) {
    return rawSrc;
  }

  const data = imgData.data;
  const isNearWhiteBg = (idx) => {
    if (data[idx + 3] < 20) return true;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return maxC >= bgThreshold && (maxC - minC) <= 28;
  };

  const visited = new Uint8Array(sw * sh);
  const queue = new Int32Array(sw * sh);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x, y) => {
    if (x < 0 || x >= sw || y < 0 || y >= sh) return;
    const p = y * sw + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (isNearWhiteBg(p * 4)) queue[tail++] = p;
  };

  for (let x = 0; x < sw; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    pushIfBg(0, y);
    pushIfBg(sw - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const x = p % sw;
    const y = (p - x) / sw;
    pushIfBg(x - 1, y);
    pushIfBg(x + 1, y);
    pushIfBg(x, y - 1);
    pushIfBg(x, y + 1);
  }

  const alphaCopy = new Uint8ClampedArray(sw * sh);
  for (let p = 0; p < sw * sh; p++) alphaCopy[p] = data[p * 4 + 3];

  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const p = y * sw + x;
      if (alphaCopy[p] === 0) continue;
      if (
        alphaCopy[p - 1] === 0 ||
        alphaCopy[p + 1] === 0 ||
        alphaCopy[p - sw] === 0 ||
        alphaCopy[p + sw] === 0
      ) {
        const idx = p * 4;
        const maxC = Math.max(data[idx], data[idx + 1], data[idx + 2]);
        const minC = Math.min(data[idx], data[idx + 1], data[idx + 2]);
        if (maxC >= edgeThreshold && (maxC - minC) <= 34) {
          data[idx + 3] = 0;
        }
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (data[(y * sw + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return rawSrc;

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const trimmed = document.createElement("canvas");
  trimmed.width = trimW;
  trimmed.height = trimH;
  const tctx = trimmed.getContext("2d", { willReadFrequently: true });
  tctx.putImageData(wctx.getImageData(minX, minY, trimW, trimH), 0, 0);
  return trimmed;
}

/**
- Strips the near-white background and trims a raw coin sprite image into a clean canvas.
 */
function buildCleanCoinCanvas(rawSrc) {
  return stripNearWhiteBorderAndTrim(rawSrc, 222, 195);
}

/**
- Lazily probes, loads, cleans, and caches the current stage's `coins` asset
- (via `UBAssetIO` if available, plus `.jpeg`/`.jpg`/`.png` fallbacks and `Stages/001/coins.jpeg`),
- returning the cleaned canvas once ready.
 */
function getStageCoinsCanvas() {
  const stageKey = getCurrentStageFolderKey();
  let entry = _stageCoinsCache[stageKey];

  if (!entry) {
    entry = { status: "loading", cleanCanvas: null };
    _stageCoinsCache[stageKey] = entry;

    const candidates = [];
    const pushUnique = (url) => {
      if (url && !candidates.includes(url)) candidates.push(url);
    };

    if (
      typeof UBAssetIO !== "undefined" &&
      UBAssetIO &&
      typeof UBAssetIO.variants === "function" &&
      typeof UBAssetIO.folderURL === "function"
    ) {
      for (const u of UBAssetIO.variants(UBAssetIO.folderURL(stageKey), "coins", [".jpeg", ".jpg", ".png"])) {
        pushUnique(u);
      }
    }
    if (typeof stageManager !== "undefined" && stageManager) {
      const explicitDir = stageManager.basePath || stageManager.stagePath || stageManager.stageDir || stageManager.assetDir;
      if (explicitDir) {
        const cleanDir = String(explicitDir).replace(/\/+$/, "");
        pushUnique(`${cleanDir}/coins.jpeg`);
        pushUnique(`${cleanDir}/coins.jpg`);
        pushUnique(`${cleanDir}/coins.png`);
      }
    }
    pushUnique(`Stages/${stageKey}/coins.jpeg`);
    pushUnique(`Stages/${stageKey}/coins.jpg`);
    pushUnique(`Stages/${stageKey}/coins.png`);
    pushUnique(`stages/${stageKey}/coins.jpeg`);
    if (stageKey !== "001") pushUnique("Stages/001/coins.jpeg");

    let idx = 0;
    const probeNext = () => {
      if (idx >= candidates.length) {
        entry.status = "missing";
        return;
      }
      const img = new Image();
      img.onload = () => {
        entry.cleanCanvas = buildCleanCoinCanvas(img);
        entry.status = entry.cleanCanvas ? "loaded" : "missing";
      };
      img.onerror = () => {
        idx++;
        probeNext();
      };
      img.src = candidates[idx];
    };
    probeNext();
  }

  return entry.status === "loaded" ? entry.cleanCanvas : null;
}

/**
- Returns a background-stripped, trimmed canvas for `EXTRA_SPRITES.knifer`, caching the
- result on the sprite entry.
 */
function getCleanKniferCanvas() {
  if (typeof EXTRA_SPRITES === "undefined" || !EXTRA_SPRITES.knifer || !EXTRA_SPRITES.knifer.loaded) {
    return null;
  }
  const entry = EXTRA_SPRITES.knifer;
  const rawSrc = entry.canvas || entry.img;
  if (!rawSrc) return null;

  const sw = rawSrc.naturalWidth || rawSrc.width;
  const sh = rawSrc.naturalHeight || rawSrc.height;
  if (!sw || !sh) return null;

  if (entry._cleanCanvas && entry._cleanSrc === rawSrc && entry._cleanW === sw && entry._cleanH === sh) {
    return entry._cleanCanvas;
  }

  const cleaned = stripNearWhiteBorderAndTrim(rawSrc, 210, 195) || rawSrc;
  entry._cleanCanvas = cleaned;
  entry._cleanSrc = rawSrc;
  entry._cleanW = sw;
  entry._cleanH = sh;
  return cleaned;
}

/**
- Draws a four-point star sparkle with diagonal rays and a bright center dot at `(cx, cy)`.
 */
function drawFourPointSparkle(cx, cy, radius, alpha) {
  if (alpha <= 0.02 || radius <= 0.3) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);

  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();

  const diag = radius * 0.45;
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx - diag, cy - diag);
  ctx.lineTo(cx + diag, cy + diag);
  ctx.moveTo(cx + diag, cy - diag);
  ctx.lineTo(cx - diag, cy + diag);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
  ctx.restore();
}

/**
- Computes the world-space `{ x, y }` coordinates of the hunter's gun muzzle, matching the
- character's run/climb/jump bob offsets and clamped aim angle.
 */
function getHeroGunMuzzlePos() {
  const runBobY = hero.animState === "RUN" ? Math.abs(Math.sin(hero.animTimer)) * -3.2 : 0;
  const climbBobX = hero.animState === "CLIMB" ? Math.sin(hero.animTimer) * 2.5 : 0;
  const jumpSquashY = hero.animState === "JUMP" ? -2.2 : 0;

  const shoulderX = hero.x + hero.w * 0.5 + climbBobX + hero.facing * 2;
  const shoulderY = hero.y + hero.h + runBobY + jumpSquashY - 30.5;

  const rawAngle = hero.aimAngle || 0;
  const localAimAngle = hero.facing === 1
    ? rawAngle
    : Math.atan2(Math.sin(rawAngle), -Math.cos(rawAngle));
  const clampedLocal = Math.max(-1.28, Math.min(1.28, localAimAngle));
  const worldGunAngle = hero.facing === 1
    ? clampedLocal
    : Math.atan2(Math.sin(clampedLocal), -Math.cos(clampedLocal));

  const barrelLen = 23.5;
  return {
    x: shoulderX + Math.cos(worldGunAngle) * barrelLen,
    y: shoulderY + Math.sin(worldGunAngle) * barrelLen
  };
}

/**
- Spawns a burst of 7 radial sparkle particles into `game.particles` at `(hitX, hitY)`.
 */
function spawnBulletHitSparks(hitX, hitY) {
  if (typeof game === "undefined" || !Array.isArray(game.particles)) return;
  const sparkColors = ["#ffffff", "#fef08a", "#facc15", "#fb923c"];
  for (let i = 0; i < 7; i++) {
    const angle = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.55;
    const speed = 42 + Math.random() * 82;
    const life = 0.14 + Math.random() * 0.10;
    game.particles.push({
      x: hitX + (Math.random() - 0.5) * 3,
      y: hitY + (Math.random() - 0.5) * 3,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 16,
      size: i < 2 ? 4.4 : (1.8 + Math.random() * 1.4),
      color: sparkColors[i % sparkColors.length],
      life,
      maxLife: life,
      sparkle: true
    });
  }
}

/**
- Formats the player's local device date and time as `{ dateStr: "YYYY-MM-DD", timeStr: "HH:MM" }`.
 */
function getDeviceDateTimeStrings() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return { dateStr: `${yyyy}-${mm}-${dd}`, timeStr: `${hh}:${min}` };
}
