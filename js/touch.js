// js/touch.js // Updated: 2026-12-03
"use strict";

const touchUI = {
  enabled: ("ontouchstart" in window) || navigator.maxTouchPoints > 0,
  listening: false,
  activeTouches: new Map(),
  dpadCenter: { x: 108, y: H - 112 },
  dpadRingR: 94,
  buttons: [],
  lastW: 0,
  lastH: 0,
  lastPortrait: false
};

const TOUCH_DPAD_FLAGS = {
  LEFT: "aHeld", RIGHT: "dHeld", UP: "wHeld", DOWN: "sHeld"
};

const TOUCH_ACTION_FLAGS = {
  JUMP: "jumpHeld", FIRE: "gunHeld", BONE: "boneHeld", HAT: "hatHeld"
};

/**
 * Clears all active touch pointers tracked in `touchUI.activeTouches`.
 */
function clearGameTouches() {
  touchUI.activeTouches.clear();
}

/**
 * Computes and stores the canvas coordinates and hit radii for the on-screen virtual
 * D-pad and action buttons (`FIRE`, `JUMP`, `BONE`, `HAT`), scaled to fit the compact
 * 190px portrait control deck or landscape overlay.
 */
function buildTouchLayout() {
  const isPortrait = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
  const cw = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.canvasW) || W;
  const ch = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.canvasH) || H;

  touchUI.lastW = cw;
  touchUI.lastH = ch;
  touchUI.lastPortrait = isPortrait;

  if (isPortrait) {
    const deckTop = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.playH) || H;
    const deckH = Math.max(150, ch - deckTop);
    const deckCenterY = deckTop + deckH * 0.50;

    const dpadR = Math.min(36, Math.round(deckH * 0.19));
    const step = Math.min(54, Math.round(deckH * 0.28));
    const cx = 132;
    const cy = deckCenterY;

    touchUI.dpadCenter = { x: cx, y: cy };
    touchUI.dpadRingR = step + dpadR + 6;
    touchUI.buttons = [
      { id: "LEFT",  label: "◀", cx: cx - step, cy, r: dpadR },
      { id: "RIGHT", label: "▶", cx: cx + step, cy, r: dpadR },
      { id: "UP",    label: "▲", cx, cy: cy - step, r: dpadR },
      { id: "DOWN",  label: "▼", cx, cy: cy + step, r: dpadR },

      {
        id: "FIRE", label: "GUN",
        cx: cw - 96,
        cy: deckCenterY + 18,
        r: 48,
        color: "rgba(29, 78, 216, 0.85)"
      },
      {
        id: "JUMP", label: "JUMP",
        cx: cw - 216,
        cy: deckCenterY + 26,
        r: 42,
        color: "rgba(22, 163, 74, 0.85)"
      },
      {
        id: "BONE", label: "BONE",
        cx: cw - 204,
        cy: deckCenterY - 46,
        r: 34,
        color: "rgba(217, 119, 6, 0.85)"
      },
      {
        id: "HAT", label: "HAT",
        cx: cw - 92,
        cy: deckCenterY - 54,
        r: 34,
        color: "rgba(220, 38, 38, 0.85)"
      }
    ];
    return;
  }

  const cx = 108;
  const cy = H - 112;
  const step = 56;

  touchUI.dpadCenter = { x: cx, y: cy };
  touchUI.dpadRingR = 94;
  touchUI.buttons = [
    { id: "LEFT",  label: "◀", cx: cx - step, cy, r: 34 },
    { id: "RIGHT", label: "▶", cx: cx + step, cy, r: 34 },
    { id: "UP",    label: "▲", cx, cy: cy - step, r: 34 },
    { id: "DOWN",  label: "▼", cx, cy: cy + step, r: 34 },

    { id: "FIRE", label: "GUN",  cx: W - 86,  cy: H - 96,  r: 42, color: "rgba(29, 78, 216, 0.58)" },
    { id: "JUMP", label: "JUMP", cx: W - 184, cy: H - 78,  r: 36, color: "rgba(22, 163, 74, 0.58)" },
    { id: "BONE", label: "BONE", cx: W - 168, cy: H - 164, r: 30, color: "rgba(217, 119, 6, 0.58)" },
    { id: "HAT",  label: "HAT",  cx: W - 80,  cy: H - 184, r: 30, color: "rgba(220, 38, 38, 0.58)" }
  ];
}

