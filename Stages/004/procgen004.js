// Stages/004/procgen004.js // Book 04 (Mega Mall) 3-Story Procedural Rooms, Escalators & Enemy Spawns
"use strict";

const BOOK004_CFG = Object.freeze({
  stageId: "004",
  worldW: 984,
  worldH: 738,
  wallW: 24,
  ceilingH: 82,
  floorH: 38,

  // Exact 3-story mall walkway Y surfaces aligned to mall (1..4).jpeg
  Y3: 266, // 3F Top Skylight Balcony
  Y2: 478, // 2F Middle Concourse
  Y1: 700, // 1F Ground Promenade (worldH - floorH)

  slab3H: 42,
  slab2H: 38,

  escSlopeSpanX: 236,
  escPlateW: 54,

  coinsPerFloor: [2, 4],
  chickenEveryNFloors: 10,
  vaultSeed: 40404
});

const MALL_TEMPLATES_004 = Object.freeze(["mall1", "mall2", "mall3", "mall4"]);

const MALL_ARCHETYPES_004 = Object.freeze([
  "ZIGZAG_CONCOURSE",
  "SKY_DESCENT",
  "TWIN_ATRIUM_EXPRESS",
  "MEZZANINE_CROSSING",
  "CRISS_CROSS_GALLERIA",
  "GRAND_PROMENADE"
]);

const ENEMY_KINDS_004 = new Set(["aibot", "man_with_flyer", "flyer_drone", "shielded_man", "mall_boss"]);

function createEnemyInstance004(kind, centerX, floorY, minX, maxX, transitions = 0, isBoss = false) {
  const atkMult = UBProcgen.getAttackMultiplier(transitions);

  if (isBoss || kind === "mall_boss") {
    const w = 78, h = 112;
    const bossHp = 550; // Fixed Boss HP constant (~50% smaller than usual bosses due to rear green-tank weak-point!)
    return UBProcgen.createEnemyBase({
      kind: "mall_boss",
      isBoss: true,
      name: "THE JUGGERNAUT 毒氣重裝兵",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w,
      h,
      hp: bossHp,
      maxHp: bossHp,
      facing: -1,
      atk: Math.max(4, Math.round(5.5 * atkMult)),
      fumeAtk: Math.max(8, Math.round(10 * atkMult)),
      contactAtk: Math.max(10, Math.round(12 * atkMult)),
      scoreValue: 6000,
      state: "WALK_SLOW",
      stateTimer: 1.6,
      walkDir: -1,
      attackCooldown: 1.8,
      nextAttackKind: "FUME",
      burstRemaining: 0,
      burstTimer: 0,
      fumeEmitTimer: 0,
      setupSoundTimer: 0,
      armorHintTimer: 0,
      tankHitFlashTimer: 0,
      deathTimer: 0,
      floorY,
      minX,
      maxX,
      patrolMinX: minX,
      patrolMaxX: maxX - w
    });
  }

  if (kind === "man_with_flyer") {
    const w = 42, h = 64;
    const x = Math.round(centerX - w * 0.5);
    const y = floorY - h;
    return UBProcgen.createEnemyBase({
      kind: "man_with_flyer",
      isBoss: false,
      name: "DRONE TROOPER 無人機兵",
      x,
      y,
      w,
      h,
      hp: 75,
      maxHp: 75,
      atk: Math.max(3, Math.round(4.0 * atkMult)),
      flyerAtk: Math.max(3, Math.round(4.5 * atkMult)),
      scoreValue: 460,
      state: "PATROL",
      stateTimer: 0,
      shootCooldown: 1.25,
      burstRemaining: 0,
      burstTimer: 0,
      shootAnimClock: 0,
      flyerState: "DOCKED",
      flyerHp: 45,
      flyerMaxHp: 45,
      flyerDestroyed: false,
      activeDroneRef: null,
      flyerX: x + w * 0.5 + 16,
      flyerY: y - 10,
      flyerTargetX: x + w * 0.5,
      flyerTargetY: y - 10,
      flyerTimer: 0,
      flyerCooldown: 0.9,
      flyerHitDealt: false,
      flyerFacing: 1,
      floorY,
      minX,
      maxX,
      patrolMinX: minX,
      patrolMaxX: Math.max(minX, maxX - w)
    });
  }

  if (kind === "shielded_man") {
    const w = 44, h = 66;
    return UBProcgen.createEnemyBase({
      kind: "shielded_man",
      isBoss: false,
      name: "RIOT TROOPER 防暴盾兵",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w,
      h,
      hp: 120,
      maxHp: 120,
      atk: Math.max(8, Math.round(12 * atkMult)),
      scoreValue: 500,
      state: "PATROL",
      stateTimer: 0,
      attackCooldown: 0.75,
      attackAnimTimer: 0,
      struckThisSwing: false,
      shieldBroken: false,
      breakAnimTimer: 0,
      floorY,
      minX,
      maxX,
      patrolMinX: minX,
      patrolMaxX: Math.max(minX, maxX - w)
    });
  }

  const w = 44, h = 64;
  return UBProcgen.createEnemyBase({
    kind: "aibot",
    isBoss: false,
    name: "ROGUE AI BOT",
    x: Math.round(centerX - w * 0.5),
    y: floorY - h,
    w,
    h,
    hp: 80,
    maxHp: 80,
    atk: Math.max(3, Math.round(4.8 * atkMult)),
    scoreValue: 420,
    state: "PATROL",
    stateTimer: 0,
    shootCooldown: 1.10,
    burstRemaining: 0,
    burstTimer: 0,
    deathTimer: 0,
    floorY,
    minX,
    maxX,
    patrolMinX: minX,
    patrolMaxX: Math.max(minX, maxX - w)
  });
}

