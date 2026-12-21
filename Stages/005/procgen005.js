// Stages/005/procgen005.js // Book 05 (Limestone Cavern) Modular Level Generator — 5 Archetypes
"use strict";

const BOOK005_CFG = Object.freeze({
  stageId: "005",
  worldW: 984,
  worldH: 720,
  wallW: 24,
  ceilingH: 48,
  floorH: 38,
  coinsPerFloor: [3, 5],
  chickenEveryNFloors: 10,
  vaultSeed: 50505
});

const CAVE_TEMPLATES_005 = Object.freeze(["cave1", "cave2", "cave3"]);

const CAVE_ARCHETYPES_005 = Object.freeze([
  "TOWER_ASCENT",
  "STALACTITE_GALLERY",
  "SINKHOLE_CHASM",
  "WEB_CEILING_RUNWAY",
  "STEPPED_CATHEDRAL"
]);

const ENEMY_KINDS_005 = new Set(["cave_bat", "spider_hybrid", "gargoyle", "vampire_boss"]);

const VAULT_RELICS_005 = Object.freeze([
  { variant: 0, label: "BLOOD CHALICE 血杯",         score: 2000, w: 40, h: 44 },
  { variant: 1, label: "OBSIDIAN BAT CROWN 黑曜蝠冠", score: 2500, w: 46, h: 38 },
  { variant: 2, label: "ANCIENT GEODE CHEST 晶洞寶箱", score: 3000, w: 50, h: 40 }
]);

function createEnemyInstance005(kind, centerX, yPos, minX, maxX, transitions = 0, isBoss = false) {
  const atkMult = UBProcgen.getAttackMultiplier(transitions);

  if (isBoss || kind === "vampire_boss") {
    const w = 76, h = 96;
    const bossHp = 1150; // Fixed Boss HP constant
    return UBProcgen.createEnemyBase({
      kind: "vampire_boss",
      isBoss: true,
      isFlying: true,
      name: "CRIMSON VAMPIRE LORD 血紅吸血蝠王",
      x: Math.round(centerX - w * 0.5),
      y: Math.round(yPos - h),
      w,
      h,
      hp: bossHp,
      maxHp: bossHp,
      atk: Math.max(10, Math.round(14 * atkMult)),
      ringAtk: Math.max(9, Math.round(12 * atkMult)),
      scoreValue: 6500,
      state: "HOVER",
      stateTimer: 1.5,
      moveIndex: 0,
      swoopOriginX: centerX,
      swoopOriginY: yPos,
      swoopTargetX: 200,
      swoopTargetY: yPos,
      swoopProgress: 0,
      ringWaveCount: 0,
      ringCastTimer: 0,
      swarm60Done: false,
      swarm30Done: false,
      hitDealt: false,
      baseHoverY: yPos - h * 0.5,
      minX,
      maxX,
      patrolMinX: minX,
      patrolMaxX: maxX - w
    });
  }

  if (kind === "cave_bat") {
    const w = 36, h = 24;
    return UBProcgen.createEnemyBase({
      kind: "cave_bat",
      isBoss: false,
      isFlying: true,
      name: "CAVE BAT 洞穴蝙蝠",
      x: Math.round(centerX - w * 0.5),
      y: Math.round(yPos),
      w,
      h,
      hp: 45,
      maxHp: 45,
      atk: Math.max(4, Math.round(6 * atkMult)),
      scoreValue: 320,
      state: "ROOST",
      stateTimer: 0,
      roostX: Math.round(centerX),
      roostY: Math.round(yPos),
      swoopVx: 0,
      swoopVy: 0,
      swoopCooldown: 0,
      wingPhase: Math.random() * Math.PI * 2,
      minX,
      maxX,
      patrolMinX: minX,
      patrolMaxX: Math.max(minX, maxX - w)
    });
  }

  if (kind === "spider_hybrid") {
    const w = 44, h = 48;
    return UBProcgen.createEnemyBase({
      kind: "spider_hybrid",
      isBoss: false,
      isFlying: true, // Phase 1 clings inverted to ceiling; flips to false when shot down!
      phase: "CEILING",
      name: "SPIDER HYBRID 蛛人變異體",
      x: Math.round(centerX - w * 0.5),
      y: BOOK005_CFG.ceilingH,
      w,
      h,
      hp: 95,
      maxHp: 95,
      atk: Math.max(6, Math.round(8 * atkMult)),
      spearAtk: Math.max(9, Math.round(13 * atkMult)),
      scoreValue: 480,
      state: "PATROL",
      stateTimer: 0,
      shootCooldown: 1.4,
      attackCooldown: 0.7,
      attackAnimTimer: 0,
      struckThisSwing: false,
      floorY: BOOK005_CFG.worldH - BOOK005_CFG.floorH,
      minX,
      maxX,
      patrolMinX: minX,
      patrolMaxX: Math.max(minX, maxX - w)
    });
  }

  // Limestone Gargoyle (starts PETRIFIED on ledge/pillar)
  const w = 48, h = 66;
  return UBProcgen.createEnemyBase({
    kind: "gargoyle",
    isBoss: false,
    name: "LIMESTONE GARGOYLE 鐘乳石像鬼",
    x: Math.round(centerX - w * 0.5),
    y: Math.round(yPos - h),
    w,
    h,
    hp: 115,
    maxHp: 115,
    atk: Math.max(10, Math.round(14 * atkMult)),
    scoreValue: 520,
    petrified: true,
    state: "PETRIFIED",
    stateTimer: 0,
    lungeVx: 0,
    lungeVy: 0,
    attackCooldown: 1.0,
    floorY: yPos,
    minX,
    maxX,
    patrolMinX: minX,
    patrolMaxX: Math.max(minX, maxX - w)
  });
}

