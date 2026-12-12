// Stages/002/render002.js // Book 02 Snow Peak Renderer (PLiCy/Firefox Safe Pixel-Buffer Cropping)
"use strict";

const WOLF_SPRITE_NATIVE_FACING = -1;
const BOWMAN_SPRITE_NATIVE_FACING = 1;
const STAGE002_DEBUG_HAND_ANCHOR = false;

const STAGE_002_TREASURE_SHEET = typeof loadTreasureSheetSprite === "function"
  ? loadTreasureSheetSprite(
      typeof UBAssetIO !== "undefined" && UBAssetIO.book2 && typeof UBAssetIO.variants === "function"
        ? UBAssetIO.variants(UBAssetIO.book2.asset, "treasure", [".jpeg", ".jpg", ".png"])
        : ["Stages/002/treasure.jpeg", "Stages/002/treasure.jpg", "Stages/002/treasure.png"]
    )
  : null;

function stage002Sprites() {
  return typeof EXTRA_SPRITES !== "undefined" ? EXTRA_SPRITES : {};
}

function stage002WorldSize(scr) {
  return {
    w: scr?.worldW || (typeof W === "number" ? W : 984),
    h: scr?.worldH || (typeof H === "number" ? H : 621)
  };
}

function drawSnowParticles(targetCtx, pool) {
  if (!Array.isArray(pool)) return;
  targetCtx.save();
  targetCtx.fillStyle = "#f8fafc";
  for (const f of pool) {
    targetCtx.globalAlpha = f.alpha;
    targetCtx.beginPath();
    targetCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    targetCtx.fill();
  }
  targetCtx.restore();
}

function resolveStage002BgDrawable(scr) {
  if (typeof STAGE_002_BG_TEMPLATES === "undefined" || !STAGE_002_BG_TEMPLATES) return null;
  const key = scr?.bgTemplate || "bg001";
  const candidates = [STAGE_002_BG_TEMPLATES[key], STAGE_002_BG_TEMPLATES.bg001, ...Object.values(STAGE_002_BG_TEMPLATES)];
  for (const item of candidates) {
    if (item && (item.loaded || item instanceof HTMLImageElement || item instanceof HTMLCanvasElement)) {
      const src = UBRender.unwrapDrawable(item);
      if (src) return src;
    }
  }
  return null;
}

function drawStage002Background(targetCtx, scr, worldW, worldH) {
  const bgDrawable = resolveStage002BgDrawable(scr);
  if (bgDrawable) {
    targetCtx.drawImage(bgDrawable, 0, 0, worldW, worldH);
    targetCtx.fillStyle = "rgba(15, 23, 42, 0.14)";
    targetCtx.fillRect(0, 0, worldW, worldH);
    return;
  }

  const grad = targetCtx.createLinearGradient(0, 0, 0, worldH);
  grad.addColorStop(0.00, "#0f172a");
  grad.addColorStop(0.42, "#1e3a5f");
  grad.addColorStop(0.76, "#7dd3fc");
  grad.addColorStop(1.00, "#e0f2fe");
  targetCtx.fillStyle = grad;
  targetCtx.fillRect(0, 0, worldW, worldH);

  targetCtx.save();
  targetCtx.fillStyle = "rgba(224, 242, 254, 0.22)";
  targetCtx.beginPath();
  targetCtx.moveTo(0, worldH);
  targetCtx.lineTo(0, worldH * 0.56);
  targetCtx.lineTo(worldW * 0.18, worldH * 0.26);
  targetCtx.lineTo(worldW * 0.36, worldH * 0.52);
  targetCtx.lineTo(worldW * 0.58, worldH * 0.20);
  targetCtx.lineTo(worldW * 0.80, worldH * 0.48);
  targetCtx.lineTo(worldW, worldH * 0.30);
  targetCtx.lineTo(worldW, worldH);
  targetCtx.closePath();
  targetCtx.fill();
  targetCtx.restore();
}

function drawBottomlessChasmAbyss(targetCtx, scr, worldW, worldH) {
  const grad = targetCtx.createLinearGradient(0, worldH - 46, 0, worldH);
  grad.addColorStop(0, "rgba(15, 23, 42, 0)");
  grad.addColorStop(0.55, "rgba(15, 23, 42, 0.58)");
  grad.addColorStop(1, "rgba(2, 6, 23, 0.92)");
  targetCtx.fillStyle = grad;
  targetCtx.fillRect(0, worldH - 46, worldW, 46);

  const floorY = worldH - 34;
  targetCtx.save();
  targetCtx.fillStyle = "rgba(186, 230, 253, 0.24)";
  for (let x = 32; x < worldW - 32; x += 24) {
    const floor = (scr?.solids || []).some(s => s.y >= floorY - 8 && x >= s.x && x <= s.x + s.w);
    if (!floor) {
      targetCtx.beginPath();
      targetCtx.moveTo(x - 7, worldH);
      targetCtx.lineTo(x, worldH - 13);
      targetCtx.lineTo(x + 7, worldH);
      targetCtx.closePath();
      targetCtx.fill();
    }
  }
  targetCtx.restore();
}

