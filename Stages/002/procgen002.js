// Stages/002/procgen002.js // Book 02 Snow Peak Slopes, Chasms & Enemies
"use strict";

const SNOW_STAGE_SALT_002 = 0x5A17C0DE;

const SNOW_ARCHETYPES_002 = [
  "FOOTHILL_SWITCHBACKS",
  "TWIN_PEAKS_VALLEY",
  "GLACIER_STEPPES",
  "CRAG_BRIDGES",
  "AVALANCHE_RIDGE",
  "SUMMIT_ASCENT",
  "ICE_CAVERN_OVERPASS"
];

const ENEMY_KINDS_002 = new Set(["wolf", "alpha_wolf", "bowman", "yeti_hand"]);

function createFloorRng002(floorNum, runSeed = 0) {
  const base = UBProcgen.hashFloorSeed(floorNum, SNOW_STAGE_SALT_002);
  const mix = (typeof runSeed === "number" && Number.isFinite(runSeed)) ? (runSeed >>> 0) : 0;
  return UBProcgen.createRng((base ^ mix) >>> 0, true);
}

function pickEnemyKind002(rng = Math.random, stageIndex = 1) {
  const rand = typeof rng === "function"
    ? rng
    : (rng && typeof rng.next === "function" ? () => rng.next() : Math.random);

  const alphaChance = Math.min(0.24, 0.12 + stageIndex * 0.01);
  const yetiHandChance = 0.34;
  const wolfChance = 0.24;
  const roll = rand();
  if (roll < alphaChance) return "alpha_wolf";
  if (roll < alphaChance + yetiHandChance) return "yeti_hand";
  if (roll < alphaChance + yetiHandChance + wolfChance) return "wolf";
  return "bowman";
}

