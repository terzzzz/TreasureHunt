// Stages/004/runtime.js // Book 04 (Mega Mall) Lazy Asset Pipeline, Sprite Slicers & Runtime Registration
"use strict";

const STAGE004_BASE_URL = (() => {
  try {
    if (document.currentScript && document.currentScript.src) {
      return new URL("./", document.currentScript.src).href;
    }
  } catch (_) {}
  return new URL("./Stages/004/", window.location.href).href;
})();

function resolveStage004AssetUrl(relPath) {
  try {
    // Encode spaces/parentheses safely while keeping folder slashes intact
    const encoded = String(relPath)
      .split("/")
      .map(seg => encodeURIComponent(seg))
      .join("/");
    return new URL(encoded, STAGE004_BASE_URL).href;
  } catch (_) {
    return `./Stages/004/${relPath}`;
  }
}

function trackStage004Image(img) {
  if (img && typeof window !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.track(img);
  }
  return img;
}

function toGpuCanvas004(src, maxDim = 0) {
  if (!src) return null;
  const sw = src.naturalWidth || src.width || 1;
  const sh = src.naturalHeight || src.height || 1;
  let dw = sw, dh = sh;
  if (maxDim > 0 && Math.max(sw, sh) > maxDim) {
    const scale = maxDim / Math.max(sw, sh);
    dw = Math.max(1, Math.round(sw * scale));
    dh = Math.max(1, Math.round(sh * scale));
  }
  // Plain 2D context (NO willReadFrequently) so browser keeps texture in GPU VRAM
  const gpu = document.createElement("canvas");
  gpu.width = dw;
  gpu.height = dh;
  const gctx = gpu.getContext("2d");
  gctx.imageSmoothingEnabled = true;
  gctx.imageSmoothingQuality = "high";
  gctx.drawImage(src, 0, 0, sw, sh, 0, 0, dw, dh);
  if (src._anchorRatioX !== undefined) gpu._anchorRatioX = src._anchorRatioX;
  if (src._escMetrics !== undefined) gpu._escMetrics = src._escMetrics;
  return gpu;
}

function prepareMallBg004(img) {
  const iw = img.naturalWidth || img.width || 2336;
  const ih = img.naturalHeight || img.height || 1752;
  const sx = Math.round(iw * 0.022);
  const sw = Math.round(iw * 0.955);
  const sh = Math.round(ih * 0.975);
  const out = document.createElement("canvas");
  out.width = 984;
  out.height = 738;
  const octx = out.getContext("2d");
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = "high";
  octx.drawImage(img, sx, 0, sw, sh, 0, 0, 984, 738);
  out._preCropped004 = true;
  return out;
}

function copyCanvasRegion004(src, sx, sy, sw, sh) {
  const dst = document.createElement("canvas");
  dst.width = Math.max(1, sw);
  dst.height = Math.max(1, sh);
  const dctx = dst.getContext("2d");
  dctx.drawImage(src, sx, sy, dst.width, dst.height, 0, 0, dst.width, dst.height);
  return dst;
}

// ============================================================================
// UNIVERSAL CORNER-COLOR FLOOD-FILL KEYER (Handles both WHITE and DARK corners)
// ============================================================================

