// Stages/003/procgen003.js // Updated: 2026-12-06
"use strict";

// ============================================================================
// BOOK 003 TUNING SPECIFICATION (Edit values here to adjust stage balance)
// ============================================================================
const BOOK003_CFG = {
  stageId: "003",
  worldW: 984,
  worldH: 1120,
  wallW: 24,
  ceilingH: 28,
  floorH: 34,
  shelfH: 22,

  // Descending Maze Structure (5 drops = 5 elevated shelves + bottom floor)
  dropCount: 5,
  topShelfY: 148,
  narrowClearance: 82,     // Low ceiling height (hunter is 54px -> blocks high jumps)
  narrowTunnelsPerFloor: 2,
  minGapW: 88,
  maxGapW: 116,

  // Pickups (Regular floors have no monsters yet during landscape testing)
  coinsPerFloor: [4, 7],
  chickenEveryNFloors: 10,

  // Fixed Treasure Vault
  vaultSeed: 33333,
  vaultStageIndex: 1
};

function createRng003(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt003(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Carves 1 or 2 drop gaps out of a horizontal shelf `[innerLeft, innerRight]` while
 * avoiding alignment with the previous tier's primary drop so the player navigates a maze.
 */
function carveShelfSegments003(rng, tierIdx, shelfY, prevGapCenterX, isStartRoom) {
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = BOOK003_CFG.worldW - BOOK003_CFG.wallW;

  const patterns = tierIdx === 0
    ? ["FAR_RIGHT", "CENTER_RIGHT", "SPLIT_DOUBLE"]
    : ["FAR_LEFT", "FAR_RIGHT", "SPLIT_DOUBLE", "CENTER_SHIFT"];

  let chosenPattern = patterns[Math.floor(rng() * patterns.length)];
  if (isStartRoom && tierIdx === 0) chosenPattern = "FAR_RIGHT";

  const gapW = randInt003(rng, BOOK003_CFG.minGapW, BOOK003_CFG.maxGapW);
  let gaps = [];

  if (chosenPattern === "FAR_LEFT") {
    gaps.push({ x: innerLeft, w: gapW });
  } else if (chosenPattern === "FAR_RIGHT") {
    gaps.push({ x: innerRight - gapW, w: gapW });
  } else if (chosenPattern === "SPLIT_DOUBLE") {
    const subGapW = randInt003(rng, 84, 102);
    const leftGapX = tierIdx === 0
      ? randInt003(rng, 250, 340)
      : randInt003(rng, innerLeft + 56, 330);
    const rightGapX = randInt003(rng, 610, innerRight - subGapW - 56);
    gaps.push({ x: leftGapX, w: subGapW }, { x: rightGapX, w: subGapW });
  } else {
    const minX = tierIdx === 0 ? 270 : innerLeft + 120;
    const maxX = innerRight - gapW - 120;
    let gx = randInt003(rng, minX, maxX);
    if (Math.abs((gx + gapW * 0.5) - prevGapCenterX) < 150) {
      gx = prevGapCenterX < BOOK003_CFG.worldW * 0.5
        ? Math.min(maxX, gx + 220)
        : Math.max(minX, gx - 220);
    }
    gaps.push({ x: gx, w: gapW });
  }

  // Keep player spawn area (x: 24..215) solid on tier 0
  if (tierIdx === 0) {
    gaps = gaps.filter(g => g.x >= 220);
    if (gaps.length === 0) {
      gaps.push({ x: innerRight - gapW, w: gapW });
    }
  }

  gaps.sort((a, b) => a.x - b.x);

  const segments = [];
  let cursor = innerLeft;
  for (const g of gaps) {
    if (g.x - cursor >= 44) {
      segments.push({
        x: cursor,
        y: shelfY,
        w: g.x - cursor,
        h: BOOK003_CFG.shelfH,
        tier: tierIdx
      });
    }
    cursor = Math.max(cursor, g.x + g.w);
  }
  if (innerRight - cursor >= 44) {
    segments.push({
      x: cursor,
      y: shelfY,
      w: innerRight - cursor,
      h: BOOK003_CFG.shelfH,
      tier: tierIdx
    });
  }

  const primaryGap = gaps[Math.floor(rng() * gaps.length)];
  return {
    segments,
    gaps,
    primaryGapCenterX: primaryGap.x + primaryGap.w * 0.5
  };
}

// ============================================================================
// PASS 1: DESCENDING SANDSTONE MAZE GENERATION
// ============================================================================
function buildSandMaze003(rng, opts = {}) {
  const W = BOOK003_CFG.worldW;
  const H = BOOK003_CFG.worldH;
  const bottomFloorY = H - BOOK003_CFG.floorH;
  const dropCount = BOOK003_CFG.dropCount;

  const solids = [
    { x: 0, y: 0, w: W, h: BOOK003_CFG.ceilingH, isBoundary: true },
    { x: 0, y: 0, w: BOOK003_CFG.wallW, h: H, isBoundary: true },
    { x: W - BOOK003_CFG.wallW, y: 0, w: BOOK003_CFG.wallW, h: H, isBoundary: true },
    { x: 0, y: bottomFloorY, w: W, h: BOOK003_CFG.floorH, tier: dropCount, isBottomFloor: true }
  ];

  // Choose which of the 5 vertical spaces are narrow low-ceiling tunnels vs. big cavern drops
  const spaceIndices = [0, 1, 2, 3, 4];
  for (let i = spaceIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spaceIndices[i], spaceIndices[j]] = [spaceIndices[j], spaceIndices[i]];
  }
  const narrowSet = new Set(spaceIndices.slice(0, BOOK003_CFG.narrowTunnelsPerFloor));

  const totalVerticalSpan = bottomFloorY - BOOK003_CFG.topShelfY;
  const narrowStep = BOOK003_CFG.narrowClearance + BOOK003_CFG.shelfH;
  const openCount = dropCount - narrowSet.size;
  const remainingSpan = totalVerticalSpan - narrowSet.size * narrowStep;
  const baseOpenStep = Math.floor(remainingSpan / Math.max(1, openCount));

  const shelfYs = [BOOK003_CFG.topShelfY];
  const spaceClearances = [];
  let currentY = BOOK003_CFG.topShelfY;

  for (let s = 0; s < dropCount - 1; s++) {
    let step;
    if (narrowSet.has(s)) {
      step = narrowStep;
    } else {
      const jitter = randInt003(rng, -16, 16);
      step = Math.max(175, baseOpenStep + jitter);
    }
    spaceClearances.push(step - BOOK003_CFG.shelfH);
    currentY += step;
    shelfYs.push(currentY);
  }
  spaceClearances.push(bottomFloorY - (currentY + BOOK003_CFG.shelfH));

  // Build shelves and tag each shelf surface with its overhead ceiling clearance
  const tiers = [];
  let prevGapCenterX = 120;

  for (let t = 0; t < dropCount; t++) {
    const shelfY = shelfYs[t];
    const headroom = t === 0
      ? (shelfY - BOOK003_CFG.ceilingH)
      : spaceClearances[t - 1];
    const isNarrow = headroom <= 95;

    const carved = carveShelfSegments003(rng, t, shelfY, prevGapCenterX, Boolean(opts.isStartRoom));
    prevGapCenterX = carved.primaryGapCenterX;

    for (const seg of carved.segments) {
      seg.headroom = headroom;
      seg.isNarrow = isNarrow;
      solids.push(seg);
    }

    tiers.push({
      tier: t,
      y: shelfY,
      headroom,
      isNarrow,
      segments: carved.segments,
      gaps: carved.gaps
    });
  }

  // Bottom floor (tier 5) metadata + exit placed away from the final drop gap
  const bottomHeadroom = spaceClearances[dropCount - 1];
  const exitOnRight = prevGapCenterX < W * 0.5;
  const exitX = exitOnRight ? (W - BOOK003_CFG.wallW - 64) : (BOOK003_CFG.wallW + 20);

  tiers.push({
    tier: dropCount,
    y: bottomFloorY,
    headroom: bottomHeadroom,
    isNarrow: bottomHeadroom <= 95,
    segments: [{ x: BOOK003_CFG.wallW, y: bottomFloorY, w: W - BOOK003_CFG.wallW * 2, h: BOOK003_CFG.floorH }],
    gaps: []
  });

  // Subtle decorative human-made canyon props (visual only; non-blocking)
  const canyonProps = [];
  for (const tier of tiers) {
    for (const seg of tier.segments) {
      if (tier.isNarrow && seg.w >= 110) {
        canyonProps.push({
          kind: "timber_post",
          x: Math.round(seg.x + 18),
          y: seg.y - tier.headroom,
          h: tier.headroom
        });
        if (seg.w >= 260) {
          canyonProps.push({
            kind: "timber_post",
            x: Math.round(seg.x + seg.w - 30),
            y: seg.y - tier.headroom,
            h: tier.headroom
          });
        }
      } else if (!tier.isNarrow && seg.w >= 140 && rng() < 0.65) {
        canyonProps.push({
          kind: rng() < 0.5 ? "clay_pots" : "stone_pillar",
          x: Math.round(seg.x + seg.w * 0.5),
          y: seg.y,
          maxH: Math.min(96, tier.headroom - 24)
        });
      }
    }
  }

  return {
    stageId: BOOK003_CFG.stageId,
    bgTemplate: `bg00${randInt003(rng, 1, 4)}`,
    worldW: W,
    worldH: H,
    solids,
    oneWay: [],
    ladders: [],
    tiers,
    canyonProps,
    spawn: { x: 64, y: BOOK003_CFG.topShelfY - 54 },
    exit: {
      x: exitX,
      y: bottomFloorY - 64,
      w: 44,
      h: 64,
      dir: exitOnRight ? "right" : "left",
      lockedUntilBossDead: false
    }
  };
}

// ============================================================================
// PASS 2: VERIFIED SOLID-GROUND PICKUP & START-ALIEN PLACEMENT
// ============================================================================
function getWalkableShelfSpots003(scr, halfItemW = 18) {
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const spots = [];

  for (const tier of (scr.tiers || [])) {
    for (const seg of tier.segments) {
      for (let cx = seg.x + halfItemW + 14; cx <= seg.x + seg.w - halfItemW - 14; cx += 48) {
        if (tier.tier === 0 && cx < 175) continue;
        if (tier.tier === BOOK003_CFG.dropCount && Math.abs(cx - exitCx) < 68) continue;
        spots.push({
          x: Math.round(cx),
          y: tier.y,
          tier: tier.tier,
          isNarrow: tier.isNarrow
        });
      }
    }
  }
  return spots;
}

function populateLandscapePickups003(scr, rng, stageIndex = 0) {
  scr.pickups = [];
  scr.enemies = []; // Regular floors stay monster-free during landscape testing

  const spots = getWalkableShelfSpots003(scr, 18);
  const pool = [...spots];

  // Scatter coins on verified solid shelf segments
  const coinCount = Math.min(pool.length, randInt003(rng, BOOK003_CFG.coinsPerFloor[0], BOOK003_CFG.coinsPerFloor[1]));
  for (let i = 0; i < coinCount && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const sp = pool.splice(idx, 1)[0];
    scr.pickups.push({
      type: "coin",
      x: sp.x - 12,
      y: sp.y - 26,
      w: 24,
      h: 24,
      collected: false
    });
  }

  // Spawn a roast chicken every 10 floors (Floor 10, 20, 30, ...)
  if (stageIndex > 0 && stageIndex % BOOK003_CFG.chickenEveryNFloors === 0 && pool.length > 0) {
    const sp = pool[Math.floor(rng() * pool.length)];
    scr.pickups.push({
      type: "chicken",
      x: sp.x - 17,
      y: sp.y - 26,
      w: 34,
      h: 26,
      collected: false
    });
  }
}

// ============================================================================
// EXPORTED STAGE GENERATORS
// ============================================================================
function generateStart003(runSeed) {
  const rng = createRng003((runSeed || 1) + 303);
  const scr = buildSandMaze003(rng, { isStartRoom: true });
  scr.roomType = "START";
  populateLandscapePickups003(scr, rng, 0);

  // Spawn the usual Start-Room Hat Alien on the top shelf away from player spawn
  const topTier = scr.tiers && scr.tiers[0];
  const topSeg = topTier && topTier.segments.find(s => s.w >= 260) || topTier?.segments[0];
  if (topSeg) {
    const alienX = Math.max(topSeg.x + 260, Math.min(topSeg.x + topSeg.w - 84, 560));
    scr.enemies.push({
      kind: "alien",
      x: Math.round(alienX),
      y: topSeg.y - 54,
      w: 36,
      h: 54,
      vx: 0,
      vy: 0,
      hp: 6,
      maxHp: 6,
      facing: -1,
      alive: true,
      hurtTimer: 0,
      stunTimer: 0,
      shootTimer: 2.0,
      cannonWindingUp: false,
      windupTimer: 0,
      hasHat: true,
      patrolMinX: topSeg.x + 12,
      patrolMaxX: topSeg.x + topSeg.w - 48
    });
  }

  return scr;
}

function generateFloor003(runSeed, stageIndex = 1) {
  const rng = createRng003((runSeed || 1) * 37 + stageIndex * 1013);
  const scr = buildSandMaze003(rng, { isStartRoom: false });
  scr.roomType = "FLOOR";
  populateLandscapePickups003(scr, rng, stageIndex);
  return scr;
}

function generateBoss003(transitions = 10) {
  // Temporary boss chamber layout until Giant Sandworm boss is added
  const rng = createRng003(30303 + (transitions || 10));
  const scr = buildSandMaze003(rng, { isStartRoom: false });
  scr.roomType = "BOSS";
  scr.enemies = [];
  scr.pickups = [];
  scr.exit.lockedUntilBossDead = false;
  return scr;
}

function generateVault003() {
  const rng = createRng003(BOOK003_CFG.vaultSeed * 37 + BOOK003_CFG.vaultStageIndex * 1013);
  const scr = buildSandMaze003(rng, { isStartRoom: false });
  scr.roomType = "TREASURE";
  scr.isFinal = true;
  scr.enemies = [];
  scr.pickups = [];
  scr.exit.label = "VAULT";

  const spots = getWalkableShelfSpots003(scr, 25);
  const relics = typeof TREASURE_RELIC_DEFS !== "undefined" ? TREASURE_RELIC_DEFS : [
    { variant: 0, label: "GOLD COIN CHEST",     score: 1500, w: 50, h: 38 },
    { variant: 1, label: "ROYAL JEWEL BOX",     score: 2000, w: 46, h: 38 },
    { variant: 2, label: "CRYSTAL RELIC CHEST", score: 2500, w: 48, h: 38 }
  ];

  relics.forEach((def, idx) => {
    const sp = spots[Math.min(spots.length - 1, Math.floor(((idx + 0.5) * spots.length) / relics.length))];
    if (!sp) return;
    scr.pickups.push({
      type: "treasure",
      treasureVariant: def.variant,
      label: def.label,
      scoreValue: def.score,
      x: Math.round(sp.x - def.w * 0.5),
      y: Math.round(sp.y - def.h),
      w: def.w,
      h: def.h,
      collected: false
    });
  });

  scr._treasureScattered = true;
  return scr;
}
