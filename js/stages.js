// js/stages.js //
"use strict";

const MAX_FLOORS = 100;

function getFloorSeed(floorNum) {
  let h = (Math.floor(floorNum) * 0x9e3779b9) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) || 1;
}

function getStageFloorSeed(stageId, floorNum) {
  const baseSeed = getFloorSeed(floorNum);
  const idStr = String(stageId || "001").padStart(3, "0");
  if (idStr === "001") return baseSeed;

  let stageHash = 0x811c9dc5;
  for (let i = 0; i < idStr.length; i++) {
    stageHash ^= idStr.charCodeAt(i);
    stageHash = Math.imul(stageHash, 0x01000193) >>> 0;
  }
  return ((baseSeed ^ stageHash) >>> 0) || 1;
}

function createFloorRng(floorNum, stageId = "001") {
  const seed = getStageFloorSeed(stageId, floorNum);
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seed,
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    }
  };
}

function getCompoundAttackMultiplier(transitions) {
  const depth = Math.max(0, Math.min(MAX_FLOORS, transitions || 0));
  return Math.pow(1.02, depth);
}

// ============================================================================
// STAGE 002 ("SNOW PEAK") — Slopes, Slippery Snow & Bottomless Chasms
// ============================================================================
const SNOW_ARCHETYPES = [
  "FOOTHILL_SWITCHBACKS",
  "TWIN_PEAKS_VALLEY",
  "GLACIER_STEPPES",
  "CRAG_BRIDGES",
  "AVALANCHE_RIDGE",
  "SUMMIT_ASCENT"
];

function getSnowSurfaceY(slopes, x) {
  let bestY = null;
  for (const sl of (slopes || [])) {
    if (x >= sl.x1 && x <= sl.x2 && sl.x2 > sl.x1) {
      const t = (x - sl.x1) / (sl.x2 - sl.x1);
      const y = sl.y1 + t * (sl.y2 - sl.y1);
      if (bestY === null || y < bestY) bestY = y;
    }
  }
  return bestY;
}

// Builds piecewise slope segments, bottomless chasm spans, and red cliff warning stakes
function buildSnowTerrainFromChains(chains, worldW = 984, worldH = 621) {
  const wallT = 24;
  const innerL = wallT;
  const innerR = worldW - wallT;

  const solids = [
    { x: 0, y: 0, w: worldW, h: 28 },
    { x: 0, y: 0, w: wallT, h: worldH },
    { x: innerR, y: 0, w: wallT, h: worldH }
  ];
  const slopes = [];
  const chasms = [];
  const cliffStakes = [];

  const sortedChains = [...chains].sort((a, b) => a[0][0] - b[0][0]);

  for (let c = 0; c < sortedChains.length; c++) {
    const pts = sortedChains[c];
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = Math.round(pts[i][0]);
      const y1 = Math.round(pts[i][1]);
      const x2 = Math.round(pts[i + 1][0]);
      const y2 = Math.round(pts[i + 1][1]);
      if (x2 > x1) {
        slopes.push({
          x1,
          y1,
          x2,
          y2,
          fillDepth: Math.max(120, worldH - Math.min(y1, y2) + 40)
        });
      }
    }

    const chainStart = pts[0];
    const chainEnd = pts[pts.length - 1];

    // If chain starts away from left wall, mark cliff lip with warning stake
    if (chainStart[0] > innerL + 18) {
      cliffStakes.push({
        x: Math.round(chainStart[0] + 12),
        y: Math.round(chainStart[1]),
        side: "left"
      });
    }
    // If chain ends before right wall, mark cliff lip with warning stake
    if (chainEnd[0] < innerR - 18) {
      cliffStakes.push({
        x: Math.round(chainEnd[0] - 12),
        y: Math.round(chainEnd[1]),
        side: "right"
      });
    }

    if (c + 1 < sortedChains.length) {
      const nextStart = sortedChains[c + 1][0];
      if (nextStart[0] > chainEnd[0] + 16) {
        chasms.push({
          x1: Math.round(chainEnd[0]),
          x2: Math.round(nextStart[0])
        });
      }
    }
  }

  return { solids, slopes, chasms, cliffStakes };
}

