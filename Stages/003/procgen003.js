// Stages/003/procgen003.js // Updated: 2026-12-06 (Exposed Landing Decks Beneath Every Drop)
"use strict";

// ============================================================================
// BOOK 003 TUNING SPECIFICATION (Edit values here to adjust stage balance)
// ============================================================================
const BOOK003_CFG = {
  stageId: "003",
  worldW: 984,
  worldH: 1120,
  wallW: 177,              // Leaves a 630px-wide shaft (exact 9:16 match for 1120px height)
  ceilingH: 28,
  floorH: 34,
  shelfH: 22,

  // Descending Maze Structure (5 drops = 5 elevated shelves + bottom floor)
  dropCount: 5,
  topShelfY: 148,
  narrowClearance: 82,     // Low ceiling height (hunter is 54px -> blocks high jumps)
  narrowTunnelsPerFloor: 2,
  minGapW: 82,
  maxGapW: 104,
  landingCatchMargin: 28,  // Solid exposed bridge margin on both sides beneath every upper drop

  // Pickups (Regular floors stay monster-free during landscape testing)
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
 * Returns all valid gap start X coordinates for `gapW` inside `[innerLeft, innerRight]`
 * so every drop from `upperGaps` lands onto an exposed solid wooden bridge section
 * beneath it (with at least `catchMargin` px of solid overhang on each side) and no
 * tiny (< 52px) orphan slivers remain against the shaft walls.
 */
function findValidGapStarts003(innerLeft, innerRight, gapW, upperGaps, tierIdx, catchMargin) {
  const protectedZones = [];

  // Keep player spawn runway solid on tier 0
  if (tierIdx === 0) {
    protectedZones.push({ start: innerLeft, end: innerLeft + 175 });
  }

  // Every upper gap requires an exposed solid landing deck directly beneath it
  for (const ug of (upperGaps || [])) {
    protectedZones.push({
      start: Math.max(innerLeft, ug.x - catchMargin),
      end: Math.min(innerRight, ug.x + ug.w + catchMargin)
    });
  }

  const minSideShelf = 52;
  const candidates = [];

  for (let gx = innerLeft; gx <= innerRight - gapW; gx += 4) {
    const leftShelfW = gx - innerLeft;
    const rightShelfW = innerRight - (gx + gapW);

    if (leftShelfW > 0 && leftShelfW < minSideShelf) continue;
    if (rightShelfW > 0 && rightShelfW < minSideShelf) continue;

    let overlapsLanding = false;
    for (const pz of protectedZones) {
      if (gx < pz.end && (gx + gapW) > pz.start) {
        overlapsLanding = true;
        break;
      }
    }
    if (!overlapsLanding) {
      candidates.push(gx);
    }
  }

  return candidates;
}

/**
 * Carves 1 or 2 drop gaps out of a horizontal shelf `[innerLeft, innerRight]` while
 * ensuring every upper drop lands onto an exposed solid platform section beneath it.
 */
function carveShelfSegments003(rng, tierIdx, shelfY, upperGaps, isStartRoom) {
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = BOOK003_CFG.worldW - BOOK003_CFG.wallW;
  const shaftMidX = (innerLeft + innerRight) * 0.5;

  const patterns = tierIdx === 0
    ? ["FAR_RIGHT", "CENTER_RIGHT", "SPLIT_DOUBLE"]
    : ["FAR_LEFT", "FAR_RIGHT", "SPLIT_DOUBLE", "CENTER_SHIFT"];

  let chosenPattern = patterns[Math.floor(rng() * patterns.length)];
  if (isStartRoom && tierIdx === 0) chosenPattern = "FAR_RIGHT";

  let gapW = randInt003(rng, BOOK003_CFG.minGapW, BOOK003_CFG.maxGapW);
  let candidates = findValidGapStarts003(
    innerLeft,
    innerRight,
    gapW,
    upperGaps,
    tierIdx,
    BOOK003_CFG.landingCatchMargin
  );

  // Relax gap width or catch margin slightly only if two upper gaps tightly constrain the span
  if (candidates.length === 0) {
    gapW = BOOK003_CFG.minGapW;
    candidates = findValidGapStarts003(innerLeft, innerRight, gapW, upperGaps, tierIdx, 20);
  }
  if (candidates.length === 0) {
    candidates = findValidGapStarts003(innerLeft, innerRight, gapW, upperGaps, tierIdx, 12);
  }

  const pickClosestTo = (targetX, pool) => {
    let best = pool[0];
    let bestDist = Math.abs(best - targetX);
    for (const x of pool) {
      const d = Math.abs(x - targetX) + rng() * 18;
      if (d < bestDist) {
        bestDist = d;
        best = x;
      }
    }
    return best;
  };

  let gaps = [];
  if (candidates.length > 0) {
    if (chosenPattern === "FAR_LEFT") {
      gaps.push({ x: pickClosestTo(innerLeft, candidates), w: gapW });
    } else if (chosenPattern === "FAR_RIGHT") {
      gaps.push({ x: pickClosestTo(innerRight - gapW, candidates), w: gapW });
    } else if (chosenPattern === "SPLIT_DOUBLE") {
      const subGapW = randInt003(rng, 82, 92);
      const splitCandidates = findValidGapStarts003(
        innerLeft,
        innerRight,
        subGapW,
        upperGaps,
        tierIdx,
        BOOK003_CFG.landingCatchMargin
      );
      const pool = splitCandidates.length > 0 ? splitCandidates : candidates;
      const wUsed = splitCandidates.length > 0 ? subGapW : gapW;

      const leftTarget = tierIdx === 0
        ? randInt003(rng, innerLeft + 180, innerLeft + 235)
        : randInt003(rng, innerLeft + 48, innerLeft + 165);
      const rightTarget = randInt003(rng, innerRight - wUsed - 165, innerRight - wUsed - 48);

      const gx1 = pickClosestTo(leftTarget, pool);
      const secondPool = pool.filter(x => Math.abs(x - gx1) >= wUsed + 68);
      if (secondPool.length > 0) {
        const gx2 = pickClosestTo(rightTarget, secondPool);
        gaps.push({ x: gx1, w: wUsed }, { x: gx2, w: wUsed });
      } else {
        gaps.push({ x: gx1, w: wUsed });
      }
    } else {
      const upperAvgX = (upperGaps && upperGaps.length > 0)
        ? upperGaps.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / upperGaps.length
        : innerLeft + 90;
      const minX = tierIdx === 0 ? innerLeft + 185 : innerLeft + 95;
      const maxX = innerRight - gapW - 95;
      const targetCenter = upperAvgX < shaftMidX ? (innerRight - 150) : (innerLeft + 150);
      const clampedTarget = Math.max(minX, Math.min(maxX, targetCenter - gapW * 0.5));
      gaps.push({ x: pickClosestTo(clampedTarget, candidates), w: gapW });
    }
  } else {
    const upperAvgX = (upperGaps && upperGaps.length > 0) ? upperGaps[0].x : innerLeft;
    const fallbackX = upperAvgX < shaftMidX ? (innerRight - BOOK003_CFG.minGapW) : innerLeft;
    gaps.push({ x: fallbackX, w: BOOK003_CFG.minGapW });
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
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = W - BOOK003_CFG.wallW;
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

  const tiers = [];
  let prevGaps = [];
  let prevGapCenterX = innerLeft + 90;

  for (let t = 0; t < dropCount; t++) {
    const shelfY = shelfYs[t];
    const headroom = t === 0
      ? (shelfY - BOOK003_CFG.ceilingH)
      : spaceClearances[t - 1];
    const isNarrow = headroom <= 95;

    const carved = carveShelfSegments003(rng, t, shelfY, prevGaps, Boolean(opts.isStartRoom));
    prevGaps = carved.gaps;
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

  const bottomHeadroom = spaceClearances[dropCount - 1];
  const exitOnRight = prevGapCenterX < (innerLeft + innerRight) * 0.5;
  const exitX = exitOnRight ? (innerRight - 60) : (innerLeft + 16);
  const exitDir = exitOnRight ? "right" : "left";

  tiers.push({
    tier: dropCount,
    y: bottomFloorY,
    headroom: bottomHeadroom,
    isNarrow: bottomHeadroom <= 95,
    segments: [{ x: innerLeft, y: bottomFloorY, w: innerRight - innerLeft, h: BOOK003_CFG.floorH }],
    gaps: []
  });

  return {
    stageId: BOOK003_CFG.stageId,
    bgTemplate: `bg00${randInt003(rng, 1, 4)}`,
    worldW: W,
    worldH: H,
    solids,
    oneWay: [],
    ladders: [],
    tiers,
    canyonProps: [],
    spawn: { x: innerLeft + 36, y: BOOK003_CFG.topShelfY - 54 },
    exit: {
      x: exitX,
      y: bottomFloorY - 64,
      w: 44,
      h: 64,
      dir: exitDir,
      side: exitDir,
      lockedUntilBossDead: false
    }
  };
}

// ============================================================================
// PASS 2: VERIFIED SOLID-GROUND PICKUP & START-ALIEN PLACEMENT
// ============================================================================
function getWalkableShelfSpots003(scr, halfItemW = 18) {
  const innerLeft = BOOK003_CFG.wallW;
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const spots = [];

  for (const tier of (scr.tiers || [])) {
    for (const seg of tier.segments) {
      for (let cx = seg.x + halfItemW + 14; cx <= seg.x + seg.w - halfItemW - 14; cx += 46) {
        if (tier.tier === 0 && cx < innerLeft + 145) continue;
        if (tier.tier === BOOK003_CFG.dropCount && Math.abs(cx - exitCx) < 64) continue;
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
  scr.enemies = [];

  const spots = getWalkableShelfSpots003(scr, 18);
  const pool = [...spots];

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

  const innerLeft = BOOK003_CFG.wallW;
  const topTier = scr.tiers && scr.tiers[0];
  const topSeg = (topTier && topTier.segments.find(s => s.w >= 240)) || topTier?.segments[0];
  if (topSeg) {
    const alienX = Math.max(topSeg.x + 210, Math.min(topSeg.x + topSeg.w - 72, innerLeft + 330));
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
