// Stages/003/render003.js // Updated: 2026-12-10 (Refactored Pure Canvas Renderer — Asset Slicers Moved to runtime.js)
"use strict";

function getAssets003() {
  return (typeof window !== "undefined" && window.STAGE003_ASSETS) ? window.STAGE003_ASSETS : null;
}

// ============================================================================
// BOOK 003 CUSTOM COINS PICKUP SPRITE
// ============================================================================
function drawStage003CoinsPickup(p, bob) {
  const sprite = getAssets003()?.getCoins();
  if (!sprite) return false;

  const t = (typeof game !== "undefined" ? game.elapsedTime : 0) + p.x * 0.019 + p.y * 0.013;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6.0);

  const aspect = sprite.width / Math.max(1, sprite.height);
  const drawW = Math.max(Math.round(p.w * 1.75), 44);
  const drawH = Math.max(16, Math.round(drawW / Math.max(0.5, aspect)));
  const drawX = Math.round(p.x + (p.w - drawW) * 0.5);
  const drawY = Math.round(p.y + p.h - drawH + bob * 0.65);
  const cx = drawX + drawW * 0.5;
  const cy = drawY + drawH * 0.55;

  ctx.save();
  const glowR = Math.max(drawW, drawH) * (0.64 + pulse * 0.14);
  const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
  aura.addColorStop(0.0, `rgba(251, 191, 36, ${0.34 + pulse * 0.20})`);
  aura.addColorStop(0.6, `rgba(52, 211, 153, ${0.14 + pulse * 0.10})`);
  aura.addColorStop(1.0, "rgba(217, 119, 6, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
  ctx.restore();

  if (typeof drawFourPointSparkle === "function") {
    for (const sp of [
      { rx: 0.36, ry: 0.32, speed: 3.1, offset: 0.0 },
      { rx: 0.68, ry: 0.44, speed: 2.8, offset: 2.1 }
    ]) {
      const wave = Math.sin(t * sp.speed + sp.offset);
      if (wave > 0.3) {
        const intensity = (wave - 0.3) / 0.7;
        drawFourPointSparkle(
          drawX + drawW * sp.rx,
          drawY + drawH * sp.ry,
          2.2 + intensity * 3.2,
          0.45 + intensity * 0.55
        );
      }
    }
  }
  return true;
}

// ============================================================================
// BOOK 003 5-FRAME SNAKE RENDERER
// ============================================================================
function getSnakeFrameIndex003(e, now) {
  if (e.state === "COILED") return 0;
  if (e.state === "ALERT") return 1;
  const cycle = [2, 3, 4, 3];
  const timer = (e.animTimer || 0) > 0 ? e.animTimer : now;
  return cycle[Math.floor(timer * 9) % cycle.length];
}

function drawSnakeEnemy003(e) {
  getAssets003()?.applyEnemyHpBoost(e);
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const frames = getAssets003()?.getSnakeFrames();
  const frameIdx = getSnakeFrameIndex003(e, now);
  const frame = frames && frames[frameIdx] ? frames[frameIdx] : null;
  const facing = e.facing === -1 ? -1 : 1;

  ctx.save();
  const anchorX = e.x + (facing === 1 ? e.w - 38 : 38);
  const floorY = e.y + e.h;

  ctx.translate(anchorX, floorY);
  if (facing === -1) ctx.scale(-1, 1);

  if (frame) {
    const targetH = frameIdx === 0 ? 25 : (frameIdx === 1 ? 26 : 21);
    const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const drawX = Math.round(38 - drawW);
    const drawY = -targetH + 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawW, targetH);
    if (e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#1e1b18";
    ctx.fillRect(-34, -14, 70, 14);
    ctx.fillStyle = "#facc15";
    for (let sx = -28; sx <= 24; sx += 14) ctx.fillRect(sx, -13, 6, 12);
  }
  ctx.restore();

  if (e.hp < e.maxHp || e.state !== "COILED") {
    const barW = 46;
    const barX = Math.round(e.x + (e.w - barW) * 0.5);
    const barY = Math.round(e.y - 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : "#22c55e";
    ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
  }

  if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }
  return true;
}

