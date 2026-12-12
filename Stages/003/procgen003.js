// Stages/003/procgen003.js // Book 03 Sand Crypt Descending Shafts, Low Tunnels & Venom Foes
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
  minGapW: 72,
  maxGapW: 96,
  maxJumpableGapW: 76,
  landingCatchMargin: 28,

  // Pickups & Enemies
  coinsPerFloor: [4, 7],
  chickenEveryNFloors: 10,
  maxSnakesPerFloor: 2,
  maxScorpionsPerFloor: 2,
  maxDartmenPerFloor: 2,

  // Fixed Treasure Vault
  vaultSeed: 33333,
  vaultStageIndex: 1
};

const ENEMY_KINDS_003 = new Set(["snake", "scorpion", "dartman", "sandworm"]);

function createEnemyInstance003(kind, centerX, floorY, minX, maxX, transitions = 0, isBoss = false) {
  if (isBoss || kind === "sandworm") {
    const w = 216, h = 104;
    const bossHp = 1300;
    return UBProcgen.createEnemyBase({
      kind: "sandworm",
      isBoss: true,
      name: "SAND WORM 沙蟲巨獸",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      hp: bossHp, maxHp: bossHp,
      atk: 16,
      contactDamage: 14,
      scoreValue: 5000,
      state: "WALK",
      stateTimer: 0,
      shootCooldown: 1.5,
      shootTimer: 0,
      deathTimer: 0,
      floorY,
      patrolMinX: minX,
      patrolMaxX: maxX
    });
  }

  if (kind === "snake") {
    const w = 76, h = 22;
    return UBProcgen.createEnemyBase({
      kind: "snake",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      hp: 50, maxHp: 50,
      atk: 8,
      contactDamage: 0,
      scoreValue: 300,
      state: "COILED",
      stateTimer: 0,
      biteCooldown: 0,
      patrolMinX: minX,
      patrolMaxX: maxX,
      mouthBox: null
    });
  }

  if (kind === "scorpion") {
    const w = 56, h = 38;
    return UBProcgen.createEnemyBase({
      kind: "scorpion",
      x: Math.round(centerX - w * 0.5),
      y: floorY - h,
      w, h,
      hp: 90, maxHp: 90,
      atk: 12,
      contactDamage: 0,
      scoreValue: 500,
      state: "PATROL",
      stateTimer: 0,
      strikeCooldown: 0,
      deadTimer: 0,
      patrolMinX: minX,
      patrolMaxX: maxX,
      stingerBox: null
    });
  }

  const w = 34, h = 56;
  return UBProcgen.createEnemyBase({
    kind: "dartman",
    x: Math.round(centerX - w * 0.5),
    y: floorY - h,
    w, h,
    hp: 75, maxHp: 75,
    atk: 7,
    contactDamage: 0,
    scoreValue: 400,
    state: "PATROL",
    stateTimer: 0,
    shootCooldown: 0.65,
    deadTimer: 0,
    patrolMinX: minX,
    patrolMaxX: maxX
  });
}

function findValidGapStarts003(innerLeft, innerRight, gapW, upperGaps, tierIdx, catchMargin) {
  const protectedZones = [];
  if (tierIdx === 0) protectedZones.push({ start: innerLeft, end: innerLeft + 175 });

  for (const ug of (upperGaps || [])) {
    protectedZones.push({
      start: Math.max(innerLeft, ug.x - catchMargin),
      end: Math.min(innerRight, ug.x + ug.w + catchMargin)
    });
  }

  const minSideShelf = 52;
  const maxStart = innerRight - gapW;
  const rawStarts = [];
  for (let gx = innerLeft; gx <= maxStart; gx += 2) rawStarts.push(gx);
  if ((rawStarts.length === 0 || rawStarts[rawStarts.length - 1] !== maxStart) && maxStart >= innerLeft) {
    rawStarts.push(maxStart);
  }

  const candidates = [];
  for (const gx of rawStarts) {
    const leftShelfW = gx - innerLeft;
    const rightShelfW = innerRight - (gx + gapW);
    if ((leftShelfW > 0 && leftShelfW < minSideShelf) || (rightShelfW > 0 && rightShelfW < minSideShelf)) continue;

    if (!protectedZones.some(pz => gx < pz.end && (gx + gapW) > pz.start)) {
      candidates.push(gx);
    }
  }
  return candidates;
}

