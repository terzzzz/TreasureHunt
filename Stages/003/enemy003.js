// Stages/003/enemy003.js // Updated: 2026-12-09 (Fixed Knockback + Snake, Scorpion & Dartman AI)
"use strict";

const BOOK003_SNAKE_CFG = {
  biteDamage: 8,
  speedRatio: 0.72,      // Slightly slower than hunter walk speed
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
  windupDuration: 0.38,  // Tail coiled back with green venom bead
  thrustDuration: 0.26,  // Extended horizontal stinger thrust
  recoverDuration: 0.44, // Tail recoil recovery
  strikeCooldown: 1.15,
  stingerReachW: 36,
  stingerH: 20,
  deadDisplayDuration: 1.25,
  knockbackVx: 105,
  knockbackVy: -70
};

const BOOK003_DARTMAN_CFG = {
  dartDamage: 7,
  dartSpeed: 340,
  patrolSpeedRatio: 0.46,
  detectRangeX: 380,
  tooCloseRangeX: 92,    // Steps back if player crowds him between shots
  sameFloorTolY: 82,
  drawDuration: 0.18,    // Row 2 Frame 0: unholster blowgun
  aimDuration: 0.36,     // Row 2 Frame 1: raise & aim blowgun
  fireDuration: 0.32,    // Row 2 Frame 2: blow poison dart with green mist
  shootCooldown: 1.65,
  deadDisplayDuration: 1.25
};

function applyControlledHeroHit003(dmg, kbVx, kbVy, invuln = 0.75) {
  if (typeof hero === "undefined" || !hero) return;

  const prevVx = hero.vx || 0;
  const prevVy = hero.vy || 0;

  if (typeof damageHero === "function") {
    damageHero(dmg, 0, 0, invuln);
  } else {
    hero.hp = Math.max(0, (hero.hp || 0) - dmg);
    hero.invulnTimer = invuln;
    if (hero.hp <= 0 && typeof game !== "undefined") {
      game.state = "GAMEOVER";
      if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") {
        SFX.syncBgm();
      }
    }
  }

  // Clear any secondary knockback/hurt timers set by shared damageHero
  if (Number.isFinite(hero.hurtTimer)) hero.hurtTimer = 0;
  if (Number.isFinite(hero.knockbackTimer)) hero.knockbackTimer = 0;
  if (Number.isFinite(hero.knockbackVx)) hero.knockbackVx = 0;
  if (Number.isFinite(hero.knockbackVy)) hero.knockbackVy = 0;

  hero.vx = Number.isFinite(kbVx) ? kbVx : prevVx;
  hero.vy = Number.isFinite(kbVy) ? kbVy : prevVy;
  if (hero.vy < 0) hero.grounded = false;
}

function getSnakeMouthHitbox003(e) {
  const mw = BOOK003_SNAKE_CFG.mouthW;
  const mh = BOOK003_SNAKE_CFG.mouthH;
  const mx = e.facing === -1 ? e.x : (e.x + e.w - mw);
  return {
    x: mx,
    y: e.y + 2,
    w: mw,
    h: mh
  };
}

function getScorpionStingerHitbox003(e) {
  const reachW = BOOK003_SCORPION_CFG.stingerReachW;
  const sh = BOOK003_SCORPION_CFG.stingerH;
  const sx = e.facing === 1
    ? (e.x + e.w - 4)
    : (e.x - reachW + 4);
  return {
    x: sx,
    y: e.y + 8,
    w: reachW,
    h: sh
  };
}

