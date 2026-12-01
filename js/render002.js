// js/render002.js //
"use strict";

// Flip to -1 if your wolf sprite sheet faces left in its raw PNG
const WOLF_SPRITE_NATIVE_FACING = 1;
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
    // Subtle alpine mist tint so foreground snow platforms pop cleanly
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
  // Visual abyssal fog + jagged ice stalagmites along the bottom chasm line
  const abyssGrad = ctx.createLinearGradient(0, worldH - 46, 0, worldH);
  abyssGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
  abyssGrad.addColorStop(0.55, "rgba(15, 23, 42, 0.58)");
  abyssGrad.addColorStop(1, "rgba(2, 6, 23, 0.92)");
  ctx.fillStyle = abyssGrad;
  ctx.fillRect(0, worldH - 46, worldW, 46);

  // Mark open chasm gaps along the bottom tier (Y = worldH - 34)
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

function drawStage002Terrain(ctx, scr, worldW, worldH) {
  const pathSprite = (typeof STAGE_002_PATH2_SPRITE !== "undefined" && STAGE_002_PATH2_SPRITE.loaded)
    ? STAGE_002_PATH2_SPRITE.canvas
    : ((typeof STAGE_002_PATH_SPRITE !== "undefined" && STAGE_002_PATH_SPRITE.loaded)
      ? STAGE_002_PATH_SPRITE.canvas
      : null);

  // 1. Diagonal Snow Slopes
  for (const sl of (scr.slopes || [])) {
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

    // Thick white snow crust + icy highlight along slope surface
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sl.x1, sl.y1 + 2);
    ctx.lineTo(sl.x2, sl.y2 + 2);
    ctx.stroke();

    ctx.strokeStyle = sl.slippery !== false ? "#38bdf8" : "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sl.x1, sl.y1 + 6);
    ctx.lineTo(sl.x2, sl.y2 + 6);
    ctx.stroke();
    ctx.restore();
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
      // Snow cap on top of vertical wall
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(s.x - 1, s.y - 2, s.w + 2, 6);
      continue;
    }

    if (s.y <= 32) {
      // Ceiling with icicle fringe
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
      const tileH = Math.max(22, Math.min(36, s.h + 6));
      const scale = tileH / pathSprite.height;
      const tileW = Math.max(32, Math.round(pathSprite.width * scale));

      ctx.save();
      ctx.beginPath();
      ctx.rect(s.x, s.y - 3, s.w, s.h + 8);
      ctx.clip();
      for (let tx = s.x; tx < s.x + s.w; tx += tileW) {
        ctx.drawImage(pathSprite, tx, s.y - 2, tileW, tileH);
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

  // 3. One-way Frosted Snow Bridges
  for (const p of (scr.oneWay || [])) {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(p.x, p.y + 3, p.w, Math.max(6, p.h - 3));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(p.x, p.y + 4, p.w, 2);
  }

  // 4. Snow-Dusted Ladders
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

  // 5. Exit Portal / Peak Gate
  if (scr.exit) {
    const ex = scr.exit;
    ctx.save();
    ctx.fillStyle = "rgba(14, 165, 233, 0.22)";
    ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", ex.x + ex.w * 0.5, ex.y - 6);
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
    } else if (Math.abs(e.vx || 0) > 8) {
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
    drawFlippedOrNormal(ctx, sprite, drawX, drawY, drawW, drawH, flipX);
    ctx.restore();
  } else {
    // Crisp pixel fallback if wolf.png / alpha_wolf.png has not loaded yet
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

  // Diegetic HP bar & Alpha badge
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

function drawStage002PickupsAndProjectiles(ctx, scr) {
  const bob = Math.sin(Date.now() * 0.005) * 3;

  for (const p of (scr.pickups || [])) {
    if (p.collected) continue;
    const py = Math.round(p.y + bob);
    if (p.type === "crown" && EXTRA_SPRITES?.crown?.loaded) {
      ctx.drawImage(EXTRA_SPRITES.crown, p.x, py, p.w, p.h);
    } else if (p.type === "chicken" && EXTRA_SPRITES?.chicken?.loaded) {
      ctx.drawImage(EXTRA_SPRITES.chicken, p.x, py, p.w, p.h);
    } else {
      ctx.fillStyle = p.type === "chicken" ? "#4ade80" : "#fbbf24";
      ctx.fillRect(p.x + 4, py + 4, p.w - 8, p.h - 8);
    }
  }

  const arrowSprite = EXTRA_SPRITES?.bowman?.frames?.arrow;
  const ballSprite = EXTRA_SPRITES?.cannonball?.loaded ? EXTRA_SPRITES.cannonball.canvas : null;

  for (const proj of (game.projectiles || [])) {
    if (proj.kind === "arrow") {
      if (arrowSprite) {
        drawFlippedOrNormal(ctx, arrowSprite, proj.x, proj.y, proj.w, proj.h, proj.vx < 0);
      } else {
        ctx.save();
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y + proj.h * 0.5);
        ctx.lineTo(proj.x + proj.w, proj.y + proj.h * 0.5);
        ctx.stroke();
        ctx.restore();
      }
    } else if (proj.kind === "cannonball") {
      if (ballSprite) {
        ctx.drawImage(ballSprite, proj.x, proj.y, proj.w, proj.h);
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(proj.x + proj.w * 0.5, proj.y + proj.h * 0.5, proj.w * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawHeroOnStage002(ctx, heroEntity) {
  if (!heroEntity) return;
  if (heroEntity.invulnTimer > 0 && Math.floor(heroEntity.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const baseLayer = CHAR_LAYERS?.base?.loaded ? CHAR_LAYERS.base.canvas : null;
  const flipX = (heroEntity.facing || 1) < 0;
  const drawW = Math.round(heroEntity.w * 1.35);
  const drawH = Math.round(heroEntity.h * 1.08);
  const drawX = Math.round(heroEntity.x + (heroEntity.w - drawW) * 0.5);
  const drawY = Math.round(heroEntity.y + heroEntity.h - drawH);

  if (baseLayer) {
    drawFlippedOrNormal(ctx, baseLayer, drawX, drawY, drawW, drawH, flipX);
    for (const traitKey of ["blind", "deaf", "prosthesis", "tremor", "asthma"]) {
      if (heroEntity.traits?.[traitKey] && CHAR_LAYERS[traitKey]?.loaded) {
        drawFlippedOrNormal(ctx, CHAR_LAYERS[traitKey].canvas, drawX, drawY, drawW, drawH, flipX);
      }
    }
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(heroEntity.x, heroEntity.y, heroEntity.w, heroEntity.h);
  }

  if (heroEntity.hasMissileHat && EXTRA_SPRITES?.hat?.loaded) {
    drawFlippedOrNormal(
      ctx,
      EXTRA_SPRITES.hat.canvas,
      drawX + 4,
      drawY - 12,
      drawW - 8,
      18,
      flipX
    );
  }

  // Melee slash arc
  if (heroEntity.swingTimer > 0) {
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    const cx = heroEntity.facing > 0 ? heroEntity.x + heroEntity.w : heroEntity.x;
    const cy = heroEntity.y + heroEntity.h * 0.48;
    ctx.beginPath();
    if (heroEntity.facing > 0) {
      ctx.arc(cx, cy, 34, -0.9, 0.9);
    } else {
      ctx.arc(cx, cy, 34, Math.PI - 0.9, Math.PI + 0.9);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function renderStage002(ctx, scr, heroEntity, gameState) {
  const worldW = scr.worldW || (typeof W === "number" ? W : 984);
  const worldH = scr.worldH || (typeof H === "number" ? H : 621);

  ctx.save();
  if (gameState?.shakeTimer > 0) {
    const mag = gameState.shakeMag || 5;
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }

  // 1. Mountain Background
  drawStage002Background(ctx, scr, worldW, worldH);

  // 2. Background Snow Layer 1 (behind terrain & characters)
  if (typeof SNOW_SYSTEM !== "undefined") {
    drawSnowParticles(ctx, SNOW_SYSTEM.layer1);
  }

  // 3. Snow Slopes, Ledges, Ladders & Bottomless Chasm Fog
  drawBottomlessChasmAbyss(ctx, scr, worldW, worldH);
  drawStage002Terrain(ctx, scr, worldW, worldH);

  // 4. Pickups & Projectiles
  drawStage002PickupsAndProjectiles(ctx, scr);

  // 5. Enemies (Frost Wolf, Silver Alpha Wolf & Snow Crossbowman)
  for (const e of (scr.enemies || [])) {
    if (!e.alive) continue;
    if (e.kind === "wolf" || e.kind === "alpha_wolf") {
      drawWolfEnemy(ctx, e);
    } else if (e.kind === "bowman") {
      drawBowmanEnemy(ctx, e);
    }
  }

  // 6. Hero
  drawHeroOnStage002(ctx, heroEntity);

  // 7. Hit Sparks & Floating Combat Text
  for (const pt of (gameState?.particles || [])) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    ctx.restore();
  }

  for (const ft of (gameState?.floatingTexts || [])) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#0f172a";
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 8. Foreground Snow Layer 2 (lightly in front of terrain & characters)
  if (typeof SNOW_SYSTEM !== "undefined") {
    drawSnowParticles(ctx, SNOW_SYSTEM.layer2);
  }

  // 9. Blind Trait Radial Darkness Mask
  if (heroEntity?.traits?.blind) {
    const hx = heroEntity.x + heroEntity.w * 0.5;
    const hy = heroEntity.y + heroEntity.h * 0.4;
    const rad = heroEntity.stats?.visionRadius ?? 135;
    const mask = ctx.createRadialGradient(hx, hy, rad * 0.45, hx, hy, rad);
    mask.addColorStop(0, "rgba(2, 6, 23, 0)");
    mask.addColorStop(1, "rgba(2, 6, 23, 0.96)");
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, worldW, worldH);
  }

  ctx.restore();
}
