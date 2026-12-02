// js/stages.js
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

function createFloorRng(floorNum, stageId = "001", runSeed = 0) {
  const base = getStageFloorSeed(stageId, floorNum);
  const mix = (typeof runSeed === "number" && Number.isFinite(runSeed)) ? (runSeed >>> 0) : 0;
  let state = ((base ^ mix) >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seed: state,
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
  "SUMMIT_ASCENT",
  "ICE_CAVERN_OVERPASS"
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

// Clamps every slope segment so its grade never exceeds maxGrade (0.44)
function sanitizeSnowChains(chains, maxGrade = 0.44, minY = 230, maxY = 562) {
  return chains.map((pts) => {
    const out = [[Math.round(pts[0][0]), Math.max(minY, Math.min(maxY, Math.round(pts[0][1])))]];
    for (let i = 1; i < pts.length; i++) {
      const prev = out[out.length - 1];
      const nx = Math.round(pts[i][0]);
      const dx = Math.max(1, nx - prev[0]);
      const maxDy = Math.floor(dx * maxGrade);
      const rawY = Math.max(minY, Math.min(maxY, Math.round(pts[i][1])));
      const clampedY = Math.max(prev[1] - maxDy, Math.min(prev[1] + maxDy, rawY));
      out.push([nx, clampedY]);
    }
    return out;
  });
}

// Keeps a clear buffer around player spawn so enemies do not immediately snipe/leap on entry
function enforceStage002SafeSpawn(scr, safeRadiusX = 185, safeBandY = 110) {
  if (!scr || !scr.spawn || !Array.isArray(scr.enemies) || scr.enemies.length === 0) {
    return scr;
  }
  const heroW = (typeof hero !== "undefined" && hero.w) ? hero.w : 34;
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const spawnCx = scr.spawn.x + heroW * 0.5;
  const spawnCy = scr.spawn.y + heroH * 0.5;

  scr.enemies = scr.enemies.filter((e) => {
    if (!e || e.isBoss || e.kind === "alien") return true;
    const eCy = e.y + e.h * 0.5;
    if (Math.abs(eCy - spawnCy) > safeBandY) return true;

    const minAllowedCx = spawnCx + (e.kind === "bowman" ? safeRadiusX + 35 : safeRadiusX);
    const curCx = e.x + e.w * 0.5;
    if (curCx < minAllowedCx) {
      const minX = (typeof e.minX === "number") ? e.minX : 24;
      const maxX = (typeof e.maxX === "number") ? e.maxX : ((scr.worldW || W) - 24);
      const shiftedX = Math.round(minAllowedCx - e.w * 0.5);
      if (shiftedX >= minX && shiftedX + e.w <= maxX) {
        e.x = shiftedX;
        if (e.kind === "wolf" || e.kind === "alpha_wolf") {
          e.minX = Math.max(e.minX, shiftedX);
        }
        const surfY = getSnowSurfaceY(scr.slopes, e.x + e.w * 0.5);
        if (surfY !== null) e.y = Math.round(surfY) - e.h;
        return true;
      }
      return false;
    }
    return true;
  });

  return scr;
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

    if (chainStart[0] > innerL + 18) {
      cliffStakes.push({
        x: Math.round(chainStart[0] + 12),
        y: Math.round(chainStart[1]),
        side: "left"
      });
    }
    if (chainEnd[0] < innerR - 18) {
      cliffStakes.push({
        x: Math.round(chainEnd[0] - 12),
        y: Math.round(chainEnd[1]),
        side: "right"
      });
    }

    if (c + 1 < sortedChains.length) {
      const nextStart = sortedChains[c + 1][0];
      if (nextStart[0] > chainEnd[0] + 12) {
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

  const maxChasmGap = 54;
  const maxStepUp = 78;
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
    if (leftY - rightY > maxStepUp) return false;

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
  const enemyKind = isBoss ? "giant" : (kind || "bowman");
  const surfaceY = getSnowSurfaceY(slopes, centerX) ?? (H - 56);
  if (typeof createEnemyInstance === "function") {
    const e = createEnemyInstance(enemyKind, centerX, Math.round(surfaceY), minX, maxX, transitions, isBoss);
    if (isBoss) {
      e.name = "THE FROST TITAN";
    }
    return e;
  }
  if (enemyKind === "yeti_hand") {
    const w = 34;
    const h = 42;
    return {
      kind: "yeti_hand",
      isBoss: false,
      name: "YETI HAND",
      x: Math.round(centerX - w * 0.5),
      y: Math.round(surfaceY) - h,
      w,
      h,
      vx: 0,
      vy: 0,
      triggerRangeX: 58,
      triggerRangeY: 56,
      strikeReach: 44,
      windupSec: 2.2,
      hasStruck: false,
      strikeFlashTimer: 0,
      alerted: false,
      minX,
      maxX,
      facing: -1,
      hp: 35,
      maxHp: 35,
      atk: 5,
      scoreValue: 200,
      aiState: "IDLE",
      aiTimer: 0,
      animTimer: 0,
      hurtTimer: 0,
      alive: true
    };
  }
  const isWolf = enemyKind === "wolf" || enemyKind === "alpha_wolf";
  const isAlpha = enemyKind === "alpha_wolf";
  const w = isBoss ? 84 : (isAlpha ? 52 : (isWolf ? 46 : 36));
  const h = isBoss ? 138 : (isAlpha ? 38 : (isWolf ? 34 : 58));
  const atkMult = getCompoundAttackMultiplier(transitions);
  return {
    kind: enemyKind,
    isBoss,
    name: isBoss ? "THE FROST TITAN" : (isAlpha ? "SILVER ALPHA WOLF" : (isWolf ? "FROST WOLF" : "SNOW CROSSBOWMAN")),
    x: Math.round(centerX - w * 0.5),
    y: Math.round(surfaceY) - h,
    w,
    h,
    vx: isBoss ? -72 : (isWolf ? -23 : 0),
    chaseSpeed: isBoss ? 118 : (isAlpha ? 55 : (isWolf ? 50 : 0)),
    minX,
    maxX,
    facing: -1,
    hp: isBoss ? Math.round(720 * (1 + transitions * 0.03)) : (isAlpha ? 82 : (isWolf ? 45 : 48)),
    maxHp: isBoss ? Math.round(720 * (1 + transitions * 0.03)) : (isAlpha ? 82 : (isWolf ? 45 : 48)),
    atk: Math.max(1, Math.round((isBoss ? 25 : (isAlpha ? 8 : (isWolf ? 5.6 : 16))) * atkMult)),
    scoreValue: isBoss ? 5500 : (isAlpha ? 550 : (isWolf ? 300 : 320)),
    aiState: isBoss ? "CHASE" : (isWolf ? "PATROL" : "IDLE"),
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

// Stage 002 Procedural Mountain Floors (1..100+) — Frost Wolf, Silver Alpha Wolf, Snow Crossbowman & Yeti Hand
function generateStage002Floor(runSeed, stageIndex = 1) {
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const worldW = W;
  const worldH = H;
  const innerL = 24;
  const innerR = worldW - 24;

  const seed = (typeof runSeed === "number" && Number.isFinite(runSeed))
    ? (runSeed >>> 0)
    : ((Date.now() ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0);

  const stageSalt = Math.imul((stageIndex + 1) >>> 0, 0x9E3779B1) >>> 0;
  const baseSeed = (seed ^ stageSalt ^ 0x5A17C0DE) >>> 0;
  const baseRng = createFloorRng(stageIndex, "002", baseSeed);

  const prevRng = stageIndex > 1
    ? createFloorRng(stageIndex - 1, "002", (seed ^ Math.imul(stageIndex >>> 0, 0x9E3779B1) ^ 0x5A17C0DE) >>> 0)
    : null;
  const prevPick = prevRng ? Math.floor(prevRng.next() * SNOW_ARCHETYPES.length) : -1;
  let primaryIdx = Math.floor(baseRng.next() * SNOW_ARCHETYPES.length);
  if (primaryIdx === prevPick) {
    primaryIdx = (primaryIdx + 1) % SNOW_ARCHETYPES.length;
  }

  const archOrder = [];
  for (let i = 0; i < SNOW_ARCHETYPES.length; i++) {
    archOrder.push(SNOW_ARCHETYPES[(primaryIdx + i) % SNOW_ARCHETYPES.length]);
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
    const attemptSeed = (baseSeed + Math.imul(attempt + 1, 0x85EBCA6B)) >>> 0;
    const rng = createFloorRng(stageIndex * 31 + attempt + 1, "002", attemptSeed);
    const archetype = archOrder[attempt % archOrder.length];
    let rawChains = [];
    const oneWay = [];
    const patrolSegments = [];

    if (archetype === "FOOTHILL_SWITCHBACKS") {
      const startY = rng.int(520, 554);
      const gap1X = rng.int(325, 385);
      const gap1W = rng.int(36, 46);
      const gap2X = rng.int(650, 715);
      const gap2W = rng.int(36, 46);
      const peak1Y = rng.int(448, 495);
      const midY = rng.int(490, 540);
      const exitY = rng.int(395, 455);

      rawChains = [
        [[innerL, startY], [136, startY], [gap1X, peak1Y]],
        [[gap1X + gap1W, peak1Y + 12], [510, midY], [gap2X, midY - 22]],
        [[gap2X + gap2W, midY - 10], [835, exitY], [innerR, exitY]]
      ];
      oneWay.push({ x: 430, y: midY - 84, w: 132, h: 12 });
      patrolSegments.push(
        { minX: 195, maxX: gap1X - 16 },
        { minX: gap1X + gap1W + 16, maxX: gap2X - 16 },
        { minX: gap2X + gap2W + 16, maxX: innerR - 64 }
      );
    } else if (archetype === "TWIN_PEAKS_VALLEY") {
      const startY = rng.int(515, 548);
      const ridge1Y = rng.int(445, 478);
      const gapX = rng.int(455, 520);
      const gapW = rng.int(40, 48);
      const valleyY = rng.int(522, 556);
      const exitY = rng.int(440, 485);

      rawChains = [
        [[innerL, startY], [130, startY], [305, ridge1Y], [gapX, ridge1Y + 24]],
        [[gapX + gapW, ridge1Y + 32], [670, valleyY], [820, exitY], [innerR, exitY]]
      ];
      oneWay.push({ x: gapX - 24, y: ridge1Y - 54, w: gapW + 48, h: 12 });
      patrolSegments.push(
        { minX: 205, maxX: gapX - 16 },
        { minX: gapX + gapW + 16, maxX: innerR - 64 }
      );
    } else if (archetype === "GLACIER_STEPPES") {
      const y0 = rng.int(530, 556);
      const y1 = rng.int(455, 495);
      const y2 = rng.int(490, 535);
      const y3 = rng.int(395, 445);
      const y4 = rng.int(340, 390);
      const x1 = rng.int(260, 320);
      const x2 = rng.int(450, 520);
      const x3 = rng.int(650, 720);

      rawChains = [
        [[innerL, y0], [140, y0], [x1, y1], [x2, y2], [x3, y3], [835, y4], [innerR, y4]]
      ];
      oneWay.push(
        { x: x1 - 30, y: y1 - 76, w: 136, h: 12 },
        { x: x2 + 20, y: Math.min(y2, y3) - 78, w: 140, h: 12 }
      );
      patrolSegments.push(
        { minX: 215, maxX: 460 },
        { minX: 480, maxX: 710 },
        { minX: 720, maxX: innerR - 64 }
      );
    } else if (archetype === "CRAG_BRIDGES") {
      const leftY = rng.int(440, 480);
      const g1X = rng.int(255, 310);
      const g1W = rng.int(38, 46);
      const midPeakY = rng.int(435, 475);
      const g2X = rng.int(625, 690);
      const g2W = rng.int(38, 46);
      const exitY = rng.int(425, 470);

      rawChains = [
        [[innerL, leftY], [135, leftY], [g1X, leftY + 34]],
        [[g1X + g1W, leftY + 40], [460, midPeakY], [g2X, leftY + 40]],
        [[g2X + g2W, leftY + 30], [820, exitY], [innerR, exitY]]
      ];
      oneWay.push(
        { x: g1X - 18, y: leftY - 46, w: g1W + 40, h: 12 },
        { x: g2X - 18, y: leftY - 46, w: g2W + 40, h: 12 }
      );
      patrolSegments.push(
        { minX: 195, maxX: g1X - 16 },
        { minX: g1X + g1W + 16, maxX: g2X - 16 },
        { minX: g2X + g2W + 16, maxX: innerR - 64 }
      );
    } else if (archetype === "AVALANCHE_RIDGE") {
      const topY = rng.int(390, 435);
      const canyonY = rng.int(532, 558);
      const gapX = rng.int(500, 575);
      const gapW = rng.int(40, 48);
      const farRiseY = rng.int(455, 505);

      rawChains = [
        [[innerL, topY], [140, topY], [320, canyonY - 35], [gapX, canyonY]],
        [[gapX + gapW, canyonY], [740, farRiseY], [855, farRiseY + 25], [innerR, farRiseY + 25]]
      ];
      oneWay.push({ x: 355, y: canyonY - 96, w: 148, h: 12 });
      patrolSegments.push(
        { minX: 210, maxX: gapX - 16 },
        { minX: gapX + gapW + 16, maxX: innerR - 64 }
      );
    } else if (archetype === "SUMMIT_ASCENT") {
      const g1X = rng.int(345, 395);
      const g1W = rng.int(37, 44);
      const midStepY = rng.int(420, 455);
      const summitY = rng.int(315, 365);

      rawChains = [
        [[innerL, 556], [145, 556], [g1X, 474]],
        [[g1X + g1W, 466], [545, midStepY], [735, summitY], [innerR, summitY]]
      ];
      oneWay.push(
        { x: 255, y: 412, w: 118, h: 12 },
        { x: 520, y: summitY - 14, w: 126, h: 12 }
      );
      patrolSegments.push(
        { minX: 205, maxX: g1X - 16 },
        { minX: g1X + g1W + 16, maxX: 675 },
        { minX: 685, maxX: innerR - 64 }
      );
    } else {
      const floorY = rng.int(526, 554);
      const gapX = rng.int(545, 625);
      const gapW = rng.int(39, 47);
      const rightY = rng.int(485, 535);

      rawChains = [
        [[innerL, floorY], [240, floorY], [410, floorY - 34], [gapX, floorY - 12]],
        [[gapX + gapW, floorY - 8], [760, rightY], [innerR, rightY]]
      ];
      oneWay.push(
        { x: 185, y: floorY - 82, w: 130, h: 12 },
        { x: 355, y: floorY - 148, w: 240, h: 12 },
        { x: 650, y: rightY - 84, w: 136, h: 12 }
      );
      patrolSegments.push(
        { minX: 215, maxX: gapX - 16 },
        { minX: gapX + gapW + 16, maxX: innerR - 64 }
      );
    }

    const chains = sanitizeSnowChains(rawChains, 0.44, 240, 560);
    const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(chains, worldW, worldH);
    const spawnX = 56;
    const spawnFootY = getSnowSurfaceY(slopes, spawnX + 17) ?? 548;
    const exitX = innerR - 42;
    const exitFootY = getSnowSurfaceY(slopes, exitX + 18) ?? 548;

    const enemies = [];
    const pickups = [];
    const maxRoomEnemies = Math.min(6, 2 + Math.floor(stageIndex * 0.5));
    let alphaSpawnedInRoom = false;
    let yetiHandCountInRoom = 0;

    const findFlatSnowX = (segMin, segMax, preferredX) => {
      const lo = segMin + 14;
      const hi = Math.min(innerR - 44, segMax + 16);
      if (lo > hi) return null;
      const isValidSnowAt = (px) => {
        for (const sl of slopes) {
          if (px >= sl.x1 + 12 && px <= sl.x2 - 12 && sl.x2 > sl.x1) {
            const grade = Math.abs(sl.y2 - sl.y1) / (sl.x2 - sl.x1);
            if (grade <= 0.42) return true;
          }
        }
        return false;
      };
      if (isValidSnowAt(preferredX)) return preferredX;
      for (let offset = 12; offset <= (hi - lo); offset += 12) {
        if (preferredX + offset <= hi && isValidSnowAt(preferredX + offset)) return preferredX + offset;
        if (preferredX - offset >= lo && isValidSnowAt(preferredX - offset)) return preferredX - offset;
      }
      return null;
    };

    for (let sIdx = 0; sIdx < patrolSegments.length; sIdx++) {
      const seg = patrolSegments[sIdx];
      if (enemies.length >= maxRoomEnemies) break;
      const span = seg.maxX - seg.minX;
      if (span < 96) continue;

      const count = span > 270 && enemies.length + 2 <= maxRoomEnemies ? 2 : 1;
      for (let i = 0; i < count; i++) {
        let cx = Math.round(seg.minX + ((i + 0.5) / count) * span);
        let pickedKind = typeof pickStage002EnemyKind === "function"
          ? pickStage002EnemyKind(() => rng.next(), stageIndex)
          : "wolf";

        // Cap at 1 Silver Alpha Wolf per room so pack summons stay balanced
        if (pickedKind === "alpha_wolf") {
          if (alphaSpawnedInRoom) pickedKind = "wolf";
          else alphaSpawnedInRoom = true;
        }

        // Yeti Hand requires flat/gentle snow away from chasm lips (max 2 per room)
        if (pickedKind === "yeti_hand") {
          const flatX = yetiHandCountInRoom < 2 ? findFlatSnowX(seg.minX, seg.maxX, cx) : null;
          if (flatX !== null) {
            cx = flatX;
            yetiHandCountInRoom++;
          } else {
            pickedKind = "wolf";
          }
        }

        const enemy = createSnowEnemy(pickedKind, cx, slopes, seg.minX, seg.maxX, stageIndex, false);
        if (pickedKind === "bowman" || pickedKind === "yeti_hand") {
          enemy.vx = 0;
          enemy.facing = -1;
        }
        enemy.animTimer = rng.next() * 6;
        enemies.push(enemy);
      }
    }

    // If none were rolled, try to place a Yeti Hand on a suitable patrol segment.
    if (yetiHandCountInRoom === 0 && patrolSegments.length > 0) {
      for (let sIdx = patrolSegments.length - 1; sIdx >= 0; sIdx--) {
        const seg = patrolSegments[sIdx];
        const midX = Math.round((seg.minX + seg.maxX) * 0.5);
        const handX = findFlatSnowX(seg.minX, seg.maxX, midX);
        if (handX !== null) {
          const handEnemy = createSnowEnemy("yeti_hand", handX, slopes, seg.minX, seg.maxX, stageIndex, false);
          handEnemy.vx = 0;
          handEnemy.facing = -1;
          handEnemy.animTimer = rng.next() * 6;
          if (enemies.length >= maxRoomEnemies) {
            const replaceIdx = enemies.findIndex(e => e.kind === "wolf");
            if (replaceIdx !== -1) enemies[replaceIdx] = handEnemy;
            else enemies[enemies.length - 1] = handEnemy;
          } else {
            enemies.push(handEnemy);
          }
          yetiHandCountInRoom++;
          break;
        }
      }
    }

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

    if (oneWay.length > 0) {
      const p = oneWay[rng.int(0, oneWay.length - 1)];
      pickups.push({
        type: "crown",
        x: Math.round(p.x + p.w * 0.5 - 14),
        y: p.y - 30,
        w: 28,
        h: 26,
        collected: false
      });
    }

    const candidate = {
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

    return enforceStage002SafeSpawn(candidate);
  }

  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = buildCandidate(attempt);
    if (isSnowRoomPassable(candidate)) {
      return candidate;
    }
  }

  // Guaranteed passable fallback snow valley (42px gap)
  const fbChains = [
    [[innerL, 540], [220, 540], [440, 480]],
    [[482, 480], [720, 530], [innerR, 530]]
  ];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains(fbChains, worldW, worldH);
  return enforceStage002SafeSpawn({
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
      createSnowEnemy("wolf", 360, slopes, 220, 425, stageIndex, false),
      createSnowEnemy("bowman", 660, slopes, 500, 820, stageIndex, false)
    ]
  });
}

// Stage 002 Summit Boss Chamber
function generateStage002Boss(transitions = 10) {
  const heroH = (typeof hero !== "undefined" && hero.h) ? hero.h : 56;
  const innerL = 24;
  const innerR = W - 24;
  const mesaY = 548;

  const chains = [
    [[innerL, 534], [146, 534]],
    [[188, mesaY], [796, mesaY]],
    [[838, 534], [innerR, 534]]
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
      createSnowEnemy("giant", W * 0.64, slopes, 210, 775, transitions, true)
    ]
  };
}

// Stage 002 Summit Treasure Vault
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
const STAGE_GENERATORS = (() => {
  if (typeof UBBooks === "undefined" || !UBBooks || typeof UBBooks.list !== "function") {
    throw new Error("Load js/books.js and the book definitions before js/stages.js.");
  }

  // UBBooks supplies the installed IDs. These adapters preserve the runtime
  // objects that the rest of the game already knows how to use.
  const adapters = new Map([
    ["001", {
      stageName: "INK RUINS",
      bgm: "music/music001.mp3",
      maxFloors: MAX_FLOORS
      // No generate* hooks: Ink Ruins keeps its existing loading path.
    }],
    ["002", {
      stageName: "SNOW PEAK",
      bgm: "music/music002.mp3",
      maxFloors: MAX_FLOORS,
      generateStart: generateStage002Start,
      generateFloor: generateStage002Floor,
      generateBoss: generateStage002Boss,
      generateVault: generateStage002Vault
    }]
  ]);

  const stages = {};

  for (const book of UBBooks.list()) {
    const id = String(book.id).padStart(3, "0");
    const adapter = adapters.get(id);

    // Registration alone does not give a new book a room generator.
    if (!adapter) continue;

    stages[id] = { stageId: id, ...adapter };
  }

  // The existing dispatcher uses Ink Ruins as its default.
  if (!stages["001"]) {
    throw new Error("Default book 001 is missing. Check that Stages/001/book.js loaded.");
  }

  return stages;
})();

function getActiveStageGenerator() {
  const id = String((typeof game !== "undefined" && game.stageId) || "001").padStart(3, "0");
  return STAGE_GENERATORS[id] || STAGE_GENERATORS["001"];
}