function verifyMazeReachability003(tiers, spawnX) {
  if (!Array.isArray(tiers) || tiers.length === 0) return false;

  const reachable = tiers.map(t => t.segments.map(() => false));
  const t0 = tiers[0];
  let foundSpawnSeg = false;
  for (let i = 0; i < t0.segments.length; i++) {
    const seg = t0.segments[i];
    if (spawnX >= seg.x - 4 && spawnX <= seg.x + seg.w + 4) {
      reachable[0][i] = true;
      foundSpawnSeg = true;
    }
  }
  if (!foundSpawnSeg && t0.segments.length > 0) reachable[0][0] = true;

  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    const segs = tier.segments;
    if (tier.headroom >= 140 && segs.length > 1) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < segs.length - 1; i++) {
          if (segs[i + 1].x - (segs[i].x + segs[i].w) <= BOOK003_CFG.maxJumpableGapW) {
            if (reachable[t][i] && !reachable[t][i + 1]) { reachable[t][i + 1] = true; changed = true; }
            else if (reachable[t][i + 1] && !reachable[t][i]) { reachable[t][i] = true; changed = true; }
          }
        }
      }
    }

    if (reachable[t].some(r => !r)) return false;

    if (t + 1 < tiers.length) {
      const nextSegs = tiers[t + 1].segments;
      for (const g of (tier.gaps || [])) {
        const gapBorderReachable = segs.some((seg, idx) =>
          reachable[t][idx] && (Math.abs((seg.x + seg.w) - g.x) <= 6 || Math.abs(seg.x - (g.x + g.w)) <= 6)
        );
        if (!gapBorderReachable) continue;

        const dropCenter = g.x + g.w * 0.5;
        for (let j = 0; j < nextSegs.length; j++) {
          const nseg = nextSegs[j];
          const overlap = Math.min(g.x + g.w, nseg.x + nseg.w) - Math.max(g.x, nseg.x);
          if (overlap >= 24 || (dropCenter >= nseg.x && dropCenter <= nseg.x + nseg.w)) {
            reachable[t + 1][j] = true;
          }
        }
      }
    }
  }
  return true;
}

function isRoomPassable003(room) {
  if (!room || !room.spawn) return false;
  if (!Array.isArray(room.tiers) || room.tiers.length === 0) return true;
  return verifyMazeReachability003(room.tiers, room.spawn.x);
}

