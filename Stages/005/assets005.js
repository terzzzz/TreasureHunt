// Stages/005/assets005.js // Book 05 (Limestone Cavern) PLiCy/Firefox-Safe Asset Pipeline & Runtime Registration
"use strict";

// Flip to true once optional art files (bg/cave1..3.jpeg, enemy/gargoyle.jpg)
// are dropped into Stages/005/. Keeping false ensures ZERO 404 network requests right now.
// Note: treasure001.webp..treasure003.webp are already enabled directly below.
const STAGE005_LOAD_OPTIONAL_ART = false;

const STAGE005_BASE_URL = (() => {
  try {
    if (document.currentScript && document.currentScript.src) {
      return new URL("./", document.currentScript.src).href;
    }
  } catch (_) {}
  return new URL("./Stages/005/", window.location.href).href;
})();

function resolveStage005AssetUrl(relPath) {
  try {
    const encoded = String(relPath)
      .split("/")
      .map(seg => encodeURIComponent(seg))
      .join("/");
    return new URL(encoded, STAGE005_BASE_URL).href;
  } catch (_) {
    return `./Stages/005/${relPath}`;
  }
}

function trackStage005Image(img) {
  if (img && typeof window !== "undefined" && window.StageLoadGate) {
    window.StageLoadGate.track(img);
  }
  return img;
}

// Exact measured bounding rectangles inside Stages/005/bg/cave.png (1152x864, native alpha)
const CAVE_ATLAS_RECTS_005 = Object.freeze({
  // Row 1: Ledges & Ground Platforms
  ledgeLeft:       [38,  101, 188, 134],
  ledgeMid:        [236, 109, 142, 100],
  ledgeRight:      [388, 101, 190, 134],
  island:          [634, 105, 192, 130],
  terrace:         [858, 103, 258, 132],
  // Row 2: Vertical Pillars, Ceiling Overhangs & Ladders
  pillarRound:     [38,  341, 124, 282],
  pillarBlock:     [182, 341, 138, 282],
  pillarHourglass: [338, 341, 132, 282],
  overhangWide:    [506, 341, 226, 168],
  overhangSpire:   [762, 341, 116, 148],
  ladderRope:      [924, 341,  86, 280],
  ladderRock:      [1032,341,  84, 282],
  // Row 3: Spikes, Stalagmites & Crystals
  spikeWide:       [36,  705, 190, 124],
  spikeMed:        [244, 719, 104, 110],
  spikeTall:       [364, 705, 108, 124],
  crystalPurple:   [540, 705, 116, 126],
  crystalCyan:     [674, 705, 102, 128],
  crystalAmber:    [792, 727, 100, 104],
  rockDecor1:      [914, 707,  86, 124],
  rockDecor2:      [1014,705,  98, 128]
});

// ============================================================================
// PLiCy / FIREFOX-SAFE PIXEL TRANSFER HELPERS
// Always uses { willReadFrequently: true } and getImageData() -> putImageData().
// NEVER calls drawImage() from a canvas whose pixels were written by putImageData().
// ============================================================================

function readImageToWorkCanvas005(img) {
  const w = img.naturalWidth || img.width || 1;
  const h = img.naturalHeight || img.height || 1;
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const ctx2d = work.getContext("2d", { willReadFrequently: true });
  ctx2d.drawImage(img, 0, 0);
  return { canvas: work, ctx: ctx2d, w, h };
}