function keyImageCorners004(img, opts = {}) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const ctx = work.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);

  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch (_) {
    return { canvas: work, data: null, w, h };
  }

  const d = imgData.data;
  // Check if corners already have native alpha transparency (e.g. aibot_death.png, esculator_steps.webp)
  const cornerAlpha = Math.min(d[3], d[(w - 1) * 4 + 3], d[((h - 1) * w) * 4 + 3]);
  if (cornerAlpha < 16 && !opts.forceCornerKey) {
    return { canvas: work, data: d, w, h };
  }

  const cr = d[0], cg = d[1], cb = d[2];
  const isLightCorner = (cr + cg + cb) / 3 > 180;
  const tol = opts.colorTolerance ?? (isLightCorner ? 34 : 36);
  const tolSq = tol * tol;
  const whiteThresh = opts.whiteThreshold ?? 238;
  const darkThresh = opts.darkThreshold ?? 36;

  const matchesBg = (idx) => {
    const p = idx * 4;
    if (d[p + 3] === 0) return true;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const dr = r - cr, dg = g - cg, db = b - cb;
    if (dr * dr + dg * dg + db * db <= tolSq) return true;
    if (isLightCorner && r >= whiteThresh && g >= whiteThresh && b >= whiteThresh) return true;
    if (!isLightCorner && r <= darkThresh && g <= darkThresh && b <= darkThresh && Math.abs(r - b) <= 14) return true;
    return false;
  };

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;

  const push = (idx) => {
    if (!visited[idx] && matchesBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    push(y * w);
    push(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(idx - 1);
    if (x < w - 1) push(idx + 1);
    if (y > 0) push(idx - w);
    if (y < h - 1) push(idx + w);
  }

  // Soft anti-aliased edge feathering along flood-fill boundary
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
        const dist = Math.hypot(d[p] - cr, d[p + 1] - cg, d[p + 2] - cb);
        if (dist < tol * 1.45) {
          d[p + 3] = Math.max(0, Math.min(d[p + 3], Math.round((dist / (tol * 1.45)) * 255)));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return { canvas: work, data: d, w, h };
}

function trimAlphaBounds004(canvas, data, w, h, x0 = 0, x1 = w - 1) {
  if (!data) return canvas;
  let minX = x1, maxX = x0, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = x0; x <= x1; x++) {
      if (data[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return copyCanvasRegion004(canvas, x0, 0, Math.max(1, x1 - x0 + 1), h);

  // Compute horizontal body center of mass in lower half (treads/torso) so muzzle flashes don't shift stance
  const lowerStart = minY + Math.floor((maxY - minY) * 0.45);
  let sumX = 0, count = 0;
  for (let y = lowerStart; y <= maxY; y += 2) {
    for (let x = minX; x <= maxX; x += 2) {
      if (data[(y * w + x) * 4 + 3] > 60) {
        sumX += (x - minX);
        count++;
      }
    }
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const cropped = copyCanvasRegion004(canvas, minX, minY, cw, ch);
  cropped._anchorRatioX = count > 0 ? (sumX / count) / Math.max(1, cw) : 0.5;
  return cropped;
}

function cleanSinglePickup004(img, maxDim = 192) {
  const { canvas, data, w, h } = keyImageCorners004(img, { colorTolerance: 34, whiteThreshold: 236 });
  const trimmed = trimAlphaBounds004(canvas, data, w, h, 0, w - 1);
  return toGpuCanvas004(trimmed, maxDim);
}

// Slices 4-frame AI Bot walk / shoot sheets cleanly via column runs (with exact fallback cuts)
function sliceAiBot4Frames004(img, fallbackCuts) {
  const { canvas, data, w, h } = keyImageCorners004(img, { colorTolerance: 36 });
  if (!data) {
    const step = Math.floor(w / 4);
    return [0, 1, 2, 3].map(i => toGpuCanvas004(copyCanvasRegion004(canvas, i * step, 0, step, h), 180));
  }

  const runs = [];
  let inRun = false, start = 0;
  for (let x = 0; x < w; x++) {
    let fg = 0;
    for (let y = 0; y < h; y += 4) {
      if (data[(y * w + x) * 4 + 3] > 28) fg++;
    }
    if (fg >= 2) {
      if (!inRun) { inRun = true; start = x; }
    } else if (inRun) {
      runs.push([start, x - 1]);
      inRun = false;
    }
  }
  if (inRun) runs.push([start, w - 1]);

  const merged = [];
  for (const r of runs) {
    if (merged.length > 0 && (r[0] - merged[merged.length - 1][1]) <= 12) {
      merged[merged.length - 1][1] = r[1];
    } else if ((r[1] - r[0]) >= 24) {
      merged.push(r);
    }
  }

  const ranges = merged.length === 4 ? merged : fallbackCuts.map((c, i) => [c, fallbackCuts[i + 1] - 1]).slice(0, 4);
  return ranges.map(([x0, x1]) => toGpuCanvas004(trimAlphaBounds004(canvas, data, w, h, Math.max(0, x0), Math.min(w - 1, x1)), 180));
}

// Slices 8-frame AI Bot death sheet using pre-measured minimum-density column cuts (for 1493w, scaled proportionally)
function sliceAiBotDeath8Frames004(img) {
  const { canvas, data, w, h } = keyImageCorners004(img, { colorTolerance: 34 });
  const baseCuts = [0, 189, 399, 559, 746, 926, 1121, 1305, 1493];
  const scale = w / 1493;
  const frames = [];
  for (let i = 0; i < 8; i++) {
    const x0 = Math.max(0, Math.round(baseCuts[i] * scale));
    const x1 = Math.min(w - 1, Math.round(baseCuts[i + 1] * scale) - 1);
    frames.push(toGpuCanvas004(trimAlphaBounds004(canvas, data, w, h, x0, x1), 180));
  }
  return frames;
}

// Slices a uniform grid row (e.g. 6x1 walk/break, or row 1 of 8x2 attack) into GPU-backed trimmed frames
function sliceGridRow004(img, cols, rows = 1, targetRow = 0, maxDim = 180) {
  const { canvas, data, w, h } = keyImageCorners004(img, { colorTolerance: 34 });
  const cellW = w / cols;
  const cellH = h / rows;
  const y0 = Math.max(0, Math.floor(targetRow * cellH));
  const y1 = Math.min(h - 1, Math.floor((targetRow + 1) * cellH) - 1);
  const frames = [];

  for (let i = 0; i < cols; i++) {
    const x0 = Math.max(0, Math.floor(i * cellW));
    const x1 = Math.min(w - 1, Math.floor((i + 1) * cellW) - 1);
    if (!data) {
      frames.push(toGpuCanvas004(copyCanvasRegion004(canvas, x0, y0, Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1)), maxDim));
      continue;
    }

    let minX = x1, maxX = x0, minY = y1, maxY = y0 - 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      frames.push(toGpuCanvas004(copyCanvasRegion004(canvas, x0, y0, Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1)), maxDim));
      continue;
    }

    const lowerStart = minY + Math.floor((maxY - minY) * 0.48);
    let sumX = 0, count = 0;
    for (let y = lowerStart; y <= maxY; y += 2) {
      for (let x = minX; x <= maxX; x += 2) {
        if (data[(y * w + x) * 4 + 3] > 60) {
          sumX += (x - minX);
          count++;
        }
      }
    }

    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const cropped = copyCanvasRegion004(canvas, minX, minY, cw, ch);
    cropped._anchorRatioX = count > 0 ? (sumX / count) / Math.max(1, cw) : 0.5;
    frames.push(toGpuCanvas004(cropped, maxDim));
  }
  return frames;
}

// Slices man_with_flyer sheets (6x1 walk or 3x1 shoot), cleanly separating the hovering flyer drone
// via connected components so withDrone and noDrone share identical dimensions/anchors (0px jitter!)
function sliceManWithFlyer004(img, cols, extractDrone = false) {
  const { canvas, data, w, h } = keyImageCorners004(img, { colorTolerance: 34 });
  const cellW = w / cols;
  const withDrone = [];
  const noDrone = [];
  let droneSprite = null;

  for (let i = 0; i < cols; i++) {
    const x0 = Math.max(0, Math.floor(i * cellW));
    const x1 = Math.min(w - 1, Math.floor((i + 1) * cellW) - 1);
    const cw = Math.max(1, x1 - x0 + 1);

    const fullTrimmed = trimAlphaBounds004(canvas, data, w, h, x0, x1);
    const fullGpu = toGpuCanvas004(fullTrimmed, 196);
    withDrone.push(fullGpu);

    if (!data) {
      noDrone.push(fullGpu);
      continue;
    }

    // Find full non-transparent bounds in this cell (matches trimAlphaBounds004)
    let minX = x1, maxX = x0, minY = h, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = x0; x <= x1; x++) {
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      noDrone.push(fullGpu);
      continue;
    }

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;

    // Copy cell region to a temporary work canvas to flood-fill connected components
    const work = document.createElement("canvas");
    work.width = bw;
    work.height = bh;
    const wctx = work.getContext("2d", { willReadFrequently: true });
    wctx.drawImage(canvas, minX, minY, bw, bh, 0, 0, bw, bh);
    const imgData = wctx.getImageData(0, 0, bw, bh);
    const px = imgData.data;

    const total = bw * bh;
    const compId = new Int32Array(total);
    const queue = new Int32Array(total);
    const comps = []; // { id, count, minX, maxX, minY, maxY }
    let nextId = 1;

    for (let idx = 0; idx < total; idx++) {
      if (compId[idx] !== 0 || px[idx * 4 + 3] <= 20) continue;
      const cid = nextId++;
      let head = 0, tail = 0;
      queue[tail++] = idx;
      compId[idx] = cid;
      let cMinX = bw, cMaxX = 0, cMinY = bh, cMaxY = 0, cnt = 0;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % bw;
        const cy = (cur - cx) / bw;
        cnt++;
        if (cx < cMinX) cMinX = cx;
        if (cx > cMaxX) cMaxX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cy > cMaxY) cMaxY = cy;

        if (cx > 0) { const n = cur - 1; if (compId[n] === 0 && px[n * 4 + 3] > 20) { compId[n] = cid; queue[tail++] = n; } }
        if (cx < bw - 1) { const n = cur + 1; if (compId[n] === 0 && px[n * 4 + 3] > 20) { compId[n] = cid; queue[tail++] = n; } }
        if (cy > 0) { const n = cur - bw; if (compId[n] === 0 && px[n * 4 + 3] > 20) { compId[n] = cid; queue[tail++] = n; } }
        if (cy < bh - 1) { const n = cur + bw; if (compId[n] === 0 && px[n * 4 + 3] > 20) { compId[n] = cid; queue[tail++] = n; } }
      }
      comps.push({ id: cid, count: cnt, minX: cMinX, maxX: cMaxX, minY: cMinY, maxY: cMaxY });
    }

    // Largest component is the soldier; upper detached component (bottom <= 36% of cell height) is the drone!
    let soldierId = -1, maxCount = 0;
    for (const c of comps) {
      if (c.count > maxCount) { maxCount = c.count; soldierId = c.id; }
    }

    let droneComp = null;
    const eraseIds = new Set();
    for (const c of comps) {
      if (c.id === soldierId) continue;
      if (c.maxY <= Math.round(bh * 0.36) && c.count >= 120) {
        eraseIds.add(c.id);
        if (!droneComp || c.count > droneComp.count) droneComp = c;
      }
    }

    // Extract crisp standalone flyer drone sprite once (prefer first cell with clean drone)
    if (extractDrone && !droneSprite && droneComp) {
      const dw = droneComp.maxX - droneComp.minX + 1;
      const dh = droneComp.maxY - droneComp.minY + 1;
      const dCan = document.createElement("canvas");
      dCan.width = dw;
      dCan.height = dh;
      const dctx = dCan.getContext("2d");
      const dImg = dctx.createImageData(dw, dh);
      for (let yy = 0; yy < dh; yy++) {
        for (let xx = 0; xx < dw; xx++) {
          const sIdx = (droneComp.minY + yy) * bw + (droneComp.minX + xx);
          if (compId[sIdx] === droneComp.id) {
            const sp = sIdx * 4;
            const dp = (yy * dw + xx) * 4;
            dImg.data[dp] = px[sp];
            dImg.data[dp + 1] = px[sp + 1];
            dImg.data[dp + 2] = px[sp + 2];
            dImg.data[dp + 3] = px[sp + 3];
          }
        }
      }
      dctx.putImageData(dImg, 0, 0);
      droneSprite = toGpuCanvas004(dCan, 96);
    }

    // Erase drone pixels from work canvas to build the noDrone frame (identical dimensions & anchor!)
    if (eraseIds.size > 0) {
      for (let idx = 0; idx < total; idx++) {
        if (eraseIds.has(compId[idx])) px[idx * 4 + 3] = 0;
      }
      wctx.putImageData(imgData, 0, 0);
    }
    work._anchorRatioX = fullTrimmed._anchorRatioX;
    noDrone.push(toGpuCanvas004(work, 196));
  }

  return { withDrone, noDrone, droneSprite };
}

