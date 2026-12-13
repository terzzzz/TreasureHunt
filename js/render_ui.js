// js/render_ui.js // Updated: 2026-12-08 (No Pre-Stage Background + Native Portrait/Landscape Menus)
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
 * Returns live logical canvas dimensions and portrait flag.
 */
function getUiViewport() {
  const cw = (typeof canvas !== "undefined" && canvas && canvas.width) ? canvas.width : (typeof W !== "undefined" ? W : 984);
  const ch = (typeof canvas !== "undefined" && canvas && canvas.height) ? canvas.height : (typeof H !== "undefined" ? H : 621);
  const isPortrait = cw < 700;
  return { cw, ch, halfW: cw * 0.5, isPortrait };
}

/**
 * Draws a clean dark notebook-lined backdrop for pre-game menus (`BOOK_SELECT`,
 * `HOW_TO_PLAY`, `SELECT`) without loading or displaying any horizontal stage room.
 */
function drawMenuNotebookBackdrop(cw, ch) {
  const grad = ctx.createLinearGradient(0, 0, 0, ch);
  grad.addColorStop(0, "#0b1120");
  grad.addColorStop(0.5, "#111827");
  grad.addColorStop(1, "#090d1a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 32; y < ch - 20; y += 26) {
    ctx.moveTo(16, y + 0.5);
    ctx.lineTo(cw - 16, y + 0.5);
  }
  ctx.stroke();

  if (cw >= 700) {
    ctx.strokeStyle = "rgba(250, 204, 21, 0.14)";
    ctx.beginPath();
    ctx.moveTo(cw * 0.5, 14);
    ctx.lineTo(cw * 0.5, ch - 14);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Tests and caches whether `testCtx` supports CSS `ctx.filter` blur effects.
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
 * Renders a blurred, darkened copy of the main game canvas onto `blurCanvas`.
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
 * Applies the `blind` trait sight-radius vignette centered on the hunter's screen coordinates.
 */
function drawBlindSightMask() {
  if (typeof hero === "undefined" || !hero || !hero.traits?.blind || game.state === "VICTORY_WALK") return;
  if (typeof blurCanvas === "undefined" || !blurCanvas || typeof blurCtx === "undefined" || !blurCtx) return;

  const { cw, ch, isPortrait } = getUiViewport();
  const playH = (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait) ? PORTRAIT_VIEW.playH : ch;
  if (cw <= 0 || playH <= 0) return;

  const zoom = (typeof getEffectiveCameraMetrics === "function")
    ? getEffectiveCameraMetrics().totalZoom
    : 1;
  const camX = Number.isFinite(game.camX) ? game.camX : 0;
  const camY = Number.isFinite(game.camY) ? game.camY : 0;

  let sx = (hero.x + (hero.w || 36) * 0.5 - camX) * zoom;
  let sy = (hero.y + (hero.h || 54) * 0.45 - camY) * zoom;
  let scale = zoom;

  const hs = typeof window !== "undefined" ? window._ubLastHeroScreen : null;
  if (hs && Number.isFinite(hs.x) && Number.isFinite(hs.y)) {
    sx = hs.x;
    sy = hs.y;
    if (Number.isFinite(hs.scale) && hs.scale > 0) scale = hs.scale;
  }

  const baseRadius = hero.stats?.sightRadius ?? 225;
  const sightRadius = Math.max(48, baseRadius * scale);

  drawBlurredBlindBackdrop(cw, playH);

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

  const hudTopH = isPortrait ? 62 : 26;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.rect(0, hudTopH, cw, Math.max(0, playH - hudTopH));
  ctx.clip();
  ctx.drawImage(blurCanvas, 0, 0, cw, playH, 0, 0, cw, playH);
  ctx.restore();
}

/**
 * Draws the 100s per-room countdown badge in landscape mode.
 */
function drawRoomTimerHUD() {
  const active = typeof isRoomTimerActive === "function"
    ? isRoomTimerActive()
    : (game.state === "PLAY" && game.roomType !== "BOSS" && game.roomType !== "TREASURE");
  if (!active) return;

  const limit = typeof ROOM_TIME_LIMIT === "number" ? ROOM_TIME_LIMIT : 100;
  const secLeft = Math.max(0, Number.isFinite(game.roomTimer) ? game.roomTimer : limit);
  const isCritical = secLeft <= 10;
  const isWarning = !isCritical && secLeft <= 25;
  const pulse = isCritical ? (0.65 + 0.35 * Math.sin(game.elapsedTime * 14)) : 1.0;

  const bx = 24;
  const by = 56;
  const bw = 194;
  const bh = 25;

  ctx.save();
  ctx.fillStyle = isCritical
    ? `rgba(127, 29, 29, ${0.88 * pulse})`
    : "rgba(15, 23, 42, 0.88)";
  ctx.fillRect(bx, by, bw, bh);

  ctx.strokeStyle = isCritical ? "#ef4444" : (isWarning ? "#facc15" : "#38bdf8");
  ctx.lineWidth = isCritical ? 2 : 1.5;
  ctx.strokeRect(bx, by, bw, bh);

  ctx.fillStyle = isCritical ? "#fca5a5" : (isWarning ? "#fde047" : "#e0f2fe");
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`TIME 時限: ${secLeft.toFixed(1)}s`, bx + 10, by + 16);
  ctx.restore();
}

/**
 * Renders the landscape gameplay HUD bar and `GAMEOVER` / `VICTORY` overlays.
 */
function drawHUD() {
  game.hudButtons.length = 0;

  const { cw: hudW, ch: hudH, halfW } = getUiViewport();
  const atkMult = getCompoundAttackMultiplier(game.transitions);
  const stageBadge = game.roomType === "BOSS"
    ? "BOSS首領"
    : (game.roomType === "TREASURE" ? "VAULT寶庫" : `RM層:${game.transitions}`);

  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fillRect(0, 0, hudW, 26);

  ctx.fillStyle = "#facc15";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "left";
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

  drawRoomTimerHUD();

  if (game.roomType === "BOSS" && game.activeScreen) {
    const boss = (game.activeScreen.enemies || []).find(e => e.isBoss && e.alive);
    if (boss) {
      const bw = 460;
      const bx = Math.round(halfW - bw * 0.5);
      const by = 34;
      ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
      ctx.fillRect(bx - 6, by - 4, bw + 12, 26);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 6, by - 4, bw + 12, 26);

      ctx.fillStyle = "#7f1d1d";
      ctx.fillRect(bx, by + 10, bw, 8);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(bx, by + 10, bw * Math.max(0, boss.hp / Math.max(1, boss.maxHp)), 8);

      ctx.fillStyle = "#facc15";
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`BOSS 首領 ボス: ${boss.name}  (${boss.hp}/${boss.maxHp} HP | +${boss.scoreValue} PTS/分/点)`, halfW, by + 7);
      ctx.textAlign = "left";
    }
  }

  if (game.state === "PLAY" && game.roomType === "RANDOM" && game.transitions >= 10) {
    const btnW = 356;
    const btnH = 34;
    const btnX = hudW - btnW - 14;
    const btnY = 34;

    ctx.fillStyle = game.bossArmed ? "rgba(22, 163, 74, 0.94)" : "rgba(185, 28, 28, 0.92)";
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(btnX, btnY, btnW, btnH);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      game.bossArmed
        ? "[B] BOSS ARMED | 首領已鎖定 | ボス戦準備完了"
        : "[B] FACE BOSS | 挑戰首領 | ボスに挑む",
      btnX + btnW / 2,
      btnY + 21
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
    const maxLineW = hudW - 32;

    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fillRect(0, 0, hudW, hudH);
    ctx.textAlign = "center";

    ctx.fillStyle = game.state === "VICTORY" ? "#facc15" : "#f87171";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText(
      game.state === "VICTORY"
        ? "CONGRATZ! TREASURE CLAIMED!  |  恭喜成功尋獲秘寶！"
        : (isTimeUp
            ? "TIME'S UP! UNABLE TO ASCEND!  |  時間到！未能及時登頂！"
            : "YOU FELL IN THE DEPTHS!  |  勇者倒於深淵之中！"),
      halfW, hudH / 2 - 90, maxLineW
    );

    ctx.font = "bold 23px sans-serif";
    ctx.fillText(
      game.state === "VICTORY"
        ? "おめでとう！お宝を獲得した！"
        : (isTimeUp ? "時間切れ！制限時間内に登れなかった…" : "ダンジョンの深淵に倒れた…"),
      halfW, hudH / 2 - 50, maxLineW
    );

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 19px sans-serif";
    ctx.fillText(`${hero.identity.zhName} — ${hero.identity.enName} (${hero.identity.anchors})  [${diffLabel}]`, halfW, hudH / 2 - 8, maxLineW);

    ctx.fillStyle = "#facc15";
    ctx.font = "bold 25px sans-serif";
    ctx.fillText(`FINAL SCORE  最終得分  最終スコア: ${game.score}`, halfW, hudH / 2 + 32, maxLineW);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 15.5px sans-serif";
    ctx.fillText(`ROOMS 關卡 階層: ${game.transitions}   |   ENEMY ATK 敵攻: x${atkMult.toFixed(2)}   |   SEED: ${game.runSeed}`, halfW, hudH / 2 + 68, maxLineW);

    const btnW = 340;
    const btnH = 48;
    const retryX = halfW - btnW - 18;
    const retryY = hudH / 2 + 92;
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(retryX, retryY, btnW, btnH);
    ctx.strokeStyle = "#86efac";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(retryX, retryY, btnW, btnH);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16.5px sans-serif";
    ctx.fillText("[R] NEW RUN  重新開始  もう一度", retryX + btnW / 2, retryY + 30);

    const charX = halfW + 18;
    const charY = hudH / 2 + 92;
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(charX, charY, btnW, btnH);
    ctx.strokeStyle = "#93c5fd";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(charX, charY, btnW, btnH);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("[ESC] SELECT  更換角色  キャラ選択", charX + btnW / 2, charY + 30);

    game.hudButtons.push({ x: retryX, y: retryY, w: btnW, h: btnH, onClick: () => startNewRun() });
    game.hudButtons.push({ x: charX, y: charY, w: btnW, h: btnH, onClick: () => returnToCharSelect() });
    ctx.textAlign = "left";
  }
}