function carveShelfSegments003(rng, tierIdx, shelfY, headroom, upperGaps, isStartRoom, forceSimpleWallDrop = false) {
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = BOOK003_CFG.worldW - BOOK003_CFG.wallW;
  const shaftMidX = (innerLeft + innerRight) * 0.5;
  const isNarrow = headroom < 140;
  const sortedUpper = [...(upperGaps || [])].sort((a, b) => a.x - b.x);

  const buildResultFromGaps = (rawGaps) => {
    const gaps = [...rawGaps].sort((a, b) => a.x - b.x);
    const segments = [];
    let cursor = innerLeft;
    for (const g of gaps) {
      if (g.x - cursor >= 44) segments.push({ x: cursor, y: shelfY, w: g.x - cursor, h: BOOK003_CFG.shelfH, tier: tierIdx });
      cursor = Math.max(cursor, g.x + g.w);
    }
    if (innerRight - cursor >= 44) segments.push({ x: cursor, y: shelfY, w: innerRight - cursor, h: BOOK003_CFG.shelfH, tier: tierIdx });
    const primaryGap = rng.pick(gaps);
    return { segments, gaps, primaryGapCenterX: primaryGap.x + primaryGap.w * 0.5 };
  };

  if (forceSimpleWallDrop) {
    const gapW = BOOK003_CFG.minGapW;
    const upperAvgX = sortedUpper.length > 0
      ? sortedUpper.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / sortedUpper.length
      : innerLeft + 90;
    const gx = (tierIdx === 0 || upperAvgX < shaftMidX) ? (innerRight - gapW) : innerLeft;
    return buildResultFromGaps([{ x: gx, w: gapW }]);
  }

  const patterns = tierIdx === 0
    ? (isStartRoom ? ["FAR_RIGHT"] : ["FAR_RIGHT", "CENTER_RIGHT", "SPLIT_DOUBLE"])
    : (isNarrow
        ? (sortedUpper.length >= 2 ? ["BETWEEN_TWO_DROPS", "FAR_LEFT", "FAR_RIGHT"] : ["FAR_LEFT", "FAR_RIGHT"])
        : ["FAR_LEFT", "FAR_RIGHT", "SPLIT_DOUBLE", "CENTER_SHIFT"]);

  const chosenPattern = rng.pick(patterns);
  const needsJumpableGap = chosenPattern === "CENTER_RIGHT" || chosenPattern === "CENTER_SHIFT" || chosenPattern === "SPLIT_DOUBLE";
  let gapW = needsJumpableGap
    ? rng.int(BOOK003_CFG.minGapW, BOOK003_CFG.maxJumpableGapW)
    : rng.int(BOOK003_CFG.minGapW, BOOK003_CFG.maxGapW);

  let candidates = findValidGapStarts003(innerLeft, innerRight, gapW, sortedUpper, tierIdx, BOOK003_CFG.landingCatchMargin);
  if (candidates.length === 0) {
    gapW = BOOK003_CFG.minGapW;
    candidates = findValidGapStarts003(innerLeft, innerRight, gapW, sortedUpper, tierIdx, 20);
  }
  if (candidates.length === 0) {
    candidates = findValidGapStarts003(innerLeft, innerRight, gapW, sortedUpper, tierIdx, 12);
  }

  const pickClosestTo = (targetX, pool) => {
    let best = pool[0];
    let bestDist = Math.abs(best - targetX);
    for (const x of pool) {
      const d = Math.abs(x - targetX) + rng() * 14;
      if (d < bestDist) { bestDist = d; best = x; }
    }
    return best;
  };

  const gaps = [];
  if (candidates.length > 0) {
    if (chosenPattern === "FAR_LEFT") {
      gaps.push({ x: candidates.includes(innerLeft) ? innerLeft : pickClosestTo(innerLeft, candidates), w: gapW });
    } else if (chosenPattern === "FAR_RIGHT") {
      const flushRight = innerRight - gapW;
      gaps.push({ x: candidates.includes(flushRight) ? flushRight : pickClosestTo(flushRight, candidates), w: gapW });
    } else if (chosenPattern === "BETWEEN_TWO_DROPS" && sortedUpper.length >= 2) {
      const leftDropEnd = sortedUpper[0].x + sortedUpper[0].w + 24;
      const rightDropStart = sortedUpper[sortedUpper.length - 1].x - gapW - 24;
      const betweenPool = candidates.filter(x => x >= leftDropEnd && x <= rightDropStart);
      if (betweenPool.length > 0) {
        gaps.push({ x: pickClosestTo((leftDropEnd + rightDropStart) * 0.5, betweenPool), w: gapW });
      } else {
        const upperAvgX = sortedUpper.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / sortedUpper.length;
        gaps.push({ x: pickClosestTo(upperAvgX < shaftMidX ? (innerRight - gapW) : innerLeft, candidates), w: gapW });
      }
    } else if (chosenPattern === "SPLIT_DOUBLE") {
      const wUsed = rng.int(BOOK003_CFG.minGapW, BOOK003_CFG.maxJumpableGapW);
      const splitCandidates = findValidGapStarts003(innerLeft, innerRight, wUsed, sortedUpper, tierIdx, BOOK003_CFG.landingCatchMargin);
      const pool = splitCandidates.length > 0 ? splitCandidates : candidates;
      const finalW = splitCandidates.length > 0 ? wUsed : gapW;

      const leftTarget = tierIdx === 0
        ? rng.int(innerLeft + 180, innerLeft + 235)
        : rng.int(innerLeft + 52, innerLeft + 165);
      const rightTarget = rng.int(innerRight - finalW - 165, innerRight - finalW - 52);

      const gx1 = pickClosestTo(leftTarget, pool);
      const secondPool = pool.filter(x => Math.abs(x - gx1) >= finalW + 68);
      gaps.push({ x: gx1, w: finalW });
      if (secondPool.length > 0) gaps.push({ x: pickClosestTo(rightTarget, secondPool), w: finalW });
    } else {
      const upperAvgX = sortedUpper.length > 0
        ? sortedUpper.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / sortedUpper.length
        : innerLeft + 90;
      const minX = tierIdx === 0 ? innerLeft + 185 : innerLeft + 95;
      const maxX = innerRight - gapW - 95;
      const targetCenter = upperAvgX < shaftMidX ? (innerRight - 150) : (innerLeft + 150);
      gaps.push({ x: pickClosestTo(Math.max(minX, Math.min(maxX, targetCenter - gapW * 0.5)), candidates), w: gapW });
    }
  } else {
    const upperAvgX = sortedUpper.length > 0 ? sortedUpper[0].x : innerLeft;
    gaps.push({ x: upperAvgX < shaftMidX ? (innerRight - BOOK003_CFG.minGapW) : innerLeft, w: BOOK003_CFG.minGapW });
  }

  return buildResultFromGaps(gaps);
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
  const spawnPos = { x: innerLeft + 36, y: BOOK003_CFG.topShelfY - 54 };

  for (let attempt = 0; attempt < 8; attempt++) {
    const forceSimpleWallDrop = attempt >= 6;
    const solids = UBProcgen.createRoomBoundaries(W, H, {
      ceilingH: BOOK003_CFG.ceilingH,
      wallW: BOOK003_CFG.wallW,
      markBoundary: true,
      floorH: BOOK003_CFG.floorH,
      floorExtras: { tier: dropCount, isBottomFloor: true }
    });

    const narrowSet = new Set(rng.shuffle([0, 1, 2, 3, 4]).slice(0, BOOK003_CFG.narrowTunnelsPerFloor));
    const totalVerticalSpan = bottomFloorY - BOOK003_CFG.topShelfY;
    const narrowStep = BOOK003_CFG.narrowClearance + BOOK003_CFG.shelfH;
    const openCount = dropCount - narrowSet.size;
    const baseOpenStep = Math.floor((totalVerticalSpan - narrowSet.size * narrowStep) / Math.max(1, openCount));

    const shelfYs = [BOOK003_CFG.topShelfY];
    const spaceClearances = [];
    let currentY = BOOK003_CFG.topShelfY;

    for (let s = 0; s < dropCount - 1; s++) {
      const step = narrowSet.has(s) ? narrowStep : Math.max(175, baseOpenStep + rng.int(-16, 16));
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
      const headroom = t === 0 ? (shelfY - BOOK003_CFG.ceilingH) : spaceClearances[t - 1];
      const isNarrow = headroom <= 95;
      const carved = carveShelfSegments003(rng, t, shelfY, headroom, prevGaps, Boolean(opts.isStartRoom), forceSimpleWallDrop);

      prevGaps = carved.gaps;
      prevGapCenterX = carved.primaryGapCenterX;
      for (const seg of carved.segments) {
        seg.headroom = headroom;
        seg.isNarrow = isNarrow;
        solids.push(seg);
      }

      tiers.push({ tier: t, y: shelfY, headroom, isNarrow, segments: carved.segments, gaps: carved.gaps });
    }

    const bottomHeadroom = spaceClearances[dropCount - 1];
    const exitOnRight = prevGapCenterX < (innerLeft + innerRight) * 0.5;
    const exitDir = exitOnRight ? "right" : "left";

    tiers.push({
      tier: dropCount,
      y: bottomFloorY,
      headroom: bottomHeadroom,
      isNarrow: bottomHeadroom <= 95,
      segments: [{ x: innerLeft, y: bottomFloorY, w: innerRight - innerLeft, h: BOOK003_CFG.floorH }],
      gaps: []
    });

    if (verifyMazeReachability003(tiers, spawnPos.x) || attempt === 7) {
      return {
        stageId: BOOK003_CFG.stageId,
        bgTemplate: `bg00${rng.int(1, 4)}`,
        worldW: W,
        worldH: H,
        solids,
        oneWay: [],
        ladders: [],
        darts: [],
        mucusBalls: [],
        tiers,
        canyonProps: [],
        spawn: spawnPos,
        exit: {
          x: exitOnRight ? (innerRight - 60) : (innerLeft + 16),
          y: bottomFloorY - 64,
          w: 44,
          h: 64,
          dir: exitDir,
          side: exitDir,
          lockedUntilBossDead: false
        }
      };
    }
  }
}

