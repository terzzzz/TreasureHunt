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

  // Layer 3a: Bottomless chasms, snow-capped slopes, cliff stakes, ice platforms & ladders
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

        const rockGrad = ctx.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, botY);
        rockGrad.addColorStop(0.0, "#334155");
        rockGrad.addColorStop(0.18, "#1e293b");
        rockGrad.addColorStop(1.0, "#0f172a");
        ctx.fillStyle = rockGrad;
        ctx.fill();

        // Packed-snow top crust
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.lineTo(sl.x2, sl.y2 + 12);
        ctx.lineTo(sl.x1, sl.y1 + 12);
        ctx.closePath();
        ctx.fillStyle = "#f8fafc";
        ctx.fill();

        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1 + 11);
        ctx.lineTo(sl.x2, sl.y2 + 11);
        ctx.stroke();

        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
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

    drawSharedSolidsAndLadders(scr, { dark: true, snow: true });
  },

  // Layer 4: Foreground snowfall (snowing2 in front of hero & enemies)
  drawFront() {
    if (typeof SNOW_SYSTEM !== "undefined") {
      drawSnowLayer(SNOW_SYSTEM.layer2);
    }
  },

  // Stage 002 Exclusive Pickups / Items (return true when drawn)
  drawPickup(p, bob) {
    // Example ready for Stage 2 items (e.g. crampons, hot_cocoa, ice_shard):
    // if (p.type === "hot_cocoa") { ...; return true; }
    return false;
  },

  // Stage 002 Exclusive Monsters replacing knifer etc. (return true when drawn)
  drawEnemy(e) {
    // Example ready for Stage 2 monsters (e.g. ice_wolf, snow_crawler, yeti):
    // if (e.kind === "ice_wolf") { ...; return true; }
    return false;
  }
};
