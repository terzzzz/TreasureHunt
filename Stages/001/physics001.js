// Stages/001/physics001.js // Book 001 (Ink Ruins) Enemy AI & Room Bounds
"use strict";

const GIANT_POST_HIT_IDLE_SEC_001 = 2.0;
const BLADE_POST_HIT_IDLE_SEC_001 = 4.0;
const KNIFER_POST_HIT_IDLE_SEC_001 = 4.0;

if (typeof window !== "undefined") {
  window.UB_IMAGE_CACHE = window.UB_IMAGE_CACHE || {};
}

function stepWeather001(scr) {
  if (typeof enforceRoomBounds === "function") {
    enforceRoomBounds(scr);
  }
}

function alertGiantAxeman001(enemy) {
  if (!enemy || enemy.kind !== "giant") return;
  const heroCenterX = hero.x + hero.w * 0.5;
  const enemyCenterX = enemy.x + enemy.w * 0.5;

  if (!enemy.alerted) {
    enemy.alertTimer = 0.75;
    SFX.beep(165, 0.14, "sawtooth", 0.08, 220);
  }
  enemy.alerted = true;
  enemy.aggroTimer = 8.0;
  enemy.facing = heroCenterX < enemyCenterX ? -1 : 1;
  enemy.vx = enemy.facing * Math.abs(enemy.vx || 54);

  if (enemy.aiState === "PATROL" || enemy.aiState === "WALK") {
    enemy.aiState = "CHASE";
  }
}

function hasLineOfSight001(scr, g) {
  return UBPhysics.hasHorizontalLOS(scr, g, g.isBoss ? 150 : 120, 110);
}

function onEnemyDamaged001(enemy) {
  if (!enemy) return;
  if (enemy.kind === "giant") {
    alertGiantAxeman001(enemy);
    return;
  }
  if (enemy.kind === "blade" || enemy.kind === "knifer") {
    enemy.alerted = true;
    enemy.aggroTimer = 5.0;
    enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
    enemy.vx = enemy.facing * Math.abs(enemy.vx || (enemy.kind === "knifer" ? 46 : 77));
  }
}

function onEnemyStunEnd001(e) {
  if (e.kind === "giant") e.aiState = e.alerted ? "CHASE" : "PATROL";
  else e.aiState = "PATROL";
}

