// Stages/002/physics002.js // Book 002 (Snow Peak) Slopes, Weather, Eager Asset Decode & Enemy AI
"use strict";

const BOOK002_IMAGE_CACHE = (typeof window !== "undefined" && window.UB_IMAGE_CACHE)
  ? window.UB_IMAGE_CACHE
  : {};
if (typeof window !== "undefined") {
  window.UB_IMAGE_CACHE = BOOK002_IMAGE_CACHE;
}

function prewarmBook002Assets() {
  const paths = [
    "./Stages/002/coin.jpg",
    "./Stages/002/chicken.jpg",
    "./Stages/002/treasure.jpg",
    "./Stages/002/chest.jpg",
    "./Stages/002/bone.jpg",
    "./Stages/002/hat.jpg",
    "./Stages/002/wolf.jpg",
    "./Stages/002/alpha_wolf.jpg",
    "./Stages/002/bowman.jpg",
    "./Stages/002/yeti.jpg",
    "./Stages/002/yeti_hand.jpg",
    "./Stages/002/alien.jpg",
    "./coin.jpg",
    "./chicken.jpg",
    "./treasure.jpg",
    "./chest.jpg",
    "./bone.jpg",
    "./hat.jpg",
    "./alien.jpg"
  ];
  for (const src of paths) {
    if (BOOK002_IMAGE_CACHE[src]) continue;
    const img = new Image();
    img.decoding = "sync";
    img.src = src;
    if (typeof img.decode === "function") {
      img.decode().then(() => {
        if (typeof createImageBitmap === "function" && img.naturalWidth > 0) {
          createImageBitmap(img).then((bmp) => {
            img._decodedBitmap = bmp;
          }).catch(() => {});
        }
      }).catch(() => {});
    }
    BOOK002_IMAGE_CACHE[src] = img;
  }
}

// Pre-decode Book 002 JPGs immediately on script load
prewarmBook002Assets();

// Bowman Crossbow Tuning (Book 002 — Snow Peak)
const BOWMAN_SIGHT_RANGE = 350;
const BOWMAN_ARROW_SPEED = 110;
const BOWMAN_RELOAD_SEC = 4.5;

// Frost Wolf & Silver Alpha Wolf Tuning (Book 002 — Snow Peak)
const WOLF_SIGHT_RANGE = 320;
const WOLF_PATROL_SPEED = 78;
const WOLF_CHASE_SPEED = 168;
const ALPHA_WOLF_CHASE_SPEED = 182;
const WOLF_LEAP_VX = 255;
const WOLF_LEAP_VY = -345;
const ALPHA_WOLF_HOWL_CHANCE = 0.20;
const ALPHA_WOLF_HOWL_COOLDOWN = 7.0;
const ALPHA_WOLF_SUMMON_COUNT = 2;

// Yeti Boss Tuning (Book 002 — Snow Peak)
const YETI_POST_HIT_IDLE_SEC_002 = 2.0;
const YETI_WALK_SPEED = 42;
const YETI_CHASE_SPEED = 48;
const YETI_MELEE_REACH = 122;
const YETI_MELEE_COOLDOWN = 1.15;
const YETI_PUNCH_CHARGE_SPEED = 290;
const YETI_PUNCH_SLIDE_DAMP = 0.008;
const YETI_SUMMON_COOLDOWN = 3.6;
const YETI_MAX_ACTIVE_HANDS = 6;

const YETI_MELEE_FRAME_DURATIONS_002 = [0.12, 0.14, 0.11, 0.16, 0.13, 0.13];
const YETI_SUMMON_FRAME_DURATIONS_002 = [0.16, 0.18, 0.42, 0.18];

/**
 * Returns `true` when the active room or selected book belongs to Book `002` (Snow Peak).
 */
function isSnowStageActive002(scr) {
  const s = scr || game.activeScreen;
  return Boolean((s && s.stageId === "002") || game.stageId === "002");
}

/**
 * Identifies whether enemy entity `e` is Snow Peak's Abominable Yeti boss.
 */
function isSnowPeakYetiBoss002(e, scr) {
  if (!e) return false;
  if (e.kind === "yeti") return true;
  return Boolean(e.kind === "giant" && e.isBoss && isSnowStageActive002(scr));
}

/**
 * Evaluates the highest slope surface Y coordinate at horizontal position `x`, or `null` if none.
 */
function sampleSlopeFloorY002(scr, x) {
  if (!scr || !Array.isArray(scr.slopes) || scr.slopes.length === 0) return null;
  let bestY = null;
  for (const sl of scr.slopes) {
    if (x >= sl.x1 && x <= sl.x2 && sl.x2 > sl.x1) {
      const t = (x - sl.x1) / (sl.x2 - sl.x1);
      const y = sl.y1 + t * (sl.y2 - sl.y1);
      if (bestY === null || y < bestY) bestY = y;
    }
  }
  return bestY;
}

/**
 * Probes the hero's center and foot edges against `scr.slopes`, returning `{ y, grade }`
 * for the highest contacting slope or `null` if not on a slope.
 */
