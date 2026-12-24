// Stages/005/render005.js // Book 05 (Limestone Cavern) 3D-Layered Renderer
"use strict";

function getAssets005() {
  return (typeof window !== "undefined" && window.STAGE005_ASSETS) ? window.STAGE005_ASSETS : null;
}

// Pre-seeded drifting cave dust / bioluminescent spore motes (no allocations per frame)
const CAVE_SPORES_005 = (() => {
  const arr = [];
  for (let i = 0; i < 28; i++) {
    arr.push({
      x: (i * 137) % 984,
      y: 60 + ((i * 89) % 600),
      r: 1.2 + (i % 3) * 0.7,
      vx: ((i % 2 === 0 ? 1 : -1) * (6 + (i % 5) * 2.5)),
      vy: 4 + (i % 4) * 2.2,
      phase: i * 0.9,
      color: i % 3 === 0 ? "#c084fc" : (i % 3 === 1 ? "#67e8f9" : "#fde68a")
    });
  }
  return arr;
})();

// ============================================================================
// PICKUPS (Glowing Crystal Shards + 3 Procedural/Optional Boss Vault Relics)
// ============================================================================

function drawStage005CrystalPickup(p, bob) {
  const sprite = getAssets005()?.getCoins();
  if (!sprite) {
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5 + bob * 0.5;
    ctx.save();
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return true;
  }
  return UBRender.drawGlowingPickup(ctx, sprite, p, bob, {
    fitHeight: Math.max(Math.round((p.h || 30) * 1.25), 34),
    bobScale: 0.65,
    pulseSpeed: 5.4,
    auraScale: 0.72,
    auraCenterY: 0.52,
    shadow: true,
    auraStops: [
      [0.0, "rgba(168, 85, 247, 0.45)"],
      [0.55, "rgba(56, 189, 248, 0.25)"],
      [1.0, "rgba(168, 85, 247, 0)"]
    ],
    sparkles: [
      { rx: 0.34, ry: 0.24, speed: 3.1, offset: 0.0 },
      { rx: 0.70, ry: 0.44, speed: 2.7, offset: 1.8 }
    ]
  });
}

const STAGE005_TREASURE_FILES = Object.freeze([
  "Stages/005/treasure001.webp",
  "Stages/005/treasure002.webp",
  "Stages/005/treasure003.webp"
]);

const STAGE005_DIRECT_TREASURES = STAGE005_TREASURE_FILES.map(() => ({
  img: null,
  sprite: null,
  started: false
}));

function keyAndCropTreasureWebp005(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  try {
    const work = document.createElement("canvas");
    work.width = w;
    work.height = h;
    const g = work.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const image = g.getImageData(0, 0, w, h);
    const d = image.data;
    const total = w * h;

    // Skip white keying if the WebP already carries an alpha channel on the corners
    const corners = [0, w - 1, (h - 1) * w, total - 1];
    const alreadyAlpha = corners.every(idx => d[idx * 4 + 3] < 32);

    if (!alreadyAlpha) {
      const seen = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0, tail = 0;

      const isOuterWhite = (i) => {
        const p = i * 4;
        if (d[p + 3] === 0) return true;
        const lo = Math.min(d[p], d[p + 1], d[p + 2]);
        const hi = Math.max(d[p], d[p + 1], d[p + 2]);
        return lo >= 230 && (hi - lo) <= 22;
      };
      const visit = (i) => {
        if (seen[i] || !isOuterWhite(i)) return;
        seen[i] = 1;
        queue[tail++] = i;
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
        if (i + w < total) visit(i + w);
      }

      // Clear large enclosed pure-white gaps (chalice handles, lantern ring & top panes)
      // while leaving small gem/gold specular sparkles untouched.
      const holeSeen = new Uint8Array(total);
      const isInteriorWhite = (i) => {
        const p = i * 4;
        if (d[p + 3] === 0) return false;
        const lo = Math.min(d[p], d[p + 1], d[p + 2]);
        const hi = Math.max(d[p], d[p + 1], d[p + 2]);
        return lo >= 244 && (hi - lo) <= 12;
      };
      for (let i = 0; i < total; i++) {
        if (holeSeen[i] || !isInteriorWhite(i)) continue;
        head = 0;
        tail = 0;
        holeSeen[i] = 1;
        queue[tail++] = i;
        while (head < tail) {
          const cur = queue[head++];
          const x = cur % w;
          if (x > 0 && !holeSeen[cur - 1] && isInteriorWhite(cur - 1)) { holeSeen[cur - 1] = 1; queue[tail++] = cur - 1; }
          if (x + 1 < w && !holeSeen[cur + 1] && isInteriorWhite(cur + 1)) { holeSeen[cur + 1] = 1; queue[tail++] = cur + 1; }
          if (cur >= w && !holeSeen[cur - w] && isInteriorWhite(cur - w)) { holeSeen[cur - w] = 1; queue[tail++] = cur - w; }
          if (cur + w < total && !holeSeen[cur + w] && isInteriorWhite(cur + w)) { holeSeen[cur + w] = 1; queue[tail++] = cur + w; }
        }
        if (tail >= 60) {
          for (let k = 0; k < tail; k++) d[queue[k] * 4 + 3] = 0;
        }
      }

      // Soften 1px light edge fringe bordering transparency
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          const p = i * 4;
          if (d[p + 3] === 0) continue;
          const touchesEmpty = d[(i - 1) * 4 + 3] === 0 || d[(i + 1) * 4 + 3] === 0 ||
                               d[(i - w) * 4 + 3] === 0 || d[(i + w) * 4 + 3] === 0;
          if (touchesEmpty) {
            const lum = (d[p] + d[p + 1] + d[p + 2]) / 3;
            const spread = Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]);
            if (lum > 210 && spread <= 26) {
              d[p + 3] = Math.max(0, Math.round((255 - lum) * 3.2));
            }
          }
        }
      }
      g.putImageData(image, 0, 0);
    }

    // Tight crop via direct getImageData -> putImageData (PLiCy/Firefox safe)
    let left = w, right = -1, top = h, bottom = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] <= 24) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
    if (right < left || bottom < top) return img;

    const cw = right - left + 1;
    const ch = bottom - top + 1;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const octx = out.getContext("2d", { willReadFrequently: true });
    octx.putImageData(g.getImageData(left, top, cw, ch), 0, 0);
    return out;
  } catch (_) {
    return img;
  }
}

