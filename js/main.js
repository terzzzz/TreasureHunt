// js/main.js // Book-Agnostic Engine Loop, Viewport/HUD & Cartridge Lifecycle
"use strict";

const ROOM_TIME_LIMIT = 100;
let _introTransitionDone = false;

const PORTRAIT_VIEW = {
  isPortrait: false,
  zoom: 1.45,
  canvasW: 984,
  canvasH: 621,
  playW: 984,
  playH: 621,
  deckH: 0,
  menuScale: 1,
  menuOffsetX: 0,
  menuOffsetY: 0,
  hudScale: 1
};

function getCurrentStageId() {
  return String(game.stageId || String(game.book || 1)).padStart(3, "0");
}

function getActiveBookRuntime(stageId = getCurrentStageId()) {
  const id = String(stageId || "001").padStart(3, "0");
  return globalThis.UBBookRuntimes?.get?.(id) || null;
}

function resolveActiveStageGenerator(stageId = getCurrentStageId()) {
  if (typeof getActiveStageGenerator === "function") {
    const gen = getActiveStageGenerator();
    if (gen) return gen;
  }
  const rt = getActiveBookRuntime(stageId);
  return rt && rt.generators ? rt.generators : null;
}

function canArmBossDoor() {
  if (game.state !== "PLAY") return false;
  if ((game.transitions || 0) < 10) return false;
  if (game.roomType === "BOSS" || game.roomType === "TREASURE" || game.roomType === "START") return false;
  const stageGen = resolveActiveStageGenerator();
  return Boolean(
    (stageGen && typeof stageGen.generateBoss === "function") ||
    typeof generateBossScreen === "function"
  );
}

function toggleBossDoorArmed() {
  if (!canArmBossDoor()) return;
  game.bossArmed = !game.bossArmed;
  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(game.bossArmed ? 560 : 320, 0.12, "square", 0.08);
  }
}

function getPortraitCamZoom() {
  const base = typeof getActiveCamZoom === "function" ? getActiveCamZoom() : 1;
  if (PORTRAIT_VIEW.isPortrait) {
    return Math.min(1.85, base * (PORTRAIT_VIEW.zoom || 1.45));
  }
  return base;
}

function syncViewportMode() {
  const vv = window.visualViewport;
  const vpW = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
  const vpH = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
  const isPortrait = vpH > vpW;
  PORTRAIT_VIEW.isPortrait = isPortrait;

  if (isPortrait) {
    const cw = 520;
    const deckH = 180;
    const ch = Math.max(740, Math.min(1080, Math.round(cw * (vpH / vpW))));
    PORTRAIT_VIEW.canvasW = cw;
    PORTRAIT_VIEW.canvasH = ch;
    PORTRAIT_VIEW.playW = cw;
    PORTRAIT_VIEW.playH = ch - deckH;
    PORTRAIT_VIEW.deckH = deckH;
  } else {
    PORTRAIT_VIEW.canvasW = W;
    PORTRAIT_VIEW.canvasH = H;
    PORTRAIT_VIEW.playW = W;
    PORTRAIT_VIEW.playH = H;
    PORTRAIT_VIEW.deckH = 0;
  }

  PORTRAIT_VIEW.menuScale = 1;
  PORTRAIT_VIEW.menuOffsetX = 0;
  PORTRAIT_VIEW.menuOffsetY = 0;
  PORTRAIT_VIEW.hudScale = 1;

  if (canvas.width !== PORTRAIT_VIEW.canvasW || canvas.height !== PORTRAIT_VIEW.canvasH) {
    canvas.width = PORTRAIT_VIEW.canvasW;
    canvas.height = PORTRAIT_VIEW.canvasH;
  }

  const fitScale = Math.min(vpW / PORTRAIT_VIEW.canvasW, vpH / PORTRAIT_VIEW.canvasH);
  canvas.style.setProperty("width", `${Math.floor(PORTRAIT_VIEW.canvasW * fitScale)}px`, "important");
  canvas.style.setProperty("height", `${Math.floor(PORTRAIT_VIEW.canvasH * fitScale)}px`, "important");
  canvas.style.setProperty("max-width", "none", "important");
  canvas.style.setProperty("max-height", "none", "important");
  canvas.style.setProperty("aspect-ratio", "auto", "important");
  canvas.style.setProperty("touch-action", "none", "important");
}

function getEffectiveCameraMetrics() {
  const baseZoom = typeof getActiveCamZoom === "function" ? getActiveCamZoom() : 1;
  const totalZoom = getPortraitCamZoom();
  const portraitScale = baseZoom > 0 ? totalZoom / baseZoom : 1;
  const viewW = PORTRAIT_VIEW.playW / totalZoom;
  const viewH = PORTRAIT_VIEW.playH / totalZoom;

  if (typeof game !== "undefined") {
    game.viewW = viewW;
    game.viewH = viewH;
  }
  return { baseZoom, totalZoom, portraitScale, viewW, viewH };
}

function updatePortraitAwareCamera(dt = DT, snap = false) {
  const { viewW, viewH } = getEffectiveCameraMetrics();
  const worldW = game.worldW || W;
  const worldH = game.worldH || H;

  const lookAhead = PORTRAIT_VIEW.isPortrait ? (hero.facing || 1) * 48 : 0;
  const focusX = hero.x + hero.w * 0.5 + lookAhead;
  const focusY = hero.y + hero.h * 0.5 - (PORTRAIT_VIEW.isPortrait ? 18 : 0);

  const targetX = viewW >= worldW ? 0 : Math.max(0, Math.min(worldW - viewW, focusX - viewW * 0.5));
  const targetY = viewH >= worldH ? 0 : Math.max(0, Math.min(worldH - viewH, focusY - viewH * 0.5));

  if (snap || !Number.isFinite(game.camX)) {
    game.camX = targetX;
    game.camY = targetY;
  } else {
    const alpha = 1 - Math.pow(0.001, Math.max(0.001, dt));
    game.camX += (targetX - game.camX) * alpha;
    game.camY += (targetY - game.camY) * alpha;
  }
}

// ============================================================================
// UNIVERSAL STATUS EFFECT HUD HELPERS (Poison / Slow — Usable by Any Book)
// ============================================================================