// Helper to scatter glowing crystals on top of ledges/pillars deterministically
function addCrystalsOnSurface005(crystals, rng, x, y, w, count) {
  const colors = ["purple", "cyan", "amber"];
  for (let i = 0; i < count; i++) {
    if (w < 60) break;
    const cx = Math.round(rng.range(x + 22, x + w - 22));
    crystals.push({
      x: cx,
      y,
      color: rng.pick(colors),
      variant: rng.int(0, 2),
      scale: rng.range(0.75, 1.15)
    });
  }
}

// Helper to add bottom foreground stalagmites (pure 3D depth decoration)
function populateFgSpikes005(fgSpikes, rng, innerL, innerR, bottomY) {
  const variants = ["spikeWide", "spikeMed", "spikeTall"];
  let x = innerL + rng.int(10, 48);
  while (x < innerR - 80) {
    const v = rng.pick(variants);
    const w = v === "spikeWide" ? rng.int(76, 118) : rng.int(44, 68);
    const h = v === "spikeTall" ? rng.int(58, 84) : rng.int(34, 56);
    fgSpikes.push({ x, y: bottomY - h + 16, w, h, variant: v });
    x += w + rng.int(58, 138);
  }
}

// Builds a modular cavern room using variable-width limestone platforms, pillars, ladders, overhangs & crystals.
function buildCavernLayout005(rng, archetype, opts = {}) {
  const W = BOOK005_CFG.worldW;
  const H = BOOK005_CFG.worldH;
  const wallW = BOOK005_CFG.wallW;
  const innerL = wallW;
  const innerR = W - wallW;
  const ceilY = opts.ceilingH ?? BOOK005_CFG.ceilingH;
  const floorY = H - BOOK005_CFG.floorH; // 682
  const { h: heroH } = UBProcgen.getHeroSize();

  const flipRoom = opts.forceNoFlip ? false : (rng() < 0.5);
  const mx = (x, w = 0) => flipRoom ? (W - x - w) : x;

  const solids = UBProcgen.createRoomBoundaries(W, H, {
    ceilingH: ceilY,
    wallW,
    markBoundary: true,
    floorH: BOOK005_CFG.floorH,
    floorExtras: { isBottomFloor: true, isCavernFloor: true, tileKind: "ledge" }
  });
  const oneWay = [];
  const ladders = [];
  const ceilingOverhangs = [];
  const fgSpikes = [];
  const crystals = [];
  const ledgeSpots = [];     // Candidate spots for Gargoyles & Pickups
  const roostSpots = [];     // Inside ceilingOverhangs for Cave Bats
  const spiderSpans = [];    // Open ceiling spans for inverted Spider-Hybrids

  let spawnX = innerL + 42;
  let spawnFloorY = floorY;
  let exitX = innerR - 64;
  let exitFloorY = floorY;
  let exitSide = "right";

  const addSolidLedge = (x, y, w, h, tileKind = "ledge") => {
    const seg = { x: Math.round(mx(x, w)), y: Math.round(y), w: Math.round(w), h: Math.round(h), tileKind };
    solids.push(seg);
    return seg;
  };
  const addPillar = (x, topY, w, bottomY, tileKind = "pillarBlock") => {
    const h = Math.max(24, bottomY - topY);
    const seg = { x: Math.round(mx(x, w)), y: Math.round(topY), w: Math.round(w), h: Math.round(h), isPillar: true, tileKind };
    solids.push(seg);
    return seg;
  };
  const addOneWayLedge = (x, y, w, tileKind = "island") => {
    const seg = { x: Math.round(mx(x, w)), y: Math.round(y), w: Math.round(w), h: 16, tileKind };
    oneWay.push(seg);
    ledgeSpots.push({ x: seg.x, y: seg.y, w: seg.w });
    return seg;
  };
  const addLadder = (x, topY, bottomY, tileKind = "ladderRope") => {
    const w = 34;
    ladders.push({
      x: Math.round(mx(x, w)),
      y: Math.round(topY),
      w,
      h: Math.round(bottomY - topY),
      tileKind
    });
  };
  const addOverhang = (x, w, h, variant = "overhangWide") => {
    const ov = { x: Math.round(mx(x, w)), y: ceilY - 6, w: Math.round(w), h: Math.round(h), variant };
    ceilingOverhangs.push(ov);
    roostSpots.push({ x: Math.round(ov.x + ov.w * 0.5), y: ceilY + Math.round(h * 0.34), minX: ov.x + 18, maxX: ov.x + ov.w - 18 });
    return ov;
  };

  if (archetype === "TOWER_ASCENT") {
    // Central vertical limestone tower with staggered side ledges & rope/rock ladders ascending to upper exit
    const towerX = 416, towerW = 152, towerTopY = 304;
    const p = addPillar(towerX, towerTopY, towerW, floorY, "pillarBlock");
    ledgeSpots.push({ x: p.x, y: p.y, w: p.w });
    addCrystalsOnSurface005(crystals, rng, p.x, p.y, p.w, 2);

    const l1 = addOneWayLedge(118, 560, 198, "ledge");
    const l2 = addOneWayLedge(190, 428, 178, "island");
    const r1 = addOneWayLedge(630, 526, 206, "ledge");
    const r2 = addSolidLedge(696, 326, 264, 42, "terrace");
    ledgeSpots.push({ x: r2.x, y: r2.y, w: r2.w });
    addCrystalsOnSurface005(crystals, rng, l1.x, l1.y, l1.w, 1);
    addCrystalsOnSurface005(crystals, rng, r1.x, r1.y, r1.w, 1);
    addCrystalsOnSurface005(crystals, rng, r2.x, r2.y, r2.w, 2);

    addLadder(276, 428, 560, "ladderRope");
    addLadder(590, 326, 526, "ladderRock");
    addLadder(475, 304, 682, "ladderRock");

    addOverhang(120, 190, 96, "overhangWide");
    addOverhang(440, 150, 88, "overhangSpire");
    addOverhang(720, 190, 92, "overhangWide");
    spiderSpans.push({ minX: 290, maxX: 430 });

    spawnX = mx(58, 34); spawnFloorY = floorY;
    exitX = mx(892, 42); exitFloorY = 326;
    exitSide = flipRoom ? "left" : "right";
  } else if (archetype === "STALACTITE_GALLERY") {
    // Floating mid-air limestone islands under wide ceiling overhangs hiding swooping bats
    const i1 = addOneWayLedge(110, 540, 156, "island");
    const i2 = addOneWayLedge(310, 424, 162, "island");
    const i3 = addOneWayLedge(520, 512, 164, "island");
    const i4 = addOneWayLedge(714, 386, 156, "island");
    const endL = addSolidLedge(798, 286, 162, 34, "ledge");
    ledgeSpots.push({ x: endL.x, y: endL.y, w: endL.w });

    addPillar(372, 440, 42, floorY, "pillarHourglass");
    addPillar(582, 528, 44, floorY, "pillarRound");
    addLadder(156, 540, floorY, "ladderRope");
    addLadder(770, 286, 386, "ladderRope");

    addOverhang(90,  220, 118, "overhangWide");
    addOverhang(350, 238, 124, "overhangWide");
    addOverhang(640, 210, 108, "overhangSpire");
    spiderSpans.push({ minX: 560, maxX: 650 });

    for (const s of [i1, i2, i3, i4]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 1);

    spawnX = mx(56, 34); spawnFloorY = floorY;
    exitX = mx(890, 42); exitFloorY = 286;
    exitSide = flipRoom ? "left" : "right";
  } else if (archetype === "SINKHOLE_CHASM") {
    // High left & right limestone cliffs dropping into a deep central crystal basin
    const cliffL = addSolidLedge(innerL, 356, 224, 38, "terrace");
    const cliffR = addSolidLedge(innerR - 224, 356, 224, 38, "terrace");
    ledgeSpots.push({ x: cliffL.x, y: cliffL.y, w: cliffL.w });
    ledgeSpots.push({ x: cliffR.x, y: cliffR.y, w: cliffR.w });
    addCrystalsOnSurface005(crystals, rng, cliffL.x, cliffL.y, cliffL.w, 2);
    addCrystalsOnSurface005(crystals, rng, cliffR.x, cliffR.y, cliffR.w, 2);

    addPillar(224, 356, 52, floorY, "pillarRound");
    addPillar(innerR - 276, 356, 52, floorY, "pillarRound");

    const midLow = addOneWayLedge(392, 540, 200, "island");
    const midHigh = addOneWayLedge(410, 396, 164, "island");
    addCrystalsOnSurface005(crystals, rng, midLow.x, midLow.y, midLow.w, 2);

    addLadder(276, 356, floorY, "ladderRock");
    addLadder(innerR - 310, 356, floorY, "ladderRock");

    addOverhang(250, 175, 98, "overhangSpire");
    addOverhang(556, 185, 102, "overhangWide");
    spiderSpans.push({ minX: 410, maxX: 560 });

    // Extra crystals on the deep basin floor
    addCrystalsOnSurface005(crystals, rng, 300, floorY, 380, 3);

    spawnX = mx(54, 34); spawnFloorY = 356;
    exitX = mx(innerR - 64, 42); exitFloorY = 356;
    exitSide = flipRoom ? "left" : "right";
  } else if (archetype === "WEB_CEILING_RUNWAY") {
    // Exposed upper ceiling runway designed for inverted Spider-Hybrids raining webs onto narrow ledges
    const b1 = addOneWayLedge(134, 544, 152, "ledge");
    const b2 = addOneWayLedge(330, 468, 138, "island");
    const b3 = addOneWayLedge(516, 514, 146, "island");
    const b4 = addOneWayLedge(700, 434, 154, "ledge");
    addPillar(468, 520, 46, floorY, "pillarHourglass");
    addLadder(190, 544, floorY, "ladderRope");
    addLadder(758, 434, floorY, "ladderRope");

    // Wide open ceiling runway for Spider-Hybrids, flanked by small overhangs
    addOverhang(innerL + 8, 128, 86, "overhangSpire");
    addOverhang(innerR - 136, 128, 86, "overhangSpire");
    spiderSpans.push({ minX: 185, maxX: 460 }, { minX: 500, maxX: 790 });

    for (const s of [b1, b2, b3, b4]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 1);

    spawnX = mx(54, 34); spawnFloorY = floorY;
    exitX = mx(innerR - 64, 42); exitFloorY = floorY;
    exitSide = flipRoom ? "left" : "right";
  } else {
    // STEPPED_CATHEDRAL: Asymmetric ascending terraces divided by tall LOS-blocking limestone pillars
    const t1 = addSolidLedge(innerL, 560, 210, 34, "terrace");
    const t2 = addSolidLedge(310, 444, 214, 34, "ledge");
    const t3 = addSolidLedge(618, 336, 342, 38, "terrace");
    ledgeSpots.push({ x: t1.x, y: t1.y, w: t1.w }, { x: t2.x, y: t2.y, w: t2.w }, { x: t3.x, y: t3.y, w: t3.w });

    // Tall vertical LOS-blocking cathedral pillars
    addPillar(262, 310, 46, floorY, "pillarBlock");
    addPillar(564, 232, 48, floorY, "pillarHourglass");

    addOneWayLedge(150, 444, 108, "island");
    addOneWayLedge(520, 356, 98, "island");

    addLadder(216, 444, 560, "ladderRock");
    addLadder(526, 336, 444, "ladderRope");
    addLadder(676, 336, floorY, "ladderRock");

    addOverhang(120, 180, 96, "overhangWide");
    addOverhang(420, 170, 92, "overhangSpire");
    addOverhang(740, 200, 102, "overhangWide");
    spiderSpans.push({ minX: 600, maxX: 740 });

    for (const s of [t1, t2, t3]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 2);

    spawnX = mx(52, 34); spawnFloorY = 560;
    exitX = mx(innerR - 64, 42); exitFloorY = 336;
    exitSide = flipRoom ? "left" : "right";
  }

  // Always add subtle bottom floor crystals & foreground stalagmites for rich 3D depth
  addCrystalsOnSurface005(crystals, rng, innerL + 60, floorY, innerR - innerL - 120, 3);
  populateFgSpikes005(fgSpikes, rng, innerL, innerR, floorY);

  return {
    stageId: "005",
    archetype,
    bgTemplate: rng.pick(CAVE_TEMPLATES_005),
    worldW: W,
    worldH: H,
    ceilingH: ceilY,
    solids,
    slopes: [],
    oneWay,
    ladders,
    ceilingOverhangs,
    fgSpikes,
    crystals,
    enemyWebs: [],
    sonicRings: [],
    pickups: [],
    enemies: [],
    _ledgeSpots: ledgeSpots,
    _roostSpots: roostSpots,
    _spiderSpans: spiderSpans,
    spawn: { x: Math.round(spawnX), y: Math.round(spawnFloorY - heroH) },
    exit: {
      x: Math.round(exitX),
      y: Math.round(exitFloorY - 68),
      w: 42,
      h: 68,
      dir: exitSide,
      side: exitSide,
      lockedUntilBossDead: false
    }
  };
}

