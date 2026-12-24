# UNBOUND SEEKERS (無界尋寶錄 / 無界のトレジャーハンター)

**UNBOUND SEEKERS** is an infinite, seeded 2D action-platformer set inside the ruled pages of classic Hong Kong school **Exercise Books (作業簿)**. Flip between distinct Exercise Books—each with its own terrain physics, hazards, and enemy roster—assemble a custom relic hunter by combining physical and sensory traits, loot the **Super Cannon Hat** in the entry chamber, race a 100-second per-floor timer as enemy squads and attack power scale endlessly, and decide when to cash out against the Boss—or push deeper until a single blow becomes fatal.

Playable in browser on **itch.io** and **PLiCY** across desktop and mobile devices, complete with a **Global Scoreboard** and full **trilingual UI (English / 繁體中文 / 日本語)**.

---

## Core Gameplay & Infinite Progression

1. **Choose an Exercise Book (`BOOK_SELECT`):** Slide through the Exercise Book carousel (`◀` / `▶`) to pick a self-contained ruleset—each book is an independent endless expedition rather than a linear stage sequence:
  - **Book 01 — Ink Ruins (`第一冊：墨跡遺跡`):** Classic dark-dungeon ruins layered over ruled notebook spreads, featuring flat stone tiers, red drop-through hatches, and climbable ladders.
  - **Book 02 — Snow Peak (`第二冊：雪山攀登`):** High-altitude alpine slopes featuring angled terrain, low-friction slippery snow, bottomless chasms, and book-exclusive monsters.
  - **Book 03 — Sand Crypt (`第三冊：黃沙地穴`):** Arid subterranean caverns with desert terrain, tight overhead tunnels, dropping/crumbling platforms, and hazard enemies that inflict **Poison (`PSN`)** and **Mucus Slow (`SLW`)**.
  - **Book 04 — Mega Mall (`第四冊：巨型商場`):** 3-story shopping mall atrium connected by interactive escalators, featuring **Rogue AI Bots**, **Drone Troopers** (with shootable 45 HP flying drones), **Riot Shield Troopers**, and **The Juggernaut** boss (green acid tank weak point, toxic fume spray, 60-round gatling barrage).
  - **Book 05 — Limestone Cavern (`第五冊：鐘乳石洞穴`):** Dark modular cavern built from sliced limestone ledges, pillars, ladders, overhangs, and glowing crystals across 5 room archetypes, featuring **Cave Bats**, **Spider-Human Hybrids** (with `0.4s` web-trap snare overlay), and the always-flying **Crimson Vampire Bat Lord** boss.
2. **Choose Difficulty & Hunter Traits:** Select **Normal (1 trait)**, **Hard (3 traits)**, or **Ultimate (5 traits)** to forge your hunter's identity, mobility profile, and sensory constraints. Open the built-in trilingual guide anytime on the selection screen via **`[?]`**.
3. **Entry Chamber, 100s Timer & Endless Procedural Floors:** Every run generates a fresh `runSeed`. After clearing the starting **Entry (`ENTRY` / `RM:0`)** chamber—where defeating the **Hat Alien (頂帽外星人)** unlocks the **Super Cannon Hat**—each exit advances the floor counter (`FLOOR 01` / `RM:1`, `RM:2`, ...) and builds a multi-tier procedural room. Standard floors enforce a **100-second countdown (`TIME 時限`)**—if the clock hits `0.0s`, the run ends (`TIME'S UP!`).
4. **+2% Compound Monster Attack:** With every room transition $n$, all enemies gain **+2% compound attack damage** ($\text{Base ATK} \times 1.02^n$), alongside scaling HP and movement speed.
5. **The Floor 10 Choice (Boss vs. Endless):**
  - Once you reach **10 transitions (`RM:10`)**, the **`[B] FACE BOSS`** / **`BOSS DOOR [B]`** button unlocks in the HUD.
  - **Challenge the Boss:** Toggle `[B]` ON before taking the next exit to enter the **Boss Chamber** (timer disabled). Defeating the Book's Boss unlocks the exit to the **Treasure Vault**, where collecting the chests and reaching `FINISH` completes the run with a **CONGRATZ!** / **STAGE CLEAR!** victory screen, difficulty clear bonus, and **Global Scoreboard** submission.
  - **Keep Pushing:** Leave `[B]` OFF to keep descending indefinitely for a higher leaderboard score—until the compound attack multiplier turns every enemy hit into a one-hit KO.

---

## Controls

### Desktop (Keyboard + Mouse)

