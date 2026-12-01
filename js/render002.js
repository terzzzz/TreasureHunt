// js/render002.js //
"use strict";

// ============================================================================
// 1. SNOW PEAK ATMOSPHERE & FALLING SNOW SYSTEM
// ============================================================================
const SNOW_SYSTEM = {
  flakes: [],
  initialized: false,

  init(worldW, worldH) {
    this.flakes.length = 0;
    const count = 95;
    for (let i = 0; i < count; i++) {
      this.flakes.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        r: 1.2 + Math.random() * 2.4,
        vy: 26 + Math.random() * 44,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 10 + Math.random() * 18,
        alpha: 0.45 + Math.random() * 0.45
      });
    }
    this.initialized = true;
  },

  step(dt, worldW, worldH, windVx = -10) {
    if (!this.initialized) this.init(worldW, worldH);
    for (const f of this.flakes) {
      f.driftPhase += dt * 1.8;
      f.x += (windVx + Math.sin(f.driftPhase) * f.driftAmp) * dt;
      f.y += f.vy * dt;

      if (f.y > worldH + 6) {
        f.y = -6;
        f.x = Math.random() * worldW;
      }
      if (f.x < -8) f.x += worldW + 16;
      else if (f.x > worldW + 8) f.x -= worldW + 16;
    }
  },

  draw(ctx, camX, camY, viewW, viewH) {
    if (!this.initialized) return;
    ctx.save();
    for (const f of this.flakes) {
      if (f.x < camX - 10 || f.x > camX + viewW + 10 || f.y < camY - 10 || f.y > camY + viewH + 10) continue;
      ctx.fillStyle = `rgba(248, 250, 252, ${f.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
};

function drawStage002SnowBackdrop(ctx, scr, worldW, worldH) {
  // Crisp cold alpine wash over ruled notebook paper
  const skyGrad = ctx.createLinearGradient(0, 0, 0, worldH);
  skyGrad.addColorStop(0, "rgba(224, 242, 254, 0.42)");
  skyGrad.addColorStop(0.55, "rgba(241, 245, 249, 0.22)");
  skyGrad.addColorStop(1, "rgba(203, 213, 225, 0.35)");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, worldW, worldH);

  // Distant ink-sketch mountain peaks
  ctx.save();
  ctx.fillStyle = "rgba(148, 163, 184, 0.20)";
  ctx.strokeStyle = "rgba(71, 85, 105, 0.35)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, worldH * 0.72);
  ctx.lineTo(130, worldH * 0.38);
  ctx.lineTo(250, worldH * 0.62);
  ctx.lineTo(390, worldH * 0.28);
  ctx.lineTo(540, worldH * 0.60);
  ctx.lineTo(690, worldH * 0.34);
  ctx.lineTo(worldW, worldH * 0.66);
  ctx.lineTo(worldW, worldH);
  ctx.lineTo(0, worldH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snow caps on distant peaks
  ctx.fillStyle = "rgba(248, 250, 252, 0.65)";
  const peaks = [
    { x: 130, y: worldH * 0.38, w: 36, h: 28 },
    { x: 390, y: worldH * 0.28, w: 46, h: 36 },
    { x: 690, y: worldH * 0.34, w: 40, h: 30 }
  ];
  for (const pk of peaks) {
    ctx.beginPath();
    ctx.moveTo(pk.x, pk.y);
    ctx.lineTo(pk.x - pk.w, pk.y + pk.h);
    ctx.lineTo(pk.x - pk.w * 0.35, pk.y + pk.h * 0.78);
    ctx.lineTo(pk.x, pk.y + pk.h * 0.95);
    ctx.lineTo(pk.x + pk.w * 0.35, pk.y + pk.h * 0.76);
    ctx.lineTo(pk.x + pk.w, pk.y + pk.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawStage002SnowTerrainOverlay(ctx, scr) {
  if (!scr) return;
  ctx.save();

  // Frosted snow caps along solid platforms & ground segments
  for (const s of (scr.solids || [])) {
    if (s.y <= 32 || s.w < 28) continue;
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.w, s.y);
    ctx.lineTo(s.x + s.w, s.y + 6);
    for (let x = s.x + s.w; x >= s.x; x -= 14) {
      const wave = Math.sin(x * 0.18) * 2.5;
      ctx.lineTo(x, s.y + 7 + wave);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sloped snow ramps
  for (const sl of (scr.slopes || [])) {
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sl.x1, sl.y1);
    ctx.lineTo(sl.x2, sl.y2);
    ctx.lineTo(sl.x2, sl.y2 + 16);
    ctx.lineTo(sl.x1, sl.y1 + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright snow crust along slope top edge
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sl.x1, sl.y1 + 1.5);
    ctx.lineTo(sl.x2, sl.y2 + 1.5);
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// 2. YETI BOSS SPRITE SHEET LOADER, AUTO-SLICER & RENDERER
//    (char/yeti001.jpeg = Idle+Walk, char/yeti002.jpeg = 6-frame Slash,
//     char/yeti003.jpeg = 4-frame Both-Arms-Raised Summon)
// ============================================================================
const YETI_SPRITE_BANK = {
  walk:   { src: "char/yeti001.jpeg", img: null, frames: null }, // [0]=idle, [1..3]=walk
  attack: { src: "char/yeti002.jpeg", img: null, frames: null }, // [0..5]=melee slash ([3]=hit)
  summon: { src: "char/yeti003.jpeg", img: null, frames: null }  // [0..3]=arms raised ([2]=summon)
};

function initYetiSpriteBank() {
  for (const key of Object.keys(YETI_SPRITE_BANK)) {
    const entry = YETI_SPRITE_BANK[key];
    if (!entry.img) {
      const img = new Image();
      img.src = entry.src;
      entry.img = img;
    }
    if (!entry.frames && entry.img.complete && entry.img.naturalWidth > 0) {
      entry.frames = sliceAndKeyYetiSheet(entry.img);
    }
  }
}

// Removes outer white JPEG background via border flood-fill and auto-crops every sprite frame
function sliceAndKeyYetiSheet(img) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  wctx.drawImage(img, 0, 0);

  const imgData = wctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx) => {
    const p = idx * 4;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    return minC >= 232 && (maxC - minC) <= 18;
  };

  // Seed flood-fill from outer border pixels so interior white fur highlights stay intact
  for (let x = 0; x < w; x++) {
    const topIdx = x;
    const botIdx = (h - 1) * w + x;
    if (!visited[topIdx] && isNearWhite(topIdx)) { visited[topIdx] = 1; queue[tail++] = topIdx; }
    if (!visited[botIdx] && isNearWhite(botIdx)) { visited[botIdx] = 1; queue[tail++] = botIdx; }
  }
  for (let y = 0; y < h; y++) {
    const leftIdx = y * w;
    const rightIdx = y * w + (w - 1);
    if (!visited[leftIdx] && isNearWhite(leftIdx)) { visited[leftIdx] = 1; queue[tail++] = leftIdx; }
    if (!visited[rightIdx] && isNearWhite(rightIdx)) { visited[rightIdx] = 1; queue[tail++] = rightIdx; }
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;

    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && !visited[idx - 1] && isNearWhite(idx - 1)) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
    if (x < w - 1 && !visited[idx + 1] && isNearWhite(idx + 1)) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
    if (y > 0 && !visited[idx - w] && isNearWhite(idx - w)) { visited[idx - w] = 1; queue[tail++] = idx - w; }
    if (y < h - 1 && !visited[idx + w] && isNearWhite(idx + w)) { visited[idx + w] = 1; queue[tail++] = idx + w; }
  }

  // Soft 1px edge feathering on remaining opaque pixels touching cleared background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
        const p = idx * 4;
        const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
        if (lum > 205) {
          data[p + 3] = Math.max(0, Math.round((255 - lum) * 3.2));
        }
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  // Detect horizontal row bands (1 row for walk/summon, 2 rows for 6-frame attack)
  const rowHasInk = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    let count = 0;
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 24) count++;
    }
    if (count >= 8) rowHasInk[y] = 1;
  }

  const rowBands = [];
  let inRow = false;
  let rStart = 0;
  for (let y = 0; y < h; y++) {
    if (rowHasInk[y] && !inRow) {
      inRow = true;
      rStart = y;
    } else if (!rowHasInk[y] && inRow) {
      inRow = false;
      if (y - rStart >= 24) rowBands.push({ y0: rStart, y1: y - 1 });
    }
  }
  if (inRow && h - rStart >= 24) rowBands.push({ y0: rStart, y1: h - 1 });

  // Within each row band, extract each sprite component left-to-right
  const frames = [];
  for (const band of rowBands) {
    const colHasInk = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      let count = 0;
      for (let y = band.y0; y <= band.y1; y++) {
        if (data[(y * w + x) * 4 + 3] > 24) count++;
      }
      if (count >= 6) colHasInk[x] = 1;
    }

    let inCol = false;
    let cStart = 0;
    for (let x = 0; x < w; x++) {
      if (colHasInk[x] && !inCol) {
        inCol = true;
        cStart = x;
      } else if (!colHasInk[x] && inCol) {
        inCol = false;
        if (x - cStart >= 20) {
          const cropped = extractCroppedYetiFrame(work, data, w, cStart, band.y0, x - 1, band.y1);
          if (cropped) frames.push(cropped);
        }
      }
    }
    if (inCol && w - cStart >= 20) {
      const cropped = extractCroppedYetiFrame(work, data, w, cStart, band.y0, w - 1, band.y1);
      if (cropped) frames.push(cropped);
    }
  }

  return frames;
}

function extractCroppedYetiFrame(sourceCanvas, data, sheetW, x0, y0, x1, y1) {
  let minX = x1, maxX = x0, minY = y1, maxY = y0;
  let found = false;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (data[(y * sheetW + x) * 4 + 3] > 24) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!found) return null;

  const fw = maxX - minX + 1;
  const fh = maxY - minY + 1;
  const frameCanvas = document.createElement("canvas");
  frameCanvas.width = fw;
  frameCanvas.height = fh;
  frameCanvas.getContext("2d").drawImage(sourceCanvas, minX, minY, fw, fh, 0, 0, fw, fh);

  // Measure horizontal foot center in the bottom 18% so wide slashes/arms don't shift stance
  const footStartY = Math.max(minY, maxY - Math.round(fh * 0.18));
  let sumFootX = 0;
  let footPixels = 0;
  for (let y = footStartY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (data[(y * sheetW + x) * 4 + 3] > 40) {
        sumFootX += (x - minX);
        footPixels++;
      }
    }
  }
  const footCenterX = footPixels > 0 ? (sumFootX / footPixels) : (fw * 0.5);

  return { canvas: frameCanvas, w: fw, h: fh, footCenterX };
}

function drawYetiBoss(ctx, e) {
  initYetiSpriteBank();

  const cx = e.x + e.w * 0.5;
  const bottomY = e.y + e.h;
  const facing = e.facing || 1;
  const state = e.aiState || "IDLE";
  const walkFrames = YETI_SPRITE_BANK.walk.frames;
  const attackFrames = YETI_SPRITE_BANK.attack.frames;
  const summonFrames = YETI_SPRITE_BANK.summon.frames;

  // Pick exact sprite frame based on current state
  let frameObj = null;
  if (state === "MELEE" && attackFrames && attackFrames.length > 0) {
    const idx = Math.max(0, Math.min(attackFrames.length - 1, e.attackFrame || 0));
    frameObj = attackFrames[idx];
  } else if (state === "SUMMON" && summonFrames && summonFrames.length > 0) {
    const idx = Math.max(0, Math.min(summonFrames.length - 1, e.summonFrame || 0));
    frameObj = summonFrames[idx];
  } else if (walkFrames && walkFrames.length > 0) {
    const isMoving = (state === "PATROL" || state === "CHASE") && Math.abs(e.vx || 0) > 4;
    if (isMoving && walkFrames.length >= 4) {
      const walkCycle = [1, 2, 3, 2];
      const step = Math.floor((e.animTimer || 0) * 4.5) % walkCycle.length;
      frameObj = walkFrames[walkCycle[step]];
    } else {
      frameObj = walkFrames[0]; // Frame 0 = idle stance
    }
  }

  ctx.save();
  ctx.translate(cx, bottomY);

  // Ground contact shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, -2, e.w * 0.54, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Source sprites face RIGHT (+1); mirror horizontally when facing left (-1)
  ctx.scale(facing, 1);

  if (frameObj) {
    // Normalize scale to Idle Frame 0's height so raised arms & ice slashes keep natural proportions
    const baseHeight = (walkFrames && walkFrames[0]) ? walkFrames[0].h : frameObj.h;
    const scale = Math.max(e.h * 1.12, 108) / Math.max(1, baseHeight);
    const drawW = frameObj.w * scale;
    const drawH = frameObj.h * scale;
    const drawX = -frameObj.footCenterX * scale;
    const drawY = -drawH + 2;

    if ((e.hurtTimer || 0) > 0) {
      ctx.filter = "brightness(1.55) sepia(0.35)";
    }
    ctx.drawImage(frameObj.canvas, drawX, drawY, drawW, drawH);
    ctx.filter = "none";
  } else {
    // Brief fallback silhouette while JPEGs finish initial decode
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.fillRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
    ctx.strokeRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
  }

  ctx.restore();

  // Spinning daze stars when < 30% HP stun triggers
  if ((e.stunTimer || 0) > 0) {
    ctx.save();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    const spin = game.elapsedTime * 7;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 18, e.y - 12 + Math.sin(a) * 5, 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ============================================================================
// 3. STAGE 002 ENEMIES (Yeti Hand, Frost Wolf, Alpha Wolf, Snow Bowman)
// ============================================================================
function drawYetiHand(ctx, e) {
  const cx = e.x + e.w * 0.5;
  const bottomY = e.y + e.h;
  const state = e.aiState || "IDLE";
  const facing = e.facing || -1;
  const hurtFlash = (e.hurtTimer || 0) > 0;

  ctx.save();
  ctx.translate(cx, bottomY);

  // Ground fissure crack
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, -1);
  ctx.lineTo(-6, -4);
  ctx.lineTo(4, 0);
  ctx.lineTo(15, -3);
  ctx.stroke();

  if (state === "IDLE") {
    // Subtle trembling snow mound before ambush triggers
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.ellipse(0, -3, 12, 4, 0, Math.PI, 0);
    ctx.fill();
    ctx.restore();
    return;
  }

  const windup = e.windupSec || 2.2;
  const emergeProgress = state === "EMERGE"
    ? Math.max(0.15, 1 - (e.aiTimer || 0) / Math.max(0.1, windup))
    : 1.0;

  const tremorX = state === "EMERGE" ? Math.sin(game.elapsedTime * 42) * 2.2 : 0;
  const reachH = e.h * emergeProgress;

  ctx.translate(tremorX, 0);
  ctx.scale(facing, 1);

  // Pale frost-blue forearm & 4-clawed hand
  ctx.fillStyle = hurtFlash ? "#fecaca" : "#cbd5e1";
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(-9, -reachH * 0.65);
  ctx.lineTo(-12, -reachH * 0.85);
  ctx.lineTo(-6, -reachH);
  ctx.lineTo(0, -reachH * 0.92);
  ctx.lineTo(6, -reachH);
  ctx.lineTo(12, -reachH * 0.84);
  ctx.lineTo(8, -reachH * 0.60);
  ctx.lineTo(7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp ice claws
  ctx.fillStyle = "#f8fafc";
  const clawTips = [-10, -4, 3, 9];
  for (const tx of clawTips) {
    ctx.beginPath();
    ctx.moveTo(tx - 1.5, -reachH * 0.92);
    ctx.lineTo(tx + 2, -reachH - 5);
    ctx.lineTo(tx + 2.5, -reachH * 0.90);
    ctx.closePath();
    ctx.fill();
  }

  // Strike flash arc
  if ((e.strikeFlashTimer || 0) > 0) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(6, -reachH * 0.75, 18, -0.9, 0.9);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFrostWolf(ctx, e) {
  const isAlpha = e.kind === "alpha_wolf";
  const cx = e.x + e.w * 0.5;
  const bottomY = e.y + e.h;
  const facing = e.facing || -1;
  const state = e.aiState || "PATROL";
  const hurtFlash = (e.hurtTimer || 0) > 0;
  const stride = Math.sin((e.animTimer || 0) * 1.4);

  const bodyColor = hurtFlash ? "#fecaca" : (isAlpha ? "#cbd5e1" : "#f1f5f9");
  const maneColor = hurtFlash ? "#fee2e2" : (isAlpha ? "#64748b" : "#94a3b8");
  const eyeColor = isAlpha ? "#ef4444" : "#0284c7";

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(facing, 1);

  // Ground shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, -2, e.w * 0.48, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (state === "ROAR") {
    ctx.rotate(-0.22);
  } else if (state === "LEAP") {
    ctx.rotate(-0.15);
  }

  // Bushy tail
  ctx.fillStyle = maneColor;
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-e.w * 0.42, -e.h * 0.55);
  ctx.quadraticCurveTo(-e.w * 0.68, -e.h * 0.75, -e.w * 0.62, -e.h * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs
  const legXs = [-13, -6, 8, 14];
  legXs.forEach((lx, idx) => {
    const swing = (idx % 2 === 0 ? stride : -stride) * (state === "LEAP" ? 7 : 5);
    ctx.fillStyle = idx < 2 ? maneColor : bodyColor;
    ctx.fillRect(lx + swing - 2.5, -14, 5, 14);
    ctx.strokeRect(lx + swing - 2.5, -14, 5, 14);
  });

  // Torso
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.roundRect(-e.w * 0.44, -e.h * 0.74, e.w * 0.84, e.h * 0.46, 8);
  ctx.fill();
  ctx.stroke();

  // Spiky frost mane (larger on Silver Alpha Wolf)
  ctx.fillStyle = maneColor;
  ctx.beginPath();
  ctx.moveTo(2, -e.h * 0.86);
  ctx.lineTo(16, -e.h * 0.80);
  ctx.lineTo(18, -e.h * 0.44);
  ctx.lineTo(0, -e.h * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head & snout
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(10, -e.h * 0.84);
  ctx.lineTo(25, -e.h * 0.66);
  ctx.lineTo(24, -e.h * 0.50);
  ctx.lineTo(10, -e.h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pointed ear
  ctx.fillStyle = maneColor;
  ctx.beginPath();
  ctx.moveTo(11, -e.h * 0.82);
  ctx.lineTo(13, -e.h * 1.04);
  ctx.lineTo(17, -e.h * 0.80);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing eye
  ctx.fillStyle = eyeColor;
  ctx.fillRect(16, -e.h * 0.72, 3.5, 3);

  ctx.restore();
}

function drawSnowBowman(ctx, e) {
  const cx = e.x + e.w * 0.5;
  const bottomY = e.y + e.h;
  const facing = e.facing || -1;
  const state = e.aiState || "IDLE";
  const hurtFlash = (e.hurtTimer || 0) > 0;

  // Aim bow angle toward hero when drawing/aiming
  const originX = cx;
  const originY = e.y + e.h * 0.36;
  const targetX = hero.x + hero.w * 0.5;
  const targetY = hero.y + hero.h * 0.45;
  const dx = targetX - originX;
  const dy = targetY - originY;
  const maxPitch = Math.PI * 0.38;
  const rawPitch = Math.atan2(dy, Math.max(12, Math.abs(dx)));
  const aimPitch = (state === "DRAW1" || state === "DRAW2" || state === "AIM" || state === "FIRE")
    ? Math.max(-maxPitch, Math.min(maxPitch, rawPitch))
    : 0;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(facing, 1);

  // Shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, -2, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots & legs
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-8, -16, 6, 16);
  ctx.fillRect(2, -16, 6, 16);

  // Fur-trimmed winter cloak
  ctx.fillStyle = hurtFlash ? "#fecaca" : "#334155";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(-9, -38);
  ctx.lineTo(9, -38);
  ctx.lineTo(12, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White fur collar & hood
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(0, -42, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes inside hood
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(3, -44, 4, 2.5);

  // Angled Crossbow / Recurve Bow
  ctx.save();
  ctx.translate(4, -32);
  ctx.rotate(aimPitch);

  const pullBack = state === "DRAW1" ? -4 : (state === "DRAW2" ? -8 : (state === "AIM" ? -11 : 0));

  // Bow limbs
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(6, 0, 15, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // Bowstring
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(8, -14);
  ctx.lineTo(8 + pullBack, 0);
  ctx.lineTo(8, 14);
  ctx.stroke();

  // Knocked ice arrow during draw/aim states
  if (state === "DRAW1" || state === "DRAW2" || state === "AIM") {
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8 + pullBack, 0);
    ctx.lineTo(26 + pullBack, 0);
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(29 + pullBack, 0);
    ctx.lineTo(24 + pullBack, -3);
    ctx.lineTo(24 + pullBack, 3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

function drawStage002Projectile(ctx, proj) {
  if (!proj) return;
  if (proj.kind === "arrow" || proj.type === "arrow") {
    const cx = proj.x + (proj.w || 28) * 0.5;
    const cy = proj.y + (proj.h || 6) * 0.5;
    const ang = proj.angle ?? Math.atan2(proj.vy || 0, proj.vx || 1);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    // Arrow shaft
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(11, 0);
    ctx.stroke();

    // Fletching feathers
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-13, 0); ctx.lineTo(-16, -3.5);
    ctx.moveTo(-13, 0); ctx.lineTo(-16, 3.5);
    ctx.stroke();

    // Ice arrowhead
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#0369a1";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(8, -3.8);
    ctx.lineTo(8, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

// ============================================================================
// 4. STAGE 002 ENEMY DISPATCHER
// ============================================================================
function drawStage002Enemy(ctx, e) {
  if (!e || !e.alive) return false;

  if (typeof isSnowPeakYetiBoss === "function" && isSnowPeakYetiBoss(e)) {
    drawYetiBoss(ctx, e);
    return true;
  }

  if (e.kind === "yeti_hand") {
    drawYetiHand(ctx, e);
    return true;
  }

  if (e.kind === "wolf" || e.kind === "alpha_wolf") {
    drawFrostWolf(ctx, e);
    return true;
  }

  if (e.kind === "bowman") {
    drawSnowBowman(ctx, e);
    return true;
  }

  return false;
}

// ============================================================================
// 5. REGISTER STAGE 002 RENDERER FOR js/render.js
// ============================================================================
window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};
window.STAGE_RENDERERS["002"] = {
  isDarkDungeon() {
    return true;
  },
  drawBack(scr) {
    drawNotebookPaperBase(scr, true, null);
    drawStage002SnowBackdrop(ctx, scr, game.worldW, game.worldH);
  },
  drawLandscape(scr) {
    drawSharedSolidsAndLadders(scr, { dark: true, snow: true });
    drawStage002SnowTerrainOverlay(ctx, scr);
    drawNotebookHeaderOverlay(true, "SNOW PEAK 寒霜雪峰 吹雪の山頂", "#7dd3fc");
  },
  drawFront(scr) {
    SNOW_SYSTEM.step(DT, game.worldW, game.worldH, -12);
    SNOW_SYSTEM.draw(ctx, 0, 0, W, H);
  },
  drawPickup(p, bob, isDarkDungeon) {
    return false;
  },
  drawEnemy(e, isDarkDungeon) {
    return drawStage002Enemy(ctx, e);
  },
  drawProjectile(proj) {
    if (proj && (proj.kind === "arrow" || proj.type === "arrow")) {
      drawStage002Projectile(ctx, proj);
      return true;
    }
    return false;
  }
};