function createEnemyInstance002(kind, centerX, floorY, minX, maxX, transitions = 0, isBoss = false) {
  const atkMult = UBProcgen.getAttackMultiplier(transitions);
  const scale = 1 + Math.min(2.5, transitions * 0.04);

  if (isBoss) {
    const w = 84, h = 138;
    const hp = 936;
    const atk = Math.round(25 * atkMult);
    return UBProcgen.createEnemyBase({
      kind: "giant",
      isBoss: true,
      name: "THE FROST TITAN",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      vx: -72,
      chaseSpeed: 118,
      chargeSpeed: 147.5,
      chargeMaxDist: 340,
      chargeDistTraveled: 0,
      chargeCooldown: 1.5,
      visionRange: 540,
      alerted: true,
      alertTimer: 0,
      aggroTimer: 999,
      minX, maxX,
      hp, maxHp: hp,
      atk, cleaveAtk: atk, chargeAtk: atk,
      scoreValue: 5500,
      aiState: "CHASE",
      aiTimer: 0,
      weaponAngle: -0.35,
      weaponLength: 96,
      struckThisSwing: false
    });
  }

  if (kind === "yeti_hand") {
    const w = 34, h = 42;
    return UBProcgen.createEnemyBase({
      kind: "yeti_hand",
      isBoss: false,
      name: "YETI HAND",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      triggerRangeX: 58,
      triggerRangeY: 56,
      strikeReach: 44,
      windupSec: 2.2,
      hasStruck: false,
      strikeFlashTimer: 0,
      alerted: false,
      minX, maxX,
      hp: 35, maxHp: 35,
      atk: Math.max(5, Math.round(5 * atkMult)),
      scoreValue: 200,
      aiState: "IDLE",
      aiTimer: 0
    });
  }

  if (kind === "bowman") {
    const w = 36, h = 58;
    const hp = Math.round(48 * scale);
    return UBProcgen.createEnemyBase({
      kind: "bowman",
      isBoss: false,
      name: "SNOW CROSSBOWMAN",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      visionRange: typeof BOWMAN_SIGHT_RANGE !== "undefined" ? BOWMAN_SIGHT_RANGE : 350,
      arrowSpeed: typeof BOWMAN_ARROW_SPEED !== "undefined" ? BOWMAN_ARROW_SPEED : 110,
      reloadSec: typeof BOWMAN_RELOAD_SEC !== "undefined" ? BOWMAN_RELOAD_SEC : 4.5,
      shootCooldown: 0.55,
      alerted: false,
      minX, maxX,
      hp, maxHp: hp,
      atk: Math.round(10 * atkMult),
      scoreValue: 320,
      aiState: "IDLE",
      aiTimer: 0
    });
  }

  if (kind === "alpha_wolf") {
    const w = 58, h = 40;
    const hp = Math.round(74 * scale);
    return UBProcgen.createEnemyBase({
      kind: "alpha_wolf",
      isBoss: false,
      name: "SILVER ALPHA WOLF",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      vx: -19.8 * Math.min(1.35, scale),
      grounded: true,
      chaseSpeed: 44.4 * Math.min(1.35, scale),
      jumpVx: 76.5 * Math.min(1.25, scale),
      jumpVy: -320,
      biteCooldown: 0,
      biteCooldownTime: 1.45,
      roarChance: 0.20,
      roarWindupSec: 0.85,
      roarCooldown: 0,
      roarCooldownTime: 6.5,
      summonCount: 2,
      struckThisLeap: false,
      visionRange: 360,
      alerted: false,
      aggroTimer: 0,
      minX, maxX,
      hp, maxHp: hp,
      atk: Math.max(1, Math.round(18 * 0.4 * atkMult)),
      scoreValue: 520,
      aiState: "PATROL",
      aiTimer: 0
    });
  }

  const w = 50, h = 34;
  const hp = Math.round(30 * scale);
  return UBProcgen.createEnemyBase({
    kind: "wolf",
    isBoss: false,
    name: "FROST WOLF",
    x: Math.round(centerX - w * 0.5),
    y: floorY - h,
    w, h,
    vx: -22.2 * Math.min(1.4, scale),
    grounded: true,
    chaseSpeed: 47.4 * Math.min(1.4, scale),
    jumpVx: 73.5 * Math.min(1.25, scale),
    jumpVy: -310,
    biteCooldown: 0,
    biteCooldownTime: 1.35,
    struckThisLeap: false,
    visionRange: 330,
    alerted: false,
    aggroTimer: 0,
    minX, maxX,
    hp, maxHp: hp,
    atk: Math.max(1, Math.round(14 * 0.4 * atkMult)),
    scoreValue: 240,
    aiState: "PATROL",
    aiTimer: 0
  });
}

function getSnowSurfaceY002(slopes, x) {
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

function sanitizeSnowChains002(chains, maxGrade = 0.44, minY = 230, maxY = 562) {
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

function enforceSafeSpawn002(scr, safeRadiusX = 185, safeBandY = 110) {
  if (!scr || !scr.spawn || !Array.isArray(scr.enemies) || scr.enemies.length === 0) return scr;

  const { w: heroW, h: heroH } = UBProcgen.getHeroSize();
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
        const surfY = getSnowSurfaceY002(scr.slopes, e.x + e.w * 0.5);
        if (surfY !== null) e.y = Math.round(surfY) - e.h;
        return true;
      }
      return false;
    }
    return true;
  });

  return scr;
}

function buildSnowTerrainFromChains002(chains, worldW = 984, worldH = 621) {
  const wallT = 24;
  const innerL = wallT;
  const innerR = worldW - wallT;

  const solids = UBProcgen.createRoomBoundaries(worldW, worldH, { ceilingH: 28, wallW: wallT });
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
        slopes.push({ x1, y1, x2, y2, fillDepth: Math.max(120, worldH - Math.min(y1, y2) + 40) });
      }
    }

    const chainStart = pts[0];
    const chainEnd = pts[pts.length - 1];
    if (chainStart[0] > innerL + 18) cliffStakes.push({ x: Math.round(chainStart[0] + 12), y: Math.round(chainStart[1]), side: "left" });
    if (chainEnd[0] < innerR - 18) cliffStakes.push({ x: Math.round(chainEnd[0] - 12), y: Math.round(chainEnd[1]), side: "right" });

    if (c + 1 < sortedChains.length) {
      const nextStart = sortedChains[c + 1][0];
      if (nextStart[0] > chainEnd[0] + 12) {
        chasms.push({ x1: Math.round(chainEnd[0]), x2: Math.round(nextStart[0]) });
      }
    }
  }

  return { solids, slopes, chasms, cliffStakes };
}

