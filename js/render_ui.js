// js/render_ui.js //
"use strict";

const UI_I18N = {
  traits: {
    blind:      { ja: "視覚障害", jaAnchor: "視", jaDesc: "視界制限" },
    deaf:       { ja: "聴覚障害", jaAnchor: "聰", jaDesc: "反応遅延" },
    tremor:     { ja: "振戦",     jaAnchor: "震", jaDesc: "照準揺れ" },
    asthma:     { ja: "喘息",     jaAnchor: "喘", jaDesc: "息切れ硬直" },
    prosthesis: { ja: "義足",     jaAnchor: "義", jaDesc: "移動変化" }
  },
  difficulty: {
    NORMAL:   "NORMAL 普通 ノーマル",
    HARD:     "HARD 困難 ハード",
    ULTIMATE: "ULTIMATE 極限 アルティメット"
  }
};

let _canvasFilterSupported = null;
let _iosBlurCanvasA = null;
let _iosBlurCtxA = null;
let _iosBlurCanvasB = null;
let _iosBlurCtxB = null;
let _howToPlayLangTab = "EN";

/**
 * Returns live logical canvas dimensions and portrait state so UI layouts never
 * rely on stale desktop-only constants.
 */
function getUiViewport() {
  const cw = (typeof canvas !== "undefined" && canvas && canvas.width) ? canvas.width : (typeof W !== "undefined" ? W : 984);
  const ch = (typeof canvas !== "undefined" && canvas && canvas.height) ? canvas.height : (typeof H !== "undefined" ? H : 621);
  const isPortrait = cw < 760 || (typeof window !== "undefined" && typeof window.isPortraitViewport === "function" && window.isPortraitViewport());
  return { cw, ch, halfW: cw * 0.5, isPortrait };
}

/**
 * Returns a safe fallback screen descriptor for menu backdrops (`BOOK_SELECT`,
 * `HOW_TO_PLAY`, `SELECT`) even if `STAGE_001_DEFAULT` has not been loaded yet.
 */
function getMenuBackdropScreen() {
  if (
    typeof STAGE_001_DEFAULT !== "undefined" &&
    STAGE_001_DEFAULT &&
    Array.isArray(STAGE_001_DEFAULT.screens) &&
    STAGE_001_DEFAULT.screens[0]
  ) {
    return STAGE_001_DEFAULT.screens[0];
  }
  return { stageId: "001", pageLeft: 1, pageRight: 2, solids: [], oneWay: [], ladders: [] };
}

/**
 * Tests and caches whether `testCtx` supports CSS `ctx.filter` blur effects
 * (disabled on iOS WebKit where hardware-backed canvases ignore `ctx.filter` during `drawImage`).
 */
