// js/input.js // Updated: 2026-12-03
"use strict";

const keys = Object.create(null);

const mouse = {
  screenX: W * 0.65,
  screenY: H * 0.65,
  leftDown: false,
  rightDown: false,
  middleDown: false
};

const NEUTRAL_HELD_INPUT = Object.freeze({
  aHeld: false, dHeld: false, wHeld: false, sHeld: false,
  jumpHeld: false, gunHeld: false, boneHeld: false, hatHeld: false
});

// Keep these names: main.js resets them when starting a new run.
const inputDelayBuffer = [];
let prevEffectiveInput = NEUTRAL_HELD_INPUT;

/**
 * Returns `true` when the global scoreboard modal is open and should capture user input.
 */
function inputModalIsOpen() {
  return typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen();
}

/**
 * Returns the active playable viewport dimensions (`playW`, `playH`), accounting for
 * portrait mode where the bottom deck is reserved for touch controls.
 */
function getPlayableViewportBounds() {
  if (typeof PORTRAIT_VIEW !== "undefined") {
    return {
      w: PORTRAIT_VIEW.playW || W,
      h: PORTRAIT_VIEW.playH || H
    };
  }
  return { w: W, h: H };
}

/**
 * Converts pointer/touch coordinates into active canvas buffer coordinates (`0..canvas.width`,
 * `0..canvas.height`), eliminating iOS Safari dynamic-toolbar vertical drift and CSS border offsets.
 */
function clientToCanvasCoords(clientX, clientY, pageX, pageY) {
  const rect = canvas.getBoundingClientRect();
  const cw = (typeof canvas !== "undefined" && canvas.width) ? canvas.width : W;
  const ch = (typeof canvas !== "undefined" && canvas.height) ? canvas.height : H;

  const vx = (typeof pageX === "number") ? (pageX - window.scrollX) : clientX;
  const vy = (typeof pageY === "number") ? (pageY - window.scrollY) : clientY;

  const contentLeft = rect.left + (canvas.clientLeft || 0);
  const contentTop = rect.top + (canvas.clientTop || 0);
  const contentW = canvas.clientWidth || rect.width || 1;
  const contentH = canvas.clientHeight || rect.height || 1;

  return {
    x: (vx - contentLeft) * cw / contentW,
    y: (vy - contentTop) * ch / contentH
  };
}

/**
 * Converts active canvas coordinates into logical `984x621` menu coordinates for
 * `BOOK_SELECT` and `SELECT` screens when scaled in portrait mode.
 */
function canvasToMenuCoords(pt) {
  if (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) {
    const scale = PORTRAIT_VIEW.menuScale || 1;
    return {
      x: (pt.x - (PORTRAIT_VIEW.menuOffsetX || 0)) / scale,
      y: (pt.y - (PORTRAIT_VIEW.menuOffsetY || 0)) / scale
    };
  }
  return pt;
}

/**
 * Converts active canvas coordinates into logical `984x621` HUD coordinates when
 * `drawHUD()` is scaled across the portrait width.
 */
function canvasToHudCoords(pt) {
  if (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) {
    const scale = PORTRAIT_VIEW.hudScale || 1;
    return {
      x: pt.x / scale,
      y: pt.y / scale
    };
  }
  return pt;
}

/**
 * Updates the tracked screen-space aim position (`mouse.screenX`, `mouse.screenY`),
 * clamped within the active playable viewport bounds.
 */
function setMouseAimFromPoint(pt) {
  const bounds = getPlayableViewportBounds();
  mouse.screenX = Math.max(0, Math.min(bounds.w, pt.x));
  mouse.screenY = Math.max(0, Math.min(bounds.h, pt.y));
}

/**
 * Hit-tests a logical canvas point `pt` against an array of UI hit boxes (`{ x, y, w, h, onClick }`)
 * and triggers the first matching `onClick` callback. Returns `true` if a box was activated.
 */