function populateCavernEntities005(scr, rng, stageIndex = 0) {
  const spawnCx = scr.spawn.x + 17;
  const spawnFy = scr.spawn.y + 52;
  const exitCx = scr.exit.x + scr.exit.w * 0.5;
  const exitFy = scr.exit.y + scr.exit.h;
  const floorY = scr.worldH - BOOK005_CFG.floorH;

  // 1. Candidate pickup spots across ledges + cavern floor
  const pickupSpots = [];
  for (const l of (scr._ledgeSpots || [])) {
    if (l.w >= 90) pickupSpots.push({ x: Math.round(l.x + l.w * 0.5), y: l.y });
  }
  for (let cx = 110; cx <= scr.worldW - 110; cx += 112) {
    if (Math.abs(floorY - spawnFy) < 40 && Math.abs(cx - spawnCx) < 120) continue;
    if (Math.abs(floorY - exitFy) < 40 && Math.abs(cx - exitCx) < 90) continue;
    pickupSpots.push({ x: cx, y: floorY });
  }
  rng.shuffle(pickupSpots);

  const shardCount = Math.min(pickupSpots.length, rng.int(BOOK005_CFG.coinsPerFloor[0], BOOK005_CFG.coinsPerFloor[1]));
  for (let i = 0; i < shardCount; i++) {
    const sp = pickupSpots.pop();
    if (sp) scr.pickups.push(UBProcgen.createPickup("coin", sp.x - 16, sp.y - 30, 32, 30, { scoreValue: 280 }));
  }

  // Universal Rule: 2 Roast Chickens on every 10th floor (10, 20, 30, ...)
  if (stageIndex > 0 && stageIndex % BOOK005_CFG.chickenEveryNFloors === 0 && pickupSpots.length > 0) {
    const chosen = [];
    for (const cand of pickupSpots) {
      if (chosen.length >= 2) break;
      if (chosen.every(c => Math.hypot(c.x - cand.x, c.y - cand.y) >= 85)) chosen.push(cand);
    }
    while (chosen.length < 2 && pickupSpots.length > 0) chosen.push(pickupSpots[chosen.length % pickupSpots.length]);
    for (const sp of chosen) {
      scr.pickups.push(UBProcgen.createPickup("chicken", sp.x - 17, sp.y - 28, 34, 28));
    }
  }

  if (scr.roomType === "START") return;

  // 2. Cave Bats roosting inside ceilingOverhangs[]
  const roosts = rng.shuffle([...(scr._roostSpots || [])]);
  const batCount = Math.min(roosts.length, rng.int(1, stageIndex >= 3 ? 2 : 1));
  for (let i = 0; i < batCount; i++) {
    const r = roosts[i];
    if (Math.abs(r.x - spawnCx) < 95) continue;
    scr.enemies.push(createEnemyInstance005("cave_bat", r.x, r.y, r.minX, r.maxX, stageIndex, false));
  }

  // 3. Spider-Human Hybrids clinging inverted along open ceiling spans
  const spans = rng.shuffle([...(scr._spiderSpans || [])]);
  const spiderCount = Math.min(spans.length, scr.archetype === "WEB_CEILING_RUNWAY" ? 2 : 1);
  for (let i = 0; i < spiderCount; i++) {
    const sp = spans[i];
    const sx = Math.round((sp.minX + sp.maxX) * 0.5);
    scr.enemies.push(createEnemyInstance005("spider_hybrid", sx, BOOK005_CFG.ceilingH, sp.minX, sp.maxX, stageIndex, false));
  }

  // 4. Limestone Gargoyle(s) perched in PETRIFIED statue state on ledges/pillars
  const gargSpots = rng.shuffle((scr._ledgeSpots || []).filter(l => l.w >= 110 && !(Math.abs(l.y - spawnFy) < 40 && Math.abs(l.x + l.w * 0.5 - spawnCx) < 160)));
  const gargCount = Math.min(gargSpots.length, stageIndex >= 4 ? 2 : 1);
  for (let i = 0; i < gargCount; i++) {
    const g = gargSpots[i];
    const gx = Math.round(g.x + g.w * 0.5);
    scr.enemies.push(createEnemyInstance005("gargoyle", gx, g.y, g.x + 8, g.x + g.w - 8, stageIndex, false));
  }

  // Guarantee at least 2 active threats on every combat floor
  if (scr.enemies.length < 2) {
    scr.enemies.push(createEnemyInstance005("gargoyle", 620, floorY, 260, 880, stageIndex, false));
  }
}

