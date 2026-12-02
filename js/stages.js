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

const STAGE_GENERATORS = (() => {
  const stages = {};
  for (const b of globalThis.UBBooks.list()) {
    const id = String(b.id).padStart(3, "0");
    const runtime = globalThis.UBBookRuntimes?.get(id);
    if (!runtime) continue;

    stages[id] = {
      stageId: id,
      stageName: b.stageName,
      bgm: "music/" + b.musicFile,
      maxFloors: MAX_FLOORS,
      ...runtime.generators
    };
  }

  if (!stages["001"]) {
    throw new Error("[stages] Missing default Ink Ruins runtime.");
  }
  return stages;
})();

function getActiveStageGenerator() {
  const id = String((typeof game !== "undefined" && game.stageId) || "001").padStart(3, "0");
  return STAGE_GENERATORS[id] || STAGE_GENERATORS["001"];
}