function isRoomPassable002(room) {
  if (!room || !room.spawn || !room.exit || !Array.isArray(room.slopes) || room.slopes.length === 0) return false;

  const maxChasmGap = 54;
  const maxStepUp = 78;
  const maxSlopeGrade = 0.52;

  for (const sl of room.slopes) {
    const dx = sl.x2 - sl.x1;
    if (dx <= 0 || Math.abs(sl.y2 - sl.y1) / dx > maxSlopeGrade) return false;
  }

  for (const ch of (room.chasms || [])) {
    if (ch.x2 - ch.x1 > maxChasmGap) return false;
    const leftY = getSnowSurfaceY002(room.slopes, ch.x1 - 4);
    const rightY = getSnowSurfaceY002(room.slopes, ch.x2 + 4);
    if (leftY === null || rightY === null || leftY - rightY > maxStepUp) return false;

    let landSpan = 0;
    for (let sx = ch.x2; sx <= ch.x2 + 120; sx += 8) {
      if (getSnowSurfaceY002(room.slopes, sx) !== null) landSpan += 8;
      else break;
    }
    if (landSpan < 84) return false;
  }

  if (getSnowSurfaceY002(room.slopes, room.spawn.x + 17) === null) return false;
  if (getSnowSurfaceY002(room.slopes, room.exit.x + room.exit.w * 0.5) === null) return false;
  return true;
}

function createSnowEnemy002(kind, centerX, slopes, minX, maxX, transitions, isBoss = false) {
  const enemyKind = isBoss ? "giant" : (kind || "bowman");
  const surfaceY = getSnowSurfaceY002(slopes, centerX) ?? (H - 56);
  return createEnemyInstance002(enemyKind, centerX, Math.round(surfaceY), minX, maxX, transitions, isBoss);
}

function generateStart002(runSeed = 0) {
  const worldW = W, worldH = H;
  const { h: heroH } = UBProcgen.getHeroSize();
  const innerL = 24, innerR = worldW - 24;

  const chains = [[[innerL, 488], [220, 488], [380, 556], [innerR, 556]]];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains002(chains, worldW, worldH);
  const spawnPos = { x: 60, y: Math.round(getSnowSurfaceY002(slopes, 76) - heroH) };
  const exitY = Math.round(getSnowSurfaceY002(slopes, innerR - 42) - 72);

  const scr = {
    id: "stage002_start",
    stageId: "002",
    roomType: "START",
    bgTemplate: "bg001",
    seed: UBProcgen.hashFloorSeed(0, SNOW_STAGE_SALT_002) ^ (runSeed >>> 0),
    worldW,
    worldH,
    pageLeft: "1",
    pageRight: "2",
    spawn: spawnPos,
    heroSpawn: { ...spawnPos },
    exit: { x: innerR - 42, y: exitY, w: 36, h: 72, dir: "right" },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [{ x: 250, y: 416, w: 120, h: 10 }],
    ladders: [],
    pickups: [UBProcgen.createPickup("crown", 296, 386, 28, 26)],
    enemies: []
  };

  if (typeof ensureStartScreenAlien === "function") ensureStartScreenAlien(scr);
  return scr;
}