function createEscalator004(id, lowerY, upperY, botStepX, ascendDir = 1, motorDir = 1) {
  const dir = ascendDir >= 0 ? 1 : -1;
  const spanX = BOOK004_CFG.escSlopeSpanX;
  const plateW = BOOK004_CFG.escPlateW;
  const topStepX = botStepX + dir * spanX;

  const botPlateStartX = dir === 1 ? (botStepX - plateW) : botStepX;
  const botPlateEndX   = dir === 1 ? botStepX : (botStepX + plateW);
  const topPlateStartX = dir === 1 ? topStepX : (topStepX - plateW);
  const topPlateEndX   = dir === 1 ? (topStepX + plateW) : topStepX;

  // Stairwell cutout on upperY slab extends 34px past topStepX so hero's 34px body
  // never snags on the vertical side edge of the upper floor slab when ascending or descending!
  const cutA = botStepX + dir * 24;
  const cutB = topStepX + dir * 34;
  const cutLeft = Math.round(Math.min(cutA, cutB));
  const cutRight = Math.round(Math.max(cutA, cutB));

  return {
    id,
    lowerY,
    upperY,
    botStepX: Math.round(botStepX),
    topStepX: Math.round(topStepX),
    ascendDir: dir,
    motorDir: motorDir >= 0 ? 1 : -1, // +1 = steps moving UP, -1 = steps moving DOWN
    slopeSpanX: spanX,
    plateW,
    botPlateLeft: Math.round(Math.min(botPlateStartX, botPlateEndX)),
    botPlateRight: Math.round(Math.max(botPlateStartX, botPlateEndX)),
    topPlateLeft: Math.round(Math.min(topPlateStartX, topPlateEndX)),
    topPlateRight: Math.round(Math.max(topPlateStartX, topPlateEndX)),
    minX: Math.round(Math.min(botPlateStartX, topPlateEndX)),
    maxX: Math.round(Math.max(botPlateStartX, topPlateEndX)),
    cutLeft,
    cutRight
  };
}

