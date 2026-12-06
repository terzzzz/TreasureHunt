// Stages/003/physics003.js // Updated: 2026-12-06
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

// Poison status helpers (3 HP every 15s; cleared + "POISON HEALED" on floor transition)
function applyPoison003() {
  if (typeof hero === "undefined" || !hero) return;
  hero.poisoned = true;
  if (!Number.isFinite(hero.poisonTickTimer) || hero.poisonTickTimer <= 0) {
    hero.poisonTickTimer = 15.0;
  }
}

function clearPoisonOnFloorTransition003(scr) {
  if (typeof hero === "undefined" || !hero || !hero.poisoned) return;
  hero.poisoned = false;
  hero.poisonTickTimer = 0;
  if (scr) {
    scr.poisonHealedBannerTimer = 2.4;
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
  SAND_DUST_SYSTEM.step(dt, worldW, worldH);

  // Clear poison automatically upon entering a new floor
  if (scr && !scr._poisonFloorChecked) {
    scr._poisonFloorChecked = true;
    clearPoisonOnFloorTransition003(scr);
  }

  if (scr && scr.poisonHealedBannerTimer > 0) {
    scr.poisonHealedBannerTimer = Math.max(0, scr.poisonHealedBannerTimer - dt);
  }

  // Tick active poison: 3 HP damage every 15 seconds
  if (typeof hero !== "undefined" && hero && hero.poisoned && game.state === "PLAY") {
    hero.poisonTickTimer = (hero.poisonTickTimer || 15.0) - dt;
    if (hero.poisonTickTimer <= 0) {
      hero.poisonTickTimer = 15.0;
      if (typeof damageHero === "function") {
        damageHero(3, 0, 0, 0);
      } else {
        hero.hp = Math.max(0, (hero.hp || 0) - 3);
      }
    }
  }
}

function stepEnemy003(e, scr, atkMult, playerSawEnemy) {
  // Let shared js/physics.js handle the Start-Room Hat Alien AI & hat drop
  if (!e || e.kind === "alien") return false;
  return false;
}
