// re-structure-ver/js/assets.js
// Classic script. Load js/stage-paths.js first.
"use strict";

const BGM_MASTER_VOLUME = 0.30;
const SFX_MASTER_GAIN = 3.6;

// -----------------------------------------------------------------------------
// Paths and image loading
// -----------------------------------------------------------------------------

const UBAssetIO = (() => {
  const paths = globalThis.UBStagePaths;
  if (!paths || typeof paths.forBook !== "function") {
    throw new Error("[assets] Load js/stage-paths.js before js/assets.js.");
  }

if (typeof UBBooks === "undefined" || !UBBooks || typeof UBBooks.list !== "function") {
    throw new Error("[assets] Load js/books.js and the book definitions before js/assets.js.");
  }

  // Pair each installed book ID with its existing UBStagePaths resolver.
  // Preserve registry order for the book-selection screen.
  const registeredPaths = new Map();
  for (const definition of UBBooks.list()) {
    const id = String(definition.id).padStart(3, "0");
    registeredPaths.set(id, paths.forBook(id));
  }

  // Ink Ruins is required: it supplies the default stage and JSON layout.
  const book1 = registeredPaths.get("001");
  if (!book1 || !book1.layoutURL) {
    throw new Error("[assets] Default book 001 must be registered with a layout URL.");
  }

  // Snow Peak is procedural. Never use its layoutURL to derive a folder.
  const book2 = registeredPaths.get("002") || null;
  
  const root = new URL("../", paths.traitsURL).href;
  const dir001 = new URL(".", book1.layoutURL).href;

  // Preserve the old public stageManager.stageFolder format for other scripts.
  // Network requests below use resolved URLs, not this string concatenated
  // with an already-resolved asset URL.
  const folder001 = "./" + dir001.slice(root.length, -1);

  const jpgFirst = Object.freeze([".jpg", ".jpeg", ".png"]);
  const pngFirst = Object.freeze([".png", ".jpg", ".jpeg"]);

  function variants(resolveName, stem, extensions) {
    return extensions.map(ext => resolveName(stem + ext));
  }

  function folderURL(folder) {
    const s = String(folder || folder001)
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/(?=Stages\/)/, "");
    return new URL(s.endsWith("/") ? s : s + "/", root).href;
  }

  // Try each candidate once, in order. An absolute resolver URL passes through
  // unchanged. A sheet processor can reject an unusable image by returning false.
  function start(img, sources, accept, exhausted) {
    const list = Array.isArray(sources) ? sources : [sources];
    const urls = [...new Set(
      list.filter(s => typeof s === "string" && s.length > 0)
        .map(s => new URL(s, root).href)
    )];

    let index = 0;
    let lastError = null;

    function next() {
      if (index < urls.length) {
        img.src = urls[index++];
        return;
      }
      exhausted();
      if (urls.length) {
        console.warn("[assets] No usable image:", urls, lastError || "");
      }
    }

    img.onerror = next;
    img.onload = () => {
      try {
        if (accept(img) !== false) return;
      } catch (error) {
        lastError = error;
      }
      next();
    };

    next();
  }

  function image(sources) {
    const img = new Image();
    img.loaded = false;
    start(
      img, sources,
      () => { img.loaded = true; },
      () => { img.loaded = false; }
    );
    return img;
  }

  // Preserve the original entry shapes:
  //   { img, canvas, loaded }, { img, frames, loaded }, { img, items, loaded }.
  function processed(sources, field, initialValue, prepare, extras) {
    const entry = {
      img: new Image(),
      [field]: initialValue,
      loaded: false,
      ...extras
    };

    start(entry.img, sources, img => {
      const result = prepare(img);
      if (result == null) return false;
      entry[field] = result;
      entry.loaded = true;
      return true;
    }, () => { entry.loaded = false; });

    return entry;
  }

  function lazyImages(urls) {
    const group = {};
    for (const [key, url] of Object.entries(urls)) {
      let cached;
      Object.defineProperty(group, key, {
        enumerable: true,
        get() {
          if (!cached) cached = image(url);
          return cached;
        }
      });
    }
    return Object.freeze(group);
  }

  // A JSON screen may use "bg001", "bg001.png", "bg/bg001.png",
  // "Stages/001/bg/bg001.png", or an already-resolved background URL.
  // Never pass a folder or a whole URL to book.bg(), which takes a filename.
  function roomBackgroundReader(book, templates) {
    const bgDir = new URL(".", book.bg("bg001.jpg")).href;
    const cache = new Map();
    const hasTemplate = key =>
      Object.prototype.hasOwnProperty.call(templates, key);

    function read(value, requireScopedPath = false) {
      if (typeof value !== "string" || !value.trim()) return null;

      let s = value.trim().replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
      let scoped = false;

      if (s.startsWith("bg/")) {
        s = s.slice(3);
        scoped = true;
      } else if (s.includes("/") || /^[a-z][a-z\d+.-]*:/i.test(s)) {
        let url;
        try {
          url = new URL(s.replace(/^\/(?=Stages\/)/, ""), root);
        } catch {
          return null;
        }
        if (!url.href.startsWith(bgDir)) return null;
        s = url.href.slice(bgDir.length);
        scoped = true;
      }

      if (requireScopedPath && !scoped) return null;

      const parts = /^([^/?#]+)([?#].*)?$/.exec(s);
      if (!parts) return null;

      let name = parts[1];
      try { name = decodeURIComponent(name); } catch { /* literal % */ }
      if (/[\\/]/.test(name)) return null;

      if (hasTemplate(name)) return templates[name];
      if (!/\.(?:jpe?g|png|webp|avif|gif|bmp|svg)$/i.test(name)) return null;

      const src = book.bg(name) + (parts[2] || "");
      const stem = name.slice(0, name.lastIndexOf("."));
      const template = hasTemplate(stem) ? templates[stem] : null;

      if (template && template.loaded && template.src === src) return template;
      if (!cache.has(src)) cache.set(src, image(src));
      return cache.get(src);
    }

    return scr =>
      read(scr.image) ||
      read(scr.file, true) ||
      read(scr.bgTemplate) ||
      read(scr.file);
  }

  return {
    char: paths.char, book1, book2, root, dir001, folder001,
    registeredBookPaths: () => registeredPaths.entries(),
    jpgFirst, pngFirst, variants, folderURL,
    image, processed, lazyImages, roomBackgroundReader
  };
})();

// -----------------------------------------------------------------------------
// Shared pixel operations
// -----------------------------------------------------------------------------

const UBAssetPixels = (() => {
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function source(img, x = 0, y = 0, w = img.naturalWidth, h = img.naturalHeight) {
    const c = canvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    return { c, ctx, w, h };
  }

  function copy(src, x, y, w, h, outputH = h, destY = 0) {
    const c = canvas(w, outputH);
    c.getContext("2d").drawImage(src, x, y, w, h, 0, destY, w, h);
    return c;
  }

  function white(d, p, threshold) {
    return d[p] > threshold && d[p + 1] > threshold && d[p + 2] > threshold;
  }

  function cornerKey(d, distance, whiteAt) {
    const r = d[0], g = d[1], b = d[2];
    const limit = distance * distance;
    return p => {
      const dr = d[p] - r, dg = d[p + 1] - g, db = d[p + 2] - b;
      return dr * dr + dg * dg + db * db < limit || white(d, p, whiteAt);
    };
  }

  // Four-connected fill. The snow-path loader deliberately seeds only the
  // top and bottom edges; all other callers also seed the sides.
  function flood(d, w, h, isBackground, seedSides = true) {
    const count = w * h;
    const seen = new Uint8Array(count);
    const queue = new Int32Array(count);
    let head = 0, tail = 0;

    function add(i) {
      if (seen[i]) return;
      const p = i * 4;
      if (d[p + 3] !== 0 && !isBackground(p)) return;
      seen[i] = 1;
      queue[tail++] = i;
    }

    for (let x = 0; x < w; x++) {
      add(x);
      add((h - 1) * w + x);
    }
    if (seedSides) {
      for (let y = 1; y < h - 1; y++) {
        add(y * w);
        add(y * w + w - 1);
      }
    }

    while (head < tail) {
      const i = queue[head++];
      d[i * 4 + 3] = 0;
      const x = i % w;
      if (x > 0) add(i - 1);
      if (x + 1 < w) add(i + 1);
      if (i >= w) add(i - w);
      if (i + w < count) add(i + w);
    }
    return seen;
  }

  function bounds(d, w, h, alpha = 0, left = 0, right = w - 1) {
    let l = right + 1, r = left - 1, t = h, b = -1;
    for (let y = 0; y < h; y++) {
      for (let x = left, p = (y * w + left) * 4 + 3;
           x <= right; x++, p += 4) {
        if (d[p] <= alpha) continue;
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
    }
    return b < t ? null : { l, r, t, b };
  }

  function trimmed(s, d, verticalOnly = false) {
    const box = bounds(d, s.w, s.h);
    if (!box || box.b <= box.t) return s.c;

    if (verticalOnly) {
      return copy(s.c, 0, box.t, s.w, box.b - box.t + 1);
    }
    if (box.r <= box.l) return s.c;
    return copy(s.c, box.l, box.t, box.r - box.l + 1, box.b - box.t + 1);
  }

  function floodSprite(sources, makeKey, verticalOnly = false, extras) {
    return UBAssetIO.processed(sources, "canvas", null, img => {
      const s = source(img);
      try {
        const data = s.ctx.getImageData(0, 0, s.w, s.h);
        flood(data.data, s.w, s.h, makeKey(data.data), !verticalOnly);
        s.ctx.putImageData(data, 0, 0);
        return trimmed(s, data.data, verticalOnly);
      } catch {
        return s.c;
      }
    }, extras);
  }

  function columnRuns(d, w, h, alpha) {
    const runs = [];
    let start = -1;

    for (let x = 0; x <= w; x++) {
      let hasInk = false;
      if (x < w) {
        for (let y = 0, p = x * 4 + 3; y < h; y++, p += w * 4) {
          if (d[p] > alpha) { hasInk = true; break; }
        }
      }
      if (hasInk && start < 0) start = x;
      if (!hasInk && start >= 0) {
        runs.push([start, x - 1]);
        start = -1;
      }
    }
    return runs;
  }

  function equalRanges(w, count) {
    const step = Math.floor(w / count);
    return Array.from({ length: count }, (_, i) => [
      i * step,
      i === count - 1 ? w - 1 : (i + 1) * step - 1
    ]);
  }

  // Bowman and wolf sheets share the same eight-connected component search.
  // Keep their different thresholds, minimum blob sizes, and row tolerances.
  function mobSheet(sources, wolf, hasRoar = false) {
    return UBAssetIO.processed(sources, "frames", null, img => {
      const s = source(img);
      const { w, h, ctx } = s;
      const d = ctx.getImageData(0, 0, w, h).data;
      const hard = wolf ? 228 : 238;
      const soft = wolf ? 210 : 220;
      const minW = wolf
        ? Math.max(28, Math.floor(w * 0.04))
        : Math.max(24, Math.floor(w * 0.025));
      const minH = wolf
        ? Math.max(24, Math.floor(h * 0.04))
        : Math.max(8, Math.floor(h * 0.012));
      const rowTol = h * (wolf ? 0.16 : 0.14);

      const ink = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      const blobs = [];

      for (let i = 0, p = 0; i < ink.length; i++, p += 4) {
        ink[i] = d[p + 3] >= 32 && !white(d, p, hard) ? 1 : 0;
      }

      for (let start = 0; start < ink.length; start++) {
        if (!ink[start]) continue;
        ink[start] = 0;
        let head = 0, tail = 1;
        queue[0] = start;

        let l = w, r = -1, t = h, b = -1;
        while (head < tail) {
          const i = queue[head++];
          const x = i % w, y = (i - x) / w;
          if (x < l) l = x;
          if (x > r) r = x;
          if (y < t) t = y;
          if (y > b) b = y;

          const left = Math.max(0, x - 1), right = Math.min(w - 1, x + 1);
          const top = Math.max(0, y - 1), bottom = Math.min(h - 1, y + 1);
          for (let ny = top; ny <= bottom; ny++) {
            for (let nx = left; nx <= right; nx++) {
              const n = ny * w + nx;
              if (!ink[n]) continue;
              ink[n] = 0;
              queue[tail++] = n;
            }
          }
        }

        const bw = r - l + 1, bh = b - t + 1;
        if (bw >= minW && bh >= minH) {
          blobs.push({ x: l, y: t, w: bw, h: bh, cy: (t + b) * 0.5 });
        }
      }

      blobs.sort((a, b) => a.cy - b.cy);
      const rows = [];
      for (const blob of blobs) {
        const row = rows[rows.length - 1];
        if (row && Math.abs(blob.cy - row.sum / row.items.length) <= rowTol) {
          row.sum += blob.cy;
          row.items.push(blob);
        } else {
          rows.push({ sum: blob.cy, items: [blob] });
        }
      }
      for (const row of rows) row.items.sort((a, b) => a.x - b.x);

      function slice(blob) {
        if (!blob) return null;
        const sub = ctx.getImageData(blob.x, blob.y, blob.w, blob.h);
        const a = sub.data;
        for (let p = 0; p < a.length; p += 4) {
          if (white(a, p, hard)) {
            a[p + 3] = 0;
          } else if (white(a, p, soft)) {
            const lum = (a[p] + a[p + 1] + a[p + 2]) / 3;
            a[p + 3] = Math.round(((hard - lum) / 18) * 255);
          }
        }
        const c = canvas(blob.w, blob.h);
        c.getContext("2d").putImageData(sub, 0, 0);
        return c;
      }

      const a = rows[0]?.items || [];
      const b = rows[1]?.items || [];
      const c = rows[2]?.items || [];

      if (wolf) {
        if (a.length < 1 || b.length < 2 || c.length < 2) return null;
        return {
          idle: slice(a[0]),
          roar: hasRoar ? slice(a[1] || a[0]) : null,
          walk1: slice(b[0]), walk2: slice(b[1]),
          jump1: slice(c[0]), jump2: slice(c[1])
        };
      }

      if (a.length < 1 || b.length < 4 || c.length < 1) return null;
      return {
        idle: slice(a[0]),
        draw1: slice(b[0]), draw2: slice(b[1]),
        aim: slice(b[2]), fire: slice(b[3]), arrow: slice(b[4]),
        stun: slice(c[0])
      };
    });
  }

  return {
    source, copy, white, cornerKey, flood, bounds, trimmed,
    floodSprite, columnRuns, equalRanges, mobSheet
  };
})();

// -----------------------------------------------------------------------------
// Public sprite loaders — names and return types retained
// -----------------------------------------------------------------------------

function loadKeyedSprite(src, keyBg = true, eraseOriginalGun = false) {
  const P = UBAssetPixels;
  return UBAssetIO.processed(src, "canvas", null, img => {
    const { c, ctx, w, h } = P.source(img);
    const gunBox = [
      Math.floor(w * 0.65), Math.floor(h * 0.36),
      Math.ceil(w * 0.35), Math.ceil(h * 0.20)
    ];

    if (eraseOriginalGun) ctx.clearRect(...gunBox);
    if (!keyBg) return c;

    try {
      const data = ctx.getImageData(0, 0, w, h);
      const d = data.data;
      const br = d[0], bg = d[1], bb = d[2];
      const seen = P.flood(d, w, h, P.cornerKey(d, 32, 232));

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x, p = i * 4;
          if (seen[i] || d[p + 3] === 0) continue;
          if (!(seen[i - 1] || seen[i + 1] || seen[i - w] || seen[i + w])) {
            continue;
          }
          const dist = Math.hypot(d[p] - br, d[p + 1] - bg, d[p + 2] - bb);
          if (dist < 56) d[p + 3] = Math.round(((dist - 24) / 32) * 255);
        }
      }
      ctx.putImageData(data, 0, 0);
    } catch {
      if (eraseOriginalGun) {
        ctx.fillStyle = "#f5f1e6";
        ctx.fillRect(...gunBox);
      }
    }

    // Do not trim hunter layers: body-zone overlays use full-image coordinates.
    return c;
  });
}