function getAlignedSnowPathSprite() {
  const holder =
    typeof STAGE_002_PATH_SPRITE !== "undefined" && STAGE_002_PATH_SPRITE.loaded
      ? STAGE_002_PATH_SPRITE
      : (typeof STAGE_002_PATH2_SPRITE !== "undefined" && STAGE_002_PATH2_SPRITE.loaded ? STAGE_002_PATH2_SPRITE : null);

  if (!holder) return null;
  if (holder._alignedCanvas) return holder._alignedCanvas;

  const src = UBRender.unwrapDrawable(holder);
  if (!src) return null;
  const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
  if (!w || !h) return null;

  try {
    const probe = document.createElement("canvas");
    probe.width = w;
    probe.height = h;
    const pc = probe.getContext("2d", { willReadFrequently: true });

    const image = (src instanceof HTMLCanvasElement)
      ? src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h)
      : (pc.drawImage(src, 0, 0), pc.getImageData(0, 0, w, h));

    const d = image.data;
    const tops = [];
    let bottom = -1;

    for (let x = 0; x < w; x++) {
      let inMargin = true, top = -1;
      for (let y = 0; y < h; y++) {
        const i = (y * w + x) * 4;
        if (!d[i + 3]) continue;
        if (inMargin) {
          if (d[i] > 224 && d[i + 1] > 224 && d[i + 2] > 224 && Math.abs(d[i] - d[i + 2]) < 20) {
            d[i + 3] = 0;
            continue;
          }
          inMargin = false;
        }
        if (d[i + 3] > 64) {
          if (top < 0) top = y;
          bottom = Math.max(bottom, y);
        }
      }
      if (top >= 0) tops.push(top);
    }

    if (tops.length && bottom > 0) {
      pc.putImageData(image, 0, 0);
      tops.sort((a, b) => a - b);
      const top = tops[Math.floor(tops.length / 2)];
      const outH = Math.max(8, bottom - top + 1);
      const copyH = Math.min(outH, h - top);
      const out = document.createElement("canvas");
      out.width = w;
      out.height = outH;
      const octx = out.getContext("2d", { willReadFrequently: true });
      octx.putImageData(pc.getImageData(0, top, w, copyH), 0, 0);
      holder._alignedCanvas = out;
      return out;
    }
  } catch (_) {}

  holder._alignedCanvas = src;
  return src;
}

