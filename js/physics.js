// js/physics.js // Core Physics, Projectiles, Camera & Book-Agnostic Combat Engine
"use strict";

// Machine Gun & Bullet Pace Tuning
const GUN_BURST_COUNT = 6;
const GUN_SHOT_INTERVAL = 0.095;
const GUN_RELOAD_TIME = 0.68;
const BULLET_SPEED_MULT = 0.56;
const BULLET_DROP_DIST_MULT = 0.42;

// Normal Player Sight Range (used even when hero.traits.blind is active)
const NORMAL_PLAYER_VISION_RANGE = 275;

// Shared Enemy Projectile Impact Tuning
const ENEMY_PROJECTILE_KNOCK_SCALE = 0.42;
const ENEMY_PROJECTILE_STUN_SEC = 0.11;
const BOWMAN_ARROW_KNOCK_SCALE = ENEMY_PROJECTILE_KNOCK_SCALE;
const BOWMAN_ARROW_STUN_SEC = ENEMY_PROJECTILE_STUN_SEC;

// Universal Low-HP Stun Tuning (< 30% HP)
const ENEMY_LOW_HP_STUN_SEC = 0.8;
const ENEMY_LOW_HP_THRESHOLD = 0.30;

// Super Cannon (頂帽大炮) Tuning
const CANNON_ROUNDS_PER_ROOM = 2;
const CANNON_DAMAGE = 200;
const CANNON_FUSE_SEC = 1.0;
const CANNON_AOE_RADIUS = 115;
const CANNON_SPIN_RAD_PER_SEC = (3 * Math.PI * 2) / 0.8;

// Start-Screen Alien Tuning (Shared Across All Books' Starting Rooms)
const ALIEN_SAFE_START_SEC = 10.0;
const ALIEN_SIGHT_RANGE = 220;
const ALIEN_CANNON_SPEED_MULT = 0.70;

const TREASURE_RELIC_DEFS = [
  { variant: 0, label: "GOLD COIN CHEST",     score: 1500, w: 50, h: 38 },
  { variant: 1, label: "ROYAL JEWEL BOX",     score: 2000, w: 46, h: 38 },
  { variant: 2, label: "CRYSTAL RELIC CHEST", score: 2500, w: 48, h: 38 }
];

const game = {
  state: "SELECT",
  stageId: "001",
  bookRingIndex: 0,
  bookRingOffset: 0,
  debug: false,
  runSeed: 0,
  transitions: 0,
  roomType: "START",
  camZoom: 2.0,
  bossArmed: false,
  bossDefeated: false,
  hudButtons: [],
  elapsedTime: 0,
  screenIdx: 0,
  activeScreen: null,
  _cannonRoomRef: null,
  worldW: W,
  worldH: H,
  stageTimer: 600,
  score: 0,
  shakeTimer: 0,
  fadeTimer: 0,
  victoryWalkTimer: 0,
  camX: 0,
  camY: 0,
  aimWorldX: 300,
  aimWorldY: 480,
  bullets: [],
  bones: [],
  missiles: [],
  enemyProjectiles: [],
  particles: [],
  shockwaves: []
};

const hero = {
  x: 112, y: 498, w: 34, h: 50,
  vx: 0, vy: 0, facing: 1, aimAngle: 0,
  grounded: false, onLadder: false, activeLadder: null, dropThroughTimer: 0, downHoldTimer: 0,
  hp: 100, maxHp: 100, invulnTimer: 0, controlLockTimer: 0,
  gunCooldown: 0, gunBurstRemaining: 0, gunReloadTimer: 0,
  bones: 0,
  hasMissileHat: false, hatAmmo: 0, hatMaxAmmo: CANNON_ROUNDS_PER_ROOM,
  asthma: 0, asthmaStun: 0, asthmaPending: false,
  animState: "IDLE", animTimer: 0,
  recoilKick: 0, muzzleFlashTimer: 0, muzzleFlashFrame: 0,
  landSquashTimer: 0, jumpStretchTimer: 0,
  hurtTiltTimer: 0, hurtDir: 0,
  throwAnimTimer: 0, hatRecoilTimer: 0,
  footstepDustTimer: 0, _wasGrounded: true, _reloadMagDropped: false,
  traits: { blind: true, prosthesis: false, deaf: false, tremor: false, asthma: false },
  stats: computeHunterStats(["blind"]),
  identity: { code: "1", ...FALLBACK_TRAITS_DATA.roster["1"] }
};

// -----------------------------------------------------------------------------
// Shared Physics Utilities (Used by Core & Any Book Module)
// -----------------------------------------------------------------------------

const UBPhysics = (() => {
  function getDelta() {
    return typeof DT === "number" && Number.isFinite(DT) ? DT : (1 / 60);
  }

  function getHooks(scr) {
    const s = scr || game.activeScreen;
    const id = String((s && s.stageId) || game.stageId || "001").padStart(3, "0");
    return globalThis.UBBookRuntimes?.get?.(id)?.physics || null;
  }

  function patrolHorizontal(e, scr, fallbackSpeed, animRate = 1.0) {
    const dt = getDelta();
    e.animTimer = (e.animTimer || 0) + dt * animRate;
    const speed = Math.abs(e.vx || fallbackSpeed);
    e.vx = (e.facing || -1) * speed;
    e.x += e.vx * dt;
    if (e.x <= e.minX) {
      e.x = e.minX;
      e.vx = speed;
    } else if (e.x + e.w >= e.maxX) {
      e.x = e.maxX - e.w;
      e.vx = -speed;
    }
    e.facing = e.vx < 0 ? -1 : 1;
    snapEnemyToGround(scr, e);
  }

  function hasHorizontalLOS(scr, e, maxDy = 120, backRange = 110) {
    const gx = e.x + e.w * 0.5;
    const hx = hero.x + hero.w * 0.5;
    const dx = hx - gx;
    const absDx = Math.abs(dx);
    if (Math.abs((hero.y + hero.h) - (e.y + e.h)) > maxDy) return false;

    const inFront = (dx * (e.facing || 1) >= 0) && (absDx <= (e.visionRange || 420));
    if (!inFront && absDx > backRange) return false;

    const eyeY = e.y + e.h * 0.30;
    const minRayX = Math.min(gx, hx);
    const maxRayX = Math.max(gx, hx);
    for (const s of (scr.solids || [])) {
      if (s.w <= 36 && s.h > 40 && s.y <= eyeY && s.y + s.h >= eyeY) {
        if (s.x + s.w > minRayX && s.x < maxRayX) return false;
      }
    }
    return true;
  }

  function getPostHitIdleSec(enemy) {
    if (!enemy) return 3.0;
    if (enemy.isBoss) return 2.0;
    if (enemy.kind === "giant") return 2.0;
    if (enemy.kind === "blade" || enemy.kind === "knifer") return 4.0;
    return 3.0;
  }

  function triggerPostHitIdle(enemy, customSec) {
    if (!enemy || !enemy.alive) return;
    const sec = Number.isFinite(customSec) ? customSec : getPostHitIdleSec(enemy);
    enemy.postHitIdleTimer = Math.max(enemy.postHitIdleTimer || 0, Math.max(2.0, Math.min(4.0, sec)));
    enemy.alerted = false;
    enemy.aggroTimer = 0;
    enemy.slashTimer = 0;
    enemy.cannonWindingUp = false;
    if (enemy.kind === "giant") {
      enemy.weaponAngle = -0.25;
      enemy.attackFrame = 0;
    }
    if (enemy.kind === "snake" || enemy.kind === "scorpion" || enemy.kind === "dartman" || enemy.kind === "sandworm" ||
        enemy.kind === "aibot" || enemy.kind === "man_with_flyer" || enemy.kind === "shielded_man" || enemy.kind === "mall_boss" ||
        enemy.kind === "cave_bat" || enemy.kind === "spider_hybrid" || enemy.kind === "gargoyle" || enemy.kind === "vampire_boss") {
      enemy.state = "POST_HIT_IDLE";
      enemy.stateTimer = 0;
      enemy.shootTimer = 0;
      enemy.burstRemaining = 0;
      enemy.struckThisSwing = false;
      enemy._shotFiredThisCycle = false;
      enemy.stingerBox = null;
      enemy.vx = 0;
    } else if (enemy.aiState !== "LEAP") {
      enemy.aiState = "IDLE";
      enemy.aiTimer = 0;
      if (enemy.kind !== "blade" && enemy.kind !== "knifer" && enemy.kind !== "giant") {
        enemy.vx = 0;
      }
    }
  }

  return Object.freeze({ getDelta, getHooks, patrolHorizontal, hasHorizontalLOS, getPostHitIdleSec, triggerPostHitIdle });
})();