function keyImageDataCorners005(imgData, w, h, opts = {}) {
  const d = imgData.data;
  const cornerAlpha = Math.min(d[3], d[(w - 1) * 4 + 3], d[((h - 1) * w) * 4 + 3]);
  if (cornerAlpha < 16 && !opts.forceCornerKey) return imgData;

  const cr = d[0], cg = d[1], cb = d[2];
  const isLight = (cr + cg + cb) / 3 > 175;
  const tol = opts.colorTolerance ?? 36;
  const tolSq = tol * tol;
  const whiteThresh = opts.whiteThreshold ?? 236;
  const darkThresh = opts.darkThreshold ?? 36;

  const matchesBg = (idx) => {
    const p = idx * 4;
    if (d[p + 3] === 0) return true;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const dr = r - cr, dg = g - cg, db = b - cb;
    if (dr * dr + dg * dg + db * db <= tolSq) return true;
    if (isLight && r >= whiteThresh && g >= whiteThresh && b >= whiteThresh) return true;
    if (!isLight && r <= darkThresh && g <= darkThresh && b <= darkThresh && Math.abs(r - b) <= 14) return true;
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

  // Optional pass: clear large enclosed neutral-white gaps (e.g., chalice handle loops,
  // lantern top ring & open upper panes) while preserving small gem/metal sparkles.
  if (isLight && opts.clearInteriorWhiteHoles) {
    const holeVisited = new Uint8Array(total);
    const holeMinWhite = opts.interiorWhiteThreshold ?? 242;
    const holeMaxSpread = opts.interiorWhiteSpread ?? 14;
    const minHolePixels = opts.minHolePixels ?? Math.max(48, Math.round(total * 0.00012));

    const isHoleWhite = (idx) => {
      const p = idx * 4;
      if (d[p + 3] === 0) return false;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const lo = Math.min(r, g, b);
      const hi = Math.max(r, g, b);
      return lo >= holeMinWhite && (hi - lo) <= holeMaxSpread;
    };

    for (let start = 0; start < total; start++) {
      if (holeVisited[start] || !isHoleWhite(start)) continue;
      head = 0;
      tail = 0;
      holeVisited[start] = 1;
      queue[tail++] = start;
      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !holeVisited[idx - 1] && isHoleWhite(idx - 1)) {
          holeVisited[idx - 1] = 1;
          queue[tail++] = idx - 1;
        }
        if (x < w - 1 && !holeVisited[idx + 1] && isHoleWhite(idx + 1)) {
          holeVisited[idx + 1] = 1;
          queue[tail++] = idx + 1;
        }
        if (y > 0 && !holeVisited[idx - w] && isHoleWhite(idx - w)) {
          holeVisited[idx - w] = 1;
          queue[tail++] = idx - w;
        }
        if (y < h - 1 && !holeVisited[idx + w] && isHoleWhite(idx + w)) {
          holeVisited[idx + w] = 1;
          queue[tail++] = idx + w;
        }
      }
      if (tail >= minHolePixels) {
        for (let k = 0; k < tail; k++) {
          const hIdx = queue[k];
          d[hIdx * 4 + 3] = 0;
          visited[hIdx] = 1; // also lets the rim-softening pass below smooth interior edges
        }
      }
    }
  }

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
  return imgData;
}

function buildTrimmedCanvasFromImageData005(srcData, srcW, srcH, x0 = 0, y0 = 0, x1 = srcW - 1, y1 = srcH - 1, opts = {}) {
  const px = srcData.data;
  let minX = x1, maxX = x0, minY = y1, maxY = y0 - 1;
  const alphaThresh = opts.alphaThreshold ?? 18;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (px[(y * srcW + x) * 4 + 3] > alphaThresh) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    const empty = document.createElement("canvas");
    empty.width = 1;
    empty.height = 1;
    empty.getContext("2d", { willReadFrequently: true });
    return empty;
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  const octx = out.getContext("2d", { willReadFrequently: true });
  const outImg = octx.createImageData(cw, ch);
  const dst = outImg.data;

  // Copy pixel rows directly (never drawImage from putImageData canvas!)
  const rowBytes = cw * 4;
  for (let ry = 0; ry < ch; ry++) {
    const srcOff = ((minY + ry) * srcW + minX) * 4;
    dst.set(px.subarray(srcOff, srcOff + rowBytes), ry * rowBytes);
  }
  octx.putImageData(outImg, 0, 0);

  if (opts.measureAnchor) {
    const lowerStart = Math.floor(ch * 0.45);
    let sumX = 0, count = 0;
    for (let y = lowerStart; y < ch; y += 2) {
      for (let x = 0; x < cw; x += 2) {
        if (dst[(y * cw + x) * 4 + 3] > 60) {
          sumX += x;
          count++;
        }
      }
    }
    out._anchorRatioX = count > 0 ? (sumX / count) / Math.max(1, cw) : 0.5;
  }
  return out;
}

function sliceAtlasRect005(workCtx, workW, workH, sx, sy, sw, sh) {
  const rx = Math.max(0, Math.min(workW - 1, Math.round(sx)));
  const ry = Math.max(0, Math.min(workH - 1, Math.round(sy)));
  const rw = Math.max(1, Math.min(workW - rx, Math.round(sw)));
  const rh = Math.max(1, Math.min(workH - ry, Math.round(sh)));
  let region;
  try {
    region = workCtx.getImageData(rx, ry, rw, rh);
  } catch (_) {
    return null;
  }
  return buildTrimmedCanvasFromImageData005(region, rw, rh, 0, 0, rw - 1, rh - 1, { alphaThreshold: 14 });
}