function activateInputBox(boxes, pt) {
  if (!Array.isArray(boxes)) return false;
  for (const box of boxes) {
    if (
      pt.x >= box.x && pt.x <= box.x + box.w &&
      pt.y >= box.y && pt.y <= box.y + box.h &&
      typeof box.onClick === "function"
    ) {
      box.onClick();
      return true;
    }
  }
  return false;
}

/**
 * Rotates the active book-carousel index by `delta` steps (wrapping around `STAGE_BOOKS.length`),
 * sets the slide animation offset, and plays a UI navigation tone.
 */
function shiftBookRing(delta) {
  if (typeof STAGE_BOOKS === "undefined" || !STAGE_BOOKS.length) return;

  const total = STAGE_BOOKS.length;
  game.bookRingIndex = (game.bookRingIndex + delta + total) % total;
  game.bookRingOffset = delta;
  SFX.beep(480, 0.06, "triangle", 0.06, delta > 0 ? 560 : 400);
}

/**
 * Finalizes the selected stage book (`targetIdx` or the current `game.bookRingIndex`),
 * sets `game.stageId`, transitions `game.state` to `"SELECT"`, and plays a confirmation sound.
 */
function confirmBookSelection(targetIdx) {
  if (typeof STAGE_BOOKS === "undefined" || !STAGE_BOOKS.length) {
    game.stageId = "001";
    game.state = "SELECT";
    return;
  }

  const total = STAGE_BOOKS.length;
  const index = typeof targetIdx === "number" ? targetIdx : game.bookRingIndex;
  const idx = ((index % total) + total) % total;

  game.bookRingIndex = idx;
  game.bookRingOffset = 0;
  game.stageId = STAGE_BOOKS[idx].id || "001";
  game.state = "SELECT";
  SFX.beep(640, 0.11, "square", 0.08);
}

canvas.addEventListener("contextmenu", e => e.preventDefault());

window.addEventListener("mousemove", e => {
  if (inputModalIsOpen()) return;
  setMouseAimFromPoint(clientToCanvasCoords(e.clientX, e.clientY, e.pageX, e.pageY));
});

window.addEventListener("mousedown", e => {
  if (typeof game === "undefined" || inputModalIsOpen()) return;
  SFX.unlock();

  const pt = clientToCanvasCoords(e.clientX, e.clientY, e.pageX, e.pageY);
  if (game.state === "BOOK_SELECT" || game.state === "SELECT") {
    activateInputBox(setup.uiBoxes, canvasToMenuCoords(pt));
    return;
  }

  setMouseAimFromPoint(pt);
  if (e.button === 0) mouse.leftDown = true;
  if (e.button === 1) mouse.middleDown = true;
  if (e.button === 2) mouse.rightDown = true;
});

window.addEventListener("mouseup", e => {
  if (e.button === 0) mouse.leftDown = false;
  if (e.button === 1) mouse.middleDown = false;
  if (e.button === 2) mouse.rightDown = false;
});

const INPUT_TRAIT_KEYS = {
  Digit1: "blind",
  Digit2: "prosthesis",
  Digit3: "deaf",
  Digit4: "tremor",
  Digit5: "asthma"
};

window.addEventListener("keydown", e => {
  if (inputModalIsOpen()) {
    if (e.code === "Escape") {
      e.preventDefault();
      ScoreboardUI.close();
    }
    return;
  }
  if (typeof game === "undefined") return;

  SFX.unlock();
  keys[e.code] = true;

  if (game.state === "BOOK_SELECT") {
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      e.preventDefault();
      shiftBookRing(-1);
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      e.preventDefault();
      shiftBookRing(1);
    } else if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      confirmBookSelection();
    } else if (e.code === "KeyL" && typeof openGlobalScoreboardBrowser === "function") {
      openGlobalScoreboardBrowser();
    } else if (e.code === "KeyM") {
      SFX.toggleMute();
    }
    return;
  }

  if (game.state === "SELECT") {
    const traitId = INPUT_TRAIT_KEYS[e.code];
    if (traitId) toggleTraitSelection(traitId);
    else if (e.code === "KeyN") setDifficulty("NORMAL");
    else if (e.code === "KeyH") setDifficulty("HARD");
    else if (e.code === "KeyU") setDifficulty("ULTIMATE");
    else if (
      (e.code === "Enter" || e.code === "Space") &&
      setup.selected.length === requiredTraitCount()
    ) {
      startStageWithSelectedTraits();
    }
    return;
  }

  if (e.code === "Escape" || e.code === "Tab") {
    e.preventDefault();
    returnToCharSelect();
  } else if (e.code === "KeyM") {
    SFX.toggleMute();
  }
});

