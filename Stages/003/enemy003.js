// Stages/003/enemy003.js // Created: 2026-12-06 (Snake AI, Mouth Hitbox & 15s/3HP Poison)
"use strict";

const BOOK003_POISON_CFG = {
  tickInterval: 15.0, // Deals 3 HP every 15 seconds
  tickDamage: 3,
  snakeBiteDamage: 8,
  snakeSpeedRatio: 0.72 // Slightly slower than hunter walk speed
};

let _lastPoisonScreen003 = null;

function getSnakeMouthHitbox003(e) {
  const mouthW = 22;
  const mouthH = 18;
  const mx = e.facing === -1 ? e.x : (e.x + e.w - mouthW);
  return {
    x: mx,
    y: e.y + 2,
    w: mouthW,
    h: mouthH
  };
}

function rectsOverlap003(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function applyPoisonToHero003() {
  if (typeof hero === "undefined" || !hero) return;
  hero.poisoned = true;
  // Reset the 15s countdown rather than stacking damage
  hero.poisonTimer = BOOK003_POISON_CFG.tickInterval;
}

function updateHeroPoison003(scr, dt) {
  if (typeof hero === "undefined" || !hero) return;

  // Entering a new floor/room cures active poison and triggers the banner
  if (scr && _lastPoisonScreen003 && scr !== _lastPoisonScreen003) {
    if (hero.poisoned) {
      hero.poisoned = false;
      hero.poisonTimer = 0;
      scr.poisonHealedBannerTimer = 2.6;
      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
        SFX.beep(660, 0.14, "triangle", 0.08, 880);
      }
    }
  }
  _lastPoisonScreen003 = scr;

  if (scr && scr.poisonHealedBannerTimer > 0) {
    scr.poisonHealedBannerTimer = Math.max(0, scr.poisonHealedBannerTimer - dt);
  }

  if (!hero.poisoned || typeof game === "undefined" || game.state !== "PLAY") return;

  hero.poisonTimer = (Number.isFinite(hero.poisonTimer) ? hero.poisonTimer : BOOK003_POISON_CFG.tickInterval) - dt;
  if (hero.poisonTimer <= 0) {
    hero.poisonTimer += BOOK003_POISON_CFG.tickInterval;
    hero.hp = Math.max(0, (hero.hp || 0) - BOOK003_POISON_CFG.tickDamage);

    if (Array.isArray(game.particles)) {
      for (let i = 0; i < 8; i++) {
        game.particles.push({
          x: hero.x + hero.w * 0.5 + (Math.random() - 0.5) * 18,
          y: hero.y + hero.h * 0.4 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 45,
          vy: -25 - Math.random() * 40,
          size: 4,
          color: "#4ade80",
          life: 0.55,
          maxLife: 0.55
        });
      }
    }

    if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
      SFX.beep(240, 0.12, "sawtooth", 0.07);
    }

    if (hero.hp <= 0) {
      game.state = "GAMEOVER";
      if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") {
        SFX.syncBgm();
      }
    }
  }
}

function stepBook003SnakesAndPoison(scr, dt = 1 / 60) {
  if (!scr) return;
  updateHeroPoison003(scr, dt);

  if (typeof hero === "undefined" || !hero) return;
  const playerWalk = Math.max(120, Number(hero.stats?.walkSpeed) || 170);
  const crawlSpeed = playerWalk * BOOK003_POISON_CFG.snakeSpeedRatio;
  const heroBox = { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 };
  const heroCx = heroBox.x + heroBox.w * 0.5;
  const heroFootY = heroBox.y + heroBox.h;

  for (const e of (scr.enemies || [])) {
    if (!e || !e.alive || e.kind !== "snake") continue;

    if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
    if (e.biteCooldown > 0) e.biteCooldown = Math.max(0, e.biteCooldown - dt);

    if ((e.stunTimer || 0) > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.mouthBox = getSnakeMouthHitbox003(e);
      continue;
    }

    const snakeCx = e.x + e.w * 0.5;
    const snakeFootY = e.y + e.h;
    const sameFloor = Math.abs(heroFootY - snakeFootY) <= 78;
    const distX = Math.abs(heroCx - snakeCx);

    if (e.state === "COILED") {
      e.vx = 0;
      if (sameFloor && distX <= 430) {
        e.facing = heroCx < snakeCx ? -1 : 1;
        e.state = "ALERT";
        e.stateTimer = 0.26;
      }
    } else if (e.state === "ALERT") {
      e.vx = 0;
      e.facing = heroCx < snakeCx ? -1 : 1;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = "CRAWL";
      }
    } else {
      // CRAWL state
      e.animTimer = (e.animTimer || 0) + dt;
      if (sameFloor) {
        if (Math.abs(heroCx - snakeCx) > 8) {
          e.facing = heroCx < snakeCx ? -1 : 1;
        }
        e.vx = e.facing * crawlSpeed;
        e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x + e.vx * dt));
      } else {
        // Player dropped to another floor; coil back up at current edge
        e.vx = 0;
        e.state = "COILED";
      }
    }

    e.mouthBox = getSnakeMouthHitbox003(e);

    // Mouth-only bite collision (8 damage + poison status)
    if (
      e.state !== "COILED" &&
      e.biteCooldown <= 0 &&
      (hero.invulnTimer || 0) <= 0 &&
      game.state === "PLAY" &&
      rectsOverlap003(e.mouthBox, heroBox)
    ) {
      e.biteCooldown = 1.05;
      hero.hp = Math.max(0, (hero.hp || 0) - BOOK003_POISON_CFG.snakeBiteDamage);
      hero.invulnTimer = 0.75;
      hero.vx = (heroCx < snakeCx ? -1 : 1) * 190;
      hero.vy = -170;
      applyPoisonToHero003();

      if (typeof SFX !== "undefined" && typeof SFX.beep === "function") {
        SFX.beep(190, 0.16, "sawtooth", 0.10);
      }

      if (Array.isArray(game.particles)) {
        for (let i = 0; i < 10; i++) {
          game.particles.push({
            x: e.mouthBox.x + e.mouthBox.w * 0.5,
            y: e.mouthBox.y + e.mouthBox.h * 0.5,
            vx: (Math.random() - 0.5) * 120,
            vy: -30 - Math.random() * 80,
            size: 4,
            color: i % 2 === 0 ? "#ef4444" : "#4ade80",
            life: 0.45,
            maxLife: 0.45
          });
        }
      }

      if (hero.hp <= 0) {
        game.state = "GAMEOVER";
        if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") {
          SFX.syncBgm();
        }
      }
    }
  }
}
