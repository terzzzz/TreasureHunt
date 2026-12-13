// Stages/004/enemy004.js // Book 04 Rogue AI Guide Bot & Aegis-X Mall Boss Combat AI
"use strict";

const BOOK004_AIBOT_CFG = Object.freeze({
  patrolSpeed: 74,
  chaseSpeed: 102,
  detectRangeX: 390,
  shootRangeX: 340,
  retreatRangeX: 84,
  sameFloorTolY: 72,
  spinupSec: 0.52,
  burstCount: 3,
  burstIntervalSec: 0.20,
  recoverSec: 0.42,
  shootCooldownSec: 3.10,
  bulletSpeed: 153,
  baseBulletDmg: 4.8,
  deathDurationSec: 1.15
});

const BOOK004_BOSS_CFG = Object.freeze({
  moveSpeed: 88,
  spinupSec: 0.54,
  burstCount: 4,
  burstIntervalSec: 0.13,
  shootCooldownSec: 2.30,
  mortarWindupSec: 0.48,
  mortarCooldownSec: 3.60,
  bulletSpeed: 270,
  baseBulletDmg: 14,
  baseMortarDmg: 16,
  baseContactDmg: 14,
  deathDurationSec: 1.75
});

const BOOK004_FLYER_MAN_CFG = Object.freeze({
  patrolSpeed: 68,
  chaseSpeed: 94,
  detectRangeX: 380,
  shootRangeX: 330,
  retreatRangeX: 86,
  sameFloorTolY: 72,
  aimSec: 0.42,
  burstCount: 2,          // 2-round burst per turn
  burstIntervalSec: 0.22,
  recoverSec: 0.44,
  shootCooldownSec: 2.85,
  bulletSpeed: 146,       // Slow machine-gun rounds
  baseBulletDmg: 4.0,     // Low bullet damage
  // Flyer drone head-bonk attack
  flyerTriggerRangeX: 220,
  flyerTriggerRangeY: 135,
  flyerSpeed: 220,
  flyerDiveSpeed: 340,
  flyerReturnSpeed: 240,
  flyerTelegraphSec: 0.26,
  flyerCooldownSec: 3.60,
  baseFlyerDmg: 4.5       // Small head-bonk damage
});

const BOOK004_SHIELD_MAN_CFG = Object.freeze({
  patrolSpeed: 62,
  chaseSpeed: 102,
  detectRangeX: 340,
  sameFloorTolY: 72,
  attackRangeX: 68,
  attackDurationSec: 0.64,
  hitWindowStartSec: 0.24,
  hitWindowEndSec: 0.46,
  attackCooldownSec: 1.15,
  baseRodDmg: 12,
  breakAnimSec: 0.66,
  brokenDamageTakenMult: 1.50 // +50% damage received once HP <= 50%
});

function spawnBotBullet004(scr, shooter, angleRad, speed, damage, isBossShot = false) {
  if (!scr || !shooter) return;
  if (!Array.isArray(scr.enemyBullets)) scr.enemyBullets = [];

  const facing = Math.cos(angleRad) >= 0 ? 1 : -1;
  const muzzleX = shooter.x + shooter.w * 0.5 + facing * (shooter.w * 0.52 + 6);
  const muzzleY = shooter.y + shooter.h * (isBossShot ? 0.46 : 0.48);

  scr.enemyBullets.push({
    kind: isBossShot ? "boss_laser" : "bot_round",
    ownerRef: shooter,
    x: muzzleX - 7,
    y: muzzleY - 3,
    w: isBossShot ? 18 : 14,
    h: isBossShot ? 7 : 5,
    vx: Math.cos(angleRad) * speed,
    vy: Math.sin(angleRad) * speed,
    angle: angleRad,
    damage,
    life: 3.6
  });

  if (typeof spawnParticles === "function") {
    spawnParticles(muzzleX, muzzleY, isBossShot ? "#fb7185" : "#38bdf8", 4, 95);
  }
  SFX?.beep?.(isBossShot ? 420 : 610, 0.06, "square", 0.07, isBossShot ? 190 : 280);
}

