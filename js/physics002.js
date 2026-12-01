// js/physics002.js //
"use strict";

// Bowman Crossbow Tuning (Book 002 — Snow Peak)
const BOWMAN_SIGHT_RANGE = 350;
const BOWMAN_ARROW_SPEED = 110;
const BOWMAN_RELOAD_SEC = 4.5;

// Frost Wolf & Silver Alpha Wolf Tuning (Book 002 — Snow Peak)
const WOLF_SIGHT_RANGE = 320;
const WOLF_PATROL_SPEED = 78;
const WOLF_CHASE_SPEED = 168;
const ALPHA_WOLF_CHASE_SPEED = 182;
const WOLF_LEAP_VX = 255;
const WOLF_LEAP_VY = -345;
const ALPHA_WOLF_HOWL_CHANCE = 0.20;
const ALPHA_WOLF_HOWL_COOLDOWN = 7.0;
const ALPHA_WOLF_SUMMON_COUNT = 2;

function isSnowStageActive(scr) {
  const s = scr || game.activeScreen;
  return Boolean((s && s.stageId === "002") || game.stageId === "002");
}

function sampleSlopeFloorY(scr, x) {
  if (!scr || !Array.isArray(scr.slopes) || scr.slopes.length === 0) return null;
  let bestY = null;
  for (const sl of scr.slopes) {
    if (x >= sl.x1 && x <= sl.x2 && sl.x2 > sl.x1) {
      const t = (x - sl.x1) / (sl.x2 - sl.x1);
      const y = sl.y1 + t * (sl.y2 - sl.y1);
      if (bestY === null || y < bestY) bestY = y;
    }
  }
  return bestY;
}

function getHeroFootSlopeInfo(scr) {
  if (!scr || !Array.isArray(scr.slopes) || scr.slopes.length === 0) return null;
  const cx = hero.x + hero.w * 0.5;
  const probes = [cx, hero.x + 8, hero.x + hero.w - 8];
  let highestY = null;
  let activeSlope = null;

  for (const px of probes) {
    for (const sl of scr.slopes) {
      if (px >= sl.x1 && px <= sl.x2 && sl.x2 > sl.x1) {
        const t = (px - sl.x1) / (sl.x2 - sl.x1);
        const y = sl.y1 + t * (sl.y2 - sl.y1);
        if (highestY === null || y < highestY) {
          highestY = y;
          activeSlope = sl;
        }
      }
    }
  }
  if (highestY === null) return null;
  const grade = (activeSlope.y2 - activeSlope.y1) / Math.max(1, activeSlope.x2 - activeSlope.x1);
  return { y: highestY, grade };
}

function applyStage002HeroMovement(scr, moveDir, walkSpeed) {
  if (hero.grounded) {
    const slopeInfo = getHeroFootSlopeInfo(scr);
    const slopeGrade = slopeInfo ? slopeInfo.grade : 0;
    const slopeAssist = moveDir !== 0 ? (1 + Math.max(-0.08, Math.min(0.12, moveDir * slopeGrade * 0.25))) : 1;
    const targetVx = moveDir * walkSpeed * slopeAssist;

    if (moveDir !== 0) {
      const reversing = (hero.vx * moveDir) < -10;
      const accelRate = reversing ? 11.5 : 14.5;
      const blend = 1 - Math.exp(-accelRate * DT);
      hero.vx += (targetVx - hero.vx) * blend;
    } else {
      hero.vx *= Math.exp(-8.2 * DT);
      if (Math.abs(hero.vx) < 6) hero.vx = 0;
    }
  } else if (moveDir !== 0) {
    const airBlend = 1 - Math.exp(-10.0 * DT);
    hero.vx += (moveDir * walkSpeed - hero.vx) * airBlend;
  } else {
    hero.vx *= Math.exp(-1.8 * DT);
  }
}

function wakeYetiHand(e, sourceX) {
  if (!e || !e.alive || e.kind !== "yeti_hand") return false;
  if ((e.aiState || "IDLE") !== "IDLE") return false;
  const ex = e.x + e.w * 0.5;
  e.facing = sourceX < ex ? -1 : 1;
  e.aiState = "EMERGE";
  e.aiTimer = e.windupSec || 2.2;
  e.alerted = true;
  e.seenByPlayer = true;
  spawnParticles(ex, e.y + e.h - 4, "#e0f2fe", 10, 125);
  SFX.beep(145, 0.14, "sawtooth", 0.08, 85);
  return true;
}