function isSnowRoomPassable(room) {
  if (!room || !room.spawn || !room.exit || !Array.isArray(room.slopes) || room.slopes.length === 0) {
    return false;
  }

  const maxChasmGap = 104; // Calibrated for slow Prosthesis speed + snow slide safety
  const maxStepUp = 78;    // Safely below 92.4px hero jump apex
  const maxSlopeGrade = 0.52;

  for (const sl of room.slopes) {
    const dx = sl.x2 - sl.x1;
    if (dx <= 0) return false;
    const grade = Math.abs(sl.y2 - sl.y1) / dx;
    if (grade > maxSlopeGrade) return false;
  }

  for (const ch of (room.chasms || [])) {
    const gapW = ch.x2 - ch.x1;
    if (gapW > maxChasmGap) return false;

    const leftY = getSnowSurfaceY(room.slopes, ch.x1 - 4);
    const rightY = getSnowSurfaceY(room.slopes, ch.x2 + 4);
    if (leftY === null || rightY === null) return false;
    if (leftY - rightY > maxStepUp) return false; // Jump upward across chasm cannot exceed jump height

    // Ensure at least 84px of solid landing pad after chasm so snow inertia never forces an unfair fall
    let landSpan = 0;
    for (let sx = ch.x2; sx <= ch.x2 + 120; sx += 8) {
      if (getSnowSurfaceY(room.slopes, sx) !== null) landSpan += 8;
      else break;
    }
    if (landSpan < 84) return false;
  }

  const spawnFootX = room.spawn.x + 17;
  if (getSnowSurfaceY(room.slopes, spawnFootX) === null) return false;

  const exitCenterX = room.exit.x + room.exit.w * 0.5;
  if (getSnowSurfaceY(room.slopes, exitCenterX) === null) return false;

  return true;
}

function createSnowEnemy(kind, centerX, slopes, minX, maxX, transitions, isBoss = false) {
  const surfaceY = getSnowSurfaceY(slopes, centerX) ?? (H - 56);
  if (typeof createEnemyInstance === "function") {
    const e = createEnemyInstance(kind, centerX, Math.round(surfaceY), minX, maxX, transitions, isBoss);
    if (isBoss) {
      e.name = "THE FROST TITAN";
    }
    return e;
  }
  const w = isBoss ? 84 : (kind === "giant" ? 56 : (kind === "knifer" ? 32 : 34));
  const h = isBoss ? 138 : (kind === "giant" ? 92 : (kind === "knifer" ? 51 : 56));
  const atkMult = getCompoundAttackMultiplier(transitions);
  return {
    kind: kind || "blade",
    isBoss,
    name: isBoss ? "THE FROST TITAN" : undefined,
    x: Math.round(centerX - w * 0.5),
    y: Math.round(surfaceY) - h,
    w,
    h,
    vx: -64,
    chaseSpeed: 132,
    minX,
    maxX,
    facing: -1,
    hp: isBoss ? Math.round(720 * (1 + transitions * 0.03)) : 48,
    maxHp: isBoss ? Math.round(720 * (1 + transitions * 0.03)) : 48,
    atk: Math.round((isBoss ? 25 : 15) * atkMult),
    scoreValue: isBoss ? 5500 : (kind === "giant" ? 850 : 260),
    aiState: "PATROL",
    aiTimer: 0,
    animTimer: 0,
    hurtTimer: 0,
    alive: true
  };
}