function supportsCanvasFilter(testCtx) {
  if (_canvasFilterSupported !== null) return _canvasFilterSupported;
  const isIOSWebKit = typeof navigator !== "undefined" && (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
  if (isIOSWebKit || !testCtx || typeof testCtx.filter !== "string") {
    _canvasFilterSupported = false;
    return false;
  }
  const prev = testCtx.filter;
  testCtx.filter = "blur(1px)";
  _canvasFilterSupported = testCtx.filter !== "none" && testCtx.filter !== "";
  testCtx.filter = prev || "none";
  return _canvasFilterSupported;
}

/**
 * Renders a blurred, darkened copy of the main game canvas onto `blurCanvas` at 1:1 backing
 * pixel dimensions (`cw` x `ch`), using a 2-stage pyramid + 9-tap Gaussian-like pass on iOS Safari.
 */
function drawBlurredBlindBackdrop(cw, ch) {
  if (blurCanvas.width !== cw || blurCanvas.height !== ch) {
    blurCanvas.width = cw;
    blurCanvas.height = ch;
  }

  blurCtx.save();
  blurCtx.setTransform(1, 0, 0, 1, 0, 0);
  blurCtx.clearRect(0, 0, cw, ch);

  if (supportsCanvasFilter(blurCtx)) {
    blurCtx.filter = "blur(5.5px) brightness(0.44)";
    blurCtx.drawImage(canvas, 0, 0, cw, ch, 0, 0, cw, ch);
    blurCtx.filter = "none";
    blurCtx.restore();
    return;
  }

  // iPhone Safari: 2-stage bilinear pyramid (1/3 -> 1/6) + 9-tap jittered blend for smooth Gaussian blur
  const w1 = Math.max(32, Math.round(cw / 3));
  const h1 = Math.max(32, Math.round(ch / 3));
  const w2 = Math.max(16, Math.round(cw / 6));
  const h2 = Math.max(16, Math.round(ch / 6));

  if (!_iosBlurCanvasA) {
    _iosBlurCanvasA = document.createElement("canvas");
    _iosBlurCtxA = _iosBlurCanvasA.getContext("2d");
    _iosBlurCanvasB = document.createElement("canvas");
    _iosBlurCtxB = _iosBlurCanvasB.getContext("2d");
  }
  if (_iosBlurCanvasA.width !== w1 || _iosBlurCanvasA.height !== h1) {
    _iosBlurCanvasA.width = w1;
    _iosBlurCanvasA.height = h1;
  }
  if (_iosBlurCanvasB.width !== w2 || _iosBlurCanvasB.height !== h2) {
    _iosBlurCanvasB.width = w2;
    _iosBlurCanvasB.height = h2;
  }

  _iosBlurCtxA.imageSmoothingEnabled = true;
  _iosBlurCtxA.imageSmoothingQuality = "high";
  _iosBlurCtxA.clearRect(0, 0, w1, h1);
  _iosBlurCtxA.drawImage(canvas, 0, 0, cw, ch, 0, 0, w1, h1);

  _iosBlurCtxB.imageSmoothingEnabled = true;
  _iosBlurCtxB.imageSmoothingQuality = "high";
  _iosBlurCtxB.clearRect(0, 0, w2, h2);
  _iosBlurCtxB.drawImage(_iosBlurCanvasA, 0, 0, w1, h1, 0, 0, w2, h2);

  blurCtx.imageSmoothingEnabled = true;
  blurCtx.imageSmoothingQuality = "high";
  blurCtx.globalAlpha = 1.0;
  blurCtx.drawImage(_iosBlurCanvasB, 0, 0, w2, h2, 0, 0, cw, ch);

  const taps = [
    [-4,  0, 0.22], [ 4,  0, 0.22], [ 0, -4, 0.22], [ 0,  4, 0.22],
    [-3, -3, 0.16], [ 3, -3, 0.16], [-3,  3, 0.16], [ 3,  3, 0.16]
  ];
  for (const [ox, oy, alpha] of taps) {
    blurCtx.globalAlpha = alpha;
    blurCtx.drawImage(_iosBlurCanvasB, 0, 0, w2, h2, ox, oy, cw, ch);
  }

  blurCtx.globalAlpha = 1.0;
  blurCtx.fillStyle = "rgba(8, 12, 24, 0.56)";
  blurCtx.fillRect(0, 0, cw, ch);
  blurCtx.restore();
}

/**
 * Applies the `blind` trait sight-radius vignette centered on the hunter's exact
 * screen-space coordinates (matching both desktop and portrait camera panning)
 * while keeping the top HUD bar crisp.
 */
function drawBlindSightMask() {
  if (typeof hero === "undefined" || !hero || !hero.traits?.blind || game.state === "VICTORY_WALK") return;
  if (typeof blurCanvas === "undefined" || !blurCanvas || typeof blurCtx === "undefined" || !blurCtx) return;

  const { cw, ch, isPortrait } = getUiViewport();
  if (cw <= 0 || ch <= 0) return;

  const camX = (typeof GAME_CAMERA !== "undefined" && Number.isFinite(GAME_CAMERA.x))
    ? Math.round(GAME_CAMERA.x)
    : (game.camX || 0);
  const camY = (typeof GAME_CAMERA !== "undefined" && Number.isFinite(GAME_CAMERA.y))
    ? Math.round(GAME_CAMERA.y)
    : (game.camY || 0);

  let sx = hero.x + (hero.w || 36) * 0.5 - camX;
  let sy = hero.y + (hero.h || 54) * 0.45 - camY;
  let scale = 1;

  const hs = typeof window !== "undefined" ? window._ubLastHeroScreen : null;
  if (hs && Number.isFinite(hs.x) && Number.isFinite(hs.y)) {
    sx = hs.x;
    sy = hs.y;
    if (Number.isFinite(hs.scale) && hs.scale > 0) scale = hs.scale;
  }

  const baseRadius = hero.stats?.sightRadius ?? 225;
  const sightRadius = Math.max(48, baseRadius * scale);

  drawBlurredBlindBackdrop(cw, ch);

  blurCtx.save();
  blurCtx.setTransform(1, 0, 0, 1, 0, 0);
  blurCtx.globalCompositeOperation = "destination-out";
  const holeGrad = blurCtx.createRadialGradient(sx, sy, sightRadius * 0.65, sx, sy, sightRadius);
  holeGrad.addColorStop(0, "rgba(0, 0, 0, 1)");
  holeGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  blurCtx.fillStyle = holeGrad;
  blurCtx.beginPath();
  blurCtx.arc(sx, sy, sightRadius, 0, Math.PI * 2);
  blurCtx.fill();
  blurCtx.restore();

  const hudTopH = isPortrait ? 58 : 26;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.rect(0, hudTopH, cw, Math.max(0, ch - hudTopH));
  ctx.clip();
  ctx.drawImage(blurCanvas, 0, 0, cw, ch, 0, 0, cw, ch);
  ctx.restore();
}

/**
 * Draws the 100s per-room countdown badge below the top-left header bar
 * whenever `isRoomTimerActive()` is true (excluded on BOSS and TREASURE rooms).
 */
function drawRoomTimerHUD() {
  const active = typeof isRoomTimerActive === "function"
    ? isRoomTimerActive()
    : (game.state === "PLAY" && game.roomType !== "BOSS" && game.roomType !== "TREASURE");
  if (!active) return;

  const { isPortrait } = getUiViewport();
  const limit = typeof ROOM_TIME_LIMIT === "number" ? ROOM_TIME_LIMIT : 100;
  const secLeft = Math.max(0, Number.isFinite(game.roomTimer) ? game.roomTimer : limit);
  const isCritical = secLeft <= 10;
  const isWarning = !isCritical && secLeft <= 25;
  const pulse = isCritical ? (0.65 + 0.35 * Math.sin(game.elapsedTime * 14)) : 1.0;

  const bx = isPortrait ? 12 : 24;
  const by = isPortrait ? 66 : 56;
  const bw = isPortrait ? 216 : 186;
  const bh = isPortrait ? 32 : 24;

  ctx.save();
  ctx.fillStyle = isCritical
    ? `rgba(127, 29, 29, ${0.88 * pulse})`
    : "rgba(15, 23, 42, 0.88)";
  ctx.fillRect(bx, by, bw, bh);

  ctx.strokeStyle = isCritical ? "#ef4444" : (isWarning ? "#facc15" : "#38bdf8");
  ctx.lineWidth = isCritical ? 2 : 1.5;
  ctx.strokeRect(bx, by, bw, bh);

  ctx.fillStyle = isCritical ? "#fca5a5" : (isWarning ? "#fde047" : "#e0f2fe");
  ctx.font = isPortrait ? "bold 15.5px monospace" : "bold 11.5px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`TIME 時限: ${secLeft.toFixed(1)}s`, bx + 10, by + (isPortrait ? 21 : 16));
  ctx.restore();
}

/**
 * Renders the top gameplay HUD bar (identity, HP bar, gun ammo/reload, bones, Cannon Hat ammo,
 * room depth, ATK multiplier, score, and `[ESC]`/`[M]` buttons), per-room countdown timer,
 * active Boss health bar, floor-10+ `[B]` Face Boss toggle button, and `GAMEOVER`/`VICTORY` overlays.
 */
function drawHUD() {
  game.hudButtons.length = 0;

  const { cw: hudW, ch: hudH, halfW, isPortrait } = getUiViewport();
  const atkMult = getCompoundAttackMultiplier(game.transitions);
  const stageBadge = game.roomType === "BOSS"
    ? "BOSS首領"
    : (game.roomType === "TREASURE" ? "VAULT寶庫" : `RM層:${game.transitions}`);

  if (isPortrait) {
    // Portrait 2-row top HUD bar (58px tall, enlarged legible mobile typography)
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fillRect(0, 0, hudW, 58);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.32)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 58);
    ctx.lineTo(hudW, 58);
    ctx.stroke();

    // Row 1: Identity, HP bar, Score, [ESC] & [M] touch controls
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${hero.identity.zhName} (${hero.identity.anchors})`, 10, 21);

    ctx.fillStyle = "#ef4444";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("HP:", 154, 21);
    const maxHp = Math.max(1, hero.maxHp || 100);
    const hpRatio = Math.max(0, Math.min(1, hero.hp / maxHp));
    ctx.fillStyle = "#334155";
    ctx.fillRect(184, 9, 66, 14);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(184, 9, Math.round(66 * hpRatio), 14);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 15px monospace";
    ctx.fillText(`${game.score.toString().padStart(6, "0")}`, 260, 21);

    ctx.font = "bold 13.5px sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.textAlign = "right";
    ctx.fillText("[M]音", hudW - 10, 21);
    game.hudButtons.push({
      x: hudW - 64, y: 0, w: 64, h: 29,
      onClick: () => { if (typeof SFX.toggleMute === "function") SFX.toggleMute(); }
    });

    ctx.fillText("[ESC]選角", hudW - 72, 21);
    game.hudButtons.push({
      x: hudW - 158, y: 0, w: 86, h: 29,
      onClick: () => returnToCharSelect()
    });

    // Row 2: Weapon / Ammo / Floor / ATK
    ctx.textAlign = "left";
    ctx.font = "bold 14px sans-serif";
    if (hero.gunReloadTimer > 0) {
      ctx.fillStyle = "#fb923c";
      ctx.fillText("GUN:RLD", 10, 47);
    } else {
      ctx.fillStyle = "#38bdf8";
      const roundsLeft = hero.gunBurstRemaining > 0 ? hero.gunBurstRemaining : GUN_BURST_COUNT;
      ctx.fillText(`GUN:${roundsLeft}/${GUN_BURST_COUNT}`, 10, 47);
    }

    ctx.fillStyle = "#fef08a";
    ctx.fillText(`BN:${hero.bones}`, 110, 47);

    if (!hero.hasMissileHat) {
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("HAT:--", 178, 47);
    } else if (hero.hatAmmo > 0) {
      ctx.fillStyle = "#facc15";
      ctx.fillText(`HAT:${hero.hatAmmo}/${CANNON_ROUNDS_PER_ROOM}`, 178, 47);
    } else {
      ctx.fillStyle = "#fb923c";
      ctx.fillText(`HAT:0/${CANNON_ROUNDS_PER_ROOM}`, 178, 47);
    }

    ctx.fillStyle = "#38bdf8";
    ctx.fillText(stageBadge, 276, 47);

    ctx.fillStyle = atkMult >= 1.5 ? "#f87171" : "#fbbf24";
    ctx.fillText(`ATK:x${atkMult.toFixed(2)}`, 382, 47);
  } else {
    // Standard landscape 984px single-row HUD bar
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(0, 0, hudW, 26);

    ctx.fillStyle = "#facc15";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(`${hero.identity.zhName} ${hero.identity.enName} (${hero.identity.anchors})`, 8, 17);

    ctx.font = "bold 11.5px sans-serif";
    ctx.fillStyle = "#ef4444";
    ctx.fillText(`HP命:`, 220, 17);
    ctx.fillStyle = "#334155";
    ctx.fillRect(256, 7, 58, 12);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(256, 7, Math.max(0, hero.hp * 0.58), 12);

    if (hero.gunReloadTimer > 0) {
      ctx.fillStyle = "#fb923c";
      ctx.fillText(`GUN銃:RLD裝填`, 322, 17);
    } else {
      ctx.fillStyle = "#38bdf8";
      const roundsLeft = hero.gunBurstRemaining > 0 ? hero.gunBurstRemaining : GUN_BURST_COUNT;
      ctx.fillText(`GUN銃:${roundsLeft}/${GUN_BURST_COUNT}`, 322, 17);
    }

    ctx.fillStyle = "#fef08a";
    ctx.fillText(`BN骨:${hero.bones}`, 414, 17);

    if (!hero.hasMissileHat) {
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`HAT帽:--`, 472, 17);
    } else if (hero.hatAmmo > 0) {
      ctx.fillStyle = "#facc15";
      ctx.fillText(`HAT帽:${hero.hatAmmo}/${CANNON_ROUNDS_PER_ROOM}`, 472, 17);
    } else {
      ctx.fillStyle = "#fb923c";
      ctx.fillText(`HAT帽:0/${CANNON_ROUNDS_PER_ROOM}`, 472, 17);
    }

    ctx.fillStyle = "#38bdf8";
    ctx.fillText(stageBadge, 548, 17);

    ctx.fillStyle = atkMult >= 1.5 ? "#f87171" : "#fbbf24";
    ctx.fillText(`ATK攻:x${atkMult.toFixed(2)}`, 624, 17);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px monospace";
    ctx.fillText(`${game.score.toString().padStart(6, "0")}`, 714, 17);

    ctx.font = "bold 11px sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(`[ESC]選角/選択`, 772, 17);
    game.hudButtons.push({ x: 768, y: 0, w: 94, h: 26, onClick: () => returnToCharSelect() });

    ctx.fillText(`[M]BGM音`, 872, 17);
    game.hudButtons.push({ x: 868, y: 0, w: 72, h: 26, onClick: () => { if (typeof SFX.toggleMute === "function") SFX.toggleMute(); } });
  }

  drawRoomTimerHUD();

  if (game.roomType === "BOSS" && game.activeScreen) {
    const boss = (game.activeScreen.enemies || []).find(e => e.isBoss && e.alive);
    if (boss) {
      const bw = Math.min(460, hudW - 24);
      const bx = Math.round(halfW - bw * 0.5);
      const by = isPortrait ? 66 : 34;
      const boxH = isPortrait ? 36 : 26;
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.fillRect(bx - 6, by - 4, bw + 12, boxH);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 6, by - 4, bw + 12, boxH);

      const barY = isPortrait ? (by + 16) : (by + 10);
      const barH = isPortrait ? 10 : 8;
      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(bx, barY, bw, barH);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(bx, barY, bw * Math.max(0, boss.hp / Math.max(1, boss.maxHp)), barH);

      ctx.fillStyle = "#facc15";
      ctx.font = isPortrait ? "bold 13.5px sans-serif" : "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        isPortrait
          ? `BOSS 首領: ${boss.name} (${boss.hp}/${boss.maxHp})`
          : `BOSS 首領 ボス: ${boss.name}  (${boss.hp}/${boss.maxHp} HP | +${boss.scoreValue} PTS/分/点)`,
        halfW,
        by + (isPortrait ? 11 : 7)
      );
      ctx.textAlign = "left";
    }
  }

  if (game.state === "PLAY" && game.roomType === "RANDOM" && game.transitions >= 10) {
    const btnW = isPortrait ? (hudW - 24) : 356;
    const btnH = isPortrait ? 40 : 32;
    const btnX = isPortrait ? 12 : (hudW - btnW - 14);
    const btnY = isPortrait ? 106 : 34;

    ctx.fillStyle = game.bossArmed ? "rgba(22, 163, 74, 0.95)" : "rgba(185, 28, 28, 0.94)";
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.strokeRect(btnX, btnY, btnW, btnH);

    ctx.fillStyle = "#ffffff";
    ctx.font = isPortrait ? "bold 14.5px sans-serif" : "bold 11.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      game.bossArmed
        ? "[B] BOSS ARMED | 首領已鎖定 | ボス戦準備完了"
        : "[B] FACE BOSS | 挑戰首領 | ボスに挑む",
      btnX + btnW / 2,
      btnY + (isPortrait ? 25 : 20)
    );
    ctx.textAlign = "left";

    game.hudButtons.push({
      x: btnX, y: btnY, w: btnW, h: btnH,
      onClick: () => {
        game.bossArmed = !game.bossArmed;
        SFX.beep(game.bossArmed ? 560 : 320, 0.12, "square", 0.08);
      }
    });
  }

  if (game.state === "GAMEOVER" || game.state === "VICTORY") {
    const isTimeUp = game.state === "GAMEOVER" && game.deathReason === "TIME_UP";
    const diffLabel = UI_I18N.difficulty[setup.difficulty] || setup.difficulty;

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(0, 0, hudW, hudH);
    ctx.textAlign = "center";

    if (isPortrait) {
      const cy = hudH * 0.5;
      ctx.fillStyle = game.state === "VICTORY" ? "#facc15" : "#f87171";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(
        game.state === "VICTORY"
          ? "CONGRATZ! TREASURE CLAIMED!"
          : (isTimeUp ? "TIME'S UP! UNABLE TO ASCEND!" : "YOU FELL IN THE DEPTHS!"),
        halfW, cy - 176
      );

      ctx.font = "bold 25px sans-serif";
      ctx.fillText(
        game.state === "VICTORY"
          ? "恭喜成功尋獲秘寶！"
          : (isTimeUp ? "時間到！未能及時登頂！" : "勇者倒於深淵之中！"),
        halfW, cy - 138
      );

      ctx.font = "bold 19px sans-serif";
      ctx.fillText(
        game.state === "VICTORY"
          ? "おめでとう！お宝を獲得した！"
          : (isTimeUp ? "時間切れ！制限時間内に登れなかった…" : "ダンジョンの深淵に倒れた…"),
        halfW, cy - 102
      );

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(`${hero.identity.zhName} — ${hero.identity.enName} (${hero.identity.anchors})`, halfW, cy - 58);

      ctx.font = "bold 15.5px sans-serif";
      ctx.fillText(`[${diffLabel}]`, halfW, cy - 32);

      ctx.fillStyle = "#facc15";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(`FINAL SCORE 最終得分: ${game.score}`, halfW, cy + 12);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "15px sans-serif";
      ctx.fillText(`ROOMS 階層: ${game.transitions}  |  ATK 敵攻: x${atkMult.toFixed(2)}`, halfW, cy + 44);
      ctx.fillText(`SEED: ${game.runSeed}`, halfW, cy + 68);

      const btnW = hudW - 48;
      const btnH = 54;
      const btnX = 24;

      const retryY = cy + 94;
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(btnX, retryY, btnW, btnH);
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(btnX, retryY, btnW, btnH);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 17.5px sans-serif";
      ctx.fillText("[R] NEW RUN  重新開始  もう一度", halfW, retryY + 33);

      const charY = retryY + btnH + 16;
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(btnX, charY, btnW, btnH);
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(btnX, charY, btnW, btnH);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("[ESC] SELECT  更換角色  キャラ選択", halfW, charY + 33);

      ctx.textAlign = "left";
      game.hudButtons.push({ x: btnX, y: retryY, w: btnW, h: btnH, onClick: () => startNewRun() });
      game.hudButtons.push({ x: btnX, y: charY, w: btnW, h: btnH, onClick: () => returnToCharSelect() });
    } else {
      ctx.fillStyle = game.state === "VICTORY" ? "#facc15" : "#f87171";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(
        game.state === "VICTORY"
          ? "CONGRATZ! TREASURE CLAIMED!  |  恭喜成功尋獲秘寶！"
          : (isTimeUp
              ? "TIME'S UP! UNABLE TO ASCEND!  |  時間到！未能及時登頂！"
              : "YOU FELL IN THE DEPTHS!  |  勇者倒於深淵之中！"),
        halfW, hudH / 2 - 84
      );

      ctx.font = "bold 22px sans-serif";
      ctx.fillText(
        game.state === "VICTORY"
          ? "おめでとう！お宝を獲得した！"
          : (isTimeUp ? "時間切れ！制限時間内に登れなかった…" : "ダンジョンの深淵に倒れた…"),
        halfW, hudH / 2 - 48
      );

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(`${hero.identity.zhName} — ${hero.identity.enName} (${hero.identity.anchors})  [${diffLabel}]`, halfW, hudH / 2 - 8);

      ctx.fillStyle = "#facc15";
      ctx.font = "bold 23px sans-serif";
      ctx.fillText(`FINAL SCORE  最終得分  最終スコア: ${game.score}`, halfW, hudH / 2 + 30);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "14px sans-serif";
      ctx.fillText(`ROOMS 關卡 階層: ${game.transitions}   |   ENEMY ATK 敵攻: x${atkMult.toFixed(2)}   |   SEED: ${game.runSeed}`, halfW, hudH / 2 + 64);

      const retryX = halfW - 330;
      const retryY = hudH / 2 + 88;
      const retryW = 310;
      const retryH = 42;
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(retryX, retryY, retryW, retryH);
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 2;
      ctx.strokeRect(retryX, retryY, retryW, retryH);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("[R] NEW RUN  重新開始  もう一度", retryX + retryW / 2, retryY + 26);

      const charX = halfW + 20;
      const charY = hudH / 2 + 88;
      const charW = 310;
      const charH = 42;
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(charX, charY, charW, charH);
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = 2;
      ctx.strokeRect(charX, charY, charW, charH);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("[ESC] SELECT  更換角色  キャラ選択", charX + charW / 2, charY + 26);
      ctx.textAlign = "left";

      game.hudButtons.push({ x: retryX, y: retryY, w: retryW, h: retryH, onClick: () => startNewRun() });
      game.hudButtons.push({ x: charX, y: charY, w: charW, h: charH, onClick: () => returnToCharSelect() });
    }
  }
}

/**
 * Draws a procedural Hong Kong exercise book cover (spine, borders, ruled label box, and titles)
 * at `(x, y, w, h)` when `book.cover` has no loaded image asset.
 * Supports `"brown"`, `"green"`, `"blue"`, and default `"pink"` themes via `book.cover.fallbackTheme`.
 */
function drawProceduralExerciseBookCover(book, x, y, w, h) {
  const themeKey = book.cover?.fallbackTheme || (book.id === "002" ? "brown" : "pink");
  const palettes = {
    brown: { bg: "#b08456", spine: "#5d4037", border: "#991b1b", text: "#7f1d1d", stripe: true },
    green: { bg: "#6ee7b7", spine: "#065f46", border: "#047857", text: "#064e3b", stripe: false },
    blue:  { bg: "#93c5fd", spine: "#1e3a8a", border: "#1d4ed8", text: "#1e3a8a", stripe: false },
    pink:  { bg: "#f48fb1", spine: "#ad1457", border: "#880e4f", text: "#880e4f", stripe: false }
  };
  const pal = palettes[themeKey] || palettes.pink;

  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = pal.spine;
  ctx.fillRect(x, y, Math.max(10, w * 0.08), h);

  if (pal.stripe) {
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(x + w * 0.08, y + h * 0.12, w * 0.92, Math.max(4, h * 0.025));
    ctx.fillRect(x + w * 0.08, y + h * 0.85, w * 0.92, Math.max(4, h * 0.025));
  } else {
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + w * 0.13, y + h * 0.07, w * 0.80, h * 0.86);
  }

  const boxX = x + w * 0.24;
  const boxY = y + h * 0.22;
  const boxW = w * 0.60;
  const boxH = h * 0.54;
  ctx.fillStyle = "#fffdf9";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.beginPath();
  for (let i = 1; i <= 3; i++) {
    const ly = boxY + (boxH * i) / 4;
    ctx.moveTo(boxX + 6, ly);
    ctx.lineTo(boxX + boxW - 6, ly);
  }
  ctx.stroke();

  ctx.fillStyle = pal.text;
  ctx.font = `bold ${Math.max(13, Math.round(w * 0.095))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(book.bookNo, boxX + boxW * 0.5, boxY + boxH * 0.20);
  ctx.fillText(book.titleZh, boxX + boxW * 0.5, boxY + boxH * 0.45);
  ctx.font = `bold ${Math.max(11, Math.round(w * 0.072))}px sans-serif`;
  ctx.fillText(book.titleEn, boxX + boxW * 0.5, boxY + boxH * 0.68);
  ctx.fillText("作業簿", boxX + boxW * 0.5, boxY + boxH * 0.91);
  ctx.restore();
}

/**
 * Renders the Exercise Book carousel screen (`BOOK_SELECT`) where players slide between books
 * and confirm which book's stage ruleset to open.
 */
function drawBookSelectScreen() {
  setup.uiBoxes.length = 0;
  drawActiveScreenBackground(getMenuBackdropScreen());

  const { cw, ch, halfW, isPortrait } = getUiViewport();
  const pad = isPortrait ? 14 : 28;
  const padY = isPortrait ? 14 : 16;

  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fillRect(pad, padY, cw - pad * 2, ch - padY * 2);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(pad, padY, cw - pad * 2, ch - padY * 2);

  ctx.textAlign = "center";
  ctx.fillStyle = "#facc15";

  if (isPortrait) {
    ctx.font = "bold 22px sans-serif";
    const line1 = "SELECT EXERCISE BOOK";
    ctx.fillText(line1, halfW, 48);
    if (typeof drawGameBadge === "function") {
      const halfTitleW = ctx.measureText(line1).width * 0.5;
      drawGameBadge(halfW - halfTitleW - 24, 42, 36, 0.95);
      drawGameBadge(halfW + halfTitleW + 24, 42, 36, 0.95);
    }

    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 19px sans-serif";
    ctx.fillText("選擇作業簿  |  練習帳を選択", halfW, 76);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "14.5px sans-serif";
    ctx.fillText("◀ / ▶ 切換作業簿  •  點擊封面開啟", halfW, 102);
  } else {
    ctx.font = "bold 22px sans-serif";
    const headerTitle = "SELECT EXERCISE BOOK  |  選擇作業簿  |  練習帳を選択";
    ctx.fillText(headerTitle, halfW, 50);

    if (typeof drawGameBadge === "function") {
      const halfTitleW = ctx.measureText(headerTitle).width * 0.5;
      drawGameBadge(halfW - halfTitleW - 30, 46, 40, 0.95);
    }

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px sans-serif";
    ctx.fillText("◀ / ▶ or A / D: Slide Books 切換作業簿   •   Click Cover or [ENTER]: Open Book 開啟作業簿", halfW, 74);
  }

  const books = (typeof STAGE_BOOKS !== "undefined" && STAGE_BOOKS.length > 0) ? STAGE_BOOKS : [];
  const total = books.length;
  if (total === 0) return;

  const activeIdx = ((game.bookRingIndex % total) + total) % total;
  const slideShiftPx = (game.bookRingOffset || 0) * (isPortrait ? 190 : 290);
  const slots = isPortrait
    ? [
        { rel: -1, scale: 0.62, xOffset: -195, alpha: 0.55 },
        { rel:  1, scale: 0.62, xOffset:  195, alpha: 0.55 },
        { rel:  0, scale: 1.00, xOffset:    0, alpha: 1.00 }
      ]
    : [
        { rel: -1, scale: 0.68, xOffset: -305, alpha: 0.62 },
        { rel:  1, scale: 0.68, xOffset:  305, alpha: 0.62 },
        { rel:  0, scale: 1.00, xOffset:    0, alpha: 1.00 }
      ];

  const baseBookW = isPortrait ? 248 : 216;
  const baseBookH = isPortrait ? Math.min(340, Math.max(264, Math.round(ch * 0.34))) : 292;
  const centerY = isPortrait ? Math.round(132 + baseBookH * 0.52) : 278;

  for (const slot of slots) {
    const idx = (activeIdx + slot.rel + total) % total;
    const book = books[idx];
    const isCenter = slot.rel === 0;

    const bw = Math.round(baseBookW * slot.scale);
    const bh = Math.round(baseBookH * slot.scale);
    const cx = Math.round(halfW + slot.xOffset + slideShiftPx * (isCenter ? 1.0 : 0.72));
    const bx = Math.round(cx - bw * 0.5);
    const by = Math.round(centerY - bh * 0.5);

    ctx.save();
    ctx.globalAlpha = slot.alpha;
    ctx.fillStyle = "rgba(2, 6, 23, 0.65)";
    ctx.fillRect(bx + 8, by + 10, bw, bh);

    const coverEntry = book.cover;
    const coverSrc = coverEntry && coverEntry.loaded ? (coverEntry.canvas || coverEntry.img) : null;
    if (coverSrc) {
      const sw = coverSrc.naturalWidth || coverSrc.width || bw;
      const sh = coverSrc.naturalHeight || coverSrc.height || bh;
      const aspect = sw / Math.max(1, sh);
      let drawW = bw;
      let drawH = bh;
      if (aspect > bw / bh) drawH = Math.round(bw / aspect);
      else drawW = Math.round(bh * aspect);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(coverSrc, Math.round(cx - drawW * 0.5), Math.round(centerY - drawH * 0.5), drawW, drawH);
    } else {
      drawProceduralExerciseBookCover(book, bx, by, bw, bh);
    }

    ctx.strokeStyle = isCenter ? "#facc15" : "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = isCenter ? 3.5 : 1.5;
    ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.restore();

    if (!isCenter) {
      ctx.save();
      ctx.fillStyle = "#cbd5e1";
      ctx.font = isPortrait ? "bold 14px sans-serif" : "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${book.bookNo}: ${book.titleZh}`, cx, by + bh + 22);
      ctx.restore();

      setup.uiBoxes.push({ x: bx - 8, y: by - 8, w: bw + 16, h: bh + 36, onClick: () => shiftBookRing(slot.rel) });
    } else {
      const infoY = by + bh + (isPortrait ? 22 : 18);
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = book.themeColor || "#facc15";
      ctx.font = isPortrait ? "bold 16px monospace" : "bold 13px monospace";
      ctx.fillText(`★ ${book.bookNo} ★`, halfW, infoY + 8);

      if (isPortrait) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(book.titleEn, halfW, infoY + 36);

        ctx.fillStyle = "#fef08a";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText(`${book.titleZh}  |  ${book.titleJp}`, halfW, infoY + 64);

        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 15px sans-serif";
        ctx.fillText(book.subtitle, halfW, infoY + 90);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 21px sans-serif";
        ctx.fillText(`${book.titleEn}  |  ${book.titleZh}  |  ${book.titleJp}`, halfW, infoY + 34);

        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText(book.subtitle, halfW, infoY + 56);
      }
      ctx.restore();

      setup.uiBoxes.push({ x: bx - 6, y: by - 6, w: bw + 12, h: bh + 12, onClick: () => confirmBookSelection(activeIdx) });

      const openW = isPortrait ? (cw - 48) : 460;
      const openH = isPortrait ? 56 : 46;
      const openX = Math.round(halfW - openW * 0.5);
      const openY = ch - (isPortrait ? 82 : 82);

      ctx.save();
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(openX, openY, openW, openH);
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(openX, openY, openW, openH);

      ctx.fillStyle = "#ffffff";
      ctx.font = isPortrait ? "bold 18px sans-serif" : "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        isPortrait
          ? `OPEN ${book.bookNo}  |  開啟作業簿  |  開く`
          : `OPEN ${book.bookNo}  |  開啟作業簿  |  ノートを開く   [ENTER]`,
        halfW,
        openY + (isPortrait ? 34 : 29)
      );
      ctx.restore();

      setup.uiBoxes.push({ x: openX, y: openY, w: openW, h: openH, onClick: () => confirmBookSelection(activeIdx) });
    }
  }

  const arrowW = isPortrait ? 56 : 54;
  const arrowH = isPortrait ? 94 : 88;
  const arrowY = Math.round(centerY - arrowH * 0.5);
  const arrowMargin = isPortrait ? 20 : 46;
  for (const ar of [{ x: arrowMargin, label: "◀", delta: -1 }, { x: cw - arrowMargin - arrowW, label: "▶", delta: 1 }]) {
    ctx.save();
    ctx.fillStyle = "rgba(30, 41, 59, 0.94)";
    ctx.fillRect(ar.x, arrowY, arrowW, arrowH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(ar.x, arrowY, arrowW, arrowH);
    ctx.fillStyle = "#facc15";
    ctx.font = isPortrait ? "bold 30px sans-serif" : "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ar.label, ar.x + arrowW * 0.5, arrowY + arrowH * 0.5);
    ctx.restore();

    setup.uiBoxes.push({ x: ar.x, y: arrowY, w: arrowW, h: arrowH, onClick: () => shiftBookRing(ar.delta) });
  }
  ctx.textAlign = "left";
}

