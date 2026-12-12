// Stages/003/render003.js // Book 03 Sand Crypt Pure Canvas Renderer
"use strict";

function getAssets003() {
  return (typeof window !== "undefined" && window.STAGE003_ASSETS) ? window.STAGE003_ASSETS : null;
}

// ============================================================================
// BOOK 003 CUSTOM PICKUPS (Coins & Vault Relics)
// ============================================================================

function drawStage003CoinsPickup(p, bob) {
  const sprite = getAssets003()?.getCoins();
  if (!sprite) return false;
  return UBRender.drawGlowingPickup(ctx, sprite, p, bob, {
    fitWidth: Math.max(Math.round(p.w * 1.75), 44),
    bobScale: 0.65,
    pulseSpeed: 6.0,
    auraScale: 0.64,
    auraCenterY: 0.55,
    auraStops: [
      [0.0, "rgba(251, 191, 36, 0.44)"],
      [0.6, "rgba(52, 211, 153, 0.19)"],
      [1.0, "rgba(217, 119, 6, 0)"]
    ],
    sparkles: [
      { rx: 0.36, ry: 0.32, speed: 3.1, offset: 0.0 },
      { rx: 0.68, ry: 0.44, speed: 2.8, offset: 2.1 }
    ]
  });
}

function drawStage003TreasurePickup(p, bob) {
  const sprites = getAssets003()?.getTreasureSprites();
  if (!sprites || !sprites.length) return false;
  const sprite = sprites[(p.treasureVariant ?? 0) % sprites.length];
  if (!sprite) return false;

  return UBRender.drawGlowingPickup(ctx, sprite, p, bob, {
    fitHeight: Math.max(p.h || 38, 42),
    bobScale: 0.40,
    pulseSpeed: 5.2,
    auraScale: 0.72,
    auraCenterY: 0.50,
    phaseSeed: p.x * 0.017
  });
}

// ============================================================================
// BOOK 003 ENEMIES (Snake, Scorpion, Dartman, Sand Worm Boss) & PROJECTILES
// ============================================================================

function getSnakeFrameIndex003(e, now) {
  if (e.state === "COILED" || e.state === "POST_HIT_IDLE") return 0;
  if (e.state === "ALERT") return 1;
  const cycle = [2, 3, 4, 3];
  return cycle[Math.floor(((e.animTimer || 0) > 0 ? e.animTimer : now) * 9) % cycle.length];
}

function drawSnakeEnemy003(e) {
  getAssets003()?.applyEnemyHpBoost(e);
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const frames = getAssets003()?.getSnakeFrames();
  const frameIdx = getSnakeFrameIndex003(e, now);
  const frame = frames?.[frameIdx] || null;
  const facing = e.facing === -1 ? -1 : 1;
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;

  if (e.alive) {
    UBRender.drawGroundShadow(ctx, e.x + e.w * 0.5, e.y + e.h + 1, e.w * 0.44, 3.2, 0.30);
  }

  ctx.save();
  ctx.translate(e.x + (facing === 1 ? e.w - 38 : 38), e.y + e.h);
  ctx.scale(facing * (1 + hitP * 0.10), 1 - hitP * 0.14);

  if (frame) {
    const targetH = frameIdx === 0 ? 25 : (frameIdx === 1 ? 26 : 21);
    const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    UBRender.drawSpriteWithFlash(ctx, frame, Math.round(38 - drawW), -targetH + 1, drawW, targetH, e.hurtTimer);
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#1e1b18";
    ctx.fillRect(-34, -14, 70, 14);
    ctx.fillStyle = "#facc15";
    for (let sx = -28; sx <= 24; sx += 14) ctx.fillRect(sx, -13, 6, 12);
  }
  ctx.restore();

  if (e.alive && e.state === "ALERT") {
    const ap = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.26));
    UBRender.drawTelegraphGlint(ctx, facing === 1 ? e.x + e.w - 8 : e.x + 8, e.y + 4, "#4ade80", ap, 9);
  }

  if (e.alive && (e.hp < e.maxHp || e.state !== "COILED")) {
    UBRender.drawHpBar(ctx, e.x + e.w * 0.5, e.y - 10, 46, e.hp, e.maxHp, (e.stunTimer || 0) > 0 ? "#fde047" : "#22c55e");
  }
  if (e.alive && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  return true;
}