function loadSpriteFloodFill(primarySrc, fallbackSrc) {
  const P = UBAssetPixels;
  return P.floodSprite([primarySrc, fallbackSrc], d => P.cornerKey(d, 28, 235));
}

function loadBookCoverSprite(sources, fallbackTheme = "pink") {
  const P = UBAssetPixels;
  return P.floodSprite(
    sources,
    d => p => P.white(d, p, 236) && Math.abs(d[p] - d[p + 2]) < 18,
    false,
    { fallbackTheme }
  );
}

function loadSnowPathSprite(sources) {
  const P = UBAssetPixels;
  return P.floodSprite(sources, d => p => P.white(d, p, 236), true);
}

function loadSnowPath2Sprite(sources) {
  const P = UBAssetPixels;
  return UBAssetIO.processed(sources, "canvas", null, img => {
    const sx = Math.floor(img.naturalWidth * 0.51);
    const sw = img.naturalWidth - sx;
    const sh = Math.floor(img.naturalHeight * 0.49);
    if (sw <= 16 || sh <= 16) return null;

    const s = P.source(img, sx, 0, sw, sh);
    try {
      const data = s.ctx.getImageData(0, 0, sw, sh);
      const d = data.data;
      for (let p = 0; p < d.length; p += 4) {
        if (P.white(d, p, 240)) d[p + 3] = 0;
      }
      s.ctx.putImageData(data, 0, 0);
      return P.trimmed(s, d);
    } catch {
      return s.c;
    }
  });
}