function getHeroFootSlopeInfo002(scr) {
  if (!scr || !Array.isArray(scr.slopes) || scr.slopes.length === 0) return null;
  const cx = hero.x + hero.w * 0.5;
  const probes = [cx, hero.x + 8, hero.x + hero.w - 8];
  let highestY = null;
  let activeSlope = null;

  for (const px of probes) {
    for (const sl of scr.slopes) {
      if (px >= sl.x1 && px <= sl.x2 && sl.x2 > sl.x1) {
        const t = (px - sl.x1) / (sl.x2 - sl.x1);
        const y = sl.y1 + t * (sl.y2 - sl.y1);
        if (highestY === null || y < highestY) {
          highestY = y;
          activeSlope = sl;
        }
      }
    }
  }
  if (highestY === null) return null;
  const grade = (activeSlope.y2 - activeSlope.y1) / Math.max(1, activeSlope.x2 - activeSlope.x1);
  return { y: highestY, grade };
}

/**
 * Applies Book 002 snow-physics acceleration, ice-friction deceleration, and slope grade assist
 * to `hero.vx`.
 */
function applyHeroMovement002(scr, moveDir, walkSpeed) {
  if (hero.grounded) {
    const slopeInfo = getHeroFootSlopeInfo002(scr);
    const slopeGrade = slopeInfo ? slopeInfo.grade : 0;
    const slopeAssist = moveDir !== 0 ? (1 + Math.max(-0.08, Math.min(0.12, moveDir * slopeGrade * 0.25))) : 1;
    const targetVx = moveDir * walkSpeed * slopeAssist;

    if (moveDir !== 0) {
      const reversing = (hero.vx * moveDir) < -10;
      const accelRate = reversing ? 11.5 : 14.5;
      const blend = 1 - Math.exp(-accelRate * DT);
      hero.vx += (targetVx - hero.vx) * blend;
    } else {
      hero.vx *= Math.exp(-8.2 * DT);
      if (Math.abs(hero.vx) < 6) hero.vx = 0;
    }
  } else if (moveDir !== 0) {
    const airBlend = 1 - Math.exp(-10.0 * DT);
    hero.vx += (moveDir * walkSpeed - hero.vx) * airBlend;
  } else {
    hero.vx *= Math.exp(-1.8 * DT);
  }
}

/**
 * Advances Book 002 falling snow weather particles, asset pre-decoding, and instant room zoom snap.
 */
function stepWeather002(scr) {
  if (!isSnowStageActive002(scr)) return;
  if (scr && !scr._zoomSnapped002) {
    scr._zoomSnapped002 = true;
    prewarmBook002Assets();
    if (typeof snapCameraZoomAndPosition === "function") {
      snapCameraZoomAndPosition(scr);
    }
  }
  if (typeof enforceRoomBounds === "function") {
    enforceRoomBounds(scr);
  }
  if (typeof SNOW_SYSTEM === "undefined") return;
  const bgName = scr?.bgTemplate || "bg001";
  const wind = (bgName === "bg003" || bgName === "bg004") ? -18 : -6;
  SNOW_SYSTEM.step(DT, game.worldW, game.worldH, wind);
}

/**
 * Transitions a dormant `yeti_hand` hazard from `"IDLE"` into its `"EMERGE"` wind-up state
 * facing `sourceX`.
 */
function wakeYetiHand002(e, sourceX) {
  if (!e || !e.alive || e.kind !== "yeti_hand") return false;
  if ((e.aiState || "IDLE") !== "IDLE") return false;
  const ex = e.x + e.w * 0.5;
  e.facing = sourceX < ex ? -1 : 1;
  e.aiState = "EMERGE";
  e.aiTimer = e.windupSec || 2.2;
  e.alerted = true;
  e.seenByPlayer = true;
  spawnParticles(ex, e.y + e.h - 4, "#e0f2fe", 10, 125);
  SFX.beep(145, 0.14, "sawtooth", 0.08, 85);
  return true;
}

/**
 * Finds the solid ground segment (`{ minX, maxX, y }`) underneath `targetX` near `fallbackY`
 * so Yeti-summoned hands never spawn floating over chasm gaps.
 */
function findOuterFloorSegmentAt002(scr, targetX, fallbackY) {
  let bestSeg = null;
  let bestDistY = Infinity;

  for (const s of (scr.solids || [])) {
    if (s.y <= 40 || s.w < 48) continue;
    if (targetX >= s.x - 16 && targetX <= s.x + s.w + 16) {
      const dy = Math.abs(s.y - fallbackY);
      if (dy < bestDistY && s.y >= fallbackY - 80) {
        bestDistY = dy;
        bestSeg = { minX: s.x, maxX: s.x + s.w, y: s.y };
      }
    }
  }
  return bestSeg;
}

/**
 * Spawns up to three staggered `yeti_hand` ambushes directly beneath the player's outer-platform
 * position up to `YETI_MAX_ACTIVE_HANDS`.
 */