function spawnBossSecurityMortar004(scr, boss, atkMult = 1) {
  if (!scr || !boss) return;
  if (!Array.isArray(scr.mortars)) scr.mortars = [];

  const launchX = boss.x + boss.w * 0.5;
  const launchY = boss.y + 14;
  const targetX = (typeof hero !== "undefined" && hero)
    ? (hero.x + (hero.w || 34) * 0.5)
    : (launchX + (boss.facing || -1) * 220);
  const targetY = (typeof hero !== "undefined" && hero)
    ? (hero.y + (hero.h || 50) * 0.5)
    : launchY;

  const flightT = 0.95;
  const gravity = 460;
  const vx = Math.max(-320, Math.min(320, (targetX - launchX) / flightT));
  const vy = ((targetY - launchY) / flightT) - 0.5 * gravity * flightT;
  const dmg = Math.max(12, Math.round(BOOK004_BOSS_CFG.baseMortarDmg * (Number.isFinite(atkMult) ? atkMult : 1)));

  scr.mortars.push({
    ownerRef: boss,
    x: launchX,
    y: launchY,
    r: 10,
    vx,
    vy,
    gravity,
    damage: dmg,
    blastRadius: 58,
    timer: 0,
    life: 2.2
  });

  if (typeof spawnParticles === "function") {
    spawnParticles(launchX, launchY, "#f43f5e", 10, 130);
  }
  SFX?.beep?.(240, 0.14, "sawtooth", 0.09, 460);
}

function stepAiBotEnemy004(e, scr, atkMult = 1, playerSawEnemy = true) {
  if (!e || e.kind !== "aibot") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);

  if (!e.alive || e.hp <= 0 || e.state === "DEAD") {
    if (e.state !== "DEAD") {
      e.state = "DEAD";
      e.alive = false;
      e.vx = 0;
      e.deathTimer = BOOK004_AIBOT_CFG.deathDurationSec;
    } else if ((e.deathTimer || 0) > 0) {
      e.deathTimer = Math.max(0, e.deathTimer - dt);
    }
    return true;
  }

  if (e.shootCooldown > 0) e.shootCooldown = Math.max(0, e.shootCooldown - dt);

  const floorY = e.floorY || (e.y + e.h);
  e.y = floorY - e.h;

  const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : 42;
  const maxX = Number.isFinite(e.patrolMaxX) ? Math.max(minX, e.patrolMaxX) : (scr.worldW - 42 - e.w);

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : 0;
  const heroFootY = hasHero ? (hero.y + (hero.h || 50)) : -999;
  const botCx = e.x + e.w * 0.5;
  const dx = heroCx - botCx;
  const absDx = Math.abs(dx);
  const sameFloor = hasHero && Math.abs(heroFootY - floorY) <= BOOK004_AIBOT_CFG.sameFloorTolY;
  const canEngage = sameFloor && absDx <= BOOK004_AIBOT_CFG.detectRangeX && Boolean(playerSawEnemy || e.alerted || absDx <= 280);

  if (e.state === "SPINUP") {
    e.vx = 0;
    if (hasHero && absDx > 6) e.facing = dx < 0 ? -1 : 1;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "SHOOT";
      e.burstRemaining = BOOK004_AIBOT_CFG.burstCount;
      e.burstTimer = 0;
      e.shootAnimClock = 0;
    }
    return true;
  }

  if (e.state === "SHOOT") {
    e.vx = 0;
    e.shootAnimClock = (e.shootAnimClock || 0) + dt * 16;
    e.burstTimer -= dt;
    if (e.burstTimer <= 0 && e.burstRemaining > 0) {
      const dir = (e.facing === -1) ? -1 : 1;
      const baseAngle = dir === 1 ? 0 : Math.PI;
      const spread = ((BOOK004_AIBOT_CFG.burstCount - e.burstRemaining) - 1) * 0.035;
      const dmg = Math.max(3, Math.round(BOOK004_AIBOT_CFG.baseBulletDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      spawnBotBullet004(scr, e, baseAngle + spread, BOOK004_AIBOT_CFG.bulletSpeed, dmg, false);
      e.burstRemaining--;
      e.burstTimer = BOOK004_AIBOT_CFG.burstIntervalSec;
    }
    if (e.burstRemaining <= 0 && e.burstTimer <= 0) {
      e.state = "RECOVER";
      e.stateTimer = BOOK004_AIBOT_CFG.recoverSec;
    }
    return true;
  }

  if (e.state === "RECOVER") {
    e.vx = 0;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "PATROL";
      e.shootCooldown = BOOK004_AIBOT_CFG.shootCooldownSec;
    }
    return true;
  }

  // PATROL / CHASE
  if (canEngage) {
    e.alerted = true;
    const dir = dx < 0 ? -1 : 1;
    e.facing = dir;

    if (e.shootCooldown <= 0 && absDx <= BOOK004_AIBOT_CFG.shootRangeX) {
      e.vx = 0;
      e.state = "SPINUP";
      e.stateTimer = BOOK004_AIBOT_CFG.spinupSec;
      SFX?.beep?.(340, 0.12, "triangle", 0.06, 540);
      return true;
    }

    if (absDx < BOOK004_AIBOT_CFG.retreatRangeX) {
      const retreatX = e.x - dir * BOOK004_AIBOT_CFG.patrolSpeed * 0.85 * dt;
      if (retreatX >= minX && retreatX <= maxX) {
        e.vx = -dir * BOOK004_AIBOT_CFG.patrolSpeed * 0.85;
        e.x = retreatX;
        e.animTimer = (e.animTimer || 0) + dt * 9;
      } else {
        e.vx = 0;
      }
    } else if (absDx > BOOK004_AIBOT_CFG.shootRangeX * 0.78) {
      e.vx = dir * BOOK004_AIBOT_CFG.chaseSpeed;
      e.x = Math.max(minX, Math.min(maxX, e.x + e.vx * dt));
      e.animTimer = (e.animTimer || 0) + dt * 11;
    } else {
      e.vx = 0;
    }
  } else {
    e.facing = e.facing === 1 ? 1 : -1;
    e.vx = e.facing * BOOK004_AIBOT_CFG.patrolSpeed;
    e.x += e.vx * dt;
    if (e.x <= minX) { e.x = minX; e.facing = 1; }
    else if (e.x >= maxX) { e.x = maxX; e.facing = -1; }
    e.animTimer = (e.animTimer || 0) + dt * 8.5;
  }

  return true;
}