function loadBowmanSpriteSheet(sources) {
  return UBAssetPixels.mobSheet(sources, false);
}

function loadWolfSpriteSheet(sources, hasRoar = false) {
  return UBAssetPixels.mobSheet(sources, true, hasRoar);
}

function loadYetiHandSpriteSheet(sources) {
  const P = UBAssetPixels;
  return UBAssetIO.processed(sources, "frames", null, img => {
    const { c, ctx, w, h } = P.source(img);
    if (w < 5) return null;

    const data = ctx.getImageData(0, 0, w, h);
    const d = data.data;

    for (let p = 0; p < d.length; p += 4) {
      if (d[p + 3] === 0) continue;
      const dist = Math.hypot(255 - d[p], 255 - d[p + 1], 255 - d[p + 2]);
      if (dist < 10) d[p + 3] = 0;
      else if (dist < 38) d[p + 3] = Math.round(((dist - 10) / 28) * 255);
    }
    ctx.putImageData(data, 0, 0);

    const mergeGap = Math.max(8, Math.floor(w * 0.015));
    const minWidth = Math.max(20, Math.floor(w * 0.04));
    const merged = [];

    for (const [l, r] of P.columnRuns(d, w, h, 18)) {
      const prev = merged[merged.length - 1];
      if (prev && l - prev[1] <= mergeGap) prev[1] = r;
      else merged.push([l, r]);
    }

    const valid = merged.filter(([l, r]) => r - l + 1 >= minWidth);
    const ranges = valid.length === 5
      ? valid.map(([l, r]) => [Math.max(0, l - 2), Math.min(w - 1, r + 2)])
      : P.equalRanges(w, 5);

    // Darken only frame 1's ice crack.
    const [firstL, firstR] = ranges[0];
    const first = ctx.getImageData(firstL, 0, firstR - firstL + 1, h);
    const fd = first.data;

    for (let p = 0; p < fd.length; p += 4) {
      if (!fd[p + 3]) continue;
      fd[p]     = Math.max(28, Math.round(fd[p] * 0.56));
      fd[p + 1] = Math.max(38, Math.round(fd[p + 1] * 0.62));
      fd[p + 2] = Math.max(54, Math.round(fd[p + 2] * 0.72));
      fd[p + 3] = Math.min(255, Math.round(fd[p + 3] * 1.85));
    }
    ctx.putImageData(first, firstL, 0);

    const updated = ctx.getImageData(0, 0, w, h).data;
    const meta = ranges.map(([l, r]) => {
      const box = P.bounds(updated, w, h, 20, l, r);
      const top = box ? box.t : 0;
      const bottom = box ? box.b : h - 1;
      const searchStart = Math.floor(top + (bottom - top) * 0.45);
      let horizon = Math.round((top + bottom) * 0.5);
      let widest = -1;

      for (let y = searchStart; y <= bottom; y++) {
        let rowL = r + 1, rowR = l - 1;
        for (let x = l; x <= r; x++) {
          if (updated[(y * w + x) * 4 + 3] > 28) {
            if (x < rowL) rowL = x;
            if (x > rowR) rowR = x;
          }
        }
        const span = rowR - rowL;
        if (span > widest) {
          widest = span;
          horizon = y;
        }
      }

      return {
        l, r, top, bottom,
        above: Math.max(1, horizon - top),
        below: Math.max(1, bottom - horizon)
      };
    });

    const above = Math.max(12, ...meta.map(m => m.above));
    const below = Math.max(6, ...meta.map(m => m.below));
    const unifiedH = above + below + 1;

    const frames = meta.map(m => P.copy(
      c, m.l, m.top, m.r - m.l + 1, m.bottom - m.top + 1,
      unifiedH, above - m.above
    ));

    return {
      idle: frames[0], emerge1: frames[1], emerge2: frames[2],
      reach: frames[3], strike: frames[4]
    };
  });
}

