// js/assets.js // Shared Asset I/O, Pixel Slicers, Registry-Driven Book Cards & Audio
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

  const registeredPaths = new Map();
  function refreshBooks() {
    for (const definition of UBBooks.list()) {
      if (!definition || definition.id == null) continue;
      const id = String(definition.id).padStart(3, "0");
      registeredPaths.set(id, paths.forBook(id));
    }
    return registeredPaths;
  }
  refreshBooks();

  const book1 = registeredPaths.get("001");
  if (!book1 || !book1.layoutURL) {
    throw new Error("[assets] Default book 001 must be registered with a layout URL.");
  }

  const root = new URL("../", paths.traitsURL).href;
  const dir001 = new URL(".", book1.layoutURL).href;
  const folder001 = "./" + dir001.slice(root.length, -1);

  const jpgFirst = Object.freeze([".jpg", ".jpeg", ".png"]);
  const pngFirst = Object.freeze([".png", ".jpg", ".jpeg"]);

  function book(id) {
    const norm = String(id || "001").padStart(3, "0");
    return registeredPaths.get(norm) || null;
  }

  function variants(resolveName, stem, extensions) {
    const resolve = typeof resolveName === "function"
      ? resolveName
      : (typeof resolveName === "string" && resolveName.length > 0
        ? name => `${resolveName.replace(/\/+$/, "")}/${name}`
        : name => name);
    return extensions.map(ext => resolve(stem + ext));
  }

  function folderURL(folder) {
    const s = String(folder || folder001)
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/(?=Stages\/)/, "");
    return new URL(s.endsWith("/") ? s : s + "/", root).href;
  }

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
      if (urls.length) console.warn("[assets] No usable image:", urls, lastError || "");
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
    start(img, sources, () => { img.loaded = true; }, () => { img.loaded = false; });
    return img;
  }

  function processed(sources, field, initialValue, prepare, extras) {
    const entry = { img: new Image(), [field]: initialValue, loaded: false, ...extras };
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

  function roomBackgroundReader(targetBook, templates) {
    const bgDir = new URL(".", targetBook.bg("bg001.jpg")).href;
    const cache = new Map();
    const hasTemplate = key => Object.prototype.hasOwnProperty.call(templates, key);

    function read(value, requireScopedPath = false) {
      if (typeof value !== "string" || !value.trim()) return null;
      let s = value.trim().replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
      let scoped = false;

      if (s.startsWith("bg/")) {
        s = s.slice(3);
        scoped = true;
      } else if (s.includes("/") || /^[a-z][a-z\d+.-]*:/i.test(s)) {
        let url;
        try { url = new URL(s.replace(/^\/(?=Stages\/)/, ""), root); } catch { return null; }
        if (!url.href.startsWith(bgDir)) return null;
        s = url.href.slice(bgDir.length);
        scoped = true;
      }

      if (requireScopedPath && !scoped) return null;
      const parts = /^([^/?#]+)([?#].*)?$/.exec(s);
      if (!parts) return null;

      let name = parts[1];
      try { name = decodeURIComponent(name); } catch {}
      if (/[\\/]/.test(name)) return null;

      if (hasTemplate(name)) return templates[name];
      if (!/\.(?:jpe?g|png|webp|avif|gif|bmp|svg)$/i.test(name)) return null;

      const src = targetBook.bg(name) + (parts[2] || "");
      const stem = name.slice(0, name.lastIndexOf("."));
      const template = hasTemplate(stem) ? templates[stem] : null;
      if (template && template.loaded && template.src === src) return template;
      if (!cache.has(src)) cache.set(src, image(src));
      return cache.get(src);
    }

    return scr => read(scr.image) || read(scr.file, true) || read(scr.bgTemplate) || read(scr.file);
  }

  const bgTemplateCache = new Map();
  function getBookBackgrounds(id, absentKeys = ["bg001", "bg002", "bg003", "bg004"]) {
    const bookId = String(id || "").padStart(3, "0");
    if (bgTemplateCache.has(bookId)) return bgTemplateCache.get(bookId);

    const p = registeredPaths.get(bookId) || (typeof paths.forBook === "function" ? paths.forBook(bookId) : null);
    const keys = Array.isArray(p?.definition?.backgroundKeys) ? p.definition.backgroundKeys : absentKeys;
    const dict = Object.fromEntries(keys.map(key => [
      key,
      p && typeof p.bg === "function" ? loadImageWithExtFallback(key, jpgFirst, p.bg) : image([])
    ]));
    bgTemplateCache.set(bookId, dict);
    return dict;
  }

  return {
    char: paths.char,
    book,
    get book1() { return registeredPaths.get("001") || null; },
    get book2() { return registeredPaths.get("002") || null; },
    get book3() { return registeredPaths.get("003") || null; },
    root, dir001, folder001,
    registeredBookPaths: () => registeredPaths.entries(),
    getBookBackgrounds, refreshBooks,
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
    const outCtx = c.getContext("2d", { willReadFrequently: true });
    if (src instanceof HTMLCanvasElement) {
      const srcCtx = src.getContext("2d", { willReadFrequently: true });
      const imgData = srcCtx.getImageData(x, y, w, h);
      outCtx.putImageData(imgData, 0, destY);
    } else {
      outCtx.drawImage(src, x, y, w, h, 0, destY, w, h);
    }
    return c;
  }

  function white(d, p, threshold) {
    return d[p] > threshold && d[p + 1] > threshold && d[p + 2] > threshold;
  }

  function cornerKey(d, distance, whiteAt) {
    const r = d[0], g = d[1], b = d[2], limit = distance * distance;
    return p => {
      const dr = d[p] - r, dg = d[p + 1] - g, db = d[p + 2] - b;
      return dr * dr + dg * dg + db * db < limit || white(d, p, whiteAt);
    };
  }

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

    for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); }
    if (seedSides) {
      for (let y = 1; y < h - 1; y++) { add(y * w); add(y * w + w - 1); }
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
      for (let x = left, p = (y * w + left) * 4 + 3; x <= right; x++, p += 4) {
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
    if (verticalOnly) return copy(s.c, 0, box.t, s.w, box.b - box.t + 1);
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
      if (!hasInk && start >= 0) { runs.push([start, x - 1]); start = -1; }
    }
    return runs;
  }

  function equalRanges(w, count) {
    const step = Math.floor(w / count);
    return Array.from({ length: count }, (_, i) => [i * step, i === count - 1 ? w - 1 : (i + 1) * step - 1]);
  }

  function mobSheet(sources, wolf, hasRoar = false) {
    return UBAssetIO.processed(sources, "frames", null, img => {
      const { w, h, ctx } = source(img);
      const d = ctx.getImageData(0, 0, w, h).data;
      const hard = wolf ? 228 : 238;
      const soft = wolf ? 210 : 220;
      const minW = wolf ? Math.max(28, Math.floor(w * 0.04)) : Math.max(24, Math.floor(w * 0.025));
      const minH = wolf ? Math.max(24, Math.floor(h * 0.04)) : Math.max(8, Math.floor(h * 0.012));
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
        if (bw >= minW && bh >= minH) blobs.push({ x: l, y: t, w: bw, h: bh, cy: (t + b) * 0.5 });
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
          if (white(a, p, hard)) a[p + 3] = 0;
          else if (white(a, p, soft)) a[p + 3] = Math.round(((hard - (a[p] + a[p + 1] + a[p + 2]) / 3) / 18) * 255);
        }
        const c = canvas(blob.w, blob.h);
        c.getContext("2d").putImageData(sub, 0, 0);
        return c;
      }

      const a = rows[0]?.items || [], b = rows[1]?.items || [], c = rows[2]?.items || [];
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
// Public sprite loaders — reusable by all books
// -----------------------------------------------------------------------------

function loadKeyedSprite(src, keyBg = true, eraseOriginalGun = false) {
  const P = UBAssetPixels;
  return UBAssetIO.processed(src, "canvas", null, img => {
    const { c, ctx, w, h } = P.source(img);
    const gunBox = [Math.floor(w * 0.60), Math.floor(h * 0.36), Math.ceil(w * 0.40), Math.ceil(h * 0.22)];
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
          if (!(seen[i - 1] || seen[i + 1] || seen[i - w] || seen[i + w])) continue;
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
    return c;
  });
}

function loadSpriteFloodFill(primarySrc, fallbackSrc) {
  const P = UBAssetPixels;
  return P.floodSprite([primarySrc, fallbackSrc], d => P.cornerKey(d, 28, 235));
}

function loadBookCoverSprite(sources, fallbackTheme = "pink") {
  const P = UBAssetPixels;
  return P.floodSprite(sources, d => p => P.white(d, p, 236) && Math.abs(d[p] - d[p + 2]) < 18, false, { fallbackTheme });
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
      for (let p = 0; p < d.length; p += 4) if (P.white(d, p, 240)) d[p + 3] = 0;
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
      return { l, r, top, bottom, frameH: Math.max(1, bottom - top + 1) };
    });

    const unifiedH = Math.max(12, ...meta.map(m => m.frameH));
    const frames = meta.map(m => P.copy(c, m.l, m.top, m.r - m.l + 1, m.frameH, unifiedH, unifiedH - m.frameH));
    return { idle: frames[0], emerge1: frames[1], emerge2: frames[2], reach: frames[3], strike: frames[4] };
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

      const runs = P.columnRuns(d, w, h, 24).filter(([l, r]) => r - l + 1 >= 16);
      const ranges = runs.length === 3 ? runs : P.equalRanges(w, 3);
      const items = [];
      for (const [l, r] of ranges) {
        const box = P.bounds(d, w, h, 16, l, r);
        if (box && box.r > box.l && box.b > box.t) {
          items.push(P.copy(c, box.l, box.t, box.r - box.l + 1, box.b - box.t + 1));
        }
      }
      if (items.length) return items;
    } catch {}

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
            if (dist2 < 46 * 46) d[p + 3] = Math.round(((Math.sqrt(dist2) - 28) / 18) * 255);
            if (x < l) l = x;
            if (x > r) r = x;
            if (y < t) t = y;
            if (y > b) b = y;
          }
        }
      }
      ctx.putImageData(data, 0, 0);
      if (r > l && b > t) return P.copy(c, l, t, r - l + 1, b - t + 1);
    } catch {}
    return c;
  });
}

