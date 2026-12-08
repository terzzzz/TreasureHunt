// Stages/003/physics003.js // Updated: 2026-12-08 (Tiny Bite Knockback Clamp + Asset Pre-Decode + Shaft Bounds)
"use strict";

const BOOK003_IMAGE_CACHE = {};

function prewarmBook003Assets() {
  const paths = [
    "./Stages/003/snake.jpg",
    "./Stages/003/scorpion.jpg",
    "./Stages/003/coin.jpg",
    "./Stages/003/chicken.jpg",
    "./coin.jpg",
    "./chicken.jpg"
  ];
  for (const src of paths) {
    if (BOOK003_IMAGE_CACHE[src]) continue;
    const img = new Image();
    img.src = src;
    if (typeof img.decode === "function") {
      img.decode().catch(() => {});
    }
    BOOK003_IMAGE_CACHE[src] = img;
  }
}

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

// Poison status helpers (3 HP every 15s; resets 15s timer on re-bite; cleared + "POISON HEALED" on floor transition)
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

function stepWeather003(scr) {
  const dt = 1 / 60;
  const worldW = (scr && scr.worldW) || BOOK003_CFG.worldW;
  const worldH = (scr && scr.worldH) || BOOK003_CFG.worldH;
  if (typeof game !== "undefined" && game) {
    game.worldW = worldW;
    game.worldH = worldH;
  }
  prewarmBook003Assets();
  enforceShaftBounds003(scr);
  SAND_DUST_SYSTEM.step(dt, worldW, worldH);

  // Clear poison automatically upon entering a new floor
  if (scr && !scr._poisonFloorChecked) {
    scr._poisonFloorChecked = true;
    clearPoisonOnFloorTransition003(scr);
  }

  if (scr && scr.poisonHealedBannerTimer > 0) {
    scr.poisonHealedBannerTimer = Math.max(0, scr.poisonHealedBannerTimer - dt);
  }

  // Keep dead scorpion display timer ticking even if shared physics skips !e.alive
  if (scr && Array.isArray(scr.enemies)) {
    for (const e of scr.enemies) {
      if (e && e.kind === "scorpion" && (!e.alive || e.hp <= 0)) {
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

  const prevHp = typeof hero !== "undefined" && hero ? hero.hp : 0;
  let handled = false;

  if (e.kind === "snake") {
    handled = typeof stepSnakeEnemy003 === "function"
      ? stepSnakeEnemy003(e, scr, atkMult, playerSawEnemy)
      : true;
  } else if (e.kind === "scorpion") {
    handled = typeof stepScorpionEnemy003 === "function"
      ? stepScorpionEnemy003(e, scr, atkMult, playerSawEnemy)
      : true;
  }

  // Clamp snake/scorpion bite & stinger knockback to a tiny flinch
  if (handled && typeof hero !== "undefined" && hero && hero.hp < prevHp) {
    const pushDir = hero.x + (hero.w || 36) * 0.5 >= e.x + (e.w || 40) * 0.5 ? 1 : -1;
    hero.vx = pushDir * 65;
    hero.vy = Math.max(hero.vy || 0, -55);
  }

  return handled;
}
