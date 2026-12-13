// Stages/004/physics004.js // Book 04 (Mega Mall) Interactive Escalator Physics, Projectiles & Runtime Hooks
"use strict";

function isMallStageActive004(scr) {
  const id = String((scr && scr.stageId) || (typeof game !== "undefined" && game.stageId) || "").padStart(3, "0");
  return id === "004";
}

// ============================================================================
// INTERACTIVE ESCALATOR TRAVERSAL (1F <-> 2F <-> 3F)
// ============================================================================

function getEscalatorProgressAtX004(esc, x) {
  return ((x - esc.botStepX) * esc.ascendDir) / Math.max(1, esc.slopeSpanX);
}

function sampleEscalatorSurfaceY004(esc, x) {
  const t = getEscalatorProgressAtX004(esc, x);
  if (t <= 0) return esc.lowerY;
  if (t >= 1) return esc.upperY;
  return esc.lowerY + t * (esc.upperY - esc.lowerY);
}

function isHeroInsideEscalatorChannel004(esc) {
  if (!esc || typeof hero === "undefined" || !hero) return false;
  if (hero._activeEscalator004 && hero._activeEscalator004.id === esc.id) return true;
  const hx = hero.x + hero.w * 0.5;
  const footY = hero.y + hero.h;
  const t = getEscalatorProgressAtX004(esc, hx);
  if (t < -0.06 || t > 1.06) return false;
  const surfY = sampleEscalatorSurfaceY004(esc, hx);
  return Math.abs(footY - surfY) <= 18 && footY < esc.lowerY - 3;
}

function isHeroOnEscalator004() {
  return Boolean(typeof hero !== "undefined" && hero && hero._activeEscalator004);
}

function applyHeroMovement004(scr, moveDir, walkSpeed) {
  hero.vx = moveDir * walkSpeed;
  if (!scr || !Array.isArray(scr.escalators) || scr.escalators.length === 0) {
    hero._activeEscalator004 = null;
    return;
  }

  const hx = hero.x + hero.w * 0.5;
  const footY = hero.y + hero.h;
  const wHeld = Boolean((typeof keys !== "undefined" && (keys.KeyW || keys.ArrowUp)) ||
    (typeof touchUI !== "undefined" && Array.from(touchUI.activeTouches?.values?.() || []).some(t => t.btnId === "UP")));
  const sHeld = Boolean((typeof keys !== "undefined" && (keys.KeyS || keys.ArrowDown)) ||
    (typeof touchUI !== "undefined" && Array.from(touchUI.activeTouches?.values?.() || []).some(t => t.btnId === "DOWN")));

  // Validate existing escalator ride
  let active = hero._activeEscalator004;
  if (active && !scr.escalators.includes(active)) {
    active = null;
    hero._activeEscalator004 = null;
  }

  if (active) {
    if (hero.vy < -140) {
      hero._activeEscalator004 = null;
      return;
    }
    const t = getEscalatorProgressAtX004(active, hx);
    const expectedY = sampleEscalatorSurfaceY004(active, hx);
    if (t < -0.26 || t > 1.24 || Math.abs(footY - expectedY) > 42) {
      hero._activeEscalator004 = null;
      active = null;
    }
  }

  // Check boarding at bottom or top landings when not currently riding
  if (!active && hero.grounded) {
    for (const esc of scr.escalators) {
      const t = getEscalatorProgressAtX004(esc, hx);

      // 1. Board from Lower Floor (walk toward rising steps, press W/Up, or step onto UP belt)
      if (Math.abs(footY - esc.lowerY) <= 14 && t >= -0.34 && t <= 0.30) {
        const walkingIn = moveDir === esc.ascendDir;
        const pulledByUpBelt = esc.motorDir === 1 && t >= -0.06 && moveDir === 0;
        if (walkingIn || wHeld || pulledByUpBelt) {
          active = esc;
          hero._activeEscalator004 = esc;
          break;
        }
      }

      // 2. Board from Upper Floor (press S/Down near top landing/steps)
      if (Math.abs(footY - esc.upperY) <= 14 && t >= 0.55 && t <= 1.38) {
        if (sHeld) {
          active = esc;
          hero._activeEscalator004 = esc;
          hero.dropThroughTimer = 0.36;
          // Nudge onto the first descending step so slope gravity immediately engages downward
          if (t > 0.94) {
            const targetCx = esc.topStepX - esc.ascendDir * 14;
            hero.x = Math.round(targetCx - hero.w * 0.5);
          }
          hero.y = sampleEscalatorSurfaceY004(esc, hero.x + hero.w * 0.5) - hero.h;
          hero.vy = 0;
          hero.grounded = true;
          break;
        }
      }
    }
  }

  if (active) {
    const t = getEscalatorProgressAtX004(active, hx);
    const beltVx = active.motorDir * active.ascendDir * 48;

    // Support both A/D walking AND W (ride UP) / S (ride DOWN) along the escalator!
    let intentDir = moveDir;
    if (intentDir === 0) {
      if (wHeld) intentDir = active.ascendDir;
      else if (sHeld) intentDir = -active.ascendDir;
    }
    hero.vx = intentDir * walkSpeed * 0.88 + beltVx;

    // Suppress upper-floor oneWay bridge while inside the diagonal step channel
    if (t > 0.02 && t < 0.98) {
      hero.dropThroughTimer = Math.max(hero.dropThroughTimer || 0, 0.16);
    }
  }
}