function sliceCaveAtlas005(img) {
  const { ctx: workCtx, w, h } = readImageToWorkCanvas005(img);
  const scaleX = w / 1152;
  const scaleY = h / 864;
  const tiles = {};
  for (const [name, [sx, sy, sw, sh]] of Object.entries(CAVE_ATLAS_RECTS_005)) {
    tiles[name] = sliceAtlasRect005(workCtx, w, h, sx * scaleX, sy * scaleY, sw * scaleX, sh * scaleY);
  }
  return tiles;
}

function trimImageToCanvas005(img, opts = {}) {
  const { ctx: workCtx, w, h } = readImageToWorkCanvas005(img);
  let imgData;
  try {
    imgData = workCtx.getImageData(0, 0, w, h);
  } catch (_) {
    return img;
  }
  if (opts.keyMode === "blue") {
    keyBlueToAlpha005(imgData, w, h, opts);
  } else if (opts.keyMode === "black") {
    keyBlackToAlpha005(imgData, w, h, opts);
  } else {
    keyImageDataCorners005(imgData, w, h, opts);
  }
  return buildTrimmedCanvasFromImageData005(imgData, w, h, 0, 0, w - 1, h - 1, opts);
}

// Global blue chroma-key helper for sprites on solid blue backgrounds
// (e.g., spider_web.jpeg). Removes BOTH exterior AND interior blue web gaps cleanly!
function keyBlueToAlpha005(imgData, w, h, opts = {}) {
  const d = imgData.data;
  const cr = d[0], cg = d[1], cb = d[2];
  const zeroDist = opts.blueZeroDist ?? 52;
  const fullDist = opts.blueFullDist ?? 92;
  const range = Math.max(1, fullDist - zeroDist);
  const total = w * h;
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const dist = Math.hypot(r - cr, g - cg, b - cb);
    if (dist <= zeroDist || (b > r + 26 && b > g + 10 && r < 140)) {
      d[p + 3] = 0;
    } else if (dist < fullDist && b > r + 10) {
      const aNorm = (dist - zeroDist) / range;
      d[p + 3] = Math.min(d[p + 3], Math.round(aNorm * 255));
      // Despill blue fringe around white cobweb strands
      d[p + 2] = Math.min(b, Math.round((r + g) * 0.5 + 8));
    }
  }
  return imgData;
}

// Global luminance/max-RGB black-key helper for VFX sheets on solid black backgrounds
// (e.g., player_web_trap.png). Removes BOTH exterior AND interior dark web gaps cleanly!
function keyBlackToAlpha005(imgData, w, h, opts = {}) {
  const d = imgData.data;
  const zeroThresh = opts.blackZeroThreshold ?? 20;
  const fullThresh = opts.blackFullThreshold ?? 76;
  const range = Math.max(1, fullThresh - zeroThresh);
  const total = w * h;
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const peak = Math.max(r, g, b);
    if (peak <= zeroThresh) {
      d[p + 3] = 0;
    } else if (peak < fullThresh) {
      const aNorm = (peak - zeroThresh) / range;
      d[p + 3] = Math.min(d[p + 3], Math.round(aNorm * 255));
      // Un-premultiply slightly so translucent web edges stay crisp white-cyan over dark cave
      const boost = 1 / Math.max(0.28, aNorm);
      d[p] = Math.min(255, Math.round(r * boost));
      d[p + 1] = Math.min(255, Math.round(g * boost));
      d[p + 2] = Math.min(255, Math.round(b * boost));
    }
  }
  return imgData;
}

function attachFrameMetrics005(frames) {
  let maxW = 1, maxH = 1;
  for (const f of frames) {
    if (!f) continue;
    if (f.width > maxW) maxW = f.width;
    if (f.height > maxH) maxH = f.height;
  }
  frames._refW = maxW;
  frames._refH = maxH;
  return frames;
}