function stepEnemy001(e, scr, atkMult, playerSawEnemy) {
  // 1. Giant Axeman & Book 001 Boss (The Vault Warden)
  if (e.kind === "giant") {
    if (e.alertTimer > 0) e.alertTimer = Math.max(0, e.alertTimer - DT);
    if (e.chargeCooldown > 0) e.chargeCooldown = Math.max(0, e.chargeCooldown - DT);

    if (e.postHitIdleTimer > 0) {
      e.postHitIdleTimer = Math.max(0, e.postHitIdleTimer - DT);
      e.alerted = false;
      e.aggroTimer = 0;
      e.aiState = "IDLE";
      e.weaponAngle = -0.25;
      e.vx = (e.facing || -1) * Math.abs(e.vx || 54);
      snapEnemyToGround(scr, e);
      if (e.postHitIdleTimer === 0) e.aiState = "PATROL";
      return true;
    }

    if (!playerSawEnemy) {
      e.alerted = false;
      e.aggroTimer = 0;
      e.aiState = "PATROL";
      UBPhysics.patrolHorizontal(e, scr, 54, 1.0);
      e.weaponAngle = -0.35 + Math.sin(Math.floor(e.animTimer * 8)) * 0.12;
      return true;
    }

    const dx = (hero.x + hero.w * 0.5) - (e.x + e.w * 0.5);
    const distToHero = Math.abs(dx);
    const sameFloor = Math.abs((hero.y + hero.h) - (e.y + e.h)) < (e.isBoss ? 150 : 120);

    if (hasLineOfSight001(scr, e)) {
      alertGiantAxeman001(e);
    } else if (e.alerted && !e.isBoss) {
      e.aggroTimer -= DT;
      if (e.aggroTimer <= 0 && distToHero > 520) {
        e.alerted = false;
        e.aiState = "PATROL";
      }
    }

    const meleeReach = e.isBoss ? 132 : 98;
    const chargeMinRange = e.isBoss ? 110 : 75;
    const chargeMaxRange = e.isBoss ? 560 : 520;

    if (e.aiState === "PATROL" || e.aiState === "WALK") {
      UBPhysics.patrolHorizontal(e, scr, 54, 1.0);
      e.weaponAngle = -0.35 + Math.sin(Math.floor(e.animTimer * 8)) * 0.12;
    } else if (e.aiState === "CHASE") {
      e.animTimer += DT * 1.45;
      e.facing = dx < 0 ? -1 : 1;
      e.vx = e.facing * Math.abs(e.vx || 54);
      e.weaponAngle = -0.45 + Math.sin(e.animTimer * 12) * 0.18;

      if (distToHero <= meleeReach && sameFloor) {
        e.aiState = "STAND_WINDUP";
        e.aiTimer = 0.34;
      } else if (e.chargeCooldown <= 0 && sameFloor && distToHero >= chargeMinRange && distToHero <= chargeMaxRange) {
        e.aiState = "CHARGE_WINDUP";
        e.aiTimer = 0.40;
        e.chargeDir = e.facing;
        SFX.beep(125, 0.18, "sawtooth", 0.09, 85);
      } else {
        e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + e.facing * (e.chaseSpeed || 96) * DT));
      }
    } else if (e.aiState === "STAND_WINDUP") {
      e.aiTimer -= DT;
      e.weaponAngle = -1.4;
      if (e.aiTimer <= 0) {
        e.aiState = "STAND_STRIKE";
        e.aiTimer = 0.18;
        e.struckThisSwing = false;
        SFX.beep(130, 0.14, "sawtooth", 0.09, 70);
      }
    } else if (e.aiState === "STAND_STRIKE") {
      e.aiTimer -= DT;
      e.weaponAngle = 1.45;
      if (!e.struckThisSwing) {
        const wpnLen = e.weaponLength || 68;
        const axeBox = {
          x: e.facing === 1 ? e.x + e.w * 0.45 : e.x + e.w * 0.55 - wpnLen,
          y: e.y + e.h * 0.18,
          w: wpnLen,
          h: e.h * 0.78
        };
        if (rectsOverlap(hero, axeBox)) {
          e.struckThisSwing = true;
          if (damageHero(e.cleaveAtk || Math.round(24 * atkMult), e.facing)) {
            e.postHitIdleTimer = GIANT_POST_HIT_IDLE_SEC_001;
            e.aiState = "IDLE";
            e.alerted = false;
            e.aggroTimer = 0;
            e.weaponAngle = -0.25;
            snapEnemyToGround(scr, e);
            return true;
          }
        }
      }
      if (e.aiTimer <= 0) {
        e.aiState = "RECOVER";
        e.aiTimer = 0.42;
      }
    } else if (e.aiState === "CHARGE_WINDUP") {
      e.aiTimer -= DT;
      e.weaponAngle = -1.55;
      if (e.aiTimer <= 0) {
        e.aiState = "CHARGE_RUN";
        e.aiTimer = 1.15;
        e.chargeDistTraveled = 0;
        e.struckThisSwing = false;
        e.chargeCooldown = 2.6;
        SFX.beep(155, 0.22, "sawtooth", 0.1, 65);
      }
    } else if (e.aiState === "CHARGE_RUN") {
      e.aiTimer -= DT;
      e.animTimer += DT * 2.4;
      const dir = e.chargeDir || e.facing;
      e.facing = dir;
      e.vx = dir * Math.abs(e.vx || 54);
      e.weaponAngle = Math.sin(e.animTimer * 22) * 1.35;

      const moveStep = dir * (e.chargeSpeed || 122.5) * DT;
      const nextX = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + moveStep));
      const actualMoved = Math.abs(nextX - e.x);
      e.x = nextX;
      e.chargeDistTraveled += actualMoved;

      if (Math.random() < 0.45) spawnParticles(e.x + e.w * 0.5, e.y + e.h - 4, "#94a3b8", 1, 70);

      if (!e.struckThisSwing) {
        const wpnLen = e.weaponLength || 68;
        const swingBox = {
          x: dir === 1 ? e.x + e.w * 0.35 : e.x + e.w * 0.65 - wpnLen,
          y: e.y + e.h * 0.16,
          w: wpnLen,
          h: e.h * 0.80
        };
        if (rectsOverlap(hero, swingBox)) {
          e.struckThisSwing = true;
          if (damageHero(e.chargeAtk || Math.round(24 * atkMult), dir)) {
            e.postHitIdleTimer = GIANT_POST_HIT_IDLE_SEC_001;
            e.aiState = "IDLE";
            e.alerted = false;
            e.aggroTimer = 0;
            e.weaponAngle = -0.25;
            snapEnemyToGround(scr, e);
            return true;
          }
        }
      }

      if (e.aiTimer <= 0 || e.chargeDistTraveled >= (e.chargeMaxDist || 260) || actualMoved < Math.abs(moveStep) * 0.25) {
        e.aiState = "RECOVER";
        e.aiTimer = 0.55;
      }
    } else if (e.aiState === "RECOVER") {
      e.aiTimer -= DT;
      e.weaponAngle = 0.85;
      if (e.aiTimer <= 0) {
        e.vx = (e.facing || -1) * Math.abs(e.vx || 54);
        e.aiState = e.alerted ? "CHASE" : "PATROL";
      }
    }

    snapEnemyToGround(scr, e);

    if (rectsOverlap(hero, e) && damageHero(e.atk || Math.round(24 * atkMult), hero.x < e.x ? -1 : 1)) {
      e.postHitIdleTimer = GIANT_POST_HIT_IDLE_SEC_001;
      e.aiState = "IDLE";
      e.alerted = false;
      e.aggroTimer = 0;
      e.weaponAngle = -0.25;
    }
    return true;
  }

  // 2. Blademan Swordsman
  if (e.kind === "blade") {
    if (e.slashCooldown > 0) e.slashCooldown = Math.max(0, e.slashCooldown - DT);
    if (e.slashTimer > 0) e.slashTimer = Math.max(0, e.slashTimer - DT);

    if (e.postHitIdleTimer > 0) {
      e.postHitIdleTimer = Math.max(0, e.postHitIdleTimer - DT);
      e.alerted = false;
      e.aggroTimer = 0;
      e.vx = (e.facing || -1) * Math.abs(e.vx || 77);
      snapEnemyToGround(scr, e);
      return true;
    }

    if (!playerSawEnemy) {
      e.alerted = false;
      e.aggroTimer = 0;
      UBPhysics.patrolHorizontal(e, scr, 77, 1.0);
      return true;
    }

    const dx = (hero.x + hero.w * 0.5) - (e.x + e.w * 0.5);
    const sameFloor = Math.abs((hero.y + hero.h) - (e.y + e.h)) < 96;

    if (hasLineOfSight001(scr, e)) {
      e.alerted = true;
      e.aggroTimer = 4.5;
    } else if (e.alerted) {
      e.aggroTimer -= DT;
      if (e.aggroTimer <= 0 && Math.abs(dx) > 420) e.alerted = false;
    }

    if (e.alerted && sameFloor) {
      e.animTimer += DT * 1.8;
      const dir = dx < 0 ? -1 : 1;
      e.facing = dir;
      e.vx = dir * Math.abs(e.vx || 77);
      e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + dir * (e.chaseSpeed || 164.5) * DT));
      snapEnemyToGround(scr, e);
    } else {
      UBPhysics.patrolHorizontal(e, scr, 77, 1.0);
    }

    const slashBox = {
      x: e.facing === 1 ? e.x + e.w * 0.4 : e.x - 22,
      y: e.y + 8,
      w: e.w * 0.6 + 22,
      h: e.h - 12
    };

    if (sameFloor && (rectsOverlap(hero, slashBox) || rectsOverlap(hero, e))) {
      e.facing = dx < 0 ? -1 : 1;
      e.vx = e.facing * Math.abs(e.vx || 77);
      if (e.slashCooldown <= 0) {
        e.slashTimer = 0.24;
        e.slashCooldown = 0.65;
        SFX.beep(260, 0.08, "sawtooth", 0.07, 140);
        if (damageHero(e.atk || Math.round(15 * atkMult), e.facing)) {
          e.postHitIdleTimer = BLADE_POST_HIT_IDLE_SEC_001;
          e.alerted = false;
          e.aggroTimer = 0;
        }
      }
    }
    return true;
  }

  // 3. Knifer Dash-Stabber
  if (e.kind === "knifer") {
    if (e.aggroTimer > 0) e.aggroTimer = Math.max(0, e.aggroTimer - DT);
    if (e.dashCooldown > 0) e.dashCooldown = Math.max(0, e.dashCooldown - DT);

    if (e.postHitIdleTimer > 0) {
      e.postHitIdleTimer = Math.max(0, e.postHitIdleTimer - DT);
      e.alerted = false;
      e.aggroTimer = 0;
      e.aiState = "IDLE";
      e.vx = (e.facing || -1) * Math.abs(e.vx || 46);
      snapEnemyToGround(scr, e);
      if (e.postHitIdleTimer === 0) e.aiState = "PATROL";
      return true;
    }

    if (!playerSawEnemy) {
      e.alerted = false;
      e.aggroTimer = 0;
      e.aiState = "PATROL";
      UBPhysics.patrolHorizontal(e, scr, 46, 0.65);
      return true;
    }

    const dx = (hero.x + hero.w * 0.5) - (e.x + e.w * 0.5);
    const sameFloor = Math.abs((hero.y + hero.h) - (e.y + e.h)) < 72;

    if (sameFloor && Math.abs(dx) < (e.visionRange || 340)) {
      e.alerted = true;
      e.aggroTimer = 3.5;
    } else if (e.aggroTimer <= 0 && e.aiState !== "DASH_WINDUP" && e.aiState !== "DASH_STAB") {
      e.alerted = false;
      e.aiState = "PATROL";
    }

    if (e.aiState === "DASH_WINDUP") {
      e.aiTimer -= DT;
      e.facing = e.dashDir || (dx < 0 ? -1 : 1);
      e.vx = e.facing * Math.abs(e.vx || 46);
      if (e.aiTimer <= 0) {
        e.aiState = "DASH_STAB";
        e.aiTimer = e.dashDuration || 0.22;
        e.struckThisDash = false;
        SFX.beep(540, 0.08, "sawtooth", 0.06, 260);
      }
    } else if (e.aiState === "DASH_STAB") {
      e.aiTimer -= DT;
      e.animTimer += DT * 2.4;
      const dir = e.dashDir || e.facing || 1;
      e.facing = dir;
      e.vx = dir * Math.abs(e.vx || 46);
      e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + dir * (e.dashSpeed || 265) * DT));

      const knifeBox = {
        x: dir === 1 ? e.x + e.w - 4 : e.x - 18,
        y: e.y + e.h * 0.28,
        w: 22,
        h: e.h * 0.48
      };

      if (sameFloor && !e.struckThisDash && (rectsOverlap(hero, knifeBox) || rectsOverlap(hero, e))) {
        e.struckThisDash = true;
        SFX.beep(240, 0.09, "sawtooth", 0.08, 120);
        if (damageHero(e.atk || Math.round(13 * atkMult), dir)) {
          e.postHitIdleTimer = KNIFER_POST_HIT_IDLE_SEC_001;
          e.aiState = "IDLE";
          e.alerted = false;
          e.aggroTimer = 0;
          snapEnemyToGround(scr, e);
          return true;
        }
      }

      if (e.aiTimer <= 0) {
        e.aiState = "STALK";
        e.dashCooldown = e.dashCooldownTime || 1.35;
      }
    } else if (e.alerted && sameFloor) {
      e.aiState = "STALK";
      e.animTimer += DT * 0.85;
      const dir = dx < 0 ? -1 : 1;
      e.facing = dir;
      e.vx = dir * Math.abs(e.vx || 46);

      if (e.dashCooldown <= 0 && Math.abs(dx) <= 118) {
        e.aiState = "DASH_WINDUP";
        e.aiTimer = e.dashWindup || 0.26;
        e.dashDir = dir;
      } else if (Math.abs(dx) > 42) {
        e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + dir * (e.chaseSpeed || 56) * DT));
      }
    } else {
      e.aiState = "PATROL";
      UBPhysics.patrolHorizontal(e, scr, 46, 0.65);
      return true;
    }

    snapEnemyToGround(scr, e);
    return true;
  }

  return false;
}

// Self-attach Book 01 physics hooks onto UBBookRuntimes
if (globalThis.UBBookRuntimes?.get?.("001")) {
  const rt001 = globalThis.UBBookRuntimes.get("001");
  rt001.physics = {
    ...(rt001.physics || {}),
    isActive: (scr) => String((scr && scr.stageId) || game.stageId || "001") === "001",
    surfaceHitParticleColor: "#5c4033",
    arrowHitParticleColor: "#cbd5e1",
    onEnemyDamaged: onEnemyDamaged001,
    onEnemyStunEnd: onEnemyStunEnd001,
    stepEnemy: stepEnemy001,
    stepWeather: stepWeather001
  };
}