function summonAlphaWolfPack(alpha, scr) {
  const existingWolves = (scr.enemies || []).filter(
    e => e.alive && (e.kind === "wolf" || e.kind === "alpha_wolf")
  ).length;
  if (existingWolves >= 6) return;

  const count = Math.min(alpha.summonCount || ALPHA_WOLF_SUMMON_COUNT, 6 - existingWolves);
  const footY = alpha.y + alpha.h;
  const centerX = alpha.x + alpha.w * 0.5;
  const offsets = [-64, 64, -104, 104];
  let spawned = 0;

  for (let i = 0; i < offsets.length && spawned < count; i++) {
    const sx = Math.max(alpha.minX + 20, Math.min(alpha.maxX - 20, centerX + offsets[i]));
    const floorY = getSupportingFloorYAt(scr, sx, footY, 36);
    if (floorY === null) continue;

    const pupBox = { x: Math.round(sx - 23), y: Math.round(floorY - 34), w: 46, h: 34 };
    if ((scr.solids || []).some(s => rectsOverlap(pupBox, s))) continue;

    let pup;
    if (typeof createEnemyInstance === "function") {
      pup = createEnemyInstance("wolf", sx, floorY, alpha.minX, alpha.maxX, game.transitions || 0, false);
    } else {
      const mult = typeof getCompoundAttackMultiplier === "function"
        ? getCompoundAttackMultiplier(game.transitions || 0)
        : 1;
      pup = {
        kind: "wolf",
        x: Math.round(sx - 23),
        y: Math.round(floorY - 34),
        w: 46,
        h: 34,
        vx: (alpha.facing || -1) * WOLF_CHASE_SPEED,
        vy: 0,
        minX: alpha.minX,
        maxX: alpha.maxX,
        hp: 45,
        maxHp: 45,
        atk: Math.round(14 * mult),
        scoreValue: 300,
        visionRange: WOLF_SIGHT_RANGE,
        chaseSpeed: WOLF_CHASE_SPEED,
        jumpVx: WOLF_LEAP_VX,
        jumpVy: WOLF_LEAP_VY,
        biteCooldown: 0.4,
        biteCooldownTime: 1.35,
        facing: alpha.facing || -1,
        alive: true,
        hurtTimer: 0,
        animTimer: 0,
        aiState: "CHASE",
        aiTimer: 0,
        alerted: true,
        seenByPlayer: true,
        aggroTimer: 6.0
      };
    }

    pup.facing = alpha.facing || -1;
    pup.vx = pup.facing * Math.abs(pup.chaseSpeed || WOLF_CHASE_SPEED);
    pup.alerted = true;
    pup.seenByPlayer = true;
    pup.aggroTimer = 6.0;
    pup.aiState = "CHASE";
    scr.enemies.push(pup);

    spawnParticles(sx, floorY - 16, "#e0f2fe", 12, 150);
    spawned++;
  }
}

// Fires an arrow aimed directly at the player's center mass rather than flat horizontally
function fireBowmanAimedArrow(e, atkMult) {
  const originX = e.x + e.w * 0.5;
  const originY = e.y + e.h * 0.36;
  const targetX = hero.x + hero.w * 0.5;
  const targetY = hero.y + hero.h * 0.45;

  const dx = targetX - originX;
  const dy = targetY - originY;
  const dir = dx < 0 ? -1 : 1;
  e.facing = dir;

  // Clamp vertical aim pitch to +/- 68 deg so steep slope shots stay natural
  const maxPitch = Math.PI * 0.38;
  const rawPitch = Math.atan2(dy, Math.max(12, Math.abs(dx)));
  const clampedPitch = Math.max(-maxPitch, Math.min(maxPitch, rawPitch));
  const aimAngle = dir === 1 ? clampedPitch : (Math.PI - clampedPitch);

  const cosA = Math.cos(aimAngle);
  const sinA = Math.sin(aimAngle);
  const muzzleX = originX + cosA * 18;
  const muzzleY = originY + sinA * 18;
  const spd = e.arrowSpeed || BOWMAN_ARROW_SPEED;

  if (!Array.isArray(game.enemyProjectiles)) game.enemyProjectiles = [];
  game.enemyProjectiles.push({
    kind: "arrow",
    type: "arrow",
    x: muzzleX - 14,
    y: muzzleY - 3,
    w: 28,
    h: 6,
    vx: cosA * spd,
    vy: sinA * spd,
    angle: aimAngle,
    gravity: 0,
    damage: e.atk || Math.round(16 * atkMult),
    life: 5.5
  });

  spawnParticles(muzzleX, muzzleY, "#e0f2fe", 6, 95);
  SFX.beep(520, 0.08, "triangle", 0.08, 220);
}

