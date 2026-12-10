// js/main.js // Updated: 2026-12-10 (Book-Agnostic Runtime Lifecycle + Auto Stage Book Discovery + Universal [B] Boss Door HUD)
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
  if (typeof globalThis !== "undefined" && globalThis.UBBookRuntimes && typeof globalThis.UBBookRuntimes.get === "function") {
    return globalThis.UBBookRuntimes.get(id) || null;
  }
  return null;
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
  if (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) {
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
    const screenRatio = vpH / vpW;
    const ch = Math.max(740, Math.min(1080, Math.round(cw * screenRatio)));
    const playH = ch - deckH;

    PORTRAIT_VIEW.canvasW = cw;
    PORTRAIT_VIEW.canvasH = ch;
    PORTRAIT_VIEW.playW = cw;
    PORTRAIT_VIEW.playH = playH;
    PORTRAIT_VIEW.deckH = deckH;

    PORTRAIT_VIEW.menuScale = 1;
    PORTRAIT_VIEW.menuOffsetX = 0;
    PORTRAIT_VIEW.menuOffsetY = 0;
    PORTRAIT_VIEW.hudScale = 1;
  } else {
    PORTRAIT_VIEW.canvasW = W;
    PORTRAIT_VIEW.canvasH = H;
    PORTRAIT_VIEW.playW = W;
    PORTRAIT_VIEW.playH = H;
    PORTRAIT_VIEW.deckH = 0;

    PORTRAIT_VIEW.menuScale = 1;
    PORTRAIT_VIEW.menuOffsetX = 0;
    PORTRAIT_VIEW.menuOffsetY = 0;
    PORTRAIT_VIEW.hudScale = 1;
  }

  if (canvas.width !== PORTRAIT_VIEW.canvasW || canvas.height !== PORTRAIT_VIEW.canvasH) {
    canvas.width = PORTRAIT_VIEW.canvasW;
    canvas.height = PORTRAIT_VIEW.canvasH;
  }

  const fitScale = Math.min(vpW / PORTRAIT_VIEW.canvasW, vpH / PORTRAIT_VIEW.canvasH);
  const cssW = Math.floor(PORTRAIT_VIEW.canvasW * fitScale);
  const cssH = Math.floor(PORTRAIT_VIEW.canvasH * fitScale);

  canvas.style.setProperty("width", `${cssW}px`, "important");
  canvas.style.setProperty("height", `${cssH}px`, "important");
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

  const targetX = viewW >= worldW
    ? 0
    : Math.max(0, Math.min(worldW - viewW, focusX - viewW * 0.5));
  const targetY = viewH >= worldH
    ? 0
    : Math.max(0, Math.min(worldH - viewH, focusY - viewH * 0.5));

  if (snap || !Number.isFinite(game.camX)) {
    game.camX = targetX;
    game.camY = targetY;
  } else {
    const alpha = 1 - Math.pow(0.001, Math.max(0.001, dt));
    game.camX += (targetX - game.camX) * alpha;
    game.camY += (targetY - game.camY) * alpha;
  }
}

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
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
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

  const ix = x + 9;
  const iy = y + h * 0.5;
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

  const ix = x + 8;
  const iy = y + h * 0.5;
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
  const secStr = `${Math.max(0, secRemaining).toFixed(1)}s`;
  ctx.fillText(`SLW ${secStr}`, x + 14, y + h * 0.5 + 0.5, w - 16);
  ctx.restore();
}

