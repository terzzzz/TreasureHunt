// Stages/005/physics005.js // Book 05 (Limestone Cavern) Projectiles, Web Slow & Runtime Hooks
"use strict";

function isCavernStageActive005(scr) {
  const id = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "").padStart(3, "0");
  return id === "005";
}

// ============================================================================
// SPIDER WEB SLOW STATUS EFFECT
// ============================================================================

function applyWebSlow005(duration = 3.2) {
  if (typeof hero === "undefined" || !hero) return;
  hero.webSlowTimer = Math.max(hero.webSlowTimer || 0, duration);
  if (hero.stats) {
    if (!Number.isFinite(hero._baseWalkSpeed005) && Number.isFinite(hero.stats.walkSpeed)) {
      hero._baseWalkSpeed005 = hero.stats.walkSpeed;
    }
    if (Number.isFinite(hero._baseWalkSpeed005)) {
      hero.stats.walkSpeed = hero._baseWalkSpeed005 * 0.72;
    }
    if (!Number.isFinite(hero._baseRunSpeed005) && Number.isFinite(hero.stats.runSpeed)) {
      hero._baseRunSpeed005 = hero.stats.runSpeed;
    }
    if (Number.isFinite(hero._baseRunSpeed005)) {
      hero.stats.runSpeed = hero._baseRunSpeed005 * 0.72;
    }
  }
}

function clearWebSlow005() {
  if (typeof hero === "undefined" || !hero) return;
  hero.webSlowTimer = 0;
  hero.webTrapTimer = 0;
  if (hero.stats) {
    if (Number.isFinite(hero._baseWalkSpeed005)) {
      hero.stats.walkSpeed = hero._baseWalkSpeed005;
      delete hero._baseWalkSpeed005;
    }
    if (Number.isFinite(hero._baseRunSpeed005)) {
      hero.stats.runSpeed = hero._baseRunSpeed005;
      delete hero._baseRunSpeed005;
    }
  }
}

function stepWebSlow005(dt) {
  if (typeof hero === "undefined" || !hero) return;
  if ((hero.webSlowTimer || 0) <= 0) return;
  hero.webSlowTimer = Math.max(0, hero.webSlowTimer - dt);
  if (hero.webSlowTimer <= 0) {
    hero.webSlowTimer = 0;
    if (hero.stats) {
      if (Number.isFinite(hero._baseWalkSpeed005)) {
        hero.stats.walkSpeed = hero._baseWalkSpeed005;
        delete hero._baseWalkSpeed005;
      }
      if (Number.isFinite(hero._baseRunSpeed005)) {
        hero.stats.runSpeed = hero._baseRunSpeed005;
        delete hero._baseRunSpeed005;
      }
    }
  }
}

// ============================================================================
// CAVERN PROJECTILES: SPIDER WEBS, SONIC ECHO RINGS & BLOOD FEATHERS
// ============================================================================

