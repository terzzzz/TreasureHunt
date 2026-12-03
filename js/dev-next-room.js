// js/dev-next-room.js — Temporary room-skip helper for testing.
// Remove its <script> tag from index.html when done testing.
(() => {
  "use strict";

  const BTN = { w: 110, h: 24, marginRight: 18, y: 56 };
  let hooked = false;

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

  function drawNextRoomTestButton() {
    if (typeof game === "undefined" || game.state !== "PLAY" || typeof ctx === "undefined") return;
    const { x, y, w, h } = getButtonRect();

    ctx.save();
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
      drawNextRoomTestButton();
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