/**
 * Rebuilds the touch layout automatically if canvas dimensions or orientation changed.
 */
function ensureTouchLayoutCurrent() {
  const isPortrait = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
  const cw = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.canvasW) || W;
  const ch = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.canvasH) || H;

  if (
    !touchUI.buttons.length ||
    touchUI.lastW !== cw ||
    touchUI.lastH !== ch ||
    touchUI.lastPortrait !== isPortrait
  ) {
    buildTouchLayout();
  }
}

/**
 * Returns the closest virtual touch button within its circular hit zone (+12px padding),
 * ignoring hidden `HAT`/`BONE` buttons when unavailable.
 */
function findTouchButtonAt(x, y) {
  ensureTouchLayoutCurrent();
  let best = null;
  let bestDist = Infinity;

  for (const b of touchUI.buttons) {
    if (b.id === "HAT" && typeof hero !== "undefined" && !hero.hasMissileHat) continue;
    if (b.id === "BONE" && typeof hero !== "undefined" && hero.bones <= 0) continue;

    const d = Math.hypot(x - b.cx, y - b.cy);
    if (d <= b.r + 12 && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Resolves the active button ID for a tracked touch `t`, allowing a thumb on the D-pad
 * to slide smoothly between directional buttons without lifting.
 */
function currentTouchButtonId(t) {
  if (t.role !== "DPAD") return t.btnId;
  const hovered = findTouchButtonAt(t.x, t.y);
  if (hovered && TOUCH_DPAD_FLAGS[hovered.id]) return hovered.id;
  return t.btnId;
}

/**
 * Projects a world-space aim target `(worldX, worldY)` into camera-zoomed viewport coordinates
 * and updates `mouse.screenX` and `mouse.screenY`.
 */
function setTouchWorldAim(worldX, worldY) {
  const zoom = getActiveCamZoom();
  setMouseAimFromPoint({
    x: (worldX - game.camX) * zoom,
    y: (worldY - game.camY) * zoom
  });
}

/**
 * Aims the hunter's weapon at the nearest living enemy within 520 px,
 * or defaults straight ahead along `hero.facing` if no enemies are within range.
 */
function aimAtNearestEnemyOrForward() {
  const hx = hero.x + hero.w * 0.5;
  const hy = hero.y + hero.h * 0.45;

  let aimX = hx + hero.facing * 140;
  let aimY = hy;
  let bestDist = 520;

  for (const e of (game.activeScreen?.enemies || [])) {
    if (!e.alive) continue;
    const ex = e.x + e.w * 0.5;
    const ey = e.y + e.h * 0.45;
    const dist = Math.hypot(ex - hx, ey - hy);

    if (dist < bestDist) {
      bestDist = dist;
      aimX = ex;
      aimY = ey;
    }
  }

  setTouchWorldAim(aimX, aimY);
}

/**
 * Updates the aim vector from a finger holding the `FIRE` button: auto-aims at the nearest
 * enemy when tapped near the button center (<= 16 px), or aims directionally when dragged.
 */
function aimFromTouchFireButton(t) {
  const btn = touchUI.buttons.find(b => b.id === "FIRE");
  if (!btn) return;

  const dx = t.x - btn.cx;
  const dy = t.y - btn.cy;
  if (Math.hypot(dx, dy) <= 16) {
    aimAtNearestEnemyOrForward();
  } else {
    setTouchWorldAim(
      hero.x + hero.w * 0.5 + dx * 4,
      hero.y + hero.h * 0.45 + dy * 4
    );
  }
}

/**
 * Merges active touch-screen inputs (`AIM_FIRE`, `DPAD`, and `ACTION` buttons) into the
 * raw held-input object `raw` prior to trait delay buffering and press detection.
 */
function mergeTouchHeldInput(raw) {
  if (game.state !== "PLAY") return;
  ensureTouchLayoutCurrent();

  for (const t of touchUI.activeTouches.values()) {
    if (t.role === "AIM_FIRE") {
      setMouseAimFromPoint(t);
      raw.gunHeld = true;
    } else if (t.role === "DPAD") {
      const flag = TOUCH_DPAD_FLAGS[currentTouchButtonId(t)];
      if (flag) raw[flag] = true;
    } else if (t.role === "ACTION") {
      const flag = TOUCH_ACTION_FLAGS[t.btnId];
      if (flag) raw[flag] = true;
      if (t.btnId === "FIRE") aimFromTouchFireButton(t);
    }
  }
}

/**
 * Renders the virtual D-pad ring and context-sensitive action buttons
 * (`GUN`, `JUMP`, plus `BONE` and `HAT` when inventory/equipment is available) during `PLAY`.
 */
function drawTouchControls() {
  if (!touchUI.enabled || game.state !== "PLAY") return;
  ensureTouchLayoutCurrent();

  const isPortraitDeck = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
  const pressed = new Set();
  for (const t of touchUI.activeTouches.values()) {
    const id = currentTouchButtonId(t);
    if (id) pressed.add(id);
  }

  ctx.save();
  ctx.fillStyle = isPortraitDeck ? "rgba(30, 41, 59, 0.14)" : "rgba(15, 23, 42, 0.24)";
  ctx.strokeStyle = isPortraitDeck ? "rgba(30, 41, 59, 0.35)" : "rgba(248, 250, 252, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(touchUI.dpadCenter.x, touchUI.dpadCenter.y, touchUI.dpadRingR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const b of touchUI.buttons) {
    if (b.id === "HAT" && !hero.hasMissileHat) continue;
    if (b.id === "BONE" && hero.bones <= 0) continue;

    const down = pressed.has(b.id);
    ctx.fillStyle = down
      ? "rgba(250, 204, 21, 0.92)"
      : (b.color || (isPortraitDeck ? "rgba(30, 41, 59, 0.82)" : "rgba(15, 23, 42, 0.56)"));
    ctx.strokeStyle = down
      ? "#0f172a"
      : (isPortraitDeck ? "rgba(15, 23, 42, 0.72)" : "rgba(248, 250, 252, 0.72)");
    ctx.lineWidth = down ? 3 : 2;
    ctx.beginPath();
    ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = down ? "#0f172a" : "#ffffff";
    ctx.fillText(b.label, b.cx, b.cy);
  }
  ctx.restore();
}

/**
 * Dispatches a touch tap `pt` during `BOOK_SELECT` or `SELECT` to registered UI hit boxes
 * or the respective screen click handlers (`handleBookClick` / `handleSelectClick`).
 */
function handleMenuTouchTap(pt) {
  const menuPt = typeof canvasToMenuCoords === "function" ? canvasToMenuCoords(pt) : pt;

  if (activateInputBox(setup.bookSelectBoxes, menuPt)) return true;
  if (activateInputBox(setup.uiBoxes, menuPt)) return true;
  if (activateInputBox(game.bookSelectBoxes, menuPt)) return true;

  if (game.state === "BOOK_SELECT" && typeof handleBookClick === "function") {
    return Boolean(handleBookClick(menuPt.x, menuPt.y));
  }
  return typeof handleSelectClick === "function" && Boolean(handleSelectClick(menuPt.x, menuPt.y));
}

/**
 * Attaches multi-touch (`touchstart`, `touchmove`, `touchend`, `touchcancel`) and
 * `orientationchange` / `resize` listeners on `window` so taps anywhere on the game screen
 * or bottom control strip respond immediately.
 */
function initTouchListeners() {
  if (touchUI.listening) return;
  touchUI.listening = true;
  buildTouchLayout();

  window.addEventListener("orientationchange", () => {
    resetGameInput();
    buildTouchLayout();
  });

  window.addEventListener("resize", () => {
    buildTouchLayout();
  });

  window.addEventListener("touchstart", e => {
    if (typeof game === "undefined" || inputModalIsOpen()) return;
    if (e.cancelable) e.preventDefault();
    touchUI.enabled = true;
    SFX.unlock();

    for (const finger of e.changedTouches) {
      const pt = clientToCanvasCoords(finger.clientX, finger.clientY, finger.pageX, finger.pageY);

      if (game.state === "BOOK_SELECT" || game.state === "SELECT") {
        if (!handleMenuTouchTap(pt) && game.state === "BOOK_SELECT") {
          const menuPt = typeof canvasToMenuCoords === "function" ? canvasToMenuCoords(pt) : pt;
          touchUI.activeTouches.set(finger.identifier, {
            ...menuPt, startX: menuPt.x, startY: menuPt.y, role: "BOOK_SWIPE", btnId: null
          });
        }
        continue;
      }

      const hudPt = typeof canvasToHudCoords === "function" ? canvasToHudCoords(pt) : pt;
      if (activateInputBox(game.hudButtons, hudPt)) continue;
      if (game.state !== "PLAY") continue;

      const btn = findTouchButtonAt(pt.x, pt.y);
      const isPortraitDeckTap = !btn &&
        typeof PORTRAIT_VIEW !== "undefined" &&
        PORTRAIT_VIEW.isPortrait &&
        pt.y > (PORTRAIT_VIEW.playH || H);

      if (isPortraitDeckTap) {
        touchUI.activeTouches.set(finger.identifier, {
          ...pt, role: "NONE", btnId: null
        });
        continue;
      }

      const role = !btn ? "AIM_FIRE" : (TOUCH_DPAD_FLAGS[btn.id] ? "DPAD" : "ACTION");
      touchUI.activeTouches.set(finger.identifier, {
        ...pt, role, btnId: btn?.id || null
      });
    }
  }, { passive: false });

  window.addEventListener("touchmove", e => {
    if (inputModalIsOpen()) return;
    if (e.cancelable) e.preventDefault();
    for (const finger of e.changedTouches) {
      const tracked = touchUI.activeTouches.get(finger.identifier);
      if (!tracked) continue;
      const pt = clientToCanvasCoords(finger.clientX, finger.clientY, finger.pageX, finger.pageY);
      if (tracked.role === "BOOK_SWIPE") {
        const menuPt = typeof canvasToMenuCoords === "function" ? canvasToMenuCoords(pt) : pt;
        tracked.x = menuPt.x;
        tracked.y = menuPt.y;
      } else {
        tracked.x = pt.x;
        tracked.y = pt.y;
      }
    }
  }, { passive: false });

  function finishTouches(e, allowSwipe) {
    if (inputModalIsOpen()) return;
    if (e.cancelable) e.preventDefault();
    for (const finger of e.changedTouches) {
      const tracked = touchUI.activeTouches.get(finger.identifier);
      if (allowSwipe && tracked?.role === "BOOK_SWIPE" && game.state === "BOOK_SELECT") {
        const rawEnd = clientToCanvasCoords(finger.clientX, finger.clientY, finger.pageX, finger.pageY);
        const end = typeof canvasToMenuCoords === "function" ? canvasToMenuCoords(rawEnd) : rawEnd;
        const dx = end.x - tracked.startX;
        const dy = end.y - tracked.startY;
        if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
          shiftBookRing(dx < 0 ? 1 : -1);
        }
      }
      touchUI.activeTouches.delete(finger.identifier);
    }
  }

  window.addEventListener("touchend", e => finishTouches(e, true), { passive: false });
  window.addEventListener("touchcancel", e => finishTouches(e, false), { passive: false });
}