function loadTreasureSheetSprite(sources) {
  const P = UBAssetPixels;
  return UBAssetIO.processed(sources, "items", [], img => {
    const { c, ctx, w, h } = P.source(img);
    if (w < 3) return null;

    try {
      const data = ctx.getImageData(0, 0, w, h);
      const d = data.data;
      P.flood(d, w, h, P.cornerKey(d, 24, 236));
      ctx.putImageData(data, 0, 0);

      const runs = P.columnRuns(d, w, h, 24)
        .filter(([l, r]) => r - l + 1 >= 16);
      const ranges = runs.length === 3 ? runs : P.equalRanges(w, 3);
      const items = [];

      for (const [l, r] of ranges) {
        const box = P.bounds(d, w, h, 16, l, r);
        if (box && box.r > box.l && box.b > box.t) {
          items.push(P.copy(
            c, box.l, box.t, box.r - box.l + 1, box.b - box.t + 1
          ));
        }
      }
      if (items.length) return items;
    } catch {
      // Retain the original raw three-column fallback.
    }

    const third = Math.floor(w / 3);
    return [0, 1, 2].map(i => P.copy(img, i * third, 0, third, h));
  });
}

function loadOptionalImage(src) {
  return UBAssetIO.image(src);
}

function loadGroundEnemySprite(sources, fallbackOrRatio = 0.785, maybeRatio = 0.785) {
  const P = UBAssetPixels;
  const list = Array.isArray(sources) ? sources : [sources, fallbackOrRatio];
  const ratio = typeof fallbackOrRatio === "number" ? fallbackOrRatio : maybeRatio;

  return UBAssetIO.processed(list, "canvas", null, img => {
    const { c, ctx, w, h } = P.source(img);
    const cut = Math.max(0, Math.min(h, Math.floor(h * ratio)));
    if (cut < h) ctx.clearRect(0, cut, w, h - cut);
    if (cut === 0) return c;

    try {
      const data = ctx.getImageData(0, 0, w, cut);
      const d = data.data;
      const br = d[0], bg = d[1], bb = d[2];
      let l = w, r = -1, t = cut, b = -1;

      for (let y = 0; y < cut; y++) {
        for (let x = 0; x < w; x++) {
          const p = (y * w + x) * 4;
          if (d[p + 3] === 0) continue;

          const dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb;
          const dist2 = dr * dr + dg * dg + db * db;
          if (dist2 < 28 * 28 || P.white(d, p, 232)) {
            d[p + 3] = 0;
          } else {
            if (dist2 < 46 * 46) {
              d[p + 3] = Math.round(((Math.sqrt(dist2) - 28) / 18) * 255);
            }
            if (x < l) l = x;
            if (x > r) r = x;
            if (y < t) t = y;
            if (y > b) b = y;
          }
        }
      }

      ctx.putImageData(data, 0, 0);
      if (r > l && b > t) return P.copy(c, l, t, r - l + 1, b - t + 1);
    } catch {
      // The floor-cut canvas is still drawable if pixel readback is unavailable.
    }
    return c;
  });
}