function isGreenHudFill(style) {
  if (typeof style !== "string") return false;
  const s = style.trim();
  if (s.startsWith("#") && (s.length === 7 || s.length === 9)) {
    const r = parseInt(s.slice(1, 3), 16);
    const g = parseInt(s.slice(3, 5), 16);
    const b = parseInt(s.slice(5, 7), 16);
    return g >= 110 && g > r + 25 && g > b + 25;
  }
  const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    return g >= 110 && g > r + 25 && g > b + 25;
  }
  return false;
}

function drawPoisonStatusIcon(x, y, w, h, pulse) {
  ctx.save();
  if (pulse > 0.5) {
    ctx.shadowColor = "#e879f9";
    ctx.shadowBlur = 6;
  }
  ctx.fillStyle = pulse > 0.5 ? "rgba(107, 33, 168, 0.96)" : "rgba(59, 7, 100, 0.96)";
  ctx.strokeStyle = pulse > 0.5 ? "#f5d0fe" : "#a855f7";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, 4);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();

  const ix = x + 9, iy = y + h * 0.5;
  ctx.fillStyle = pulse > 0.5 ? "#f0abfc" : "#c084fc";
  ctx.beginPath();
  ctx.arc(ix, iy - 1, 4.2, Math.PI, 0);
  ctx.lineTo(ix + 3.2, iy + 3.2);
  ctx.lineTo(ix - 3.2, iy + 3.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#4ade80";
  ctx.fillRect(ix - 2.3, iy - 1.5, 1.6, 1.6);
  ctx.fillRect(ix + 0.7, iy - 1.5, 1.6, 1.6);

  ctx.fillStyle = "#fae8ff";
  ctx.font = 'bold 10.5px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("PSN", x + 17, y + h * 0.5 + 0.5);
  ctx.restore();
}

function drawSlowStatusIcon(x, y, w, h, secRemaining, pulse) {
  ctx.save();
  if (pulse > 0.5) {
    ctx.shadowColor = "#84cc16";
    ctx.shadowBlur = 5;
  }
  ctx.fillStyle = pulse > 0.5 ? "rgba(54, 83, 20, 0.96)" : "rgba(26, 46, 5, 0.96)";
  ctx.strokeStyle = pulse > 0.5 ? "#d9f99d" : "#84cc16";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, 4);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();

  const ix = x + 8, iy = y + h * 0.5;
  ctx.fillStyle = pulse > 0.5 ? "#bef264" : "#84cc16";
  ctx.beginPath();
  ctx.moveTo(ix, iy - 4.5);
  ctx.quadraticCurveTo(ix + 4.2, iy + 0.5, ix + 3.2, iy + 3.0);
  ctx.arc(ix, iy + 2.2, 3.2, 0.25, Math.PI - 0.25);
  ctx.quadraticCurveTo(ix - 4.2, iy + 0.5, ix, iy - 4.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ecfccb";
  ctx.font = 'bold 10px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`SLW ${Math.max(0, secRemaining).toFixed(1)}s`, x + 14, y + h * 0.5 + 0.5, w - 16);
  ctx.restore();
}

function drawLandscapeBossDoorPill() {
  if (!canArmBossDoor()) {
    game.bossArmed = false;
    return;
  }

  const alreadyDrawn = Array.isArray(game.hudButtons) && game.hudButtons.some(
    (b) => b && (b.isBossDoor || (b.x >= W - 240 && b.y >= 34 && b.y <= 82))
  );
  if (alreadyDrawn) return;

  const btnW = 196, btnH = 26, btnX = W - btnW - 20, btnY = 44;

  ctx.save();
  ctx.fillStyle = game.bossArmed ? "rgba(185, 28, 28, 0.92)" : "rgba(15, 23, 42, 0.88)";
  ctx.strokeStyle = game.bossArmed ? "#fef08a" : "#facc15";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(btnX, btnY, btnW, btnH, 4);
  else ctx.rect(btnX, btnY, btnW, btnH);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = game.bossArmed ? "#fef08a" : "#facc15";
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(game.bossArmed ? "[B] FACE BOSS: ON!" : "[B] FACE BOSS: OFF", btnX + btnW * 0.5, btnY + btnH * 0.5 + 0.5);
  ctx.restore();

  if (Array.isArray(game.hudButtons)) {
    game.hudButtons.push({ x: btnX, y: btnY, w: btnW, h: btnH, isBossDoor: true, onClick: () => toggleBossDoorArmed() });
  }
}

function drawLandscapeHudWithPoisonSupport() {
  const isPoisoned = Boolean(typeof hero !== "undefined" && hero && hero.poisoned);
  const slowRem = typeof hero !== "undefined" && hero ? Math.max(0, Number(hero.mucusSlowTimer || 0)) : 0;
  const isSlowed = slowRem > 0;

  if (!isPoisoned && !isSlowed) {
    drawHUD();
    drawLandscapeBossDoorPill();
    return;
  }

  const nowMs = performance.now();
  const poisonPulse = isPoisoned ? (0.5 + 0.5 * Math.sin(nowMs * 0.014)) : 0;
  const slowPulse = isSlowed ? (0.5 + 0.5 * Math.sin(nowMs * 0.012)) : 0;
  const origFillRect = ctx.fillRect;
  const origFillText = ctx.fillText;
  let detectedHpX = null;

  ctx.fillText = function(text, x, y, maxWidth) {
    if (y < 40 && typeof text === "string" && text.includes("HP")) detectedHpX = x;
    return maxWidth !== undefined ? origFillText.call(this, text, x, y, maxWidth) : origFillText.call(this, text, x, y);
  };

  ctx.fillRect = function(x, y, w, h) {
    if (isPoisoned && y >= 4 && y <= 28 && h >= 6 && h <= 22 && x >= 165 && x <= 345 && isGreenHudFill(this.fillStyle)) {
      const prevStyle = this.fillStyle;
      this.fillStyle = poisonPulse > 0.5 ? "#d946ef" : "#7e22ce";
      origFillRect.call(this, x, y, w, h);
      if (w > 2) {
        this.fillStyle = `rgba(250, 232, 255, ${(0.22 + 0.32 * poisonPulse).toFixed(2)})`;
        origFillRect.call(this, x, y, w, Math.max(2, Math.floor(h * 0.35)));
      }
      this.fillStyle = prevStyle;
      return;
    }
    return origFillRect.call(this, x, y, w, h);
  };

  try {
    drawHUD();
  } finally {
    ctx.fillRect = origFillRect;
    ctx.fillText = origFillText;
  }

  const baseHpX = detectedHpX !== null ? Math.round(detectedHpX) : 180;
  if (isPoisoned) drawPoisonStatusIcon(Math.max(118, baseHpX - 46), 9, 42, 18, poisonPulse);
  if (isSlowed) drawSlowStatusIcon(baseHpX, 29, 76, 16, slowRem, slowPulse);

  drawLandscapeBossDoorPill();
}

