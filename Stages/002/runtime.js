// Stages/002/runtime.js // Updated: 2026-12-04 (Weather, Seed 88888 Slope-Safe Treasure Vault & Cartridge Wiring)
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

  const exitCx = scr.exit.x + scr.exit.w * 0.5;
  const halfChestW = 24;
  const groundSpots = [];

  for (let cx = 185; cx <= worldW - 135; cx += 28) {
    if (Math.abs(cx - exitCx) < 60) continue;

    let surfaceY = null;

    // 1. Check Book 002 snow slopes across the full chest width so neither corner hangs in air
    if (typeof sampleSlopeFloorY002 === "function") {
      const yL = sampleSlopeFloorY002(scr, cx - halfChestW);
      const yC = sampleSlopeFloorY002(scr, cx);
      const yR = sampleSlopeFloorY002(scr, cx + halfChestW);
      if (yL !== null && yC !== null && yR !== null) {
        const bottomY = Math.max(yL, yC, yR);
        if (bottomY >= 160 && bottomY <= worldH - 20) {
          surfaceY = Math.round(bottomY) + 2; // Seat 2px into slope so chest base doesn't hover
        }
      }
    }

    // 2. Otherwise check reachable solid ground segments supporting the full chest width
    if (surfaceY === null) {
      for (const s of (scr.solids || [])) {
        if (s.y < worldH - 210 || s.y > worldH - 20 || s.w < 60) continue;
        if (cx - halfChestW >= s.x + 4 && cx + halfChestW <= s.x + s.w - 4) {
          if (surfaceY === null || s.y < surfaceY) {
            surfaceY = s.y;
          }
        }
      }
    }

    if (surfaceY === null) continue;

    // Ensure no wall or ceiling overlaps the chest box
    const chestBox = { x: cx - halfChestW, y: surfaceY - 40, w: halfChestW * 2, h: 38 };
    const blocked = (scr.solids || []).some(s =>
      chestBox.x < s.x + s.w &&
      chestBox.x + chestBox.w > s.x &&
      chestBox.y < s.y + s.h &&
      chestBox.y + chestBox.h > s.y
    );
    if (!blocked) {
      groundSpots.push({ x: cx, y: surfaceY });
    }
  }

  const relics = typeof TREASURE_RELIC_DEFS !== "undefined" ? TREASURE_RELIC_DEFS : [
    { variant: 0, label: "GOLD COIN CHEST",     score: 1500, w: 50, h: 38 },
    { variant: 1, label: "ROYAL JEWEL BOX",     score: 2000, w: 46, h: 38 },
    { variant: 2, label: "CRYSTAL RELIC CHEST", score: 2500, w: 48, h: 38 }
  ];

  // Pick 3 well-spaced spots along the walkable snow path
  const chosen = [];
  if (groundSpots.length > 0) {
    for (let idx = 0; idx < relics.length; idx++) {
      const targetIdx = Math.min(
        groundSpots.length - 1,
        Math.floor(((idx + 0.5) * groundSpots.length) / relics.length)
      );
      let candidate = groundSpots[targetIdx];
      if (chosen.some(c => Math.abs(c.x - candidate.x) < 64)) {
        const alt = groundSpots.find(sp => chosen.every(c => Math.abs(c.x - sp.x) >= 64));
        if (alt) candidate = alt;
      }
      chosen.push(candidate);
    }
  }

  // Safe fallback anchored to the starting solid ledge if a seed ever lacked mid-room spots
  const startSolid = (scr.solids || []).find(s => s.y > 120 && s.w >= 80 && s.x <= 140) || { x: 40, y: worldH - 34, w: 180 };

  relics.forEach((def, idx) => {
    const spot = chosen[idx] || {
      x: Math.min(startSolid.x + startSolid.w - 30, startSolid.x + 70 + idx * 48),
      y: startSolid.y
    };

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
