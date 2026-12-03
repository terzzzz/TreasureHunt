// js/main.js // Updated: 2026-12-03 (Full-Size Portrait HUD + 1.45x Mobile Camera)
"use strict";

const ROOM_TIME_LIMIT = 100;
let _introTransitionDone = false;

// ============================================================================
// PORTRAIT CAMERA & VIEWPORT CONTROLLER (Zoomed close-up FOV; rooms unchanged)
// ============================================================================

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

const _baseGetActiveCamZoom = typeof getActiveCamZoom === "function" ? getActiveCamZoom : () => 1;
getActiveCamZoom = function () {
  const base = _baseGetActiveCamZoom();
  if (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) {
    return Math.min(1.85, base * (PORTRAIT_VIEW.zoom || 1.45));
  }
  return base;
};

/**
 * Syncs canvas buffer dimensions and explicit CSS pixel size between Landscape (984x621)
 * and Portrait (520px wide, full phone aspect ratio, upper zoomed stage + 180px control deck).
 */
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

    PORTRAIT_VIEW.menuScale = cw / W;
    PORTRAIT_VIEW.menuOffsetX = 0;
    PORTRAIT_VIEW.menuOffsetY = Math.max(0, (ch - H * PORTRAIT_VIEW.menuScale) * 0.5);
    PORTRAIT_VIEW.hudScale = 1; // Portrait uses native 520px full-size HUD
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

/**
 * Computes effective world-to-viewport zoom and visible world dimensions `(viewW, viewH)`.
 */
function getEffectiveCameraMetrics() {
  const totalZoom = typeof getActiveCamZoom === "function" ? getActiveCamZoom() : 1;
  const viewW = PORTRAIT_VIEW.playW / totalZoom;
  const viewH = PORTRAIT_VIEW.playH / totalZoom;

  if (typeof game !== "undefined") {
    game.viewW = viewW;
    game.viewH = viewH;
  }
  return { totalZoom, viewW, viewH };
}

/**
 * Smoothly tracks the hero both horizontally (with facing look-ahead) and vertically
 * within room bounds when zoomed in on mobile portrait.
 */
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

/**
 * Draws a full-size, readable 2-row top HUD + thumb-sized interactive buttons
 * in native 520px portrait canvas coordinates.
 */