function drawStage002Terrain(targetCtx, scr, worldW, worldH) {
  const path = getAlignedSnowPathSprite();

  // 1. Snow slopes
  for (const sl of scr?.slopes || []) {
    const span = sl.x2 - sl.x1;
    if (span <= 0) continue;
    const m = (sl.y2 - sl.y1) / span;
    targetCtx.save();

    if (path) {
      const th = 44;
      const tw = Math.max(48, Math.round(path.width * th / Math.max(1, path.height)));
      targetCtx.beginPath();
      targetCtx.moveTo(sl.x1, sl.y1 - 5);
      targetCtx.lineTo(sl.x2, sl.y2 - 5);
      targetCtx.lineTo(sl.x2, sl.y2 + th + 8);
      targetCtx.lineTo(sl.x1, sl.y1 + th + 8);
      targetCtx.closePath();
      targetCtx.clip();
      targetCtx.imageSmoothingEnabled = false;
      for (let x = sl.x1; x < sl.x2; x += tw) {
        targetCtx.save();
        targetCtx.transform(1, m, 0, 1, x, sl.y1 + (x - sl.x1) * m - 3);
        targetCtx.drawImage(path, 0, 0, tw, th);
        targetCtx.restore();
      }
    } else {
      const depth = sl.thickness || 26;
      targetCtx.beginPath();
      targetCtx.moveTo(sl.x1, sl.y1);
      targetCtx.lineTo(sl.x2, sl.y2);
      targetCtx.lineTo(sl.x2, sl.y2 + depth);
      targetCtx.lineTo(sl.x1, sl.y1 + depth);
      targetCtx.closePath();
      const grad = targetCtx.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + depth);
      grad.addColorStop(0, "#bae6fd");
      grad.addColorStop(0.35, "#64748b");
      grad.addColorStop(1, "#334155");
      targetCtx.fillStyle = grad;
      targetCtx.fill();
      targetCtx.strokeStyle = "#ffffff";
      targetCtx.lineWidth = 7;
      targetCtx.lineCap = "round";
      targetCtx.beginPath();
      targetCtx.moveTo(sl.x1, sl.y1 + 2);
      targetCtx.lineTo(sl.x2, sl.y2 + 2);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  // 2. Floors, walls, and icicle ceilings
  for (const s of scr?.solids || []) {
    if (s.h > s.w && s.y < worldH - 40) {
      targetCtx.fillStyle = "#334155";
      targetCtx.fillRect(s.x, s.y, s.w, s.h);
      targetCtx.strokeStyle = "#94a3b8";
      targetCtx.lineWidth = 2;
      targetCtx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
      targetCtx.fillStyle = "#f8fafc";
      targetCtx.fillRect(s.x - 1, s.y - 2, s.w + 2, 6);
    } else if (s.y <= 32) {
      targetCtx.fillStyle = "#1e293b";
      targetCtx.fillRect(s.x, s.y, s.w, s.h);
      targetCtx.fillStyle = "#e0f2fe";
      for (let x = s.x + 14; x < s.x + s.w - 14; x += 28) {
        targetCtx.beginPath();
        targetCtx.moveTo(x - 5, s.y + s.h);
        targetCtx.lineTo(x, s.y + s.h + 12);
        targetCtx.lineTo(x + 5, s.y + s.h);
        targetCtx.closePath();
        targetCtx.fill();
      }
    } else if (path && s.w >= 48) {
      const th = Math.max(24, Math.min(40, s.h + 10));
      const tw = Math.max(32, Math.round(path.width * th / path.height));
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(s.x, s.y - 4, s.w, th + 8);
      targetCtx.clip();
      targetCtx.imageSmoothingEnabled = false;
      for (let x = s.x; x < s.x + s.w; x += tw) targetCtx.drawImage(path, x, s.y - 3, tw, th);
      targetCtx.restore();
    } else {
      targetCtx.fillStyle = "#475569";
      targetCtx.fillRect(s.x, s.y, s.w, s.h);
      targetCtx.fillStyle = "#f8fafc";
      targetCtx.fillRect(s.x, s.y, s.w, Math.min(8, s.h));
      targetCtx.fillStyle = "#7dd3fc";
      targetCtx.fillRect(s.x, s.y + Math.min(8, s.h), s.w, 3);
    }
  }

  // 3. One-way ice bridges
  for (const p of scr?.oneWay || []) {
    targetCtx.fillStyle = "#64748b";
    targetCtx.fillRect(p.x, p.y + 3, p.w, Math.max(6, p.h - 3));
    targetCtx.fillStyle = "#ffffff";
    targetCtx.fillRect(p.x, p.y, p.w, 4);
    targetCtx.fillStyle = "#bae6fd";
    targetCtx.fillRect(p.x, p.y + 4, p.w, 2);
  }

  // 4. Chasm warning flags
  for (const st of scr?.cliffStakes || []) {
    const slopeY = typeof sampleSlopeFloorY002 === "function" ? sampleSlopeFloorY002(scr, st.x) : null;
    const y = Number.isFinite(slopeY) ? slopeY : st.y;
    const dir = st.side === "left" ? 1 : -1;
    targetCtx.save();
    targetCtx.strokeStyle = "#475569";
    targetCtx.lineWidth = 2.5;
    targetCtx.beginPath();
    targetCtx.moveTo(st.x, y + 4);
    targetCtx.lineTo(st.x, y - 22);
    targetCtx.stroke();
    targetCtx.fillStyle = "#ef4444";
    targetCtx.beginPath();
    targetCtx.moveTo(st.x, y - 22);
    targetCtx.lineTo(st.x + dir * 11, y - 17);
    targetCtx.lineTo(st.x, y - 12);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.restore();
  }

  // 5. Frost ladders
  for (const l of scr?.ladders || []) {
    targetCtx.save();
    targetCtx.strokeStyle = "#cbd5e1";
    targetCtx.lineWidth = 3;
    targetCtx.beginPath();
    targetCtx.moveTo(l.x + 4, l.y);
    targetCtx.lineTo(l.x + 4, l.y + l.h);
    targetCtx.moveTo(l.x + l.w - 4, l.y);
    targetCtx.lineTo(l.x + l.w - 4, l.y + l.h);
    targetCtx.stroke();
    targetCtx.strokeStyle = "#f8fafc";
    targetCtx.lineWidth = 2.5;
    for (let y = l.y + 10; y < l.y + l.h - 6; y += 16) {
      targetCtx.beginPath();
      targetCtx.moveTo(l.x + 4, y);
      targetCtx.lineTo(l.x + l.w - 4, y);
      targetCtx.stroke();
    }
    targetCtx.restore();
  }
}

// ============================================================================
// BOOK 002 EXCLUSIVE ENEMIES (Wolf, Bowman, Yeti Hand, Yeti Boss) & PROJECTILE
// ============================================================================

function drawWolfEnemy(targetCtx, e) {
  const sheet = stage002Sprites()[e.kind];
  const f = sheet && sheet.loaded ? sheet.frames : null;
  const face = e.facing || -1;
  const alpha = e.kind === "alpha_wolf";
  const cx = e.x + e.w / 2;

  let sprite = null;
  if (f) {
    if (e.aiState === "ROAR" && f.roar) sprite = f.roar;
    else if (e.aiState === "LEAP_WINDUP") sprite = f.jump1;
    else if (e.aiState === "LEAP") sprite = (e.vy || 0) < 40 ? f.jump2 : f.jump1;
    else if (e.aiState !== "STUN" && Math.abs(e.vx || 0) > 8) sprite = Math.floor(e.animTimer || 0) % 2 === 0 ? f.walk1 : f.walk2;
    else sprite = f.idle;
  }
  const spriteSrc = UBRender.unwrapDrawable(sprite);

  if (e.aiState === "ROAR") {
    const pulse = (Date.now() % 450) / 450;
    targetCtx.save();
    targetCtx.strokeStyle = `rgba(125,211,252,${0.85 * (1 - pulse)})`;
    targetCtx.lineWidth = 2.5;
    targetCtx.beginPath();
    targetCtx.arc(cx, e.y + e.h * 0.42, 18 + pulse * 44, 0, Math.PI * 2);
    targetCtx.stroke();
    targetCtx.restore();
  }

  const footY = e.y + e.h;
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const isWindup = e.aiState === "LEAP_WINDUP";
  const sx = (isWindup ? 1.10 : 1.0) + hitP * 0.12;
  const sy = (isWindup ? 0.86 : 1.0) - hitP * 0.11;

  if (e.alive) {
    UBRender.drawGroundShadow(targetCtx, cx, footY + 1, e.w * (e.aiState === "LEAP" ? 0.34 : 0.50), 4.0, e.aiState === "LEAP" ? 0.16 : 0.32);
  }

  targetCtx.save();
  targetCtx.translate(cx, footY);
  targetCtx.scale(sx, sy);
  targetCtx.translate(-cx, -footY);
  if (spriteSrc) {
    const h = Math.round(e.h * 1.18);
    const w = Math.max(e.w, Math.round(h * (spriteSrc.naturalWidth || spriteSrc.width || e.w) / Math.max(1, spriteSrc.naturalHeight || spriteSrc.height || 1)));
    if (e.hurtTimer > 0) targetCtx.filter = "brightness(1.85) saturate(1.6)";
    else if (e.stunTimer > 0) targetCtx.filter = "sepia(0.6) brightness(1.25)";
    UBRender.drawFlipped(targetCtx, spriteSrc, cx - w / 2, footY - h, w, h, face !== WOLF_SPRITE_NATIVE_FACING);
  } else {
    targetCtx.fillStyle = alpha ? "#e2e8f0" : "#93c5fd";
    targetCtx.fillRect(e.x, e.y + 8, e.w, e.h - 8);
    targetCtx.fillStyle = "#1e293b";
    targetCtx.fillRect(face > 0 ? e.x + e.w - 14 : e.x, e.y + 2, 14, 14);
  }
  targetCtx.restore();

  if (e.alive && isWindup) {
    const wp = 1 - Math.max(0, Math.min(1, (e.aiTimer || 0) / 0.20));
    UBRender.drawTelegraphGlint(targetCtx, cx + face * (e.w * 0.34), e.y + e.h * 0.30, alpha ? "#38bdf8" : "#f87171", wp, alpha ? 13 : 10);
  }

  if (e.alive && e.aiState === "LEAP") {
    targetCtx.save();
    targetCtx.translate(face > 0 ? e.x + e.w + 4 : e.x - 4, e.y + e.h * 0.45);
    if (face < 0) targetCtx.scale(-1, 1);
    targetCtx.strokeStyle = alpha ? "rgba(224,242,254,0.9)" : "rgba(56,189,248,0.85)";
    targetCtx.lineWidth = 2.6;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, 14, -0.75, 0.75);
    targetCtx.stroke();
    targetCtx.strokeStyle = "rgba(255,255,255,0.8)";
    targetCtx.lineWidth = 1.3;
    targetCtx.beginPath();
    targetCtx.arc(2, 0, 17, -0.55, 0.55);
    targetCtx.stroke();
    targetCtx.restore();
  }

  if (e.alive && (e.hp < e.maxHp || alpha)) {
    UBRender.drawHpBar(targetCtx, cx, e.y - 12, alpha ? 48 : 38, e.hp, e.maxHp,
      (e.stunTimer || 0) > 0 ? "#fde047" : (alpha ? "#38bdf8" : "#f87171"), { border: true });
  }
}

