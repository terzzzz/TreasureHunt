// Stages/005/enemies005.js // Book 05 (Limestone Cavern) Enemy & Vampire Bat Lord AI
"use strict";

const BOOK005_BAT_CFG = Object.freeze({
  triggerRangeX: 340,
  triggerRangeY: 360,
  hoverPatrolSpeed: 38,     // -35% from 58
  telegraphSec: 0.42,
  swoopSpeed: 153,          // -35% from 235
  swoopMaxSec: 1.05,
  cooldownSec: 2.00,
  returnSpeed: 88,          // -35% from 135
  baseDmg: 3.6,             // -40% from 6 (rounds to 4 HP at 1x atkMult)
  deathDurationSec: 0.90
});

const BOOK005_SPIDER_CFG = Object.freeze({
  ceilingSpeed: 54,
  groundChaseSpeed: 98,
  detectRangeX: 340,
  webWindupSec: 0.46,
  webShootFollowSec: 0.24,
  webCooldownSec: 2.40,
  webSpeed: 151,            // -30% from 215
  baseWebDmg: 4,            // -50% from 8
  spearRangeX: 64,
  spearDurSec: 0.56,
  spearHitStartSec: 0.20,
  spearHitEndSec: 0.38,
  spearCooldownSec: 1.15,
  baseSpearDmg: 13,
  deathDurationSec: 1.15
});

const BOOK005_GARGOYLE_CFG = Object.freeze({
  awakenRangeX: 195,
  awakenRangeY: 100,
  awakenSec: 0.48,
  chaseSpeed: 76,
  lungeRangeX: 155,
  lungeWindupSec: 0.50,
  lungeVx: 245,
  lungeVy: -275,
  recoverSec: 1.35,
  baseDmg: 14,
  petrifiedDmgMult: 0.50, // Takes 50% reduced chip damage while stone!
  deathDurationSec: 0.95
});

const BOOK005_BOSS_CFG = Object.freeze({
  hoverSpeed: 64,           // -30% from 92
  hoverSec: 1.35,
  ambushHideSec: 0.85,
  ambushTelegraphSec: 0.56,
  ambushSwoopSec: 1.64,     // 1.15 / 0.70 -> -30% swoop arc fly speed
  sonicWindupSec: 0.55,
  sonicWaveCount: 3,
  sonicWaveIntervalSec: 0.56,
  volleyWindupSec: 0.58,
  volleyCastSec: 0.48,
  volleyCount: 5,
  volleySpreadRad: 1.18,
  featherSpeed: 295,
  baseFeatherDmg: 4,        // -60% from 10
  swarmCallSec: 0.72,
  baseSwoopDmg: 5.6,        // -60% from 14 (rounds to 6 HP at 1x atkMult)
  baseRingDmg: 4.8,         // -60% from 12 (rounds to 5 HP at 1x atkMult)
  ringSpeed: 185,
  ringMaxRadius: 430,
  ringGapCount: 3,
  ringGapWidthRad: 0.72,
  deathDurationSec: 1.90
});

// ============================================================================
// 1. CAVE BAT (Roosts concealed inside ceilingOverhangs[], swoops on hero)
// ============================================================================