/**
 * Draws word- and CJK-character-wrapped text lines starting at `(x, startY)` within `maxWidth`
 * and returns the next vertical cursor position `curY`.
 */
function drawWrappedGuideLines(lines, x, startY, maxWidth, lineHeight, font, color) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  let curY = startY;

  for (const rawLine of lines) {
    let line = "";
    for (let i = 0; i < rawLine.length; i++) {
      const ch = rawLine[i];
      const testLine = line + ch;
      if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
        const lastSpace = line.lastIndexOf(" ");
        if (lastSpace > 4 && /[A-Za-z0-9]/.test(ch)) {
          ctx.fillText(line.slice(0, lastSpace), x, curY);
          line = line.slice(lastSpace + 1) + ch;
        } else {
          ctx.fillText(line, x, curY);
          line = ch === " " ? "" : ch;
        }
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line.length > 0) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
  }
  ctx.restore();
  return curY;
}

/**
 * Renders the trilingual (English, Traditional Chinese, Japanese) How-To-Play guide
 * overlay (3 columns on desktop, single-column language-tabbed card on portrait)
 * and its return button.
 */
function drawHowToPlayScreen() {
  setup.uiBoxes.length = 0;
  drawActiveScreenBackground(getMenuBackdropScreen());

  const { cw, ch, halfW, isPortrait } = getUiViewport();
  const panelX = isPortrait ? 12 : 28;
  const panelY = isPortrait ? 12 : 16;
  const panelW = cw - panelX * 2;
  const panelH = ch - panelY * 2;

  ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
  ctx.fillRect(panelX, panelY, panelW, panelH);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(panelX, panelY, panelW, panelH);

  ctx.textAlign = "center";
  ctx.fillStyle = "#facc15";
  ctx.font = isPortrait ? "bold 20px sans-serif" : "bold 20px sans-serif";
  ctx.fillText("HOW TO PLAY  |  玩法說明  |  遊び方", halfW, panelY + (isPortrait ? 32 : 30));

  const columns = [
    {
      id: "EN",
      lang: "ENGLISH",
      accent: "#38bdf8",
      goalTitle: "OBJECTIVE",
      goalLines: ["Survive infinite floors across Exercise Books. After 10+ rooms, press [B] to face the Boss, then claim the Treasure Vault!"],
      ctrlTitle: "CONTROLS",
      ctrlLines: [
        "• A / D : Move Left / Right",
        "• W / S : Climb Ladder (S+SPACE: Drop)",
        "• SPACE : Jump",
        `• Mouse + L-Click : ${GUN_BURST_COUNT}-Burst Gun`,
        "• R-Click : Throw Bone (15% Enemy HP)",
        "• F : Super Cannon (2/Room, 200 AoE)",
        "• M : Mute BGM  |  ESC : Char Select"
      ],
      tipTitle: "TRAITS & BOOKS",
      tipLines: [
        "• Book 01: Ink Ruins (flat stone & ladders). Book 02: Snow Peak (slippery slopes & chasms).",
        "• Defeat Room 0's Hat Alien to loot the Super Cannon Hat! Eat Chicken (+50 HP, +2 Bones)."
      ]
    },
    {
      id: "ZH",
      lang: "繁體中文",
      accent: "#facc15",
      goalTitle: "遊戲目標",
      goalLines: ["挑戰不同作業簿的無盡關卡！通過 10 房後按 [B] 召喚首領 (BOSS)，擊敗首領即可進入寶庫奪取珍寶！"],
      ctrlTitle: "操作方式",
      ctrlLines: [
        "• A / D ：左右移動",
        "• W / S ：攀爬梯子 (S+空白鍵 下跳)",
        "• 空白鍵 ：跳躍",
        `• 滑鼠瞄準 + 左鍵 ：${GUN_BURST_COUNT}連發機槍`,
        "• 滑鼠右鍵 ：投擲骨頭 (扣敵15%HP)",
        "• F 鍵 ：頂帽大炮 (每房2發，200範圍傷)",
        "• M 鍵 ：靜音切換  |  ESC ：返回選角"
      ],
      tipTitle: "特質與作業簿",
      tipLines: [
        "• 第一冊《墨跡遺跡》為平地梯子；第二冊《雪山攀登》含斜坡、微滑雪地與無底深淵。",
        "• 擊敗起始房「頂帽外星人」可奪取頂帽大炮！吃烤雞回復 50 HP 並加 2 骨頭。"
      ]
    },
    {
      id: "JA",
      lang: "日本語",
      accent: "#4ade80",
      goalTitle: "ゲーム目的",
      goalLines: ["練習帳ごとの無限ダンジョンを突破しよう！10部屋クリア後に [B] でボス戦へ挑み、撃破して宝物庫の財宝を獲得！"],
      ctrlTitle: "操作方法",
      ctrlLines: [
        "• A / D ：左右移動",
        "• W / S ：はしご昇降 (S+SPACE 降下)",
        "• SPACE ：ジャンプ",
        `• マウス照準 + 左クリック ：${GUN_BURST_COUNT}連射銃`,
        "• 右クリック ：骨投げ (敵現在HPの15%傷)",
        "• F キー ：シルクハット大砲 (各部屋2発)",
        "• M キー ：消音切替  |  ESC ：キャラ選択"
      ],
      tipTitle: "特性と練習帳",
      tipLines: [
        "• 第1冊「インク遺跡」は平地とはしご、第2冊「雪山クライム」は坂道・滑りやすい雪・底なし谷が登場！",
        "• 最初の部屋のハット星人を倒すとシルクハット大砲を入手！チキンでHP50回復＆骨+2。"
      ]
    }
  ];

  const innerX = panelX + 12;
  const innerW = panelW - 24;

  if (isPortrait) {
    // Language Switcher Tabs + Enlarged Single-Column Card
    const tabY = panelY + 46;
    const tabH = 42;
    const tabGap = 8;
    const tabW = Math.floor((innerW - tabGap * 2) / 3);

    columns.forEach((col, idx) => {
      const tx = innerX + idx * (tabW + tabGap);
      const isSelected = _howToPlayLangTab === col.id;
      ctx.fillStyle = isSelected ? col.accent : "#1e293b";
      ctx.fillRect(tx, tabY, tabW, tabH);
      ctx.strokeStyle = isSelected ? "#ffffff" : col.accent;
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.strokeRect(tx, tabY, tabW, tabH);

      ctx.fillStyle = isSelected ? "#0f172a" : col.accent;
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(col.lang, tx + tabW * 0.5, tabY + 27);

      setup.uiBoxes.push({
        x: tx, y: tabY, w: tabW, h: tabH,
        onClick: () => {
          _howToPlayLangTab = col.id;
          SFX.beep(520, 0.06, "triangle", 0.06);
        }
      });
    });

    const activeCol = columns.find(c => c.id === _howToPlayLangTab) || columns[0];
    const cardY = tabY + tabH + 12;
    const backBtnH = 54;
    const cardH = panelH - (cardY - panelY) - backBtnH - 22;

    ctx.fillStyle = "rgba(30, 41, 59, 0.94)";
    ctx.fillRect(innerX, cardY, innerW, cardH);
    ctx.strokeStyle = activeCol.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(innerX, cardY, innerW, cardH);

    const padX = 14;
    const textMaxW = innerW - padX * 2;
    let yCursor = cardY + 28;

    ctx.textAlign = "left";
    ctx.fillStyle = activeCol.accent;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`▸ ${activeCol.goalTitle}`, innerX + padX, yCursor);
    yCursor = drawWrappedGuideLines(activeCol.goalLines, innerX + padX, yCursor + 24, textMaxW, 22, "16px sans-serif", "#f8fafc");

    yCursor += 14;
    ctx.fillStyle = activeCol.accent;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`▸ ${activeCol.ctrlTitle}`, innerX + padX, yCursor);
    yCursor = drawWrappedGuideLines(activeCol.ctrlLines, innerX + padX, yCursor + 24, textMaxW, 23, "16px sans-serif", "#e2e8f0");

    yCursor += 14;
    ctx.fillStyle = activeCol.accent;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(`▸ ${activeCol.tipTitle}`, innerX + padX, yCursor);
    drawWrappedGuideLines(activeCol.tipLines, innerX + padX, yCursor + 24, textMaxW, 22, "16px sans-serif", "#cbd5e1");

    const backBtnY = panelY + panelH - backBtnH - 12;
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(innerX, backBtnY, innerW, backBtnH);
    ctx.strokeStyle = "#86efac";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(innerX, backBtnY, innerW, backBtnH);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17.5px sans-serif";
    ctx.fillText("BACK TO SELECT  |  返回選角  |  戻る", halfW, backBtnY + 33);
    ctx.textAlign = "left";

    setup.uiBoxes.push({
      x: innerX, y: backBtnY, w: innerW, h: backBtnH,
      onClick: () => {
        setup.showHowToPlay = false;
        SFX.beep(420, 0.08, "square", 0.07);
      }
    });
  } else {
    const colGap = 12;
    const colW = Math.floor((innerW - colGap * 2) / 3);
    const colY = panelY + 46;
    const colH = panelH - 114;

    columns.forEach((col, idx) => {
      const cx = innerX + idx * (colW + colGap);
      ctx.fillStyle = "rgba(30, 41, 59, 0.92)";
      ctx.fillRect(cx, colY, colW, colH);
      ctx.strokeStyle = col.accent;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(cx, colY, colW, colH);

      ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
      ctx.fillRect(cx, colY, colW, 28);
      ctx.fillStyle = col.accent;
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(col.lang, cx + colW / 2, colY + 19);

      const padX = 10;
      const textMaxW = colW - padX * 2;
      let yCursor = colY + 46;

      ctx.textAlign = "left";
      ctx.fillStyle = col.accent;
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(`▸ ${col.goalTitle}`, cx + padX, yCursor);
      yCursor = drawWrappedGuideLines(col.goalLines, cx + padX, yCursor + 16, textMaxW, 15, "11.5px sans-serif", "#f8fafc");

      yCursor += 8;
      ctx.fillStyle = col.accent;
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(`▸ ${col.ctrlTitle}`, cx + padX, yCursor);
      yCursor = drawWrappedGuideLines(col.ctrlLines, cx + padX, yCursor + 16, textMaxW, 16, "11.5px sans-serif", "#e2e8f0");

      yCursor += 8;
      ctx.fillStyle = col.accent;
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(`▸ ${col.tipTitle}`, cx + padX, yCursor);
      drawWrappedGuideLines(col.tipLines, cx + padX, yCursor + 16, textMaxW, 15, "11.5px sans-serif", "#cbd5e1");
    });

    const backBtnX = panelX + 14;
    const backBtnY = panelY + panelH - 56;
    const backBtnW = panelW - 28;
    const backBtnH = 44;

    ctx.fillStyle = "#16a34a";
    ctx.fillRect(backBtnX, backBtnY, backBtnW, backBtnH);
    ctx.strokeStyle = "#86efac";
    ctx.lineWidth = 2;
    ctx.strokeRect(backBtnX, backBtnY, backBtnW, backBtnH);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText("BACK TO CHARACTER SELECT   |   返回角色選擇   |   キャラクター選択へ戻る   [ESC / CLICK]", halfW, backBtnY + 27);
    ctx.textAlign = "left";

    setup.uiBoxes.push({
      x: backBtnX, y: backBtnY, w: backBtnW, h: backBtnH,
      onClick: () => {
        setup.showHowToPlay = false;
        SFX.beep(420, 0.08, "square", 0.07);
      }
    });
  }
}

