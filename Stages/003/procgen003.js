// Stages/003/procgen003.js // Updated: 2026-12-10 (Book 3 Sand Worm Boss Lair + 70% Larger Boss)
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
  maxJumpableGapW: 76,     // Max horizontal gap width when crossing between sibling platforms
  landingCatchMargin: 28,  // Solid exposed bridge margin on both sides beneath every upper drop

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

function findValidGapStarts003(innerLeft, innerRight, gapW, upperGaps, tierIdx, catchMargin) {
  const protectedZones = [];

  if (tierIdx === 0) {
    protectedZones.push({ start: innerLeft, end: innerLeft + 175 });
  }

  for (const ug of (upperGaps || [])) {
    protectedZones.push({
      start: Math.max(innerLeft, ug.x - catchMargin),
      end: Math.min(innerRight, ug.x + ug.w + catchMargin)
    });
  }

  const minSideShelf = 52;
  const maxStart = innerRight - gapW;
  const rawStarts = [];

  for (let gx = innerLeft; gx <= maxStart; gx += 2) {
    rawStarts.push(gx);
  }
  if (rawStarts.length === 0 || rawStarts[rawStarts.length - 1] !== maxStart) {
    if (maxStart >= innerLeft) rawStarts.push(maxStart);
  }

  const candidates = [];
  for (const gx of rawStarts) {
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
  if (!foundSpawnSeg && t0.segments.length > 0) {
    reachable[0][0] = true;
  }

  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    const segs = tier.segments;
    const canJumpAcross = tier.headroom >= 140;

    if (canJumpAcross && segs.length > 1) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < segs.length - 1; i++) {
          const gapBetween = segs[i + 1].x - (segs[i].x + segs[i].w);
          if (gapBetween <= BOOK003_CFG.maxJumpableGapW) {
            if (reachable[t][i] && !reachable[t][i + 1]) {
              reachable[t][i + 1] = true;
              changed = true;
            } else if (reachable[t][i + 1] && !reachable[t][i]) {
              reachable[t][i] = true;
              changed = true;
            }
          }
        }
      }
    }

    for (let i = 0; i < segs.length; i++) {
      if (!reachable[t][i]) return false;
    }

    if (t + 1 < tiers.length) {
      const nextSegs = tiers[t + 1].segments;
      for (const g of (tier.gaps || [])) {
        const gapBorderReachable = segs.some((seg, idx) =>
          reachable[t][idx] && (
            Math.abs((seg.x + seg.w) - g.x) <= 6 ||
            Math.abs(seg.x - (g.x + g.w)) <= 6
          )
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
  };

  if (forceSimpleWallDrop) {
    const gapW = BOOK003_CFG.minGapW;
    const upperAvgX = sortedUpper.length > 0
      ? sortedUpper.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / sortedUpper.length
      : innerLeft + 90;
    const gx = (tierIdx === 0 || upperAvgX < shaftMidX)
      ? (innerRight - gapW)
      : innerLeft;
    return buildResultFromGaps([{ x: gx, w: gapW }]);
  }

  let patterns;
  if (tierIdx === 0) {
    patterns = isStartRoom
      ? ["FAR_RIGHT"]
      : ["FAR_RIGHT", "CENTER_RIGHT", "SPLIT_DOUBLE"];
  } else if (isNarrow) {
    patterns = sortedUpper.length >= 2
      ? ["BETWEEN_TWO_DROPS", "FAR_LEFT", "FAR_RIGHT"]
      : ["FAR_LEFT", "FAR_RIGHT"];
  } else {
    patterns = ["FAR_LEFT", "FAR_RIGHT", "SPLIT_DOUBLE", "CENTER_SHIFT"];
  }

  const chosenPattern = patterns[Math.floor(rng() * patterns.length)];
  const needsJumpableGap = chosenPattern === "CENTER_RIGHT" ||
    chosenPattern === "CENTER_SHIFT" ||
    chosenPattern === "SPLIT_DOUBLE";

  let gapW = needsJumpableGap
    ? randInt003(rng, BOOK003_CFG.minGapW, BOOK003_CFG.maxJumpableGapW)
    : randInt003(rng, BOOK003_CFG.minGapW, BOOK003_CFG.maxGapW);

  let candidates = findValidGapStarts003(
    innerLeft,
    innerRight,
    gapW,
    sortedUpper,
    tierIdx,
    BOOK003_CFG.landingCatchMargin
  );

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
      const gx = candidates.includes(innerLeft)
        ? innerLeft
        : pickClosestTo(innerLeft, candidates);
      gaps.push({ x: gx, w: gapW });
    } else if (chosenPattern === "FAR_RIGHT") {
      const flushRight = innerRight - gapW;
      const gx = candidates.includes(flushRight)
        ? flushRight
        : pickClosestTo(flushRight, candidates);
      gaps.push({ x: gx, w: gapW });
    } else if (chosenPattern === "BETWEEN_TWO_DROPS" && sortedUpper.length >= 2) {
      const leftDropEnd = sortedUpper[0].x + sortedUpper[0].w + 24;
      const rightDropStart = sortedUpper[sortedUpper.length - 1].x - gapW - 24;
      const betweenPool = candidates.filter(x => x >= leftDropEnd && x <= rightDropStart);
      if (betweenPool.length > 0) {
        const midTarget = (leftDropEnd + rightDropStart) * 0.5;
        gaps.push({ x: pickClosestTo(midTarget, betweenPool), w: gapW });
      } else {
        const upperAvgX = sortedUpper.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / sortedUpper.length;
        const wallTarget = upperAvgX < shaftMidX ? (innerRight - gapW) : innerLeft;
        gaps.push({ x: pickClosestTo(wallTarget, candidates), w: gapW });
      }
    } else if (chosenPattern === "SPLIT_DOUBLE") {
      const wUsed = randInt003(rng, BOOK003_CFG.minGapW, BOOK003_CFG.maxJumpableGapW);
      const splitCandidates = findValidGapStarts003(
        innerLeft,
        innerRight,
        wUsed,
        sortedUpper,
        tierIdx,
        BOOK003_CFG.landingCatchMargin
      );
      const pool = splitCandidates.length > 0 ? splitCandidates : candidates;
      const finalW = splitCandidates.length > 0 ? wUsed : gapW;

      const leftTarget = tierIdx === 0
        ? randInt003(rng, innerLeft + 180, innerLeft + 235)
        : randInt003(rng, innerLeft + 52, innerLeft + 165);
      const rightTarget = randInt003(rng, innerRight - finalW - 165, innerRight - finalW - 52);

      const gx1 = pickClosestTo(leftTarget, pool);
      const secondPool = pool.filter(x => Math.abs(x - gx1) >= finalW + 68);
      if (secondPool.length > 0) {
        const gx2 = pickClosestTo(rightTarget, secondPool);
        gaps.push({ x: gx1, w: finalW }, { x: gx2, w: finalW });
      } else {
        gaps.push({ x: gx1, w: finalW });
      }
    } else {
      const upperAvgX = sortedUpper.length > 0
        ? sortedUpper.reduce((acc, g) => acc + g.x + g.w * 0.5, 0) / sortedUpper.length
        : innerLeft + 90;
      const minX = tierIdx === 0 ? innerLeft + 185 : innerLeft + 95;
      const maxX = innerRight - gapW - 95;
      const targetCenter = upperAvgX < shaftMidX ? (innerRight - 150) : (innerLeft + 150);
      const clampedTarget = Math.max(minX, Math.min(maxX, targetCenter - gapW * 0.5));
      gaps.push({ x: pickClosestTo(clampedTarget, candidates), w: gapW });
    }
  } else {
    const upperAvgX = sortedUpper.length > 0 ? sortedUpper[0].x : innerLeft;
    const fallbackX = upperAvgX < shaftMidX ? (innerRight - BOOK003_CFG.minGapW) : innerLeft;
    gaps.push({ x: fallbackX, w: BOOK003_CFG.minGapW });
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
    const solids = [
      { x: 0, y: 0, w: W, h: BOOK003_CFG.ceilingH, isBoundary: true },
      { x: 0, y: 0, w: BOOK003_CFG.wallW, h: H, isBoundary: true },
      { x: W - BOOK003_CFG.wallW, y: 0, w: BOOK003_CFG.wallW, h: H, isBoundary: true },
      { x: 0, y: bottomFloorY, w: W, h: BOOK003_CFG.floorH, tier: dropCount, isBottomFloor: true }
    ];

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

      const carved = carveShelfSegments003(
        rng,
        t,
        shelfY,
        headroom,
        prevGaps,
        Boolean(opts.isStartRoom),
        forceSimpleWallDrop
      );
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

    if (verifyMazeReachability003(tiers, spawnPos.x) || attempt === 7) {
      return {
        stageId: BOOK003_CFG.stageId,
        bgTemplate: `bg00${randInt003(rng, 1, 4)}`,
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
  }
}

// ============================================================================
// PASS 2: PICKUPS, NARROW-PLATFORM SNAKES, OPEN-PLATFORM SCORPIONS & DARTMEN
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

function spawnSnakesOnNarrowEdges003(scr, rng) {
  const snakeW = 76;
  const snakeH = 22;
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const candidateSites = [];

  for (let t = 1; t < (scr.tiers || []).length; t++) {
    const tier = scr.tiers[t];
    const aboveTier = scr.tiers[t - 1];
    if (!tier || !tier.isNarrow || !aboveTier) continue;

    const ceilingSegs = aboveTier.segments || [];
    const upperGaps = aboveTier.gaps || [];

    const hasCeilingAbove = (sx, sw) => {
      const leftCheck = sx + 10;
      const rightCheck = sx + sw - 10;
      return ceilingSegs.some(cs => leftCheck >= cs.x && rightCheck <= cs.x + cs.w);
    };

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
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          landingX = g.x + g.w * 0.5;
        }
      }

      const preferRightEdge = landingX <= segMid;
      let spawnX = null;
      let facing = -1;

      if (preferRightEdge && rightHasCeiling) {
        spawnX = rightEdgeX;
        facing = -1;
      } else if (!preferRightEdge && leftHasCeiling) {
        spawnX = leftEdgeX;
        facing = 1;
      } else if (rightHasCeiling) {
        spawnX = rightEdgeX;
        facing = -1;
      } else if (leftHasCeiling) {
        spawnX = leftEdgeX;
        facing = 1;
      }

      if (spawnX === null) continue;
      if (tier.tier === BOOK003_CFG.dropCount && Math.abs((spawnX + snakeW * 0.5) - exitCx) < 84) {
        continue;
      }

      candidateSites.push({
        x: spawnX,
        y: tier.y - snakeH,
        w: snakeW,
        h: snakeH,
        facing,
        tier: tier.tier,
        ceilingY: aboveTier.y + BOOK003_CFG.shelfH,
        patrolMinX: seg.x + 6,
        patrolMaxX: seg.x + seg.w - snakeW - 6
      });
    }
  }

  for (let i = candidateSites.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidateSites[i], candidateSites[j]] = [candidateSites[j], candidateSites[i]];
  }

  const chosen = candidateSites.slice(0, BOOK003_CFG.maxSnakesPerFloor);
  for (const site of chosen) {
    scr.enemies.push({
      kind: "snake",
      x: site.x,
      y: site.y,
      w: site.w,
      h: site.h,
      vx: 0,
      vy: 0,
      hp: 28,
      maxHp: 28,
      atk: 8,
      contactDamage: 0,
      scoreValue: 300,
      facing: site.facing,
      state: "COILED",
      stateTimer: 0,
      animTimer: 0,
      biteCooldown: 0,
      hurtTimer: 0,
      stunTimer: 0,
      alive: true,
      tier: site.tier,
      ceilingY: site.ceilingY,
      patrolMinX: site.patrolMinX,
      patrolMaxX: site.patrolMaxX,
      mouthBox: null
    });
  }
}

