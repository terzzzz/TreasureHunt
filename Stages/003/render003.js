// Stages/003/render003.js // Updated: 2026-12-06 (Aligned Wooden Plank Deck Height & Seamless Tiling)
"use strict";

// ============================================================================
// WOODEN BRIDGE PLATFORM SPRITES (path001.jpg & path002.jpg)
// ============================================================================
const STAGE003_PATH_CACHE = {
  path001: { src: "./Stages/003/path001.jpg", deckRatio: 0.52, img: null, canvas: null, failed: false },
  path002: { src: "./Stages/003/path002.jpg", deckRatio: 0.22, img: null, canvas: null, failed: false }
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
  const visited = new Uint8Array(w * h);
  const stack = [];

  const isNearWhite = (idx) => {
    const p4 = idx * 4;
    return d[p4] >= 226 && d[p4 + 1] >= 226 && d[p4 + 2] >= 226;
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
    if (!isNearWhite(idx)) continue;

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
      if (touchesTransparent && d[p4] >= 195 && d[p4 + 1] >= 195 && d[p4 + 2] >= 195) {
        d[p4 + 3] = 90;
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

function getCleanPathSprite003(key) {
  const entry = STAGE003_PATH_CACHE[key];
  if (!entry || entry.failed) return null;
  if (entry.canvas) return entry.canvas;

  if (!entry.img) {
    const img = new Image();
    img.src = entry.src;
    entry.img = img;
  }

  if (entry.img.complete && entry.img.naturalWidth > 0) {
    try {
      entry.canvas = cleanWhiteBgAndTrim003(entry.img);
    } catch (_) {
      entry.failed = true;
    }
  }
  return entry.canvas;
}

getCleanPathSprite003("path001");
getCleanPathSprite003("path002");

function drawWoodenBridgeShelf003(s) {
  const useDecorated = !s.isNarrow && s.w >= 160 && ((Math.round(s.y) + Math.round(s.x)) % 2 === 0);
  const key = useDecorated ? "path001" : "path002";
  const sprite = getCleanPathSprite003(key) || getCleanPathSprite003(useDecorated ? "path002" : "path001");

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

  const activeEntry = sprite === STAGE003_PATH_CACHE.path001.canvas
    ? STAGE003_PATH_CACHE.path001
    : STAGE003_PATH_CACHE.path002;
  const deckRatio = activeEntry.deckRatio;
  const belowDeckH = s.isNarrow ? 34 : 44;
  const drawH = Math.round(belowDeckH / Math.max(0.2, 1 - deckRatio));
  const drawW = Math.max(120, Math.round(drawH * (sprite.width / Math.max(1, sprite.height))));
  const drawY = Math.round(s.y - drawH * deckRatio);
  const stepX = Math.max(72, drawW - 14);

  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x, drawY - 6, s.w, drawH + 12);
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
    return unwrapRenderDrawable(stageAssets[key]);
  }
  return null;
}

/**
 * Smoothly pans `GAME_CAMERA.y` during active gameplay when `scr` is loaded,
 * and stays at `0` during Character Selection or menu screens where `scr` is null.
 */
/**
 * Updates and returns `GAME_CAMERA.y` for Book 3's tall subterranean shaft.
 * `beginWorldCamera()` in `js/render.js` applies the actual `ctx.translate`
 * so background, terrain, pickups, and `drawHero()` all share the exact same transform.
 */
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

  if (!Number.isFinite(scr._camY003)) {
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
  ctx.fillStyle = "rgba(28, 19, 10, 0.72)";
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

  drawBack(scr) {
    const camY = syncVerticalCamera003(scr);
    const worldW = scr?.worldW || (typeof W === "number" ? W : 984);
    const worldH = scr?.worldH || (typeof H === "number" ? H : 621);

    const grad = ctx.createLinearGradient(0, 0, 0, worldH);
    grad.addColorStop(0.0, "#784922");
    grad.addColorStop(0.45, "#4a2c14");
    grad.addColorStop(1.0, "#29170a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldW, worldH);

    const bgDrawable = getStage003BgDrawable(scr);
    if (bgDrawable) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.drawImage(bgDrawable, 0, 0, worldW, worldH);
      ctx.fillStyle = "rgba(24, 14, 6, 0.24)";
      ctx.fillRect(0, 0, worldW, worldH);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = "rgba(254, 243, 199, 0.11)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 52; y <= worldH - 28; y += 24) {
      ctx.moveTo(28, y + 0.5);
      ctx.lineTo(worldW - 28, y + 0.5);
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
      ctx.fillStyle = s.isBoundary ? "#3b210e" : "#6b3e1b";
      ctx.fillRect(s.x, s.y, s.w, s.h);

      if (s.isBottomFloor) {
        ctx.fillStyle = "#d97706";
        ctx.fillRect(s.x, s.y, s.w, 4);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(s.x, s.y, s.w, 1.5);
      }

      ctx.strokeStyle = "#1c0d04";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      ctx.restore();
    }

    if (scr.exit && !scr.isFinal && scr.exit.label !== "VAULT") {
      const ex = scr.exit;
      const pulse = 0.35 + 0.20 * Math.sin((typeof game !== "undefined" ? game.elapsedTime : 0) * 4);
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.45})`;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse + 0.35})`;
      ctx.lineWidth = 2;
      ctx.fillRect(ex.x + 4, ex.y + 8, ex.w - 8, ex.h - 8);
      ctx.strokeRect(ex.x + 4, ex.y + 8, ex.w - 8, ex.h - 8);
      ctx.restore();
    }
  },

  drawFront(scr) {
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

    if (scr && scr.poisonHealedBannerTimer > 0) {
      const camX = Math.round(GAME_CAMERA.x || 0);
      const camY = Math.round(GAME_CAMERA.y || 0);
      const viewW = GAME_CAMERA.viewW || 984;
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
  }
};

window.STAGE_RENDERERS["003"] = stage003Renderer;