function drawLandscapeBossDoorPill() {
  if (!canArmBossDoor()) {
    game.bossArmed = false;
    return;
  }

  // Skip if drawHUD() in render_ui.js already placed a button in the top-right boss door slot
  const alreadyDrawn = Array.isArray(game.hudButtons) && game.hudButtons.some(
    (b) => b && (b.isBossDoor || (b.x >= W - 240 && b.y >= 34 && b.y <= 82))
  );
  if (alreadyDrawn) return;

  const btnW = 196;
  const btnH = 26;
  const btnX = W - btnW - 20;
  const btnY = 44;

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
  ctx.fillText(
    game.bossArmed ? "[B] FACE BOSS: ON!" : "[B] FACE BOSS: OFF",
    btnX + btnW * 0.5,
    btnY + btnH * 0.5 + 0.5
  );
  ctx.restore();

  if (Array.isArray(game.hudButtons)) {
    game.hudButtons.push({
      x: btnX,
      y: btnY,
      w: btnW,
      h: btnH,
      isBossDoor: true,
      onClick: () => toggleBossDoorArmed()
    });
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
    if (y < 40 && typeof text === "string" && text.includes("HP")) {
      detectedHpX = x;
    }
    return maxWidth !== undefined
      ? origFillText.call(this, text, x, y, maxWidth)
      : origFillText.call(this, text, x, y);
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

  if (isPoisoned) {
    const iconW = 42;
    const iconH = 18;
    const iconX = Math.max(118, baseHpX - iconW - 4);
    drawPoisonStatusIcon(iconX, 9, iconW, iconH, poisonPulse);
  }

  if (isSlowed) {
    drawSlowStatusIcon(baseHpX, 29, 76, 16, slowRem, slowPulse);
  }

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

  const hunterName = hero.identity?.displayName || hero.identity?.name || "HUNTER";
  ctx.fillStyle = "#facc15";
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(hunterName, 10, 17, isPoisoned ? 106 : 150);

  const hpX = 168;
  const hpY = 9;
  const hpW = 118;
  const hpH = 15;
  const hpRatio = Math.max(0, Math.min(1, (hero.hp || 0) / Math.max(1, hero.maxHp || 100)));

  if (isPoisoned) {
    drawPoisonStatusIcon(hpX - 46, hpY - 1, 42, hpH + 2, poisonPulse);
  }

  if (isSlowed) {
    drawSlowStatusIcon(hpX + hpW + 5, hpY - 1, 68, hpH + 2, slowRem, slowPulse);
  }

  ctx.save();
  if (isPoisoned) {
    ctx.shadowColor = "#d946ef";
    ctx.shadowBlur = 4 + 6 * poisonPulse;
  }
  ctx.fillStyle = isPoisoned ? "#2e1065" : "#1e293b";
  ctx.fillRect(hpX, hpY, hpW, hpH);

  if (isPoisoned) {
    ctx.fillStyle = poisonPulse > 0.5 ? "#d946ef" : "#7e22ce";
  } else {
    ctx.fillStyle = hpRatio > 0.5 ? "#22c55e" : (hpRatio > 0.25 ? "#f59e0b" : "#ef4444");
  }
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
  const gunText = hero.gunReloadTimer > 0 ? "GUN:RLD" : `GUN:${curMag}/${maxMag}`;
  ctx.fillStyle = hero.gunReloadTimer > 0 ? "#fbbf24" : "#93c5fd";
  ctx.fillText(gunText, 10, 44);

  ctx.fillStyle = "#fde68a";
  ctx.fillText(`BN:${hero.bones || 0}`, 106, 44);

  const hatText = hero.hasMissileHat ? `HAT:${hero.hatAmmo ?? 0}` : "HAT:--";
  ctx.fillStyle = hero.hasMissileHat ? "#fca5a5" : "#64748b";
  ctx.fillText(hatText, 174, 44);

  const atkVal = Number(hero.stats?.attackMult || 1).toFixed(2);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`ATK:x${atkVal}`, 252, 44);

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
  addPill(
    10, 68, 86, 28,
    muted ? "BGM:OFF" : "BGM:ON",
    "rgba(15, 23, 42, 0.84)", "#64748b", "#e2e8f0",
    () => { if (typeof SFX !== "undefined") SFX.toggleMute(); }
  );

  addPill(
    cw - 96, 68, 86, 28,
    "換角 ESC",
    "rgba(15, 23, 42, 0.84)", "#94a3b8", "#f8fafc",
    () => returnToCharSelect()
  );

  if (canArmBossDoor()) {
    addPill(
      cw * 0.5 - 66, 68, 132, 28,
      game.bossArmed ? "BOSS:ARMED!" : "BOSS DOOR [B]",
      game.bossArmed ? "rgba(185, 28, 28, 0.9)" : "rgba(15, 23, 42, 0.84)",
      "#facc15", "#facc15",
      () => toggleBossDoorArmed(),
      { isBossDoor: true }
    );
  } else {
    game.bossArmed = false;
  }

  if (game.state === "GAMEOVER" || game.state === "VICTORY") {
    const isWin = game.state === "VICTORY";
    const cardW = cw - 40;
    const cardH = 236;
    const cardX = 20;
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
    addPill(
      cardX + 12, cardY + 112, btnW, 46,
      "RETRY 重玩 [R]",
      "#16a34a", "#bbf7d0", "#ffffff",
      () => startNewRun()
    );
    addPill(
      cardX + 24 + btnW, cardY + 112, btnW, 46,
      "RANKING 排行 [L]",
      "#1d4ed8", "#bfdbfe", "#ffffff",
      () => openGlobalScoreboardBrowser()
    );
    addPill(
      cardX + 12, cardY + 170, cardW - 24, 44,
      "CHARACTER SELECT 選擇角色",
      "#334155", "#94a3b8", "#f8fafc",
      () => returnToCharSelect()
    );
  }

  ctx.restore();
}