function spawnScorpionsOnOpenPlatforms003(scr, rng, stageIndex = 0) {
  const scorpW = 56;
  const scorpH = 38;
  const innerLeft = BOOK003_CFG.wallW;
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const candidateSites = [];

  for (let t = 1; t < (scr.tiers || []).length; t++) {
    const tier = scr.tiers[t];
    if (!tier || tier.isNarrow) continue;

    const aboveTier = scr.tiers[t - 1];
    const upperGaps = aboveTier ? (aboveTier.gaps || []) : [];

    for (const seg of (tier.segments || [])) {
      if (seg.w < 190) continue;

      const hasSnake = (scr.enemies || []).some(
        en => en.kind === "snake" && en.tier === tier.tier && en.x >= seg.x && en.x <= seg.x + seg.w
      );
      if (hasSnake) continue;

      const minX = Math.round(seg.x + 18);
      const maxX = Math.round(seg.x + seg.w - scorpW - 18);
      if (maxX <= minX + 36) continue;

      const segMid = seg.x + seg.w * 0.5;
      let dropX = segMid;
      for (const g of upperGaps) {
        const overlap = Math.min(g.x + g.w, seg.x + seg.w) - Math.max(g.x, seg.x);
        if (overlap > 20) {
          dropX = g.x + g.w * 0.5;
          break;
        }
      }

      let spawnX = dropX <= segMid
        ? Math.min(maxX, Math.round(seg.x + seg.w * 0.72 - scorpW * 0.5))
        : Math.max(minX, Math.round(seg.x + seg.w * 0.28 - scorpW * 0.5));

      if (tier.tier === BOOK003_CFG.dropCount && Math.abs((spawnX + scorpW * 0.5) - exitCx) < 96) {
        spawnX = exitCx > segMid ? minX : maxX;
      }
      if (tier.tier === 0 && spawnX < innerLeft + 180) continue;

      candidateSites.push({
        x: spawnX,
        y: tier.y - scorpH,
        w: scorpW,
        h: scorpH,
        facing: dropX <= spawnX ? -1 : 1,
        tier: tier.tier,
        patrolMinX: seg.x + 8,
        patrolMaxX: seg.x + seg.w - scorpW - 8
      });
    }
  }

  for (let i = candidateSites.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidateSites[i], candidateSites[j]] = [candidateSites[j], candidateSites[i]];
  }

  const maxCount = stageIndex === 0 ? 1 : BOOK003_CFG.maxScorpionsPerFloor;
  const chosen = candidateSites.slice(0, maxCount);

  for (const site of chosen) {
    scr.enemies.push({
      kind: "scorpion",
      x: site.x,
      y: site.y,
      w: site.w,
      h: site.h,
      vx: 0,
      vy: 0,
      hp: 52,
      maxHp: 52,
      atk: 12,
      contactDamage: 0,
      scoreValue: 500,
      facing: site.facing,
      state: "PATROL",
      stateTimer: 0,
      animTimer: 0,
      strikeCooldown: 0,
      hurtTimer: 0,
      stunTimer: 0,
      deadTimer: 0,
      alive: true,
      tier: site.tier,
      patrolMinX: site.patrolMinX,
      patrolMaxX: site.patrolMaxX,
      stingerBox: null
    });
  }
}

