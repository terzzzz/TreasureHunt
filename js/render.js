// js/render.js // Updated: 2026-12-08 (Dark-Screen Room Load Gate + Instant Camera Snap + Stage Pickup Priority)
"use strict";

window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};

/**
 * Unwraps an asset entry (`{ canvas, img }` or raw `HTMLImageElement`/`HTMLCanvasElement`).
 */
function unwrapRenderDrawable(entry) {
  if (!entry) return null;
  if (entry.canvas) return entry.canvas;
  if (entry.img) return entry.img;
  if (entry instanceof HTMLImageElement || entry instanceof HTMLCanvasElement) return entry;
  return null;
}

/**
 * Records the active world-to-canvas `DOMMatrix` so post-world overlays
 * (such as the `blind` trait sight mask) align 1:1 with camera pan and zoom.
 */
function captureWorldTransformMatrix() {
  if (typeof ctx !== "undefined" && ctx && typeof ctx.getTransform === "function") {
    window._ubLastWorldMatrix = ctx.getTransform();
  }
}

// ============================================================================
// PORTRAIT / MOBILE CAMERA CONTROLLER (Governs visible viewport without altering rooms)
// ============================================================================

const GAME_CAMERA = {
  x: 0,
  y: 0,
  viewW: 984,
  viewH: 621,
  isPortrait: false,
  _lastScr: null,
  _wasInGameplay: false
};

/**
 * Immediately snaps `GAME_CAMERA.x` (and `GAME_CAMERA.y` for tall rooms) onto the hero
 * so the camera never starts at `(0, 0)` and visibly pans/zooms across the room on frame 0.
 */
function snapCameraToHero(scr) {
  const worldW = (scr && scr.worldW) || (typeof game !== "undefined" && game.worldW) || (typeof W === "number" ? W : 984);
  const worldH = (scr && scr.worldH) || (typeof game !== "undefined" && game.worldH) || (typeof H === "number" ? H : 621);
  const viewW = GAME_CAMERA.viewW;
  const viewH = GAME_CAMERA.viewH;

  if (typeof hero !== "undefined" && hero && Number.isFinite(hero.x)) {
    if (viewW < worldW) {
      const lookAhead = (hero.facing === -1 ? -1 : 1) * 44;
      const focusX = hero.x + (hero.w || 36) * 0.5 + lookAhead;
      GAME_CAMERA.x = Math.max(0, Math.min(worldW - viewW, focusX - viewW * 0.5));
    } else {
      GAME_CAMERA.x = 0;
    }

    if (worldH > viewH && Number.isFinite(hero.y)) {
      const focusY = hero.y + (hero.h || 54) * 0.5 + 48;
      GAME_CAMERA.y = Math.max(0, Math.min(worldH - viewH, focusY - viewH * 0.45));
      if (scr) scr._camY003 = GAME_CAMERA.y;
    }
  }
}

/**
 * Syncs the camera viewport and canvas resolution to the current orientation and game state.
 * Menus stay zoomed out to the full 984x621 notebook spread; active gameplay zooms into a
 * portrait-friendly horizontal window on portrait screens and preserves vertical scroll for
 * tall rooms (such as Book 3).
 */
function syncCameraViewport() {
  const scr = typeof game !== "undefined" ? game.activeScreen : null;
  const worldW = (scr && scr.worldW) || (typeof game !== "undefined" && game.worldW) || (typeof W === "number" ? W : 984);
  const worldH = (scr && scr.worldH) || (typeof game !== "undefined" && game.worldH) || (typeof H === "number" ? H : 621);
  const state = typeof game !== "undefined" ? game.state : "TITLE";
  const inGameplay = state === "PLAY" || state === "VICTORY_WALK";

  if (typeof game !== "undefined" && game) {
    game.worldW = worldW;
    game.worldH = worldH;
  }

  GAME_CAMERA.isPortrait = window.innerHeight > window.innerWidth;

  const baseH = typeof H === "number" ? H : 621;
  let targetW = worldW;
  let targetH = Math.min(worldH, baseH);

  if (GAME_CAMERA.isPortrait && inGameplay && typeof canvas !== "undefined" && canvas) {
    const rect = canvas.getBoundingClientRect();
    const aspect = rect.width > 0 && rect.height > 0
      ? rect.width / rect.height
      : (window.innerWidth / Math.max(1, window.innerHeight));

    const minPlayableW = 460;
    if (aspect >= minPlayableW / baseH) {
      targetH = baseH;
      targetW = Math.max(minPlayableW, Math.min(worldW, Math.round(baseH * aspect)));
    } else {
      targetW = minPlayableW;
      targetH = Math.min(920, Math.round(minPlayableW / Math.max(0.45, aspect)));
    }
  }

  GAME_CAMERA.viewW = targetW;
  GAME_CAMERA.viewH = targetH;

  if (typeof canvas !== "undefined" && canvas && (canvas.width !== targetW || canvas.height !== targetH)) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const isNewRoom = inGameplay && (scr !== GAME_CAMERA._lastScr || !GAME_CAMERA._wasInGameplay);
  if (isNewRoom) {
    GAME_CAMERA._lastScr = scr;
    snapCameraToHero(scr);
    if (typeof window !== "undefined" && window.StageLoadGate) {
      window.StageLoadGate.onRoomStart(scr);
    }
  } else if (!inGameplay) {
    GAME_CAMERA._lastScr = null;
  }
  GAME_CAMERA._wasInGameplay = inGameplay;

  if (!inGameplay || targetW >= worldW) {
    GAME_CAMERA.x = 0;
  } else {
    GAME_CAMERA.x = Math.max(0, Math.min(worldW - targetW, GAME_CAMERA.x));
  }

  if (!inGameplay) {
    GAME_CAMERA.y = 0;
  } else if (targetH > worldH) {
    GAME_CAMERA.y = -Math.round((targetH - worldH) * 0.5);
  } else if (worldH > targetH) {
    GAME_CAMERA.y = Math.max(0, Math.min(worldH - targetH, GAME_CAMERA.y || 0));
  } else {
    GAME_CAMERA.y = 0;
  }
}

// ============================================================================
// ROOM-LOAD BLACKOUT & ASSET READINESS GATE (Books 001, 002, 003+)
// Keeps a full-viewport dark screen until stage backgrounds, pickup .jpeg sprites,
// and zoomed camera framing are all ready.
// ============================================================================

function getActiveStageId000(scr) {
  return String(
    (scr && scr.stageId) ||
    (typeof game !== "undefined" && (game.stageId || game.stage)) ||
    (typeof getCurrentStageFolderKey === "function" ? getCurrentStageFolderKey() : "001")
  ).padStart(3, "0");
}

function areImageMapEntriesReady(mapObj, preferredKey = null) {
  if (!mapObj || typeof mapObj !== "object") return true;
  const entries = preferredKey && mapObj[preferredKey]
    ? [mapObj[preferredKey]]
    : Object.values(mapObj);

  for (const entry of entries) {
    if (!entry) continue;
    if (entry.failed || entry.status === "missing" || entry.status === "error") continue;
    if (entry.canvas) continue;
    const img = entry.img || (entry instanceof HTMLImageElement ? entry : null);
    if (img) {
      if (img._loadFailed) continue;
      if (!img.complete || (img.naturalWidth || 0) <= 0) return false;
    } else if (entry.loaded === false) {
      return false;
    }
  }
  return true;
}