// ============================================================================
// PASS 2: PICKUPS, NARROW-PLATFORM SNAKES & OPEN-PLATFORM FOES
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
        spots.push({ x: Math.round(cx), y: tier.y, tier: tier.tier, isNarrow: tier.isNarrow });
      }
    }
  }
  return spots;
}

function spawnSnakesOnNarrowEdges003(scr, rng) {
  const snakeW = 76;
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const candidateSites = [];

  for (let t = 1; t < (scr.tiers || []).length; t++) {
    const tier = scr.tiers[t];
    const aboveTier = scr.tiers[t - 1];
    if (!tier || !tier.isNarrow || !aboveTier) continue;

    const ceilingSegs = aboveTier.segments || [];
    const upperGaps = aboveTier.gaps || [];
    const hasCeilingAbove = (sx, sw) => ceilingSegs.some(cs => (sx + 10) >= cs.x && (sx + sw - 10) <= cs.x + cs.w);

    for (const seg of (tier.segments || [])) {
      if (seg.w < 155) continue;
      const leftEdgeX = Math.round(seg.x + 8);
      const rightEdgeX = Math.round(seg.x + seg.w - snakeW - 8);
      if (rightEdgeX <= leftEdgeX + 24) continue;

      const leftHasCeiling = hasCeilingAbove(leftEdgeX, snakeW);
      const rightHasCeiling = hasCeilingAbove(rightEdgeX, snakeW);
      if (!leftHasCeiling && !rightHasCeiling) continue;

      const segMid = seg.x + seg.w * 0.5;
      let landingX = segMid;
      let bestOverlap = -1;
      for (const g of upperGaps) {
        const overlap = Math.min(g.x + g.w, seg.x + seg.w) - Math.max(g.x, seg.x);
        if (overlap > bestOverlap) { bestOverlap = overlap; landingX = g.x + g.w * 0.5; }
      }

      const preferRight = landingX <= segMid;
      const useRight = (preferRight && rightHasCeiling) || (!leftHasCeiling && rightHasCeiling);
      const spawnX = useRight ? rightEdgeX : leftEdgeX;
      const facing = useRight ? -1 : 1;

      if (tier.tier === BOOK003_CFG.dropCount && Math.abs((spawnX + snakeW * 0.5) - exitCx) < 84) continue;

      candidateSites.push({
        centerX: spawnX + snakeW * 0.5,
        floorY: tier.y,
        facing,
        tier: tier.tier,
        ceilingY: aboveTier.y + BOOK003_CFG.shelfH,
        patrolMinX: seg.x + 6,
        patrolMaxX: seg.x + seg.w - snakeW - 6
      });
    }
  }

  for (const site of rng.shuffle(candidateSites).slice(0, BOOK003_CFG.maxSnakesPerFloor)) {
    const snake = createEnemyInstance003("snake", site.centerX, site.floorY, site.patrolMinX, site.patrolMaxX);
    snake.facing = site.facing;
    snake.tier = site.tier;
    snake.ceilingY = site.ceilingY;
    scr.enemies.push(snake);
  }
}

