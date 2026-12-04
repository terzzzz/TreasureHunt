// js/procgen.js // Temporary bridge forwarding un-suffixed calls to 001 / 002
"use strict";

function createEnemyInstance(kind, centerX, floorY, minX, maxX, transitions = 0, isBoss = false) {
  const is002Kind = kind === "wolf" || kind === "alpha_wolf" || kind === "bowman" || kind === "yeti_hand";
  const active002 = typeof game !== "undefined" && String(game.stageId) === "002";
  if ((is002Kind || active002) && typeof createEnemyInstance002 === "function") {
    return createEnemyInstance002(kind, centerX, floorY, minX, maxX, transitions, isBoss);
  }
  return createEnemyInstance001(kind, centerX, floorY, minX, maxX, transitions, isBoss);
}

function getSnowSurfaceY(slopes, x) {
  return typeof getSnowSurfaceY002 === "function" ? getSnowSurfaceY002(slopes, x) : null;
}

function isRoomPassable(room) {
  return isRoomPassable001(room);
}

function generateProceduralScreen(runSeed, stageIndex = 1) {
  return generateProceduralScreen001(runSeed, stageIndex);
}

function generateBossScreen(transitions) {
  return generateBossScreen001(transitions);
}

function generateTreasureScreen(transitions) {
  return generateTreasureScreen001(transitions);
}
