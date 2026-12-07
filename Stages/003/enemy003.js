// Stages/003/enemy003.js // Updated: 2026-12-06 (Per-Enemy Hook for stepEnemy003 + Mouth Bite + Poison)
"use strict";

const BOOK003_SNAKE_CFG = {
  biteDamage: 8,
  speedRatio: 0.72,      // Slightly slower than hunter walk speed
  detectRangeX: 430,
  sameFloorTolY: 78,
  alertDuration: 0.26,
  biteCooldown: 1.05,
  mouthW: 22,
  mouthH: 18
};

function getSnakeMouthHitbox003(e) {
  const mw = BOOK003_SNAKE_CFG.mouthW;
  const mh = BOOK003_SNAKE_CFG.mouthH;
  const mx = e.facing === -1 ? e.x : (e.x + e.w - mw);
  return {
    x: mx,
    y: e.y + 2,
    w: mw,
    h: mh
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

function stepSnakeEnemy003(e, scr, atkMult = 1, playerSawEnemy = false) {
  if (!e || e.kind !== "snake") return false;
  if (!e.alive) return true;

  const dt = 1 / 60;
  if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - dt);
  if (e.biteCooldown > 0) e.biteCooldown = Math.max(0, e.biteCooldown - dt);

  if ((e.stunTimer || 0) > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.mouthBox = getSnakeMouthHitbox003(e);
    return true;
  }

  if (typeof hero === "undefined" || !hero) return true;

  const playerWalk = Math.max(120, Number(hero.stats?.walkSpeed) || 170);
  const crawlSpeed = playerWalk * BOOK003_SNAKE_CFG.speedRatio;
  const heroBox = { x: hero.x, y: hero.y, w: hero.w || 36, h: hero.h || 54 };
  const heroCx = heroBox.x + heroBox.w * 0.5;
  const heroFootY = heroBox.y + heroBox.h;

  const snakeCx = e.x + e.w * 0.5;
  const snakeFootY = e.y + e.h;
  const sameFloor = Math.abs(heroFootY - snakeFootY) <= BOOK003_SNAKE_CFG.sameFloorTolY;
  const distX = Math.abs(heroCx - snakeCx);

  if (e.state === "COILED") {
    e.vx = 0;
    if (sameFloor && distX <= BOOK003_SNAKE_CFG.detectRangeX) {
      e.facing = heroCx < snakeCx ? -1 : 1;
      e.state = "ALERT";
      e.stateTimer = BOOK003_SNAKE_CFG.alertDuration;
    }
  } else if (e.state === "ALERT") {
    e.vx = 0;
    e.facing = heroCx < snakeCx ? -1 : 1;
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.state = "CRAWL";
    }
  } else {
    // CRAWL state: slithers toward player along the narrow platform
    e.animTimer = (e.animTimer || 0) + dt;
    if (sameFloor) {
      if (Math.abs(heroCx - snakeCx) > 8) {
        e.facing = heroCx < snakeCx ? -1 : 1;
      }
      e.vx = e.facing * crawlSpeed;
      e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x + e.vx * dt));
    } else {
      // Player dropped to another floor; coil back up
      e.vx = 0;
      e.state = "COILED";
    }
  }

  e.mouthBox = getSnakeMouthHitbox003(e);

  // Mouth-only bite collision: deals 8 damage and inflicts poison status
  if (
    e.state !== "COILED" &&
    e.biteCooldown <= 0 &&
    (hero.invulnTimer || 0) <= 0 &&
    typeof game !== "undefined" &&
    game.state === "PLAY" &&
    rectsOverlap003(e.mouthBox, heroBox)
  ) {
    e.biteCooldown = BOOK003_SNAKE_CFG.biteCooldown;
    const dmg = Math.max(1, Math.round(BOOK003_SNAKE_CFG.biteDamage * (Number.isFinite(atkMult) ? atkMult : 1)));
    const kbX = (heroCx < snakeCx ? -1 : 1) * 190;

    if (typeof damageHero === "function") {
      damageHero(dmg, kbX, -170, 0.75);
    } else {
      hero.hp = Math.max(0, (hero.hp || 0) - dmg);
      hero.invulnTimer = 0.75;
      hero.vx = kbX;
      hero.vy = -170;
      if (hero.hp <= 0) {
        game.state = "GAMEOVER";
        if (typeof SFX !== "undefined" && typeof SFX.syncBgm === "function") {
          SFX.syncBgm();
        }
      }
    }

    if (typeof applyPoison003 === "function") {
      applyPoison003();
    } else {
      hero.poisoned = true;
      hero.poisonTickTimer = 15.0;
      hero.poisonTimer = 15.0;
    }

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
  }

  // Return true so shared js/physics.js skips generic body-contact damage on the snake's tail
  return true;
}
