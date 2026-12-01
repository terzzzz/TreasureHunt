// js/assets.js //
"use strict";

const BGM_MASTER_VOLUME = 0.30; // 40% of actual volume for all game music
const SFX_MASTER_GAIN = 3.6; // +80% over previous 2.0

function loadKeyedSprite(src, keyBg = true, eraseOriginalGun = false) {
  const entry = { img: new Image(), canvas: null, loaded: false };
  entry.img.onload = () => {
    const w = entry.img.naturalWidth;
    const h = entry.img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(entry.img, 0, 0);

    if (eraseOriginalGun) {
      octx.clearRect(
        Math.floor(w * 0.65),
        Math.floor(h * 0.36),
        Math.ceil(w * 0.35),
        Math.ceil(h * 0.20)
      );
    }

    try {
      if (keyBg) {
        const imgData = octx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const bgR = d[0], bgG = d[1], bgB = d[2];
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const isBgPixel = (idx) => {
          const p = idx * 4;
          if (d[p + 3] === 0) return true;
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
          const isNearWhite = r > 232 && g > 232 && b > 232;
          return dist < 32 || isNearWhite;
        };

        for (let x = 0; x < w; x++) {
          const topIdx = x;
          const botIdx = (h - 1) * w + x;
          if (!visited[topIdx] && isBgPixel(topIdx)) { visited[topIdx] = 1; queue[tail++] = topIdx; }
          if (!visited[botIdx] && isBgPixel(botIdx)) { visited[botIdx] = 1; queue[tail++] = botIdx; }
        }
        for (let y = 1; y < h - 1; y++) {
          const leftIdx = y * w;
          const rightIdx = y * w + (w - 1);
          if (!visited[leftIdx] && isBgPixel(leftIdx)) { visited[leftIdx] = 1; queue[tail++] = leftIdx; }
          if (!visited[rightIdx] && isBgPixel(rightIdx)) { visited[rightIdx] = 1; queue[tail++] = rightIdx; }
        }

        while (head < tail) {
          const idx = queue[head++];
          d[idx * 4 + 3] = 0;

          const x = idx % w;
          const y = (idx - x) / w;

          if (x > 0) {
            const n = idx - 1;
            if (!visited[n] && isBgPixel(n)) { visited[n] = 1; queue[tail++] = n; }
          }
          if (x + 1 < w) {
            const n = idx + 1;
            if (!visited[n] && isBgPixel(n)) { visited[n] = 1; queue[tail++] = n; }
          }
          if (y > 0) {
            const n = idx - w;
            if (!visited[n] && isBgPixel(n)) { visited[n] = 1; queue[tail++] = n; }
          }
          if (y + 1 < h) {
            const n = idx + w;
            if (!visited[n] && isBgPixel(n)) { visited[n] = 1; queue[tail++] = n; }
          }
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (visited[idx]) continue;
            const p = idx * 4;
            if (d[p + 3] === 0) continue;
            if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
              const r = d[p], g = d[p + 1], b = d[p + 2];
              const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
              if (dist < 56) {
                d[p + 3] = Math.round(((dist - 24) / 32) * 255);
              }
            }
          }
        }

        octx.putImageData(imgData, 0, 0);
      }
    } catch (_) {
      if (eraseOriginalGun) {
        octx.fillStyle = "#f5f1e6";
        octx.fillRect(
          Math.floor(w * 0.65),
          Math.floor(h * 0.36),
          Math.ceil(w * 0.35),
          Math.ceil(h * 0.20)
        );
      }
    }

    entry.canvas = off;
    entry.loaded = true;
  };
  entry.img.onerror = () => { entry.loaded = false; };
  entry.img.src = src;
  return entry;
}

function loadSpriteFloodFill(primarySrc, fallbackSrc) {
  const entry = { img: new Image(), canvas: null, loaded: false };

  function processImage(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    let minX = w, minY = h, maxX = 0, maxY = 0;
    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const bgR = d[0], bgG = d[1], bgB = d[2];
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isBgPixel = (idx) => {
        const p = idx * 4;
        if (d[p + 3] === 0) return true;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        const isNearWhite = r > 235 && g > 235 && b > 235;
        return dist < 28 || isNearWhite;
      };

      for (let x = 0; x < w; x++) {
        const topIdx = x;
        const botIdx = (h - 1) * w + x;
        if (!visited[topIdx] && isBgPixel(topIdx)) { visited[topIdx] = 1; queue[tail++] = topIdx; }
        if (!visited[botIdx] && isBgPixel(botIdx)) { visited[botIdx] = 1; queue[tail++] = botIdx; }
      }
      for (let y = 1; y < h - 1; y++) {
        const leftIdx = y * w;
        const rightIdx = y * w + (w - 1);
        if (!visited[leftIdx] && isBgPixel(leftIdx)) { visited[leftIdx] = 1; queue[tail++] = leftIdx; }
        if (!visited[rightIdx] && isBgPixel(rightIdx)) { visited[rightIdx] = 1; queue[tail++] = rightIdx; }
      }

      while (head < tail) {
        const idx = queue[head++];
        d[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !visited[idx - 1] && isBgPixel(idx - 1)) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
        if (x + 1 < w && !visited[idx + 1] && isBgPixel(idx + 1)) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
        if (y > 0 && !visited[idx - w] && isBgPixel(idx - w)) { visited[idx - w] = 1; queue[tail++] = idx - w; }
        if (y + 1 < h && !visited[idx + w] && isBgPixel(idx + w)) { visited[idx + w] = 1; queue[tail++] = idx + w; }
      }

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (!visited[idx] && d[idx * 4 + 3] > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      octx.putImageData(imgData, 0, 0);

      if (maxX > minX && maxY > minY) {
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const cropped = document.createElement("canvas");
        cropped.width = cropW;
        cropped.height = cropH;
        cropped.getContext("2d").drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        entry.canvas = cropped;
        entry.loaded = true;
        return;
      }
    } catch (_) {}

    entry.canvas = off;
    entry.loaded = true;
  }

  entry.img.onload = () => processImage(entry.img);
  entry.img.onerror = () => {
    if (fallbackSrc && entry.img.src.indexOf(fallbackSrc) === -1) {
      entry.img.src = fallbackSrc;
    } else {
      entry.loaded = false;
    }
  };
  entry.img.src = primarySrc;
  return entry;
}