// Stage 002 Room 0: Snow Base Camp with gentle starter slope and Hat Alien
function generateStage002Start(runSeed = 0) {
  const worldW = W;
  const worldH = H;
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const innerL = 24;
  const innerR = worldW - 24;

  const chains = [
    [
      [innerL, 488],
      [220, 488],
      [380, 556],
      [innerR, 556]
    ]
  ];

  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(chains, worldW, worldH);
  const spawnY = getSnowSurfaceY(slopes, 76) - heroH;
  const exitY = getSnowSurfaceY(slopes, innerR - 42) - 72;

  const scr = {
    id: "stage002_start",
    stageId: "002",
    roomType: "START",
    bgTemplate: "bg001",
    seed: getStageFloorSeed("002", 0) ^ (runSeed >>> 0),
    worldW,
    worldH,
    pageLeft: "1",
    pageRight: "2",
    spawn: { x: 60, y: Math.round(spawnY) },
    heroSpawn: { x: 60, y: Math.round(spawnY) },
    exit: { x: innerR - 42, y: Math.round(exitY), w: 36, h: 72, dir: "right" },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [
      { x: 250, y: 416, w: 120, h: 10 }
    ],
    ladders: [],
    pickups: [
      { type: "crown", x: 296, y: 386, w: 28, h: 26, collected: false }
    ],
    enemies: []
  };

  if (typeof ensureStartScreenAlien === "function") {
    ensureStartScreenAlien(scr);
  }
  return scr;
}

