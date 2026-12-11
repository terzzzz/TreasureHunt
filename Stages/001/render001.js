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
  ctx.save();
  const isStunned = (e.stunTimer || 0) > 0;
  const step = isStunned ? 0 : Math.floor((e.animTimer || 0) * (e.alerted ? 16 : 10));
  const bobY = isStunned ? 2 : (step % 2 === 0 ? -2.5 : 0);
  ctx.translate(e.x + e.w / 2, e.y + e.h + bobY);
  ctx.scale(e.facing || 1, isStunned ? 0.94 : 1);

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

  if (e.slashTimer > 0 && !isStunned) {
    ctx.strokeStyle = "rgba(220, 38, 38, 0.88)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(10, -e.h * 0.48, 28, -1.2, 0.7);
    ctx.stroke();
  }
  ctx.restore();

  UBRender.drawHpBar(ctx, e.x + e.w * 0.5, e.y - 9, e.w, e.hp, e.maxHp,
    isStunned ? "#fde047" : (e.alerted ? "#dc2626" : "#64748b"));
}

function drawKniferEnemy(e) {
  const isStunned = (e.stunTimer || 0) > 0;
  const isDashing = !isStunned && e.aiState === "DASH_STAB";
  const isWindup = !isStunned && e.aiState === "DASH_WINDUP";
  const rawKnifer = typeof getCleanKniferCanvas === "function"
    ? getCleanKniferCanvas()
    : (EXTRA_SPRITES?.knifer?.loaded ? EXTRA_SPRITES.knifer : null);
  const cleanSrc = UBRender.unwrapDrawable(rawKnifer);

  const drawH = Math.max(e.h, 54);
  const drawW = cleanSrc
    ? drawH * ((cleanSrc.naturalWidth || cleanSrc.width || 1) / (cleanSrc.naturalHeight || cleanSrc.height || 1))
    : e.w * 1.15;

  if (isDashing && cleanSrc) {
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
  ctx.scale(e.facing || 1, (isStunned || isWindup) ? 0.92 : 1.0);
  ctx.rotate(isDashing ? 0.16 : (isWindup ? -0.12 : 0));

  if (cleanSrc) {
    UBRender.drawSpriteWithFlash(ctx, cleanSrc, -drawW * 0.48, -drawH, drawW, drawH, e.hurtTimer);
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#334155";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.fillRect(-9, -36, 18, 22);
    ctx.strokeRect(-9, -36, 18, 22);
  }
  ctx.restore();

  UBRender.drawHpBar(ctx, e.x + e.w * 0.5, e.y + e.h - drawH - 7, e.w, e.hp, e.maxHp,
    isStunned ? "#fde047" : (isDashing ? "#facc15" : (e.alerted ? "#f97316" : "#64748b")));
}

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

  const giantSprite = EXTRA_SPRITES?.giant?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.giant) : null;
  if (giantSprite) {
    const drawW = g.w * 1.48;
    UBRender.drawSpriteWithFlash(ctx, giantSprite, -drawW * 0.40, -g.h, drawW, g.h, g.hurtTimer);
    if (g.isBoss) {
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-14, -g.h - 6, 28, 6);
    }
  } else {
    ctx.fillStyle = g.hurtTimer > 0 ? "#ef4444" : (g.isBoss ? "#fde68a" : "#e2e8f0");
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.6;
    ctx.fillRect(-24, -76, 48, 44);
    ctx.strokeRect(-24, -76, 48, 44);
  }

  if (isSwinging) {
    ctx.strokeStyle = isCharging ? "rgba(245, 158, 11, 0.85)" : "rgba(220, 38, 38, 0.80)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(12, -g.h * 0.55, (g.weaponLength || 68) * 0.82, -1.45, 0.55);
    ctx.stroke();
  }
  ctx.restore();

  UBRender.drawHpBar(ctx, g.x + g.w * 0.5, g.y - 11, g.w - 2, g.hp, g.maxHp,
    isStunned ? "#fde047" : (g.isBoss ? "#f59e0b" : (g.alerted ? "#dc2626" : "#64748b")),
    { h: 4, border: true });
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