// Generates broken-shield variants of shielded_man walk/attack frames ONCE on load (GPU-backed).
// Clips the shattered upper translucent riot-shield glass on the front/right side while keeping the
// soldier, baton, and jagged lower shield stub intact — matching shielded_man_break.png frame 5!
function makeBrokenShieldFrames004(frames, isAttack = false) {
  if (!Array.isArray(frames)) return null;
  return frames.map((src) => {
    if (!src) return src;
    const w = src.width || 1;
    const h = src.height || 1;
    const work = document.createElement("canvas");
    work.width = w;
    work.height = h;
    const wctx = work.getContext("2d", { willReadFrequently: true });
    wctx.drawImage(src, 0, 0);
    let imgData;
    try {
      imgData = wctx.getImageData(0, 0, w, h);
    } catch (_) {
      return src;
    }
    const px = imgData.data;

    // Riot shield sits on the front (right) side of the right-facing sprite.
    // Erase the upper shattered glass zone above a jagged diagonal break line (~54%-64% height).
    const shieldStartX = Math.round(w * (isAttack ? 0.58 : 0.56));
    const outerGlassX = Math.round(w * (isAttack ? 0.68 : 0.66));

    for (let x = shieldStartX; x < w; x++) {
      const t = (x - shieldStartX) / Math.max(1, w - shieldStartX);
      // Jagged glass break profile descending slightly toward the outer edge
      const jag = ((x * 7) % 5) - 2;
      const breakY = Math.round(h * (0.54 + t * 0.10)) + jag;

      for (let y = 0; y <= breakY && y < h; y++) {
        const p = (y * w + x) * 4;
        const a = px[p + 3];
        if (a <= 12) continue;
        const r = px[p], g = px[p + 1], b = px[p + 2];
        const isBlueGlass = (b > r + 10 && b > 95) || (b > 130 && g > 130 && r < 195);
        const isOuterShieldRim = x >= outerGlassX && (b >= r - 6) && (r + g + b) > 150 && (y > h * 0.06);
        if (isBlueGlass || isOuterShieldRim) {
          px[p + 3] = 0;
        }
      }

      // Crisp 2px shattered cyan-white glass rim right along the jagged stub edge
      if (breakY >= 2 && breakY < h - 2) {
        const belowP = ((breakY + 2) * w + x) * 4;
        if (px[belowP + 3] > 60 && px[belowP + 2] >= px[belowP] + 4) {
          for (let dy = 0; dy <= 1; dy++) {
            const ep = ((breakY + dy) * w + x) * 4;
            px[ep] = 210;
            px[ep + 1] = 242;
            px[ep + 2] = 255;
            px[ep + 3] = 235;
          }
        }
      }
    }

    wctx.putImageData(imgData, 0, 0);
    work._anchorRatioX = src._anchorRatioX;
    return toGpuCanvas004(work, 180);
  });
}

