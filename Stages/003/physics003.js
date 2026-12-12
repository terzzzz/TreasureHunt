// Stages/003/physics003.js // Book 003 (Sand Crypt) Shaft Bounds, Venom/Mucus Status & Boss AI
"use strict";

const SAND_DUST_SYSTEM = {
  motes: [],
  initialized: false,

  init(worldW = 984, worldH = 1120) {
    this.motes.length = 0;
    for (let i = 0; i < 42; i++) {
      this.motes.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        r: 1.1 + Math.random() * 1.4,
        vx: -8 + Math.random() * 16,
        vy: 6 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.18 + Math.random() * 0.24
      });
    }
    this.initialized = true;
  },

  step(dt, worldW = 984, worldH = 1120) {
    if (!this.initialized) this.init(worldW, worldH);
    for (const m of this.motes) {
      m.phase += dt * 1.6;
      m.x += (m.vx + Math.sin(m.phase) * 9) * dt;
      m.y += m.vy * dt;
      if (m.y > worldH) {
        m.y = 0;
        m.x = Math.random() * worldW;
      }
      if (m.x < 0) m.x += worldW;
      else if (m.x > worldW) m.x -= worldW;
    }
  }
};

function isSandStageActive003(scr) {
  const id = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "").padStart(3, "0");
  return id === "003";
}

function hitHero003(dmg, vx, vy, invulnSec = 1.0, knockScale = 0.55, attacker = null) {
  if (typeof applyControlledHeroHit003 === "function") {
    applyControlledHeroHit003(dmg, vx, vy, invulnSec, attacker);
    return;
  }
  if (typeof damageHero === "function" && invulnSec > 0) {
    const dir = vx >= 0 ? 1 : -1;
    damageHero(dmg, vx === 0 ? 0 : dir, knockScale, 0.2, attacker);
    return;
  }
  hero.hp = Math.max(0, (hero.hp || 0) - dmg);
  if (invulnSec > 0) hero.invulnTimer = 1.0;
  if (attacker && typeof UBPhysics !== "undefined" && typeof UBPhysics.triggerPostHitIdle === "function") {
    UBPhysics.triggerPostHitIdle(attacker);
  }
  if (hero.hp <= 0) {
    game.state = "GAMEOVER";
    if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") SFX.syncBgm();
  }
}

function enforceShaftBounds003(scr) {
  if (typeof hero === "undefined" || !hero) return;
  if (typeof game !== "undefined" && game.state === "VICTORY_WALK") return;
  const worldW = (scr && scr.worldW) || BOOK003_CFG.worldW;
  const worldH = (scr && scr.worldH) || BOOK003_CFG.worldH;
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = worldW - BOOK003_CFG.wallW;
  const ceilingBottom = BOOK003_CFG.ceilingH;
  const floorTop = worldH - BOOK003_CFG.floorH;

  if (!Number.isFinite(hero.vx)) hero.vx = 0;
  if (!Number.isFinite(hero.vy)) hero.vy = 0;
  hero.vx = Math.max(-850, Math.min(850, hero.vx));
  hero.vy = Math.max(-950, Math.min(950, hero.vy));

  const hw = hero.w || 36;
  const hh = hero.h || 54;
  const maxX = Math.max(innerLeft, innerRight - hw);

  if (!Number.isFinite(hero.x) || hero.x < innerLeft) {
    hero.x = innerLeft;
    if (hero.vx < 0) hero.vx = 0;
  } else if (hero.x > maxX) {
    hero.x = maxX;
    if (hero.vx > 0) hero.vx = 0;
  }

  if (!Number.isFinite(hero.y) || hero.y < ceilingBottom) {
    hero.y = ceilingBottom;
    if (hero.vy < 0) hero.vy = 0;
  } else if (hero.y + hh > floorTop) {
    hero.y = floorTop - hh;
    if (hero.vy > 0) hero.vy = 0;
    hero.grounded = true;
  }
}

// ============================================================================
// VENOM POISON & MUCUS SLOW STATUS EFFECTS
// ============================================================================
function applyPoison003() {
  if (typeof hero === "undefined" || !hero) return;
  hero.poisoned = true;
  hero.poisonTickTimer = 15.0;
  hero.poisonTimer = 15.0;
}