// ============================================================================
// BOOK 003 SCORPION RENDERER
// ============================================================================
function drawScorpionEnemy003(e) {
  getAssets003()?.applyEnemyHpBoost(e);
  const slices = getAssets003()?.getScorpionSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  let deadAlpha = 1.0;
  if (isDead) {
    if (!Number.isFinite(e._deathStartTime003)) e._deathStartTime003 = now;
    const deadElapsed = Math.max(0, now - e._deathStartTime003);
    if (deadElapsed >= 1.0) {
      e.deadTimer = 0;
      return true;
    }
    e.deadTimer = Math.max(e.deadTimer || 0, 1.0 - deadElapsed);
    if (deadElapsed > 0.78) deadAlpha = Math.max(0, (1.0 - deadElapsed) / 0.22);
  }

  const facing = e.facing === -1 ? -1 : 1;
  const st = e.state || "PATROL";
  const isReady = st === "STRIKE_READY";
  const isWindup = st === "STRIKE_WINDUP" || st === "WINDUP" || st === "CHARGE";
  const isThrust = st === "STRIKE_THRUST" || st === "STRIKE" || st === "ATTACK";
  const isRecover = st === "STRIKE_RECOVER" || st === "RECOVER";
  const isGenericAttack = !isDead && (st === "ATTACK" || (e.attackTimer || 0) > 0 || (e.strikeTimer || 0) > 0);

  let activeAttackPhase = null;
  if (!isDead) {
    if (isReady) activeAttackPhase = 0;
    else if (isWindup) activeAttackPhase = 1;
    else if (isThrust && st !== "ATTACK") activeAttackPhase = 2;
    else if (isRecover) activeAttackPhase = 3;
    else if (isGenericAttack) {
      if (!Number.isFinite(e._attackStartTime003)) e._attackStartTime003 = now;
      const tAtk = now - e._attackStartTime003;
      activeAttackPhase = tAtk < 0.14 ? 0 : (tAtk < 0.44 ? 1 : (tAtk < 0.74 ? 2 : 3));
    } else {
      e._attackStartTime003 = NaN;
    }
  }

  const prevX = Number.isFinite(e._lastX003) ? e._lastX003 : e.x;
  const dx = Math.abs(e.x - prevX);
  e._lastX003 = e.x;
  const isMoving = !isDead && activeAttackPhase === null && (dx > 0.05 || Math.abs(e.vx || 0) > 1 || st === "PATROL" || st === "CHASE" || st === "WALK");

  if (!Number.isFinite(e._walkClock003)) e._walkClock003 = 0;
  const dtFrame = Number.isFinite(e._lastRenderTime003) ? Math.max(0, Math.min(0.1, now - e._lastRenderTime003)) : 0.016;
  e._lastRenderTime003 = now;
  if (isMoving) e._walkClock003 += dtFrame * 9.5 + dx * 0.18;

  let frame = null;
  let targetH = 38;
  if (slices) {
    if (isDead) {
      frame = slices.dead;
      targetH = 31;
    } else if (activeAttackPhase !== null) {
      frame = slices.strike[activeAttackPhase];
      targetH = [34, 38, 29, 37][activeAttackPhase];
    } else {
      frame = isMoving ? slices.walk[Math.floor(e._walkClock003) % slices.walk.length] : slices.walk[0];
      targetH = 38;
    }
  }

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(e.x + e.w * 0.5, e.y + e.h);
  if (facing === -1) ctx.scale(-1, 1);

  if (frame) {
    const drawnW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5;
    const drawX = Math.round(-drawnW * anchorRatio);
    const drawY = -targetH + 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawnW, targetH);
    if (!isDead && e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawnW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;

    if (!isDead && (activeAttackPhase === 1 || activeAttackPhase === 2)) {
      const isStrikeThrust = activeAttackPhase === 2;
      const tipX = isStrikeThrust ? (drawX + drawnW - 6) : (drawX + Math.round(drawnW * 0.16));
      const tipY = isStrikeThrust ? (drawY + Math.round(targetH * 0.44)) : (drawY + 7);
      const pulse = 0.75 + 0.25 * Math.sin(now * 28);
      const r = isStrikeThrust ? 13 : 9;
      const aura = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, r);
      aura.addColorStop(0.0, `rgba(134, 239, 172, ${0.88 * pulse})`);
      aura.addColorStop(0.5, `rgba(34, 197, 94, ${0.50 * pulse})`);
      aura.addColorStop(1.0, "rgba(22, 163, 74, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(tipX, tipY, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = isDead ? "#374151" : (e.hurtTimer > 0 ? "#ef4444" : "#18181b");
    ctx.fillRect(-26, -24, 52, 24);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-18, -22, 36, 4);
  }
  ctx.restore();

  if (!isDead && (e.hp < e.maxHp || e.state !== "PATROL")) {
    const barW = 48;
    const barX = Math.round(e.x + (e.w - barW) * 0.5);
    const barY = Math.round(e.y - 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : (activeAttackPhase !== null ? "#4ade80" : "#f59e0b");
    ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
  }

  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }
  e._drawnTime003 = now;
  return true;
}

