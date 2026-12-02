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

function resolveYetiHandSurface(e, scr) {
  const cx = e.x + e.w * 0.5;
  const currentBottom = e.y + e.h;

  if (scr) {
    let bestSlope = null;
    let bestSlopeY = null;
    for (const sl of (scr.slopes || [])) {
      if (cx >= sl.x1 && cx <= sl.x2 && sl.x2 > sl.x1) {
        const y = sl.y1 + ((cx - sl.x1) / (sl.x2 - sl.x1)) * (sl.y2 - sl.y1);
        if (y >= e.y - 24 && y <= currentBottom + 140) {
          if (bestSlopeY === null || Math.abs(y - currentBottom) < Math.abs(bestSlopeY - currentBottom)) {
            bestSlopeY = y;
            bestSlope = sl;
          }
        }
      }
    }
    if (bestSlope && bestSlopeY !== null) {
      const angle = Math.atan2(bestSlope.y2 - bestSlope.y1, bestSlope.x2 - bestSlope.x1);
      return { y: bestSlopeY, angle };
    }

    let bestFlatY = null;
    for (const list of [scr.solids || [], scr.oneWay || []]) {
      for (const s of list) {
        if (cx >= s.x && cx <= s.x + s.w && s.y >= e.y - 12 && s.y <= currentBottom + 140) {
          if (bestFlatY === null || Math.abs(s.y - currentBottom) < Math.abs(bestFlatY - currentBottom)) {
            bestFlatY = s.y;
          }
        }
      }
    }
    if (bestFlatY !== null) return { y: bestFlatY, angle: 0 };
  }

  const fallbackY = typeof e.groundY === "number"
    ? e.groundY
    : (typeof e.baseY === "number" ? e.baseY : currentBottom);
  return { y: fallbackY, angle: 0 };
}

function drawYetiHandEnemy(ctx, e, scr) {
  const state = e.aiState || "IDLE";
  const cx = Math.round(e.x + e.w * 0.5);

  if (e._anchorGroundY == null || state === "IDLE") {
    const surface = resolveYetiHandSurface(e, scr);
    e._anchorGroundY = surface.y;
    e._anchorSlopeAngle = surface.angle;
  }
  const groundY = Math.round(e._anchorGroundY);
  const slopeAngle = e._anchorSlopeAngle || 0;

  const sheet = (typeof EXTRA_SPRITES !== "undefined")
    ? (EXTRA_SPRITES.yeti_hand || EXTRA_SPRITES.yetiHand)
    : null;
  const frames = sheet && sheet.loaded ? sheet.frames : null;

  let sprite = null;
  if (frames) {
    if (state === "IDLE") {
      sprite = frames.idle;
    } else if (state === "EMERGE") {
      const windup = Math.max(0.1, e.windupSec || 2.2);
      const progress = Math.max(0, Math.min(1, 1 - (e.aiTimer || 0) / windup));
      if (progress < 0.35) sprite = frames.emerge1 || frames.idle;
      else if (progress < 0.70) sprite = frames.emerge2 || frames.reach;
      else sprite = frames.reach || frames.strike;
    } else {
      sprite = frames.strike || frames.reach;
    }
  } else if (sheet && sheet.loaded) {
    sprite = sheet.canvas || sheet.img || sheet;
  }

  if (sprite) {
    const aspect = (sprite.width || e.w) / Math.max(1, sprite.height || e.h);
    const drawW = Math.max(68, Math.round(e.w * 1.7));
    const drawH = Math.max(60, Math.round(drawW / Math.max(0.25, aspect)));
    const flipX = (e.facing || 1) < 0;

    // Pin the idle fissure's midpoint to the snow, including when the
    // emerge animation falls back to the idle image. Other frames keep
    // their original bottom anchor, four-pixel offset, and gentler tilt.
    const isCrackFrame = state === "IDLE" || sprite === frames?.idle;
    const anchorY = isCrackFrame ? 0.5 : 1;
    const drawY = Math.round(-drawH * anchorY);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, isCrackFrame ? groundY : groundY + 4);
    if (slopeAngle) ctx.rotate(isCrackFrame ? slopeAngle : slopeAngle * 0.65);
    if (flipX) ctx.scale(-1, 1);
    if (e.hurtTimer > 0) ctx.filter = "brightness(1.8)";
    else if ((e.stunTimer || 0) > 0) ctx.filter = "sepia(0.55) brightness(1.25)";
    ctx.drawImage(sprite, Math.round(-drawW * 0.5), drawY, drawW, drawH);
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 20, groundY + 1);
    ctx.lineTo(cx - 7, groundY + 3);
    ctx.lineTo(cx + 6, groundY);
    ctx.lineTo(cx + 20, groundY + 2);
    ctx.stroke();

    if (state !== "IDLE") {
      const windup = Math.max(0.1, e.windupSec || 2.2);
      const emergeProgress = state === "EMERGE"
        ? Math.max(0.2, Math.min(1, 1 - (e.aiTimer || 0) / windup))
        : 1;
      const handTop = groundY - Math.round(52 * emergeProgress);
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
  }

  if (state !== "IDLE" && e.hp < e.maxHp) {
    const barW = 34;
    const bx = Math.round(e.x + (e.w - barW) * 0.5);
    const by = Math.round(groundY - 62);
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / e.maxHp)), 4);
  }
}