// ============================================================================
// EXPORTED BOOK 05 GENERATORS
// ============================================================================

function generateStart005(runSeed) {
  const rng = UBProcgen.createRng((runSeed || 1) + 505, true);
  const scr = buildCavernLayout005(rng, "TOWER_ASCENT", { forceNoFlip: true });
  scr.id = "stage005_start";
  scr.roomType = "START";
  scr.pageLeft = "ENTRY";
  scr.pageRight = "CAVERN";
  populateCavernEntities005(scr, rng, 0);

  // Universal Rule: Start Room spawns shared Hat Alien
  scr.enemies.push(UBProcgen.createHatAlien(290, scr.worldH - BOOK005_CFG.floorH));
  scr._alienSpawned = true;
  return scr;
}

function generateFloor005(runSeed, stageIndex = 1) {
  const rng = UBProcgen.createRng((runSeed || 1) * 53 + stageIndex * 1499, true);
  const archetype = CAVE_ARCHETYPES_005[(stageIndex + rng.int(0, CAVE_ARCHETYPES_005.length - 1)) % CAVE_ARCHETYPES_005.length];
  const scr = buildCavernLayout005(rng, archetype, {});
  scr.id = `stage005_floor_${String(stageIndex).padStart(3, "0")}`;
  scr.roomType = "RANDOM";
  scr.pageLeft = stageIndex * 2 + 1;
  scr.pageRight = stageIndex * 2 + 2;
  populateCavernEntities005(scr, rng, stageIndex);
  return scr;
}