function stepCaveBat005(e, scr, atkMult = 1, playerSawEnemy = true) {
  if (!e || e.kind !== "cave_bat") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);
  if (!e.alive || e.hp <= 0) return true;

  e.wingPhase = (e.wingPhase || 0) + dt * (e.state === "ROOST" ? 2.5 : 14);
  if ((e.swoopCooldown || 0) > 0) e.swoopCooldown = Math.max(0, e.swoopCooldown - dt);

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : e.roostX;
  const heroCy = hasHero ? (hero.y + (hero.h || 50) * 0.45) : e.roostY + 120;
  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  const dx = heroCx - cx;
  const dy = heroCy - cy;

  if (e.state === "HOVER_PATROL") {
    // Mid-air visible patrol bats flying across cavern lanes
    const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : (BOOK005_CFG.wallW + 40);
    const maxX = Number.isFinite(e.patrolMaxX) ? e.patrolMaxX : (scr.worldW - BOOK005_CFG.wallW - e.w - 40);
    e.facing = e.facing === -1 ? -1 : 1;
    e.x += e.facing * BOOK005_BAT_CFG.hoverPatrolSpeed * dt;
    if (e.x <= minX) { e.x = minX; e.facing = 1; }
    else if (e.x >= maxX) { e.x = maxX; e.facing = -1; }
    e.y = (e.roostY ?? cy) - e.h * 0.5 + Math.sin(e.wingPhase * 0.55) * 18;
    if (hasHero && (e.swoopCooldown || 0) <= 0 &&
        Math.abs(dx) <= BOOK005_BAT_CFG.triggerRangeX &&
        Math.abs(dy) <= BOOK005_BAT_CFG.triggerRangeY &&
        (playerSawEnemy || Math.abs(dx) <= 260)) {
      e.state = "TELEGRAPH";
      e.stateTimer = BOOK005_BAT_CFG.telegraphSec;
      e.facing = dx < 0 ? -1 : 1;
      SFX?.beep?.(680, 0.08, "triangle", 0.05, 920);
    }
    return true;
  }

  if (e.state === "ROOST" || e.state === "PATROL") {
    if (e.startsAirborne) {
      e.state = "HOVER_PATROL";
      return true;
    }
    e.state = "ROOST";
    e.x = (e.roostX ?? cx) - e.w * 0.5;
    e.y = (e.roostY ?? cy) - e.h * 0.5;
    if (hasHero && (e.swoopCooldown || 0) <= 0 &&
        Math.abs(dx) <= BOOK005_BAT_CFG.triggerRangeX &&
        Math.abs(dy) <= BOOK005_BAT_CFG.triggerRangeY &&
        (playerSawEnemy || Math.abs(dx) <= 240)) {
      e.state = "TELEGRAPH";
      e.stateTimer = BOOK005_BAT_CFG.telegraphSec;
      e.facing = dx < 0 ? -1 : 1;
      SFX?.beep?.(680, 0.08, "triangle", 0.05, 920);
    }
    return true;
  }

  if (e.state === "TELEGRAPH") {
    e.stateTimer -= dt;
    e.facing = dx < 0 ? -1 : 1;
    if (e.stateTimer <= 0) {
      e.state = "SWOOP";
      e.stateTimer = BOOK005_BAT_CFG.swoopMaxSec;
      const dist = Math.max(1, Math.hypot(dx, dy));
      e.swoopVx = (dx / dist) * BOOK005_BAT_CFG.swoopSpeed;
      e.swoopVy = (dy / dist) * BOOK005_BAT_CFG.swoopSpeed;
      SFX?.beep?.(480, 0.10, "sawtooth", 0.06, 260);
    }
    return true;
  }

  if (e.state === "SWOOP") {
    e.stateTimer -= dt;
    e.x += (e.swoopVx || 0) * dt;
    e.y += (e.swoopVy || 0) * dt + Math.sin(e.wingPhase) * 18 * dt;
    e.x = Math.max(BOOK005_CFG.wallW + 6, Math.min(scr.worldW - BOOK005_CFG.wallW - e.w - 6, e.x));
    e.y = Math.max((scr.ceilingH || BOOK005_CFG.ceilingH) + 4, Math.min(scr.worldH - BOOK005_CFG.floorH - e.h - 4, e.y));

    if (hasHero && (hero.invulnTimer || 0) <= 0 && rectsOverlap(e, hero)) {
      const dmg = Math.max(2, Math.round(BOOK005_BAT_CFG.baseDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      damageHero(dmg, e.swoopVx >= 0 ? 1 : -1, 0.42, 0.12, e);
      e.state = "COOLDOWN";
      e.stateTimer = BOOK005_BAT_CFG.cooldownSec;
      e.swoopCooldown = BOOK005_BAT_CFG.cooldownSec;
      return true;
    }

    if (e.stateTimer <= 0) {
      e.state = "COOLDOWN";
      e.stateTimer = 1.25;
      e.swoopCooldown = 1.8;
    }
    return true;
  }

  // COOLDOWN: return gently toward roost inside the stalactite overhang
  const rx = (e.roostX ?? cx) - cx;
  const ry = (e.roostY ?? cy) - cy;
  const rDist = Math.hypot(rx, ry);
  if (rDist <= 10) {
    e.state = "ROOST";
  } else {
    const step = Math.min(rDist, BOOK005_BAT_CFG.returnSpeed * dt);
    e.x += (rx / rDist) * step;
    e.y += (ry / rDist) * step;
  }
  e.stateTimer = Math.max(0, (e.stateTimer || 0) - dt);
  return true;
}

// ============================================================================
// 2. SPIDER-HUMAN HYBRID (Phase 1 Ceiling Webs -> Phase 2 Ground Spear!)
// ============================================================================

function spawnSpiderWeb005(scr, shooter, atkMult = 1) {
  if (!scr || !shooter) return;
  if (!Array.isArray(scr.enemyWebs)) scr.enemyWebs = [];

  const sx = shooter.x + shooter.w * 0.5;
  const sy = shooter.y + shooter.h * 0.72;
  const hasHero = typeof hero !== "undefined" && hero;
  const tx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : sx;
  const ty = hasHero ? (hero.y + (hero.h || 50) * 0.45) : (sy + 180);
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const dmg = Math.max(2, Math.round(BOOK005_SPIDER_CFG.baseWebDmg * (Number.isFinite(atkMult) ? atkMult : 1)));

  scr.enemyWebs.push({
    ownerRef: shooter,
    x: sx,
    y: sy,
    r: 9,
    vx: (dx / dist) * BOOK005_SPIDER_CFG.webSpeed,
    vy: (dy / dist) * BOOK005_SPIDER_CFG.webSpeed,
    damage: dmg,
    life: 3.0
  });
  SFX?.beep?.(420, 0.09, "triangle", 0.06, 220);
}

function stepSpiderHybrid005(e, scr, atkMult = 1, playerSawEnemy = true) {
  if (!e || e.kind !== "spider_hybrid") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);
  if (!e.alive || e.hp <= 0) return true;

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : (scr.worldW * 0.5);
  const heroFy = hasHero ? (hero.y + (hero.h || 50)) : -999;
  const cx = e.x + e.w * 0.5;
  const dx = heroCx - cx;
  const absDx = Math.abs(dx);

function findSupportingSurface005(scr, cx, footY, tolerance = 28) {
  let best = null;
  const check = (s, isSolid) => {
    if (!s || s.isCeiling) return;
    if (isSolid && s.w <= 48 && s.h > 200) return;
    if (cx < s.x || cx > s.x + s.w) return;
    if (s.y < footY - 12 || s.y > footY + tolerance) return;
    if (!best || s.y < best.y) {
      best = { y: s.y, minX: s.x, maxX: s.x + s.w };
    }
  };
  for (const s of (scr.solids || [])) check(s, true);
  for (const s of (scr.oneWay || [])) check(s, false);
  return best;
}

  // Phase 2 transition: fall from ceiling to the ledge/floor below & flip upright!
  if (e.phase === "FALLING") {
    e.isFlying = false;
    e.vx = 0;
    e.vy = Math.min((e.vy || 0) + 1180 * dt, 760);
    e.y += e.vy * dt;
    const surf = findSupportingSurface005(scr, cx, e.y + e.h, 28);
    const fallbackY = scr.worldH - BOOK005_CFG.floorH;
    if (surf !== null && e.vy >= 0) {
      e.y = surf.y - e.h;
      e.vy = 0;
      e.floorY = surf.y;
      e.phase = "GROUND";
      e.state = "PATROL";
      e.patrolMinX = Math.max(BOOK005_CFG.wallW + 10, surf.minX + 6);
      e.patrolMaxX = Math.min(scr.worldW - BOOK005_CFG.wallW - e.w - 10, Math.max(e.patrolMinX, surf.maxX - e.w - 6));
      if (typeof spawnParticles === "function") spawnParticles(cx, surf.y - 4, "#e2e8f0", 10, 140);
      SFX?.beep?.(140, 0.14, "sawtooth", 0.08, 68);
    } else if (e.y + e.h >= fallbackY) {
      e.y = fallbackY - e.h;
      e.vy = 0;
      e.floorY = fallbackY;
      e.phase = "GROUND";
      e.state = "PATROL";
      e.patrolMinX = BOOK005_CFG.wallW + 14;
      e.patrolMaxX = scr.worldW - BOOK005_CFG.wallW - e.w - 14;
    }
    return true;
  }

  // PHASE 1: Inverted clinging to the ceiling, firing telegraphed spider webs
  if (e.phase === "CEILING") {
    e.y = (scr.ceilingH || BOOK005_CFG.ceilingH);
    if ((e.shootCooldown || 0) > 0) e.shootCooldown = Math.max(0, e.shootCooldown - dt);

    if (e.state === "WEB_WINDUP") {
      e.vx = 0;
      e.facing = dx < 0 ? -1 : 1;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        spawnSpiderWeb005(scr, e, atkMult);
        e.state = "WEB_SHOOT";
        e.stateTimer = BOOK005_SPIDER_CFG.webShootFollowSec;
        e.shootCooldown = BOOK005_SPIDER_CFG.webCooldownSec;
      }
      return true;
    }

    if (e.state === "WEB_SHOOT") {
      e.vx = 0;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = "PATROL";
      }
      return true;
    }

    const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : 80;
    const maxX = Number.isFinite(e.patrolMaxX) ? e.patrolMaxX : (scr.worldW - 80 - e.w);
    e.facing = e.facing === -1 ? -1 : 1;
    e.vx = e.facing * BOOK005_SPIDER_CFG.ceilingSpeed;
    e.x += e.vx * dt;
    if (e.x <= minX) { e.x = minX; e.facing = 1; }
    else if (e.x >= maxX) { e.x = maxX; e.facing = -1; }
    e.animTimer = (e.animTimer || 0) + dt * 6;

    const heroCy = hasHero ? (hero.y + (hero.h || 50) * 0.5) : -999;
    const absDy = Math.abs(heroCy - (e.y + e.h * 0.5));
    if (hasHero && (e.shootCooldown || 0) <= 0 && absDx <= BOOK005_SPIDER_CFG.detectRangeX && absDy <= 245 && (playerSawEnemy || absDx <= 280)) {
      e.state = "WEB_WINDUP";
      e.stateTimer = BOOK005_SPIDER_CFG.webWindupSec;
      e.facing = dx < 0 ? -1 : 1;
      SFX?.beep?.(540, 0.08, "triangle", 0.05, 700);
    }
    return true;
  }

  // PHASE 2: Aggressive upright ground spear melee + occasional medium-range spider-web shots
  if ((e.attackCooldown || 0) > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
  if ((e.shootCooldown || 0) > 0) e.shootCooldown = Math.max(0, e.shootCooldown - dt);
  const curSurf = findSupportingSurface005(scr, e.x + e.w * 0.5, e.y + e.h, 28);
  if (!curSurf) {
    e.phase = "FALLING";
    e.vy = 40;
    e.vx = 0;
    e.state = "PATROL";
    return true;
  }
  e.y = curSurf.y - e.h;
  e.floorY = curSurf.y;
  const ledgeMinX = Math.max(BOOK005_CFG.wallW + 10, curSurf.minX + 4);
  const ledgeMaxX = Math.min(scr.worldW - BOOK005_CFG.wallW - e.w - 10, Math.max(ledgeMinX, curSurf.maxX - e.w - 4));

  if (e.state === "WEB_WINDUP") {
    e.vx = 0;
    e.facing = dx < 0 ? -1 : 1;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      spawnSpiderWeb005(scr, e, atkMult);
      e.state = "WEB_SHOOT";
      e.stateTimer = BOOK005_SPIDER_CFG.webShootFollowSec;
      e.shootCooldown = BOOK005_SPIDER_CFG.webCooldownSec + 0.6;
    }
    return true;
  }

  if (e.state === "WEB_SHOOT") {
    e.vx = 0;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "PATROL";
    }
    return true;
  }

  if (e.state === "ATTACK") {
    e.vx = 0;
    e.attackAnimTimer = (e.attackAnimTimer || 0) + dt;
    const t = e.attackAnimTimer;
    if (hasHero && !e.struckThisSwing && t >= BOOK005_SPIDER_CFG.spearHitStartSec && t <= BOOK005_SPIDER_CFG.spearHitEndSec && (hero.invulnTimer || 0) <= 0) {
      const dir = e.facing === -1 ? -1 : 1;
      const spearBox = {
        x: dir === 1 ? (e.x + e.w * 0.4) : (e.x - 38),
        y: e.y + 8,
        w: e.w * 0.6 + 38,
        h: e.h - 14
      };
      if (rectsOverlap(spearBox, hero)) {
        e.struckThisSwing = true;
        const dmg = Math.max(8, Math.round(BOOK005_SPIDER_CFG.baseSpearDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
        damageHero(dmg, dir, 0.72, 0.16, e);
        return true;
      }
    }
    if (t >= BOOK005_SPIDER_CFG.spearDurSec) {
      e.state = "PATROL";
      e.attackAnimTimer = 0;
      e.struckThisSwing = false;
      e.attackCooldown = BOOK005_SPIDER_CFG.spearCooldownSec;
    }
    return true;
  }

  const sameFloor = hasHero && Math.abs(heroFy - (e.y + e.h)) <= 84;
  if (sameFloor && absDx <= BOOK005_SPIDER_CFG.detectRangeX) {
    const dir = dx < 0 ? -1 : 1;
    e.facing = dir;
    if (absDx <= BOOK005_SPIDER_CFG.spearRangeX && (e.attackCooldown || 0) <= 0) {
      e.vx = 0;
      e.state = "ATTACK";
      e.attackAnimTimer = 0;
      e.struckThisSwing = false;
      SFX?.beep?.(320, 0.08, "sawtooth", 0.06, 170);
    } else if (absDx >= 130 && absDx <= 300 && (e.shootCooldown || 0) <= 0) {
      e.vx = 0;
      e.state = "WEB_WINDUP";
      e.stateTimer = BOOK005_SPIDER_CFG.webWindupSec;
      SFX?.beep?.(540, 0.08, "triangle", 0.05, 700);
    } else if (absDx > BOOK005_SPIDER_CFG.spearRangeX * 0.72) {
      e.vx = dir * BOOK005_SPIDER_CFG.groundChaseSpeed;
      e.x = Math.max(ledgeMinX, Math.min(ledgeMaxX, e.x + e.vx * dt));
      e.animTimer = (e.animTimer || 0) + dt * 10;
    } else {
      e.vx = 0;
    }
  } else {
    e.facing = e.facing === -1 ? -1 : 1;
    e.vx = e.facing * 60;
    e.x += e.vx * dt;
    if (e.x <= ledgeMinX) { e.x = ledgeMinX; e.facing = 1; }
    else if (e.x >= ledgeMaxX) { e.x = ledgeMaxX; e.facing = -1; }
    e.animTimer = (e.animTimer || 0) + dt * 7;
  }
  return true;
}

// ============================================================================
// 3. LIMESTONE GARGOYLE (Starts PETRIFIED with 50% dmg reduction, then lunge-slams)
// ============================================================================

function stepGargoyle005(e, scr, atkMult = 1) {
  if (!e || e.kind !== "gargoyle") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);
  if (!e.alive || e.hp <= 0) return true;

  if ((e.attackCooldown || 0) > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : (e.x + e.w * 0.5);
  const heroFy = hasHero ? (hero.y + (hero.h || 50)) : -999;
  const cx = e.x + e.w * 0.5;
  const dx = heroCx - cx;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(heroFy - (e.y + e.h));

  if (e.petrified || e.state === "PETRIFIED") {
    e.vx = 0;
    e.petrified = true;
    e.state = "PETRIFIED";
    if (hasHero && absDx <= BOOK005_GARGOYLE_CFG.awakenRangeX && absDy <= BOOK005_GARGOYLE_CFG.awakenRangeY) {
      e.petrified = false;
      e.state = "AWAKEN";
      e.stateTimer = BOOK005_GARGOYLE_CFG.awakenSec;
      e.facing = dx < 0 ? -1 : 1;
      if (typeof spawnParticles === "function") spawnParticles(cx, e.y + e.h * 0.4, "#94a3b8", 12, 145);
      SFX?.beep?.(210, 0.16, "sawtooth", 0.08, 95);
    }
    return true;
  }

  if (e.state === "AWAKEN") {
    e.vx = 0;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "PATROL";
      e.attackCooldown = 0.5;
    }
    return true;
  }

  if (e.state === "LUNGE_WINDUP") {
    e.vx = 0;
    e.facing = dx < 0 ? -1 : 1;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "LUNGE_SLAM";
      e.lungeVx = e.facing * BOOK005_GARGOYLE_CFG.lungeVx;
      e.lungeVy = BOOK005_GARGOYLE_CFG.lungeVy;
      SFX?.beep?.(180, 0.14, "sawtooth", 0.09, 75);
    }
    return true;
  }

  if (e.state === "LUNGE_SLAM") {
    e.lungeVy += 980 * dt;
    e.x += e.lungeVx * dt;
    e.y += e.lungeVy * dt;
    e.x = Math.max(BOOK005_CFG.wallW + 8, Math.min(scr.worldW - BOOK005_CFG.wallW - e.w - 8, e.x));

    if (hasHero && (hero.invulnTimer || 0) <= 0 && rectsOverlap(e, hero)) {
      const dmg = Math.max(8, Math.round(BOOK005_GARGOYLE_CFG.baseDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      damageHero(dmg, e.lungeVx >= 0 ? 1 : -1, 0.85, 0.20, e);
      e.state = "RECOVER";
      e.stateTimer = BOOK005_GARGOYLE_CFG.recoverSec;
      e.attackCooldown = BOOK005_GARGOYLE_CFG.recoverSec;
      return true;
    }

    const landY = typeof getSupportingFloorYAt === "function"
      ? getSupportingFloorYAt(scr, e.x + e.w * 0.5, e.y + e.h, 20)
      : null;
    if (e.lungeVy > 0 && landY !== null) {
      e.y = landY - e.h;
      e.lungeVy = 0;
      e.lungeVx = 0;
      e.state = "RECOVER";
      e.stateTimer = BOOK005_GARGOYLE_CFG.recoverSec;
      e.attackCooldown = BOOK005_GARGOYLE_CFG.recoverSec;
      if (typeof game !== "undefined" && Array.isArray(game.shockwaves)) {
        game.shockwaves.push({ x: e.x + e.w * 0.5, y: landY, radius: 10, maxRadius: 56, life: 0.22, maxLife: 0.22 });
      }
      if (typeof spawnParticles === "function") spawnParticles(e.x + e.w * 0.5, landY - 4, "#a8a29e", 10, 130);
    }
    return true;
  }

  if (e.state === "RECOVER") {
    e.vx = 0;
    if (typeof snapEnemyToGround === "function") snapEnemyToGround(scr, e);
    if ((e.stateTimer -= dt) <= 0) e.state = "PATROL";
    return true;
  }

  // PATROL / CHASE
  if (typeof snapEnemyToGround === "function") snapEnemyToGround(scr, e);
  if (hasHero && absDx <= BOOK005_GARGOYLE_CFG.lungeRangeX && absDy <= 120 && (e.attackCooldown || 0) <= 0) {
    e.state = "LUNGE_WINDUP";
    e.stateTimer = BOOK005_GARGOYLE_CFG.lungeWindupSec;
    e.facing = dx < 0 ? -1 : 1;
    e.vx = 0;
  } else if (hasHero && absDx <= 280 && absDy <= 110) {
    const dir = dx < 0 ? -1 : 1;
    e.facing = dir;
    e.vx = dir * BOOK005_GARGOYLE_CFG.chaseSpeed;
    const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : 36;
    const maxX = Number.isFinite(e.patrolMaxX) ? e.patrolMaxX : (scr.worldW - 36 - e.w);
    e.x = Math.max(minX, Math.min(maxX, e.x + e.vx * dt));
    e.animTimer = (e.animTimer || 0) + dt * 7;
  }
  return true;
}

// ============================================================================
// 4. BOSS: CRIMSON VAMPIRE BAT LORD (Always-Flying 4-Move Aerial Kit)
//    1) Ceiling Ambush Dive          2) Sonic Echo Rings
//    3) Crimson Feather/Fang Volley  4) Swarm Call (60% / 30% HP)
// ============================================================================

function spawnBossFeatherVolley005(scr, boss, atkMult = 1) {
  if (!scr || !boss) return;
  if (!Array.isArray(scr.bloodFeathers)) scr.bloodFeathers = [];

  const cx = boss.x + boss.w * 0.5;
  const cy = boss.y + boss.h * 0.58;
  const hasHero = typeof hero !== "undefined" && hero;
  const hx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : cx;
  const hy = hasHero ? (hero.y + (hero.h || 50) * 0.5) : (scr.worldH - 90);
  // Center the 5-projectile downward fan roughly toward the hero, clamped downward!
  const rawAng = Math.atan2(Math.max(40, hy - cy), hx - cx);
  const centerAng = Math.max(Math.PI * 0.24, Math.min(Math.PI * 0.76, rawAng));
  const count = BOOK005_BOSS_CFG.volleyCount;
  const halfSpread = BOOK005_BOSS_CFG.volleySpreadRad * 0.5;
  const speed = BOOK005_BOSS_CFG.featherSpeed;
  const dmg = Math.max(2, Math.round(BOOK005_BOSS_CFG.baseFeatherDmg * (Number.isFinite(atkMult) ? atkMult : 1)));

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? (i / (count - 1)) : 0.5;
    const ang = centerAng - halfSpread + t * BOOK005_BOSS_CFG.volleySpreadRad;
    scr.bloodFeathers.push({
      ownerRef: boss,
      x: cx + Math.cos(ang) * 20,
      y: cy + Math.sin(ang) * 16,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r: 7,
      damage: dmg,
      life: 2.8
    });
  }
  if (typeof spawnParticles === "function") spawnParticles(cx, cy, "#f43f5e", 14, 175);
  SFX?.beep?.(690, 0.14, "sawtooth", 0.09, 240);
}