function spawnDartmenOnPlatforms003(scr, rng, stageIndex = 0) {
  const dartW = 34;
  const dartH = 56;
  const innerLeft = BOOK003_CFG.wallW;
  const exitCx = scr.exit ? scr.exit.x + scr.exit.w * 0.5 : -999;
  const candidateSites = [];

  for (let t = 1; t < (scr.tiers || []).length; t++) {
    const tier = scr.tiers[t];
    if (!tier || tier.isNarrow) continue;

    const aboveTier = scr.tiers[t - 1];
    const upperGaps = aboveTier ? (aboveTier.gaps || []) : [];

    for (const seg of (tier.segments || [])) {
      if (seg.w < 175) continue;

      const hasOtherEnemy = (scr.enemies || []).some(
        en => en.tier === tier.tier && en.x >= seg.x && en.x <= seg.x + seg.w
      );
      if (hasOtherEnemy) continue;

      const minX = Math.round(seg.x + 14);
      const maxX = Math.round(seg.x + seg.w - dartW - 14);
      if (maxX <= minX + 28) continue;

      const segMid = seg.x + seg.w * 0.5;
      let dropX = segMid;
      for (const g of upperGaps) {
        const overlap = Math.min(g.x + g.w, seg.x + seg.w) - Math.max(g.x, seg.x);
        if (overlap > 20) {
          dropX = g.x + g.w * 0.5;
          break;
        }
      }

      let spawnX = dropX <= segMid
        ? Math.min(maxX, Math.round(seg.x + seg.w * 0.78 - dartW * 0.5))
        : Math.max(minX, Math.round(seg.x + seg.w * 0.22 - dartW * 0.5));

      if (tier.tier === BOOK003_CFG.dropCount && Math.abs((spawnX + dartW * 0.5) - exitCx) < 105) {
        spawnX = exitCx > segMid ? minX : maxX;
      }
      if (tier.tier === 0 && spawnX < innerLeft + 180) continue;

      candidateSites.push({
        x: spawnX,
        y: tier.y - dartH,
        w: dartW,
        h: dartH,
        facing: dropX <= spawnX ? -1 : 1,
        tier: tier.tier,
        patrolMinX: seg.x + 8,
        patrolMaxX: seg.x + seg.w - dartW - 8
      });
    }
  }

  for (let i = candidateSites.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidateSites[i], candidateSites[j]] = [candidateSites[j], candidateSites[i]];
  }

  const maxCount = stageIndex <= 1 ? 1 : BOOK003_CFG.maxDartmenPerFloor;
  const chosen = candidateSites.slice(0, maxCount);

  for (const site of chosen) {
    scr.enemies.push({
      kind: "dartman",
      x: site.x,
      y: site.y,
      w: site.w,
      h: site.h,
      vx: 0,
      vy: 0,
      hp: 38,
      maxHp: 38,
      atk: 7,
      contactDamage: 0,
      scoreValue: 400,
      facing: site.facing,
      state: "PATROL",
      stateTimer: 0,
      animTimer: 0,
      shootCooldown: 0.45,
      hurtTimer: 0,
      stunTimer: 0,
      deadTimer: 0,
      alive: true,
      tier: site.tier,
      patrolMinX: site.patrolMinX,
      patrolMaxX: site.patrolMaxX
    });
  }
}