function drawPortraitHUD() {
  const cw = PORTRAIT_VIEW.canvasW;
  game.hudButtons.length = 0;

  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fillRect(0, 0, cw, 62);
  ctx.fillStyle = "rgba(250, 204, 21, 0.35)";
  ctx.fillRect(0, 61, cw, 1.5);
  ctx.textBaseline = "middle";

  const nowMs = performance.now();
  const isPoisoned = Boolean(hero.poisoned);
  const poisonPulse = isPoisoned ? (0.5 + 0.5 * Math.sin(nowMs * 0.014)) : 0;
  const slowRem = Math.max(0, Number(hero.mucusSlowTimer || 0));
  const isSlowed = slowRem > 0;
  const slowPulse = isSlowed ? (0.5 + 0.5 * Math.sin(nowMs * 0.012)) : 0;

  ctx.fillStyle = "#facc15";
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(hero.identity?.displayName || hero.identity?.name || "HUNTER", 10, 17, isPoisoned ? 106 : 150);

  const hpX = 168, hpY = 9, hpW = 118, hpH = 15;
  const hpRatio = Math.max(0, Math.min(1, (hero.hp || 0) / Math.max(1, hero.maxHp || 100)));

  if (isPoisoned) drawPoisonStatusIcon(hpX - 46, hpY - 1, 42, hpH + 2, poisonPulse);
  if (isSlowed) drawSlowStatusIcon(hpX + hpW + 5, hpY - 1, 68, hpH + 2, slowRem, slowPulse);

  ctx.save();
  if (isPoisoned) {
    ctx.shadowColor = "#d946ef";
    ctx.shadowBlur = 4 + 6 * poisonPulse;
  }
  ctx.fillStyle = isPoisoned ? "#2e1065" : "#1e293b";
  ctx.fillRect(hpX, hpY, hpW, hpH);
  ctx.fillStyle = isPoisoned
    ? (poisonPulse > 0.5 ? "#d946ef" : "#7e22ce")
    : (hpRatio > 0.5 ? "#22c55e" : (hpRatio > 0.25 ? "#f59e0b" : "#ef4444"));
  ctx.fillRect(hpX + 1, hpY + 1, Math.max(0, (hpW - 2) * hpRatio), hpH - 2);
  if (isPoisoned && hpRatio > 0) {
    ctx.fillStyle = `rgba(250, 232, 255, ${(0.22 + 0.32 * poisonPulse).toFixed(2)})`;
    ctx.fillRect(hpX + 1, hpY + 1, Math.max(0, (hpW - 2) * hpRatio), 4);
  }
  ctx.strokeStyle = isPoisoned ? (poisonPulse > 0.5 ? "#f5d0fe" : "#a855f7") : "#94a3b8";
  ctx.lineWidth = isPoisoned ? 1.5 : 1;
  ctx.strokeRect(hpX, hpY, hpW, hpH);
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText(`HP ${Math.max(0, Math.ceil(hero.hp))}/${hero.maxHp}`, hpX + hpW * 0.5, hpY + hpH * 0.5 + 0.5);

  ctx.textAlign = "right";
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(`RM:${game.transitions || 0}`, cw - 104, 17);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(String(Math.floor(game.score || 0)).padStart(6, "0"), cw - 10, 17);

  ctx.textAlign = "left";
  ctx.font = 'bold 13px "Courier New", monospace';
  const maxMag = hero.stats?.magSize || 6;
  const curMag = Math.max(0, hero.gunBurstRemaining ?? maxMag);
  ctx.fillStyle = hero.gunReloadTimer > 0 ? "#fbbf24" : "#93c5fd";
  ctx.fillText(hero.gunReloadTimer > 0 ? "GUN:RLD" : `GUN:${curMag}/${maxMag}`, 10, 44);
  ctx.fillStyle = "#fde68a";
  ctx.fillText(`BN:${hero.bones || 0}`, 106, 44);
  ctx.fillStyle = hero.hasMissileHat ? "#fca5a5" : "#64748b";
  ctx.fillText(hero.hasMissileHat ? `HAT:${hero.hatAmmo ?? 0}` : "HAT:--", 174, 44);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`ATK:x${Number(hero.stats?.attackMult || 1).toFixed(2)}`, 252, 44);

  ctx.textAlign = "right";
  if (game.roomType === "BOSS") {
    ctx.fillStyle = "#f87171";
    ctx.fillText("BOSS ROOM", cw - 10, 44);
  } else if (game.roomType === "TREASURE") {
    ctx.fillStyle = "#facc15";
    ctx.fillText("VAULT", cw - 10, 44);
  } else {
    const tSec = Math.max(0, Number(game.roomTimer ?? ROOM_TIME_LIMIT));
    ctx.fillStyle = tSec <= 10 ? "#f87171" : "#a7f3d0";
    ctx.fillText(`TIME:${tSec.toFixed(1)}s`, cw - 10, 44);
  }

  const addPill = (x, y, w, h, label, bg, border, fg, onClick, extra = {}) => {
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, 5);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 0.5);
    game.hudButtons.push({ x, y, w, h, onClick, ...extra });
  };

  const muted = typeof SFX !== "undefined" && SFX.muted;
  addPill(10, 68, 86, 28, muted ? "BGM:OFF" : "BGM:ON", "rgba(15, 23, 42, 0.84)", "#64748b", "#e2e8f0",
    () => { if (typeof SFX !== "undefined") SFX.toggleMute(); });
  addPill(cw - 96, 68, 86, 28, "換角 ESC", "rgba(15, 23, 42, 0.84)", "#94a3b8", "#f8fafc",
    () => returnToCharSelect());

  if (canArmBossDoor()) {
    addPill(cw * 0.5 - 66, 68, 132, 28,
      game.bossArmed ? "BOSS:ARMED!" : "BOSS DOOR [B]",
      game.bossArmed ? "rgba(185, 28, 28, 0.9)" : "rgba(15, 23, 42, 0.84)",
      "#facc15", "#facc15", () => toggleBossDoorArmed(), { isBossDoor: true });
  } else {
    game.bossArmed = false;
  }

  if (game.state === "GAMEOVER" || game.state === "VICTORY") {
    const isWin = game.state === "VICTORY";
    const cardW = cw - 40, cardH = 236, cardX = 20;
    const cardY = Math.max(108, (PORTRAIT_VIEW.playH - cardH) * 0.5);

    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.strokeStyle = isWin ? "#facc15" : "#ef4444";
    ctx.lineWidth = 2.5;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    ctx.textAlign = "center";
    ctx.fillStyle = isWin ? "#facc15" : "#f87171";
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.fillText(isWin ? "STAGE CLEAR! 通關" : "GAME OVER 任務失敗", cw * 0.5, cardY + 38);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = 'bold 16px "Courier New", monospace';
    const subText = isWin
      ? `FINAL SCORE: ${Math.floor(game.score || 0)}`
      : (game.deathReason === "TIME_UP" ? "TIME UP! 限時已過" : `SCORE: ${Math.floor(game.score || 0)}  |  RM: ${game.transitions}`);
    ctx.fillText(subText, cw * 0.5, cardY + 76);

    const btnW = (cardW - 36) * 0.5;
    addPill(cardX + 12, cardY + 112, btnW, 46, "RETRY 重玩 [R]", "#16a34a", "#bbf7d0", "#ffffff", () => startNewRun());
    addPill(cardX + 24 + btnW, cardY + 112, btnW, 46, "RANKING 排行 [L]", "#1d4ed8", "#bfdbfe", "#ffffff", () => openGlobalScoreboardBrowser());
    addPill(cardX + 12, cardY + 170, cardW - 24, 44, "CHARACTER SELECT 選擇角色", "#334155", "#94a3b8", "#f8fafc", () => returnToCharSelect());
  }

  ctx.restore();
}