function sliceHorizontalStrip005(img, frameCount = 4, opts = {}) {
  const { ctx: workCtx, w, h } = readImageToWorkCanvas005(img);
  let imgData;
  try {
    imgData = workCtx.getImageData(0, 0, w, h);
  } catch (_) {
    return null;
  }
  if (opts.keyMode === "black") {
    keyBlackToAlpha005(imgData, w, h, opts);
  } else {
    keyImageDataCorners005(imgData, w, h, { colorTolerance: 36, ...opts });
  }
  const cellW = w / frameCount;
  const cuts = [0];
  if (Array.isArray(opts.cutXs) && opts.cutXs.length === frameCount - 1) {
    for (const cx of opts.cutXs) cuts.push(Math.max(1, Math.min(w - 1, Math.round(cx))));
  } else {
    // Valley-aware gutter detection so non-uniform strips never clip edges
    const d = imgData.data;
    const alphaThresh = opts.alphaThreshold ?? 18;
    const colCounts = new Int32Array(w);
    for (let x = 0; x < w; x++) {
      let c = 0;
      for (let y = 0; y < h; y++) {
        if (d[(y * w + x) * 4 + 3] > alphaThresh) c++;
      }
      colCounts[x] = c;
    }
    const searchHalf = Math.max(16, Math.round(cellW * 0.18));
    for (let i = 1; i < frameCount; i++) {
      const approx = Math.round(i * cellW);
      const lo = Math.max(cuts[i - 1] + 24, approx - searchHalf);
      const hi = Math.min(w - 24, approx + searchHalf);
      let bestX = approx;
      let bestVal = colCounts[approx];
      for (let x = lo; x <= hi; x++) {
        const v = colCounts[x];
        if (v < bestVal || (v === bestVal && Math.abs(x - approx) < Math.abs(bestX - approx))) {
          bestVal = v;
          bestX = x;
        }
      }
      cuts.push(bestX);
    }
  }
  cuts.push(w);

  const frames = [];
  for (let i = 0; i < frameCount; i++) {
    const x0 = Math.max(0, cuts[i]);
    const x1 = Math.min(w - 1, cuts[i + 1] - 1);
    frames.push(buildTrimmedCanvasFromImageData005(imgData, w, h, x0, 0, x1, h - 1, {
      alphaThreshold: opts.alphaThreshold ?? 18,
      measureAnchor: true
    }));
  }
  return attachFrameMetrics005(frames);
}

// Connected-component horizontal strip slicer for silhouettes whose weapons (e.g., spears)
// extend across column boundaries into neighboring frames. Pure getImageData -> putImageData!
function sliceConnectedStrip005(img, frameCount = 4, opts = {}) {
  const { ctx: workCtx, w, h } = readImageToWorkCanvas005(img);
  let imgData;
  try {
    imgData = workCtx.getImageData(0, 0, w, h);
  } catch (_) {
    return null;
  }
  keyImageDataCorners005(imgData, w, h, { colorTolerance: 36, ...opts });

  const d = imgData.data;
  const alphaThresh = opts.alphaThreshold ?? 18;
  const total = w * h;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const comps = []; // { id, area, minX, maxX, minY, maxY, sumX }
  let nextId = 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (labels[start] !== 0 || d[start * 4 + 3] <= alphaThresh) continue;
      const id = nextId++;
      labels[start] = id;
      let head = 0, tail = 0;
      queue[tail++] = start;
      let minX = x, maxX = x, minY = y, maxY = y;
      let sumX = 0;
      while (head < tail) {
        const idx = queue[head++];
        const px = idx % w;
        const py = (idx - px) / w;
        sumX += px;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (px > 0) {
          const n = idx - 1;
          if (labels[n] === 0 && d[n * 4 + 3] > alphaThresh) { labels[n] = id; queue[tail++] = n; }
        }
        if (px < w - 1) {
          const n = idx + 1;
          if (labels[n] === 0 && d[n * 4 + 3] > alphaThresh) { labels[n] = id; queue[tail++] = n; }
        }
        if (py > 0) {
          const n = idx - w;
          if (labels[n] === 0 && d[n * 4 + 3] > alphaThresh) { labels[n] = id; queue[tail++] = n; }
        }
        if (py < h - 1) {
          const n = idx + w;
          if (labels[n] === 0 && d[n * 4 + 3] > alphaThresh) { labels[n] = id; queue[tail++] = n; }
        }
      }
      comps.push({ id, area: tail, minX, maxX, minY, maxY, cx: sumX / Math.max(1, tail) });
    }
  }

  // Fallback to valley-aware slicing if we don't have at least frameCount distinct bodies
  if (comps.length < frameCount) {
    return sliceHorizontalStrip005(img, frameCount, opts);
  }

  const majors = comps
    .slice()
    .sort((a, b) => b.area - a.area)
    .slice(0, frameCount)
    .sort((a, b) => a.cx - b.cx);

  // Guard: if the largest component is way smaller than expected or merged two frames, fallback
  const maxBodyW = majors.reduce((m, c) => Math.max(m, c.maxX - c.minX + 1), 0);
  if (maxBodyW > (w / frameCount) * 1.48) {
    return sliceHorizontalStrip005(img, frameCount, opts);
  }

  const groupMap = new Int8Array(nextId);
  groupMap.fill(-1);
  majors.forEach((m, gi) => { groupMap[m.id] = gi; });

  // Assign tiny detached fragments (blood droplets, motion wisps) to the nearest major body box
  for (const c of comps) {
    if (groupMap[c.id] !== -1) continue;
    if (c.area < 4) continue;
    const ccx = (c.minX + c.maxX) * 0.5;
    const ccy = (c.minY + c.maxY) * 0.5;
    let bestG = 0;
    let bestDist = Infinity;
    for (let gi = 0; gi < majors.length; gi++) {
      const m = majors[gi];
      const bx = Math.max(m.minX, Math.min(ccx, m.maxX));
      const by = Math.max(m.minY, Math.min(ccy, m.maxY));
      const dist = Math.hypot(ccx - bx, ccy - by);
      if (dist < bestDist) {
        bestDist = dist;
        bestG = gi;
      }
    }
    groupMap[c.id] = bestG;
  }

  const bounds = majors.map(() => ({ minX: w, maxX: -1, minY: h, maxY: -1 }));
  for (const c of comps) {
    const g = groupMap[c.id];
    if (g < 0) continue;
    const b = bounds[g];
    if (c.minX < b.minX) b.minX = c.minX;
    if (c.maxX > b.maxX) b.maxX = c.maxX;
    if (c.minY < b.minY) b.minY = c.minY;
    if (c.maxY > b.maxY) b.maxY = c.maxY;
  }

  const frames = [];
  for (let gi = 0; gi < frameCount; gi++) {
    const b = bounds[gi];
    if (b.maxX < b.minX || b.maxY < b.minY) {
      const empty = document.createElement("canvas");
      empty.width = 1;
      empty.height = 1;
      empty.getContext("2d", { willReadFrequently: true });
      frames.push(empty);
      continue;
    }
    const cw = b.maxX - b.minX + 1;
    const ch = b.maxY - b.minY + 1;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const octx = out.getContext("2d", { willReadFrequently: true });
    const outImg = octx.createImageData(cw, ch);
    const dst = outImg.data;
    for (let ry = 0; ry < ch; ry++) {
      const sy = b.minY + ry;
      for (let rx = 0; rx < cw; rx++) {
        const sx = b.minX + rx;
        const sIdx = sy * w + sx;
        if (groupMap[labels[sIdx]] !== gi) continue;
        const sp = sIdx * 4;
        const dp = (ry * cw + rx) * 4;
        dst[dp] = d[sp];
        dst[dp + 1] = d[sp + 1];
        dst[dp + 2] = d[sp + 2];
        dst[dp + 3] = d[sp + 3];
      }
    }
    octx.putImageData(outImg, 0, 0);

    const lowerStart = Math.floor(ch * 0.45);
    let sumX = 0, count = 0;
    for (let y = lowerStart; y < ch; y += 2) {
      for (let x = 0; x < cw; x += 2) {
        if (dst[(y * cw + x) * 4 + 3] > 60) {
          sumX += x;
          count++;
        }
      }
    }
    out._anchorRatioX = count > 0 ? (sumX / count) / Math.max(1, cw) : 0.5;
    frames.push(out);
  }
  return attachFrameMetrics005(frames);
}