function buildSegmentedMallSlab004(solids, oneWay, floorY, slabH, innerLeft, innerRight, cutouts) {
  const sorted = (cutouts || [])
    .map(c => ({ l: Math.max(innerLeft, c.l), r: Math.min(innerRight, c.r) }))
    .filter(c => c.r > c.l + 12)
    .sort((a, b) => a.l - b.l);

  const merged = [];
  for (const c of sorted) {
    if (merged.length > 0 && c.l <= merged[merged.length - 1].r + 8) {
      merged[merged.length - 1].r = Math.max(merged[merged.length - 1].r, c.r);
    } else {
      merged.push({ ...c });
    }
  }

  let cursor = innerLeft;
  const solidSpans = [];
  for (const c of merged) {
    if (c.l > cursor + 16) {
      const seg = { x: cursor, y: floorY, w: c.l - cursor, h: slabH, isMallSlab: true, floorY };
      solids.push(seg);
      solidSpans.push(seg);
    }
    // Rear mall balcony bridge (oneWay): lets hero/bots walk across behind escalator,
    // while rising from below passes right up through it & pressing Down enters escalator!
    oneWay.push({
      x: c.l,
      y: floorY,
      w: c.r - c.l,
      h: 12,
      isEscalatorBridge: true,
      floorY
    });
    cursor = c.r;
  }
  if (innerRight > cursor + 16) {
    const seg = { x: cursor, y: floorY, w: innerRight - cursor, h: slabH, isMallSlab: true, floorY };
    solids.push(seg);
    solidSpans.push(seg);
  }
  return solidSpans;
}