// Stage 002 Procedural Mountain Floors (1..100+)
function generateStage002Floor(runSeed, stageIndex = 1) {
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const worldW = W;
  const worldH = H;
  const innerL = 24;
  const innerR = worldW - 24;

  const seed = (typeof runSeed === "number" && Number.isFinite(runSeed))
    ? (runSeed >>> 0)
    : getStageFloorSeed("002", stageIndex);

  const stageSalt = Math.imul((stageIndex + 1) >>> 0, 0x9E3779B1) >>> 0;
  const baseSeed = (seed ^ stageSalt ^ 0x5A17C0DE) >>> 0;
  const baseRng = createFloorRng(stageIndex, "002");

  const archOrder = [...SNOW_ARCHETYPES];
  for (let i = archOrder.length - 1; i > 0; i--) {
    const j = Math.floor(baseRng.next() * (i + 1));
    [archOrder[i], archOrder[j]] = [archOrder[j], archOrder[i]];
  }

  function pickStage2Bg(rngObj) {
    if (stageIndex <= 2) {
      return rngObj.next() < 0.72 ? "bg001" : "bg002";
    }
    if (stageIndex <= 5) {
      const r = rngObj.next();
      if (r < 0.30) return "bg001";
      if (r < 0.80) return "bg002";
      return "bg003";
    }
    const r = rngObj.next();
    if (r < 0.25) return "bg002";
    if (r < 0.78) return "bg003";
    return "bg004";
  }

  function buildCandidate(attempt) {
    const rng = createFloorRng(stageIndex * 31 + attempt + 1, "002");
    const archetype = archOrder[attempt % archOrder.length];
    let chains = [];
    const oneWay = [];
    const patrolSegments = [];

    if (archetype === "FOOTHILL_SWITCHBACKS") {
      const gap1X = rng.int(320, 370);
      const gap1W = rng.int(76, 94);
      const gap2X = rng.int(650, 700);
      const gap2W = rng.int(76, 94);
      const peak1Y = rng.int(445, 485);
      const midY = rng.int(495, 535);
      const exitY = rng.int(415, 460);

      chains = [
        [[innerL, 548], [140, 548], [gap1X, peak1Y]],
        [[gap1X + gap1W, peak1Y + 12], [510, midY], [gap2X, midY - 24]],
        [[gap2X + gap2W, midY - 12], [835, exitY], [innerR, exitY]]
      ];
      oneWay.push({ x: 430, y: midY - 82, w: 128, h: 10 });
      patrolSegments.push(
        { minX: 145, maxX: gap1X - 18 },
        { minX: gap1X + gap1W + 18, maxX: gap2X - 18 },
        { minX: gap2X + gap2W + 18, maxX: innerR - 64 }
      );
    } else if (archetype === "TWIN_PEAKS_VALLEY") {
      const gapX = rng.int(445, 485);
      const gapW = rng.int(80, 96);
      const ridge1Y = rng.int(410, 445);
      const valleyY = rng.int(530, 558);

      chains = [
        [[innerL, 538], [130, 538], [285, ridge1Y], [gapX, ridge1Y + 26]],
        [[gapX + gapW, ridge1Y + 34], [655, valleyY], [805, 468], [innerR, 468]]
      ];
      oneWay.push({ x: gapX - 10, y: ridge1Y - 52, w: gapW + 20, h: 10 });
      patrolSegments.push(
        { minX: 150, maxX: gapX - 18 },
        { minX: gapX + gapW + 18, maxX: innerR - 64 }
      );
    } else if (archetype === "GLACIER_STEPPES") {
      const g1X = rng.int(300, 340);
      const g1W = rng.int(74, 90);
      const g2X = rng.int(620, 665);
      const g2W = rng.int(74, 90);

      chains = [
        [[innerL, 554], [160, 554], [g1X, 496]],
        [[g1X + g1W, 482], [470, 482], [g2X, 422]],
        [[g2X + g2W, 408], [820, 408], [innerR, 376]]
      ];
      oneWay.push({ x: 390, y: 392, w: 136, h: 10 });
      patrolSegments.push(
        { minX: 140, maxX: g1X - 18 },
        { minX: g1X + g1W + 18, maxX: g2X - 18 },
        { minX: g2X + g2W + 18, maxX: innerR - 64 }
      );
    } else if (archetype === "CRAG_BRIDGES") {
      const g1X = rng.int(275, 315);
      const g1W = rng.int(78, 94);
      const g2X = rng.int(655, 695);
      const g2W = rng.int(78, 94);

      chains = [
        [[innerL, 465], [145, 465], [g1X, 505]],
        [[g1X + g1W, 515], [485, 472], [g2X, 515]],
        [[g2X + g2W, 505], [825, 455], [innerR, 455]]
      ];
      oneWay.push(
        { x: 255, y: 412, w: 132, h: 10 },
        { x: 635, y: 412, w: 132, h: 10 }
      );
      patrolSegments.push(
        { minX: 135, maxX: g1X - 18 },
        { minX: g1X + g1W + 18, maxX: g2X - 18 },
        { minX: g2X + g2W + 18, maxX: innerR - 64 }
      );
    } else if (archetype === "AVALANCHE_RIDGE") {
      const gapX = rng.int(470, 520);
      const gapW = rng.int(82, 98);

      chains = [
        [[innerL, 420], [140, 420], [295, 495], [gapX, 545]],
        [[gapX + gapW, 545], [690, 480], [835, 535], [innerR, 535]]
      ];
      oneWay.push({ x: 350, y: 410, w: 150, h: 10 });
      patrolSegments.push(
        { minX: 150, maxX: gapX - 18 },
        { minX: gapX + gapW + 18, maxX: innerR - 64 }
      );
    } else {
      // SUMMIT_ASCENT: Sustained diagonal climb with two crevasse hops
      const g1X = rng.int(315, 355);
      const g1W = rng.int(74, 88);
      const g2X = rng.int(635, 675);
      const g2W = rng.int(74, 88);

      chains = [
        [[innerL, 558], [145, 558], [g1X, 484]],
        [[g1X + g1W, 470], [500, 402], [g2X, 344]],
        [[g2X + g2W, 330], [820, 272], [innerR, 272]]
      ];
      oneWay.push({ x: 430, y: 315, w: 124, h: 10 });
      patrolSegments.push(
        { minX: 145, maxX: g1X - 18 },
        { minX: g1X + g1W + 18, maxX: g2X - 18 },
        { minX: g2X + g2W + 18, maxX: innerR - 64 }
      );
    }

    const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(chains, worldW, worldH);
    const spawnX = 56;
    const spawnFootY = getSnowSurfaceY(slopes, spawnX + 17) ?? 548;
    const exitX = innerR - 42;
    const exitFootY = getSnowSurfaceY(slopes, exitX + 18) ?? 548;

    const enemies = [];
    const pickups = [];
    const maxRoomEnemies = Math.min(8, 3 + Math.floor(stageIndex * 0.55));
    const giantChance = Math.min(0.32, 0.14 + stageIndex * 0.015);
    const kniferChance = 0.40;

    for (const seg of patrolSegments) {
      if (enemies.length >= maxRoomEnemies) break;
      const span = seg.maxX - seg.minX;
      if (span < 96) continue;

      const count = span > 260 && enemies.length + 2 <= maxRoomEnemies ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const typeRoll = rng.next();
        let kind = "blade";
        if (typeRoll < giantChance) kind = "giant";
        else if (typeRoll < giantChance + kniferChance) kind = "knifer";

        const cx = Math.round(seg.minX + ((i + 0.5) / count) * span);
        const enemy = createSnowEnemy(kind, cx, slopes, seg.minX, seg.maxX, stageIndex, false);
        const dirSign = rng.next() < 0.5 ? -1 : 1;
        enemy.vx = dirSign * Math.abs(enemy.vx);
        enemy.facing = dirSign;
        enemy.animTimer = rng.next() * 6;
        enemies.push(enemy);
      }
    }

    // Healing chicken every 10th floor
    if (stageIndex > 0 && stageIndex % 10 === 0 && enemies.length > 0) {
      const host = enemies[enemies.length - 1];
      pickups.push({
        type: "chicken",
        x: Math.round(host.x + host.w * 0.5 - 16),
        y: Math.round(host.y + host.h - 28),
        w: 32,
        h: 28,
        collected: false
      });
    }

    // Score crown on one-way ice ledge or safe slope
    if (oneWay.length > 0) {
      const p = oneWay[0];
      pickups.push({
        type: "crown",
        x: Math.round(p.x + p.w * 0.5 - 14),
        y: p.y - 30,
        w: 28,
        h: 26,
        collected: false
      });
    }

    return {
      id: `stage002_floor_${String(stageIndex).padStart(3, "0")}`,
      stageId: "002",
      roomType: "RANDOM",
      archetype,
      bgTemplate: pickStage2Bg(rng),
      floorNumber: stageIndex,
      seed: baseSeed,
      worldW,
      worldH,
      pageLeft: stageIndex * 2 + 1,
      pageRight: stageIndex * 2 + 2,
      spawn: { x: spawnX, y: Math.round(spawnFootY - heroH) },
      heroSpawn: { x: spawnX, y: Math.round(spawnFootY - heroH) },
      exit: { x: exitX, y: Math.round(exitFootY - 72), w: 36, h: 72, dir: "right" },
      solids,
      slopes,
      chasms,
      cliffStakes,
      oneWay,
      ladders: [],
      pickups,
      enemies
    };
  }

  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = buildCandidate(attempt);
    if (isSnowRoomPassable(candidate)) {
      return candidate;
    }
  }

  // Guaranteed passable fallback snow valley
  const fbChains = [
    [[innerL, 540], [220, 540], [420, 480]],
    [[504, 480], [720, 530], [innerR, 530]]
  ];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(fbChains, worldW, worldH);
  return {
    id: `stage002_floor_${String(stageIndex).padStart(3, "0")}`,
    stageId: "002",
    roomType: "RANDOM",
    archetype: "FOOTHILL_SWITCHBACKS",
    bgTemplate: "bg001",
    floorNumber: stageIndex,
    seed: baseSeed,
    worldW,
    worldH,
    pageLeft: stageIndex * 2 + 1,
    pageRight: stageIndex * 2 + 2,
    spawn: { x: 56, y: 540 - heroH },
    heroSpawn: { x: 56, y: 540 - heroH },
    exit: { x: innerR - 42, y: 530 - 72, w: 36, h: 72, dir: "right" },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [],
    ladders: [],
    pickups: [{ type: "crown", x: 600, y: 470, w: 28, h: 26, collected: false }],
    enemies: [
      createSnowEnemy("blade", 310, slopes, 160, 405, stageIndex, false),
      createSnowEnemy("knifer", 640, slopes, 520, 820, stageIndex, false)
    ]
  };
}