// ============================================================================
// PRE-BAKED PROCEDURAL ATMOSPHERIC CAVERN BACKDROPS (Zero-404, 1 drawImage/frame!)
// ============================================================================

const _caveBackdropCache005 = new Map();

function buildProceduralCaveBackdrop005(variantKey = "cave1") {
  if (_caveBackdropCache005.has(variantKey)) return _caveBackdropCache005.get(variantKey);

  const w = 984, h = 720;
  const can = document.createElement("canvas");
  can.width = w;
  can.height = h;
  const c = can.getContext("2d");

  // Palette per cave template
  const palettes = {
    cave1: { top: "#0b0719", mid: "#1b1234", bot: "#0f0a21", glow1: "rgba(168,85,247,0.18)", glow2: "rgba(56,189,248,0.12)", rock1: "#17112b", rock2: "#22193d", seed: 101 },
    cave2: { top: "#06101c", mid: "#0f2035", bot: "#091321", glow1: "rgba(56,189,248,0.18)", glow2: "rgba(139,92,246,0.13)", rock1: "#0f1c2e", rock2: "#182a42", seed: 202 },
    cave3: { top: "#160812", mid: "#2a1226", bot: "#140914", glow1: "rgba(217,70,239,0.16)", glow2: "rgba(251,191,36,0.10)", rock1: "#211021", rock2: "#2f1930", seed: 303 }
  };
  const pal = palettes[variantKey] || palettes.cave1;

  // Deterministic pseudo-random helper
  let s = pal.seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  // Base vertical cavern gradient
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1.0, pal.bot);
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  // Soft distant atmospheric bioluminescent glow pools
  for (let i = 0; i < 4; i++) {
    const gx = 120 + i * 245 + (rnd() - 0.5) * 60;
    const gy = 180 + rnd() * 340;
    const gr = 170 + rnd() * 140;
    const rg = c.createRadialGradient(gx, gy, 10, gx, gy, gr);
    rg.addColorStop(0, i % 2 === 0 ? pal.glow1 : pal.glow2);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg;
    c.beginPath();
    c.arc(gx, gy, gr, 0, Math.PI * 2);
    c.fill();
  }

  // Far parallax limestone cathedral pillars (pure atmospheric silhouette, no walkable floors)
  c.fillStyle = pal.rock1;
  for (let i = 0; i < 6; i++) {
    const px = 40 + i * 175 + (rnd() - 0.5) * 45;
    const pw = 46 + rnd() * 58;
    const waist = pw * (0.45 + rnd() * 0.25);
    c.beginPath();
    c.moveTo(px - pw * 0.5, 0);
    c.lineTo(px + pw * 0.5, 0);
    c.quadraticCurveTo(px + waist * 0.5, h * 0.45, px + pw * 0.65, h);
    c.lineTo(px - pw * 0.65, h);
    c.quadraticCurveTo(px - waist * 0.5, h * 0.45, px - pw * 0.5, 0);
    c.closePath();
    c.fill();
  }

  // Distant ceiling stalactite curtain
  c.fillStyle = pal.rock2;
  c.beginPath();
  c.moveTo(0, 0);
  for (let x = 0; x <= w; x += 26) {
    const tip = 38 + Math.pow(rnd(), 1.4) * 145;
    c.lineTo(x + 13, tip);
    c.lineTo(x + 26, 22 + rnd() * 34);
  }
  c.lineTo(w, 0);
  c.closePath();
  c.fill();

  // Mid-distance cavern rock ridges along sides for sense of depth
  c.fillStyle = "rgba(8, 5, 18, 0.55)";
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(95, 0);
  for (let y = 80; y <= h; y += 80) c.lineTo(36 + rnd() * 68, y);
  c.lineTo(0, h);
  c.closePath();
  c.fill();

  c.beginPath();
  c.moveTo(w, 0);
  c.lineTo(w - 95, 0);
  for (let y = 80; y <= h; y += 80) c.lineTo(w - (36 + rnd() * 68), y);
  c.lineTo(w, h);
  c.closePath();
  c.fill();

  // Subtle horizontal rock strata bands
  c.strokeStyle = "rgba(196, 181, 253, 0.045)";
  c.lineWidth = 2;
  for (let y = 90; y < h; y += 64) {
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= w; x += 98) {
      c.lineTo(x, y + (rnd() - 0.5) * 14);
    }
    c.stroke();
  }

  // Deep radial cavern vignette
  const vig = c.createRadialGradient(w * 0.5, h * 0.48, h * 0.25, w * 0.5, h * 0.5, w * 0.65);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(3, 2, 10, 0.58)");
  c.fillStyle = vig;
  c.fillRect(0, 0, w, h);

  _caveBackdropCache005.set(variantKey, can);
  return can;
}