function summonThreeYetiHandsUnderHero002(yeti, scr) {
  if (!scr || !Array.isArray(scr.enemies)) return;

  const activeHands = scr.enemies.filter(en => en.alive && en.kind === "yeti_hand").length;
  if (activeHands >= YETI_MAX_ACTIVE_HANDS) return;

  const hx = hero.x + hero.w * 0.5;
  const heroFootY = hero.y + hero.h;
  const yetiFootY = yeti.y + yeti.h;

  const seg = findOuterFloorSegmentAt002(scr, hx, Math.max(heroFootY, yetiFootY - 40));
  const minSpawnX = seg ? (seg.minX + 18) : 42;
  const maxSpawnX = seg ? (seg.maxX - 18) : (game.worldW - 42);
  const floorY = seg ? seg.y : (getSupportingFloorYAt(scr, hx, heroFootY, 90) ?? yetiFootY);

  const rawPositions = [hx, hx - 34, hx + 34];
  const windups = [1.18, 1.30, 1.42];
  const handW = 30;
  const handH = 38;

  for (let i = 0; i < 3; i++) {
    if (scr.enemies.filter(en => en.alive && en.kind === "yeti_hand").length >= YETI_MAX_ACTIVE_HANDS) break;

    const spawnX = Math.max(minSpawnX, Math.min(maxSpawnX, rawPositions[i]));
    scr.enemies.push({
      kind: "yeti_hand",
      summonedByYeti: true,
      retractTimer: 2.4,
      x: Math.round(spawnX - handW * 0.5),
      y: Math.round(floorY - handH),
      w: handW,
      h: handH,
      vx: 0,
      vy: 0,
      hp: 20,
      maxHp: 20,
      atk: 12,
      scoreValue: 120,
      windupSec: windups[i],
      strikeReach: 44,
      facing: spawnX > hx ? -1 : 1,
      alive: true,
      hurtTimer: 0,
      aiState: "EMERGE",
      aiTimer: windups[i],
      alerted: true,
      seenByPlayer: true
    });

    spawnParticles(spawnX, floorY - 2, "#e0f2fe", 10, 130);
  }
}

/**
 * Spawns up to two alerted Frost Wolf reinforcements on valid supporting ground around a
 * howling Silver Alpha Wolf (capped at 6 total active wolves).
 */
function summonAlphaWolfPack002(alpha, scr) {
  const existingWolves = (scr.enemies || []).filter(
    e => e.alive && (e.kind === "wolf" || e.kind === "alpha_wolf")
  ).length;
  if (existingWolves >= 6) return;

  const count = Math.min(alpha.summonCount || ALPHA_WOLF_SUMMON_COUNT, 6 - existingWolves);
  const footY = alpha.y + alpha.h;
  const centerX = alpha.x + alpha.w * 0.5;
  const offsets = [-64, 64, -104, 104];
  let spawned = 0;

  for (let i = 0; i < offsets.length && spawned < count; i++) {
    const sx = Math.max(alpha.minX + 20, Math.min(alpha.maxX - 20, centerX + offsets[i]));
    const floorY = getSupportingFloorYAt(scr, sx, footY, 36);
    if (floorY === null) continue;

    const pupBox = { x: Math.round(sx - 23), y: Math.round(floorY - 34), w: 46, h: 34 };
    if ((scr.solids || []).some(s => rectsOverlap(pupBox, s))) continue;

    let pup;
    if (typeof createEnemyInstance002 === "function") {
      pup = createEnemyInstance002("wolf", sx, floorY, alpha.minX, alpha.maxX, game.transitions || 0, false);
    } else if (typeof createEnemyInstance === "function") {
      pup = createEnemyInstance("wolf", sx, floorY, alpha.minX, alpha.maxX, game.transitions || 0, false);
    } else {
      const mult = typeof getCompoundAttackMultiplier002 === "function"
        ? getCompoundAttackMultiplier002(game.transitions || 0)
        : 1;
      pup = {
        kind: "wolf",
        x: Math.round(sx - 23),
        y: Math.round(floorY - 34),
        w: 46,
        h: 34,
        vx: (alpha.facing || -1) * WOLF_CHASE_SPEED,
        vy: 0,
        minX: alpha.minX,
        maxX: alpha.maxX,
        hp: 45,
        maxHp: 45,
        atk: Math.round(14 * mult),
        scoreValue: 300,
        visionRange: WOLF_SIGHT_RANGE,
        chaseSpeed: WOLF_CHASE_SPEED,
        jumpVx: WOLF_LEAP_VX,
        jumpVy: WOLF_LEAP_VY,
        biteCooldown: 0.4,
        biteCooldownTime: 1.35,
        facing: alpha.facing || -1,
        alive: true,
        hurtTimer: 0,
        animTimer: 0,
        aiState: "CHASE",
        aiTimer: 0,
        alerted: true,
        seenByPlayer: true,
        aggroTimer: 6.0
      };
    }

    pup.facing = alpha.facing || -1;
    pup.vx = pup.facing * Math.abs(pup.chaseSpeed || WOLF_CHASE_SPEED);
    pup.alerted = true;
    pup.seenByPlayer = true;
    pup.aggroTimer = 6.0;
    pup.aiState = "CHASE";
    scr.enemies.push(pup);

    spawnParticles(sx, floorY - 16, "#e0f2fe", 12, 150);
    spawned++;
  }
}

/**
 * Fires a gravity-free crossbow bolt from bowman `e` aimed directly at the hero's center mass
 * within a clamped pitch cone.
 */