globalThis.UBPhysics = UBPhysics;

// Public hook resolvers (retained for external callers)
function getActivePhysicsHooks(scr) {
  return UBPhysics.getHooks(scr);
}

function isSlopeStageActive(scr) {
  const hooks = UBPhysics.getHooks(scr);
  return Boolean(hooks && typeof hooks.sampleSlopeFloorY === "function");
}

function sampleActiveSlopeY(scr, x) {
  const hooks = UBPhysics.getHooks(scr);
  return (hooks && typeof hooks.sampleSlopeFloorY === "function")
    ? hooks.sampleSlopeFloorY(scr, x)
    : null;
}

function getActiveHeroFootSlopeInfo(scr) {
  const hooks = UBPhysics.getHooks(scr);
  return (hooks && typeof hooks.getHeroFootSlopeInfo === "function")
    ? hooks.getHeroFootSlopeInfo(scr)
    : null;
}

function isEnemyUntargetable(e, scr) {
  const hooks = UBPhysics.getHooks(scr);
  return Boolean(hooks && typeof hooks.isEnemyUntargetable === "function" && hooks.isEnemyUntargetable(e));
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnParticles(x, y, color, count = 8, speed = 160) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 40,
      life: 0.25 + Math.random() * 0.25,
      maxLife: 0.5,
      color,
      size: 3 + Math.random() * 3
    });
  }
}

function scatterTreasureRoomItems(scr) {
  if (!scr || scr._treasureScattered) return;
  const isTreasureVault = game.roomType === "TREASURE" || Boolean(scr.isFinal || scr.exit?.label === "VAULT");
  if (!isTreasureVault) return;

  scr._treasureScattered = true;
  scr.pickups = (scr.pickups || []).filter(p => p.type !== "treasure");

  const spots = [];
  const addSurfaceSpots = (surfaces) => {
    for (const s of (surfaces || [])) {
      if (s.w < 68 || s.y < 110 || s.y > game.worldH - 16) continue;
      for (let cx = s.x + 28; cx <= s.x + s.w - 28; cx += 64) {
        const nearStart = cx < 175 && Math.abs(s.y - (game.worldH - 34)) < 50;
        const nearExit = scr.exit &&
          cx >= scr.exit.x - 36 &&
          cx <= scr.exit.x + scr.exit.w + 36 &&
          Math.abs(s.y - (scr.exit.y + scr.exit.h)) < 64;
        if (!nearStart && !nearExit) spots.push({ x: cx, surfaceY: s.y });
      }
    }
  };

  addSurfaceSpots(scr.solids);
  addSurfaceSpots(scr.oneWay);

  if (Array.isArray(scr.slopes)) {
    for (const sl of scr.slopes) {
      for (let cx = sl.x1 + 48; cx <= sl.x2 - 48; cx += 64) {
        const sy = sampleActiveSlopeY(scr, cx);
        if (sy !== null && cx > 175 && (!scr.exit || Math.abs(cx - scr.exit.x) > 54)) {
          spots.push({ x: cx, surfaceY: Math.round(sy) });
        }
      }
    }
  }

  if (spots.length < 3) {
    const floorY = game.worldH - 34;
    [240, 420, 600].forEach(fx => spots.push({ x: fx, surfaceY: floorY }));
  }

  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }

  const chosen = [];
  for (const spot of spots) {
    if (chosen.every(c => Math.hypot(c.x - spot.x, c.surfaceY - spot.surfaceY) >= 56)) {
      chosen.push(spot);
      if (chosen.length === 3) break;
    }
  }
  while (chosen.length < 3) chosen.push(spots[chosen.length % spots.length]);

  TREASURE_RELIC_DEFS.forEach((def, idx) => {
    const spot = chosen[idx];
    scr.pickups.push({
      type: "treasure",
      treasureVariant: def.variant,
      label: def.label,
      scoreValue: def.score,
      x: Math.round(spot.x - def.w * 0.5),
      y: Math.round(spot.surfaceY - def.h),
      w: def.w,
      h: def.h,
      collected: false
    });
  });
}

function damageHero(amount, knockDir, knockScale = 1.0, stunDuration = 0.25, attacker = null) {
  if (hero.invulnTimer > 0 || game.state !== "PLAY") return false;
  hero.hp = Math.max(0, hero.hp - amount);
  hero.invulnTimer = 1.0;
  hero.controlLockTimer = Math.max(0, stunDuration);
  hero.hurtTiltTimer = 0.28;
  hero.hurtDir = knockDir || -hero.facing;
  hero.onLadder = false;
  hero.activeLadder = null;
  hero.vx = knockDir * Math.round(210 * knockScale);
  hero.vy = -Math.round(250 * Math.max(0.45, knockScale));
  game.shakeTimer = knockScale < 0.6 ? 0.12 : 0.2;
  spawnParticles(hero.x + hero.w / 2, hero.y + hero.h / 2, "#dc2626", 12, 180);
  SFX.beep(140, 0.25, "sawtooth", 0.12, 60);

  if (attacker) {
    UBPhysics.triggerPostHitIdle(attacker);
  }

  if (hero.hp <= 0) {
    game.state = "GAMEOVER";
    SFX.syncBgm();
  }
  return true;
}

function getActiveCamZoom() {
  if (game.state !== "PLAY" && game.state !== "VICTORY_WALK") return 1.0;
  return game.debug ? 1.0 : (game.camZoom || 2.0);
}

function updateCamera() {
  const zoom = getActiveCamZoom();
  const viewW = W / zoom;
  const viewH = H / zoom;
  const targetX = Math.max(0, Math.min(game.worldW - viewW, hero.x + hero.w / 2 - viewW / 2));
  const targetY = Math.max(0, Math.min(game.worldH - viewH, hero.y + hero.h / 2 - viewH / 2));
  game.camX += (targetX - game.camX) * 0.16;
  game.camY += (targetY - game.camY) * 0.16;
}

function hasPlayerSeenEnemy(e) {
  if (!e || !e.alive) return false;
  if (e.seenByPlayer) return true;
  if (game.state !== "PLAY") return false;

  const zoom = getActiveCamZoom();
  const viewLeft = game.camX;
  const viewRight = game.camX + W / zoom;
  const viewTop = game.camY;
  const viewBottom = game.camY + H / zoom;

  const onScreen =
    (e.x + e.w) > viewLeft &&
    e.x < viewRight &&
    (e.y + e.h) > viewTop &&
    e.y < viewBottom;
  if (!onScreen) return false;

  const dist = Math.hypot((e.x + e.w * 0.5) - (hero.x + hero.w * 0.5), (e.y + e.h * 0.5) - (hero.y + hero.h * 0.5));
  if (dist <= NORMAL_PLAYER_VISION_RANGE) {
    e.seenByPlayer = true;
    return true;
  }
  return false;
}

function canDropThroughOneWay(scr) {
  if (!hero.grounded || hero.onLadder) return false;
  const footY = hero.y + hero.h;
  const onSolid = (scr.solids || []).some(s =>
    hero.x + hero.w > s.x && hero.x < s.x + s.w && Math.abs(footY - s.y) <= 4
  );
  if (onSolid) return false;

  const slopeInfo = getActiveHeroFootSlopeInfo(scr);
  if (slopeInfo && Math.abs(footY - slopeInfo.y) <= 5) return false;

  return (scr.oneWay || []).some(p =>
    hero.x + hero.w > p.x && hero.x < p.x + p.w && Math.abs(footY - p.y) <= 6
  );
}

