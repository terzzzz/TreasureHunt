// js/render.js // Shared World Renderer, Camera, Load Gate & Book-Agnostic Utilities
"use strict";

window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};

// ============================================================================
// SHARED RENDERING TOOLKIT (UBRender — Used by Core & All Stage Renderers)
// ============================================================================

const UBRender = (() => {
  function unwrapDrawable(entry) {
    if (!entry) return null;
    if (entry.canvas) return entry.canvas;
    if (entry.img) return entry.img;
    if (entry instanceof HTMLImageElement || entry instanceof HTMLCanvasElement) return entry;
    return null;
  }

  function captureTransform(targetCtx) {
    const c = targetCtx || (typeof ctx !== "undefined" ? ctx : null);
    if (c && typeof c.getTransform === "function") {
      window._ubLastWorldMatrix = c.getTransform();
    }
  }

  function ensureHeroSpawnValid(scr) {
    if (typeof hero === "undefined" || !hero) return;
    if (!Number.isFinite(hero.x) || !Number.isFinite(hero.y)) {
      hero.x = scr?.spawn?.x ?? scr?.spawnX ?? 84;
      hero.y = scr?.spawn?.y ?? scr?.spawnY ?? ((typeof H === "number" ? H : 621) - 120);
      hero.vx = 0;
      hero.vy = 0;
    }
  }

  function drawHpBar(targetCtx, cx, y, w, hp, maxHp, color, opts = {}) {
    const c = targetCtx || ctx;
    const h = opts.h ?? 4;
    const x = Math.round(cx - w * 0.5);
    const barY = Math.round(y);
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const pad = opts.border ? 1 : 0;

    c.fillStyle = opts.bg || (h >= 6 ? "rgba(15, 23, 42, 0.88)" : "rgba(15, 23, 42, 0.82)");
    c.fillRect(x - pad, barY - pad, w + pad * 2, h + pad * 2);
    c.fillStyle = color;
    c.fillRect(x, barY, Math.round(w * ratio), h);

    if (opts.label) {
      c.save();
      c.font = "bold 10px sans-serif";
      c.textAlign = "center";
      c.fillStyle = opts.labelColor || "#fef3c7";
      c.fillText(opts.label, cx, barY - 4);
      c.restore();
    }
  }

  function drawSpriteWithFlash(targetCtx, src, x, y, w, h, hurtTimer = 0, flashAlpha = 0.72) {
    const c = targetCtx || ctx;
    const drawable = unwrapDrawable(src);
    if (!drawable) return;
    c.imageSmoothingEnabled = false;
    c.drawImage(drawable, x, y, w, h);
    if (hurtTimer > 0 && typeof drawRedFlashSprite === "function") {
      drawRedFlashSprite(drawable, x, y, w, h, flashAlpha);
    }
    c.imageSmoothingEnabled = true;
  }

  function drawFlipped(targetCtx, drawable, x, y, w, h, flipX) {
    const c = targetCtx || ctx;
    const src = unwrapDrawable(drawable);
    if (!src) return;
    c.save();
    if (flipX) {
      c.translate(Math.round(x + w), Math.round(y));
      c.scale(-1, 1);
      c.drawImage(src, 0, 0, Math.round(w), Math.round(h));
    } else {
      c.drawImage(src, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    c.restore();
  }

  function drawGlowingPickup(targetCtx, sprite, p, bob, opts = {}) {
    const c = targetCtx || ctx;
    const src = unwrapDrawable(sprite);
    if (!src) return false;

    const sw = src.naturalWidth || src.width || 1;
    const sh = src.naturalHeight || src.height || 1;
    const aspect = sw / Math.max(1, sh);
    const t = (typeof game !== "undefined" ? game.elapsedTime : 0) + (opts.phaseSeed ?? (p.x * 0.019 + p.y * 0.013));
    const pulse = 0.5 + 0.5 * Math.sin(t * (opts.pulseSpeed ?? 5.5));

    let drawW, drawH;
    if (opts.fitWidth) {
      drawW = opts.fitWidth;
      drawH = Math.max(16, Math.round(drawW / Math.max(0.5, aspect)));
    } else {
      drawH = opts.fitHeight || Math.max(p.h || 38, 42);
      drawW = Math.round(drawH * aspect);
    }

    const pw = p.w || 48;
    const ph = p.h || 38;
    const floorY = p.y + ph;
    const drawX = Math.round(p.x + (pw - drawW) * 0.5);
    const drawY = Math.round(floorY - drawH + bob * (opts.bobScale ?? 0.5));
    const cx = drawX + drawW * 0.5;
    const cy = drawY + drawH * (opts.auraCenterY ?? 0.52);

    c.save();
    const glowR = Math.max(drawW, drawH) * ((opts.auraScale ?? 0.68) + pulse * 0.14);
    const aura = c.createRadialGradient(cx, cy, 2, cx, cy, glowR);
    const stops = opts.auraStops || [
      [0.0, `rgba(250, 204, 21, ${0.38 + pulse * 0.22})`],
      [0.6, `rgba(245, 158, 11, ${0.15 + pulse * 0.10})`],
      [1.0, "rgba(217, 119, 6, 0)"]
    ];
    for (const [offset, color] of stops) aura.addColorStop(offset, color);
    c.fillStyle = aura;
    c.beginPath();
    c.arc(cx, cy, glowR, 0, Math.PI * 2);
    c.fill();

    if (opts.shadow) {
      c.fillStyle = "rgba(2, 6, 23, 0.40)";
      c.beginPath();
      c.ellipse(cx, floorY + 1, drawW * 0.42, 4, 0, 0, Math.PI * 2);
      c.fill();
    }

    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(src, drawX, drawY, drawW, drawH);
    c.restore();

    if (Array.isArray(opts.sparkles) && typeof drawFourPointSparkle === "function") {
      for (const sp of opts.sparkles) {
        const wave = Math.sin(t * sp.speed + sp.offset);
        if (wave > (sp.threshold ?? 0.3)) {
          const intensity = (wave - (sp.threshold ?? 0.3)) / (1 - (sp.threshold ?? 0.3));
          drawFourPointSparkle(
            drawX + drawW * sp.rx,
            drawY + drawH * sp.ry,
            (sp.minR ?? 2.2) + intensity * (sp.ampR ?? 3.2),
            0.45 + intensity * 0.55
          );
        }
      }
    }
    return true;
  }

  function drawStatusBanner(targetCtx, camX, y, viewW, text, opts = {}) {
    const c = targetCtx || ctx;
    const h = opts.h ?? 20;
    const boxW = Math.min(opts.maxW ?? 240, Math.max(140, viewW - 24));
    const boxX = camX + (viewW - boxW) * 0.5;

    c.save();
    if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;
    c.fillStyle = opts.bg || "rgba(15, 23, 42, 0.88)";
    c.strokeStyle = opts.border || "#facc15";
    c.lineWidth = opts.lineWidth ?? 1.5;
    c.fillRect(boxX, y, boxW, h);
    c.strokeRect(boxX, y, boxW, h);
    c.fillStyle = opts.color || "#ffffff";
    c.font = opts.font || "bold 10px sans-serif";
    c.textAlign = "center";
    c.fillText(text, camX + viewW * 0.5, y + Math.round(h * 0.68), boxW - 10);
    c.restore();
  }

  function drawGroundShadow(targetCtx, cx, footY, rx = 16, ry = 4.2, alpha = 0.34) {
    const c = targetCtx || ctx;
    if (!c || alpha <= 0.01) return;
    c.save();
    c.fillStyle = `rgba(2, 6, 23, ${alpha})`;
    c.beginPath();
    c.ellipse(cx, footY, Math.max(4, rx), Math.max(1.8, ry), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawTelegraphGlint(targetCtx, x, y, color = "#fef08a", progress = 0.5, size = 10) {
    const c = targetCtx || ctx;
    if (!c) return;
    const p = Math.max(0, Math.min(1, progress));
    const pulse = Math.sin(p * Math.PI);
    const r = size * (0.45 + 0.75 * pulse);
    c.save();
    c.translate(x, y);
    c.globalAlpha = 0.35 + 0.65 * pulse;

    const glow = c.createRadialGradient(0, 0, 1, 0, 0, r * 1.4);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.45, color);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, r * 1.4, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#ffffff";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-r, 0); c.lineTo(r, 0);
    c.moveTo(0, -r); c.lineTo(0, r);
    c.stroke();

    c.strokeStyle = color;
    c.lineWidth = 1.1;
    const d = r * 0.55;
    c.beginPath();
    c.moveTo(-d, -d); c.lineTo(d, d);
    c.moveTo(d, -d); c.lineTo(-d, d);
    c.stroke();
    c.restore();
  }

  function registerRenderer(stageId, rendererObj) {
    const id = String(stageId).padStart(3, "0");
    window.STAGE_RENDERERS[id] = rendererObj;
    const rt = globalThis.UBBookRuntimes?.get?.(id);
    if (rt) rt.renderer = rendererObj;
    return rendererObj;
  }

  return Object.freeze({
    unwrapDrawable,
    captureTransform,
    ensureHeroSpawnValid,
    drawHpBar,
    drawSpriteWithFlash,
    drawFlipped,
    drawGlowingPickup,
    drawStatusBanner,
    drawGroundShadow,
    drawTelegraphGlint,
    registerRenderer
  });
})();

globalThis.UBRender = UBRender;

function unwrapRenderDrawable(entry) {
  return UBRender.unwrapDrawable(entry);
}

function captureWorldTransformMatrix() {
  UBRender.captureTransform();
}

// ============================================================================
// PORTRAIT / MOBILE CAMERA CONTROLLER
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
    }
  }
}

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
// ROOM-LOAD BLACKOUT & ASSET READINESS GATE (All Books)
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
  const entries = preferredKey && mapObj[preferredKey] ? [mapObj[preferredKey]] : Object.values(mapObj);

  for (const entry of entries) {
    if (!entry || entry.failed || entry.status === "missing" || entry.status === "error" || entry.canvas) continue;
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
    if (img && typeof img === "object") trackedImages.add(img);
    return img;
  }

  function registerCheck(fn) {
    if (typeof fn === "function") extraChecks.add(fn);
  }

  function onRoomStart(scr) {
    lastScreenRef = scr || null;
    roomStartMs = performance.now();
    settledFrames = 0;
  }

  function areSharedPickupsAndBgsReady(scr) {
    const stageId = getActiveStageId000(scr);
    const bgKey = scr?.bgTemplate || null;

    if (typeof STAGE_BG_IMAGES !== "undefined" && STAGE_BG_IMAGES?.[stageId] && !areImageMapEntriesReady(STAGE_BG_IMAGES[stageId], bgKey)) return false;
    if (typeof STAGE_ASSETS !== "undefined" && STAGE_ASSETS?.[stageId]?.bgs && !areImageMapEntriesReady(STAGE_ASSETS[stageId].bgs, bgKey)) return false;
    if (typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES?.stageBgs?.[stageId] && !areImageMapEntriesReady(EXTRA_SPRITES.stageBgs[stageId], bgKey)) return false;

    if (typeof getStageCoinsCanvas === "function") getStageCoinsCanvas();
    if (typeof _stageCoinsCache !== "undefined" && _stageCoinsCache?.[stageId]) {
      const coinEntry = _stageCoinsCache[stageId];
      if (coinEntry.status === "loading") return false;
      if (coinEntry.img && !coinEntry.img._loadFailed && (!coinEntry.img.complete || (coinEntry.img.naturalWidth || 0) <= 0)) return false;
    }

    for (const p of (scr?.pickups || [])) {
      if (!p || p.collected) continue;
      if (p.type === "chicken" && typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.chicken) {
        const spr = EXTRA_SPRITES.chicken;
        if (!spr.loaded && !spr.failed) return false;
        if (spr.loaded && !spr.canvas && !spr._cleanFailed && typeof cleanChickenSprite === "function") cleanChickenSprite(spr);
      } else if (p.type === "hat" && typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.hat) {
        if (!EXTRA_SPRITES.hat.loaded && !EXTRA_SPRITES.hat.failed) return false;
      } else if (p.type === "treasure" && typeof EXTRA_SPRITES !== "undefined") {
        if (EXTRA_SPRITES.treasureSheet && !EXTRA_SPRITES.treasureSheet.loaded && !EXTRA_SPRITES.treasureSheet.failed) return false;
        if (EXTRA_SPRITES.treasure && !EXTRA_SPRITES.treasure.loaded && !EXTRA_SPRITES.treasure.failed) return false;
      }
    }
    return true;
  }

  function isReady(scr) {
    const state = typeof game !== "undefined" ? game.state : "TITLE";
    if ((state !== "PLAY" && state !== "VICTORY_WALK") || !scr) return true;
    if (scr !== lastScreenRef) onRoomStart(scr);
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
    settledFrames++;
    return settledFrames >= 2;
  }

  function drawCurtainIfLoading(targetCtx, scr) {
    if (!targetCtx || !targetCtx.canvas || isReady(scr)) return false;
    targetCtx.save();
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.fillStyle = "#080604";
    targetCtx.fillRect(0, 0, targetCtx.canvas.width, targetCtx.canvas.height);
    if (performance.now() - roomStartMs > 180) {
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
  GAME_CAMERA.x += (targetX - GAME_CAMERA.x) * (1 - Math.pow(0.0012, Math.max(0.001, dt)));
}

function beginWorldCamera() {
  syncCameraViewport();
  if (GAME_CAMERA.y < 0) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, GAME_CAMERA.viewW, GAME_CAMERA.viewH);
  }
  ctx.save();
  ctx.translate(-Math.round(GAME_CAMERA.x), -Math.round(GAME_CAMERA.y));
  UBRender.captureTransform();
}