function clearPoisonOnFloorTransition003(scr) {
  if (typeof hero === "undefined" || !hero) return;
  if (scr) scr._poisonFloorChecked = true;
  clearMucusSlow003();
  if (!hero.poisoned) return;
  hero.poisoned = false;
  hero.poisonTickTimer = 0;
  hero.poisonTimer = 0;
  if (scr) scr.poisonHealedBannerTimer = 2.4;
  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(660, 0.14, "triangle", 0.08, 880);
  }
}

function applyMucusSlow003(duration = 4.0) {
  if (typeof hero === "undefined" || !hero) return;
  hero.mucusSlowTimer = Math.max(hero.mucusSlowTimer || 0, duration);
  hero.slowMult = 0.80;

  if (hero.stats) {
    if (!Number.isFinite(hero._baseWalkSpeed003) && Number.isFinite(hero.stats.walkSpeed)) {
      hero._baseWalkSpeed003 = hero.stats.walkSpeed;
    }
    if (Number.isFinite(hero._baseWalkSpeed003)) {
      hero.stats.walkSpeed = hero._baseWalkSpeed003 * 0.80;
    }
    if (!Number.isFinite(hero._baseRunSpeed003) && Number.isFinite(hero.stats.runSpeed)) {
      hero._baseRunSpeed003 = hero.stats.runSpeed;
    }
    if (Number.isFinite(hero._baseRunSpeed003)) {
      hero.stats.runSpeed = hero._baseRunSpeed003 * 0.80;
    }
  }
}

function clearMucusSlow003() {
  if (typeof hero === "undefined" || !hero) return;
  hero.mucusSlowTimer = 0;
  hero.slowMult = 1.0;

  if (hero.stats) {
    if (Number.isFinite(hero._baseWalkSpeed003)) {
      hero.stats.walkSpeed = hero._baseWalkSpeed003;
      delete hero._baseWalkSpeed003;
    }
    if (Number.isFinite(hero._baseRunSpeed003)) {
      hero.stats.runSpeed = hero._baseRunSpeed003;
      delete hero._baseRunSpeed003;
    }
  }
}

function stepMucusSlow003(dt) {
  if (typeof hero === "undefined" || !hero || (hero.mucusSlowTimer || 0) <= 0) return;
  hero.mucusSlowTimer = Math.max(0, hero.mucusSlowTimer - dt);
  if (hero.mucusSlowTimer <= 0) {
    clearMucusSlow003();
  } else if (hero.stats && Number.isFinite(hero._baseWalkSpeed003)) {
    hero.stats.walkSpeed = hero._baseWalkSpeed003 * 0.80;
  }
}

// ============================================================================
// SAND WORM MUCUS BALL PROJECTILE (32x32, 16 * atkMult DMG + 20% Slow 4s)
// ============================================================================
function spawnWormMucusBall003(scr, boss, atkMult = 1) {
  if (!scr || !boss) return;
  if (!Array.isArray(scr.mucusBalls)) scr.mucusBalls = [];

  const facing = boss.facing === -1 ? -1 : 1;
  const ballSize = 32;
  const mouthCenterX = boss.x + boss.w * 0.5 + facing * (boss.w * 0.42);
  const mouthCenterY = boss.y + boss.h * 0.48;

  let targetX = mouthCenterX + facing * 260;
  let targetY = mouthCenterY + 12;
  if (typeof hero !== "undefined" && hero) {
    targetX = hero.x + (hero.w || 36) * 0.5;
    targetY = hero.y + (hero.h || 54) * 0.52;
  }

  const dx = targetX - mouthCenterX;
  const dy = targetY - mouthCenterY;
  const speed = 305;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const flightTime = Math.max(0.25, Math.min(1.5, dist / speed));
  const gravity = 115;
  const scaledDmg = Math.max(10, Math.round((boss.atk || 16) * (Number.isFinite(atkMult) ? atkMult : 1)));

  scr.mucusBalls.push({
    kind: "mucus_ball",
    owner: "sandworm",
    ownerRef: boss,
    x: Math.round(mouthCenterX - ballSize * 0.5),
    y: Math.round(mouthCenterY - ballSize * 0.5),
    w: ballSize,
    h: ballSize,
    vx: (dx / dist) * speed,
    vy: (dy / flightTime) - 0.5 * gravity * flightTime,
    gravity,
    facing,
    damage: scaledDmg,
    slowDuration: 4.0,
    state: "FLY",
    impactTimer: 0,
    puddleTimer: 0,
    life: 4.5
  });

  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(190, 0.14, "sawtooth", 0.09, 340);
  }
}