function stepHero(input, scr) {
  const GRAVITY = 1380;
  const WALK_SPEED = hero.stats.walkSpeed;
  const CLIMB_SPEED = hero.stats.climbSpeed;
  const JUMP_VEL = hero.stats.jumpVel;
  const hooks = UBPhysics.getHooks(scr);

  if (game._cannonRoomRef !== scr) {
    game._cannonRoomRef = scr;
    hero.hatMaxAmmo = CANNON_ROUNDS_PER_ROOM;
    hero.hatAmmo = hero.hasMissileHat ? CANNON_ROUNDS_PER_ROOM : 0;
    if (Array.isArray(game.enemyProjectiles)) game.enemyProjectiles.length = 0;
    scatterTreasureRoomItems(scr);
    if (typeof snapCameraZoomAndPosition === "function") snapCameraZoomAndPosition(scr);
    if (hooks && typeof hooks.onRoomEnter === "function") hooks.onRoomEnter(scr);
  }

  if (hero.invulnTimer > 0) hero.invulnTimer = Math.max(0, hero.invulnTimer - DT);
  if (hero.controlLockTimer > 0) hero.controlLockTimer = Math.max(0, hero.controlLockTimer - DT);
  if (hero.gunCooldown > 0) hero.gunCooldown = Math.max(0, hero.gunCooldown - DT);
  if (hero.gunReloadTimer > 0) {
    hero.gunReloadTimer = Math.max(0, hero.gunReloadTimer - DT);
    if (!hero._reloadMagDropped && hero.gunReloadTimer < GUN_RELOAD_TIME * 0.72) {
      hero._reloadMagDropped = true;
      game.particles.push({
        kind: "mag",
        x: hero.x + hero.w * 0.5 + hero.facing * 5,
        y: hero.y + hero.h * 0.52,
        vx: -hero.facing * (18 + Math.random() * 18),
        vy: -35,
        rot: 0,
        vrot: -hero.facing * 7,
        life: 0.75,
        maxLife: 0.75,
        color: "#27272a",
        size: 5
      });
    }
    if (hero.gunReloadTimer === 0) hero._reloadMagDropped = false;
  }
  if (hero.dropThroughTimer > 0) hero.dropThroughTimer = Math.max(0, hero.dropThroughTimer - DT);
  if ((hero.webTrapTimer || 0) > 0) hero.webTrapTimer = Math.max(0, hero.webTrapTimer - DT);
  if (hero.recoilKick > 0) hero.recoilKick = Math.max(0, hero.recoilKick - DT * 26);
  if (hero.muzzleFlashTimer > 0) hero.muzzleFlashTimer = Math.max(0, hero.muzzleFlashTimer - DT);
  if (hero.landSquashTimer > 0) hero.landSquashTimer = Math.max(0, hero.landSquashTimer - DT);
  if (hero.jumpStretchTimer > 0) hero.jumpStretchTimer = Math.max(0, hero.jumpStretchTimer - DT);
  if (hero.hurtTiltTimer > 0) hero.hurtTiltTimer = Math.max(0, hero.hurtTiltTimer - DT);
  if (hero.throwAnimTimer > 0) hero.throwAnimTimer = Math.max(0, hero.throwAnimTimer - DT);
  if (hero.hatRecoilTimer > 0) hero.hatRecoilTimer = Math.max(0, hero.hatRecoilTimer - DT);
  if (hero.footstepDustTimer > 0) hero.footstepDustTimer = Math.max(0, hero.footstepDustTimer - DT);

  const zoom = getActiveCamZoom();
  const jitterAmp = hero.traits.tremor ? hero.stats.aimJitterPx : 0;
  const jitterX = jitterAmp > 0 ? Math.sin(game.elapsedTime * 37) * jitterAmp + (Math.random() - 0.5) * 8 : 0;
  const jitterY = jitterAmp > 0 ? Math.cos(game.elapsedTime * 43) * jitterAmp + (Math.random() - 0.5) * 8 : 0;
  game.aimWorldX = mouse.screenX / zoom + game.camX + jitterX;
  game.aimWorldY = mouse.screenY / zoom + game.camY + jitterY;

  const shoulderX = hero.x + hero.w / 2;
  const shoulderY = hero.y + hero.h * 0.45;
  hero.aimAngle = Math.atan2(game.aimWorldY - shoulderY, game.aimWorldX - shoulderX);
  hero.facing = Math.cos(hero.aimAngle) >= 0 ? 1 : -1;

  if (hero.traits.asthma) {
    if (hero.asthmaStun > 0) {
      hero.asthmaStun = Math.max(0, hero.asthmaStun - DT);
      hero.animTimer += DT * 10;
      if (hero.asthmaStun === 0) {
        hero.asthma = 0;
        hero.asthmaPending = false;
      }
      if (hooks && typeof hooks.applyStunFriction === "function") {
        hooks.applyStunFriction(scr, true);
      } else {
        hero.vx = 0;
      }
      hero.vy = Math.min(hero.vy + GRAVITY * DT, 760);
      resolveCollisions(scr, true, false);
      return;
    }

    if (input.aHeld || input.sHeld || input.dHeld || input.wHeld || input.jumpPressed) {
      hero.asthma = Math.min(100, hero.asthma + hero.stats.fatigueGainPerSec * DT);
      if (hero.asthma >= 100) {
        if (hero.grounded || hero.onLadder) {
          hero.asthmaStun = hero.stats.stunDurationSec;
          hero.onLadder = false;
          hero.activeLadder = null;
          SFX.beep(180, 0.3, "sine", 0.09, 110);
          return;
        }
        hero.asthmaPending = true;
      }
    } else if (!hero.asthmaPending) {
      hero.asthma = Math.max(0, hero.asthma - hero.stats.fatigueDecayPerSec * DT);
    }
  }

  const webTrapped = (hero.webTrapTimer || 0) > 0;
  let jumpedThisTick = false;

  if (webTrapped) {
    // 0.4s spider web snare: lock horizontal movement, ladder climbing, and jump input
    hero.onLadder = false;
    hero.activeLadder = null;
    hero.vx = 0;
    hero.downHoldTimer = 0;
    hero.vy = Math.min(hero.vy + GRAVITY * DT, 760);
  } else {
    const ladderGrabBox = { x: hero.x - 4, y: hero.y - 4, w: hero.w + 8, h: hero.h + 14 };
    const ladder = (scr.ladders || []).find(l => rectsOverlap(ladderGrabBox, l));

    if (ladder && (input.wHeld || input.sHeld)) {
      hero.onLadder = true;
      hero.activeLadder = ladder;
      hero.grounded = false;
      hero.vx = 0;
      hero.vy = input.wHeld ? -CLIMB_SPEED : CLIMB_SPEED;
      const targetX = ladder.x + (ladder.w - hero.w) / 2;
      hero.x += (targetX - hero.x) * 0.45;
    } else if (!ladder) {
      hero.onLadder = false;
      hero.activeLadder = null;
    }

    if (!hero.onLadder) {
      const moveDir = (input.dHeld ? 1 : 0) - (input.aHeld ? 1 : 0);
      if (hero.controlLockTimer <= 0) {
        if (hooks && typeof hooks.applyHeroMovement === "function") {
          hooks.applyHeroMovement(scr, moveDir, WALK_SPEED);
        } else {
          hero.vx = moveDir * WALK_SPEED;
        }
      } else if (hooks && typeof hooks.applyStunFriction === "function") {
        hooks.applyStunFriction(scr, false);
      }
      hero.vy = Math.min(hero.vy + GRAVITY * DT, 760);
    } else if (!input.wHeld && !input.sHeld) {
      hero.vy = 0;
      const moveDir = (input.dHeld ? 1 : 0) - (input.aHeld ? 1 : 0);
      hero.vx = moveDir * WALK_SPEED * 0.75;
    }

    const onEscalator = Boolean(hooks && typeof hooks.isHeroOnEscalator === "function" && hooks.isHeroOnEscalator());
    const onOneWayOnly = !onEscalator && canDropThroughOneWay(scr);
    hero.downHoldTimer = (input.sHeld && onOneWayOnly) ? (hero.downHoldTimer + DT) : 0;

    // On an escalator, W/ArrowUp climbs the escalator instead of jumping; Space (or Touch JUMP) jumps off
    const explicitJumpOnEsc = onEscalator
      ? Boolean(
          (typeof keys !== "undefined" && keys.Space) ||
          (typeof touchUI !== "undefined" && Array.from(touchUI.activeTouches?.values?.() || []).some(t => t.btnId === "JUMP"))
        )
      : true;

    if (((input.jumpPressed && input.sHeld) || hero.downHoldTimer >= 0.14) && onOneWayOnly) {
      hero.dropThroughTimer = 0.22;
      hero.downHoldTimer = 0;
      hero.grounded = false;
      hero.y += 5;
    } else if (input.jumpPressed && explicitJumpOnEsc && hero.grounded && !hero.onLadder) {
      hero.grounded = false;
      hero.vy = JUMP_VEL;
      hero.jumpStretchTimer = 0.16;
      hero.landSquashTimer = 0;
      jumpedThisTick = true;
      spawnParticles(hero.x + hero.w * 0.5, hero.y + hero.h - 2, hooks?.surfaceHitParticleColor || "#cbd5e1", 4, 75);
      SFX.beep(320, 0.11, "square", 0.06, 540);
    }
  }

  const prevGroundedBeforeMove = hero.grounded;
  const prevVyBeforeMove = hero.vy;
  resolveCollisions(scr, false, jumpedThisTick);
  if (!prevGroundedBeforeMove && hero.grounded && !hero.onLadder && prevVyBeforeMove > 140) {
    hero.landSquashTimer = 0.15;
    hero.jumpStretchTimer = 0;
    const dustColor = hooks?.surfaceHitParticleColor || "#cbd5e1";
    for (let d = -1; d <= 1; d += 2) {
      game.particles.push({
        x: hero.x + hero.w * 0.5 + d * 6,
        y: hero.y + hero.h - 2,
        vx: d * (36 + Math.random() * 28),
        vy: -18 - Math.random() * 22,
        life: 0.24,
        maxLife: 0.24,
        color: dustColor,
        size: 3.5
      });
    }
  }
  hero._wasGrounded = hero.grounded;
  hero.x = Math.max(0, Math.min(game.worldW - hero.w, hero.x));

  const fallDeathMargin = hooks?.fallDeathMargin ?? 40;
  if (hero.y > game.worldH + fallDeathMargin && game.state === "PLAY") {
    hero.hp = 0;
    game.state = "GAMEOVER";
    SFX.beep(110, 0.35, "sawtooth", 0.15, 45);
    SFX.syncBgm();
    return;
  }

  if (hero.traits.asthma && hero.asthmaPending && hero.grounded) {
    hero.asthmaPending = false;
    hero.asthmaStun = hero.stats.stunDurationSec;
    if (!(hooks && typeof hooks.applyStunFriction === "function")) hero.vx = 0;
    SFX.beep(180, 0.3, "sine", 0.09, 110);
    return;
  }

  const exitLocked = Boolean(scr.exit?.lockedUntilBossDead && !game.bossDefeated);
  if (scr.exit && !exitLocked && rectsOverlap(hero, scr.exit)) {
    advanceToNextScreen();
    return;
  }

  if (hero.onLadder) {
    hero.animState = "CLIMB";
    if (Math.abs(hero.vy) > 1) hero.animTimer += DT * 9;
  } else if (!hero.grounded) {
    hero.animState = "JUMP";
  } else if (Math.abs(hero.vx) > 8) {
    hero.animState = "RUN";
    hero.animTimer += DT * 12;
    if (hero.footstepDustTimer <= 0) {
      hero.footstepDustTimer = 0.22;
      game.particles.push({
        x: hero.x + hero.w * 0.5 - (hero.vx > 0 ? 5 : -5),
        y: hero.y + hero.h - 2,
        vx: -(hero.vx > 0 ? 1 : -1) * (18 + Math.random() * 18),
        vy: -14 - Math.random() * 16,
        life: 0.22,
        maxLife: 0.22,
        color: hooks?.surfaceHitParticleColor || "#cbd5e1",
        size: 2.6 + Math.random() * 1.4
      });
    }
  } else {
    hero.animState = "IDLE";
    hero.animTimer = 0;
  }

  if (hero.gunBurstRemaining === 0 && hero.gunReloadTimer <= 0 && input.gunHeld) {
    hero.gunBurstRemaining = GUN_BURST_COUNT;
  }

  if (hero.gunBurstRemaining > 0 && hero.gunCooldown <= 0) {
    const spreadAngle = hero.traits.tremor ? (Math.random() - 0.5) * hero.stats.spreadRad : 0;
    const fireAngle = hero.aimAngle + spreadAngle;
    const dirX = Math.cos(fireAngle);
    const dirY = Math.sin(fireAngle);
    const muzzle = typeof getHeroGunMuzzlePos === "function"
      ? getHeroGunMuzzlePos()
      : { x: shoulderX + dirX * 18, y: shoulderY + dirY * 18 };

    hero.gunCooldown = GUN_SHOT_INTERVAL;
    hero.gunBurstRemaining--;
    if (hero.gunBurstRemaining === 0) {
      hero.gunReloadTimer = GUN_RELOAD_TIME;
      hero._reloadMagDropped = false;
    }

    hero.recoilKick = 4.2;
    hero.muzzleFlashTimer = 0.075;
    hero.muzzleFlashFrame = ((hero.muzzleFlashFrame || 0) + 1) % 3;

    // Eject spinning brass shell casing from breech
    const breechX = shoulderX + dirX * 7;
    const breechY = shoulderY + dirY * 7 - 2;
    game.particles.push({
      kind: "shell",
      x: breechX,
      y: breechY,
      vx: -hero.facing * (48 + Math.random() * 34) + hero.vx * 0.15,
      vy: -95 - Math.random() * 55,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 12),
      bounces: 0,
      life: 0.65,
      maxLife: 0.65,
      color: "#facc15",
      size: 3.4
    });

    SFX.beep(780, 0.065, "square", 0.09, 180);

    const barrelHit = findSurfaceHit(scr, shoulderX, shoulderY, muzzle.x, muzzle.y);
    if (barrelHit) {
      spawnParticles(barrelHit.x, barrelHit.y, hooks?.surfaceHitParticleColor || "#5c4033", 4, 80);
    } else {
      const bulletSpeed = hero.stats.bulletSpeed * BULLET_SPEED_MULT;
      game.bullets.push({
        x: muzzle.x,
        y: muzzle.y,
        vx: dirX * bulletSpeed,
        vy: dirY * bulletSpeed,
        traveled: 0,
        dropStartDist: HALF_W * hero.stats.bulletDropRatio * BULLET_DROP_DIST_MULT,
        damage: 10
      });
    }
  }

  if (input.bonePressed && hero.bones > 0) {
    const dirX = Math.cos(hero.aimAngle);
    const dirY = Math.sin(hero.aimAngle);
    hero.bones--;
    hero.throwAnimTimer = 0.24;
    game.bones.push({
      x: shoulderX + dirX * 18,
      y: shoulderY + dirY * 18 - 4,
      vx: dirX * 480 + hero.vx * 0.15,
      vy: dirY * 480 - 150,
      rot: 0
    });
    SFX.beep(440, 0.12, "triangle", 0.09, 680);
  }

  if (input.hatPressed && hero.hasMissileHat && hero.hatAmmo > 0) {
    const dirX = Math.cos(hero.aimAngle);
    const dirY = Math.sin(hero.aimAngle);
    hero.hatAmmo--;
    hero.hatRecoilTimer = 0.28;
    game.missiles.push({
      x: shoulderX + dirX * 12,
      y: hero.y - 4,
      r: 11,
      vx: dirX * 420 + hero.vx * 0.25,
      vy: dirY * 420 - 140,
      rot: 0,
      spinDir: dirX >= 0 ? 1 : -1,
      timer: 0,
      fuse: CANNON_FUSE_SEC,
      damage: CANNON_DAMAGE,
      splashRadius: CANNON_AOE_RADIUS,
      fromEnemy: false
    });
    spawnParticles(shoulderX + dirX * 12, hero.y - 4, "#facc15", 8, 120);
    SFX.beep(190, 0.24, "sawtooth", 0.12, 85);
  }
}