function endWorldCamera() {
  UBRender.captureTransform();
  ctx.restore();
  const scr = typeof game !== "undefined" ? game.activeScreen : null;
  if (typeof ctx !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.drawCurtainIfLoading(ctx, scr);
  }
}

function screenToWorldPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / Math.max(1, rect.width);
  const scaleY = canvas.height / Math.max(1, rect.height);
  return {
    x: (clientX - rect.left) * scaleX + GAME_CAMERA.x,
    y: (clientY - rect.top) * scaleY + GAME_CAMERA.y
  };
}

function getActiveStageRenderer(scr) {
  const id = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "001").padStart(3, "0");
  const rt = globalThis.UBBookRuntimes?.get?.(id);
  return (rt && rt.renderer) || window.STAGE_RENDERERS[id] || window.STAGE_RENDERERS["001"];
}

function drawStageBack(scr) {
  UBRender.captureTransform();
  const renderer = getActiveStageRenderer(scr);
  if (renderer && typeof renderer.drawBack === "function") {
    renderer.drawBack(scr);
  } else if (scr) {
    drawNotebookPaperBase(scr, false, null);
    drawNotebookHeaderOverlay(false);
  }
}

function drawStageLandscape(scr) {
  UBRender.captureTransform();
  const renderer = getActiveStageRenderer(scr);
  if (renderer && typeof renderer.drawLandscape === "function") {
    renderer.drawLandscape(scr);
  } else if (scr) {
    drawSharedSolidsAndLadders(scr, { dark: false });
  }
}