function buildMallLayout004(rng, archetype, opts = {}) {
  const W = BOOK004_CFG.worldW;
  const H = BOOK004_CFG.worldH;
  const wallW = BOOK004_CFG.wallW;
  const innerL = wallW;
  const innerR = W - wallW;
  const { Y1, Y2, Y3, slab2H, slab3H } = BOOK004_CFG;
  const { h: heroH } = UBProcgen.getHeroSize();

  const flipRoom = opts.forceNoFlip ? false : (rng() < 0.5);
  const mirrorX = (x) => flipRoom ? (W - x) : x;
  const mirrorDir = (d) => flipRoom ? -d : d;

  const escalators = [];
  const kiosks = []; // decorative & tactical one-way mall benches/display islands
  let spawnFloorY = Y1;
  let spawnSide = "left";
  let exitFloorY = Y3;
  let exitSide = "right";

  if (archetype === "ZIGZAG_CONCOURSE") {
    // 1F -> 2F -> 3F zigzag climb
    spawnFloorY = Y1; spawnSide = "left";
    exitFloorY = Y3;  exitSide = "right";
    escalators.push(
      createEscalator004("esc_1_2", Y1, Y2, mirrorX(370), mirrorDir(1), 1),
      createEscalator004("esc_2_3", Y2, Y3, mirrorX(590), mirrorDir(-1), 1)
    );
    kiosks.push({ x: mirrorX(195) - 44, y: Y1 - 44, w: 88, h: 12, kind: "bench" });
  } else if (archetype === "SKY_DESCENT") {
    // 3F skylight down to 1F promenade
    spawnFloorY = Y3; spawnSide = "left";
    exitFloorY = Y1;  exitSide = "right";
    escalators.push(
      createEscalator004("esc_2_3", Y2, Y3, mirrorX(285), mirrorDir(1), -1),
      createEscalator004("esc_1_2", Y1, Y2, mirrorX(675), mirrorDir(-1), -1)
    );
    kiosks.push({ x: mirrorX(492) - 48, y: Y2 - 44, w: 96, h: 12, kind: "display" });
  } else if (archetype === "TWIN_ATRIUM_EXPRESS") {
    // Twin 1F->2F wing escalators converging on a central 2F->3F escalator
    spawnFloorY = Y1; spawnSide = "left";
    exitFloorY = Y3;  exitSide = "left";
    escalators.push(
      createEscalator004("esc_1_2_a", Y1, Y2, 185, 1, 1),
      createEscalator004("esc_1_2_b", Y1, Y2, 795, -1, 1),
      createEscalator004("esc_2_3_c", Y2, Y3, mirrorX(605), mirrorDir(-1), 1)
    );
  } else if (archetype === "MEZZANINE_CROSSING") {
    // Start on 2F middle concourse, explore 1F & 3F, exit on 3F or 1F
    spawnFloorY = Y2; spawnSide = "left";
    exitFloorY = rng() < 0.5 ? Y3 : Y1;
    exitSide = "right";
    escalators.push(
      createEscalator004("esc_1_2", Y1, Y2, mirrorX(320), mirrorDir(1), rng() < 0.5 ? 1 : -1),
      createEscalator004("esc_2_3", Y2, Y3, mirrorX(560), mirrorDir(1), 1)
    );
    kiosks.push({ x: mirrorX(760) - 46, y: Y1 - 44, w: 92, h: 12, kind: "bench" });
  } else if (archetype === "CRISS_CROSS_GALLERIA") {
    // Parallel offset escalators across the central atrium
    spawnFloorY = Y1; spawnSide = "left";
    exitFloorY = Y3;  exitSide = "right";
    escalators.push(
      createEscalator004("esc_1_2", Y1, Y2, mirrorX(250), mirrorDir(1), 1),
      createEscalator004("esc_2_3", Y2, Y3, mirrorX(475), mirrorDir(1), 1)
    );
    kiosks.push({ x: mirrorX(740) - 48, y: Y2 - 44, w: 96, h: 12, kind: "display" });
  } else {
    // GRAND_PROMENADE
    spawnFloorY = rng() < 0.5 ? Y1 : Y3;
    spawnSide = "left";
    exitFloorY = spawnFloorY === Y1 ? Y2 : Y1;
    exitSide = "right";
    escalators.push(
      createEscalator004("esc_1_2", Y1, Y2, mirrorX(410), mirrorDir(1), spawnFloorY === Y1 ? 1 : -1),
      createEscalator004("esc_2_3", Y2, Y3, mirrorX(650), mirrorDir(-1), spawnFloorY === Y1 ? 1 : -1)
    );
    kiosks.push(
      { x: 200, y: Y1 - 44, w: 86, h: 12, kind: "bench" },
      { x: 700, y: Y3 - 44, w: 86, h: 12, kind: "bench" }
    );
  }

  if (flipRoom) {
    spawnSide = spawnSide === "left" ? "right" : "left";
    exitSide = exitSide === "left" ? "right" : "left";
  }
  if (opts.isStartRoom) {
    spawnFloorY = Y1;
    spawnSide = "left";
    exitFloorY = Y3;
    exitSide = "right";
  }

  const solids = UBProcgen.createRoomBoundaries(W, H, {
    ceilingH: BOOK004_CFG.ceilingH,
    wallW,
    markBoundary: true,
    floorH: BOOK004_CFG.floorH,
    floorExtras: { isBottomFloor: true, isMallSlab: true, floorY: Y1 }
  });
  const oneWay = [];

  const cuts2F = escalators.filter(e => e.upperY === Y2).map(e => ({ l: e.cutLeft, r: e.cutRight }));
  const cuts3F = escalators.filter(e => e.upperY === Y3).map(e => ({ l: e.cutLeft, r: e.cutRight }));

  buildSegmentedMallSlab004(solids, oneWay, Y2, slab2H, innerL, innerR, cuts2F);
  buildSegmentedMallSlab004(solids, oneWay, Y3, slab3H, innerL, innerR, cuts3F);

  for (const k of kiosks) {
    if (k.x >= innerL + 24 && k.x + k.w <= innerR - 24) {
      oneWay.push(k);
    }
  }

  const spawnX = spawnSide === "left" ? (innerL + 32) : (innerR - 68);
  const exitW = 42, exitH = 68;
  const exitX = exitSide === "left" ? (innerL + 12) : (innerR - exitW - 12);

  return {
    stageId: "004",
    archetype,
    bgTemplate: rng.pick(MALL_TEMPLATES_004),
    worldW: W,
    worldH: H,
    solids,
    slopes: [],
    oneWay,
    ladders: [],
    escalators,
    enemyBullets: [],
    mortars: [],
    pickups: [],
    enemies: [],
    spawn: { x: spawnX, y: spawnFloorY - heroH },
    exit: {
      x: exitX,
      y: exitFloorY - exitH,
      w: exitW,
      h: exitH,
      dir: exitSide,
      side: exitSide,
      lockedUntilBossDead: false
    }
  };
}

