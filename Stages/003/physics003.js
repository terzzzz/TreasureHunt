// Stages/003/physics003.js // Updated: 2026-12-09 (Shaft Bounds + Snake/Scorpion/Dartman Routing + Poison Darts)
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
      if (m.x < 0) {
        m.x += worldW;
      } else if (m.x > worldW) {
        m.x -= worldW;
      }
    }
  }
};

function isSandStageActive003(scr) {
  const id = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "").padStart(3, "0");
  return id === "003";
}

function enforceShaftBounds003(scr) {
  if (typeof hero === "undefined" || !hero) return;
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

// Poison status helpers (3 HP every 15s; resets 15s timer on re-hit; cleared + "POISON HEALED" on floor transition)
function applyPoison003() {
  if (typeof hero === "undefined" || !hero) return;
  hero.poisoned = true;
  hero.poisonTickTimer = 15.0;
  hero.poisonTimer = 15.0;
}

function clearPoisonOnFloorTransition003(scr) {
  if (typeof hero === "undefined" || !hero || !hero.poisoned) return;
  hero.poisoned = false;
  hero.poisonTickTimer = 0;
  hero.poisonTimer = 0;
  if (scr) {
    scr.poisonHealedBannerTimer = 2.4;
  }
  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(660, 0.14, "triangle", 0.08, 880);
  }
}

