// Stages/004/render004.js // Book 04 (Mega Mall) 3-Story Atrium & 4-Layer Escalator Renderer
"use strict";

function getAssets004() {
  return (typeof window !== "undefined" && window.STAGE004_ASSETS) ? window.STAGE004_ASSETS : null;
}

// ============================================================================
// BOOK 004 PICKUPS (Recovered Wallets/Cash & Mall Vault Displays)
// ============================================================================

function drawStage004CoinsPickup(p, bob) {
  const sprite = getAssets004()?.getCoins();
  if (!sprite) return false;
  return UBRender.drawGlowingPickup(ctx, sprite, p, bob, {
    fitWidth: Math.max(Math.round((p.w || 32) * 1.45), 42),
    bobScale: 0.60,
    pulseSpeed: 5.8,
    auraScale: 0.65,
    auraCenterY: 0.54,
    shadow: true,
    auraStops: [
      [0.0, "rgba(56, 189, 248, 0.42)"],
      [0.6, "rgba(250, 204, 21, 0.20)"],
      [1.0, "rgba(14, 165, 233, 0)"]
    ],
    sparkles: [
      { rx: 0.32, ry: 0.28, speed: 3.2, offset: 0.0 },
      { rx: 0.72, ry: 0.42, speed: 2.9, offset: 2.0 }
    ]
  });
}

function drawStage004TreasurePickup(p, bob) {
  const sprites = getAssets004()?.getTreasureSprites();
  if (!sprites || !sprites.length) return false;
  const variant = (p.treasureVariant ?? 0) % sprites.length;
  const sprite = sprites[variant];
  if (!sprite) return false;

  const auraThemes = [
    [[0.0, "rgba(56, 189, 248, 0.46)"], [0.6, "rgba(186, 230, 253, 0.20)"], [1.0, "rgba(56, 189, 248, 0)"]],
    [[0.0, "rgba(74, 222, 128, 0.44)"], [0.6, "rgba(250, 204, 21, 0.20)"], [1.0, "rgba(34, 197, 94, 0)"]],
    [[0.0, "rgba(192, 132, 252, 0.46)"], [0.6, "rgba(253, 224, 71, 0.22)"], [1.0, "rgba(168, 85, 247, 0)"]]
  ];

  return UBRender.drawGlowingPickup(ctx, sprite, p, bob, {
    fitHeight: Math.max(p.h || 38, 48),
    bobScale: 0.45,
    pulseSpeed: 5.2,
    auraScale: 0.76,
    auraCenterY: 0.52,
    shadow: true,
    auraStops: auraThemes[variant % auraThemes.length],
    phaseSeed: p.x * 0.017,
    sparkles: [
      { rx: 0.28, ry: 0.26, speed: 3.0, offset: 0.4 },
      { rx: 0.74, ry: 0.30, speed: 3.5, offset: 2.2 }
    ]
  });
}

// ============================================================================
// 4-LAYER INTERACTIVE ESCALATOR RENDERING (Hero Sandwiched Inside Glass Rails)
// ============================================================================

function isHeroInsideEscalatorRenderZone004(esc) {
  if (!esc || typeof hero === "undefined" || !hero) return false;
  if (hero._activeEscalator004 && hero._activeEscalator004.id === esc.id) return true;
  const hx = hero.x + hero.w * 0.5;
  const footY = hero.y + hero.h;
  const t = ((hx - esc.botStepX) * esc.ascendDir) / Math.max(1, esc.slopeSpanX);
  if (t < -0.14 || t > 1.12) return false;
  const clampedT = Math.max(0, Math.min(1, t));
  const surfY = esc.lowerY + clampedT * (esc.upperY - esc.lowerY);
  return Math.abs(footY - surfY) <= 26;
}

