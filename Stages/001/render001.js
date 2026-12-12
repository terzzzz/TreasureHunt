// Stages/001/render001.js // Book 01 Ink Ruins Renderer
"use strict";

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

function drawBladeEnemy(e) {
  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  const isStunned = (e.stunTimer || 0) > 0;
  const isPostHit = (e.postHitIdleTimer || 0) > 0;
  const isSlashing = (e.slashTimer || 0) > 0 && !isStunned;
  const stepWave = (isStunned || isPostHit) ? 0 : Math.sin((e.animTimer || 0) * (e.alerted ? 12 : 7.5));
  const bobY = isStunned ? 2 : (isPostHit ? Math.sin((game.elapsedTime || 0) * 5) * 0.8 : -Math.abs(stepWave) * 3.0);
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * 0.14 + (isSlashing ? 0.08 : 0);
  const sy = (isStunned ? 0.92 : (isPostHit ? 0.96 : 1.0)) - hitP * 0.12;
  const tilt = isStunned ? -0.08 : (isSlashing ? 0.16 : (isPostHit ? -0.04 : stepWave * 0.055 + (e.alerted ? 0.07 : 0)));

  if (e.alive) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.52, 4.0, 0.34);
  }

  ctx.save();
  ctx.translate(cx, footY + bobY);
  ctx.scale((e.facing || 1) * sx, sy);
  ctx.rotate(tilt);

  const bladeSprite = EXTRA_SPRITES?.blade?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.blade) : null;
  if (bladeSprite) {
    const drawW = e.w * 1.42;
    UBRender.drawSpriteWithFlash(ctx, bladeSprite, -drawW * 0.38, -e.h, drawW, e.h, e.hurtTimer);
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

  if (isSlashing) {
    const p = Math.max(0, Math.min(1, e.slashTimer / 0.24));
    ctx.save();
    ctx.lineCap = "round";
    // Outer crimson smear
    ctx.strokeStyle = `rgba(220, 38, 38, ${0.78 * p})`;
    ctx.lineWidth = 7.5 * p + 2;
    ctx.beginPath();
    ctx.arc(9, -e.h * 0.48, 29, -1.35 + (1 - p) * 0.45, 0.78);
    ctx.stroke();
    // Mid steel glint
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.88 * p})`;
    ctx.lineWidth = 3.2 * p + 1;
    ctx.beginPath();
    ctx.arc(10, -e.h * 0.48, 28, -1.25 + (1 - p) * 0.5, 0.75);
    ctx.stroke();
    // Hot razor edge
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * p})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(11, -e.h * 0.48, 29.5, -0.9 + (1 - p) * 0.5, 0.72);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  if (e.alive) {
    UBRender.drawHpBar(ctx, cx, e.y - 9, e.w, e.hp, e.maxHp,
      isStunned ? "#fde047" : (e.alerted ? "#dc2626" : "#64748b"));
  }
}

function drawKniferEnemy(e) {
  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  const isStunned = (e.stunTimer || 0) > 0;
  const isPostHit = (e.postHitIdleTimer || 0) > 0;
  const isDashing = !isStunned && !isPostHit && e.aiState === "DASH_STAB";
  const isWindup = !isStunned && !isPostHit && e.aiState === "DASH_WINDUP";
  const rawKnifer = typeof getCleanKniferCanvas === "function"
    ? getCleanKniferCanvas()
    : (EXTRA_SPRITES?.knifer?.loaded ? EXTRA_SPRITES.knifer : null);
  const cleanSrc = UBRender.unwrapDrawable(rawKnifer);

  const drawH = Math.max(e.h, 54);
  const drawW = cleanSrc
    ? drawH * ((cleanSrc.naturalWidth || cleanSrc.width || 1) / (cleanSrc.naturalHeight || cleanSrc.height || 1))
    : e.w * 1.15;

  if (e.alive) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.52, 3.8, isDashing ? 0.24 : 0.34);
  }

  if (isDashing && cleanSrc) {
    for (let t = 1; t <= 3; t++) {
      ctx.save();
      ctx.globalAlpha = 0.32 / t;
      ctx.translate(cx - (e.facing || 1) * t * 10, footY);
      ctx.scale((e.facing || 1) * 1.05, 0.96);
      ctx.rotate(0.18);
      ctx.imageSmoothingEnabled = false;
      ctx.filter = "hue-rotate(170deg) brightness(1.25)";
      ctx.drawImage(cleanSrc, -drawW * 0.48, -drawH, drawW, drawH);
      ctx.filter = "none";
      ctx.restore();
    }
  }

  ctx.save();
  const stepWave = (isStunned || isPostHit) ? 0 : Math.sin((e.animTimer || 0) * (isDashing ? 18 : 9));
  const bobY = isStunned ? 2 : (isDashing || isWindup || isPostHit ? 0 : -Math.abs(stepWave) * 2.4);
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = (isWindup ? 1.12 : (isDashing ? 1.08 : 1.0)) + hitP * 0.14;
  const sy = (isStunned ? 0.92 : (isWindup ? 0.85 : (isDashing ? 0.94 : 1.0))) - hitP * 0.12;
  ctx.translate(cx, footY + bobY);
  ctx.scale((e.facing || 1) * sx, sy);
  ctx.rotate(isDashing ? 0.20 : (isWindup ? -0.16 : stepWave * 0.04));

  if (cleanSrc) {
    UBRender.drawSpriteWithFlash(ctx, cleanSrc, -drawW * 0.48, -drawH, drawW, drawH, e.hurtTimer);
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#334155";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -36, 18, 22);
    ctx.strokeRect(-9, -36, 18, 22);
  }

  if (isDashing) {
    // Sharp dagger lunge streak
    ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(4, -drawH * 0.46);
    ctx.lineTo(28, -drawH * 0.46);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(10, -drawH * 0.46);
    ctx.lineTo(31, -drawH * 0.46);
    ctx.stroke();
  }
  ctx.restore();

  if (e.alive && isWindup) {
    const windP = 1 - Math.max(0, Math.min(1, (e.aiTimer || 0) / Math.max(0.1, e.dashWindup || 0.26)));
    UBRender.drawTelegraphGlint(ctx, cx + (e.facing || 1) * 12, footY - drawH * 0.52, "#fb923c", windP, 11);
  }

  if (e.alive) {
    UBRender.drawHpBar(ctx, cx, footY - drawH - 7, e.w, e.hp, e.maxHp,
      isStunned ? "#fde047" : (isDashing ? "#facc15" : (e.alerted ? "#f97316" : "#64748b")));
  }
}

function drawAxeGiant(g) {
  const cx = g.x + g.w * 0.5;
  const footY = g.y + g.h;
  const isStunned = (g.stunTimer || 0) > 0;
  const isPostHit = (g.postHitIdleTimer || 0) > 0;
  const isCharging = !isStunned && !isPostHit && g.aiState === "CHARGE_RUN";
  const isWinding = !isStunned && !isPostHit && (g.aiState === "STAND_WINDUP" || g.aiState === "CHARGE_WINDUP");
  const isSwinging = !isStunned && !isPostHit && (g.aiState === "STAND_STRIKE" || isCharging);
  const stepWave = (isStunned || isPostHit) ? 0 : Math.sin((g.animTimer || 0) * (isCharging ? 13 : 7.5));

  const moving = !isStunned && !isPostHit && (g.aiState === "PATROL" || g.aiState === "WALK" || g.aiState === "CHASE" || isCharging);
  const bobY = moving ? -Math.abs(stepWave) * 4.5 : (isStunned ? 3 : 0);
  const tilt = isStunned
    ? -0.07
    : (isPostHit ? -0.03 : (isCharging ? 0.17 : (isWinding ? -0.18 : (g.aiState === "STAND_STRIKE" ? 0.16 : stepWave * 0.045))));
  const hitP = (g.hitSquashTimer || 0) > 0 ? (g.hitSquashTimer / 0.14) : 0;
  const sx = (isWinding ? 1.07 : 1.0) + hitP * 0.10;
  const sy = (isStunned ? 0.94 : (isWinding ? 0.94 : 1.0)) - hitP * 0.09;

  if (g.alive) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, g.w * 0.62, g.isBoss ? 7.5 : 5.5, 0.36);
  }

  ctx.save();
  ctx.translate(cx, footY + bobY);
  ctx.scale((g.facing || 1) * sx, sy);
  ctx.rotate(tilt);

  const giantSprite = EXTRA_SPRITES?.giant?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.giant) : null;
  if (giantSprite) {
    const drawW = g.w * 1.48;
    UBRender.drawSpriteWithFlash(ctx, giantSprite, -drawW * 0.40, -g.h, drawW, g.h, g.hurtTimer);
    if (g.isBoss) {
      const shimmer = 0.7 + 0.3 * Math.sin((game.elapsedTime || 0) * 6);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-14, -g.h - 6, 28, 6);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.65 * shimmer})`;
      ctx.fillRect(-8, -g.h - 5, 6, 2);
    }
  } else {
    ctx.fillStyle = g.hurtTimer > 0 ? "#ef4444" : (g.isBoss ? "#fde68a" : "#e2e8f0");
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.6;
    ctx.fillRect(-24, -76, 48, 44);
    ctx.strokeRect(-24, -76, 48, 44);
  }

  if (isSwinging) {
    const r = (g.weaponLength || 68) * 0.84;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = isCharging ? "rgba(245, 158, 11, 0.72)" : "rgba(220, 38, 38, 0.72)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(12, -g.h * 0.55, r, -1.5, 0.62);
    ctx.stroke();

    ctx.strokeStyle = isCharging ? "rgba(254, 240, 138, 0.9)" : "rgba(254, 202, 202, 0.9)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(13, -g.h * 0.55, r + 1, -1.35, 0.60);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  if (g.alive && isWinding) {
    const maxW = g.aiState === "CHARGE_WINDUP" ? 0.40 : 0.34;
    const windP = 1 - Math.max(0, Math.min(1, (g.aiTimer || 0) / maxW));
    UBRender.drawTelegraphGlint(
      ctx,
      cx - (g.facing || 1) * (g.w * 0.25),
      g.y + g.h * 0.14,
      g.aiState === "CHARGE_WINDUP" ? "#f59e0b" : "#ef4444",
      windP,
      g.isBoss ? 16 : 12
    );
  }

  if (g.alive) {
    UBRender.drawHpBar(ctx, cx, g.y - 11, g.w - 2, g.hp, g.maxHp,
      isStunned ? "#fde047" : (g.isBoss ? "#f59e0b" : (g.alerted ? "#dc2626" : "#64748b")),
      { h: 4, border: true });
  }
}

