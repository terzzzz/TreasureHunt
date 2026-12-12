// js/touch.js // Updated: 2026-12-03d (Direct Canvas Touch Capture + Bottom Deck Alignment)
"use strict";

const touchUI = {
  enabled: ("ontouchstart" in window) ||
    navigator.maxTouchPoints > 0 ||
    (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches),
  listening: false,
  lastTouchTime: 0,
  activeTouches: new Map(),
  ripples: [],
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

function clearGameTouches() {
  touchUI.activeTouches.clear();
}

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

    const dpadR = 30;
    const step = 44;
    const cx = 104;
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
        cx: cw - 68,
        cy: deckCenterY + 14,
        r: 40,
        color: "rgba(29, 78, 216, 0.85)"
      },
      {
        id: "JUMP", label: "JUMP",
        cx: cw - 168,
        cy: deckCenterY + 20,
        r: 35,
        color: "rgba(22, 163, 74, 0.85)"
      },
      {
        id: "BONE", label: "BONE",
        cx: cw - 160,
        cy: deckCenterY - 44,
        r: 27,
        color: "rgba(217, 119, 6, 0.85)"
      },
      {
        id: "HAT", label: "HAT",
        cx: cw - 66,
        cy: deckCenterY - 48,
        r: 27,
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

function findTouchButtonAt(x, y) {
  ensureTouchLayoutCurrent();
  let best = null;
  let bestDist = Infinity;

  for (const b of touchUI.buttons) {
    if (b.id === "HAT" && typeof hero !== "undefined" && !hero.hasMissileHat) continue;
    if (b.id === "BONE" && typeof hero !== "undefined" && hero.bones <= 0) continue;

    const d = Math.hypot(x - b.cx, y - b.cy);
    if (d <= b.r + 8 && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

function currentTouchButtonId(t) {
  if (t.role !== "DPAD") return t.btnId;
  const hovered = findTouchButtonAt(t.x, t.y);
  if (hovered && TOUCH_DPAD_FLAGS[hovered.id]) return hovered.id;
  return t.btnId;
}

function setTouchWorldAim(worldX, worldY) {
  const baseZoom = typeof getActiveCamZoom === "function" ? getActiveCamZoom() : 1;
  mouse.screenX = Math.max(0, Math.min(W, (worldX - game.camX) * baseZoom));
  mouse.screenY = Math.max(0, Math.min(H, (worldY - game.camY) * baseZoom));
}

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

function drawTouchControls() {
  const isPortraitDeck = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
  if ((!touchUI.enabled && !isPortraitDeck) || game.state !== "PLAY") return;
  ensureTouchLayoutCurrent();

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

  ctx.font = "bold 14px monospace";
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

function drawTouchDebugRipples() {
  if (!touchUI.ripples.length) return;
  const now = performance.now();
  ctx.save();
  for (let i = touchUI.ripples.length - 1; i >= 0; i--) {
    const r = touchUI.ripples[i];
    const age = (now - r.t) / 240;
    if (age >= 1) {
      touchUI.ripples.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(250, 204, 21, ${1 - age})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 10 + age * 18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function handleMenuTouchTap(pt) {
  if (game.state === "SELECT" && typeof setup !== "undefined" && setup.showIntroScreen !== false) {
    if (typeof advanceIntroScreen === "function") {
      advanceIntroScreen();
      return true;
    }
  }

  const menuPt = typeof canvasToMenuCoords === "function" ? canvasToMenuCoords(pt) : pt;

  if (activateInputBox(setup.bookSelectBoxes, menuPt)) return true;
  if (activateInputBox(setup.uiBoxes, menuPt)) return true;
  if (activateInputBox(game.bookSelectBoxes, menuPt)) return true;

  if (game.state === "BOOK_SELECT" && typeof handleBookClick === "function") {
    return Boolean(handleBookClick(menuPt.x, menuPt.y));
  }
  return typeof handleSelectClick === "function" && Boolean(handleSelectClick(menuPt.x, menuPt.y));
}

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

  canvas.addEventListener("touchstart", e => {
    if (typeof game === "undefined" || inputModalIsOpen()) return;
    e.preventDefault();
    touchUI.enabled = true;
    touchUI.lastTouchTime = Date.now();
    SFX.unlock();

    for (const finger of e.changedTouches) {
      const pt = clientToCanvasCoords(finger.clientX, finger.clientY);
      touchUI.ripples.push({ x: pt.x, y: pt.y, t: performance.now() });

      if (game.state === "BOOK_STORY") {
        if (typeof confirmBookStoryAndStartRun === "function") confirmBookStoryAndStartRun();
        continue;
      }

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

  canvas.addEventListener("touchmove", e => {
    if (inputModalIsOpen()) return;
    e.preventDefault();
    touchUI.lastTouchTime = Date.now();
    for (const finger of e.changedTouches) {
      const tracked = touchUI.activeTouches.get(finger.identifier);
      if (!tracked) continue;
      const pt = clientToCanvasCoords(finger.clientX, finger.clientY);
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
    e.preventDefault();
    touchUI.lastTouchTime = Date.now();
    for (const finger of e.changedTouches) {
      const tracked = touchUI.activeTouches.get(finger.identifier);
      if (allowSwipe && tracked?.role === "BOOK_SWIPE" && game.state === "BOOK_SELECT") {
        const rawEnd = clientToCanvasCoords(finger.clientX, finger.clientY);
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

  canvas.addEventListener("touchend", e => finishTouches(e, true), { passive: false });
  canvas.addEventListener("touchcancel", e => finishTouches(e, false), { passive: false });
}