// Slices 5-frame Juggernaut Boss sheets using exact pre-measured column cuts (for 1344w, scaled proportionally)
// Anchors horizontally to the heavy armored boots/torso (ignoring fume/shell FX) so feet stay 100% locked!
function sliceJuggernaut5Frames004(img, baseCuts, maxDim = 256) {
  const { canvas, data, w, h } = keyImageCorners004(img, { colorTolerance: 34 });
  const scale = w / 1344;
  const frames = [];
  for (let i = 0; i < 5; i++) {
    const x0 = Math.max(0, Math.round(baseCuts[i] * scale));
    const x1 = Math.min(w - 1, Math.round(baseCuts[i + 1] * scale) - 1);
    const trimmed = trimAlphaBounds004(canvas, data, w, h, x0, x1);

    // Refine _anchorRatioX using dark armored body pixels in lower legs (excludes green fume & shell piles)
    if (data && trimmed) {
      let minX = x1, maxX = x0, minY = h, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = x0; x <= x1; x++) {
          if (data[(y * w + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        const cw = maxX - minX + 1;
        const bodyTop = minY + Math.floor((maxY - minY) * 0.35);
        const bodyBot = minY + Math.floor((maxY - minY) * 0.90);
        let sumX = 0, count = 0;
        for (let y = bodyTop; y <= bodyBot; y += 2) {
          for (let x = minX; x <= maxX; x += 2) {
            const p = (y * w + x) * 4;
            if (data[p + 3] <= 120) continue;
            const r = data[p], g = data[p + 1], b = data[p + 2];
            // Exclude bright green fume/acid and bright orange muzzle flashes
            const isGreenFx = g > 130 && g > r + 25 && g > b + 25;
            const isFireFx = r > 200 && g > 130 && b < 110;
            if (!isGreenFx && !isFireFx && (r + g + b) < 360) {
              sumX += (x - minX);
              count++;
            }
          }
        }
        if (count > 30) {
          trimmed._anchorRatioX = (sumX / count) / Math.max(1, cw);
        }
      }
    }
    frames.push(toGpuCanvas004(trimmed, maxDim));
  }
  return frames;
}

// Downscales huge 2048x2048 escalator WebP layers ONCE on load to crisp 640x640 GPU-accelerated textures!
function prepareEscalatorLayer004(img, measureMetrics = false) {
  const natW = img.naturalWidth || img.width || 640;
  const natH = img.naturalHeight || img.height || 640;
  const targetSize = 640;
  const pre = document.createElement("canvas");
  pre.width = targetSize;
  pre.height = Math.max(1, Math.round(targetSize * (natH / Math.max(1, natW))));
  const pctx = pre.getContext("2d");
  pctx.imageSmoothingEnabled = true;
  pctx.imageSmoothingQuality = "high";
  pctx.drawImage(img, 0, 0, pre.width, pre.height);

  const { canvas, data, w, h } = keyImageCorners004(pre, { colorTolerance: 30, darkThreshold: 28 });
  let escMetrics = null;
  if (measureMetrics && data) {
    const findTopOpaqueRatioAtX = (xRatio) => {
      const xCenter = Math.round(w * xRatio);
      for (let y = 0; y < h; y++) {
        let hit = 0;
        for (let dx = -4; dx <= 4; dx += 2) {
          const xx = Math.max(0, Math.min(w - 1, xCenter + dx));
          if (data[(y * w + xx) * 4 + 3] > 110) hit++;
        }
        if (hit >= 3) return y / h;
      }
      return null;
    };
    const botDeckRatioY = findTopOpaqueRatioAtX(0.11) ?? 0.668;
    const topDeckRatioY = findTopOpaqueRatioAtX(0.87) ?? 0.328;
    escMetrics = {
      botDeckRatioY,
      topDeckRatioY,
      botPlateLeftRatioX: 0.040,
      botStepStartRatioX: 0.205,
      topStepEndRatioX: 0.785,
      topPlateRightRatioX: 0.960
    };
  }
  const gpuCanvas = toGpuCanvas004(canvas, 0);
  if (escMetrics) gpuCanvas._escMetrics = escMetrics;
  return gpuCanvas;
}

function createLazySlot004(url, processor = null) {
  return {
    url,
    img: null,
    result: null,
    ready: false,
    failed: false,
    ensure() {
      if (this.img) return;
      const img = trackStage004Image(new Image());
      this.img = img;
      img.onload = () => {
        try {
          this.result = processor ? processor(img) : img;
        } catch (err) {
          console.error("[Stage 004] Asset processor error:", url, err);
          this.result = img;
        }
        this.ready = true;
      };
      img.onerror = () => {
        console.warn("[Stage 004] Failed to load asset:", url);
        this.failed = true;
        this.ready = true;
      };
      img.src = url;
    },
    get() {
      this.ensure();
      return (this.ready && !this.failed) ? this.result : null;
    },
    isSettled() {
      return Boolean(this.img && (this.ready || this.failed));
    }
  };
}

const STAGE004_SLOTS = {
  story:      createLazySlot004(resolveStage004AssetUrl("story.jpeg")),
  mall1:      createLazySlot004(resolveStage004AssetUrl("bg/mall (1).jpeg"), prepareMallBg004),
  mall2:      createLazySlot004(resolveStage004AssetUrl("bg/mall (2).jpeg"), prepareMallBg004),
  mall3:      createLazySlot004(resolveStage004AssetUrl("bg/mall (3).jpeg"), prepareMallBg004),
  mall4:      createLazySlot004(resolveStage004AssetUrl("bg/mall (4).jpeg"), prepareMallBg004),

  escRear:    createLazySlot004(resolveStage004AssetUrl("bg/esculator_rear.webp"),       img => prepareEscalatorLayer004(img, false)),
  escSteps:   createLazySlot004(resolveStage004AssetUrl("bg/esculator_steps.webp"),      img => prepareEscalatorLayer004(img, true)),
  escGlass:   createLazySlot004(resolveStage004AssetUrl("bg/esculator_glasses.webp"),    img => prepareEscalatorLayer004(img, false)),
  escMetal:   createLazySlot004(resolveStage004AssetUrl("bg/esculator_metalcover.webp"), img => prepareEscalatorLayer004(img, false)),

  botWalk:    createLazySlot004(resolveStage004AssetUrl("enemy/aibot_walk.png"),  img => sliceAiBot4Frames004(img, [0, 330, 658, 964, 1240])),
  botShoot:   createLazySlot004(resolveStage004AssetUrl("enemy/aibot_shoot.png"), img => sliceAiBot4Frames004(img, [0, 286, 588, 926, 1336])),
  botDeath:   createLazySlot004(resolveStage004AssetUrl("enemy/aibot_death.png"), img => sliceAiBotDeath8Frames004(img)),

  flyerWalk:  createLazySlot004(resolveStage004AssetUrl("enemy/man_with_flyer_walk.png"),  img => sliceManWithFlyer004(img, 6, false)),
  flyerShoot: createLazySlot004(resolveStage004AssetUrl("enemy/man_with_flyer_shoot.png"), img => sliceManWithFlyer004(img, 3, true)),
  shieldWalk: createLazySlot004(resolveStage004AssetUrl("enemy/shielded_man_walk.png"),    img => {
    const intact = sliceGridRow004(img, 6, 1, 0, 180);
    return { intact, broken: makeBrokenShieldFrames004(intact, false) };
  }),
  shieldAttk: createLazySlot004(resolveStage004AssetUrl("enemy/shielded_man_attk.png"),    img => {
    const intact = sliceGridRow004(img, 8, 2, 1, 180);
    return { intact, broken: makeBrokenShieldFrames004(intact, true) };
  }),
  shieldBreak:createLazySlot004(resolveStage004AssetUrl("enemy/shielded_man_break.png"),   img => sliceGridRow004(img, 6, 1, 0, 180)),

  bossFume:   createLazySlot004(resolveStage004AssetUrl("enemy/bk4_boss_fume.png"),  img => sliceJuggernaut5Frames004(img, [0, 241, 511, 774, 1043, 1344], 256)),
  bossShoot:  createLazySlot004(resolveStage004AssetUrl("enemy/bk4_boss_shoot.png"), img => sliceJuggernaut5Frames004(img, [0, 251, 526, 806, 1081, 1344], 256)),
  bossDie:    createLazySlot004(resolveStage004AssetUrl("enemy/bk4_boss_die.png"),   img => sliceJuggernaut5Frames004(img, [0, 287, 530, 793, 1062, 1344], 256)),

  coins:      createLazySlot004(resolveStage004AssetUrl("coins.jpg"),       img => cleanSinglePickup004(img, 96)),
  treasure1:  createLazySlot004(resolveStage004AssetUrl("treasure01.jpeg"), img => cleanSinglePickup004(img, 192)),
  treasure2:  createLazySlot004(resolveStage004AssetUrl("treasure02.jpeg"), img => cleanSinglePickup004(img, 192)),
  treasure3:  createLazySlot004(resolveStage004AssetUrl("treasure03.jpeg"), img => cleanSinglePickup004(img, 192))
};

let _bakedEscCache004 = null;

function getBakedEscalatorPack004() {
  const rear = STAGE004_SLOTS.escRear.get();
  const steps = STAGE004_SLOTS.escSteps.get();
  const glass = STAGE004_SLOTS.escGlass.get();
  const metal = STAGE004_SLOTS.escMetal.get();
  if (!steps && !rear) return null;

  const key = `${Boolean(rear)}_${Boolean(steps)}_${Boolean(glass)}_${Boolean(metal)}`;
  if (_bakedEscCache004 && _bakedEscCache004.key === key) {
    return _bakedEscCache004;
  }

  const ref = steps || rear || glass || metal;
  const w = ref.width || 640;
  const h = ref.height || 640;

  // Bake rear + steps into 1 GPU canvas for BACK pass
  const backCanvas = document.createElement("canvas");
  backCanvas.width = w;
  backCanvas.height = h;
  const bctx = backCanvas.getContext("2d");
  if (rear) bctx.drawImage(rear, 0, 0, w, h);
  if (steps) bctx.drawImage(steps, 0, 0, w, h);

  // Bake glass (0.86 alpha) + metalcover into 1 GPU canvas for FRONT pass
  let frontCanvas = null;
  if (glass || metal) {
    frontCanvas = document.createElement("canvas");
    frontCanvas.width = w;
    frontCanvas.height = h;
    const fctx = frontCanvas.getContext("2d");
    if (glass) {
      fctx.save();
      fctx.globalAlpha = 0.86;
      fctx.drawImage(glass, 0, 0, w, h);
      fctx.restore();
    }
    if (metal) fctx.drawImage(metal, 0, 0, w, h);
  }

  _bakedEscCache004 = {
    key,
    backCanvas,
    frontCanvas,
    rear,
    steps,
    glass,
    metal,
    metrics: steps?._escMetrics || {
      botDeckRatioY: 0.668,
      topDeckRatioY: 0.328,
      botPlateLeftRatioX: 0.040,
      botStepStartRatioX: 0.205,
      topStepEndRatioX: 0.785,
      topPlateRightRatioX: 0.960
    }
  };
  return _bakedEscCache004;
}

function getMallSlotKey004(bgTemplate) {
  if (bgTemplate === "mall2" || bgTemplate === "bg002") return "mall2";
  if (bgTemplate === "mall3" || bgTemplate === "bg003") return "mall3";
  if (bgTemplate === "mall4" || bgTemplate === "bg004") return "mall4";
  return "mall1";
}

function primeStage004RoomAssets(scr) {
  const keys = [getMallSlotKey004(scr?.bgTemplate), "escRear", "escSteps", "escGlass", "escMetal", "coins"];
  if (scr?.roomType === "TREASURE" || scr?.isFinal) {
    keys.push("treasure1", "treasure2", "treasure3");
  } else if (scr?.roomType === "BOSS") {
    keys.push("bossFume", "bossShoot", "bossDie");
  } else if (scr?.roomType !== "START") {
    keys.push("botWalk", "botShoot", "botDeath", "flyerWalk", "flyerShoot", "shieldWalk", "shieldAttk", "shieldBreak");
  }
  for (const k of keys) STAGE004_SLOTS[k]?.ensure();
  return keys;
}

function areStage004AssetsReady(scr) {
  const keys = primeStage004RoomAssets(scr);
  return keys.every(k => !STAGE004_SLOTS[k] || STAGE004_SLOTS[k].isSettled());
}

const STAGE004_ASSETS = {
  managesOwnAssets: true,
  primeStory: () => STAGE004_SLOTS.story.ensure(),
  getStoryImage: () => STAGE004_SLOTS.story.get(),
  getMallBg: (tpl) => STAGE004_SLOTS[getMallSlotKey004(tpl)]?.get() || STAGE004_SLOTS.mall1.get(),
  getEscalatorLayers: () => getBakedEscalatorPack004(),
  getAiBotSlices: () => {
    const walk = STAGE004_SLOTS.botWalk.get();
    const shoot = STAGE004_SLOTS.botShoot.get();
    const dead = STAGE004_SLOTS.botDeath.get();
    return (walk && shoot && dead) ? { walk, shoot, dead } : null;
  },
  getFlyerManSlices: () => {
    const walk = STAGE004_SLOTS.flyerWalk.get();
    const shoot = STAGE004_SLOTS.flyerShoot.get();
    if (!walk && !shoot) return null;
    return {
      walkWithDrone: walk ? walk.withDrone : null,
      walkNoDrone: walk ? walk.noDrone : null,
      shootWithDrone: shoot ? shoot.withDrone : null,
      shootNoDrone: shoot ? shoot.noDrone : null,
      drone: (shoot && shoot.droneSprite) || (walk && walk.droneSprite) || null
    };
  },
  getShieldManSlices: () => {
    const walkPack = STAGE004_SLOTS.shieldWalk.get();
    const attkPack = STAGE004_SLOTS.shieldAttk.get();
    const brk = STAGE004_SLOTS.shieldBreak.get();
    if (!walkPack && !attkPack && !brk) return null;
    return {
      walk: walkPack ? walkPack.intact : null,
      walkBroken: walkPack ? walkPack.broken : null,
      attk: attkPack ? attkPack.intact : null,
      attkBroken: attkPack ? attkPack.broken : null,
      brk
    };
  },
  getJuggernautSlices: () => {
    const fume = STAGE004_SLOTS.bossFume.get();
    const shoot = STAGE004_SLOTS.bossShoot.get();
    const die = STAGE004_SLOTS.bossDie.get();
    if (!fume && !shoot && !die) return null;
    return { fume, shoot, die };
  },
  getCoins: () => STAGE004_SLOTS.coins.get(),
  getTreasureSprites: () => {
    const t1 = STAGE004_SLOTS.treasure1.get();
    const t2 = STAGE004_SLOTS.treasure2.get();
    const t3 = STAGE004_SLOTS.treasure3.get();
    return (t1 && t2 && t3) ? [t1, t2, t3] : null;
  }
};

if (typeof window !== "undefined") {
  window.STAGE004_ASSETS = STAGE004_ASSETS;
  if (window.StageLoadGate) {
    window.StageLoadGate.registerCheck((scr) => {
      const sid = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "").padStart(3, "0");
      if (!scr || sid !== "004") return true;
      return areStage004AssetsReady(scr);
    });
  }
}

const stage004Generators = {
  generateStart: (...args) => generateStart004(...args),
  generateFloor: (...args) => generateFloor004(...args),
  generateBoss: (...args) => generateBoss004(...args),
  generateVault: (...args) => generateVault004(...args)
};

const existingRenderer004 =
  globalThis.UBBookRuntimes?.get("004")?.renderer ||
  (typeof window !== "undefined" ? window.STAGE_RENDERERS?.["004"] : null) ||
  null;

(globalThis.UBBookRuntimes ||= new Map()).set("004", {
  id: "004",
  managesOwnAssets: true,
  hasStoryIntro: true,
  getStoryImage: () => STAGE004_ASSETS.getStoryImage(),
  primeStory: () => STAGE004_ASSETS.primeStory(),
  stageName: "MEGA MALL 巨型商場",
  bgm: "music/music004.mp3",
  renderer: existingRenderer004,
  onScreenLoad(scr) {
    STAGE004_ASSETS.primeStory();
    primeStage004RoomAssets(scr);
    if (scr && (scr.roomType === "START" || (typeof game !== "undefined" && game.transitions === 0)) && Array.isArray(scr.enemies)) {
      scr.enemies = scr.enemies.filter((e) => e && e.kind === "alien");
    }
  },
  generators: stage004Generators,
  physics: {
    isActive: (scr) => typeof isMallStageActive004 === "function" && isMallStageActive004(scr),
    stepEnemy: (e, scr, atkMult, playerSawEnemy) =>
      typeof stepEnemy004 === "function" ? stepEnemy004(e, scr, atkMult, playerSawEnemy) : false,
    stepWeather: (scr) => {
      if (typeof stepWeather004 === "function") stepWeather004(scr);
    },
    onEnemyDamaged: (enemy) => {
      if (typeof onEnemyDamaged004 === "function") onEnemyDamaged004(enemy);
    },
    modifyEnemyDamage: (enemy, dmg, hitX, hitY, isCannonBlast) =>
      typeof modifyEnemyDamage004 === "function" ? modifyEnemyDamage004(enemy, dmg, hitX, hitY, isCannonBlast) : dmg
  },
  sprites() {
    return {};
  }
});

if (globalThis.UBBooks?.registerCartridge) {
  globalThis.UBBooks.registerCartridge("004", {
    mode: "CLASSIC_ACTION",
    generators: stage004Generators
  });
}
