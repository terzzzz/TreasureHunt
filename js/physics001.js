// js/physics001.js //
"use strict";

// Book 001 (Ink Ruins) Enemy Post-Hit Idle Pause Tuning
const BLADE_POST_HIT_IDLE_SEC = 4.0;
const KNIFER_POST_HIT_IDLE_SEC = 4.0;

/**
 * Alerts a Book 001 `blade` or `knifer` enemy upon taking damage and turns it toward the hero.
 */
function onStage001EnemyDamaged(enemy) {
  if (!enemy) return;
  if (enemy.kind === "blade" || enemy.kind === "knifer") {
    enemy.alerted = true;
    enemy.aggroTimer = 5.0;
    enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
    enemy.vx = enemy.facing * Math.abs(enemy.vx || (enemy.kind === "knifer" ? 46 : 77));
  }
}

/**
 * Steps Book 001 (Ink Ruins) exclusive enemies (`blade` swordsmen and `knifer` dash-stabbers),
 * returning `true` if `e` was handled by this stage module.
 */
function stepStage001Enemy(e, scr, atkMult, playerSawEnemy) {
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
      e.animTimer += DT;
      e.x += e.vx * DT;
      if (e.x <= e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
      if (e.x + e.w >= e.maxX) { e.x = e.maxX - e.w; e.vx = -Math.abs(e.vx); }
      e.facing = e.vx < 0 ? -1 : 1;
      snapEnemyToGround(scr, e);
      return true;
    }

    const ex = e.x + e.w * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const dx = hx - ex;
    const dist = Math.abs(dx);
    const sameFloor = Math.abs((hero.y + hero.h) - (e.y + e.h)) < 96;
    const canSee = hasGiantLineOfSight(scr, e);

    if (canSee) {
      e.alerted = true;
      e.aggroTimer = 4.5;
    } else if (e.alerted) {
      e.aggroTimer -= DT;
      if (e.aggroTimer <= 0 && dist > 420) e.alerted = false;
    }

    if (e.alerted && sameFloor) {
      e.animTimer += DT * 1.8;
      const dir = dx < 0 ? -1 : 1;
      e.facing = dir;
      e.vx = dir * Math.abs(e.vx || 77);
      const runSpeed = e.chaseSpeed || 164.5;
      e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + dir * runSpeed * DT));
    } else {
      e.animTimer += DT;
      e.vx = (e.facing || -1) * Math.abs(e.vx || 77);
      e.x += e.vx * DT;
      if (e.x <= e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
      if (e.x + e.w >= e.maxX) { e.x = e.maxX - e.w; e.vx = -Math.abs(e.vx); }
      e.facing = e.vx < 0 ? -1 : 1;
    }

    snapEnemyToGround(scr, e);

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
          e.postHitIdleTimer = BLADE_POST_HIT_IDLE_SEC;
          e.alerted = false;
          e.aggroTimer = 0;
        }
      }
    }
    return true;
  }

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
      if (e.postHitIdleTimer === 0) {
        e.aiState = "PATROL";
      }
      return true;
    }

    if (!playerSawEnemy) {
      e.alerted = false;
      e.aggroTimer = 0;
      e.aiState = "PATROL";
      e.animTimer += DT * 0.65;
      e.x += e.vx * DT;
      if (e.x <= e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x + e.w >= e.maxX) {
        e.x = e.maxX - e.w;
        e.vx = -Math.abs(e.vx);
      }
      e.facing = e.vx < 0 ? -1 : 1;
      snapEnemyToGround(scr, e);
      return true;
    }

    const eCenterX = e.x + e.w * 0.5;
    const hCenterX = hero.x + hero.w * 0.5;
    const dx = hCenterX - eCenterX;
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
      const dashSpd = e.dashSpeed || 265;
      e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + dir * dashSpd * DT));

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
          e.postHitIdleTimer = KNIFER_POST_HIT_IDLE_SEC;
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
        const stalkSpeed = e.chaseSpeed || 56;
        e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + dir * stalkSpeed * DT));
      }
    } else {
      e.aiState = "PATROL";
      e.animTimer += DT * 0.65;
      e.vx = (e.facing || -1) * Math.abs(e.vx || 46);
      e.x += e.vx * DT;
      if (e.x <= e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x + e.w >= e.maxX) {
        e.x = e.maxX - e.w;
        e.vx = -Math.abs(e.vx);
      }
      e.facing = e.vx < 0 ? -1 : 1;
    }

    snapEnemyToGround(scr, e);
    return true;
  }

  return false;
}