function generateBoss005(transitions = 10) {
  const W = BOOK005_CFG.worldW;
  const H = BOOK005_CFG.worldH;
  const wallW = BOOK005_CFG.wallW;
  const innerL = wallW;
  const innerR = W - wallW;
  const ceilY = 38;
  const floorY = H - BOOK005_CFG.floorH; // 682
  const { h: heroH } = UBProcgen.getHeroSize();

  const solids = UBProcgen.createRoomBoundaries(W, H, {
    ceilingH: ceilY,
    wallW,
    markBoundary: true,
    floorH: BOOK005_CFG.floorH,
    floorExtras: { isBottomFloor: true, isCavernFloor: true, tileKind: "ledge" }
  });

  // 3 staggered jump-through rock ledges (like Book 3 / Book 4) for dodging Sonic Echo Rings!
  const sideY = floorY - 140; // 542
  const midY = floorY - 224;  // 458
  const oneWay = [
    { x: innerL + 42,  y: sideY, w: 156, h: 16, tileKind: "island" },
    { x: innerR - 198, y: sideY, w: 156, h: 16, tileKind: "island" },
    { x: 404,          y: midY,  w: 176, h: 16, tileKind: "island" }
  ];

  // Foreground stalactite overhangs for Crimson Vampire Bat Lord ambush swoops & Swarm Call adds
  const ceilingOverhangs = [
    { x: innerL + 36,  y: ceilY - 6, w: 204, h: 112, variant: "overhangWide" },
    { x: 392,          y: ceilY - 6, w: 200, h: 108, variant: "overhangWide" },
    { x: innerR - 240, y: ceilY - 6, w: 204, h: 112, variant: "overhangWide" }
  ];

  const fgSpikes = [
    { x: innerL + 10,  y: floorY - 46, w: 96,  h: 58, variant: "spikeWide" },
    { x: innerR - 106, y: floorY - 48, w: 96,  h: 60, variant: "spikeWide" },
    { x: 256,          y: floorY - 34, w: 58,  h: 46, variant: "spikeMed" },
    { x: 670,          y: floorY - 36, w: 58,  h: 48, variant: "spikeMed" }
  ];

  const crystals = [
    { x: innerL + 72,  y: sideY,  color: "purple", variant: 0, scale: 0.95 },
    { x: innerR - 72,  y: sideY,  color: "cyan",   variant: 1, scale: 0.95 },
    { x: 492,          y: midY,   color: "amber",  variant: 2, scale: 1.05 },
    { x: 200,          y: floorY, color: "purple", variant: 0, scale: 1.1 },
    { x: 784,          y: floorY, color: "purple", variant: 0, scale: 1.1 }
  ];

  return {
    id: `stage005_boss_${transitions || 10}`,
    stageId: "005",
    roomType: "BOSS",
    bgTemplate: "cave3",
    worldW: W,
    worldH: H,
    ceilingH: ceilY,
    pageLeft: "CATHEDRAL",
    pageRight: "VAMPIRE LORD",
    solids,
    slopes: [],
    oneWay,
    ladders: [],
    ceilingOverhangs,
    fgSpikes,
    crystals,
    enemyWebs: [],
    sonicRings: [],
    // Universal Rule: 2 Roast Chickens in every Boss Chamber on left/right ledges
    pickups: [
      UBProcgen.createPickup("chicken", innerL + 102, sideY - 28, 34, 28),
      UBProcgen.createPickup("chicken", innerR - 136, sideY - 28, 34, 28)
    ],
    spawn: { x: innerL + 36, y: floorY - heroH },
    exit: {
      x: innerR - 54,
      y: floorY - 68,
      w: 42,
      h: 68,
      dir: "right",
      side: "right",
      lockedUntilBossDead: true
    },
    enemies: [
      createEnemyInstance005("vampire_boss", W * 0.64, floorY - 170, innerL + 44, innerR - 44, transitions, true)
    ]
  };
}