function populateLandscapePickups003(scr, rng, stageIndex = 0) {
  scr.pickups = [];
  scr.enemies = [];
  scr.darts = [];
  scr.mucusBalls = [];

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

  if (scr.roomType !== "START") {
    spawnSnakesOnNarrowEdges003(scr, rng);
    spawnScorpionsOnOpenPlatforms003(scr, rng, stageIndex);
    spawnDartmenOnPlatforms003(scr, rng, stageIndex);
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
  const W = BOOK003_CFG.worldW;
  const H = 720; // Open subterranean Sand Worm Boss Lair (headroom for 70%-larger boss + dodging ledges)
  const innerLeft = BOOK003_CFG.wallW;
  const innerRight = W - BOOK003_CFG.wallW;
  const bottomFloorY = H - BOOK003_CFG.floorH;
  const diffMult = (typeof setup !== "undefined" && setup.difficulty === "ULTIMATE")
    ? 1.45
    : ((typeof setup !== "undefined" && setup.difficulty === "HARD") ? 1.2 : 1.0);

  // 70% larger Sand Worm Boss (base ~128x62 -> 216x104 hitbox, 248x116 rendered sprite)
  const bossW = 216;
  const bossH = 104;
  const bossHp = Math.round(1600 * diffMult);

  const solids = [
    { x: 0, y: 0, w: W, h: BOOK003_CFG.ceilingH, isBoundary: true },
    { x: 0, y: 0, w: BOOK003_CFG.wallW, h: H, isBoundary: true },
    { x: innerRight, y: 0, w: BOOK003_CFG.wallW, h: H, isBoundary: true },
    { x: 0, y: bottomFloorY, w: W, h: BOOK003_CFG.floorH, isBottomFloor: true },
    // Elevated side ledges for dodging low mucus volleys
    { x: innerLeft, y: bottomFloorY - 148, w: 148, h: BOOK003_CFG.shelfH, isNarrow: false },
    { x: innerRight - 148, y: bottomFloorY - 148, w: 148, h: BOOK003_CFG.shelfH, isNarrow: false }
  ];

  const scr = {
    id: `boss_003_${transitions || 10}`,
    stageId: BOOK003_CFG.stageId,
    roomType: "BOSS",
    bgTemplate: "bg004",
    worldW: W,
    worldH: H,
    solids,
    oneWay: [],
    ladders: [],
    darts: [],
    mucusBalls: [],
    pickups: [],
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
      {
        kind: "sandworm",
        isBoss: true,
        name: "SAND WORM 沙蟲巨獸",
        x: innerRight - bossW - 26,
        y: bottomFloorY - bossH,
        w: bossW,
        h: bossH,
        vx: 0,
        vy: 0,
        hp: bossHp,
        maxHp: bossHp,
        atk: 24,
        contactDamage: 18,
        scoreValue: 5000,
        facing: -1,
        state: "WALK",
        stateTimer: 0,
        animTimer: 0,
        shootCooldown: 1.5,
        shootTimer: 0,
        hurtTimer: 0,
        stunTimer: 0,
        deathTimer: 0,
        alive: true,
        floorY: bottomFloorY,
        patrolMinX: innerLeft + 14,
        patrolMaxX: innerRight - bossW - 14
      }
    ]
  };

  return scr;
}

function generateVault003() {
  const rng = createRng003(BOOK003_CFG.vaultSeed * 37 + BOOK003_CFG.vaultStageIndex * 1013);
  const scr = buildSandMaze003(rng, { isStartRoom: false });
  scr.roomType = "TREASURE";
  scr.isFinal = true;
  scr.enemies = [];
  scr.pickups = [];
  scr.darts = [];
  scr.mucusBalls = [];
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