function triggerMucusImpact003(b, hitSurface = "GROUND", surfaceY = null) {
  if (!b || b.state !== "FLY") return;
  b.state = hitSurface === "GROUND" ? "IMPACT_GROUND" : "IMPACT_AIR";
  b.vx = 0;
  b.vy = 0;
  b.impactTimer = 0.28;
  b.puddleTimer = hitSurface === "GROUND" ? 1.5 : 0;
  if (Number.isFinite(surfaceY)) b.y = surfaceY - b.h;

  if (typeof game !== "undefined" && Array.isArray(game.particles)) {
    const cx = b.x + b.w * 0.5;
    const cy = b.y + b.h * 0.5;
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI * Math.random();
      const spd = 45 + Math.random() * 110;
      game.particles.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 3.5 + Math.random() * 2.5,
        color: i % 2 === 0 ? "#4ade80" : "#86efac",
        life: 0.45,
        maxLife: 0.45
      });
    }
  }

  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(145, 0.11, "triangle", 0.07, 90);
  }
}

function stepWormMucusBalls003(scr, dt) {
  if (!scr || !Array.isArray(scr.mucusBalls) || scr.mucusBalls.length === 0) return;

  const worldW = scr.worldW || BOOK003_CFG.worldW;
  const worldH = scr.worldH || BOOK003_CFG.worldH;
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = worldW - BOOK003_CFG.wallW;
  const floorTop = worldH - BOOK003_CFG.floorH;

  for (let i = scr.mucusBalls.length - 1; i >= 0; i--) {
    const b = scr.mucusBalls[i];
    if (!b) { scr.mucusBalls.splice(i, 1); continue; }

    if (b.state === "IMPACT_AIR" || b.state === "IMPACT_GROUND") {
      b.impactTimer -= dt;
      if (b.impactTimer <= 0) {
        if (b.state === "IMPACT_GROUND" && (b.puddleTimer || 0) > 0) b.state = "PUDDLE";
        else scr.mucusBalls.splice(i, 1);
      }
      continue;
    }

    if (b.state === "PUDDLE") {
      b.puddleTimer -= dt;
      if (b.puddleTimer <= 0) {
        scr.mucusBalls.splice(i, 1);
        continue;
      }
      if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
        const puddleBox = { x: b.x - 5, y: b.y + b.h - 10, w: b.w + 10, h: 10 };
        if (rectsOverlap(puddleBox, { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 })) {
          applyMucusSlow003(b.slowDuration || 4.0);
        }
      }
      continue;
    }

    b.vy += (b.gravity || 115) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) { scr.mucusBalls.splice(i, 1); continue; }

    if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
      const ballBox = { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 };
      if (rectsOverlap(ballBox, { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 })) {
        if ((hero.invulnTimer || 0) <= 0) {
          const kbDir = (b.vx || 0) >= 0 ? 1 : -1;
          hitHero003(b.damage || 16, kbDir * 95, -135, 1.0, 0.55, b.ownerRef || null);
        }
        applyMucusSlow003(b.slowDuration || 4.0);
        triggerMucusImpact003(b, "AIR");
        continue;
      }
    }

    if (b.x <= innerLeft) { b.x = innerLeft; triggerMucusImpact003(b, "AIR"); continue; }
    if (b.x + b.w >= innerRight) { b.x = innerRight - b.w; triggerMucusImpact003(b, "AIR"); continue; }

    let landedSurfaceY = null;
    if (b.y + b.h >= floorTop) {
      landedSurfaceY = floorTop;
    } else if (b.vy > 0 && Array.isArray(scr.solids)) {
      const midX = b.x + b.w * 0.5;
      for (const s of scr.solids) {
        if (!s || s.isBoundary || s.isBottomFloor) continue;
        if (midX >= s.x && midX <= s.x + s.w && b.y + b.h >= s.y && b.y + b.h - b.vy * dt <= s.y + 8) {
          landedSurfaceY = s.y;
          break;
        }
      }
    }

    if (landedSurfaceY !== null) triggerMucusImpact003(b, "GROUND", landedSurfaceY);
  }
}

