// Yeti Boss Sprite Sheets (char/yeti001.jpeg, char/yeti002.jpeg, char/yeti003.jpeg)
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

  // Measure horizontal foot center in the bottom 18% so wide slashes/arms don't shift his stance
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