// ============================================================================
// YETI BOSS SPRITE SHEET LOADER, AUTO-SLICER & RENDERER
// (Stages/002/monsters/yeti001.jpg = Idle+Walk, Stages/002/monsters/yeti002.jpg = 6-frame Slash,
//  Stages/002/monsters/yeti003.jpeg = 4-frame Both-Arms-Raised Summon)
// ============================================================================
const YETI_SPRITE_BANK = {
  walk:   { src: "Stages/002/monsters/yeti001.jpg", img: null, frames: null }, // [0]=idle, [1..3]=walk
  attack: { src: "Stages/002/monsters/yeti002.jpg", img: null, frames: null }, // [0..5]=melee slash ([3]=hit)
  summon: { src: "Stages/002/monsters/yeti003.jpeg", img: null, frames: null }  // [0..3]=arms raised ([2]=summon)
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
      frameObj = walkFrames[0];
    }
  }

  ctx.save();
  ctx.translate(cx, bottomY);

  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, -2, e.w * 0.54, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(facing, 1);

  if (frameObj) {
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
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.fillRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
    ctx.strokeRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
  }

  ctx.restore();

  // Boss HP bar
  const barW = Math.max(76, e.w);
  const bx = Math.round(e.x + (e.w - barW) * 0.5);
  const by = Math.round(e.y - 16);
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(bx - 1, by - 1, barW + 2, 8);
  ctx.fillStyle = (e.stunTimer || 0) > 0 ? "#fde047" : "#38bdf8";
  ctx.fillRect(bx, by, Math.round(barW * Math.max(0, e.hp / Math.max(1, e.maxHp))), 6);
}

function drawStage002BossOrSpecialEnemy(ctx, e) {
  if (e.kind === "alien") {
    const sprite = EXTRA_SPRITES?.alien?.loaded
      ? (EXTRA_SPRITES.alien.canvas || EXTRA_SPRITES.alien.img || EXTRA_SPRITES.alien)
      : null;
    if (sprite) {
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

  // Render Yeti Boss sprites instead of the old geometric polygon
  drawYetiBoss(ctx, e);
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
      drawYetiHandEnemy(ctx, e, scr);
    } else {
      drawStage002BossOrSpecialEnemy(ctx, e);
    }
  }
}

// World-space back layer (if called directly by legacy main.js)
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

// World-space front layer (if called directly by legacy main.js)
function renderStage002WorldFront(ctx, scr) {
  drawStage002EnemyArrows(ctx);
  if (typeof SNOW_SYSTEM !== "undefined") {
    drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
  }
}

// ============================================================================
// REGISTER STAGE 002 RENDERER FOR js/render.js
// ============================================================================
window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};
window.STAGE_RENDERERS["002"] = {
  isDarkDungeon() {
    return true;
  },
  drawBack(scr) {
    const worldW = scr.worldW || (typeof W === "number" ? W : 984);
    const worldH = scr.worldH || (typeof H === "number" ? H : 621);
    drawStage002Background(ctx, scr, worldW, worldH);
    if (typeof SNOW_SYSTEM !== "undefined" && SNOW_SYSTEM.layer1) {
      drawSnowParticles(ctx, SNOW_SYSTEM.layer1);
    }
    drawBottomlessChasmAbyss(ctx, scr, worldW, worldH);
  },
  drawLandscape(scr) {
    const worldW = scr.worldW || (typeof W === "number" ? W : 984);
    const worldH = scr.worldH || (typeof H === "number" ? H : 621);
    drawStage002Terrain(ctx, scr, worldW, worldH);
    if (typeof drawNotebookHeaderOverlay === "function") {
      drawNotebookHeaderOverlay(true, "SNOW PEAK 寒霜雪峰 吹雪の山頂", "#7dd3fc");
    }
  },
  drawFront(scr) {
    if (typeof SNOW_SYSTEM !== "undefined" && SNOW_SYSTEM.layer2) {
      drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
    }
  },
  drawPickup(p, bob, isDarkDungeon) {
    return false;
  },
  drawEnemy(e, isDarkDungeon) {
    if (typeof isSnowPeakYetiBoss === "function" && isSnowPeakYetiBoss(e)) {
      drawYetiBoss(ctx, e);
      return true;
    }
    if (e.kind === "wolf" || e.kind === "alpha_wolf") {
      drawWolfEnemy(ctx, e);
      return true;
    }
    if (e.kind === "bowman") {
      drawBowmanEnemy(ctx, e);
      return true;
    }
    if (e.kind === "yeti_hand") {
      drawYetiHandEnemy(ctx, e, game.activeScreen);
      return true;
    }
    if (e.kind === "giant" || e.isBoss) {
      drawYetiBoss(ctx, e);
      return true;
    }
    return false;
  },
  drawProjectile(proj) {
    return false;
  }
};
