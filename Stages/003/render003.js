// Stages/003/render003.js // Created: 2026-12-06
"use strict";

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
 * Smoothly pans `GAME_CAMERA.y` as the player descends Book 3's tall subterranean shaft,
 * shifting the active world matrix so both rendering and `screenToWorldPoint` mouse aiming align.
 */
function syncVerticalCamera003(scr) {
  const worldH = scr?.worldH || BOOK003_CFG.worldH;
  const viewH = GAME_CAMERA.viewH || (typeof H === "number" ? H : 621);

  if (worldH <= viewH || typeof hero === "undefined" || !hero || !Number.isFinite(hero.y)) {
    GAME_CAMERA.y = 0;
    return 0;
  }

  const focusY = hero.y + (hero.h || 54) * 0.5 + 48; // Slight downward look-ahead for drops
  const targetY = Math.max(0, Math.min(worldH - viewH, focusY - viewH * 0.45));

  if (!Number.isFinite(scr._camY003)) {
    scr._camY003 = targetY;
  } else {
    scr._camY003 += (targetY - scr._camY003) * 0.14;
  }

  const camY = Math.round(scr._camY003);
  GAME_CAMERA.y = camY;
  ctx.translate(0, -camY);
  captureWorldTransformMatrix();
  return camY;
}

function drawNotebookHeaderPinned003(camY) {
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
    const worldW = scr?.worldW || BOOK003_CFG.worldW;
    const worldH = scr?.worldH || BOOK003_CFG.worldH;

    // Warm subterranean sandstone fallback gradient
    const grad = ctx.createLinearGradient(0, 0, 0, worldH);
    grad.addColorStop(0.0, "#784922");
    grad.addColorStop(0.45, "#4a2c14");
    grad.addColorStop(1.0, "#29170a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldW, worldH);

    // Draw uploaded vertical sand-cavern background art across the shaft
    const bgDrawable = getStage003BgDrawable(scr);
    if (bgDrawable) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.drawImage(bgDrawable, 0, 0, worldW, worldH);
      ctx.fillStyle = "rgba(24, 14, 6, 0.24)";
      ctx.fillRect(0, 0, worldW, worldH);
      ctx.restore();
    }

    // Subtle notebook ruled lines & center spine across the tall spread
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

    drawNotebookHeaderPinned003(camY);
  },

  drawLandscape(scr) {
    if (!scr) return;

    // 1. Subtle human-made canyon props behind the player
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

    // 2. Compacted sandstone shelves & boundary walls
    for (const s of (scr.solids || [])) {
      ctx.save();
      ctx.fillStyle = s.isBoundary ? "#3b210e" : "#6b3e1b";
      ctx.fillRect(s.x, s.y, s.w, s.h);

      if (!s.isBoundary || s.isBottomFloor) {
        ctx.fillStyle = "#d97706";
        ctx.fillRect(s.x, s.y, s.w, 4);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(s.x, s.y, s.w, 1.5);
      }

      ctx.strokeStyle = "#1c0d04";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);

      if (s.w >= 56 && s.h <= 40) {
        ctx.strokeStyle = "rgba(28, 13, 4, 0.45)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let bx = s.x + 36; bx < s.x + s.w - 12; bx += 42) {
          ctx.moveTo(bx, s.y + 5);
          ctx.lineTo(bx - 4, s.y + s.h - 2);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Blue exit glow marker at the bottom of the shaft (paired with drawSubtleExitMark arrow)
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
    // Subtle drifting desert dust motes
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

    // Flash "POISON HEALED" banner at the top of the viewport on floor transition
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