// ============================================================================
// SAND WORM BOSS AI & POISON DARTS
// ============================================================================
function stepSandWormBoss003(e, scr, atkMult) {
  const dt = UBPhysics.getDelta();
  const worldW = (scr && scr.worldW) || BOOK003_CFG.worldW;
  const worldH = (scr && scr.worldH) || 720;
  const floorY = e.floorY || (worldH - BOOK003_CFG.floorH);

  if (!e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD") {
    if (e.state !== "DYING" && e.state !== "DEAD") {
      e.hp = 0;
      e.alive = false;
      e.state = "DYING";
      e.deathTimer = 0;
      e.vx = 0;

      if (typeof game !== "undefined") {
        if (!game.bossDefeated && !e._bossScored003) game.score = (game.score || 0) + (e.scoreValue || 5000);
        e._bossScored003 = true;
        game.bossDefeated = true;
        game.shakeTimer = 0.45;
      }
      if (scr && scr.exit) scr.exit.lockedUntilBossDead = false;
      if (Array.isArray(scr.mucusBalls)) scr.mucusBalls.length = 0;
      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") SFX.beep(130, 0.45, "sawtooth", 0.14, 55);
    }

    e.deathTimer = (e.deathTimer || 0) + dt;
    e.y = floorY - e.h;
    if (e.deathTimer >= 1.8) e.state = "DEAD";
    return true;
  }

  if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if (e.stunTimer > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.vx = 0;
    return true;
  }

  const hasHero = typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY";
  const heroCx = hasHero ? hero.x + (hero.w || 36) * 0.5 : worldW * 0.5;
  const bossCx = e.x + e.w * 0.5;
  const dxToHero = heroCx - bossCx;

  if (e.state === "SHOOT") {
    e.vx = 0;
    e.shootTimer = (e.shootTimer || 0) + dt;

    if (!e._shotFiredThisCycle && e.shootTimer >= 0.30) {
      e._shotFiredThisCycle = true;
      spawnWormMucusBall003(scr, e, atkMult);
    }
    if (e.shootTimer >= 0.88) {
      e.state = "WALK";
      e.shootTimer = 0;
      e._shotFiredThisCycle = false;
      e.shootCooldown = 2.35;
    }
  } else {
    e.state = "WALK";
    e.facing = dxToHero >= 0 ? 1 : -1;
    e.animTimer = (e.animTimer || 0) + dt * 7.5;

    const absDx = Math.abs(dxToHero);
    const moveSpeed = 82;
    if (absDx > 290) e.vx = e.facing * moveSpeed;
    else if (absDx < 175) e.vx = -e.facing * (moveSpeed * 0.72);
    else e.vx = Math.sin((e.animTimer || 0) * 0.55) * 42;

    e.x += e.vx * dt;
    const minX = e.patrolMinX ?? (BOOK003_CFG.wallW + 14);
    const maxX = e.patrolMaxX ?? (worldW - BOOK003_CFG.wallW - e.w - 14);
    if (e.x < minX) { e.x = minX; e.vx = Math.abs(e.vx); }
    else if (e.x > maxX) { e.x = maxX; e.vx = -Math.abs(e.vx); }

    e.shootCooldown = (e.shootCooldown ?? 1.5) - dt;
    if (hasHero && e.shootCooldown <= 0) {
      e.state = "SHOOT";
      e.shootTimer = 0;
      e._shotFiredThisCycle = false;
      e.facing = dxToHero >= 0 ? 1 : -1;
      e.vx = 0;
    }
  }

  e.y = floorY - e.h;

  if (hasHero && (hero.invulnTimer || 0) <= 0) {
    const bodyBox = { x: e.x + 16, y: e.y + 14, w: e.w - 32, h: e.h - 14 };
    if (rectsOverlap(bodyBox, { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 })) {
      const kbDir = heroCx >= bossCx ? 1 : -1;
      const dmg = Math.max(10, Math.round((e.contactDamage || 14) * (atkMult || 1)));
      hitHero003(dmg, kbDir * 180, -210, 1.0, 0.85, e);
    }
  }
  return true;
}