function getDirectTreasureSprite005(variant) {
  const entry = STAGE005_DIRECT_TREASURES[variant];
  if (!entry) return null;
  if (!entry.started && typeof Image !== "undefined") {
    entry.started = true;
    const img = new Image();
    img.onload = () => { entry.sprite = keyAndCropTreasureWebp005(img); };
    img.src = STAGE005_TREASURE_FILES[variant];
    entry.img = img;
  }
  return entry.sprite;
}

function drawStage005TreasurePickup(p, bob) {
  const variant = ((Number(p.treasureVariant) || 0) % 3 + 3) % 3;
  const assetSprites = getAssets005()?.getTreasureSprites();
  const sprite = (assetSprites && assetSprites[variant]) || getDirectTreasureSprite005(variant);

  const auraThemes = [
    // 0: Blood Chalice (crimson + gold)
    [[0.0, "rgba(244, 63, 94, 0.50)"], [0.6, "rgba(250, 204, 21, 0.24)"], [1.0, "rgba(244, 63, 94, 0)"]],
    // 1: Crystal Cage Lantern (cyan + bronze-amber)
    [[0.0, "rgba(56, 189, 248, 0.52)"], [0.6, "rgba(245, 158, 11, 0.20)"], [1.0, "rgba(14, 165, 233, 0)"]],
    // 2: Amethyst Bat Brooch (violet + magenta)
    [[0.0, "rgba(192, 132, 252, 0.52)"], [0.6, "rgba(232, 121, 249, 0.24)"], [1.0, "rgba(168, 85, 247, 0)"]]
  ];

  if (sprite) {
    return UBRender.drawGlowingPickup(ctx, sprite, p, bob, {
      fitHeight: variant === 1 ? Math.max(p.h || 52, 58) : Math.max(p.h || 46, 52),
      bobScale: 0.45,
      pulseSpeed: 5.0,
      auraScale: 0.80,
      auraCenterY: 0.52,
      shadow: true,
      auraStops: auraThemes[variant],
      phaseSeed: variant * 1.9,
      sparkles: [
        { rx: 0.30, ry: 0.24, speed: 3.0, offset: 0.3 },
        { rx: 0.72, ry: 0.32, speed: 3.4, offset: 1.9 }
      ]
    });
  }

  // Fallback while the 3 WebP sprites finish decoding
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.5 + bob * 0.45;
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);
  const pulse = 0.65 + 0.35 * Math.sin(now * 5.2 + p.x * 0.02);

  ctx.save();
  const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
  aura.addColorStop(0, variant === 0 ? `rgba(244,63,94,${0.48 * pulse})` : (variant === 1 ? `rgba(56,189,248,${0.5 * pulse})` : `rgba(192,132,252,${0.48 * pulse})`));
  aura.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, cy);
  if (variant === 0) {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, -14); ctx.lineTo(12, -14); ctx.lineTo(8, 2); ctx.lineTo(-8, 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillRect(-3, 2, 6, 12);
    ctx.fillRect(-10, 14, 20, 5);
    ctx.fillStyle = "#e11d48";
    ctx.fillRect(-9, -12, 18, 6);
  } else if (variant === 1) {
    ctx.fillStyle = "#78350f";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.6;
    ctx.fillRect(-11, -12, 22, 26);
    ctx.strokeRect(-11, -12, 22, 26);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.moveTo(-6, 8); ctx.lineTo(0, -8); ctx.lineTo(6, 8); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = "#94a3b8";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-20, -4); ctx.lineTo(-10, -10); ctx.lineTo(0, 0); ctx.lineTo(10, -10); ctx.lineTo(20, -4); ctx.lineTo(0, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#a855f7";
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  return true;
}

// ============================================================================
// MODULAR LIMESTONE TILE HELPERS (Uses sliced bg/cave.png atlas + fallbacks)
// ============================================================================