function stepMallBoss004(e, scr, atkMult = 1) {
  if (!e || e.kind !== "mall_boss") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);
  const floorY = e.floorY || BOOK004_CFG.Y1;

  if (!e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD") {
    if (e.state !== "DYING" && e.state !== "DEAD") {
      e.hp = 0;
      e.alive = false;
      e.state = "DYING";
      e.deathTimer = 0;
      e.vx = 0;
      if (typeof game !== "undefined") {
        if (!game.bossDefeated && !e._bossScored004) {
          game.score = (game.score || 0) + (e.scoreValue || 5500);
        }
        e._bossScored004 = true;
        game.bossDefeated = true;
        game.shakeTimer = 0.50;
      }
      if (scr && scr.exit) scr.exit.lockedUntilBossDead = false;
      if (Array.isArray(scr?.enemyBullets)) scr.enemyBullets.length = 0;
      if (Array.isArray(scr?.mortars)) scr.mortars.length = 0;
      SFX?.beep?.(140, 0.45, "sawtooth", 0.14, 52);
    }
    e.deathTimer = (e.deathTimer || 0) + dt;
    e.y = floorY - e.h;
    if (e.deathTimer >= BOOK004_BOSS_CFG.deathDurationSec) e.state = "DEAD";
    return true;
  }

  if (e.shootCooldown > 0) e.shootCooldown = Math.max(0, e.shootCooldown - dt);
  if (e.mortarCooldown > 0) e.mortarCooldown = Math.max(0, e.mortarCooldown - dt);

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : (scr.worldW * 0.5);
  const heroCy = hasHero ? (hero.y + (hero.h || 50) * 0.45) : (floorY - 40);
  const bossCx = e.x + e.w * 0.5;
  const bossCy = e.y + e.h * 0.46;
  const dx = heroCx - bossCx;
  const dy = heroCy - bossCy;

  if (e.state === "SPINUP") {
    e.vx = 0;
    e.facing = dx < 0 ? -1 : 1;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "SHOOT";
      e.burstRemaining = BOOK004_BOSS_CFG.burstCount;
      e.burstTimer = 0;
      e.shootAnimClock = 0;
    }
  } else if (e.state === "SHOOT") {
    e.vx = 0;
    e.shootAnimClock = (e.shootAnimClock || 0) + dt * 18;
    e.burstTimer -= dt;
    if (e.burstTimer <= 0 && e.burstRemaining > 0) {
      const aimAng = Math.atan2(dy, dx);
      const fanOffset = ((BOOK004_BOSS_CFG.burstCount - e.burstRemaining) - 1.5) * 0.085;
      const dmg = Math.max(10, Math.round(BOOK004_BOSS_CFG.baseBulletDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      spawnBotBullet004(scr, e, aimAng + fanOffset, BOOK004_BOSS_CFG.bulletSpeed, dmg, true);
      e.burstRemaining--;
      e.burstTimer = BOOK004_BOSS_CFG.burstIntervalSec;
    }
    if (e.burstRemaining <= 0 && e.burstTimer <= 0) {
      e.state = "PATROL";
      e.shootCooldown = BOOK004_BOSS_CFG.shootCooldownSec;
    }
  } else if (e.state === "MORTAR_WINDUP") {
    e.vx = 0;
    e.facing = dx < 0 ? -1 : 1;
    if ((e.stateTimer -= dt) <= 0) {
      spawnBossSecurityMortar004(scr, e, atkMult);
      e.state = "PATROL";
      e.mortarCooldown = BOOK004_BOSS_CFG.mortarCooldownSec;
    }
  } else {
    e.state = "PATROL";
    e.facing = dx < 0 ? -1 : 1;
    e.animTimer = (e.animTimer || 0) + dt * 9.5;

    const absDx = Math.abs(dx);
    if (absDx > 250) e.vx = e.facing * BOOK004_BOSS_CFG.moveSpeed;
    else if (absDx < 135) e.vx = -e.facing * (BOOK004_BOSS_CFG.moveSpeed * 0.75);
    else e.vx = Math.sin((e.animTimer || 0) * 0.6) * 48;

    const minX = e.patrolMinX ?? 64;
    const maxX = e.patrolMaxX ?? (scr.worldW - 64 - e.w);
    e.x = Math.max(minX, Math.min(maxX, e.x + e.vx * dt));

    if (hasHero && e.mortarCooldown <= 0 && (heroCy < floorY - 120 || absDx > 210)) {
      e.state = "MORTAR_WINDUP";
      e.stateTimer = BOOK004_BOSS_CFG.mortarWindupSec;
      e.vx = 0;
      SFX?.beep?.(260, 0.14, "triangle", 0.08, 520);
    } else if (hasHero && e.shootCooldown <= 0) {
      e.state = "SPINUP";
      e.stateTimer = BOOK004_BOSS_CFG.spinupSec;
      e.vx = 0;
      SFX?.beep?.(220, 0.16, "sawtooth", 0.08, 480);
    }
  }

  e.y = floorY - e.h;

  // Direct chassis contact hit (uses universal 1.0s invuln + 2.0s boss post-hit idle via damageHero)
  if (hasHero && (hero.invulnTimer || 0) <= 0 && typeof damageHero === "function") {
    const bodyBox = { x: e.x + 10, y: e.y + 10, w: e.w - 20, h: e.h - 10 };
    if (rectsOverlap(bodyBox, hero)) {
      const kbDir = heroCx >= bossCx ? 1 : -1;
      const dmg = Math.max(10, Math.round(BOOK004_BOSS_CFG.baseContactDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      damageHero(dmg, kbDir, 0.9, 0.22, e);
    }
  }
  return true;
}

// ============================================================================
// DRONE TROOPER (man_with_flyer): 2-Burst Slow MG + Head-Bonk Flyer Drone
// ============================================================================

function getFlyerDockPos004(e) {
  const facing = e.facing === -1 ? -1 : 1;
  return {
    x: e.x + e.w * 0.5 + facing * 18,
    y: e.y - 10
  };
}

function stepFlyerDroneSubunit004(e, scr, atkMult, dt, allowLaunch) {
  if (!e || e.kind !== "man_with_flyer") return;
  const dock = getFlyerDockPos004(e);

  if (!e.alive || e.hp <= 0) {
    if (e.flyerState && e.flyerState !== "DOCKED" && e.flyerState !== "DEAD") {
      if (typeof spawnParticles === "function") {
        spawnParticles(e.flyerX || dock.x, e.flyerY || dock.y, "#f97316", 12, 160);
      }
      e.flyerState = "DEAD";
    }
    return;
  }

  if ((e.flyerCooldown || 0) > 0) e.flyerCooldown = Math.max(0, e.flyerCooldown - dt);
  if (!e.flyerState) e.flyerState = "DOCKED";

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : dock.x;
  const heroHeadY = hasHero ? (hero.y + 8) : dock.y;
  const heroFootY = hasHero ? (hero.y + (hero.h || 50)) : -999;
  const floorY = e.floorY || (e.y + e.h);

  if (e.flyerState === "DOCKED") {
    e.flyerX = dock.x;
    e.flyerY = dock.y;
    e.flyerFacing = e.facing === -1 ? -1 : 1;
    e.flyerHitDealt = false;

    if (allowLaunch && hasHero && (e.flyerCooldown || 0) <= 0 && (e.postHitIdleTimer || 0) <= 0 && (e.stunTimer || 0) <= 0) {
      const dx = heroCx - (e.x + e.w * 0.5);
      const dy = Math.abs(heroFootY - floorY);
      if (Math.abs(dx) <= BOOK004_FLYER_MAN_CFG.flyerTriggerRangeX && dy <= BOOK004_FLYER_MAN_CFG.flyerTriggerRangeY) {
        e.flyerState = "SEEK_ABOVE";
        e.flyerTimer = 2.4;
        e.flyerHitDealt = false;
        SFX?.beep?.(520, 0.10, "triangle", 0.06, 860);
      }
    }
    return;
  }

  if (e.flyerState === "SEEK_ABOVE") {
    e.flyerTimer -= dt;
    if (!hasHero || e.flyerTimer <= 0 || (e.postHitIdleTimer || 0) > 0) {
      e.flyerState = "RETURN";
      return;
    }
    const goalX = heroCx;
    const goalY = Math.max(BOOK004_CFG.ceilingH + 18, hero.y - 34);
    const vx = goalX - e.flyerX;
    const vy = goalY - e.flyerY;
    const dist = Math.hypot(vx, vy);
    if (Math.abs(vx) > 4) e.flyerFacing = vx >= 0 ? 1 : -1;

    if (dist <= 12) {
      e.flyerX = goalX;
      e.flyerY = goalY;
      e.flyerState = "TELEGRAPH";
      e.flyerTimer = BOOK004_FLYER_MAN_CFG.flyerTelegraphSec;
      e.flyerTargetX = heroCx;
      e.flyerTargetY = heroHeadY;
      SFX?.beep?.(780, 0.08, "square", 0.06, 980);
    } else {
      const step = Math.min(dist, BOOK004_FLYER_MAN_CFG.flyerSpeed * dt);
      e.flyerX += (vx / dist) * step;
      e.flyerY += (vy / dist) * step;
    }
    return;
  }

  if (e.flyerState === "TELEGRAPH") {
    e.flyerTimer -= dt;
    if (!hasHero || (e.postHitIdleTimer || 0) > 0) {
      e.flyerState = "RETURN";
      return;
    }
    e.flyerX += (heroCx - e.flyerX) * Math.min(1, dt * 7);
    e.flyerTargetX = heroCx;
    e.flyerTargetY = heroHeadY;
    if (e.flyerTimer <= 0) {
      e.flyerState = "DIVE_HIT";
      e.flyerTimer = 0.55;
      SFX?.beep?.(640, 0.11, "sawtooth", 0.07, 260);
    }
    return;
  }

  if (e.flyerState === "DIVE_HIT") {
    e.flyerTimer -= dt;
    const vx = (e.flyerTargetX ?? heroCx) - e.flyerX;
    const vy = (e.flyerTargetY ?? heroHeadY) - e.flyerY;
    const dist = Math.hypot(vx, vy);
    if (dist > 1) {
      const step = Math.min(dist, BOOK004_FLYER_MAN_CFG.flyerDiveSpeed * dt);
      e.flyerX += (vx / dist) * step;
      e.flyerY += (vy / dist) * step;
    }

    if (hasHero && !e.flyerHitDealt && (hero.invulnTimer || 0) <= 0) {
      const droneBox = { x: e.flyerX - 15, y: e.flyerY - 10, w: 30, h: 20 };
      const heroHeadBox = { x: hero.x - 2, y: hero.y - 4, w: (hero.w || 34) + 4, h: Math.round((hero.h || 50) * 0.65) };
      if (rectsOverlap(droneBox, heroHeadBox)) {
        e.flyerHitDealt = true;
        const dmg = Math.max(3, Math.round(BOOK004_FLYER_MAN_CFG.baseFlyerDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
        const kbDir = heroCx >= e.flyerX ? 1 : -1;
        damageHero(dmg, kbDir, 0.35, 0.10, e);
        if (typeof spawnParticles === "function") {
          spawnParticles(e.flyerX, e.flyerY, "#fde047", 10, 140);
        }
        e.flyerState = "RETURN";
        e.flyerCooldown = BOOK004_FLYER_MAN_CFG.flyerCooldownSec;
        return;
      }
    }

    if (dist <= 8 || e.flyerTimer <= 0) {
      if (typeof spawnParticles === "function") {
        spawnParticles(e.flyerX, e.flyerY, "#38bdf8", 5, 90);
      }
      e.flyerState = "RETURN";
      e.flyerCooldown = BOOK004_FLYER_MAN_CFG.flyerCooldownSec;
    }
    return;
  }

  // RETURN back to shoulder dock
  const rx = dock.x - e.flyerX;
  const ry = dock.y - e.flyerY;
  const rDist = Math.hypot(rx, ry);
  if (Math.abs(rx) > 4) e.flyerFacing = rx >= 0 ? 1 : -1;
  if (rDist <= 12) {
    e.flyerX = dock.x;
    e.flyerY = dock.y;
    e.flyerState = "DOCKED";
  } else {
    const step = Math.min(rDist, BOOK004_FLYER_MAN_CFG.flyerReturnSpeed * dt);
    e.flyerX += (rx / rDist) * step;
    e.flyerY += (ry / rDist) * step;
  }
}

function stepManWithFlyer004(e, scr, atkMult = 1, playerSawEnemy = true) {
  if (!e || e.kind !== "man_with_flyer") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);

  if (!e.alive || e.hp <= 0) {
    stepFlyerDroneSubunit004(e, scr, atkMult, dt, false);
    return true;
  }

  if (e.shootCooldown > 0) e.shootCooldown = Math.max(0, e.shootCooldown - dt);

  const floorY = e.floorY || (e.y + e.h);
  e.y = floorY - e.h;

  const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : 42;
  const maxX = Number.isFinite(e.patrolMaxX) ? Math.max(minX, e.patrolMaxX) : (scr.worldW - 42 - e.w);

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : 0;
  const heroFootY = hasHero ? (hero.y + (hero.h || 50)) : -999;
  const manCx = e.x + e.w * 0.5;
  const dx = heroCx - manCx;
  const absDx = Math.abs(dx);
  const sameFloor = hasHero && Math.abs(heroFootY - floorY) <= BOOK004_FLYER_MAN_CFG.sameFloorTolY;
  const canEngage = sameFloor && absDx <= BOOK004_FLYER_MAN_CFG.detectRangeX && Boolean(playerSawEnemy || e.alerted || absDx <= 260);

  stepFlyerDroneSubunit004(e, scr, atkMult, dt, Boolean(playerSawEnemy || e.alerted || absDx <= BOOK004_FLYER_MAN_CFG.flyerTriggerRangeX));

  if (e.state === "AIM") {
    e.vx = 0;
    if (hasHero && absDx > 6) e.facing = dx < 0 ? -1 : 1;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "SHOOT";
      e.burstRemaining = BOOK004_FLYER_MAN_CFG.burstCount;
      e.burstTimer = 0;
      e.shootAnimClock = 0;
    }
    return true;
  }

  if (e.state === "SHOOT") {
    e.vx = 0;
    e.shootAnimClock = (e.shootAnimClock || 0) + dt * 13;
    e.burstTimer -= dt;
    if (e.burstTimer <= 0 && e.burstRemaining > 0) {
      const dir = e.facing === -1 ? -1 : 1;
      const baseAngle = dir === 1 ? 0 : Math.PI;
      const spread = (e.burstRemaining === 2 ? -0.02 : 0.02);
      const dmg = Math.max(3, Math.round(BOOK004_FLYER_MAN_CFG.baseBulletDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
      spawnBotBullet004(scr, e, baseAngle + spread, BOOK004_FLYER_MAN_CFG.bulletSpeed, dmg, false);
      e.burstRemaining--;
      e.burstTimer = BOOK004_FLYER_MAN_CFG.burstIntervalSec;
    }
    if (e.burstRemaining <= 0 && e.burstTimer <= 0) {
      e.state = "RECOVER";
      e.stateTimer = BOOK004_FLYER_MAN_CFG.recoverSec;
    }
    return true;
  }

  if (e.state === "RECOVER") {
    e.vx = 0;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "PATROL";
      e.shootCooldown = BOOK004_FLYER_MAN_CFG.shootCooldownSec;
    }
    return true;
  }

  // PATROL / ENGAGE
  if (canEngage) {
    e.alerted = true;
    const dir = dx < 0 ? -1 : 1;
    e.facing = dir;

    if (e.shootCooldown <= 0 && absDx <= BOOK004_FLYER_MAN_CFG.shootRangeX) {
      e.vx = 0;
      e.state = "AIM";
      e.stateTimer = BOOK004_FLYER_MAN_CFG.aimSec;
      SFX?.beep?.(390, 0.09, "triangle", 0.05, 560);
      return true;
    }

    if (absDx < BOOK004_FLYER_MAN_CFG.retreatRangeX) {
      const retreatX = e.x - dir * BOOK004_FLYER_MAN_CFG.patrolSpeed * 0.85 * dt;
      if (retreatX >= minX && retreatX <= maxX) {
        e.vx = -dir * BOOK004_FLYER_MAN_CFG.patrolSpeed * 0.85;
        e.x = retreatX;
        e.animTimer = (e.animTimer || 0) + dt * 9;
      } else {
        e.vx = 0;
      }
    } else if (absDx > BOOK004_FLYER_MAN_CFG.shootRangeX * 0.78) {
      e.vx = dir * BOOK004_FLYER_MAN_CFG.chaseSpeed;
      e.x = Math.max(minX, Math.min(maxX, e.x + e.vx * dt));
      e.animTimer = (e.animTimer || 0) + dt * 10.5;
    } else {
      e.vx = 0;
    }
  } else {
    e.facing = e.facing === -1 ? -1 : 1;
    e.vx = e.facing * BOOK004_FLYER_MAN_CFG.patrolSpeed;
    e.x += e.vx * dt;
    if (e.x <= minX) { e.x = minX; e.facing = 1; }
    else if (e.x >= maxX) { e.x = maxX; e.facing = -1; }
    e.animTimer = (e.animTimer || 0) + dt * 8.5;
  }

  return true;
}

// ============================================================================
// RIOT TROOPER (shielded_man): Melee Rod Only + Shield Breaks at <=50% HP (+50% Dmg Taken)
// ============================================================================

function stepShieldedMan004(e, scr, atkMult = 1, playerSawEnemy = true) {
  if (!e || e.kind !== "shielded_man") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);

  if (!e.alive || e.hp <= 0) return true;

  if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

  const floorY = e.floorY || (e.y + e.h);
  e.y = floorY - e.h;

  if (e.state === "SHIELD_BREAK") {
    e.vx = 0;
    e.breakAnimTimer = Math.max(0, (e.breakAnimTimer || 0) - dt);
    if (e.breakAnimTimer <= 0) {
      e.state = "PATROL";
      e.attackCooldown = 0.45;
    }
    return true;
  }

  const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : 42;
  const maxX = Number.isFinite(e.patrolMaxX) ? Math.max(minX, e.patrolMaxX) : (scr.worldW - 42 - e.w);

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? (hero.x + (hero.w || 34) * 0.5) : 0;
  const heroFootY = hasHero ? (hero.y + (hero.h || 50)) : -999;
  const manCx = e.x + e.w * 0.5;
  const dx = heroCx - manCx;
  const absDx = Math.abs(dx);
  const sameFloor = hasHero && Math.abs(heroFootY - floorY) <= BOOK004_SHIELD_MAN_CFG.sameFloorTolY;
  const canEngage = sameFloor && absDx <= BOOK004_SHIELD_MAN_CFG.detectRangeX && Boolean(playerSawEnemy || e.alerted || absDx <= 230);

  if (e.state === "ATTACK") {
    e.vx = 0;
    e.attackAnimTimer = (e.attackAnimTimer || 0) + dt;
    const t = e.attackAnimTimer;

    if (hasHero && !e.struckThisSwing &&
        t >= BOOK004_SHIELD_MAN_CFG.hitWindowStartSec &&
        t <= BOOK004_SHIELD_MAN_CFG.hitWindowEndSec &&
        (hero.invulnTimer || 0) <= 0) {
      const dir = e.facing === -1 ? -1 : 1;
      const rodBox = {
        x: dir === 1 ? (e.x + e.w * 0.35) : (e.x - 42),
        y: e.y + 4,
        w: e.w * 0.65 + 42,
        h: e.h - 6
      };
      if (rectsOverlap(rodBox, hero)) {
        e.struckThisSwing = true;
        const dmg = Math.max(8, Math.round(BOOK004_SHIELD_MAN_CFG.baseRodDmg * (Number.isFinite(atkMult) ? atkMult : 1)));
        damageHero(dmg, dir, 0.85, 0.20, e);
        if (typeof spawnParticles === "function") {
          spawnParticles(heroCx, hero.y + (hero.h || 50) * 0.4, "#fbbf24", 10, 150);
        }
        SFX?.beep?.(185, 0.14, "sawtooth", 0.10, 82);
        return true;
      }
    }

    if (t >= BOOK004_SHIELD_MAN_CFG.attackDurationSec) {
      e.state = "PATROL";
      e.attackAnimTimer = 0;
      e.struckThisSwing = false;
      e.attackCooldown = BOOK004_SHIELD_MAN_CFG.attackCooldownSec;
    }
    return true;
  }

  // PATROL / CHASE (melee-only rod trooper)
  if (canEngage) {
    e.alerted = true;
    const dir = dx < 0 ? -1 : 1;
    e.facing = dir;

    if (absDx <= BOOK004_SHIELD_MAN_CFG.attackRangeX && e.attackCooldown <= 0) {
      e.vx = 0;
      e.state = "ATTACK";
      e.attackAnimTimer = 0;
      e.struckThisSwing = false;
      SFX?.beep?.(260, 0.08, "triangle", 0.06, 190);
      return true;
    }

    if (absDx > BOOK004_SHIELD_MAN_CFG.attackRangeX * 0.72) {
      const spd = e.shieldBroken ? (BOOK004_SHIELD_MAN_CFG.chaseSpeed * 1.12) : BOOK004_SHIELD_MAN_CFG.chaseSpeed;
      e.vx = dir * spd;
      e.x = Math.max(minX, Math.min(maxX, e.x + e.vx * dt));
      e.animTimer = (e.animTimer || 0) + dt * (e.shieldBroken ? 11.5 : 10);
    } else {
      e.vx = 0;
    }
  } else {
    e.facing = e.facing === -1 ? -1 : 1;
    e.vx = e.facing * BOOK004_SHIELD_MAN_CFG.patrolSpeed;
    e.x += e.vx * dt;
    if (e.x <= minX) { e.x = minX; e.facing = 1; }
    else if (e.x >= maxX) { e.x = maxX; e.facing = -1; }
    e.animTimer = (e.animTimer || 0) + dt * 8.0;
  }

  return true;
}