function generateVault005() {
  const rng = UBProcgen.createRng(BOOK005_CFG.vaultSeed, true);
  const scr = buildCavernLayout005(rng, "STEPPED_CATHEDRAL", { forceNoFlip: true });
  scr.id = "stage005_vault";
  scr.roomType = "TREASURE";
  scr.isFinal = true;
  scr.bgTemplate = "cave2";
  scr.pageLeft = "RECLAIMED";
  scr.pageRight = "VAULT";
  scr.enemies = [];
  scr.pickups = [];
  scr.exit.label = "VAULT";

  // Fixed non-random treasure relic placement (Blood Chalice, Obsidian Bat Crown, Ancient Geode Chest)
  const spots = [
    { x: 165, y: 560 },
    { x: 416, y: 444 },
    { x: 760, y: 336 }
  ];
  VAULT_RELICS_005.forEach((def, idx) => {
    const sp = spots[idx % spots.length];
    scr.pickups.push(UBProcgen.createTreasurePickup(def, sp.x, sp.y));
  });

  scr._treasureScattered = true;
  return scr;
}

if (globalThis.UBBookRuntimes?.get?.("005")) {
  Object.assign(globalThis.UBBookRuntimes.get("005"), {
    ownsEnemyKind: (kind) => ENEMY_KINDS_005.has(kind),
    createEnemyInstance: createEnemyInstance005,
    generators: {
      generateStart: generateStart005,
      generateFloor: generateFloor005,
      generateBoss: generateBoss005,
      generateVault: generateVault005
    }
  });
}
