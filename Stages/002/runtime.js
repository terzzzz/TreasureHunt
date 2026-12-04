// Stages/002/runtime.js // Updated: 2026-12-04 (Weather, Seed 88888 Treasure Vault & Cartridge Wiring)
"use strict";

const BOOK002_TREASURE_SEED = 88888;
const BOOK002_TREASURE_STAGE_INDEX = 1;

const SNOW_SYSTEM = {
  layer1: [],
  layer2: [],
  initialized: false,

  init(worldW = 984, worldH = 621) {
    this.layer1.length = 0;
    this.layer2.length = 0;

    for (let i = 0; i < 52; i++) {
      this.layer1.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        r: 1.5 + Math.random() * 1.4,
        vy: 30 + Math.random() * 26,
        vx: -10 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.35
      });
    }
    for (let i = 0; i < 16; i++) {
      this.layer2.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        r: 2.8 + Math.random() * 1.6,
        vy: 72 + Math.random() * 40,
        vx: -18 + Math.random() * 36,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.25
      });
    }
    this.initialized = true;
  },

  step(dt, worldW = 984, worldH = 621, windOffset = 0) {
    if (!this.initialized) this.init(worldW, worldH);

    const updatePool = (pool, swayAmp) => {
      for (const f of pool) {
        f.phase += dt * 2.1;
        f.x += (f.vx + windOffset + Math.sin(f.phase) * swayAmp) * dt;
        f.y += f.vy * dt;

        if (f.y > worldH + 8) {
          f.y = -8;
          f.x = Math.random() * worldW;
        }
        if (f.x < -12) f.x += worldW + 24;
        else if (f.x > worldW + 12) f.x -= worldW + 24;
      }
    };

    updatePool(this.layer1, 12);
    updatePool(this.layer2, 22);
  }
};

function buildFixedTreasureVault002() {
  const scr = generateFloor002(BOOK002_TREASURE_SEED, BOOK002_TREASURE_STAGE_INDEX);

  scr.stageId = "002";
  scr.roomType = "TREASURE";
  scr.isFinal = true;
  scr.enemies = [];
  scr.pickups = (scr.pickups || []).filter(p => p.type === "chicken");

  const worldW = scr.worldW || (typeof W === "number" ? W : 984);
  const worldH = scr.worldH || (typeof H === "number" ? H : 621);
  const baseExit = scr.exit || { x: worldW - 92, y: worldH - 98, w: 44, h: 64 };
  scr.exit = {
    ...baseExit,
    label: "VAULT",
    lockedUntilBossDead: false
  };

  // Place the 3 chests directly on solid floor segments in seed 88888 (never over gaps)
  const floorY = worldH - 34;
  const solidSpots = [];
  for (const s of (scr.solids || [])) {
    if (s.y < floorY - 110 || s.y > worldH - 16 || s.w < 56) continue;
    for (let cx = s.x + 28; cx <= s.x + s.w - 28; cx += 56) {
      const nearStart = cx < 175;
      const nearExit = Math.abs(cx - (scr.exit.x + scr.exit.w * 0.5)) < 54;
      if (!nearStart && !nearExit) {
        solidSpots.push({ x: cx, y: s.y });
      }
    }
  }

  const relics = typeof TREASURE_RELIC_DEFS !== "undefined" ? TREASURE_RELIC_DEFS : [
    { variant: 0, label: "GOLD COIN CHEST",     score: 1500, w: 50, h: 38 },
    { variant: 1, label: "ROYAL JEWEL BOX",     score: 2000, w: 46, h: 38 },
    { variant: 2, label: "CRYSTAL RELIC CHEST", score: 2500, w: 48, h: 38 }
  ];

  // Spread the 3 chests evenly across the available solid ground spots
  relics.forEach((def, idx) => {
    const pickIdx = solidSpots.length > 0
      ? Math.min(solidSpots.length - 1, Math.floor(((idx + 0.5) * solidSpots.length) / relics.length))
      : -1;
    const spot = pickIdx >= 0 ? solidSpots[pickIdx] : { x: 220 + idx * 80, y: floorY };

    scr.pickups.push({
      type: "treasure",
      treasureVariant: def.variant,
      label: def.label,
      scoreValue: def.score,
      x: Math.round(spot.x - def.w * 0.5),
      y: Math.round(spot.y - def.h),
      w: def.w,
      h: def.h,
      collected: false
    });
  });

  // Tell js/physics.js not to re-scatter chests
  scr._treasureScattered = true;

  return scr;
}

const stage002Generators = {
  generateStart: (runSeed) => generateStart002(runSeed),
  generateFloor: (runSeed, stageIndex) => generateFloor002(runSeed, stageIndex),
  generateBoss: (transitions) => generateBoss002(transitions),
  generateVault: () => buildFixedTreasureVault002()
};

const existingRenderer002 =
  globalThis.UBBookRuntimes?.get("002")?.renderer ||
  (typeof window !== "undefined" ? window.STAGE_RENDERERS?.["002"] : null) ||
  null;

(globalThis.UBBookRuntimes ||= new Map()).set("002", {
  monsterFiles: {
    "bowman": "bowman.png",
    "wolf": "wolf.png",
    "alpha_wolf": "alpha_wolf.png",
    "yeti_hand": "yeti_hand.png",
    "idleWalk": "yeti001.jpg",
    "melee": "yeti002.jpg",
    "summon": "yeti003.jpeg"
  },
  yetiKeys: ["idleWalk", "melee", "summon"],

  renderer: existingRenderer002,
  generators: stage002Generators,

  physics: {
    isActive: (scr) => isSnowStageActive002(scr),
    sampleSlopeFloorY: (scr, x) => sampleSlopeFloorY002(scr, x),
    getHeroFootSlopeInfo: (scr) => getHeroFootSlopeInfo002(scr),
    applyHeroMovement: (scr, moveDir, walkSpeed) => applyHeroMovement002(scr, moveDir, walkSpeed),
    wakeAmbushHazard: (e, sourceX) => wakeYetiHand002(e, sourceX),
    onEnemyDamaged: (enemy, hitX, isCannonBlast) => onEnemyDamaged002(enemy, hitX, isCannonBlast),
    stepEnemy: (e, scr, atkMult, playerSawEnemy) => stepEnemy002(e, scr, atkMult, playerSawEnemy),
    stepWeather: (scr) => stepWeather002(scr)
  },

  sprites(p) {
    const m = p.monsters;
    return {
      bowman: loadBowmanSpriteSheet([m.bowman]),
      wolf: loadWolfSpriteSheet([m.wolf], false),
      alpha_wolf: loadWolfSpriteSheet([m.alpha_wolf], true),
      yeti_hand: loadYetiHandSpriteSheet([m.yeti_hand])
    };
  }
});

if (globalThis.UBBooks?.registerCartridge) {
  globalThis.UBBooks.registerCartridge("002", {
    mode: "CLASSIC_ACTION",
    generators: stage002Generators
  });
}