function drawScorpionEnemy003(e) {
  getAssets003()?.applyEnemyHpBoost(e);
  const slices = getAssets003()?.getScorpionSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  let deadAlpha = 1.0;
  if (isDead) {
    if (!Number.isFinite(e._deathStartTime003)) e._deathStartTime003 = now;
    const deadElapsed = Math.max(0, now - e._deathStartTime003);
    if (deadElapsed >= 1.0) { e.deadTimer = 0; return true; }
    e.deadTimer = Math.max(e.deadTimer || 0, 1.0 - deadElapsed);
    if (deadElapsed > 0.78) deadAlpha = Math.max(0, (1.0 - deadElapsed) / 0.22);
  }

  const facing = e.facing === -1 ? -1 : 1;
  const st = e.state || "PATROL";
  let activeAttackPhase = null;
  if (!isDead) {
    if (st === "STRIKE_READY") activeAttackPhase = 0;
    else if (st === "STRIKE_WINDUP" || st === "WINDUP" || st === "CHARGE") activeAttackPhase = 1;
    else if (st === "STRIKE_THRUST" || st === "STRIKE") activeAttackPhase = 2;
    else if (st === "STRIKE_RECOVER" || st === "RECOVER") activeAttackPhase = 3;
    else if (st === "ATTACK" || (e.attackTimer || 0) > 0 || (e.strikeTimer || 0) > 0) {
      if (!Number.isFinite(e._attackStartTime003)) e._attackStartTime003 = now;
      const tAtk = now - e._attackStartTime003;
      activeAttackPhase = tAtk < 0.14 ? 0 : (tAtk < 0.44 ? 1 : (tAtk < 0.74 ? 2 : 3));
    } else {
      e._attackStartTime003 = NaN;
    }
  }

  const dx = Math.abs(e.x - (Number.isFinite(e._lastX003) ? e._lastX003 : e.x));
  e._lastX003 = e.x;
  const isMoving = !isDead && activeAttackPhase === null && (dx > 0.05 || Math.abs(e.vx || 0) > 1 || st === "PATROL" || st === "CHASE" || st === "WALK");
  if (!Number.isFinite(e._walkClock003)) e._walkClock003 = 0;
  const dtFrame = Number.isFinite(e._lastRenderTime003) ? Math.max(0, Math.min(0.1, now - e._lastRenderTime003)) : 0.016;
  e._lastRenderTime003 = now;
  if (isMoving) e._walkClock003 += dtFrame * 9.5 + dx * 0.18;

  let frame = null, targetH = 38;
  if (slices) {
    if (isDead) { frame = slices.dead; targetH = 31; }
    else if (activeAttackPhase !== null) { frame = slices.strike[activeAttackPhase]; targetH = [34, 38, 29, 37][activeAttackPhase]; }
    else { frame = isMoving ? slices.walk[Math.floor(e._walkClock003) % slices.walk.length] : slices.walk[0]; }
  }

  const scorpHitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  UBRender.drawGroundShadow(ctx, e.x + e.w * 0.5, e.y + e.h + 1, e.w * 0.48, 3.6, 0.30 * deadAlpha);

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(e.x + e.w * 0.5, e.y + e.h);
  ctx.scale(facing * (1 + scorpHitP * 0.12), 1 - scorpHitP * 0.12);

  if (frame) {
    const drawnW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const drawX = Math.round(-drawnW * (Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5));
    const drawY = -targetH + 1;
    UBRender.drawSpriteWithFlash(ctx, frame, drawX, drawY, drawnW, targetH, isDead ? 0 : e.hurtTimer);

    if (!isDead && (activeAttackPhase === 1 || activeAttackPhase === 2)) {
      const isThrust = activeAttackPhase === 2;
      const tipX = isThrust ? (drawX + drawnW - 6) : (drawX + Math.round(drawnW * 0.16));
      const tipY = isThrust ? (drawY + Math.round(targetH * 0.44)) : (drawY + 7);
      const pulse = 0.75 + 0.25 * Math.sin(now * 28);
      const r = isThrust ? 13 : 9;
      const aura = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, r);
      aura.addColorStop(0.0, `rgba(134, 239, 172, ${0.88 * pulse})`);
      aura.addColorStop(0.5, `rgba(34, 197, 94, ${0.50 * pulse})`);
      aura.addColorStop(1.0, "rgba(22, 163, 74, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(tipX, tipY, r, 0, Math.PI * 2);
      ctx.fill();
      if (!isThrust) {
        UBRender.drawTelegraphGlint(ctx, tipX, tipY, "#4ade80", 0.5 + 0.4 * Math.sin(now * 22), 10);
      }
    }
  } else {
    ctx.fillStyle = isDead ? "#374151" : (e.hurtTimer > 0 ? "#ef4444" : "#18181b");
    ctx.fillRect(-26, -24, 52, 24);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-18, -22, 36, 4);
  }
  ctx.restore();

  if (!isDead && (e.hp < e.maxHp || e.state !== "PATROL")) {
    UBRender.drawHpBar(ctx, e.x + e.w * 0.5, e.y - 10, 48, e.hp, e.maxHp,
      (e.stunTimer || 0) > 0 ? "#fde047" : (activeAttackPhase !== null ? "#4ade80" : "#f59e0b"));
  }
  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  e._drawnTime003 = now;
  return true;
}

