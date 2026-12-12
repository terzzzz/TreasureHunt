// js/input.js // Updated: 2026-12-03d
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

const inputDelayBuffer = [];
let prevEffectiveInput = NEUTRAL_HELD_INPUT;

function inputModalIsOpen() {
  return typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen();
}

function getPlayableViewportBounds() {
  if (typeof PORTRAIT_VIEW !== "undefined") {
    return {
      w: PORTRAIT_VIEW.playW || W,
      h: PORTRAIT_VIEW.playH || H
    };
  }
  return { w: W, h: H };
}

function clientToCanvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const cw = (typeof canvas !== "undefined" && canvas.width) ? canvas.width : W;
  const ch = (typeof canvas !== "undefined" && canvas.height) ? canvas.height : H;
  return {
    x: (clientX - rect.left) * cw / (rect.width || 1),
    y: (clientY - rect.top) * ch / (rect.height || 1)
  };
}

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

function canvasToHudCoords(pt) {
  return pt;
}

function setMouseAimFromPoint(pt) {
  const bounds = getPlayableViewportBounds();
  const clampedX = Math.max(0, Math.min(bounds.w, pt.x));
  const clampedY = Math.max(0, Math.min(bounds.h, pt.y));
  const scale = (typeof getEffectiveCameraMetrics === "function")
    ? (getEffectiveCameraMetrics().portraitScale || 1)
    : 1;
  mouse.screenX = clampedX / scale;
  mouse.screenY = clampedY / scale;
}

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

function shiftBookRing(delta) {
  if (typeof STAGE_BOOKS === "undefined" || !STAGE_BOOKS.length) return;

  const total = STAGE_BOOKS.length;
  game.bookRingIndex = (game.bookRingIndex + delta + total) % total;
  game.bookRingOffset = delta;
  SFX.beep(480, 0.06, "triangle", 0.06, delta > 0 ? 560 : 400);
}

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
  globalThis.UBBookRuntimes?.get?.(String(game.stageId).padStart(3, "0"))?.primeStory?.();
  game.state = "SELECT";
  SFX.beep(640, 0.11, "square", 0.08);
}

canvas.addEventListener("contextmenu", e => e.preventDefault());

window.addEventListener("mousemove", e => {
  if (inputModalIsOpen()) return;
  if (typeof touchUI !== "undefined" && Date.now() - (touchUI.lastTouchTime || 0) < 500) return;
  setMouseAimFromPoint(clientToCanvasCoords(e.clientX, e.clientY));
});

window.addEventListener("mousedown", e => {
  if (typeof game === "undefined" || inputModalIsOpen()) return;
  if (typeof touchUI !== "undefined" && Date.now() - (touchUI.lastTouchTime || 0) < 500) return;

  SFX.unlock();
  const pt = clientToCanvasCoords(e.clientX, e.clientY);
  if (game.state === "BOOK_STORY") {
    if (typeof confirmBookStoryAndStartRun === "function") confirmBookStoryAndStartRun();
    return;
  }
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

  if (game.state === "BOOK_STORY") {
    if (e.code === "Escape") {
      e.preventDefault();
      game.state = "SELECT";
      SFX.beep(360, 0.08, "triangle", 0.06);
    } else if (!e.repeat && e.code !== "KeyM") {
      e.preventDefault();
      if (typeof confirmBookStoryAndStartRun === "function") confirmBookStoryAndStartRun();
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

function getEffectiveInput() {
  const raw = sampleRawState();
  const seconds = hero.traits.deaf ? Number(hero.stats?.inputDelaySec ?? 0.40) : 0;
  const lagTicks = Number.isFinite(seconds)
    ? Math.max(0, Math.round(seconds / DT))
    : 0;

  let held = raw;

  if (lagTicks > 0) {
    inputDelayBuffer.push(raw);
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