function loadImageWithExtFallback(
  basePathNoExt,
  exts = UBAssetIO.jpgFirst,
  resolveName = name => name
) {
  return UBAssetIO.image(UBAssetIO.variants(resolveName, basePathNoExt, exts));
}

// -----------------------------------------------------------------------------
// Asset registration — physical folder and exact filenames are decided here
// -----------------------------------------------------------------------------

const CHAR_LAYERS = {
  base:       loadKeyedSprite(UBAssetIO.char("normal_char.jpg"), true, true),
  blind:      loadKeyedSprite(UBAssetIO.char("blind.jpeg"), true, true),
  deaf:       loadKeyedSprite(UBAssetIO.char("deaf.jpeg"), true, true),
  prosthesis: loadKeyedSprite(UBAssetIO.char("prosthesis.jpeg"), true, true),
  tremor:     loadKeyedSprite(UBAssetIO.char("tremor.jpeg"), true, true),
  asthma:     loadKeyedSprite(UBAssetIO.char("asthma.jpeg"), true, true)
};

const TRAIT_BODY_ZONES = {
  blind:      [0.505, 0.14, 0.125, 0.09],
  deaf:       [0.380, 0.14, 0.125, 0.13],
  asthma:     [0.240, 0.34, 0.400, 0.32],
  tremor:     [0.160, 0.36, 0.460, 0.34],
  prosthesis: [0.160, 0.64, 0.720, 0.36]
};

const EXTRA_SPRITES = (() => {
  const { char, book1, variants, pngFirst } = UBAssetIO;
  const charSet = stem => variants(char, stem, pngFirst);

  return {
    giant:       loadGroundEnemySprite([char("giant.jpeg"), char("giant.png")], 0.785),
    giantAxe:    loadOptionalImage(char("giant_axe.png")),
    blade:       loadGroundEnemySprite([char("blade.jpeg"), char("blade_enemy.png")], 0.785),
    knifer:      loadGroundEnemySprite(charSet("knifer"), 1.0),
    bowman:      loadBowmanSpriteSheet(charSet("bowman")),
    wolf:        loadWolfSpriteSheet(charSet("wolf"), false),
    alpha_wolf:  loadWolfSpriteSheet(charSet("alpha_wolf"), true),
    yeti_hand:   loadYetiHandSpriteSheet(charSet("yeti_hand")),
    alien:       loadGroundEnemySprite([char("alien.png"), char("alien.jpeg")], 0.90),
    hat:         loadGroundEnemySprite([char("hat.png"), char("hat.jpeg")], 1.0),
    cannonball:  loadSpriteFloodFill(char("cannonball.png"), char("cannonball.jpeg")),
    chicken:     loadOptionalImage(char("chicken.png")),
    bone:        loadOptionalImage(char("bone.png")),
    crown:       loadOptionalImage(char("crown.png")),
    treasure:    loadOptionalImage(char("treasure.png")),

    // Distinct from the single shared char/treasure.png icon.
    treasureSheet: loadTreasureSheetSprite([
      book1.asset("treasure.jpeg"),
      book1.asset("treasure.jpg"),
      book1.asset("treasure.png")
    ])
  };
})();

