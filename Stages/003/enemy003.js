// Stages/003/enemy003.js // Book 03 Regular Enemy AI (Snake, Scorpion & Dartman)
"use strict";

const BOOK003_SNAKE_CFG = {
  biteDamage: 8,
  speedRatio: 0.72,
  detectRangeX: 430,
  sameFloorTolY: 78,
  alertDuration: 0.26,
  biteCooldown: 1.05,
  mouthW: 22,
  mouthH: 18,
  knockbackVx: 85,
  knockbackVy: -55
};

const BOOK003_SCORPION_CFG = {
  strikeDamage: 12,
  patrolSpeedRatio: 0.42,
  chaseSpeedRatio: 0.62,
  detectRangeX: 380,
  strikeTriggerRangeX: 102,
  sameFloorTolY: 84,
  readyDuration: 0.14,
  windupDuration: 0.38,
  thrustDuration: 0.26,
  recoverDuration: 0.44,
  strikeCooldown: 1.15,
  stingerReachW: 36,
  stingerH: 20,
  deadDisplayDuration: 1.25,
  knockbackVx: 105,
  knockbackVy: -70
};

const BOOK003_DARTMAN_CFG = {
  dartDamage: 7,
  dartSpeed: 240,
  patrolSpeedRatio: 0.46,
  detectRangeX: 380,
  tooCloseRangeX: 92,
  sameFloorTolY: 82,
  drawDuration: 0.22,
  aimDuration: 0.40,
  fireDuration: 0.32,
  shootCooldown: 2.25,
  deadDisplayDuration: 1.25
};

function applyControlledHeroHit003(dmg, kbVx, kbVy, invuln = 1.0, attacker = null) {
  if (typeof hero === "undefined" || !hero) return;

  const prevVx = hero.vx || 0;
  const prevVy = hero.vy || 0;
  const isDoTTick = invuln <= 0;

  if (typeof damageHero === "function" && !isDoTTick) {
    const hitApplied = damageHero(dmg, 0, 0, 0.14, attacker);
    if (!hitApplied) return;
  } else {
    hero.hp = Math.max(0, (hero.hp || 0) - dmg);
    if (invuln > 0) hero.invulnTimer = 1.0;
    if (attacker && typeof UBPhysics !== "undefined" && typeof UBPhysics.triggerPostHitIdle === "function") {
      UBPhysics.triggerPostHitIdle(attacker);
    }
    if (hero.hp <= 0 && typeof game !== "undefined") {
      game.state = "GAMEOVER";
      SFX?.syncBgm?.();
    }
  }

  hero.vx = Number.isFinite(kbVx) ? kbVx : prevVx;
  hero.vy = Number.isFinite(kbVy) ? kbVy : prevVy;
  if (hero.vy < 0) hero.grounded = false;
}

function spawnVenomBurst003(x, y, count = 10) {
  if (typeof game === "undefined" || !Array.isArray(game.particles)) return;
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 130,
      vy: -30 - Math.random() * 85,
      size: 4,
      color: i % 2 === 0 ? "#4ade80" : "#ef4444",
      life: 0.48,
      maxLife: 0.48
    });
  }
}

function getSnakeMouthHitbox003(e) {
  const mw = BOOK003_SNAKE_CFG.mouthW;
  const mx = e.facing === -1 ? e.x : (e.x + e.w - mw);
  return { x: mx, y: e.y + 2, w: mw, h: BOOK003_SNAKE_CFG.mouthH };
}

function getScorpionStingerHitbox003(e) {
  const reachW = BOOK003_SCORPION_CFG.stingerReachW;
  const sx = e.facing === 1 ? (e.x + e.w - 4) : (e.x - reachW + 4);
  return { x: sx, y: e.y + 8, w: reachW, h: BOOK003_SCORPION_CFG.stingerH };
}