| Input | Action |
| :--- | :--- |
| **`A` / `D` or `◀` / `▶`** | Slide Exercise Books (on Book Select) / Move Left & Right (in-game) |
| **`W` / `S`** | Climb Ladder Up / Down |
| **`Space`** | Jump |
| **`S` + `Space`** | Drop down through one-way platforms |
| **`Mouse Move`** | 360° Free Aim (tilts head & machine-gun arm) |
| **`Left Click` (Hold)** | Fire 5-Round Burst Machine Gun (auto-reloads after 5 shots) |
| **`Right Click`** | Throw Heavy Bone (deals `15%` of target's current HP in a high arc) |
| **`F`** | Fire Super Cannon Ball (`2` rounds per room, `200` AoE splash damage) |
| **`B`** | Arm / Disarm Boss Chamber for the next exit (requires `RM >= 10`) |
| **`L`** | Open Global Scoreboard (`RANKING [L]`) on Book/Hunter Select or run end screens |
| **`?` / `F1` / `T`** | Open / Close Trilingual **How to Play** Guide (on Hunter Select) |
| **`M`** | Mute / Unmute Chiptune BGM & SFX |
| **`Enter`** | Confirm Book / Start Run |
| **`R`** | Start a New Run (on Victory / Game Over) |
| **`ESC`** | Return to Hunter Selection |

### Mobile / Touch (Landscape & Portrait Supported)

- **Responsive Camera & HUD:** Play in full-spread **Landscape** or zoomed-in **Portrait** mode, where a dynamic follow-camera tracks your hunter horizontally, displays off-screen red threat indicators for nearby foes, and compacts the top bar into a 2-row HUD with a bottom notebook-ruled control deck in Portrait mode.
- **Left Thumb Virtual D-Pad (`◀` `▶` `▲` `▼`):** Move and climb ladders; slide your thumb smoothly between directions without lifting.
- **Right Thumb Action Buttons:**
  - **`GUN`:** Tap to auto-aim at the nearest enemy in range and fire; drag like a twin-stick to aim manually.
  - **`JUMP` / `BONE` / `HAT`:** Dedicated buttons for jumping, throwing bones, and firing cannon balls.
- **Direct Screen Touch:** Touching and dragging anywhere on the playfield aims and fires directly at your fingertip.
- **Tap HUD:** Tap Exercise Book covers, `RANKING [L]`, `[B] FACE BOSS` / `BOSS DOOR [B]`, `[ESC]`, `[M]`, or end-screen buttons directly.

---

## Arsenal, Pickups & Status Effects

| Item / Status | Stats & Effect |
| :--- | :--- |
| **5-Burst Machine Gun** | Unlimited reserve ammo (`GUN:5/5`). Fires a rapid 5-shot burst followed by an automatic reload (`GUN:RLD`). Bullets fly flat up to effective range before dropping with gravity. |
| **Throwing Bone (`BN`)** | Lobbed in a high arc to deal **`15%` of an enemy's current HP**—ideal for hitting enemies across elevation gaps, slopes, or chunking high-HP giants and bosses. |
| **Super Cannon Hat (`HAT` / 頂帽大炮)** | Dropped by the **Hat Alien** in Room 0 (`ENTRY`). Grants **`2` Cannon Balls per room** (`HAT:2/2`), launching heavy explosive ordnance that deals **`200` AoE damage** with a shockwave blast. |
| **Roast Chicken** | Restores **`+50 HP`**, grants **`+2 Bones`**, clears **Asthma fatigue**, and awards bonus points. Spawns reliably on every 10th floor and in the Boss Chamber. |
| **Stage Coins / Crown** | Book-themed gleaming coins (or fallback crown) scattered across platforms for bonus score (`+250` pts). |
| **Treasure Chest** | Multi-variant chests found in the post-Boss **Treasure Vault** for massive bonus score. |
| **Poison (`PSN`)** | Purple/magenta HUD HP tint and `PSN` status badge when poisoned by hazards/enemies; drains HP over time until cured or cleared. |
| **Mucus Slow (`SLW`)** | Lime/olive `SLW` HUD timer badge showing remaining slow duration (`Xs`) while movement is slowed by mucus hazards. |

---

## Field Tactics & Trait Survival Guide

### Managing Hunter Traits
- **Blind (視障 / 視覚障害):** Your vision is restricted to a clear spotlight around your hunter while the surrounding notebook blurs into shadow. Listen for enemy footsteps and weapon windups, fire probing bursts down corridors to watch for particle sparks, and memorize ladder placements and chasm edges before dropping down.
- **Asthma (哮喘 / 喘息):** Running (`A`/`D`) and climbing (`W`) build up the overhead fatigue bar. If it hits `100%`, you suffer a **`GASP!`** stun the moment your feet touch a floor or ladder, leaving you completely vulnerable. **Feather your movement** in short bursts, pause on safe ledges to let the gauge decay, and save **Roast Chickens** for emergency breath resets.
- **Tremor (手震 / 振戦):** Causes crosshair sway and bullet spread. Avoid long-range sniping—close the distance, aim center-mass, and rely on **Throwing Bones** and **Super Cannon Balls** for reliable impact damage.
- **Prosthesis (義足) & Deaf (聽障 / 聴覚障害):** Adjust jump timing around your modified movement/jump curve (especially on Book 02's slippery slopes), and watch visual cues (such as enemy crouch/charge telegraphs, incoming arrows, and the red `GASP!` indicator) rather than relying on audio warnings.

### Combat & Scaling Strategy
- **Watch the 100s Room Clock:** Don't stall indefinitely on standard floors—keep climbing toward the exit before `TIME 時限` expires, and save breather pauses for the timer-free **Boss Chamber** and **Treasure Vault**.
- **Burst Discipline:** Never drop into a multi-enemy patrol with 1 round left in the magazine. Fire off the final shot in safety to trigger `GUN:RLD` before engaging.
- **Respect Mixed Squads:** Procedural rooms can spawn up to 3 enemies together on a single platform. Use a **Super Cannon Ball (`F`)** to clear clustered enemies immediately, then finish surviving heavy foes with `%`-HP **Throwing Bones**.
- **Know When to Call the Boss:** At `RM:10`, monster attacks are already at **`x1.22`**. By `RM:35`, attacks double (`x2.00`), and by `RM:60+`, even light hits become lethal. Arm `[B]` right at `RM:10` for a clean Vault clear, or keep descending to chase high-floor **Global Scoreboard** rankings.

---

## Development History

- **25/11/26:** Project kick-start; core character sprite layering, trait-based difficulty system (`Normal` / `Hard` / `Ultimate`), and field-notebook visual style established.
- **26/11/26:** Pivoted to an infinite seeded procedural dungeon generator with endless floor transitions, `+2%` compound monster attack scaling, and the Floor 10 Boss/Vault loop.
- **27/11/26:** Added the **Knifer** enemy type and multi-enemy patrol squads, integrated the semi-transparent dark dungeon background template across all floors, added chiptune BGM/SFX audio and a trilingual **How to Play** screen, and rebalanced firepower (5-round burst gun, `%`-HP throwing bones, and 2-per-room Super Cannon Hat).
- **28/11/26:** Published initial release to **PLiCY** and **itch.io** and integrated the **Global Scoreboard**.
- **30/11/26:** Began development of **Book 02 (Snow Peak)**; redefined "Stages" as modular **Exercise Books** (each representing a self-contained endless run rather than sequential stage progression) and built Book 02's alpine landscape.
- **02/12/26:** Defined Book 02's custom background and monster roster, and refactored the codebase into per-book modular runtimes (`Stages/001/` and `Stages/002/`) to cleanly isolate each book's distinct rendering and physics rules.
- **03/12/26:** Polished **Book 02 (v2)** for release with a deterministic script/asset bootloader, mobile/portrait viewport support, and trilingual UI refinements.
- **10/12/26:** Added **Book 03 (Sand Crypt / 黃沙地穴)** with modular runtime/enemy/physics/render files, auto-discovery and runtime sync for stage books, universal `[B]` Boss Door HUD support, `RANKING [L]` shortcut access, and `PSN` / `SLW` HUD status indicators.
- 13/12/26: Deal with low frame issue in book 4; adding enemy 2. Done the whole book 4.
- **22/12/26:** Built **Book 05 (Limestone Cavern / 鐘乳石洞穴 / 鍾乳洞)** under `Stages/005/` with a PLiCy/Firefox-safe modular limestone atlas pipeline (`bg/cave.png`, `coins.png`, `music005.mp3`), 5 room archetypes with 3D foreground overhangs/stalagmites, **Prosthesis-calibrated** passability verification (`isRoomPassable005`), pillar side-collision teleport fix, custom sprite sheets (including death frames, `spider_man_web.png`, and `0.4s` `player_web_trap.png` snare overlay), and the always-flying 4-move **Crimson Vampire Bat Lord** boss.
- 24/12/26: Added the treasures for book 5, balance adjustment, released.