function drawEscalatorGeometry004(esc, pass = "BACK") {
  const layers = getAssets004()?.getEscalatorLayers();
  const dir = esc.ascendDir >= 0 ? 1 : -1;
  const deltaY = esc.lowerY - esc.upperY;
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);

  if (layers && (layers.steps || layers.rear)) {
    const m = layers.metrics;
    const ratioSpanX = Math.max(0.25, m.topStepEndRatioX - m.botStepStartRatioX);
    const ratioSpanY = Math.max(0.18, m.botDeckRatioY - m.topDeckRatioY);
    const drawW = esc.slopeSpanX / ratioSpanX;
    const drawH = deltaY / ratioSpanY;
    const localX = -drawW * m.botStepStartRatioX;
    const drawY = esc.lowerY - drawH * m.botDeckRatioY;

    ctx.save();
    ctx.translate(esc.botStepX, 0);
    if (dir < 0) ctx.scale(-1, 1);

    if (pass === "BACK") {
      if (layers.backCanvas) {
        ctx.drawImage(layers.backCanvas, localX, drawY, drawW, drawH);
      } else {
        if (layers.rear) ctx.drawImage(layers.rear, localX, drawY, drawW, drawH);
        if (layers.steps) ctx.drawImage(layers.steps, localX, drawY, drawW, drawH);
      }

      // Animated moving-tread yellow chevron pulse along the escalator slope
      const stepPhase = ((now * 1.6 * (esc.motorDir || 1)) % 1 + 1) % 1;
      ctx.strokeStyle = "rgba(250, 204, 21, 0.42)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const u = (i / 5 + stepPhase * 0.2) % 1;
        const sx = u * esc.slopeSpanX;
        const sy = esc.lowerY - u * deltaY;
        ctx.beginPath();
        ctx.moveTo(sx - 10, sy);
        ctx.lineTo(sx + 4, sy);
        ctx.stroke();
      }
    } else if (pass === "FRONT") {
      if (layers.frontCanvas) {
        ctx.drawImage(layers.frontCanvas, localX, drawY, drawW, drawH);
      } else {
        if (layers.glass) {
          ctx.save();
          ctx.globalAlpha = 0.86;
          ctx.drawImage(layers.glass, localX, drawY, drawW, drawH);
          ctx.restore();
        }
        if (layers.metal) {
          ctx.drawImage(layers.metal, localX, drawY, drawW, drawH);
        }
      }
    }
    ctx.restore();
  } else {
    // Crisp procedural fallback while WebP layers finish decoding
    ctx.save();
    if (pass === "BACK") {
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(esc.botStepX - dir * 36, esc.lowerY);
      ctx.lineTo(esc.botStepX, esc.lowerY);
      ctx.lineTo(esc.topStepX, esc.upperY);
      ctx.lineTo(esc.topStepX + dir * 36, esc.upperY);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(esc.botStepX, esc.lowerY - 18);
      ctx.lineTo(esc.topStepX, esc.upperY - 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Helpful subtle mall LED indicator badge at top & bottom landings (drawn once in BACK pass)
  if (pass === "BACK") {
    const isUpBelt = (esc.motorDir || 1) > 0;
    const pulse = 0.68 + 0.32 * Math.sin(now * 5.2);
    ctx.save();
    ctx.font = "bold 8.5px monospace";
    ctx.textAlign = "center";

    // Bottom entrance LED
    const bx = esc.botStepX - dir * 24;
    const by = esc.lowerY - 8;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(bx - 16, by - 9, 32, 11);
    ctx.fillStyle = isUpBelt ? `rgba(74, 222, 128, ${pulse})` : `rgba(251, 191, 36, ${pulse})`;
    ctx.fillText("▲UP", bx, by - 1);

    // Top landing LED ("▼ S" prompt reminds player S/Down boards downward!)
    const tx = esc.topStepX + dir * 26;
    const ty = esc.upperY - 8;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(tx - 19, ty - 9, 38, 11);
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.fillText("▼S/DN", tx, ty - 1);
    ctx.restore();
  }
}

// ============================================================================
// ROGUE AI GUIDE BOT & AEGIS-X MALL BOSS RENDERERS
// ============================================================================

function drawAiBotCommon004(e, isBoss = false) {
  const slices = getAssets004()?.getAiBotSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD" || e.state === "DYING";

  let deadFrameIdx = 0;
  let deadAlpha = 1.0;
  if (isDead) {
    const maxDur = isBoss ? 1.75 : 1.15;
    const elapsed = isBoss
      ? Math.max(0, Number(e.deathTimer || 0))
      : Math.max(0, maxDur - Number(e.deathTimer ?? 0));
    if (!isBoss && (e.deathTimer ?? 0) <= 0) return true;
    if (isBoss && e.state === "DEAD") {
      if (!Number.isFinite(e._bossFadeStart004)) e._bossFadeStart004 = now;
      const fadeT = now - e._bossFadeStart004;
      if (fadeT >= 0.55) return true;
      deadAlpha = Math.max(0, 1 - fadeT / 0.55);
    } else if (!isBoss && elapsed > maxDur * 0.76) {
      deadAlpha = Math.max(0, (maxDur - elapsed) / (maxDur * 0.24));
    }
    deadFrameIdx = Math.max(0, Math.min(7, Math.floor((elapsed / maxDur) * 8)));
  }

  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  // Native AI Bot sheets point LEFT (-1), so flip when facing RIGHT (+1)
  const facing = e.facing === 1 ? 1 : -1;
  const flipScaleX = facing === 1 ? -1 : 1;
  const hitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * (isBoss ? 0.07 : 0.12);
  const sy = 1 - hitP * (isBoss ? 0.06 : 0.11);

  UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.54, isBoss ? 7.5 : 4.2, 0.34 * deadAlpha);

  // Boss holographic security aura ring
  if (isBoss && !isDead) {
    const auraPulse = 0.5 + 0.5 * Math.sin(now * 6);
    ctx.save();
    ctx.strokeStyle = e.state === "MORTAR_WINDUP"
      ? `rgba(244, 63, 94, ${0.55 + 0.35 * auraPulse})`
      : `rgba(56, 189, 248, ${0.32 + 0.22 * auraPulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, footY - 4, e.w * 0.62, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(cx, footY);
  ctx.scale(flipScaleX * sx, sy);

  if (slices) {
    let frame = null;
    if (isDead) {
      frame = slices.dead[Math.min(slices.dead.length - 1, deadFrameIdx)];
    } else if (e.state === "SHOOT") {
      const idx = Math.floor(e.shootAnimClock || 0) % slices.shoot.length;
      frame = slices.shoot[idx];
    } else if (e.state === "SPINUP") {
      frame = slices.shoot[0];
    } else {
      const moving = Math.abs(e.vx || 0) > 4;
      const idx = moving ? (Math.floor(e.animTimer || 0) % slices.walk.length) : 0;
      frame = slices.walk[idx];
    }

    if (frame) {
      const baseH = isBoss ? 118 : 66;
      const targetH = isDead && deadFrameIdx >= 6 ? Math.round(baseH * (deadFrameIdx === 7 ? 0.54 : 0.76)) : baseH;
      const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
      const anchorRatio = Number.isFinite(frame._anchorRatioX) ? frame._anchorRatioX : 0.5;
      const drawX = Math.round(-drawW * anchorRatio);
      const drawY = -targetH + 2;

      UBRender.drawSpriteWithFlash(ctx, frame, drawX, drawY, drawW, targetH, isDead ? 0 : e.hurtTimer);

      // Boss crimson command armor trim & crown (avoids slow per-frame ctx.filter!)
      if (isBoss && !isDead) {
        ctx.fillStyle = "rgba(225, 29, 72, 0.26)";
        ctx.fillRect(drawX + drawW * 0.24, drawY + targetH * 0.14, drawW * 0.52, targetH * 0.62);
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(-16, -targetH - 5, 32, 5);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(-12, -targetH - 4, 24, 2);
      }
    }
  } else {
    // Fallback procedural chassis while sheets decode
    const bh = isBoss ? 104 : 58;
    const bw = isBoss ? 64 : 36;
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : (isBoss ? "#be123c" : "#e2e8f0");
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.fillRect(-bw * 0.5, -bh, bw, bh - 12);
    ctx.strokeRect(-bw * 0.5, -bh, bw, bh - 12);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-bw * 0.58, -14, bw * 1.16, 14);
  }
  ctx.restore();

  // Telegraph glints for SPINUP & MORTAR_WINDUP
  if (!isDead) {
    if (e.state === "SPINUP") {
      const maxS = isBoss ? 0.54 : 0.44;
      const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / maxS));
      UBRender.drawTelegraphGlint(
        ctx,
        cx + facing * (e.w * 0.56),
        e.y + e.h * 0.48,
        isBoss ? "#f43f5e" : "#38bdf8",
        p,
        isBoss ? 15 : 11
      );
    } else if (isBoss && e.state === "MORTAR_WINDUP") {
      const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.48));
      UBRender.drawTelegraphGlint(ctx, cx, e.y + 10, "#fb7185", p, 18);
    }

    if (isBoss) {
      UBRender.drawHpBar(
        ctx,
        cx,
        e.y - 20,
        164,
        e.hp,
        e.maxHp,
        (e.stunTimer || 0) > 0 ? "#fde047" : "#f43f5e",
        { h: 7, border: true, label: e.name || "AEGIS-X OVERLORD 暴走商場總控機", labelColor: "#ffe4e6" }
      );
    } else if (e.hp < e.maxHp || e.alerted || e.state !== "PATROL") {
      UBRender.drawHpBar(
        ctx,
        cx,
        e.y - 10,
        44,
        e.hp,
        e.maxHp,
        (e.stunTimer || 0) > 0 ? "#fde047" : (e.state === "SPINUP" || e.state === "SHOOT" ? "#38bdf8" : "#f43f5e"),
        { border: true }
      );
    }
    if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  }
  return true;
}

// ============================================================================
// DRONE TROOPER (man_with_flyer) & RIOT TROOPER (shielded_man) RENDERERS
// ============================================================================

function drawManWithFlyer004(e) {
  const slices = getAssets004()?.getFlyerManSlices();
  const isDead = !e.alive || e.hp <= 0;

  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  // Native man_with_flyer sheets face RIGHT (+1), so flip when facing LEFT (-1)
  const facing = e.facing === -1 ? -1 : 1;
  const flipScaleX = facing === -1 ? -1 : 1;
  const hitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * 0.12;
  const sy = 1 - hitP * 0.11;

  const droneAway = Boolean(isDead || e.flyerDestroyed || (e.flyerState && e.flyerState !== "DOCKED"));

  if (!isDead) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.52, 4.2, 0.34);
  }

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(flipScaleX * sx, sy);

  let frame = null;
  if (slices) {
    const walkSet = droneAway ? (slices.walkNoDrone || slices.walkWithDrone) : (slices.walkWithDrone || slices.walkNoDrone);
    const shootSet = droneAway ? (slices.shootNoDrone || slices.shootWithDrone) : (slices.shootWithDrone || slices.shootNoDrone);

    if (!isDead && e.state === "SHOOT" && shootSet && shootSet.length > 0) {
      const idx = Math.floor(e.shootAnimClock || 0) % shootSet.length;
      frame = shootSet[idx];
    } else if (!isDead && e.state === "AIM" && shootSet && shootSet.length > 0) {
      frame = shootSet[0];
    } else if (walkSet && walkSet.length > 0) {
      const moving = !isDead && Math.abs(e.vx || 0) > 4;
      const idx = moving ? (Math.floor(e.animTimer || 0) % walkSet.length) : 0;
      frame = walkSet[idx];
    }
  }

  if (frame) {
    // Full frame includes upper drone headroom (~13% taller than soldier alone), so 74px matches 64px soldier height
    const targetH = 74;
    const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._anchorRatioX) ? frame._anchorRatioX : 0.5;
    const drawX = Math.round(-drawW * anchorRatio);
    const drawY = -targetH + 2;
    UBRender.drawSpriteWithFlash(ctx, frame, drawX, drawY, drawW, targetH, isDead ? 0 : e.hurtTimer);
  } else if (!isDead) {
    ctx.fillStyle = "#475569";
    ctx.fillRect(-16, -60, 32, 60);
  }
  ctx.restore();

  if (isDead) return true;

  if (e.state === "AIM") {
    const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.42));
    UBRender.drawTelegraphGlint(ctx, cx + facing * (e.w * 0.56), e.y + e.h * 0.46, "#fb923c", p, 10);
  }

  if (e.hp < e.maxHp || e.alerted || e.state !== "PATROL" || droneAway) {
    UBRender.drawHpBar(
      ctx,
      cx,
      e.y - 12,
      44,
      e.hp,
      e.maxHp,
      (e.stunTimer || 0) > 0 ? "#fde047" : (droneAway && !e.flyerDestroyed ? "#f97316" : "#f43f5e"),
      { border: true }
    );
  }
  if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  return true;
}

function drawDeployedFlyerDrones004(scr) {
  if (!scr || !Array.isArray(scr.enemies)) return;
  const slices = getAssets004()?.getFlyerManSlices();
  const droneSprite = slices ? slices.drone : null;
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);

  for (const d of scr.enemies) {
    if (!d || d.kind !== "flyer_drone") continue;
    const isDead = !d.alive || d.hp <= 0;
    if (isDead && (d._dockedBack || (d.deathAnimTimer || 0) <= 0)) continue;

    const deathRatio = isDead ? Math.max(0, Math.min(1, (d.deathAnimTimer || 0) / Math.max(0.01, d.deathAnimMax || 0.44))) : 1;
    const fx = (d.x + d.w * 0.5) + (isDead ? (d.deathDir || 1) * (1 - deathRatio) * 14 : 0);
    const fy = (d.y + d.h * 0.5) + (isDead ? (1 - deathRatio) * 18 : Math.sin(now * 16) * 2.2);
    const fDir = d.facing === -1 ? -1 : 1;
    const isDiving = !isDead && d.state === "DIVE_HIT";
    const isTelegraph = !isDead && d.state === "TELEGRAPH";
    const hitP = !isDead && (d.hitSquashTimer || 0) > 0 ? (d.hitSquashTimer / 0.14) : 0;
    const sx = 1 + hitP * 0.14;
    const sy = 1 - hitP * 0.12;

    ctx.save();
    if (isDead) ctx.globalAlpha = deathRatio;
    ctx.translate(fx, fy);
    if (isDead) ctx.rotate((d.deathDir || 1) * (1 - deathRatio) * 1.4);
    else if (isDiving) ctx.rotate(fDir * 0.22);
    ctx.scale(fDir * sx, sy);

    if (!isDead) {
      // Subtle rotor blur streaks above the quadcopter
      ctx.fillStyle = isDiving || isTelegraph ? "rgba(248, 113, 113, 0.55)" : "rgba(148, 163, 184, 0.45)";
      const blurW = 8 + Math.sin(now * 55) * 3;
      ctx.fillRect(-14 - blurW * 0.5, -10, blurW, 2);
      ctx.fillRect(14 - blurW * 0.5, -10, blurW, 2);
    }

    if (droneSprite) {
      const targetW = 36;
      const targetH = Math.max(12, Math.round(targetW * (droneSprite.height / Math.max(1, droneSprite.width))));
      UBRender.drawSpriteWithFlash(ctx, droneSprite, -targetW * 0.5, -targetH * 0.5, targetW, targetH, isDead ? 0 : d.hurtTimer);
    } else if (!isDead) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(-14, -5, 28, 10);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(-4, -2, 8, 5);
    }
    ctx.restore();

    if (isDead) continue;

    if (isTelegraph) {
      const tp = 1 - Math.max(0, Math.min(1, (d.stateTimer || 0) / 0.34));
      UBRender.drawTelegraphGlint(ctx, fx, fy + 6, "#ef4444", tp, 12);
    } else if (isDiving) {
      ctx.save();
      ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 14);
      ctx.lineTo(fx, fy - 24);
      ctx.stroke();
      ctx.restore();
    }

    // Targetable 45 HP bar right above the flying drone
    UBRender.drawHpBar(
      ctx,
      fx,
      fy - 16,
      32,
      d.hp,
      d.maxHp || 45,
      (d.stunTimer || 0) > 0 ? "#fde047" : "#f97316",
      { h: 4, border: true }
    );
    if ((d.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(d);
  }
}

function drawShieldedMan004(e) {
  const slices = getAssets004()?.getShieldManSlices();
  const isDead = !e.alive || e.hp <= 0;

  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);
  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  // Native shielded_man sheets face RIGHT (+1), so flip when facing LEFT (-1)
  const facing = e.facing === -1 ? -1 : 1;
  const flipScaleX = facing === -1 ? -1 : 1;
  const hitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * 0.11;
  const sy = 1 - hitP * 0.10;

  if (!isDead) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.56, 4.4, 0.36);

    // Pulsing crimson vulnerability ring at feet once shield is shattered (+50% dmg taken!)
    if (e.shieldBroken) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 9);
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + 0.35 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, footY - 1, e.w * 0.55, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(flipScaleX * sx, sy);

  let frame = null;
  if (slices) {
    const walkSet = e.shieldBroken ? (slices.walkBroken || slices.walk) : slices.walk;
    const attkSet = e.shieldBroken ? (slices.attkBroken || slices.attk) : slices.attk;

    if (!isDead && e.state === "SHIELD_BREAK" && slices.brk && slices.brk.length > 0) {
      const dur = typeof BOOK004_SHIELD_MAN_CFG !== "undefined" ? BOOK004_SHIELD_MAN_CFG.breakAnimSec : 0.66;
      const elapsed = Math.max(0, dur - (e.breakAnimTimer || 0));
      const idx = Math.max(0, Math.min(slices.brk.length - 1, Math.floor((elapsed / dur) * slices.brk.length)));
      frame = slices.brk[idx];
    } else if (!isDead && e.state === "ATTACK" && attkSet && attkSet.length > 0) {
      const dur = typeof BOOK004_SHIELD_MAN_CFG !== "undefined" ? BOOK004_SHIELD_MAN_CFG.attackDurationSec : 0.64;
      const t = Math.max(0, e.attackAnimTimer || 0);
      const idx = Math.max(0, Math.min(attkSet.length - 1, Math.floor((t / dur) * attkSet.length)));
      frame = attkSet[idx];
    } else if (walkSet && walkSet.length > 0) {
      const moving = !isDead && Math.abs(e.vx || 0) > 4;
      if (!moving && e.shieldBroken && slices.brk && slices.brk.length > 0) {
        frame = slices.brk[slices.brk.length - 1];
      } else {
        const idx = moving ? (Math.floor(e.animTimer || 0) % walkSet.length) : 0;
        frame = walkSet[idx];
      }
    }
  }

  if (frame) {
    const targetH = !isDead && e.state === "ATTACK" ? 72 : 68;
    const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._anchorRatioX) ? frame._anchorRatioX : 0.5;
    const drawX = Math.round(-drawW * anchorRatio);
    const drawY = -targetH + 2;
    UBRender.drawSpriteWithFlash(ctx, frame, drawX, drawY, drawW, targetH, isDead ? 0 : e.hurtTimer);
  } else if (!isDead) {
    ctx.fillStyle = e.shieldBroken ? "#be123c" : "#1e3a8a";
    ctx.fillRect(-18, -62, 36, 62);
  }
  ctx.restore();

  if (isDead) return true;

  // HP bar with 50% shield-break threshold marker & broken-shield vulnerability indicator
  if (e.hp < e.maxHp || e.alerted || e.state !== "PATROL" || e.shieldBroken) {
    const barW = 48;
    const barY = e.y - 12;
    UBRender.drawHpBar(
      ctx,
      cx,
      barY,
      barW,
      e.hp,
      e.maxHp,
      (e.stunTimer || 0) > 0 ? "#fde047" : (e.shieldBroken ? "#f43f5e" : "#38bdf8"),
      { border: true }
    );
    // Crisp 50% threshold notch so player sees the shield-break point
    if (!e.shieldBroken) {
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(cx) - 0.5, barY - 1, 1.5, 7);
      ctx.restore();
    } else {
      ctx.save();
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fda4af";
      ctx.fillText("BREAK +50%", cx, barY - 4);
      ctx.restore();
    }
  }
  if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  return true;
}

// ============================================================================
// BOOK 004 BOSS: THE JUGGERNAUT (Green Tank Weak-Point, Extended Fume, 60-Shot Gatling)
// ============================================================================

function drawJuggernautBoss004(e) {
  const slices = getAssets004()?.getJuggernautSlices();
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);
  const isDead = !e.alive || e.hp <= 0 || e.state === "DEAD" || e.state === "DYING";

  let deadFrameIdx = 0;
  let deadAlpha = 1.0;
  if (isDead) {
    const maxDur = (typeof BOOK004_BOSS_CFG !== "undefined" && BOOK004_BOSS_CFG.deathDurationSec) || 2.15;
    const elapsed = Math.max(0, Number(e.deathTimer || 0));
    if (e.state === "DEAD") {
      if (!Number.isFinite(e._bossFadeStart004)) e._bossFadeStart004 = now;
      const fadeT = now - e._bossFadeStart004;
      if (fadeT >= 0.75) return true;
      deadAlpha = Math.max(0, 1 - fadeT / 0.75);
      deadFrameIdx = 4;
    } else {
      deadFrameIdx = Math.max(0, Math.min(4, Math.floor((elapsed / maxDur) * 5)));
    }
  }

  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  // Native Juggernaut sheets face RIGHT (+1), so flip when facing LEFT (-1)
  const facing = e.facing === -1 ? -1 : 1;
  const flipScaleX = facing === -1 ? -1 : 1;
  const hitP = !isDead && (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * 0.06;
  const sy = 1 - hitP * 0.05;

  const isWalking = !isDead && Math.abs(e.vx || 0) > 2;
  const walkBobY = isWalking ? -Math.abs(Math.sin(e.animTimer || 0)) * 3.5 : 0;
  const walkTilt = isWalking ? Math.sin(e.animTimer || 0) * 0.028 : 0;
  const setupShakeX = (!isDead && e.state === "GATLING_SETUP")
    ? (Math.sin(now * 62) * 1.8 * (1 - Math.max(0, (e.stateTimer || 0) / 2.25)))
    : 0;

  UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.62, 7.0, 0.38 * deadAlpha);

  ctx.save();
  if (isDead) ctx.globalAlpha = deadAlpha;
  ctx.translate(cx + setupShakeX, footY + walkBobY);
  if (walkTilt !== 0) ctx.rotate(walkTilt);
  ctx.scale(flipScaleX * sx, sy);

  let frame = null;
  if (slices) {
    if (isDead && slices.die && slices.die.length > 0) {
      frame = slices.die[Math.min(slices.die.length - 1, deadFrameIdx)];
    } else if (e.state === "FUME_WINDUP" && slices.fume && slices.fume.length > 0) {
      frame = slices.fume[0];
    } else if (e.state === "FUME_SPRAY" && slices.fume && slices.fume.length > 0) {
      const fClock = e.fumeAnimClock || 0;
      const idx = fClock < 0.16 ? 1 : (fClock < 0.32 ? 2 : (Math.floor(fClock * 8) % 2 === 0 ? 3 : 4));
      frame = slices.fume[Math.min(slices.fume.length - 1, idx)];
    } else if (e.state === "GATLING_FIRE" && slices.shoot && slices.shoot.length > 0) {
      const idx = 1 + (Math.floor(e.shootAnimClock || 0) % 4);
      frame = slices.shoot[Math.min(slices.shoot.length - 1, idx)];
    } else if (slices.shoot && slices.shoot.length > 0) {
      frame = slices.shoot[0];
    }
  }

  if (frame) {
    const targetH = isDead && deadFrameIdx >= 2 ? 108 : 116;
    const drawW = Math.round(targetH * (frame.width / Math.max(1, frame.height)));
    const anchorRatio = Number.isFinite(frame._anchorRatioX) ? frame._anchorRatioX : 0.48;
    const drawX = Math.round(-drawW * anchorRatio);
    const drawY = -targetH + 3;
    UBRender.drawSpriteWithFlash(ctx, frame, drawX, drawY, drawW, targetH, isDead ? 0 : e.hurtTimer);
  }
  ctx.restore();

  if (isDead) return true;

  // Highlight the rear GREEN ACID TANK weak-point so players immediately see where to aim!
  if (typeof getJuggernautTankBox004 === "function") {
    const tb = getJuggernautTankBox004(e);
    const heroBehind = typeof hero !== "undefined" && hero &&
      ((facing === 1 && (hero.x + hero.w * 0.5) < cx) || (facing === -1 && (hero.x + hero.w * 0.5) > cx));
    const pulse = 0.5 + 0.5 * Math.sin(now * 7.5);
    const tcx = facing === 1 ? (e.x + 12) : (e.x + e.w - 12);
    const tcy = e.y + 24;
    ctx.save();
    ctx.strokeStyle = (e.tankHitFlashTimer || 0) > 0
      ? "rgba(255, 255, 255, 0.95)"
      : `rgba(74, 222, 128, ${(heroBehind ? 0.65 : 0.28) + 0.25 * pulse})`;
    ctx.lineWidth = heroBehind ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.arc(tcx, tcy, heroBehind ? (15 + pulse * 3) : 13, 0, Math.PI * 2);
    ctx.stroke();
    if (heroBehind) {
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#bbf7d0";
      ctx.fillText("TANK!", tcx, tcy - 18);
    }
    ctx.restore();
  }

  // Attack telegraphs & long Gatling Spin-Up progress bar
  if (e.state === "FUME_WINDUP") {
    const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.72));
    UBRender.drawTelegraphGlint(ctx, cx + facing * (e.w * 0.62), e.y + e.h * 0.58, "#4ade80", p, 16);
  } else if (e.state === "GATLING_SETUP") {
    const dur = (typeof BOOK004_BOSS_CFG !== "undefined" && BOOK004_BOSS_CFG.gatlingSetupSec) || 2.25;
    const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / dur));
    UBRender.drawTelegraphGlint(ctx, cx + facing * (e.w * 0.64), e.y + e.h * 0.60, "#f59e0b", p, 18);

    // Overhead spin-up warning bar so player has time to hop onto upper platforms!
    const bw = 112, bh = 7;
    const bx = Math.round(cx - bw * 0.5);
    const by = Math.round(e.y - 38);
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = p > 0.75 ? "#ef4444" : "#f59e0b";
    ctx.fillRect(bx + 1, by + 1, Math.round((bw - 2) * p), bh - 2);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef08a";
    ctx.fillText("GATLING SPIN-UP 機槍預熱!", cx, by - 3);
    ctx.restore();
  } else if (e.state === "GATLING_FIRE" && (e.burstRemaining || 0) > 0) {
    ctx.save();
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`GATLING ${e.burstRemaining}/60`, cx, e.y - 34);
    ctx.restore();
  }

  // Frontal armor-deflect hint when player shoots his armored chest instead of his green back tank
  if ((e.armorHintTimer || 0) > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, e.armorHintTimer * 1.2);
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#4ade80";
    ctx.fillText("ARMOR! HIT GREEN TANK 射擊背後毒氣罐!", cx, e.y - 48);
    ctx.restore();
  }

  UBRender.drawHpBar(
    ctx,
    cx,
    e.y - 18,
    164,
    e.hp,
    e.maxHp,
    (e.stunTimer || 0) > 0 ? "#fde047" : "#22c55e",
    { h: 7, border: true, label: e.name || "THE JUGGERNAUT 毒氣重裝兵", labelColor: "#dcfce7" }
  );
  if ((e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") drawEnemyStunStars(e);
  return true;
}

function drawEnemyProjectiles004(scr) {
  if (!scr) return;
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);

  // Extended billowing Toxic Green Fume clouds (Juggernaut Attack 1)
  for (const f of (scr.toxicFumes || [])) {
    const ratio = Math.max(0, Math.min(1, (f.life || 0) / Math.max(0.01, f.maxLife || 1)));
    const alpha = Math.min(0.86, ratio * 1.45);
    const r = f.r || 24;
    const swirlX = Math.cos(now * 5 + (f.seed || 0)) * 4;
    const swirlY = Math.sin(now * 4 + (f.seed || 0)) * 3;

    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(f.x + swirlX, f.y + swirlY, r * 0.15, f.x, f.y, r);
    grad.addColorStop(0, "rgba(190, 242, 100, 0.92)");
    grad.addColorStop(0.45, "rgba(74, 222, 128, 0.72)");
    grad.addColorStop(0.82, "rgba(22, 101, 52, 0.45)");
    grad.addColorStop(1, "rgba(22, 101, 52, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Secondary swirling toxic lobe for rich fume texture
    ctx.fillStyle = "rgba(134, 239, 172, 0.35)";
    ctx.beginPath();
    ctx.arc(f.x - swirlX * 1.6, f.y - r * 0.25, r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const b of (scr.enemyBullets || [])) {
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    const isJugg = b.kind === "juggernaut_round";
    const isBoss = b.kind === "boss_laser";
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(b.angle || Math.atan2(b.vy || 0, b.vx || 1));

    ctx.fillStyle = isJugg ? "rgba(251, 191, 36, 0.42)" : (isBoss ? "rgba(244, 63, 94, 0.35)" : "rgba(56, 189, 248, 0.35)");
    ctx.fillRect(-b.w * 0.85, -b.h * 0.8, b.w * 1.5, b.h * 1.6);

    ctx.fillStyle = isJugg ? "#f59e0b" : (isBoss ? "#fb7185" : "#38bdf8");
    ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-b.w * 0.2, -b.h * 0.25, b.w * 0.65, b.h * 0.5);
    ctx.restore();
  }

  for (const m of (scr.mortars || [])) {
    const pulse = 0.65 + 0.35 * Math.sin((m.timer || 0) * 24);
    ctx.save();
    ctx.translate(m.x, m.y);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, (m.r || 10) * 1.8);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.45, `rgba(244, 63, 94, ${0.85 * pulse})`);
    glow.addColorStop(1, "rgba(244, 63, 94, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, (m.r || 10) * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#fda4af";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, (m.r || 10) * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawMallRoamingHelper004() {
  const cw = (typeof canvas !== "undefined" && canvas && canvas.width) ? canvas.width : W;
  const isPortrait = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) || cw < 700;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const lines = [
    { lang: "EN", color: "#bae6fd", text: "1. Jump over an escalator to reach behind it (works mid-ride too!)." },
    { lang: "EN", color: "#bae6fd", text: "2. Press S / DOWN at the top of an escalator to ride downwards." },
    { lang: "繁", color: "#fef08a", text: "1. 跳過電扶梯可前往後方區域（搭乘途中亦可跳躍過去）。" },
    { lang: "繁", color: "#fef08a", text: "2. 在電扶梯頂端按 [S / 下] 即可向下搭乘。" },
    { lang: "日", color: "#bbf7d0", text: "1. エスカレーターを飛び越えると奥のエリアへ行けます（乗車中も可）。" },
    { lang: "日", color: "#bbf7d0", text: "2. エスカレーターの上端で [S / 下] を押すと下りられます。" }
  ];

  const boxW = isPortrait ? Math.max(280, cw - 24) : 498;
  const boxX = Math.round((cw - boxW) * 0.5);
  const boxY = isPortrait ? 94 : 56;
  const headerH = 20;
  const rowH = isPortrait ? 15 : 15;
  const padBot = 7;
  const boxH = headerH + lines.length * rowH + padBot;

  ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  // Header strip
  ctx.fillStyle = "rgba(30, 58, 138, 0.72)";
  ctx.fillRect(boxX + 1, boxY + 1, boxW - 2, headerH - 1);
  ctx.font = "bold 10.5px sans-serif";
  ctx.fillStyle = "#38bdf8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "MALL GUIDE  •  商場移動提示  •  モール移動ガイド",
    boxX + boxW * 0.5,
    boxY + headerH * 0.5 + 0.5,
    boxW - 14
  );

  // Trilingual roaming tips
  ctx.textAlign = "left";
  ctx.font = isPortrait ? "10px sans-serif" : "10.5px sans-serif";
  let curY = boxY + headerH + 9;
  for (const item of lines) {
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, boxX + 10, curY, boxW - 20);
    curY += rowH;
  }

  ctx.restore();
}

// ============================================================================
// BOOK 004 STAGE RENDERER REGISTRATION
// ============================================================================

const stage004Renderer = {
  isDarkDungeon: () => false,

  drawPickup(p, bob) {
    if (p && (p.type === "coin" || p.type === "crown")) return drawStage004CoinsPickup(p, bob);
    if (p && p.type === "treasure") return drawStage004TreasurePickup(p, bob);
    return false;
  },

  drawEnemy(e) {
    if (!e) return false;
    if (e.kind === "aibot") return drawAiBotCommon004(e, false);
    if (e.kind === "mall_boss") return drawJuggernautBoss004(e);
    if (e.kind === "man_with_flyer") return drawManWithFlyer004(e);
    if (e.kind === "flyer_drone") return true; // Rendered in drawFront above escalators & hero
    if (e.kind === "shielded_man") return drawShieldedMan004(e);
    return false;
  },

  drawBack(scr) {
    UBRender.captureTransform();
    UBRender.ensureHeroSpawnValid(scr);

    const worldW = scr?.worldW || BOOK004_CFG.worldW;
    const worldH = scr?.worldH || BOOK004_CFG.worldH;

    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 0, worldW, worldH);

    const bgImg = getAssets004()?.getMallBg(scr?.bgTemplate);
    if (bgImg) {
      if (bgImg._preCropped004) {
        ctx.drawImage(bgImg, 0, 0, worldW, worldH);
      } else {
        const iw = bgImg.naturalWidth || bgImg.width || 2336;
        const ih = bgImg.naturalHeight || bgImg.height || 1752;
        const sx = Math.round(iw * 0.022);
        const sw = Math.round(iw * 0.955);
        const sh = Math.round(ih * 0.975);
        ctx.drawImage(bgImg, sx, 0, sw, sh, 0, 0, worldW, worldH);
      }
    }
  },

  drawLandscape(scr) {
    if (!scr) return;
    UBRender.captureTransform();

    // 1. Subtle polished floor trim & tactical benches/kiosks (mall background artwork provides full architecture!)
    for (const s of (scr.solids || [])) {
      if (s.isBoundary) continue;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
      ctx.fillRect(s.x, s.y, s.w, 3);
      ctx.restore();
    }

    for (const p of (scr.oneWay || [])) {
      if (p.isEscalatorBridge) continue;
      ctx.save();
      if (p.kind === "skybridge") {
        ctx.fillStyle = "rgba(30, 41, 59, 0.88)";
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      } else {
        // Mall wooden bench / display island platform
        ctx.fillStyle = "#92400e";
        ctx.fillRect(p.x, p.y, p.w, 8);
        ctx.fillStyle = "#d97706";
        ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 3);
        ctx.fillStyle = "#334155";
        ctx.fillRect(p.x + 8, p.y + 8, 5, 16);
        ctx.fillRect(p.x + p.w - 13, p.y + 8, 5, 16);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(p.x, p.y, p.w, 8);
      }
      ctx.restore();
    }

    // 2. Escalator BACK layers (rear + steps); if hero is NOT inside this escalator, draw glass + metal here too
    //    so walking past an escalator on 1F never puts the background escalator truss over the hero's head!
    for (const esc of (scr.escalators || [])) {
      drawEscalatorGeometry004(esc, "BACK");
      if (!isHeroInsideEscalatorRenderZone004(esc)) {
        drawEscalatorGeometry004(esc, "FRONT");
      }
    }
  },

  drawFront(scr) {
    UBRender.captureTransform();
    if (!scr) return;

    // 1. Render multi-frame death animations for defeated AI Bots & The Juggernaut Boss
    for (const e of (scr.enemies || [])) {
      if (!e || (e.alive && e.hp > 0)) continue;
      if (e.kind === "aibot" && (e.deathTimer || 0) > 0) {
        drawAiBotCommon004(e, false);
      } else if (e.kind === "mall_boss") {
        drawJuggernautBoss004(e);
      }
    }

    // 2. Deployed Flyer Drones, Juggernaut Extended Toxic Fumes & Enemy bullets
    drawDeployedFlyerDrones004(scr);
    drawEnemyProjectiles004(scr);

    // 3. Escalator FRONT layers (glass balustrade + metal side cover) OVER the hero when riding inside!
    for (const esc of (scr.escalators || [])) {
      if (isHeroInsideEscalatorRenderZone004(esc)) {
        drawEscalatorGeometry004(esc, "FRONT");
      }
    }

    // 4. Compact Book-3-style Poison status pill (if hit by Juggernaut toxic fume)
    const camX = (typeof GAME_CAMERA !== "undefined" && GAME_CAMERA.active) ? GAME_CAMERA.x : 0;
    const camY = (typeof GAME_CAMERA !== "undefined" && GAME_CAMERA.active) ? GAME_CAMERA.y : 0;
    const isPortrait = typeof W === "number" && typeof H === "number" && H > W;
    const pillTop = camY + (isPortrait ? 86 : 48);
    const pillLeft = camX + 10;
    const isPoisoned = typeof hero !== "undefined" && hero && hero.poisoned && typeof game !== "undefined" && game.state === "PLAY";

    const drawMiniStatusPill004 = (x, y, text, bg, border, fg, alpha = 0.88) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 9px monospace";
      const tw = Math.ceil(ctx.measureText(text).width);
      const pw = tw + 12;
      const ph = 15;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, pw, ph);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, pw, ph);
      ctx.fillStyle = fg;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x + 6, y + ph * 0.5 + 0.5);
      ctx.restore();
      return pw;
    };

    if (isPoisoned) {
      const sec = Math.ceil(Math.max(0, Number(hero.poisonTimer ?? 15)));
      drawMiniStatusPill004(pillLeft, pillTop, `PSN ${sec}s`, "rgba(20, 83, 45, 0.84)", "#4ade80", "#bbf7d0");
    }
    if (scr && scr.poisonHealedBannerTimer > 0) {
      drawMiniStatusPill004(
        pillLeft, pillTop + (isPoisoned ? 18 : 0),
        "CURED 毒解除",
        "rgba(6, 78, 59, 0.84)", "#34d399", "#a7f3d0",
        Math.min(0.92, scr.poisonHealedBannerTimer * 1.4)
      );
    }

    // 4b. Book 04 Start-Room Trilingual Mall Roaming Helper (JP / EN / ZH-Hant)
    if (scr && scr.roomType === "START" && typeof game !== "undefined" && game.state === "PLAY") {
      drawMallRoamingHelper004();
    }

    // 5. Screen-pinned Mall Concourse Header
    drawNotebookHeaderOverlay(true, "MEGA MALL 巨型商場 メガモール", "#38bdf8", {
      pinned: true,
      floorPrefix: "MALL",
      shortTitle: "MALL",
      bossLabel: "3F SKY DECK 毒氣重裝兵 首領戰",
      boxFill: "rgba(15, 23, 42, 0.80)",
      boxStroke: "rgba(56, 189, 248, 0.55)",
      textColor: "rgba(241, 245, 249, 0.95)"
    });
  }
};

UBRender.registerRenderer("004", stage004Renderer);