window.StageLoadGate = (() => {
  const trackedImages = new Set();
  const extraChecks = new Set();
  let lastScreenRef = null;
  let roomStartMs = performance.now();
  let settledFrames = 0;

  function track(img) {
    if (img && typeof img === "object") {
      trackedImages.add(img);
    }
    return img;
  }

  function registerCheck(fn) {
    if (typeof fn === "function") {
      extraChecks.add(fn);
    }
  }

  function onRoomStart(scr) {
    lastScreenRef = scr || null;
    roomStartMs = performance.now();
    settledFrames = 0;
  }

  function areSharedPickupsAndBgsReady(scr) {
    const stageId = getActiveStageId000(scr);

    // 1. Check stage backgrounds across Books 001 / 002 / 003
    const bgKey = scr?.bgTemplate || null;
    if (typeof STAGE_BG_IMAGES !== "undefined" && STAGE_BG_IMAGES?.[stageId]) {
      if (!areImageMapEntriesReady(STAGE_BG_IMAGES[stageId], bgKey)) return false;
    }
    if (typeof STAGE_ASSETS !== "undefined" && STAGE_ASSETS?.[stageId]?.bgs) {
      if (!areImageMapEntriesReady(STAGE_ASSETS[stageId].bgs, bgKey)) return false;
    }
    if (typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES?.stageBgs?.[stageId]) {
      if (!areImageMapEntriesReady(EXTRA_SPRITES.stageBgs[stageId], bgKey)) return false;
    }

    // 2. Kick off & wait for stage pickup .jpeg sprites (e.g. coins.jpeg in Books 001–003)
    if (typeof getStageCoinsCanvas === "function") {
      getStageCoinsCanvas();
    }
    if (typeof _stageCoinsCache !== "undefined" && _stageCoinsCache?.[stageId]) {
      const coinEntry = _stageCoinsCache[stageId];
      if (coinEntry.status === "loading") return false;
      if (coinEntry.img && !coinEntry.img._loadFailed && (!coinEntry.img.complete || (coinEntry.img.naturalWidth || 0) <= 0)) {
        return false;
      }
    }

    // 3. Check any active pickups in the room (chicken .jpeg, hat, treasure chests)
    for (const p of (scr?.pickups || [])) {
      if (!p || p.collected) continue;
      if (p.type === "chicken" && typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.chicken) {
        const spr = EXTRA_SPRITES.chicken;
        if (!spr.loaded && !spr.failed) return false;
        if (spr.loaded && !spr.canvas && !spr._cleanFailed && typeof cleanChickenSprite === "function") {
          cleanChickenSprite(spr);
        }
      } else if (p.type === "hat" && typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.hat) {
        if (!EXTRA_SPRITES.hat.loaded && !EXTRA_SPRITES.hat.failed) return false;
      } else if (p.type === "treasure" && typeof EXTRA_SPRITES !== "undefined") {
        if (EXTRA_SPRITES.treasureSheet && !EXTRA_SPRITES.treasureSheet.loaded && !EXTRA_SPRITES.treasureSheet.failed) {
          return false;
        }
        if (EXTRA_SPRITES.treasure && !EXTRA_SPRITES.treasure.loaded && !EXTRA_SPRITES.treasure.failed) {
          return false;
        }
      }
    }

    return true;
  }

  function isReady(scr) {
    const state = typeof game !== "undefined" ? game.state : "TITLE";
    const inGameplay = state === "PLAY" || state === "VICTORY_WALK";
    if (!inGameplay || !scr) return true;

    if (scr !== lastScreenRef) {
      onRoomStart(scr);
    }

    // Hard 1.4s ceiling so a missing asset never soft-locks the screen
    if (performance.now() - roomStartMs > 1400) return true;

    for (const img of trackedImages) {
      if (img._loadFailed) continue;
      if (!img.complete || (img.naturalWidth || 0) <= 0) {
        settledFrames = 0;
        return false;
      }
    }

    if (!areSharedPickupsAndBgsReady(scr)) {
      settledFrames = 0;
      return false;
    }

    for (const checkFn of extraChecks) {
      if (!checkFn(scr)) {
        settledFrames = 0;
        return false;
      }
    }

    // Hold dark screen for 2 settled frames after assets decode so camera zoom/pan is already applied
    settledFrames++;
    return settledFrames >= 2;
  }

  function drawCurtainIfLoading(targetCtx, scr) {
    if (!targetCtx || !targetCtx.canvas) return false;
    if (isReady(scr)) return false;

    const elapsedMs = performance.now() - roomStartMs;
    targetCtx.save();
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.fillStyle = "#080604";
    targetCtx.fillRect(0, 0, targetCtx.canvas.width, targetCtx.canvas.height);

    if (elapsedMs > 180) {
      targetCtx.fillStyle = "rgba(254, 243, 199, 0.72)";
      targetCtx.font = "bold 13px sans-serif";
      targetCtx.textAlign = "center";
      targetCtx.fillText("LOADING...", targetCtx.canvas.width * 0.5, targetCtx.canvas.height * 0.5);
    }
    targetCtx.restore();
    return true;
  }

  return { track, registerCheck, onRoomStart, isReady, drawCurtainIfLoading };
})();

/**
 * Smoothly tracks the hero horizontally with a slight look-ahead in their facing direction.
 */
function updateCameraFollow(dt = 1 / 60) {
  const worldW = (typeof game !== "undefined" && game.worldW) || (typeof W === "number" ? W : 984);
  const viewW = GAME_CAMERA.viewW;

  if (viewW >= worldW || typeof hero === "undefined" || !hero || !Number.isFinite(hero.x)) {
    GAME_CAMERA.x = 0;
    return;
  }

  const lookAhead = (hero.facing === -1 ? -1 : 1) * 44;
  const focusX = hero.x + (hero.w || 36) * 0.5 + lookAhead;
  const targetX = Math.max(0, Math.min(worldW - viewW, focusX - viewW * 0.5));
  const lerp = 1 - Math.pow(0.0012, Math.max(0.001, dt));
  GAME_CAMERA.x += (targetX - GAME_CAMERA.x) * lerp;
}

/**
 * Begins world-space camera translation. Call before drawing background, terrain, and entities.
 */
function beginWorldCamera() {
  syncCameraViewport();
  if (GAME_CAMERA.y < 0) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, GAME_CAMERA.viewW, GAME_CAMERA.viewH);
  }
  ctx.save();
  ctx.translate(-Math.round(GAME_CAMERA.x), -Math.round(GAME_CAMERA.y));
  captureWorldTransformMatrix();
}

/**
 * Ends world-space camera translation so HUD overlays draw in fixed screen coordinates,
 * while maintaining the full-screen dark curtain if the current room is still loading.
 */
function endWorldCamera() {
  captureWorldTransformMatrix();
  ctx.restore();

  const scr = typeof game !== "undefined" ? game.activeScreen : null;
  if (typeof ctx !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.drawCurtainIfLoading(ctx, scr);
  }
}

/**
 * Converts a mouse/touch client position on `canvas` into world-space `(x, y)` coordinates,
 * accounting for portrait camera panning.
 */
function screenToWorldPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / Math.max(1, rect.width);
  const scaleY = canvas.height / Math.max(1, rect.height);
  return {
    x: (clientX - rect.left) * scaleX + GAME_CAMERA.x,
    y: (clientY - rect.top) * scaleY + GAME_CAMERA.y
  };
}

/**
 * Resolves the registered stage renderer module for `scr` (defaulting to stage `"001"`).
 */
function getActiveStageRenderer(scr) {
  const id = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "001").padStart(3, "0");
  const rt = globalThis.UBBookRuntimes?.get?.(id);
  return (rt && rt.renderer) || window.STAGE_RENDERERS[id] || window.STAGE_RENDERERS["001"];
}

/**
 * Invokes the active stage renderer's background pass (`drawBack`).
 */
function drawStageBack(scr) {
  captureWorldTransformMatrix();
  const renderer = getActiveStageRenderer(scr);
  if (renderer && typeof renderer.drawBack === "function") {
    renderer.drawBack(scr);
  } else if (scr) {
    drawNotebookPaperBase(scr, false, null);
    drawNotebookHeaderOverlay(false);
  }
}

/**
 * Invokes the active stage renderer's terrain and mid-ground pass (`drawLandscape`).
 */