// ============================================================================
// BOOK 003 DARTMAN & POISON DART RENDERERS
// ============================================================================
function drawDartmanEnemy003(e) {
  getAssets003()?.applyEnemyHpBoost(e);
  const slices = getAssets003()?.getDartmanSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD";

  let deadStage = 0;
  let deadAlpha = 1.0;
  if (isDead) {
    if (!Number.isFinite(e._deathStartTime003)) e._deathStartTime003 = now;
    const deadElapsed = Math.max(0, now - e._deathStartTime003);
    if (deadElapsed >= 1.25) {
      e.deadTimer = 0;
      return true;
    }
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

  const prevX = Number.isFinite(e._lastX003) ? e._lastX003 : e.x;
  const dx = Math.abs(e.x - prevX);
  e._lastX003 = e.x;
  const isMoving = !isDead && shootPhase === null && (dx > 0.05 || Math.abs(e.vx || 0) > 1 || st === "PATROL" || st === "CHASE" || st === "WALK");

  if (!Number.isFinite(e._walkClock003)) e._walkClock003 = 0;
  const dtFrame = Number.isFinite(e._lastRenderTime003) ? Math.max(0, Math.min(0.1, now - e._lastRenderTime003)) : 0.016;
  e._lastRenderTime003 = now;
  if (isMoving) e._walkClock003 += dtFrame * 8.5 + dx * 0.16;

  let frame = null;
  let targetH = 58;
  if (slices) {
    if (isDead) {
      frame = slices.dead[deadStage];
      targetH = deadStage === 0 ? 56 : (deadStage === 1 ? 43 : 27);
    } else if (shootPhase !== null) {
      frame = slices.shoot[shootPhase];
      targetH = 57;
    } else {
      frame = isMoving ? slices.walk[Math.floor(e._walkClock003) % slices.walk.length] : slices.walk[0];
      targetH = 58;
    }
  }

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(e.x + e.w * 0.5, e.y + e.h);
  if (facing === -1) ctx.scale(-1, 1);

  if (frame) {
    const drawnW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5;
    const drawX = Math.round(-drawnW * anchorRatio);
    const drawY = -targetH + 1;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawnW, targetH);
    if (!isDead && e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawnW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;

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
    }
  } else {
    ctx.fillStyle = isDead ? "#57534e" : (e.hurtTimer > 0 ? "#ef4444" : "#a88b6c");
    ctx.fillRect(-14, -52, 28, 52);
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(-12, -48, 24, 5);
  }
  ctx.restore();

  if (!isDead && (e.hp < e.maxHp || e.state !== "PATROL")) {
    const barW = 48;
    const barX = Math.round(e.x + (e.w - barW) * 0.5);
    const barY = Math.round(e.y - 12);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : (shootPhase !== null ? "#4ade80" : "#f59e0b");
    ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);
  }

  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }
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
  ctx.moveTo(-26, -3.5);
  ctx.lineTo(8, -1.2);
  ctx.lineTo(8, 1.2);
  ctx.lineTo(-26, 3.5);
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
    ctx.moveTo(-11, -3);
    ctx.lineTo(-4, -1);
    ctx.lineTo(-4, 1);
    ctx.lineTo(-11, 3);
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