// Unified open-platform enemy placement helper (shared by Scorpion & Dartman)
function spawnOpenPlatformFoes003(scr, rng, opts) {
  const { kind, w, minSegW, edgeMargin, minSpan, sideRatio, exitPad, maxCount, blockPredicate } = opts;
  const innerLeft = BOOK003_CFG.wallW;
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const candidateSites = [];

  for (let t = 1; t < (scr.tiers || []).length; t++) {
    const tier = scr.tiers[t];
    if (!tier || tier.isNarrow) continue;

    const upperGaps = scr.tiers[t - 1]?.gaps || [];
    for (const seg of (tier.segments || [])) {
      if (seg.w < minSegW) continue;
      if ((scr.enemies || []).some(en => en.tier === tier.tier && en.x >= seg.x && en.x <= seg.x + seg.w && blockPredicate(en))) {
        continue;
      }

      const minX = Math.round(seg.x + edgeMargin);
      const maxX = Math.round(seg.x + seg.w - w - edgeMargin);
      if (maxX <= minX + minSpan) continue;

      const segMid = seg.x + seg.w * 0.5;
      let dropX = segMid;
      for (const g of upperGaps) {
        if (Math.min(g.x + g.w, seg.x + seg.w) - Math.max(g.x, seg.x) > 20) {
          dropX = g.x + g.w * 0.5;
          break;
        }
      }

      let spawnX = dropX <= segMid
        ? Math.min(maxX, Math.round(seg.x + seg.w * sideRatio - w * 0.5))
        : Math.max(minX, Math.round(seg.x + seg.w * (1 - sideRatio) - w * 0.5));

      if (tier.tier === BOOK003_CFG.dropCount && Math.abs((spawnX + w * 0.5) - exitCx) < exitPad) {
        spawnX = exitCx > segMid ? minX : maxX;
      }
      if (tier.tier === 0 && spawnX < innerLeft + 180) continue;

      candidateSites.push({
        centerX: spawnX + w * 0.5,
        floorY: tier.y,
        facing: dropX <= spawnX ? -1 : 1,
        tier: tier.tier,
        patrolMinX: seg.x + 8,
        patrolMaxX: seg.x + seg.w - w - 8
      });
    }
  }

  for (const site of rng.shuffle(candidateSites).slice(0, maxCount)) {
    const enemy = createEnemyInstance003(kind, site.centerX, site.floorY, site.patrolMinX, site.patrolMaxX);
    enemy.facing = site.facing;
    enemy.tier = site.tier;
    scr.enemies.push(enemy);
  }
}