function fireBowmanAimedArrow002(e, atkMult) {
  const originX = e.x + e.w * 0.5;
  const originY = e.y + e.h * 0.36;
  const targetX = hero.x + hero.w * 0.5;
  const targetY = hero.y + hero.h * 0.45;

  const dx = targetX - originX;
  const dy = targetY - originY;
  const dir = dx < 0 ? -1 : 1;
  e.facing = dir;

  const maxPitch = Math.PI * 0.38;
  const rawPitch = Math.atan2(dy, Math.max(12, Math.abs(dx)));
  const clampedPitch = Math.max(-maxPitch, Math.min(maxPitch, rawPitch));
  const aimAngle = dir === 1 ? clampedPitch : (Math.PI - clampedPitch);

  const cosA = Math.cos(aimAngle);
  const sinA = Math.sin(aimAngle);
  const muzzleX = originX + cosA * 18;
  const muzzleY = originY + sinA * 18;
  const spd = e.arrowSpeed || BOWMAN_ARROW_SPEED;

  if (!Array.isArray(game.enemyProjectiles)) game.enemyProjectiles = [];
  game.enemyProjectiles.push({
    kind: "arrow",
    type: "arrow",
    x: muzzleX - 14,
    y: muzzleY - 3,
    w: 28,
    h: 6,
    vx: cosA * spd,
    vy: sinA * spd,
    angle: aimAngle,
    gravity: 0,
    damage: e.atk || Math.round(16 * atkMult),
    life: 5.5
  });

  spawnParticles(muzzleX, muzzleY, "#e0f2fe", 6, 95);
  SFX.beep(520, 0.08, "triangle", 0.08, 220);
}

/**
 * Applies Super Cannon knockback velocity to non-boss Snow Peak enemies and alerts the Yeti boss,
 * Crossbowman, or Wolves when hit.
 */
function onEnemyDamaged002(enemy, hitX, isCannonBlast) {
  if (!enemy) return;

  if (isCannonBlast && !enemy.isBoss && enemy.kind !== "yeti_hand" && isSnowStageActive002()) {
    const pushDir = (enemy.x + enemy.w * 0.5) >= hitX ? 1 : -1;
    enemy.knockVx = pushDir * 255;
    enemy.knockTimer = 0.34;
  }

  if (isSnowPeakYetiBoss002(enemy)) {
    enemy.alerted = true;
    enemy.aggroTimer = 10.0;
    if (enemy.aiState === "PATROL" || enemy.aiState === "IDLE") {
      enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
      enemy.aiState = "CHASE";
    }
  } else if (enemy.kind === "bowman") {
    enemy.alerted = true;
    enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
  } else if (enemy.kind === "wolf" || enemy.kind === "alpha_wolf") {
    enemy.alerted = true;
    enemy.aggroTimer = 6.0;
    if (enemy.aiState !== "LEAP") {
      enemy.facing = (hero.x + hero.w * 0.5) < (enemy.x + enemy.w * 0.5) ? -1 : 1;
      enemy.vx = enemy.facing * Math.abs(enemy.vx || WOLF_PATROL_SPEED);
    }
  }
}

/**
 * Steps Book 002 (Snow Peak) exclusive enemies—the Abominable Yeti boss, Yeti Hand ambushes,
 * Frost/Silver Alpha Wolves, and Snow Crossbowmen—returning `true` if `e` was handled.
 */