function drawStageFront(scr) {
  UBRender.captureTransform();
  const renderer = getActiveStageRenderer(scr);
  if (renderer && typeof renderer.drawFront === "function") renderer.drawFront(scr);
  if (typeof ctx !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.drawCurtainIfLoading(ctx, scr);
  }
}

function drawActiveScreenBackground(scr) {
  drawStageBack(scr);
  drawStageLandscape(scr);
}

// ============================================================================
// SHARED NOTEBOOK PAPER, HEADER & PLATFORM HELPERS
// ============================================================================

function drawNotebookPaperBase(scr, isDarkDungeon, customBg, opts = {}) {
  const worldW = (typeof game !== "undefined" && game.worldW) || W;
  const worldH = (typeof game !== "undefined" && game.worldH) || H;

  const grad = ctx.createLinearGradient(0, 0, worldW, 0);
  const stops = Array.isArray(opts.fallbackStops) ? opts.fallbackStops : [
    [0.00, "#ede7d8"], [0.47, "#f7f4eb"], [0.50, "#d8d0be"], [0.53, "#f7f4eb"], [1.00, "#ede7d8"]
  ];
  for (const [stop, color] of stops) grad.addColorStop(stop, color);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, worldW, worldH);

  const bgDrawable = UBRender.unwrapDrawable(customBg);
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

function drawRuledPage(px, py, pageNum, isLeft, isDarkDungeon = false) {
  const padX = 28;
  const headerY = py + 52;
  const footerY = py + H - 28;

  ctx.save();
  ctx.strokeStyle = isDarkDungeon ? "rgba(226, 232, 240, 0.22)" : "rgba(130, 145, 165, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = headerY; y <= footerY; y += 24) {
    ctx.moveTo(px + padX, y + 0.5);
    ctx.lineTo(px + HALF_W - padX, y + 0.5);
  }
  ctx.stroke();

  const marginX = isLeft ? (px + padX + 26) : (px + HALF_W - padX - 26);
  ctx.strokeStyle = isDarkDungeon ? "rgba(248, 113, 113, 0.22)" : "rgba(220, 38, 38, 0.22)";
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
- Renders the top notebook header banner (DATE, Stage/Floor title, TIME).
- Pass `opts.pinned = true` from `drawFront` for tall/scrolling books to pin in screen space.
 */
function drawNotebookHeaderOverlay(
  isDarkDungeon = false,
  stageTitle = "INK RUINS 遺跡洞窟",
  accentColor = "#facc15",
  opts = {}
) {
  if (typeof getDeviceDateTimeStrings !== "function") return;
  const { dateStr, timeStr } = getDeviceDateTimeStrings();
  const bossTitle = opts.bossLabel || "BOSS CHAMBER 首領殿堂 ボス部屋";
  const floorPrefix = opts.floorPrefix || "FLOOR";
  const floorLabel = game.roomType === "BOSS"
    ? bossTitle
    : (game.roomType === "TREASURE"
      ? "TREASURE VAULT 寶物庫 宝物庫"
      : (game.transitions === 0
        ? "ENTRY 入口 入口"
        : `${floorPrefix} ${String(game.transitions).padStart(2, "0")} 層 階`));

  const pinned = Boolean(opts.pinned);
  const viewW = pinned
    ? ((typeof canvas !== "undefined" && canvas && canvas.width) ? canvas.width : (ctx.canvas?.width || W))
    : (GAME_CAMERA.viewW || W);
  const originX = pinned ? 0 : Math.round(GAME_CAMERA.x || 0);
  const isPortrait = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) || viewW < 700;
  const compact = viewW < 640;
  const boxMargin = compact ? (pinned ? 10 : 12) : 24;
  const textInset = compact ? 18 : 34;
  const barY = pinned ? (isPortrait ? 66 : 30) : 30;
  const barH = 22;

  const roomTag = (pinned && viewW < 380 && opts.shortTitle)
    ? `${opts.shortTitle} — ${game.roomType === "BOSS" ? "BOSS" : (game.roomType === "TREASURE" ? "VAULT" : `FL ${game.transitions}`)}`
    : `${stageTitle} — ${floorLabel}`;

  const textColor = opts.textColor || (isDarkDungeon ? "rgba(226, 232, 240, 0.92)" : "rgba(45, 55, 72, 0.88)");

  ctx.save();
  if (pinned) ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (isDarkDungeon) {
    ctx.fillStyle = opts.boxFill || "rgba(15, 23, 42, 0.58)";
    ctx.fillRect(originX + boxMargin, barY, Math.max(120, viewW - boxMargin * 2), barH);
    ctx.strokeStyle = opts.boxStroke || "rgba(250, 204, 21, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(originX + boxMargin, barY, Math.max(120, viewW - boxMargin * 2), barH);
  }

  ctx.fillStyle = textColor;
  ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";

  if (!pinned || viewW >= 340) {
    ctx.textAlign = "left";
    ctx.fillText(compact ? `DATE: ${dateStr}` : `DATE 日付: ${dateStr}`, originX + textInset, barY + 15);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = isDarkDungeon ? accentColor : "#1e293b";
  ctx.font = compact ? "bold 10.5px sans-serif" : "bold 12px sans-serif";
  if (pinned) {
    ctx.fillText(roomTag, originX + viewW * 0.5, barY + 15, Math.max(80, viewW - boxMargin * 2 - 140));
  } else {
    ctx.fillText(roomTag, originX + viewW * 0.5, barY + 15);
  }

  if (!pinned || viewW >= 340) {
    ctx.textAlign = "right";
    ctx.fillStyle = textColor;
    ctx.font = compact ? "bold 9.5px sans-serif" : "bold 11px sans-serif";
    ctx.fillText(compact ? `TIME: ${timeStr}` : `TIME 時刻: ${timeStr}`, originX + viewW - textInset, barY + 15);
  }
  ctx.restore();
}