const STAGE_001_BG_TEMPLATES = (() => {
  const bg = UBAssetIO.book1.bg;
  const exts = UBAssetIO.jpgFirst;
  return {
    bg001: loadImageWithExtFallback("bg001", exts, bg),
    bg002: loadImageWithExtFallback("bg002", exts, bg),
    bg003: loadImageWithExtFallback("bg003", exts, bg)
  };
})();

const STAGE_002_BG_TEMPLATES = (() => {
  const { book2, jpgFirst } = UBAssetIO;
  const templates = {};

  for (const stem of ["bg001", "bg002", "bg003", "bg004"]) {
    templates[stem] = book2
      ? loadImageWithExtFallback(stem, jpgFirst, book2.bg)
      : UBAssetIO.image([]);
  }

  return templates;
})();

// Terrain strips are directly inside Stages/002/, NOT Stages/002/bg/.
// Keep the two different processors: path2 is cropped; path is a full strip.
const STAGE_002_PATH2_SPRITE = loadSnowPath2Sprite(
  UBAssetIO.book2
    ? UBAssetIO.variants(UBAssetIO.book2.asset, "path2", UBAssetIO.pngFirst)
    : []
);

const STAGE_002_PATH_SPRITE = loadSnowPathSprite(
  UBAssetIO.book2
    ? UBAssetIO.variants(UBAssetIO.book2.asset, "path", UBAssetIO.pngFirst)
    : []
);

// Keep the existing STAGE_BOOKS array contract for menu/render code.
// The registry supplies membership and order. These entries supply only
// the display fields confirmed in this file.
const STAGE_BOOKS = (() => {
  const presentation = new Map([
    ["001", {
      bookNo: "BOOK 01",
      titleEn: "INK RUINS",
      titleZh: "墨跡遺跡",
      titleJp: "インク遺跡",
      subtitle: "FLAT STONE & LADDERS • NORMAL GRIP",
      themeColor: "#f472b6",
      accentColor: "#1e293b",
      coverTheme: "pink"
    }],
    ["002", {
      bookNo: "BOOK 02",
      titleEn: "SNOW PEAK",
      titleZh: "雪山攀登",
      titleJp: "雪山クライム",
      subtitle: "SLOPES • SLIPPERY SNOW • BOTTOMLESS CHASMS",
      themeColor: "#b48a60",
      accentColor: "#991b1b",
      coverTheme: "brown"
    }]
  ]);

  const cards = [];

  for (const [id, bookPaths] of UBAssetIO.registeredBookPaths()) {
    const spec = presentation.get(id);

    // Match this batch's two supported books. Do not offer an unknown
    // book that the current stage dispatcher would send to Ink Ruins.
    if (!spec) continue;

    const { coverTheme, ...labels } = spec;
    const card = {
      id,
      ...labels,
      cover: loadBookCoverSprite(
        UBAssetIO.variants(bookPaths.asset, "book", UBAssetIO.jpgFirst),
        coverTheme
      )
    };

    // Preserve raw Image objects, created only on first access.
    // For 002 the URLs still point to char/yeti001.jpeg through yeti003.jpeg.
    if (bookPaths.yetiSheets) {
      card.yetiSheets = UBAssetIO.lazyImages(bookPaths.yetiSheets);
    }

    cards.push(card);
  }

  return cards;
})();

// -----------------------------------------------------------------------------
// Book 002 snowfall
// -----------------------------------------------------------------------------

const SNOW_SYSTEM = {
  layer1: [],
  layer2: [],
  initialized: false,

  init(worldW = 984, worldH = 621) {
    this.layer1.length = 0;
    this.layer2.length = 0;

    for (let i = 0; i < 52; i++) {
      this.layer1.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        r: 1.5 + Math.random() * 1.4,
        vy: 30 + Math.random() * 26,
        vx: -10 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.55 + Math.random() * 0.35
      });
    }
    for (let i = 0; i < 16; i++) {
      this.layer2.push({
        x: Math.random() * worldW,
        y: Math.random() * worldH,
        r: 2.8 + Math.random() * 1.6,
        vy: 72 + Math.random() * 40,
        vx: -18 + Math.random() * 36,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.25
      });
    }
    this.initialized = true;
  },

  step(dt, worldW = 984, worldH = 621, windOffset = 0) {
    if (!this.initialized) this.init(worldW, worldH);

    const updatePool = (pool, swayAmp) => {
      for (const f of pool) {
        f.phase += dt * 2.1;
        f.x += (f.vx + windOffset + Math.sin(f.phase) * swayAmp) * dt;
        f.y += f.vy * dt;

        if (f.y > worldH + 8) {
          f.y = -8;
          f.x = Math.random() * worldW;
        }
        if (f.x < -12) f.x += worldW + 24;
        else if (f.x > worldW + 12) f.x -= worldW + 24;
      }
    };

    updatePool(this.layer1, 12);
    updatePool(this.layer2, 22);
  }
};

// -----------------------------------------------------------------------------
// Book 001 setup
// -----------------------------------------------------------------------------