function drawDartmanEnemy003(e) {
  getAssets003()?.applyEnemyHpBoost(e);
  const slices = getAssets003()?.getDartmanSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  let deadStage = 0, deadAlpha = 1.0;
  if (isDead) {
    if (!Number.isFinite(e._deathStartTime003)) e._deathStartTime003 = now;
    const deadElapsed = Math.max(0, now - e._deathStartTime003);
    if (deadElapsed >= 1.25) { e.deadTimer = 0; return true; }
    e.deadTimer = Math.max(e.deadTimer || 0, 1.25 - deadElapsed);
    deadStage = deadElapsed < 0.22 ? 0 : (deadElapsed < 0.44 ? 1 : 2);
    if (deadElapsed > 0.98) deadAlpha = Math.max(0, (1.25 - deadElapsed) / 0.27);
  }

  const facing = e.facing === -1 ? -1 : 1;
  const st = e.state || "PATROL";
  let shootPhase = null;
  if (!isDead) {
    if (st === "DART_DRAW" || st === "DRAW") shootPhase = 0;
    else if (st === "DART_AIM" || st === "AIM" || st === "WINDUP" || st === "CHARGE") shootPhase = 1;
    else if (st === "DART_FIRE" || st === "FIRE" || st === "SHOOT" || st === "ATTACK" || (e.shootTimer || 0) > 0 || (e.attackTimer || 0) > 0) {
      if (!Number.isFinite(e._shootStartTime003)) e._shootStartTime003 = now;
      const tShoot = now - e._shootStartTime003;
      shootPhase = tShoot < 0.16 ? 0 : (tShoot < 0.46 ? 1 : 2);
    } else {
      e._shootStartTime003 = NaN;
    }
  }

  const dx = Math.abs(e.x - (Number.isFinite(e._lastX003) ? e._lastX003 : e.x));
  e._lastX003 = e.x;
  const isMoving = !isDead && shootPhase === null && (dx > 0.05 || Math.abs(e.vx || 0) > 1 || st === "PATROL" || st === "CHASE" || st === "WALK");
  if (!Number.isFinite(e._walkClock003)) e._walkClock003 = 0;
  const dtFrame = Number.isFinite(e._lastRenderTime003) ? Math.max(0, Math.min(0.1, now - e._lastRenderTime003)) : 0.016;
  e._lastRenderTime003 = now;
  if (isMoving) e._walkClock003 += dtFrame * 8.5 + dx * 0.16;

  let frame = null, targetH = 58;
  if (slices) {
    if (isDead) { frame = slices.dead[deadStage]; targetH = deadStage === 0 ? 56 : (deadStage === 1 ? 43 : 27); }
    else if (shootPhase !== null) { frame = slices.shoot[shootPhase]; targetH = 57; }
    else { frame = isMoving ? slices.walk[Math.floor(e._walkClock003) % slices.walk.length] : slices.walk[0]; }
  }

  const dartHitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  UBRender.drawGroundShadow(ctx, e.x + e.w * 0.5, e.y + e.h + 1, e.w * 0.52, 3.8, 0.30 * deadAlpha);

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(e.x + e.w * 0.5, e.y + e.h);
  ctx.scale(facing * (1 + dartHitP * 0.12), 1 - dartHitP * 0.11);

  if (frame) {
    const drawnW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const drawX = Math.round(-drawnW * (Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5));
    const drawY = -targetH + 1;
    UBRender.drawSpriteWithFlash(ctx, frame, drawX, drawY, drawnW, targetH, isDead ? 0 : e.hurtTimer);

    if (!isDead && (shootPhase === 1 || shootPhase === 2)) {
      const muzzleX = drawX + drawnW - (shootPhase === 2 ? 9 : 2);
      const muzzleY = drawY + Math.round(targetH * 0.24);
      const pulse = 0.75 + 0.25 * Math.sin(now * 28);
      const r = shootPhase === 2 ? 10 : 6;
      const aura = ctx.createRadialGradient(muzzleX, muzzleY, 1, muzzleX, muzzleY, r);
      aura.addColorStop(0.0, `rgba(134, 239, 172, ${0.85 * pulse})`);
      aura.addColorStop(0.55, `rgba(34, 197, 94, ${0.42 * pulse})`);
      aura.addColorStop(1.0, "rgba(22, 163, 74, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(muzzleX, muzzleY, r, 0, Math.PI * 2);
      ctx.fill();
      if (shootPhase === 1) {
        UBRender.drawTelegraphGlint(ctx, muzzleX, muzzleY, "#86efac", 0.5 + 0.4 * Math.sin(now * 24), 9);
      }
    }
  } else {
    ctx.fillStyle = isDead ? "#57534e" : (e.hurtTimer > 0 ? "#ef4444" : "#a88b6c");
    ctx.fillRect(-14, -52, 28, 52);
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(-12, -48, 24, 5);
  }
  ctx.restore();

  if (!isDead && (e.hp < e.maxHp || e.state !== "PATROL")) {
    UBRender.drawHpBar(ctx, e.x + e.w * 0.5, e.y - 12, 48, e.hp, e.maxHp,
      (e.stunTimer || 0) > 0 ? "#fde047" : (shootPhase !== null ? "#4ade80" : "#f59e0b"));
  }
  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  e._drawnTime003 = now;
  return true;
}

function drawPoisonDartProjectile003(proj) {
  if (!proj) return false;
  const kind = proj.kind || proj.type || "";
  if (kind && kind !== "dart" && kind !== "poison_dart" && proj.owner !== "dartman") return false;

  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const dartSprite = getAssets003()?.getDart();
  const cx = proj.x + (proj.w || 18) * 0.5;
  const cy = proj.y + (proj.h || 6) * 0.5;
  const vx = Number.isFinite(proj.vx) ? proj.vx : (proj.facing === -1 ? -320 : 320);
  const vy = Number.isFinite(proj.vy) ? proj.vy : 0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(vy, vx));

  const trailGrad = ctx.createLinearGradient(-26, 0, 8, 0);
  trailGrad.addColorStop(0.0, "rgba(34, 197, 94, 0)");
  trailGrad.addColorStop(0.65, "rgba(74, 222, 128, 0.34)");
  trailGrad.addColorStop(1.0, "rgba(187, 247, 208, 0.72)");
  ctx.fillStyle = trailGrad;
  ctx.beginPath();
  ctx.moveTo(-26, -3.5); ctx.lineTo(8, -1.2); ctx.lineTo(8, 1.2); ctx.lineTo(-26, 3.5);
  ctx.closePath();
  ctx.fill();

  if (dartSprite) {
    const drawW = 24;
    const drawH = Math.max(7, Math.round(drawW * (dartSprite.height / Math.max(1, dartSprite.width))));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(dartSprite, Math.round(-drawW * 0.5), Math.round(-drawH * 0.5), drawW, drawH);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = "#14532d";
    ctx.fillRect(-10, -1, 18, 2);
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.moveTo(-11, -3); ctx.lineTo(-4, -1); ctx.lineTo(-4, 1); ctx.lineTo(-11, 3);
    ctx.closePath();
    ctx.fill();
  }

  const pulse = 0.7 + 0.3 * Math.sin(now * 32);
  const tipGlow = ctx.createRadialGradient(10, 0, 0.5, 10, 0, 6);
  tipGlow.addColorStop(0.0, `rgba(187, 247, 208, ${0.9 * pulse})`);
  tipGlow.addColorStop(1.0, "rgba(34, 197, 94, 0)");
  ctx.fillStyle = tipGlow;
  ctx.beginPath();
  ctx.arc(10, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  proj._drawnTime003 = now;
  return true;
}

function drawProceduralSandWorm003(e, now, isDead, shootPhase, deadStage) {
  const animT = (e.animTimer || 0) > 0 ? e.animTimer : now * 7.5;
  const collapseRatio = isDead ? [0.92, 0.72, 0.50, 0.34][deadStage] : 1.0;
  const isHurt = !isDead && (e.hurtTimer || 0) > 0;

  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const segX = -114 + i * 31;
    const waveOffset = isDead
      ? Math.sin(i * 1.4 + deadStage * 1.8) * (8 - deadStage * 2)
      : Math.sin(animT * 1.1 - i * 0.85) * (5.5 * (1 - t * 0.35));
    const baseRx = 22 + Math.sin(t * Math.PI * 0.82) * 18;
    const baseRy = (26 + Math.sin(t * Math.PI * 0.82) * 26) * collapseRatio;
    const segY = -baseRy + 2 + waveOffset * 0.45;

    const segGrad = ctx.createLinearGradient(segX, segY - baseRy, segX, segY + baseRy);
    if (isHurt) { segGrad.addColorStop(0, "#fca5a5"); segGrad.addColorStop(1, "#7f1d1d"); }
    else if (isDead) { segGrad.addColorStop(0, "#78716c"); segGrad.addColorStop(1, "#292524"); }
    else { segGrad.addColorStop(0, "#f59e0b"); segGrad.addColorStop(0.45, "#b45309"); segGrad.addColorStop(1, "#451a03"); }
    ctx.fillStyle = segGrad;
    ctx.beginPath();
    ctx.ellipse(segX, segY, baseRx, Math.max(8, baseRy), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1c0a00";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  const headX = 86 + (shootPhase === 0 ? -10 : (shootPhase === 1 ? 8 : (shootPhase === 2 ? -4 : 0)));
  const headRy = 52 * collapseRatio;
  const headY = -headRy + 1;
  ctx.fillStyle = isHurt ? "#ef4444" : (isDead ? "#57534e" : "#92400e");
  ctx.beginPath();
  ctx.ellipse(headX, headY, 36, Math.max(12, headRy), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1c0a00";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const jawOpen = isDead ? 0.45 : (shootPhase === 0 ? 1.18 : (shootPhase === 1 ? 1.32 : 0.78));
  ctx.fillStyle = isDead ? "#1c1917" : "#2e0814";
  ctx.beginPath();
  ctx.ellipse(headX + 18, headY, 16 * Math.max(0.65, jawOpen * 0.85), Math.max(8, 25 * collapseRatio * jawOpen), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSandWormBoss003(e) {
  const slices = getAssets003()?.getSandWormSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";

  let deadStage = 0, deadAlpha = 1.0;
  if (isDead) {
    const deathT = Number.isFinite(e.deathTimer) ? e.deathTimer : 0;
    deadStage = deathT < 0.45 ? 0 : (deathT < 0.90 ? 1 : (deathT < 1.35 ? 2 : 3));
    if (e.state === "DEAD" || deathT >= 1.8) {
      if (!Number.isFinite(e._deadFadeStart003)) e._deadFadeStart003 = now;
      const fadeElapsed = Math.max(0, now - e._deadFadeStart003);
      if (fadeElapsed >= 0.45) return true;
      deadAlpha = Math.max(0, 1 - fadeElapsed / 0.45);
    }
  }

  let shootPhase = null;
  if (!isDead && e.state === "SHOOT") {
    const tShoot = Math.max(0, e.shootTimer || 0);
    shootPhase = tShoot < 0.22 ? 0 : (tShoot < 0.44 ? 1 : (tShoot < 0.66 ? 2 : 3));
  }

  const centerX = e.x + e.w * 0.5;
  const wormHitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  UBRender.drawGroundShadow(ctx, centerX, e.y + e.h + 1, e.w * 0.48, 8.5, 0.36 * deadAlpha);

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(centerX, e.y + e.h);
  ctx.scale((e.facing === -1 ? -1 : 1) * (1 + wormHitP * 0.05), 1 - wormHitP * 0.06);

  if (slices) {
    const frame = isDead
      ? slices.dead[deadStage]
      : (shootPhase !== null ? slices.shoot[shootPhase] : slices.walk[Math.floor(e.animTimer || 0) % slices.walk.length]);
    const targetH = isDead ? [118, 98, 74, 52][deadStage] : (shootPhase === 1 ? 120 : 116);
    const drawnW = Math.max(216, Math.round(targetH * (frame.width / Math.max(1, frame.height))));
    const drawX = Math.round(-drawnW * (Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5));
    UBRender.drawSpriteWithFlash(ctx, frame, drawX, -targetH + 2, drawnW, targetH, isDead ? 0 : e.hurtTimer);
  } else {
    drawProceduralSandWorm003(e, now, isDead, shootPhase, deadStage);
  }

  // Venom plasma charge glow inside mouth during SHOOT anticipation
  if (!isDead && (shootPhase === 0 || shootPhase === 1)) {
    const mx = e.w * 0.40;
    const my = -e.h * 0.52;
    const chargeR = shootPhase === 0 ? 16 : 24;
    const pulse = 0.75 + 0.25 * Math.sin(now * 26);
    const glow = ctx.createRadialGradient(mx, my, 2, mx, my, chargeR);
    glow.addColorStop(0.0, `rgba(220, 252, 231, ${0.95 * pulse})`);
    glow.addColorStop(0.45, `rgba(74, 222, 128, ${0.65 * pulse})`);
    glow.addColorStop(1.0, "rgba(22, 163, 74, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, chargeR, 0, Math.PI * 2);
    ctx.fill();
    UBRender.drawTelegraphGlint(ctx, mx, my, "#4ade80", shootPhase === 0 ? 0.45 : 0.85, 14);
  }
  ctx.restore();

  if (!isDead) {
    UBRender.drawHpBar(ctx, centerX, e.y - 22, 168, e.hp, e.maxHp,
      (e.stunTimer || 0) > 0 ? "#fde047" : (shootPhase !== null ? "#4ade80" : "#ef4444"),
      { h: 7, border: true, label: e.name || "SAND WORM 沙蟲巨獸" });
    if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  }
  e._drawnTime003 = now;
  return true;
}

function drawWormMucusBall003(b) {
  if (!b) return;
  const cx = b.x + (b.w || 32) * 0.5;
  const cy = b.y + (b.h || 32) * 0.5;
  const r = (b.w || 32) * 0.5;
  const frames = getAssets003()?.getMucusBallFrames();

  ctx.save();
  if (b.state === "PUDDLE") {
    ctx.globalAlpha = Math.max(0, Math.min(1, (b.puddleTimer || 0) / 0.30));
    const puddleFrame = frames?.[3];
    if (puddleFrame) {
      const pw = Math.round((b.w || 32) * 1.65);
      const ph = Math.max(12, Math.round(pw * (puddleFrame.height / Math.max(1, puddleFrame.width))));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(puddleFrame, Math.round(cx - pw * 0.5), Math.round(b.y + (b.h || 32) - ph + 3), pw, ph);
    } else {
      ctx.translate(cx, b.y + (b.h || 32) - 2);
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.ellipse(0, 0, (b.w || 32) * 0.72 + 5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (b.state === "IMPACT_AIR" || b.state === "IMPACT_GROUND") {
    const progress = 1 - Math.max(0, Math.min(1, (b.impactTimer || 0) / 0.28));
    const impactY = b.state === "IMPACT_GROUND" ? (b.y + (b.h || 32)) : cy;
    ctx.globalAlpha = Math.max(0, 1 - progress * 0.85);
    const impactFrame = frames && (progress < 0.45 ? frames[1] : frames[2]);
    if (impactFrame) {
      const iw = Math.round((b.w || 32) * (1.35 + progress * 0.35));
      const ih = Math.round(iw * (impactFrame.height / Math.max(1, impactFrame.width)));
      const drawY = b.state === "IMPACT_GROUND" ? Math.round(impactY - ih + 3) : Math.round(impactY - ih * 0.5);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(impactFrame, Math.round(cx - iw * 0.5), drawY, iw, ih);
    } else {
      ctx.translate(cx, b.state === "IMPACT_GROUND" ? (b.y + (b.h || 32) - 6) : cy);
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.9 + progress * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const flyFrame = frames?.[0];
  if (flyFrame) {
    const drawW = Math.round((b.w || 32) * 1.25);
    const drawH = Math.round(drawW * (flyFrame.height / Math.max(1, flyFrame.width)));
    ctx.translate(cx, cy);
    if ((b.vx || 0) < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(flyFrame, Math.round(-drawW * 0.5), Math.round(-drawH * 0.5), drawW, drawH);
  } else {
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(b.vy || 0, b.vx || 0));
    const orbGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
    orbGrad.addColorStop(0.0, "#dcfce7");
    orbGrad.addColorStop(0.5, "#4ade80");
    orbGrad.addColorStop(1.0, "#14532d");
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// WOODEN BRIDGE SHELF & STAGE BACKGROUND
// ============================================================================

function drawWoodenBridgeShelf003(s) {
  const assets = getAssets003();
  const sprite = assets?.getPath();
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

  const deckRatio = assets.deckRatio ?? 0.16;
  const floorH = (typeof BOOK003_CFG !== "undefined" && BOOK003_CFG.floorH) ? BOOK003_CFG.floorH : 34;
  const worldH = (typeof game !== "undefined" && game.worldH) ? game.worldH : 621;
  const maxVisualBelow = Math.max(22, (worldH - floorH) - s.y - 60);
  const drawH = Math.round(Math.min(s.isNarrow ? 34 : 44, maxVisualBelow) / Math.max(0.2, 1 - deckRatio));
  const drawW = Math.max(120, Math.round(drawH * (sprite.width / Math.max(1, sprite.height))));
  const drawY = Math.round(s.y - drawH * deckRatio);
  const stepX = Math.max(84, drawW - 16);

  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x, drawY - 4, s.w, drawH + 8);
  ctx.clip();
  for (let tx = s.x; tx < s.x + s.w; tx += stepX) ctx.drawImage(sprite, Math.round(tx), drawY, drawW, drawH);
  ctx.restore();
}

function getStage003BgDrawable(scr) {
  const key = scr?.bgTemplate || "bg001";
  const stageAssets =
    (typeof STAGE_BG_IMAGES !== "undefined" && STAGE_BG_IMAGES["003"]) ||
    (typeof STAGE_ASSETS !== "undefined" && STAGE_ASSETS["003"]?.bgs) ||
    (typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.stageBgs?.["003"]) ||
    null;

  if (stageAssets && stageAssets[key]) {
    const drawable = UBRender.unwrapDrawable(stageAssets[key]);
    if (drawable && ((drawable.naturalWidth || 0) > 0 || ((drawable.width || 0) > 0 && drawable.tagName === "CANVAS"))) {
      return drawable;
    }
  }
  return getAssets003()?.getBg(key) || null;
}

function getCameraViewport003() {
  const hasGameView = typeof game !== "undefined" && Number.isFinite(game.viewW) && game.viewW > 0;
  return {
    camX: hasGameView ? Math.round(game.camX || 0) : Math.round((typeof GAME_CAMERA !== "undefined" ? GAME_CAMERA.x : 0) || 0),
    camY: hasGameView ? Math.round(game.camY || 0) : Math.round((typeof GAME_CAMERA !== "undefined" ? GAME_CAMERA.y : 0) || 0),
    viewW: hasGameView ? game.viewW : ((typeof GAME_CAMERA !== "undefined" && GAME_CAMERA.viewW) || 984)
  };
}

// ============================================================================
// BOOK 003 STAGE RENDERER REGISTRATION
// ============================================================================

const stage003Renderer = {
  isDarkDungeon: () => true,

  drawPickup(p, bob) {
    if (p && (p.type === "coin" || p.type === "crown")) return drawStage003CoinsPickup(p, bob);
    if (p && p.type === "treasure") return drawStage003TreasurePickup(p, bob);
    return false;
  },

  drawEnemy(e) {
    if (!e) return false;
    if (e.kind === "sandworm") return drawSandWormBoss003(e);
    if (e.kind === "snake") return drawSnakeEnemy003(e);
    if (e.kind === "scorpion") return drawScorpionEnemy003(e);
    if (e.kind === "dartman") return drawDartmanEnemy003(e);
    return false;
  },

  drawProjectile: (proj) => drawPoisonDartProjectile003(proj),
  drawEnemyProjectile: (proj) => drawPoisonDartProjectile003(proj),

  drawBack(scr) {
    UBRender.captureTransform();
    UBRender.ensureHeroSpawnValid(scr);

    const worldW = scr?.worldW || (typeof W === "number" ? W : 984);
    const worldH = scr?.worldH || (typeof H === "number" ? H : 621);
    const wallW = scr ? ((typeof BOOK003_CFG !== "undefined" && BOOK003_CFG.wallW) ? BOOK003_CFG.wallW : 177) : 0;
    const shaftX = wallW;
    const shaftW = Math.max(320, worldW - wallW * 2);

    const grad = ctx.createLinearGradient(0, 0, 0, worldH);
    grad.addColorStop(0.0, "#3b220f");
    grad.addColorStop(0.5, "#261509");
    grad.addColorStop(1.0, "#140b04");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldW, worldH);

    const bgDrawable = getStage003BgDrawable(scr);
    if (bgDrawable) {
      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.drawImage(bgDrawable, shaftX, 0, shaftW, worldH);
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = "rgba(0, 0, 0, 0.20)";
      ctx.fillRect(shaftX, 0, shaftW, worldH);
      ctx.fillStyle = "rgba(20, 11, 4, 0.12)";
      ctx.fillRect(shaftX, 0, shaftW, worldH);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = "rgba(254, 243, 199, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 52; y <= worldH - 28; y += 24) {
      ctx.moveTo(shaftX + 8, y + 0.5);
      ctx.lineTo(shaftX + shaftW - 8, y + 0.5);
    }
    ctx.moveTo(worldW * 0.5, 0);
    ctx.lineTo(worldW * 0.5, worldH);
    ctx.stroke();
    ctx.restore();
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
      }
      ctx.restore();
    }

    for (const s of (scr.solids || [])) {
      if (!s.isBoundary && !s.isBottomFloor) {
        drawWoodenBridgeShelf003(s);
        continue;
      }
      ctx.save();
      ctx.fillStyle = s.isBoundary ? "#241307" : "#6b3e1b";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      if (s.isBoundary && s.h > 100) {
        ctx.fillStyle = "#5c3314";
        ctx.fillRect(s.x === 0 ? s.w - 4 : s.x, s.y, 4, s.h);
      }
      if (s.isBottomFloor) {
        ctx.fillStyle = "#d97706";
        ctx.fillRect(s.x, s.y, s.w, 4);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(s.x, s.y, s.w, 1.5);
      }
      ctx.strokeStyle = "#120802";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      ctx.restore();
    }

    // Bullet non-blocking jump-through platforms (Sand Worm Boss Lair)
    for (const p of (scr.oneWay || [])) {
      const ph = Math.max(10, p.h || 12);
      ctx.save();
      ctx.fillStyle = "#92400e";
      ctx.fillRect(p.x, p.y, p.w, ph);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(p.x, p.y, p.w, 3.5);
      ctx.strokeStyle = "#1c0a00";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(p.x, p.y, p.w, ph);
      ctx.restore();
    }
  },

  drawFront(scr) {
    const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;

    // Dying/dead enemy animations
    for (const e of (scr?.enemies || [])) {
      if (!e || (e.alive && e.hp > 0 && e.state !== "DYING" && e.state !== "DEAD")) continue;
      if (Math.abs(now - (e._drawnTime003 || -999)) <= 0.005) continue;
      if (e.kind === "sandworm") drawSandWormBoss003(e);
      else if (e.kind === "scorpion") drawScorpionEnemy003(e);
      else if (e.kind === "dartman") drawDartmanEnemy003(e);
    }

    // Active poison darts & mucus balls
    for (const list of [scr?.enemyProjectiles, scr?.projectiles, scr?.darts]) {
      if (!Array.isArray(list)) continue;
      for (const proj of list) {
        if (!proj || proj.dead || proj.alive === false || Math.abs(now - (proj._drawnTime003 || -999)) <= 0.005) continue;
        drawPoisonDartProjectile003(proj);
      }
    }
    if (Array.isArray(scr?.mucusBalls) && scr.mucusBalls.length > 0) {
      for (const b of scr.mucusBalls) if (b && b.state === "PUDDLE") drawWormMucusBall003(b);
      for (const b of scr.mucusBalls) if (b && b.state !== "PUDDLE") drawWormMucusBall003(b);
    }

    // Hero mucus slow puddle indicator & drifting sand dust
    if (typeof hero !== "undefined" && hero && (hero.mucusSlowTimer || 0) > 0 && game.state === "PLAY") {
      const hw = hero.w || 36;
      ctx.save();
      ctx.fillStyle = "rgba(74, 222, 128, 0.55)";
      ctx.beginPath();
      ctx.ellipse(hero.x + hw * 0.5, hero.y + (hero.h || 54) - 2, hw * 0.44, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (typeof SAND_DUST_SYSTEM !== "undefined" && SAND_DUST_SYSTEM.motes?.length > 0) {
      ctx.save();
      for (const m of SAND_DUST_SYSTEM.motes) {
        ctx.fillStyle = `rgba(253, 224, 71, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Compact status pills (tucked in top-left below header so they don't obstruct playfield)
    const { camX, camY, viewW } = getCameraViewport003();
    const isPortrait = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
    const pillTop = camY + (isPortrait ? 86 : 48);
    const pillLeft = camX + 10;
    const isPoisoned = typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY";
    const isMucusSlowed = typeof hero !== "undefined" && hero && (hero.mucusSlowTimer || 0) > 0 && game.state === "PLAY";

    const drawMiniStatusPill = (x, y, text, bg, border, fg, alpha = 0.88) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 9px monospace";
      const tw = Math.ceil(ctx.measureText(text).width);
      const pw = tw + 12;
      const ph = 15;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, pw, ph, 4);
      else ctx.rect(x, y, pw, ph);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x + pw * 0.5, y + ph * 0.52);
      ctx.restore();
      return pw;
    };

    let nextPillX = pillLeft;
    if (isPoisoned) {
      const sec = Math.ceil(Math.max(0, Number(hero.poisonTimer ?? 15)));
      const wUsed = drawMiniStatusPill(
        nextPillX, pillTop,
        `PSN ${sec}s`,
        "rgba(20, 83, 45, 0.82)", "#4ade80", "#bbf7d0"
      );
      nextPillX += wUsed + 5;
    }
    if (isMucusSlowed) {
      const sec = Math.max(0, Number(hero.mucusSlowTimer || 0)).toFixed(1);
      drawMiniStatusPill(
        nextPillX, pillTop,
        `SLW ${sec}s`,
        "rgba(26, 46, 5, 0.84)", "#a3e635", "#ecfccb"
      );
    }
    if (scr && scr.poisonHealedBannerTimer > 0) {
      drawMiniStatusPill(
        pillLeft, pillTop + (isPoisoned || isMucusSlowed ? 18 : 0),
        "CURED 毒解除",
        "rgba(6, 78, 59, 0.84)", "#34d399", "#a7f3d0",
        Math.min(0.92, scr.poisonHealedBannerTimer * 1.4)
      );
    }

    // Screen-pinned notebook header via shared core renderer
    if (scr) {
      drawNotebookHeaderOverlay(true, "IN THE SAND 黃沙地穴", "#fbbf24", {
        pinned: true,
        floorPrefix: "DEPTH",
        shortTitle: "SAND",
        bossLabel: "SANDWORM LAIR 沙蟲巢穴 サンドワームの巣",
        boxFill: "rgba(28, 19, 10, 0.82)",
        boxStroke: "rgba(245, 158, 11, 0.55)",
        textColor: "rgba(254, 243, 199, 0.94)"
      });
    }
  }
};

UBRender.registerRenderer("003", stage003Renderer);