function stepSnakeEnemy003(e, scr, atkMult = 1) {
  if (!e || e.kind !== "snake") return false;
  if (!e.alive) return true;

  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);
  if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if (e.biteCooldown > 0) e.biteCooldown = Math.max(0, e.biteCooldown - dt);

  if ((e.stunTimer || 0) > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.mouthBox = getSnakeMouthHitbox003(e);
    return true;
  }
  if (typeof hero === "undefined" || !hero) return true;

  const crawlSpeed = Math.max(120, Number(hero.stats?.walkSpeed) || 170) * BOOK003_SNAKE_CFG.speedRatio;
  const heroBox = { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 };
  const heroCx = heroBox.x + heroBox.w * 0.5;
  const snakeCx = e.x + e.w * 0.5;
  const sameFloor = Math.abs((heroBox.y + heroBox.h) - (e.y + e.h)) <= BOOK003_SNAKE_CFG.sameFloorTolY;
  const distX = Math.abs(heroCx - snakeCx);

  if (e.state === "COILED") {
    e.vx = 0;
    if (sameFloor && distX <= BOOK003_SNAKE_CFG.detectRangeX) {
      e.facing = heroCx < snakeCx ? -1 : 1;
      e.state = "ALERT";
      e.stateTimer = BOOK003_SNAKE_CFG.alertDuration;
    }
  } else if (e.state === "ALERT") {
    e.vx = 0;
    e.facing = heroCx < snakeCx ? -1 : 1;
    if ((e.stateTimer -= dt) <= 0) e.state = "CRAWL";
  } else {
    e.animTimer = (e.animTimer || 0) + dt;
    if (sameFloor) {
      if (Math.abs(heroCx - snakeCx) > 8) e.facing = heroCx < snakeCx ? -1 : 1;
      e.vx = e.facing * crawlSpeed;
      e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x + e.vx * dt));
    } else {
      e.vx = 0;
      e.state = "COILED";
    }
  }

  const mouthBox = getSnakeMouthHitbox003(e);
  e.mouthBox = mouthBox;

  if (
    e.state !== "COILED" &&
    e.biteCooldown <= 0 &&
    (hero.invulnTimer || 0) <= 0 &&
    typeof game !== "undefined" && game.state === "PLAY" &&
    rectsOverlap(mouthBox, heroBox)
  ) {
    e.biteCooldown = BOOK003_SNAKE_CFG.biteCooldown;
    const dmg = Math.max(1, Math.round(BOOK003_SNAKE_CFG.biteDamage * (Number.isFinite(atkMult) ? atkMult : 1)));
    const kbDir = heroCx < snakeCx ? -1 : 1;

    applyControlledHeroHit003(dmg, kbDir * BOOK003_SNAKE_CFG.knockbackVx, BOOK003_SNAKE_CFG.knockbackVy, 1.0, e);
    applyPoison003();
    SFX?.beep?.(190, 0.16, "sawtooth", 0.10);
    spawnVenomBurst003(mouthBox.x + mouthBox.w * 0.5, mouthBox.y + mouthBox.h * 0.5, 10);
  }
  return true;
}