/**
 * Renders the Character & Difficulty Select screen (`SELECT`), including the active Exercise Book
 * button, difficulty selector (`NORMAL`/`HARD`/`ULTIMATE`), five physical-trait cards, live
 * layered hunter preview, and `START` / `HOW TO PLAY` buttons.
 */
function drawSelectScreen() {
  if (typeof drawIntroCrawlScreen === "function" && setup.showIntroScreen !== false) {
    drawIntroCrawlScreen();
    return;
  }

  if (setup.showHowToPlay) {
    drawHowToPlayScreen();
    return;
  }

  setup.uiBoxes.length = 0;
  drawActiveScreenBackground(getMenuBackdropScreen());

  const { cw, ch, halfW, isPortrait } = getUiViewport();
  const activeBook = (typeof STAGE_BOOKS !== "undefined" && STAGE_BOOKS.length > 0)
    ? (STAGE_BOOKS.find(b => b.id === game.stageId) || STAGE_BOOKS[0])
    : { bookNo: "BOOK 01", titleZh: "墨跡遺跡", themeColor: "#f472b6" };

  const needed = requiredTraitCount();
  const ready = setup.selected.length === needed;
  const preview = buildHunterIdentity(setup.selected);
  const remain = needed - setup.selected.length;
  const nowSec = performance.now() / 1000;
  const previewStats = computeHunterStats(setup.selected);
  const previewBob = Math.sin(nowSec * 3.2) * 1.5;

  if (isPortrait) {
    // Single-Column Portrait Layout (viewW = 540, viewH = 780..1180)
    const padX = 12;
    const padY = 10;
    const innerX = 20;
    const innerW = cw - innerX * 2; // 500px on 540w

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(padX, padY, cw - padX * 2, ch - padY * 2);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(padX, padY, cw - padX * 2, ch - padY * 2);

    // 1. Top Navigation Row: CHANGE BOOK + HOW TO PLAY [?]
    const topBtnY = 18;
    const topBtnH = 34;
    const howW = 196;
    const bookBtnW = innerW - howW - 8;

    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(innerX, topBtnY, bookBtnW, topBtnH);
    ctx.strokeStyle = activeBook.themeColor || "#facc15";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(innerX, topBtnY, bookBtnW, topBtnH);
    ctx.fillStyle = activeBook.themeColor || "#facc15";
    ctx.font = "bold 14.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`◀ 換冊: ${activeBook.bookNo} ${activeBook.titleZh}`, innerX + bookBtnW * 0.5, topBtnY + 22);
    ctx.restore();

    setup.uiBoxes.push({
      x: innerX, y: topBtnY, w: bookBtnW, h: topBtnH,
      onClick: () => {
        game.state = "BOOK_SELECT";
        game.bookRingOffset = 0;
        SFX.beep(480, 0.08, "triangle", 0.07);
      }
    });

    const howX = innerX + bookBtnW + 8;
    ctx.save();
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(howX, topBtnY, howW, topBtnH);
    ctx.strokeStyle = "#93c5fd";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(howX, topBtnY, howW, topBtnH);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HOW TO PLAY [?] 玩法", howX + howW * 0.5, topBtnY + 22);
    ctx.restore();

    setup.uiBoxes.push({
      x: howX, y: topBtnY, w: howW, h: topBtnH,
      onClick: () => {
        setup.showHowToPlay = true;
        SFX.beep(540, 0.08, "square", 0.07);
      }
    });

    // 2. Title Banner
    ctx.textAlign = "center";
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 20.5px sans-serif";
    const titleText = "UNBOUND SEEKERS  無界尋寶錄";
    ctx.fillText(titleText, halfW, 78);

    if (typeof drawGameBadge === "function") {
      const titleHalfW = ctx.measureText(titleText).width * 0.5;
      const miniBadgeSize = 32;
      const badgeOffsetX = titleHalfW + miniBadgeSize * 0.5 + 8;
      drawGameBadge(halfW - badgeOffsetX, 72, miniBadgeSize, 0.96);
      drawGameBadge(halfW + badgeOffsetX, 72, miniBadgeSize, 0.96);
    }

    // 3. Difficulty Selector Row
    const diffY = 96;
    const diffH = 44;
    const diffGap = 8;
    const diffW = Math.floor((innerW - diffGap * 2) / 3);
    const diffBtns = [
      { id: "NORMAL",   label: "NORMAL 普通 (1)",   x: innerX },
      { id: "HARD",     label: "HARD 困難 (3)",     x: innerX + diffW + diffGap },
      { id: "ULTIMATE", label: "ULTIMATE 極限 (5)", x: innerX + (diffW + diffGap) * 2 }
    ];

    for (const b of diffBtns) {
      const active = setup.difficulty === b.id;
      ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#c026d3" : "#eab308") : "#1e293b";
      ctx.fillRect(b.x, diffY, diffW, diffH);
      ctx.strokeStyle = active ? "#fef08a" : "#64748b";
      ctx.lineWidth = 2.2;
      ctx.strokeRect(b.x, diffY, diffW, diffH);

      ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#ffffff" : "#0f172a") : "#f8fafc";
      ctx.font = "bold 14.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(b.label, b.x + diffW * 0.5, diffY + 27);

      setup.uiBoxes.push({ x: b.x, y: diffY, w: diffW, h: diffH, onClick: () => setDifficulty(b.id) });
    }

    // 4. Compact Horizontal Hunter Preview Strip
    const prevX = innerX;
    const prevY = 148;
    const prevW = innerW;
    const prevH = 114;

    ctx.fillStyle = "#f5f1e6";
    ctx.fillRect(prevX, prevY, prevW, prevH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(prevX, prevY, prevW, prevH);

    ctx.strokeStyle = "rgba(130, 145, 165, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let ly = prevY + 34; ly < prevY + prevH - 6; ly += 20) {
      ctx.moveTo(prevX + 8, ly);
      ctx.lineTo(prevX + 152, ly);
    }
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(prevX, prevY, prevW, 24);
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HUNTER PREVIEW  角色預覽  プレビュー", prevX + prevW * 0.5, prevY + 16);

    const previewFloorY = prevY + 102;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(prevX + 16, previewFloorY, 128, 5);

    drawLayeredCharacter(prevX + 80, previewFloorY + previewBob, 2.2, previewStats.active, nowSec, {
      facing: 1,
      showPuff: previewStats.active.asthma,
      selectedOrder: previewStats.selectedOrder,
      showAimGun: true,
      localAimAngle: 0
    });

    const statBoxX = prevX + 158;
    const statBoxY = prevY + 30;
    const statBoxW = prevW - 166;
    const statBoxH = prevH - 36;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(statBoxX, statBoxY, statBoxW, statBoxH);

    ctx.textAlign = "center";
    ctx.fillStyle = ready ? "#facc15" : "#94a3b8";
    ctx.font = "bold 19px sans-serif";
    ctx.fillText(
      ready ? `${preview.zhName} (${preview.anchors})` : `${preview.zhName} / 探索者`,
      statBoxX + statBoxW * 0.5,
      statBoxY + 24
    );

    ctx.fillStyle = ready ? "#38bdf8" : "#94a3b8";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(
      ready ? `${preview.enName} [${preview.code}]` : `PICK 選 選択: ${remain} MORE`,
      statBoxX + statBoxW * 0.5,
      statBoxY + 46
    );

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 14.5px sans-serif";
    ctx.fillText(
      `SPD 速度:${Math.round(previewStats.walkSpeed)}   HP 生命:${previewStats.maxHp}`,
      statBoxX + statBoxW * 0.5,
      statBoxY + 68
    );

    // 5. Five Single-Column Physical Trait Cards (auto-sized to fill remaining height)
    const startBtnH = 54;
    const startBtnY = ch - padY - startBtnH - 8;
    const cardsTopY = prevY + prevH + 10;
    const availCardsH = Math.max(380, startBtnY - cardsTopY - 10);
    const gapY = availCardsH >= 480 ? 10 : 8;
    const cardH = Math.min(96, Math.floor((availCardsH - gapY * 4) / 5));

    TRAIT_ORDER.forEach((traitId, idx) => {
      const t = traitsConfig.traits[traitId];
      if (!t) return;
      const cy = cardsTopY + idx * (cardH + gapY);
      const isSelected = setup.selected.includes(traitId);
      const i18n = UI_I18N.traits[traitId] || { ja: "", jaAnchor: t.anchor, jaDesc: "" };

      ctx.fillStyle = isSelected ? "rgba(30, 58, 138, 0.95)" : "rgba(30, 41, 59, 0.92)";
      ctx.fillRect(innerX, cy, innerW, cardH);
      ctx.strokeStyle = isSelected ? "#facc15" : "#475569";
      ctx.lineWidth = isSelected ? 2.8 : 1.6;
      ctx.strokeRect(innerX, cy, innerW, cardH);

      ctx.textAlign = "left";
      ctx.fillStyle = isSelected ? "#facc15" : "#f8fafc";
      ctx.font = "bold 18px sans-serif";
      const jaTag = i18n.ja ? ` / ${i18n.ja}` : "";
      ctx.fillText(`${t.num}. ${t.zhName} / ${t.en}${jaTag} (${t.anchor})`, innerX + 14, cy + Math.round(cardH * 0.40));

      ctx.textAlign = "right";
      ctx.fillStyle = isSelected ? "#38bdf8" : "#94a3b8";
      ctx.font = "bold 14.5px sans-serif";
      ctx.fillText(isSelected ? "SELECTED 已選" : `[${t.num}]`, innerX + innerW - 14, cy + Math.round(cardH * 0.39));

      ctx.textAlign = "left";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "15px sans-serif";
      const descLine = i18n.jaDesc ? `${t.desc || ""}  |  ${i18n.jaDesc}` : (t.desc || "");
      ctx.fillText(descLine, innerX + 14, cy + Math.round(cardH * 0.78));

      setup.uiBoxes.push({ x: innerX, y: cy, w: innerW, h: cardH, onClick: () => toggleTraitSelection(traitId) });
    });

    // 6. Full-Width Bottom START Button
    ctx.fillStyle = ready ? "#16a34a" : "#334155";
    ctx.fillRect(innerX, startBtnY, innerW, startBtnH);
    ctx.strokeStyle = ready ? "#86efac" : "#475569";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(innerX, startBtnY, innerW, startBtnH);

    ctx.textAlign = "center";
    ctx.fillStyle = ready ? "#ffffff" : "#94a3b8";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(
      ready
        ? `START ${activeBook.bookNo}  |  開始尋寶  |  冒険開始`
        : `SELECT ${needed} TRAIT(S)  |  請選 ${needed} 項特質`,
      halfW,
      startBtnY + 34
    );

    if (ready) {
      setup.uiBoxes.push({ x: innerX, y: startBtnY, w: innerW, h: startBtnH, onClick: () => startStageWithSelectedTraits() });
    }
    ctx.textAlign = "left";
    return;
  }

  // Standard Desktop 984 x 621 Landscape Layout
  ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
  ctx.fillRect(28, 16, cw - 56, ch - 32);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 16, cw - 56, ch - 32);

  const bookBtnX = 36;
  const bookBtnY = 20;
  const bookBtnW = 218;
  const bookBtnH = 24;

  ctx.save();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(bookBtnX, bookBtnY, bookBtnW, bookBtnH);
  ctx.strokeStyle = activeBook.themeColor || "#facc15";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(bookBtnX, bookBtnY, bookBtnW, bookBtnH);

  ctx.fillStyle = activeBook.themeColor || "#facc15";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`◀ CHANGE BOOK: ${activeBook.bookNo} ${activeBook.titleZh}`, bookBtnX + bookBtnW * 0.5, bookBtnY + 16);
  ctx.restore();

  setup.uiBoxes.push({
    x: bookBtnX, y: bookBtnY, w: bookBtnW, h: bookBtnH,
    onClick: () => {
      game.state = "BOOK_SELECT";
      game.bookRingOffset = 0;
      SFX.beep(480, 0.08, "triangle", 0.07);
    }
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#facc15";
  ctx.font = "bold 19px sans-serif";
  const titleText = "UNBOUND SEEKERS  無界尋寶錄  無界のトレジャーハンター";
  ctx.fillText(titleText, halfW, 47);

  if (typeof drawGameBadge === "function") {
    const titleHalfW = ctx.measureText(titleText).width * 0.5;
    const miniBadgeSize = 36;
    const badgeOffsetX = titleHalfW + miniBadgeSize * 0.5 + 8;
    drawGameBadge(halfW - badgeOffsetX, 43, miniBadgeSize, 0.96);
    drawGameBadge(halfW + badgeOffsetX, 43, miniBadgeSize, 0.96);
  }

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "11px sans-serif";
  ctx.fillText(
    `ASDW: Move/移動/移動  |  L-Click: ${GUN_BURST_COUNT}-Burst Gun/連發槍/連射銃  |  R-Click: Bone/骨頭/骨  |  F: Cannon/大炮/大砲  |  [?]: Guide/說明/遊び方`,
    halfW, 68
  );

  const diffBtns = [
    { id: "NORMAL",   label: "NORMAL  普通  ノーマル (1) [N]",         x: 46,  y: 82, w: 286, h: 34 },
    { id: "HARD",     label: "HARD  困難  ハード (3) [H]",             x: 346, y: 82, w: 286, h: 34 },
    { id: "ULTIMATE", label: "ULTIMATE  極限  アルティメット (5) [U]", x: 646, y: 82, w: 292, h: 34 }
  ];

  for (const b of diffBtns) {
    const active = setup.difficulty === b.id;
    ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#c026d3" : "#eab308") : "#1e293b";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = active ? "#fef08a" : "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);

    ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#ffffff" : "#0f172a") : "#f8fafc";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 21);

    setup.uiBoxes.push({ x: b.x, y: b.y, w: b.w, h: b.h, onClick: () => setDifficulty(b.id) });
  }

  const cardW = 630;
  const cardH = 62;
  const startX = 46;
  const startY = 130;
  const gapY = 9;

  TRAIT_ORDER.forEach((traitId, idx) => {
    const t = traitsConfig.traits[traitId];
    if (!t) return;
    const cx = startX;
    const cy = startY + idx * (cardH + gapY);
    const isSelected = setup.selected.includes(traitId);
    const i18n = UI_I18N.traits[traitId] || { ja: "", jaAnchor: t.anchor, jaDesc: "" };

    ctx.fillStyle = isSelected ? "rgba(30, 58, 138, 0.94)" : "rgba(30, 41, 59, 0.9)";
    ctx.fillRect(cx, cy, cardW, cardH);
    ctx.strokeStyle = isSelected ? "#facc15" : "#475569";
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.strokeRect(cx, cy, cardW, cardH);

    ctx.textAlign = "left";
    ctx.fillStyle = isSelected ? "#facc15" : "#f8fafc";
    ctx.font = "bold 16px sans-serif";
    const jaTag = i18n.ja ? ` / ${i18n.ja}` : "";
    ctx.fillText(`${t.num}. ${t.zhName} / ${t.en}${jaTag} (${t.anchor})`, cx + 14, cy + 25);

    ctx.textAlign = "right";
    ctx.fillStyle = isSelected ? "#38bdf8" : "#64748b";
    ctx.font = "bold 11.5px sans-serif";
    ctx.fillText(isSelected ? "SELECTED 已選 選択中" : `[KEY 鍵 ${t.num}]`, cx + cardW - 14, cy + 24);

    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11.5px sans-serif";
    const descLine = i18n.jaDesc ? `${t.desc || ""}  |  ${i18n.jaDesc}` : (t.desc || "");
    ctx.fillText(descLine, cx + 14, cy + 48);

    setup.uiBoxes.push({ x: cx, y: cy, w: cardW, h: cardH, onClick: () => toggleTraitSelection(traitId) });
  });

  const prevX = 694;
  const prevY = 130;
  const prevW = 244;
  const prevH = 346;

  ctx.fillStyle = "#f5f1e6";
  ctx.fillRect(prevX, prevY, prevW, prevH);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(prevX, prevY, prevW, prevH);

  ctx.strokeStyle = "rgba(130, 145, 165, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let ly = prevY + 36; ly < prevY + 260; ly += 22) {
    ctx.moveTo(prevX + 12, ly);
    ctx.lineTo(prevX + prevW - 12, ly);
  }
  ctx.stroke();

  const previewFloorY = prevY + 252;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(prevX + 16, previewFloorY, prevW - 32, 6);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(prevX, prevY, prevW, 26);
  ctx.fillStyle = "#facc15";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PREVIEW 預覽 プレビュー (2.8x)", prevX + prevW / 2, prevY + 17);

  drawLayeredCharacter(prevX + prevW / 2, previewFloorY + previewBob, 2.8, previewStats.active, nowSec, {
    facing: 1,
    showPuff: previewStats.active.asthma,
    selectedOrder: previewStats.selectedOrder,
    showAimGun: true,
    localAimAngle: 0
  });

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(prevX + 8, prevY + 266, prevW - 16, 72);
  ctx.fillStyle = ready ? "#facc15" : "#94a3b8";
  ctx.font = "bold 16.5px sans-serif";
  ctx.fillText(ready ? `${preview.zhName} (${preview.anchors})` : `${preview.zhName} / 探索者`, prevX + prevW / 2, prevY + 290);

  ctx.fillStyle = ready ? "#38bdf8" : "#94a3b8";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(ready ? `${preview.enName} [${preview.code}]` : `PICK 選 選択: ${remain} MORE`, prevX + prevW / 2, prevY + 311);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "11px sans-serif";
  ctx.fillText(`SPD 速度:${Math.round(previewStats.walkSpeed)}   HP 生命:${previewStats.maxHp}`, prevX + prevW / 2, prevY + 330);

  const btnX = startX;
  const btnY = 496;
  const btnW = cardW;
  const btnH = 52;
  ctx.fillStyle = ready ? "#16a34a" : "#334155";
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.strokeStyle = ready ? "#86efac" : "#475569";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(btnX, btnY, btnW, btnH);

  ctx.fillStyle = ready ? "#ffffff" : "#94a3b8";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(
    ready
      ? `START ${activeBook.bookNo}  |  開始尋寶  |  冒険開始   [ENTER]`
      : `SELECT ${needed} TRAIT(S)  |  請選 ${needed} 項特質  |  特性を ${needed} つ選択`,
    btnX + btnW / 2, btnY + 32
  );

  if (ready) {
    setup.uiBoxes.push({ x: btnX, y: btnY, w: btnW, h: btnH, onClick: () => startStageWithSelectedTraits() });
  }

  const howX = prevX;
  const howY = 496;
  const howW = prevW;
  const howH = 52;

  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(howX, howY, howW, howH);
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(howX, howY, howW, howH);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px monospace";
  ctx.fillText("HOW TO PLAY [?]", howX + howW / 2, howY + 22);

  ctx.fillStyle = "#fef08a";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("玩法說明 ・ 遊び方", howX + howW / 2, howY + 41);

  setup.uiBoxes.push({
    x: howX, y: howY, w: howW, h: howH,
    onClick: () => {
      setup.showHowToPlay = true;
      SFX.beep(540, 0.08, "square", 0.07);
    }
  });
  ctx.textAlign = "left";
}

/**
 * Intercepts `?`, `F1`, or `T` (and close keys while the guide is open) on the `SELECT` screen
 * to toggle the How-To-Play overlay.
 */
window.addEventListener("keydown", (e) => {
  if (typeof game === "undefined" || game.state !== "SELECT" || typeof setup === "undefined") return;
  if (setup.showIntroScreen !== false) return;

  if (setup.showHowToPlay) {
    if (["Escape", "Enter", " ", "?", "/", "F1", "t", "T"].includes(e.key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      setup.showHowToPlay = false;
      SFX.beep(420, 0.08, "square", 0.07);
    }
  } else if (["?", "F1", "t", "T"].includes(e.key)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    setup.showHowToPlay = true;
    SFX.beep(540, 0.08, "square", 0.07);
  }
}, true);