function summonBossBatSwarm005(scr, boss, transitions) {
  if (!scr || !Array.isArray(scr.enemies)) return;
  const ovs = Array.isArray(scr.ceilingOverhangs) && scr.ceilingOverhangs.length > 0
    ? scr.ceilingOverhangs
    : [{ x: 120, w: 180, h: 100 }, { x: 680, w: 180, h: 100 }];

  for (let i = 0; i < 2; i++) {
    const ov = ovs[(i + (boss.swarm60Done ? 1 : 0)) % ovs.length];
    const rx = Math.round(ov.x + ov.w * (i === 0 ? 0.35 : 0.65));
    const ry = (scr.ceilingH || BOOK005_CFG.ceilingH) + Math.round((ov.h || 100) * 0.34);
    const bat = createEnemyInstance005("cave_bat", rx, ry, ov.x + 16, ov.x + ov.w - 16, transitions || 10, false);
    bat.state = "TELEGRAPH";
    bat.stateTimer = 0.55;
    scr.enemies.push(bat);
  }
  SFX?.beep?.(720, 0.22, "sawtooth", 0.10, 320);
}

function stepVampireBoss005(e, scr, atkMult = 1) {
  if (!e || e.kind !== "vampire_boss") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);
  // Enforce ALWAYS airborne — Crimson Bat Lord never stands or walks on the floor!
  e.isFlying = true;

  if (!e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD") {
    if (e.state !== "DYING" && e.state !== "DEAD") {
      e.hp = 0;
      e.alive = false;
      e.state = "DYING";
      e.deathTimer = 0;
      e.vx = 0;
      e.vy = 0;
      if (typeof game !== "undefined") {
        if (!game.bossDefeated && !e._bossScored005) {
          game.score = (game.score || 0) + (e.scoreValue || 6500);
        }
        e._bossScored005 = true;
        game.bossDefeated = true;
        game.shakeTimer = 0.55;
      }
      if (scr && scr.exit) scr.exit.lockedUntilBossDead = false;
      if (Array.isArray(scr?.enemyWebs)) scr.enemyWebs.length = 0;
      if (Array.isArray(scr?.sonicRings)) scr.sonicRings.length = 0;
      if (Array.isArray(scr?.bloodFeathers)) scr.bloodFeathers.length = 0;
      if (typeof spawnParticles === "function") spawnParticles(e.x + e.w * 0.5, e.y + e.h * 0.5, "#a855f7", 28, 220);
      SFX?.beep?.(140, 0.45, "sawtooth", 0.14, 48);
    }
    e.deathTimer = (e.deathTimer || 0) + dt;
    if (e.deathTimer >= BOOK005_BOSS_CFG.deathDurationSec) e.state = "DEAD";
    return true;
  }

  const flapSpeed = (e.state === "VOLLEY_WINDUP" || e.state === "VOLLEY_CAST") ? 21 : (e.state === "AMBUSH_SWOOP" ? 13 : 9.5);
  e.wingPhase = (e.wingPhase || 0) + dt * flapSpeed;
  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : (scr.worldW * 0.5);
  const heroCy = hasHero ? (hero.y + (hero.h || 50) * 0.5) : (scr.worldH - 120);
  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  const hpRatio = e.hp / Math.max(1, e.maxHp || 1150);
  const minAirY = (scr.ceilingH || BOOK005_CFG.ceilingH) + 8;
  const maxAirY = scr.worldH - BOOK005_CFG.floorH - e.h - 28;
  const clampAirBounds = (allowCeilingHide = false) => {
    e.x = Math.max(BOOK005_CFG.wallW + 10, Math.min(scr.worldW - BOOK005_CFG.wallW - e.w - 10, e.x));
    e.y = Math.max(allowCeilingHide ? (minAirY - 26) : minAirY, Math.min(maxAirY, e.y));
  };

  // Move 4: Swarm Call at 60% & 30% HP thresholds
  if (e.state === "HOVER" || e.state === "PATROL") {
    if (!e.swarm60Done && hpRatio <= 0.60) {
      e.swarm60Done = true;
      e.state = "SWARM_CALL";
      e.stateTimer = BOOK005_BOSS_CFG.swarmCallSec;
      summonBossBatSwarm005(scr, e, typeof game !== "undefined" ? game.transitions : 10);
      return true;
    }
    if (!e.swarm30Done && hpRatio <= 0.30) {
      e.swarm30Done = true;
      e.state = "SWARM_CALL";
      e.stateTimer = BOOK005_BOSS_CFG.swarmCallSec;
      summonBossBatSwarm005(scr, e, typeof game !== "undefined" ? game.transitions : 10);
      return true;
    }
  }

  if (e.state === "SWARM_CALL") {
    e.stateTimer -= dt;
    e.y += Math.sin(e.wingPhase * 0.8) * 13 * dt;
    clampAirBounds(false);
    if (e.stateTimer <= 0) {
      e.state = "HOVER";
      e.stateTimer = 0.85;
    }
    return true;
  }

  if (e.state === "AMBUSH_HIDE") {
    // Retreat upward behind a foreground ceiling overhang (-30% lerp speed)
    const gx = e.swoopOriginX - e.w * 0.5;
    const gy = (scr.ceilingH || BOOK005_CFG.ceilingH) - 18;
    e.x += (gx - e.x) * Math.min(1, dt * 4.2);
    e.y += (gy - e.y) * Math.min(1, dt * 4.2);
    clampAirBounds(true);
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "AMBUSH_TELEGRAPH";
      e.stateTimer = BOOK005_BOSS_CFG.ambushTelegraphSec;
      e.swoopTargetX = heroCx;
      e.swoopTargetY = heroCy;
      e.facing = heroCx < (e.x + e.w * 0.5) ? -1 : 1;
      SFX?.beep?.(820, 0.14, "square", 0.07, 460);
    }
    return true;
  }

  if (e.state === "AMBUSH_TELEGRAPH") {
    e.stateTimer -= dt;
    clampAirBounds(true);
    if (e.stateTimer <= 0) {
      e.state = "AMBUSH_SWOOP";
      e.swoopProgress = 0;
      e.swoopOriginX = e.x + e.w * 0.5;
      e.swoopOriginY = e.y + e.h * 0.5;
      e.hitDealt = false;
      SFX?.beep?.(360, 0.20, "sawtooth", 0.10, 120);
    }
    return true;
  }

  if (e.state === "AMBUSH_SWOOP") {
    e.swoopProgress = Math.min(1, (e.swoopProgress || 0) + dt / BOOK005_BOSS_CFG.ambushSwoopSec);
    const p = e.swoopProgress;
    // Sweeping parabolic arc across the cavern cathedral (stays airborne above the floor!)
    const endX = e.swoopOriginX > scr.worldW * 0.5 ? 160 : (scr.worldW - 160);
    const curCx = e.swoopOriginX + (endX - e.swoopOriginX) * p;
    const floorDip = scr.worldH - BOOK005_CFG.floorH - 92;
    const arcY = e.swoopOriginY + (floorDip - e.swoopOriginY) * Math.sin(p * Math.PI);
    e.x = curCx - e.w * 0.5;
    e.y = arcY - e.h * 0.5;
    clampAirBounds(true);
    e.facing = endX >= e.swoopOriginX ? 1 : -1;

    if (hasHero && !e.hitDealt && (hero.invulnTimer || 0) <= 0 && rectsOverlap(e, hero)) {
      e.hitDealt = true;
      const dmg = Math.max(2, Math.round(BOOK005_BOSS_CFG.baseSwoopDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      damageHero(dmg, e.facing, 0.85, 0.20, e);
    }

    if (p >= 1) {
      e.state = "HOVER";
      e.stateTimer = BOOK005_BOSS_CFG.hoverSec;
      e.moveIndex = 1; // Next deterministic move: Sonic Echo Rings
    }
    return true;
  }

  if (e.state === "SONIC_WINDUP") {
    e.stateTimer -= dt;
    e.facing = heroCx < cx ? -1 : 1;
    e.y += Math.sin(e.wingPhase * 0.7) * 10 * dt;
    clampAirBounds(false);
    if (e.stateTimer <= 0) {
      e.state = "SONIC_CAST";
      e.ringWaveCount = BOOK005_BOSS_CFG.sonicWaveCount;
      e.ringCastTimer = 0;
    }
    return true;
  }

  if (e.state === "SONIC_CAST") {
    e.ringCastTimer -= dt;
    e.y += Math.sin(e.wingPhase * 0.7) * 8 * dt;
    clampAirBounds(false);
    if (e.ringCastTimer <= 0 && e.ringWaveCount > 0) {
      if (!Array.isArray(scr.sonicRings)) scr.sonicRings = [];
      const dmg = Math.max(2, Math.round(BOOK005_BOSS_CFG.baseRingDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      const waveIdx = Math.max(0, BOOK005_BOSS_CFG.sonicWaveCount - e.ringWaveCount);
      const angToHero = Math.atan2(heroCy - cy, heroCx - cx);
      const gapOffset = angToHero + ((waveIdx % 2 === 0) ? 0.42 : -0.42);
      scr.sonicRings.push({
        ownerRef: e,
        x: cx,
        y: cy,
        radius: 26,
        maxRadius: BOOK005_BOSS_CFG.ringMaxRadius,
        speed: BOOK005_BOSS_CFG.ringSpeed,
        damage: dmg,
        gapCount: BOOK005_BOSS_CFG.ringGapCount,
        gapWidth: BOOK005_BOSS_CFG.ringGapWidthRad,
        gapOffset,
        hitHero: false
      });
      SFX?.beep?.(620 - e.ringWaveCount * 80, 0.16, "triangle", 0.08, 290);
      e.ringWaveCount--;
      e.ringCastTimer = BOOK005_BOSS_CFG.sonicWaveIntervalSec;
    }
    if (e.ringWaveCount <= 0 && e.ringCastTimer <= 0) {
      e.state = "HOVER";
      e.stateTimer = BOOK005_BOSS_CFG.hoverSec;
      e.moveIndex = 2; // Next deterministic move: Crimson Feather/Fang Volley
    }
    return true;
  }

  // Move 3: Crimson Feather/Fang Volley (hover high, flap furiously, fire 5-projectile downward fan)
  if (e.state === "VOLLEY_WINDUP") {
    e.stateTimer -= dt;
    e.facing = heroCx < cx ? -1 : 1;
    const highX = scr.worldW * 0.5 + (heroCx < scr.worldW * 0.5 ? 110 : -110);
    const highY = (scr.ceilingH || BOOK005_CFG.ceilingH) + 128;
    e.x += (highX - cx) * Math.min(1, dt * 2.66);
    e.y += (highY - cy) * Math.min(1, dt * 3.15);
    clampAirBounds(false);
    if (e.stateTimer <= 0) {
      spawnBossFeatherVolley005(scr, e, atkMult);
      e.state = "VOLLEY_CAST";
      e.stateTimer = BOOK005_BOSS_CFG.volleyCastSec;
    }
    return true;
  }

  if (e.state === "VOLLEY_CAST") {
    e.stateTimer -= dt;
    e.y += Math.sin(e.wingPhase * 1.4) * 14 * dt;
    clampAirBounds(false);
    if (e.stateTimer <= 0) {
      e.state = "HOVER";
      e.stateTimer = BOOK005_BOSS_CFG.hoverSec;
      e.moveIndex = 0; // Back to Ceiling Ambush Dive
    }
    return true;
  }

  // HOVER / PATROL mid-air (ALWAYS airborne, smooth figure-eight bob at -30% speed)
  e.state = "HOVER";
  e.facing = heroCx < cx ? -1 : 1;
  const targetX = scr.worldW * 0.5 + Math.sin(e.wingPhase * 0.154) * 240;
  const targetY = (scr.worldH - 310) + Math.cos(e.wingPhase * 0.245) * 42;
  e.x += (targetX - cx) * Math.min(1, dt * 1.47);
  e.y += (targetY - cy) * Math.min(1, dt * 1.82);
  clampAirBounds(false);
  e.stateTimer = (e.stateTimer || 0) - dt;

  if (hasHero && e.stateTimer <= 0) {
    const mv = (e.moveIndex || 0) % 3;
    if (mv === 0) {
      // Pick overhang on opposite side of hero for dramatic ambush swoop
      const ovs = Array.isArray(scr.ceilingOverhangs) && scr.ceilingOverhangs.length > 0
        ? scr.ceilingOverhangs
        : [{ x: 140, w: 180 }, { x: 660, w: 180 }];
      const chosen = ovs[heroCx < scr.worldW * 0.5 ? ovs.length - 1 : 0];
      e.swoopOriginX = chosen.x + chosen.w * 0.5;
      e.state = "AMBUSH_HIDE";
      e.stateTimer = BOOK005_BOSS_CFG.ambushHideSec;
    } else if (mv === 1) {
      e.state = "SONIC_WINDUP";
      e.stateTimer = BOOK005_BOSS_CFG.sonicWindupSec;
    } else {
      e.state = "VOLLEY_WINDUP";
      e.stateTimer = BOOK005_BOSS_CFG.volleyWindupSec;
      SFX?.beep?.(520, 0.14, "triangle", 0.07, 860);
    }
  }
  return true;
}