function stepScorpionEnemy003(e, scr, atkMult = 1) {
  if (!e || e.kind !== "scorpion") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);

  if (!e.alive || e.hp <= 0 || e.state === "DEAD") {
    if (e.state !== "DEAD") {
      e.state = "DEAD";
      e.alive = false;
      e.vx = 0;
      e.deadTimer = BOOK003_SCORPION_CFG.deadDisplayDuration;
    } else if ((e.deadTimer || 0) > 0) {
      e.deadTimer = Math.max(0, e.deadTimer - dt);
    }
    return true;
  }

  if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if (e.strikeCooldown > 0) e.strikeCooldown = Math.max(0, e.strikeCooldown - dt);
  if ((e.stunTimer || 0) > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.vx = 0;
    return true;
  }
  if (typeof hero === "undefined" || !hero) return true;

  const playerWalk = Math.max(120, Number(hero.stats?.walkSpeed) || 170);
  const patrolSpeed = playerWalk * BOOK003_SCORPION_CFG.patrolSpeedRatio;
  const chaseSpeed = playerWalk * BOOK003_SCORPION_CFG.chaseSpeedRatio;

  const heroBox = { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 };
  const heroCx = heroBox.x + heroBox.w * 0.5;
  const scorpCx = e.x + e.w * 0.5;
  const sameFloor = Math.abs((heroBox.y + heroBox.h) - (e.y + e.h)) <= BOOK003_SCORPION_CFG.sameFloorTolY;
  const distX = Math.abs(heroCx - scorpCx);

  if (e.state === "STRIKE_READY") {
    e.vx = 0;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "STRIKE_WINDUP";
      e.stateTimer = BOOK003_SCORPION_CFG.windupDuration;
    }
  } else if (e.state === "STRIKE_WINDUP") {
    e.vx = 0;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "STRIKE_THRUST";
      e.stateTimer = BOOK003_SCORPION_CFG.thrustDuration;
      e.hasStruckThisSwing = false;
      SFX?.beep?.(310, 0.09, "triangle", 0.07, 170);
    }
  } else if (e.state === "STRIKE_THRUST") {
    e.vx = 0;
    e.stateTimer -= dt;
    const stingerBox = getScorpionStingerHitbox003(e);
    e.stingerBox = stingerBox;

    if (
      !e.hasStruckThisSwing &&
      (hero.invulnTimer || 0) <= 0 &&
      typeof game !== "undefined" && game.state === "PLAY" &&
      rectsOverlap(stingerBox, heroBox)
    ) {
      e.hasStruckThisSwing = true;
      const dmg = Math.max(1, Math.round(BOOK003_SCORPION_CFG.strikeDamage * (Number.isFinite(atkMult) ? atkMult : 1)));
      const kbDir = e.facing === -1 ? -1 : 1;

      applyControlledHeroHit003(dmg, kbDir * BOOK003_SCORPION_CFG.knockbackVx, BOOK003_SCORPION_CFG.knockbackVy, 1.0, e);
      applyPoison003();
      SFX?.beep?.(175, 0.18, "sawtooth", 0.11);
      spawnVenomBurst003(stingerBox.x + stingerBox.w * 0.5, stingerBox.y + stingerBox.h * 0.5, 12);
    }

    if (e.state === "STRIKE_THRUST" && e.stateTimer <= 0) {
      e.state = "STRIKE_RECOVER";
      e.stateTimer = BOOK003_SCORPION_CFG.recoverDuration;
      e.stingerBox = null;
    }
  } else if (e.state === "STRIKE_RECOVER") {
    e.vx = 0;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "PATROL";
      e.strikeCooldown = BOOK003_SCORPION_CFG.strikeCooldown;
    }
  } else {
    e.animTimer = (e.animTimer || 0) + dt;
    if (sameFloor && distX <= BOOK003_SCORPION_CFG.detectRangeX) {
      if (Math.abs(heroCx - scorpCx) > 6) e.facing = heroCx < scorpCx ? -1 : 1;
      if (distX <= BOOK003_SCORPION_CFG.strikeTriggerRangeX && e.strikeCooldown <= 0) {
        e.vx = 0;
        e.state = "STRIKE_READY";
        e.stateTimer = BOOK003_SCORPION_CFG.readyDuration;
      } else if (distX > BOOK003_SCORPION_CFG.strikeTriggerRangeX - 10) {
        e.vx = e.facing * chaseSpeed;
        e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x + e.vx * dt));
      } else {
        e.vx = 0;
      }
    } else {
      e.vx = e.facing * patrolSpeed;
      e.x += e.vx * dt;
      if (e.x <= e.patrolMinX) { e.x = e.patrolMinX; e.facing = 1; }
      else if (e.x >= e.patrolMaxX) { e.x = e.patrolMaxX; e.facing = -1; }
    }
  }
  return true;
}

