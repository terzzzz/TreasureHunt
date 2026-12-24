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
  { variant: 0, label: "BLOOD CHALICE 血杯",         score: 2000, w: 46, h: 46 },
  { variant: 1, label: "CRYSTAL CAGE LANTERN 晶燈",   score: 2500, w: 44, h: 52 },
  { variant: 2, label: "AMETHYST BAT BROOCH 紫晶蝠章", score: 3000, w: 48, h: 44 }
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
  const addSpiderSpan = (minX, maxX) => {
    const spanW = Math.max(40, maxX - minX);
    const x0 = Math.round(mx(minX, spanW));
    spiderSpans.push({ minX: x0, maxX: x0 + Math.round(spanW) });
  };

  if (archetype === "TOWER_ASCENT") {
    // Central vertical limestone tower with staggered side ledges & UNOBSTRUCTED exterior ladders
    // Calibrated for Prosthesis hero (walkSpeed=130.2, safe jump rise<=78px, climb gap<=52px)
    const towerX = 416, towerW = 152, towerTopY = 364;
    const p = addPillar(towerX, towerTopY, towerW, floorY, "pillarBlock");
    ledgeSpots.push({ x: p.x, y: p.y, w: p.w });
    addCrystalsOnSurface005(crystals, rng, p.x, p.y, p.w, 2);

    const l1 = addOneWayLedge(118, 608, 198, "ledge");      // 74px rise from floorY=682
    const l2 = addOneWayLedge(190, 476, 196, "island");     // extends to x=386, flush to tower ladder!
    const r1 = addOneWayLedge(598, 536, 238, "ledge");      // overlaps right tower ladder cleanly
    const rBridge = addOneWayLedge(560, 444, 128, "island");// smooth bridge off tower to r1/r2
    const r2 = addSolidLedge(696, 364, 264, 42, "terrace");
    // Flush one-way landing lip extending left of r2 right over the exterior ladder
    addOneWayLedge(644, 364, 58, "island");
    ledgeSpots.push({ x: r2.x, y: r2.y, w: r2.w });
    addCrystalsOnSurface005(crystals, rng, l1.x, l1.y, l1.w, 1);
    addCrystalsOnSurface005(crystals, rng, r1.x, r1.y, r1.w, 1);
    addCrystalsOnSurface005(crystals, rng, r2.x, r2.y, r2.w, 2);

    // Unobstructed exterior rope/rock ladders (zero overlap with solid pillars!)
    addLadder(160, 608, 682, "ladderRope");
    addLadder(260, 476, 608, "ladderRope");
    addLadder(382, 364, 476, "ladderRock"); // Left exterior face of tower (382..416), flush with l2 & tower lip
    addLadder(568, 364, 682, "ladderRock"); // Right exterior face of tower (568..602), flush with tower & r1
    addLadder(654, 364, 536, "ladderRock"); // Exterior face below r2 lip (654..688 < 696)

    // Small flush top lip on left of tower so stepping off left ladder lands right on tower
    addOneWayLedge(382, 364, 40, "island");

    // Upper cavern tier near top ceiling (y=224) so players climb to top of notebook like Books 1–4
    const topMid = addOneWayLedge(360, 224, 256, "island");
    const topExit = addSolidLedge(688, 224, 272, 36, "terrace");
    addOneWayLedge(644, 224, 48, "island"); // Flush landing lip right above exterior ladder
    ledgeSpots.push({ x: topExit.x, y: topExit.y, w: topExit.w });
    addCrystalsOnSurface005(crystals, rng, topMid.x, topMid.y, topMid.w, 1);
    addCrystalsOnSurface005(crystals, rng, topExit.x, topExit.y, topExit.w, 2);
    addLadder(474, 224, 364, "ladderRope"); // Strictly above tower top (364)
    addLadder(654, 224, 364, "ladderRock"); // Strictly left of topExit (688) & r2 (696)!

    addOverhang(120, 190, 96, "overhangWide");
    addOverhang(440, 150, 88, "overhangSpire");
    addOverhang(720, 190, 92, "overhangWide");
    addSpiderSpan(300, 610);

    spawnX = mx(58, 34); spawnFloorY = floorY;
    exitX = mx(892, 42); exitFloorY = 224;
    exitSide = flipRoom ? "left" : "right";
  } else if (archetype === "STALACTITE_GALLERY") {
    // Floating mid-air limestone islands (<=70px rise, <=26px gap) under wide ceiling overhangs
    const i1 = addOneWayLedge(108, 612, 166, "island");
    const i2 = addOneWayLedge(294, 542, 174, "island");
    const i3 = addOneWayLedge(488, 472, 174, "island");
    const i4 = addOneWayLedge(682, 402, 128, "island");
    const endL = addSolidLedge(808, 356, 152, 34, "ledge");
    // Flush one-way landing lip extending left of endL directly over the ladder
    addOneWayLedge(760, 356, 52, "island");
    ledgeSpots.push({ x: endL.x, y: endL.y, w: endL.w });

    addLadder(156, 612, floorY, "ladderRope");
    addLadder(768, 356, 402, "ladderRope"); // 768..802, strictly left of endL (808)!

    // Upper floating islands reaching up to top ceiling (y=220)
    const i5 = addOneWayLedge(560, 290, 176, "island");
    const i6 = addOneWayLedge(336, 220, 200, "island");
    const topExit = addSolidLedge(innerL, 220, 240, 34, "terrace");
    addOneWayLedge(240, 220, 100, "island"); // Flush bridge lip to i6
    ledgeSpots.push({ x: topExit.x, y: topExit.y, w: topExit.w });
    addLadder(690, 290, 402, "ladderRope");
    addLadder(480, 220, 290, "ladderRope");
    addCrystalsOnSurface005(crystals, rng, i5.x, i5.y, i5.w, 1);
    addCrystalsOnSurface005(crystals, rng, i6.x, i6.y, i6.w, 1);
    addCrystalsOnSurface005(crystals, rng, topExit.x, topExit.y, topExit.w, 2);

    addOverhang(90,  220, 118, "overhangWide");
    addOverhang(350, 238, 124, "overhangWide");
    addOverhang(640, 210, 108, "overhangSpire");
    addSpiderSpan(340, 620);

    for (const s of [i1, i2, i3, i4]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 1);

    spawnX = mx(56, 34); spawnFloorY = floorY;
    exitX = mx(innerL + 22, 42); exitFloorY = 220;
    exitSide = flipRoom ? "right" : "left";
  } else if (archetype === "SINKHOLE_CHASM") {
    // High left & right limestone cliffs dropping into a deep central crystal basin
    const cliffL = addSolidLedge(innerL, 368, 224, 38, "terrace");
    const cliffR = addSolidLedge(innerR - 224, 368, 224, 38, "terrace");
    ledgeSpots.push({ x: cliffL.x, y: cliffL.y, w: cliffL.w });
    ledgeSpots.push({ x: cliffR.x, y: cliffR.y, w: cliffR.w });
    addCrystalsOnSurface005(crystals, rng, cliffL.x, cliffL.y, cliffL.w, 2);
    addCrystalsOnSurface005(crystals, rng, cliffR.x, cliffR.y, cliffR.w, 2);

    // Supporting pillars tucked flush UNDER the cliffs (not blocking the cliff-edge ladders!)
    addPillar(196, 406, 52, floorY, "pillarRound");
    addPillar(innerR - 224, 406, 52, floorY, "pillarRound");

    const midLow  = addOneWayLedge(392, 608, 200, "island");
    const midMid  = addOneWayLedge(402, 536, 180, "island");
    const midHigh = addOneWayLedge(412, 464, 160, "island");
    addCrystalsOnSurface005(crystals, rng, midLow.x, midLow.y, midLow.w, 2);
    addCrystalsOnSurface005(crystals, rng, midHigh.x, midHigh.y, midHigh.w, 1);

    // Exterior rock ladders flush against cliff edges (248..282 and 702..736) with one-way top lips
    addOneWayLedge(244, 368, 44, "island");
    addOneWayLedge(696, 368, 44, "island");
    addLadder(248, 368, floorY, "ladderRock");
    addLadder(702, 368, floorY, "ladderRock");

    // High central ceiling bridge so players can climb up and fight ceiling spiders face-to-face
    const highBridge = addOneWayLedge(392, 236, 200, "island");
    addCrystalsOnSurface005(crystals, rng, highBridge.x, highBridge.y, highBridge.w, 2);
    addLadder(475, 236, 464, "ladderRope");

    addOverhang(250, 175, 98, "overhangSpire");
    addOverhang(556, 185, 102, "overhangWide");
    addSpiderSpan(380, 600);

    // Extra crystals on the deep basin floor
    addCrystalsOnSurface005(crystals, rng, 316, floorY, 350, 3);

    spawnX = mx(54, 34); spawnFloorY = 368;
    exitX = mx(innerR - 64, 42); exitFloorY = 368;
    exitSide = flipRoom ? "left" : "right";
  } else if (archetype === "WEB_CEILING_RUNWAY") {
    // Exposed upper ceiling runway designed for inverted Spider-Hybrids raining webs onto ledges
    const b1 = addOneWayLedge(134, 608, 152, "ledge");
    const b2 = addOneWayLedge(322, 536, 142, "island");
    const b3 = addOneWayLedge(502, 540, 148, "island");
    const b4 = addOneWayLedge(686, 468, 156, "ledge");
    addLadder(190, 608, floorY, "ladderRope");
    addLadder(558, 540, floorY, "ladderRope");
    addLadder(746, 468, floorY, "ladderRope");

    // Mid-high ledges + continuous upper catwalk right under the ceiling runway (y=224)
    const m1 = addOneWayLedge(196, 348, 184, "island");
    const m2 = addOneWayLedge(588, 348, 196, "island");
    const u1 = addOneWayLedge(220, 224, 236, "ledge");
    const uBridge = addOneWayLedge(452, 224, 72, "island");
    const u2 = addOneWayLedge(520, 224, 248, "ledge");
    const uExit = addSolidLedge(768, 224, innerR - 768, 34, "terrace");
    ledgeSpots.push({ x: uExit.x, y: uExit.y, w: uExit.w });
    addLadder(244, 224, 608, "ladderRope");
    addLadder(718, 224, 468, "ladderRope"); // Strictly left of uExit (768)!
    for (const s of [m1, m2, u1, uBridge, u2, uExit]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 1);

    // Wide open ceiling runway for Spider-Hybrids, flanked by small overhangs
    addOverhang(innerL + 8, 128, 86, "overhangSpire");
    addOverhang(innerR - 136, 128, 86, "overhangSpire");
    addSpiderSpan(210, 470);
    addSpiderSpan(500, 760);

    for (const s of [b1, b2, b3, b4]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 1);

    spawnX = mx(54, 34); spawnFloorY = floorY;
    exitX = mx(innerR - 64, 42); exitFloorY = 224;
    exitSide = flipRoom ? "left" : "right";
  } else {
    // STEPPED_CATHEDRAL: Asymmetric ascending terraces divided by tall LOS-blocking pillars
    // Every pillar has unobstructed exterior rock ladders so Prosthesis traverses effortlessly
    addOneWayLedge(110, 618, 120, "island"); // Floor recovery step up to t1 (682 -> 618 -> 560)
    const t1 = addSolidLedge(innerL, 560, 200, 34, "terrace");
    const t2 = addSolidLedge(310, 476, 214, 34, "ledge");
    const t3 = addSolidLedge(650, 376, 310, 38, "terrace"); // Starts at x=650 so ladder 614..648 is 100% clear!
    addOneWayLedge(606, 376, 48, "island"); // Flush landing lip right above exterior right ladder
    ledgeSpots.push({ x: t1.x, y: t1.y, w: t1.w }, { x: t2.x, y: t2.y, w: t2.w }, { x: t3.x, y: t3.y, w: t3.w });

    // Tall vertical LOS-blocking cathedral pillars
    addPillar(262, 388, 46, floorY, "pillarBlock");
    addPillar(564, 348, 48, floorY, "pillarHourglass");

    // Exterior rock ladders flanking both pillars (ZERO overlap with solids!)
    addLadder(226, 388, 560, "ladderRock"); // Left of pillar1 (226..260 < 262)
    addLadder(310, 388, 476, "ladderRock"); // Right of pillar1 (310..344 > 308)
    addLadder(528, 348, 476, "ladderRope"); // Left of pillar2 (528..562 < 564)
    addLadder(614, 348, 682, "ladderRock"); // Right of pillar2 (614..648 < 650 and > 612!)

    // Flush one-way top caps on pillar1 and t1 lip so stepping off ladders is effortless
    addOneWayLedge(222, 560, 42, "island");
    addOneWayLedge(226, 388, 42, "island");
    addOneWayLedge(526, 348, 44, "island");
    addOneWayLedge(522, 476, 42, "island");

    // Upper cathedral balcony near top ceiling (y=236)
    const t4 = addOneWayLedge(340, 236, 370, "terrace");
    addCrystalsOnSurface005(crystals, rng, t4.x, t4.y, t4.w, 2);
    addLadder(570, 236, 348, "ladderRock"); // Strictly above pillar2 top (348)
    addLadder(668, 236, 376, "ladderRope"); // From t3 (376) up to t4 (236)

    addOverhang(120, 180, 96, "overhangWide");
    addOverhang(420, 170, 92, "overhangSpire");
    addOverhang(740, 200, 102, "overhangWide");
    addSpiderSpan(360, 660);

    for (const s of [t1, t2, t3]) addCrystalsOnSurface005(crystals, rng, s.x, s.y, s.w, 2);

    spawnX = mx(52, 34); spawnFloorY = 560;
    exitX = mx(innerR - 64, 42); exitFloorY = 376;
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

  // 2. Cave Bats: spawn 1 roosting under overhang + 1-2 visible mid-air patrol swarms
  const roosts = rng.shuffle([...(scr._roostSpots || [])]);
  for (let i = 0; i < Math.min(roosts.length, 1); i++) {
    const r = roosts[i];
    if (Math.abs(r.x - spawnCx) < 95) continue;
    scr.enemies.push(createEnemyInstance005("cave_bat", r.x, r.y, r.minX, r.maxX, stageIndex, false));
  }
  const midBatCount = stageIndex >= 3 ? 2 : 1;
  for (let i = 0; i < midBatCount; i++) {
    const bx = Math.round(rng.range(260, scr.worldW - 180));
    const by = Math.round(rng.range(340, 540));
    const bat = createEnemyInstance005("cave_bat", bx, by, Math.max(80, bx - 160), Math.min(scr.worldW - 100, bx + 160), stageIndex, false);
    bat.startsAirborne = true;
    bat.state = "HOVER_PATROL";
    scr.enemies.push(bat);
  }

  // 3. Spider-Human Hybrids: ALWAYS place 1 visible on a walkable ledge/floor in GROUND phase
  //    (so players immediately see spider_man.jpeg + spider_man_web.png + 0.4s web trap!)
  const walkableSpiders = rng.shuffle((scr._ledgeSpots || []).filter(l => l.w >= 110 && !(Math.abs(l.y - spawnFy) < 40 && Math.abs(l.x + l.w * 0.5 - spawnCx) < 150)));
  if (walkableSpiders.length > 0) {
    const g = walkableSpiders[0];
    const gx = Math.round(g.x + g.w * 0.5);
    const spGround = createEnemyInstance005("spider_hybrid", gx, g.y - 48, Math.max(40, g.x + 8), Math.min(scr.worldW - 80, g.x + g.w - 8), stageIndex, false);
    spGround.phase = "GROUND";
    spGround.isFlying = false;
    spGround.floorY = g.y;
    spGround.y = g.y - spGround.h;
    scr.enemies.push(spGround);
  } else {
    const gx = spawnCx < scr.worldW * 0.5 ? 640 : 320;
    const spGround = createEnemyInstance005("spider_hybrid", gx, floorY - 48, 80, scr.worldW - 120, stageIndex, false);
    spGround.phase = "GROUND";
    spGround.isFlying = false;
    spGround.floorY = floorY;
    spGround.y = floorY - spGround.h;
    scr.enemies.push(spGround);
  }

  // Plus 1 inverted ceiling Spider-Hybrid when room has a ceiling span
  const spans = rng.shuffle([...(scr._spiderSpans || [])]);
  if (spans.length > 0 && (scr.archetype === "WEB_CEILING_RUNWAY" || stageIndex >= 2)) {
    const sp = spans[0];
    const sx = Math.round((sp.minX + sp.maxX) * 0.5);
    scr.enemies.push(createEnemyInstance005("spider_hybrid", sx, BOOK005_CFG.ceilingH, sp.minX, sp.maxX, stageIndex, false));
  }

  // 4. Limestone Gargoyle: only spawn once optional gargoyle art sheet is enabled (no polygon-only mobs!)
  if (typeof STAGE005_LOAD_OPTIONAL_ART !== "undefined" && STAGE005_LOAD_OPTIONAL_ART) {
    const gargSpots = rng.shuffle((scr._ledgeSpots || []).filter(l => l.w >= 110 && !(Math.abs(l.y - spawnFy) < 40 && Math.abs(l.x + l.w * 0.5 - spawnCx) < 160)));
    const gargCount = Math.min(gargSpots.length, stageIndex >= 4 ? 2 : 1);
    for (let i = 0; i < gargCount; i++) {
      const g = gargSpots[i];
      const gx = Math.round(g.x + g.w * 0.5);
      scr.enemies.push(createEnemyInstance005("gargoyle", gx, g.y, g.x + 8, g.x + g.w - 8, stageIndex, false));
    }
  }

  // Guarantee at least 2 real-sprite active threats on every combat floor
  if (scr.enemies.length < 2) {
    const bat = createEnemyInstance005("cave_bat", 600, 440, 320, 860, stageIndex, false);
    bat.startsAirborne = true;
    bat.state = "HOVER_PATROL";
    scr.enemies.push(bat);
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

  // Staggered jump-through rock ledges calibrated for Prosthesis hero (<=72px rise, <=36px climb gap!)
  const stepY = floorY - 72;  // 610
  const sideY = floorY - 144; // 538
  const midY  = floorY - 216; // 466
  const oneWay = [
    { x: innerL + 26,  y: stepY, w: 146, h: 16, tileKind: "island" },
    { x: innerR - 172, y: stepY, w: 146, h: 16, tileKind: "island" },
    { x: 156,          y: sideY, w: 204, h: 16, tileKind: "island" },
    { x: 624,          y: sideY, w: 204, h: 16, tileKind: "island" },
    { x: 396,          y: midY,  w: 192, h: 16, tileKind: "island" }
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
      UBProcgen.createPickup("chicken", 240, sideY - 28, 34, 28),
      UBProcgen.createPickup("chicken", 710, sideY - 28, 34, 28)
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

  // Accessible relic spots on t1 (spawn), t2 (middle ledge), and t3 (exit terrace)
  const spots = [
    { x: 150, y: 560 }, // treasure001.webp — Blood Chalice (t1: x 24..224)
    { x: 425, y: 476 }, // treasure002.webp — Crystal Cage Lantern (t2: x 310..524)
    { x: 790, y: 376 }  // treasure003.webp — Amethyst Bat Brooch (t3: x 650..960)
  ];
  VAULT_RELICS_005.forEach((def, idx) => {
    const sp = spots[idx % spots.length];
    scr.pickups.push(UBProcgen.createTreasurePickup(def, sp.x, sp.y));
  });

  scr._treasureScattered = true;
  return scr;
}

// ============================================================================
// PROSTHESIS-HERO PASSABILITY VERIFIER (Slowest Hero: walkSpeed = 130.2 px/s)
// jumpVel = -505, GRAVITY = 1380 -> max jump = 92.4px (safe rise = 78px)
// ============================================================================

const PROSTHESIS_PASS_CFG_005 = Object.freeze({
  safeJumpH: 78,
  safeFlatGap: 80,
  safeClimbGap: 52,
  stepX: 12
});

function isRoomPassable005(room, opts = {}) {
  if (!room || !room.spawn || !room.exit) return { ok: false, reason: "missing spawn/exit" };

  const { w: heroW, h: heroH } = typeof UBProcgen !== "undefined" ? UBProcgen.getHeroSize() : { w: 34, h: 52 };
  const maxJumpH = opts.safeJumpH ?? PROSTHESIS_PASS_CFG_005.safeJumpH;
  const maxFlatGap = opts.safeFlatGap ?? PROSTHESIS_PASS_CFG_005.safeFlatGap;
  const maxClimbGap = opts.safeClimbGap ?? PROSTHESIS_PASS_CFG_005.safeClimbGap;
  const stepX = PROSTHESIS_PASS_CFG_005.stepX;

  const isLadderObstructed = (lad) => {
    const lx = lad.x + lad.w * 0.5;
    for (const s of (room.solids || [])) {
      if (s.isBoundary) continue;
      // If a solid pillar overlaps the interior vertical shaft of the ladder, it cannot be climbed!
      if (lx >= s.x + 2 && lx <= s.x + s.w - 2) {
        const overlapTop = Math.max(lad.y + 4, s.y);
        const overlapBot = Math.min(lad.y + lad.h - 4, s.y + s.h);
        if (overlapBot - overlapTop > 20) return true;
      }
    }
    return false;
  };

  const validLadders = (room.ladders || []).filter(l => !isLadderObstructed(l));

  // Build walkable horizontal surface segments
  const surfaces = [];
  for (const s of (room.solids || [])) {
    if (s.isBoundary && !s.isBottomFloor) continue;
    if (s.w >= 28 && s.y > 40 && s.y < room.worldH) {
      surfaces.push({ x1: s.x, x2: s.x + s.w, y: s.y, kind: "solid" });
    }
  }
  for (const p of (room.oneWay || [])) {
    if (p.w >= 24 && p.y > 40 && p.y < room.worldH) {
      surfaces.push({ x1: p.x, x2: p.x + p.w, y: p.y, kind: "oneWay" });
    }
  }

  // Discretize walkable nodes (x, y) not blocked by a solid wall at body height
  const nodes = [];
  const isBlockedStanding = (x, floorY) => {
    const l = x - heroW * 0.35;
    const r = x + heroW * 0.35;
    for (const s of (room.solids || [])) {
      if (s.isBottomFloor) continue;
      if (r <= s.x + 2 || l >= s.x + s.w - 2) continue;
      // Solid body overlaps hero torso (floorY - heroH + 6 .. floorY - 6)
      if (s.y < floorY - 6 && s.y + s.h > floorY - heroH + 6) return true;
    }
    return false;
  };

  for (let si = 0; si < surfaces.length; si++) {
    const sf = surfaces[si];
    for (let x = sf.x1 + 10; x <= sf.x2 - 10; x += stepX) {
      if (!isBlockedStanding(x, sf.y)) nodes.push({ x, y: sf.y, si });
    }
    const rx = sf.x2 - 10;
    if (rx >= sf.x1 + 10 && !isBlockedStanding(rx, sf.y)) nodes.push({ x: rx, y: sf.y, si });
  }

  if (nodes.length === 0) return { ok: false, reason: "no walkable nodes" };

  // Find closest node to a world target point (centerX, footY)
  const findNearest = (tx, ty) => {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.hypot(nodes[i].x - tx, (nodes[i].y - ty) * 2.5);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  const spawnIdx = findNearest(room.spawn.x + heroW * 0.5, room.spawn.y + heroH);
  const visited = new Uint8Array(nodes.length);
  const q = [spawnIdx];
  visited[spawnIdx] = 1;

  while (q.length > 0) {
    const cur = q.shift();
    const a = nodes[cur];

    for (let ni = 0; ni < nodes.length; ni++) {
      if (visited[ni]) continue;
      const b = nodes[ni];
      const dx = Math.abs(b.x - a.x);
      const dyUp = a.y - b.y;   // > 0 means b is higher
      const dyDown = b.y - a.y; // > 0 means b is lower

      let canMove = false;
      // 1. Walk along same surface
      if (a.si === b.si && dx <= stepX + 2 && Math.abs(b.y - a.y) <= 2) {
        canMove = true;
      }
      // 2. Climb or descend an unobstructed ladder connecting a and b
      if (!canMove && dx <= 38) {
        for (const lad of validLadders) {
          const lx = lad.x + lad.w * 0.5;
          if (Math.abs(a.x - lx) <= 28 && Math.abs(b.x - lx) <= 28) {
            const aOn = a.y >= lad.y - 14 && a.y <= lad.y + lad.h + 14;
            const bOn = b.y >= lad.y - 14 && b.y <= lad.y + lad.h + 14;
            if (aOn && bOn) { canMove = true; break; }
          }
        }
      }
      // 3. Prosthesis jump (upward or flat)
      if (!canMove && dyUp >= -8 && dyUp <= maxJumpH) {
        const allowGap = dyUp > 12 ? maxClimbGap : maxFlatGap;
        if (dx <= allowGap) canMove = true;
      }
      // 4. Safe drop downward onto lower ledge/floor
      if (!canMove && dyDown > 0 && dyDown <= 260 && dx <= maxFlatGap + 18) {
        canMove = true;
      }

      if (canMove) {
        visited[ni] = 1;
        q.push(ni);
      }
    }
  }

  const exitIdx = findNearest(room.exit.x + room.exit.w * 0.5, room.exit.y + room.exit.h);
  if (exitIdx < 0 || !visited[exitIdx]) {
    return { ok: false, reason: `exit unreachable (${room.archetype || room.roomType})` };
  }

  // Also ensure Boss chickens and Vault treasures are reachable by Prosthesis hero
  for (const p of (room.pickups || [])) {
    if (room.roomType === "BOSS" && p.type === "chicken") {
      const pi = findNearest(p.x + p.w * 0.5, p.y + p.h);
      if (pi < 0 || !visited[pi]) return { ok: false, reason: `boss chicken unreachable at (${p.x},${p.y})` };
    }
    if (room.roomType === "TREASURE" && p.type === "treasure") {
      const pi = findNearest(p.x + p.w * 0.5, p.y + p.h);
      if (pi < 0 || !visited[pi]) return { ok: false, reason: `vault relic unreachable at (${p.x},${p.y})` };
    }
  }

  return { ok: true };
}

if (globalThis.UBBookRuntimes?.get?.("005")) {
  Object.assign(globalThis.UBBookRuntimes.get("005"), {
    ownsEnemyKind: (kind) => ENEMY_KINDS_005.has(kind),
    createEnemyInstance: createEnemyInstance005,
    isRoomPassable: (room) => isRoomPassable005(room).ok,
    generators: {
      generateStart: generateStart005,
      generateFloor: generateFloor005,
      generateBoss: generateBoss005,
      generateVault: generateVault005
    }
  });
}