function drawBowmanEnemy(targetCtx, e) {
  const sheet = stage002Sprites().bowman;
  const f = sheet && sheet.loaded ? sheet.frames : null;
  const isStunned = (e.stunTimer || 0) > 0;
  const name = isStunned ? "stun" : ({ STUN: "stun", DRAW1: "draw1", DRAW2: "draw2", AIM: "aim", FIRE: "fire" }[e.aiState] || "idle");
  const spriteSrc = UBRender.unwrapDrawable(f && (f[name] || f.idle));
  const cx = e.x + e.w / 2;
  const footY = e.y + e.h;
  const face = e.facing || -1;
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * 0.12;
  const sy = 1 - hitP * 0.11;
  const fireRecoilX = e.aiState === "FIRE" ? -face * 2.5 : 0;

  if (e.alive) {
    UBRender.drawGroundShadow(targetCtx, cx, footY + 1, e.w * 0.48, 3.8, 0.32);
  }

  if (spriteSrc) {
    const h = Math.round(e.h * (isStunned ? 1.04 : 1.12));
    const w = Math.max(e.w, Math.round(h * (spriteSrc.naturalWidth || spriteSrc.width || e.w) / Math.max(1, spriteSrc.naturalHeight || spriteSrc.height || 1)));
    targetCtx.save();
    targetCtx.translate(cx + fireRecoilX, footY);
    targetCtx.scale(sx, sy);
    targetCtx.translate(-cx, -footY);
    if (e.hurtTimer > 0) targetCtx.filter = "brightness(1.8)";
    UBRender.drawFlipped(targetCtx, spriteSrc, cx - w / 2, footY - h, w, h, face !== BOWMAN_SPRITE_NATIVE_FACING);
    targetCtx.restore();
  } else {
    targetCtx.fillStyle = e.hurtTimer > 0 ? "#ef4444" : "#334155";
    targetCtx.fillRect(e.x, e.y, e.w, e.h);
  }

  if (e.alive && !isStunned && e.aiState === "AIM") {
    const aimP = 1 - Math.max(0, Math.min(1, (e.aiTimer || 0) / 0.34));
    UBRender.drawTelegraphGlint(targetCtx, cx + face * 16, e.y + e.h * 0.36, "#38bdf8", aimP, 11);
  }

  if (e.alive && (e.hp < e.maxHp || isStunned)) {
    UBRender.drawHpBar(targetCtx, cx, e.y - 10, 36, e.hp, e.maxHp,
      isStunned ? "#fde047" : (e.aiState === "AIM" ? "#38bdf8" : "#f87171"), { border: true });
  }
}