window.addEventListener("keyup", e => {
  keys[e.code] = false;
});

// One fresh snapshot per simulation tick. Device readers contribute HELD
// actions only. No device independently decides that a new press occurred.
/**
 * Captures a single-tick snapshot of all currently held keyboard, mouse, and merged
 * touch controls without computing edge-triggered button presses.
 */
function sampleRawState() {
  const keyboardUp = !!(keys.KeyW || keys.ArrowUp);
  const raw = {
    aHeld: !!(keys.KeyA || keys.ArrowLeft),
    dHeld: !!(keys.KeyD || keys.ArrowRight),
    wHeld: keyboardUp,
    sHeld: !!(keys.KeyS || keys.ArrowDown),
    jumpHeld: keyboardUp || !!keys.Space,
    gunHeld: !!(mouse.leftDown || keys.KeyJ),
    boneHeld: !!(mouse.rightDown || keys.KeyE || keys.KeyC),
    hatHeld: !!(mouse.middleDown || keys.KeyF || keys.ShiftLeft || keys.ShiftRight)
  };

  if (typeof mergeTouchHeldInput === "function") {
    mergeTouchHeldInput(raw);
  }
  return raw;
}

/**
 * Produces the effective input state for the current simulation tick by routing `sampleRawState()`
 * through the Deaf trait's FIFO delay queue (`inputDelaySec`) and computing single-tick edge
 * triggers (`jumpPressed`, `bonePressed`, `hatPressed`).
 */
function getEffectiveInput() {
  const raw = sampleRawState();
  const seconds = hero.traits.deaf ? Number(hero.stats?.inputDelaySec ?? 0.40) : 0;
  const lagTicks = Number.isFinite(seconds)
    ? Math.max(0, Math.round(seconds / DT))
    : 0;

  let held = raw;

  if (lagTicks > 0) {
    inputDelayBuffer.push(raw);

    // Normally the queue contains lagTicks snapshots. Also handle a delay
    // being shortened during development without replaying stale samples.
    while (inputDelayBuffer.length > lagTicks + 1) inputDelayBuffer.shift();

    held = inputDelayBuffer.length > lagTicks
      ? inputDelayBuffer.shift()
      : NEUTRAL_HELD_INPUT;
  } else {
    inputDelayBuffer.length = 0;
  }

  const prev = prevEffectiveInput;
  prevEffectiveInput = held;

  return {
    ...held,
    jumpPressed: held.jumpHeld && !prev.jumpHeld,
    bonePressed: held.boneHeld && !prev.boneHeld,
    hatPressed: held.hatHeld && !prev.hatHeld
  };
}

// A lost keyup/touchend must not leave the hunter walking or firing when
// the player returns from another tab or app.
/**
 * Clears all held keyboard keys, mouse buttons, touch contacts, and input-delay buffers
 * so controls do not remain stuck when the window loses focus or visibility.
 */
function resetGameInput() {
  for (const code of Object.keys(keys)) delete keys[code];
  mouse.leftDown = false;
  mouse.middleDown = false;
  mouse.rightDown = false;
  inputDelayBuffer.length = 0;
  prevEffectiveInput = NEUTRAL_HELD_INPUT;
  if (typeof clearGameTouches === "function") clearGameTouches();
}

window.addEventListener("blur", resetGameInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetGameInput();
}); 