/**
 * Draws a procedural Hong Kong exercise book cover when `book.cover` has no loaded image asset.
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
 * Renders the Exercise Book carousel screen (`BOOK_SELECT`) natively for both portrait
 * (`520 x 740..1080`) and landscape (`984 x 621`) with no preloaded stage room behind it.
 */
function drawBookSelectScreen() {
  setup.uiBoxes.length = 0;

  const { cw, ch, halfW, isPortrait } = getUiViewport();
  drawMenuNotebookBackdrop(cw, ch);

  const margin = isPortrait ? 12 : 24;
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fillRect(margin, margin, cw - margin * 2, ch - margin * 2);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(margin, margin, cw - margin * 2, ch - margin * 2);

  if (isPortrait) {
    // Top row: badge + title on left, clear space on right for `RANKING [L]`
    if (typeof drawGameBadge === "function") {
      drawGameBadge(36, 33, 30, 0.96);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("SELECT EXERCISE BOOK", 58, 39);

    ctx.textAlign = "center";
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 16.5px sans-serif";
    ctx.fillText("選擇作業簿  |  練習帳を選択", halfW, 66);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 13.5px sans-serif";
    ctx.fillText("◀ / ▶ 切換作業簿  •  點擊封面開啟", halfW, 90);
  } else {
    const headerCenterX = halfW - 22;
    ctx.textAlign = "center";
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 22px sans-serif";
    const headerTitle = "SELECT EXERCISE BOOK  |  選擇作業簿  |  練習帳を選択";
    ctx.fillText(headerTitle, headerCenterX, 46);

    if (typeof drawGameBadge === "function") {
      const halfTitleW = ctx.measureText(headerTitle).width * 0.5;
      drawGameBadge(headerCenterX - halfTitleW - 28, 42, 38, 0.95);
    }

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 14.5px sans-serif";
    ctx.fillText("◀ / ▶ or A / D: 切換作業簿   •   點擊封面或按 [ENTER] 開啟作業簿", halfW, 74);
  }

  const books = (typeof STAGE_BOOKS !== "undefined" && STAGE_BOOKS.length > 0) ? STAGE_BOOKS : [];
  const total = books.length;
  if (total === 0) return;

  const activeIdx = ((game.bookRingIndex % total) + total) % total;
  const slideShiftPx = (game.bookRingOffset || 0) * (isPortrait ? 185 : 290);
  const slots = isPortrait
    ? [
        { rel: -1, scale: 0.62, xOffset: -176, alpha: 0.58 },
        { rel:  1, scale: 0.62, xOffset:  176, alpha: 0.58 },
        { rel:  0, scale: 1.00, xOffset:    0, alpha: 1.00 }
      ]
    : [
        { rel: -1, scale: 0.68, xOffset: -302, alpha: 0.65 },
        { rel:  1, scale: 0.68, xOffset:  302, alpha: 0.65 },
        { rel:  0, scale: 1.00, xOffset:    0, alpha: 1.00 }
      ];

  const baseBookW = isPortrait ? 224 : 216;
  const baseBookH = isPortrait ? 296 : 290;
  const centerY = isPortrait ? Math.round(112 + (ch - 296) * 0.46) : 258;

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
      ctx.fillStyle = "#e2e8f0";
      ctx.font = isPortrait ? "bold 12.5px sans-serif" : "bold 14.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isPortrait ? book.bookNo : `${book.bookNo}: ${book.titleZh}`, cx, by + bh + 22);
      ctx.restore();

      setup.uiBoxes.push({ x: bx - 8, y: by - 8, w: bw + 16, h: bh + 34, onClick: () => shiftBookRing(slot.rel) });
    } else {
      const infoY = by + bh + 24;
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = book.themeColor || "#facc15";
      ctx.font = "bold 15px monospace";
      ctx.fillText(`★ ${book.bookNo} ★`, halfW, infoY + 2);

      if (isPortrait) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(book.titleEn, halfW, infoY + 28);

        ctx.fillStyle = "#fde047";
        ctx.font = "bold 17.5px sans-serif";
        ctx.fillText(`${book.titleZh}  |  ${book.titleJp}`, halfW, infoY + 53);

        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 13.5px sans-serif";
        ctx.fillText(book.subtitle, halfW, infoY + 76, cw - 40);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(`${book.titleEn}  |  ${book.titleZh}  |  ${book.titleJp}`, halfW, infoY + 32);

        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 14.5px sans-serif";
        ctx.fillText(book.subtitle, halfW, infoY + 57);
      }
      ctx.restore();

      setup.uiBoxes.push({ x: bx - 6, y: by - 6, w: bw + 12, h: bh + 12, onClick: () => confirmBookSelection(activeIdx) });

      const openW = isPortrait ? (cw - 40) : 540;
      const openH = 54;
      const openX = Math.round(halfW - openW * 0.5);
      const openY = ch - (isPortrait ? 76 : 82);

      ctx.save();
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(openX, openY, openW, openH);
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(openX, openY, openW, openH);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        isPortrait
          ? `OPEN ${book.bookNo}  |  開啟作業簿`
          : `OPEN ${book.bookNo}  |  開啟作業簿  |  ノートを開く   [ENTER]`,
        halfW,
        openY + 33
      );
      ctx.restore();

      setup.uiBoxes.push({ x: openX, y: openY, w: openW, h: openH, onClick: () => confirmBookSelection(activeIdx) });
    }
  }

  const arrowW = isPortrait ? 50 : 62;
  const arrowH = isPortrait ? 88 : 98;
  const arrowY = Math.round(centerY - arrowH * 0.5);
  const arrowInset = isPortrait ? 18 : 40;
  for (const ar of [{ x: arrowInset, label: "◀", delta: -1 }, { x: cw - arrowInset - arrowW, label: "▶", delta: 1 }]) {
    ctx.save();
    ctx.fillStyle = "rgba(30, 41, 59, 0.94)";
    ctx.fillRect(ar.x, arrowY, arrowW, arrowH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(ar.x, arrowY, arrowW, arrowH);
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 28px sans-serif";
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
 * Renders the trilingual How-To-Play guide with language tabs and large readable fonts
 * across both portrait (`520 x ch`) and landscape (`984 x 621`).
 */
function drawHowToPlayScreen() {
  setup.uiBoxes.length = 0;

  const { cw, ch, halfW, isPortrait } = getUiViewport();
  drawMenuNotebookBackdrop(cw, ch);

  const margin = isPortrait ? 12 : 24;
  const panelX = margin;
  const panelY = margin;
  const panelW = cw - margin * 2;
  const panelH = ch - margin * 2;

  ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
  ctx.fillRect(panelX, panelY, panelW, panelH);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(panelX, panelY, panelW, panelH);

  if (isPortrait) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("HOW TO PLAY  |  玩法說明", panelX + 12, panelY + 26);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("HOW TO PLAY  |  玩法說明  |  遊び方", halfW - 22, panelY + 32);
  }

  const columns = [
    {
      id: "EN",
      lang: "ENGLISH",
      accent: "#38bdf8",
      goalTitle: "OBJECTIVE",
      goalLines: ["Survive infinite floors across Exercise Books. After 10+ rooms, press [B] to face the Boss, then claim the Treasure Vault!"],
      ctrlTitle: "CONTROLS",
      ctrlLines: [
        `• A / D : Move Left / Right   • W / S : Ladder (S+SPACE: Drop)   • SPACE : Jump`,
        `• Aim + L-Click : ${GUN_BURST_COUNT}-Burst Gun   • R-Click : Throw Bone (15% Enemy HP)`,
        "• F : Super Cannon (2/Room, 200 AoE)   • M : Mute   • ESC : Char Select"
      ],
      tipTitle: "TRAITS & BOOKS",
      tipLines: [
        "• Book 01: Ruins | Book 02: Snow | Book 03: Sand | Book 04: Mega Mall.",
        "• Mall Tip: Jump over an escalator to reach behind it (works mid-ride!).",
        "• Mall Tip: Press [S / DOWN] at the top of an escalator to ride down.",
        "• Defeat Room 0's Hat Alien to loot the Cannon Hat! Chicken: +50 HP, +2 Bones."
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
        `• A / D ：左右移動   • W / S ：攀爬梯子 (S+空白鍵 下跳)   • 空白鍵 ：跳躍`,
        `• 瞄準 + 左鍵 ：${GUN_BURST_COUNT}連發機槍   • 右鍵 ：投擲骨頭 (扣敵現有15%HP)`,
        "• F 鍵 ：頂帽大炮 (每房2發，200範圍傷)   • M 鍵 ：靜音   • ESC ：返回選角"
      ],
      tipTitle: "特質與作業簿",
      tipLines: [
        "• 一：遺跡 | 二：雪山斜坡 | 三：黃沙地穴 | 四：巨型商場。",
        "• 商場提示：跳過電扶梯可抵達後方區域（搭乘途中亦可跳躍過去）。",
        "• 商場提示：在電扶梯頂端按 [S / 下] 即可向下搭乘。",
        "• 擊敗起始房「頂帽外星人」奪取大炮！吃烤雞回 50 HP 並加 2 骨頭。"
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
        `• A / D ：左右移動   • W / S ：はしご昇降 (S+SPACE 降下)   • SPACE ：ジャンプ`,
        `• 照準 + 左クリック ：${GUN_BURST_COUNT}連射銃   • 右クリック ：骨投げ (敵現在HPの15%傷)`,
        "• F キー ：シルクハット大砲 (各部屋2発)   • M キー ：消音   • ESC ：キャラ選択"
      ],
      tipTitle: "特性と練習帳",
      tipLines: [
        "• 1:遺跡 | 2:雪山坂道 | 3:砂の地下穴 | 4:巨大モール。",
        "• モール案内：エスカレーターを飛び越えると奥へ行けます（乗車中も可）。",
        "• モール案内：エスカレーターの上端で [S / 下] を押すと下りられます。",
        "• ハット星人撃破で大砲入手！チキンでHP50回復＆骨+2。"
      ]
    }
  ];

  const innerX = panelX + 12;
  const innerW = panelW - 24;
  const tabY = panelY + 46;
  const tabH = 44;
  const tabGap = 8;
  const tabW = Math.floor((innerW - tabGap * 2) / 3);

  columns.forEach((col, idx) => {
    const tx = innerX + idx * (tabW + tabGap);
    const isSelected = _howToPlayLangTab === col.id;
    ctx.fillStyle = isSelected ? col.accent : "#1e293b";
    ctx.fillRect(tx, tabY, tabW, tabH);
    ctx.strokeStyle = isSelected ? "#ffffff" : col.accent;
    ctx.lineWidth = isSelected ? 2.5 : 1.6;
    ctx.strokeRect(tx, tabY, tabW, tabH);

    ctx.fillStyle = isSelected ? "#0f172a" : col.accent;
    ctx.font = isPortrait ? "bold 16.5px sans-serif" : "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(col.lang, tx + tabW * 0.5, tabY + 28);

    setup.uiBoxes.push({
      x: tx, y: tabY, w: tabW, h: tabH,
      onClick: () => {
        _howToPlayLangTab = col.id;
        SFX.beep(520, 0.06, "triangle", 0.06);
      }
    });
  });

  const activeCol = columns.find(c => c.id === _howToPlayLangTab) || columns[0];
  const cardY = tabY + tabH + 10;
  const backBtnH = 52;
  const cardH = panelH - (cardY - panelY) - backBtnH - 20;

  ctx.fillStyle = "rgba(30, 41, 59, 0.94)";
  ctx.fillRect(innerX, cardY, innerW, cardH);
  ctx.strokeStyle = activeCol.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(innerX, cardY, innerW, cardH);

  const padX = 14;
  const textMaxW = innerW - padX * 2;
  const bodyFont = isPortrait ? "15.5px sans-serif" : "16.5px sans-serif";
  const lineH = isPortrait ? 22 : 24;
  let yCursor = cardY + 28;

  ctx.textAlign = "left";
  ctx.fillStyle = activeCol.accent;
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(`▸ ${activeCol.goalTitle}`, innerX + padX, yCursor);
  yCursor = drawWrappedGuideLines(activeCol.goalLines, innerX + padX, yCursor + 24, textMaxW, lineH, bodyFont, "#f8fafc");

  yCursor += isPortrait ? 12 : 14;
  ctx.fillStyle = activeCol.accent;
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(`▸ ${activeCol.ctrlTitle}`, innerX + padX, yCursor);
  yCursor = drawWrappedGuideLines(activeCol.ctrlLines, innerX + padX, yCursor + 24, textMaxW, lineH, bodyFont, "#e2e8f0");

  yCursor += isPortrait ? 12 : 14;
  ctx.fillStyle = activeCol.accent;
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(`▸ ${activeCol.tipTitle}`, innerX + padX, yCursor);
  drawWrappedGuideLines(activeCol.tipLines, innerX + padX, yCursor + 24, textMaxW, lineH, bodyFont, "#cbd5e1");

  const backBtnY = panelY + panelH - backBtnH - 10;
  ctx.fillStyle = "#16a34a";
  ctx.fillRect(innerX, backBtnY, innerW, backBtnH);
  ctx.strokeStyle = "#86efac";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(innerX, backBtnY, innerW, backBtnH);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = isPortrait ? "bold 17px sans-serif" : "bold 18px sans-serif";
  ctx.fillText(
    isPortrait
      ? "BACK TO SELECT  |  返回角色選擇"
      : "BACK TO CHARACTER SELECT   |   返回角色選擇   |   キャラクター選択へ戻る   [ESC]",
    halfW,
    backBtnY + 32
  );
  ctx.textAlign = "left";

  setup.uiBoxes.push({
    x: innerX, y: backBtnY, w: innerW, h: backBtnH,
    onClick: () => {
      setup.showHowToPlay = false;
      SFX.beep(420, 0.08, "square", 0.07);
    }
  });
}

/**
 * Renders the Character & Difficulty Select screen (`SELECT`) natively for both portrait
 * (`520 x 740..1080`) and landscape (`984 x 621`) with no preloaded stage room behind it.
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

  const { cw, ch, halfW, isPortrait } = getUiViewport();
  drawMenuNotebookBackdrop(cw, ch);

  const activeBook = (typeof STAGE_BOOKS !== "undefined" && STAGE_BOOKS.length > 0)
    ? (STAGE_BOOKS.find(b => b.id === game.stageId) || STAGE_BOOKS[0])
    : { bookNo: "BOOK 01", titleZh: "墨跡遺跡", themeColor: "#f472b6" };

  if (isPortrait) {
    const pad = 12;
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fillRect(pad, pad, cw - pad * 2, ch - pad * 2);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);

    // Top row: Change Book on left, clear space on right for `RANKING [L]` (x=394..502)
    const bookBtnX = 18;
    const bookBtnY = 18;
    const bookBtnW = 248;
    const bookBtnH = 32;

    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(bookBtnX, bookBtnY, bookBtnW, bookBtnH);
    ctx.strokeStyle = activeBook.themeColor || "#facc15";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bookBtnX, bookBtnY, bookBtnW, bookBtnH);

    ctx.fillStyle = activeBook.themeColor || "#facc15";
    ctx.font = "bold 13.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`◀ 換冊: ${activeBook.bookNo} ${activeBook.titleZh}`, bookBtnX + bookBtnW * 0.5, bookBtnY + 21);
    ctx.restore();

    setup.uiBoxes.push({
      x: bookBtnX, y: bookBtnY, w: bookBtnW, h: bookBtnH,
      onClick: () => {
        game.state = "BOOK_SELECT";
        game.bookRingOffset = 0;
        SFX.beep(480, 0.08, "triangle", 0.07);
      }
    });

    // Title
    ctx.textAlign = "center";
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 19px sans-serif";
    const titleText = "UNBOUND SEEKERS  無界尋寶錄";
    ctx.fillText(titleText, halfW, 71);
    if (typeof drawGameBadge === "function") {
      const titleHalfW = ctx.measureText(titleText).width * 0.5;
      drawGameBadge(halfW - titleHalfW - 18, 66, 28, 0.96);
      drawGameBadge(halfW + titleHalfW + 18, 66, 28, 0.96);
    }

    // Difficulty Row (3 equal touch tabs)
    const diffGap = 8;
    const diffW = Math.floor((cw - 36 - diffGap * 2) / 3);
    const diffY = 86;
    const diffH = 38;
    const diffBtns = [
      { id: "NORMAL",   label: "NORMAL 普通 (1)" },
      { id: "HARD",     label: "HARD 困難 (3)" },
      { id: "ULTIMATE", label: "ULTIMATE 極限 (5)" }
    ];

    diffBtns.forEach((b, idx) => {
      const bx = 18 + idx * (diffW + diffGap);
      const active = setup.difficulty === b.id;
      ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#c026d3" : "#eab308") : "#1e293b";
      ctx.fillRect(bx, diffY, diffW, diffH);
      ctx.strokeStyle = active ? "#fef08a" : "#64748b";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, diffY, diffW, diffH);

      ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#ffffff" : "#0f172a") : "#f8fafc";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(b.label, bx + diffW * 0.5, diffY + 24);

      setup.uiBoxes.push({ x: bx, y: diffY, w: diffW, h: diffH, onClick: () => setDifficulty(b.id) });
    });

    // Character Preview Card
    const needed = requiredTraitCount();
    const ready = setup.selected.length === needed;
    const preview = buildHunterIdentity(setup.selected);
    const remain = needed - setup.selected.length;
    const nowSec = performance.now() / 1000;
    const previewStats = computeHunterStats(setup.selected);
    const previewBob = Math.sin(nowSec * 3.2) * 1.5;

    const prevX = 18;
    const prevY = 132;
    const prevW = cw - 36;
    const prevH = 148;

    ctx.fillStyle = "rgba(30, 41, 59, 0.94)";
    ctx.fillRect(prevX, prevY, prevW, prevH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.strokeRect(prevX, prevY, prevW, prevH);

    // Notebook mini-stage on left side of preview card
    const stageX = prevX + 8;
    const stageY = prevY + 8;
    const stageW = 134;
    const stageH = prevH - 16;
    ctx.fillStyle = "#f5f1e6";
    ctx.fillRect(stageX, stageY, stageW, stageH);
    ctx.strokeStyle = "rgba(130, 145, 165, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let ly = stageY + 18; ly < stageY + stageH - 16; ly += 18) {
      ctx.moveTo(stageX + 6, ly);
      ctx.lineTo(stageX + stageW - 6, ly);
    }
    ctx.stroke();

    const previewFloorY = stageY + stageH - 14;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(stageX + 10, previewFloorY, stageW - 20, 4);

    drawLayeredCharacter(stageX + stageW * 0.5, previewFloorY + previewBob, 1.85, previewStats.active, nowSec, {
      facing: 1,
      showPuff: previewStats.active.asthma,
      selectedOrder: previewStats.selectedOrder,
      showAimGun: true,
      localAimAngle: 0
    });

    // Character Identity & Stats on right side of preview card
    const infoCenterX = stageX + stageW + (prevW - stageW - 16) * 0.5;
    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("PREVIEW 角色預覽 プレビュー", infoCenterX, prevY + 26);

    ctx.fillStyle = ready ? "#facc15" : "#cbd5e1";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText(ready ? `${preview.zhName} (${preview.anchors})` : `${preview.zhName} / 探索者`, infoCenterX, prevY + 58);

    ctx.fillStyle = ready ? "#38bdf8" : "#facc15";
    ctx.font = "bold 14.5px sans-serif";
    ctx.fillText(ready ? `${preview.enName} [${preview.code}]` : `PICK 選 選択: ${remain} MORE`, infoCenterX, prevY + 86);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(`SPD 速度: ${Math.round(previewStats.walkSpeed)}   HP 生命: ${previewStats.maxHp}`, infoCenterX, prevY + 116);

    // 5 Stacked Full-Width Trait Cards
    const tallPortrait = ch >= 830;
    const bottomReserve = tallPortrait ? 122 : 72;
    const listTopY = prevY + prevH + 8;
    const listAvailH = ch - listTopY - bottomReserve;
    const gapY = 6;
    const cardH = Math.max(54, Math.floor((listAvailH - gapY * 4) / 5));
    const cardW = cw - 36;

    TRAIT_ORDER.forEach((traitId, idx) => {
      const t = traitsConfig.traits[traitId];
      if (!t) return;
      const cy = listTopY + idx * (cardH + gapY);
      const isSelected = setup.selected.includes(traitId);
      const i18n = UI_I18N.traits[traitId] || { ja: "", jaAnchor: t.anchor, jaDesc: "" };

      ctx.fillStyle = isSelected ? "rgba(30, 58, 138, 0.96)" : "rgba(30, 41, 59, 0.92)";
      ctx.fillRect(18, cy, cardW, cardH);
      ctx.strokeStyle = isSelected ? "#facc15" : "#475569";
      ctx.lineWidth = isSelected ? 2.6 : 1.5;
      ctx.strokeRect(18, cy, cardW, cardH);

      ctx.textAlign = "left";
      ctx.fillStyle = isSelected ? "#facc15" : "#f8fafc";
      ctx.font = cardH >= 72 ? "bold 18px sans-serif" : "bold 16.5px sans-serif";
      const jaTag = i18n.ja ? ` / ${i18n.ja}` : "";
      ctx.fillText(`${t.num}. ${t.zhName} / ${t.en}${jaTag} (${t.anchor})`, 30, cy + Math.round(cardH * 0.42));

      ctx.textAlign = "right";
      ctx.fillStyle = isSelected ? "#38bdf8" : "#94a3b8";
      ctx.font = "bold 13.5px sans-serif";
      ctx.fillText(isSelected ? "SELECTED 已選" : `[${t.num}]`, 18 + cardW - 12, cy + Math.round(cardH * 0.42));

      ctx.textAlign = "left";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "13.5px sans-serif";
      const descLine = i18n.jaDesc ? `${t.desc || ""}  |  ${i18n.jaDesc}` : (t.desc || "");
      ctx.fillText(descLine, 30, cy + Math.round(cardH * 0.80), cardW - 24);

      setup.uiBoxes.push({ x: 18, y: cy, w: cardW, h: cardH, onClick: () => toggleTraitSelection(traitId) });
    });

    // Bottom START & HOW TO PLAY Buttons
    ctx.textAlign = "center";
    if (tallPortrait) {
      const startY = ch - 114;
      const startH = 50;
      ctx.fillStyle = ready ? "#16a34a" : "#334155";
      ctx.fillRect(18, startY, cardW, startH);
      ctx.strokeStyle = ready ? "#86efac" : "#475569";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(18, startY, cardW, startH);
      ctx.fillStyle = ready ? "#ffffff" : "#94a3b8";
      ctx.font = "bold 17.5px sans-serif";
      ctx.fillText(
        ready ? `START ${activeBook.bookNo}  |  開始尋寶  |  冒険開始` : `SELECT ${needed} TRAIT(S)  |  請選 ${needed} 項特質`,
        halfW, startY + 31
      );
      if (ready) {
        setup.uiBoxes.push({ x: 18, y: startY, w: cardW, h: startH, onClick: () => startStageWithSelectedTraits() });
      }

      const howY = ch - 56;
      const howH = 40;
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(18, howY, cardW, howH);
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = 2;
      ctx.strokeRect(18, howY, cardW, howH);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText("HOW TO PLAY [?]  |  玩法說明 ・ 遊び方", halfW, howY + 25);
      setup.uiBoxes.push({
        x: 18, y: howY, w: cardW, h: howH,
        onClick: () => {
          setup.showHowToPlay = true;
          SFX.beep(540, 0.08, "square", 0.07);
        }
      });
    } else {
      const rowY = ch - 66;
      const rowH = 50;
      const howW = 148;
      const startW = cardW - howW - 8;

      ctx.fillStyle = ready ? "#16a34a" : "#334155";
      ctx.fillRect(18, rowY, startW, rowH);
      ctx.strokeStyle = ready ? "#86efac" : "#475569";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(18, rowY, startW, rowH);
      ctx.fillStyle = ready ? "#ffffff" : "#94a3b8";
      ctx.font = "bold 16.5px sans-serif";
      ctx.fillText(
        ready ? `START ${activeBook.bookNo}  |  開始尋寶` : `請選 ${needed} 項特質`,
        18 + startW * 0.5, rowY + 31
      );
      if (ready) {
        setup.uiBoxes.push({ x: 18, y: rowY, w: startW, h: rowH, onClick: () => startStageWithSelectedTraits() });
      }

      const howX = 18 + startW + 8;
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(howX, rowY, howW, rowH);
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = 2;
      ctx.strokeRect(howX, rowY, howW, rowH);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText("玩法說明 [?]", howX + howW * 0.5, rowY + 31);
      setup.uiBoxes.push({
        x: howX, y: rowY, w: howW, h: rowH,
        onClick: () => {
          setup.showHowToPlay = true;
          SFX.beep(540, 0.08, "square", 0.07);
        }
      });
    }

    ctx.textAlign = "left";
    return;
  }

  // Landscape (984 x 621)
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.fillRect(24, 12, cw - 48, ch - 24);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(24, 12, cw - 48, ch - 24);

  const bookBtnX = 38;
  const bookBtnY = 18;
  const bookBtnW = 242;
  const bookBtnH = 30;

  ctx.save();
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(bookBtnX, bookBtnY, bookBtnW, bookBtnH);
  ctx.strokeStyle = activeBook.themeColor || "#facc15";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(bookBtnX, bookBtnY, bookBtnW, bookBtnH);

  ctx.fillStyle = activeBook.themeColor || "#facc15";
  ctx.font = "bold 13.5px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`◀ 換冊: ${activeBook.bookNo} ${activeBook.titleZh}`, bookBtnX + bookBtnW * 0.5, bookBtnY + 20);
  ctx.restore();

  setup.uiBoxes.push({
    x: bookBtnX, y: bookBtnY, w: bookBtnW, h: bookBtnH,
    onClick: () => {
      game.state = "BOOK_SELECT";
      game.bookRingOffset = 0;
      SFX.beep(480, 0.08, "triangle", 0.07);
    }
  });

  const titleCenterX = 564;
  ctx.textAlign = "center";
  ctx.fillStyle = "#facc15";
  ctx.font = "bold 20.5px sans-serif";
  const titleText = "UNBOUND SEEKERS  無界尋寶錄";
  ctx.fillText(titleText, titleCenterX, 39);

  if (typeof drawGameBadge === "function") {
    const titleHalfW = ctx.measureText(titleText).width * 0.5;
    const miniBadgeSize = 34;
    const badgeOffsetX = titleHalfW + miniBadgeSize * 0.5 + 8;
    drawGameBadge(titleCenterX - badgeOffsetX, 35, miniBadgeSize, 0.96);
    drawGameBadge(titleCenterX + badgeOffsetX, 35, miniBadgeSize, 0.96);
  }

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "bold 12.5px sans-serif";
  ctx.fillText(
    `ASDW: 移動  |  左鍵: ${GUN_BURST_COUNT}連發槍  |  右鍵: 骨頭  |  F: 頂帽大炮  |  [?]: 玩法說明`,
    halfW, 64
  );

  const diffBtns = [
    { id: "NORMAL",   label: "NORMAL  普通  ノーマル (1) [N]",         x: 38,  y: 76, w: 296, h: 38 },
    { id: "HARD",     label: "HARD  困難  ハード (3) [H]",             x: 344, y: 76, w: 296, h: 38 },
    { id: "ULTIMATE", label: "ULTIMATE  極限  アルティメット (5) [U]", x: 650, y: 76, w: 296, h: 38 }
  ];

  for (const b of diffBtns) {
    const active = setup.difficulty === b.id;
    ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#c026d3" : "#eab308") : "#1e293b";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = active ? "#fef08a" : "#64748b";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);

    ctx.fillStyle = active ? (b.id === "ULTIMATE" ? "#ffffff" : "#0f172a") : "#f8fafc";
    ctx.font = "bold 13.5px sans-serif";
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 24);

    setup.uiBoxes.push({ x: b.x, y: b.y, w: b.w, h: b.h, onClick: () => setDifficulty(b.id) });
  }

  const cardW = 636;
  const cardH = 72;
  const startX = 38;
  const startY = 124;
  const gapY = 7;

  TRAIT_ORDER.forEach((traitId, idx) => {
    const t = traitsConfig.traits[traitId];
    if (!t) return;
    const cx = startX;
    const cy = startY + idx * (cardH + gapY);
    const isSelected = setup.selected.includes(traitId);
    const i18n = UI_I18N.traits[traitId] || { ja: "", jaAnchor: t.anchor, jaDesc: "" };

    ctx.fillStyle = isSelected ? "rgba(30, 58, 138, 0.95)" : "rgba(30, 41, 59, 0.92)";
    ctx.fillRect(cx, cy, cardW, cardH);
    ctx.strokeStyle = isSelected ? "#facc15" : "#475569";
    ctx.lineWidth = isSelected ? 2.8 : 1.6;
    ctx.strokeRect(cx, cy, cardW, cardH);

    ctx.textAlign = "left";
    ctx.fillStyle = isSelected ? "#facc15" : "#f8fafc";
    ctx.font = "bold 18.5px sans-serif";
    const jaTag = i18n.ja ? ` / ${i18n.ja}` : "";
    ctx.fillText(`${t.num}. ${t.zhName} / ${t.en}${jaTag} (${t.anchor})`, cx + 14, cy + 28);

    ctx.textAlign = "right";
    ctx.fillStyle = isSelected ? "#38bdf8" : "#94a3b8";
    ctx.font = "bold 13.5px sans-serif";
    ctx.fillText(isSelected ? "SELECTED 已選" : `[${t.num}]`, cx + cardW - 14, cy + 27);

    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "14px sans-serif";
    const descLine = i18n.jaDesc ? `${t.desc || ""}  |  ${i18n.jaDesc}` : (t.desc || "");
    ctx.fillText(descLine, cx + 14, cy + 56);

    setup.uiBoxes.push({ x: cx, y: cy, w: cardW, h: cardH, onClick: () => toggleTraitSelection(traitId) });
  });

  const needed = requiredTraitCount();
  const ready = setup.selected.length === needed;
  const preview = buildHunterIdentity(setup.selected);
  const remain = needed - setup.selected.length;

  const prevX = 686;
  const prevY = 124;
  const prevW = 260;
  const prevH = 388;

  ctx.fillStyle = "#f5f1e6";
  ctx.fillRect(prevX, prevY, prevW, prevH);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(prevX, prevY, prevW, prevH);

  ctx.strokeStyle = "rgba(130, 145, 165, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let ly = prevY + 40; ly < prevY + 278; ly += 22) {
    ctx.moveTo(prevX + 12, ly);
    ctx.lineTo(prevX + prevW - 12, ly);
  }
  ctx.stroke();

  const previewFloorY = prevY + 272;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(prevX + 16, previewFloorY, prevW - 32, 6);

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(prevX, prevY, prevW, 28);
  ctx.fillStyle = "#facc15";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PREVIEW 預覽 プレビュー", prevX + prevW / 2, prevY + 19);

  const nowSec = performance.now() / 1000;
  const previewStats = computeHunterStats(setup.selected);
  const previewBob = Math.sin(nowSec * 3.2) * 1.5;
  drawLayeredCharacter(prevX + prevW / 2, previewFloorY + previewBob, 2.8, previewStats.active, nowSec, {
    facing: 1,
    showPuff: previewStats.active.asthma,
    selectedOrder: previewStats.selectedOrder,
    showAimGun: true,
    localAimAngle: 0
  });

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(prevX + 8, prevY + 286, prevW - 16, 94);
  ctx.fillStyle = ready ? "#facc15" : "#94a3b8";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(ready ? `${preview.zhName} (${preview.anchors})` : `${preview.zhName} / 探索者`, prevX + prevW / 2, prevY + 314);

  ctx.fillStyle = ready ? "#38bdf8" : "#94a3b8";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText(ready ? `${preview.enName} [${preview.code}]` : `PICK 選 選択: ${remain} MORE`, prevX + prevW / 2, prevY + 340);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(`SPD 速度:${Math.round(previewStats.walkSpeed)}   HP 生命:${previewStats.maxHp}`, prevX + prevW / 2, prevY + 365);

  const btnX = startX;
  const btnY = 524;
  const btnW = cardW;
  const btnH = 66;
  ctx.fillStyle = ready ? "#16a34a" : "#334155";
  ctx.fillRect(btnX, btnY, btnW, btnH);
  ctx.strokeStyle = ready ? "#86efac" : "#475569";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(btnX, btnY, btnW, btnH);

  ctx.fillStyle = ready ? "#ffffff" : "#94a3b8";
  ctx.font = "bold 18.5px sans-serif";
  ctx.fillText(
    ready
      ? `START ${activeBook.bookNo}  |  開始尋寶  |  冒険開始   [ENTER]`
      : `SELECT ${needed} TRAIT(S)  |  請選 ${needed} 項特質  |  特性を ${needed} つ選択`,
    btnX + btnW / 2, btnY + 40
  );

  if (ready) {
    setup.uiBoxes.push({ x: btnX, y: btnY, w: btnW, h: btnH, onClick: () => startStageWithSelectedTraits() });
  }

  const howX = prevX;
  const howY = 524;
  const howW = prevW;
  const howH = 66;

  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(howX, howY, howW, howH);
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 2.2;
  ctx.strokeRect(howX, howY, howW, howH);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 16.5px monospace";
  ctx.fillText("HOW TO PLAY [?]", howX + howW / 2, howY + 28);

  ctx.fillStyle = "#fef08a";
  ctx.font = "bold 14.5px sans-serif";
  ctx.fillText("玩法說明 ・ 遊び方", howX + howW / 2, howY + 51);

  setup.uiBoxes.push({
    x: howX, y: howY, w: howW, h: howH,
    onClick: () => {
      setup.showHowToPlay = true;
      SFX.beep(540, 0.08, "square", 0.07);
    }
  });
  ctx.textAlign = "left";
}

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