function rectsOverlap003(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function stepSnakeEnemy003(e, scr, atkMult = 1, playerSawEnemy = false) {
  if (!e || e.kind !== "snake") return false;
  if (!e.alive) return true;

  const dt = 1 / 60;
  if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if (e.biteCooldown > 0) e.biteCooldown = Math.max(0, e.biteCooldown - dt);

  if ((e.stunTimer || 0) > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.mouthBox = getSnakeMouthHitbox003(e);
    return true;
  }

  if (typeof hero === "undefined" || !hero) return true;

  const playerWalk = Math.max(120, Number(hero.stats?.walkSpeed) || 170);
  const crawlSpeed = playerWalk * BOOK003_SNAKE_CFG.speedRatio;
  const heroBox = { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 };
  const heroCx = heroBox.x + heroBox.w * 0.5;
  const heroFootY = heroBox.y + heroBox.h;

  const snakeCx = e.x + e.w * 0.5;
  const snakeFootY = e.y + e.h;
  const sameFloor = Math.abs(heroFootY - snakeFootY) <= BOOK003_SNAKE_CFG.sameFloorTolY;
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
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "CRAWL";
    }
  } else {
    e.animTimer = (e.animTimer || 0) + dt;
    if (sameFloor) {
      if (Math.abs(heroCx - snakeCx) > 8) {
        e.facing = heroCx < snakeCx ? -1 : 1;
      }
      e.vx = e.facing * crawlSpeed;
      e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x + e.vx * dt));
    } else {
      e.vx = 0;
      e.state = "COILED";
    }
  }

  e.mouthBox = getSnakeMouthHitbox003(e);

  if (
    e.state !== "COILED" &&
    e.biteCooldown <= 0 &&
    (hero.invulnTimer || 0) <= 0 &&
    typeof game !== "undefined" &&
    game.state === "PLAY" &&
    rectsOverlap003(e.mouthBox, heroBox)
  ) {
    e.biteCooldown = BOOK003_SNAKE_CFG.biteCooldown;
    const dmg = Math.max(1, Math.round(BOOK003_SNAKE_CFG.biteDamage * (Number.isFinite(atkMult) ? atkMult : 1)));
    const kbDir = heroCx < snakeCx ? -1 : 1;

    applyControlledHeroHit003(
      dmg,
      kbDir * BOOK003_SNAKE_CFG.knockbackVx,
      BOOK003_SNAKE_CFG.knockbackVy,
      0.75
    );

    if (typeof applyPoison003 === "function") {
      applyPoison003();
    } else {
      hero.poisoned = true;
      hero.poisonTickTimer = 15.0;
      hero.poisonTimer = 15.0;
    }

    if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
      SFX.beep(190, 0.16, "sawtooth", 0.10);
    }

    if (Array.isArray(game.particles)) {
      for (let i = 0; i < 10; i++) {
        game.particles.push({
          x: e.mouthBox.x + e.mouthBox.w * 0.5,
          y: e.mouthBox.y + e.mouthBox.h * 0.5,
          vx: (Math.random() - 0.5) * 120,
          vy: -30 - Math.random() * 80,
          size: 4,
          color: i % 2 === 0 ? "#ef4444" : "#4ade80",
          life: 0.45,
          maxLife: 0.45
        });
      }
    }
  }

  return true;
}

function stepScorpionEnemy003(e, scr, atkMult = 1, playerSawEnemy = false) {
  if (!e || e.kind !== "scorpion") return false;

  const dt = 1 / 60;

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
  const heroFootY = heroBox.y + heroBox.h;

  const scorpCx = e.x + e.w * 0.5;
  const scorpFootY = e.y + e.h;
  const sameFloor = Math.abs(heroFootY - scorpFootY) <= BOOK003_SCORPION_CFG.sameFloorTolY;
  const distX = Math.abs(heroCx - scorpCx);

  if (e.state === "STRIKE_READY") {
    e.vx = 0;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "STRIKE_WINDUP";
      e.stateTimer = BOOK003_SCORPION_CFG.windupDuration;
    }
  } else if (e.state === "STRIKE_WINDUP") {
    e.vx = 0;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "STRIKE_THRUST";
      e.stateTimer = BOOK003_SCORPION_CFG.thrustDuration;
      e.hasStruckThisSwing = false;
      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
        SFX.beep(310, 0.09, "triangle", 0.07, 170);
      }
    }
  } else if (e.state === "STRIKE_THRUST") {
    e.vx = 0;
    e.stateTimer -= dt;
    e.stingerBox = getScorpionStingerHitbox003(e);

    if (
      !e.hasStruckThisSwing &&
      (hero.invulnTimer || 0) <= 0 &&
      typeof game !== "undefined" &&
      game.state === "PLAY" &&
      rectsOverlap003(e.stingerBox, heroBox)
    ) {
      e.hasStruckThisSwing = true;
      const dmg = Math.max(1, Math.round(BOOK003_SCORPION_CFG.strikeDamage * (Number.isFinite(atkMult) ? atkMult : 1)));
      const kbDir = e.facing === -1 ? -1 : 1;

      applyControlledHeroHit003(
        dmg,
        kbDir * BOOK003_SCORPION_CFG.knockbackVx,
        BOOK003_SCORPION_CFG.knockbackVy,
        0.8
      );

      if (typeof applyPoison003 === "function") {
        applyPoison003();
      } else {
        hero.poisoned = true;
        hero.poisonTickTimer = 15.0;
        hero.poisonTimer = 15.0;
      }

      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
        SFX.beep(175, 0.18, "sawtooth", 0.11);
      }

      if (Array.isArray(game.particles)) {
        for (let i = 0; i < 12; i++) {
          game.particles.push({
            x: e.stingerBox.x + e.stingerBox.w * 0.5,
            y: e.stingerBox.y + e.stingerBox.h * 0.5,
            vx: (Math.random() - 0.5) * 140,
            vy: -35 - Math.random() * 85,
            size: 4,
            color: i % 2 === 0 ? "#4ade80" : "#ef4444",
            life: 0.5,
            maxLife: 0.5
          });
        }
      }
    }

    if (e.stateTimer <= 0) {
      e.state = "STRIKE_RECOVER";
      e.stateTimer = BOOK003_SCORPION_CFG.recoverDuration;
      e.stingerBox = null;
    }
  } else if (e.state === "STRIKE_RECOVER") {
    e.vx = 0;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "PATROL";
      e.strikeCooldown = BOOK003_SCORPION_CFG.strikeCooldown;
    }
  } else {
    e.animTimer = (e.animTimer || 0) + dt;

    if (sameFloor && distX <= BOOK003_SCORPION_CFG.detectRangeX) {
      if (Math.abs(heroCx - scorpCx) > 6) {
        e.facing = heroCx < scorpCx ? -1 : 1;
      }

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
      if (e.x <= e.patrolMinX) {
        e.x = e.patrolMinX;
        e.facing = 1;
      } else if (e.x >= e.patrolMaxX) {
        e.x = e.patrolMaxX;
        e.facing = -1;
      }
    }
  }

  return true;
}