function drawLimestoneSurface005(s, tiles, isOneWay = false) {
  if (s.isBoundary && !s.isBottomFloor) return;

  if (s.isPillar) {
    const key = s.tileKind || "pillarBlock";
    const sprite = tiles?.[key] || tiles?.pillarBlock;
    if (sprite) {
      // Stretch/tile vertically so pillar maintains crisp stone texture without excessive distortion
      const segH = Math.max(90, Math.round(s.w * (sprite.height / Math.max(1, sprite.width))));
      for (let y = s.y; y < s.y + s.h; y += segH) {
        const dh = Math.min(segH, (s.y + s.h) - y);
        ctx.drawImage(sprite, s.x - 4, y, s.w + 8, dh + 2);
      }
    } else {
      ctx.fillStyle = "#57534e";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
    }
    // Crisp walkable top cap highlight
    ctx.fillStyle = "rgba(214, 211, 209, 0.36)";
    ctx.fillRect(s.x, s.y, s.w, 4);
    return;
  }

  if (s.isBottomFloor) {
    ctx.fillStyle = "#292524";
    ctx.fillRect(s.x, s.y, s.w, s.h);
    const tile = tiles?.ledgeMid;
    if (tile) {
      const tw = 96;
      for (let x = s.x; x < s.x + s.w; x += tw) {
        const dw = Math.min(tw, (s.x + s.w) - x);
        ctx.drawImage(tile, x, s.y - 4, dw, Math.min(48, s.h + 12));
      }
    }
    ctx.fillStyle = "rgba(196, 181, 253, 0.22)";
    ctx.fillRect(s.x, s.y, s.w, 3);
    return;
  }

  // Modular limestone platform / floating island / terrace
  const kind = s.tileKind || (isOneWay ? "island" : "ledge");
  if (kind === "island" && tiles?.island) {
    const drawH = Math.max(44, Math.min(72, Math.round(s.w * 0.42)));
    ctx.drawImage(tiles.island, s.x - 8, s.y - 5, s.w + 16, drawH);
  } else if (kind === "terrace" && tiles?.terrace) {
    ctx.drawImage(tiles.terrace, s.x - 4, s.y - 6, s.w + 8, Math.max(s.h + 18, 54));
  } else if (tiles?.ledgeMid) {
    const capW = Math.min(54, Math.round(s.w * 0.32));
    const drawH = Math.max(isOneWay ? 38 : s.h + 18, 44);
    if (tiles.ledgeLeft) ctx.drawImage(tiles.ledgeLeft, s.x - 4, s.y - 5, capW, drawH);
    const midStart = s.x + capW - 6;
    const midEnd = s.x + s.w - capW + 6;
    if (midEnd > midStart) ctx.drawImage(tiles.ledgeMid, midStart, s.y - 5, midEnd - midStart, drawH);
    if (tiles.ledgeRight) ctx.drawImage(tiles.ledgeRight, s.x + s.w - capW + 2, s.y - 5, capW, drawH);
  } else {
    ctx.fillStyle = "#57534e";
    ctx.fillRect(s.x, s.y, s.w, Math.max(16, s.h));
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(s.x, s.y, s.w, Math.max(16, s.h));
  }
  ctx.fillStyle = isOneWay ? "rgba(216, 180, 254, 0.34)" : "rgba(231, 229, 228, 0.32)";
  ctx.fillRect(s.x + 2, s.y, s.w - 4, 3);
}

