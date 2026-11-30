// js/render002.js //
"use strict";

window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};

function resolveStage002Bg(scr) {
  if (!scr || typeof STAGE_002_BG_TEMPLATES === "undefined") return null;
  const tplKey = scr.bgTemplate || "bg001";
  const tplImg = STAGE_002_BG_TEMPLATES[tplKey] || STAGE_002_BG_TEMPLATES.bg001;
  if (tplImg && tplImg.loaded) return tplImg;
  for (const img of Object.values(STAGE_002_BG_TEMPLATES)) {
    if (img && img.loaded) return img;
  }
  return null;
}

function drawSnowLayer(pool) {
  if (!Array.isArray(pool) || pool.length === 0) return;
  ctx.save();
  for (const f of pool) {
    ctx.globalAlpha = f.alpha ?? 0.7;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Tiles Stages/002/path2 (or path fallback) along any flat, uphill, or downhill segment using vertical shear
function drawTiledSnowPathSprite(x1, y1, x2, y2, stripH = 54) {
  const spriteEntry =
    (typeof STAGE_002_PATH2_SPRITE !== "undefined" && STAGE_002_PATH2_SPRITE.loaded && STAGE_002_PATH2_SPRITE.canvas)
      ? STAGE_002_PATH2_SPRITE
      : (typeof STAGE_002_PATH_SPRITE !== "undefined" && STAGE_002_PATH_SPRITE.loaded && STAGE_002_PATH_SPRITE.canvas)
        ? STAGE_002_PATH_SPRITE
        : null;

  if (!spriteEntry) return false;

  const dx = x2 - x1;
  if (dx <= 1) return true;

  const src = spriteEntry.canvas;
  const m = (y2 - y1) / dx;
  const naturalTileW = Math.max(96, Math.round(stripH * (src.width / Math.max(1, src.height))));

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  let offset = 0;
  while (offset < dx) {
    const segW = Math.min(naturalTileW, dx - offset);
    const srcW = Math.max(1, Math.round((segW / naturalTileW) * src.width));
    const sx = x1 + offset;
    const sy = y1 + offset * m;

    ctx.save();
    ctx.transform(1, m, 0, 1, sx, sy);
    ctx.drawImage(src, 0, 0, srcW, src.height, 0, -2, segW, stripH);
    ctx.restore();

    offset += segW;
  }

  ctx.restore();
  return true;
}

// Procedural fallback if path2 / path have not loaded yet
function snowTerrainHash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawProceduralCragsAndIcicles(x1, y1, x2, y2, scale = 1.0) {
  const dx = x2 - x1;
  if (dx <= 6) return;
  const slope = (y2 - y1) / dx;

  ctx.save();
  let curX = x1;
  let stepIdx = 0;

  while (curX < x2 - 2) {
    const h1 = snowTerrainHash(Math.round(x1) + stepIdx * 17, Math.round(y1));
    const h2 = snowTerrainHash(Math.round(x2) - stepIdx * 31, Math.round(y2));
    const segW = Math.min(x2 - curX, Math.round((10 + h1 * 12) * scale));
    if (segW <= 1) break;

    const midX = curX + segW * 0.5;
    const baseY = y1 + (midX - x1) * slope + 8 * scale;

    if (h2 < 0.56) {
      const rockH = Math.round((12 + h1 * 14) * scale);
      ctx.fillStyle = h1 > 0.5 ? "#574c46" : "#443b36";
      ctx.beginPath();
      ctx.moveTo(curX, baseY - 2);
      ctx.lineTo(curX + segW, baseY - 2);
      ctx.lineTo(curX + segW * 0.85, baseY + rockH);
      ctx.lineTo(curX + segW * 0.18, baseY + rockH * 0.92);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      const icicleLen = Math.round((14 + h1 * 24) * scale);
      ctx.fillStyle = h1 > 0.45 ? "#cbd9e6" : "#93b4cc";
      ctx.beginPath();
      ctx.moveTo(curX, baseY - 2);
      ctx.lineTo(curX + segW, baseY - 2);
      ctx.lineTo(midX, baseY + icicleLen);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(curX, baseY - 1);
      ctx.lineTo(midX, baseY + icicleLen);
      ctx.lineTo(curX + segW, baseY - 1);
      ctx.stroke();
    }

    curX += segW;
    stepIdx++;
  }
  ctx.restore();
}

function drawStage002OneWayPlatform(p) {
  if (drawTiledSnowPathSprite(p.x, p.y, p.x + p.w, p.y, 44)) {
    return;
  }

  ctx.save();
  drawProceduralCragsAndIcicles(p.x + 2, p.y + 1, p.x + p.w - 2, p.y + 1, 0.78);
  ctx.fillStyle = "#e2eef8";
  ctx.fillRect(p.x, p.y, p.w, 8);
  ctx.fillStyle = "#cbd9e6";
  ctx.fillRect(p.x + 1, p.y + 5, p.w - 2, 3);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(p.x, p.y, p.w, 8);
  ctx.restore();
}

window.STAGE_RENDERERS["002"] = {
  isDarkDungeon() {
    return true;
  },

  drawBack(scr) {
    const customBg = resolveStage002Bg(scr);

    drawNotebookPaperBase(scr, true, customBg, {
      alpha: 0.86,
      tintRgba: "rgba(186, 230, 253, 0.06)",
      fallbackStops: [
        [0.00, "#0f172a"],
        [0.50, "#1e3a5f"],
        [1.00, "#0f172a"]
      ]
    });

    drawNotebookHeaderOverlay(true, "SNOW PEAK 雪山攀登 雪山クライム", "#7dd3fc");

    if (typeof SNOW_SYSTEM !== "undefined") {
      drawSnowLayer(SNOW_SYSTEM.layer1);
    }
  },

  drawLandscape(scr) {
    if (Array.isArray(scr.chasms)) {
      for (const ch of scr.chasms) {
        const abyssGrad = ctx.createLinearGradient(0, game.worldH - 72, 0, game.worldH);
        abyssGrad.addColorStop(0, "rgba(2, 6, 23, 0)");
        abyssGrad.addColorStop(1, "rgba(2, 6, 23, 0.88)");
        ctx.fillStyle = abyssGrad;
        ctx.fillRect(ch.x1, game.worldH - 72, ch.x2 - ch.x1, 72);
      }
    }

    if (Array.isArray(scr.slopes)) {
      const botY = game.worldH + 20;
      for (const sl of scr.slopes) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1 + 10);
        ctx.lineTo(sl.x2, sl.y2 + 10);
        ctx.lineTo(sl.x2, botY);
        ctx.lineTo(sl.x1, botY);
        ctx.closePath();

        // Deep mountain rock fill below the snowy crag crust
        const rockGrad = ctx.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, botY);
        rockGrad.addColorStop(0.0, "#332c28");
        rockGrad.addColorStop(0.22, "#1e293b");
        rockGrad.addColorStop(1.0, "#0f172a");
        ctx.fillStyle = rockGrad;
        ctx.fill();

        // Dark cliff wall edges
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sl.x1, botY);
        ctx.lineTo(sl.x1, sl.y1 + 10);
        ctx.moveTo(sl.x2, sl.y2 + 10);
        ctx.lineTo(sl.x2, botY);
        ctx.stroke();
        ctx.restore();

        // Render sheared snowy crag & icicles strip along uphill/downhill slope
        const drewSprite = drawTiledSnowPathSprite(sl.x1, sl.y1, sl.x2, sl.y2, 54);
        if (!drewSprite) {
          ctx.save();
          drawProceduralCragsAndIcicles(sl.x1, sl.y1, sl.x2, sl.y2, 0.85);
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1);
          ctx.lineTo(sl.x2, sl.y2);
          ctx.lineTo(sl.x2, sl.y2 + 11);
          ctx.lineTo(sl.x1, sl.y1 + 11);
          ctx.closePath();
          ctx.fillStyle = "#e2eef8";
          ctx.fill();
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (Array.isArray(scr.cliffStakes)) {
      for (const st of scr.cliffStakes) {
        ctx.save();
        ctx.fillStyle = "#78350f";
        ctx.fillRect(st.x - 2, st.y - 22, 4, 22);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(st.x - 3, st.y - 22, 6, 5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(st.x - 3, st.y - 17, 6, 4);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(st.x - 3, st.y - 13, 6, 4);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1;
        ctx.strokeRect(st.x - 3, st.y - 22, 6, 13);
        ctx.restore();
      }
    }

    if (Array.isArray(scr.oneWay)) {
      for (const p of scr.oneWay) {
        drawStage002OneWayPlatform(p);
      }
    }

    drawSharedSolidsAndLadders({ ...scr, oneWay: [] }, { dark: true, snow: true });
  },

  drawFront() {
    if (typeof SNOW_SYSTEM !== "undefined") {
      drawSnowLayer(SNOW_SYSTEM.layer2);
    }
  },

  drawPickup(p, bob) {
    return false;
  },

  drawEnemy(e) {
    return false;
  }
};