function stepCavernProjectiles005(scr, dt) {
  if (!scr) return;
  const worldW = scr.worldW || BOOK005_CFG.worldW;
  const worldH = scr.worldH || BOOK005_CFG.worldH;
  const wallW = BOOK005_CFG.wallW;

  // 1. Spider-Hybrid Web Shots (0.40s full snare + brief post-snare slow!)
  if (Array.isArray(scr.enemyWebs)) {
    for (let i = scr.enemyWebs.length - 1; i >= 0; i--) {
      const w = scr.enemyWebs[i];
      if (!w) { scr.enemyWebs.splice(i, 1); continue; }
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.life -= dt;

      if (w.life <= 0 || w.x < wallW || w.x > worldW - wallW || w.y > worldH - BOOK005_CFG.floorH) {
        if (typeof spawnParticles === "function") spawnParticles(w.x, w.y, "#e2e8f0", 5, 80);
        scr.enemyWebs.splice(i, 1);
        continue;
      }

      if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
        const cx = Math.max(hero.x, Math.min(w.x, hero.x + hero.w));
        const cy = Math.max(hero.y, Math.min(w.y, hero.y + hero.h));
        if (Math.hypot(w.x - cx, w.y - cy) <= (w.r || 9) + 2) {
          if ((hero.invulnTimer || 0) <= 0) {
            damageHero(w.damage || 8, w.vx >= 0 ? 1 : -1, 0.35, 0.10, w.ownerRef || null);
          }
          hero.webTrapTimer = 0.40;
          applyWebSlow005(2.4);
          if (typeof spawnParticles === "function") spawnParticles(w.x, w.y, "#f1f5f9", 10, 120);
          SFX?.beep?.(260, 0.12, "triangle", 0.08, 120);
          scr.enemyWebs.splice(i, 1);
        }
      }
    }
  }

  // 2. Vampire Boss Expanding Sonic Echo Rings (visual telegraph friendly for Deaf trait!)
  if (Array.isArray(scr.sonicRings)) {
    for (let i = scr.sonicRings.length - 1; i >= 0; i--) {
      const ring = scr.sonicRings[i];
      if (!ring) { scr.sonicRings.splice(i, 1); continue; }
      ring.radius += (ring.speed || 210) * dt;
      if (ring.radius >= (ring.maxRadius || 430)) {
        scr.sonicRings.splice(i, 1);
        continue;
      }

      if (!ring.hitHero && typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY" && (hero.invulnTimer || 0) <= 0) {
        const hx = hero.x + (hero.w || 34) * 0.5;
        const hy = hero.y + (hero.h || 50) * 0.5;
        const dist = Math.hypot(hx - ring.x, hy - ring.y);
        if (Math.abs(dist - ring.radius) <= 13) {
          const gapCount = Math.max(1, ring.gapCount || 3);
          const halfGap = (ring.gapWidth || 0.72) * 0.5;
          const sector = (Math.PI * 2) / gapCount;
          const heroAng = Math.atan2(hy - ring.y, hx - ring.x);
          const rel = (((heroAng - (ring.gapOffset || 0)) % sector) + sector) % sector;
          const distToGapCenter = Math.min(rel, sector - rel);
          const inGap = distToGapCenter <= halfGap;
          if (!inGap) {
            ring.hitHero = true;
            damageHero(ring.damage || 12, hx >= ring.x ? 1 : -1, 0.55, 0.14, ring.ownerRef || null);
            if (typeof spawnParticles === "function") spawnParticles(hx, hy, "#c084fc", 10, 140);
          }
        }
      }
    }
  }

  // 3. Vampire Boss Crimson Blood-Feather / Fang Volley
  if (Array.isArray(scr.bloodFeathers)) {
    for (let i = scr.bloodFeathers.length - 1; i >= 0; i--) {
      const f = scr.bloodFeathers[i];
      if (!f) { scr.bloodFeathers.splice(i, 1); continue; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;

      if (f.life <= 0 || f.x < wallW - 10 || f.x > worldW - wallW + 10 || f.y < 10 || f.y > worldH - BOOK005_CFG.floorH) {
        if (typeof spawnParticles === "function") spawnParticles(f.x, f.y, "#f43f5e", 5, 95);
        scr.bloodFeathers.splice(i, 1);
        continue;
      }

      if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
        const cx = Math.max(hero.x, Math.min(f.x, hero.x + hero.w));
        const cy = Math.max(hero.y, Math.min(f.y, hero.y + hero.h));
        if (Math.hypot(f.x - cx, f.y - cy) <= (f.r || 7) + 2) {
          if ((hero.invulnTimer || 0) <= 0) {
            damageHero(f.damage || 10, f.vx >= 0 ? 1 : -1, 0.52, 0.14, f.ownerRef || null);
          }
          if (typeof spawnParticles === "function") spawnParticles(f.x, f.y, "#e11d48", 10, 140);
          scr.bloodFeathers.splice(i, 1);
        }
      }
    }
  }
}