function generateFloor002(runSeed, stageIndex = 1) {
  const { h: heroH } = UBProcgen.getHeroSize();
  const worldW = W, worldH = H;
  const innerL = 24, innerR = worldW - 24;

  const seed = UBProcgen.normalizeSeed(runSeed);
  const stageSalt = Math.imul((stageIndex + 1) >>> 0, 0x9E3779B1) >>> 0;
  const baseSeed = (seed ^ stageSalt ^ SNOW_STAGE_SALT_002) >>> 0;
  const baseRng = createFloorRng002(stageIndex, baseSeed);

  const prevRng = stageIndex > 1
    ? createFloorRng002(stageIndex - 1, (seed ^ Math.imul(stageIndex >>> 0, 0x9E3779B1) ^ SNOW_STAGE_SALT_002) >>> 0)
    : null;
  const prevPick = prevRng ? Math.floor(prevRng.next() * SNOW_ARCHETYPES_002.length) : -1;
  let primaryIdx = Math.floor(baseRng.next() * SNOW_ARCHETYPES_002.length);
  if (primaryIdx === prevPick) primaryIdx = (primaryIdx + 1) % SNOW_ARCHETYPES_002.length;

  const archOrder = SNOW_ARCHETYPES_002.map((_, i) => SNOW_ARCHETYPES_002[(primaryIdx + i) % SNOW_ARCHETYPES_002.length]);

  function pickStage2Bg(rngObj) {
    if (stageIndex <= 2) return rngObj.next() < 0.72 ? "bg001" : "bg002";
    const r = rngObj.next();
    if (stageIndex <= 5) return r < 0.30 ? "bg001" : (r < 0.80 ? "bg002" : "bg003");
    return r < 0.25 ? "bg002" : (r < 0.78 ? "bg003" : "bg004");
  }

  function buildCandidate(attempt) {
    const attemptSeed = (baseSeed + Math.imul(attempt + 1, 0x85EBCA6B)) >>> 0;
    const rng = createFloorRng002(stageIndex * 31 + attempt + 1, attemptSeed);
    const archetype = archOrder[attempt % archOrder.length];
    let rawChains = [];
    const oneWay = [];
    const patrolSegments = [];

    if (archetype === "FOOTHILL_SWITCHBACKS") {
      const startY = rng.int(520, 554);
      const gap1X = rng.int(325, 385), gap1W = rng.int(36, 46);
      const gap2X = rng.int(650, 715), gap2W = rng.int(36, 46);
      const peak1Y = rng.int(448, 495), midY = rng.int(490, 540), exitY = rng.int(395, 455);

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
      const startY = rng.int(515, 548), ridge1Y = rng.int(445, 478);
      const gapX = rng.int(455, 520), gapW = rng.int(40, 48);
      const valleyY = rng.int(522, 556), exitY = rng.int(440, 485);

      rawChains = [
        [[innerL, startY], [130, startY], [305, ridge1Y], [gapX, ridge1Y + 24]],
        [[gapX + gapW, ridge1Y + 32], [670, valleyY], [820, exitY], [innerR, exitY]]
      ];
      oneWay.push({ x: gapX - 24, y: ridge1Y - 54, w: gapW + 48, h: 12 });
      patrolSegments.push({ minX: 205, maxX: gapX - 16 }, { minX: gapX + gapW + 16, maxX: innerR - 64 });
    } else if (archetype === "GLACIER_STEPPES") {
      const y0 = rng.int(530, 556), y1 = rng.int(455, 495), y2 = rng.int(490, 535);
      const y3 = rng.int(395, 445), y4 = rng.int(340, 390);
      const x1 = rng.int(260, 320), x2 = rng.int(450, 520), x3 = rng.int(650, 720);

      rawChains = [[[innerL, y0], [140, y0], [x1, y1], [x2, y2], [x3, y3], [835, y4], [innerR, y4]]];
      oneWay.push(
        { x: x1 - 30, y: y1 - 76, w: 136, h: 12 },
        { x: x2 + 20, y: Math.min(y2, y3) - 78, w: 140, h: 12 }
      );
      patrolSegments.push({ minX: 215, maxX: 460 }, { minX: 480, maxX: 710 }, { minX: 720, maxX: innerR - 64 });
    } else if (archetype === "CRAG_BRIDGES") {
      const leftY = rng.int(440, 480), midPeakY = rng.int(435, 475), exitY = rng.int(425, 470);
      const g1X = rng.int(255, 310), g1W = rng.int(38, 46);
      const g2X = rng.int(625, 690), g2W = rng.int(38, 46);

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
      const topY = rng.int(390, 435), canyonY = rng.int(532, 558);
      const gapX = rng.int(500, 575), gapW = rng.int(40, 48), farRiseY = rng.int(455, 505);

      rawChains = [
        [[innerL, topY], [140, topY], [320, canyonY - 35], [gapX, canyonY]],
        [[gapX + gapW, canyonY], [740, farRiseY], [855, farRiseY + 25], [innerR, farRiseY + 25]]
      ];
      oneWay.push({ x: 355, y: canyonY - 96, w: 148, h: 12 });
      patrolSegments.push({ minX: 210, maxX: gapX - 16 }, { minX: gapX + gapW + 16, maxX: innerR - 64 });
    } else if (archetype === "SUMMIT_ASCENT") {
      const g1X = rng.int(345, 395), g1W = rng.int(37, 44);
      const midStepY = rng.int(420, 455), summitY = rng.int(315, 365);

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
      const floorY = rng.int(526, 554), rightY = rng.int(485, 535);
      const gapX = rng.int(545, 625), gapW = rng.int(39, 47);

      rawChains = [
        [[innerL, floorY], [240, floorY], [410, floorY - 34], [gapX, floorY - 12]],
        [[gapX + gapW, floorY - 8], [760, rightY], [innerR, rightY]]
      ];
      oneWay.push(
        { x: 185, y: floorY - 82, w: 130, h: 12 },
        { x: 355, y: floorY - 148, w: 240, h: 12 },
        { x: 650, y: rightY - 84, w: 136, h: 12 }
      );
      patrolSegments.push({ minX: 215, maxX: gapX - 16 }, { minX: gapX + gapW + 16, maxX: innerR - 64 });
    }

    const chains = sanitizeSnowChains002(rawChains, 0.44, 240, 560);
    const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains002(chains, worldW, worldH);
    const spawnX = 56;
    const spawnFootY = getSnowSurfaceY002(slopes, spawnX + 17) ?? 548;
    const exitX = innerR - 42;
    const exitFootY = getSnowSurfaceY002(slopes, exitX + 18) ?? 548;

    const enemies = [];
    const pickups = [];
    const maxRoomEnemies = Math.min(6, 2 + Math.floor(stageIndex * 0.5));
    let alphaSpawnedInRoom = false;
    let yetiHandCountInRoom = 0;

    const findFlatSnowX = (segMin, segMax, preferredX) => {
      const lo = segMin + 14;
      const hi = Math.min(innerR - 44, segMax + 16);
      if (lo > hi) return null;
      const isValidSnowAt = (px) => slopes.some(
        sl => px >= sl.x1 + 12 && px <= sl.x2 - 12 && sl.x2 > sl.x1 && Math.abs(sl.y2 - sl.y1) / (sl.x2 - sl.x1) <= 0.42
      );
      if (isValidSnowAt(preferredX)) return preferredX;
      for (let offset = 12; offset <= (hi - lo); offset += 12) {
        if (preferredX + offset <= hi && isValidSnowAt(preferredX + offset)) return preferredX + offset;
        if (preferredX - offset >= lo && isValidSnowAt(preferredX - offset)) return preferredX - offset;
      }
      return null;
    };

    for (const seg of patrolSegments) {
      if (enemies.length >= maxRoomEnemies) break;
      const span = seg.maxX - seg.minX;
      if (span < 96) continue;

      const count = span > 270 && enemies.length + 2 <= maxRoomEnemies ? 2 : 1;
      for (let i = 0; i < count; i++) {
        let cx = Math.round(seg.minX + ((i + 0.5) / count) * span);
        let pickedKind = pickEnemyKind002(rng, stageIndex);

        if (pickedKind === "alpha_wolf") {
          if (alphaSpawnedInRoom) pickedKind = "wolf";
          else alphaSpawnedInRoom = true;
        }
        if (pickedKind === "yeti_hand") {
          const flatX = yetiHandCountInRoom < 2 ? findFlatSnowX(seg.minX, seg.maxX, cx) : null;
          if (flatX !== null) {
            cx = flatX;
            yetiHandCountInRoom++;
          } else {
            pickedKind = "wolf";
          }
        }

        const enemy = createSnowEnemy002(pickedKind, cx, slopes, seg.minX, seg.maxX, stageIndex, false);
        if (pickedKind === "bowman" || pickedKind === "yeti_hand") {
          enemy.vx = 0;
          enemy.facing = -1;
        }
        enemy.animTimer = rng.next() * 6;
        enemies.push(enemy);
      }
    }

    if (yetiHandCountInRoom === 0 && patrolSegments.length > 0) {
      for (let sIdx = patrolSegments.length - 1; sIdx >= 0; sIdx--) {
        const seg = patrolSegments[sIdx];
        const handX = findFlatSnowX(seg.minX, seg.maxX, Math.round((seg.minX + seg.maxX) * 0.5));
        if (handX !== null) {
          const handEnemy = createSnowEnemy002("yeti_hand", handX, slopes, seg.minX, seg.maxX, stageIndex, false);
          handEnemy.vx = 0;
          handEnemy.facing = -1;
          handEnemy.animTimer = rng.next() * 6;
          if (enemies.length >= maxRoomEnemies) {
            const replaceIdx = enemies.findIndex(e => e.kind === "wolf");
            enemies[replaceIdx !== -1 ? replaceIdx : enemies.length - 1] = handEnemy;
          } else {
            enemies.push(handEnemy);
          }
          break;
        }
      }
    }

    if (stageIndex > 0 && stageIndex % 10 === 0) {
      const chickenSpots = [];
      for (const en of enemies) {
        if (en.kind !== "yeti_hand") {
          chickenSpots.push({ x: en.x + en.w * 0.5 - 16, y: en.y + en.h - 28 });
        }
      }
      for (const p of oneWay) {
        chickenSpots.push({ x: Math.round(p.x + p.w * 0.5 - 16), y: p.y - 28 });
      }
      for (const en of enemies) {
        chickenSpots.push({ x: en.x + en.w * 0.5 - 16, y: en.y + en.h - 28 });
      }
      const chosenChickens = [];
      for (const cand of chickenSpots) {
        if (chosenChickens.length >= 2) break;
        if (chosenChickens.every(c => Math.hypot(c.x - cand.x, c.y - cand.y) >= 64)) {
          chosenChickens.push(cand);
        }
      }
      while (chosenChickens.length < 2 && chickenSpots.length > 0) {
        const base = chickenSpots[chosenChickens.length % chickenSpots.length];
        chosenChickens.push({ x: base.x + chosenChickens.length * 44, y: base.y });
      }
      for (const sp of chosenChickens) {
        pickups.push(UBProcgen.createPickup("chicken", sp.x, sp.y, 32, 28));
      }
    }

    if (oneWay.length > 0) {
      const p = rng.pick(oneWay);
      pickups.push(UBProcgen.createPickup("crown", p.x + p.w * 0.5 - 14, p.y - 30, 28, 26));
    }

    const spawnPos = { x: spawnX, y: Math.round(spawnFootY - heroH) };
    return enforceSafeSpawn002({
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
      spawn: spawnPos,
      heroSpawn: { ...spawnPos },
      exit: { x: exitX, y: Math.round(exitFootY - 72), w: 36, h: 72, dir: "right" },
      solids,
      slopes,
      chasms,
      cliffStakes,
      oneWay,
      ladders: [],
      pickups,
      enemies
    });
  }

  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = buildCandidate(attempt);
    if (isRoomPassable002(candidate)) return candidate;
  }

  const fbChains = [
    [[innerL, 540], [220, 540], [440, 480]],
    [[482, 480], [720, 530], [innerR, 530]]
  ];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains002(fbChains, worldW, worldH);
  const fbSpawn = { x: 56, y: 540 - heroH };
  return enforceSafeSpawn002({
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
    spawn: fbSpawn,
    heroSpawn: { ...fbSpawn },
    exit: { x: innerR - 42, y: 530 - 72, w: 36, h: 72, dir: "right" },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [],
    ladders: [],
    pickups: [
      UBProcgen.createPickup("crown", 600, 470, 28, 26),
      ...(stageIndex > 0 && stageIndex % 10 === 0
        ? [
            UBProcgen.createPickup("chicken", 340, 480, 32, 28),
            UBProcgen.createPickup("chicken", 660, 485, 32, 28)
          ]
        : [])
    ],
    enemies: [
      createSnowEnemy002("wolf", 360, slopes, 220, 425, stageIndex, false),
      createSnowEnemy002("bowman", 660, slopes, 500, 820, stageIndex, false)
    ]
  });
}

