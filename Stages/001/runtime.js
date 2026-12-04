// Stages/001/runtime.js // Updated: 2026-12-04 (Wired to procgen001.js + physics001.js)
"use strict";

function ubPrepareStage001Defaults() {
  if (typeof STAGE_001_DEFAULT !== "undefined" && STAGE_001_DEFAULT) {
    STAGE_001_DEFAULT.stageName = UBAssetIO.book1.definition.stageName;
    STAGE_001_DEFAULT.bgm = UBAssetIO.book1.bgm;
    if (Array.isArray(STAGE_001_DEFAULT.screens)) {
      ensureStartScreenAlien(STAGE_001_DEFAULT.screens[0]);
    }
  }
}

let ubStage001LoadSerial = 0;

async function initStage001() {
  if (typeof stageManager === "undefined" || !stageManager) return;

  const manager = stageManager;
  const serial = ++ubStage001LoadSerial;
  const defaults = typeof STAGE_001_DEFAULT !== "undefined" ? STAGE_001_DEFAULT : null;
  const wasAnotherBook = manager.stageFolder &&
    UBAssetIO.folderURL(manager.stageFolder) !== UBAssetIO.dir001;

  manager.stageFolder = UBAssetIO.folder001;
  if (wasAnotherBook || !manager.data) manager.data = defaults;
  const initialData = manager.data;

  if (initialData) {
    if (!initialData.stageName) initialData.stageName = UBAssetIO.book1.definition.stageName;
    if (!initialData.bgm) initialData.bgm = UBAssetIO.book1.bgm;
    if (Array.isArray(initialData.screens)) {
      ensureStartScreenAlien(initialData.screens[0]);
    }
  }

  if (!manager.bgmAudio || wasAnotherBook) {
    if (manager.bgmAudio) manager.bgmAudio.pause();
    manager.bgmAudio = createStage001BgmAudio(
      resolveStageBgmPath(manager.stageFolder, initialData?.bgm)
    );
  }

  let parsed = null;
  try {
    const res = await fetch(UBAssetIO.book1.layoutURL, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    if (json && Array.isArray(json.screens) && json.screens.length) {
      parsed = json;
    }
  } catch (error) {
    console.warn("[assets] Book 001 layout unavailable; using current/default data.", error);
  }

  if (
    serial !== ubStage001LoadSerial ||
    manager !== stageManager ||
    manager.data !== initialData ||
    !manager.stageFolder ||
    UBAssetIO.folderURL(manager.stageFolder) !== UBAssetIO.dir001
  ) return;

  if (parsed) {
    manager.data = {
      ...defaults,
      ...parsed,
      stageName: parsed.stageName || parsed.title || UBAssetIO.book1.definition.stageName,
      bgm: parsed.bgm || UBAssetIO.book1.bgm
    };
  }

  const data = manager.data;
  if (!data) return;

  const screens = Array.isArray(data.screens) ? data.screens : [];
  if (screens.length) ensureStartScreenAlien(screens[0]);

  if (
    typeof game !== "undefined" && game && game.activeScreen &&
    game.roomType === "START" && game.transitions === 0 &&
    typeof hero !== "undefined" && hero && !hero.hasMissileHat
  ) {
    ensureStartScreenAlien(game.activeScreen);
  }

  const readBackground = UBAssetIO.roomBackgroundReader(
    UBAssetIO.book1, STAGE_001_BG_TEMPLATES
  );
  manager.bgImages = {};
  screens.forEach((scr, idx) => {
    if (!scr) return;
    const image = readBackground(scr);
    if (image) manager.bgImages[scr.id || scr.file || String(idx)] = image;
  });

  const bgmURL = resolveStageBgmPath(manager.stageFolder, data.bgm);
  if (!manager.bgmAudio || manager.bgmAudio.src !== bgmURL) {
    if (manager.bgmAudio) manager.bgmAudio.pause();
    manager.bgmAudio = createStage001BgmAudio(bgmURL);
  }
  SFX.syncBgm();
}

const stage001Generators = {
  generateStart: () => buildStartingScreen001(),
  generateFloor: (seed, floor) => generateProceduralScreen001(seed, floor),
  generateBoss: (floor) => generateBossScreen001(floor),
  generateVault: () => generateTreasureScreen001(game.transitions)
};

(globalThis.UBBookRuntimes ||= new Map()).set("001", {
  monsterFiles: {
    "blade": "blade.jpeg",
    "knifer": "knifer.png",
    "giant": "giant.jpeg"
  },

  generators: stage001Generators,

  physics: {
    isActive: (scr) => String((scr && scr.stageId) || game.stageId || "001") === "001",
    onEnemyDamaged: (enemy) => onEnemyDamaged001(enemy),
    stepEnemy: (e, scr, atkMult, playerSawEnemy) => stepEnemy001(e, scr, atkMult, playerSawEnemy)
  },

  sprites(p) {
    return {
      blade: loadGroundEnemySprite([p.monsters.blade], 0.785),
      knifer: loadGroundEnemySprite([p.monsters.knifer], 1.0),
      treasureSheet: loadTreasureSheetSprite(
        UBAssetIO.variants(p.asset, "treasure", [".jpeg", ".jpg", ".png"])
      )
    };
  }
});

if (globalThis.UBBooks?.registerCartridge) {
  globalThis.UBBooks.registerCartridge("001", {
    mode: "CLASSIC_ACTION",
    initStage: () => initStage001(),
    generators: stage001Generators
  });
}