function populateLandscapePickups003(scr, rng, stageIndex = 0) {
  scr.pickups = [];
  scr.enemies = [];
  scr.darts = [];
  scr.mucusBalls = [];

  const pool = [...getWalkableShelfSpots003(scr, 18)];
  const coinCount = Math.min(pool.length, rng.int(BOOK003_CFG.coinsPerFloor[0], BOOK003_CFG.coinsPerFloor[1]));

  for (let i = 0; i < coinCount && pool.length > 0; i++) {
    const sp = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    scr.pickups.push(UBProcgen.createPickup("coin", sp.x - 12, sp.y - 26, 24, 24));
  }

  if (stageIndex > 0 && stageIndex % BOOK003_CFG.chickenEveryNFloors === 0 && pool.length > 0) {
    const chosenChickens = [];
    const shuffledPool = rng.shuffle([...pool]);
    for (const cand of shuffledPool) {
      if (chosenChickens.length >= 2) break;
      if (chosenChickens.every(c => Math.hypot(c.x - cand.x, c.y - cand.y) >= 64)) {
        chosenChickens.push(cand);
      }
    }
    while (chosenChickens.length < 2 && shuffledPool.length > 0) {
      chosenChickens.push(shuffledPool[chosenChickens.length % shuffledPool.length]);
    }
    for (const sp of chosenChickens) {
      scr.pickups.push(UBProcgen.createPickup("chicken", sp.x - 17, sp.y - 26, 34, 26));
    }
  }

  if (scr.roomType !== "START") {
    spawnSnakesOnNarrowEdges003(scr, rng);
    spawnOpenPlatformFoes003(scr, rng, {
      kind: "scorpion",
      w: 56,
      minSegW: 190,
      edgeMargin: 18,
      minSpan: 36,
      sideRatio: 0.72,
      exitPad: 96,
      maxCount: stageIndex === 0 ? 1 : BOOK003_CFG.maxScorpionsPerFloor,
      blockPredicate: (en) => en.kind === "snake"
    });
    spawnOpenPlatformFoes003(scr, rng, {
      kind: "dartman",
      w: 34,
      minSegW: 175,
      edgeMargin: 14,
      minSpan: 28,
      sideRatio: 0.78,
      exitPad: 105,
      maxCount: stageIndex <= 1 ? 1 : BOOK003_CFG.maxDartmenPerFloor,
      blockPredicate: () => true
    });
  }
}

// ============================================================================
// EXPORTED STAGE GENERATORS
// ============================================================================
function generateStart003(runSeed) {
  const rng = UBProcgen.createRng((runSeed || 1) + 303, true);
  const scr = buildSandMaze003(rng, { isStartRoom: true });
  scr.roomType = "START";
  populateLandscapePickups003(scr, rng, 0);

  const innerLeft = BOOK003_CFG.wallW;
  const topTier = scr.tiers && scr.tiers[0];
  const topSeg = (topTier && topTier.segments.find(s => s.w >= 240)) || topTier?.segments[0];
  if (topSeg) {
    const alienX = Math.max(topSeg.x + 210, Math.min(topSeg.x + topSeg.w - 44 - 18, innerLeft + 330));
    scr.enemies.push(UBProcgen.createHatAlien(alienX, topSeg.y));
    scr._alienSpawned = true;
  }

  return scr;
}