function onStage002EnemyDamaged(enemy, hitX, isCannonBlast) {
  if (!enemy) return;

  // Super Cannon blasts can knock non-boss mobile enemies off snow ledges into chasms
  if (isCannonBlast && !enemy.isBoss && enemy.kind !== "yeti_hand" && isSnowStageActive()) {
    const pushDir = (enemy.x + enemy.w * 0.5) >= hitX ? 1 : -1;
    enemy.knockVx = pushDir * 255;
    enemy.knockTimer = 0.34;
  }

  if (enemy.kind === "bowman") {
    enemy.alerted = true;
    enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
  } else if (enemy.kind === "wolf" || enemy.kind === "alpha_wolf") {
    enemy.alerted = true;
    enemy.aggroTimer = 6.0;
    if (enemy.aiState !== "LEAP") {
      enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
      enemy.vx = enemy.facing * Math.abs(enemy.vx || WOLF_PATROL_SPEED);
    }
  }
}

function stepStage002Enemy(e, scr, atkMult, playerSawEnemy) {
  if (e.kind === "yeti_hand") {
    if ((e.strikeFlashTimer || 0) > 0) {
      e.strikeFlashTimer = Math.max(0, e.strikeFlashTimer - DT);
    }
    if ((e.stunTimer || 0) > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - DT);
    }
    snapEnemyToGround(scr, e);

    const ex = e.x + e.w * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const dx = hx - ex;
    const dy = Math.abs((hero.y + hero.h) - (e.y + e.h));
    const state = e.aiState || "IDLE";

    if (state === "IDLE") {
      if (
        game.state === "PLAY" &&
        Math.abs(dx) <= (e.triggerRangeX || 58) &&
        dy <= (e.triggerRangeY || 56)
      ) {
        wakeYetiHand(e, hx);
      }
    } else if (state === "EMERGE") {
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "STUCK";
        if (!e.hasStruck) {
          e.hasStruck = true;
          e.strikeFlashTimer = 0.22;
          SFX.beep(220, 0.11, "sawtooth", 0.08, 110);

          const dir = e.facing || -1;
          const reach = e.strikeReach || 44;
          const strikeBox = {
            x: dir === 1 ? (ex - 6) : (ex - reach + 6),
            y: e.y - 6,
            w: reach,
            h: e.h + 10
          };

          if (game.state === "PLAY" && rectsOverlap(hero, strikeBox)) {
            const knockAwayDir = hx < ex ? -1 : 1;
            damageHero(e.atk || 5, knockAwayDir, 0.52, 0.14);
          }
        }
      }
    } else {
      e.vx = 0;
    }
    return true;
  }

  if (e.kind === "wolf" || e.kind === "alpha_wolf") {
    if (e.biteCooldown > 0) e.biteCooldown = Math.max(0, e.biteCooldown - DT);
    if (e.roarCooldown > 0) e.roarCooldown = Math.max(0, e.roarCooldown - DT);
    if (e.aggroTimer > 0) e.aggroTimer = Math.max(0, e.aggroTimer - DT);

    const ex = e.x + e.w * 0.5;
    const ey = e.y + e.h * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const hy = hero.y + hero.h * 0.5;
    const dx = hx - ex;
    const absDx = Math.abs(dx);
    const absDy = Math.abs((hero.y + hero.h) - (e.y + e.h));
    const sameFloor = absDy <= 115;
    const sightRange = e.visionRange || WOLF_SIGHT_RANGE;

    if (e.aiState === "LEAP") {
      e.animTimer += DT * 10;
      const prevBottom = e.y + e.h;
      e.x = Math.max(24, Math.min(game.worldW - 24 - e.w, e.x + (e.vx || 0) * DT));
      for (const s of (scr.solids || [])) {
        if (rectsOverlap(e, s)) {
          if ((e.vx || 0) > 0) e.x = s.x - e.w;
          else if ((e.vx || 0) < 0) e.x = s.x + s.w;
          e.vx = 0;
        }
      }
      e.vy = Math.min((e.vy || 0) + 1220 * DT, 760);
      e.y += e.vy * DT;

      if (!e.struckThisLeap && rectsOverlap(hero, e)) {
        e.struckThisLeap = true;
        damageHero(e.atk || Math.round((e.kind === "alpha_wolf" ? 20 : 14) * atkMult), e.facing || 1);
      }

      const curBottom = e.y + e.h;
      let landY = null;
      if (e.vy >= 0) {
        const footProbes = [e.x + e.w * 0.5, e.x + 8, e.x + e.w - 8];
        for (const px of footProbes) {
          const fy = getSupportingFloorYAt(scr, px, curBottom, 18);
          if (fy !== null && (landY === null || fy < landY)) landY = fy;
        }
      }
      if (landY !== null && prevBottom <= landY + 14 && curBottom >= landY) {
        e.y = landY - e.h;
        e.vy = 0;
        e.vx = (e.facing || -1) * WOLF_PATROL_SPEED;
        if (e.x < e.minX) e.minX = Math.max(24, e.x - 16);
        if (e.x + e.w > e.maxX) e.maxX = Math.min(game.worldW - 24, e.x + e.w + 16);
        e.biteCooldown = e.biteCooldownTime || 1.35;
        spawnParticles(e.x + e.w * 0.5, landY - 2, "#f8fafc", 5, 85);
        if ((e.stunTimer || 0) > 0) {
          e.aiState = "STUN";
        } else {
          e.aiState = "RECOVER";
          e.aiTimer = 0.26;
        }
      } else if (e.y > game.worldH + 36) {
        e.alive = false;
        game.score += e.scoreValue || 300;
        SFX.beep(130, 0.24, "sawtooth", 0.09, 48);
      }
      return true;
    }

    if (e.aiState === "ROAR") {
      e.vx = 0;
      e.aiTimer -= DT;
      if (!e._howlTriggered && e.aiTimer <= (e.roarWindupSec || 0.85) * 0.65) {
        e._howlTriggered = true;
        if (typeof SFX !== "undefined" && typeof SFX.playWolfHowl === "function") {
          SFX.playWolfHowl();
        } else {
          SFX.beep(260, 0.28, "sawtooth", 0.11, 520);
        }
        summonAlphaWolfPack(e, scr);
      }
      snapEnemyToGround(scr, e);
      if (e.aiTimer <= 0) {
        e.aiState = "CHASE";
        e._howlTriggered = false;
      }
      return true;
    }

    if (e.aiState === "LEAP_WINDUP") {
      e.vx = 0;
      e.aiTimer -= DT;
      snapEnemyToGround(scr, e);
      if (e.aiTimer <= 0) {
        e.aiState = "LEAP";
        e.struckThisLeap = false;
        e.vx = (e.facing || 1) * (e.jumpVx || WOLF_LEAP_VX);
        e.vy = e.jumpVy || WOLF_LEAP_VY;
        SFX.beep(290, 0.11, "sawtooth", 0.08, 430);
      }
      return true;
    }

    if (e.aiState === "RECOVER") {
      e.aiTimer -= DT;
      snapEnemyToGround(scr, e);
      if (e.aiTimer <= 0) {
        e.vx = (e.facing || -1) * WOLF_PATROL_SPEED;
        e.aiState = e.alerted ? "CHASE" : "PATROL";
      }
      return true;
    }

    if (!playerSawEnemy && !e.alerted) {
      e.aiState = "PATROL";
      e.animTimer += DT * 7;
      const patrolSpd = WOLF_PATROL_SPEED;
      if (Math.abs(e.vx || 0) < 10) e.vx = (e.facing || -1) * patrolSpd;
      e.facing = e.vx >= 0 ? 1 : -1;

      const nextProbeX = ex + e.facing * (e.w * 0.5 + 12);
      const hasGround = getSupportingFloorYAt(scr, nextProbeX, e.y + e.h, 34) !== null;
      if (!hasGround || (e.facing < 0 && e.x <= e.minX) || (e.facing > 0 && e.x + e.w >= e.maxX)) {
        e.facing *= -1;
        e.vx = e.facing * patrolSpd;
      } else {
        e.x += e.vx * DT;
      }
      snapEnemyToGround(scr, e);
      return true;
    }

    const hasLineOfSight = !findSurfaceHit(scr, ex, ey, hx, hy);
    if (game.state === "PLAY" && sameFloor && absDx <= sightRange && (hasLineOfSight || e.alerted)) {
      e.alerted = true;
      e.aggroTimer = 5.0;
    } else if (e.aggroTimer <= 0) {
      e.alerted = false;
    }

    if (e.alerted && game.state === "PLAY") {
      e.aiState = "CHASE";
      e.facing = dx < 0 ? -1 : 1;

      if (
        e.kind === "alpha_wolf" &&
        e.roarCooldown <= 0 &&
        sameFloor &&
        absDx >= 115 &&
        absDx <= 310
      ) {
        if (Math.random() < (e.roarChance || ALPHA_WOLF_HOWL_CHANCE)) {
          e.roarCooldown = e.roarCooldownTime || ALPHA_WOLF_HOWL_COOLDOWN;
          e.aiState = "ROAR";
          e.aiTimer = e.roarWindupSec || 0.85;
          e._howlTriggered = false;
          e.vx = 0;
          snapEnemyToGround(scr, e);
          return true;
        } else {
          e.roarCooldown = 1.8;
        }
      }

      if (e.biteCooldown <= 0 && sameFloor && absDx <= 165 && hasLineOfSight) {
        e.aiState = "LEAP_WINDUP";
        e.aiTimer = 0.20;
        e.vx = 0;
        snapEnemyToGround(scr, e);
        return true;
      }

      const chaseSpd = e.chaseSpeed || (e.kind === "alpha_wolf" ? ALPHA_WOLF_CHASE_SPEED : WOLF_CHASE_SPEED);
      const nextProbeX = ex + e.facing * (e.w * 0.5 + 14);
      const hasGround = getSupportingFloorYAt(scr, nextProbeX, e.y + e.h, 36) !== null;

      if (hasGround) {
        e.vx = e.facing * chaseSpd;
        e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + e.vx * DT));
        e.animTimer += DT * 11;
      } else if (e.biteCooldown <= 0 && sameFloor && absDx <= 195 && hasLineOfSight) {
        e.aiState = "LEAP_WINDUP";
        e.aiTimer = 0.16;
        e.vx = 0;
      } else {
        e.vx = 0;
        e.animTimer += DT * 4;
      }

      snapEnemyToGround(scr, e);

      if (e.biteCooldown <= 0 && rectsOverlap(hero, e)) {
        e.biteCooldown = e.biteCooldownTime || 1.35;
        damageHero(e.atk || Math.round((e.kind === "alpha_wolf" ? 20 : 14) * atkMult), e.facing);
      }
    } else {
      e.aiState = "PATROL";
      e.animTimer += DT * 7;
      const patrolSpd = WOLF_PATROL_SPEED;
      e.vx = (e.facing || -1) * patrolSpd;

      const nextProbeX = ex + e.facing * (e.w * 0.5 + 12);
      const hasGround = getSupportingFloorYAt(scr, nextProbeX, e.y + e.h, 34) !== null;
      if (!hasGround || (e.facing < 0 && e.x <= e.minX) || (e.facing > 0 && e.x + e.w >= e.maxX)) {
        e.facing *= -1;
        e.vx = e.facing * patrolSpd;
      } else {
        e.x += e.vx * DT;
      }
      snapEnemyToGround(scr, e);
    }
    return true;
  }

  if (e.kind === "bowman") {
    if (e.shootCooldown > 0) e.shootCooldown = Math.max(0, e.shootCooldown - DT);
    snapEnemyToGround(scr, e);

    const ex = e.x + e.w * 0.5;
    const ey = e.y + e.h * 0.36;
    const hx = hero.x + hero.w * 0.5;
    const hy = hero.y + hero.h * 0.45;
    const dx = hx - ex;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(hy - ey);
    const sightRange = e.visionRange || BOWMAN_SIGHT_RANGE;
    const state = e.aiState || "IDLE";

    const canEngage =
      game.state === "PLAY" &&
      (playerSawEnemy || e.alerted) &&
      absDx <= sightRange &&
      absDy <= 240 &&
      !findSurfaceHit(scr, ex, ey, hx, hy);

    if (state === "IDLE") {
      if (game.state === "PLAY" && (playerSawEnemy || e.alerted)) {
        e.facing = dx < 0 ? -1 : 1;
      }
      if (canEngage && e.shootCooldown <= 0) {
        e.aiState = "DRAW1";
        e.aiTimer = 0.22;
      }
    } else if (state === "DRAW1") {
      e.facing = dx < 0 ? -1 : 1;
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "DRAW2";
        e.aiTimer = 0.22;
      }
    } else if (state === "DRAW2") {
      e.facing = dx < 0 ? -1 : 1;
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "AIM";
        e.aiTimer = 0.34;
        SFX.beep(290, 0.09, "triangle", 0.06, 420);
      }
    } else if (state === "AIM") {
      e.facing = dx < 0 ? -1 : 1;
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        fireBowmanAimedArrow(e, atkMult);
        e.aiState = "FIRE";
        e.aiTimer = 0.18;
      }
    } else if (state === "FIRE") {
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "IDLE";
        e.shootCooldown = e.reloadSec || BOWMAN_RELOAD_SEC;
      }
    }
    return true;
  }

  return false;
}
