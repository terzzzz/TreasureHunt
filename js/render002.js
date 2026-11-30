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

// Deterministic hash so rock crags and icicle lengths stay steady across frames
function snowTerrainHash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Draws jagged brown-grey rock chunks + hanging icicles underneath a snow ledge or slope edge
function drawCragsAndIciclesAlongSpan(x1, y1, x2, y2, scale = 1.0) {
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
      // Jagged brown-grey rock crag (matching sample art #574c46 / #443b36)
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

      // Occasional small icicle tip poking below the rock chunk
      if (h1 > 0.68 && segW >= 6) {
        const tipLen = Math.round((8 + h2 * 14) * scale);
        ctx.fillStyle = "#b8d4e8";
        ctx.beginPath();
        ctx.moveTo(midX - 2.5 * scale, baseY + rockH - 1);
        ctx.lineTo(midX + 2.5 * scale, baseY + rockH - 1);
        ctx.lineTo(midX, baseY + rockH + tipLen);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else {
      // Sharp pale-blue hanging icicle cluster
      const icicleLen = Math.round((14 + h1 * 24) * scale);
      ctx.fillStyle = h1 > 0.45 ? "#cbd9e6" : "#93b4cc";
      ctx.beginPath();
      ctx.moveTo(curX, baseY - 2);
      ctx.lineTo(curX + segW, baseY - 2);
      ctx.lineTo(midX, baseY + icicleLen);
      ctx.closePath();
      ctx.fill();

      // Highlight facet on left side of icicle
      ctx.fillStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.moveTo(curX + 1, baseY - 1);
      ctx.lineTo(midX, baseY - 1);
      ctx.lineTo(midX, baseY + icicleLen * 0.88);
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

// Draws floating one-way snow ledges using Stages/002/path.jpg if loaded, or matching procedural art
function drawStage002OneWayPlatform(p) {
  ctx.save();
  if (typeof STAGE_002_PATH_SPRITE !== "undefined" && STAGE_002_PATH_SPRITE.loaded && STAGE_002_PATH_SPRITE.canvas) {
    const srcCanvas = STAGE_002_PATH_SPRITE.canvas;
    const drawH = Math.max(28, Math.round((srcCanvas.height / Math.max(1, srcCanvas.width)) * p.w));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(srcCanvas, p.x, p.y - 2, p.w, drawH);
    ctx.restore();
    return;
  }

  // Procedural match of sample snowy crag + hanging icicles
  drawCragsAndIciclesAlongSpan(p.x + 2, p.y + 1, p.x + p.w - 2, p.y + 1, 0.78);

  // Layered icy-blue snow top slab
  ctx.fillStyle = "#e2eef8";
  ctx.fillRect(p.x, p.y, p.w, 8);
  ctx.fillStyle = "#cbd9e6";
  ctx.fillRect(p.x + 1, p.y + 5, p.w - 2, 3);

  // Crisp top highlight & dark slate outline
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, 2);

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(p.x, p.y, p.w, 8);

  // Subtle horizontal ice-crack accents on the snow surface
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1;
  for (let cx = p.x + 14; cx < p.x + p.w - 22; cx += 34) {
    ctx.beginPath();
    ctx.moveTo(cx, p.y + 4);
    ctx.lineTo(cx + 14, p.y + 4);
    ctx.stroke();
  }

  ctx.restore();
}

window.STAGE_RENDERERS["002"] = {
  isDarkDungeon() {
    return true;
  },

  // Layer 1 & Layer 2: Mountain background + ruled lines + snowing1 (behind terrain)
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

  // Layer 3a: Bottomless chasms, icy-crag snow slopes, cliff stakes & floating icicle ledges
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
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.lineTo(sl.x2, botY);
        ctx.lineTo(sl.x1, botY);
        ctx.closePath();

        // Deep mountain rock fill
        const rockGrad = ctx.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, botY);
        rockGrad.addColorStop(0.0, "#443b36");
        rockGrad.addColorStop(0.14, "#292524");
        rockGrad.addColorStop(0.45, "#1e293b");
        rockGrad.addColorStop(1.0, "#0f172a");
        ctx.fillStyle = rockGrad;
        ctx.fill();

        // Jagged crag & icicle fringe along the upper snow-rock boundary
        drawCragsAndIciclesAlongSpan(sl.x1, sl.y1, sl.x2, sl.y2, 0.85);

        // Layered icy-blue & white snow top crust (matching sample art)
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.lineTo(sl.x2, sl.y2 + 11);
        ctx.lineTo(sl.x1, sl.y1 + 11);
        ctx.closePath();
        ctx.fillStyle = "#e2eef8";
        ctx.fill();

        // Lower shaded ice band
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1 + 6);
        ctx.lineTo(sl.x2, sl.y2 + 6);
        ctx.lineTo(sl.x2, sl.y2 + 11);
        ctx.lineTo(sl.x1, sl.y1 + 11);
        ctx.closePath();
        ctx.fillStyle = "#cbd9e6";
        ctx.fill();

        // Bright white top highlight rim
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1 + 1.5);
        ctx.lineTo(sl.x2, sl.y2 + 1.5);
        ctx.stroke();

        // Crisp dark outline around snow crust and cliff walls
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sl.x1, botY);
        ctx.lineTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.lineTo(sl.x2, botY);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Red-and-white cliff warning stakes near chasm drops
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

    // Draw custom snowy icicle ledges for oneWay platforms
    if (Array.isArray(scr.oneWay)) {
      for (const p of scr.oneWay) {
        drawStage002OneWayPlatform(p);
      }
    }

    // Draw boundary walls and any ladders via shared helper (skip oneWay since drawn above)
    drawSharedSolidsAndLadders({ ...scr, oneWay: [] }, { dark: true, snow: true });
  },

  // Layer 4: Foreground snowfall (snowing2 in front of hero & enemies)
  drawFront() {
    if (typeof SNOW_SYSTEM !== "undefined") {
      drawSnowLayer(SNOW_SYSTEM.layer2);
    }
  },

  // Stage 002 Exclusive Pickups / Items (return true when drawn)
  drawPickup(p, bob) {
    return false;
  },

  // Stage 002 Exclusive Monsters (return true when drawn)
  drawEnemy(e) {
    return false;
  }
};