function stepDartmanEnemy003(e, scr, atkMult = 1, playerSawEnemy = true) {
  if (!e || e.kind !== "dartman") return false;
  const dt = typeof UBPhysics !== "undefined" ? UBPhysics.getDelta() : (1 / 60);

  if (!e.alive || e.hp <= 0 || e.state === "DEAD") {
    if (e.state !== "DEAD") {
      e.state = "DEAD";
      e.alive = false;
      e.vx = 0;
      e.deadTimer = BOOK003_DARTMAN_CFG.deadDisplayDuration;
    } else if ((e.deadTimer || 0) > 0) {
      e.deadTimer = Math.max(0, e.deadTimer - dt);
    }
    return true;
  }

  if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if (e.shootCooldown > 0) e.shootCooldown = Math.max(0, e.shootCooldown - dt);
  if ((e.stunTimer || 0) > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.vx = 0;
    return true;
  }

  const worldW = (scr && scr.worldW) || (typeof BOOK003_CFG !== "undefined" ? BOOK003_CFG.worldW : 984);
  const wallW = typeof BOOK003_CFG !== "undefined" ? BOOK003_CFG.wallW : 177;
  const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : (wallW + 8);
  const maxX = Number.isFinite(e.patrolMaxX) ? e.patrolMaxX : (worldW - wallW - (e.w || 34) - 8);
  const patrolSpeed = Math.max(120, Number(typeof hero !== "undefined" && hero?.stats?.walkSpeed) || 170) * BOOK003_DARTMAN_CFG.patrolSpeedRatio;

  const hasHero = typeof hero !== "undefined" && hero && Number.isFinite(hero.x);
  const heroCx = hasHero ? (hero.x + (hero.w || 36) * 0.5) : 0;
  const dartmanCx = e.x + (e.w || 34) * 0.5;
  const sameFloor = hasHero && Math.abs((hero.y + (hero.h || 54)) - (e.y + (e.h || 56))) <= BOOK003_DARTMAN_CFG.sameFloorTolY;
  const distX = hasHero ? Math.abs(heroCx - dartmanCx) : 9999;

  if (e.state === "DART_DRAW") {
    e.vx = 0;
    if (sameFloor && Math.abs(heroCx - dartmanCx) > 6) e.facing = heroCx < dartmanCx ? -1 : 1;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "DART_AIM";
      e.stateTimer = BOOK003_DARTMAN_CFG.aimDuration;
    }
  } else if (e.state === "DART_AIM") {
    e.vx = 0;
    if (sameFloor && Math.abs(heroCx - dartmanCx) > 6) e.facing = heroCx < dartmanCx ? -1 : 1;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "DART_FIRE";
      e.stateTimer = BOOK003_DARTMAN_CFG.fireDuration;
      spawnPoisonDart003(scr, e, atkMult);
    }
  } else if (e.state === "DART_FIRE") {
    e.vx = 0;
    if ((e.stateTimer -= dt) <= 0) {
      e.state = "PATROL";
      e.shootCooldown = BOOK003_DARTMAN_CFG.shootCooldown;
    }
  } else {
    e.animTimer = (e.animTimer || 0) + dt;
    e.facing = e.facing === -1 ? -1 : 1;

    const canSeeHero = Boolean(playerSawEnemy || e.alerted || distX <= 290);
    if (sameFloor && distX <= BOOK003_DARTMAN_CFG.detectRangeX && canSeeHero) {
      const dirToHero = heroCx < dartmanCx ? -1 : 1;
      e.facing = dirToHero;
      if (e.shootCooldown <= 0) {
        e.vx = 0;
        e.state = "DART_DRAW";
        e.stateTimer = BOOK003_DARTMAN_CFG.drawDuration;
      } else if (distX < BOOK003_DARTMAN_CFG.tooCloseRangeX) {
        const retreatDir = -dirToHero;
        const nextX = e.x + retreatDir * patrolSpeed * 0.85 * dt;
        if (nextX >= minX && nextX <= maxX) {
          e.vx = retreatDir * patrolSpeed * 0.85;
          e.x = nextX;
        } else {
          e.vx = 0;
        }
      } else {
        e.vx = 0;
      }
    } else {
      e.vx = e.facing * patrolSpeed;
      e.x += e.vx * dt;
      if (e.x <= minX) { e.x = minX; e.facing = 1; }
      else if (e.x >= maxX) { e.x = maxX; e.facing = -1; }
    }
  }
  return true;
}