function getFloorWalkZones004(scr) {
  const innerL = BOOK004_CFG.wallW + 18;
  const innerR = scr.worldW - BOOK004_CFG.wallW - 18;
  const { Y1, Y2, Y3 } = BOOK004_CFG;
  const floors = [Y1, Y2, Y3];
  const zones = [];

  for (const fy of floors) {
    // Split around escalator top/bottom step mouths so enemies patrol clean open walkways
    const blocks = [];
    for (const esc of (scr.escalators || [])) {
      if (esc.lowerY === fy) {
        blocks.push([Math.min(esc.botPlateLeft, esc.botStepX) - 10, Math.max(esc.botPlateRight, esc.botStepX) + 22]);
      } else if (esc.upperY === fy) {
        blocks.push([Math.min(esc.cutLeft, esc.topPlateLeft) - 10, Math.max(esc.cutRight, esc.topPlateRight) + 10]);
      }
    }
    blocks.sort((a, b) => a[0] - b[0]);

    let cur = innerL;
    for (const [bl, br] of blocks) {
      if (bl - cur >= 130) zones.push({ floorY: fy, minX: cur, maxX: bl });
      cur = Math.max(cur, br);
    }
    if (innerR - cur >= 130) zones.push({ floorY: fy, minX: cur, maxX: innerR });

    // Full-floor fallback span (since rear escalator bridge is walkable too!)
    zones.push({ floorY: fy, minX: innerL, maxX: innerR, isFullFloor: true });
  }
  return zones;
}

function populateMallEntities004(scr, rng, stageIndex = 0) {
  const spawnCx = scr.spawn.x + 18;
  const spawnFy = scr.spawn.y + 56;
  const exitCx = scr.exit.x + scr.exit.w * 0.5;
  const exitFy = scr.exit.y + scr.exit.h;

  const allZones = getFloorWalkZones004(scr);
  const cleanZones = allZones.filter(z => !z.isFullFloor);
  const useZones = cleanZones.length >= 2 ? cleanZones : allZones.filter(z => z.isFullFloor);

  // 1. Collect candidate pickup spots across all 3 stories
  const pickupSpots = [];
  for (const fy of [BOOK004_CFG.Y1, BOOK004_CFG.Y2, BOOK004_CFG.Y3]) {
    for (let cx = 96; cx <= scr.worldW - 96; cx += 76) {
      if (Math.abs(fy - spawnFy) < 30 && Math.abs(cx - spawnCx) < 120) continue;
      if (Math.abs(fy - exitFy) < 30 && Math.abs(cx - exitCx) < 88) continue;
      const onEscMouth = (scr.escalators || []).some(esc =>
        (esc.lowerY === fy && cx >= esc.botPlateLeft - 14 && cx <= esc.botPlateRight + 14) ||
        (esc.upperY === fy && cx >= esc.cutLeft - 10 && cx <= esc.topPlateRight + 10)
      );
      if (!onEscMouth) pickupSpots.push({ x: cx, y: fy });
    }
  }
  rng.shuffle(pickupSpots);

  // Lost Wallets & Cash ("coin" pickup using Stages/004/coins.jpg)
  const walletCount = Math.min(pickupSpots.length, rng.int(BOOK004_CFG.coinsPerFloor[0], BOOK004_CFG.coinsPerFloor[1]));
  for (let i = 0; i < walletCount; i++) {
    const sp = pickupSpots.pop();
    if (sp) scr.pickups.push(UBProcgen.createPickup("coin", sp.x - 16, sp.y - 26, 32, 26, { scoreValue: 260 }));
  }

  // Universal Rule: 2 Roast Chickens on every 10th floor (10, 20, 30, ...)
  if (stageIndex > 0 && stageIndex % BOOK004_CFG.chickenEveryNFloors === 0 && pickupSpots.length > 0) {
    const chosenChickens = [];
    for (const cand of pickupSpots) {
      if (chosenChickens.length >= 2) break;
      if (chosenChickens.every(c => Math.hypot(c.x - cand.x, c.y - cand.y) >= 90)) {
        chosenChickens.push(cand);
      }
    }
    while (chosenChickens.length < 2 && pickupSpots.length > 0) {
      chosenChickens.push(pickupSpots[chosenChickens.length % pickupSpots.length]);
    }
    for (const sp of chosenChickens) {
      scr.pickups.push(UBProcgen.createPickup("chicken", sp.x - 17, sp.y - 28, 34, 28));
    }
  }

  if (scr.roomType === "START") return;

  // 2. Spawn balanced mix of Mega Mall enemies across the 3 floors (AI Bots, Drone Troopers, Riot Shield Troopers)
  const desiredCount = Math.min(5, 2 + Math.floor((stageIndex + 1) / 3));
  const botCandidates = [];
  for (const z of rng.shuffle([...useZones])) {
    const midX = Math.round((z.minX + z.maxX) * 0.5);
    if (Math.abs(z.floorY - spawnFy) < 30 && Math.abs(midX - spawnCx) < 185) continue;
    if (Math.abs(z.floorY - exitFy) < 30 && Math.abs(midX - exitCx) < 95) continue;
    botCandidates.push(z);
  }

  // Rotate enemy roster so every combat room showcases a varied mix of all 3 Book 4 enemy types
  const rosterBag = rng.shuffle(["aibot", "man_with_flyer", "shielded_man"]);
  const count = Math.min(desiredCount, botCandidates.length);
  for (let i = 0; i < count; i++) {
    const z = botCandidates[i];
    const cx = Math.round(rng.range(z.minX + 36, Math.max(z.minX + 40, z.maxX - 36)));
    const kind = i < rosterBag.length ? rosterBag[i] : rng.pick(["aibot", "man_with_flyer", "shielded_man"]);
    const enemy = createEnemyInstance004(kind, cx, z.floorY, z.minX, z.maxX, stageIndex, false);
    enemy.facing = cx > spawnCx ? -1 : 1;
    enemy.animTimer = rng() * 4;
    scr.enemies.push(enemy);
  }

  // Ensure at least 2 enemies on combat floors
  if (scr.enemies.length < 2) {
    const safeFy = Math.abs(BOOK004_CFG.Y2 - spawnFy) > 40 ? BOOK004_CFG.Y2 : BOOK004_CFG.Y3;
    const fallbackKind = scr.enemies.length === 0 ? "shielded_man" : "man_with_flyer";
    const enemy = createEnemyInstance004(fallbackKind, 640, safeFy, 80, 900, stageIndex, false);
    enemy.facing = -1;
    scr.enemies.push(enemy);
  }
}