function spawnPoisonDart003(scr, e, atkMult = 1) {
  if (!scr || !e) return;
  if (!Array.isArray(scr.darts)) scr.darts = [];

  const facing = e.facing === -1 ? -1 : 1;
  const dartW = 18;
  const dartH = 6;
  const startX = facing === 1 ? (e.x + (e.w || 34) + 6) : (e.x - dartW - 6);
  const startY = e.y + Math.round((e.h || 56) * 0.24);

  scr.darts.push({
    kind: "poison_dart",
    owner: "dartman",
    x: startX,
    y: startY,
    w: dartW,
    h: dartH,
    vx: facing * 340,
    vy: 0,
    facing,
    damage: Math.max(4, Math.round(7 * (atkMult || 1))),
    life: 3.2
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
    if (!d || d.dead || d.alive === false) {
      scr.darts.splice(i, 1);
      continue;
    }

    d.x += (d.vx || 0) * dt;
    d.y += (d.vy || 0) * dt;
    d.life = (d.life ?? 3.2) - dt;

    // Remove dart if expired or hits shaft outer walls
    if (d.life <= 0 || d.x < innerLeft || d.x + (d.w || 18) > innerRight) {
      scr.darts.splice(i, 1);
      continue;
    }

    // Check hit against hero during active gameplay
    if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
      const hw = hero.w || 36;
      const hh = hero.h || 54;
      const dw = d.w || 18;
      const dh = d.h || 6;

      const hitHero =
        d.x < hero.x + hw &&
        d.x + dw > hero.x &&
        d.y < hero.y + hh &&
        d.y + dh > hero.y;

      if (hitHero) {
        const knockVx = (d.vx || 0) >= 0 ? 130 : -130;
        if (typeof damageHero === "function") {
          damageHero(d.damage || 7, knockVx, -95, 0.45);
        } else {
          hero.hp = Math.max(0, (hero.hp || 0) - (d.damage || 7));
          if (hero.hp <= 0) {
            game.state = "GAMEOVER";
            if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") {
              SFX.syncBgm();
            }
          }
        }

        // Apply/refresh 15-second poison status
        applyPoison003();

        if (Array.isArray(game.particles)) {
          for (let p = 0; p < 7; p++) {
            game.particles.push({
              x: d.x + dw * 0.5,
              y: d.y + dh * 0.5,
              vx: (Math.random() - 0.5) * 75,
              vy: -20 - Math.random() * 45,
              size: 3.5,
              color: "#4ade80",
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

// Built-in fallback AI if stage003.js does not define stepDartmanEnemy003
function defaultStepDartman003(e, scr, atkMult) {
  const dt = 1 / 60;
  if (!e.alive || e.hp <= 0) {
    e.alive = false;
    e.state = "DEAD";
    e.vx = 0;
    return true;
  }

  if ((e.hurtTimer || 0) > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if ((e.stunTimer || 0) > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.vx = 0;
    return true;
  }

  e.cooldown = Math.max(0, (e.cooldown || 0) - dt);
  e.animTimer = (e.animTimer || 0) + dt;

  const hasHero = typeof hero !== "undefined" && hero && Number.isFinite(hero.x);
  const dx = hasHero ? (hero.x + (hero.w || 36) * 0.5) - (e.x + (e.w || 34) * 0.5) : 9999;
  const dy = hasHero ? Math.abs((hero.y + (hero.h || 54) * 0.5) - (e.y + (e.h || 56) * 0.5)) : 9999;
  const inSight = hasHero && Math.abs(dx) <= 340 && dy <= 76;

  if (!e.state) e.state = "PATROL";

  if (e.state === "DART_DRAW" || e.state === "DART_AIM" || e.state === "DART_FIRE") {
    e.vx = 0;
    e.shootTimer = (e.shootTimer || 0) + dt;
    if (e.shootTimer < 0.18) {
      e.state = "DART_DRAW";
    } else if (e.shootTimer < 0.52) {
      e.state = "DART_AIM";
    } else if (e.shootTimer < 0.82) {
      e.state = "DART_FIRE";
      if (!e._dartFiredThisVolley) {
        e._dartFiredThisVolley = true;
        spawnPoisonDart003(scr, e, atkMult);
      }
    } else {
      e.state = "PATROL";
      e.shootTimer = 0;
      e._dartFiredThisVolley = false;
      e.cooldown = 1.65;
    }
    return true;
  }

  if (inSight && e.cooldown <= 0) {
    e.facing = dx >= 0 ? 1 : -1;
    e.vx = 0;
    e.state = "DART_DRAW";
    e.shootTimer = 0;
    e._dartFiredThisVolley = false;
    return true;
  }

  // Patrol platform bounds safely
  const speed = 56;
  e.facing = e.facing === -1 ? -1 : 1;
  e.vx = e.facing * speed;
  e.x += e.vx * dt;

  const minX = Number.isFinite(e.patrolMinX) ? e.patrolMinX : BOOK003_CFG.wallW + 8;
  const maxX = Number.isFinite(e.patrolMaxX)
    ? e.patrolMaxX
    : ((scr?.worldW || BOOK003_CFG.worldW) - BOOK003_CFG.wallW - (e.w || 34) - 8);

  if (e.x <= minX) {
    e.x = minX;
    e.facing = 1;
  } else if (e.x >= maxX) {
    e.x = maxX;
    e.facing = -1;
  }

  e.state = "PATROL";
  return true;
}

function stepWeather003(scr) {
  const dt = 1 / 60;
  const worldW = (scr && scr.worldW) || BOOK003_CFG.worldW;
  const worldH = (scr && scr.worldH) || BOOK003_CFG.worldH;
  if (typeof game !== "undefined" && game) {
    game.worldW = worldW;
    game.worldH = worldH;
  }
  enforceShaftBounds003(scr);
  SAND_DUST_SYSTEM.step(dt, worldW, worldH);
  stepPoisonDarts003(scr, dt);

  // Clear poison automatically upon entering a new floor
  if (scr && !scr._poisonFloorChecked) {
    scr._poisonFloorChecked = true;
    clearPoisonOnFloorTransition003(scr);
  }

  if (scr && scr.poisonHealedBannerTimer > 0) {
    scr.poisonHealedBannerTimer = Math.max(0, scr.poisonHealedBannerTimer - dt);
  }

  // Keep dead scorpion & dartman display timers ticking even if shared physics skips !e.alive
  if (scr && Array.isArray(scr.enemies)) {
    for (const e of scr.enemies) {
      if (e && (e.kind === "scorpion" || e.kind === "dartman") && (!e.alive || e.hp <= 0)) {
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
  }

  // Tick active poison: 3 HP damage every 15 seconds
  if (typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY") {
    const curTimer = Number.isFinite(hero.poisonTickTimer) ? hero.poisonTickTimer : 15.0;
    hero.poisonTickTimer = curTimer - dt;
    hero.poisonTimer = Math.max(0, hero.poisonTickTimer);

    if (hero.poisonTickTimer <= 0) {
      hero.poisonTickTimer = 15.0;
      hero.poisonTimer = 15.0;

      if (typeof damageHero === "function") {
        damageHero(3, 0, 0, 0);
      } else {
        hero.hp = Math.max(0, (hero.hp || 0) - 3);
        if (hero.hp <= 0) {
          game.state = "GAMEOVER";
          if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") {
            SFX.syncBgm();
          }
        }
      }

      if (Array.isArray(game.particles)) {
        for (let i = 0; i < 8; i++) {
          game.particles.push({
            x: hero.x + hero.w * 0.5 + (Math.random() - 0.5) * 18,
            y: hero.y + hero.h * 0.4 + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 45,
            vy: -25 - Math.random() * 40,
            size: 4,
            color: "#4ade80",
            life: 0.55,
            maxLife: 0.55
          });
        }
      }

      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
        SFX.beep(240, 0.12, "sawtooth", 0.07);
      }
    }
  }
}

function stepEnemy003(e, scr, atkMult, playerSawEnemy) {
  if (!e) return false;

  // Let shared js/physics.js handle the Start-Room Hat Alien AI & hat drop
  if (e.kind === "alien") return false;

  if (e.kind === "snake") {
    if (typeof stepSnakeEnemy003 === "function") {
      return stepSnakeEnemy003(e, scr, atkMult, playerSawEnemy);
    }
    return true;
  }

  if (e.kind === "scorpion") {
    if (typeof stepScorpionEnemy003 === "function") {
      return stepScorpionEnemy003(e, scr, atkMult, playerSawEnemy);
    }
    return true;
  }

  if (e.kind === "dartman") {
    if (typeof stepDartmanEnemy003 === "function") {
      return stepDartmanEnemy003(e, scr, atkMult, playerSawEnemy);
    }
    return defaultStepDartman003(e, scr, atkMult);
  }

  return false;
}