function drawPortraitControlDeck() {
  if (!PORTRAIT_VIEW.isPortrait) return;
  const deckY = PORTRAIT_VIEW.playH;
  if (PORTRAIT_VIEW.canvasH - deckY <= 4) return;

  ctx.save();
  ctx.fillStyle = "#f4efe2";
  ctx.fillRect(0, deckY, PORTRAIT_VIEW.canvasW, PORTRAIT_VIEW.canvasH - deckY);
  ctx.strokeStyle = "rgba(130, 145, 165, 0.34)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = deckY + 22; y < PORTRAIT_VIEW.canvasH; y += 22) {
    ctx.moveTo(14, y + 0.5);
    ctx.lineTo(PORTRAIT_VIEW.canvasW - 14, y + 0.5);
  }
  ctx.stroke();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, deckY, PORTRAIT_VIEW.canvasW, 3);
  ctx.restore();
}

// ============================================================================
// ROOM TIMER, BOUNDS & LIFECYCLE
// ============================================================================

function isRoomTimerActive() {
  return game.state === "PLAY" && game.roomType !== "BOSS" && game.roomType !== "TREASURE";
}

function resetRoomTimer() {
  game.roomTimer = ROOM_TIME_LIMIT;
  game.deathReason = null;
}

function updateRoomTimer(dt) {
  if (!isRoomTimerActive()) return;
  if (!Number.isFinite(game.roomTimer)) game.roomTimer = ROOM_TIME_LIMIT;

  const prevWholeSec = Math.ceil(game.roomTimer);
  game.roomTimer = Math.max(0, game.roomTimer - dt);
  const currWholeSec = Math.ceil(game.roomTimer);

  if (currWholeSec > 0 && currWholeSec <= 10 && currWholeSec !== prevWholeSec) {
    SFX?.beep?.(currWholeSec <= 3 ? 880 : 660, 0.06, "square", 0.06);
  }

  if (game.roomTimer <= 0) {
    game.roomTimer = 0;
    hero.hp = 0;
    game.deathReason = "TIME_UP";
    game.state = "GAMEOVER";
    SFX?.syncBgm?.();
    SFX?.beep?.(180, 0.35, "sawtooth", 0.12);
  }
}

function enforceRoomBounds(scr) {
  if (!scr || typeof hero === "undefined" || !hero) return;
  if (typeof game !== "undefined" && game.state === "VICTORY_WALK") return;
  const worldW = scr.worldW || game.worldW || W;
  const worldH = scr.worldH || game.worldH || H;

  if (!Number.isFinite(hero.vx)) hero.vx = 0;
  if (!Number.isFinite(hero.vy)) hero.vy = 0;
  hero.vx = Math.max(-850, Math.min(850, hero.vx));
  hero.vy = Math.max(-950, Math.min(950, hero.vy));

  let innerLeft = 24, innerRight = worldW - 24;
  let ceilingBottom = null, floorTop = null;

  for (const s of (scr.solids || [])) {
    if (!s) continue;
    if (s.h >= worldH * 0.75 && s.w < worldW * 0.4) {
      if (s.x <= 4) innerLeft = Math.max(innerLeft, s.x + s.w);
      else if (s.x + s.w >= worldW - 4) innerRight = Math.min(innerRight, s.x);
    }
    if (s.w >= worldW * 0.9 && s.h < worldH * 0.25) {
      if (s.y <= 4) ceilingBottom = ceilingBottom === null ? (s.y + s.h) : Math.max(ceilingBottom, s.y + s.h);
      else if (s.y + s.h >= worldH - 4) floorTop = floorTop === null ? s.y : Math.min(floorTop, s.y);
    }
  }

  const hw = hero.w || 36, hh = hero.h || 54;
  const maxHeroX = Math.max(innerLeft, innerRight - hw);

  if (!Number.isFinite(hero.x) || hero.x < innerLeft) {
    hero.x = innerLeft;
    if (hero.vx < 0) hero.vx = 0;
  } else if (hero.x > maxHeroX) {
    hero.x = maxHeroX;
    if (hero.vx > 0) hero.vx = 0;
  }

  if (ceilingBottom !== null && (!Number.isFinite(hero.y) || hero.y < ceilingBottom)) {
    hero.y = ceilingBottom;
    if (hero.vy < 0) hero.vy = 0;
  }

  if (floorTop !== null && hero.y + hh > floorTop) {
    hero.y = floorTop - hh;
    if (hero.vy > 0) hero.vy = 0;
    hero.grounded = true;
  }
}