function getHeroFootSlopeInfo004(scr) {
  const esc = hero._activeEscalator004;
  if (!esc || !scr || !Array.isArray(scr.escalators) || !scr.escalators.includes(esc)) return null;
  if (hero.vy < -140) return null;

  const hx = hero.x + hero.w * 0.5;
  const y = sampleEscalatorSurfaceY004(esc, hx);
  const grade = ((esc.upperY - esc.lowerY) / Math.max(1, esc.slopeSpanX)) * esc.ascendDir;
  return { y, grade };
}

function sampleSlopeFloorY004(scr, x) {
  const esc = hero._activeEscalator004;
  if (!esc) return null;
  return sampleEscalatorSurfaceY004(esc, x);
}

// ============================================================================
// BOOK 004 ENEMY PROJECTILES & SECURITY MORTARS
// ============================================================================

function stepEnemyProjectiles004(scr, dt) {
  if (!scr) return;
  const worldW = scr.worldW || BOOK004_CFG.worldW;
  const worldH = scr.worldH || BOOK004_CFG.worldH;
  const wallW = BOOK004_CFG.wallW;
  const ceilY = Number.isFinite(scr.ceilingH) ? scr.ceilingH : BOOK004_CFG.ceilingH;

  // 1. AI Bot, Drone Trooper & Juggernaut Gatling Rounds
  if (Array.isArray(scr.enemyBullets)) {
    for (let i = scr.enemyBullets.length - 1; i >= 0; i--) {
      const b = scr.enemyBullets[i];
      if (!b) { scr.enemyBullets.splice(i, 1); continue; }
      const prevX = b.x + b.w * 0.5;
      const prevY = b.y + b.h * 0.5;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      const curX = b.x + b.w * 0.5;
      const curY = b.y + b.h * 0.5;

      if (b.life <= 0 || curX < wallW || curX > worldW - wallW || curY < ceilY || curY > worldH) {
        if (typeof spawnParticles === "function") spawnParticles(curX, curY, "#38bdf8", 4, 80);
        scr.enemyBullets.splice(i, 1);
        continue;
      }

      // Check mall floor slab collision
      let hitSolid = false;
      for (const s of (scr.solids || [])) {
        if (curX >= s.x && curX <= s.x + s.w && curY >= s.y && curY <= s.y + s.h) {
          hitSolid = true;
          break;
        }
      }
      if (hitSolid) {
        if (typeof spawnParticles === "function") spawnParticles(curX, curY, "#94a3b8", 4, 75);
        scr.enemyBullets.splice(i, 1);
        continue;
      }

      // Check hero hit (uses universal 1.0s invuln + 2-4s post-hit idle via damageHero!)
      if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY") {
        if ((hero.invulnTimer || 0) <= 0 && (rectsOverlap(b, hero) || (typeof segmentHitsBox === "function" && segmentHitsBox(prevX, prevY, curX, curY, hero)))) {
          const kbDir = b.vx >= 0 ? 1 : -1;
          damageHero(b.damage || 8, kbDir, 0.42, 0.12, b.ownerRef || null);
          if (typeof spawnParticles === "function") spawnParticles(curX, curY, "#38bdf8", 8, 120);
          scr.enemyBullets.splice(i, 1);
        }
      }
    }
  }

  // 2. Juggernaut Extended Toxic Green Fume Clouds (applies Book 3 Poison on contact!)
  if (Array.isArray(scr.toxicFumes)) {
    for (let i = scr.toxicFumes.length - 1; i >= 0; i--) {
      const f = scr.toxicFumes[i];
      if (!f) { scr.toxicFumes.splice(i, 1); continue; }
      f.life -= dt;
      const prog = 1 - Math.max(0, f.life / Math.max(0.01, f.maxLife || 1));
      f.x += f.vx * (1 - prog * 0.35) * dt;
      f.y += f.vy * dt;
      if (Number.isFinite(f.floorY) && f.y > f.floorY - f.r * 0.65) {
        f.y = f.floorY - f.r * 0.65;
        f.vy = Math.min(0, f.vy);
      }
      f.r = 18 + (f.maxR - 18) * Math.min(1, prog * 1.4);

      if (f.life <= 0 || f.x < wallW || f.x > worldW - wallW) {
        scr.toxicFumes.splice(i, 1);
        continue;
      }

      if (typeof hero !== "undefined" && hero && typeof game !== "undefined" && game.state === "PLAY" && (hero.invulnTimer || 0) <= 0) {
        const cx = Math.max(hero.x, Math.min(f.x, hero.x + hero.w));
        const cy = Math.max(hero.y, Math.min(f.y, hero.y + hero.h));
        if (Math.hypot(f.x - cx, f.y - cy) <= f.r * 0.78) {
          const kbDir = (f.vx || 0) >= 0 ? 1 : -1;
          damageHero(f.damage || 10, kbDir, 0.45, 0.14, f.ownerRef || null);
          applyPoison004();
          if (typeof spawnParticles === "function") {
            spawnParticles(hero.x + hero.w * 0.5, hero.y + hero.h * 0.4, "#4ade80", 12, 130);
          }
          SFX?.beep?.(210, 0.16, "sawtooth", 0.08, 120);
        }
      }
    }
  }

  // 3. Boss Security Plasma Mortars (legacy fallback if any exist)
  if (Array.isArray(scr.mortars)) {
    for (let i = scr.mortars.length - 1; i >= 0; i--) {
      const m = scr.mortars[i];
      if (!m) { scr.mortars.splice(i, 1); continue; }
      m.timer += dt;
      m.life -= dt;
      m.vy += (m.gravity || 460) * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      const hitFloor = m.y >= BOOK004_CFG.Y1 - 4 ||
        (m.vy > 0 && (scr.solids || []).some(s => !s.isBoundary && m.x >= s.x && m.x <= s.x + s.w && m.y >= s.y && m.y - m.vy * dt <= s.y + 10));
      const hitHeroDirect = typeof hero !== "undefined" && hero && game.state === "PLAY" &&
        m.x >= hero.x - 6 && m.x <= hero.x + hero.w + 6 && m.y >= hero.y - 6 && m.y <= hero.y + hero.h + 6;

      if (m.life <= 0 || hitFloor || hitHeroDirect) {
        if (typeof spawnParticles === "function") {
          spawnParticles(m.x, m.y, "#f43f5e", 16, 180);
          spawnParticles(m.x, m.y, "#fde047", 10, 130);
        }
        if (typeof game !== "undefined" && Array.isArray(game.shockwaves)) {
          game.shockwaves.push({ x: m.x, y: m.y, radius: 10, maxRadius: m.blastRadius || 58, life: 0.22, maxLife: 0.22 });
        }
        SFX?.beep?.(125, 0.22, "sawtooth", 0.11, 52);

        if (typeof hero !== "undefined" && hero && game.state === "PLAY" && (hero.invulnTimer || 0) <= 0) {
          const cx = Math.max(hero.x, Math.min(m.x, hero.x + hero.w));
          const cy = Math.max(hero.y, Math.min(m.y, hero.y + hero.h));
          if (Math.hypot(m.x - cx, m.y - cy) <= (m.blastRadius || 58)) {
            const kbDir = (hero.x + hero.w * 0.5) >= m.x ? 1 : -1;
            damageHero(m.damage || 16, kbDir, 0.72, 0.18, m.ownerRef || null);
          }
        }
        scr.mortars.splice(i, 1);
      }
    }
  }
}