function stepEnemy002(e, scr, atkMult, playerSawEnemy) {
  // 1. Snow Peak Final Boss: The Abominable Yeti
  if (isSnowPeakYetiBoss002(e, scr)) {
    if (e.meleeCooldown > 0) e.meleeCooldown = Math.max(0, e.meleeCooldown - DT);
    if (e.summonCooldown > 0) e.summonCooldown = Math.max(0, e.summonCooldown - DT);

    if (e.postHitIdleTimer > 0) {
      e.postHitIdleTimer = Math.max(0, e.postHitIdleTimer - DT);
      e.aiState = "IDLE";
      e.vx = 0;
      snapEnemyToGround(scr, e);
      if (e.postHitIdleTimer === 0) e.aiState = "CHASE";
      return true;
    }

    const yx = e.x + e.w * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const dx = hx - yx;
    const absDx = Math.abs(dx);
    const sameLevel = Math.abs((hero.y + hero.h) - (e.y + e.h)) <= 115;

    const onLeftOuterGround = hx < (e.minX - 16);
    const onRightOuterGround = hx > (e.maxX + 16);
    const onOuterGround = (onLeftOuterGround || onRightOuterGround) && sameLevel;
    const onCenterGround = !onLeftOuterGround && !onRightOuterGround && sameLevel;

    if (!playerSawEnemy && !e.alerted) {
      e.aiState = "PATROL";
      e.animTimer = (e.animTimer || 0) + DT;
      const dir = (e.facing || -1) >= 0 ? 1 : -1;
      e.vx = dir * YETI_WALK_SPEED;
      e.x += e.vx * DT;
      if (e.x <= e.minX) {
        e.x = e.minX;
        e.facing = 1;
        e.vx = YETI_WALK_SPEED;
      } else if (e.x + e.w >= e.maxX) {
        e.x = e.maxX - e.w;
        e.facing = -1;
        e.vx = -YETI_WALK_SPEED;
      }
      snapEnemyToGround(scr, e);
      return true;
    }

    e.alerted = true;
    const state = e.aiState || "CHASE";

    if (state === "MELEE") {
      e.attackFrameTimer -= DT;
      if (e.attackFrameTimer <= 0) {
        e.attackFrame = (e.attackFrame || 0) + 1;
        if (e.attackFrame >= YETI_MELEE_FRAME_DURATIONS_002.length) {
          e.attackFrame = 0;
          e.vx = 0;
          e.meleeCooldown = YETI_MELEE_COOLDOWN;
          e.aiState = "CHASE";
          snapEnemyToGround(scr, e);
          return true;
        } else {
          e.attackFrameTimer = YETI_MELEE_FRAME_DURATIONS_002[e.attackFrame];
          if (e.attackFrame === 2) {
            const dir = e.facing || 1;
            spawnParticles(e.x + e.w * 0.5 - dir * 10, e.y + e.h - 4, "#f8fafc", 8, 120);
            SFX.beep(165, 0.09, "triangle", 0.09, 105);
          } else if (e.attackFrame === 3) {
            const dir = e.facing || 1;
            const slashX = dir === 1 ? (e.x + e.w + 18) : (e.x - 18);
            spawnParticles(slashX, e.y + e.h * 0.55, "#bae6fd", 14, 175);
            game.shakeTimer = 0.18;
            SFX.beep(135, 0.16, "sawtooth", 0.11, 62);
          }
        }
      }

      const frame = e.attackFrame || 0;
      if (frame <= 1) {
        if (frame === 0) e.facing = dx < 0 ? -1 : 1;
        e.vx = 0;
      } else if (frame === 2 || frame === 3) {
        e.vx = (e.facing || 1) * YETI_PUNCH_CHARGE_SPEED;
      } else {
        e.vx *= Math.pow(YETI_PUNCH_SLIDE_DAMP, DT);
        if (Math.abs(e.vx) < 6) e.vx = 0;
      }

      if (e.vx !== 0) {
        const minBound = Number.isFinite(e.minX) ? e.minX : 24;
        const maxBound = Number.isFinite(e.maxX) ? (e.maxX - e.w) : (game.worldW - 24 - e.w);
        const nextX = Math.max(minBound, Math.min(maxBound, e.x + e.vx * DT));
        const dir = e.facing || 1;
        const probeX = nextX + e.w * 0.5 + dir * (e.w * 0.35);
        const hasFloorAhead = getSupportingFloorYAt(scr, probeX, e.y + e.h, 34) !== null;
        const hitWall = (scr.solids || []).some(s =>
          s.y > 32 &&
          nextX < s.x + s.w &&
          nextX + e.w > s.x &&
          e.y + e.h > s.y + 6 &&
          e.y < s.y + s.h - 6
        );
        if (hasFloorAhead && !hitWall) {
          e.x = nextX;
        } else {
          e.vx = 0;
        }
      }

      if ((frame === 2 || frame === 3) && !e.struckThisMelee) {
        const dir = e.facing || 1;
        const reach = 64;
        const slashBox = {
          x: dir === 1 ? (e.x + e.w * 0.45) : (e.x + e.w * 0.55 - reach),
          y: e.y + e.h * 0.18,
          w: reach,
          h: e.h * 0.74
        };
        if (rectsOverlap(hero, slashBox)) {
          e.struckThisMelee = true;
          const meleeDmg = e.cleaveAtk || e.atk || Math.round(22 * atkMult);
          if (damageHero(meleeDmg, dir, 1.1, 0.24)) {
            e.postHitIdleTimer = YETI_POST_HIT_IDLE_SEC_002;
            e.aiState = "IDLE";
            e.attackFrame = 0;
            e.vx = 0;
            snapEnemyToGround(scr, e);
            return true;
          }
        }
      }

      snapEnemyToGround(scr, e);
      return true;
    }

    if (state === "SUMMON") {
      e.vx = 0;
      e.facing = dx < 0 ? -1 : 1;
      e.summonFrameTimer -= DT;
      if (e.summonFrameTimer <= 0) {
        e.summonFrame = (e.summonFrame || 0) + 1;
        if (e.summonFrame >= YETI_SUMMON_FRAME_DURATIONS_002.length) {
          e.summonFrame = 0;
          e.summonCooldown = YETI_SUMMON_COOLDOWN;
          e.aiState = "CHASE";
        } else {
          e.summonFrameTimer = YETI_SUMMON_FRAME_DURATIONS_002[e.summonFrame];
          if (e.summonFrame === 2 && !e.summonedThisCast) {
            e.summonedThisCast = true;
            game.shakeTimer = 0.28;
            spawnParticles(yx, e.y + 12, "#bae6fd", 16, 160);
            SFX.beep(105, 0.28, "sawtooth", 0.13, 46);
            summonThreeYetiHandsUnderHero002(e, scr);
          }
        }
      }

      snapEnemyToGround(scr, e);
      return true;
    }

    e.facing = dx < 0 ? -1 : 1;

    if (onOuterGround && game.state === "PLAY") {
      e.vx = 0;
      e.aiState = "IDLE";
      if ((e.summonCooldown || 0) <= 0) {
        e.aiState = "SUMMON";
        e.summonFrame = 0;
        e.summonFrameTimer = YETI_SUMMON_FRAME_DURATIONS_002[0];
        e.summonedThisCast = false;
        SFX.beep(160, 0.14, "triangle", 0.09, 230);
      }
      snapEnemyToGround(scr, e);
      return true;
    }

    if (onCenterGround && absDx <= YETI_MELEE_REACH && (e.meleeCooldown || 0) <= 0 && game.state === "PLAY") {
      e.vx = 0;
      e.aiState = "MELEE";
      e.attackFrame = 0;
      e.attackFrameTimer = YETI_MELEE_FRAME_DURATIONS_002[0];
      e.struckThisMelee = false;
      SFX.beep(150, 0.10, "sawtooth", 0.08, 95);
      snapEnemyToGround(scr, e);
      return true;
    }

    const targetX = Math.max(e.minX, Math.min(e.maxX - e.w, hx - e.w * 0.5));
    const moveDelta = targetX - e.x;
    if (Math.abs(moveDelta) > 6) {
      e.aiState = "CHASE";
      e.animTimer = (e.animTimer || 0) + DT;
      const stepDir = moveDelta > 0 ? 1 : -1;
      e.vx = stepDir * YETI_CHASE_SPEED;
      e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + e.vx * DT));
    } else {
      e.aiState = "IDLE";
      e.vx = 0;
    }

    snapEnemyToGround(scr, e);

    if (rectsOverlap(hero, e)) {
      if (damageHero(e.atk || Math.round(18 * atkMult), hero.x < e.x ? -1 : 1)) {
        e.postHitIdleTimer = YETI_POST_HIT_IDLE_SEC_002;
        e.aiState = "IDLE";
      }
    }
    return true;
  }

  // 2. Ground-Cracking Yeti Hand Ambush
  if (e.kind === "yeti_hand") {
    if ((e.strikeFlashTimer || 0) > 0) {
      e.strikeFlashTimer = Math.max(0, e.strikeFlashTimer - DT);
    }
    if ((e.stunTimer || 0) > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - DT);
    }
    snapEnemyToGround(scr, e);

    const ex = e.x + e.w * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const dx = hx - ex;
    const dy = Math.abs((hero.y + hero.h) - (e.y + e.h));
    const state = e.aiState || "IDLE";

    if (state === "IDLE") {
      if (
        game.state === "PLAY" &&
        Math.abs(dx) <= (e.triggerRangeX || 58) &&
        dy <= (e.triggerRangeY || 56)
      ) {
        wakeYetiHand002(e, hx);
      }
    } else {
      const windup = Math.max(0.1, e.windupSec || 2.2);
      let hitboxActive = false;

      if (state === "EMERGE") {
        e.aiTimer -= DT;
        const progress = Math.max(0, Math.min(1, 1 - (e.aiTimer || 0) / windup));
        if (progress >= 0.70) {
          hitboxActive = true;
          if (!e._reachTelegraphed) {
            e._reachTelegraphed = true;
            e.strikeFlashTimer = 0.24;
            SFX.beep(220, 0.11, "sawtooth", 0.08, 110);
          }
        }
        if (e.aiTimer <= 0) {
          e.aiState = "STUCK";
          e.strikeActiveTimer = 0.24;
          hitboxActive = true;
        }
      } else {
        e.vx = 0;
        if ((e.strikeActiveTimer || 0) > 0) {
          e.strikeActiveTimer = Math.max(0, e.strikeActiveTimer - DT);
          hitboxActive = true;
        }
        if (e.summonedByYeti) {
          e.retractTimer = (e.retractTimer ?? 2.4) - DT;
          if (e.retractTimer <= 0) {
            e.alive = false;
            spawnParticles(ex, e.y + e.h - 4, "#e0f2fe", 6, 80);
          }
        }
      }

      if (hitboxActive && !e.hasStruck && game.state === "PLAY") {
        const dir = e.facing || -1;
        const reach = e.strikeReach || 44;
        const strikeBox = {
          x: dir === 1 ? (ex - 6) : (ex - reach + 6),
          y: e.y - 6,
          w: reach,
          h: e.h + 10
        };

        if (rectsOverlap(hero, strikeBox)) {
          e.hasStruck = true;
          const knockAwayDir = hx < ex ? -1 : 1;
          damageHero(e.atk || 12, knockAwayDir, 0.52, 0.14);
        }
      }
    }
    return true;
  }

  // 3. Frost Wolf & Silver Alpha Wolf
  if (e.kind === "wolf" || e.kind === "alpha_wolf") {
    if (e.biteCooldown > 0) e.biteCooldown = Math.max(0, e.biteCooldown - DT);
    if (e.roarCooldown > 0) e.roarCooldown = Math.max(0, e.roarCooldown - DT);
    if (e.aggroTimer > 0) e.aggroTimer = Math.max(0, e.aggroTimer - DT);

    const ex = e.x + e.w * 0.5;
    const ey = e.y + e.h * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const hy = hero.y + hero.h * 0.5;
    const dx = hx - ex;
    const absDx = Math.abs(dx);
    const absDy = Math.abs((hero.y + hero.h) - (e.y + e.h));
    const sameFloor = absDy <= 115;
    const sightRange = e.visionRange || WOLF_SIGHT_RANGE;

    if (e.aiState === "LEAP") {
      e.animTimer += DT * 10;
      const prevBottom = e.y + e.h;
      e.x = Math.max(24, Math.min(game.worldW - 24 - e.w, e.x + (e.vx || 0) * DT));
      for (const s of (scr.solids || [])) {
        if (rectsOverlap(e, s)) {
          if ((e.vx || 0) > 0) e.x = s.x - e.w;
          else if ((e.vx || 0) < 0) e.x = s.x + s.w;
          e.vx = 0;
        }
      }
      e.vy = Math.min((e.vy || 0) + 1220 * DT, 760);
      e.y += e.vy * DT;

      if (!e.struckThisLeap && rectsOverlap(hero, e)) {
        e.struckThisLeap = true;
        damageHero(e.atk || Math.round((e.kind === "alpha_wolf" ? 20 : 14) * atkMult), e.facing || 1);
      }

      const curBottom = e.y + e.h;
      let landY = null;
      if (e.vy >= 0) {
        const footProbes = [e.x + e.w * 0.5, e.x + 8, e.x + e.w - 8];
        for (const px of footProbes) {
          const fy = getSupportingFloorYAt(scr, px, curBottom, 18);
          if (fy !== null && (landY === null || fy < landY)) landY = fy;
        }
      }
      if (landY !== null && prevBottom <= landY + 14 && curBottom >= landY) {
        e.y = landY - e.h;
        e.vy = 0;
        e.vx = (e.facing || -1) * WOLF_PATROL_SPEED;
        if (e.x < e.minX) e.minX = Math.max(24, e.x - 16);
        if (e.x + e.w > e.maxX) e.maxX = Math.min(game.worldW - 24, e.x + e.w + 16);
        e.biteCooldown = e.biteCooldownTime || 1.35;
        spawnParticles(e.x + e.w * 0.5, landY - 2, "#f8fafc", 5, 85);
        if ((e.stunTimer || 0) > 0) {
          e.aiState = "STUN";
        } else {
          e.aiState = "RECOVER";
          e.aiTimer = 0.26;
        }
      } else if (e.y > game.worldH + 36) {
        e.alive = false;
        game.score += e.scoreValue || 300;
        SFX.beep(130, 0.24, "sawtooth", 0.09, 48);
      }
      return true;
    }

    if (e.aiState === "ROAR") {
      e.vx = 0;
      e.aiTimer -= DT;
      if (!e._howlTriggered && e.aiTimer <= (e.roarWindupSec || 0.85) * 0.65) {
        e._howlTriggered = true;
        if (typeof SFX !== "undefined" && typeof SFX.playWolfHowl === "function") {
          SFX.playWolfHowl();
        } else {
          SFX.beep(260, 0.28, "sawtooth", 0.11, 520);
        }
        summonAlphaWolfPack002(e, scr);
      }
      snapEnemyToGround(scr, e);
      if (e.aiTimer <= 0) {
        e.aiState = "CHASE";
        e._howlTriggered = false;
      }
      return true;
    }

    if (e.aiState === "LEAP_WINDUP") {
      e.vx = 0;
      e.aiTimer -= DT;
      snapEnemyToGround(scr, e);
      if (e.aiTimer <= 0) {
        e.aiState = "LEAP";
        e.struckThisLeap = false;
        e.vx = (e.facing || 1) * (e.jumpVx || WOLF_LEAP_VX);
        e.vy = e.jumpVy || WOLF_LEAP_VY;
        SFX.beep(290, 0.11, "sawtooth", 0.08, 430);
      }
      return true;
    }

    if (e.aiState === "RECOVER") {
      e.aiTimer -= DT;
      snapEnemyToGround(scr, e);
      if (e.aiTimer <= 0) {
        e.vx = (e.facing || -1) * WOLF_PATROL_SPEED;
        e.aiState = e.alerted ? "CHASE" : "PATROL";
      }
      return true;
    }

    if (!playerSawEnemy && !e.alerted) {
      e.aiState = "PATROL";
      e.animTimer += DT * 7;
      const patrolSpd = WOLF_PATROL_SPEED;
      if (Math.abs(e.vx || 0) < 10) e.vx = (e.facing || -1) * patrolSpd;
      e.facing = e.vx >= 0 ? 1 : -1;

      const nextProbeX = ex + e.facing * (e.w * 0.5 + 12);
      const hasGround = getSupportingFloorYAt(scr, nextProbeX, e.y + e.h, 34) !== null;
      if (!hasGround || (e.facing < 0 && e.x <= e.minX) || (e.facing > 0 && e.x + e.w >= e.maxX)) {
        e.facing *= -1;
        e.vx = e.facing * patrolSpd;
      } else {
        e.x += e.vx * DT;
      }
      snapEnemyToGround(scr, e);
      return true;
    }

    const hasLineOfSight = !findSurfaceHit(scr, ex, ey, hx, hy);
    if (game.state === "PLAY" && sameFloor && absDx <= sightRange && (hasLineOfSight || e.alerted)) {
      e.alerted = true;
      e.aggroTimer = 5.0;
    } else if (e.aggroTimer <= 0) {
      e.alerted = false;
    }

    if (e.alerted && game.state === "PLAY") {
      e.aiState = "CHASE";
      e.facing = dx < 0 ? -1 : 1;

      if (
        e.kind === "alpha_wolf" &&
        e.roarCooldown <= 0 &&
        sameFloor &&
        absDx >= 115 &&
        absDx <= 310
      ) {
        if (Math.random() < (e.roarChance || ALPHA_WOLF_HOWL_CHANCE)) {
          e.roarCooldown = e.roarCooldownTime || ALPHA_WOLF_HOWL_COOLDOWN;
          e.aiState = "ROAR";
          e.aiTimer = e.roarWindupSec || 0.85;
          e._howlTriggered = false;
          e.vx = 0;
          snapEnemyToGround(scr, e);
          return true;
        } else {
          e.roarCooldown = 1.8;
        }
      }

      if (e.biteCooldown <= 0 && sameFloor && absDx <= 165 && hasLineOfSight) {
        e.aiState = "LEAP_WINDUP";
        e.aiTimer = 0.20;
        e.vx = 0;
        snapEnemyToGround(scr, e);
        return true;
      }

      const chaseSpd = e.chaseSpeed || (e.kind === "alpha_wolf" ? ALPHA_WOLF_CHASE_SPEED : WOLF_CHASE_SPEED);
      const nextProbeX = ex + e.facing * (e.w * 0.5 + 14);
      const hasGround = getSupportingFloorYAt(scr, nextProbeX, e.y + e.h, 36) !== null;

      if (hasGround) {
        e.vx = e.facing * chaseSpd;
        e.x = Math.max(e.minX, Math.min(e.maxX - e.w, e.x + e.vx * DT));
        e.animTimer += DT * 11;
      } else if (e.biteCooldown <= 0 && sameFloor && absDx <= 195 && hasLineOfSight) {
        e.aiState = "LEAP_WINDUP";
        e.aiTimer = 0.16;
        e.vx = 0;
      } else {
        e.vx = 0;
        e.animTimer += DT * 4;
      }

      snapEnemyToGround(scr, e);

      if (e.biteCooldown <= 0 && rectsOverlap(hero, e)) {
        e.biteCooldown = e.biteCooldownTime || 1.35;
        damageHero(e.atk || Math.round((e.kind === "alpha_wolf" ? 20 : 14) * atkMult), e.facing);
      }
    } else {
      e.aiState = "PATROL";
      e.animTimer += DT * 7;
      const patrolSpd = WOLF_PATROL_SPEED;
      e.vx = (e.facing || -1) * patrolSpd;

      const nextProbeX = ex + e.facing * (e.w * 0.5 + 12);
      const hasGround = getSupportingFloorYAt(scr, nextProbeX, e.y + e.h, 34) !== null;
      if (!hasGround || (e.facing < 0 && e.x <= e.minX) || (e.facing > 0 && e.x + e.w >= e.maxX)) {
        e.facing *= -1;
        e.vx = e.facing * patrolSpd;
      } else {
        e.x += e.vx * DT;
      }
      snapEnemyToGround(scr, e);
    }
    return true;
  }

  // 4. Snow Crossbowman
  if (e.kind === "bowman") {
    if (e.shootCooldown > 0) e.shootCooldown = Math.max(0, e.shootCooldown - DT);
    snapEnemyToGround(scr, e);

    const ex = e.x + e.w * 0.5;
    const ey = e.y + e.h * 0.36;
    const hx = hero.x + hero.w * 0.5;
    const hy = hero.y + hero.h * 0.45;
    const dx = hx - ex;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(hy - ey);
    const sightRange = e.visionRange || BOWMAN_SIGHT_RANGE;
    const state = e.aiState || "IDLE";

    const canEngage =
      game.state === "PLAY" &&
      (playerSawEnemy || e.alerted) &&
      absDx <= sightRange &&
      absDy <= 240 &&
      !findSurfaceHit(scr, ex, ey, hx, hy);

    if (state === "IDLE") {
      if (game.state === "PLAY" && (playerSawEnemy || e.alerted)) {
        e.facing = dx < 0 ? -1 : 1;
      }
      if (canEngage && e.shootCooldown <= 0) {
        e.aiState = "DRAW1";
        e.aiTimer = 0.22;
      }
    } else if (state === "DRAW1") {
      e.facing = dx < 0 ? -1 : 1;
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "DRAW2";
        e.aiTimer = 0.22;
      }
    } else if (state === "DRAW2") {
      e.facing = dx < 0 ? -1 : 1;
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "AIM";
        e.aiTimer = 0.34;
        SFX.beep(290, 0.09, "triangle", 0.06, 420);
      }
    } else if (state === "AIM") {
      e.facing = dx < 0 ? -1 : 1;
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        fireBowmanAimedArrow002(e, atkMult);
        e.aiState = "FIRE";
        e.aiTimer = 0.18;
      }
    } else if (state === "FIRE") {
      e.aiTimer -= DT;
      if (e.aiTimer <= 0) {
        e.aiState = "IDLE";
        e.shootCooldown = e.reloadSec || BOWMAN_RELOAD_SEC;
      }
    }
    return true;
  }

  return false;
}