function drawCavernLadder005(lad, tiles) {
  const sprite = (lad.tileKind === "ladderRock" && tiles?.ladderRock)
    ? tiles.ladderRock
    : (tiles?.ladderRope || tiles?.ladderRock);
  if (sprite) {
    const tileH = Math.max(54, Math.round(lad.w * 2.2));
    for (let y = lad.y; y < lad.y + lad.h; y += tileH) {
      const dh = Math.min(tileH, (lad.y + lad.h) - y);
      ctx.drawImage(sprite, lad.x - 2, y, lad.w + 4, dh);
    }
    return;
  }
  ctx.save();
  ctx.strokeStyle = "#a8a29e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lad.x + 6, lad.y); ctx.lineTo(lad.x + 6, lad.y + lad.h);
  ctx.moveTo(lad.x + lad.w - 6, lad.y); ctx.lineTo(lad.x + lad.w - 6, lad.y + lad.h);
  for (let y = lad.y + 12; y < lad.y + lad.h; y += 22) {
    ctx.moveTo(lad.x + 4, y); ctx.lineTo(lad.x + lad.w - 4, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCrystalDecor005(c, tiles, now) {
  const key = c.color === "cyan" ? "crystalCyan" : (c.color === "amber" ? "crystalAmber" : "crystalPurple");
  const sprite = tiles?.[key];
  const scale = c.scale || 1;
  const dw = Math.round(30 * scale);
  const dh = Math.round(32 * scale);
  const pulse = 0.55 + 0.45 * Math.sin(now * 3.1 + c.x * 0.04);

  ctx.save();
  const glowColor = c.color === "cyan" ? `rgba(56,189,248,${0.22 * pulse})` : (c.color === "amber" ? `rgba(251,191,36,${0.20 * pulse})` : `rgba(168,85,247,${0.24 * pulse})`);
  const g = ctx.createRadialGradient(c.x, c.y - dh * 0.45, 2, c.x, c.y - dh * 0.45, dw * 1.15);
  g.addColorStop(0, glowColor);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c.x, c.y - dh * 0.45, dw * 1.15, 0, Math.PI * 2);
  ctx.fill();

  if (sprite) {
    ctx.drawImage(sprite, c.x - dw * 0.5, c.y - dh + 4, dw, dh);
  } else {
    ctx.fillStyle = c.color === "cyan" ? "#38bdf8" : (c.color === "amber" ? "#fbbf24" : "#a855f7");
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - dh);
    ctx.lineTo(c.x + dw * 0.35, c.y - 2);
    ctx.lineTo(c.x - dw * 0.35, c.y - 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// ENEMY & BOSS RENDERERS (Wired sprites + crisp procedural dark-cavern art)
// ============================================================================

function drawSpriteAspect005(sprite, cx, cy, targetH, hurtTimer, opts = {}) {
  const sw = sprite.width || sprite.naturalWidth || 1;
  const sh = sprite.height || sprite.naturalHeight || 1;
  const refH = opts.refH || sh;
  const dh = Math.max(8, Math.round(targetH * (sh / Math.max(1, refH))));
  const aspect = sw / Math.max(1, sh);
  const dw = Math.round(dh * aspect);
  const anchorX = Number.isFinite(sprite._anchorRatioX) ? sprite._anchorRatioX : 0.5;
  const dx = opts.footAlign ? Math.round(-dw * anchorX) : Math.round(-dw * 0.5);
  const dy = opts.footAlign ? Math.round(-dh) : Math.round(-dh * 0.5);
  UBRender.drawSpriteWithFlash(ctx, sprite, cx + dx, cy + dy, dw, dh, hurtTimer || 0);
}

function drawCaveBat005(e, fromDeathPass = false) {
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";
  if (isDead && !fromDeathPass) return true; // Rendered cleanly in drawFront (no red fallback / spin!)

  let alpha = 1.0;
  const deathDur = (typeof BOOK005_BAT_CFG !== "undefined" && BOOK005_BAT_CFG.deathDurationSec) || 0.90;
  const deathT = Math.max(0, e.deathTimer || 0);
  if (isDead) {
    if (e.state === "DEAD" || deathT >= deathDur) return true;
    const p = deathT / deathDur;
    alpha = p > 0.65 ? Math.max(0, (1 - p) / 0.35) : 1.0;
  }

  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  const flap = Math.sin(e.wingPhase || 0);
  const assets = getAssets005();
  const frames = isDead ? (assets?.getBatDieFrames() || assets?.getBatFrames()) : assets?.getBatFrames();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy + (isDead ? (deathT / deathDur) * 14 : 0));
  ctx.scale(e.facing === -1 ? -1 : 1, 1);

  if (frames && frames.length > 0) {
    let idx = 0;
    if (isDead) {
      const p = Math.min(0.999, deathT / Math.max(0.01, deathDur));
      idx = Math.floor(p * frames.length);
    } else if (e.state === "SWOOP") {
      idx = Math.floor((e.wingPhase || 0) * 0.65) % frames.length;
    } else {
      idx = Math.floor((e.wingPhase || 0) * 0.45) % frames.length;
    }
    const f = frames[idx] || frames[0];
    drawSpriteAspect005(f, 0, 0, isDead ? 56 : 56, isDead ? 0 : e.hurtTimer, { refH: frames._refH });
  } else {
    // Crisp dark violet bat with articulated flapping wings
    ctx.fillStyle = isDead ? "#312e81" : "#1e1b4b";
    ctx.strokeStyle = isDead ? "#a855f7" : "#7e22ce";
    ctx.lineWidth = 1.4;
    const wy = isDead ? 8 : (e.state === "ROOST" ? 5 : (flap * 10 - 2));
    if (isDead) ctx.rotate((deathT / deathDur) * 0.9);
    ctx.beginPath();
    ctx.moveTo(-4, 0); ctx.lineTo(-22, wy - 6); ctx.lineTo(-14, wy + 8); ctx.closePath();
    ctx.moveTo(4, 0);  ctx.lineTo(22, wy - 6);  ctx.lineTo(14, wy + 8);  ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#312e81";
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    // Ears
    ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(-8, -12); ctx.lineTo(-1, -7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, -5);  ctx.lineTo(8, -12);  ctx.lineTo(1, -7);  ctx.fill();
    if (!isDead) {
      ctx.fillStyle = e.state === "TELEGRAPH" ? "#fde047" : "#ef4444";
      ctx.fillRect(1, -3, 3, 2);
      ctx.fillRect(-4, -3, 3, 2);
    }
  }
  ctx.restore();

  if (!isDead && e.hp < e.maxHp) {
    UBRender.drawHpBar(ctx, cx, e.y - 9, 34, e.hp, e.maxHp, "#a855f7", { h: 4, border: true });
  }
  return true;
}

function drawSpiderHybrid005(e, fromDeathPass = false) {
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";
  if (isDead && !fromDeathPass) return true; // Rendered cleanly in drawFront (no red fallback / spin!)

  const deathDur = (typeof BOOK005_SPIDER_CFG !== "undefined" && BOOK005_SPIDER_CFG.deathDurationSec) || 1.15;
  const deathT = Math.max(0, e.deathTimer || 0);
  let alpha = 1.0;
  if (isDead) {
    if (e.state === "DEAD" || deathT >= deathDur) return true;
    const p = deathT / deathDur;
    alpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1.0;
  }

  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  const footY = e.y + e.h;
  const facing = e.facing === -1 ? -1 : 1;
  const inverted = !isDead && e.phase === "CEILING";
  const assets = getAssets005();
  const isWebAnim = !isDead && (e.state === "WEB_WINDUP" || e.state === "WEB_SHOOT");
  const dieFrames = isDead ? assets?.getSpiderDieFrames() : null;
  const webFrames = isWebAnim ? assets?.getSpiderWebFrames() : null;
  const baseFrames = assets?.getSpiderFrames();
  const frames = dieFrames || webFrames || baseFrames;

  if (!isDead && !inverted) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.58, 4.4, 0.36);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  if (isDead) {
    ctx.translate(cx, footY);
    ctx.scale(facing, 1);
  } else if (inverted) {
    ctx.translate(cx, e.y);
    ctx.scale(facing, -1);
    ctx.translate(0, -e.h);
  } else {
    ctx.translate(cx, footY);
    ctx.scale(facing, 1);
  }

  if (frames && frames.length > 0) {
    let idx = 0;
    if (isDead) {
      const p = Math.min(0.999, deathT / Math.max(0.01, deathDur));
      idx = dieFrames ? Math.floor(p * frames.length) : 0;
      if (!dieFrames) {
        ctx.translate(0, -14);
        ctx.rotate(-p * 1.15);
        ctx.translate(0, 14);
      }
    } else if (webFrames) {
      if (e.state === "WEB_WINDUP") {
        const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.46));
        idx = Math.min(frames.length - 1, Math.floor(p * Math.min(2, frames.length)));
      } else {
        const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.24));
        idx = Math.min(frames.length - 1, 2 + Math.floor(p * Math.max(1, frames.length - 2)));
      }
    } else if (e.state === "ATTACK") {
      // spider_man.jpeg: 0=windup, 1=ready, 2=thrust, 3=follow-through
      const p = Math.max(0, Math.min(0.999, (e.attackAnimTimer || 0) / 0.56));
      idx = Math.min(frames.length - 1, Math.floor(p * frames.length));
    } else {
      // Smooth patrol / cling animation across ready frames
      idx = Math.floor(e.animTimer || 0) % frames.length;
    }
    const f = frames[idx] || frames[0];
    drawSpriteAspect005(f, 0, inverted ? e.h : 0, isDead ? 72 : 72, isDead ? 0 : e.hurtTimer, { footAlign: true, refH: frames._refH });
  } else {
    ctx.translate(0, inverted ? 24 : -24);
    const legWiggle = isDead ? 0 : Math.sin(e.animTimer || 0) * 4;
    // 6 articulated dark chitin spider legs
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2.4;
    for (let side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(side * 6, 4 + i * 3);
        ctx.lineTo(side * (18 + i * 2), -2 + i * 5 + (i % 2 === 0 ? legWiggle : -legWiggle));
        ctx.lineTo(side * (23 + i * 2), 18);
        ctx.stroke();
      }
    }
    ctx.fillStyle = isDead ? "#334155" : "#1e1b4b";
    ctx.beginPath(); ctx.ellipse(-10, 6, 12, 9, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#475569";
    ctx.fillRect(-6, -12, 14, 18);
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath(); ctx.arc(2, -16, 7, 0, Math.PI * 2); ctx.fill();
    if (!isDead) {
      ctx.fillStyle = "#c084fc";
      ctx.fillRect(3, -18, 3, 2);
      ctx.fillRect(6, -15, 2, 2);
    }
    if (!inverted && !isDead) {
      const thrust = e.state === "ATTACK" ? Math.sin(((e.attackAnimTimer || 0) / 0.56) * Math.PI) * 22 : 0;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(24 + thrust, -6); ctx.stroke();
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath(); ctx.moveTo(22 + thrust, -11); ctx.lineTo(35 + thrust, -6); ctx.lineTo(22 + thrust, -1); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  if (!isDead) {
    if (e.state === "WEB_WINDUP") {
      const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.46));
      UBRender.drawTelegraphGlint(ctx, cx, e.y + e.h - 4, "#f1f5f9", p, 11);
    }
    if (e.hp < e.maxHp || e.phase !== "CEILING") {
      UBRender.drawHpBar(ctx, cx, e.y + (inverted ? e.h + 8 : -16), 44, e.hp, e.maxHp, inverted ? "#cbd5e1" : "#f43f5e", { h: 4, border: true });
    }
  }
  return true;
}

