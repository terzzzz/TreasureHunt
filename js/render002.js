// js/render002.js //
"use strict";

// Raw wolf & bowman sprites face left (-1); only wolves mirror-image when facing right (+1)
const WOLF_SPRITE_NATIVE_FACING = -1;
const BOWMAN_SPRITE_NATIVE_FACING = 1;

function drawFlippedOrNormal(ctx, drawable, x, y, w, h, flipX) {
  if (!drawable) return;
  ctx.save();
  if (flipX) {
    ctx.translate(Math.round(x + w), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(drawable, 0, 0, Math.round(w), Math.round(h));
  } else {
    ctx.drawImage(drawable, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  ctx.restore();
}

function drawSnowParticles(ctx, pool) {
  if (!Array.isArray(pool)) return;
  ctx.save();
  for (const f of pool) {
    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStage002Background(ctx, scr, worldW, worldH) {
  const tplKey = scr.bgTemplate || "bg001";
  const bgImg = (typeof STAGE_002_BG_TEMPLATES !== "undefined")
    ? STAGE_002_BG_TEMPLATES[tplKey]
    : null;

  if (bgImg && bgImg.loaded) {
    ctx.drawImage(bgImg, 0, 0, worldW, worldH);
    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
    ctx.fillRect(0, 0, worldW, worldH);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, worldH);
    grad.addColorStop(0, "#1e293b");
    grad.addColorStop(0.55, "#475569");
    grad.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, worldW, worldH);
  }
}

function drawBottomlessChasmAbyss(ctx, scr, worldW, worldH) {
  const abyssGrad = ctx.createLinearGradient(0, worldH - 46, 0, worldH);
  abyssGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
  abyssGrad.addColorStop(0.55, "rgba(15, 23, 42, 0.58)");
  abyssGrad.addColorStop(1, "rgba(2, 6, 23, 0.92)");
  ctx.fillStyle = abyssGrad;
  ctx.fillRect(0, worldH - 46, worldW, 46);

  const floorY = worldH - 34;
  ctx.save();
  ctx.fillStyle = "rgba(186, 230, 253, 0.24)";
  for (let x = 32; x < worldW - 32; x += 24) {
    const hasFloor = (scr.solids || []).some(
      s => s.y >= floorY - 8 && x >= s.x && x <= s.x + s.w
    );
    if (!hasFloor) {
      ctx.beginPath();
      ctx.moveTo(x - 7, worldH);
      ctx.lineTo(x, worldH - 13);
      ctx.lineTo(x + 7, worldH);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// Trims transparent/light-gray top scan margin above the dark snow crust outline so characters stand flush on the snow
function getAlignedSnowPathSprite() {
  const holder = (typeof STAGE_002_PATH_SPRITE !== "undefined" && STAGE_002_PATH_SPRITE.loaded)
    ? STAGE_002_PATH_SPRITE
    : ((typeof STAGE_002_PATH2_SPRITE !== "undefined" && STAGE_002_PATH2_SPRITE.loaded)
      ? STAGE_002_PATH2_SPRITE
      : null);
  if (!holder || !holder.canvas) return null;
  if (holder._alignedCanvas) return holder._alignedCanvas;

  const src = holder.canvas;
  const w = src.width;
  const h = src.height;
  if (w <= 0 || h <= 0) return src;

  try {
    const probe = document.createElement("canvas");
    probe.width = w;
    probe.height = h;
    const pctx = probe.getContext("2d");
    pctx.drawImage(src, 0, 0);
    const imgData = pctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Strip any light scan background above the top ink outline of the snow crust in each column
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        const p = (y * w + x) * 4;
        const a = d[p + 3];
        if (a === 0) continue;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const isLightMargin = r > 224 && g > 224 && b > 224 && Math.abs(r - b) < 20;
        if (isLightMargin) {
          d[p + 3] = 0;
        } else {
          break;
        }
      }
    }
    pctx.putImageData(imgData, 0, 0);

    const colTops = [];
    let maxY = 0;
    for (let x = 0; x < w; x++) {
      let foundTop = -1;
      for (let y = 0; y < h; y++) {
        if (d[(y * w + x) * 4 + 3] > 64) {
          if (foundTop === -1) foundTop = y;
          if (y > maxY) maxY = y;
        }
      }
      if (foundTop !== -1) colTops.push(foundTop);
    }

    if (colTops.length > 0 && maxY > 0) {
      colTops.sort((a, b) => a - b);
      const crustTopY = colTops[Math.floor(colTops.length * 0.5)];
      const cropH = Math.max(8, maxY - crustTopY + 1);
      const trimmed = document.createElement("canvas");
      trimmed.width = w;
      trimmed.height = cropH;
      trimmed.getContext("2d").drawImage(probe, 0, crustTopY, w, cropH, 0, 0, w, cropH);
      holder._alignedCanvas = trimmed;
      return trimmed;
    }
  } catch (_) {}

  holder._alignedCanvas = src;
  return src;
}

function drawStage002Terrain(ctx, scr, worldW, worldH) {
  const pathSprite = getAlignedSnowPathSprite();

  // 1. Diagonal Snow Slopes & Ground Paths (with Stages/002/path.jpg texture aligned flush to collision surface)
  for (const sl of (scr.slopes || [])) {
    const spanW = sl.x2 - sl.x1;
    if (spanW <= 0) continue;
    const slopeM = (sl.y2 - sl.y1) / spanW;

    if (pathSprite) {
      const tileH = 44;
      const scale = tileH / Math.max(1, pathSprite.height);
      const tileW = Math.max(48, Math.round(pathSprite.width * scale));

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1 - 5);
      ctx.lineTo(sl.x2, sl.y2 - 5);
      ctx.lineTo(sl.x2, sl.y2 + tileH + 8);
      ctx.lineTo(sl.x1, sl.y1 + tileH + 8);
      ctx.closePath();
      ctx.clip();

      ctx.imageSmoothingEnabled = false;
      for (let tx = sl.x1; tx < sl.x2; tx += tileW) {
        const ty = sl.y1 + (tx - sl.x1) * slopeM - 3;
        ctx.save();
        // Shear vertically so top snow crust follows the slope while icicles hang straight down
        ctx.transform(1, slopeM, 0, 1, tx, ty);
        ctx.drawImage(pathSprite, 0, 0, tileW, tileH);
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = true;
      ctx.restore();
    } else {
      const depth = sl.thickness || 26;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(sl.x2, sl.y2);
      ctx.lineTo(sl.x2, sl.y2 + depth);
      ctx.lineTo(sl.x1, sl.y1 + depth);
      ctx.closePath();

      const rockGrad = ctx.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + depth);
      rockGrad.addColorStop(0, "#bae6fd");
      rockGrad.addColorStop(0.35, "#64748b");
      rockGrad.addColorStop(1, "#334155");
      ctx.fillStyle = rockGrad;
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1 + 2);
      ctx.lineTo(sl.x2, sl.y2 + 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Solid Snow Floors & Frosted Stone Walls
  for (const s of (scr.solids || [])) {
    const isWall = s.h > s.w && s.y < worldH - 40;
    if (isWall) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(s.x - 1, s.y - 2, s.w + 2, 6);
      continue;
    }

    if (s.y <= 32) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = "#e0f2fe";
      for (let ix = s.x + 14; ix < s.x + s.w - 14; ix += 28) {
        ctx.beginPath();
        ctx.moveTo(ix - 5, s.y + s.h);
        ctx.lineTo(ix, s.y + s.h + 12);
        ctx.lineTo(ix + 5, s.y + s.h);
        ctx.closePath();
        ctx.fill();
      }
      continue;
    }

    if (pathSprite && s.w >= 48) {
      const tileH = Math.max(24, Math.min(40, s.h + 10));
      const scale = tileH / pathSprite.height;
      const tileW = Math.max(32, Math.round(pathSprite.width * scale));

      ctx.save();
      ctx.beginPath();
      ctx.rect(s.x, s.y - 4, s.w, tileH + 8);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      for (let tx = s.x; tx < s.x + s.w; tx += tileW) {
        ctx.drawImage(pathSprite, tx, s.y - 3, tileW, tileH);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.restore();
    } else {
      ctx.fillStyle = "#475569";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(s.x, s.y, s.w, Math.min(8, s.h));
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(s.x, s.y + Math.min(8, s.h), s.w, 3);
    }
  }

  // 3. One-way Frosted Snow Bridges
  for (const p of (scr.oneWay || [])) {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(p.x, p.y + 3, p.w, Math.max(6, p.h - 3));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(p.x, p.y + 4, p.w, 2);
  }

  // 4. Red Cliff Warning Stakes at Bottomless Chasm Edges
  for (const st of (scr.cliffStakes || [])) {
    const slopeY = (typeof sampleSlopeFloorY === "function") ? sampleSlopeFloorY(scr, st.x) : null;
    const baseY = slopeY !== null ? slopeY : st.y;
    ctx.save();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(st.x, baseY + 4);
    ctx.lineTo(st.x, baseY - 22);
    ctx.stroke();

    const dir = st.side === "left" ? 1 : -1;
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(st.x, baseY - 22);
    ctx.lineTo(st.x + dir * 11, baseY - 17);
    ctx.lineTo(st.x, baseY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 5. Snow-Dusted Ladders
  for (const l of (scr.ladders || [])) {
    ctx.save();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(l.x + 4, l.y);
    ctx.lineTo(l.x + 4, l.y + l.h);
    ctx.moveTo(l.x + l.w - 4, l.y);
    ctx.lineTo(l.x + l.w - 4, l.y + l.h);
    ctx.stroke();

    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.5;
    for (let ry = l.y + 10; ry < l.y + l.h - 6; ry += 16) {
      ctx.beginPath();
      ctx.moveTo(l.x + 4, ry);
      ctx.lineTo(l.x + l.w - 4, ry);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Exit Portal / Peak Gate
  if (scr.exit) {
    const ex = scr.exit;
    const locked = Boolean(ex.lockedUntilBossDead && !game.bossDefeated);
    ctx.save();
    ctx.fillStyle = locked ? "rgba(239, 68, 68, 0.22)" : "rgba(14, 165, 233, 0.22)";
    ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
    ctx.strokeStyle = locked ? "#f87171" : "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(ex.label || "EXIT", ex.x + ex.w * 0.5, ex.y - 6);
    ctx.restore();
  }
}

function drawWolfEnemy(ctx, e) {
  const sheet = (typeof EXTRA_SPRITES !== "undefined") ? EXTRA_SPRITES[e.kind] : null;
  const frames = sheet && sheet.loaded ? sheet.frames : null;

  let sprite = null;
  if (frames) {
    if (e.aiState === "ROAR" && frames.roar) {
      sprite = frames.roar;
    } else if (e.aiState === "LEAP_WINDUP") {
      sprite = frames.jump1;
    } else if (e.aiState === "LEAP") {
      sprite = (e.vy || 0) < 40 ? frames.jump2 : frames.jump1;
    } else if (e.aiState !== "STUN" && Math.abs(e.vx || 0) > 8) {
      sprite = (Math.floor(e.animTimer || 0) % 2 === 0) ? frames.walk1 : frames.walk2;
    } else {
      sprite = frames.idle;
    }
  }

  // Howl shockwave rings when Silver Alpha Wolf roars
  if (e.aiState === "ROAR") {
    const pulse = ((Date.now() % 450) / 450);
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.42;
    ctx.save();
    ctx.strokeStyle = `rgba(125, 211, 252, ${0.85 * (1 - pulse)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + pulse * 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (sprite) {
    const aspect = sprite.width / Math.max(1, sprite.height);
    const drawH = Math.round(e.h * 1.18);
    const drawW = Math.max(e.w, Math.round(drawH * aspect));
    const drawX = Math.round(e.x + (e.w - drawW) * 0.5);
    const drawY = Math.round(e.y + e.h - drawH);
    const flipX = (e.facing || -1) !== WOLF_SPRITE_NATIVE_FACING;

    ctx.save();
    if (e.hurtTimer > 0) ctx.filter = "brightness(1.85) saturate(1.6)";
    else if ((e.stunTimer || 0) > 0) ctx.filter = "sepia(0.6) brightness(1.25)";
    drawFlippedOrNormal(ctx, sprite, drawX, drawY, drawW, drawH, flipX);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = e.kind === "alpha_wolf" ? "#e2e8f0" : "#93c5fd";
    ctx.fillRect(e.x, e.y + 8, e.w, e.h - 8);
    ctx.fillStyle = "#1e293b";
    const headX = (e.facing || -1) > 0 ? e.x + e.w - 14 : e.x;
    ctx.fillRect(headX, e.y + 2, 14, 14);
    ctx.restore();
  }

  // Mid-leap ice fang / claw slash trail
  if (e.aiState === "LEAP") {
    ctx.save();
    ctx.strokeStyle = e.kind === "alpha_wolf" ? "rgba(224, 242, 254, 0.85)" : "rgba(56, 189, 248, 0.8)";
    ctx.lineWidth = 2.5;
    const frontX = (e.facing || -1) > 0 ? e.x + e.w + 6 : e.x - 6;
    ctx.beginPath();
    ctx.arc(frontX, e.y + e.h * 0.45, 14, -0.7, 0.7);
    ctx.stroke();
    ctx.restore();
  }

  if (e.hp < e.maxHp || e.kind === "alpha_wolf") {
    const barW = e.kind === "alpha_wolf" ? 48 : 38;
    const bx = Math.round(e.x + (e.w - barW) * 0.5);
    const by = Math.round(e.y - 12);
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
    ctx.fillStyle = e.kind === "alpha_wolf" ? "#38bdf8" : "#f87171";
    ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / e.maxHp)), 4);
  }
}

function drawBowmanEnemy(ctx, e) {
  const sheet = (typeof EXTRA_SPRITES !== "undefined") ? EXTRA_SPRITES.bowman : null;
  const frames = sheet && sheet.loaded ? sheet.frames : null;

  let sprite = null;
  if (frames) {
    if (e.aiState === "STUN") sprite = frames.stun || frames.idle;
    else if (e.aiState === "DRAW1") sprite = frames.draw1 || frames.idle;
    else if (e.aiState === "DRAW2") sprite = frames.draw2 || frames.idle;
    else if (e.aiState === "AIM") sprite = frames.aim || frames.idle;
    else if (e.aiState === "FIRE") sprite = frames.fire || frames.idle;
    else sprite = frames.idle;
  }

  if (sprite) {
    const aspect = sprite.width / Math.max(1, sprite.height);
    const drawH = Math.round(e.h * 1.12);
    const drawW = Math.max(e.w, Math.round(drawH * aspect));
    const drawX = Math.round(e.x + (e.w - drawW) * 0.5);
    const drawY = Math.round(e.y + e.h - drawH);
    const flipX = (e.facing || -1) !== BOWMAN_SPRITE_NATIVE_FACING;

    ctx.save();
    if (e.hurtTimer > 0) ctx.filter = "brightness(1.8)";
    drawFlippedOrNormal(ctx, sprite, drawX, drawY, drawW, drawH, flipX);
    ctx.restore();
  } else {
    ctx.fillStyle = "#334155";
    ctx.fillRect(e.x, e.y, e.w, e.h);
  }

  if (e.hp < e.maxHp) {
    const barW = 36;
    const bx = Math.round(e.x + (e.w - barW) * 0.5);
    const by = Math.round(e.y - 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
    ctx.fillStyle = "#f87171";
    ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / e.maxHp)), 4);
  }
}

function drawYetiHandEnemy(ctx, e) {
  const state = e.aiState || "IDLE";
  const groundY = Math.round(e.y + e.h);
  const cx = Math.round(e.x + e.w * 0.5);

  // Subtle snow crack at the ground line
  ctx.save();
  ctx.strokeStyle = state === "IDLE" ? "rgba(51, 65, 85, 0.55)" : "#0f172a";
  ctx.lineWidth = state === "IDLE" ? 2 : 3;
  ctx.beginPath();
  ctx.moveTo(cx - 16, groundY - 1);
  ctx.lineTo(cx - 5, groundY + 2);
  ctx.lineTo(cx + 6, groundY - 2);
  ctx.lineTo(cx + 16, groundY - 1);
  ctx.stroke();
  ctx.restore();

  // Dormant under the snow until triggered
  if (state === "IDLE") return;

  const windup = Math.max(0.1, e.windupSec || 2.2);
  const emergeProgress = state === "EMERGE"
    ? Math.max(0.15, Math.min(1, 1 - (e.aiTimer || 0) / windup))
    : 1;

  const sheet = (typeof EXTRA_SPRITES !== "undefined")
    ? (EXTRA_SPRITES.yeti_hand || EXTRA_SPRITES.yetiHand)
    : null;
  let sprite = null;
  if (sheet) {
    if (sheet.frames) {
      const f = sheet.frames;
      if (state === "STUCK") {
        sprite = f.strike || f.attack || f.stuck || f.grab || f.idle;
      } else {
        sprite = f.emerge || f.windup || f.reach || f.idle;
      }
    } else if (sheet.loaded) {
      sprite = sheet.canvas || sheet.img || sheet;
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(e.x - 24, e.y - 36, e.w + 48, e.h + 36);
  ctx.clip();

  if (e.hurtTimer > 0) ctx.filter = "brightness(1.8)";
  const visibleOffsetY = Math.round((1 - emergeProgress) * e.h);

  if (sprite) {
    const aspect = (sprite.width || e.w) / Math.max(1, sprite.height || e.h);
    const drawH = Math.round(e.h * 1.15);
    const drawW = Math.max(e.w, Math.round(drawH * aspect));
    const drawX = Math.round(e.x + (e.w - drawW) * 0.5);
    const drawY = Math.round(groundY - drawH + visibleOffsetY);
    // yeti_hand sprite does not need horizontal inversion
    drawFlippedOrNormal(ctx, sprite, drawX, drawY, drawW, drawH, false);
  } else {
    const handTop = groundY - Math.round(e.h * emergeProgress);
    ctx.fillStyle = "#e0f2fe";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 8, handTop + 12, 16, groundY - (handTop + 12));
    ctx.strokeRect(cx - 8, handTop + 12, 16, groundY - (handTop + 12));
    for (let f = -1; f <= 1; f++) {
      ctx.fillRect(cx + f * 6 - 2, handTop, 4, 14);
    }
  }
  ctx.restore();

  if (e.hp < e.maxHp) {
    const barW = 34;
    const bx = Math.round(e.x + (e.w - barW) * 0.5);
    const by = Math.round(e.y - 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / e.maxHp)), 4);
  }
}

function drawStage002BossOrSpecialEnemy(ctx, e) {
  if (e.kind === "alien") {
    const sprite = EXTRA_SPRITES?.alien?.loaded
      ? (EXTRA_SPRITES.alien.canvas || EXTRA_SPRITES.alien.img || EXTRA_SPRITES.alien)
      : null;
    if (sprite) {
      // Alien raw sprite faces left (-1); do not invert when facing left
      drawFlippedOrNormal(ctx, sprite, e.x - 4, e.y - 4, e.w + 8, e.h + 4, (e.facing || -1) > 0);
    } else {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(e.x, e.y, e.w, e.h);
    }
    if (e.hp < e.maxHp) {
      const barW = 36;
      const bx = Math.round(e.x + (e.w - barW) * 0.5);
      const by = Math.round(e.y - 10);
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / e.maxHp)), 4);
    }
    return;
  }

  // Summit Boss ("THE FROST TITAN" / giant)
  ctx.save();
  if (e.hurtTimer > 0) ctx.filter = "brightness(1.75)";
  const cx = e.x + e.w * 0.5;
  const dir = e.facing || -1;

  // Frosted armored torso & shoulders
  ctx.fillStyle = "#1e3a5f";
  ctx.fillRect(e.x + 12, e.y + 34, e.w - 24, e.h - 58);
  ctx.fillStyle = "#bae6fd";
  ctx.fillRect(e.x + 6, e.y + 30, e.w - 12, 16);

  // Horned frost helm
  ctx.fillStyle = "#e0f2fe";
  ctx.fillRect(cx - 18, e.y + 6, 36, 26);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(dir > 0 ? cx + 4 : cx - 14, e.y + 15, 10, 5);

  // Legs
  const stride = Math.sin((e.animTimer || 0) * 8) * 6;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(cx - 22, e.y + e.h - 28 + stride, 16, 28 - stride);
  ctx.fillRect(cx + 6, e.y + e.h - 28 - stride, 16, 28 + stride);

  // Giant Ice Greataxe
  ctx.translate(cx + dir * 16, e.y + e.h * 0.46);
  ctx.rotate((e.weaponAngle || -0.35) * dir);
  ctx.fillStyle = "#475569";
  ctx.fillRect(-3, -52, 6, 78);
  ctx.fillStyle = "#7dd3fc";
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.lineTo(dir * 28, -42);
  ctx.lineTo(dir * 24, -22);
  ctx.lineTo(0, -30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Boss HP bar
  const barW = Math.max(76, e.w);
  const bx = Math.round(e.x + (e.w - barW) * 0.5);
  const by = Math.round(e.y - 16);
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(bx - 1, by - 1, barW + 2, 8);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / e.maxHp)), 6);
}

function drawStage002Pickups(ctx, scr) {
  const t = typeof game !== "undefined" ? game.elapsedTime : Date.now() * 0.001;
  const bob = Math.sin(t * 5) * 3;
  for (const p of (scr.pickups || [])) {
    if (p.collected) continue;
    const py = Math.round(p.y + bob);
    if (p.type === "crown" || p.type === "coin") {
      if (typeof drawShinyCoinPickup === "function") {
        drawShinyCoinPickup(p, bob);
      } else if (EXTRA_SPRITES?.crown?.loaded) {
        ctx.drawImage(EXTRA_SPRITES.crown, p.x, py, p.w, p.h);
      }
    } else if (p.type === "chicken") {
      if (typeof drawChickenPickup === "function") {
        drawChickenPickup(p, bob);
      } else if (EXTRA_SPRITES?.chicken?.loaded) {
        const src = EXTRA_SPRITES.chicken.canvas || EXTRA_SPRITES.chicken;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(src, p.x, py, p.w, p.h);
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(p.x + 4, py + 4, p.w - 8, p.h - 8);
      }
    } else if (p.type === "hat" && EXTRA_SPRITES?.hat?.loaded) {
      ctx.drawImage(EXTRA_SPRITES.hat.canvas || EXTRA_SPRITES.hat.img || EXTRA_SPRITES.hat, p.x, py, p.w, p.h);
    } else if (p.type === "treasure") {
      ctx.fillStyle = p.treasureVariant === 2 ? "#38bdf8" : (p.treasureVariant === 1 ? "#f43f5e" : "#f59e0b");
      ctx.fillRect(p.x + 2, py + 6, p.w - 4, p.h - 6);
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 2, py + 6, p.w - 4, p.h - 6);
    } else {
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(p.x + 4, py + 4, p.w - 8, p.h - 8);
    }
  }
}

function drawStage002EnemyArrows(ctx) {
  for (const proj of (game.enemyProjectiles || [])) {
    if (typeof drawFallbackEnemyArrow === "function") {
      drawFallbackEnemyArrow(proj);
      continue;
    }
    const arrowSprite = EXTRA_SPRITES?.bowman?.frames?.arrow;
    const cx = proj.x + (proj.w || 28) * 0.5;
    const cy = proj.y + (proj.h || 6) * 0.5;
    const vx = proj.vx ?? -110;
    const vy = proj.vy ?? 0;
    const facing = vx < 0 ? -1 : 1;
    const tilt = Math.atan2(vy, Math.abs(vx) || 1) * facing;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, cy);
    if (facing < 0) ctx.scale(-1, 1);
    if (tilt) ctx.rotate(tilt);

    if (arrowSprite) {
      const drawW = 46;
      const drawH = Math.max(8, Math.round(drawW * (arrowSprite.height / Math.max(1, arrowSprite.width))));
      ctx.drawImage(arrowSprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    } else {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-16, -1.5, 28, 3);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(10, -4);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStage002EnemiesAndPickups(ctx, scr) {
  drawStage002Pickups(ctx, scr);
  for (const e of (scr.enemies || [])) {
    if (!e.alive) continue;
    if (e.kind === "wolf" || e.kind === "alpha_wolf") {
      drawWolfEnemy(ctx, e);
    } else if (e.kind === "bowman") {
      drawBowmanEnemy(ctx, e);
    } else if (e.kind === "yeti_hand") {
      drawYetiHandEnemy(ctx, e);
    } else {
      drawStage002BossOrSpecialEnemy(ctx, e);
    }
  }
}

// World-space back layer (used by js/main.js inside camera transform)
function renderStage002WorldBack(ctx, scr) {
  const worldW = scr.worldW || (typeof W === "number" ? W : 984);
  const worldH = scr.worldH || (typeof H === "number" ? H : 621);
  drawStage002Background(ctx, scr, worldW, worldH);
  if (typeof SNOW_SYSTEM !== "undefined") {
    drawSnowParticles(ctx, SNOW_SYSTEM.layer1);
  }
  drawBottomlessChasmAbyss(ctx, scr, worldW, worldH);
  drawStage002Terrain(ctx, scr, worldW, worldH);
  drawStage002EnemiesAndPickups(ctx, scr);
}

// World-space front layer (used by js/main.js after drawHero & drawProjectilesAndAimMark)
function renderStage002WorldFront(ctx, scr) {
  drawStage002EnemyArrows(ctx);
  if (typeof SNOW_SYSTEM !== "undefined") {
    drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
  }
}