function drawStageLandscape(scr) {
  captureWorldTransformMatrix();
  const renderer = getActiveStageRenderer(scr);
  if (renderer && typeof renderer.drawLandscape === "function") {
    renderer.drawLandscape(scr);
  } else if (scr) {
    drawSharedSolidsAndLadders(scr, { dark: false, snow: false });
  }
}

/**
 * Invokes the active stage renderer's foreground weather/overlay pass (`drawFront`)
 * and enforces the dark loading screen until all room assets and pickups are ready.
 */
function drawStageFront(scr) {
  captureWorldTransformMatrix();
  const renderer = getActiveStageRenderer(scr);
  if (renderer && typeof renderer.drawFront === "function") renderer.drawFront(scr);

  if (typeof ctx !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.drawCurtainIfLoading(ctx, scr);
  }
}

/**
 * Draws both the background and landscape layers for the active screen.
 */
function drawActiveScreenBackground(scr) {
  drawStageBack(scr);
  drawStageLandscape(scr);
}

// ============================================================================
// SHARED NOTEBOOK PAPER, HEADER & PLATFORM HELPERS (Used by render001 / 002 / ...)
// ============================================================================

/**
 * Renders the two-page open notebook spread with optional custom background art, color tint,
 * ruled page lines, page numbers, and center spine crease.
 */
function drawNotebookPaperBase(scr, isDarkDungeon, customBg, opts = {}) {
  const worldW = (typeof game !== "undefined" && game.worldW) || W;
  const worldH = (typeof game !== "undefined" && game.worldH) || H;

  const grad = ctx.createLinearGradient(0, 0, worldW, 0);
  if (Array.isArray(opts.fallbackStops)) {
    for (const [stop, color] of opts.fallbackStops) {
      grad.addColorStop(stop, color);
    }
  } else {
    grad.addColorStop(0.00, "#ede7d8");
    grad.addColorStop(0.47, "#f7f4eb");
    grad.addColorStop(0.50, "#d8d0be");
    grad.addColorStop(0.53, "#f7f4eb");
    grad.addColorStop(1.00, "#ede7d8");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, worldW, worldH);

  const bgDrawable = unwrapRenderDrawable(customBg);
  if (bgDrawable) {
    ctx.save();
    ctx.globalAlpha = opts.alpha ?? 0.72;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bgDrawable, 0, 0, worldW, worldH);
    ctx.imageSmoothingEnabled = true;

    if (opts.tintRgba) {
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = opts.tintRgba;
      ctx.fillRect(0, 0, worldW, worldH);
    }
    ctx.restore();
  }

  drawRuledPage(0, 0, scr?.pageLeft, true, isDarkDungeon);
  drawRuledPage(HALF_W, 0, scr?.pageRight, false, isDarkDungeon);

  ctx.save();
  ctx.strokeStyle = isDarkDungeon ? "rgba(15, 23, 42, 0.48)" : "rgba(80, 75, 65, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HALF_W, 0);
  ctx.lineTo(HALF_W, worldH);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws horizontal ruled notebook lines, vertical red margin rule, and footer page number
 * on either the left or right half-page.
 */
function drawRuledPage(px, py, pageNum, isLeft, isDarkDungeon = false) {
  const padX = 28;
  const headerY = py + 52;
  const footerY = py + H - 28;
  const lineGap = 24;

  ctx.save();
  ctx.strokeStyle = isDarkDungeon ? "rgba(226, 232, 240, 0.22)" : "rgba(130, 145, 165, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = headerY; y <= footerY; y += lineGap) {
    ctx.moveTo(px + padX, y + 0.5);
    ctx.lineTo(px + HALF_W - padX, y + 0.5);
  }
  ctx.stroke();

  const marginX = isLeft ? (px + padX + 26) : (px + HALF_W - padX - 26);
  ctx.strokeStyle = isDarkDungeon ? "rgba(248, 113, 113, 0.22)" : "rgba(220, 38, 38, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX + 0.5, headerY - 12);
  ctx.lineTo(marginX + 0.5, footerY + 6);
  ctx.stroke();

  if (pageNum !== undefined && pageNum !== null) {
    ctx.fillStyle = isDarkDungeon ? "rgba(226, 232, 240, 0.65)" : "rgba(110, 115, 125, 0.8)";
    ctx.font = "11px monospace";
    ctx.fillText(String(pageNum), isLeft ? px + padX + 6 : px + HALF_W - padX - 24, footerY + 16);
  }
  ctx.restore();
}

/**
 * Renders the top notebook header banner pinned to the active camera viewport so DATE,
 * stage/floor title, and TIME remain readable in both landscape and portrait views.
 */
function drawNotebookHeaderOverlay(
  isDarkDungeon = false,
  stageTitle = "INK RUINS 遺跡洞窟",
  accentColor = "#facc15",
  opts = {}
) {
  const { dateStr, timeStr } = getDeviceDateTimeStrings();
  const bossTitle = opts.bossLabel || "BOSS CHAMBER 首領殿堂 ボス部屋";
  const floorLabel = game.roomType === "BOSS"
    ? bossTitle
    : (game.roomType === "TREASURE"
      ? "TREASURE VAULT 寶物庫 宝物庫"
      : (game.transitions === 0
        ? "ENTRY 入口 入口"
        : `FLOOR ${String(game.transitions).padStart(2, "0")} 層 階`));
  const roomTag = `${stageTitle} — ${floorLabel}`;

  const camX = Math.round(GAME_CAMERA.x || 0);
  const viewW = GAME_CAMERA.viewW || W;
  const compact = viewW < 640;
  const boxMargin = compact ? 12 : 24;
  const textInset = compact ? 18 : 34;

  ctx.save();
  if (isDarkDungeon) {
    ctx.fillStyle = opts.boxFill || "rgba(15, 23, 42, 0.58)";
    ctx.fillRect(camX + boxMargin, 30, viewW - boxMargin * 2, 22);
    ctx.strokeStyle = opts.boxStroke || "rgba(250, 204, 21, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(camX + boxMargin, 30, viewW - boxMargin * 2, 22);
  }

  ctx.fillStyle = isDarkDungeon ? "rgba(226, 232, 240, 0.92)" : "rgba(45, 55, 72, 0.88)";
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";

  ctx.textAlign = "left";
  ctx.fillText(compact ? `DATE: ${dateStr}` : `DATE 日付: ${dateStr}`, camX + textInset, 45);

  ctx.textAlign = "center";
  ctx.fillStyle = isDarkDungeon ? accentColor : "#1e293b";
  ctx.font = compact ? "bold 10.5px sans-serif" : "bold 12px sans-serif";
  ctx.fillText(roomTag, camX + viewW * 0.5, 45);

  ctx.textAlign = "right";
  ctx.fillStyle = isDarkDungeon ? "rgba(226, 232, 240, 0.92)" : "rgba(45, 55, 72, 0.88)";
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";
  ctx.fillText(compact ? `TIME: ${timeStr}` : `TIME 時刻: ${timeStr}`, camX + viewW - textInset, 45);
  ctx.restore();
}

/**
 * Draws solid blocks (including hatched ladder-top blocks), one-way platforms, and climbable
 * ladders using either light notebook ink or dark dungeon/snow palette styling.
 */