function drawBowmanArrow002(proj) {
  const arrowSprite = UBRender.unwrapDrawable(stage002Sprites().bowman?.frames?.arrow);
  if (!arrowSprite) return false;

  const cx = proj.x + (proj.w || 28) * 0.5;
  const cy = proj.y + (proj.h || 6) * 0.5;
  const vx = proj.vx ?? -110, vy = proj.vy ?? 0;
  const facing = vx < 0 ? -1 : 1;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, cy);
  if (facing < 0) ctx.scale(-1, 1);
  ctx.rotate(Math.atan2(vy, Math.abs(vx) || 1) * facing);
  const drawW = 46;
  const drawH = Math.max(8, Math.round(drawW * ((arrowSprite.naturalHeight || arrowSprite.height || 1) / Math.max(1, arrowSprite.naturalWidth || arrowSprite.width || 1))));
  ctx.drawImage(arrowSprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();
  return true;
}

// Yeti Hand: surface locking & ground-embedded drawing
const STAGE002_HAND_SURFACES = new WeakMap();

function resolveYetiHandSurface(e, scr) {
  const cx = e.x + e.w / 2;
  const bottom = e.y + e.h;
  const target = Number.isFinite(e.groundY) ? e.groundY : bottom;
  let best = null, bestDistance = Infinity;

  const consider = (y, angle) => {
    if (!Number.isFinite(y) || y < Math.min(e.y, target) - 12) return;
    const distance = Math.abs(y - target);
    if (distance < bestDistance) { bestDistance = distance; best = { y, angle }; }
  };

  if (scr) {
    for (const sl of scr.slopes || []) {
      const dx = sl.x2 - sl.x1;
      if (!dx || cx < Math.min(sl.x1, sl.x2) || cx > Math.max(sl.x1, sl.x2)) continue;
      const m = (sl.y2 - sl.y1) / dx;
      consider(sl.y1 + (cx - sl.x1) * m, Math.atan(m));
    }
    for (const list of [scr.solids || [], scr.oneWay || []]) {
      for (const s of list) if (cx >= s.x && cx <= s.x + s.w) consider(s.y, 0);
    }
  }

  return best || { y: Number.isFinite(e.groundY) ? e.groundY : (Number.isFinite(e.baseY) ? e.baseY : bottom), angle: 0 };
}

function stage002HandSurface(e, scr, state) {
  const cx = e.x + e.w / 2;
  let saved = STAGE002_HAND_SURFACES.get(e);
  if (!saved || saved.scr !== scr || state === "IDLE" || Math.abs(cx - saved.x) > 1) {
    const surface = resolveYetiHandSurface(e, scr);
    saved = { scr, x: cx, y: surface.y, angle: surface.angle };
    STAGE002_HAND_SURFACES.set(e, saved);
  }
  return saved;
}

function stage002DrawHandCrack(targetCtx, width) {
  targetCtx.save();
  targetCtx.scale(width / 32, 1);
  targetCtx.lineCap = "round";
  targetCtx.lineJoin = "round";

  const trace = () => {
    targetCtx.beginPath();
    targetCtx.moveTo(-16, -1); targetCtx.lineTo(-11, 0); targetCtx.lineTo(-8, -1.5);
    targetCtx.lineTo(-4, 0.5); targetCtx.lineTo(0, -0.5); targetCtx.lineTo(4, 1);
    targetCtx.lineTo(8, -1); targetCtx.lineTo(12, 0); targetCtx.lineTo(16, -1);
    targetCtx.moveTo(-7, -1); targetCtx.lineTo(-9, -3); targetCtx.lineTo(-12, -4);
    targetCtx.moveTo(4, 1); targetCtx.lineTo(7, 3); targetCtx.lineTo(10, 3.5);
  };
  trace();
  targetCtx.strokeStyle = "#d9efff"; targetCtx.lineWidth = 3; targetCtx.stroke();
  targetCtx.strokeStyle = "#202938"; targetCtx.lineWidth = 1.6; targetCtx.stroke();

  targetCtx.fillStyle = "#111827";
  targetCtx.beginPath();
  targetCtx.moveTo(-6, 0); targetCtx.lineTo(-2, -1.5); targetCtx.lineTo(2, -1);
  targetCtx.lineTo(6, 0.5); targetCtx.lineTo(1, 1.7); targetCtx.lineTo(-3, 1);
  targetCtx.closePath();
  targetCtx.fill();
  targetCtx.restore();
}