// ============================================================================
// EXPORTED BOOK 004 GENERATORS
// ============================================================================

function generateStart004(runSeed) {
  const rng = UBProcgen.createRng((runSeed || 1) + 404, true);
  const scr = buildMallLayout004(rng, "ZIGZAG_CONCOURSE", { isStartRoom: true, forceNoFlip: true });
  scr.id = "stage004_start";
  scr.roomType = "START";
  scr.pageLeft = "1F";
  scr.pageRight = "FOYER";
  populateMallEntities004(scr, rng, 0);

  // Spawn shared Start-Room Hat Alien on 1F promenade ahead of spawn
  scr.enemies.push(UBProcgen.createHatAlien(560, BOOK004_CFG.Y1));
  scr._alienSpawned = true;
  return scr;
}

function generateFloor004(runSeed, stageIndex = 1) {
  const rng = UBProcgen.createRng((runSeed || 1) * 41 + stageIndex * 1307, true);
  const archetype = MALL_ARCHETYPES_004[(stageIndex + rng.int(0, MALL_ARCHETYPES_004.length - 1)) % MALL_ARCHETYPES_004.length];
  const scr = buildMallLayout004(rng, archetype, { isStartRoom: false });
  scr.id = `stage004_floor_${String(stageIndex).padStart(3, "0")}`;
  scr.roomType = "RANDOM";
  scr.pageLeft = stageIndex * 2 + 1;
  scr.pageRight = stageIndex * 2 + 2;
  populateMallEntities004(scr, rng, stageIndex);
  return scr;
}