// ============================================================================
// LAZY SLOT LOADER
// ============================================================================

function createLazySlot005(url, processor = null, enabled = true) {
  return {
    url,
    enabled,
    img: null,
    result: null,
    ready: !enabled,
    failed: !enabled,
    ensure() {
      if (!this.enabled || this.img) return;
      const img = trackStage005Image(new Image());
      this.img = img;
      img.onload = () => {
        try {
          this.result = processor ? processor(img) : img;
        } catch (err) {
          console.error("[Stage 005] Asset processor error:", url, err);
          this.result = img;
        }
        this.ready = true;
      };
      img.onerror = () => {
        console.warn("[Stage 005] Failed to load asset (using fallback):", url);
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
      if (!this.enabled) return true;
      return Boolean(this.img && (this.ready || this.failed));
    }
  };
}

const STAGE005_SLOTS = {
  // Real assets currently present in Stages/005/
  caveAtlas:   createLazySlot005(resolveStage005AssetUrl("bg/cave.png"), sliceCaveAtlas005, true),
  coins:       createLazySlot005(resolveStage005AssetUrl("coins.png"), img => trimImageToCanvas005(img, { alphaThreshold: 20 }), true),

  // Boss Vault Treasures present in Stages/005/ (.webp, white-key + interior hole clearing)
  // 0: Blood Chalice, 1: Crystal Cage Lantern, 2: Amethyst Bat Brooch
  treasure1:   createLazySlot005(resolveStage005AssetUrl("treasure001.webp"), img => trimImageToCanvas005(img, { alphaThreshold: 20, clearInteriorWhiteHoles: true }), true),
  treasure2:   createLazySlot005(resolveStage005AssetUrl("treasure002.webp"), img => trimImageToCanvas005(img, { alphaThreshold: 20, clearInteriorWhiteHoles: true }), true),
  treasure3:   createLazySlot005(resolveStage005AssetUrl("treasure003.webp"), img => trimImageToCanvas005(img, { alphaThreshold: 20, clearInteriorWhiteHoles: true }), true),

  // Real enemy sprites in Stages/005/enemy/ (facing RIGHT +1)
  // Exact cuts verified from sprite-artist output (zero overlap, zero clipping)
  bats:            createLazySlot005(resolveStage005AssetUrl("enemy/bats.jpeg"), img => sliceHorizontalStrip005(img, 4, { cutXs: [369, 738, 1129] }), true),
  batsDie:         createLazySlot005(resolveStage005AssetUrl("enemy/bats_die.png"), img => sliceHorizontalStrip005(img, 4, { cutXs: [343, 673, 1047] }), true),
  spider:          createLazySlot005(resolveStage005AssetUrl("enemy/spider_man.jpeg"), img => sliceConnectedStrip005(img, 4), true),
  spiderWeb:       createLazySlot005(resolveStage005AssetUrl("enemy/spider_man_web.png"), img => sliceHorizontalStrip005(img, 4, { cutXs: [445, 890, 1335] }), true),
  spiderDie:       createLazySlot005(resolveStage005AssetUrl("enemy/spider_man_die.png"), img => sliceHorizontalStrip005(img, 4, { cutXs: [345, 672, 1015] }), true),
  playerWebTrap:   createLazySlot005(resolveStage005AssetUrl("enemy/player_web_trap.png"), img => sliceHorizontalStrip005(img, 3, { keyMode: "black", blackZeroThreshold: 20, blackFullThreshold: 76, cutXs: [448, 896] }), true),
  spiderWebBullet: createLazySlot005(resolveStage005AssetUrl("enemy/spider_web.jpeg"), img => trimImageToCanvas005(img, { keyMode: "blue", alphaThreshold: 18 }), true),
  vampireBoss:     createLazySlot005(resolveStage005AssetUrl("enemy/crimson_bat_lord.jpeg"), img => attachFrameMetrics005([trimImageToCanvas005(img, { colorTolerance: 36, whiteThreshold: 236 })]), true),
  vampireBossFly:  createLazySlot005(resolveStage005AssetUrl("enemy/crimson_bat_lord_fly.png"), img => sliceHorizontalStrip005(img, 4, { cutXs: [450, 900, 1350] }), true),
  vampireBossDie:  createLazySlot005(resolveStage005AssetUrl("enemy/crimson_bat_lord_die.png"), img => sliceHorizontalStrip005(img, 4, { cutXs: [346, 695, 1028] }), true),

  // Optional future art slots (disabled by default to guarantee ZERO 404 requests)
  cave1:       createLazySlot005(resolveStage005AssetUrl("bg/cave1.jpeg"), null, STAGE005_LOAD_OPTIONAL_ART),
  cave2:       createLazySlot005(resolveStage005AssetUrl("bg/cave2.jpeg"), null, STAGE005_LOAD_OPTIONAL_ART),
  cave3:       createLazySlot005(resolveStage005AssetUrl("bg/cave3.jpeg"), null, STAGE005_LOAD_OPTIONAL_ART),
  gargoyle:    createLazySlot005(resolveStage005AssetUrl("enemy/gargoyle.jpg"), img => sliceHorizontalStrip005(img, 4), STAGE005_LOAD_OPTIONAL_ART)
};

function primeStage005RoomAssets(scr) {
  // Pre-warm real enemy sprites right from START room so Room 1 has zero decode delay or polygon flash!
  const keys = ["caveAtlas", "coins", "bats", "batsDie", "spider", "spiderWeb", "spiderDie", "playerWebTrap", "spiderWebBullet"];
  if (scr?.roomType === "BOSS") {
    keys.push("vampireBoss", "vampireBossFly", "vampireBossDie");
  }
  if (scr?.roomType === "BOSS" || scr?.roomType === "TREASURE" || scr?.isFinal) {
    keys.push("treasure1", "treasure2", "treasure3");
  }
  if (STAGE005_LOAD_OPTIONAL_ART) {
    keys.push(scr?.bgTemplate === "cave2" ? "cave2" : (scr?.bgTemplate === "cave3" ? "cave3" : "cave1"));
    if (scr?.roomType !== "START" && scr?.roomType !== "TREASURE") keys.push("gargoyle");
  }
  for (const k of keys) STAGE005_SLOTS[k]?.ensure();
  return keys;
}

function areStage005AssetsReady(scr) {
  const keys = primeStage005RoomAssets(scr);
  return keys.every(k => !STAGE005_SLOTS[k] || STAGE005_SLOTS[k].isSettled());
}

const STAGE005_ASSETS = {
  managesOwnAssets: true,
  getBackdrop: (tpl) => {
    const key = tpl === "cave2" ? "cave2" : (tpl === "cave3" ? "cave3" : "cave1");
    const real = STAGE005_SLOTS[key]?.get();
    if (real) return real;
    return buildProceduralCaveBackdrop005(key);
  },
  getTiles: () => STAGE005_SLOTS.caveAtlas.get(),
  getCoins: () => STAGE005_SLOTS.coins.get(),
  getTreasureSprites: () => {
    const t1 = STAGE005_SLOTS.treasure1.get();
    const t2 = STAGE005_SLOTS.treasure2.get();
    const t3 = STAGE005_SLOTS.treasure3.get();
    return (t1 || t2 || t3) ? [t1, t2, t3] : null;
  },
  getBatFrames: () => STAGE005_SLOTS.bats.get(),
  getBatDieFrames: () => STAGE005_SLOTS.batsDie.get(),
  getSpiderFrames: () => STAGE005_SLOTS.spider.get(),
  getSpiderWebFrames: () => STAGE005_SLOTS.spiderWeb.get(),
  getSpiderDieFrames: () => STAGE005_SLOTS.spiderDie.get(),
  getPlayerWebTrapFrames: () => STAGE005_SLOTS.playerWebTrap.get(),
  getSpiderWebBullet: () => STAGE005_SLOTS.spiderWebBullet.get(),
  getGargoyleFrames: () => STAGE005_SLOTS.gargoyle.get(),
  getVampireFrames: () => STAGE005_SLOTS.vampireBossFly.get() || STAGE005_SLOTS.vampireBoss.get(),
  getVampireFlyFrames: () => STAGE005_SLOTS.vampireBossFly.get(),
  getVampireIdleFrames: () => STAGE005_SLOTS.vampireBoss.get(),
  getVampireDieFrames: () => STAGE005_SLOTS.vampireBossDie.get()
};

if (typeof window !== "undefined") {
  window.STAGE005_ASSETS = STAGE005_ASSETS;
  if (window.StageLoadGate) {
    window.StageLoadGate.registerCheck((scr) => {
      const sid = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "").padStart(3, "0");
      if (!scr || sid !== "005") return true;
      return areStage005AssetsReady(scr);
    });
  }
}