function generateFloor003(runSeed, stageIndex = 1) {
  const rng = UBProcgen.createRng((runSeed || 1) * 37 + stageIndex * 1013, true);
  const scr = buildSandMaze003(rng, { isStartRoom: false });
  scr.roomType = "RANDOM";
  populateLandscapePickups003(scr, rng, stageIndex);
  return scr;
}

function generateBoss003(transitions = 10) {
  const W = BOOK003_CFG.worldW;
  const H = 720;
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = W - BOOK003_CFG.wallW;
  const bottomFloorY = H - BOOK003_CFG.floorH;
  const bossW = 216;
  const lowerStepY = bottomFloorY - 76;
  const upperBridgeY = bottomFloorY - 148;

  const solids = [
    ...UBProcgen.createRoomBoundaries(W, H, {
      ceilingH: BOOK003_CFG.ceilingH,
      wallW: BOOK003_CFG.wallW,
      markBoundary: true,
      floorH: BOOK003_CFG.floorH,
      floorExtras: { isBottomFloor: true }
    }),
    { x: innerLeft, y: upperBridgeY, w: 148, h: BOOK003_CFG.shelfH, isNarrow: false },
    { x: innerRight - 148, y: upperBridgeY, w: 148, h: BOOK003_CFG.shelfH, isNarrow: false }
  ];

  // Bullet non-blocking jump-through platforms (copied from Book 01's oneWay pattern)
  const oneWay = [
    { x: innerLeft + 58,  y: lowerStepY,   w: 112, h: 12 },
    { x: innerRight - 170, y: lowerStepY,  w: 112, h: 12 },
    { x: 368,             y: upperBridgeY, w: 112, h: 12 },
    { x: 504,             y: upperBridgeY, w: 112, h: 12 }
  ];

  return {
    id: `boss_003_${transitions || 10}`,
    stageId: BOOK003_CFG.stageId,
    roomType: "BOSS",
    bgTemplate: "bg004",
    worldW: W,
    worldH: H,
    solids,
    oneWay,
    ladders: [],
    darts: [],
    mucusBalls: [],
    pickups: [
      UBProcgen.createPickup("chicken", innerLeft + 56, upperBridgeY - 26, 34, 26),
      UBProcgen.createPickup("chicken", innerRight - 90, upperBridgeY - 26, 34, 26)
    ],
    canyonProps: [
      { kind: "stone_pillar", x: innerLeft + 74, y: bottomFloorY, maxH: 148 },
      { kind: "stone_pillar", x: innerRight - 74, y: bottomFloorY, maxH: 148 }
    ],
    spawn: { x: innerLeft + 34, y: bottomFloorY - 54 },
    exit: {
      x: innerRight - 52,
      y: bottomFloorY - 64,
      w: 44,
      h: 64,
      dir: "right",
      side: "right",
      lockedUntilBossDead: true
    },
    enemies: [
      createEnemyInstance003(
        "sandworm",
        innerRight - bossW * 0.5 - 26,
        bottomFloorY,
        innerLeft + 14,
        innerRight - bossW - 14,
        transitions,
        true
      )
    ]
  };
}
function generateVault003() {
  const rng = UBProcgen.createRng(BOOK003_CFG.vaultSeed * 37 + BOOK003_CFG.vaultStageIndex * 1013, true);
  const scr = buildSandMaze003(rng, { isStartRoom: false });
  scr.roomType = "TREASURE";
  scr.isFinal = true;
  scr.enemies = [];
  scr.pickups = [];
  scr.darts = [];
  scr.mucusBalls = [];
  scr.exit.label = "VAULT";

  const spots = getWalkableShelfSpots003(scr, 25);
  const relics = UBProcgen.getTreasureRelics();

  relics.forEach((def, idx) => {
    const sp = spots[Math.min(spots.length - 1, Math.floor(((idx + 0.5) * spots.length) / relics.length))];
    if (sp) scr.pickups.push(UBProcgen.createTreasurePickup(def, sp.x, sp.y));
  });

  scr._treasureScattered = true;
  return scr;
}

// Self-attach Book 03 procgen hooks to UBBookRuntimes
if (globalThis.UBBookRuntimes?.get?.("003")) {
  Object.assign(globalThis.UBBookRuntimes.get("003"), {
    ownsEnemyKind: (kind) => ENEMY_KINDS_003.has(kind),
    createEnemy: createEnemyInstance003,
    isRoomPassable: isRoomPassable003
  });
}