function drawYetiHandEnemy(targetCtx, e, scr) {
  const state = e.aiState || "IDLE";
  const idle = state === "IDLE";
  const base = stage002HandSurface(e, scr, state);
  const cx = e.x + e.w / 2;
  const surfaceY = base.y + 14;
  const windup = Math.max(0.1, e.windupSec || 2.2);
  const progress = Math.max(0, Math.min(1, 1 - (e.aiTimer || 0) / windup));

  const bank = stage002Sprites();
  const sheet = bank.yeti_hand || bank.yetiHand;
  const f = sheet && sheet.loaded ? sheet.frames : null;
  let spriteRaw = null;

  if (f) {
    const ordered = [f.idle, f.emerge1, f.emerge2, f.reach, f.strike];
    if (Number.isInteger(e.animFrame) && ordered[e.animFrame]) spriteRaw = ordered[e.animFrame];
    else if (idle) spriteRaw = f.idle || null;
    else if (state === "EMERGE") spriteRaw = progress < 0.35 ? f.emerge1 : (progress < 0.70 ? (f.emerge2 || f.reach) : (f.reach || f.strike));
    else spriteRaw = f.strike || f.reach || f.emerge2;
  } else if (!idle && sheet && sheet.loaded) {
    spriteRaw = sheet;
  }

  const sprite = UBRender.unwrapDrawable(spriteRaw);

  targetCtx.save();
  targetCtx.translate(cx, surfaceY);
  targetCtx.rotate(base.angle);
  if ((e.facing || 1) < 0) targetCtx.scale(-1, 1);
  targetCtx.imageSmoothingEnabled = false;

  if (sprite) {
    const sw = sprite.naturalWidth || sprite.width || 1;
    const sh = sprite.naturalHeight || sprite.height || 1;
    const ref = UBRender.unwrapDrawable(f && (f.strike || f.reach || f.idle)) || sprite;
    const targetW = Math.max(68, Math.round(e.w * 1.7));
    const dh = Math.round(targetW * (ref.naturalHeight || ref.height || sh) / Math.max(1, ref.naturalWidth || ref.width || sw));
    const dw = Math.round(dh * sw / Math.max(1, sh));

    if (!idle) {
      if (e.hurtTimer > 0) targetCtx.filter = "brightness(1.8)";
      else if (e.stunTimer > 0) targetCtx.filter = "sepia(0.55) brightness(1.25)";
    }
    targetCtx.drawImage(sprite, -dw * 0.5, -dh, dw, dh);
  } else {
    stage002DrawHandCrack(targetCtx, Math.max(22, Math.min(38, e.w * 0.75)));
    if (!idle && (state !== "EMERGE" || progress >= 0.35)) {
      const top = -Math.round(52 * (state === "EMERGE" ? Math.max(0.2, progress) : 1));
      targetCtx.fillStyle = "#e0f2fe";
      targetCtx.strokeStyle = "#0f172a";
      targetCtx.lineWidth = 2;
      targetCtx.fillRect(-8, top + 12, 16, Math.max(1, -top - 12));
      targetCtx.strokeRect(-8, top + 12, 16, Math.max(1, -top - 12));
      for (let i = -1; i <= 1; i++) targetCtx.fillRect(i * 6 - 2, top, 4, 14);
    }
  }
  targetCtx.restore();

  if (STAGE002_DEBUG_HAND_ANCHOR) {
    targetCtx.save();
    targetCtx.fillStyle = "#ff00ff";
    targetCtx.fillRect(Math.round(cx) - 2, Math.round(surfaceY) - 2, 5, 5);
    targetCtx.restore();
  }

  if (!idle && e.hp < e.maxHp) {
    UBRender.drawHpBar(targetCtx, cx, surfaceY - 62, 34, e.hp, e.maxHp, "#38bdf8", { border: true });
  }
}

function stage002DrawGroundHands(targetCtx, scr) {
  for (const e of scr?.enemies || []) {
    if (e && e.alive !== false && e.alive !== 0 && e.kind === "yeti_hand") {
      drawYetiHandEnemy(targetCtx, e, scr);
    }
  }
}

// Yeti Boss sprite slicing & rendering
const YETI_SPRITE_BANK = {
  walk:   { key: "idleWalk", file: "yeti001.jpg",  img: null, frames: null },
  attack: { key: "melee",    file: "yeti002.jpg",  img: null, frames: null },
  summon: { key: "summon",   file: "yeti003.jpeg", img: null, frames: null }
};

function initYetiSpriteBank() {
  const bank = stage002Sprites();
  for (const entry of Object.values(YETI_SPRITE_BANK)) {
    if (!entry.img) {
      entry.img = bank[entry.key]?.img || (() => {
        const img = new Image();
        img.src = typeof UBAssetIO !== "undefined" && typeof UBAssetIO.monsterURL === "function"
          ? UBAssetIO.monsterURL("002", entry.file)
          : `Stages/002/monsters/${entry.file}`;
        return img;
      })();
    }
    if (!entry.frames && entry.img.complete && entry.img.naturalWidth > 0) {
      try { entry.frames = sliceAndKeyYetiSheet(entry.img); } catch (_) { entry.frames = []; }
    }
  }
}

function stage002InkBands(flags, minimum) {
  const runs = [];
  let start = -1;
  for (let i = 0; i <= flags.length; i++) {
    if (i < flags.length && flags[i]) { if (start < 0) start = i; }
    else if (start >= 0) { if (i - start >= minimum) runs.push([start, i - 1]); start = -1; }
  }
  return runs;
}