// ============================================================================
// BOOK 003 SAND WORM BOSS & MUCUS BALL RENDERERS
// ============================================================================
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
    if (isHurt) {
      segGrad.addColorStop(0.0, "#fca5a5");
      segGrad.addColorStop(1.0, "#7f1d1d");
    } else if (isDead) {
      segGrad.addColorStop(0.0, "#78716c");
      segGrad.addColorStop(1.0, "#292524");
    } else {
      segGrad.addColorStop(0.0, "#f59e0b");
      segGrad.addColorStop(0.45, "#b45309");
      segGrad.addColorStop(1.0, "#451a03");
    }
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
  const mouthX = headX + 18;
  const mouthRx = 16 * Math.max(0.65, jawOpen * 0.85);
  const mouthRy = Math.max(8, 25 * collapseRatio * jawOpen);
  ctx.fillStyle = isDead ? "#1c1917" : "#2e0814";
  ctx.beginPath();
  ctx.ellipse(mouthX, headY, mouthRx, mouthRy, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSandWormBoss003(e) {
  const slices = getAssets003()?.getSandWormSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";

  let deadStage = 0;
  let deadAlpha = 1.0;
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

  const facing = e.facing === -1 ? -1 : 1;
  const centerX = e.x + e.w * 0.5;
  const floorY = e.y + e.h;

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(centerX, floorY);
  if (facing === -1) ctx.scale(-1, 1);

  if (slices) {
    const frame = isDead
      ? slices.dead[deadStage]
      : (shootPhase !== null ? slices.shoot[shootPhase] : slices.walk[Math.floor(e.animTimer || 0) % slices.walk.length]);
    const targetH = isDead ? [118, 98, 74, 52][deadStage] : (shootPhase === 1 ? 120 : 116);
    const drawnW = Math.max(216, Math.round(targetH * (frame.width / Math.max(1, frame.height))));
    const anchorRatio = Number.isFinite(frame._bodyAnchorX) ? frame._bodyAnchorX : 0.5;
    const drawX = Math.round(-drawnW * anchorRatio);
    const drawY = -targetH + 2;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, drawX, drawY, drawnW, targetH);
    if (!isDead && e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(frame, drawX, drawY, drawnW, targetH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;
  } else {
    drawProceduralSandWorm003(e, now, isDead, shootPhase, deadStage);
  }
  ctx.restore();

  if (!isDead) {
    const barW = 168;
    const barH = 7;
    const barX = Math.round(centerX - barW * 0.5);
    const barY = Math.round(e.y - 22);
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : (shootPhase !== null ? "#4ade80" : "#ef4444");
    ctx.fillRect(barX, barY, Math.round(barW * Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)))), barH);
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef3c7";
    ctx.fillText(e.name || "SAND WORM 沙蟲巨獸", centerX, barY - 4);
    ctx.restore();
  }

  if (!isDead && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
    drawEnemyStunStars(e);
  }
  e._drawnTime003 = now;
  return true;
}