function resetHeroStatusEffects(stageId = getCurrentStageId()) {
  if (typeof hero === "undefined" || !hero) return;
  hero.poisoned = false;
  hero.poisonTickTimer = 0;
  hero.poisonTimer = 0;
  hero.mucusSlowTimer = 0;
  hero.slowMult = 1.0;

  const rt = getActiveBookRuntime(stageId);
  rt?.onRunReset?.();
  rt?.physics?.onRoomEnter?.(null);
}

function loadScreenObject(scr) {
  const stageId = String((scr && scr.stageId) || getCurrentStageId()).padStart(3, "0");
  const rt = getActiveBookRuntime(stageId);
  rt?.onScreenLoad?.(scr);

  game.activeScreen = scr;
  game.roomType = scr.roomType || "START";
  game.worldW = scr.worldW || W;
  game.worldH = scr.worldH || H;
  resetRoomTimer();

  hero.x = scr.spawn?.x ?? 64;
  hero.y = scr.spawn?.y ?? (H - 34 - hero.h);
  hero.vx = 0;
  hero.vy = 0;
  hero.onLadder = false;
  hero.grounded = false;

  game.bullets.length = 0;
  game.bones.length = 0;
  game.missiles.length = 0;
  if (Array.isArray(game.enemyProjectiles)) game.enemyProjectiles.length = 0;
  if (Array.isArray(game.shockwaves)) game.shockwaves.length = 0;
  game.particles.length = 0;

  enforceRoomBounds(scr);
  syncViewportMode();
  updatePortraitAwareCamera(0, true);
}

function buildStartingScreen() {
  const rt = getActiveBookRuntime("001");
  if (rt?.generators?.generateStart) return rt.generators.generateStart(game.runSeed);
  return {
    id: "fallback_start",
    stageId: getCurrentStageId(),
    roomType: "START",
    worldW: W,
    worldH: H,
    spawn: { x: 80, y: 492 },
    exit: { x: W - 64, y: 480, w: 36, h: 68, dir: "right" },
    solids: [
      { x: 0, y: 548, w: W, h: 34, hatched: true },
      { x: 0, y: 0, w: 24, h: H },
      { x: W - 24, y: 0, w: 24, h: H }
    ],
    oneWay: [],
    ladders: [],
    pickups: [],
    enemies: []
  };
}

function configureStageAudioAndMeta(stageId) {
  const id = String(stageId || "001").padStart(3, "0");
  if (typeof stageManager === "undefined") return;

  stageManager.stageId = id;
  stageManager.stageFolder = `./Stages/${id}`;
  if (!stageManager.data) stageManager.data = {};
  stageManager.data.stageId = id;

  let bookPaths = null;
  if (typeof UBStagePaths !== "undefined" && typeof UBStagePaths.forBook === "function") {
    try { bookPaths = UBStagePaths.forBook(id); } catch (_) {}
  }

  const rt = getActiveBookRuntime(id);
  const metaDef = bookPaths?.definition || rt?.meta || rt || {};

  stageManager.data.stageName = metaDef.stageName || stageManager.data.stageName || `BOOK ${id}`;
  stageManager.data.bgm = bookPaths?.bgm || metaDef.bgm || `music/music${id}.mp3`;

  const targetSrc = bookPaths?.musicURL
    || (typeof resolveStageBgmPath === "function"
      ? resolveStageBgmPath(stageManager.stageFolder, stageManager.data.bgm)
      : `./Stages/${id}/music/music${id}.mp3`);

  const cleanRel = targetSrc.replace(/^\.\//, "");
  if (!stageManager.bgmAudio || !stageManager.bgmAudio.src.endsWith(cleanRel)) {
    if (stageManager.bgmAudio && !stageManager.bgmAudio.paused) stageManager.bgmAudio.pause();
    const factory = typeof createStageBgmAudio === "function"
      ? createStageBgmAudio
      : (typeof createStage001BgmAudio === "function" ? createStage001BgmAudio : null);
    stageManager.bgmAudio = factory ? factory(targetSrc) : new Audio(targetSrc);
  }
}

function getCurrentContextBoardKey() {
  if (typeof resolveBoardKeyFromTraits !== "function") return "E_BLIND";
  if (game.state === "SELECT" && typeof setup !== "undefined" && Array.isArray(setup.selected)) {
    const tempTraits = {};
    for (const t of setup.selected) tempTraits[t] = true;
    return resolveBoardKeyFromTraits(tempTraits) || "E_BLIND";
  }
  return resolveBoardKeyFromTraits(hero.traits) || "E_BLIND";
}

function openGlobalScoreboardBrowser() {
  if (typeof ScoreboardUI === "undefined") return;
  SFX?.beep?.(580, 0.08, "triangle", 0.07);
  ScoreboardUI.openBrowser(getCurrentContextBoardKey());
}

function drawScoreboardShortcutButton(targetList, x, y, w, h) {
  if (typeof ScoreboardUI === "undefined") return;

  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, 4);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#facc15";
  ctx.font = 'bold 12.5px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("RANKING [L]", x + w * 0.5, y + h * 0.5 + 0.5);
  ctx.restore();

  if (Array.isArray(targetList)) {
    targetList.push({ x, y, w, h, onClick: () => openGlobalScoreboardBrowser() });
  }
}

function startNewRun() {
  const stageId = getCurrentStageId();
  game.stageId = stageId;
  configureStageAudioAndMeta(stageId);

  game.runSeed = (Date.now() ^ Math.floor(Math.random() * 0xFFFFFFFF)) >>> 0;
  game.transitions = 0;
  game.screenIdx = 0;
  game.score = 0;
  game.stageTimer = stageManager.data.timeLimit || 600;
  resetRoomTimer();
  game.elapsedTime = 0;
  game.shakeTimer = 0;
  game.fadeTimer = 0;
  game.victoryWalkTimer = 0;
  game.bossArmed = false;
  game.bossDefeated = false;
  game.scoreboardOpenedThisRun = false;

  inputDelayBuffer.length = 0;
  prevEffectiveInput = {
    aHeld: false, dHeld: false, wHeld: false, sHeld: false,
    jumpHeld: false, gunHeld: false, boneHeld: false, hatHeld: false
  };

  resetHeroStatusEffects(stageId);
  Object.assign(hero, {
    hp: hero.maxHp,
    invulnTimer: 0,
    gunCooldown: 0,
    gunBurstRemaining: 0,
    gunReloadTimer: 0,
    bones: 0,
    hasMissileHat: false,
    hatAmmo: 0,
    hatMaxAmmo: CANNON_ROUNDS_PER_ROOM,
    hatCooldown: 0,
    asthma: 0,
    asthmaStun: 0,
    asthmaPending: false,
    animState: "IDLE",
    animTimer: 0
  });

  const rt = getActiveBookRuntime(stageId);
  rt?.onRunStart?.(game.runSeed);

  const stageGen = resolveActiveStageGenerator(stageId);
  loadScreenObject(stageGen?.generateStart ? stageGen.generateStart(game.runSeed) : buildStartingScreen());

  game.state = "PLAY";
  SFX.syncBgm();
}