function stepWeather005(scr) {
  if (!isCavernStageActive005(scr)) return;
  const dt = UBPhysics.getDelta();

  if (typeof game !== "undefined" && game) {
    game.worldW = scr.worldW || BOOK005_CFG.worldW;
    game.worldH = scr.worldH || BOOK005_CFG.worldH;
  }

  if (typeof enforceRoomBounds === "function") enforceRoomBounds(scr);

  stepCavernProjectiles005(scr, dt);
  stepWebSlow005(dt);

  // Advance multi-frame death timers cleanly for ALL Book 05 enemies
  for (const e of (scr.enemies || [])) {
    if (!e || (e.alive && e.hp > 0)) continue;
    if (e.kind === "vampire_boss") {
      if (e.state !== "DEAD") stepVampireBoss005(e, scr, 1);
    } else if (e.kind === "cave_bat" || e.kind === "spider_hybrid" || e.kind === "gargoyle") {
      if (e.state !== "DYING" && e.state !== "DEAD") {
        e.state = "DYING";
        e.deathTimer = 0;
        e.vx = 0;
      }
      e.deathTimer = (e.deathTimer || 0) + dt;
      // Let dying spider_hybrid fall to floor if killed while on ceiling
      if (e.kind === "spider_hybrid" && e.phase !== "GROUND") {
        e.vy = Math.min((e.vy || 0) + 980 * dt, 680);
        e.y += e.vy * dt;
        const floorY = (scr.worldH || BOOK005_CFG.worldH) - BOOK005_CFG.floorH;
        const landY = typeof getSupportingFloorYAt === "function"
          ? getSupportingFloorYAt(scr, e.x + e.w * 0.5, e.y + e.h, 24)
          : null;
        if (landY !== null && e.vy >= 0) {
          e.y = landY - e.h;
          e.vy = 0;
          e.phase = "GROUND";
        } else if (e.y + e.h >= floorY) {
          e.y = floorY - e.h;
          e.vy = 0;
          e.phase = "GROUND";
        }
      }
      const maxDur = e.kind === "cave_bat"
        ? BOOK005_BAT_CFG.deathDurationSec
        : (e.kind === "spider_hybrid" ? BOOK005_SPIDER_CFG.deathDurationSec : BOOK005_GARGOYLE_CFG.deathDurationSec);
      if (e.deathTimer >= maxDur) e.state = "DEAD";
    }
  }
}

function modifyEnemyDamage005(e, dmg) {
  if (!e || !e.alive) return dmg;
  // Limestone Gargoyle takes 50% reduced chip damage while PETRIFIED in stone!
  if (e.kind === "gargoyle" && e.petrified) {
    return Math.max(1, Math.round(dmg * BOOK005_GARGOYLE_CFG.petrifiedDmgMult));
  }
  return dmg;
}

function onEnemyDamaged005(e) {
  if (!e || !e.alive) return;

  // Spider-Human Hybrid Phase 2 Trigger: shooting it while inverted detaches it permanently!
  if (e.kind === "spider_hybrid" && e.phase === "CEILING") {
    e.phase = "FALLING";
    e.isFlying = false;
    e.vy = 20;
    e.state = "FALLING";
    if (typeof spawnParticles === "function") {
      spawnParticles(e.x + e.w * 0.5, e.y + 8, "#f1f5f9", 14, 160);
    }
    SFX?.beep?.(340, 0.14, "sawtooth", 0.08, 120);
  }

  // Limestone Gargoyle wakes up when shot while petrified
  if (e.kind === "gargoyle" && e.petrified) {
    e.petrified = false;
    e.state = "AWAKEN";
    e.stateTimer = BOOK005_GARGOYLE_CFG.awakenSec;
    if (typeof hero !== "undefined" && hero) {
      e.facing = (hero.x + hero.w * 0.5) < (e.x + e.w * 0.5) ? -1 : 1;
    }
    if (typeof spawnParticles === "function") {
      spawnParticles(e.x + e.w * 0.5, e.y + e.h * 0.4, "#cbd5e1", 14, 160);
    }
  }
}

function onEnemyStunEnd005(e) {
  if (!e) return;
  e.state = e.kind === "vampire_boss" ? "HOVER" : "PATROL";
  e.aiState = e.state;
}

function stepEnemy005(e, scr, atkMult, playerSawEnemy) {
  if (!e || e.kind === "alien") return false;
  if (e.kind === "vampire_boss") return stepVampireBoss005(e, scr, atkMult);
  if (e.kind === "cave_bat") return stepCaveBat005(e, scr, atkMult, playerSawEnemy);
  if (e.kind === "spider_hybrid") return stepSpiderHybrid005(e, scr, atkMult, playerSawEnemy);
  if (e.kind === "gargoyle") return stepGargoyle005(e, scr, atkMult);
  return false;
}

if (globalThis.UBBookRuntimes?.get?.("005")) {
  const rt005 = globalThis.UBBookRuntimes.get("005");
  rt005.physics = {
    ...(rt005.physics || {}),
    isActive: isCavernStageActive005,
    surfaceHitParticleColor: "#94a3b8",
    arrowHitParticleColor: "#a855f7",
    onRoomEnter: () => clearWebSlow005(),
    onEnemyStunEnd: onEnemyStunEnd005,
    modifyEnemyDamage: modifyEnemyDamage005,
    onEnemyDamaged: onEnemyDamaged005,
    stepEnemy: stepEnemy005,
    stepWeather: stepWeather005
  };
}
