// js/dev-next-room.js — Temporary room-skip & live FPS readout helper for testing.
// Remove its <script> tag from index.html when done testing.
(() => {
  "use strict";

  const BTN = { w: 110, h: 24, marginRight: 18, y: 56 };
  const FPS_BOX = { w: 110, h: 22, gap: 6 };
  let hooked = false;

  // Smoothed FPS tracking via requestAnimationFrame
  let lastFrameTime = performance.now();
  let smoothedFps = 60;
  let minRecentFps = 60;
  let minResetTimer = performance.now();

  function trackFps(now) {
    const dt = now - lastFrameTime;
    lastFrameTime = now;

    if (dt > 0 && dt < 1000) {
      const instantFps = 1000 / dt;
      smoothedFps = smoothedFps * 0.9 + instantFps * 0.1;

      if (instantFps < minRecentFps) {
        minRecentFps = instantFps;
      }
    }

    // Refresh the 1-second low-water mark every 1.5s so dips are easy to spot
    if (now - minResetTimer >= 1500) {
      minRecentFps = smoothedFps;
      minResetTimer = now;
    }

    requestAnimationFrame(trackFps);
  }
  requestAnimationFrame(trackFps);

  function triggerAutoNextRoom() {
    if (typeof game === "undefined" || game.state !== "PLAY" || !game.activeScreen) return;
    if (game.roomType === "BOSS" && !game.bossDefeated) {
      game.bossDefeated = true;
    }
    if (typeof advanceToNextScreen === "function") {
      advanceToNextScreen();
    }
  }

  function getButtonRect() {
    const worldWidth = typeof W === "number" ? W : 984;
    return {
      x: worldWidth - BTN.w - BTN.marginRight,
      y: BTN.y,
      w: BTN.w,
      h: BTN.h
    };
  }

  function drawDevOverlay() {
    if (typeof game === "undefined" || game.state !== "PLAY" || typeof ctx === "undefined") return;
    const { x, y, w, h } = getButtonRect();

    ctx.save();

    // 1. NEXT ROOM [N] button
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, 4);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("NEXT ROOM [N]", x + w * 0.5, y + h * 0.5 + 0.5);

    // 2. Live FPS & 1.5s Min FPS readout directly underneath
    const fpsY = y + h + FPS_BOX.gap;
    const fpsVal = Math.round(smoothedFps);
    const minVal = Math.round(minRecentFps);
    const fpsColor = fpsVal >= 55 ? "#4ade80" : fpsVal >= 42 ? "#facc15" : "#f87171";

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = fpsColor;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, fpsY, FPS_BOX.w, FPS_BOX.h, 4);
    } else {
      ctx.rect(x, fpsY, FPS_BOX.w, FPS_BOX.h);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fpsColor;
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillText(`FPS:${fpsVal} MIN:${minVal}`, x + FPS_BOX.w * 0.5, fpsY + FPS_BOX.h * 0.5 + 0.5);

    ctx.restore();

    if (Array.isArray(game.hudButtons)) {
      game.hudButtons.push({ x, y, w, h, onClick: triggerAutoNextRoom });
    }
  }

  function installHooks() {
    if (hooked || typeof window.drawHUD !== "function") return;
    hooked = true;

    const origDrawHUD = window.drawHUD;
    window.drawHUD = function (...args) {
      const result = origDrawHUD.apply(this, args);
      drawDevOverlay();
      return result;
    };

    if (typeof canvas !== "undefined" && canvas) {
      canvas.addEventListener("touchstart", (e) => {
        if (typeof ScoreboardUI !== "undefined" && ScoreboardUI.isOpen()) return;
        if (typeof game === "undefined" || game.state !== "PLAY" || !e.changedTouches?.length) return;

        const t = e.changedTouches[0];
        const rect = canvas.getBoundingClientRect();
        const worldWidth = typeof W === "number" ? W : 984;
        const worldHeight = typeof H === "number" ? H : 621;
        const cx = ((t.clientX - rect.left) / rect.width) * worldWidth;
        const cy = ((t.clientY - rect.top) / rect.height) * worldHeight;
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
