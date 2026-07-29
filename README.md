# ⚔️ Stickman Survival Arena

A polished, endless top-down survival arena game for the browser. Auto-attack, level up,
choose upgrades, evolve weapons, slay bosses, and die — then spend gold on a permanent
skill tree, unlock new heroes, pets and cosmetics, and run it back. Every run is different.

**Zero dependencies. Zero build step. Zero engines.** Pure HTML5 Canvas + WebAudio + vanilla JS.

## ▶ How to play

Just open `index.html` in any modern browser (desktop or mobile), or serve the folder:

```bash
python3 -m http.server 8080
# → http://localhost:8080
```

### Controls

| Action | Keys |
|---|---|
| Move | `WASD` / Arrow keys / Controller stick / Touch joystick |
| Attack | **Automatic** — aim toward the nearest enemy |
| Dash | `Space` / `Shift` / 💨 button (touch) |
| Pause | `Esc` / `P` |

## 🎮 Game loop

```
Spawn → Kill enemies → Collect XP → Level up → Choose upgrade → Get stronger
  → Fight elites → Fight bosses → Evolve weapons → Earn gold
  → Upgrade permanent skill tree → Unlock heroes & pets → Repeat forever
```

## ✨ What's in the box

### Core combat & simulation
- **73 unique weapons** across 14 behavior archetypes (aimed, spread, homing, orbit, aura,
  slash, cone, chain-lightning, beam, launcher/explosion, boomerang, meteor rain, ground slam,
  black-hole singularity, minions) — each with **8 evolution tiers** and **two level-8 evolution
  paths** that change element, color and power (e.g. *Sword → Steel → Knight → Dragon →
  Inferno Sword → Celestial → Galaxy → Infinity Blade*).
- **26 enemy archetypes with distinct AI**: chasers, ranged shooters, chargers with telegraphed
  dashes, bombers, teleporters, healers, shield wardens, summoners, necromancers, stalkers
  (stealth), splitters, orbiters, burrowers, swoopers, fleeing treasure goblins, mimics…
- **20 bosses** with intro banners + voice lines, health bars, **3 attack phases, an enrage
  phase**, unique attack sets (bullet rings, spirals, aimed bursts, charges, lasers, meteor
  fields, summons, novas), death slow-motion and loot explosions. The phoenix boss resurrects once.
- **12 biomes** (Forest, Snow, Volcano, Castle, Dungeon, Moon, Desert, Temple, Graveyard,
  Crystal Caverns, Hell, Deep Space) that rotate every 5 minutes with unique palettes,
  ambient particles and enemy pools. Difficulty scales forever.
- **Elite enemies** — glowing, huge HP, drop chests and gold.
- **Status effects**: burn, poison, freeze, shock, slow + crits, knockback, pierce, ricochet,
  life steal, explosions, lava/ice pools, singularities, lightning arcs.
- **14 random events**: Meteor Shower, Blood Moon, Golden Rain, XP Storm, Treasure Goblins,
  Mini Boss Rush, Zombie Horde, Time Freeze, Gravity Reversal, Double XP/Gold, Healing Rain,
  Mystery Merchant (in-run shop!), Black Hole.
- **8 risk/reward curses** and one-time **angel blessings**.

### Progression & meta
- **40+ stats** (crit, luck, CDR, magnet, life steal, shield, boss damage, chest luck,
  revives, status chances, …) drawn from at level-up with **9 rarities**
  (Common → Secret) that multiply upgrade power — with rerolls.
- **Permanent skill tree** (18 nodes: extra upgrade choice, rerolls, revive, …) bought with gold.
- **16 unlockable heroes** — each with a unique passive, starting weapon and stat spread —
  unlocked with gold or achievements.
- **17 pets** that orbit you, grant passives and (some) fight.
- **82 achievements** (tiered + special) paying gold & gems.
- **Daily & weekly quests** with claimable rewards, and seeded **Daily/Weekly Challenges**
  with 3 stacked modifiers each.
- **Chests** (Wood → Divine) with slow-mo, confetti and bonus-upgrade drops.
- **Shop**: mystery boxes, gem exchange, XP booster — everything earnable in-game, no pay-to-win.
- **Cosmetics**: player skins, particle trails, hats.
- **Statistics** (lifetime kills, best run, favorites…), **leaderboards** (local + simulated global),
  **patch notes popup** on every update.