function extractCroppedYetiFrame(source, d, sheetW, x0, y0, x1, y1) {
  let left = x1 + 1, right = -1, top = y1 + 1, bottom = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (d[(y * sheetW + x) * 4 + 3] <= 24) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < left) return null;
  const w = right - left + 1, h = bottom - top + 1;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const sctx = source.getContext("2d", { willReadFrequently: true });
  const octx = out.getContext("2d", { willReadFrequently: true });
  octx.putImageData(sctx.getImageData(left, top, w, h), 0, 0);

  let sx = 0, n = 0;
  for (let y = Math.max(top, bottom - Math.round(h * 0.18)); y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (d[(y * sheetW + x) * 4 + 3] > 40) { sx += x - left; n++; }
    }
  }
  return { canvas: out, w, h, footCenterX: n ? sx / n : w / 2 };
}

function sliceAndKeyYetiSheet(img) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const g = work.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const image = g.getImageData(0, 0, w, h);
  const d = image.data;
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;

  const visit = (i) => {
    if (seen[i]) return;
    const p = i * 4;
    const lo = Math.min(d[p], d[p + 1], d[p + 2]);
    const hi = Math.max(d[p], d[p + 1], d[p + 2]);
    if (lo >= 232 && hi - lo <= 18) { seen[i] = 1; queue[tail++] = i; }
  };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }

  while (head < tail) {
    const i = queue[head++];
    const x = i % w;
    d[i * 4 + 3] = 0;
    if (x > 0) visit(i - 1);
    if (x + 1 < w) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i + w < w * h) visit(i + w);
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, p = i * 4;
      if (!seen[i] && (seen[i - 1] || seen[i + 1] || seen[i - w] || seen[i + w])) {
        const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
        if (lum > 205) d[p + 3] = Math.max(0, Math.round((255 - lum) * 3.2));
      }
    }
  }
  g.putImageData(image, 0, 0);

  const rows = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) n++;
    rows[y] = n >= 8 ? 1 : 0;
  }

  const frames = [];
  for (const [y0, y1] of stage002InkBands(rows, 24)) {
    const cols = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let y = y0; y <= y1; y++) if (d[(y * w + x) * 4 + 3] > 24) n++;
      cols[x] = n >= 6 ? 1 : 0;
    }
    for (const [x0, x1] of stage002InkBands(cols, 20)) {
      const frame = extractCroppedYetiFrame(work, d, w, x0, y0, x1, y1);
      if (frame) frames.push(frame);
    }
  }
  return frames;
}

function drawYetiBoss(targetCtx, e) {
  initYetiSpriteBank();
  const walk = YETI_SPRITE_BANK.walk.frames;
  const attack = YETI_SPRITE_BANK.attack.frames;
  const summon = YETI_SPRITE_BANK.summon.frames;
  const state = e.aiState || "IDLE";
  let frame = null;

  if (state === "MELEE" && attack?.length) {
    frame = attack[Math.max(0, Math.min(attack.length - 1, e.attackFrame || 0))];
  } else if (state === "SUMMON" && summon?.length) {
    frame = summon[Math.max(0, Math.min(summon.length - 1, e.summonFrame || 0))];
  } else if (walk?.length) {
    const moving = (state === "PATROL" || state === "CHASE") && Math.abs(e.vx || 0) > 4;
    const cycle = [1, 2, 3, 2];
    frame = walk[moving && walk.length >= 4 ? cycle[Math.floor((e.animTimer || 0) * 4.5) % cycle.length] : 0];
  }

  const cx = e.x + e.w / 2;
  const hitP = (e.hitSquashTimer || 0) > 0 ? (e.hitSquashTimer / 0.14) : 0;
  const sx = 1 + hitP * 0.08;
  const sy = 1 - hitP * 0.07;

  targetCtx.save();
  targetCtx.translate(cx, e.y + e.h);
  targetCtx.fillStyle = "rgba(15,23,42,0.30)";
  targetCtx.beginPath();
  targetCtx.ellipse(0, -2, e.w * 0.56, 8.5, 0, 0, Math.PI * 2);
  targetCtx.fill();
  targetCtx.scale((e.facing || 1) * sx, sy);

  if (frame) {
    const scale = Math.max(e.h * 1.12, 108) / Math.max(1, walk?.[0]?.h || frame.h);
    if (e.hurtTimer > 0) targetCtx.filter = "brightness(1.55) sepia(0.35)";
    targetCtx.drawImage(frame.canvas, -frame.footCenterX * scale, -frame.h * scale + 2, frame.w * scale, frame.h * scale);
  } else {
    targetCtx.fillStyle = "#cbd5e1";
    targetCtx.strokeStyle = "#1e293b";
    targetCtx.lineWidth = 2;
    targetCtx.fillRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
    targetCtx.strokeRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
  }
  targetCtx.restore();

  if (e.alive && state === "MELEE" && (e.attackFrame || 0) <= 1) {
    UBRender.drawTelegraphGlint(targetCtx, cx + (e.facing || 1) * 28, e.y + e.h * 0.36, "#7dd3fc", 0.55, 15);
  } else if (e.alive && state === "SUMMON" && (e.summonFrame || 0) <= 1) {
    UBRender.drawTelegraphGlint(targetCtx, cx, e.y + 16, "#38bdf8", 0.65, 18);
  }

  if (e.alive) {
    UBRender.drawHpBar(targetCtx, cx, e.y - 16, Math.max(76, e.w), e.hp, e.maxHp,
      e.stunTimer > 0 ? "#fde047" : "#38bdf8", { h: 6, border: true });
  }
}