function loadImageWithExtFallback(basePathNoExt, exts = UBAssetIO.jpgFirst, resolveName = name => name) {
  return UBAssetIO.image(UBAssetIO.variants(resolveName, basePathNoExt, exts));
}

// -----------------------------------------------------------------------------
// Shared Hunter & Common Sprite Registries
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
  asthma:     [0.295, 0.455, 0.145, 0.120],
  tremor:     [0.180, 0.240, 0.465, 0.420],
  prosthesis: [0.160, 0.64, 0.720, 0.36]
};

const EXTRA_SPRITES = (() => {
  const { monsters: m, pickups: item } = globalThis.UBStagePaths.common;
  const emptyImage = () => UBAssetIO.image([]);

  const sprites = {
    alien: loadGroundEnemySprite([m.alien], 0.90),
    cannonball: loadSpriteFloodFill(m.cannonball, null),
    hat: loadGroundEnemySprite([item.hat], 1.0),
    chicken: loadOptionalImage(item.chicken),
    giantAxe: emptyImage(),
    bone: emptyImage(),
    crown: emptyImage(),
    treasure: emptyImage()
  };

  for (const [, p] of UBAssetIO.registeredBookPaths()) {
    if (p?.runtime && typeof p.runtime.sprites === "function") {
      Object.assign(sprites, p.runtime.sprites(p));
    }
  }

  // Compatibility: load Book 01 giant if Stages/001/runtime.js didn't return it in sprites(p)
  if (!sprites.giant && UBAssetIO.book1?.monsters?.giant) {
    sprites.giant = loadGroundEnemySprite([UBAssetIO.book1.monsters.giant], 0.785);
  }

  return sprites;
})();