function resolveCollisions(scr, stunned, jumpedThisTick = false) {
  const hooks = UBPhysics.getHooks(scr);
  const onActiveLadder = hero.onLadder && hero.activeLadder;
  const onActiveEscalator = !jumpedThisTick && Boolean(hooks && typeof hooks.isHeroOnEscalator === "function" && hooks.isHeroOnEscalator());
  const wasGrounded = hero.grounded && !jumpedThisTick && !hero.onLadder;

  hero.x += hero.vx * DT;
  for (const s of (scr.solids || [])) {
    if (onActiveEscalator && s.isMallSlab && !s.isBottomFloor) continue;
    if (rectsOverlap(hero, s)) {
      if (onActiveLadder && s.y < game.worldH - 40 && Math.abs((hero.y + hero.h) - s.y) <= 18) continue;
      if (hero.vx > 0) hero.x = s.x - hero.w;
      else if (hero.vx < 0) hero.x = s.x + s.w;
      hero.vx = 0;
    }
  }

  const prevBottom = hero.y + hero.h;
  hero.y += hero.vy * DT;
  hero.grounded = false;

  for (const s of (scr.solids || [])) {
    if (onActiveEscalator && s.isMallSlab && !s.isBottomFloor) continue;
    // Only bypass thin horizontal slab decks overlapping a ladder — NEVER bypass tall vertical pillars or walls!
    if (onActiveLadder && s.y < game.worldH - 40 && !s.isPillar && s.h <= 56) {
      const overlapsLadderX = s.x < hero.activeLadder.x + hero.activeLadder.w + 8 &&
                              s.x + s.w > hero.activeLadder.x - 8;
      if (overlapsLadderX) continue;
    }
    if (rectsOverlap(hero, s)) {
      if (hero.vy > 0 && prevBottom <= s.y + 18) {
        hero.y = s.y - hero.h;
        hero.vy = 0;
        hero.grounded = true;
      } else if (hero.vy < 0 && hero.y >= s.y + s.h - 18) {
        hero.y = s.y + s.h;
        hero.vy = 0;
      } else {
        // Side-embed safety: push out horizontally to the nearer face instead of warping to top of pillar!
        const heroCx = hero.x + hero.w * 0.5;
        const solidCx = s.x + s.w * 0.5;
        hero.x = heroCx < solidCx ? (s.x - hero.w) : (s.x + s.w);
        hero.vx = 0;
      }
    }
  }

  if (!hero.onLadder && Array.isArray(scr.slopes)) {
    const slopeInfo = getActiveHeroFootSlopeInfo(scr);
    if (slopeInfo !== null) {
      const curBottom = hero.y + hero.h;
      const snapTol = onActiveEscalator ? 26 : 16;
      if (hero.vy >= 0 && prevBottom <= slopeInfo.y + snapTol && curBottom >= slopeInfo.y) {
        hero.y = slopeInfo.y - hero.h;
        hero.vy = 0;
        hero.grounded = true;
      } else if (wasGrounded && hero.vy >= 0 && slopeInfo.y >= curBottom && (slopeInfo.y - curBottom) <= snapTol) {
        hero.y = slopeInfo.y - hero.h;
        hero.vy = 0;
        hero.grounded = true;
      }
    }
  }

  if (!hero.onLadder && hero.vy >= 0 && (stunned || hero.dropThroughTimer <= 0)) {
    for (const p of (scr.oneWay || [])) {
      if (hero.x + hero.w > p.x && hero.x < p.x + p.w && prevBottom <= p.y + 6 && hero.y + hero.h >= p.y) {
        hero.y = p.y - hero.h;
        hero.vy = 0;
        hero.grounded = true;
      }
    }
  }
}