function confirmBookStoryAndStartRun() {
  if (game.state !== "BOOK_STORY") return;
  if (performance.now() - (game.bookStoryShownAt || 0) < 240) return;
  SFX.beep(640, 0.10, "square", 0.08, 860);
  startNewRun();
}

function drawBookStoryScreen() {
  const cw = (typeof canvas !== "undefined" && canvas && canvas.width) ? canvas.width : W;
  const ch = (typeof canvas !== "undefined" && canvas && canvas.height) ? canvas.height : H;
  const stageId = getCurrentStageId();
  const rt = getActiveBookRuntime(stageId);
  const storyImg = rt?.getStoryImage?.() || null;
  const now = performance.now() * 0.001;

  ctx.save();
  ctx.fillStyle = "#070b14";
  ctx.fillRect(0, 0, cw, ch);

  const topPad = 14;
  const botBarH = 44;
  const availW = Math.max(120, cw - 28);
  const availH = Math.max(120, ch - topPad - botBarH - 12);

  if (storyImg && (storyImg.naturalWidth || storyImg.width) > 0) {
    const iw = storyImg.naturalWidth || storyImg.width;
    const ih = storyImg.naturalHeight || storyImg.height;
    const scale = Math.min(availW / iw, availH / ih);
    const dw = Math.round(iw * scale);
    const dh = Math.round(ih * scale);
    const dx = Math.round((cw - dw) * 0.5);
    const dy = Math.round(topPad + (availH - dh) * 0.5);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(dx - 4, dy - 4, dw + 8, dh + 8);
    ctx.drawImage(storyImg, dx, dy, dw, dh);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
    ctx.lineWidth = 2;
    ctx.strokeRect(dx - 2, dy - 2, dw + 4, dh + 4);
  } else {
    rt?.primeStory?.();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Loading Story Briefing... • 載入劇情中...", cw * 0.5, ch * 0.46);
  }

  // Bottom prompt bar
  const pulse = 0.55 + 0.45 * Math.sin(now * 4.4);
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fillRect(0, ch - botBarH, cw, botBarH);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, ch - botBarH);
  ctx.lineTo(cw, ch - botBarH);
  ctx.stroke();

  ctx.globalAlpha = 0.65 + 0.35 * pulse;
  ctx.fillStyle = "#facc15";
  ctx.font = cw < 640 ? "bold 12px sans-serif" : "bold 14.5px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "TAP / CLICK / PRESS ENTER TO ENTER THE MALL  •  點擊或按 ENTER 進入商場",
    cw * 0.5,
    ch - botBarH * 0.5,
    cw - 24
  );
  ctx.restore();
}

function startStageWithSelectedTraits() {
  const chosen = setup.selected.slice(0, requiredTraitCount());
  if (chosen.length !== requiredTraitCount()) return;

  const computed = computeHunterStats(chosen);
  hero.traits = computed.active;
  hero.stats = computed;
  hero.identity = buildHunterIdentity(chosen);
  hero.maxHp = computed.maxHp;

  const stageId = getCurrentStageId();
  const rt = getActiveBookRuntime(stageId);
  if (rt && rt.hasStoryIntro) {
    rt.primeStory?.();
    game.stageId = stageId;
    game.bookStoryShownAt = performance.now();
    game.state = "BOOK_STORY";
    SFX.beep(520, 0.10, "square", 0.08, 680);
    SFX.syncBgm();
    return;
  }

  startNewRun();
}

function getScreenExitWalkDir(scr) {
  const exit = scr?.exit;
  if (!exit) return hero.facing === -1 ? -1 : 1;
  const worldW = scr.worldW || game.worldW || W;
  const cx = exit.x + (exit.w || 36) * 0.5;
  const isLeft = exit.dir === "left" || exit.side === "left" || (!exit.dir && !exit.side && cx < worldW * 0.5);
  return isLeft ? -1 : 1;
}

function advanceToNextScreen() {
  const stageId = getCurrentStageId();
  const stageGen = resolveActiveStageGenerator(stageId);

  if (game.roomType === "TREASURE") {
    const diffBonus = setup.difficulty === "ULTIMATE" ? 6000 : (setup.difficulty === "HARD" ? 3000 : 1000);
    const walkDir = getScreenExitWalkDir(game.activeScreen);
    game.score += diffBonus;
    game.state = "VICTORY_WALK";
    game.victoryWalkTimer = 1.4;
    game.victoryWalkDir = walkDir;
    hero.facing = walkDir;
    hero.aimAngle = walkDir < 0 ? Math.PI : 0;
    hero.onLadder = false;
    hero.asthmaStun = 0;
    hero.animState = "RUN";
    SFX.syncBgm();
    SFX.playVictoryFanfare();
    return;
  }

  if (game.roomType === "BOSS" && game.bossDefeated) {
    game.state = "SCREEN_FADE";
    game.fadeTimer = 0.28;
    SFX.beep(587, 0.2, "triangle", 0.1, 880);
    loadScreenObject(stageGen?.generateVault ? stageGen.generateVault(game.transitions) : generateTreasureScreen(game.transitions));
    return;
  }

  game.transitions += 1;
  game.score += Math.floor(200 + game.transitions / 5);
  game.screenIdx = game.transitions;
  game.state = "SCREEN_FADE";
  game.fadeTimer = 0.24;
  SFX.beep(520, 0.14, "triangle", 0.08, 780);

  if (game.transitions >= 10 && game.bossArmed) {
    game.bossArmed = false;
    game.bossDefeated = false;
    loadScreenObject(stageGen?.generateBoss ? stageGen.generateBoss(game.transitions) : generateBossScreen(game.transitions));
  } else {
    loadScreenObject(stageGen?.generateFloor ? stageGen.generateFloor(game.runSeed, game.transitions) : generateProceduralScreen(game.runSeed, game.transitions));
  }
}