function drawStage002TreasurePickup(targetCtx, p, bob) {
  const items = STAGE_002_TREASURE_SHEET?.loaded ? STAGE_002_TREASURE_SHEET.items : null;
  const variant = Math.max(0, Math.min(2, Number(p.treasureVariant) || 0));
  const sprite = items?.length ? (items[Math.min(variant, items.length - 1)] || items[0]) : null;

  if (!sprite) {
    const y = Math.round(p.y + bob);
    targetCtx.fillStyle = variant === 2 ? "#38bdf8" : (variant === 1 ? "#f43f5e" : "#f59e0b");
    targetCtx.fillRect(p.x + 2, y + 6, p.w - 4, p.h - 6);
    targetCtx.strokeStyle = "#fef08a";
    targetCtx.lineWidth = 2;
    targetCtx.strokeRect(p.x + 2, y + 6, p.w - 4, p.h - 6);
    return;
  }

  const auraColors = [
    [[0, "rgba(250, 204, 21, 0.28)"], [1, "rgba(250, 204, 21, 0)"]],
    [[0, "rgba(125, 211, 252, 0.38)"], [1, "rgba(125, 211, 252, 0)"]],
    [[0, "rgba(192, 132, 252, 0.34)"], [1, "rgba(192, 132, 252, 0)"]]
  ];

  UBRender.drawGlowingPickup(targetCtx, sprite, p, bob, {
    fitHeight: variant === 1 ? Math.max(p.h * 1.55, 62) : Math.max(p.h * 1.38, 54),
    bobScale: variant === 1 ? 0.75 : 0.35,
    auraScale: 0.72,
    auraStops: auraColors[variant],
    shadow: true,
    phaseSeed: variant * 1.9,
    sparkles: [{ rx: 0.5 + (variant - 1) * 0.14, ry: 0.32, speed: 3.2, offset: 0, threshold: 0.35, minR: 2.3, ampR: 4.2 }]
  });
}

// ============================================================================
// BOOK 002 STAGE RENDERER REGISTRATION
// ============================================================================

const stage002Renderer = {
  isDarkDungeon: () => true,
  hideOffscreenIndicator: (e) => Boolean(e && e.kind === "yeti_hand"),

  drawBack(scr) {
    UBRender.captureTransform();
    if (scr && !scr.stageId) scr.stageId = "002";
    UBRender.ensureHeroSpawnValid(scr);
    const { w, h } = stage002WorldSize(scr);
    drawStage002Background(ctx, scr, w, h);
    if (typeof SNOW_SYSTEM !== "undefined") drawSnowParticles(ctx, SNOW_SYSTEM.layer1);
    drawBottomlessChasmAbyss(ctx, scr, w, h);
  },

  drawLandscape(scr) {
    UBRender.captureTransform();
    const { w, h } = stage002WorldSize(scr);
    drawStage002Terrain(ctx, scr, w, h);
    stage002DrawGroundHands(ctx, scr);
    drawNotebookHeaderOverlay(true, "SNOW PEAK 寒霜雪峰 吹雪の山頂", "#7dd3fc", {
      bossLabel: "SUMMIT BOSS 山頂首領 山頂ボス",
      boxFill: "rgba(15, 23, 42, 0.62)",
      boxStroke: "rgba(125, 211, 252, 0.45)"
    });
  },

  drawFront() {
    UBRender.captureTransform();
    if (typeof SNOW_SYSTEM !== "undefined") drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
  },

  drawPickup(p, bob) {
    if (p && p.type === "treasure") {
      drawStage002TreasurePickup(ctx, p, bob);
      return true;
    }
    return false;
  },

  drawEnemy(e) {
    if (!e || e.kind === "alien") return false;
    if (e.kind === "yeti_hand") return true;

    let handled = false;
    const isYeti = typeof isSnowPeakYetiBoss002 === "function" && isSnowPeakYetiBoss002(e);
    if (isYeti || e.kind === "giant" || e.isBoss) { drawYetiBoss(ctx, e); handled = true; }
    else if (e.kind === "wolf" || e.kind === "alpha_wolf") { drawWolfEnemy(ctx, e); handled = true; }
    else if (e.kind === "bowman") { drawBowmanEnemy(ctx, e); handled = true; }

    if (handled && (e.stunTimer || 0) > 0 && typeof drawEnemyStunStars === "function") {
      drawEnemyStunStars(e);
    }
    return handled;
  },

  drawProjectile(proj) {
    return drawBowmanArrow002(proj);
  }
};

// Thin backward-compatible wrappers for any legacy main.js hooks
function renderStage002WorldBack(targetCtx, scr) {
  stage002Renderer.drawBack(scr);
  stage002Renderer.drawLandscape(scr);
  if (typeof drawScreenEntities === "function") drawScreenEntities(scr);
}

function renderStage002WorldFront() {
  stage002Renderer.drawFront();
}

UBRender.registerRenderer("002", stage002Renderer);