function generateBoss004(transitions = 10) {
  const W = BOOK004_CFG.worldW;
  const H = BOOK004_CFG.worldH;
  const wallW = BOOK004_CFG.wallW;
  const innerL = wallW;
  const innerR = W - wallW;
  const { Y1, Y2, Y3, slab3H } = BOOK004_CFG;
  const { h: heroH } = UBProcgen.getHeroSize();

  // Top-floor Juggernaut Arena with elevated skylight ceiling so players can jump onto Book-3-style platforms!
  const bossCeilingH = 34;
  const lowerStepY = Y3 - 74;    // 192
  const upperBridgeY = Y3 - 136; // 130

  const solids = UBProcgen.createRoomBoundaries(W, H, {
    ceilingH: bossCeilingH,
    wallW,
    markBoundary: true,
    floorH: BOOK004_CFG.floorH,
    floorExtras: { isBottomFloor: true, isMallSlab: true, floorY: Y1 }
  });

  // Solid full-width Top Floor (3F) battle deck so neither player nor Juggernaut drops away from the duel
  solids.push(
    { x: innerL, y: Y3, w: innerR - innerL, h: slab3H, isMallSlab: true, floorY: Y3 },
    { x: innerL, y: Y2, w: innerR - innerL, h: BOOK004_CFG.slab2H, isMallSlab: true, floorY: Y2 }
  );

  // Bullet non-blocking jump-through platforms (modeled directly on Book 3's Boss Room!)
  const oneWay = [
    { x: innerL + 64,  y: lowerStepY,   w: 120, h: 12, kind: "skybridge" },
    { x: innerR - 184, y: lowerStepY,   w: 120, h: 12, kind: "skybridge" },
    { x: innerL + 8,   y: upperBridgeY, w: 132, h: 12, kind: "skybridge" },
    { x: innerR - 140, y: upperBridgeY, w: 132, h: 12, kind: "skybridge" },
    { x: 310,          y: upperBridgeY, w: 124, h: 12, kind: "skybridge" },
    { x: 550,          y: upperBridgeY, w: 124, h: 12, kind: "skybridge" }
  ];

  return {
    id: `stage004_boss_${transitions || 10}`,
    stageId: "004",
    roomType: "BOSS",
    bgTemplate: "mall4",
    worldW: W,
    worldH: H,
    ceilingH: bossCeilingH,
    pageLeft: "3F DECK",
    pageRight: "JUGGERNAUT",
    solids,
    slopes: [],
    oneWay,
    ladders: [],
    escalators: [],
    enemyBullets: [],
    mortars: [],
    toxicFumes: [],
    // Universal Rule: 2 Roast Chickens in every Boss Chamber (perched on the elevated side ledges like Book 3)
    pickups: [
      UBProcgen.createPickup("chicken", innerL + 56, upperBridgeY - 28, 34, 28),
      UBProcgen.createPickup("chicken", innerR - 90, upperBridgeY - 28, 34, 28)
    ],
    // Spawn player at left corner of Top Floor
    spawn: { x: innerL + 32, y: Y3 - heroH },
    exit: {
      x: innerR - 54,
      y: Y3 - 68,
      w: 42,
      h: 68,
      dir: "right",
      side: "right",
      lockedUntilBossDead: true
    },
    // Spawn Juggernaut Boss at middle of Top Floor
    enemies: [
      createEnemyInstance004("mall_boss", W * 0.54, Y3, innerL + 20, innerR - 20, transitions, true)
    ]
  };
}

function generateVault004() {
  const rng = UBProcgen.createRng(BOOK004_CFG.vaultSeed, true);
  const scr = buildMallLayout004(rng, "ZIGZAG_CONCOURSE", { isStartRoom: false, forceNoFlip: true });
  scr.id = "stage004_vault";
  scr.roomType = "TREASURE";
  scr.isFinal = true;
  scr.bgTemplate = "mall2";
  scr.pageLeft = "RECLAIMED";
  scr.pageRight = "VAULT";
  scr.enemies = [];
  scr.pickups = [];
  scr.exit.label = "VAULT";

  const relics = UBProcgen.getTreasureRelics();
  const vaultSpots = [
    { x: 650, y: BOOK004_CFG.Y1 },
    { x: 240, y: BOOK004_CFG.Y2 },
    { x: 720, y: BOOK004_CFG.Y3 }
  ];
  relics.forEach((def, idx) => {
    const sp = vaultSpots[idx % vaultSpots.length];
    scr.pickups.push(UBProcgen.createTreasurePickup(def, sp.x, sp.y));
  });

  scr._treasureScattered = true;
  return scr;
}

if (globalThis.UBBookRuntimes?.get?.("004")) {
  Object.assign(globalThis.UBBookRuntimes.get("004"), {
    ownsEnemyKind: (kind) => ENEMY_KINDS_004.has(kind),
    createEnemyInstance: createEnemyInstance004,
    generators: {
      generateStart: generateStart004,
      generateFloor: generateFloor004,
      generateBoss: generateBoss004,
      generateVault: generateVault004
    }
  });
}