// Stage 002 Summit Boss Chamber (uses bg004 flat-topped mesa)
function generateStage002Boss(transitions = 10) {
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const innerL = 24;
  const innerR = W - 24;
  const mesaY = 548;

  // Wide central summit mesa flanked by two small crevasses
  const chains = [
    [[innerL, 534], [126, 534]],
    [[208, mesaY], [776, mesaY]],
    [[858, 534], [innerR, 534]]
  ];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(chains, W, H);

  return {
    id: "stage002_boss_chamber",
    stageId: "002",
    roomType: "BOSS",
    bgTemplate: "bg004",
    worldW: W,
    worldH: H,
    pageLeft: "SUMMIT",
    pageRight: "BOSS",
    spawn: { x: 46, y: 534 - heroH },
    heroSpawn: { x: 46, y: 534 - heroH },
    exit: {
      x: innerR - 44,
      y: 534 - 72,
      w: 36,
      h: 72,
      dir: "right",
      lockedUntilBossDead: true
    },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [
      { x: 250, y: 462, w: 124, h: 12 },
      { x: 610, y: 462, w: 124, h: 12 }
    ],
    ladders: [],
    pickups: [
      { type: "chicken", x: 294, y: 462 - 28, w: 34, h: 28, collected: false },
      { type: "chicken", x: 654, y: 462 - 28, w: 34, h: 28, collected: false }
    ],
    enemies: [
      createSnowEnemy("giant", W * 0.64, slopes, 224, 760, transitions, true)
    ]
  };
}