function ubBookBackgrounds(book, absentKeys = []) {
  const keys = book ? book.definition.backgroundKeys : absentKeys;
  return Object.fromEntries(keys.map(key => [
    key,
    book ? loadImageWithExtFallback(key, UBAssetIO.jpgFirst, book.bg) : UBAssetIO.image([])
  ]));
}

// Generic background registry + backward-compatible exports.
// Books that manage their own asset caches (e.g. window.STAGE003_ASSETS) are NOT eagerly probed with .jpg.
const STAGE_BG_IMAGES = {};
for (const [id, p] of UBAssetIO.registeredBookPaths()) {
  const selfManaged = Boolean(p?.runtime?.managesOwnAssets || window[`STAGE${id}_ASSETS`]);
  if (!selfManaged) {
    STAGE_BG_IMAGES[id] = UBAssetIO.getBookBackgrounds(id);
  }
}

const STAGE_001_BG_TEMPLATES = STAGE_BG_IMAGES["001"] || ubBookBackgrounds(UBAssetIO.book1);
const STAGE_002_BG_TEMPLATES = STAGE_BG_IMAGES["002"] || ubBookBackgrounds(UBAssetIO.book2, ["bg001", "bg002", "bg003", "bg004"]);
const STAGE_003_BG_TEMPLATES = STAGE_BG_IMAGES["003"] || {};

