// js/render002.js
"use strict";

const WOLF_SPRITE_NATIVE_FACING = -1;
const BOWMAN_SPRITE_NATIVE_FACING = 1;

// true = show a magenta dot where the wrist opening should meet the snow.
const STAGE002_DEBUG_HAND_ANCHOR = false;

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

function stage002Sprites() {
  return typeof EXTRA_SPRITES !== "undefined" ? EXTRA_SPRITES : {};
}

function stage002WorldSize(scr) {
  return {
    w: scr.worldW || (typeof W === "number" ? W : 984),
    h: scr.worldH || (typeof H === "number" ? H : 621)
  };
}

function drawSnowParticles(ctx, pool) {
  if (!Array.isArray(pool)) return;
  ctx.save();
  ctx.fillStyle = "#f8fafc";
  for (const f of pool) {
    ctx.globalAlpha = f.alpha;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStage002Background(ctx, scr, worldW, worldH) {
  const key = scr.bgTemplate || "bg001";
  const img = typeof STAGE_002_BG_TEMPLATES !== "undefined"
    ? STAGE_002_BG_TEMPLATES[key] : null;

  if (img && img.loaded) {
    ctx.drawImage(img, 0, 0, worldW, worldH);
    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, worldH);
    grad.addColorStop(0, "#1e293b");
    grad.addColorStop(0.55, "#475569");
    grad.addColorStop(1, "#cbd5e1");
    ctx.fillStyle = grad;
  }
  ctx.fillRect(0, 0, worldW, worldH);
}

function drawBottomlessChasmAbyss(ctx, scr, worldW, worldH) {
  const grad = ctx.createLinearGradient(0, worldH - 46, 0, worldH);
  grad.addColorStop(0, "rgba(15, 23, 42, 0)");
  grad.addColorStop(0.55, "rgba(15, 23, 42, 0.58)");
  grad.addColorStop(1, "rgba(2, 6, 23, 0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, worldH - 46, worldW, 46);

  const floorY = worldH - 34;
  ctx.save();
  ctx.fillStyle = "rgba(186, 230, 253, 0.24)";
  for (let x = 32; x < worldW - 32; x += 24) {
    const floor = (scr.solids || []).some(
      s => s.y >= floorY - 8 && x >= s.x && x <= s.x + s.w
    );
    if (!floor) {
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

function getAlignedSnowPathSprite() {
  const holder =
    typeof STAGE_002_PATH_SPRITE !== "undefined" && STAGE_002_PATH_SPRITE.loaded
      ? STAGE_002_PATH_SPRITE
      : typeof STAGE_002_PATH2_SPRITE !== "undefined" && STAGE_002_PATH2_SPRITE.loaded
        ? STAGE_002_PATH2_SPRITE : null;

  if (!holder || !holder.canvas) return null;
  if (holder._alignedCanvas) return holder._alignedCanvas;

  const src = holder.canvas;
  const w = src.width, h = src.height;
  if (!w || !h) return null;

  try {
    const probe = document.createElement("canvas");
    probe.width = w;
    probe.height = h;
    const pc = probe.getContext("2d");
    pc.drawImage(src, 0, 0);
    const image = pc.getImageData(0, 0, w, h);
    const d = image.data;
    const tops = [];
    let bottom = -1;

    for (let x = 0; x < w; x++) {
      let inMargin = true;
      let top = -1;
      for (let y = 0; y < h; y++) {
        const i = (y * w + x) * 4;
        if (!d[i + 3]) continue;
        if (inMargin) {
          if (
            d[i] > 224 && d[i + 1] > 224 && d[i + 2] > 224 &&
            Math.abs(d[i] - d[i + 2]) < 20
          ) {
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
      const out = document.createElement("canvas");
      out.width = w;
      out.height = Math.max(8, bottom - top + 1);
      out.getContext("2d").drawImage(probe, 0, -top);
      holder._alignedCanvas = out;
      return out;
    }
  } catch (_) {
    // Canvas pixels may be unreadable when the asset is cross-origin.
  }

  holder._alignedCanvas = src;
  return src;
}

function drawStage002Terrain(ctx, scr, worldW, worldH) {
  const path = getAlignedSnowPathSprite();

  // 1. Snow slopes.
  for (const sl of scr.slopes || []) {
    const span = sl.x2 - sl.x1;
    if (span <= 0) continue;
    const m = (sl.y2 - sl.y1) / span;
    ctx.save();

    if (path) {
      const th = 44;
      const tw = Math.max(48, Math.round(path.width * th / Math.max(1, path.height)));
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1 - 5);
      ctx.lineTo(sl.x2, sl.y2 - 5);
      ctx.lineTo(sl.x2, sl.y2 + th + 8);
      ctx.lineTo(sl.x1, sl.y1 + th + 8);
      ctx.closePath();
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      for (let x = sl.x1; x < sl.x2; x += tw) {
        ctx.save();
        ctx.transform(1, m, 0, 1, x, sl.y1 + (x - sl.x1) * m - 3);
        ctx.drawImage(path, 0, 0, tw, th);
        ctx.restore();
      }
    } else {
      const depth = sl.thickness || 26;
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(sl.x2, sl.y2);
      ctx.lineTo(sl.x2, sl.y2 + depth);
      ctx.lineTo(sl.x1, sl.y1 + depth);
      ctx.closePath();
      const grad = ctx.createLinearGradient(
        0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + depth
      );
      grad.addColorStop(0, "#bae6fd");
      grad.addColorStop(0.35, "#64748b");
      grad.addColorStop(1, "#334155");
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1 + 2);
      ctx.lineTo(sl.x2, sl.y2 + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Floors, walls, and ceilings.
  for (const s of scr.solids || []) {
    if (s.h > s.w && s.y < worldH - 40) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(s.x - 1, s.y - 2, s.w + 2, 6);
    } else if (s.y <= 32) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = "#e0f2fe";
      for (let x = s.x + 14; x < s.x + s.w - 14; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x - 5, s.y + s.h);
        ctx.lineTo(x, s.y + s.h + 12);
        ctx.lineTo(x + 5, s.y + s.h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (path && s.w >= 48) {
      const th = Math.max(24, Math.min(40, s.h + 10));
      const tw = Math.max(32, Math.round(path.width * th / path.height));
      ctx.save();
      ctx.beginPath();
      ctx.rect(s.x, s.y - 4, s.w, th + 8);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      for (let x = s.x; x < s.x + s.w; x += tw) {
        ctx.drawImage(path, x, s.y - 3, tw, th);
      }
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

  // 3. One-way bridges.
  for (const p of scr.oneWay || []) {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(p.x, p.y + 3, p.w, Math.max(6, p.h - 3));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(p.x, p.y + 4, p.w, 2);
  }

  // 4. Chasm warning flags.
  for (const st of scr.cliffStakes || []) {
    const slopeY = typeof sampleSlopeFloorY === "function"
      ? sampleSlopeFloorY(scr, st.x) : null;
    const y = Number.isFinite(slopeY) ? slopeY : st.y;
    const dir = st.side === "left" ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(st.x, y + 4);
    ctx.lineTo(st.x, y - 22);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(st.x, y - 22);
    ctx.lineTo(st.x + dir * 11, y - 17);
    ctx.lineTo(st.x, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 5. Ladders.
  for (const l of scr.ladders || []) {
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
    for (let y = l.y + 10; y < l.y + l.h - 6; y += 16) {
      ctx.beginPath();
      ctx.moveTo(l.x + 4, y);
      ctx.lineTo(l.x + l.w - 4, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Exit.
  if (scr.exit) {
    const ex = scr.exit;
    const locked = Boolean(ex.lockedUntilBossDead && !game.bossDefeated);
    ctx.save();
    ctx.fillStyle = locked ? "rgba(239,68,68,0.22)" : "rgba(14,165,233,0.22)";
    ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
    ctx.strokeStyle = locked ? "#f87171" : "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(ex.label || "EXIT", ex.x + ex.w / 2, ex.y - 6);
    ctx.restore();
  }
}

function stage002HpBar(ctx, cx, y, w, hp, maxHp, color, h = 4) {
  const x = Math.round(cx - w / 2);
  y = Math.round(y);
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = h === 6 ? "rgba(15,23,42,0.85)" : "rgba(15,23,42,0.78)";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.round(w * ratio), h);
}

function drawWolfEnemy(ctx, e) {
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
    else if (e.aiState !== "STUN" && Math.abs(e.vx || 0) > 8) {
      sprite = Math.floor(e.animTimer || 0) % 2 === 0 ? f.walk1 : f.walk2;
    } else sprite = f.idle;
  }

  if (e.aiState === "ROAR") {
    const pulse = (Date.now() % 450) / 450;
    ctx.save();
    ctx.strokeStyle = `rgba(125,211,252,${0.85 * (1 - pulse)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, e.y + e.h * 0.42, 18 + pulse * 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (sprite) {
    const h = Math.round(e.h * 1.18);
    const w = Math.max(e.w, Math.round(h * sprite.width / Math.max(1, sprite.height)));
    if (e.hurtTimer > 0) ctx.filter = "brightness(1.85) saturate(1.6)";
    else if (e.stunTimer > 0) ctx.filter = "sepia(0.6) brightness(1.25)";
    drawFlippedOrNormal(ctx, sprite, cx - w / 2, e.y + e.h - h, w, h,
      face !== WOLF_SPRITE_NATIVE_FACING);
  } else {
    ctx.fillStyle = alpha ? "#e2e8f0" : "#93c5fd";
    ctx.fillRect(e.x, e.y + 8, e.w, e.h - 8);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(face > 0 ? e.x + e.w - 14 : e.x, e.y + 2, 14, 14);
  }
  ctx.restore();

  if (e.aiState === "LEAP") {
    ctx.save();
    ctx.strokeStyle = alpha ? "rgba(224,242,254,0.85)" : "rgba(56,189,248,0.8)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(face > 0 ? e.x + e.w + 6 : e.x - 6, e.y + e.h * 0.45, 14, -0.7, 0.7);
    ctx.stroke();
    ctx.restore();
  }

  if (e.hp < e.maxHp || alpha) {
    stage002HpBar(ctx, cx, e.y - 12, alpha ? 48 : 38, e.hp, e.maxHp,
      alpha ? "#38bdf8" : "#f87171");
  }
}

function drawBowmanEnemy(ctx, e) {
  const sheet = stage002Sprites().bowman;
  const f = sheet && sheet.loaded ? sheet.frames : null;
  const name = {
    STUN: "stun", DRAW1: "draw1", DRAW2: "draw2", AIM: "aim", FIRE: "fire"
  }[e.aiState] || "idle";
  const sprite = f && (f[name] || f.idle);
  const cx = e.x + e.w / 2;
  if (sprite) {
    const h = Math.round(e.h * 1.12);
    const w = Math.max(e.w, Math.round(h * sprite.width / Math.max(1, sprite.height)));
    ctx.save();
    if (e.hurtTimer > 0) ctx.filter = "brightness(1.8)";
    drawFlippedOrNormal(ctx, sprite, cx - w / 2, e.y + e.h - h, w, h,
      (e.facing || -1) !== BOWMAN_SPRITE_NATIVE_FACING);
    ctx.restore();
  } else {
    ctx.fillStyle = "#334155";
    ctx.fillRect(e.x, e.y, e.w, e.h);
  }
  if (e.hp < e.maxHp) {
    stage002HpBar(ctx, cx, e.y - 10, 36, e.hp, e.maxHp, "#f87171");
  }
}

// ============================================================================
// YETI HAND: terrain contact, visible idle crack, and raised-hand placement.
// ============================================================================

const STAGE002_HAND_SURFACES = new WeakMap();
const STAGE002_HAND_CONTACTS = new WeakMap();

function resolveYetiHandSurface(e, scr) {
  const cx = e.x + e.w / 2;
  const bottom = e.y + e.h;
  const target = Number.isFinite(e.groundY) ? e.groundY : bottom;
  let best = null;
  let bestDistance = Infinity;

  function consider(y, angle) {
    if (!Number.isFinite(y)) return;
    // Exclude a bridge high overhead; allow slight embedding in the snow.
    if (y < Math.min(e.y, target) - 12) return;
    const distance = Math.abs(y - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { y, angle };
    }
  }

  if (scr) {
    for (const sl of scr.slopes || []) {
      const dx = sl.x2 - sl.x1;
      if (!dx || cx < Math.min(sl.x1, sl.x2) || cx > Math.max(sl.x1, sl.x2)) continue;
      const m = (sl.y2 - sl.y1) / dx;
      consider(sl.y1 + (cx - sl.x1) * m, Math.atan(m));
    }
    for (const list of [scr.solids || [], scr.oneWay || []]) {
      for (const s of list) {
        if (cx >= s.x && cx <= s.x + s.w) consider(s.y, 0);
      }
    }
  }

  return best || {
    y: Number.isFinite(e.groundY) ? e.groundY :
      Number.isFinite(e.baseY) ? e.baseY : bottom,
    angle: 0
  };
}

function stage002HandSurface(e, scr, state) {
  const cx = e.x + e.w / 2;
  let saved = STAGE002_HAND_SURFACES.get(e);
  // Lock the contact while emerging: animation/hitbox motion must not move it.
  if (!saved || saved.scr !== scr || state === "IDLE" || Math.abs(cx - saved.x) > 1) {
    const surface = resolveYetiHandSurface(e, scr);
    saved = { scr, x: cx, y: surface.y, angle: surface.angle };
    STAGE002_HAND_SURFACES.set(e, saved);
  }
  return saved;
}

function stage002DrawHandCrack(ctx, width) {
  // Local origin is inside the snow cap, not in the air above its outline.
  ctx.save();
  ctx.scale(width / 32, 1);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  function trace() {
    ctx.beginPath();
    ctx.moveTo(-16, -1);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-8, -1.5);
    ctx.lineTo(-4, 0.5);
    ctx.lineTo(0, -0.5);
    ctx.lineTo(4, 1);
    ctx.lineTo(8, -1);
    ctx.lineTo(12, 0);
    ctx.lineTo(16, -1);
    ctx.moveTo(-7, -1);
    ctx.lineTo(-9, -3);
    ctx.lineTo(-12, -4);
    ctx.moveTo(4, 1);
    ctx.lineTo(7, 3);
    ctx.lineTo(10, 3.5);
  }

  trace();
  ctx.strokeStyle = "#d9efff";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = "#202938";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-2, -1.5);
  ctx.lineTo(2, -1);
  ctx.lineTo(6, 0.5);
  ctx.lineTo(1, 1.7);
  ctx.lineTo(-3, 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function stage002HandContact(sprite) {
  const cached = STAGE002_HAND_CONTACTS.get(sprite);
  if (cached) return cached;
  const w = sprite.naturalWidth || sprite.width;
  const h = sprite.naturalHeight || sprite.height;
  let result = { x: 0.5, y: 0.78 };
  if (!(w > 0 && h > 0)) return result;

  try {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(sprite, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;

    // Count the dark opening on BOTH sides of the pale wrist.
    // Restrict the search to the lower portion of the visible artwork,
    // not the lower portion of any transparent padding around the frame.
    let top = h, bottom = -1, left = w, right = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] < 128) continue;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    if (bottom >= top) {
      const bw = right - left + 1, bh = bottom - top + 1;
      result = {
        x: (left + bw * 0.5) / w,
        y: (top + bh * 0.78) / h
      };
      const start = top + Math.floor(bh * 0.45);
      const x0 = left + Math.floor(bw * 0.08);
      const x1 = right - Math.floor(bw * 0.08);
      const rows = [];
      let peak = 0, peakRow = 0;
      for (let y = start; y <= bottom; y++) {
        let n = 0, sumX = 0;
        for (let x = x0; x <= x1; x++) {
          const p = (y * w + x) * 4;
          if (d[p + 3] >= 160 && Math.max(d[p], d[p + 1], d[p + 2]) < 55) {
            n++;
            sumX += x + 0.5;
          }
        }
        if (n > peak) {
          peak = n;
          peakRow = rows.length;
        }
        rows.push({ n, sumX, y });
      }

      if (peak >= Math.max(3, bw * 0.06)) {
        // Only average the contiguous dark band around the widest row.
        let a = peakRow, b = peakRow;
        while (a > 0 && rows[a - 1].n >= peak * 0.7) a--;
        while (b + 1 < rows.length && rows[b + 1].n >= peak * 0.7) b++;
        let count = 0, sx = 0, sy = 0;
        for (let i = a; i <= b; i++) {
          count += rows[i].n;
          sx += rows[i].sumX;
          sy += rows[i].n * (rows[i].y + 0.5);
        }
        result = { x: sx / count / w, y: sy / count / h };
      }
    }
  } catch (_) {
    // Drawing still works if the browser disallows pixel readback.
  }
  STAGE002_HAND_CONTACTS.set(sprite, result);
  return result;
}

function drawYetiHandEnemy(ctx, e, scr) {
  const state = e.aiState || "IDLE";
  const idle = state === "IDLE";
  const base = stage002HandSurface(e, scr, state);
  const cx = e.x + e.w / 2;

  // The snow texture starts at collisionY - 3. Placing the opening at
  // collisionY + 2 puts it on the white cap rather than above the rim.
  const surfaceY = base.y + 2;
  const crackW = Math.max(22, Math.min(38, e.w * 0.75));
  const windup = Math.max(0.1, e.windupSec || 2.2);
  const progress = Math.max(0, Math.min(1, 1 - (e.aiTimer || 0) / windup));

  ctx.save();
  ctx.translate(cx, surfaceY);
  ctx.rotate(base.angle);
  if ((e.facing || 1) < 0) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = false;

  // Always present, even if the idle image is transparent or missing.
  stage002DrawHandCrack(ctx, crackW);

  if (!idle) {
    const bank = stage002Sprites();
    const sheet = bank.yeti_hand || bank.yetiHand;
    const f = sheet && sheet.loaded ? sheet.frames : null;
    let sprite = null;

    if (f) {
      if (state === "EMERGE") {
        if (progress < 0.35) sprite = f.emerge1;
        else if (progress < 0.70) sprite = f.emerge2 || f.reach;
        else sprite = f.reach || f.strike;
      } else {
        sprite = f.strike || f.reach || f.emerge2;
      }
    } else if (sheet && sheet.loaded) {
      sprite = sheet.canvas || sheet.img || sheet;
    }

    if (sprite && (!f || sprite !== f.idle)) {
      const sw = sprite.naturalWidth || sprite.width || 1;
      const sh = sprite.naturalHeight || sprite.height || 1;
      const dw = Math.max(68, Math.round(e.w * 1.7));
      const dh = dw * sh / sw;
      const p = stage002HandContact(sprite);

      if (e.hurtTimer > 0) ctx.filter = "brightness(1.8)";
      else if (e.stunTimer > 0) ctx.filter = "sepia(0.55) brightness(1.25)";

      // The wrist opening lands exactly on the procedural idle crack.
      ctx.drawImage(sprite, -p.x * dw, -p.y * dh, dw, dh);
    } else if (!f || state !== "EMERGE" || progress >= 0.35) {
      const amount = state === "EMERGE" ? Math.max(0.2, progress) : 1;
      const top = -Math.round(52 * amount);
      ctx.fillStyle = "#e0f2fe";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.fillRect(-8, top + 12, 16, Math.max(1, -top - 12));
      ctx.strokeRect(-8, top + 12, 16, Math.max(1, -top - 12));
      for (let i = -1; i <= 1; i++) ctx.fillRect(i * 6 - 2, top, 4, 14);
    }
  }

  ctx.restore();
  if (STAGE002_DEBUG_HAND_ANCHOR) {
    ctx.save();
    ctx.fillStyle = "#ff00ff";
    ctx.fillRect(Math.round(cx) - 2, Math.round(surfaceY) - 2, 5, 5);
    ctx.restore();
  }

  if (!idle && e.hp < e.maxHp) {
    stage002HpBar(ctx, cx, surfaceY - 62, 34, e.hp, e.maxHp, "#38bdf8");
  }
}

// Hands belong to the landscape pass. This is deliberately called AFTER
// all terrain and BEFORE ordinary enemies/player, not in the snow overlay.
function stage002DrawGroundHands(ctx, scr) {
  for (const e of scr.enemies || []) {
    if (e && e.alive !== false && e.alive !== 0 && e.kind === "yeti_hand") {
      drawYetiHandEnemy(ctx, e, scr);
    }
  }
}

// ============================================================================
// YETI BOSS
// ============================================================================

const YETI_SPRITE_BANK = {
  walk:   { src: "Stages/002/monsters/yeti001.jpg", img: null, frames: null },
  attack: { src: "Stages/002/monsters/yeti002.jpg", img: null, frames: null },
  summon: { src: "Stages/002/monsters/yeti003.jpeg", img: null, frames: null }
};

function initYetiSpriteBank() {
  for (const entry of Object.values(YETI_SPRITE_BANK)) {
    if (!entry.img) {
      entry.img = new Image();
      entry.img.src = entry.src;
    }
    if (!entry.frames && entry.img.complete && entry.img.naturalWidth > 0) {
      try {
        entry.frames = sliceAndKeyYetiSheet(entry.img);
      } catch (_) {
        entry.frames = [];
      }
    }
  }
}

function stage002InkBands(flags, minimum) {
  const runs = [];
  let start = -1;
  for (let i = 0; i <= flags.length; i++) {
    if (i < flags.length && flags[i]) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      if (i - start >= minimum) runs.push([start, i - 1]);
      start = -1;
    }
  }
  return runs;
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

  function visit(i) {
    if (seen[i]) return;
    const p = i * 4;
    const lo = Math.min(d[p], d[p + 1], d[p + 2]);
    const hi = Math.max(d[p], d[p + 1], d[p + 2]);
    if (lo >= 232 && hi - lo <= 18) {
      seen[i] = 1;
      queue[tail++] = i;
    }
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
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

function extractCroppedYetiFrame(source, d, sheetW, x0, y0, x1, y1) {
  let left = x1 + 1, right = -1, top = y1 + 1, bottom = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (d[(y * sheetW + x) * 4 + 3] <= 24) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return null;
  const w = right - left + 1, h = bottom - top + 1;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(source, left, top, w, h, 0, 0, w, h);
  let sx = 0, n = 0;
  for (let y = Math.max(top, bottom - Math.round(h * 0.18)); y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (d[(y * sheetW + x) * 4 + 3] > 40) {
        sx += x - left;
        n++;
      }
    }
  }
  return { canvas, w, h, footCenterX: n ? sx / n : w / 2 };
}

function drawYetiBoss(ctx, e) {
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
    const step = Math.floor((e.animTimer || 0) * 4.5) % cycle.length;
    frame = walk[moving && walk.length >= 4 ? cycle[step] : 0];
  }

  const cx = e.x + e.w / 2;
  ctx.save();
  ctx.translate(cx, e.y + e.h);
  ctx.fillStyle = "rgba(15,23,42,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, -2, e.w * 0.54, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(e.facing || 1, 1);
  if (frame) {
    const baseH = walk?.[0]?.h || frame.h;
    const scale = Math.max(e.h * 1.12, 108) / Math.max(1, baseH);
    if (e.hurtTimer > 0) ctx.filter = "brightness(1.55) sepia(0.35)";
    ctx.drawImage(frame.canvas, -frame.footCenterX * scale, -frame.h * scale + 2,
      frame.w * scale, frame.h * scale);
  } else {
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.fillRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
    ctx.strokeRect(-e.w * 0.45, -e.h, e.w * 0.9, e.h);
  }
  ctx.restore();
  stage002HpBar(ctx, cx, e.y - 16, Math.max(76, e.w), e.hp, e.maxHp,
    e.stunTimer > 0 ? "#fde047" : "#38bdf8", 6);
}

function drawStage002BossOrSpecialEnemy(ctx, e) {
  if (e.kind !== "alien") {
    drawYetiBoss(ctx, e);
    return;
  }
  const a = stage002Sprites().alien;
  if (a?.loaded) {
    drawFlippedOrNormal(ctx, a.canvas || a.img || a, e.x - 4, e.y - 4,
      e.w + 8, e.h + 4, (e.facing || -1) > 0);
  } else {
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(e.x, e.y, e.w, e.h);
  }
  if (e.hp < e.maxHp) {
    stage002HpBar(ctx, e.x + e.w / 2, e.y - 10, 36, e.hp, e.maxHp, "#38bdf8");
  }
}

function drawStage002Pickups(ctx, scr) {
  const t = typeof game !== "undefined" ? game.elapsedTime : Date.now() * 0.001;
  const bob = Math.sin(t * 5) * 3;
  const bank = stage002Sprites();
  for (const p of scr.pickups || []) {
    if (p.collected) continue;
    const y = Math.round(p.y + bob);
    if (p.type === "crown" || p.type === "coin") {
      if (typeof drawShinyCoinPickup === "function") drawShinyCoinPickup(p, bob);
      else if (bank.crown?.loaded) {
        ctx.drawImage(bank.crown.canvas || bank.crown.img || bank.crown, p.x, y, p.w, p.h);
      }
    } else if (p.type === "chicken") {
      if (typeof drawChickenPickup === "function") drawChickenPickup(p, bob);
      else if (bank.chicken?.loaded) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bank.chicken.canvas || bank.chicken.img || bank.chicken, p.x, y, p.w, p.h);
        ctx.restore();
      } else {
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(p.x + 4, y + 4, p.w - 8, p.h - 8);
      }
    } else if (p.type === "hat" && bank.hat?.loaded) {
      ctx.drawImage(bank.hat.canvas || bank.hat.img || bank.hat, p.x, y, p.w, p.h);
    } else if (p.type === "treasure") {
      ctx.fillStyle = p.treasureVariant === 2 ? "#38bdf8" :
        p.treasureVariant === 1 ? "#f43f5e" : "#f59e0b";
      ctx.fillRect(p.x + 2, y + 6, p.w - 4, p.h - 6);
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 2, y + 6, p.w - 4, p.h - 6);
    } else {
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(p.x + 4, y + 4, p.w - 8, p.h - 8);
    }
  }
}

function drawStage002EnemyArrows(ctx) {
  for (const p of game.enemyProjectiles || []) {
    if (typeof drawFallbackEnemyArrow === "function") {
      drawFallbackEnemyArrow(p);
      continue;
    }
    const sprite = stage002Sprites().bowman?.frames?.arrow;
    const vx = p.vx ?? -110, vy = p.vy ?? 0;
    const facing = vx < 0 ? -1 : 1;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(p.x + (p.w || 28) / 2, p.y + (p.h || 6) / 2);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.rotate(Math.atan2(vy, Math.abs(vx) || 1) * facing);
    if (sprite) {
      const w = 46, h = Math.max(8, Math.round(w * sprite.height / Math.max(1, sprite.width)));
      ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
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
  for (const e of scr.enemies || []) {
    if (!e.alive || e.kind === "yeti_hand") continue;
    if (e.kind === "wolf" || e.kind === "alpha_wolf") drawWolfEnemy(ctx, e);
    else if (e.kind === "bowman") drawBowmanEnemy(ctx, e);
    else drawStage002BossOrSpecialEnemy(ctx, e);
  }
}

function stage002BackPass(ctx, scr) {
  const { w, h } = stage002WorldSize(scr);
  drawStage002Background(ctx, scr, w, h);
  if (typeof SNOW_SYSTEM !== "undefined") drawSnowParticles(ctx, SNOW_SYSTEM.layer1);
  drawBottomlessChasmAbyss(ctx, scr, w, h);
}

function stage002LandscapePass(ctx, scr) {
  const { w, h } = stage002WorldSize(scr);
  drawStage002Terrain(ctx, scr, w, h);
  stage002DrawGroundHands(ctx, scr);
}

// Legacy main.js entry points.
function renderStage002WorldBack(ctx, scr) {
  stage002BackPass(ctx, scr);
  stage002LandscapePass(ctx, scr);
  drawStage002EnemiesAndPickups(ctx, scr);
}

function renderStage002WorldFront(ctx, scr) {
  drawStage002EnemyArrows(ctx);
  if (typeof SNOW_SYSTEM !== "undefined") drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
}

// Registered render.js entry points.
window.STAGE_RENDERERS = window.STAGE_RENDERERS || {};
window.STAGE_RENDERERS["002"] = {
  isDarkDungeon() {
    return true;
  },

  drawBack(scr) {
    stage002BackPass(ctx, scr);
  },

  drawLandscape(scr) {
    stage002LandscapePass(ctx, scr);
    if (typeof drawNotebookHeaderOverlay === "function") {
      drawNotebookHeaderOverlay(true, "SNOW PEAK 寒霜雪峰 吹雪の山頂", "#7dd3fc");
    }
  },

  drawFront(scr) {
    if (typeof SNOW_SYSTEM !== "undefined") drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
  },

  drawPickup(p, bob, isDarkDungeon) {
    return false;
  },

  drawEnemy(e, isDarkDungeon) {
    // Already drawn on top of the snow in stage002LandscapePass.
    // Return true so render.js does not draw a second, floating hand.
    if (e.kind === "yeti_hand") return true;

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