function generateBoss002(transitions = 10) {
  const { h: heroH } = UBProcgen.getHeroSize();
  const innerL = 24, innerR = W - 24;
  const mesaY = 548;

  const chains = [
    [[innerL, 534], [146, 534]],
    [[188, mesaY], [796, mesaY]],
    [[838, 534], [innerR, 534]]
  ];
  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains002(chains, W, H);
  const spawnPos = { x: 46, y: 534 - heroH };

  return {
    id: "stage002_boss_chamber",
    stageId: "002",
    roomType: "BOSS",
    bgTemplate: "bg004",
    worldW: W,
    worldH: H,
    pageLeft: "SUMMIT",
    pageRight: "BOSS",
    spawn: spawnPos,
    heroSpawn: { ...spawnPos },
    exit: { x: innerR - 44, y: 534 - 72, w: 36, h: 72, dir: "right", lockedUntilBossDead: true },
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
      UBProcgen.createPickup("chicken", 294, 462 - 28, 34, 28),
      UBProcgen.createPickup("chicken", 654, 462 - 28, 34, 28)
    ],
    enemies: [
      createSnowEnemy002("giant", W * 0.64, slopes, 210, 775, transitions, true)
    ]
  };
}

function generateVault002() {
  const { h: heroH } = UBProcgen.getHeroSize();
  const innerL = 24, innerR = W - 24;
  const floorY = H - 34;

  const { solids, slopes, chasms, cliffStakes } = buildSnowTerrainFromChains002([[[innerL, floorY], [innerR, floorY]]], W, H);
  const spawnPos = { x: 76, y: floorY - heroH };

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
    spawn: spawnPos,
    heroSpawn: { ...spawnPos },
    exit: { x: W - 92, y: floorY - 110, w: 54, h: 110, dir: "right", label: "VAULT" },
    solids,
    slopes,
    chasms,
    cliffStakes,
    oneWay: [
      { x: 220, y: 440, w: 180, h: 12 },
      { x: 584, y: 440, w: 180, h: 12 }
    ],
    ladders: [],
    pickups: [UBProcgen.createPickup("crown", 735, floorY - 26, 28, 24)],
    enemies: []
  };
}

// Self-attach Book 02 procgen hooks to UBBookRuntimes
if (globalThis.UBBookRuntimes?.get?.("002")) {
  Object.assign(globalThis.UBBookRuntimes.get("002"), {
    ownsEnemyKind: (kind, isBoss) => ENEMY_KINDS_002.has(kind) || (Boolean(isBoss) && kind === "giant"),
    createEnemy: createEnemyInstance002,
    isRoomPassable: isRoomPassable002,
    sampleSurfaceY: getSnowSurfaceY002
  });
}