// Stage 002 Summit Treasure Vault (solid snow plateau — no fatal pits in reward room)
function generateStage002Vault() {
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const innerL = 24;
  const innerR = W - 24;
  const floorY = H - 34;

  const chains = [
    [[innerL, floorY], [innerR, floorY]]
  ];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(chains, W, H);

  return {
    id: "stage002_treasure_vault",
    stageId: "002",
    roomType: "TREASURE",
    bgTemplate: "bg003",
    isFinal: true,
    worldW: W,
    worldH: H,
    pageLeft: "SUMMIT",
    pageRight: "VAULT",
    spawn: { x: 76, y: floorY - heroH },
    heroSpawn: { x: 76, y: floorY - heroH },
    exit: {
      x: W - 92,
      y: floorY - 110,
      w: 54,
      h: 110,
      dir: "right",
      label: "VAULT"
    },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [
      { x: 220, y: 440, w: 180, h: 12 },
      { x: 584, y: 440, w: 180, h: 12 }
    ],
    ladders: [],
    pickups: [
      { type: "crown", x: 735, y: floorY - 26, w: 28, h: 24, collected: false }
    ],
    enemies: []
  };
}

// ============================================================================
// STAGE REGISTRY & UNIFIED DISPATCHER
// ============================================================================
const STAGE_GENERATORS = {
  "001": {
    stageId: "001",
    stageName: "INK RUINS",
    bgm: "music/music001.mp3",
    maxFloors: 100
  },
  "002": {
    stageId: "002",
    stageName: "SNOW PEAK",
    bgm: "music/music002.mp3",
    maxFloors: 100,
    generateStart: generateStage002Start,
    generateFloor: generateStage002Floor,
    generateBoss: generateStage002Boss,
    generateVault: generateStage002Vault
  }
};

function getActiveStageGenerator() {
  const id = String((typeof game !== "undefined" && game.stageId) || "001").padStart(3, "0");
  return STAGE_GENERATORS[id] || STAGE_GENERATORS["001"];
}