function drawGargoyle005(e, fromDeathPass = false) {
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";
  if (isDead && !fromDeathPass) return true;

  const deathDur = (typeof BOOK005_GARGOYLE_CFG !== "undefined" && BOOK005_GARGOYLE_CFG.deathDurationSec) || 0.95;
  const deathT = Math.max(0, e.deathTimer || 0);
  let alpha = 1.0;
  if (isDead) {
    if (e.state === "DEAD" || deathT >= deathDur) return true;
    alpha = Math.max(0, 1 - deathT / deathDur);
  }

  const cx = e.x + e.w * 0.5;
  const footY = e.y + e.h;
  const facing = e.facing === -1 ? -1 : 1;
  const frames = getAssets005()?.getGargoyleFrames();

  if (!isDead) {
    UBRender.drawGroundShadow(ctx, cx, footY + 1, e.w * 0.58, 4.8, 0.36);
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, footY);
  ctx.scale(facing, isDead ? Math.max(0.35, 1 - (deathT / deathDur) * 0.55) : 1);

  if (frames && frames.length > 0) {
    const idx = e.petrified ? 0 : (Math.floor(e.animTimer || 0) % frames.length);
    UBRender.drawSpriteWithFlash(ctx, frames[idx], -32, -70, 64, 70, isDead ? 0 : e.hurtTimer);
  } else {
    const bodyCol = e.petrified ? "#78716c" : "#44403c";
    const wingCol = e.petrified ? "#a8a29e" : "#57534e";
    ctx.fillStyle = wingCol;
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 1.6;
    const spread = e.petrified ? 0 : (e.state === "LUNGE_SLAM" || e.state === "LUNGE_WINDUP" ? 16 : 8);
    ctx.beginPath();
    ctx.moveTo(-8, -42); ctx.lineTo(-26 - spread, -64); ctx.lineTo(-22, -26); ctx.closePath();
    ctx.moveTo(6, -42);  ctx.lineTo(18 + spread, -60);  ctx.lineTo(14, -26);  ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = bodyCol;
    ctx.fillRect(-15, -46, 30, 34);
    ctx.strokeRect(-15, -46, 30, 34);
    ctx.fillRect(-14, -14, 10, 14);
    ctx.fillRect(4, -14, 10, 14);
    ctx.beginPath(); ctx.arc(2, -52, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -58); ctx.lineTo(-14, -70); ctx.lineTo(-2, -62); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -58);  ctx.lineTo(14, -70);  ctx.lineTo(2, -62);  ctx.fill();
    if (!e.petrified && !isDead) {
      ctx.fillStyle = e.state === "LUNGE_WINDUP" ? "#fde047" : "#ef4444";
      ctx.fillRect(2, -55, 5, 3);
    }
  }
  ctx.restore();

  if (!isDead) {
    if (e.petrified) {
      ctx.save();
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#d6d3d1";
      ctx.fillText("STONE -50%", cx, e.y - 16);
      ctx.restore();
    } else if (e.state === "LUNGE_WINDUP") {
      const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.50));
      UBRender.drawTelegraphGlint(ctx, cx + facing * 14, e.y + 12, "#fb923c", p, 14);
    }
    if (e.hp < e.maxHp || !e.petrified) {
      UBRender.drawHpBar(ctx, cx, e.y - 10, 48, e.hp, e.maxHp, e.petrified ? "#a8a29e" : "#f97316", { h: 5, border: true });
    }
  }
  return true;
}