function drawStage003TreasurePickup(p, bob) {
  const sprites = getAssets003()?.getTreasureSprites();
  if (!sprites || !sprites.length) return false;

  const variant = p.treasureVariant ?? 0;
  const sprite = sprites[variant % sprites.length];
  if (!sprite) return false;

  const t = (typeof game !== "undefined" ? game.elapsedTime : 0) + p.x * 0.017;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  const aspect = sprite.width / Math.max(1, sprite.height);
  const drawH = Math.max(p.h || 38, 42);
  const drawW = Math.round(drawH * aspect);
  const drawX = Math.round(p.x + ((p.w || 48) - drawW) * 0.5);
  const drawY = Math.round(p.y + (p.h || 38) - drawH + bob * 0.4);
  const cx = drawX + drawW * 0.5;
  const cy = drawY + drawH * 0.5;

  ctx.save();
  const glowR = Math.max(drawW, drawH) * (0.72 + pulse * 0.14);
  const aura = ctx.createRadialGradient(cx, cy, 3, cx, cy, glowR);
  aura.addColorStop(0.0, `rgba(250, 204, 21, ${0.40 + pulse * 0.22})`);
  aura.addColorStop(0.6, `rgba(245, 158, 11, ${0.16 + pulse * 0.10})`);
  aura.addColorStop(1.0, "rgba(217, 119, 6, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
  ctx.restore();
  return true;
}

function drawWormMucusBall003(b, now) {
  if (!b) return;
  const cx = b.x + (b.w || 32) * 0.5;
  const cy = b.y + (b.h || 32) * 0.5;
  const r = (b.w || 32) * 0.5;
  const frames = getAssets003()?.getMucusBallFrames();

  ctx.save();
  if (b.state === "PUDDLE") {
    const alpha = Math.max(0, Math.min(1, (b.puddleTimer || 0) / 0.30));
    ctx.globalAlpha = alpha;
    const puddleFrame = frames && frames[3];
    if (puddleFrame) {
      const pw = Math.round((b.w || 32) * 1.65);
      const ph = Math.max(12, Math.round(pw * (puddleFrame.height / Math.max(1, puddleFrame.width))));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(puddleFrame, Math.round(cx - pw * 0.5), Math.round(b.y + (b.h || 32) - ph + 3), pw, ph);
    } else {
      const puddleRx = (b.w || 32) * 0.72 + 5;
      ctx.translate(cx, b.y + (b.h || 32) - 2);
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.ellipse(0, 0, puddleRx, 5.5, 0, 0, Math.PI * 2);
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

  const flyFrame = frames && frames[0];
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
// WOODEN BRIDGE SHELF, CAMERA & HEADER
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
  const floorTop = worldH - floorH;
  const maxVisualBelow = Math.max(22, floorTop - s.y - 60);
  const belowDeckH = Math.min(s.isNarrow ? 34 : 44, maxVisualBelow);
  const drawH = Math.round(belowDeckH / Math.max(0.2, 1 - deckRatio));
  const drawW = Math.max(120, Math.round(drawH * (sprite.width / Math.max(1, sprite.height))));
  const drawY = Math.round(s.y - drawH * deckRatio);
  const stepX = Math.max(84, drawW - 16);

  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x, drawY - 4, s.w, drawH + 8);
  ctx.clip();
  for (let tx = s.x; tx < s.x + s.w; tx += stepX) {
    ctx.drawImage(sprite, Math.round(tx), drawY, drawW, drawH);
  }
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
    const raw = stageAssets[key];
    const drawable = typeof unwrapRenderDrawable === "function" ? unwrapRenderDrawable(raw) : raw;
    if (drawable && ((drawable.naturalWidth || 0) > 0 || ((drawable.width || 0) > 0 && drawable.tagName === "CANVAS"))) {
      return drawable;
    }
  }
  return getAssets003()?.getBg(key) || null;
}

function getCameraViewport003() {
  const hasGameView = typeof game !== "undefined" && Number.isFinite(game.viewW) && game.viewW > 0;
  const camX = hasGameView ? Math.round(game.camX || 0) : Math.round((typeof GAME_CAMERA !== "undefined" ? GAME_CAMERA.x : 0) || 0);
  const camY = hasGameView ? Math.round(game.camY || 0) : Math.round((typeof GAME_CAMERA !== "undefined" ? GAME_CAMERA.y : 0) || 0);
  const viewW = hasGameView ? game.viewW : ((typeof GAME_CAMERA !== "undefined" && GAME_CAMERA.viewW) || 984);
  const viewH = hasGameView ? (game.viewH || 310) : ((typeof GAME_CAMERA !== "undefined" && GAME_CAMERA.viewH) || 621);
  return { camX, camY, viewW, viewH };
}

function drawNotebookHeaderPinned003() {
  if (typeof getDeviceDateTimeStrings !== "function") return;
  const { dateStr, timeStr } = getDeviceDateTimeStrings();
  const floorLabel = game.roomType === "BOSS"
    ? "SANDWORM LAIR 沙蟲巢穴 サンドワームの巣"
    : (game.roomType === "TREASURE"
      ? "TREASURE VAULT 寶物庫 宝物庫"
      : (game.transitions === 0 ? "ENTRY 入口 入口" : `DEPTH ${String(game.transitions).padStart(2, "0")} 層 階`));

  const cw = (typeof canvas !== "undefined" && canvas && canvas.width) ? canvas.width : (ctx.canvas?.width || 984);
  const isPortrait = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) || cw < 700;
  const compact = cw < 640;
  const boxMargin = compact ? 10 : 24;
  const textInset = compact ? 18 : 34;
  const barY = isPortrait ? 66 : 30;
  const barH = 22;

  const roomTag = cw < 380
    ? `SAND — ${game.roomType === "BOSS" ? "BOSS" : (game.roomType === "TREASURE" ? "VAULT" : `FL ${game.transitions}`)}`
    : `IN THE SAND 黃沙地穴 — ${floorLabel}`;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  ctx.fillStyle = "rgba(28, 19, 10, 0.82)";
  ctx.fillRect(boxMargin, barY, Math.max(120, cw - boxMargin * 2), barH);
  ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
  ctx.lineWidth = 1;
  ctx.strokeRect(boxMargin, barY, Math.max(120, cw - boxMargin * 2), barH);

  ctx.fillStyle = "rgba(254, 243, 199, 0.94)";
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";
  ctx.textAlign = "left";
  if (cw >= 340) {
    ctx.fillText(compact ? `DATE: ${dateStr}` : `DATE 日付: ${dateStr}`, textInset, barY + 15);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = compact ? "bold 10.5px sans-serif" : "bold 12px sans-serif";
  ctx.fillText(roomTag, cw * 0.5, barY + 15, Math.max(80, cw - boxMargin * 2 - 140));

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(254, 243, 199, 0.94)";
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";
  if (cw >= 340) {
    ctx.fillText(compact ? `TIME: ${timeStr}` : `TIME 時刻: ${timeStr}`, cw - textInset, barY + 15);
  }
  ctx.restore();
}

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

  drawProjectile(proj) {
    return drawPoisonDartProjectile003(proj);
  },

  drawEnemyProjectile(proj) {
    return drawPoisonDartProjectile003(proj);
  },

  drawBack(scr) {
    if (typeof captureWorldTransformMatrix === "function") {
      captureWorldTransformMatrix();
    }
    const { camX, camY, viewW } = getCameraViewport003();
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
        const innerEdgeX = s.x === 0 ? s.w - 4 : s.x;
        ctx.fillStyle = "#5c3314";
        ctx.fillRect(innerEdgeX, s.y, 4, s.h);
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
  },

drawFront(scr) {
    const now = typeof game !== "undefined" ? game.elapsedTime : performance.now() * 0.001;

    for (const e of (scr?.enemies || [])) {
      if (!e || (e.alive && e.hp > 0 && e.state !== "DYING" && e.state !== "DEAD")) continue;
      if (Math.abs(now - (e._drawnTime003 || -999)) <= 0.005) continue;
      if (e.kind === "sandworm") drawSandWormBoss003(e);
      else if (e.kind === "scorpion") drawScorpionEnemy003(e);
      else if (e.kind === "dartman") drawDartmanEnemy003(e);
    }

    for (const list of [scr?.enemyProjectiles, scr?.projectiles, scr?.darts]) {
      if (!Array.isArray(list)) continue;
      for (const proj of list) {
        if (!proj || proj.dead || proj.alive === false) continue;
        if (Math.abs(now - (proj._drawnTime003 || -999)) <= 0.005) continue;
        drawPoisonDartProjectile003(proj);
      }
    }

    if (Array.isArray(scr?.mucusBalls) && scr.mucusBalls.length > 0) {
      for (const b of scr.mucusBalls) if (b && b.state === "PUDDLE") drawWormMucusBall003(b, now);
      for (const b of scr.mucusBalls) if (b && b.state !== "PUDDLE") drawWormMucusBall003(b, now);
    }

    if (typeof hero !== "undefined" && hero && (hero.mucusSlowTimer || 0) > 0 && game.state === "PLAY") {
      const hw = hero.w || 36;
      const footY = hero.y + (hero.h || 54);
      ctx.save();
      ctx.fillStyle = "rgba(74, 222, 128, 0.55)";
      ctx.beginPath();
      ctx.ellipse(hero.x + hw * 0.5, footY - 2, hw * 0.44, 4.5, 0, 0, Math.PI * 2);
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

    const { camX, camY, viewW } = getCameraViewport003();
    const isPortrait = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
    const bannerTop = camY + (isPortrait ? 92 : 56);
    const isPoisoned = typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY";
    const isMucusSlowed = typeof hero !== "undefined" && hero && (hero.mucusSlowTimer || 0) > 0 && game.state === "PLAY";

    if (isPoisoned) {
      const rem = Math.max(0, Number(hero.poisonTimer ?? 15));
      const boxW = Math.min(220, Math.max(140, viewW - 24));
      const boxX = camX + (viewW - boxW) * 0.5;
      const boxY = bannerTop;
      ctx.save();
      ctx.fillStyle = "rgba(20, 83, 45, 0.88)";
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 1.5;
      ctx.fillRect(boxX, boxY, boxW, 20);
      ctx.strokeRect(boxX, boxY, boxW, 20);
      ctx.fillStyle = "#bbf7d0";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`POISON 中毒 (-3 HP / ${rem.toFixed(1)}s)`, camX + viewW * 0.5, boxY + 13.5, boxW - 10);
      ctx.restore();
    }

    if (isMucusSlowed) {
      const slowRem = Math.max(0, Number(hero.mucusSlowTimer || 0));
      const boxW = Math.min(248, Math.max(150, viewW - 24));
      const boxX = camX + (viewW - boxW) * 0.5;
      const boxY = bannerTop + (isPoisoned ? 24 : 0);
      ctx.save();
      ctx.fillStyle = "rgba(26, 46, 5, 0.90)";
      ctx.strokeStyle = "#a3e635";
      ctx.lineWidth = 1.5;
      ctx.fillRect(boxX, boxY, boxW, 20);
      ctx.strokeRect(boxX, boxY, boxW, 20);
      ctx.fillStyle = "#ecfccb";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`MUCUS SLOW 黏液減速 (-20% SPD / ${slowRem.toFixed(1)}s)`, camX + viewW * 0.5, boxY + 13.5, boxW - 10);
      ctx.restore();
    }

    if (scr && scr.poisonHealedBannerTimer > 0) {
      const boxW = Math.min(290, Math.max(160, viewW - 24));
      const boxX = camX + (viewW - boxW) * 0.5;
      const boxY = bannerTop + 4;
      ctx.save();
      ctx.globalAlpha = Math.min(1, scr.poisonHealedBannerTimer * 1.5);
      ctx.fillStyle = "rgba(6, 78, 59, 0.88)";
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 2;
      ctx.fillRect(boxX, boxY, boxW, 26);
      ctx.strokeRect(boxX, boxY, boxW, 26);
      ctx.fillStyle = "#a7f3d0";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("POISON HEALED • 毒素已解除 • 毒解除", camX + viewW * 0.5, boxY + 17, boxW - 12);
      ctx.restore();
    }

  if (scr) drawNotebookHeaderPinned003();
  }
};

window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};
window.STAGE_RENDERERS["003"] = stage003Renderer;
if (globalThis.UBBookRuntimes?.get?.("003")) {
  globalThis.UBBookRuntimes.get("003").renderer = stage003Renderer;
}