// Loads Exercise Book cover images, strips outer white background via flood-fill, and crops tightly
function loadBookCoverSprite(sources, fallbackTheme = "pink") {
  const entry = { img: new Image(), canvas: null, loaded: false, fallbackTheme };
  let srcIndex = 0;

  function processCover(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    let minX = w, minY = h, maxX = 0, maxY = 0;
    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isOuterWhite = (idx) => {
        const p = idx * 4;
        if (d[p + 3] === 0) return true;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        return r > 236 && g > 236 && b > 236 && Math.abs(r - b) < 18;
      };

      for (let x = 0; x < w; x++) {
        const topIdx = x;
        const botIdx = (h - 1) * w + x;
        if (!visited[topIdx] && isOuterWhite(topIdx)) { visited[topIdx] = 1; queue[tail++] = topIdx; }
        if (!visited[botIdx] && isOuterWhite(botIdx)) { visited[botIdx] = 1; queue[tail++] = botIdx; }
      }
      for (let y = 1; y < h - 1; y++) {
        const leftIdx = y * w;
        const rightIdx = y * w + (w - 1);
        if (!visited[leftIdx] && isOuterWhite(leftIdx)) { visited[leftIdx] = 1; queue[tail++] = leftIdx; }
        if (!visited[rightIdx] && isOuterWhite(rightIdx)) { visited[rightIdx] = 1; queue[tail++] = rightIdx; }
      }

      while (head < tail) {
        const idx = queue[head++];
        d[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !visited[idx - 1] && isOuterWhite(idx - 1)) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
        if (x + 1 < w && !visited[idx + 1] && isOuterWhite(idx + 1)) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
        if (y > 0 && !visited[idx - w] && isOuterWhite(idx - w)) { visited[idx - w] = 1; queue[tail++] = idx - w; }
        if (y + 1 < h && !visited[idx + w] && isOuterWhite(idx + w)) { visited[idx + w] = 1; queue[tail++] = idx + w; }
      }

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (!visited[idx] && d[idx * 4 + 3] > 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      octx.putImageData(imgData, 0, 0);

      if (maxX > minX && maxY > minY) {
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const cropped = document.createElement("canvas");
        cropped.width = cropW;
        cropped.height = cropH;
        cropped.getContext("2d").drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        entry.canvas = cropped;
        entry.loaded = true;
        return;
      }
    } catch (_) {}

    entry.canvas = off;
    entry.loaded = true;
  }

  function tryNext() {
    if (srcIndex >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIndex++];
  }

  entry.img.onload = () => processCover(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

// Loads horizontal snow path image (path.jpg), removes outer white background while keeping white snow crust opaque, and crops top/bottom
function loadSnowPathSprite(sources) {
  const entry = { img: new Image(), canvas: null, loaded: false };
  let srcIndex = 0;

  function processPath(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    let minY = h, maxY = 0;
    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const pathVisited = new Uint8Array(w * h);
      const pathQueue = new Int32Array(w * h);
      let pathHead = 0;
      let pathTail = 0;

      const isPathOuterWhite = (idx) => {
        const p = idx * 4;
        if (d[p + 3] === 0) return true;
        return d[p] > 236 && d[p + 1] > 236 && d[p + 2] > 236;
      };

      for (let x = 0; x < w; x++) {
        const topIdx = x;
        const botIdx = (h - 1) * w + x;
        if (!pathVisited[topIdx] && isPathOuterWhite(topIdx)) { pathVisited[topIdx] = 1; pathQueue[pathTail++] = topIdx; }
        if (!pathVisited[botIdx] && isPathOuterWhite(botIdx)) { pathVisited[botIdx] = 1; pathQueue[pathTail++] = botIdx; }
      }

      while (pathHead < pathTail) {
        const idx = pathQueue[pathHead++];
        d[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !pathVisited[idx - 1] && isPathOuterWhite(idx - 1)) { pathVisited[idx - 1] = 1; pathQueue[pathTail++] = idx - 1; }
        if (x + 1 < w && !pathVisited[idx + 1] && isPathOuterWhite(idx + 1)) { pathVisited[idx + 1] = 1; pathQueue[pathTail++] = idx + 1; }
        if (y > 0 && !pathVisited[idx - w] && isPathOuterWhite(idx - w)) { pathVisited[idx - w] = 1; pathQueue[pathTail++] = idx - w; }
        if (y + 1 < h && !pathVisited[idx + w] && isPathOuterWhite(idx + w)) { pathVisited[idx + w] = 1; pathQueue[pathTail++] = idx + w; }
      }

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 0) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      octx.putImageData(imgData, 0, 0);

      if (maxY > minY) {
        const cropH = maxY - minY + 1;
        const cropped = document.createElement("canvas");
        cropped.width = w;
        cropped.height = cropH;
        cropped.getContext("2d").drawImage(off, 0, minY, w, cropH, 0, 0, w, cropH);
        entry.canvas = cropped;
        entry.loaded = true;
        return;
      }
    } catch (_) {}

    entry.canvas = off;
    entry.loaded = true;
  }

  function tryNext() {
    if (srcIndex >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIndex++];
  }

  entry.img.onload = () => processPath(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

// Extracts the clean, grid-free top-right horizontal snow strip from Stages/002/path2
function loadSnowPath2Sprite(sources) {
  const entry = { img: new Image(), canvas: null, loaded: false };
  let srcIndex = 0;

  function processPath2(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const sx = Math.floor(w * 0.51);
    const sw = w - sx;
    const sh = Math.floor(h * 0.49);
    if (sw <= 16 || sh <= 16) return;

    const off = document.createElement("canvas");
    off.width = sw;
    off.height = sh;
    const octx = off.getContext("2d");
    octx.drawImage(img, sx, 0, sw, sh, 0, 0, sw, sh);

    let minX = sw, maxX = 0, minY = sh, maxY = 0;
    try {
      const imgData = octx.getImageData(0, 0, sw, sh);
      const d = imgData.data;

      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const p = (y * sw + x) * 4;
          const r = d[p], g = d[p + 1], b = d[p + 2];
          if (d[p + 3] === 0 || (r > 240 && g > 240 && b > 240)) {
            d[p + 3] = 0;
          } else {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      octx.putImageData(imgData, 0, 0);

      if (maxX > minX && maxY > minY) {
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const cropped = document.createElement("canvas");
        cropped.width = cropW;
        cropped.height = cropH;
        cropped.getContext("2d").drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        entry.canvas = cropped;
        entry.loaded = true;
        return;
      }
    } catch (_) {}

    entry.canvas = off;
    entry.loaded = true;
  }

  function tryNext() {
    if (srcIndex >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIndex++];
  }

  entry.img.onload = () => processPath2(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

// Auto-slices bowman sprite sheet:
// Row 1: [idle]
// Row 2: [draw1, draw2, aim, fire, arrow]
// Row 3: [stun]
function loadBowmanSpriteSheet(sources) {
  const entry = {
    img: new Image(),
    frames: null, // { idle, draw1, draw2, aim, fire, arrow, stun }
    loaded: false
  };
  let srcIdx = 0;

  function processSheet(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      const blobs = [];

      const isInk = (idx) => {
        const p = idx * 4;
        if (d[p + 3] < 32) return false;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        return !(r > 238 && g > 238 && b > 238);
      };

      const minW = Math.max(24, Math.floor(w * 0.025));
      const minH = Math.max(8, Math.floor(h * 0.012));

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const start = y * w + x;
          if (visited[start] || !isInk(start)) continue;

          let head = 0, tail = 0;
          visited[start] = 1;
          queue[tail++] = start;

          let bx0 = x, bx1 = x, by0 = y, by1 = y;
          while (head < tail) {
            const cur = queue[head++];
            const cx = cur % w;
            const cy = (cur - cx) / w;
            if (cx < bx0) bx0 = cx;
            if (cx > bx1) bx1 = cx;
            if (cy < by0) by0 = cy;
            if (cy > by1) by1 = cy;

            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy;
              if (ny < 0 || ny >= h) continue;
              for (let dx = -1; dx <= 1; dx++) {
                const nx = cx + dx;
                if (nx < 0 || nx >= w) continue;
                const nIdx = ny * w + nx;
                if (!visited[nIdx] && isInk(nIdx)) {
                  visited[nIdx] = 1;
                  queue[tail++] = nIdx;
                }
              }
            }
          }

          const bw = bx1 - bx0 + 1;
          const bh = by1 - by0 + 1;
          if (bw >= minW && bh >= minH) {
            blobs.push({ bx0, by0, bx1, by1, bw, bh, cy: (by0 + by1) * 0.5 });
          }
        }
      }

      blobs.sort((a, b) => a.cy - b.cy);
      const rows = [];
      const rowTol = h * 0.14;
      for (const b of blobs) {
        const lastRow = rows[rows.length - 1];
        if (lastRow && Math.abs(b.cy - lastRow.avgCy) <= rowTol) {
          lastRow.items.push(b);
          lastRow.avgCy = lastRow.items.reduce((s, it) => s + it.cy, 0) / lastRow.items.length;
        } else {
          rows.push({ avgCy: b.cy, items: [b] });
        }
      }
      for (const r of rows) r.items.sort((a, b) => a.bx0 - b.bx0);

      const sliceBlob = (b) => {
        if (!b) return null;
        const c = document.createElement("canvas");
        c.width = b.bw;
        c.height = b.bh;
        const cctx = c.getContext("2d");
        const sub = octx.getImageData(b.bx0, b.by0, b.bw, b.bh);
        const sd = sub.data;
        for (let i = 0; i < sd.length; i += 4) {
          const r = sd[i], g = sd[i + 1], bl = sd[i + 2];
          if (r > 238 && g > 238 && bl > 238) {
            sd[i + 3] = 0;
          } else if (r > 220 && g > 220 && bl > 220) {
            const lum = (r + g + bl) / 3;
            sd[i + 3] = Math.round(((238 - lum) / 18) * 255);
          }
        }
        cctx.putImageData(sub, 0, 0);
        return c;
      };

      const r0 = rows[0]?.items || [];
      const r1 = rows[1]?.items || [];
      const r2 = rows[2]?.items || [];

      if (r0.length >= 1 && r1.length >= 4 && r2.length >= 1) {
        entry.frames = {
          idle:  sliceBlob(r0[0]),
          draw1: sliceBlob(r1[0]),
          draw2: sliceBlob(r1[1]),
          aim:   sliceBlob(r1[2]),
          fire:  sliceBlob(r1[3]),
          arrow: sliceBlob(r1[4] || null),
          stun:  sliceBlob(r2[0])
        };
        entry.loaded = true;
      }
    } catch (_) {}
  }

  function tryNext() {
    if (srcIdx >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIdx++];
  }

  entry.img.onload = () => processSheet(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

// Auto-slices Frost Wolf & Silver Alpha Wolf sprite sheets:
// Row 1: [idle] (wolf.png) OR [idle, roar] (alpha_wolf.png)
// Row 2: [walk1, walk2]
// Row 3: [jump1, jump2]
function loadWolfSpriteSheet(sources, hasRoar = false) {
  const entry = {
    img: new Image(),
    frames: null, // { idle, roar, walk1, walk2, jump1, jump2 }
    loaded: false
  };
  let srcIdx = 0;

  function processSheet(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      const blobs = [];

      const isInk = (idx) => {
        const p = idx * 4;
        if (d[p + 3] < 32) return false;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        return !(r > 228 && g > 228 && b > 228);
      };

      const minW = Math.max(28, Math.floor(w * 0.04));
      const minH = Math.max(24, Math.floor(h * 0.04));

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const start = y * w + x;
          if (visited[start] || !isInk(start)) continue;

          let head = 0, tail = 0;
          visited[start] = 1;
          queue[tail++] = start;

          let bx0 = x, bx1 = x, by0 = y, by1 = y;
          while (head < tail) {
            const cur = queue[head++];
            const cx = cur % w;
            const cy = (cur - cx) / w;
            if (cx < bx0) bx0 = cx;
            if (cx > bx1) bx1 = cx;
            if (cy < by0) by0 = cy;
            if (cy > by1) by1 = cy;

            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy;
              if (ny < 0 || ny >= h) continue;
              for (let dx = -1; dx <= 1; dx++) {
                const nx = cx + dx;
                if (nx < 0 || nx >= w) continue;
                const nIdx = ny * w + nx;
                if (!visited[nIdx] && isInk(nIdx)) {
                  visited[nIdx] = 1;
                  queue[tail++] = nIdx;
                }
              }
            }
          }

          const bw = bx1 - bx0 + 1;
          const bh = by1 - by0 + 1;
          if (bw >= minW && bh >= minH) {
            blobs.push({ bx0, by0, bx1, by1, bw, bh, cy: (by0 + by1) * 0.5 });
          }
        }
      }

      blobs.sort((a, b) => a.cy - b.cy);
      const rows = [];
      const rowTol = h * 0.16;
      for (const b of blobs) {
        const lastRow = rows[rows.length - 1];
        if (lastRow && Math.abs(b.cy - lastRow.avgCy) <= rowTol) {
          lastRow.items.push(b);
          lastRow.avgCy = lastRow.items.reduce((s, it) => s + it.cy, 0) / lastRow.items.length;
        } else {
          rows.push({ avgCy: b.cy, items: [b] });
        }
      }
      for (const r of rows) r.items.sort((a, b) => a.bx0 - b.bx0);

      const sliceBlob = (b) => {
        if (!b) return null;
        const c = document.createElement("canvas");
        c.width = b.bw;
        c.height = b.bh;
        const cctx = c.getContext("2d");
        const sub = octx.getImageData(b.bx0, b.by0, b.bw, b.bh);
        const sd = sub.data;
        for (let i = 0; i < sd.length; i += 4) {
          const r = sd[i], g = sd[i + 1], bl = sd[i + 2];
          if (r > 228 && g > 228 && bl > 228) {
            sd[i + 3] = 0;
          } else if (r > 210 && g > 210 && bl > 210) {
            const lum = (r + g + bl) / 3;
            sd[i + 3] = Math.round(((228 - lum) / 18) * 255);
          }
        }
        cctx.putImageData(sub, 0, 0);
        return c;
      };

      const r0 = rows[0]?.items || [];
      const r1 = rows[1]?.items || [];
      const r2 = rows[2]?.items || [];

      if (r0.length >= 1 && r1.length >= 2 && r2.length >= 2) {
        const idleCanvas = sliceBlob(r0[0]);
        const roarCanvas = hasRoar ? sliceBlob(r0[1] || r0[0]) : null;
        entry.frames = {
          idle:  idleCanvas,
          roar:  roarCanvas,
          walk1: sliceBlob(r1[0]),
          walk2: sliceBlob(r1[1]),
          jump1: sliceBlob(r2[0]),
          jump2: sliceBlob(r2[1])
        };
        entry.loaded = true;
      }
    } catch (_) {}
  }

  function tryNext() {
    if (srcIdx >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIdx++];
  }

  entry.img.onload = () => processSheet(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

// Auto-slices 5-frame horizontal Yeti Hand sprite sheet (char/yeti_hand.png):
// - Boosts contrast/opacity of Frame 1's delicate ice cracks so they read clearly on white snow
// - Aligns all 5 frames by the horizontal crack centerline so the crack stays glued to the ground
function loadYetiHandSpriteSheet(sources) {
  const entry = {
    img: new Image(),
    frames: null, // { idle, emerge1, emerge2, reach, strike }
    loaded: false
  };
  let srcIdx = 0;

  function processSheet(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // Key out pure white backdrop while preserving faint ice crack pixels
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const distFromWhite = Math.hypot(255 - r, 255 - g, 255 - b);
        if (distFromWhite < 10) {
          d[i + 3] = 0;
        } else if (distFromWhite < 38) {
          d[i + 3] = Math.round(((distFromWhite - 10) / 28) * 255);
        }
      }
      octx.putImageData(imgData, 0, 0);

      const colHasInk = new Uint8Array(w);
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          if (d[(y * w + x) * 4 + 3] > 18) {
            colHasInk[x] = 1;
            break;
          }
        }
      }

      const rawSegs = [];
      let segStart = -1;
      for (let x = 0; x < w; x++) {
        if (colHasInk[x] && segStart === -1) {
          segStart = x;
        } else if (!colHasInk[x] && segStart !== -1) {
          rawSegs.push([segStart, x - 1]);
          segStart = -1;
        }
      }
      if (segStart !== -1) rawSegs.push([segStart, w - 1]);

      const mergeGap = Math.max(8, Math.floor(w * 0.015));
      const merged = [];
      for (const seg of rawSegs) {
        const prev = merged[merged.length - 1];
        if (prev && seg[0] - prev[1] <= mergeGap) {
          prev[1] = seg[1];
        } else {
          merged.push([seg[0], seg[1]]);
        }
      }
      const validSegs = merged.filter(([x0, x1]) => (x1 - x0 + 1) >= Math.max(20, Math.floor(w * 0.04)));

      const sliceRanges = [];
      if (validSegs.length === 5) {
        for (const [x0, x1] of validSegs) {
          sliceRanges.push([Math.max(0, x0 - 2), Math.min(w - 1, x1 + 2)]);
        }
      } else {
        const fifth = Math.floor(w / 5);
        for (let k = 0; k < 5; k++) {
          sliceRanges.push([k * fifth, k === 4 ? w - 1 : (k + 1) * fifth - 1]);
        }
      }

      // Enhance Frame 1 (idle ice crack) contrast so pale blue-grey fracture lines stand out on bright snow
      if (sliceRanges.length > 0) {
        const [fx0, fx1] = sliceRanges[0];
        const f0Data = octx.getImageData(fx0, 0, fx1 - fx0 + 1, h);
        const fd = f0Data.data;
        for (let i = 0; i < fd.length; i += 4) {
          const a = fd[i + 3];
          if (a === 0) continue;
          // Deepen pale ice-crack lines into crisp cool slate while keeping soft outer feathering
          fd[i]     = Math.max(28, Math.round(fd[i] * 0.56));
          fd[i + 1] = Math.max(38, Math.round(fd[i + 1] * 0.62));
          fd[i + 2] = Math.max(54, Math.round(fd[i + 2] * 0.72));
          fd[i + 3] = Math.min(255, Math.round(a * 1.85));
        }
        octx.putImageData(f0Data, fx0, 0);
      }

      // Refresh pixel buffer after Frame 1 contrast boost and locate each frame's horizontal crack horizon
      const updatedData = octx.getImageData(0, 0, w, h).data;
      const frameMeta = sliceRanges.map(([x0, x1]) => {
        let minY = h, maxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = x0; x <= x1; x++) {
            if (updatedData[(y * w + x) * 4 + 3] > 20) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxY < minY) { minY = 0; maxY = h - 1; }

        // Widest horizontal row in the lower half of the sprite = the ground crack horizon
        const searchStartY = Math.floor(minY + (maxY - minY) * 0.45);
        let crackHorizonY = Math.round((minY + maxY) * 0.5);
        let widestSpan = -1;
        for (let y = searchStartY; y <= maxY; y++) {
          let rowMinX = x1 + 1, rowMaxX = x0 - 1;
          for (let x = x0; x <= x1; x++) {
            if (updatedData[(y * w + x) * 4 + 3] > 28) {
              if (x < rowMinX) rowMinX = x;
              if (x > rowMaxX) rowMaxX = x;
            }
          }
          const span = rowMaxX - rowMinX;
          if (span > widestSpan) {
            widestSpan = span;
            crackHorizonY = y;
          }
        }

        return {
          x0,
          x1,
          minY,
          maxY,
          aboveCrack: Math.max(1, crackHorizonY - minY),
          belowCrack: Math.max(1, maxY - crackHorizonY)
        };
      });

      const maxAboveCrack = Math.max(...frameMeta.map(m => m.aboveCrack), 12);
      const maxBelowCrack = Math.max(...frameMeta.map(m => m.belowCrack), 6);
      const unifiedH = maxAboveCrack + maxBelowCrack + 1;

      const canvases = frameMeta.map(({ x0, x1, minY, maxY, aboveCrack }) => {
        const sw = Math.max(1, x1 - x0 + 1);
        const sh = Math.max(1, maxY - minY + 1);
        const c = document.createElement("canvas");
        c.width = sw;
        c.height = unifiedH;
        const dstY = maxAboveCrack - aboveCrack;
        c.getContext("2d").drawImage(off, x0, minY, sw, sh, 0, dstY, sw, sh);
        return c;
      });

      entry.frames = {
        idle:    canvases[0],
        emerge1: canvases[1],
        emerge2: canvases[2],
        reach:   canvases[3],
        strike:  canvases[4]
      };
      entry.loaded = true;
    } catch (_) {}
  }

  function tryNext() {
    if (srcIdx >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIdx++];
  }

  entry.img.onload = () => processSheet(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

// Extracts the 3 treasure chest icons side-by-side from Stages/001/treasure.jpeg into separate cropped canvases
function loadTreasureSheetSprite(sources) {
  const entry = { img: new Image(), items: [], loaded: false };
  let srcIndex = 0;

  function cropSlice(off, d, w, h, xStart, xEnd) {
    let minX = xEnd, maxX = xStart, minY = h, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = xStart; x <= xEnd; x++) {
        if (d[(y * w + x) * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return null;
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    c.getContext("2d").drawImage(off, minX, minY, cw, ch, 0, 0, cw, ch);
    return c;
  }

  function processSheet(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    try {
      const imgData = octx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const bgR = d[0], bgG = d[1], bgB = d[2];
      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isBgPixel = (idx) => {
        const p = idx * 4;
        if (d[p + 3] === 0) return true;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        const isNearWhite = r > 236 && g > 236 && b > 236;
        return dist < 24 || isNearWhite;
      };

      for (let x = 0; x < w; x++) {
        const topIdx = x;
        const botIdx = (h - 1) * w + x;
        if (!visited[topIdx] && isBgPixel(topIdx)) { visited[topIdx] = 1; queue[tail++] = topIdx; }
        if (!visited[botIdx] && isBgPixel(botIdx)) { visited[botIdx] = 1; queue[tail++] = botIdx; }
      }
      for (let y = 1; y < h - 1; y++) {
        const leftIdx = y * w;
        const rightIdx = y * w + (w - 1);
        if (!visited[leftIdx] && isBgPixel(leftIdx)) { visited[leftIdx] = 1; queue[tail++] = leftIdx; }
        if (!visited[rightIdx] && isBgPixel(rightIdx)) { visited[rightIdx] = 1; queue[tail++] = rightIdx; }
      }

      while (head < tail) {
        const idx = queue[head++];
        d[idx * 4 + 3] = 0;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && !visited[idx - 1] && isBgPixel(idx - 1)) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
        if (x + 1 < w && !visited[idx + 1] && isBgPixel(idx + 1)) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
        if (y > 0 && !visited[idx - w] && isBgPixel(idx - w)) { visited[idx - w] = 1; queue[tail++] = idx - w; }
        if (y + 1 < h && !visited[idx + w] && isBgPixel(idx + w)) { visited[idx + w] = 1; queue[tail++] = idx + w; }
      }

      octx.putImageData(imgData, 0, 0);

      const colHasInk = new Uint8Array(w);
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          if (d[(y * w + x) * 4 + 3] > 24) {
            colHasInk[x] = 1;
            break;
          }
        }
      }

      const rawSegments = [];
      let segStart = -1;
      for (let x = 0; x < w; x++) {
        if (colHasInk[x] && segStart === -1) {
          segStart = x;
        } else if (!colHasInk[x] && segStart !== -1) {
          if (x - segStart >= 16) rawSegments.push([segStart, x - 1]);
          segStart = -1;
        }
      }
      if (segStart !== -1 && w - segStart >= 16) {
        rawSegments.push([segStart, w - 1]);
      }

      const extracted = [];
      if (rawSegments.length === 3) {
        for (const [sx, ex] of rawSegments) {
          const itemCanvas = cropSlice(off, d, w, h, sx, ex);
          if (itemCanvas) extracted.push(itemCanvas);
        }
      } else {
        const thirdW = Math.floor(w / 3);
        for (let k = 0; k < 3; k++) {
          const sx = k * thirdW;
          const ex = k === 2 ? w - 1 : (k + 1) * thirdW - 1;
          const itemCanvas = cropSlice(off, d, w, h, sx, ex);
          if (itemCanvas) extracted.push(itemCanvas);
        }
      }

      if (extracted.length > 0) {
        entry.items = extracted;
        entry.loaded = true;
        return;
      }
    } catch (_) {}

    const thirdW = Math.floor(w / 3);
    for (let k = 0; k < 3; k++) {
      const c = document.createElement("canvas");
      c.width = thirdW;
      c.height = h;
      c.getContext("2d").drawImage(img, k * thirdW, 0, thirdW, h, 0, 0, thirdW, h);
      entry.items.push(c);
    }
    entry.loaded = true;
  }

  function tryNextSource() {
    if (srcIndex >= sources.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = sources[srcIndex++];
  }

  entry.img.onload = () => processSheet(entry.img);
  entry.img.onerror = () => tryNextSource();
  tryNextSource();
  return entry;
}

function loadOptionalImage(src) {
  const img = new Image();
  img.loaded = false;
  img.onload = () => { img.loaded = true; };
  img.onerror = () => { img.loaded = false; };
  img.src = src;
  return img;
}

const CHAR_LAYERS = {
  base:       loadKeyedSprite("./char/normal_char.jpg", true, true),
  blind:      loadKeyedSprite("./char/blind.jpeg", true, true),
  deaf:       loadKeyedSprite("./char/deaf.jpeg", true, true),
  prosthesis: loadKeyedSprite("./char/prosthesis.jpeg", true, true),
  tremor:     loadKeyedSprite("./char/tremor.jpeg", true, true),
  asthma:     loadKeyedSprite("./char/asthma.jpeg", true, true)
};

const TRAIT_BODY_ZONES = {
  blind:      [0.505, 0.14, 0.125, 0.09],
  deaf:       [0.380, 0.14, 0.125, 0.13],
  asthma:     [0.240, 0.34, 0.400, 0.32],
  tremor:     [0.160, 0.36, 0.460, 0.34],
  prosthesis: [0.160, 0.64, 0.720, 0.36]
};

function loadGroundEnemySprite(sources, fallbackOrRatio = 0.785, maybeRatio = 0.785) {
  const srcList = Array.isArray(sources)
    ? sources
    : [sources, fallbackOrRatio].filter(s => typeof s === "string");
  const floorCutoffRatio = typeof fallbackOrRatio === "number" ? fallbackOrRatio : maybeRatio;

  const entry = { img: new Image(), canvas: null, loaded: false };
  let srcIdx = 0;

  function processImage(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0);

    const floorCutoffY = Math.floor(h * floorCutoffRatio);
    if (floorCutoffY < h) {
      octx.clearRect(0, floorCutoffY, w, h - floorCutoffY);
    }

    let minX = w, minY = floorCutoffY, maxX = 0, maxY = 0;
    try {
      const imgData = octx.getImageData(0, 0, w, floorCutoffY);
      const d = imgData.data;
      const bgR = d[0], bgG = d[1], bgB = d[2];

      for (let y = 0; y < floorCutoffY; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (d[i + 3] === 0) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
          const isNearWhite = r > 232 && g > 232 && b > 232;

          if (dist < 28 || isNearWhite) {
            d[i + 3] = 0;
          } else {
            if (dist < 46) d[i + 3] = Math.round(((dist - 28) / 18) * 255);
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      octx.putImageData(imgData, 0, 0);

      if (maxX > minX && maxY > minY) {
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const cropped = document.createElement("canvas");
        cropped.width = cropW;
        cropped.height = cropH;
        cropped.getContext("2d").drawImage(off, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        entry.canvas = cropped;
        entry.loaded = true;
        return;
      }
    } catch (_) {}

    entry.canvas = off;
    entry.loaded = true;
  }

  function tryNext() {
    if (srcIdx >= srcList.length) {
      entry.loaded = false;
      return;
    }
    entry.img.src = srcList[srcIdx++];
  }

  entry.img.onload = () => processImage(entry.img);
  entry.img.onerror = () => tryNext();
  tryNext();
  return entry;
}

const EXTRA_SPRITES = {
  giant:        loadGroundEnemySprite("./char/giant.jpeg", "./char/giant.png", 0.785),
  giantAxe:     loadOptionalImage("./char/giant_axe.png"),
  blade:        loadGroundEnemySprite("./char/blade.jpeg", "./char/blade_enemy.png", 0.785),
  knifer:       loadGroundEnemySprite(
    ["./char/knifer.png", "./char/knifer.jpg", "./char/knifer.jpeg"],
    1.0
  ),
  bowman:       loadBowmanSpriteSheet([
    "./char/bowman.png",
    "./char/bowman.jpg",
    "./char/bowman.jpeg"
  ]),
  wolf:         loadWolfSpriteSheet([
    "./char/wolf.png",
    "./char/wolf.jpg",
    "./char/wolf.jpeg"
  ], false),
  alpha_wolf:   loadWolfSpriteSheet([
    "./char/alpha_wolf.png",
    "./char/alpha_wolf.jpg",
    "./char/alpha_wolf.jpeg"
  ], true),
  yeti_hand:    loadYetiHandSpriteSheet([
    "./char/yeti_hand.png",
    "./char/yeti_hand.jpg",
    "./char/yeti_hand.jpeg"
  ]),
  alien:        loadGroundEnemySprite("./char/alien.png", "./char/alien.jpeg", 0.90),
  hat:          loadGroundEnemySprite("./char/hat.png", "./char/hat.jpeg", 1.0),
  cannonball:   loadSpriteFloodFill("./char/cannonball.png", "./char/cannonball.jpeg"),
  chicken:      loadOptionalImage("./char/chicken.png"),
  bone:         loadOptionalImage("./char/bone.png"),
  crown:        loadOptionalImage("./char/crown.png"),
  treasure:     loadOptionalImage("./char/treasure.png"),
  treasureSheet: loadTreasureSheetSprite([
    "./Stages/001/treasure.jpeg",
    "./stage/001/treasure.jpeg",
    "./Stages/001/treasure.jpg",
    "./Stages/001/treasure.png"
  ])
};

// Loads background templates trying .jpg / .jpeg / .png automatically
function loadImageWithExtFallback(basePathNoExt, exts = [".jpg", ".jpeg", ".png"]) {
  const img = new Image();
  img.loaded = false;
  let idx = 0;

  function tryLoad() {
    if (idx >= exts.length) {
      img.loaded = false;
      return;
    }
    img.src = `${basePathNoExt}${exts[idx++]}`;
  }

  img.onload = () => { img.loaded = true; };
  img.onerror = () => tryLoad();
  tryLoad();
  return img;
}

const STAGE_001_BG_TEMPLATES = {
  bg001: loadImageWithExtFallback("./Stages/001/bg/bg001"),
  bg002: loadImageWithExtFallback("./Stages/001/bg/bg002"),
  bg003: loadImageWithExtFallback("./Stages/001/bg/bg003")
};

const STAGE_002_BG_TEMPLATES = {
  bg001: loadImageWithExtFallback("./Stages/002/bg/bg001"),
  bg002: loadImageWithExtFallback("./Stages/002/bg/bg002"),
  bg003: loadImageWithExtFallback("./Stages/002/bg/bg003"),
  bg004: loadImageWithExtFallback("./Stages/002/bg/bg004")
};

const STAGE_002_PATH2_SPRITE = loadSnowPath2Sprite([
  "./Stages/002/path2.png",
  "./Stages/002/path2.jpg",
  "./Stages/002/path2.jpeg"
]);

const STAGE_002_PATH_SPRITE = loadSnowPathSprite([
  "./Stages/002/path.png",
  "./Stages/002/path.jpg",
  "./Stages/002/path.jpeg"
]);

// Exercise Book Catalog for the Horizontal Shifting Ring Menu (BOOK_SELECT)
const STAGE_BOOKS = [
  {
    id: "001",
    bookNo: "BOOK 01",
    titleEn: "INK RUINS",
    titleZh: "墨跡遺跡",
    titleJp: "インク遺跡",
    subtitle: "FLAT STONE & LADDERS • NORMAL GRIP",
    themeColor: "#f472b6",
    accentColor: "#1e293b",
    cover: loadBookCoverSprite([
      "./Stages/001/book.jpg",
      "./Stages/001/book.jpeg",
      "./Stages/001/book.png"
    ], "pink")
  },
  {
    id: "002",
    bookNo: "BOOK 02",
    titleEn: "SNOW PEAK",
    titleZh: "雪山攀登",
    titleJp: "雪山クライム",
    subtitle: "SLOPES • SLIPPERY SNOW • BOTTOMLESS CHASMS",
    themeColor: "#b48a60",
    accentColor: "#991b1b",
    cover: loadBookCoverSprite([
      "./Stages/002/book.jpg",
      "./Stages/002/book.jpeg",
      "./Stages/002/book.png"
    ], "brown")
  }
];

// Two-layer snowfall particle pools for Stage 002:
// layer1 -> drawn between background and landscape+chars
// layer2 -> drawn lightly in front of landscape+chars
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
    const floorSolid = scr.solids.find(s => s.w > 80 && s.y > 120 && sampleX >= s.x && sampleX <= s.x + s.w);
    if (floorSolid) return floorSolid.y;
  }
  return fallbackY;
}

function ensureStartScreenAlien(scr) {
  if (!scr) return;
  if (!scr.bgTemplate) scr.bgTemplate = "bg001";
  scr.enemies = (scr.enemies || []).filter(e => e.kind !== "blade" && e.kind !== "alien");
  scr.pickups = (scr.pickups || []).filter(p => p.type !== "hat");

  const alienX = 560;
  const fallbackY = (typeof H === "number" ? H - 34 : 587);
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

if (typeof STAGE_001_DEFAULT !== "undefined") {
  STAGE_001_DEFAULT.stageName = "RUIN CAVE";
  STAGE_001_DEFAULT.bgm = "music/music001.mp3";
  if (Array.isArray(STAGE_001_DEFAULT.screens)) {
    ensureStartScreenAlien(STAGE_001_DEFAULT.screens[0]);
  }
}
if (typeof stageManager !== "undefined" && stageManager.data) {
  stageManager.data.stageName = "RUIN CAVE";
  if (!stageManager.data.bgm) stageManager.data.bgm = "music/music001.mp3";
  if (Array.isArray(stageManager.data.screens)) {
    ensureStartScreenAlien(stageManager.data.screens[0]);
  }
}

function createStage001BgmAudio(src = "./Stages/001/music/music001.mp3") {
  const audio = new Audio(src);
  audio.loop = true;
  audio.volume = BGM_MASTER_VOLUME;
  return audio;
}

if (typeof stageManager !== "undefined" && !stageManager.bgmAudio) {
  stageManager.bgmAudio = createStage001BgmAudio("./Stages/001/music/music001.mp3");
}

function resolveStageBgmPath(stageFolder, bgmField) {
  if (!bgmField) return `${stageFolder}/music/music001.mp3`;
  const clean = String(bgmField).replace(/^\.?\//, "");
  if (clean.startsWith("Stages/") || clean.startsWith("BGM/")) return `./${clean}`;
  if (clean.includes("/")) return `${stageFolder}/${clean}`;
  return `${stageFolder}/music/${clean}`;
}

async function initStage001() {
  stageManager.stageFolder = "./Stages/001";
  try {
    const res = await fetch(`${stageManager.stageFolder}/stage.json`, { cache: "no-store" });
    if (res.ok) {
      const parsed = await res.json();
      if (parsed && Array.isArray(parsed.screens) && parsed.screens.length > 0) {
        stageManager.data = {
          ...STAGE_001_DEFAULT,
          ...parsed,
          stageName: parsed.stageName || parsed.title || "RUIN CAVE",
          bgm: parsed.bgm || "music/music001.mp3"
        };
      }
    }
  } catch (_) {}

  if (stageManager.data) {
    if (!stageManager.data.stageName) stageManager.data.stageName = "RUIN CAVE";
    if (!stageManager.data.bgm) stageManager.data.bgm = "music/music001.mp3";
    if (Array.isArray(stageManager.data.screens)) {
      ensureStartScreenAlien(stageManager.data.screens[0]);
    }
  }
  if (typeof game !== "undefined" && game.activeScreen && game.roomType === "START" && game.transitions === 0 && !hero.hasMissileHat) {
    ensureStartScreenAlien(game.activeScreen);
  }

  stageManager.bgImages = {};
  stageManager.data.screens.forEach((scr, idx) => {
    const key = scr.id || scr.file || String(idx);
    const imgFile = scr.image || scr.file;
    if (imgFile) {
      stageManager.bgImages[key] = loadOptionalImage(`${stageManager.stageFolder}/${imgFile}`);
    }
  });

  const resolvedBgmSrc = resolveStageBgmPath(stageManager.stageFolder, stageManager.data?.bgm);
  if (!stageManager.bgmAudio) {
    stageManager.bgmAudio = createStage001BgmAudio(resolvedBgmSrc);
  } else if (!stageManager.bgmAudio.src.endsWith(resolvedBgmSrc.replace(/^\.\//, ""))) {
    stageManager.bgmAudio.pause();
    stageManager.bgmAudio = createStage001BgmAudio(resolvedBgmSrc);
  }
  SFX.syncBgm();
}

function createTitleBgmAudio() {
  const audio = new Audio("./BGM/char_select.mp3");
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
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.syncBgm();
  },
  syncBgm() {
    const stageBgm = typeof stageManager !== "undefined" ? stageManager.bgmAudio : null;
    const titleBgm = this.selectBgm;
    const state = typeof game !== "undefined" ? game.state : "SELECT";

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
        const traitScale = (typeof hero !== "undefined" && hero.stats?.bgmVolumeScale != null)
          ? hero.stats.bgmVolumeScale
          : 1.0;
        stageBgm.volume = Math.max(0, Math.min(1, BGM_MASTER_VOLUME * traitScale));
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
    const deafMult = hero.traits.deaf ? (hero.stats?.sfxGainMultiplier ?? 0.30) : 1.0;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * (hero.traits.deaf ? 0.68 : 1), t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);

    const finalGain = Math.min(1.8, gainVal * deafMult * SFX_MASTER_GAIN);
    gain.gain.setValueAtTime(finalGain, t);

    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  },

  playWolfHowl() {
    if (this.muted || !this.ctx) return;
    const deafMult = hero.traits.deaf ? (hero.stats?.sfxGainMultiplier ?? 0.30) : 1.0;
    const pitchScale = hero.traits.deaf ? 0.72 : 1.0;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(210 * pitchScale, t);
    osc.frequency.exponentialRampToValueAtTime(470 * pitchScale, t + 0.32);
    osc.frequency.exponentialRampToValueAtTime(340 * pitchScale, t + 0.72);

    const peakGain = Math.min(1.8, 0.10 * deafMult * SFX_MASTER_GAIN);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(peakGain, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.76);
  },

  playVictoryFanfare() {
    if (this.muted || !this.ctx) return;
    const deafMult = hero.traits.deaf ? (hero.stats?.sfxGainMultiplier ?? 0.30) : 1.0;
    const notes = [
      { f: 523.25, t: 0.00, d: 0.14 },
      { f: 659.25, t: 0.14, d: 0.14 },
      { f: 783.99, t: 0.28, d: 0.14 },
      { f: 1046.5, t: 0.42, d: 0.32 },
      { f: 783.99, t: 0.78, d: 0.16 },
      { f: 1046.5, t: 0.96, d: 0.62 }
    ];
    const now = this.ctx.currentTime;
    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.f * (hero.traits.deaf ? 0.85 : 1), now + n.t);
      gain.gain.setValueAtTime(Math.min(1.6, 0.11 * deafMult * SFX_MASTER_GAIN), now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d);
    }
  }
};

SFX.syncBgm();
["pointerdown", "keydown"].forEach((evt) => {
  window.addEventListener(evt, () => SFX.unlock(), { passive: true });
});
setInterval(() => SFX.syncBgm(), 250);

initTraitsJson();
initStage001();