function applyPoison004() {
  if (typeof hero === "undefined" || !hero) return;
  hero.poisoned = true;
  hero.poisonTickTimer = 15.0;
  hero.poisonTimer = 15.0;
}

function clearPoisonOnFloorTransition004(scr) {
  if (typeof hero === "undefined" || !hero) return;
  if (scr) scr._poisonFloorChecked = true;
  if (!hero.poisoned) return;
  hero.poisoned = false;
  hero.poisonTickTimer = 0;
  hero.poisonTimer = 0;
  if (scr) scr.poisonHealedBannerTimer = 2.4;
  SFX?.beep?.(660, 0.14, "triangle", 0.08, 880);
}

function stepWeather004(scr) {
  if (!isMallStageActive004(scr)) return;
  const dt = UBPhysics.getDelta();

  if (typeof game !== "undefined" && game) {
    game.worldW = scr.worldW || BOOK004_CFG.worldW;
    game.worldH = scr.worldH || BOOK004_CFG.worldH;
  }

  if (typeof enforceRoomBounds === "function") {
    enforceRoomBounds(scr);
  }

  stepEnemyProjectiles004(scr, dt);

  if (scr && !scr._poisonFloorChecked) {
    clearPoisonOnFloorTransition004(scr);
  }
  if (scr && scr.poisonHealedBannerTimer > 0) {
    scr.poisonHealedBannerTimer = Math.max(0, scr.poisonHealedBannerTimer - dt);
  }

  // Book 3 Reference Poison Tick: 3 HP every 15 seconds until cured by floor transition
  if (typeof hero !== "undefined" && hero && hero.poisoned && typeof game !== "undefined" && game.state === "PLAY") {
    hero.poisonTickTimer = (Number.isFinite(hero.poisonTickTimer) ? hero.poisonTickTimer : 15.0) - dt;
    hero.poisonTimer = Math.max(0, hero.poisonTickTimer);
    if (hero.poisonTickTimer <= 0) {
      hero.poisonTickTimer = 15.0;
      hero.poisonTimer = 15.0;
      if (hero.hp > 0) {
        hero.hp = Math.max(0, hero.hp - 3);
        hero.hurtTimer = Math.max(hero.hurtTimer || 0, 0.14);
        if (hero.hp <= 0) {
          game.state = "GAMEOVER";
          SFX?.syncBgm?.();
        }
      }
      if (Array.isArray(game.particles)) {
        for (let i = 0; i < 8; i++) {
          game.particles.push({
            x: hero.x + hero.w * 0.5 + (Math.random() - 0.5) * 18,
            y: hero.y + hero.h * 0.4 + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 45,
            vy: -25 - Math.random() * 40,
            size: 4,
            color: i % 2 === 0 ? "#c084fc" : "#4ade80",
            life: 0.55,
            maxLife: 0.55
          });
        }
      }
      SFX?.beep?.(240, 0.12, "sawtooth", 0.07);
    }
  }

  // Advance 8-frame explosion / death sequences & return any deployed flyer drones smoothly during post-hit idle
  for (const e of (scr.enemies || [])) {
    if (!e) continue;
    if (e.kind === "man_with_flyer" && (!e.alive || e.hp <= 0 || (e.postHitIdleTimer || 0) > 0 || (e.stunTimer || 0) > 0)) {
      if (typeof stepFlyerDroneSubunit004 === "function") {
        stepFlyerDroneSubunit004(e, scr, 1, dt, false);
      }
    }
    if (e.alive && e.hp > 0) continue;
    if (e.kind === "mall_boss" && e.state !== "DEAD") {
      stepMallBoss004(e, scr, 1);
    } else if (e.kind === "aibot") {
      if (e.state !== "DEAD") {
        e.state = "DEAD";
        e.alive = false;
        e.vx = 0;
        e.deathTimer = BOOK004_AIBOT_CFG.deathDurationSec;
      } else if ((e.deathTimer || 0) > 0) {
        e.deathTimer = Math.max(0, e.deathTimer - dt);
      }
    }
  }
}

