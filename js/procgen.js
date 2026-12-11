// js/procgen.js // Shared Procedural Generation Toolkit & Book-Agnostic Dispatcher
"use strict";

const UBProcgen = (() => {
  const DEFAULT_TREASURE_RELICS = Object.freeze([
    { variant: 0, label: "GOLD COIN CHEST",     score: 1500, w: 50, h: 38 },
    { variant: 1, label: "ROYAL JEWEL BOX",     score: 2000, w: 46, h: 38 },
    { variant: 2, label: "CRYSTAL RELIC CHEST", score: 2500, w: 48, h: 38 }
  ]);

  function getHeroSize() {
    return {
      w: (typeof hero !== "undefined" && hero && hero.w) ? hero.w : 34,
      h: (typeof hero !== "undefined" && hero && hero.h) ? hero.h : 56
    };
  }

  function getAttackMultiplier(transitions = 0) {
    if (typeof getCompoundAttackMultiplier === "function") {
      return getCompoundAttackMultiplier(transitions);
    }
    const depth = Math.max(0, Math.min(100, transitions || 0));
    return Math.pow(1.02, depth);
  }

  function normalizeSeed(runSeed) {
    return (typeof runSeed === "number" && Number.isFinite(runSeed))
      ? (runSeed >>> 0)
      : ((Date.now() ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0);
  }

  function hashFloorSeed(floorNum, salt = 0) {
    let h = (Math.floor(floorNum) * 0x9e3779b9) >>> 0;
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return ((h ^ (salt >>> 0)) >>> 0) || 1;
  }

  // Callable Mulberry32 PRNG that also exposes .next(), .int(), .range(), .pick(), .shuffle()
  function createRng(seedInt, ensureNonZero = false) {
    let state = (Number(seedInt) || 0) >>> 0;
    if (ensureNonZero && state === 0) state = 1;

    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    next.seed = state;
    next.next = next;
    next.range = (min, max) => min + next() * (max - min);
    next.int = (min, max) => Math.floor(min + next() * (max - min + 1));
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    next.shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    return next;
  }

  function createRoomBoundaries(worldW, worldH, opts = {}) {
    const ceilingH = opts.ceilingH ?? 28;
    const wallW = opts.wallW ?? 24;
    const isBoundary = Boolean(opts.markBoundary);
    const walls = [
      { x: 0, y: 0, w: worldW, h: ceilingH, ...(isBoundary ? { isBoundary: true } : {}) },
      { x: 0, y: 0, w: wallW, h: worldH, ...(isBoundary ? { isBoundary: true } : {}) },
      { x: worldW - wallW, y: 0, w: wallW, h: worldH, ...(isBoundary ? { isBoundary: true } : {}) }
    ];
    if (opts.floorH) {
      walls.push({
        x: 0,
        y: worldH - opts.floorH,
        w: worldW,
        h: opts.floorH,
        ...(opts.floorExtras || {})
      });
    }
    return walls;
  }

  function createPickup(type, x, y, w, h, extras = null) {
    return {
      type,
      x: Math.round(x),
      y: Math.round(y),
      w,
      h,
      collected: false,
      ...(extras || {})
    };
  }

  function getTreasureRelics() {
    return typeof TREASURE_RELIC_DEFS !== "undefined" ? TREASURE_RELIC_DEFS : DEFAULT_TREASURE_RELICS;
  }

  function createTreasurePickup(def, centerX, floorY) {
    return createPickup("treasure", centerX - def.w * 0.5, floorY - def.h, def.w, def.h, {
      treasureVariant: def.variant,
      label: def.label,
      scoreValue: def.score
    });
  }

  function createHatAlien(x, floorY) {
    const w = 44;
    const h = 76;
    return {
      kind: "alien",
      name: "頂帽大炮",
      x: Math.round(x),
      y: Math.round(floorY - h),
      w,
      h,
      vx: 0,
      vy: 0,
      hp: 60,
      maxHp: 60,
      facing: -1,
      hasFiredCannon: false,
      cannonWindingUp: false,
      cannonWindupTimer: 0,
      alive: true
    };
  }

  function createEnemyBase(overrides) {
    return {
      vx: 0,
      vy: 0,
      facing: -1,
      animTimer: 0,
      hurtTimer: 0,
      stunTimer: 0,
      alive: true,
      ...overrides
    };
  }

  function getRuntime(stageId) {
    const id = String(
      stageId || (typeof game !== "undefined" && game.stageId) || "001"
    ).padStart(3, "0");
    return (
      globalThis.UBBookRuntimes?.get?.(id) ||
      globalThis.UBBooks?.getCartridge?.(id) ||
      null
    );
  }

  function registerBookProcgen(stageId, hooks) {
    const id = String(stageId).padStart(3, "0");
    const map = (globalThis.UBBookRuntimes ||= new Map());
    const rt = map.get(id) || { id };
    Object.assign(rt, hooks);
    map.set(id, rt);
    return rt;
  }

  return Object.freeze({
    getHeroSize,
    getAttackMultiplier,
    normalizeSeed,
    hashFloorSeed,
    createRng,
    createRoomBoundaries,
    createPickup,
    getTreasureRelics,
    createTreasurePickup,
    createHatAlien,
    createEnemyBase,
    getRuntime,
    registerBookProcgen
  });
})();

globalThis.UBProcgen = UBProcgen;

// -----------------------------------------------------------------------------
// Book-Agnostic Global Bridges (Zero Hardcoded Book IDs)
// -----------------------------------------------------------------------------

function createEnemyInstance(kind, centerX, floorY, minX, maxX, transitions = 0, isBoss = false) {
  const activeRt = UBProcgen.getRuntime();
  if (typeof activeRt?.createEnemy === "function" && (!activeRt.ownsEnemyKind || activeRt.ownsEnemyKind(kind, isBoss))) {
    return activeRt.createEnemy(kind, centerX, floorY, minX, maxX, transitions, isBoss);
  }

  if (globalThis.UBBookRuntimes instanceof Map) {
    for (const rt of globalThis.UBBookRuntimes.values()) {
      if (typeof rt?.ownsEnemyKind === "function" && rt.ownsEnemyKind(kind, isBoss) && typeof rt.createEnemy === "function") {
        return rt.createEnemy(kind, centerX, floorY, minX, maxX, transitions, isBoss);
      }
    }
  }

  if (typeof activeRt?.createEnemy === "function") {
    return activeRt.createEnemy(kind, centerX, floorY, minX, maxX, transitions, isBoss);
  }

  const defaultRt = UBProcgen.getRuntime("001");
  return typeof defaultRt?.createEnemy === "function"
    ? defaultRt.createEnemy(kind, centerX, floorY, minX, maxX, transitions, isBoss)
    : null;
}

function getSnowSurfaceY(slopes, x) {
  const activeRt = UBProcgen.getRuntime();
  if (typeof activeRt?.sampleSurfaceY === "function") {
    return activeRt.sampleSurfaceY(slopes, x);
  }
  if (globalThis.UBBookRuntimes instanceof Map) {
    for (const rt of globalThis.UBBookRuntimes.values()) {
      if (typeof rt?.sampleSurfaceY === "function") {
        return rt.sampleSurfaceY(slopes, x);
      }
    }
  }
  return null;
}

function isRoomPassable(room) {
  const rt = UBProcgen.getRuntime(room?.stageId) || UBProcgen.getRuntime("001");
  return typeof rt?.isRoomPassable === "function" ? rt.isRoomPassable(room) : true;
}

function generateProceduralScreen(runSeed, stageIndex = 1) {
  const gen = typeof getActiveStageGenerator === "function" ? getActiveStageGenerator() : null;
  if (gen && typeof gen.generateFloor === "function") {
    return gen.generateFloor(runSeed, stageIndex);
  }
  const rt = UBProcgen.getRuntime("001");
  return rt?.generators?.generateFloor ? rt.generators.generateFloor(runSeed, stageIndex) : null;
}

function generateBossScreen(transitions) {
  const gen = typeof getActiveStageGenerator === "function" ? getActiveStageGenerator() : null;
  if (gen && typeof gen.generateBoss === "function") {
    return gen.generateBoss(transitions);
  }
  const rt = UBProcgen.getRuntime("001");
  return rt?.generators?.generateBoss ? rt.generators.generateBoss(transitions) : null;
}

function generateTreasureScreen(transitions) {
  const gen = typeof getActiveStageGenerator === "function" ? getActiveStageGenerator() : null;
  if (gen && typeof gen.generateVault === "function") {
    return gen.generateVault(transitions);
  }
  const rt = UBProcgen.getRuntime("001");
  return rt?.generators?.generateVault ? rt.generators.generateVault(transitions) : null;
}