function returnToCharSelect() {
  resetHeroStatusEffects(getCurrentStageId());
  game.state = "SELECT";
  game.activeScreen = null;
  game.screenIdx = 0;
  game.transitions = 0;
  game.roomType = "START";
  resetRoomTimer();
  game.score = 0;
  game.elapsedTime = 0;
  game.shakeTimer = 0;
  game.fadeTimer = 0;
  game.victoryWalkTimer = 0;
  game.bossArmed = false;
  game.bossDefeated = false;
  game.scoreboardOpenedThisRun = false;

  game.bullets.length = 0;
  game.bones.length = 0;
  game.missiles.length = 0;
  if (Array.isArray(game.enemyProjectiles)) game.enemyProjectiles.length = 0;
  if (Array.isArray(game.shockwaves)) game.shockwaves.length = 0;
  game.particles.length = 0;
  inputDelayBuffer.length = 0;

  mouse.leftDown = false;
  mouse.rightDown = false;
  mouse.middleDown = false;
  for (const k in keys) keys[k] = false;

  SFX.syncBgm();
}

// ============================================================================
// INPUT LISTENERS, UPDATE TICK & RENDER LOOP
// ============================================================================

canvas.addEventListener("mousedown", (e) => {
  if (typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen()) return;
  if (typeof touchUI !== "undefined" && Date.now() - (touchUI.lastTouchTime || 0) < 500) return;
  if (e.button !== 0 || game.state === "SELECT" || game.state === "BOOK_SELECT") return;

  const rawPt = typeof clientToCanvasCoords === "function"
    ? clientToCanvasCoords(e.clientX, e.clientY)
    : { x: e.clientX, y: e.clientY };
  const hudPt = typeof canvasToHudCoords === "function" ? canvasToHudCoords(rawPt) : rawPt;

  for (const btn of game.hudButtons) {
    if (hudPt.x >= btn.x && hudPt.x <= btn.x + btn.w && hudPt.y >= btn.y && hudPt.y <= btn.y + btn.h) {
      btn.onClick();
      mouse.leftDown = false;
      e.stopImmediatePropagation();
      return;
    }
  }
}, true);

window.addEventListener("keydown", (e) => {
  if (typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen()) return;

  if (e.code === "KeyB" && !e.repeat && canArmBossDoor()) {
    toggleBossDoorArmed();
  } else if (e.code === "KeyR" && (game.state === "GAMEOVER" || game.state === "VICTORY")) {
    startNewRun();
  } else if (e.code === "KeyL" && (game.state === "SELECT" || game.state === "GAMEOVER" || game.state === "VICTORY")) {
    if (game.state === "SELECT" && setup.showIntroScreen !== false) return;
    openGlobalScoreboardBrowser();
  }
});

if (typeof initTouchListeners === "function") initTouchListeners();

let lastTime = performance.now();
let accumulator = 0;

function updateTick() {
  syncViewportMode();

  if (game.state === "SELECT" && typeof setup !== "undefined" && setup.showIntroScreen === false && !_introTransitionDone) {
    _introTransitionDone = true;
    game.state = "BOOK_SELECT";
    game.bookRingOffset = 0;
  }

  if (game.state === "BOOK_SELECT") {
    if (Math.abs(game.bookRingOffset || 0) > 0.002) game.bookRingOffset *= Math.exp(-15 * DT);
    else game.bookRingOffset = 0;
    return;
  }

  if (game.state === "SELECT" || game.state === "BOOK_STORY") return;
  if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - DT);

  if (game.state === "SCREEN_FADE") {
    if ((game.fadeTimer -= DT) <= 0) game.state = "PLAY";
    return;
  }

  if (game.state === "VICTORY_WALK") {
    const walkDir = game.victoryWalkDir === -1 ? -1 : 1;
    const walkSpd = Math.max(130, hero.stats.walkSpeed);
    game.elapsedTime += DT;
    game.victoryWalkTimer -= DT;
    hero.facing = walkDir;
    hero.aimAngle = walkDir < 0 ? Math.PI : 0;
    hero.animState = "RUN";
    hero.animTimer += DT * 11;
    hero.vx = walkDir * walkSpd;
    hero.x += hero.vx * DT;
    stepParticles();
    updatePortraitAwareCamera(DT);

    const exitedWorld = walkDir < 0 ? (hero.x + hero.w < -40) : (hero.x > game.worldW + 40);
    if (game.victoryWalkTimer <= 0 || exitedWorld) {
      game.state = "VICTORY";
      if (typeof ScoreboardUI !== "undefined" && !game.scoreboardOpenedThisRun) {
        game.scoreboardOpenedThisRun = true;
        ScoreboardUI.openVictorySubmit(game, hero);
      }
    }
    return;
  }

  if (game.state !== "PLAY" || !game.activeScreen) return;

  game.elapsedTime += DT;
  updateRoomTimer(DT);
  if (game.state !== "PLAY") return;

  const input = getEffectiveInput();
  if (typeof syncTouchControlsToInput === "function") syncTouchControlsToInput(input);

  stepHero(input, game.activeScreen);
  enforceRoomBounds(game.activeScreen);
  stepProjectilesAndPickups(game.activeScreen);
  enforceRoomBounds(game.activeScreen);
  stepEnemies(game.activeScreen);
  enforceRoomBounds(game.activeScreen);
  stepParticles();
  updatePortraitAwareCamera(DT);
}