function modifyEnemyDamage004(e, dmg, hitX, hitY, isCannonBlast) {
  if (!e || !e.alive) return dmg;
  if (e.kind === "mall_boss") {
    if (typeof isJuggernautTankHit004 === "function" && isJuggernautTankHit004(e, hitX, hitY, isCannonBlast)) {
      e.tankHitFlashTimer = 0.22;
      if (typeof spawnParticles === "function") {
        spawnParticles(hitX, hitY, "#4ade80", 10, 160);
        spawnParticles(hitX, hitY, "#bef264", 6, 130);
      }
      return dmg;
    }
    // Frontal / armored body hit: deflect damage and show green-tank weak-point hint!
    e.armorHintTimer = 1.6;
    return 0;
  }
  if (e.kind === "shielded_man" && e.shieldBroken) {
    const mult = typeof BOOK004_SHIELD_MAN_CFG !== "undefined" ? BOOK004_SHIELD_MAN_CFG.brokenDamageTakenMult : 1.5;
    return Math.max(1, Math.round(dmg * mult));
  }
  return dmg;
}

function onEnemyDamaged004(e) {
  if (!e || !e.alive || typeof hero === "undefined" || !hero) return;
  e.alerted = true;
  // Never snap Juggernaut around on tank hits — let him keep walking away / finishing his attack!
  if (e.kind !== "mall_boss" && e.state === "PATROL") {
    e.facing = (hero.x + hero.w * 0.5) < (e.x + e.w * 0.5) ? -1 : 1;
  }

  // Riot Trooper (shielded_man): when HP reaches 50% left, shatter shield & take +50% damage from all hits!
  if (e.kind === "shielded_man" && !e.shieldBroken && e.hp > 0 && e.hp <= (e.maxHp || 120) * 0.5) {
    e.shieldBroken = true;
    e.state = "SHIELD_BREAK";
    e.breakAnimTimer = typeof BOOK004_SHIELD_MAN_CFG !== "undefined" ? BOOK004_SHIELD_MAN_CFG.breakAnimSec : 0.66;
    e.attackAnimTimer = 0;
    e.struckThisSwing = false;
    e.vx = 0;
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.42;
    if (typeof spawnParticles === "function") {
      spawnParticles(cx, cy, "#bae6fd", 18, 210);
      spawnParticles(cx, cy, "#ffffff", 12, 175);
      spawnParticles(cx, cy, "#f43f5e", 8, 130);
    }
    SFX?.beep?.(880, 0.10, "sawtooth", 0.11, 220);
    SFX?.beep?.(540, 0.16, "square", 0.09, 140);
  }
}