function drawSharedSolidsAndLadders(scr, opts = {}) {
  const isDarkDungeon = Boolean(opts.dark);

  for (const s of (scr?.solids || [])) {
    if (isDarkDungeon) {
      ctx.fillStyle = s.hatched ? "#1c1917" : (opts.solidFill || "#44403c");
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = s.hatched ? "#57534e" : (opts.solidTop || "#a8a29e");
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
    ctx.fillStyle = isDarkDungeon ? "#f87171" : "#dc2626";
    ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.fillStyle = isDarkDungeon ? "#b91c1c" : "#dc2626";
    ctx.fillRect(p.x, p.y + 7, p.w, 2.5);
  }

  for (const l of (scr?.ladders || [])) {
    const drawLadderPath = () => {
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
    };

    if (isDarkDungeon) {
      ctx.strokeStyle = "#0c0a09";
      ctx.lineWidth = 5;
      drawLadderPath();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      drawLadderPath();
    } else {
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      drawLadderPath();
    }
  }
}

// ============================================================================
// EXIT MARK, SHARED PICKUPS & ENTITY DISPATCH
// ============================================================================

function drawSubtleExitMark(scr) {
  const exit = scr?.exit;
  if (!exit) return;

  const renderer = getActiveStageRenderer(scr);
  const isDarkDungeon = renderer && typeof renderer.isDarkDungeon === "function" ? renderer.isDarkDungeon(scr) : false;
  if ((exit.lockedUntilBossDead || game.roomType === "BOSS") && !game.bossDefeated) return;

  const worldW = (scr && scr.worldW) || (typeof game !== "undefined" && game.worldW) || (typeof W === "number" ? W : 984);
  const isVault = Boolean(scr.isFinal || exit.label === "VAULT");
  const pulse = 0.65 + Math.sin(game.elapsedTime * 5) * 0.30;
  const wobble = Math.sin(game.elapsedTime * 5) * 3;
  const cx = exit.x + exit.w / 2;
  const isUp = exit.dir === "up" || exit.side === "up" || (exit.w >= exit.h && exit.y < H * 0.72);
  const isLeft = !isUp && (exit.dir === "left" || exit.side === "left" || (!exit.dir && !exit.side && cx < worldW * 0.5));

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
  if (isUp) ctx.rotate(-Math.PI / 2);
  else if (isLeft) ctx.scale(-1, 1);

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

function drawShinyCoinPickup(p, bob) {
  const cleanCoins = typeof getStageCoinsCanvas === "function" ? getStageCoinsCanvas() : null;
  const stageKey = typeof getCurrentStageFolderKey === "function" ? getCurrentStageFolderKey() : "001";
  const stageStatus = (typeof _stageCoinsCache !== "undefined" && _stageCoinsCache[stageKey]?.status) || "loading";

  if (!cleanCoins && stageStatus === "missing") {
    const crownSrc = typeof EXTRA_SPRITES !== "undefined" && EXTRA_SPRITES.crown?.loaded
      ? UBRender.unwrapDrawable(EXTRA_SPRITES.crown)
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

  const t = game.elapsedTime + p.x * 0.019 + p.y * 0.013;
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
      const bandCenter = -bw * 0.35 + (sweepCycle / 0.45) * (bw * 1.70);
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
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function cleanChickenSprite(spr) {
  if (!spr || spr.canvas || spr._cleanFailed) return;
  try {
    const rawSrc = UBRender.unwrapDrawable(spr);
    const w = rawSrc ? (rawSrc.naturalWidth || rawSrc.width) : 0;
    const h = rawSrc ? (rawSrc.naturalHeight || rawSrc.height) : 0;
    if (!rawSrc || w <= 0 || h <= 0) return;

    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d", { willReadFrequently: true });

    const imgData = (rawSrc instanceof HTMLCanvasElement)
      ? rawSrc.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h)
      : (octx.drawImage(rawSrc, 0, 0, w, h), octx.getImageData(0, 0, w, h));

    const d = imgData.data;
    const visited = new Uint8Array(w * h);
    const stack = [];
    const isNearWhite = (idx) => {
      const p4 = idx * 4;
      return d[p4] >= 230 && d[p4 + 1] >= 230 && d[p4 + 2] >= 230;
    };

    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) stack.push(y * w, y * w + (w - 1));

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
      const cw = maxX - minX + 1, ch = maxY - minY + 1;
      const trimmed = document.createElement("canvas");
      trimmed.width = cw;
      trimmed.height = ch;
      const tctx = trimmed.getContext("2d", { willReadFrequently: true });
      tctx.putImageData(octx.getImageData(minX, minY, cw, ch), 0, 0);
      spr.canvas = trimmed;
    } else {
      spr.canvas = off;
    }
  } catch (_) {
    spr._cleanFailed = true;
  }
}

function drawChickenPickup(p, bob) {
  const spr = typeof EXTRA_SPRITES !== "undefined" ? EXTRA_SPRITES.chicken : null;
  if (spr && spr.loaded) {
    cleanChickenSprite(spr);
    const src = UBRender.unwrapDrawable(spr);
    if (src) {
      const sw = src.naturalWidth || src.width || p.w;
      const sh = src.naturalHeight || src.height || p.h;
      const drawW = Math.max(p.w, 36);
      const drawH = Math.round(drawW * (sh / Math.max(1, sw)));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, Math.round(p.x + (p.w - drawW) * 0.5), Math.round(p.y + p.h - drawH + bob), drawW, drawH);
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

function drawOffscreenThreatIndicators(scr) {
  const worldW = (typeof game !== "undefined" && game.worldW) || W;
  const worldH = (typeof game !== "undefined" && game.worldH) || H;
  const camX = (typeof game !== "undefined" && Number.isFinite(game.viewW) && game.viewW > 0) ? (game.camX || 0) : (GAME_CAMERA.x || 0);
  const camY = (typeof game !== "undefined" && Number.isFinite(game.viewH) && game.viewH > 0) ? (game.camY || 0) : (GAME_CAMERA.y || 0);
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
    if (renderer && typeof renderer.hideOffscreenIndicator === "function" && renderer.hideOffscreenIndicator(e)) continue;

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

function drawScreenEntities(scr) {
  if (!scr) return;
  UBRender.captureTransform();

  const renderer = getActiveStageRenderer(scr);
  const isDarkDungeon = renderer && typeof renderer.isDarkDungeon === "function" ? renderer.isDarkDungeon(scr) : false;

  if (scr.exit) drawSubtleExitMark(scr);

  for (const p of (scr.pickups || [])) {
    if (!p || p.collected) continue;
    const bob = Math.sin(game.elapsedTime * 5) * 3;

    try {
      if (renderer && typeof renderer.drawPickup === "function" && renderer.drawPickup(p, bob, isDarkDungeon)) continue;

      if (p.type === "crown" || p.type === "coin") {
        drawShinyCoinPickup(p, bob);
      } else if (p.type === "chicken") {
        drawChickenPickup(p, bob);
      } else if (p.type === "hat") {
        const hatSrc = EXTRA_SPRITES?.hat?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.hat) : null;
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
          ? UBRender.unwrapDrawable(sheetItems[variant % sheetItems.length])
          : null;
        const singleTreasure = EXTRA_SPRITES?.treasure?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.treasure) : null;

        if (chestCanvas) {
          const drawH = p.h;
          const drawW = Math.round(drawH * (chestCanvas.width / Math.max(1, chestCanvas.height)));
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
    } catch (_) {
      ctx.fillStyle = "#facc15";
      ctx.fillRect(p.x, p.y + bob, p.w || 24, p.h || 24);
    }
  }

  for (const e of (scr.enemies || [])) {
    if (!e) continue;
    const isDying = !e.alive;
    if (isDying) {
      // Book 03 & Book 04 enemies with dedicated multi-frame corpses render in stage drawFront
      if (e.kind === "scorpion" || e.kind === "dartman" || e.kind === "sandworm" || e.kind === "aibot" || e.kind === "mall_boss") continue;
      if (!((e.deathAnimTimer || 0) > 0)) continue;
    }

    try {
      let appliedDeathTransform = false;
      if (isDying) {
        const ratio = Math.max(0, Math.min(1, (e.deathAnimTimer || 0) / Math.max(0.01, e.deathAnimMax || 0.44)));
        const prog = 1 - ratio;
        const cx = e.x + e.w * 0.5;
        const fy = e.y + e.h;
        const dir = e.deathDir || -(e.facing || 1);
        ctx.save();
        appliedDeathTransform = true;
        ctx.globalAlpha = Math.max(0, ratio);
        ctx.translate(cx + dir * prog * 18, fy - Math.sin(prog * Math.PI) * 10);
        ctx.rotate(dir * prog * 1.15);
        ctx.translate(-cx, -fy);
      }

      if (renderer && typeof renderer.drawEnemy === "function" && renderer.drawEnemy(e, isDarkDungeon)) {
        if (appliedDeathTransform) ctx.restore();
        continue;
      }

      if (e.kind === "alien") {
        drawAlienEnemy(e, isDarkDungeon);
      } else {
        ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#475569";
        ctx.fillRect(e.x, e.y, e.w, e.h);
      }

      if (appliedDeathTransform) ctx.restore();
      if (!isDying && (e.stunTimer || 0) > 0) drawEnemyStunStars(e);
    } catch (_) {
      ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#dc2626";
      ctx.fillRect(e.x, e.y, e.w || 32, e.h || 44);
    }
  }

  drawOffscreenThreatIndicators(scr);
}

// ============================================================================
// SHARED HAT ALIEN & LAYERED HERO RENDERERS
// ============================================================================

function drawAlienEnemy(e, isDarkDungeon = false) {
  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  const breath = Math.sin((game.elapsedTime || 0) * 4.2) * 0.025;
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = (1 + hitP * 0.14) * (1 - breath * 0.5);
  const sy = (1 - hitP * 0.12) * (1 + breath);

  if (e.alive) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.48, 4.5, 0.34);
  }

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale((e.facing === -1 ? 1 : -1) * sx, sy);

  const alienSrc = EXTRA_SPRITES?.alien?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.alien) : null;
  if (alienSrc) {
    const drawW = e.w * 1.45;
    UBRender.drawSpriteWithFlash(ctx, alienSrc, -drawW * 0.5, -e.h, drawW, e.h, e.hurtTimer);
  } else {
    ctx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#22c55e";
    ctx.fillRect(-12, -52, 24, 52);
    ctx.fillStyle = e.hurtTimer > 0 ? "#dc2626" : "#475569";
    ctx.fillRect(-20, -74, 40, 22);
  }
  ctx.restore();

  if (e.alive && e.cannonWindingUp) {
    const p = 1 - Math.max(0, Math.min(1, (e.cannonWindupTimer || 0) / 0.55));
    UBRender.drawTelegraphGlint(ctx, cx + (e.facing || -1) * 10, e.y + 8, "#f87171", p, 12);
  }

  if (!e.alive) return;

  UBRender.drawHpBar(ctx, cx, e.y - 10, e.w, e.hp, e.maxHp, (e.stunTimer || 0) > 0 ? "#fde047" : "#38bdf8");

  ctx.fillStyle = isDarkDungeon ? "#facc15" : "#0f172a";
  ctx.font = "bold 9px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("頂帽大炮 / HAT CANNON / 大砲帽", cx, e.y - 14);
  if (e.cannonWindingUp) {
    ctx.fillStyle = "#f87171";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText("FIRE! 開火! 発射!", cx, e.y - 25);
  }
  ctx.textAlign = "left";
}

function drawSpriteLayer(layer, dx, dy, dw, dh, clipZone = null) {
  if (!layer || !layer.loaded) return false;
  const src = UBRender.unwrapDrawable(layer);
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

function drawAnimatedSpriteLegs(legLayer, spriteW, spriteH, animState, animTimer, heroVy = 0) {
  const src = UBRender.unwrapDrawable(legLayer);
  if (!src) return;
  const legTopRatio = 0.65;
  const legY = -spriteH * (1 - legTopRatio);
  const legH = spriteH * (1 - legTopRatio);

  if (animState !== "RUN" && animState !== "CLIMB" && animState !== "JUMP") {
    drawSpriteLayer(legLayer, -spriteW / 2, -spriteH, spriteW, spriteH, [0, legTopRatio, 1, 1 - legTopRatio]);
    return;
  }

  const hipY = -spriteH * 0.33;
  let backAngle = 0, frontAngle = 0;
  let backLift = 0, frontLift = 0;
  let backShiftX = 0, frontShiftX = 0;

  if (animState === "RUN") {
    const s = Math.sin(animTimer);
    const c = Math.cos(animTimer);
    frontAngle = s * 0.42;
    backAngle = -s * 0.42;
    frontLift = Math.max(0, c) * -3.6;
    backLift = Math.max(0, -c) * -3.6;
    frontShiftX = s * 1.4;
    backShiftX = -s * 1.4;
  } else if (animState === "JUMP") {
    const rising = heroVy < 0;
    frontAngle = rising ? 0.30 : 0.16;
    backAngle = rising ? -0.26 : -0.14;
    frontLift = rising ? -3.8 : -1.8;
    backLift = rising ? -1.4 : -0.6;
    frontShiftX = 1.2;
    backShiftX = -1.2;
  } else if (animState === "CLIMB") {
    const s = Math.sin(animTimer);
    frontAngle = s * 0.18;
    backAngle = -s * 0.18;
    frontLift = Math.max(0, s) * -4.2;
    backLift = Math.max(0, -s) * -4.2;
  }

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  // Back leg (left half of sprite, hip-pivoted with subtle alpha depth — avoids slow per-frame ctx.filter)
  ctx.save();
  ctx.translate(-3.5 + backShiftX, hipY + backLift);
  ctx.rotate(backAngle);
  ctx.translate(3.5, -hipY);
  ctx.beginPath();
  ctx.rect(-spriteW * 0.5, legY - 1, spriteW * 0.52, legH + 5);
  ctx.clip();
  ctx.globalAlpha = 0.88;
  ctx.drawImage(src, -spriteW / 2, -spriteH, spriteW, spriteH);
  ctx.restore();

  // Front leg (right half of sprite, hip-pivoted)
  ctx.save();
  ctx.translate(3.5 + frontShiftX, hipY + frontLift);
  ctx.rotate(frontAngle);
  ctx.translate(-3.5, -hipY);
  ctx.beginPath();
  ctx.rect(-1.5, legY - 1, spriteW * 0.54, legH + 5);
  ctx.clip();
  ctx.drawImage(src, -spriteW / 2, -spriteH, spriteW, spriteH);
  ctx.restore();

  ctx.imageSmoothingEnabled = prevSmooth;
}

function drawAimingGunArm(localAimAngle, opts = {}) {
  const isTremor = Boolean(opts.isTremor);
  const recoilKick = Number.isFinite(opts.recoilKick) ? opts.recoilKick : (opts.hasGunRecoil ? 3.2 : 0);
  const flashTimer = Number.isFinite(opts.muzzleFlashTimer) ? opts.muzzleFlashTimer : (opts.hasGunRecoil ? 0.05 : 0);
  const flashFrame = opts.muzzleFlashFrame || 0;
  const reloadTimer = Number.isFinite(opts.gunReloadTimer) ? opts.gunReloadTimer : 0;
  const throwTimer = Number.isFinite(opts.throwAnimTimer) ? opts.throwAnimTimer : 0;
  const tClock = Number.isFinite(opts.timeSec) && opts.timeSec > 0
    ? opts.timeSec
    : ((typeof game !== "undefined" && game.elapsedTime > 0) ? game.elapsedTime : (performance.now() * 0.001));
  const isFiring = Boolean(opts.isFiringBurst || recoilKick > 0.15 || flashTimer > 0 || opts.hasGunRecoil);

  const clampedAngle = Math.max(-1.28, Math.min(1.28, localAimAngle));
  const jitter = isTremor
    ? (Math.sin(tClock * 58) * (isFiring ? 0.105 : 0.048) + Math.cos(tClock * 83) * (isFiring ? 0.045 : 0.018))
    : 0;
  const shakeOffX = isTremor ? Math.sin(tClock * 67) * (isFiring ? 1.15 : 0.38) : 0;
  const shakeOffY = isTremor ? Math.cos(tClock * 79) * (isFiring ? 0.95 : 0.32) : 0;

  // Reload tilt arc (rifle tilts up while changing drum mag)
  let reloadPitch = 0;
  let reloadMagHidden = false;
  let reloadProgress = 0;
  if (reloadTimer > 0 && typeof GUN_RELOAD_TIME === "number" && GUN_RELOAD_TIME > 0) {
    reloadProgress = 1 - Math.max(0, Math.min(1, reloadTimer / GUN_RELOAD_TIME));
    reloadPitch = -Math.sin(reloadProgress * Math.PI) * 0.48;
    reloadMagHidden = reloadProgress > 0.22 && reloadProgress < 0.72;
  }

  // Recoil climb + kickback
  const recoilClimb = recoilKick > 0 ? -(recoilKick / 4.2) * 0.085 : 0;
  const rx = -recoilKick;

  ctx.save();
  // Shoulder pivot aligned to chest/collar of 54x66 hero sprite
  ctx.translate(2 + shakeOffX, -36.5 + shakeOffY);
  ctx.rotate(clampedAngle + jitter + recoilClimb + reloadPitch);

  // 1. Rear arm / shoulder bridge (visibly thinner bare trembling arm for Tremor hunter)
  if (isTremor) {
    ctx.fillStyle = "#1c0d06";
    ctx.fillRect(-6.2, -1.3, 8.4, 2.8);
    ctx.fillStyle = "#e8a87c";
    ctx.fillRect(-5.8, -0.8, 7.4, 1.7);
    ctx.fillStyle = "#c27d53";
    ctx.fillRect(-5.8, 0.3, 7.2, 0.6);
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-5.5, -2.6, 8, 5.2);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-4.5, -1.8, 5.5, 2.2);
  }

  // 2. Wooden AK stock (tucked toward shoulder)
  ctx.fillStyle = "#451a03";
  ctx.fillRect(-7.5 + rx, -2.0, 9.5, 5.4);
  ctx.fillStyle = "#92400e";
  ctx.fillRect(-6.8 + rx, -1.3, 8.2, 3.8);
  ctx.fillStyle = "#b45309";
  ctx.fillRect(-6.2 + rx, -1.1, 6.8, 1.4);

  // 3. Pistol grip + trigger hand (thin bare fingers for Tremor, gloved otherwise)
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0.2 + rx, 1.8, 3.6, 5.2);
  ctx.fillStyle = "#78350f";
  ctx.fillRect(0.8 + rx, 2.4, 2.2, 3.8);
  ctx.fillStyle = isTremor ? "#e8a87c" : "#334155";
  ctx.fillRect(0.7 + rx, 1.5, isTremor ? 2.4 : 3.2, isTremor ? 2.0 : 2.6);

  // 4. Drum Magazine (iconic round drum matching char/normal_char.jpg)
  if (!reloadMagHidden) {
    const magDropY = (reloadTimer > 0 && reloadProgress >= 0.72)
      ? (1 - (reloadProgress - 0.72) / 0.28) * 5.5
      : 0;
    ctx.save();
    ctx.translate(8.4 + rx, 4.9 + magDropY);
    ctx.fillStyle = "#090d16";
    ctx.beginPath();
    ctx.arc(0, 0, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#27272a";
    ctx.beginPath();
    ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#52525b";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 1.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#71717a";
    ctx.fillRect(-0.6, -0.6, 1.2, 1.2);
    ctx.restore();
  }

  // 5. Steel AK Receiver & Dust Cover
  ctx.fillStyle = "#090d16";
  ctx.fillRect(1.0 + rx, -3.2, 12.2, 5.8);
  ctx.fillStyle = "#334155";
  ctx.fillRect(1.7 + rx, -2.5, 10.6, 4.2);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(2.2 + rx, -2.3, 8.6, 1.2);
  // Ejection port / bolt gleam (slides back on recoil)
  ctx.fillStyle = recoilKick > 1.5 ? "#fde047" : "#94a3b8";
  ctx.fillRect(5.2 + rx * 1.25, -1.6, 3.4, 1.3);

  // 6. Wooden Handguard + Gas Tube
  ctx.fillStyle = "#451a03";
  ctx.fillRect(12.2 + rx, -2.6, 6.2, 4.6);
  ctx.fillStyle = "#b45309";
  ctx.fillRect(12.8 + rx, -2.0, 5.0, 3.2);
  ctx.fillStyle = "#d97706";
  ctx.fillRect(13.0 + rx, -1.8, 4.4, 1.0);

  // 7. Forward Support Hand gripping handguard (thin bare fingers for Tremor)
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(13.2 + rx, 0.3, isTremor ? 3.2 : 4.0, isTremor ? 2.5 : 3.2);
  ctx.fillStyle = isTremor ? "#e8a87c" : "#475569";
  ctx.fillRect(13.7 + rx, 0.7, isTremor ? 2.2 : 2.8, isTremor ? 1.5 : 1.8);

  // 8. Steel Barrel, Front Sight Post & Muzzle Brake
  ctx.fillStyle = "#090d16";
  ctx.fillRect(18.0 + rx, -2.0, 6.4, 2.8);
  ctx.fillStyle = "#475569";
  ctx.fillRect(18.2 + rx, -1.4, 5.8, 1.4);
  // Front sight post
  ctx.fillStyle = "#090d16";
  ctx.fillRect(21.4 + rx, -4.0, 1.5, 2.2);
  // Muzzle tip flange
  ctx.fillStyle = "#64748b";
  ctx.fillRect(23.6 + rx, -2.2, 1.5, 3.2);

  // 9. Multi-frame Starburst Muzzle Flash + Warm Light Halo
  if (flashTimer > 0) {
    const fx = 25.4 + rx;
    const fy = -0.6;
    const fScale = 0.85 + (flashFrame % 3) * 0.16;
    const fRot = (flashFrame - 1) * 0.24;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(fRot);

    // Warm additive glow halo
    const halo = ctx.createRadialGradient(2, 0, 1, 2, 0, 14 * fScale);
    halo.addColorStop(0, "rgba(255, 251, 235, 0.92)");
    halo.addColorStop(0.35, "rgba(250, 204, 21, 0.62)");
    halo.addColorStop(0.75, "rgba(249, 115, 22, 0.22)");
    halo.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(2, 0, 14 * fScale, 0, Math.PI * 2);
    ctx.fill();

    // Outer orange starburst spikes
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(4.5 * fScale, -5.8 * fScale);
    ctx.lineTo(4.0 * fScale, -2.0 * fScale);
    ctx.lineTo(13.5 * fScale, -0.5 * fScale);
    ctx.lineTo(4.0 * fScale, 1.8 * fScale);
    ctx.lineTo(5.2 * fScale, 5.6 * fScale);
    ctx.closePath();
    ctx.fill();

    // Inner yellow flame
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.moveTo(-0.5, 0);
    ctx.lineTo(3.2 * fScale, -3.4 * fScale);
    ctx.lineTo(9.2 * fScale, 0);
    ctx.lineTo(3.2 * fScale, 3.4 * fScale);
    ctx.closePath();
    ctx.fill();

    // White hot core
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(2.2, 0, 2.3 * fScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. Subtle reload progress micro-arc above receiver
  if (reloadTimer > 0) {
    ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(18, -7);
    ctx.stroke();
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(2 + 16 * reloadProgress, -7);
    ctx.stroke();
  }

  ctx.restore();

  // 11. Bone-throw overhand follow-through arc VFX
  if (throwTimer > 0) {
    const p = 1 - Math.max(0, Math.min(1, throwTimer / 0.24));
    ctx.save();
    ctx.translate(4, -39);
    ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - p) * 0.72})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, 15, -1.6 + p * 0.9, -0.2 + p * 1.4);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEquippedCannonHat(topHeadY, hatRecoilTimer = 0) {
  ctx.save();
  const recoilP = hatRecoilTimer > 0 ? Math.sin((hatRecoilTimer / 0.28) * Math.PI) : 0;
  ctx.translate(-recoilP * 2.5, -recoilP * 3.0);
  ctx.rotate(-recoilP * 0.14);
  ctx.scale(-1, 1);
  const hatSrc = EXTRA_SPRITES?.hat?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.hat) : null;
  if (hatSrc) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hatSrc, -36 * 0.56, topHeadY - 26 + 5, 36, 26);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = hero.hatAmmo > 0 ? "#facc15" : "#854d0e";
    ctx.fillRect(-10, topHeadY - 4, 20, 4);
    ctx.fillRect(-6, topHeadY - 10, 12, 6);
  }
  if (recoilP > 0.15) {
    ctx.strokeStyle = `rgba(254, 240, 138, ${recoilP * 0.75})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-10, topHeadY - 11, 5 + (1 - recoilP) * 7, 3 + (1 - recoilP) * 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLayeredCharacter(footX, footY, scaleFactor, activeTraits, timeSec, opts = {}) {
  const spriteW = 54, spriteH = 66;
  const facing = opts.facing === -1 ? -1 : 1;
  const traits = activeTraits || {};
  const orderList = opts.selectedOrder && opts.selectedOrder.length > 0
    ? opts.selectedOrder
    : TRAIT_ORDER.filter(id => traits[id]);

  const rawAim = opts.showAimGun ? (opts.localAimAngle ?? 0) : 0;
  // Distribute aim tilt smoothly across torso + head so the neck seam stays seamless
  const torsoAimLean = Math.max(-0.15, Math.min(0.15, rawAim * 0.13));
  const headPitch = Math.max(-0.24, Math.min(0.24, rawAim * 0.22));
  const breathWave = opts.animState === "IDLE" ? Math.sin((timeSec || 0) * 3.4) : 0;
  const breathY = breathWave * 0.85;
  const squashX = opts.scaleX ?? 1.0;
  const squashY = (opts.scaleY ?? 1.0) * (1 + breathWave * 0.012);

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(facing * scaleFactor * squashX, scaleFactor * squashY);
  ctx.rotate((opts.runTilt ?? 0) + (opts.hurtTilt ?? 0));

  if (typeof CHAR_LAYERS !== "undefined" && CHAR_LAYERS.base && CHAR_LAYERS.base.loaded) {
    // 1. Articulated Hip-Pivoted Legs
    const legLayer = (traits.prosthesis && CHAR_LAYERS.prosthesis?.loaded) ? CHAR_LAYERS.prosthesis : CHAR_LAYERS.base;
    drawAnimatedSpriteLegs(legLayer, spriteW, spriteH, opts.animState ?? "IDLE", opts.animTimer ?? 0, opts.heroVy ?? 0);

    // 2. Upper Body (Waist-pivoted torso + trait overlays + seamless head)
    const hasTremorLayer = Boolean(traits.tremor && CHAR_LAYERS.tremor?.loaded);
    const upperBaseLayer = hasTremorLayer ? CHAR_LAYERS.tremor : CHAR_LAYERS.base;
    const tClock = Number.isFinite(timeSec) && timeSec > 0
      ? timeSec
      : ((typeof game !== "undefined" && game.elapsedTime > 0) ? game.elapsedTime : (performance.now() * 0.001));
    const isFiringBurst = Boolean(
      (opts.recoilKick || 0) > 0.15 ||
      (opts.muzzleFlashTimer || 0) > 0 ||
      opts.gunRecoil ||
      (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY" && (hero.gunBurstRemaining || 0) > 0)
    );

    ctx.save();
    ctx.translate(0, -spriteH * 0.34 + breathY);
    ctx.rotate(torsoAimLean);
    ctx.translate(0, spriteH * 0.34);

    drawSpriteLayer(upperBaseLayer, -spriteW / 2, -spriteH, spriteW, spriteH, [0, 0.36, 1, 0.36]);

    for (const traitId of orderList) {
      if (!traits[traitId] || traitId === "prosthesis" || traitId === "blind" || traitId === "deaf" || traitId === "tremor") continue;
      if (CHAR_LAYERS[traitId]?.loaded) {
        drawSpriteLayer(CHAR_LAYERS[traitId], -spriteW / 2, -spriteH, spriteW, spriteH, TRAIT_BODY_ZONES[traitId] || null);
      }
    }

    // Head & shoulders with gentle natural pitch (uses upperBaseLayer so Tremor keeps thin upper arms)
    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(headPitch);
    ctx.translate(0, 40);

    drawSpriteLayer(upperBaseLayer, -spriteW / 2, -spriteH, spriteW, spriteH, [0, 0, 1, 0.43]);
    for (const traitId of orderList) {
      if (!traits[traitId] || (traitId !== "blind" && traitId !== "deaf")) continue;
      if (CHAR_LAYERS[traitId]?.loaded) {
        drawSpriteLayer(CHAR_LAYERS[traitId], -spriteW / 2, -spriteH, spriteW, spriteH, TRAIT_BODY_ZONES[traitId] || null);
      }
    }
    if (opts.hasMissileHat) drawEquippedCannonHat(-56, opts.hatRecoilTimer || 0);
    ctx.restore();

    // Active upper-arm shaking overlay & vibration ticks for Tremor hunter
    if (traits.tremor && hasTremorLayer) {
      const amp = isFiringBurst ? 1.35 : 0.42;
      const jx = Math.sin(tClock * 61) * amp;
      const jy = Math.cos(tClock * 77) * amp * 0.72;
      drawSpriteLayer(CHAR_LAYERS.tremor, -spriteW / 2 + jx, -spriteH + jy, spriteW, spriteH, [0.255, 0.250, 0.175, 0.215]);
      drawSpriteLayer(CHAR_LAYERS.tremor, -spriteW / 2 - jx * 0.8, -spriteH + jy, spriteW, spriteH, [0.535, 0.285, 0.105, 0.140]);

      // Subtle trembling motion ticks beside shaking thin upper arm (stronger while shooting)
      const tickPulse = 0.5 + 0.5 * Math.sin(tClock * 46);
      const tickAlpha = isFiringBurst ? (0.55 + 0.35 * tickPulse) : (0.18 + 0.16 * tickPulse);
      ctx.save();
      ctx.strokeStyle = isFiringBurst ? `rgba(253, 224, 71, ${tickAlpha})` : `rgba(226, 232, 240, ${tickAlpha})`;
      ctx.lineWidth = isFiringBurst ? 1.25 : 0.9;
      ctx.lineCap = "round";
      const sideShift = (Math.floor(tClock * 28) % 2 === 0) ? -0.8 : 0.8;
      ctx.beginPath();
      // Near upper-arm shiver arcs
      ctx.arc(-11.5 + sideShift, -43.5, 3.2, 2.35, 3.95);
      ctx.moveTo(-13.8 + sideShift, -45.2);
      ctx.lineTo(-14.6 + sideShift, -41.8);
      if (isFiringBurst) {
        // Far upper-arm shiver arc while firing
        ctx.moveTo(7.4 - sideShift, -44.2);
        ctx.lineTo(8.3 - sideShift, -40.8);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (opts.showAimGun) {
      drawAimingGunArm((opts.localAimAngle ?? 0) - torsoAimLean, {
        isTremor: traits.tremor,
        timeSec: tClock,
        isFiringBurst,
        hasGunRecoil: opts.gunRecoil ?? false,
        recoilKick: opts.recoilKick,
        muzzleFlashTimer: opts.muzzleFlashTimer,
        muzzleFlashFrame: opts.muzzleFlashFrame,
        gunReloadTimer: opts.gunReloadTimer,
        throwAnimTimer: opts.throwAnimTimer
      });
    }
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
    if (opts.hasMissileHat) drawEquippedCannonHat(-54, opts.hatRecoilTimer || 0);
    if (opts.showAimGun) {
      drawAimingGunArm(opts.localAimAngle ?? 0, {
        isTremor: traits.tremor,
        hasGunRecoil: opts.gunRecoil ?? false,
        recoilKick: opts.recoilKick,
        muzzleFlashTimer: opts.muzzleFlashTimer,
        muzzleFlashFrame: opts.muzzleFlashFrame,
        gunReloadTimer: opts.gunReloadTimer,
        throwAnimTimer: opts.throwAnimTimer
      });
    }
  }

  ctx.restore();
}

function drawHero() {
  if (typeof hero === "undefined" || !hero) return;
  UBRender.ensureHeroSpawnValid(typeof game !== "undefined" ? game.activeScreen : null);
  UBRender.captureTransform();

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
  const runBobY = hero.animState === "RUN" ? Math.abs(Math.sin(hero.animTimer)) * -3.2 : 0;
  const runTilt = hero.animState === "RUN" ? Math.sin(hero.animTimer) * 0.04 + 0.045 : 0;
  const climbBobX = hero.animState === "CLIMB" ? Math.sin(hero.animTimer) * 2.5 : 0;
  const jumpSquashY = hero.animState === "JUMP" ? -2.2 : 0;

  // Squash & Stretch from jump takeoff / landing impact
  let scaleX = 1.0, scaleY = 1.0;
  if ((hero.landSquashTimer || 0) > 0) {
    const p = hero.landSquashTimer / 0.15;
    scaleX = 1 + 0.14 * p;
    scaleY = 1 - 0.13 * p;
  } else if ((hero.jumpStretchTimer || 0) > 0) {
    const p = hero.jumpStretchTimer / 0.16;
    scaleX = 1 - 0.09 * p;
    scaleY = 1 + 0.11 * p;
  }

  const hurtTilt = (hero.hurtTiltTimer || 0) > 0
    ? -0.22 * (hero.hurtTiltTimer / 0.28)
    : 0;

  const footX = hero.x + hero.w / 2 + climbBobX;
  const groundY = hero.y + hero.h + 1;
  const footY = hero.y + hero.h + 6 + pantY + runBobY + jumpSquashY;
  const aimAngle = Number.isFinite(hero.aimAngle) ? hero.aimAngle : 0;
  const localAimAngle = facing === 1 ? aimAngle : Math.atan2(Math.sin(aimAngle), -Math.cos(aimAngle));

  // Ground contact shadow beneath feet
  if (hero.grounded) {
    UBRender.drawGroundShadow(ctx, footX, groundY, 15 * scaleX, 3.8, 0.34);
  } else if (!hero.onLadder) {
    UBRender.drawGroundShadow(ctx, footX, groundY + 4, 10, 2.5, 0.14);
  }

  drawLayeredCharacter(footX, footY, 1.0, hero.traits, time, {
    facing,
    runTilt,
    hurtTilt,
    scaleX,
    scaleY,
    heroVy: hero.vy || 0,
    animState: hero.animState,
    animTimer: hero.animTimer,
    hasMissileHat: hero.hasMissileHat,
    hatRecoilTimer: hero.hatRecoilTimer || 0,
    selectedOrder: hero.stats?.selectedOrder,
    showAimGun: game.state === "PLAY",
    localAimAngle,
    gunRecoil: hero.gunCooldown > GUN_SHOT_INTERVAL * 0.45,
    recoilKick: hero.recoilKick || 0,
    muzzleFlashTimer: hero.muzzleFlashTimer || 0,
    muzzleFlashFrame: hero.muzzleFlashFrame || 0,
    gunReloadTimer: hero.gunReloadTimer || 0,
    throwAnimTimer: hero.throwAnimTimer || 0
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

// ============================================================================
// PROJECTILES, PARTICLES & AIM RETICLE
// ============================================================================

function drawCannonBallSprite(m) {
  const r = m.r || 11;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.rot || 0);

  const cannonSrc = EXTRA_SPRITES?.cannonball?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.cannonball) : null;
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

function drawFallbackEnemyArrow(proj) {
  const cx = proj.x + (proj.w || 28) * 0.5;
  const cy = proj.y + (proj.h || 6) * 0.5;
  const vx = proj.vx ?? -390;
  const vy = proj.vy ?? 0;
  const facing = vx < 0 ? -1 : 1;

  ctx.save();
  ctx.translate(cx, cy);
  if (facing < 0) ctx.scale(-1, 1);
  ctx.rotate(Math.atan2(vy, Math.abs(vx) || 1) * facing);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(-16, -1.5, 28, 3);
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(10, -4);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawProjectilesAndAimMark() {
  const renderer = getActiveStageRenderer(game.activeScreen);

  for (const b of (game.bullets || [])) {
    const spd = Math.max(1, Math.hypot(b.vx || 0, b.vy || 0));
    const tx = b.x - ((b.vx || 0) / spd) * 11;
    const ty = b.y - ((b.vy || 0) / spd) * 11;
    ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.fillStyle = "#1c120c";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const bone of (game.bones || [])) {
    ctx.save();
    ctx.translate(bone.x, bone.y);
    ctx.rotate(bone.rot);
    const boneSrc = EXTRA_SPRITES?.bone?.loaded ? UBRender.unwrapDrawable(EXTRA_SPRITES.bone) : null;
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
      if (renderer && typeof renderer.drawProjectile === "function" && renderer.drawProjectile(proj)) continue;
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
    if (p.kind === "shell") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = "#d97706";
      ctx.fillRect(-2.0, -0.9, 4.0, 1.8);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(-1.4, -0.6, 2.2, 0.8);
      ctx.restore();
    } else if (p.kind === "mag") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#52525b";
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    } else if (p.sparkle) {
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
    const ax = game.aimWorldX, ay = game.aimWorldY;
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