function stepDartmanEnemy003(e, scr, atkMult = 1, playerSawEnemy = false) {
  if (!e || e.kind !== "dartman") return false;

  const dt = 1 / 60;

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

  const playerWalk = Math.max(120, Number(typeof hero !== "undefined" && hero?.stats?.walkSpeed) || 170);
  const patrolSpeed = playerWalk * BOOK003_DARTMAN_CFG.patrolSpeedRatio;

  const hasHero = typeof hero !== "undefined" && hero && Number.isFinite(hero.x);
  const heroCx = hasHero ? (hero.x + (hero.w || 36) * 0.5) : 0;
  const heroFootY = hasHero ? (hero.y + (hero.h || 54)) : 0;
  const dartmanCx = e.x + (e.w || 34) * 0.5;
  const dartmanFootY = e.y + (e.h || 56);

  const sameFloor = hasHero && Math.abs(heroFootY - dartmanFootY) <= BOOK003_DARTMAN_CFG.sameFloorTolY;
  const distX = hasHero ? Math.abs(heroCx - dartmanCx) : 9999;

  if (e.state === "DART_DRAW") {
    e.vx = 0;
    if (sameFloor && Math.abs(heroCx - dartmanCx) > 6) {
      e.facing = heroCx < dartmanCx ? -1 : 1;
    }
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "DART_AIM";
      e.stateTimer = BOOK003_DARTMAN_CFG.aimDuration;
    }
  } else if (e.state === "DART_AIM") {
    e.vx = 0;
    if (sameFloor && Math.abs(heroCx - dartmanCx) > 6) {
      e.facing = heroCx < dartmanCx ? -1 : 1;
    }
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "DART_FIRE";
      e.stateTimer = BOOK003_DARTMAN_CFG.fireDuration;

      if (typeof spawnPoisonDart003 === "function") {
        spawnPoisonDart003(scr, e, atkMult);
      } else if (scr) {
        if (!Array.isArray(scr.darts)) scr.darts = [];
        const dir = e.facing === -1 ? -1 : 1;
        scr.darts.push({
          kind: "poison_dart",
          owner: "dartman",
          x: dir === 1 ? (e.x + (e.w || 34) + 6) : (e.x - 24),
          y: e.y + Math.round((e.h || 56) * 0.24),
          w: 18,
          h: 6,
          vx: dir * BOOK003_DARTMAN_CFG.dartSpeed,
          vy: 0,
          facing: dir,
          damage: Math.max(4, Math.round(BOOK003_DARTMAN_CFG.dartDamage * (Number.isFinite(atkMult) ? atkMult : 1))),
          life: 3.2
        });
      }
    }
  } else if (e.state === "DART_FIRE") {
    e.vx = 0;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "PATROL";
      e.shootCooldown = BOOK003_DARTMAN_CFG.shootCooldown;
    }
  } else {
    e.animTimer = (e.animTimer || 0) + dt;
    e.facing = e.facing === -1 ? -1 : 1;

    if (sameFloor && distX <= BOOK003_DARTMAN_CFG.detectRangeX) {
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
      if (e.x <= minX) {
        e.x = minX;
        e.facing = 1;
      } else if (e.x >= maxX) {
        e.x = maxX;
        e.facing = -1;
      }
    }
  }

  return true;
}