### Feel & polish
- Particle system with pooling (fire, ice, poison, smoke, sparks, rings, dash trails),
  camera shake, zoom pulses, **slow-motion on boss kills & evolutions**, hit flashes,
  crit freeze-frames-ish, floating damage numbers, low-HP red vignette, screen flashes,
  animated biome backgrounds, XP gem sparkle, coin bursts, confetti & fireworks.
- Procedural **WebAudio SFX + generative music** that intensifies as runs progress — no audio files.
- Smooth animated UI: rarity glows, rainbow celestials, card pop-ins, toasts, banners.
- **Save system**: autosaves every 5s to localStorage, manual save, export/import "cloud" codes,
  never loses progress.
- **Performance**: spatial-hash collision, object pooling for particles/text, entity caps,
  quality & particle settings, FPS limiter — targets 60 FPS with hundreds of enemies.
- **Accessibility**: colorblind mode, toggleable screen shake / damage numbers / health bars,
  full touch controls (virtual joystick + dash), gamepad movement.

## 🗂 Architecture

```
index.html          DOM skeleton (screens, HUD, overlays)
css/style.css       Full UI theme, rarity styling, animations
js/data.js          ALL content tables — weapons, enemies, bosses, biomes, heroes,
                    pets, passives, curses, blessings, events, skills, chests,
                    cosmetics, achievements, quests, modifiers, patch notes
js/engine.js        Math/RNG, procedural audio, input (kb/gamepad/touch),
                    particle & floater pools, spatial hash, save system
js/game.js          Simulation: player, weapon behaviors, enemy AI, boss fights,
                    events, upgrade generation, damage pipeline, camera FX, renderer
js/ui.js            Menus, HUD, overlays, cards, shop, toasts, update popup
js/main.js          Boot, game loop (FPS-limited), quests engine, achievements,
                    daily/weekly challenge seeding
tools/smoke.js      Headless simulation test (node tools/smoke.js)
```

### Adding content (future-proof by design)

Everything is data-driven. To add a weapon, append one object to `SM.WEAPONS`:

```js
{ id:'my_weapon', n:'My Weapon', i:'🔧', t:'aimed', e:'fire', c:'#ff6a3a',
  dmg:20, cd:0.9, count:1, speed:420, desc:'Does a thing.',
  pa:{n:'Path A',e:'fire'}, pb:{n:'Path B',e:'frost'} }
```

Same pattern for `SM.ENEMIES` (pick an `ai` archetype), `SM.BOSSES` (pick attacks from
`ring/aimed/spiral/charge/summon/meteors/laser/nova`), `SM.BIOMES`, `SM.CHARACTERS`,
`SM.PETS`, `SM.PASSIVES`, `SM.CURSES`, `SM.EVENTS`… New rarity tiers, chest tiers and
achievement tiers are one-line additions. This is exactly how the codebase is meant to grow
toward 200+ enemies, 60+ bosses, 40+ maps, battle passes, co-op, PvP, etc.

## 🧪 Testing

```bash
node tools/smoke.js
```

Runs a headless 12-minute simulated run (auto-playing, auto-choosing upgrades), fires every
weapon, spawns every enemy archetype, cycles every boss through spawn → fight → death, and
verifies meta-progression saves. All content references (hero weapons, biome pools, unlock
achievements) are integrity-checked.

## 📡 Scope notes (honest edition)

The master prompt describes a live-service-scale game (75 weapons, 200 enemies, 60 bosses,
40 maps, 500 achievements, co-op, PvP, battle pass…). This repository delivers a **complete,
shippable core** — a genuinely playable, polished game with the full loop above — plus a
content pipeline that makes the remaining volume additions rather than engineering projects:

- **Weapons**: 73 of 75 requested — every example weapon from the prompt is in, except two,
  each with the full 8-tier evolution chain + dual paths.
- **Enemies**: 26 AI archetypes (the prompt's "200" would be biome-reskins/variants of these —
  one table row each to add).
- **Bosses**: 20 fully-phased bosses (data table scales trivially to 60).
- **Maps**: 12 biomes rotating endlessly (table scales to 40+).
- **Achievements**: 82 (tiered generators make 500+ a data exercise).
- **Multiplayer/social systems** (co-op, PvP, guilds, cloud leaderboards, Twitch) are stubbed
  at the architecture level (leaderboards are locally simulated) and are the natural next milestone.