function getFloorYAtX(scr, sampleX, fallbackY) {
  let bestY = null;
  if (Array.isArray(scr.slopes)) {
    for (const sl of scr.slopes) {
      if (sampleX >= sl.x1 && sampleX <= sl.x2 && sl.x2 > sl.x1) {
        const t = (sampleX - sl.x1) / (sl.x2 - sl.x1);
        const y = sl.y1 + t * (sl.y2 - sl.y1);
        if (bestY === null || y < bestY) bestY = y;
      }
    }
  }
  if (bestY !== null) return Math.round(bestY);

  if (Array.isArray(scr.solids)) {
    const floor = scr.solids.find(s =>
      s.w > 80 && s.y > 120 && sampleX >= s.x && sampleX <= s.x + s.w
    );
    if (floor) return floor.y;
  }
  return fallbackY;
}

function ensureStartScreenAlien(scr) {
  if (!scr) return;
  if (!scr.bgTemplate) scr.bgTemplate = "bg001";
  scr.enemies = (scr.enemies || []).filter(e => e.kind !== "blade" && e.kind !== "alien");
  scr.pickups = (scr.pickups || []).filter(p => p.type !== "hat");

  const alienX = 560;
  const fallbackY = typeof H === "number" ? H - 34 : 587;
  const floorY = getFloorYAtX(scr, alienX + 22, fallbackY);

  scr.enemies.push({
    kind: "alien",
    name: "頂帽大炮",
    x: alienX,
    y: floorY - 76,
    w: 44,
    h: 76,
    hp: 60,
    maxHp: 60,
    facing: -1,
    hasFiredCannon: false,
    cannonWindingUp: false,
    cannonWindupTimer: 0,
    alive: true
  });
  scr._alienSpawned = true;
}