function drawPortraitHUD() {
  const cw = PORTRAIT_VIEW.canvasW;
  game.hudButtons.length = 0;

  ctx.save();
  // Top status bar background
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fillRect(0, 0, cw, 62);
  ctx.fillStyle = "rgba(250, 204, 21, 0.35)";
  ctx.fillRect(0, 61, cw, 1.5);

  ctx.textBaseline = "middle";

  // Row 1: Hunter Name + HP Bar + Floor + Score
  const hunterName = hero.identity?.displayName || hero.identity?.name || "HUNTER";
  ctx.fillStyle = "#facc15";
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(hunterName, 10, 17);

  // HP Bar
  const hpX = 168;
  const hpY = 9;
  const hpW = 118;
  const hpH = 15;
  const hpRatio = Math.max(0, Math.min(1, (hero.hp || 0) / Math.max(1, hero.maxHp || 100)));

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(hpX, hpY, hpW, hpH);
  ctx.fillStyle = hpRatio > 0.5 ? "#22c55e" : (hpRatio > 0.25 ? "#f59e0b" : "#ef4444");
  ctx.fillRect(hpX + 1, hpY + 1, Math.max(0, (hpW - 2) * hpRatio), hpH - 2);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1;
  ctx.strokeRect(hpX, hpY, hpW, hpH);

  ctx.fillStyle = "#ffffff";
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText(`HP ${Math.max(0, Math.ceil(hero.hp))}/${hero.maxHp}`, hpX + hpW * 0.5, hpY + hpH * 0.5 + 0.5);

  // Floor & Score (top right)
  ctx.textAlign = "right";
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(`RM:${game.transitions || 0}`, cw - 104, 17);

  ctx.fillStyle = "#f8fafc";
  ctx.fillText(String(Math.floor(game.score || 0)).padStart(6, "0"), cw - 10, 17);

  // Row 2: Ammo / Bones / Hat / ATK + Room Timer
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

  // Timer or Room Type badge (right of Row 2)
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

  // Row 3: Thumb-sized interactive HUD pills below top bar
  const addPill = (x, y, w, h, label, bg, border, fg, onClick) => {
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

    game.hudButtons.push({ x, y, w, h, onClick });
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

  if (game.state === "PLAY" && game.roomType === "RANDOM" && game.transitions >= 10) {
    addPill(
      cw * 0.5 - 64, 68, 128, 28,
      game.bossArmed ? "BOSS:ARMED!" : "BOSS DOOR [B]",
      game.bossArmed ? "rgba(185, 28, 28, 0.9)" : "rgba(15, 23, 42, 0.84)",
      "#facc15", "#facc15",
      () => {
        game.bossArmed = !game.bossArmed;
        if (typeof SFX !== "undefined") SFX.beep(game.bossArmed ? 560 : 320, 0.12, "square", 0.08);
      }
    );
  }

  // Portrait Game Over / Victory card with large tap buttons
  if (game.state === "GAMEOVER" || game.state === "VICTORY") {
    const isWin = game.state === "VICTORY";
    const cardW = cw - 56;
    const cardH = 220;
    const cardX = 28;
    const cardY = Math.max(112, (PORTRAIT_VIEW.playH - cardH) * 0.5);

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = isWin ? "#facc15" : "#ef4444";
    ctx.lineWidth = 2.5;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    ctx.textAlign = "center";
    ctx.fillStyle = isWin ? "#facc15" : "#f87171";
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.fillText(isWin ? "STAGE CLEAR! 通關" : "GAME OVER 任務失敗", cw * 0.5, cardY + 38);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = 'bold 15px "Courier New", monospace';
    const subText = isWin
      ? `FINAL SCORE: ${Math.floor(game.score || 0)}`
      : (game.deathReason === "TIME_UP" ? "TIME UP! 限時已過" : `SCORE: ${Math.floor(game.score || 0)}  |  RM: ${game.transitions}`);
    ctx.fillText(subText, cw * 0.5, cardY + 76);

    const btnW = (cardW - 36) * 0.5;
    addPill(
      cardX + 12, cardY + 112, btnW, 42,
      "RETRY 重玩 [R]",
      "#16a34a", "#bbf7d0", "#ffffff",
      () => startNewRun()
    );
    addPill(
      cardX + 24 + btnW, cardY + 112, btnW, 42,
      "RANKING 排行 [L]",
      "#1d4ed8", "#bfdbfe", "#ffffff",
      () => openGlobalScoreboardBrowser()
    );
    addPill(
      cardX + 12, cardY + 164, cardW - 24, 38,
      "CHARACTER SELECT 選擇角色",
      "#334155", "#94a3b8", "#f8fafc",
      () => returnToCharSelect()
    );
  }

  ctx.restore();
}

/**
 * Draws the ruled notebook deck below the gameplay floor in portrait mode so mobile
 * touch buttons sit in a dedicated strip without covering the stage.
 */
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

/**
 * Returns true when the per-room countdown should actively tick down
 * (active in START and RANDOM rooms; excluded in BOSS and TREASURE rooms).
 */
function isRoomTimerActive() {
  return game.state === "PLAY" && game.roomType !== "BOSS" && game.roomType !== "TREASURE";
}

/**
 * Resets the per-room countdown to 100 seconds and clears any prior timeout flag.
 */
function resetRoomTimer() {
  game.roomTimer = ROOM_TIME_LIMIT;
  game.deathReason = null;
}

/**
 * Ticks down the per-room countdown during active gameplay, plays warning beeps
 * in the final 10 seconds, and triggers Game Over if the timer reaches 0.
 */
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

function loadScreenObject(scr) {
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

  if (typeof isSnowStageActive === "function" && isSnowStageActive(scr) && typeof SNOW_SYSTEM !== "undefined") {
    if (!Array.isArray(SNOW_SYSTEM.layer1) || SNOW_SYSTEM.layer1.length === 0) {
      SNOW_SYSTEM.init(game.worldW, game.worldH);
    }
  }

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

  if (id === "002") {
    stageManager.data.stageName = "SNOW PEAK 雪山攀登";
    stageManager.data.bgm = "music/music002.mp3";
  } else {
    stageManager.data.stageName = "INK RUINS 遺跡洞窟";
    stageManager.data.bgm = "music/music001.mp3";
  }

  const targetSrc = typeof resolveStageBgmPath === "function"
    ? resolveStageBgmPath(stageManager.stageFolder, stageManager.data.bgm)
    : `./Stages/${id}/music/music${id}.mp3`;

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
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, 4);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.font = 'bold 12px "Courier New", monospace';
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
  const stageId = String(game.stageId || "001").padStart(3, "0");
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

  if (stageId === "002" && typeof generateStage002Start === "function") {
    if (typeof SNOW_SYSTEM !== "undefined") SNOW_SYSTEM.init(W, H);
    loadScreenObject(generateStage002Start(game.runSeed));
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
  const stageId = String(game.stageId || "001").padStart(3, "0");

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
    if (stageId === "002" && typeof generateStage002Vault === "function") {
      loadScreenObject(generateStage002Vault());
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
    if (stageId === "002" && typeof generateStage002Boss === "function") {
      loadScreenObject(generateStage002Boss(game.transitions));
    } else {
      loadScreenObject(generateBossScreen(game.transitions));
    }
  } else {
    if (stageId === "002" && typeof generateStage002Floor === "function") {
      loadScreenObject(generateStage002Floor(game.runSeed, game.transitions));
    } else {
      loadScreenObject(generateProceduralScreen(game.runSeed, game.transitions));
    }
  }
}

function returnToCharSelect() {
  game.state = "SELECT";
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

  if (e.code === "KeyB" && game.state === "PLAY" && game.roomType === "RANDOM" && game.transitions >= 10) {
    game.bossArmed = !game.bossArmed;
    SFX.beep(game.bossArmed ? 560 : 320, 0.12, "square", 0.08);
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
  stepProjectilesAndPickups(game.activeScreen);
  stepEnemies(game.activeScreen);
  stepParticles();
  if (typeof updateCamera === "function") updateCamera();
  updatePortraitAwareCamera(DT);
}

function renderFrame() {
  syncViewportMode();

  if (game.state === "BOOK_SELECT") {
    if (PORTRAIT_VIEW.isPortrait) {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, PORTRAIT_VIEW.canvasW, PORTRAIT_VIEW.canvasH);
      ctx.save();
      ctx.translate(PORTRAIT_VIEW.menuOffsetX, PORTRAIT_VIEW.menuOffsetY);
      ctx.scale(PORTRAIT_VIEW.menuScale, PORTRAIT_VIEW.menuScale);
      drawBookSelectScreen();
      drawScoreboardShortcutButton(setup.uiBoxes, W - 128, 12, 110, 26);
      ctx.restore();
    } else {
      drawBookSelectScreen();
      drawScoreboardShortcutButton(setup.uiBoxes, W - 128, 12, 110, 26);
    }
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  if (game.state === "SELECT") {
    if (PORTRAIT_VIEW.isPortrait) {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, PORTRAIT_VIEW.canvasW, PORTRAIT_VIEW.canvasH);
      ctx.save();
      ctx.translate(PORTRAIT_VIEW.menuOffsetX, PORTRAIT_VIEW.menuOffsetY);
      ctx.scale(PORTRAIT_VIEW.menuScale, PORTRAIT_VIEW.menuScale);
      drawSelectScreen();
      if (typeof setup !== "undefined" && setup.showIntroScreen === false) {
        drawScoreboardShortcutButton(setup.uiBoxes, W - 128, 12, 110, 26);
      }
      ctx.restore();
    } else {
      drawSelectScreen();
      if (typeof setup !== "undefined" && setup.showIntroScreen === false) {
        drawScoreboardShortcutButton(setup.uiBoxes, W - 128, 12, 110, 26);
      }
    }
    if (typeof drawTouchDebugRipples === "function") drawTouchDebugRipples();
    return;
  }

  const scr = game.activeScreen;
  if (!scr) return;

  const { totalZoom } = getEffectiveCameraMetrics();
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

  if (snowStage && typeof renderStage002WorldBack === "function") {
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
    drawHUD();
    if (game.state === "VICTORY" || game.state === "GAMEOVER") {
      drawScoreboardShortcutButton(game.hudButtons, W - 128, 44, 110, 26);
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

requestAnimationFrame(loop);