const STAGE_002_PATH2_SPRITE = loadSnowPath2Sprite(
  UBAssetIO.book2 ? UBAssetIO.variants(UBAssetIO.book2.asset, "path2", UBAssetIO.pngFirst) : []
);

const STAGE_002_PATH_SPRITE = loadSnowPathSprite(
  UBAssetIO.book2 ? UBAssetIO.variants(UBAssetIO.book2.asset, "path", UBAssetIO.pngFirst) : []
);

// -----------------------------------------------------------------------------
// Dynamic STAGE_BOOKS Synchronization
// -----------------------------------------------------------------------------

const STAGE_BOOKS = [];
const _loadedRuntimeSpriteIds = new Set();

function syncStageBooks() {
  UBAssetIO.refreshBooks();
  const existingById = new Map(STAGE_BOOKS.map(c => [c.id, c]));

  for (const [id, paths] of UBAssetIO.registeredBookPaths()) {
    if (!paths || !paths.definition) continue;

    if (!_loadedRuntimeSpriteIds.has(id) && paths.runtime && typeof paths.runtime.sprites === "function") {
      _loadedRuntimeSpriteIds.add(id);
      Object.assign(EXTRA_SPRITES, paths.runtime.sprites(paths));
    }

    if (existingById.has(id)) continue;

    const b = paths.definition;
    const card = {
      id,
      bookNo: b.bookNo,
      titleEn: b.titleEn,
      titleZh: b.titleZh,
      titleJp: b.titleJp,
      subtitle: b.subtitle,
      themeColor: b.themeColor,
      accentColor: b.accentColor,
      cover: loadBookCoverSprite(UBAssetIO.variants(paths.asset, b.coverStem, UBAssetIO.jpgFirst), b.coverTheme)
    };

    if (paths.yetiSheets) card.yetiSheets = UBAssetIO.lazyImages(paths.yetiSheets);
    STAGE_BOOKS.push(card);
    existingById.set(id, card);
  }

  return STAGE_BOOKS;
}

syncStageBooks();

// -----------------------------------------------------------------------------
// Shared Start-Room Helper & Audio Subsystem
// -----------------------------------------------------------------------------

