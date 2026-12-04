// Stages/001/render001.js //
"use strict";

window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};

/**
 * Records the active world-to-canvas `DOMMatrix` during world rendering passes so
 * post-world overlays (such as the `blind` trait sight mask) match camera pan and zoom 1:1.
 */
function captureStage001WorldTransform() {
  if (typeof ctx !== "undefined" && ctx && typeof ctx.getTransform === "function") {
    window._ubLastWorldMatrix = ctx.getTransform();
  }
}

/**
 * Ensures the player entity has finite coordinates on newly transitioned floors.
 */
function ensureHeroSpawnValid001(scr) {
  if (typeof hero === "undefined" || !hero) return;
  if (!Number.isFinite(hero.x) || !Number.isFinite(hero.y)) {
    const fallbackX = scr?.spawn?.x ?? scr?.spawnX ?? 84;
    const fallbackY = scr?.spawn?.y ?? scr?.spawnY ?? ((typeof H === "number" ? H : 621) - 120);
    hero.x = fallbackX;
    hero.y = fallbackY;
    hero.vx = 0;
    hero.vy = 0;
  }
}

/**
 * Unwraps an asset entry (`{ canvas, img }` or raw `HTMLImageElement`/`HTMLCanvasElement`).
 */
function unwrapStage001Drawable(entry) {
  if (!entry) return null;
  if (entry.canvas) return entry.canvas;
  if (entry.img) return entry.img;
  if (entry instanceof HTMLImageElement || entry instanceof HTMLCanvasElement) return entry;
  return null;
}

/**
 * Looks up the loaded background image asset for a Book 001 screen by screen ID or template key.
 */
function resolveStage001Bg(scr) {
  if (!scr) return null;
  if (typeof stageManager !== "undefined" && stageManager.bgImages) {
    const byId = stageManager.bgImages[scr.id];
    if (byId && byId.loaded) return byId;
  }
  if (typeof STAGE_001_BG_TEMPLATES !== "undefined") {
    const tplKey = scr.bgTemplate || "bg001";
    const tplImg = STAGE_001_BG_TEMPLATES[tplKey] || STAGE_001_BG_TEMPLATES.bg001;
    if (tplImg && tplImg.loaded) return tplImg;
    for (const img of Object.values(STAGE_001_BG_TEMPLATES)) {
      if (img && img.loaded) return img;
    }
  }
  if (typeof stageManager !== "undefined" && stageManager.bgImages) {
    for (const img of Object.values(stageManager.bgImages)) {
      if (img && img.loaded) return img;
    }
  }
  return null;
}

/**
 * Renders a Book 001 `blade` swordsman enemy with walking bob, slash arc visual, and health bar.
 */
