// js/dev-next-room.js — Temporary room-skip & live FPS readout helper for testing.
// Remove this <script> tag from index.html when deploying for production.
(() => {
  "use strict";

  const BTN = { w: 110, h: 24, marginRight: 18, yLandscape: 74, yPortrait: 102 };
  const FPS_BOX = { w: 110, h: 22, gap: 6 };

  let hooked = false;
  let lastFrameTime = performance.now();
  let smoothedFps = 60;
  let minRecentFps = 60;
  let minResetTimer = performance.now();

  function sampleRenderedFrame() {
    const now = performance.now();
    const dt = now - lastFrameTime;
    lastFrameTime = now;

    if (dt > 0 && dt < 1000) {
      const instantFps = 1000 / dt;
      smoothedFps = smoothedFps * 0.88 + instantFps * 0.12;
      if (instantFps < minRecentFps) minRecentFps = instantFps;
    }

    if (now - minResetTimer >= 1500) {
      minRecentFps = smoothedFps;
      minResetTimer = now;
    }
  }

  function triggerAutoNextRoom() {
    if (typeof game === "undefined" || game.state !== "PLAY" || !game.activeScreen) return;
    if (game.roomType === "BOSS" && !game.bossDefeated) {
      game.bossDefeated = true;
    }
    if (typeof advanceToNextScreen === "function") {
      advanceToNextScreen();
    }
  }

  function getCanvasLogicalWidth() {
    if (typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait && PORTRAIT_VIEW.canvasW) {
      return PORTRAIT_VIEW.canvasW;
    }
    if (typeof canvas !== "undefined" && canvas && canvas.width) return canvas.width;
    return typeof W === "number" ? W : 984;
  }

  function getButtonRect() {
    const cw = getCanvasLogicalWidth();
    const isPortrait = typeof PORTRAIT_VIEW !== "undefined" && PORTRAIT_VIEW.isPortrait;
    return {
      x: cw - BTN.w - BTN.marginRight,
      y: isPortrait ? BTN.yPortrait : BTN.yLandscape,
      w: BTN.w,
      h: BTN.h
    };
  }

  function drawPillBox(x, y, w, h, borderColor, textColor, label, fontSize = 11) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, 4);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `bold ${fontSize}px "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 0.5);
    ctx.restore();
  }

  function drawFpsBadge(x, y) {
    if (typeof ctx === "undefined") return;
    const fpsVal = Math.max(0, Math.round(smoothedFps));
    const minVal = Math.max(0, Math.round(minRecentFps));
    const fpsColor = fpsVal >= 55 ? "#4ade80" : (fpsVal >= 35 ? "#facc15" : "#f87171");
    drawPillBox(x, y, FPS_BOX.w, FPS_BOX.h, fpsColor, fpsColor, `FPS:${fpsVal} MIN:${minVal}`, 10);
  }

  function drawDevOverlay() {
    if (typeof game === "undefined" || game.state !== "PLAY" || typeof ctx === "undefined") return;
    const { x, y, w, h } = getButtonRect();

    drawPillBox(x, y, w, h, "#38bdf8", "#38bdf8", "NEXT ROOM [N]", 11);
    drawFpsBadge(x, y + h + FPS_BOX.gap);

    if (Array.isArray(game.hudButtons)) {
      game.hudButtons.push({ x, y, w, h, onClick: triggerAutoNextRoom });
    }
  }

  function installHooks() {
    if (hooked || typeof window.drawHUD !== "function") return;
    hooked = true;

    if (typeof window.renderFrame === "function") {
      const origRenderFrame = window.renderFrame;
      window.renderFrame = function (...args) {
        sampleRenderedFrame();
        const result = origRenderFrame.apply(this, args);
        if (typeof game !== "undefined" && game.state !== "PLAY" && typeof ctx !== "undefined") {
          drawFpsBadge(8, 8);
        }
        return result;
      };
    }

    const origDrawHUD = window.drawHUD;
    window.drawHUD = function (...args) {
      const result = origDrawHUD.apply(this, args);
      drawDevOverlay();
      return result;
    };

    if (typeof window.drawPortraitHUD === "function") {
      const origDrawPortraitHUD = window.drawPortraitHUD;
      window.drawPortraitHUD = function (...args) {
        const result = origDrawPortraitHUD.apply(this, args);
        drawDevOverlay();
        return result;
      };
    }

    if (typeof canvas !== "undefined" && canvas) {
      canvas.addEventListener("touchstart", (e) => {
        if (typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen()) return;
        if (typeof game === "undefined" || game.state !== "PLAY" || !e.changedTouches?.length) return;

        const t = e.changedTouches[0];
        const rect = canvas.getBoundingClientRect();
        const cw = (typeof canvas !== "undefined" && canvas.width) ? canvas.width : (typeof W === "number" ? W : 984);
        const ch = (typeof canvas !== "undefined" && canvas.height) ? canvas.height : (typeof H === "number" ? H : 621);
        const cx = ((t.clientX - rect.left) / rect.width) * cw;
        const cy = ((t.clientY - rect.top) / rect.height) * ch;
        const b = getButtonRect();

        if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
          triggerAutoNextRoom();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }, { capture: true, passive: false });
    }

    window.addEventListener("keydown", (e) => {
      if (typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen()) return;
      if (e.code === "KeyN" && typeof game !== "undefined" && game.state === "PLAY") {
        triggerAutoNextRoom();
      }
    });
  }

  installHooks();
  if (!hooked) {
    window.addEventListener("load", installHooks, { once: true });
  }
})();