function onEnemyStunEnd004(e) {
  if (!e) return;
  e.state = "PATROL";
  e.aiState = "PATROL";
}

function stepEnemy004(e, scr, atkMult, playerSawEnemy) {
  if (!e || e.kind === "alien") return false;
  if (e.kind === "mall_boss") return stepMallBoss004(e, scr, atkMult);
  if (e.kind === "aibot") return stepAiBotEnemy004(e, scr, atkMult, playerSawEnemy);
  if (e.kind === "man_with_flyer") return stepManWithFlyer004(e, scr, atkMult, playerSawEnemy);
  if (e.kind === "flyer_drone") return stepFlyerDrone004(e, scr, atkMult);
  if (e.kind === "shielded_man") return stepShieldedMan004(e, scr, atkMult, playerSawEnemy);
  return false;
}

if (globalThis.UBBookRuntimes?.get?.("004")) {
  const rt004 = globalThis.UBBookRuntimes.get("004");
  rt004.physics = {
    ...(rt004.physics || {}),
    isActive: isMallStageActive004,
    surfaceHitParticleColor: "#94a3b8",
    arrowHitParticleColor: "#38bdf8",
    applyHeroMovement: applyHeroMovement004,
    isHeroOnEscalator: isHeroOnEscalator004,
    getHeroFootSlopeInfo: getHeroFootSlopeInfo004,
    sampleSlopeFloorY: sampleSlopeFloorY004,
    onRoomEnter: () => { if (typeof hero !== "undefined" && hero) hero._activeEscalator004 = null; },
    onEnemyStunEnd: onEnemyStunEnd004,
    modifyEnemyDamage: modifyEnemyDamage004,
    onEnemyDamaged: onEnemyDamaged004,
    stepEnemy: stepEnemy004,
    stepWeather: stepWeather004
  };
}