function drawBladeEnemy(e) {
  ctx.save();
  const isStunned = (e.stunTimer || 0) > 0;
  const step = isStunned ? 0 : Math.floor((e.animTimer || 0) * (e.alerted ? 16 : 10));
  const bobY = isStunned ? 2 : (step % 2 === 0 ? -2.5 : 0);
  ctx.translate(e.x + e.w / 2, e.y + e.h + bobY);
  ctx.scale(e.facing || 1, isStunned ? 0.94 : 1);

  const bladeSprite = typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES?.blade?.loaded
    ? unwrapStage001Drawable(EXTRA_SPRITES.blade)
    : null;

  if (bladeSprite) {
    const drawW = e.w * 1.42;
    const drawH = e.h;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bladeSprite, -drawW * 0.38, -drawH, drawW, drawH);
    if (e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(bladeSprite, -drawW * 0.38, -drawH, drawW, drawH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.strokeStyle = e.hurtTimer > 0 ? "#dc2626" : "#1e293b";
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#f8fafc";
    ctx.lineWidth = 2;
    ctx.fillRect(-10, -40, 20, 24);
    ctx.strokeRect(-10, -40, 20, 24);
    ctx.beginPath();
    ctx.arc(0, -47, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (e.slashTimer > 0 && !isStunned) {
    ctx.strokeStyle = "rgba(220, 38, 38, 0.88)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(10, -e.h * 0.48, 28, -1.2, 0.7);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(e.x, e.y - 9, e.w, 4);
  ctx.fillStyle = isStunned ? "#fde047" : (e.alerted ? "#dc2626" : "#64748b");
  ctx.fillRect(e.x, e.y - 9, e.w * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
}

/**
 * Renders a Book 001 `knifer` enemy with dash afterimages, wind-up/lunge tilt, and health bar.
 */
function drawKniferEnemy(e) {
  const isStunned = (e.stunTimer || 0) > 0;
  const isDashing = !isStunned && e.aiState === "DASH_STAB";
  const isWindup = !isStunned && e.aiState === "DASH_WINDUP";
  const rawKnifer = typeof getCleanKniferCanvas === "function"
    ? getCleanKniferCanvas()
    : (typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES?.knifer?.loaded
        ? unwrapStage001Drawable(EXTRA_SPRITES.knifer)
        : null);
  const cleanSrc = unwrapStage001Drawable(rawKnifer);
  const hasSprite = Boolean(cleanSrc);

  let drawW = e.w * 1.15;
  let drawH = Math.max(e.h, 54);
  if (hasSprite) {
    const sw = cleanSrc.naturalWidth || cleanSrc.width || 1;
    const sh = cleanSrc.naturalHeight || cleanSrc.height || 1;
    drawW = drawH * (sw / sh);
  }

  if (isDashing && hasSprite) {
    for (let t = 1; t <= 2; t++) {
      ctx.save();
      ctx.globalAlpha = 0.28 / t;
      ctx.translate(e.x + e.w / 2 - (e.facing || 1) * t * 11, e.y + e.h);
      ctx.scale(e.facing || 1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cleanSrc, -drawW * 0.48, -drawH, drawW, drawH);
      ctx.restore();
    }
  }

  ctx.save();
  const step = isStunned ? 0 : Math.floor((e.animTimer || 0) * (isDashing ? 20 : 11));
  const bobY = isStunned ? 2 : (isDashing || isWindup ? 0 : (step % 2 === 0 ? -2 : 0));
  ctx.translate(e.x + e.w / 2, e.y + e.h + bobY);
  ctx.scale(e.facing || 1, isStunned ? 0.92 : (isWindup ? 0.92 : 1.0));
  ctx.rotate(isDashing ? 0.16 : (isWindup ? -0.12 : 0));

  if (hasSprite) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cleanSrc, -drawW * 0.48, -drawH, drawW, drawH);
    if (e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(cleanSrc, -drawW * 0.48, -drawH, drawW, drawH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#334155";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -36, 18, 22);
    ctx.strokeRect(-9, -36, 18, 22);
  }
  ctx.restore();

  const barY = e.y + e.h - drawH - 7;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(e.x, barY, e.w, 4);
  ctx.fillStyle = isStunned ? "#fde047" : (isDashing ? "#facc15" : (e.alerted ? "#f97316" : "#64748b"));
  ctx.fillRect(e.x, barY, e.w * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
}

/**
 * Renders a Book 001 Axe Giant (or Book 001 Boss Titan with crown), cleave arc visual, and health bar.
 */
function drawAxeGiant(g) {
  ctx.save();
  const isStunned = (g.stunTimer || 0) > 0;
  const isCharging = !isStunned && g.aiState === "CHARGE_RUN";
  const isWinding = !isStunned && (g.aiState === "STAND_WINDUP" || g.aiState === "CHARGE_WINDUP");
  const isSwinging = !isStunned && (g.aiState === "STAND_STRIKE" || isCharging);
  const step = isStunned ? 0 : Math.floor((g.animTimer || 0) * (isCharging ? 15 : 9));

  const bobY = !isStunned && (g.aiState === "PATROL" || g.aiState === "WALK" || g.aiState === "CHASE" || isCharging)
    ? (step % 2 === 0 ? -4 : 0)
    : (isStunned ? 3 : 0);
  const tilt = isStunned
    ? -0.06
    : (isCharging ? 0.16 : (isWinding ? -0.16 : (g.aiState === "STAND_STRIKE" ? 0.14 : (step % 2 === 0 ? -0.04 : 0.04))));

  ctx.translate(g.x + g.w / 2, g.y + g.h + bobY);
  ctx.scale(g.facing || 1, isStunned ? 0.95 : 1);
  ctx.rotate(tilt);

  const giantSprite = typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES?.giant?.loaded
    ? unwrapStage001Drawable(EXTRA_SPRITES.giant)
    : null;

  if (giantSprite) {
    const drawW = g.w * 1.48;
    const drawH = g.h;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(giantSprite, -drawW * 0.40, -drawH, drawW, drawH);
    if (g.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(giantSprite, -drawW * 0.40, -drawH, drawW, drawH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;

    if (g.isBoss) {
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-14, -drawH - 6, 28, 6);
    }
  } else {
    ctx.fillStyle = g.hurtTimer > 0 ? "#ef4444" : (g.isBoss ? "#fde68a" : "#e2e8f0");
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.6;
    ctx.fillRect(-24, -76, 48, 44);
    ctx.strokeRect(-24, -76, 48, 44);
  }

  if (isSwinging) {
    const arcRadius = g.weaponLength || 68;
    ctx.strokeStyle = isCharging ? "rgba(245, 158, 11, 0.85)" : "rgba(220, 38, 38, 0.80)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(12, -g.h * 0.55, arcRadius * 0.82, -1.45, 0.55);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(g.x, g.y - 12, g.w, 6);
  ctx.fillStyle = isStunned ? "#fde047" : (g.isBoss ? "#f59e0b" : (g.alerted ? "#dc2626" : "#64748b"));
  ctx.fillRect(g.x + 1, g.y - 11, (g.w - 2) * Math.max(0, g.hp / Math.max(1, g.maxHp)), 4);
}

const stage001Renderer = {
  /**
   * Returns `true` when `scr` uses a dark dungeon background image rather than plain notebook paper.
   */
  isDarkDungeon(scr) {
    return Boolean(resolveStage001Bg(scr));
  },

  /**
   * Draws the Book 001 notebook spread, torchlit dungeon background, and header bar.
   */
  drawBack(scr) {
    captureStage001WorldTransform();
    ensureHeroSpawnValid001(scr);

    const customBg = resolveStage001Bg(scr);
    const isDark = Boolean(customBg);

    if (typeof drawNotebookPaperBase === "function") {
      drawNotebookPaperBase(scr, isDark, customBg, {
        alpha: 0.68,
        tintRgba: `rgba(251, 146, 60, ${0.04 + Math.sin((game.elapsedTime || 0) * 7.5) * 0.02})`
      });
    }

    const stageTitle = (typeof stageManager !== "undefined" && stageManager.data && stageManager.data.stageName)
      ? String(stageManager.data.stageName).toUpperCase()
      : "INK RUINS 遺跡洞窟";
    if (typeof drawNotebookHeaderOverlay === "function") {
      drawNotebookHeaderOverlay(isDark, stageTitle, "#facc15", {
        bossLabel: "BOSS CHAMBER 首領殿堂 ボス部屋",
        boxFill: "rgba(15, 23, 42, 0.55)",
        boxStroke: "rgba(250, 204, 21, 0.35)"
      });
    }
  },

  /**
   * Draws Book 001 platforms, walls, one-way ledges, and ladders.
   */
  drawLandscape(scr) {
    captureStage001WorldTransform();
    const isDark = Boolean(resolveStage001Bg(scr));
    if (typeof drawSharedSolidsAndLadders === "function") {
      drawSharedSolidsAndLadders(scr, { dark: isDark, snow: false });
    }
  },

  /**
   * Captures the active world transform during the foreground pass so post-world sight masks align 1:1.
   */
  drawFront() {
    captureStage001WorldTransform();
  },

  /**
   * Hook for any Book 001 exclusive items (defers shared items to `js/render.js`).
   */
  drawPickup() {
    return false;
  },

  /**
   * Draws Book 001 exclusive enemies (`blade`, `knifer`, `giant`) and defers shared enemies (`alien`).
   */
  drawEnemy(e) {
    if (!e) return false;
    let handled = false;
    if (e.kind === "blade") {
      drawBladeEnemy(e);
      handled = true;
    } else if (e.kind === "knifer") {
      drawKniferEnemy(e);
      handled = true;
    } else if (e.kind === "giant") {
      drawAxeGiant(e);
      handled = true;
    }

    if (handled && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
      drawEnemyStunStars(e);
    }
    return handled;
  }
};

window.STAGE_RENDERERS["001"] = stage001Renderer;
if (globalThis.UBBookRuntimes?.get?.("001")) {
  globalThis.UBBookRuntimes.get("001").renderer = stage001Renderer;
}