function detonateCannonBall(m, scr) {
  const hooks = UBPhysics.getHooks(scr);
  game.shakeTimer = 0.30;
  spawnParticles(m.x, m.y, "#ef4444", 24, 260);
  spawnParticles(m.x, m.y, "#facc15", 16, 210);
  spawnParticles(m.x, m.y, "#334155", 12, 160);
  game.shockwaves.push({ x: m.x, y: m.y, radius: 14, maxRadius: m.splashRadius, life: 0.28, maxLife: 0.28 });
  SFX.beep(95, 0.34, "sawtooth", 0.16, 36);

  if (m.fromEnemy) {
    const closestX = Math.max(hero.x, Math.min(m.x, hero.x + hero.w));
    const closestY = Math.max(hero.y, Math.min(m.y, hero.y + hero.h));
    if (Math.hypot(m.x - closestX, m.y - closestY) <= m.splashRadius && game.state === "PLAY") {
      hero.invulnTimer = 0;
      hero.hp = 0;
      spawnParticles(hero.x + hero.w / 2, hero.y + hero.h / 2, "#dc2626", 24, 240);
      SFX.beep(110, 0.35, "sawtooth", 0.15, 45);
      game.state = "GAMEOVER";
      SFX.syncBgm();
    }
    return;
  }

  for (const e of (scr.enemies || [])) {
    if (!e.alive) continue;
    const closestX = Math.max(e.x, Math.min(m.x, e.x + e.w));
    const closestY = Math.max(e.y, Math.min(m.y, e.y + e.h));
    if (Math.hypot(m.x - closestX, m.y - closestY) <= m.splashRadius) {
      if (isEnemyUntargetable(e, scr) && hooks && typeof hooks.wakeAmbushHazard === "function") {
        hooks.wakeAmbushHazard(e, m.x);
      }
      damageEnemy(e, m.damage, m.x, m.y, true);
    }
  }
}

function segmentHitsBox(x1, y1, x2, y2, box) {
  const minX = box.x, maxX = box.x + box.w;
  const minY = box.y, maxY = box.y + box.h;
  let t0 = 0, t1 = 1;
  const dx = x2 - x1, dy = y2 - y1;
  const checks = [[-dx, x1 - minX], [dx, maxX - x1], [-dy, y1 - minY], [dy, maxY - y1]];

  for (let i = 0; i < 4; i++) {
    const [p, q] = checks[i];
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return { x: x1 + dx * t0, y: y1 + dy * t0, t: t0 };
}

function segmentHitsSlope(x1, y1, x2, y2, sl) {
  const dx = x2 - x1, dy = y2 - y1;
  const sx = sl.x2 - sl.x1, sy = sl.y2 - sl.y1;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-6) return null;

  const qpx = sl.x1 - x1, qpy = sl.y1 - y1;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: x1 + dx * t, y: y1 + dy * t, t };
  }
  return null;
}