const stage001Renderer = {
  isDarkDungeon: (scr) => Boolean(resolveStage001Bg(scr)),

  drawBack(scr) {
    UBRender.captureTransform();
    UBRender.ensureHeroSpawnValid(scr);

    const customBg = resolveStage001Bg(scr);
    const isDark = Boolean(customBg);

    drawNotebookPaperBase(scr, isDark, customBg, {
      alpha: 0.68,
      tintRgba: `rgba(251, 146, 60, ${0.04 + Math.sin((game.elapsedTime || 0) * 7.5) * 0.02})`
    });

    const stageTitle = (typeof stageManager !== "undefined" && stageManager.data?.stageName)
      ? String(stageManager.data.stageName).toUpperCase()
      : "INK RUINS 遺跡洞窟";
    drawNotebookHeaderOverlay(isDark, stageTitle, "#facc15", {
      bossLabel: "BOSS CHAMBER 首領殿堂 ボス部屋",
      boxFill: "rgba(15, 23, 42, 0.55)",
      boxStroke: "rgba(250, 204, 21, 0.35)"
    });
  },

  drawLandscape(scr) {
    UBRender.captureTransform();
    drawSharedSolidsAndLadders(scr, { dark: Boolean(resolveStage001Bg(scr)) });
  },

  drawFront() {
    UBRender.captureTransform();
  },

  drawPickup() {
    return false;
  },

  drawEnemy(e) {
    if (!e) return false;
    let handled = false;
    if (e.kind === "blade") { drawBladeEnemy(e); handled = true; }
    else if (e.kind === "knifer") { drawKniferEnemy(e); handled = true; }
    else if (e.kind === "giant") { drawAxeGiant(e); handled = true; }

    if (handled && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
      drawEnemyStunStars(e);
    }
    return handled;
  }
};

UBRender.registerRenderer("001", stage001Renderer);
