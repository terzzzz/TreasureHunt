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

// Helper to draw the standalone bowman arrow sprite (Row 2, Col 5) in flight
function drawBowmanArrowProjectile(proj) {
  const arrowSprite =
    typeof EXTRA_SPRITES !== "undefined" &&
    EXTRA_SPRITES.bowman &&
    EXTRA_SPRITES.bowman.loaded &&
    EXTRA_SPRITES.bowman.frames
      ? EXTRA_SPRITES.bowman.frames.arrow
      : null;

  const cx = proj.x + (proj.w || 28) * 0.5;
  const cy = proj.y + (proj.h || 6) * 0.5;
  const vx = proj.vx ?? -360;
  const vy = proj.vy ?? 0;
  const facing = vx < 0 ? -1 : 1;
  const tilt = Math.atan2(vy, Math.abs(vx) || 1) * facing;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, cy);
  if (facing < 0) ctx.scale(-1, 1);
  if (tilt) ctx.rotate(tilt);

  if (arrowSprite) {
    const drawW = 46;
    const drawH = Math.max(8, Math.round(drawW * (arrowSprite.height / Math.max(1, arrowSprite.width))));
    ctx.drawImage(arrowSprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    // Crisp fallback bolt if sheet hasn't finished decoding
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-16, -1.5, 28, 3);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(10, -4);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  return true;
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
    if (!e || e.kind !== "bowman") return false;
    const sheet = typeof EXTRA_SPRITES !== "undefined" ? EXTRA_SPRITES.bowman : null;
    if (!sheet || !sheet.loaded || !sheet.frames) return false;

    const f = sheet.frames;
    const isDead = !e.alive || e.aiState === "DEAD";
    const isStunned = !isDead && (e.stunTimer || 0) > 0;
    const state = e.aiState || "IDLE";

    let sprite = f.idle;
    if (isDead || isStunned) {
      sprite = f.stun || f.idle;
    } else if (state === "DRAW1") {
      sprite = f.draw1 || f.idle;
    } else if (state === "DRAW2") {
      sprite = f.draw2 || f.draw1 || f.idle;
    } else if (state === "AIM") {
      sprite = f.aim || f.idle;
    } else if (state === "FIRE") {
      sprite = f.fire || f.aim || f.idle;
    }

    if (!sprite) return false;

    const targetH = Math.round(e.h * (isStunned || isDead ? 1.03 : 1.08));
    const drawW = Math.max(24, Math.round(targetH * (sprite.width / Math.max(1, sprite.height))));
    const footX = e.x + e.w * 0.5;
    const footY = e.y + e.h + 2;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (isDead && typeof e.deadAlpha === "number") {
      ctx.globalAlpha = Math.max(0, Math.min(1, e.deadAlpha));
    }

    ctx.translate(footX, footY);
    if ((e.facing ?? -1) < 0) ctx.scale(-1, 1);
    if (isDead) {
      // Collapse backward on death since the sheet uses Row 3 Col 1 for stun
      ctx.rotate(-0.45);
    }
    ctx.drawImage(sprite, -drawW * 0.5, -targetH, drawW, targetH);
    ctx.restore();

    // Subtle crossbow glint during AIM telegraph
    if (!isDead && !isStunned && state === "AIM") {
      const tipX = (e.facing ?? -1) < 0 ? e.x - 4 : e.x + e.w + 4;
      const tipY = e.y + e.h * 0.36;
      ctx.save();
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Stun indicator above head during the 0.8s <30% HP stun window
    if (isStunned) {
      const t = performance.now() * 0.009;
      ctx.save();
      ctx.fillStyle = "#fde047";
      for (let i = 0; i < 3; i++) {
        const ang = t + (i * Math.PI * 2) / 3;
        const sx = footX + Math.cos(ang) * 14;
        const sy = e.y - 8 + Math.sin(ang) * 4;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    return true;
  },

  drawProjectile(proj) {
    if (proj && (proj.kind === "arrow" || proj.type === "arrow")) {
      return drawBowmanArrowProjectile(proj);
    }
    return false;
  }
};