function spawnPoisonDart003(scr, e, atkMult = 1) {
  if (!scr || !e) return;
  if (!Array.isArray(scr.darts)) scr.darts = [];

  const facing = e.facing === -1 ? -1 : 1;
  const dartW = 18, dartH = 6;
  const dartSpd = (typeof BOOK003_DARTMAN_CFG !== "undefined" && BOOK003_DARTMAN_CFG.dartSpeed) || 240;
  scr.darts.push({
    kind: "poison_dart",
    owner: "dartman",
    ownerRef: e,
    x: facing === 1 ? (e.x + (e.w || 34) + 6) : (e.x - dartW - 6),
    y: e.y + Math.round((e.h || 56) * 0.24),
    w: dartW,
    h: dartH,
    vx: facing * dartSpd,
    vy: 0,
    facing,
    damage: Math.max(4, Math.round(7 * (atkMult || 1))),
    life: 3.5
  });

  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(520, 0.07, "triangle", 0.06, 780);
  }
}

function stepPoisonDarts003(scr, dt) {
  if (!scr || !Array.isArray(scr.darts) || scr.darts.length === 0) return;

  const worldW = scr.worldW || BOOK003_CFG.worldW;
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = worldW - BOOK003_CFG.wallW;

  for (let i = scr.darts.length - 1; i >= 0; i--) {
    const d = scr.darts[i];
    if (!d || d.dead || d.alive === false) { scr.darts.splice(i, 1); continue; }

    d.x += (d.vx || 0) * dt;
    d.y += (d.vy || 0) * dt;
    d.life = (d.life ?? 3.2) - dt;

    if (d.life <= 0 || d.x < innerLeft || d.x + (d.w || 18) > innerRight) {
      scr.darts.splice(i, 1);
      continue;
    }

    if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
      if ((hero.invulnTimer || 0) > 0) continue;
      const dw = d.w || 18, dh = d.h || 6;
      if (rectsOverlap({ x: d.x, y: d.y, w: dw, h: dh }, { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 })) {
        const kbDir = (d.vx || 0) >= 0 ? 1 : -1;
        hitHero003(d.damage || 7, kbDir * 22, 0, 1.0, 0.2, d.ownerRef || null);
        applyPoison003();

        if (Array.isArray(game.particles)) {
          for (let p = 0; p < 7; p++) {
            game.particles.push({
              x: d.x + dw * 0.5,
              y: d.y + dh * 0.5,
              vx: (Math.random() - 0.5) * 65,
              vy: -20 - Math.random() * 40,
              size: 3.5,
              color: p % 2 === 0 ? "#c084fc" : "#4ade80",
              life: 0.45,
              maxLife: 0.45
            });
          }
        }
        scr.darts.splice(i, 1);
      }
    }
  }
}