function drawPortraitControlDeck() {
  if (!PORTRAIT_VIEW.isPortrait) return;
  const deckY = PORTRAIT_VIEW.playH;
  const deckH = PORTRAIT_VIEW.canvasH - deckY;
  if (deckH <= 4) return;

  ctx.save();
  ctx.fillStyle = "#f4efe2";
  ctx.fillRect(0, deckY, PORTRAIT_VIEW.canvasW, deckH);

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

function isRoomTimerActive() {
  return game.state === "PLAY" && game.roomType !== "BOSS" && game.roomType !== "TREASURE";
}

function resetRoomTimer() {
  game.roomTimer = ROOM_TIME_LIMIT;
  game.deathReason = null;
}

function updateRoomTimer(dt) {
  if (!isRoomTimerActive()) return;

  if (!Number.isFinite(game.roomTimer)) {
    game.roomTimer = ROOM_TIME_LIMIT;
  }

  const prevWholeSec = Math.ceil(game.roomTimer);
  game.roomTimer = Math.max(0, game.roomTimer - dt);
  const currWholeSec = Math.ceil(game.roomTimer);

  if (currWholeSec > 0 && currWholeSec <= 10 && currWholeSec !== prevWholeSec) {
    if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
      SFX.beep(currWholeSec <= 3 ? 880 : 660, 0.06, "square", 0.06);
    }
  }

  if (game.roomTimer <= 0) {
    game.roomTimer = 0;
    hero.hp = 0;
    game.deathReason = "TIME_UP";
    game.state = "GAMEOVER";
    if (typeof SFX !== "undefined") {
      if (typeof SFX.syncBgm === "function") SFX.syncBgm();
      if (typeof SFX.beep === "function") SFX.beep(180, 0.35, "sawtooth", 0.12);
    }
  }
}

