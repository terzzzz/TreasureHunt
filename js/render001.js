// js/render001.js //
"use strict";

window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};

/**
 * Looks up the loaded background image asset for a Book 001 screen by screen ID or template key.
 */
function resolveStage001Bg(scr) {
  if (!scr) return null;
  if (typeof stageManager !== "undefined" && stageManager.bgImages) {
    const byId = stageManager.bgImages[scr.id];
    if (byId && byId.loaded) return byId;
  }
  if (typeof STAGE_001_BG_TEMPLATES !== "undefined") {
    const tplKey = scr.bgTemplate || "bg001";
    const tplImg = STAGE_001_BG_TEMPLATES[tplKey] || STAGE_001_BG_TEMPLATES.bg001;
    if (tplImg && tplImg.loaded) return tplImg;
    for (const img of Object.values(STAGE_001_BG_TEMPLATES)) {
      if (img && img.loaded) return img;
    }
  }
  if (typeof stageManager !== "undefined" && stageManager.bgImages) {
    for (const img of Object.values(stageManager.bgImages)) {
      if (img && img.loaded) return img;
    }
  }
  return null;
}

window.STAGE_RENDERERS["001"] = {
  /**
   * Returns `true` when `scr` uses a dark dungeon background image rather than plain notebook paper.
   */
  isDarkDungeon(scr) {
    return Boolean(resolveStage001Bg(scr));
  },

  /**
   * Draws the Book 001 notebook spread, torchlit dungeon background, and header bar.
   */
  drawBack(scr) {
    const customBg = resolveStage001Bg(scr);
    const isDark = Boolean(customBg);

    drawNotebookPaperBase(scr, isDark, customBg, {
      alpha: 0.68,
      tintRgba: `rgba(251, 146, 60, ${0.04 + Math.sin(game.elapsedTime * 7.5) * 0.02})`
    });

    const stageTitle = (typeof stageManager !== "undefined" && stageManager.data && stageManager.data.stageName)
      ? String(stageManager.data.stageName).toUpperCase()
      : "INK RUINS 遺跡洞窟";
    drawNotebookHeaderOverlay(isDark, stageTitle, "#facc15");
  },

  /**
   * Draws Book 001 platforms, walls, one-way ledges, and ladders.
   */
  drawLandscape(scr) {
    const isDark = Boolean(resolveStage001Bg(scr));
    drawSharedSolidsAndLadders(scr, { dark: isDark, snow: false });
  },

  /**
   * Foreground weather hook (no-op for Book 001).
   */
  drawFront() {
    // Stage 001 has no foreground weather layer
  },

  /**
   * Hook for any future Book 01 exclusive items (return `true` when drawn).
   */
  drawPickup() {
    return false;
  },

  /**
   * Hook for any future Book 01 exclusive enemies (return `true` when drawn).
   */
  drawEnemy() {
    return false;
  }
};