function findSurfaceHit(scr, x1, y1, x2, y2) {
  if (!scr) return null;
  let best = null;
  for (const s of (scr.solids || [])) {
    const hit = segmentHitsBox(x1, y1, x2, y2, s);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  if (Array.isArray(scr.slopes)) {
    for (const sl of scr.slopes) {
      const hit = segmentHitsSlope(x1, y1, x2, y2, sl);
      if (hit && (!best || hit.t < best.t)) best = hit;
    }
  }
  return best;
}

function stepProjectilesAndPickups(scr) {
  scatterTreasureRoomItems(scr);
  const hooks = UBPhysics.getHooks(scr);
  const surfaceColor = hooks?.surfaceHitParticleColor || "#5c4033";
  const arrowImpactColor = hooks?.arrowHitParticleColor || "#cbd5e1";
  if (!Array.isArray(game.enemyProjectiles)) game.enemyProjectiles = [];

  for (const p of (scr.pickups || [])) {
    if (p.collected || !rectsOverlap(hero, p)) continue;
    p.collected = true;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    if (p.type === "chicken") {
      hero.hp = Math.min(hero.maxHp, hero.hp + 50);
      hero.bones += 2;
      hero.asthma = 0;
      hero.poisoned = false;
      hero.poisonTickTimer = 0;
      hero.poisonTimer = 0;
      if (typeof clearMucusSlow003 === "function") clearMucusSlow003();
      game.score += 200;
      spawnParticles(cx, cy, "#e08a2e", 10, 140);
      SFX.beep(520, 0.18, "triangle", 0.1, 880);
    } else if (p.type === "hat") {
      hero.hasMissileHat = true;
      hero.hatMaxAmmo = CANNON_ROUNDS_PER_ROOM;
      hero.hatAmmo = CANNON_ROUNDS_PER_ROOM;
      game.score += 500;
      spawnParticles(cx, cy, "#f5c518", 14, 160);
      SFX.beep(440, 0.25, "square", 0.1, 990);
    } else if (p.type === "crown" || p.type === "coin") {
      game.score += p.scoreValue || 250;
      spawnParticles(cx, cy, p.type === "coin" ? "#facc15" : "#dc2626", 10, 140);
      SFX.beep(660, 0.14, "sine", 0.1, 1040);
    } else if (p.type === "treasure") {
      game.score += p.scoreValue || 1500;
      const burstColor = p.treasureVariant === 2 ? "#38bdf8" : (p.treasureVariant === 1 ? "#f43f5e" : "#ffd700");
      spawnParticles(cx, cy, burstColor, 22, 210);
      spawnParticles(cx, cy, "#facc15", 14, 170);
      SFX.beep(523 + (p.treasureVariant || 0) * 130, 0.25, "square", 0.12, 1046);
    }
  }

  for (let i = game.bullets.length - 1; i >= 0; i--) {
    const b = game.bullets[i];
    b.vy += (b.traveled >= b.dropStartDist ? 2200 : 260) * DT;

    const prevX = b.x, prevY = b.y;
    const stepX = b.vx * DT, stepY = b.vy * DT;
    b.x += stepX;
    b.y += stepY;
    b.traveled += Math.hypot(stepX, stepY);

    const hitSurface = findSurfaceHit(scr, prevX, prevY, b.x, b.y);
    if (hitSurface || b.y > game.worldH || b.x < 0 || b.x > game.worldW) {
      spawnParticles(hitSurface ? hitSurface.x : b.x, hitSurface ? hitSurface.y : b.y, surfaceColor, 4, 80);
      game.bullets.splice(i, 1);
      continue;
    }

    let hitEnemy = false;
    for (const e of (scr.enemies || [])) {
      if (!e.alive || e.fallingIntoChasm || isEnemyUntargetable(e, scr)) continue;
      if (segmentHitsBox(prevX, prevY, b.x, b.y, e)) {
        damageEnemy(e, b.damage, b.x, b.y, false);
        if (typeof spawnBulletHitSparks === "function") spawnBulletHitSparks(b.x, b.y);
        hitEnemy = true;
        break;
      }
    }
    if (hitEnemy) game.bullets.splice(i, 1);
  }

  for (let i = game.bones.length - 1; i >= 0; i--) {
    const bone = game.bones[i];
    const prevX = bone.x, prevY = bone.y;
    bone.vy += 760 * DT;
    bone.x += bone.vx * DT;
    bone.y += bone.vy * DT;
    bone.rot += 15 * DT;

    const hitSurface = findSurfaceHit(scr, prevX, prevY, bone.x, bone.y);
    if (hitSurface || bone.y > game.worldH || bone.x < -40 || bone.x > game.worldW + 40) {
      spawnParticles(hitSurface ? hitSurface.x : bone.x, hitSurface ? hitSurface.y : bone.y, "#f8fafc", 8, 130);
      SFX.beep(220, 0.08, "triangle", 0.07, 120);
      game.bones.splice(i, 1);
      continue;
    }

    let hitEnemy = false;
    for (const e of (scr.enemies || [])) {
      if (!e.alive || e.fallingIntoChasm || isEnemyUntargetable(e, scr)) continue;
      if (bone.x >= e.x - 6 && bone.x <= e.x + e.w + 6 && bone.y >= e.y - 6 && bone.y <= e.y + e.h + 6) {
        damageEnemy(e, Math.max(1, Math.round(e.hp * 0.15)), bone.x, bone.y, false);
        spawnParticles(bone.x, bone.y, "#fef08a", 12, 170);
        hitEnemy = true;
        break;
      }
    }
    if (hitEnemy) game.bones.splice(i, 1);
  }

  for (let i = game.enemyProjectiles.length - 1; i >= 0; i--) {
    const proj = game.enemyProjectiles[i];
    proj.life = (proj.life ?? 5.5) - DT;
    if (proj.life <= 0) {
      game.enemyProjectiles.splice(i, 1);
      continue;
    }

    const prevCx = proj.x + (proj.w || 28) * 0.5;
    const prevCy = proj.y + (proj.h || 6) * 0.5;
    const isStraight = proj.kind === "arrow" || proj.type === "arrow" || proj.gravity === 0;
    if (!isStraight) proj.vy += (proj.gravity ?? 95) * DT;
    proj.x += proj.vx * DT;
    proj.y += proj.vy * DT;
    proj.angle = Math.atan2(proj.vy, proj.vx);
    const curCx = proj.x + (proj.w || 28) * 0.5;
    const curCy = proj.y + (proj.h || 6) * 0.5;

    const hitSurface = findSurfaceHit(scr, prevCx, prevCy, curCx, curCy);
    if (hitSurface || curCy > game.worldH || curCx < -30 || curCx > game.worldW + 30) {
      spawnParticles(hitSurface ? hitSurface.x : curCx, hitSurface ? hitSurface.y : curCy, arrowImpactColor, 6, 100);
      SFX.beep(310, 0.05, "triangle", 0.05, 190);
      game.enemyProjectiles.splice(i, 1);
      continue;
    }

    if (segmentHitsBox(prevCx, prevCy, curCx, curCy, hero) || rectsOverlap(proj, hero)) {
      const knockDir = proj.vx >= 0 ? 1 : -1;
      damageHero(proj.damage || 16, knockDir, ENEMY_PROJECTILE_KNOCK_SCALE, ENEMY_PROJECTILE_STUN_SEC, proj.ownerRef || null);
      spawnParticles(curCx, curCy, "#bae6fd", 8, 130);
      game.enemyProjectiles.splice(i, 1);
    }
  }

  for (let i = game.missiles.length - 1; i >= 0; i--) {
    const m = game.missiles[i];
    const r = m.r || 11;
    m.timer += DT;
    m.rot += m.spinDir * CANNON_SPIN_RAD_PER_SEC * DT;

    if (Math.random() < 0.65) spawnParticles(m.x, m.y - r * 0.6, "#fb923c", 1, 55);

    m.x += m.vx * DT;
    if (m.x - r < 24) {
      m.x = 24 + r;
      m.vx = Math.abs(m.vx) * 0.65;
      m.spinDir = 1;
    } else if (m.x + r > game.worldW - 24) {
      m.x = game.worldW - 24 - r;
      m.vx = -Math.abs(m.vx) * 0.65;
      m.spinDir = -1;
    }

    for (const s of (scr.solids || [])) {
      if (m.y + r > s.y + 2 && m.y - r < s.y + s.h - 2) {
        if (m.vx > 0 && m.x + r > s.x && m.x - r < s.x) {
          m.x = s.x - r;
          m.vx = -Math.abs(m.vx) * 0.65;
          m.spinDir = -1;
          SFX.beep(240, 0.04, "triangle", 0.05, 160);
        } else if (m.vx < 0 && m.x - r < s.x + s.w && m.x + r > s.x + s.w) {
          m.x = s.x + s.w + r;
          m.vx = Math.abs(m.vx) * 0.65;
          m.spinDir = 1;
          SFX.beep(240, 0.04, "triangle", 0.05, 160);
        }
      }
    }

    const prevBottom = m.y + r;
    m.vy = Math.min(m.vy + 1240 * DT, 820);
    m.y += m.vy * DT;

    let landedSurfaceY = null;
    for (const s of (scr.solids || [])) {
      if (m.x + r > s.x && m.x - r < s.x + s.w) {
        if (m.vy >= 0 && prevBottom <= s.y + 10 && m.y + r >= s.y) {
          if (landedSurfaceY === null || s.y < landedSurfaceY) landedSurfaceY = s.y;
        } else if (m.vy < 0 && m.y - r <= s.y + s.h && m.y + r > s.y + s.h) {
          m.y = s.y + s.h + r;
          m.vy = Math.abs(m.vy) * 0.5;
        }
      }
    }

    if (m.vy >= 0 && Array.isArray(scr.slopes)) {
      const slY = sampleActiveSlopeY(scr, m.x);
      if (slY !== null && prevBottom <= slY + 14 && m.y + r >= slY) {
        if (landedSurfaceY === null || slY < landedSurfaceY) landedSurfaceY = slY;
      }
    }

    if (m.vy >= 0) {
      for (const p of (scr.oneWay || [])) {
        if (m.x + r > p.x && m.x - r < p.x + p.w && prevBottom <= p.y + 10 && m.y + r >= p.y) {
          if (landedSurfaceY === null || p.y < landedSurfaceY) landedSurfaceY = p.y;
        }
      }
    }

    if (landedSurfaceY !== null) {
      m.y = landedSurfaceY - r;
      if (m.vy > 125) {
        m.vy = -m.vy * 0.54;
        m.vx *= 0.86;
        SFX.beep(210, 0.04, "triangle", 0.05, 140);
      } else {
        m.vy = 0;
        m.vx *= Math.pow(0.42, DT);
      }
    }

    if (m.fromEnemy) {
      if (m.x + r > hero.x && m.x - r < hero.x + hero.w && m.y + r > hero.y && m.y - r < hero.y + hero.h) {
        const bounceDir = (m.x < hero.x + hero.w * 0.5) ? -1 : 1;
        m.vx = bounceDir * Math.max(120, Math.abs(m.vx) * 0.55);
        m.vy = Math.min(m.vy, -140);
        m.spinDir = bounceDir;
      }
    } else {
      for (const e of (scr.enemies || [])) {
        if (!e.alive || e.fallingIntoChasm) continue;
        if (isEnemyUntargetable(e, scr)) {
          if (hooks && typeof hooks.onCannonNearUntargetable === "function") {
            hooks.onCannonNearUntargetable(e, m);
          }
          continue;
        }
        if (m.x + r > e.x && m.x - r < e.x + e.w && m.y + r > e.y && m.y - r < e.y + e.h) {
          const bounceDir = (m.x < e.x + e.w * 0.5) ? -1 : 1;
          m.vx = bounceDir * Math.max(120, Math.abs(m.vx) * 0.55);
          m.vy = Math.min(m.vy, -140);
          m.spinDir = bounceDir;
          break;
        }
      }
    }

    if (m.timer >= (m.fuse || CANNON_FUSE_SEC)) {
      detonateCannonBall(m, scr);
      game.missiles.splice(i, 1);
    }
  }
}

function getSupportingFloorYAt(scr, footX, footY, tolerance = 28) {
  let bestY = null;

  if (Array.isArray(scr.slopes) && scr.slopes.length > 0) {
    const slY = sampleActiveSlopeY(scr, footX);
    if (slY !== null && Math.abs(slY - footY) <= tolerance + 8) bestY = slY;
  }

  for (const s of (scr.solids || [])) {
    if (s.y <= 32) continue;
    if (s.w > 36 && footX >= s.x && footX <= s.x + s.w && s.y >= footY - tolerance && s.y <= footY + tolerance) {
      if (bestY === null || s.y < bestY) bestY = s.y;
    }
  }

  for (const p of (scr.oneWay || [])) {
    if (footX >= p.x && footX <= p.x + p.w && p.y >= footY - tolerance && p.y <= footY + tolerance) {
      if (bestY === null || p.y < bestY) bestY = p.y;
    }
  }

  return bestY;
}

function snapEnemyToGround(scr, e) {
  if (e.fallingIntoChasm) return;
  const bestFloorY = getSupportingFloorYAt(scr, e.x + e.w * 0.5, e.y + e.h, 28);
  if (bestFloorY !== null) {
    e.y = bestFloorY - e.h;
    return;
  }
  if (isSlopeStageActive(scr)) {
    e.fallingIntoChasm = true;
    e.vy = 80;
  }
}

function damageEnemy(enemy, dmg, hitX, hitY, isCannonBlast = false) {
  if (!enemy || !enemy.alive || isEnemyUntargetable(enemy, game.activeScreen)) return;
  const maxHp = enemy.maxHp || enemy.hp || 1;
  const prevHp = enemy.hp;

  const hooks = UBPhysics.getHooks(game.activeScreen);
  if (hooks && typeof hooks.modifyEnemyDamage === "function") {
    const modded = hooks.modifyEnemyDamage(enemy, dmg, hitX, hitY, isCannonBlast);
    if (Number.isFinite(modded)) dmg = modded;
  }

  // Armor deflection (e.g. frontal shot on Book 4 Juggernaut — only his rear green tank takes damage!)
  if (dmg <= 0) {
    enemy.seenByPlayer = true;
    spawnParticles(hitX, hitY, "#cbd5e1", 6, 130);
    SFX.beep(780, 0.05, "triangle", 0.06, 520);
    return;
  }

  enemy.hp -= dmg;
  enemy.hurtTimer = 0.14;
  enemy.seenByPlayer = true;
  enemy.hitSquashTimer = 0.14;
  spawnParticles(hitX, hitY, "#dc2626", 6, 120);
  SFX.beep(190, 0.07, "square", 0.07, 110);

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    enemy.stunTimer = 0;
    enemy.aiState = "DEAD";
    enemy.deathAnimMax = enemy.isBoss ? 0.72 : 0.44;
    enemy.deathAnimTimer = enemy.deathAnimMax;
    enemy.deathDir = (enemy.x + enemy.w * 0.5) >= hitX ? 1 : -1;
    game.score += enemy.scoreValue || 250;

    if (enemy.kind === "alien" && game.activeScreen && Array.isArray(game.activeScreen.pickups)) {
      game.activeScreen.pickups.push({
        type: "hat",
        name: "頂帽大炮",
        x: Math.round(enemy.x + enemy.w * 0.5 - 22),
        y: Math.round(enemy.y + enemy.h - 32),
        w: 44,
        h: 32,
        collected: false
      });
      spawnParticles(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#38bdf8", 22, 210);
      SFX.beep(520, 0.28, "triangle", 0.12, 980);
    }

    if (enemy.isBoss) {
      game.bossDefeated = true;
      game.shakeTimer = 0.45;
      SFX.beep(440, 0.35, "triangle", 0.12, 880);
    }
    spawnParticles(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#1e293b", 16, 200);
    SFX.beep(150, 0.22, "sawtooth", 0.1, 55);
    return;
  }

  const threshold30 = maxHp * ENEMY_LOW_HP_THRESHOLD;
  if (!enemy._below30StunDone && prevHp >= threshold30 && enemy.hp < threshold30) {
    enemy._below30StunDone = true;
    enemy.stunTimer = ENEMY_LOW_HP_STUN_SEC;
    if (enemy.aiState !== "LEAP") {
      enemy.aiState = "STUN";
      enemy.cannonWindingUp = false;
      enemy.aiTimer = 0;
      enemy.slashTimer = 0;
    }
    spawnParticles(enemy.x + enemy.w * 0.5, enemy.y + 8, "#fde047", 10, 130);
    SFX.beep(310, 0.14, "triangle", 0.08, 170);
  }

  if (hooks && typeof hooks.onEnemyDamaged === "function") {
    hooks.onEnemyDamaged(enemy, hitX, isCannonBlast);
  }
}

function stepSharedHatAlien(e, scr, playerSawEnemy) {
  if (game.state === "PLAY" && playerSawEnemy) {
    e.activeTimer = (e.activeTimer || 0) + DT;
  }
  const ex = e.x + e.w * 0.5;
  const hx = hero.x + hero.w * 0.5;
  const dx = hx - ex;
  const dy = Math.abs((hero.y + hero.h) - (e.y + e.h));
  if (game.state === "PLAY") e.facing = dx < 0 ? -1 : 1;
  snapEnemyToGround(scr, e);

  if (playerSawEnemy && !e.hasFiredCannon && game.state === "PLAY" && e.activeTimer >= ALIEN_SAFE_START_SEC) {
    const shouldEngage = (Math.abs(dx) <= ALIEN_SIGHT_RANGE && dy <= 110) || e.hp < e.maxHp;
    if (shouldEngage && !e.cannonWindingUp) {
      e.cannonWindingUp = true;
      e.cannonWindupTimer = 0.55;
      SFX.beep(300, 0.14, "square", 0.08, 460);
    }

    if (e.cannonWindingUp) {
      e.cannonWindupTimer -= DT;
      if (e.cannonWindupTimer <= 0) {
        e.cannonWindingUp = false;
        e.hasFiredCannon = true;

        const launchX = ex + e.facing * 10;
        const launchY = e.y + 8;
        const maxVx = 440 * ALIEN_CANNON_SPEED_MULT;
        const targetVx = Math.max(-maxVx, Math.min(maxVx, (hx - launchX) * 1.12 * ALIEN_CANNON_SPEED_MULT));

        game.missiles.push({
          x: launchX,
          y: launchY,
          r: 11,
          vx: targetVx,
          vy: -210 * ALIEN_CANNON_SPEED_MULT,
          rot: 0,
          spinDir: e.facing,
          timer: 0,
          fuse: CANNON_FUSE_SEC,
          damage: CANNON_DAMAGE,
          splashRadius: CANNON_AOE_RADIUS,
          fromEnemy: true
        });
        spawnParticles(launchX, launchY, "#ef4444", 12, 150);
        SFX.beep(175, 0.26, "sawtooth", 0.13, 75);
      }
    }
  }
}

function stepEnemies(scr) {
  if (game.roomType === "START" && game.transitions === 0 && !hero.hasMissileHat && !scr._alienSpawned) {
    if (typeof ensureStartScreenAlien === "function") ensureStartScreenAlien(scr);
  }

  const atkMult = getCompoundAttackMultiplier(game.transitions);
  const hooks = UBPhysics.getHooks(scr);

  for (const e of (scr.enemies || [])) {
    if (!e.alive) {
      if ((e.deathAnimTimer || 0) > 0) {
        e.deathAnimTimer = Math.max(0, e.deathAnimTimer - DT);
      }
      continue;
    }
    if (e.hurtTimer > 0) e.hurtTimer = Math.max(0, e.hurtTimer - DT);
    if (e.hitSquashTimer > 0) e.hitSquashTimer = Math.max(0, e.hitSquashTimer - DT);

    if (e.fallingIntoChasm) {
      e.vy = (e.vy || 0) + 1280 * DT;
      e.x += (e.knockVx || 0) * 0.4 * DT;
      e.y += e.vy * DT;
      if (e.y > game.worldH + 36) {
        e.alive = false;
        game.score += e.scoreValue || 250;
        SFX.beep(130, 0.24, "sawtooth", 0.09, 48);
      }
      continue;
    }

    if (e.knockTimer > 0) {
      e.knockTimer = Math.max(0, e.knockTimer - DT);
      if ((e.stunTimer || 0) > 0) e.stunTimer = Math.max(0, e.stunTimer - DT);
      e.x = Math.max(24, Math.min(game.worldW - 24 - e.w, e.x + (e.knockVx || 0) * DT));
      if (!e.isFlying) snapEnemyToGround(scr, e);
      continue;
    }

    // Universal post-hit enemy idle window (2–4s) across all books
    if ((e.postHitIdleTimer || 0) > 0 && e.aiState !== "LEAP" && e.kind !== "yeti_hand") {
      e.postHitIdleTimer = Math.max(0, e.postHitIdleTimer - DT);
      e.alerted = false;
      e.aggroTimer = 0;
      if (e.kind === "sandworm") {
        const floorY = e.floorY || ((scr && scr.worldH ? scr.worldH : 720) - 34);
        e.y = floorY - e.h;
        e.vx = 0;
      } else if (e.kind === "snake" || e.kind === "scorpion" || e.kind === "dartman" ||
                 e.kind === "aibot" || e.kind === "man_with_flyer" || e.kind === "shielded_man" || e.kind === "mall_boss" ||
                 e.kind === "cave_bat" || e.kind === "spider_hybrid" || e.kind === "gargoyle" || e.kind === "vampire_boss") {
        e.vx = 0;
      } else {
        const floorUnder = getSupportingFloorYAt(scr, e.x + e.w * 0.5, e.y + e.h, 28);
        if (floorUnder !== null) {
          e.y = floorUnder - e.h;
          e.vy = 0;
        } else {
          e.vy = Math.min((e.vy || 0) + 1220 * DT, 760);
          e.y += e.vy * DT;
          snapEnemyToGround(scr, e);
        }
      }
      if (e.postHitIdleTimer === 0) {
        if (e.kind === "sandworm") e.state = "WALK";
        else if (e.kind === "snake") e.state = "COILED";
        else if (e.kind === "scorpion" || e.kind === "dartman" ||
                 e.kind === "aibot" || e.kind === "man_with_flyer" || e.kind === "shielded_man" || e.kind === "mall_boss" ||
                 e.kind === "cave_bat" || e.kind === "spider_hybrid" || e.kind === "gargoyle" || e.kind === "vampire_boss") {
          e.state = e.kind === "vampire_boss" ? "HOVER" : "PATROL";
        }
        else if (e.kind === "bowman") e.aiState = "IDLE";
        else e.aiState = e.isBoss ? "CHASE" : "PATROL";
      }
      continue;
    }

    // Allow stage-specific ambush hazards (e.g., Yeti Hand) to manage their own stun timers
    if (hooks && typeof hooks.bypassStunForEnemy === "function" && hooks.bypassStunForEnemy(e)) {
      if (typeof hooks.stepEnemy === "function" && hooks.stepEnemy(e, scr, atkMult, false)) continue;
    }

    if ((e.stunTimer || 0) > 0 && e.aiState !== "LEAP") {
      e.stunTimer = Math.max(0, e.stunTimer - DT);
      if (!e.isFlying) {
        const floorUnder = getSupportingFloorYAt(scr, e.x + e.w * 0.5, e.y + e.h, 28);
        if (floorUnder !== null) {
          e.y = floorUnder - e.h;
          e.vy = 0;
        } else {
          e.vy = Math.min((e.vy || 0) + 1220 * DT, 760);
          e.y += e.vy * DT;
          const landedY = getSupportingFloorYAt(scr, e.x + e.w * 0.5, e.y + e.h, 18);
          if (landedY !== null) {
            e.y = landedY - e.h;
            e.vy = 0;
          } else if (e.y > game.worldH + 36) {
            e.alive = false;
            game.score += e.scoreValue || 250;
            SFX.beep(130, 0.24, "sawtooth", 0.09, 48);
            continue;
          }
        }
      }
      if (e.stunTimer === 0 && e.aiState === "STUN") {
        if (e.kind === "alien") {
          e.aiState = "IDLE";
        } else if (hooks && typeof hooks.onEnemyStunEnd === "function") {
          hooks.onEnemyStunEnd(e);
        } else {
          e.aiState = e.alerted ? "CHASE" : "PATROL";
        }
      }
      continue;
    }

    const playerSawEnemy = hasPlayerSeenEnemy(e);
    if (hooks && typeof hooks.stepEnemy === "function" && hooks.stepEnemy(e, scr, atkMult, playerSawEnemy)) {
      continue;
    }

    if (e.kind === "alien") {
      stepSharedHatAlien(e, scr, playerSawEnemy);
    }
  }
}

function stepParticles() {
  const scr = game.activeScreen;
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= DT;
    const isCasing = p.kind === "shell" || p.kind === "mag";
    p.vy += (isCasing ? 760 : 420) * DT;
    const prevY = p.y;
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    if (isCasing) {
      p.rot = (p.rot || 0) + (p.vrot || 0) * DT;
      if (scr && p.vy > 0 && (p.bounces || 0) < 2) {
        const floorY = getSupportingFloorYAt(scr, p.x, p.y, 12);
        if (floorY !== null && prevY <= floorY + 4 && p.y >= floorY - 2) {
          p.y = floorY - 2;
          p.vy = -Math.abs(p.vy) * 0.42;
          p.vx *= 0.62;
          p.vrot *= 0.55;
          p.bounces = (p.bounces || 0) + 1;
        }
      }
    }
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  for (let i = game.shockwaves.length - 1; i >= 0; i--) {
    const sw = game.shockwaves[i];
    sw.life -= DT;
    const progress = 1 - Math.max(0, sw.life / sw.maxLife);
    sw.radius = 14 + (sw.maxRadius - 14) * progress;
    if (sw.life <= 0) game.shockwaves.splice(i, 1);
  }

  const hooks = UBPhysics.getHooks(game.activeScreen);
  if (hooks && typeof hooks.stepWeather === "function") {
    hooks.stepWeather(game.activeScreen);
  }
}