function resolveStageBgmPath(stageFolder, bgmField) {
  const clean = String(bgmField || "").trim()
    .replace(/\\/g, "/")
    .replace(/^(?:\.\/)+/, "") || "music/music001.mp3";

  // Project-relative legacy forms: Stages/001/... or BGM/...
  if (/^\/?(?:Stages|BGM)\//.test(clean)) {
    return new URL(clean.replace(/^\//, ""), UBAssetIO.root).href;
  }

  // Already-resolved or origin-relative URL: do not prepend a stage folder.
  if (/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(clean)) {
    return new URL(clean, UBAssetIO.root).href;
  }

  // "music/foo.mp3" stays stage-relative; "foo.mp3" means stage music/.
  const relative = clean.includes("/") ? clean : "music/" + clean;
  return new URL(relative, UBAssetIO.folderURL(stageFolder)).href;
}

function createStage001BgmAudio(
  src = resolveStageBgmPath(UBAssetIO.folder001, "music/music001.mp3")
) {
  const audio = new Audio(new URL(src, UBAssetIO.root).href);
  audio.loop = true;
  audio.volume = BGM_MASTER_VOLUME;
  return audio;
}

function createTitleBgmAudio() {
  const audio = new Audio(new URL("BGM/char_select.mp3", UBAssetIO.root).href);
  audio.loop = true;
  audio.volume = BGM_MASTER_VOLUME;
  return audio;
}

if (typeof STAGE_001_DEFAULT !== "undefined" && STAGE_001_DEFAULT) {
  STAGE_001_DEFAULT.stageName = "RUIN CAVE";
  STAGE_001_DEFAULT.bgm = "music/music001.mp3";
  if (Array.isArray(STAGE_001_DEFAULT.screens)) {
    ensureStartScreenAlien(STAGE_001_DEFAULT.screens[0]);
  }
}

let ubStage001LoadSerial = 0;

async function initStage001() {
  if (typeof stageManager === "undefined" || !stageManager) return;

  const manager = stageManager;
  const serial = ++ubStage001LoadSerial;
  const defaults = typeof STAGE_001_DEFAULT !== "undefined" ? STAGE_001_DEFAULT : null;
  const wasAnotherBook = manager.stageFolder &&
    UBAssetIO.folderURL(manager.stageFolder) !== UBAssetIO.dir001;

  manager.stageFolder = UBAssetIO.folder001;
  if (wasAnotherBook || !manager.data) manager.data = defaults;
  const initialData = manager.data;

  if (initialData) {
    if (!initialData.stageName) initialData.stageName = "RUIN CAVE";
    if (!initialData.bgm) initialData.bgm = "music/music001.mp3";
    if (Array.isArray(initialData.screens)) {
      ensureStartScreenAlien(initialData.screens[0]);
    }
  }

  if (!manager.bgmAudio || wasAnotherBook) {
    if (manager.bgmAudio) manager.bgmAudio.pause();
    manager.bgmAudio = createStage001BgmAudio(
      resolveStageBgmPath(manager.stageFolder, initialData?.bgm)
    );
  }

  let parsed = null;
  try {
    // This file fetches Book 001's layout only. Book 002 is JS-generated.
    const res = await fetch(UBAssetIO.book1.layoutURL, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    if (json && Array.isArray(json.screens) && json.screens.length) {
      parsed = json;
    }
  } catch (error) {
    console.warn("[assets] Book 001 layout unavailable; using current/default data.", error);
  }

  // A late Book 001 response must not replace a subsequently selected book.
  if (
    serial !== ubStage001LoadSerial ||
    manager !== stageManager ||
    manager.data !== initialData ||
    !manager.stageFolder ||
    UBAssetIO.folderURL(manager.stageFolder) !== UBAssetIO.dir001
  ) return;

  if (parsed) {
    manager.data = {
      ...defaults,
      ...parsed,
      stageName: parsed.stageName || parsed.title || "RUIN CAVE",
      bgm: parsed.bgm || "music/music001.mp3"
    };
  }

  const data = manager.data;
  if (!data) return;

  const screens = Array.isArray(data.screens) ? data.screens : [];
  if (screens.length) ensureStartScreenAlien(screens[0]);

  if (
    typeof game !== "undefined" && game && game.activeScreen &&
    game.roomType === "START" && game.transitions === 0 &&
    typeof hero !== "undefined" && hero && !hero.hasMissileHat
  ) {
    ensureStartScreenAlien(game.activeScreen);
  }

  const readBackground = UBAssetIO.roomBackgroundReader(
    UBAssetIO.book1, STAGE_001_BG_TEMPLATES
  );
  manager.bgImages = {};
  screens.forEach((scr, idx) => {
    if (!scr) return;
    const image = readBackground(scr);
    if (image) manager.bgImages[scr.id || scr.file || String(idx)] = image;
  });

  const bgmURL = resolveStageBgmPath(manager.stageFolder, data.bgm);
  if (!manager.bgmAudio || manager.bgmAudio.src !== bgmURL) {
    if (manager.bgmAudio) manager.bgmAudio.pause();
    manager.bgmAudio = createStage001BgmAudio(bgmURL);
  }
  SFX.syncBgm();
}

// -----------------------------------------------------------------------------
// Audio — original volumes, state rules, pitches, and timing
// -----------------------------------------------------------------------------

const SFX = {
  ctx: null,
  muted: false,
  selectBgm: createTitleBgmAudio(),

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.syncBgm();
  },

  syncBgm() {
    const stageBgm = typeof stageManager !== "undefined" && stageManager
      ? stageManager.bgmAudio : null;
    const titleBgm = this.selectBgm;
    const state = typeof game !== "undefined" && game ? game.state : "SELECT";

    if (this.muted) {
      if (titleBgm && !titleBgm.paused) titleBgm.pause();
      if (stageBgm && !stageBgm.paused) stageBgm.pause();
      return;
    }

    if (state === "SELECT" || state === "BOOK_SELECT") {
      if (stageBgm && !stageBgm.paused) {
        stageBgm.pause();
        stageBgm.currentTime = 0;
      }
      if (titleBgm) {
        titleBgm.volume = BGM_MASTER_VOLUME;
        if (titleBgm.paused) titleBgm.play().catch(() => {});
      }
    } else if (state === "PLAY" || state === "VICTORY_WALK") {
      if (titleBgm && !titleBgm.paused) {
        titleBgm.pause();
        titleBgm.currentTime = 0;
      }
      if (stageBgm) {
        const scale = typeof hero !== "undefined" && hero
          ? (hero.stats?.bgmVolumeScale ?? 1.0) : 1.0;
        stageBgm.volume = Math.max(0, Math.min(1, BGM_MASTER_VOLUME * scale));
        if (stageBgm.paused) stageBgm.play().catch(() => {});
      }
    } else {
      if (titleBgm && !titleBgm.paused) titleBgm.pause();
      if (stageBgm && !stageBgm.paused) stageBgm.pause();
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    this.syncBgm();
  },

  beep(freq, dur, type = "square", gainVal = 0.08, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const deaf = typeof hero !== "undefined" && !!hero?.traits?.deaf;
    const mult = deaf ? (hero.stats?.sfxGainMultiplier ?? 0.30) : 1.0;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq * (deaf ? 0.68 : 1), t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(Math.min(1.8, gainVal * mult * SFX_MASTER_GAIN), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  },

  playWolfHowl() {
    if (this.muted || !this.ctx) return;
    const deaf = typeof hero !== "undefined" && !!hero?.traits?.deaf;
    const mult = deaf ? (hero.stats?.sfxGainMultiplier ?? 0.30) : 1.0;
    const pitch = deaf ? 0.72 : 1.0;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(210 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(470 * pitch, t + 0.32);
    osc.frequency.exponentialRampToValueAtTime(340 * pitch, t + 0.72);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(
      Math.min(1.8, 0.10 * mult * SFX_MASTER_GAIN), t + 0.14
    );
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.76);
  },

  playVictoryFanfare() {
    if (this.muted || !this.ctx) return;
    const deaf = typeof hero !== "undefined" && !!hero?.traits?.deaf;
    const mult = deaf ? (hero.stats?.sfxGainMultiplier ?? 0.30) : 1.0;
    const notes = [
      [523.25, 0.00, 0.14], [659.25, 0.14, 0.14],
      [783.99, 0.28, 0.14], [1046.5, 0.42, 0.32],
      [783.99, 0.78, 0.16], [1046.5, 0.96, 0.62]
    ];
    const now = this.ctx.currentTime;

    for (const [freq, offset, dur] of notes) {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq * (deaf ? 0.85 : 1), t);
      gain.gain.setValueAtTime(Math.min(1.6, 0.11 * mult * SFX_MASTER_GAIN), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    }
  }
};

SFX.syncBgm();

for (const evt of ["pointerdown", "keydown"]) {
  window.addEventListener(evt, () => SFX.unlock(), { passive: true });
}
setInterval(() => SFX.syncBgm(), 250);

// The traits loader belongs to another script. Keep its existing call contract.
if (typeof initTraitsJson === "function") {
  initTraitsJson();
} else {
  console.warn("[assets] initTraitsJson is missing; check the existing script order.");
}

if (
  typeof stageManager !== "undefined" && stageManager &&
  (!stageManager.stageFolder ||
    UBAssetIO.folderURL(stageManager.stageFolder) === UBAssetIO.dir001)
) {
  void initStage001();
}