function drawVampireBoss005(e, fromDeathPass = false) {
  const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);
  const isDead = !e.alive || e.hp <= 0 || e.state === "DYING" || e.state === "DEAD";
  if (isDead && !fromDeathPass) return true; // Rendered cleanly in drawFront (no red fallback / spin!)

  const dur = (typeof BOOK005_BOSS_CFG !== "undefined" && BOOK005_BOSS_CFG.deathDurationSec) || 1.9;
  const deathT = Math.max(0, e.deathTimer || 0);
  let alpha = 1.0;
  if (isDead) {
    if (e.state === "DEAD" || deathT >= dur) return true;
    const p = deathT / dur;
    alpha = p > 0.68 ? Math.max(0, (1 - p) / 0.32) : 1.0;
  }

  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  const facing = e.facing === -1 ? -1 : 1;
  const flap = Math.sin(e.wingPhase || 0);
  const assets = getAssets005();
  const dieFrames = isDead ? assets?.getVampireDieFrames() : null;
  const flyFrames = !isDead ? assets?.getVampireFlyFrames() : null;
  const idleFrames = assets?.getVampireIdleFrames();
  const frames = isDead ? (dieFrames || flyFrames || idleFrames) : (flyFrames || idleFrames);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy + (isDead ? (deathT / dur) * 24 : flap * 4));
  ctx.scale(facing, 1);

  if (frames && frames.length > 0) {
    let idx = 0;
    if (isDead) {
      const p = Math.min(0.999, deathT / Math.max(0.01, dur));
      idx = dieFrames ? Math.floor(p * frames.length) : 0;
      if (!dieFrames) ctx.rotate(-p * 0.65);
    } else if (flyFrames && flyFrames.length >= 4) {
      // crimson_bat_lord_fly.png: 0=upstroke, 1=downstroke, 2=diving glare, 3=sonic shriek!
      if (e.state === "AMBUSH_SWOOP") {
        idx = 2;
      } else if (e.state === "SONIC_WINDUP" || e.state === "SONIC_CAST" || e.state === "VOLLEY_CAST" || e.state === "SWARM_CALL") {
        idx = 3;
      } else {
        idx = Math.floor((e.wingPhase || 0) * (e.state === "VOLLEY_WINDUP" ? 0.9 : 0.45)) % 2;
      }
    } else {
      // Dynamic wing-bob & tilt when using single keyframe crimson_bat_lord.jpeg fallback
      const bobScaleY = 1 + flap * 0.06;
      const tilt = e.state === "AMBUSH_SWOOP" ? 0.28 : (e.state === "VOLLEY_WINDUP" ? -0.14 : flap * 0.05);
      ctx.rotate(tilt);
      ctx.scale(1, bobScaleY);
    }
    const f = frames[idx] || frames[0];
    drawSpriteAspect005(f, 0, 0, isDead ? 118 : 114, isDead ? 0 : e.hurtTimer, { refH: frames._refH });
  } else {
    // Crimson Vampire Bat Lord silhouette with sweeping bat wings & royal cloak
    const wingY = flap * 18 - 8;
    ctx.fillStyle = "#3b0764";
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12); ctx.lineTo(-68, wingY - 22); ctx.lineTo(-56, wingY + 26); ctx.lineTo(-28, 12); ctx.lineTo(-10, 32); ctx.closePath();
    ctx.moveTo(6, -12);  ctx.lineTo(68, wingY - 22);  ctx.lineTo(56, wingY + 26);  ctx.lineTo(28, 12);  ctx.lineTo(10, 32);  ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#9f1239";
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.lineTo(22, -16); ctx.lineTo(28, 42); ctx.lineTo(-28, 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#1e1b4b";
    ctx.fillRect(-14, -22, 28, 40);
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath(); ctx.arc(0, -32, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath(); ctx.moveTo(-12, -40); ctx.lineTo(-8, -54); ctx.lineTo(0, -44); ctx.lineTo(8, -54); ctx.lineTo(12, -40); ctx.closePath(); ctx.fill();
    if (!isDead) {
      ctx.fillStyle = e.state === "SONIC_CAST" ? "#c084fc" : "#ef4444";
      ctx.fillRect(-7, -35, 5, 3);
      ctx.fillRect(2, -35, 5, 3);
    }
  }
  ctx.restore();

  if (isDead) return true;

  if (e.state === "SONIC_WINDUP") {
    const p = 1 - Math.max(0, Math.min(1, (e.stateTimer || 0) / 0.55));
    UBRender.drawTelegraphGlint(ctx, cx, cy - 12, "#c084fc", p, 20);
  } else if (e.state === "VOLLEY_WINDUP" || e.state === "VOLLEY_CAST") {
    const pulse = 0.5 + 0.5 * Math.sin(now * 24);
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 + 0.45 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy + 8, 52 + pulse * 10, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    ctx.restore();
  } else if (e.state === "SWARM_CALL") {
    const pulse = 0.5 + 0.5 * Math.sin(now * 16);
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.5 + 0.4 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 48 + pulse * 10, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  UBRender.drawHpBar(
    ctx,
    cx,
    e.y - 24,
    176,
    e.hp,
    e.maxHp,
    (e.stunTimer || 0) > 0 ? "#fde047" : "#a855f7",
    { h: 7, border: true, label: e.name || "CRIMSON VAMPIRE LORD 血紅吸血蝠王", labelColor: "#f3e8ff" }
  );
  return true;
}

// ============================================================================
// BOOK 005 STAGE RENDERER REGISTRATION (isDarkDungeon: true)
// ============================================================================

const stage005Renderer = {
  isDarkDungeon: () => true,

  drawPickup(p, bob) {
    if (p && (p.type === "coin" || p.type === "crown")) return drawStage005CrystalPickup(p, bob);
    if (p && p.type === "treasure") return drawStage005TreasurePickup(p, bob);
    return false;
  },

  drawEnemy(e) {
    if (!e) return false;
    if (e.kind === "cave_bat") return drawCaveBat005(e);
    if (e.kind === "spider_hybrid") return drawSpiderHybrid005(e);
    if (e.kind === "gargoyle") return drawGargoyle005(e);
    if (e.kind === "vampire_boss") return drawVampireBoss005(e);
    return false;
  },

  drawBack(scr) {
    UBRender.captureTransform();
    UBRender.ensureHeroSpawnValid(scr);
    const worldW = scr?.worldW || BOOK005_CFG.worldW;
    const worldH = scr?.worldH || BOOK005_CFG.worldH;

    const bg = getAssets005()?.getBackdrop(scr?.bgTemplate);
    if (bg) {
      ctx.drawImage(bg, 0, 0, worldW, worldH);
    } else {
      ctx.fillStyle = "#0b0719";
      ctx.fillRect(0, 0, worldW, worldH);
    }
  },

  drawLandscape(scr) {
    if (!scr) return;
    UBRender.captureTransform();
    const tiles = getAssets005()?.getTiles();
    const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);

    for (const s of (scr.solids || [])) drawLimestoneSurface005(s, tiles, false);
    for (const p of (scr.oneWay || [])) drawLimestoneSurface005(p, tiles, true);
    for (const lad of (scr.ladders || [])) drawCavernLadder005(lad, tiles);
    for (const c of (scr.crystals || [])) drawCrystalDecor005(c, tiles, now);
  },

  drawFront(scr) {
    UBRender.captureTransform();
    if (!scr) return;
    const tiles = getAssets005()?.getTiles();
    const now = typeof game !== "undefined" ? game.elapsedTime : (performance.now() * 0.001);

    // 1. Foreground Ceiling Overhangs drawn OVER top of the room so roosting bats hide inside!
    for (const ov of (scr.ceilingOverhangs || [])) {
      const sprite = (ov.variant === "overhangSpire" && tiles?.overhangSpire)
        ? tiles.overhangSpire
        : (tiles?.overhangWide || tiles?.overhangSpire);
      if (sprite) {
        ctx.drawImage(sprite, ov.x, ov.y, ov.w, ov.h);
      } else {
        ctx.fillStyle = "#17112b";
        ctx.beginPath();
        ctx.moveTo(ov.x, ov.y);
        ctx.lineTo(ov.x + ov.w, ov.y);
        ctx.lineTo(ov.x + ov.w * 0.72, ov.y + ov.h);
        ctx.lineTo(ov.x + ov.w * 0.5, ov.y + ov.h * 0.6);
        ctx.lineTo(ov.x + ov.w * 0.25, ov.y + ov.h * 0.92);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Draw glowing red eye glints peeking through overhangs when a bat or Vampire Boss is telegraphing a dive!
    for (const e of (scr.enemies || [])) {
      if (!e || !e.alive) continue;
      if ((e.kind === "cave_bat" && e.state === "TELEGRAPH") ||
          (e.kind === "vampire_boss" && (e.state === "AMBUSH_HIDE" || e.state === "AMBUSH_TELEGRAPH"))) {
        const ex = e.x + e.w * 0.5;
        const ey = e.y + e.h * 0.45;
        const p = e.kind === "vampire_boss" ? 1 : (1 - Math.max(0, (e.stateTimer || 0) / 0.42));
        ctx.save();
        ctx.fillStyle = `rgba(239, 68, 68, ${0.55 + 0.45 * Math.sin(now * 22)})`;
        ctx.beginPath(); ctx.arc(ex - 6, ey, 2.8 + p * 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + 6, ey, 2.8 + p * 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 2. Darker foreground stalagmites along bottom edges for 3D depth
    for (const sp of (scr.fgSpikes || [])) {
      const sprite = tiles?.[sp.variant] || tiles?.spikeMed;
      ctx.save();
      ctx.globalAlpha = 0.88;
      if (sprite) {
        ctx.drawImage(sprite, sp.x, sp.y, sp.w, sp.h);
      } else {
        ctx.fillStyle = "#0f0a1d";
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y + sp.h);
        ctx.lineTo(sp.x + sp.w * 0.5, sp.y);
        ctx.lineTo(sp.x + sp.w, sp.y + sp.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Drifting cave dust / bioluminescent spores
    const w = scr.worldW || BOOK005_CFG.worldW;
    const h = scr.worldH || BOOK005_CFG.worldH;
    ctx.save();
    for (const m of CAVE_SPORES_005) {
      const mx = ((m.x + now * m.vx) % w + w) % w;
      const my = ((m.y + now * m.vy) % (h - 90)) + 48;
      ctx.globalAlpha = 0.22 + 0.22 * Math.sin(now * 2.4 + m.phase);
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(mx, my, m.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 4. Multi-frame death animations / lingering corpses (zero red hitbox fallback!)
    for (const e of (scr.enemies || [])) {
      if (!e || (e.alive && e.hp > 0 && e.state !== "DYING")) continue;
      if (e.kind === "cave_bat") drawCaveBat005(e, true);
      else if (e.kind === "spider_hybrid") drawSpiderHybrid005(e, true);
      else if (e.kind === "gargoyle") drawGargoyle005(e, true);
      else if (e.kind === "vampire_boss") drawVampireBoss005(e, true);
    }

    // 5. Spider Web Projectiles, Expanding Sonic Echo Rings & Blood-Feather Volley
    const webBulletSprite = getAssets005()?.getSpiderWebBullet();
    for (const wb of (scr.enemyWebs || [])) {
      ctx.save();
      if (webBulletSprite) {
        const size = Math.max(24, Math.round((wb.r || 9) * 3.0));
        ctx.translate(wb.x, wb.y);
        ctx.rotate(now * 6.5 + (wb.vx || 0) * 0.01);
        ctx.drawImage(webBulletSprite, Math.round(-size * 0.5), Math.round(-size * 0.5), size, size);
      } else {
        ctx.fillStyle = "rgba(241, 245, 249, 0.86)";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(wb.x, wb.y, wb.r || 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(wb.x - 6, wb.y - 6); ctx.lineTo(wb.x + 6, wb.y + 6);
        ctx.moveTo(wb.x + 6, wb.y - 6); ctx.lineTo(wb.x - 6, wb.y + 6);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const ring of (scr.sonicRings || [])) {
      const fade = Math.max(0, 1 - ring.radius / Math.max(1, ring.maxRadius || 430));
      const gapCount = Math.max(1, ring.gapCount || 3);
      const halfGap = (ring.gapWidth || 0.72) * 0.5;
      const sector = (Math.PI * 2) / gapCount;
      const gapOffset = ring.gapOffset || 0;
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, fade * 1.1);
      ctx.lineCap = "round";
      for (let k = 0; k < gapCount; k++) {
        const a0 = gapOffset + k * sector + halfGap;
        const a1 = gapOffset + (k + 1) * sector - halfGap;
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius, a0, a1); ctx.stroke();
        if (ring.radius > 5) {
          ctx.strokeStyle = "#f5d0fe";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.radius - 4, a0, a1); ctx.stroke();
        }
      }
      ctx.restore();
    }
    for (const f of (scr.bloodFeathers || [])) {
      const ang = Math.atan2(f.vy || 1, f.vx || 0);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(ang);
      ctx.fillStyle = "#e11d48";
      ctx.strokeStyle = "#fecdd3";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff1f2";
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-2, -1.6); ctx.lineTo(-2, 1.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // 6. Player Web-Trap Snare Overlay (3-frame player_web_trap.png + crisp procedural white web fallback!)
    if (typeof hero !== "undefined" && hero && (hero.webTrapTimer || 0) > 0 && typeof game !== "undefined" && game.state === "PLAY") {
      const hx = hero.x + (hero.w || 34) * 0.5;
      const hy = hero.y + (hero.h || 50) * 0.5;
      const trapProg = 1 - Math.max(0, Math.min(1, hero.webTrapTimer / 0.40));
      const webFrames = getAssets005()?.getPlayerWebTrapFrames();

      ctx.save();
      ctx.translate(hx, hy);
      if (webFrames && webFrames.length > 0) {
        const idx = Math.min(webFrames.length - 1, Math.floor(trapProg * webFrames.length));
        const f = webFrames[idx] || webFrames[0];
        const sw = f.width || f.naturalWidth || 1;
        const sh = f.height || f.naturalHeight || 1;
        const refH = webFrames._refH || sh;
        const dh = Math.max(16, Math.round(Math.max(66, (hero.h || 50) + 22) * (sh / Math.max(1, refH))));
        const dw = Math.round(dh * (sw / Math.max(1, sh)));
        ctx.drawImage(f, Math.round(-dw * 0.5), Math.round(-dh * 0.5), dw, dh);
      } else {
        // Crisp procedural white spider-web cocoon overlay
        const rw = (hero.w || 34) * 0.72 + (1 - trapProg) * 4;
        const rh = (hero.h || 50) * 0.62;
        ctx.strokeStyle = "rgba(248, 250, 252, 0.92)";
        ctx.lineWidth = 2.0;
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * rw, Math.sin(a) * rh);
          ctx.stroke();
        }
        ctx.lineWidth = 1.6;
        for (const sc of [0.45, 0.78, 1.0]) {
          ctx.beginPath();
          ctx.ellipse(0, 0, rw * sc, rh * sc, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 7. Compact WEB SNARE / WEB SLOW status pill (when hit by Spider-Hybrid web)
    if (typeof hero !== "undefined" && hero && ((hero.webTrapTimer || 0) > 0 || (hero.webSlowTimer || 0) > 0) && typeof game !== "undefined" && game.state === "PLAY") {
      const trapped = (hero.webTrapTimer || 0) > 0;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const isPortrait = typeof W === "number" && typeof H === "number" && H > W;
      const px = 12, py = isPortrait ? 92 : 58;
      ctx.fillStyle = trapped ? "rgba(88, 28, 135, 0.92)" : "rgba(30, 27, 75, 0.85)";
      ctx.fillRect(px, py, 94, 16);
      ctx.strokeStyle = trapped ? "#f5d0fe" : "#c084fc";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, 94, 16);
      ctx.fillStyle = "#f5f3ff";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(trapped ? "WEB SNARED!" : `WEB SLOW ${Math.ceil(hero.webSlowTimer)}s`, px + 47, py + 8.5);
      ctx.restore();
    }

    // 8. Screen-pinned trilingual cavern header
    drawNotebookHeaderOverlay(true, "LIMESTONE CAVERN 鐘乳石洞穴 鍾乳洞", "#a855f7", {
      pinned: true,
      floorPrefix: "CAVERN",
      shortTitle: "CAVERN",
      bossLabel: "CRIMSON CATHEDRAL 血紅蝠王殿堂",
      boxFill: "rgba(20, 10, 38, 0.82)",
      boxStroke: "rgba(168, 85, 247, 0.58)",
      textColor: "rgba(243, 232, 255, 0.96)"
    });
  }
};

UBRender.registerRenderer("005", stage005Renderer);