function renderFrame() {
  syncViewportMode();

  if (game.state === "BOOK_SELECT") {
    drawBookSelectScreen();
    drawScoreboardShortcutButton(
      setup.uiBoxes,
      PORTRAIT_VIEW.isPortrait ? PORTRAIT_VIEW.canvasW - 126 : W - 134,
      18,
      PORTRAIT_VIEW.isPortrait ? 108 : 114,
      PORTRAIT_VIEW.isPortrait ? 30 : 28
    );
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  if (game.state === "BOOK_STORY") {
    drawBookStoryScreen();
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  if (game.state === "SELECT") {
    drawSelectScreen();
    if (typeof setup !== "undefined" && setup.showIntroScreen === false) {
      drawScoreboardShortcutButton(
        setup.uiBoxes,
        PORTRAIT_VIEW.isPortrait ? PORTRAIT_VIEW.canvasW - 126 : W - 134,
        18,
        PORTRAIT_VIEW.isPortrait ? 108 : 114,
        PORTRAIT_VIEW.isPortrait ? 30 : 28
      );
    }
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  const scr = game.activeScreen;
  if (!scr) return;

  const { totalZoom } = getEffectiveCameraMetrics();
  const stageId = String(scr.stageId || getCurrentStageId()).padStart(3, "0");
  const rt = getActiveBookRuntime(stageId);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PORTRAIT_VIEW.playW, PORTRAIT_VIEW.playH);
  ctx.clip();

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, PORTRAIT_VIEW.playW, PORTRAIT_VIEW.playH);

  if (game.shakeTimer > 0) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }

  ctx.save();
  ctx.scale(totalZoom, totalZoom);
  ctx.translate(-Math.round(game.camX), -Math.round(game.camY));

  if (rt && typeof rt.renderWorld === "function") {
    rt.renderWorld(ctx, scr);
  } else {
    drawStageBack(scr);
    drawStageLandscape(scr);
    drawScreenEntities(scr);
    drawHero();
    drawProjectilesAndAimMark();
    drawStageFront(scr);
  }

  ctx.restore();
  drawBlindSightMask();
  ctx.restore();

  if (game.state === "SCREEN_FADE") {
    ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(1, game.fadeTimer / 0.24)})`;
    ctx.fillRect(0, 0, PORTRAIT_VIEW.canvasW, PORTRAIT_VIEW.canvasH);
  }

  if (PORTRAIT_VIEW.isPortrait) {
    drawPortraitHUD();
  } else {
    drawLandscapeHudWithPoisonSupport();
    if (game.state === "VICTORY" || game.state === "GAMEOVER") {
      drawScoreboardShortcutButton(game.hudButtons, W - 134, 44, 114, 28);
    }
  }

  drawPortraitControlDeck();
  if (typeof drawTouchControls === "function") drawTouchControls();
  if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
}

function loop(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;

  while (accumulator >= DT) {
    updateTick();
    accumulator -= DT;
  }

  renderFrame();
  requestAnimationFrame(loop);
}

// ============================================================================
// BOOK REGISTRY SYNC (Zero Blind 404 Probing Unless Opted In)
// ============================================================================

function isBookAlreadyRegistered(id) {
  const reg = globalThis.UBBooks;
  if (!reg) return false;
  try {
    if (typeof reg.has === "function") return Boolean(reg.has(id));
    const list = typeof reg.list === "function" ? reg.list() : (Array.isArray(reg.books) ? reg.books : null);
    if (Array.isArray(list)) {
      return list.some((b) => {
        if (!b) return false;
        const rawId = (typeof b === "string" || typeof b === "number") ? String(b) : String(b.id || b.stageId || b.book || "");
        return rawId.padStart(3, "0") === id;
      });
    }
    if (typeof reg.get === "function") return Boolean(reg.get(id));
  } catch (_) {}
  return false;
}

function getRegisteredRuntimeIds() {
  const map = globalThis.UBBookRuntimes;
  if (map instanceof Map) return Array.from(map.keys()).map((k) => String(k).padStart(3, "0"));
  if (map && typeof map.list === "function") return map.list().map((r) => String(r.id || "").padStart(3, "0"));
  return [];
}

function syncRegisteredBooks() {
  if (!globalThis.UBBooks || typeof globalThis.UBBooks.register !== "function") return;

  for (const id of getRegisteredRuntimeIds()) {
    if (!id || id === "000" || isBookAlreadyRegistered(id)) continue;
    const rt = getActiveBookRuntime(id);
    if (!rt) continue;

    const scriptUrl = new URL(`./Stages/${id}/book.js`, window.location.href).href;
    globalThis.UBBooks.register(scriptUrl, {
      id,
      bookNo: `BOOK ${id.replace(/^0+/, "") || "1"}`,
      titleEn: rt.titleEn || (rt.stageName ? rt.stageName.split(" ")[0] : `BOOK ${id}`),
      titleZh: rt.titleZh || rt.stageName || `第${Number(id)}冊`,
      titleJp: rt.titleJp || "",
      subtitle: rt.subtitle || "",
      themeColor: rt.themeColor || "#c88a3e",
      accentColor: rt.accentColor || "#166534",
      coverStem: rt.coverStem || "book",
      coverTheme: rt.coverTheme || "amber",
      stageName: rt.stageName || `BOOK ${id}`,
      scoreLabel: rt.scoreLabel || `Stage ${id}`,
      layoutFile: null,
      musicFile: `music${id}.mp3`,
      backgroundKeys: rt.backgroundKeys || ["bg001", "bg002", "bg003", "bg004"],
      timeLimit: rt.timeLimit || 600,
      ...(rt.meta || {})
    });
  }

  if (typeof syncStageBooks === "function") syncStageBooks();
}

async function discoverStageBooks(maxBooks = 20) {
  syncRegisteredBooks();
  if (!window.UB_ENABLE_BOOK_PROBE || !globalThis.UBBooks) return;

  for (let n = 1; n <= maxBooks; n++) {
    const id = String(n).padStart(3, "0");
    if (isBookAlreadyRegistered(id)) continue;
    const url = new URL(`./Stages/${id}/book.js`, window.location.href).href;
    try {
      const res = await fetch(url, { method: "HEAD", cache: "no-cache" });
      if (!res.ok) break;
      await new Promise((resolve) => {
        const s = document.createElement("script");
        s.src = url;
        s.async = false;
        s.onload = () => resolve();
        s.onerror = () => { s.remove(); resolve(); };
        document.body.appendChild(s);
      });
    } catch (_) {
      break;
    }
  }
  syncRegisteredBooks();
}

let _loopStarted = false;
function startEngineLoopOnce() {
  if (_loopStarted) return;
  _loopStarted = true;
  syncRegisteredBooks();
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

if (window.UB_ENABLE_BOOK_PROBE) {
  const _discoveryTimeout = setTimeout(startEngineLoopOnce, 1500);
  discoverStageBooks().finally(() => {
    clearTimeout(_discoveryTimeout);
    startEngineLoopOnce();
  });
} else {
  startEngineLoopOnce();
}