const stage005Generators = {
  generateStart: (...args) => generateStart005(...args),
  generateFloor: (...args) => generateFloor005(...args),
  generateBoss: (...args) => generateBoss005(...args),
  generateVault: (...args) => generateVault005(...args)
};

const existingRenderer005 =
  globalThis.UBBookRuntimes?.get("005")?.renderer ||
  (typeof window !== "undefined" ? window.STAGE_RENDERERS?.["005"] : null) ||
  null;

(globalThis.UBBookRuntimes ||= new Map()).set("005", {
  id: "005",
  managesOwnAssets: true,
  stageName: "LIMESTONE CAVERN 鐘乳石洞穴",
  bgm: "music/music005.mp3",
  renderer: existingRenderer005,
  onScreenLoad(scr) {
    primeStage005RoomAssets(scr);
    if (scr && (scr.roomType === "START" || (typeof game !== "undefined" && game.transitions === 0)) && Array.isArray(scr.enemies)) {
      scr.enemies = scr.enemies.filter((e) => e && e.kind === "alien");
    }
  },
  generators: stage005Generators,
  physics: {
    isActive: (scr) => typeof isCavernStageActive005 === "function" && isCavernStageActive005(scr),
    stepEnemy: (e, scr, atkMult, playerSawEnemy) =>
      typeof stepEnemy005 === "function" ? stepEnemy005(e, scr, atkMult, playerSawEnemy) : false,
    stepWeather: (scr) => {
      if (typeof stepWeather005 === "function") stepWeather005(scr);
    },
    modifyEnemyDamage: (enemy, dmg, hitX, hitY, isCannonBlast) =>
      typeof modifyEnemyDamage005 === "function" ? modifyEnemyDamage005(enemy, dmg, hitX, hitY, isCannonBlast) : dmg,
    onEnemyDamaged: (enemy) => {
      if (typeof onEnemyDamaged005 === "function") onEnemyDamaged005(enemy);
    }
  },
  sprites() {
    return {};
  }
});

if (globalThis.UBBooks?.registerCartridge) {
  globalThis.UBBooks.registerCartridge("005", {
    mode: "CLASSIC_ACTION",
    generators: stage005Generators
  });
}