function drawSharedSolidsAndLadders(scr, opts = {}) {
  const isDarkDungeon = Boolean(opts.dark);
  const isSnow = Boolean(opts.snow);

  for (const s of (scr?.solids || [])) {
    if (isDarkDungeon) {
      ctx.fillStyle = s.hatched ? "#1c1917" : (isSnow ? "#1e293b" : "#44403c");
      ctx.fillRect(s.x, s.y, s.w, s.h);

      ctx.fillStyle = s.hatched ? "#57534e" : (isSnow ? "#bae6fd" : "#a8a29e");
      ctx.fillRect(s.x, s.y, s.w, 3);

      ctx.strokeStyle = "#0c0a09";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);

      if (!s.hatched && s.w >= 48) {
        ctx.strokeStyle = "rgba(12, 10, 9, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let bx = s.x + 32; bx < s.x + s.w - 8; bx += 32) {
          ctx.moveTo(bx, s.y + 3);
          ctx.lineTo(bx, s.y + s.h);
        }
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = s.hatched ? "#f2ede0" : "#1e293b";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(s.x, s.y, s.w, s.h);

      if (s.hatched) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(s.x, s.y, s.w, s.h);
        ctx.clip();
        ctx.strokeStyle = "rgba(30, 41, 59, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let hx = s.x - s.h; hx < s.x + s.w + s.h; hx += 34) {
          ctx.moveTo(hx + 16, s.y + 4);
          ctx.lineTo(hx - 12, s.y + s.h - 4);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  for (const p of (scr?.oneWay || [])) {
    if (isSnow) {
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(p.x, p.y, p.w, 5);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(p.x, p.y + 5, p.w, 4);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(p.x, p.y, p.w, 9);
    } else {
      ctx.fillStyle = isDarkDungeon ? "#f87171" : "#dc2626";
      ctx.fillRect(p.x, p.y, p.w, 4);
      ctx.fillStyle = isDarkDungeon ? "#b91c1c" : "#dc2626";
      ctx.fillRect(p.x, p.y + 7, p.w, 2.5);
    }
  }

  for (const l of (scr?.ladders || [])) {
    if (isDarkDungeon) {
      ctx.strokeStyle = "#0c0a09";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(l.x + 5, l.y);
      ctx.lineTo(l.x + 5, l.y + l.h);
      ctx.moveTo(l.x + l.w - 5, l.y);
      ctx.lineTo(l.x + l.w - 5, l.y + l.h);
      for (let ry = l.y + 14; ry < l.y + l.h; ry += 22) {
        ctx.moveTo(l.x + 5, ry);
        ctx.lineTo(l.x + l.w - 5, ry);
      }
      ctx.stroke();

      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(l.x + 5, l.y);
      ctx.lineTo(l.x + 5, l.y + l.h);
      ctx.moveTo(l.x + l.w - 5, l.y);
      ctx.lineTo(l.x + l.w - 5, l.y + l.h);
      for (let ry = l.y + 14; ry < l.y + l.h; ry += 22) {
        ctx.moveTo(l.x + 5, ry);
        ctx.lineTo(l.x + l.w - 5, ry);
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(l.x + 5, l.y);
      ctx.lineTo(l.x + 5, l.y + l.h);
      ctx.moveTo(l.x + l.w - 5, l.y);
      ctx.lineTo(l.x + l.w - 5, l.y + l.h);
      for (let ry = l.y + 14; ry < l.y + l.h; ry += 22) {
        ctx.moveTo(l.x + 5, ry);
        ctx.lineTo(l.x + l.w - 5, ry);
      }
      ctx.stroke();
    }
  }
}

// ============================================================================
// EXIT MARK, PICKUPS & ENTITIES (Delegates stage-specific items/foes first)
// ============================================================================

/**
 * Draws the pulsing exit chevron (`• >` on right exits, `< •` on left exits) or the
 * trilingual `FINISH` banner once unlocked.
 */
function drawSubtleExitMark(scr) {
  const exit = scr?.exit;
  if (!exit) return;

  const renderer = getActiveStageRenderer(scr);
  const isDarkDungeon = renderer && typeof renderer.isDarkDungeon === "function"
    ? renderer.isDarkDungeon(scr)
    : false;
  const isLocked = Boolean((exit.lockedUntilBossDead || game.roomType === "BOSS") && !game.bossDefeated);
  if (isLocked) return;

  const worldW = (scr && scr.worldW) || (typeof game !== "undefined" && game.worldW) || (typeof W === "number" ? W : 984);
  const isVault = Boolean(scr.isFinal || exit.label === "VAULT");
  const pulse = 0.65 + Math.sin(game.elapsedTime * 5) * 0.30;
  const wobble = Math.sin(game.elapsedTime * 5) * 3;
  const cx = exit.x + exit.w / 2;
  const isUp = exit.dir === "up" || exit.side === "up" || (exit.w >= exit.h && exit.y < H * 0.72);
  const isLeft = !isUp && (
    exit.dir === "left" ||
    exit.side === "left" ||
    (!exit.dir && !exit.side && cx < worldW * 0.5)
  );

  if (isVault) {
    const dirSign = isLeft ? -1 : 1;
    ctx.save();
    if (typeof game !== "undefined" && game.debug) {
      ctx.strokeStyle = isDarkDungeon ? `rgba(250, 204, 21, ${pulse})` : `rgba(180, 83, 9, ${pulse})`;
      ctx.fillStyle = "rgba(254, 243, 199, 0.28)";
      ctx.lineWidth = 2.5;
      ctx.fillRect(exit.x, exit.y, exit.w, exit.h);
      ctx.strokeRect(exit.x, exit.y, exit.w, exit.h);
    }

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(exit.x - 28, exit.y - 20, exit.w + 56, 17);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(exit.x - 28, exit.y - 20, exit.w + 56, 17);

    ctx.fillStyle = "#facc15";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FINISH 終點 ゴール", cx, exit.y - 8);

    ctx.strokeStyle = isDarkDungeon ? `rgba(250, 204, 21, ${pulse})` : `rgba(217, 119, 6, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + (-4 + wobble) * dirSign, exit.y + exit.h - 32);
    ctx.lineTo(cx + (3 + wobble) * dirSign, exit.y + exit.h - 26);
    ctx.lineTo(cx + (-4 + wobble) * dirSign, exit.y + exit.h - 20);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const cy = isUp ? (exit.y + exit.h * 0.5 + wobble) : (exit.y + exit.h - 26);
  const offsetX = isUp ? 0 : (isLeft ? -wobble : wobble);

  ctx.save();
  ctx.translate(cx + offsetX, cy);
  if (isUp) {
    ctx.rotate(-Math.PI / 2);
  } else if (isLeft) {
    ctx.scale(-1, 1);
  }

  ctx.strokeStyle = isDarkDungeon ? `rgba(250, 204, 21, ${pulse})` : `rgba(30, 41, 59, ${pulse})`;
  ctx.fillStyle = game.bossArmed ? `rgba(239, 68, 68, ${pulse})` : `rgba(250, 204, 21, ${pulse})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.arc(-6, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 6);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders a coin or crown pickup with a pulsing radial glow, diagonal specular sheen sweep,
 * and twinkling four-point sparkles.
 */
function drawShinyCoinPickup(p, bob) {
  const cleanCoins = typeof getStageCoinsCanvas === "function" ? getStageCoinsCanvas() : null;
  const stageKey = typeof getCurrentStageFolderKey === "function" ? getCurrentStageFolderKey() : "001";
  const stageStatus = (typeof _stageCoinsCache !== "undefined" && _stageCoinsCache[stageKey]?.status) || "loading";

  if (!cleanCoins && stageStatus === "missing") {
    const crownSrc = typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.crown?.loaded
      ? unwrapRenderDrawable(EXTRA_SPRITES.crown)
      : null;
    if (crownSrc) {
      ctx.drawImage(crownSrc, p.x, p.y + bob, p.w, p.h);
    } else {
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(p.x + 3, p.y + p.h - 3 + bob);
      ctx.lineTo(p.x + 2, p.y + 5 + bob);
      ctx.lineTo(p.x + 8, p.y + 11 + bob);
      ctx.lineTo(p.x + 13, p.y + 2 + bob);
      ctx.lineTo(p.x + 18, p.y + 11 + bob);
      ctx.lineTo(p.x + 24, p.y + 5 + bob);
      ctx.lineTo(p.x + 23, p.y + p.h - 3 + bob);
      ctx.closePath();
      ctx.stroke();
    }
    return;
  }

  const phaseOffset = p.x * 0.019 + p.y * 0.013;
  const t = game.elapsedTime + phaseOffset;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);

  const aspect = cleanCoins ? (cleanCoins.width / Math.max(1, cleanCoins.height)) : 1.42;
  const drawH = Math.max(p.h * 1.18, 29);
  const drawW = Math.round(drawH * aspect);
  const drawX = Math.round(p.x + (p.w - drawW) * 0.5);
  const drawY = Math.round(p.y + p.h - drawH + bob);
  const cx = drawX + drawW * 0.5;
  const cy = drawY + drawH * 0.52;

  ctx.save();
  const glowR = Math.max(drawW, drawH) * (0.72 + pulse * 0.16);
  const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
  aura.addColorStop(0.0, `rgba(254, 240, 138, ${0.42 + pulse * 0.25})`);
  aura.addColorStop(0.55, `rgba(250, 204, 21, ${0.20 + pulse * 0.14})`);
  aura.addColorStop(1.0, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (cleanCoins && typeof _coinsShineBuffer !== "undefined" && _coinsShineBuffer) {
    const bw = Math.max(1, drawW);
    const bh = Math.max(1, drawH);
    if (_coinsShineBuffer.canvas.width !== bw || _coinsShineBuffer.canvas.height !== bh) {
      _coinsShineBuffer.canvas.width = bw;
      _coinsShineBuffer.canvas.height = bh;
    }

    const sctx = _coinsShineBuffer.ctx;
    sctx.save();
    sctx.globalCompositeOperation = "source-over";
    sctx.clearRect(0, 0, bw, bh);
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(cleanCoins, 0, 0, bw, bh);

    const sweepCycle = (t * 0.62) % 1.0;
    if (sweepCycle < 0.45) {
      const progress = sweepCycle / 0.45;
      const bandCenter = -bw * 0.35 + progress * (bw * 1.70);
      sctx.globalCompositeOperation = "source-atop";
      const sheen = sctx.createLinearGradient(bandCenter - bw * 0.22, 0, bandCenter + bw * 0.22, bh * 0.75);
      sheen.addColorStop(0.0, "rgba(255, 255, 255, 0)");
      sheen.addColorStop(0.5, "rgba(255, 253, 224, 0.82)");
      sheen.addColorStop(1.0, "rgba(255, 255, 255, 0)");
      sctx.fillStyle = sheen;
      sctx.fillRect(0, 0, bw, bh);
    }
    sctx.restore();
    ctx.drawImage(_coinsShineBuffer.canvas, drawX, drawY, bw, bh);
  } else if (cleanCoins) {
    ctx.drawImage(cleanCoins, drawX, drawY, drawW, drawH);
  } else {
    for (const c of [{ ox: -7, oy: 4 }, { ox: 7, oy: 4 }, { ox: 0, oy: -2 }]) {
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx + c.ox, cy + c.oy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (typeof drawFourPointSparkle === "function") {
    for (const sp of [
      { rx: 0.48, ry: 0.22, speed: 3.1, offset: 0.0 },
      { rx: 0.22, ry: 0.56, speed: 2.7, offset: 1.9 },
      { rx: 0.76, ry: 0.60, speed: 3.4, offset: 3.7 }
    ]) {
      const wave = Math.sin(t * sp.speed + sp.offset);
      if (wave > 0.25) {
        const intensity = (wave - 0.25) / 0.75;
        drawFourPointSparkle(drawX + drawW * sp.rx, drawY + drawH * sp.ry, 2.6 + intensity * 3.8, 0.45 + intensity * 0.55);
      }
    }
  }
}

/**
 * Draws three orbiting yellow stun stars above an enemy while `e.stunTimer > 0`.
 */
function drawEnemyStunStars(e) {
  if (!e || !e.alive || (e.stunTimer || 0) <= 0) return;
  const cx = e.x + e.w * 0.5;
  const cy = e.y - 16;
  const t = performance.now() * 0.009;
  ctx.save();
  ctx.fillStyle = "#fde047";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const ang = t + (i * Math.PI * 2) / 3;
    const sx = cx + Math.cos(ang) * 14;
    const sy = cy + Math.sin(ang) * 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Flood-fills and trims any opaque white background on the roast chicken `.jpeg` sprite.
 */
function cleanChickenSprite(spr) {
  if (!spr || spr.canvas || spr._cleanFailed) return;
  try {
    const rawSrc = unwrapRenderDrawable(spr);
    const w = rawSrc ? (rawSrc.naturalWidth || rawSrc.width) : 0;
    const h = rawSrc ? (rawSrc.naturalHeight || rawSrc.height) : 0;
    if (rawSrc && w > 0 && h > 0) {
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const octx = off.getContext("2d");
      octx.drawImage(rawSrc, 0, 0, w, h);

      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const visited = new Uint8Array(w * h);
      const stack = [];
      const isNearWhite = (idx) => {
        const p4 = idx * 4;
        return d[p4] >= 230 && d[p4 + 1] >= 230 && d[p4 + 2] >= 230;
      };

      for (let x = 0; x < w; x++) {
        stack.push(x, (h - 1) * w + x);
      }
      for (let y = 1; y < h - 1; y++) {
        stack.push(y * w, y * w + (w - 1));
      }

      while (stack.length > 0) {
        const idx = stack.pop();
        if (visited[idx]) continue;
        visited[idx] = 1;
        if (!isNearWhite(idx)) continue;

        d[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !visited[idx - 1]) stack.push(idx - 1);
        if (x < w - 1 && !visited[idx + 1]) stack.push(idx + 1);
        if (y > 0 && !visited[idx - w]) stack.push(idx - w);
        if (y < h - 1 && !visited[idx + w]) stack.push(idx + w);
      }

      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      octx.putImageData(imgData, 0, 0);
      if (maxX >= minX && maxY >= minY) {
        const cw = maxX - minX + 1;
        const ch = maxY - minY + 1;
        const trimmed = document.createElement("canvas");
        trimmed.width = cw;
        trimmed.height = ch;
        trimmed.getContext("2d").drawImage(off, minX, minY, cw, ch, 0, 0, cw, ch);
        spr.canvas = trimmed;
      } else {
        spr.canvas = off;
      }
    }
  } catch (_) {
    spr._cleanFailed = true;
  }
}

/**
 * Renders a roast chicken pickup, flood-filling and trimming any opaque white background
 * on first draw if needed.
 */
function drawChickenPickup(p, bob) {
  const spr = typeof EXTRA_SPRITES !== "undefined" ? EXTRA_SPRITES.chicken : null;
  if (spr && spr.loaded) {
    cleanChickenSprite(spr);

    const src = unwrapRenderDrawable(spr);
    if (src) {
      const sw = src.naturalWidth || src.width || p.w;
      const sh = src.naturalHeight || src.height || p.h;
      const drawW = Math.max(p.w, 36);
      const drawH = Math.round(drawW * (sh / Math.max(1, sw)));
      const drawX = Math.round(p.x + (p.w - drawW) * 0.5);
      const drawY = Math.round(p.y + p.h - drawH + bob);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, drawX, drawY, drawW, drawH);
      ctx.imageSmoothingEnabled = true;
      return;
    }
  }

  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x + 17, p.y + 22 + bob, 16, 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#d97706";
  ctx.beginPath();
  ctx.ellipse(p.x + 15, p.y + 15 + bob, 11, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/**
 * Draws subtle directional edge markers in portrait mode when alerted enemies
 * are just outside the horizontal camera bounds.
 */
function drawOffscreenThreatIndicators(scr) {
  const worldW = (typeof game !== "undefined" && game.worldW) || W;
  const worldH = (typeof game !== "undefined" && game.worldH) || H;
  const camX = (typeof game !== "undefined" && Number.isFinite(game.viewW) && game.viewW > 0)
    ? (game.camX || 0)
    : (GAME_CAMERA.x || 0);
  const camY = (typeof game !== "undefined" && Number.isFinite(game.viewH) && game.viewH > 0)
    ? (game.camY || 0)
    : (GAME_CAMERA.y || 0);
  const viewW = (typeof game !== "undefined" && game.viewW) || GAME_CAMERA.viewW || W;
  const viewH = (typeof game !== "undefined" && game.viewH) || GAME_CAMERA.viewH || H;
  if (viewW >= worldW) return;

  const renderer = getActiveStageRenderer(scr);
  const leftEdge = camX;
  const rightEdge = camX + viewW;
  const minY = camY + 34;
  const maxY = Math.min(worldH - 24, camY + viewH - 18);
  const pulse = 0.55 + 0.45 * Math.sin((typeof game !== "undefined" ? game.elapsedTime : 0) * 9);

  ctx.save();
  for (const e of (scr?.enemies || [])) {
    if (!e || !e.alive || e.hideOffscreenIndicator) continue;
    if (renderer && typeof renderer.hideOffscreenIndicator === "function" && renderer.hideOffscreenIndicator(e)) {
      continue;
    }

    const ex = e.x + (e.w || 30) * 0.5;
    if (ex < leftEdge - 8) {
      const y = Math.max(minY, Math.min(maxY, e.y + (e.h || 40) * 0.5));
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(leftEdge + 6, y);
      ctx.lineTo(leftEdge + 15, y - 6);
      ctx.lineTo(leftEdge + 15, y + 6);
      ctx.closePath();
      ctx.fill();
    } else if (ex > rightEdge + 8) {
      const y = Math.max(minY, Math.min(maxY, e.y + (e.h || 40) * 0.5));
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(rightEdge - 6, y);
      ctx.lineTo(rightEdge - 15, y - 6);
      ctx.lineTo(rightEdge - 15, y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws the room exit marker, active pickups, and living enemies, delegating stage-custom
 * items and enemies to the active stage renderer first with per-entity fault isolation so a
 * stage asset/renderer error never aborts `drawHero()` or `drawHUD()`.
 */
function drawScreenEntities(scr) {
  if (!scr) return;
  captureWorldTransformMatrix();

  const renderer = getActiveStageRenderer(scr);
  const isDarkDungeon = renderer && typeof renderer.isDarkDungeon === "function"
    ? renderer.isDarkDungeon(scr)
    : false;

  if (scr.exit) {
    drawSubtleExitMark(scr);
  }

  for (const p of (scr.pickups || [])) {
    if (!p || p.collected) continue;
    const bob = Math.sin(game.elapsedTime * 5) * 3;

    try {
      // Allow active stage renderer (e.g. render002.js / render003.js) to draw custom pickups first
      if (renderer && typeof renderer.drawPickup === "function" && renderer.drawPickup(p, bob, isDarkDungeon)) {
        continue;
      }

      if (p.type === "crown" || p.type === "coin") {
        drawShinyCoinPickup(p, bob);
        continue;
      }

      if (p.type === "chicken") {
        drawChickenPickup(p, bob);
        continue;
      }

      if (p.type === "hat") {
        const hatSrc = EXTRA_SPRITES?.hat?.loaded ? unwrapRenderDrawable(EXTRA_SPRITES.hat) : null;
        if (hatSrc) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(hatSrc, p.x, p.y + bob, p.w, p.h);
          ctx.imageSmoothingEnabled = true;
        } else {
          ctx.fillStyle = "#eab308";
          ctx.fillRect(p.x + 4, p.y + 4 + bob, 22, 12);
          ctx.fillRect(p.x, p.y + 15 + bob, 30, 5);
        }
        ctx.fillStyle = isDarkDungeon ? "#facc15" : "#1e293b";
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("頂帽大炮 / CANNON HAT / 大砲帽", p.x + p.w * 0.5, p.y - 3 + bob);
        ctx.textAlign = "left";
      } else if (p.type === "treasure") {
        const sheetItems = EXTRA_SPRITES?.treasureSheet?.items;
        const variant = p.treasureVariant ?? 0;
        const chestCanvas = (EXTRA_SPRITES?.treasureSheet?.loaded && sheetItems && sheetItems.length > 0)
          ? unwrapRenderDrawable(sheetItems[variant % sheetItems.length])
          : null;
        const singleTreasure = EXTRA_SPRITES?.treasure?.loaded
          ? unwrapRenderDrawable(EXTRA_SPRITES.treasure)
          : null;

        if (chestCanvas) {
          const aspect = chestCanvas.width / Math.max(1, chestCanvas.height);
          const drawH = p.h;
          const drawW = Math.round(drawH * aspect);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(chestCanvas, Math.round(p.x + (p.w - drawW) * 0.5), Math.round(p.y), drawW, drawH);
          ctx.imageSmoothingEnabled = true;
        } else if (singleTreasure) {
          ctx.drawImage(singleTreasure, p.x, p.y, p.w, p.h);
        } else {
          ctx.fillStyle = "#b45309";
          ctx.fillRect(p.x, p.y + 8, p.w, p.h - 8);
          ctx.fillStyle = "#fbbf24";
          ctx.fillRect(p.x - 2, p.y + 2, p.w + 4, 9);
        }
      }
    } catch (err) {
      ctx.fillStyle = "#facc15";
      ctx.fillRect(p.x, p.y + bob, p.w || 24, p.h || 24);
    }
  }

  for (const e of (scr.enemies || [])) {
    if (!e || !e.alive) continue;

    try {
      // Allow active stage renderer (e.g. render001.js / render002.js / render003.js) to draw stage-exclusive monsters first
      if (renderer && typeof renderer.drawEnemy === "function" && renderer.drawEnemy(e, isDarkDungeon)) {
        continue;
      }

      if (e.kind === "alien") {
        drawAlienEnemy(e, isDarkDungeon);
      } else {
        ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#475569";
        ctx.fillRect(e.x, e.y, e.w, e.h);
      }

      if ((e.stunTimer || 0) > 0) {
        drawEnemyStunStars(e);
      }
    } catch (err) {
      ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#dc2626";
      ctx.fillRect(e.x, e.y, e.w || 32, e.h || 44);
    }
  }

  drawOffscreenThreatIndicators(scr);
}

// ============================================================================
// SHARED ENEMY (HAT ALIEN) & HERO RENDERERS
// ============================================================================

/**
 * Renders the Start-Screen Hat Alien enemy, its health bar, trilingual label, and wind-up alert.
 */
function drawAlienEnemy(e, isDarkDungeon = false) {
  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h);
  ctx.scale(e.facing === -1 ? 1 : -1, 1);

  const alienSrc = EXTRA_SPRITES?.alien?.loaded ? unwrapRenderDrawable(EXTRA_SPRITES.alien) : null;
  if (alienSrc) {
    const drawW = e.w * 1.45;
    const drawH = e.h;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(alienSrc, -drawW * 0.5, -drawH, drawW, drawH);
    if (e.hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(alienSrc, -drawW * 0.5, -drawH, drawW, drawH, 0.72);
    }
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#22c55e";
    ctx.fillRect(-12, -52, 24, 52);
    ctx.fillStyle = e.hurtTimer > 0 ? "#dc2626" : "#475569";
    ctx.fillRect(-20, -74, 40, 22);
  }
  ctx.restore();

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(e.x, e.y - 10, e.w, 4);
  ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : "#38bdf8";
  ctx.fillRect(e.x, e.y - 10, e.w * Math.max(0, e.hp / Math.max(1, e.maxHp)), 4);

  ctx.fillStyle = isDarkDungeon ? "#facc15" : "#0f172a";
  ctx.font = "bold 9px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("頂帽大炮 / HAT CANNON / 大砲帽", e.x + e.w / 2, e.y - 14);
  if (e.cannonWindingUp) {
    ctx.fillStyle = "#f87171";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText("FIRE! 開火! 発射!", e.x + e.w / 2, e.y - 25);
  }
  ctx.textAlign = "left";
}

/**
 * Draws a character sprite layer with pixel-art nearest-neighbor filtering and optional
 * normalized `[rx, ry, rw, rh]` rectangular clipping.
 */
function drawSpriteLayer(layer, dx, dy, dw, dh, clipZone = null) {
  if (!layer || !layer.loaded) return false;
  const src = unwrapRenderDrawable(layer);
  if (!src) return false;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (clipZone) {
    const [rx, ry, rw, rh] = clipZone;
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx + dw * rx, dy + dh * ry, dw * rw, dh * rh);
    ctx.clip();
    ctx.drawImage(src, dx, dy, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(src, dx, dy, dw, dh);
  }
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

/**
 * Draws the lower-body leg sprite slice with alternating stride offsets during `RUN`, `CLIMB`,
 * and `JUMP` states.
 */
function drawAnimatedSpriteLegs(legLayer, spriteW, spriteH, animState, animTimer) {
  const src = unwrapRenderDrawable(legLayer);
  if (!src) return;
  const legTopRatio = 0.66;
  const legY = -spriteH * (1 - legTopRatio);
  const legH = spriteH * (1 - legTopRatio);

  if (animState !== "RUN" && animState !== "CLIMB" && animState !== "JUMP") {
    drawSpriteLayer(legLayer, -spriteW / 2, -spriteH, spriteW, spriteH, [0, legTopRatio, 1, 1 - legTopRatio]);
    return;
  }

  const phase = animState === "JUMP" ? 0.9 : Math.sin(animTimer);
  const strideX = phase * 5.5;
  const liftLeft = animState === "JUMP" ? -2.5 : Math.max(0, -phase) * -3.5;
  const liftRight = animState === "JUMP" ? -1.0 : Math.max(0, phase) * -3.5;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.save();
  ctx.beginPath();
  ctx.rect(-spriteW / 2 + strideX, legY + liftLeft, spriteW * 0.52, legH + 4);
  ctx.clip();
  ctx.drawImage(src, -spriteW / 2 + strideX, -spriteH + liftLeft, spriteW, spriteH);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(-strideX, legY + liftRight, spriteW * 0.52, legH + 4);
  ctx.clip();
  ctx.drawImage(src, -spriteW / 2 - strideX, -spriteH + liftRight, spriteW, spriteH);
  ctx.restore();

  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * Draws the hunter's aiming arm, machine gun, recoil kickback, and muzzle flash at the shoulder.
 */
function drawAimingGunArm(localAimAngle, hasGunRecoil, isTremor) {
  const clampedAngle = Math.max(-1.25, Math.min(1.25, localAimAngle));
  const jitter = isTremor ? Math.sin(game.elapsedTime * 55) * 0.06 : 0;

  ctx.save();
  ctx.translate(4, -38.5);
  ctx.rotate(clampedAngle + jitter);

  const recoilX = hasGunRecoil ? -2.5 : 0;
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = isTremor ? 2.0 : 2.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(7 + recoilX, 0);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(6 + recoilX, -2.0, 13, 3.4);
  ctx.fillRect(7 + recoilX, 1.0, 3.2, 4.2);

  if (hasGunRecoil) {
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.moveTo(20 + recoilX, -1.0);
    ctx.lineTo(26 + recoilX, -3.8);
    ctx.lineTo(24 + recoilX, -0.3);
    ctx.lineTo(27 + recoilX, 2.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws the equipped Super Cannon top hat perched above the character's head.
 */
function drawEquippedCannonHat(topHeadY) {
  ctx.save();
  ctx.scale(-1, 1);
  const hatSrc = EXTRA_SPRITES?.hat?.loaded ? unwrapRenderDrawable(EXTRA_SPRITES.hat) : null;
  if (hatSrc) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hatSrc, -36 * 0.56, topHeadY - 26 + 5, 36, 26);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = hero.hatAmmo > 0 ? "#facc15" : "#854d0e";
    ctx.fillRect(-10, topHeadY - 4, 20, 4);
    ctx.fillRect(-6, topHeadY - 10, 12, 6);
  }
  ctx.restore();
}

/**
 * Composites the modular layered hunter character (torso, animated legs, active physical trait
 * overlays, tilting head, Cannon Hat, and aiming gun arm) for both gameplay and roster previews.
 */
function drawLayeredCharacter(footX, footY, scaleFactor, activeTraits, timeSec, opts = {}) {
  const spriteW = 54;
  const spriteH = 66;
  const facing = opts.facing === -1 ? -1 : 1;
  const runTilt = opts.runTilt ?? 0;
  const animState = opts.animState ?? "IDLE";
  const animTimer = opts.animTimer ?? 0;
  const traits = activeTraits || {};
  const orderList = opts.selectedOrder && opts.selectedOrder.length > 0
    ? opts.selectedOrder
    : TRAIT_ORDER.filter(id => traits[id]);

  const rawHeadAngle = opts.showAimGun ? (opts.localAimAngle ?? 0) * 0.65 : 0;
  const headAngle = Math.max(-0.75, Math.min(0.75, rawHeadAngle));

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(facing * scaleFactor, scaleFactor);
  ctx.rotate(runTilt);

  if (typeof CHAR_LAYERS !== "undefined" && CHAR_LAYERS.base && CHAR_LAYERS.base.loaded) {
    drawSpriteLayer(CHAR_LAYERS.base, -spriteW / 2, -spriteH, spriteW, spriteH, [0, 0.37, 1, 0.34]);
    const legLayer = (traits.prosthesis && CHAR_LAYERS.prosthesis?.loaded)
      ? CHAR_LAYERS.prosthesis
      : CHAR_LAYERS.base;
    drawAnimatedSpriteLegs(legLayer, spriteW, spriteH, animState, animTimer);

    for (const traitId of orderList) {
      if (!traits[traitId] || traitId === "prosthesis" || traitId === "blind" || traitId === "deaf") continue;
      const layer = CHAR_LAYERS[traitId];
      if (layer && layer.loaded) {
        drawSpriteLayer(layer, -spriteW / 2, -spriteH, spriteW, spriteH, TRAIT_BODY_ZONES[traitId] || null);
      }
    }

    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(headAngle);
    ctx.translate(0, 40);

    drawSpriteLayer(CHAR_LAYERS.base, -spriteW / 2, -spriteH, spriteW, spriteH, [0, 0, 1, 0.415]);
    for (const traitId of orderList) {
      if (!traits[traitId] || (traitId !== "blind" && traitId !== "deaf")) continue;
      const layer = CHAR_LAYERS[traitId];
      if (layer && layer.loaded) {
        drawSpriteLayer(layer, -spriteW / 2, -spriteH, spriteW, spriteH, TRAIT_BODY_ZONES[traitId] || null);
      }
    }
    if (opts.hasMissileHat) drawEquippedCannonHat(-56);
    ctx.restore();
  } else {
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -41);
    ctx.lineTo(0, -24);
    ctx.moveTo(0, -24);
    ctx.lineTo(-7, 0);
    ctx.moveTo(0, -24);
    ctx.lineTo(7, 0);
    ctx.stroke();

    ctx.fillStyle = "#f7f4eb";
    ctx.beginPath();
    ctx.arc(0, -48, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (opts.hasMissileHat) drawEquippedCannonHat(-54);
  }

  if (opts.showAimGun) {
    drawAimingGunArm(opts.localAimAngle ?? 0, opts.gunRecoil ?? false, traits.tremor);
  }
  ctx.restore();
}

/**
 * Renders the player hunter with invulnerability blinking, movement bob/tilt, and the overhead
 * asthma fatigue meter when applicable. Also caches the exact world transform and screen-space
 * center of the hunter for post-world overlays (such as the `blind` trait sight mask).
 */
function drawHero() {
  if (typeof hero === "undefined" || !hero) return;

  if (!Number.isFinite(hero.x) || !Number.isFinite(hero.y)) {
    const scr = typeof game !== "undefined" ? game.activeScreen : null;
    hero.x = scr?.spawn?.x ?? scr?.spawnX ?? 84;
    hero.y = scr?.spawn?.y ?? scr?.spawnY ?? ((typeof H === "number" ? H : 621) - 120);
    hero.vx = 0;
    hero.vy = 0;
  }

  captureWorldTransformMatrix();
  if (typeof ctx !== "undefined" && ctx && typeof ctx.getTransform === "function") {
    const m = ctx.getTransform();
    const hx = hero.x + (hero.w || 36) * 0.5;
    const hy = hero.y + (hero.h || 54) * 0.45;
    window._ubLastHeroScreen = {
      x: m.a * hx + m.c * hy + m.e,
      y: m.b * hx + m.d * hy + m.f,
      scale: Math.hypot(m.a, m.b) || 1
    };
  }

  if (hero.invulnTimer > 0 && Math.floor(hero.invulnTimer * 20) % 2 === 0) return;

  const time = game.elapsedTime;
  const facing = hero.facing === -1 ? -1 : 1;
  const pantY = hero.asthmaStun > 0 ? Math.sin(time * 16) * 2.5 : 0;
  const runBobY = hero.animState === "RUN" ? Math.abs(Math.sin(hero.animTimer)) * -3.5 : 0;
  const runTilt = hero.animState === "RUN" ? Math.sin(hero.animTimer) * 0.045 + facing * 0.04 : 0;
  const climbBobX = hero.animState === "CLIMB" ? Math.sin(hero.animTimer) * 2.5 : 0;
  const jumpSquashY = hero.animState === "JUMP" ? -2.5 : 0;

  const footOffsetY = 6;
  const footX = hero.x + hero.w / 2 + climbBobX;
  const footY = hero.y + hero.h + footOffsetY + pantY + runBobY + jumpSquashY;
  const aimAngle = Number.isFinite(hero.aimAngle) ? hero.aimAngle : 0;
  const localAimAngle = facing === 1
    ? aimAngle
    : Math.atan2(Math.sin(aimAngle), -Math.cos(aimAngle));

  drawLayeredCharacter(footX, footY, 1.0, hero.traits, time, {
    facing,
    runTilt,
    animState: hero.animState,
    animTimer: hero.animTimer,
    hasMissileHat: hero.hasMissileHat,
    selectedOrder: hero.stats?.selectedOrder,
    showAimGun: game.state === "PLAY",
    localAimAngle,
    gunRecoil: hero.gunCooldown > GUN_SHOT_INTERVAL * 0.45
  });

  if (hero.traits?.asthma && (hero.asthma > 2 || hero.asthmaStun > 0)) {
    const barW = 36;
    const barX = footX - barW / 2;
    const barY = footY - 76;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(barX, barY, barW, 5);
    ctx.fillStyle = hero.asthmaStun > 0 ? "#ef4444" : (hero.asthmaPending ? "#f59e0b" : "#38bdf8");
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * (hero.asthma / 100), 3);

    if (hero.asthmaStun > 0) {
      ctx.fillStyle = "#dc2626";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GASP! 喘息! 息切れ!", footX, barY - 4);
      ctx.textAlign = "left";
    }
  }
}

/**
 * Renders a spinning Super Cannon bomb projectile `m`.
 */
function drawCannonBallSprite(m) {
  const r = m.r || 11;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.rot || 0);

  const cannonSrc = EXTRA_SPRITES?.cannonball?.loaded
    ? unwrapRenderDrawable(EXTRA_SPRITES.cannonball)
    : null;
  if (cannonSrc) {
    const size = r * 2.7;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cannonSrc, -size * 0.46, -size * 0.54, size, size);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an enemy arrow projectile aligned along its velocity vector.
 */
function drawFallbackEnemyArrow(proj) {
  const rawArrow =
    typeof EXTRA_SPRITES !== "undefined" &&
    EXTRA_SPRITES.bowman &&
    EXTRA_SPRITES.bowman.loaded &&
    EXTRA_SPRITES.bowman.frames
      ? EXTRA_SPRITES.bowman.frames.arrow
      : null;
  const arrowSprite = unwrapRenderDrawable(rawArrow);

  const cx = proj.x + (proj.w || 28) * 0.5;
  const cy = proj.y + (proj.h || 6) * 0.5;
  const vx = proj.vx ?? -390;
  const vy = proj.vy ?? 0;
  const facing = vx < 0 ? -1 : 1;
  const tilt = Math.atan2(vy, Math.abs(vx) || 1) * facing;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, cy);
  if (facing < 0) ctx.scale(-1, 1);
  if (tilt) ctx.rotate(tilt);

  if (arrowSprite) {
    const sw = arrowSprite.naturalWidth || arrowSprite.width || 1;
    const sh = arrowSprite.naturalHeight || arrowSprite.height || 1;
    const drawW = 46;
    const drawH = Math.max(8, Math.round(drawW * (sh / Math.max(1, sw))));
    ctx.drawImage(arrowSprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-16, -1.5, 28, 3);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(10, -4);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders all active player bullets, thrown bones, cannonballs, enemy projectiles, blast
 * shockwaves, particles, and the world-space aiming reticle during `PLAY`.
 */
function drawProjectilesAndAimMark() {
  const renderer = getActiveStageRenderer(game.activeScreen);

  for (const b of (game.bullets || [])) {
    ctx.fillStyle = "#1c120c";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const bone of (game.bones || [])) {
    ctx.save();
    ctx.translate(bone.x, bone.y);
    ctx.rotate(bone.rot);
    const boneSrc = EXTRA_SPRITES?.bone?.loaded ? unwrapRenderDrawable(EXTRA_SPRITES.bone) : null;
    if (boneSrc) {
      ctx.drawImage(boneSrc, -10, -5, 20, 10);
    } else {
      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-9, -2.5, 18, 5);
      ctx.strokeRect(-9, -2.5, 18, 5);
    }
    ctx.restore();
  }

  for (const m of (game.missiles || [])) drawCannonBallSprite(m);

  for (const proj of (game.enemyProjectiles || [])) {
    try {
      if (renderer && typeof renderer.drawProjectile === "function" && renderer.drawProjectile(proj)) {
        continue;
      }
      drawFallbackEnemyArrow(proj);
    } catch (_) {
      ctx.fillStyle = "#f87171";
      ctx.fillRect(proj.x, proj.y, proj.w || 16, proj.h || 6);
    }
  }

  for (const sw of (game.shockwaves || [])) {
    const alpha = Math.max(0, sw.life / Math.max(0.001, sw.maxLife));
    ctx.save();
    ctx.strokeStyle = `rgba(239, 68, 68, ${alpha * 0.85})`;
    ctx.fillStyle = `rgba(250, 204, 21, ${alpha * 0.22})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const p of (game.particles || [])) {
    const alpha = Math.max(0, p.life / Math.max(0.001, p.maxLife));
    ctx.globalAlpha = alpha;
    if (p.sparkle) {
      const r = p.size * (0.45 + 0.55 * alpha);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y);
      ctx.lineTo(p.x + r, p.y);
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x, p.y + r);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;

  if (game.state === "PLAY") {
    const ax = game.aimWorldX;
    const ay = game.aimWorldY;
    ctx.save();
    ctx.strokeStyle = hero.gunReloadTimer > 0 ? "#94a3b8" : (hero.traits?.tremor ? "#ea580c" : "#dc2626");
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ax, ay, 11, 0, Math.PI * 2);
    ctx.moveTo(ax - 16, ay); ctx.lineTo(ax - 6, ay);
    ctx.moveTo(ax + 6, ay); ctx.lineTo(ax + 16, ay);
    ctx.moveTo(ax, ay - 16); ctx.lineTo(ax, ay - 6);
    ctx.moveTo(ax, ay + 6); ctx.lineTo(ax, ay + 16);
    ctx.stroke();
    ctx.restore();
  }
}