function stepWeather003(scr) {
  const dt = UBPhysics.getDelta();
  const worldW = (scr && scr.worldW) || BOOK003_CFG.worldW;
  const worldH = (scr && scr.worldH) || BOOK003_CFG.worldH;
  if (typeof game !== "undefined" && game) {
    game.worldW = worldW;
    game.worldH = worldH;
  }

  enforceShaftBounds003(scr);
  SAND_DUST_SYSTEM.step(dt, worldW, worldH);
  stepPoisonDarts003(scr, dt);
  stepWormMucusBalls003(scr, dt);
  stepMucusSlow003(dt);

  if (scr && !scr._poisonFloorChecked) {
    clearPoisonOnFloorTransition003(scr);
  }
  if (scr && scr.poisonHealedBannerTimer > 0) {
    scr.poisonHealedBannerTimer = Math.max(0, scr.poisonHealedBannerTimer - dt);
  }

  // Advance death animations for defeated Book 03 enemies
  for (const e of (scr?.enemies || [])) {
    if (!e || (e.alive && e.hp > 0)) continue;
    if (e.kind === "sandworm" && e.state !== "DEAD") {
      stepSandWormBoss003(e, scr, 1);
    } else if (e.kind === "scorpion" || e.kind === "dartman") {
      if (e.state !== "DEAD") {
        e.state = "DEAD";
        e.alive = false;
        e.vx = 0;
        e.deadTimer = 1.25;
      } else if ((e.deadTimer || 0) > 0) {
        e.deadTimer = Math.max(0, e.deadTimer - dt);
      }
    }
  }

  // Tick active poison: 3 HP every 15 seconds
  if (typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY") {
    hero.poisonTickTimer = (Number.isFinite(hero.poisonTickTimer) ? hero.poisonTickTimer : 15.0) - dt;
    hero.poisonTimer = Math.max(0, hero.poisonTickTimer);

    if (hero.poisonTickTimer <= 0) {
      hero.poisonTickTimer = 15.0;
      hero.poisonTimer = 15.0;
      hitHero003(3, hero.vx || 0, hero.vy || 0, 0, 0);

      if (Array.isArray(game.particles)) {
        for (let i = 0; i < 8; i++) {
          game.particles.push({
            x: hero.x + hero.w * 0.5 + (Math.random() - 0.5) * 18,
            y: hero.y + hero.h * 0.4 + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 45,
            vy: -25 - Math.random() * 40,
            size: 4,
            color: i % 2 === 0 ? "#c084fc" : "#4ade80",
            life: 0.55,
            maxLife: 0.55
          });
        }
      }
      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") SFX.beep(240, 0.12, "sawtooth", 0.07);
    }
  }
}

function onEnemyDamaged003(e) {
  if (!e || !e.alive || typeof hero === "undefined" || !hero) return;
  const heroCx = hero.x + (hero.w || 36) * 0.5;
  const enemyCx = e.x + (e.w || 36) * 0.5;
  if (e.kind === "snake" && e.state === "COILED") {
    e.state = "ALERT";
    e.stateTimer = 0.2;
    e.facing = heroCx < enemyCx ? -1 : 1;
  } else if (e.kind === "scorpion" || e.kind === "dartman") {
    e.facing = heroCx < enemyCx ? -1 : 1;
  }
}

function onEnemyStunEnd003(e) {
  e.aiState = e.kind === "sandworm" ? "WALK" : "PATROL";
}

function stepEnemy003(e, scr, atkMult, playerSawEnemy) {
  if (!e || e.kind === "alien") return false;
  if (e.kind === "sandworm") return stepSandWormBoss003(e, scr, atkMult);
  if (e.kind === "snake") return typeof stepSnakeEnemy003 === "function" ? stepSnakeEnemy003(e, scr, atkMult, playerSawEnemy) : true;
  if (e.kind === "scorpion") return typeof stepScorpionEnemy003 === "function" ? stepScorpionEnemy003(e, scr, atkMult, playerSawEnemy) : true;
  if (e.kind === "dartman") return typeof stepDartmanEnemy003 === "function" ? stepDartmanEnemy003(e, scr, atkMult, playerSawEnemy) : true;
  return false;
}

// Self-attach Book 03 physics hooks onto UBBookRuntimes
if (globalThis.UBBookRuntimes?.get?.("003")) {
  const rt003 = globalThis.UBBookRuntimes.get("003");
  rt003.physics = {
    ...(rt003.physics || {}),
    isActive: isSandStageActive003,
    surfaceHitParticleColor: "#d97706",
    arrowHitParticleColor: "#86efac",
    onRoomEnter: clearPoisonOnFloorTransition003,
    onEnemyStunEnd: onEnemyStunEnd003,
    onEnemyDamaged: onEnemyDamaged003,
    stepEnemy: stepEnemy003,
    stepWeather: stepWeather003
  };
}