function enforceRoomBounds(scr) {
  if (!scr || typeof hero === "undefined" || !hero) return;
  const worldW = scr.worldW || game.worldW || W;
  const worldH = scr.worldH || game.worldH || H;

  if (!Number.isFinite(hero.vx)) hero.vx = 0;
  if (!Number.isFinite(hero.vy)) hero.vy = 0;
  hero.vx = Math.max(-850, Math.min(850, hero.vx));
  hero.vy = Math.max(-950, Math.min(950, hero.vy));

  let innerLeft = 24;
  let innerRight = worldW - 24;
  let ceilingBottom = null;
  let floorTop = null;

  if (Array.isArray(scr.solids)) {
    for (const s of scr.solids) {
      if (!s) continue;
      if (s.h >= worldH * 0.75 && s.w < worldW * 0.4) {
        if (s.x <= 4) {
          innerLeft = Math.max(innerLeft, s.x + s.w);
        } else if (s.x + s.w >= worldW - 4) {
          innerRight = Math.min(innerRight, s.x);
        }
      }
      if (s.w >= worldW * 0.9 && s.h < worldH * 0.25) {
        if (s.y <= 4) {
          ceilingBottom = ceilingBottom === null ? (s.y + s.h) : Math.max(ceilingBottom, s.y + s.h);
        } else if (s.y + s.h >= worldH - 4) {
          floorTop = floorTop === null ? s.y : Math.min(floorTop, s.y);
        }
      }
    }
  }

  const hw = hero.w || 36;
  const hh = hero.h || 54;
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

function loadScreenObject(scr) {
  const stageId = String((scr && scr.stageId) || getCurrentStageId()).padStart(3, "0");
  const rt = getActiveBookRuntime(stageId);
  if (rt && typeof rt.onScreenLoad === "function") {
    rt.onScreenLoad(scr);
  }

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
  if (Array.isArray(scr.darts)) scr.darts.length = 0;
  if (Array.isArray(scr.mucusBalls)) scr.mucusBalls.length = 0;
  game.particles.length = 0;

  if (typeof isSnowStageActive === "function" && isSnowStageActive(scr) && typeof SNOW_SYSTEM !== "undefined") {
    if (!Array.isArray(SNOW_SYSTEM.layer1) || SNOW_SYSTEM.layer1.length === 0) {
      SNOW_SYSTEM.init(game.worldW, game.worldH);
    }
  }

  enforceRoomBounds(scr);
  syncViewportMode();
  updatePortraitAwareCamera(0, true);
}

function buildStartingScreen() {
  const tpl = (stageManager.data.screens && stageManager.data.screens[0]) || STAGE_001_DEFAULT.screens[0];
  const scrKey = tpl.id || tpl.file || "start.jpg";
  const atkMult = getCompoundAttackMultiplier(0);

  return {
    id: scrKey,
    stageId: "001",
    roomType: "START",
    worldW: tpl.width || W,
    worldH: tpl.height || H,
    pageLeft: tpl.pageLeft || "1",
    pageRight: tpl.pageRight || "2",
    isFinal: false,
    spawn: { ...(tpl.spawn || { x: 80, y: 492 }) },
    exit: tpl.exit ? { ...tpl.exit } : { x: W - 64, y: 480, w: 36, h: 68, dir: "right" },
    solids: (tpl.solids || [
      { x: 0, y: 548, w: W, h: 34, hatched: true },
      { x: 0, y: 0, w: 24, h: H },
      { x: W - 24, y: 0, w: 24, h: H }
    ]).map(s => ({ ...s })),
    oneWay: (tpl.oneWay || []).map(p => ({ ...p })),
    ladders: (tpl.ladders || []).map(l => ({ ...l })),
    pickups: (tpl.pickups || []).map(p => ({ w: 28, h: 26, ...p, collected: false })),
    enemies: (tpl.enemies || []).map(e => {
      if (typeof createEnemyInstance === "function") {
        const floorY = (e.y || 452) + (e.h || (e.kind === "giant" ? 96 : 46));
        return createEnemyInstance(e.kind || "blade", e.x + (e.w || 30) * 0.5, floorY, e.minX ?? 80, e.maxX ?? (W - 80), 0);
      }
      return {
        kind: e.kind || "blade",
        x: e.x, y: e.y, w: e.w || 30, h: e.h || 46,
        vx: e.vx || -80, minX: e.minX ?? 80, maxX: e.maxX ?? (W - 80), facing: -1,
        hp: e.hp || 35, maxHp: e.hp || 35,
        atk: Math.round(16 * atkMult),
        scoreValue: e.kind === "giant" ? 800 : 250,
        animTimer: 0, hurtTimer: 0, alive: true, slashTimer: 0
      };
    })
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
    try {
      bookPaths = UBStagePaths.forBook(id);
    } catch (_) {}
  }

  const rt = getActiveBookRuntime(id);
  const metaDef = bookPaths?.definition || rt?.meta || rt || {};

  stageManager.data.stageName = metaDef.stageName || stageManager.data.stageName || `BOOK ${id}`;
  stageManager.data.bgm = bookPaths?.bgm || metaDef.bgm || `music/music${id}.mp3`;

  const targetSrc = (bookPaths && bookPaths.musicURL)
    ? bookPaths.musicURL
    : (typeof resolveStageBgmPath === "function"
      ? resolveStageBgmPath(stageManager.stageFolder, stageManager.data.bgm)
      : `./Stages/${id}/music/music${id}.mp3`);

  const cleanRel = targetSrc.replace(/^\.\//, "");
  if (!stageManager.bgmAudio || !stageManager.bgmAudio.src.endsWith(cleanRel)) {
    if (stageManager.bgmAudio && !stageManager.bgmAudio.paused) {
      stageManager.bgmAudio.pause();
    }
    stageManager.bgmAudio = typeof createStage001BgmAudio === "function"
      ? createStage001BgmAudio(targetSrc)
      : new Audio(targetSrc);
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
  if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
    SFX.beep(580, 0.08, "triangle", 0.07);
  }
  ScoreboardUI.openBrowser(getCurrentContextBoardKey());
}

function drawScoreboardShortcutButton(targetList, x, y, w, h) {
  if (typeof ScoreboardUI === "undefined") return;

  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, 4);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.font = 'bold 12.5px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("RANKING [L]", x + w * 0.5, y + h * 0.5 + 0.5);
  ctx.restore();

  if (Array.isArray(targetList)) {
    targetList.push({
      x,
      y,
      w,
      h,
      onClick: () => openGlobalScoreboardBrowser()
    });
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

  Object.assign(hero, {
    hp: hero.maxHp,
    invulnTimer: 0,
    poisoned: false,
    poisonTickTimer: 0,
    poisonTimer: 0,
    mucusSlowTimer: 0,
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
  if (rt && typeof rt.onRunStart === "function") {
    rt.onRunStart(game.runSeed);
  }

  const stageGen = resolveActiveStageGenerator(stageId);
  if (stageGen && typeof stageGen.generateStart === "function") {
    loadScreenObject(stageGen.generateStart(game.runSeed));
  } else {
    loadScreenObject(buildStartingScreen());
  }

  game.state = "PLAY";
  SFX.syncBgm();
}

function startStageWithSelectedTraits() {
  const chosen = setup.selected.slice(0, requiredTraitCount());
  if (chosen.length !== requiredTraitCount()) return;

  const computed = computeHunterStats(chosen);
  hero.traits = computed.active;
  hero.stats = computed;
  hero.identity = buildHunterIdentity(chosen);
  hero.maxHp = computed.maxHp;

  startNewRun();
}

function advanceToNextScreen() {
  const stageId = getCurrentStageId();
  const stageGen = resolveActiveStageGenerator(stageId);

  if (game.roomType === "TREASURE") {
    const diffBonus = setup.difficulty === "ULTIMATE" ? 6000 : (setup.difficulty === "HARD" ? 3000 : 1000);
    game.score += diffBonus;
    game.state = "VICTORY_WALK";
    game.victoryWalkTimer = 1.4;
    hero.facing = 1;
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
    if (stageGen && typeof stageGen.generateVault === "function") {
      loadScreenObject(stageGen.generateVault(game.transitions));
    } else {
      loadScreenObject(generateTreasureScreen(game.transitions));
    }
    return;
  }

  game.transitions += 1;
  const levelBonus = Math.floor(200 + game.transitions / 5);
  game.score += levelBonus;
  game.screenIdx = game.transitions;
  game.state = "SCREEN_FADE";
  game.fadeTimer = 0.24;
  SFX.beep(520, 0.14, "triangle", 0.08, 780);

  if (game.transitions >= 10 && game.bossArmed) {
    game.bossArmed = false;
    game.bossDefeated = false;
    if (stageGen && typeof stageGen.generateBoss === "function") {
      loadScreenObject(stageGen.generateBoss(game.transitions));
    } else {
      loadScreenObject(generateBossScreen(game.transitions));
    }
  } else {
    if (stageGen && typeof stageGen.generateFloor === "function") {
      loadScreenObject(stageGen.generateFloor(game.runSeed, game.transitions));
    } else {
      loadScreenObject(generateProceduralScreen(game.runSeed, game.transitions));
    }
  }
}

function returnToCharSelect() {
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

  if (typeof hero !== "undefined" && hero) {
    hero.poisoned = false;
    hero.poisonTickTimer = 0;
    hero.poisonTimer = 0;
    hero.mucusSlowTimer = 0;
  }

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

canvas.addEventListener("mousedown", (e) => {
  if (typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen()) return;
  if (typeof touchUI !== "undefined" && Date.now() - (touchUI.lastTouchTime || 0) < 500) return;
  if (e.button !== 0 || game.state === "SELECT" || game.state === "BOOK_SELECT") return;
  const rawPt = typeof clientToCanvasCoords === "function"
    ? clientToCanvasCoords(e.clientX, e.clientY)
    : { x: e.clientX, y: e.clientY };
  const hudPt = typeof canvasToHudCoords === "function"
    ? canvasToHudCoords(rawPt)
    : rawPt;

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

if (typeof initTouchListeners === "function") {
  initTouchListeners();
}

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
    if (Math.abs(game.bookRingOffset || 0) > 0.002) {
      game.bookRingOffset *= Math.exp(-15 * DT);
    } else {
      game.bookRingOffset = 0;
    }
    return;
  }

  if (game.state === "SELECT") return;
  if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - DT);

  if (game.state === "SCREEN_FADE") {
    game.fadeTimer -= DT;
    if (game.fadeTimer <= 0) game.state = "PLAY";
    return;
  }

  if (game.state === "VICTORY_WALK") {
    game.elapsedTime += DT;
    game.victoryWalkTimer -= DT;
    hero.facing = 1;
    hero.animState = "RUN";
    hero.animTimer += DT * 11;
    hero.x += Math.max(130, hero.stats.walkSpeed) * DT;
    stepParticles();
    updatePortraitAwareCamera(DT);

    if (game.victoryWalkTimer <= 0 || hero.x > game.worldW + 40) {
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
  if (typeof syncTouchControlsToInput === "function") {
    syncTouchControlsToInput(input);
  }

  stepHero(input, game.activeScreen);
  enforceRoomBounds(game.activeScreen);
  stepProjectilesAndPickups(game.activeScreen);
  enforceRoomBounds(game.activeScreen);
  stepEnemies(game.activeScreen);
  enforceRoomBounds(game.activeScreen);
  stepParticles();
  if (PORTRAIT_VIEW.isPortrait) {
    updatePortraitAwareCamera(DT);
  } else if (typeof updateCamera === "function") {
    updateCamera();
  }
}

function renderFrame() {
  syncViewportMode();

  if (game.state === "BOOK_SELECT") {
    drawBookSelectScreen();
    if (PORTRAIT_VIEW.isPortrait) {
      drawScoreboardShortcutButton(setup.uiBoxes, PORTRAIT_VIEW.canvasW - 126, 18, 108, 30);
    } else {
      drawScoreboardShortcutButton(setup.uiBoxes, W - 134, 18, 114, 28);
    }
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  if (game.state === "SELECT") {
    drawSelectScreen();
    if (typeof setup !== "undefined" && setup.showIntroScreen === false) {
      if (PORTRAIT_VIEW.isPortrait) {
        drawScoreboardShortcutButton(setup.uiBoxes, PORTRAIT_VIEW.canvasW - 126, 18, 108, 30);
      } else {
        drawScoreboardShortcutButton(setup.uiBoxes, W - 134, 18, 114, 28);
      }
    }
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  const scr = game.activeScreen;
  if (!scr) return;

  const { totalZoom } = getEffectiveCameraMetrics();
  const stageId = String(scr.stageId || getCurrentStageId()).padStart(3, "0");
  const rt = getActiveBookRuntime(stageId);
  const snowStage = typeof isSnowStageActive === "function" && isSnowStageActive(scr);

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
  } else if (snowStage && typeof renderStage002WorldBack === "function") {
    renderStage002WorldBack(ctx, scr);
    drawHero();
    drawProjectilesAndAimMark();
    if (typeof renderStage002WorldFront === "function") {
      renderStage002WorldFront(ctx, scr);
    }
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
  if (typeof drawTouchControls === "function") {
    drawTouchControls();
  }
  if (typeof drawTouchDebugRipples === "function") {
    drawTouchDebugRipples();
  }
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
// BOOK AUTO-DISCOVERY & RUNTIME REGISTRATION SYNC
// ============================================================================
function isBookAlreadyRegistered(id) {
  if (typeof globalThis === "undefined" || !globalThis.UBBooks) return false;
  const reg = globalThis.UBBooks;

  try {
    if (typeof reg.has === "function") {
      return Boolean(reg.has(id));
    }

    const list =
      typeof reg.list === "function" ? reg.list() :
      typeof reg.getAll === "function" ? reg.getAll() :
      Array.isArray(reg.books) ? reg.books :
      Array.isArray(reg._books) ? reg._books : null;

    if (Array.isArray(list)) {
      const foundInList = list.some((b) => {
        if (!b) return false;
        const rawId = (typeof b === "string" || typeof b === "number")
          ? String(b)
          : String(b.id || b.stageId || b.book || "");
        return rawId.padStart(3, "0") === id;
      });
      if (foundInList) return true;
    }

    if (typeof reg.get === "function") {
      return Boolean(reg.get(id));
    }
  } catch (_) {
    return false;
  }

  return false;
}

async function probeUrlExists(url) {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "no-cache" });
    if (res.ok) return true;
    if (res.status === 405) {
      const getRes = await fetch(url, { method: "GET", cache: "no-cache" });
      return getRes.ok;
    }
  } catch (_) {}
  return false;
}

function loadBookMetaScript(url) {
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = url;
    s.async = false;
    s.onload = () => resolve(true);
    s.onerror = () => {
      s.remove();
      resolve(false);
    };
    document.body.appendChild(s);
  });
}

function syncRegisteredBooks() {
  if (typeof globalThis === "undefined" || !globalThis.UBBooks || typeof globalThis.UBBooks.register !== "function") {
    return;
  }
  const runtimeIds =
    globalThis.UBBookRuntimes && typeof globalThis.UBBookRuntimes.list === "function"
      ? globalThis.UBBookRuntimes.list().map((r) => String(r.id || "").padStart(3, "0"))
      : ["001", "002", "003"];

  for (const id of runtimeIds) {
    if (!id || id === "000" || isBookAlreadyRegistered(id)) continue;
    const rt = getActiveBookRuntime(id);
    if (!rt) continue;

    const scriptUrl = new URL(`./Stages/${id}/book.js`, window.location.href).href;
    const meta = {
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
    };
    globalThis.UBBooks.register(scriptUrl, meta);
  }
}

async function discoverStageBooks(maxBooks = 20) {
  if (typeof globalThis === "undefined" || !globalThis.UBBooks) return;

  try {
    for (let n = 1; n <= maxBooks; n++) {
      const id = String(n).padStart(3, "0");
      if (isBookAlreadyRegistered(id)) continue;

      const candidates = [
        new URL(`./Stages/${id}/book.js`, window.location.href).href,
        new URL(`./Stages/${id}/book${id}.js`, window.location.href).href
      ];

      let found = false;
      for (const url of candidates) {
        if (await probeUrlExists(url)) {
          await loadBookMetaScript(url);
          found = true;
          break;
        }
      }

      if (!found) break;
    }
  } catch (err) {
    console.warn("[main] Book discovery stopped:", err);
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

const _discoveryTimeout = setTimeout(startEngineLoopOnce, 1500);
discoverStageBooks().finally(() => {
  clearTimeout(_discoveryTimeout);
  startEngineLoopOnce();
});
