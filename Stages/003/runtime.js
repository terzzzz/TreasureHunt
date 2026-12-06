// Stages/003/runtime.js // Created: 2026-12-06
"use strict";

const stage003Generators = {
  generateStart: (runSeed) => generateStart003(runSeed),
  generateFloor: (runSeed, stageIndex) => generateFloor003(runSeed, stageIndex),
  generateBoss: (transitions) => generateBoss003(transitions),
  generateVault: () => generateVault003()
};

(globalThis.UBBookRuntimes ||= new Map()).set("003", {
  monsterFiles: {},

  get renderer() {
    return (typeof window !== "undefined" ? window.STAGE_RENDERERS?.["003"] : null) || null;
  },

  generators: stage003Generators,

  physics: {
    isActive: (scr) => isSandStageActive003(scr),
    stepEnemy: (e, scr, atkMult, playerSawEnemy) => stepEnemy003(e, scr, atkMult, playerSawEnemy),
    stepWeather: (scr) => stepWeather003(scr)
  },

  sprites() {
    return {};
  }
});

if (globalThis.UBBooks?.registerCartridge) {
  globalThis.UBBooks.registerCartridge("003", {
    mode: "CLASSIC_ACTION",
    generators: stage003Generators
  });
}