function getFloorYAtX(scr, sampleX, fallbackY) {
  let bestY = null;
  if (Array.isArray(scr.slopes)) {
    for (const sl of scr.slopes) {
      if (sampleX >= sl.x1 && sampleX <= sl.x2 && sl.x2 > sl.x1) {
        const y = sl.y1 + ((sampleX - sl.x1) / (sl.x2 - sl.x1)) * (sl.y2 - sl.y1);
        if (bestY === null || y < bestY) bestY = y;
      }
    }
  }
  if (bestY !== null) return Math.round(bestY);

  if (Array.isArray(scr.solids)) {
    const floor = scr.solids.find(s => s.w > 80 && s.y > 120 && sampleX >= s.x && sampleX <= s.x + s.w);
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

  scr.enemies.push(
    typeof UBProcgen !== "undefined" && typeof UBProcgen.createHatAlien === "function"
      ? UBProcgen.createHatAlien(alienX, floorY)
      : {
          kind: "alien", name: "頂帽大炮",
          x: alienX, y: floorY - 76, w: 44, h: 76,
          vx: 0, vy: 0, hp: 60, maxHp: 60, facing: -1,
          hasFiredCannon: false, cannonWindingUp: false, cannonWindupTimer: 0, alive: true
        }
  );
  scr._alienSpawned = true;
}

function resolveStageBgmPath(stageFolder, bgmField) {
  const clean = String(bgmField || "").trim().replace(/\\/g, "/").replace(/^(?:\.\/)+/, "") || UBAssetIO.book1.bgm;
  if (/^\/?(?:Stages|BGM)\//.test(clean)) return new URL(clean.replace(/^\//, ""), UBAssetIO.root).href;
  if (/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(clean)) return new URL(clean, UBAssetIO.root).href;
  const relative = clean.includes("/") ? clean : "music/" + clean;
  return new URL(relative, UBAssetIO.folderURL(stageFolder)).href;
}

function createStageBgmAudio(src = resolveStageBgmPath(UBAssetIO.folder001, UBAssetIO.book1.bgm)) {
  const audio = new Audio(new URL(src, UBAssetIO.root).href);
  audio.loop = true;
  audio.volume = BGM_MASTER_VOLUME;
  return audio;
}

// Legacy alias retained for Stages/001/runtime.js
const createStage001BgmAudio = createStageBgmAudio;

function createTitleBgmAudio() {
  const audio = new Audio(new URL("BGM/char_select.mp3", UBAssetIO.root).href);
  audio.loop = true;
  audio.volume = BGM_MASTER_VOLUME;
  return audio;
}

const SFX = {
  ctx: null,
  muted: false,
  selectBgm: createTitleBgmAudio(),

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    this.syncBgm();
  },

  syncBgm() {
    const stageBgm = typeof stageManager !== "undefined" && stageManager ? stageManager.bgmAudio : null;
    const titleBgm = this.selectBgm;
    const state = typeof game !== "undefined" && game ? game.state : "SELECT";

    if (this.muted) {
      if (titleBgm && !titleBgm.paused) titleBgm.pause();
      if (stageBgm && !stageBgm.paused) stageBgm.pause();
      return;
    }

    if (state === "SELECT" || state === "BOOK_SELECT" || state === "BOOK_STORY") {
      if (stageBgm && !stageBgm.paused) { stageBgm.pause(); stageBgm.currentTime = 0; }
      if (titleBgm) {
        titleBgm.volume = BGM_MASTER_VOLUME;
        if (titleBgm.paused) titleBgm.play().catch(() => {});
      }
    } else if (state === "PLAY" || state === "VICTORY_WALK") {
      if (titleBgm && !titleBgm.paused) { titleBgm.pause(); titleBgm.currentTime = 0; }
      if (stageBgm) {
        const scale = typeof hero !== "undefined" && hero ? (hero.stats?.bgmVolumeScale ?? 1.0) : 1.0;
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
    gain.gain.linearRampToValueAtTime(Math.min(1.8, 0.10 * mult * SFX_MASTER_GAIN), t + 0.14);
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

if (typeof initTraitsJson === "function") {
  initTraitsJson();
} else {
  console.warn("[assets] initTraitsJson is missing; check the existing script order.");
}

// Invoke default stage bootstrap via registered cartridge (with fallback to Book 01)
if (typeof ubPrepareStage001Defaults === "function") ubPrepareStage001Defaults();
const defaultCartridge = globalThis.UBBooks?.getCartridge?.("001");
if (
  typeof stageManager !== "undefined" && stageManager &&
  (!stageManager.stageFolder || UBAssetIO.folderURL(stageManager.stageFolder) === UBAssetIO.dir001)
) {
  if (typeof defaultCartridge?.initStage === "function") void defaultCartridge.initStage();
  else if (typeof initStage001 === "function") void initStage001();
}

