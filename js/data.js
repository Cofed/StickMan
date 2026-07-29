;(function(){
/* ============================================================
   STICKMAN SURVIVAL ARENA — DATA / CONTENT TABLES
   All content is data-driven: add weapons/enemies/bosses/maps
   by appending entries here. No engine changes required.
   ============================================================ */
window.SM = window.SM || {};

SM.VERSION = '1.1.0';
SM.VERSION_DATE = '2026-07-29';

/* ---------------- RARITIES ---------------- */
SM.RARITIES = {
  common:    { n:'Common',    c:'#aab3c0', glow:'rgba(170,179,192,.55)' },
  uncommon:  { n:'Uncommon',  c:'#4ade80', glow:'rgba(74,222,128,.6)' },
  rare:      { n:'Rare',      c:'#4aa8ff', glow:'rgba(74,168,255,.65)' },
  epic:      { n:'Epic',      c:'#b45cff', glow:'rgba(180,92,255,.7)' },
  legendary: { n:'Legendary', c:'#ffa63a', glow:'rgba(255,166,58,.75)' },
  mythic:    { n:'Mythic',    c:'#ff4d5e', glow:'rgba(255,77,94,.8)' },
  divine:    { n:'Divine',    c:'#ffd94a', glow:'rgba(255,217,74,.85)' },
  celestial: { n:'Celestial', c:'#7ef9ff', glow:'rgba(126,249,255,.9)', rainbow:true },
  secret:    { n:'Secret',    c:'#12131a', glow:'rgba(255,80,220,.9)', rainbow:true, dark:true }
};
SM.RARITY_ORDER = ['common','uncommon','rare','epic','legendary','mythic','divine','celestial','secret'];

/* ---------------- STAT DEFINITIONS ----------------
   key, label, icon, base, per-rank add, max ranks, format (flat|pct|time) */
SM.STATS = [
  { k:'maxHp',      n:'Max Health',        i:'❤️', base:100,  add:15,   max:10, f:'flat' },
  { k:'regen',      n:'Health Regen',      i:'💗', base:0,    add:0.6,  max:8,  f:'flat' },
  { k:'armor',      n:'Armor',             i:'🛡️', base:0,    add:3,    max:8,  f:'flat' },
  { k:'dmg',        n:'Damage',            i:'⚔️', base:1,    add:0.10, max:12, f:'pct' },
  { k:'crit',       n:'Critical Chance',   i:'🎯', base:0.05, add:0.03, max:10, f:'pct' },
  { k:'critDmg',    n:'Critical Damage',   i:'💥', base:1.5,  add:0.25, max:10, f:'mult' },
  { k:'luck',       n:'Luck',              i:'🍀', base:0,    add:0.05, max:10, f:'pct' },
  { k:'speed',      n:'Movement Speed',    i:'👟', base:220,  add:12,   max:8,  f:'flat' },
  { k:'atkSpd',     n:'Attack Speed',      i:'⚡', base:1,    add:0.06, max:10, f:'pct' },
  { k:'projCount',  n:'Projectile Count',  i:'🔱', base:0,    add:1,    max:5,  f:'flat' },
  { k:'projSpd',    n:'Projectile Speed',  i:'💨', base:1,    add:0.08, max:8,  f:'pct' },
  { k:'projSize',   n:'Projectile Size',   i:'⭕', base:1,    add:0.10, max:8,  f:'pct' },
  { k:'cdr',        n:'Cooldown Reduction',i:'⏱️', base:0,    add:0.04, max:8,  f:'pct' },
  { k:'xpGain',     n:'XP Gain',           i:'🔮', base:1,    add:0.10, max:10, f:'pct' },
  { k:'goldGain',   n:'Gold Gain',         i:'💰', base:1,    add:0.10, max:10, f:'pct' },
  { k:'lifeSteal',  n:'Life Steal',        i:'🩸', base:0,    add:0.02, max:6,  f:'pct' },
  { k:'shield',     n:'Shield',            i:'🔷', base:0,    add:12,   max:8,  f:'flat' },
  { k:'shieldRegen',n:'Shield Recharge',   i:'🔁', base:0,    add:1.5,  max:6,  f:'flat' },
  { k:'magnet',     n:'Magnet Radius',     i:'🧲', base:70,   add:22,   max:10, f:'flat' },
  { k:'area',       n:'Area Size',         i:'🌀', base:1,    add:0.08, max:8,  f:'pct' },
  { k:'knockback',  n:'Knockback',         i:'🥊', base:1,    add:0.15, max:6,  f:'pct' },
  { k:'burnCh',     n:'Burn Chance',       i:'🔥', base:0,    add:0.05, max:6,  f:'pct' },
  { k:'poisonCh',   n:'Poison Chance',     i:'☠️', base:0,    add:0.05, max:6,  f:'pct' },
  { k:'freezeCh',   n:'Freeze Chance',     i:'❄️', base:0,    add:0.05, max:6,  f:'pct' },
  { k:'shockCh',    n:'Shock Chance',      i:'⚡', base:0,    add:0.05, max:6,  f:'pct' },
  { k:'ricochet',   n:'Ricochet Chance',   i:'↩️', base:0,    add:0.06, max:5,  f:'pct' },
  { k:'pierce',     n:'Pierce',            i:'➿', base:0,    add:1,    max:5,  f:'flat' },
  { k:'explodeR',   n:'Explosion Radius',  i:'💣', base:0,    add:0.10, max:6,  f:'pct' },
  { k:'bossDmg',    n:'Boss Damage',       i:'👹', base:1,    add:0.12, max:8,  f:'pct' },
  { k:'eliteDmg',   n:'Elite Damage',      i:'🟣', base:1,    add:0.12, max:8,  f:'pct' },
  { k:'petDmg',     n:'Pet Damage',        i:'🐾', base:1,    add:0.12, max:6,  f:'pct' },
  { k:'revives',    n:'Revives',           i:'✨', base:0,    add:1,    max:3,  f:'flat' },
  { k:'chestLuck',  n:'Chest Luck',        i:'🎁', base:0,    add:0.08, max:6,  f:'pct' },
  { k:'rareCh',     n:'Rare Upgrade Chance',  i:'🔵', base:0, add:0.04, max:6,  f:'pct' },
  { k:'mythicCh',   n:'Mythic Upgrade Chance',i:'🔴', base:0, add:0.02, max:5,  f:'pct' },
  { k:'eventCh',    n:'Event Chance',      i:'🌠', base:1,    add:0.10, max:6,  f:'pct' },
  { k:'spawnRate',  n:'Spawn Rate Mod',    i:'🌊', base:1,    add:-0.04,max:5,  f:'pct' }
];

/* ---------------- WEAPONS ----------------
   t = behavior type, e = element, c = color
   Evolution names per level (8 tiers). pa/pb = evolution paths at level 8. */
SM.WEAPONS = [
  { id:'sword',        n:'Sword',            i:'⚔️', t:'slash',  e:'physical', c:'#d9dde6', dmg:26, cd:1.05, range:78,  arc:1.5, kb:1.4, desc:'Classic slash that cleaves nearby foes.', evo:['Sword','Steel Sword','Knight Sword','Dragon Sword','Inferno Sword','Celestial Blade','Galaxy Blade','Infinity Blade'], pa:{n:'Inferno',e:'fire'}, pb:{n:'Frost',e:'frost'} },
  { id:'katana',       n:'Katana',           i:'🗡️', t:'slash',  e:'physical', c:'#e8f0ff', dmg:18, cd:0.62, range:70,  arc:1.2, kb:0.8, desc:'Blazing fast iaijutsu cuts.', pa:{n:'Crimson',e:'fire'}, pb:{n:'Storm',e:'shock'} },
  { id:'hammer',       n:'Hammer',           i:'🔨', t:'slam',   e:'physical', c:'#c9a86a', dmg:44, cd:1.8,  radius:86, kb:2.6, desc:'Earth-shattering ground slam.', pa:{n:'Seismic',e:'physical'}, pb:{n:'Thunder',e:'shock'} },
  { id:'scythe',       n:'Scythe',           i:'⚰️', t:'slash',  e:'dark',     c:'#b06aff', dmg:34, cd:1.35, range:95,  arc:2.6, kb:1.0, desc:'Wide reaping crescent.', pa:{n:'Soul',e:'dark'}, pb:{n:'Venom',e:'poison'} },
  { id:'chainsaw',     n:'Chainsaw',         i:'🪚', t:'cone',    e:'physical', c:'#ff9a3a', dmg:9,  cd:0.22, range:66,  arc:1.1, desc:'Shreds everything in front of you.', pa:{n:'Ripper',e:'physical'}, pb:{n:'Molten',e:'fire'} },
  { id:'magic_wand',   n:'Magic Wand',       i:'🪄', t:'aimed',   e:'arcane',   c:'#b48cff', dmg:16, cd:0.85, count:1, speed:430, pierce:0, desc:'Fires arcane bolts at the nearest enemy.', pa:{n:'Arcane',e:'arcane'}, pb:{n:'Radiant',e:'holy'} },
  { id:'fire_wand',    n:'Fire Wand',        i:'🔥', t:'aimed',   e:'fire',     c:'#ff6a3a', dmg:18, cd:0.9,  count:1, speed:420, burn:0.5, desc:'Ignites enemies with flaming bolts.', pa:{n:'Infernal',e:'fire'}, pb:{n:'Meteor',e:'fire'} },
  { id:'ice_wand',     n:'Ice Wand',         i:'❄️', t:'aimed',   e:'frost',    c:'#7fd4ff', dmg:15, cd:0.9,  count:1, speed:420, freeze:0.4, desc:'Chilling bolts that slow enemies.', pa:{n:'Glacial',e:'frost'}, pb:{n:'Crystal',e:'frost'} },
  { id:'lightning_wand',n:'Lightning Wand',  i:'⚡', t:'chain',   e:'shock',    c:'#ffe14a', dmg:14, cd:1.0,  count:3, range:300, desc:'Chain lightning arcs between foes.', pa:{n:'Tempest',e:'shock'}, pb:{n:'Plasma',e:'shock'} },
  { id:'meteor_staff', n:'Meteor Staff',     i:'☄️', t:'rain',    e:'fire',     c:'#ff8a4a', dmg:30, cd:2.1,  count:3, radius:52, desc:'Calls meteors down on random enemies.', pa:{n:'Cataclysm',e:'fire'}, pb:{n:'Starfall',e:'arcane'} },
  { id:'crystal_staff',n:'Crystal Staff',    i:'💎', t:'aimed',   e:'arcane',   c:'#8ef0ff', dmg:20, cd:1.0,  count:1, speed:400, pierce:2, desc:'Piercing crystal shards.', pa:{n:'Prismatic',e:'arcane'}, pb:{n:'Diamond',e:'physical'} },
  { id:'dark_staff',   n:'Dark Staff',       i:'🌑', t:'homing',  e:'dark',     c:'#9a5cff', dmg:14, cd:1.1,  count:2, speed:300, desc:'Homing orbs of shadow.', pa:{n:'Void',e:'dark'}, pb:{n:'Hex',e:'poison'} },
  { id:'holy_staff',   n:'Holy Staff',       i:'🌟', t:'aura',    e:'holy',     c:'#ffe98a', dmg:12, cd:1.5,  radius:110, desc:'Radiant novas pulse around you.', pa:{n:'Seraph',e:'holy'}, pb:{n:'Judgment',e:'holy'} },
  { id:'crossbow',     n:'Crossbow',         i:'🏹', t:'aimed',   e:'physical', c:'#d0b080', dmg:24, cd:1.05, count:1, speed:560, pierce:1, desc:'High-velocity piercing bolts.', pa:{n:'Siege',e:'physical'}, pb:{n:'Venom',e:'poison'} },
  { id:'longbow',      n:'Longbow',          i:'🎯', t:'spread',  e:'physical', c:'#cfe0a0', dmg:15, cd:1.1,  count:3, speed:500, spread:0.4, desc:'Fires a fan of arrows.', pa:{n:'Windrunner',e:'physical'}, pb:{n:'Explosive',e:'fire'} },
  { id:'explosive_bow',n:'Explosive Bow',    i:'💥', t:'launch',  e:'fire',     c:'#ffb03a', dmg:26, cd:1.6,  count:1, speed:380, radius:60, desc:'Arrows that detonate on impact.', pa:{n:'Blast',e:'fire'}, pb:{n:'Cluster',e:'fire'} },
  { id:'poison_bow',   n:'Poison Bow',       i:'☠️', t:'aimed',   e:'poison',   c:'#8aff5a', dmg:14, cd:0.95, count:1, speed:480, poison:0.7, desc:'Toxic arrows that poison foes.', pa:{n:'Plague',e:'poison'}, pb:{n:'Corrosive',e:'poison'} },
  { id:'machine_gun',  n:'Machine Gun',      i:'🔫', t:'aimed',   e:'physical', c:'#ffd24a', dmg:8,  cd:0.18, count:1, speed:600, jitter:0.18, desc:'Rapid-fire bullet stream.', pa:{n:' Vulcan',e:'physical'}, pb:{n:'Incendiary',e:'fire'} },
  { id:'minigun',      n:'Minigun',          i:'🧨', t:'aimed',   e:'physical', c:'#ffe04a', dmg:6,  cd:0.11, count:1, speed:620, jitter:0.26, desc:'An absurd wall of lead.', pa:{n:'Annihilator',e:'physical'}, pb:{n:'Shredder',e:'physical'} },
  { id:'laser_rifle',  n:'Laser Rifle',      i:'🔦', t:'beam',    e:'shock',    c:'#ff5af0', dmg:26, cd:2.0,  dur:0.9, len:420, desc:'Continuous piercing laser beam.', pa:{n:'Overcharge',e:'shock'}, pb:{n:'Gamma',e:'poison'} },
  { id:'rocket_launcher',n:'Rocket Launcher',i:'🚀', t:'launch',  e:'fire',     c:'#ff9a5a', dmg:46, cd:1.9,  count:1, speed:340, radius:76, desc:'Big rockets, bigger explosions.', pa:{n:'Warhead',e:'fire'}, pb:{n:'Napalm',e:'fire'} },
  { id:'energy_cannon',n:'Energy Cannon',    i:'🔷', t:'aimed',   e:'arcane',   c:'#5ac8ff', dmg:38, cd:1.7,  count:1, speed:330, pierce:3, size:2.0, desc:'Massive slow energy shell.', pa:{n:'Ion',e:'shock'}, pb:{n:'Fusion',e:'fire'} },
  { id:'boomerang',    n:'Boomerang',        i:'🪃', t:'boomerang',e:'physical', c:'#e0c080', dmg:20, cd:1.4,  count:1, speed:360, range:320, desc:'Flies out, slices, comes back.', pa:{n:'Razor',e:'physical'}, pb:{n:'Cyclone',e:'physical'} },
  { id:'throwing_knives',n:'Throwing Knives',i:'🔪', t:'aimed',   e:'physical', c:'#e8e8f0', dmg:10, cd:0.5,  count:3, speed:560, desc:'Flurry of knives at nearest foe.', pa:{n:'Assassin',e:'physical'}, pb:{n:'Phantom',e:'dark'} },
  { id:'cards',        n:'Cards',            i:'🃏', t:'spread',  e:'arcane',   c:'#ffa0f0', dmg:12, cd:1.15, count:4, speed:430, spread:1.2, rico:0.5, desc:'Ricocheting magic cards.', pa:{n:'Gambler',e:'arcane'}, pb:{n:'Cosmic',e:'arcane'} },
  { id:'shurikens',    n:'Shurikens',        i:'✴️', t:'orbit',   e:'physical', c:'#cfd6e6', dmg:11, cd:1,    count:3, radius:70, rot:2.4, desc:'Spinning shurikens orbit you.', pa:{n:'Ninja',e:'physical'}, pb:{n:'Shadow',e:'dark'} },
  { id:'magic_orb',    n:'Magic Orb',        i:'🔮', t:'orbit',   e:'arcane',   c:'#b06aff', dmg:18, cd:1,    count:1, radius:88, rot:1.5, size:1.8, desc:'A heavy arcane orb circles you.', pa:{n:'Eldritch',e:'dark'}, pb:{n:'Astral',e:'arcane'} },
  { id:'dragon_breath',n:'Dragon Breath',    i:'🐲', t:'cone',    e:'fire',     c:'#ff7a3a', dmg:11, cd:0.25, range:130, arc:0.9, burn:0.4, desc:'Cone of dragon fire.', pa:{n:'Elder Dragon',e:'fire'}, pb:{n:'Frost Wyrm',e:'frost'} },
  { id:'flamethrower', n:'Flamethrower',     i:'🧯', t:'cone',    e:'fire',     c:'#ffa03a', dmg:9,  cd:0.2,  range:110, arc:0.8, burn:0.5, desc:'Short range incineration.', pa:{n:'Napalm',e:'fire'}, pb:{n:'Chemical',e:'poison'} },
  { id:'black_hole',   n:'Black Hole Generator',i:'🕳️',t:'singularity',e:'dark',c:'#8a5aff', dmg:14, cd:4.0, radius:120, dur:2.2, pull:160, desc:'Spawns a singularity that devours foes.', pa:{n:'Event Horizon',e:'dark'}, pb:{n:'Quasar',e:'arcane'} },
  { id:'gravity_cannon',n:'Gravity Cannon',  i:'🌀', t:'launch',  e:'dark',     c:'#a08aff', dmg:30, cd:1.8,  count:1, speed:300, radius:80, pull:1, desc:'Implodes enemies on impact.', pa:{n:'Singularity',e:'dark'}, pb:{n:'Repulsor',e:'physical'} },
  { id:'moon_staff',   n:'Moon Staff',       i:'🌙', t:'rain',    e:'frost',    c:'#cfe0ff', dmg:22, cd:2.0,  count:4, radius:44, freeze:0.4, desc:'Rains freezing moon shards.', pa:{n:'Lunar',e:'frost'}, pb:{n:'Eclipse',e:'dark'} },
  { id:'sun_cannon',   n:'Sun Cannon',       i:'☀️', t:'beam',    e:'fire',     c:'#ffd04a', dmg:34, cd:2.2,  dur:1.0, len:380, burn:0.5, desc:'A beam of pure sunlight.', pa:{n:'Solar Flare',e:'fire'}, pb:{n:'Dawn',e:'holy'} },
  { id:'star_launcher',n:'Star Launcher',    i:'🌟', t:'launch',  e:'arcane',   c:'#fff08a', dmg:40, cd:1.8,  count:1, speed:350, radius:70, desc:'Launches exploding stars.', pa:{n:'Supernova',e:'fire'}, pb:{n:'Pulsar',e:'shock'} },
  { id:'galaxy_cannon',n:'Galaxy Cannon',    i:'🌌', t:'aimed',   e:'arcane',   c:'#c07aff', dmg:44, cd:2.0,  count:1, speed:300, pierce:4, size:2.2, desc:'Fires a miniature galaxy.', pa:{n:'Andromeda',e:'arcane'}, pb:{n:'Nebula',e:'frost'} },
  { id:'void_cannon',  n:'Void Cannon',      i:'⬛', t:'aimed',   e:'dark',     c:'#7a4aff', dmg:36, cd:1.6,  count:1, speed:360, pierce:3, desc:'Void energy pierces all.', pa:{n:'Abyss',e:'dark'}, pb:{n:'Null',e:'dark'} },
  { id:'phoenix_feather',n:'Phoenix Feather',i:'🪶', t:'homing',  e:'fire',     c:'#ff8a5a', dmg:16, cd:1.1,  count:3, speed:330, heal:2, desc:'Homing flames; heals you on kill.', pa:{n:'Rebirth',e:'fire'}, pb:{n:'Ashen',e:'dark'} },
  { id:'soul_scythe',  n:'Soul Scythe',      i:'💀', t:'slash',   e:'dark',     c:'#c06aff', dmg:36, cd:1.4,  range:100, arc:2.4, steal:0.06, desc:'Reaps souls, steals life.', pa:{n:'Reaper',e:'dark'}, pb:{n:'Banshee',e:'frost'} },
  { id:'blood_spear',  n:'Blood Spear',      i:'🩸', t:'aimed',   e:'physical', c:'#ff4a5a', dmg:28, cd:1.1,  count:1, speed:520, pierce:2, steal:0.05, desc:'Piercing spear that drinks blood.', pa:{n:'Crimson',e:'physical'}, pb:{n:'Hemorrhage',e:'poison'} },
  { id:'crystal_spear',n:'Crystal Spear',    i:'🔱', t:'aimed',   e:'frost',    c:'#9ae0ff', dmg:26, cd:1.05, count:1, speed:540, pierce:2, freeze:0.3, desc:'Shards of living crystal.', pa:{n:'Glacier',e:'frost'}, pb:{n:'Prism',e:'arcane'} },
  { id:'thunder_hammer',n:'Thunder Hammer',  i:'🔨', t:'slam',    e:'shock',    c:'#ffe14a', dmg:40, cd:1.7,  radius:95, shock:0.6, desc:'Slam that shocks everything nearby.', pa:{n:'Mjolnir',e:'shock'}, pb:{n:'Tempest',e:'shock'} },
  { id:'wind_blade',   n:'Wind Blade',       i:'🌪️', t:'slash',   e:'physical', c:'#c8ffe0', dmg:20, cd:0.8,  range:85, arc:1.6, rico:0.4, desc:'Swift cuts that ricochet.', pa:{n:'Gale',e:'physical'}, pb:{n:'Tornado',e:'physical'} },
  { id:'earth_staff',  n:'Earth Staff',      i:'🪨', t:'slam',    e:'physical', c:'#c0986a', dmg:36, cd:1.9,  radius:90, kb:2.2, desc:'Raises spikes from the ground.', pa:{n:'Tectonic',e:'physical'}, pb:{n:'Magma',e:'fire'} },
  { id:'sand_cannon',  n:'Sand Cannon',      i:'🏜️', t:'spread',  e:'physical', c:'#e8d08a', dmg:12, cd:1.0,  count:5, speed:400, spread:0.7, slow:0.5, desc:'Blast of sand that blinds and slows.', pa:{n:'Dune',e:'physical'}, pb:{n:'Mirage',e:'arcane'} },
  { id:'bee_launcher', n:'Bee Launcher',     i:'🐝', t:'homing',  e:'poison',   c:'#ffd24a', dmg:7,  cd:0.7,  count:5, speed:320, poison:0.4, desc:'A swarm of angry bees.', pa:{n:'Hive',e:'poison'}, pb:{n:'Hornet',e:'poison'} },
  { id:'spider_eggs',  n:'Spider Eggs',      i:'🕷️', t:'minion',  e:'poison',   c:'#b0a0e0', dmg:10, cd:6.0,  count:3, dur:8, desc:'Hatches fighting spiders.', pa:{n:'Broodmother',e:'poison'}, pb:{n:'Widow',e:'dark'} },
  { id:'orbital_blades',n:'Orbital Blades',  i:'💠', t:'orbit',   e:'physical', c:'#d0e8ff', dmg:14, cd:1,    count:4, radius:80, rot:3.0, desc:'Blades whirling around you.', pa:{n:'Sawstorm',e:'physical'}, pb:{n:'Frostbite',e:'frost'} },
  { id:'floating_swords',n:'Floating Swords',i:'🗡️', t:'minion',  e:'arcane',   c:'#a0c8ff', dmg:12, cd:5.0,  count:2, dur:10, shoot:1, desc:'Sentient swords that hunt for you.', pa:{n:'Legion',e:'arcane'}, pb:{n:'Valkyrie',e:'holy'} },
  { id:'magic_books',  n:'Magic Books',      i:'📖', t:'orbit',   e:'arcane',   c:'#e0b070', dmg:16, cd:1,    count:2, radius:95, rot:1.8, desc:'Tomes of power circle you.', pa:{n:'Grimoire',e:'dark'}, pb:{n:'Scripture',e:'holy'} },
  { id:'spirit_flames',n:'Spirit Flames',    i:'👻', t:'homing',  e:'dark',     c:'#8affc0', dmg:13, cd:0.95, count:3, speed:310, desc:'Wisps that chase the living.', pa:{n:'Wraith',e:'dark'}, pb:{n:'Ancestral',e:'holy'} },
  { id:'ghost_chain',  n:'Ghost Chains',     i:'⛓️', t:'chain',   e:'dark',     c:'#a0d0e0', dmg:16, cd:1.15, count:3, range:280, slow:0.4, desc:'Spectral chains lash out.', pa:{n:'Warden',e:'dark'}, pb:{n:'Torment',e:'poison'} },
  { id:'bone_launcher',n:'Bone Launcher',    i:'🦴', t:'aimed',   e:'physical', c:'#f0e8d8', dmg:16, cd:0.8,  count:2, speed:460, rico:0.6, desc:'Bouncing bones.', pa:{n:'Marrow',e:'physical'}, pb:{n:'Fossil',e:'physical'} },
  { id:'lava_cannon',  n:'Lava Cannon',      i:'🌋', t:'launch',  e:'fire',     c:'#ff6a2a', dmg:34, cd:1.8,  count:1, speed:320, radius:70, pool:1, burn:0.6, desc:'Leaves pools of burning lava.', pa:{n:'Magmatic',e:'fire'}, pb:{n:'Obsidian',e:'physical'} },
  { id:'frost_launcher',n:'Frost Launcher',  i:'🧊', t:'launch',  e:'frost',    c:'#9ae0ff', dmg:30, cd:1.8,  count:1, speed:320, radius:70, pool:2, freeze:0.6, desc:'Leaves freezing ice fields.', pa:{n:'Permafrost',e:'frost'}, pb:{n:'Blizzard',e:'frost'} },
  { id:'storm_generator',n:'Storm Generator',i:'⛈️', t:'aura',    e:'shock',    c:'#ffe94a', dmg:14, cd:1.2,  radius:130, chain:3, desc:'Storm field zaps nearby enemies.', pa:{n:'Cyclone',e:'shock'}, pb:{n:'Monsoon',e:'frost'} },
  { id:'nuclear_launcher',n:'Nuclear Launcher',i:'☢️',t:'launch',  e:'fire',     c:'#b0ff4a', dmg:80, cd:3.2,  count:1, speed:280, radius:120, poison:0.6, desc:'Tactical nuke. Use responsibly.', pa:{n:'Fallout',e:'poison'}, pb:{n:'Meltdown',e:'fire'} },
  { id:'time_blade',   n:'Time Blade',       i:'⏳', t:'slash',   e:'arcane',   c:'#8afff0', dmg:24, cd:0.95, range:82, arc:1.5, slow:0.6, desc:'Cuts that slow time itself.', pa:{n:'Chronos',e:'arcane'}, pb:{n:'Paradox',e:'dark'} },
  { id:'chaos_orb',    n:'Chaos Orb',        i:'🎲', t:'homing',  e:'arcane',   c:'#ff7af0', dmg:18, cd:1.0,  count:2, speed:340, chaos:1, desc:'Random elemental chaos.', pa:{n:'Entropy',e:'arcane'}, pb:{n:'Discord',e:'dark'} },
  { id:'universe_staff',n:'Universe Staff',  i:'🪐', t:'rain',    e:'arcane',   c:'#c0a0ff', dmg:28, cd:1.9,  count:5, radius:50, chaos:1, desc:'The cosmos falls from the sky.', pa:{n:'Cosmos',e:'arcane'}, pb:{n:'Big Bang',e:'fire'} },
  { id:'galaxy_hammer',n:'Galaxy Hammer',    i:'🔨', t:'slam',    e:'arcane',   c:'#d090ff', dmg:52, cd:2.0,  radius:105, pull:1, kb:2.4, desc:'Slam that pulls enemies in.', pa:{n:'Quasar',e:'arcane'}, pb:{n:'Nova',e:'fire'} },
  { id:'tornado_blade',n:'Tornado Blade',    i:'🌪️', t:'orbit',   e:'physical', c:'#e0fff0', dmg:13, cd:1,    count:3, radius:100, rot:3.4, kb:1.8, desc:'A whirling vortex of blades.', pa:{n:'Hurricane',e:'physical'}, pb:{n:'Tempest',e:'shock'} },
  { id:'magic_axe',    n:'Magic Axe',        i:'🪓', t:'slash',   e:'arcane',   c:'#b090ff', dmg:42, cd:1.5,  range:90, arc:1.8, kb:1.8, desc:'Heavy arcane cleave.', pa:{n:'Rune',e:'arcane'}, pb:{n:'Berserker',e:'fire'} },
  { id:'spirit_bow',   n:'Spirit Bow',       i:'🏹', t:'homing',  e:'holy',     c:'#e0ffa0', dmg:16, cd:0.9,  count:2, speed:380, desc:'Arrows of light that never miss.', pa:{n:'Seraph',e:'holy'}, pb:{n:'Spectral',e:'dark'} },
  { id:'twin_pistols', n:'Twin Pistols',     i:'🔫', t:'aimed',   e:'physical', c:'#ffd24a', dmg:9,  cd:0.26, count:2, speed:580, jitter:0.14, desc:'Akimbo bullet hail.', pa:{n:'Outlaw',e:'physical'}, pb:{n:'Dragonbreath',e:'fire'} },
  { id:'laser_sword',  n:'Laser Sword',      i:'🌈', t:'slash',   e:'shock',    c:'#ff5af0', dmg:28, cd:0.9,  range:95, arc:1.4, wave:1, desc:'Slashes send energy waves.', pa:{n:'Prismatic',e:'shock'}, pb:{n:'Photon',e:'holy'} },
  { id:'energy_spear', n:'Energy Spear',     i:'⚡', t:'aimed',   e:'shock',    c:'#ffe14a', dmg:26, cd:1.0,  count:1, speed:540, pierce:2, shock:0.5, desc:'Electrified piercing spear.', pa:{n:'Voltage',e:'shock'}, pb:{n:'Arc',e:'shock'} },
  { id:'void_dagger',  n:'Void Dagger',      i:'🔪', t:'aimed',   e:'dark',     c:'#9a6aff', dmg:12, cd:0.4,  count:2, speed:520, desc:'Blindingly fast void knives.', pa:{n:'Rift',e:'dark'}, pb:{n:'Eclipse',e:'dark'} },
  { id:'cosmic_cards', n:'Cosmic Cards',     i:'🃏', t:'spread',  e:'arcane',   c:'#c0a0ff', dmg:15, cd:1.05, count:6, speed:440, spread:1.5, rico:0.7, desc:'A galaxy of ricocheting cards.', pa:{n:'Zodiac',e:'arcane'}, pb:{n:'Tarot',e:'dark'} },
  { id:'moon_blade',   n:'Moon Blade',       i:'🌙', t:'slash',   e:'frost',    c:'#cfe0ff', dmg:26, cd:0.95, range:88, arc:1.5, wave:1, freeze:0.35, desc:'Crescent waves of moonlight.', pa:{n:'Selene',e:'frost'}, pb:{n:'Umbra',e:'dark'} },
  { id:'sun_blade',    n:'Sun Blade',        i:'☀️', t:'slash',   e:'fire',     c:'#ffd04a', dmg:26, cd:0.95, range:88, arc:1.5, wave:1, burn:0.4, desc:'Crescent waves of sunlight.', pa:{n:'Helios',e:'fire'}, pb:{n:'Radiant',e:'holy'} },
  { id:'shadow_cannon',n:'Shadow Cannon',    i:'⬛', t:'aimed',   e:'dark',     c:'#7a4aff', dmg:40, cd:1.8,  count:1, speed:330, pierce:3, size:1.9, desc:'A cannonball of pure shadow.', pa:{n:'Nightfall',e:'dark'}, pb:{n:'Shade',e:'dark'} },
  { id:'holy_cross',   n:'Holy Cross',       i:'✝️', t:'orbit',   e:'holy',     c:'#ffe98a', dmg:18, cd:1,    count:2, radius:85, rot:2.2, desc:'Blessed crosses orbit you.', pa:{n:'Crusader',e:'holy'}, pb:{n:'Archangel',e:'holy'} },
  { id:'necro_skull',  n:'Necromancer Skull',i:'💀', t:'minion',  e:'dark',     c:'#a0ffa0', dmg:14, cd:5.5,  count:3, dur:9, shoot:1, desc:'Raises skeletal servants.', pa:{n:'Lich',e:'dark'}, pb:{n:'Bone King',e:'physical'} }
];
SM.WEAPON_MAP = {};
SM.WEAPONS.forEach(w => SM.WEAPON_MAP[w.id] = w);

/* ---------------- PASSIVES ---------------- */
SM.PASSIVES = [
  { id:'vampire',   n:'Vampiric Aura',   i:'🧛', desc:'Heal for 3% of damage dealt.', max:5, apply:(s,l)=>{ s.lifeSteal += 0.03*l; } },
  { id:'thorns',    n:'Thorns',          i:'🌵', desc:'Reflect 15% damage to attackers.', max:5, apply:(s,l)=>{ s.thorns = (s.thorns||0) + 0.15*l; } },
  { id:'berserk',   n:'Berserk',         i:'😡', desc:'+25% damage below 50% HP.', max:4, apply:(s,l)=>{ s.berserk = (s.berserk||0) + 0.25*l; } },
  { id:'guardian',  n:'Guardian',        i:'🛡️', desc:'+15% max HP and armor.', max:5, apply:(s,l)=>{ s.maxHpPct=(s.maxHpPct||0)+0.15*l; s.armor+=3*l; } },
  { id:'swift',     n:'Swift Feet',      i:'💨', desc:'+10% move speed.', max:5, apply:(s,l)=>{ s.speedPct=(s.speedPct||0)+0.10*l; } },
  { id:'glass',     n:'Glass Cannon',    i:'🔫', desc:'+30% damage, -15% max HP.', max:4, apply:(s,l)=>{ s.dmg+=0.30*l; s.maxHpPct=(s.maxHpPct||0)-0.15*l; } },
  { id:'scholar',   n:'Scholar',         i:'📚', desc:'+15% XP gain.', max:5, apply:(s,l)=>{ s.xpGain+=0.15*l; } },
  { id:'miser',     n:'Golden Touch',    i:'💰', desc:'+20% gold gain.', max:5, apply:(s,l)=>{ s.goldGain+=0.20*l; } },
  { id:'hawk',      n:'Hawk Eye',        i:'🦅', desc:'+4% crit chance, +25% crit dmg.', max:5, apply:(s,l)=>{ s.crit+=0.04*l; s.critDmg+=0.25*l; } },
  { id:'gambler',   n:'Gambler',         i:'🎰', desc:'+8% luck, more upgrade rarity.', max:5, apply:(s,l)=>{ s.luck+=0.08*l; s.rareCh+=0.05*l; } },
  { id:'titan',     n:'Titan Heart',     i:'💗', desc:'+2 HP regen/s.', max:5, apply:(s,l)=>{ s.regen+=2*l; } },
  { id:'aegis',     n:'Aegis',           i:'🔷', desc:'+25 shield, +3 recharge.', max:4, apply:(s,l)=>{ s.shield+=25*l; s.shieldRegen+=3*l; } },
  { id:'magnet',    n:'Magnet Core',     i:'🧲', desc:'+40 pickup radius.', max:5, apply:(s,l)=>{ s.magnet+=40*l; } },
  { id:'chrono',    n:'Chrono Flux',     i:'⏱️', desc:'+8% attack speed, +4% CDR.', max:5, apply:(s,l)=>{ s.atkSpd+=0.08*l; s.cdr+=0.04*l; } },
  { id:'giant',     n:'Giant Form',      i:'🌀', desc:'+15% area size.', max:5, apply:(s,l)=>{ s.area+=0.15*l; } },
  { id:'elemental', n:'Elemental Mastery',i:'✨', desc:'+8% all status chances.', max:5, apply:(s,l)=>{ s.burnCh+=0.08*l; s.poisonCh+=0.08*l; s.freezeCh+=0.08*l; s.shockCh+=0.08*l; } },
  { id:'sniper',    n:'Sniper',          i:'🎯', desc:'+12% projectile speed and damage.', max:4, apply:(s,l)=>{ s.projSpd+=0.12*l; s.dmg+=0.12*l; } },
  { id:'juggler',   n:'Juggler',         i:'🔱', desc:'+1 projectile count.', max:2, apply:(s,l)=>{ s.projCount+=1*l; } },
  { id:'ricochet',  n:'Ricochet Rounds', i:'↩️', desc:'+10% ricochet chance.', max:4, apply:(s,l)=>{ s.ricochet+=0.10*l; } },
  { id:'piercing',  n:'Piercing Rounds', i:'➿', desc:'+1 pierce.', max:3, apply:(s,l)=>{ s.pierce+=1*l; } },
  { id:'bomber',    n:'Demolitions',     i:'💣', desc:'+20% explosion radius.', max:4, apply:(s,l)=>{ s.explodeR+=0.20*l; } },
  { id:'boss_hunter',n:'Boss Hunter',    i:'👹', desc:'+20% damage vs bosses.', max:4, apply:(s,l)=>{ s.bossDmg+=0.20*l; } },
  { id:'elite_hunter',n:'Elite Hunter',  i:'🟣', desc:'+20% damage vs elites.', max:4, apply:(s,l)=>{ s.eliteDmg+=0.20*l; } },
  { id:'second_wind',n:'Second Wind',    i:'✨', desc:'+1 revive per run.', max:2, apply:(s,l)=>{ s.revives+=1*l; } },
  { id:'treasure',  n:'Treasure Hunter', i:'🎁', desc:'+15% chest luck.', max:4, apply:(s,l)=>{ s.chestLuck+=0.15*l; } },
  { id:'necro_lord',n:'Necro Lord',      i:'💀', desc:'+25% minion & summon damage.', max:4, apply:(s,l)=>{ s.minionDmg=(s.minionDmg||1)+0.25*l; } },
  { id:'beast_lord',n:'Beast Lord',      i:'🐾', desc:'+25% pet damage & speed.', max:4, apply:(s,l)=>{ s.petDmg+=0.25*l; s.petSpd=(s.petSpd||1)+0.25*l; } },
  { id:'phoenix',   n:'Phoenix Blood',   i:'🔥', desc:'Revive heals to full + nova.', max:1, apply:(s,l)=>{ s.phoenix=1; } }
];
SM.PASSIVE_MAP = {};
SM.PASSIVES.forEach(p => SM.PASSIVE_MAP[p.id] = p);

/* ---------------- CURSES (risk / reward) ---------------- */
SM.CURSES = [
  { id:'curse_speed', n:'Curse of Haste',   i:'👟', desc:'Enemies move 25% faster. You gain +100% XP.', apply:(s)=>{ s.enemySpdMult=(s.enemySpdMult||1)+0.25; s.xpGain+=1.0; } },
  { id:'curse_blood', n:'Blood Pact',       i:'🩸', desc:'-50% max HP. +150% damage.', apply:(s)=>{ s.maxHpPct=(s.maxHpPct||0)-0.5; s.dmg+=1.5; } },
  { id:'curse_greed', n:'Curse of Greed',   i:'💰', desc:'Bosses have +100% HP. +300% gold.', apply:(s)=>{ s.bossHpMult=(s.bossHpMult||1)+1.0; s.goldGain+=3.0; } },
  { id:'curse_swarm', n:'Curse of the Swarm',i:'🌊', desc:'+60% enemy spawns. +50% XP and luck.', apply:(s)=>{ s.spawnRate=(s.spawnRate||1)+0.6; s.xpGain+=0.5; s.luck+=0.5; } },
  { id:'curse_glass', n:'Curse of Glass',   i:'🔮', desc:'No health regen or shields. +100% crit damage.', apply:(s)=>{ s.noRegen=1; s.shield=0; s.critDmg+=1.0; } },
  { id:'curse_slow',  n:'Curse of Lead',    i:'🐌', desc:'-30% move speed. +75% area and knockback.', apply:(s)=>{ s.speedPct=(s.speedPct||0)-0.3; s.area+=0.75; s.knockback+=0.75; } },
  { id:'curse_dark',  n:'Dark Bargain',     i:'🌑', desc:'You take 30% more damage. +60% damage.', apply:(s)=>{ s.dmgTakenMult=(s.dmgTakenMult||1)+0.3; s.dmg+=0.6; } },
  { id:'curse_elite', n:'Elite Magnet',     i:'🟣', desc:'3x more elites spawn. Elites drop mythic loot.', apply:(s)=>{ s.eliteMult=(s.eliteMult||1)+2; s.chestLuck+=0.5; } }
];

/* ---------------- BLESSINGS ---------------- */
SM.BLESSINGS = [
  { id:'bl_dmg',  n:'Blessing of Wrath',   i:'⚔️', desc:'+75% damage for this run.', apply:(s)=>{ s.dmg+=0.75; } },
  { id:'bl_hp',   n:'Blessing of Vitality',i:'❤️', desc:'Full heal, +50% max HP.', apply:(s)=>{ s.maxHpPct=(s.maxHpPct||0)+0.5; } },
  { id:'bl_cdr',  n:'Blessing of Haste',   i:'⏱️', desc:'+40% attack speed, +20% CDR.', apply:(s)=>{ s.atkSpd+=0.4; s.cdr+=0.2; } },
  { id:'bl_crit', n:'Blessing of Precision',i:'🎯', desc:'+30% crit chance, +100% crit damage.', apply:(s)=>{ s.crit+=0.3; s.critDmg+=1.0; } },
  { id:'bl_gold', n:'Blessing of Fortune', i:'💰', desc:'+200% gold, +50% luck.', apply:(s)=>{ s.goldGain+=2.0; s.luck+=0.5; } },
  { id:'bl_xp',   n:'Blessing of Wisdom',  i:'📚', desc:'+150% XP gain.', apply:(s)=>{ s.xpGain+=1.5; } },
  { id:'bl_proj', n:'Blessing of Storms',  i:'🔱', desc:'+2 projectiles, +2 pierce.', apply:(s)=>{ s.projCount+=2; s.pierce+=2; } },
  { id:'bl_guard',n:'Blessing of the Aegis',i:'🛡️', desc:'+100 shield, +50 armor.', apply:(s)=>{ s.shield+=100; s.armor+=50; } }
];

/* ---------------- RANDOM EVENTS ---------------- */
SM.EVENTS = [
  { id:'meteor_shower', n:'☄️ Meteor Shower',   desc:'Meteors rain down, damaging enemies!', dur:12 },
  { id:'blood_moon',    n:'🌕 Blood Moon',      desc:'Enemies swarm... but drop double XP!', dur:20, fx:{xpMult:2, spawnMult:1.6} },
  { id:'golden_rain',   n:'💰 Golden Rain',     desc:'Coins rain from the sky!', dur:12 },
  { id:'xp_storm',      n:'🔮 XP Storm',        desc:'XP gems pour from the heavens!', dur:12 },
  { id:'goblins',       n:'👺 Treasure Goblins',desc:'Catch the goblins for massive loot!', dur:15 },
  { id:'boss_rush',     n:'💀 Mini Boss Rush',  desc:'Mini bosses incoming!', dur:10 },
  { id:'zombie_horde',  n:'🧟 Zombie Horde',    desc:'The dead rise in numbers!', dur:15, fx:{spawnMult:2} },
  { id:'time_freeze',   n:'⏳ Time Freeze',     desc:'Enemies frozen in time!', dur:5, fx:{freezeAll:1} },
  { id:'gravity_flip',  n:'🌀 Gravity Reversal',desc:'Enemies drift away from you!', dur:8, fx:{repel:1} },
  { id:'double_xp',     n:'🔮 Double XP',       desc:'All XP doubled!', dur:20, fx:{xpMult:2} },
  { id:'double_gold',   n:'💰 Double Gold',     desc:'All gold doubled!', dur:20, fx:{goldMult:2} },
  { id:'healing_rain',  n:'💚 Healing Rain',    desc:'Gentle rain restores your health.', dur:12, fx:{healRain:1} },
  { id:'merchant',      n:'🧙 Mystery Merchant',desc:'A merchant appears with wares!', dur:30 },
  { id:'black_hole_evt',n:'🕳️ Black Hole',     desc:'A black hole devours the weak!', dur:8, fx:{blackHole:1} }
];

/* ---------------- ENEMY ARCHETYPES ---------------- */
SM.ENEMIES = [
  { id:'walker',    n:'Walker',     i:'🧟', ai:'chase',    hp:18,  spd:60,  dmg:8,  r:13, xp:1,   gold:1,  c:'#7ab06a' },
  { id:'runner',    n:'Runner',     i:'🏃', ai:'chase',    hp:12,  spd:120, dmg:6,  r:11, xp:1,   gold:1,  c:'#b0c06a' },
  { id:'brute',     n:'Brute',      i:'👹', ai:'chase',    hp:60,  spd:42,  dmg:16, r:19, xp:3,   gold:3,  c:'#c06a5a' },
  { id:'tank',      n:'Juggernaut', i:'🗿', ai:'chase',    hp:140, spd:30,  dmg:22, r:24, xp:6,   gold:6,  c:'#8a8a9a', armor:0.3 },
  { id:'shooter',   n:'Shooter',    i:'🏹', ai:'ranged',   hp:22,  spd:55,  dmg:8,  r:12, xp:2,   gold:2,  c:'#6ab0c0', shoot:1 },
  { id:'sniper',    n:'Sniper',     i:'🎯', ai:'ranged',   hp:16,  spd:45,  dmg:16, r:12, xp:3,   gold:3,  c:'#c06ab0', shoot:2 },
  { id:'charger',   n:'Charger',    i:'🐂', ai:'charge',   hp:40,  spd:55,  dmg:18, r:16, xp:3,   gold:3,  c:'#c09a5a' },
  { id:'exploder',  n:'Bomber',     i:'💣', ai:'explode',  hp:20,  spd:80,  dmg:26, r:13, xp:3,   gold:2,  c:'#e08a3a', radius:60 },
  { id:'teleporter',n:'Blinker',    i:'✨', ai:'teleport', hp:24,  spd:50,  dmg:10, r:12, xp:3,   gold:3,  c:'#a06ac0' },
  { id:'healer',    n:'Healer',     i:'💚', ai:'healer',   hp:26,  spd:50,  dmg:4,  r:13, xp:4,   gold:4,  c:'#5ac07a', healR:120 },
  { id:'shielder',  n:'Warden',     i:'🛡️', ai:'shielder', hp:34,  spd:48,  dmg:8,  r:15, xp:4,   gold:4,  c:'#5a8ac0', shieldR:110 },
  { id:'summoner',  n:'Summoner',   i:'🔮', ai:'summoner', hp:30,  spd:40,  dmg:6,  r:14, xp:5,   gold:5,  c:'#b06ac0' },
  { id:'invisible', n:'Stalker',    i:'👁️', ai:'stealth',  hp:22,  spd:75,  dmg:14, r:12, xp:4,   gold:4,  c:'#6a7a8a' },
  { id:'splitter',  n:'Splitter',   i:'🦠', ai:'chase',    hp:30,  spd:55,  dmg:8,  r:16, xp:3,   gold:3,  c:'#6ac0a0', split:2 },
  { id:'orbiter',   n:'Orbiter',    i:'🪐', ai:'orbit',    hp:20,  spd:95,  dmg:9,  r:11, xp:2,   gold:2,  c:'#c0a06a' },
  { id:'ghost',     n:'Ghost',      i:'👻', ai:'chase',    hp:18,  spd:70,  dmg:10, r:12, xp:3,   gold:2,  c:'#b0c0e0', noKb:1 },
  { id:'poisoner',  n:'Poisoner',   i:'☠️', ai:'chase',    hp:26,  spd:55,  dmg:8,  r:13, xp:3,   gold:3,  c:'#8ac05a', poison:1 },
  { id:'freezer',   n:'Frostling',  i:'❄️', ai:'ranged',   hp:24,  spd:50,  dmg:6,  r:13, xp:3,   gold:3,  c:'#7ac0e0', shoot:1, freeze:1 },
  { id:'fireling',  n:'Fireling',   i:'🔥', ai:'chase',    hp:24,  spd:65,  dmg:10, r:13, xp:3,   gold:3,  c:'#e07a4a', burn:1 },
  { id:'spark',     n:'Spark Bug',  i:'⚡', ai:'chase',    hp:16,  spd:100, dmg:7,  r:10, xp:2,   gold:2,  c:'#e0d05a', shock:1 },
  { id:'necro',     n:'Necromancer',i:'💀', ai:'necro',    hp:34,  spd:40,  dmg:6,  r:14, xp:6,   gold:6,  c:'#a0b0a0' },
  { id:'worm',      n:'Sand Worm',  i:'🪱', ai:'burrow',   hp:36,  spd:60,  dmg:14, r:15, xp:4,   gold:4,  c:'#c0a880' },
  { id:'bat',       n:'Bat Swarm',  i:'🦇', ai:'swoop',    hp:10,  spd:130, dmg:5,  r:9,  xp:1,   gold:1,  c:'#7a6a8a' },
  { id:'goblin',    n:'Treasure Goblin',i:'👺', ai:'flee', hp:30,  spd:140, dmg:0,  r:12, xp:2,   gold:25, c:'#e0c05a', loot:1 },
  { id:'slime',     n:'Slime',      i:'🟢', ai:'chase',    hp:26,  spd:45,  dmg:7,  r:14, xp:2,   gold:2,  c:'#6ac06a', split:2, small:1 },
  { id:'mimic',     n:'Mimic',      i:'🎁', ai:'chase',    hp:50,  spd:85,  dmg:16, r:15, xp:5,   gold:15, c:'#c0905a' }
];
SM.ENEMY_MAP = {};
SM.ENEMIES.forEach(e => SM.ENEMY_MAP[e.id] = e);

/* ---------------- BIOMES / MAPS ---------------- */
SM.BIOMES = [
  { id:'forest',   n:'Verdant Forest',   i:'🌲', bg1:'#0c1f16', bg2:'#123322', ground:'#173d29', accent:'#2e6b45', pool:['walker','runner','brute','splitter','poisoner','bat'] },
  { id:'snow',     n:'Frozen Wastes',    i:'❄️', bg1:'#0d1a2a', bg2:'#16324a', ground:'#1b3d5c', accent:'#4a8ab0', pool:['runner','freezer','brute','ghost','worm','bat'] },
  { id:'volcano',  n:'Molten Volcano',   i:'🌋', bg1:'#2a0d0c', bg2:'#4a1612', ground:'#5c1f18', accent:'#b04a2e', pool:['fireling','brute','exploder','charger','tank','worm'] },
  { id:'castle',   n:'Ruined Castle',    i:'🏰', bg1:'#1a1626', bg2:'#2c2440', ground:'#372d4f', accent:'#6a5a9a', pool:['walker','shooter','shielder','charger','tank','healer'] },
  { id:'dungeon',  n:'Dark Dungeon',     i:'🕯️', bg1:'#141018', bg2:'#241c2c', ground:'#2e2438', accent:'#5a4a6a', pool:['walker','shooter','invisible','summoner','necro','mimic'] },
  { id:'moon',     n:'Lunar Plains',     i:'🌙', bg1:'#0a0f1e', bg2:'#141e38', ground:'#1a2745', accent:'#4a6ab0', pool:['orbiter','teleporter','ghost','sniper','spark','bat'] },
  { id:'desert',   n:'Scorched Desert',  i:'🏜️', bg1:'#2a1e0c', bg2:'#4a3414', ground:'#5c431b', accent:'#b08a3e', pool:['runner','worm','shooter','charger','exploder','goblin'] },
  { id:'temple',   n:'Ancient Temple',   i:'🛕', bg1:'#1e1a0c', bg2:'#38301a', ground:'#453c22', accent:'#9a8a4a', pool:['walker','shielder','healer','summoner','tank','necro'] },
  { id:'graveyard',n:'Cursed Graveyard', i:'⚰️', bg1:'#101418', bg2:'#1c242c', ground:'#232d37', accent:'#4a6a7a', pool:['ghost','necro','walker','invisible','poisoner','mimic'] },
  { id:'crystal',  n:'Crystal Caverns',  i:'💎', bg1:'#12102a', bg2:'#201a4a', ground:'#2a235c', accent:'#6a5ab0', pool:['orbiter','spark','splitter','sniper','teleporter','slime'] },
  { id:'hell',     n:'Infernal Depths',  i:'😈', bg1:'#2a0a12', bg2:'#4a1020', ground:'#5c1528', accent:'#b03a5a', pool:['fireling','brute','exploder','necro','charger','tank'] },
  { id:'space',    n:'Deep Space',       i:'🌌', bg1:'#06080f', bg2:'#0e1224', ground:'#131a30', accent:'#3a5ab0', pool:['orbiter','teleporter','spark','sniper','ghost','slime'] }
];
SM.BIOME_MAP = {};
SM.BIOMES.forEach(b => SM.BIOME_MAP[b.id] = b);

/* ---------------- BOSSES ----------------
   attacks: ring, aimed, spiral, charge, summon, meteors, laser, nova */
SM.BOSSES = [
  { id:'b_ogre',    n:'Grok the Ogre',      title:'Warchief of the Forest', i:'👹', c:'#7ab06a', hp:900,  spd:55, r:42, line:'You dare enter my forest?!', attacks:['charge','ring','summon'] },
  { id:'b_frost',   n:'Frost King Boreas',  title:'Lord of Eternal Winter', i:'❄️', c:'#7ac0e0', hp:1100, spd:50, r:44, line:'Winter is eternal. You are not.', attacks:['ring','meteors','aimed'] },
  { id:'b_magma',   n:'Pyralis, Magma Lord',title:'Heart of the Volcano',   i:'🌋', c:'#e07a3a', hp:1300, spd:52, r:46, line:'Burn to ash, mortal.', attacks:['nova','meteors','charge'] },
  { id:'b_knight',  n:'The Black Knight',   title:'Undying Champion',       i:'🖤', c:'#6a5a9a', hp:1500, spd:60, r:44, line:'None have bested me. None will.', attacks:['charge','spiral','summon'] },
  { id:'b_lich',    n:'Morvane the Lich',   title:'Master of Death',        i:'💀', c:'#a0b0a0', hp:1400, spd:45, r:42, line:'Death is only the beginning.', attacks:['summon','ring','laser'] },
  { id:'b_moon',    n:'Seluna, Moon Witch', title:'Weaver of Tides',        i:'🌙', c:'#a0c0ff', hp:1600, spd:58, r:42, line:'The moon sees your end.', attacks:['spiral','meteors','aimed'] },
  { id:'b_sand',    n:'Sultan of Sands',    title:'Desert Immortal',        i:'🏜️', c:'#e0c05a', hp:1700, spd:62, r:44, line:'The desert swallows all.', attacks:['charge','ring','summon'] },
  { id:'b_golem',   n:'The Temple Colossus',title:'Ancient Guardian',       i:'🗿', c:'#c0a860', hp:2200, spd:34, r:52, line:'...INTRUDER DETECTED...', attacks:['nova','charge','ring'] },
  { id:'b_reaper',  n:'The Grim Reaper',    title:'Harvester of Souls',     i:'⚰️', c:'#8a9ab0', hp:1900, spd:66, r:44, line:'Your soul is overdue.', attacks:['spiral','charge','laser'] },
  { id:'b_crystal', n:'Prismarch',          title:'Living Crystal',         i:'💎', c:'#a080ff', hp:2000, spd:54, r:46, line:'Shatter, little thing.', attacks:['ring','aimed','meteors'] },
  { id:'b_devil',   n:'Infernus, Archdevil',title:'Prince of Hell',         i:'😈', c:'#e04a5a', hp:2400, spd:60, r:48, line:'Hell has been expecting you.', attacks:['nova','spiral','summon'] },
  { id:'b_void',    n:'Nyx, Void Entity',   title:'The Space Between',      i:'🕳️', c:'#7a5aff', hp:2300, spd:64, r:46, line:'You cannot kill nothing.', attacks:['spiral','laser','meteors'] },
  { id:'b_dragon',  n:'Vermithrax',         title:'Elder Dragon',           i:'🐲', c:'#e08a3a', hp:2800, spd:62, r:54, line:'I have burned worlds older than yours.', attacks:['nova','charge','ring'] },
  { id:'b_kraken',  n:'The Deep Kraken',    title:'Terror of the Depths',   i:'🐙', c:'#5a8ac0', hp:3000, spd:50, r:56, line:'The depths hunger.', attacks:['ring','summon','laser'] },
  { id:'b_titan',   n:'Chronos Titan',      title:'Keeper of Time',         i:'⏳', c:'#8afff0', hp:3400, spd:56, r:50, line:'Your time ends now.', attacks:['spiral','meteors','charge'] },
  { id:'b_phoenix', n:'Ashara the Phoenix', title:'The Undying Flame',      i:'🔥', c:'#ff8a5a', hp:3200, spd:70, r:46, line:'From ash I rise, again and again!', attacks:['nova','ring','charge'], revive:1 },
  { id:'b_galaxy',  n:'Astralis',           title:'Galaxy Incarnate',       i:'🌌', c:'#c090ff', hp:4000, spd:60, r:52, line:'Witness the weight of stars.', attacks:['meteors','spiral','laser'] },
  { id:'b_death',   n:'Death Itself',       title:'The Final Enemy',        i:'☠️', c:'#e0e0e0', hp:5000, spd:64, r:50, line:'I am inevitable.', attacks:['spiral','nova','summon'] },
  { id:'b_chaos',   n:'Chaos Prime',        title:'Unmaker of Reality',     i:'🎲', c:'#ff7af0', hp:6000, spd:66, r:52, line:'Reality bends to me!', attacks:['spiral','meteors','laser'] },
  { id:'b_infinity',n:'The Infinity Stick', title:'End of All Things',      i:'♾️', c:'#ffffff', hp:8000, spd:70, r:54, line:'You were never meant to reach me.', attacks:['spiral','nova','meteors'] }
];
SM.BOSS_MAP = {};
SM.BOSSES.forEach(b => SM.BOSS_MAP[b.id] = b);

/* ---------------- CHARACTERS / HEROES ---------------- */
SM.CHARACTERS = [
  { id:'knight',     n:'Knight',      i:'🛡️', c:'#8ab0e0', weapon:'sword',       desc:'Balanced warrior.', unlock:{type:'default'}, mods:{maxHp:20, armor:5}, passive:'Hold the Line: +5 armor', startPet:'dog' },
  { id:'mage',       n:'Mage',        i:'🔮', c:'#b08ae0', weapon:'magic_wand',  desc:'Master of arcane bolts.', unlock:{type:'default'}, mods:{dmg:0.15, maxHp:-10}, passive:'Arcane Mind: +15% damage', startPet:'fairy' },
  { id:'robot',      n:'Robot',       i:'🤖', c:'#8ae0c0', weapon:'machine_gun', desc:'Rapid-fire chassis.', unlock:{type:'gold', cost:1500}, mods:{atkSpd:0.15, armor:8}, passive:'Overclock: +15% attack speed', startPet:'robot_pet' },
  { id:'samurai',    n:'Samurai',     i:'🗡️', c:'#e08a8a', weapon:'katana',      desc:'Blinding blade work.', unlock:{type:'gold', cost:2000}, mods:{crit:0.1, speed:20}, passive:'Bushido: +10% crit chance', startPet:'fox' },
  { id:'pirate',     n:'Pirate',      i:'🏴‍☠️', c:'#e0c08a', weapon:'twin_pistols',desc:'Plunder and powder.', unlock:{type:'gold', cost:2000}, mods:{goldGain:0.3, chestLuck:0.2}, passive:'Plunder: +30% gold', startPet:'parrot' },
  { id:'engineer',   n:'Engineer',    i:'🔧', c:'#e0a05a', weapon:'rocket_launcher',desc:'Big booms, big fun.', unlock:{type:'ach', ach:'boss_1'}, mods:{explodeR:0.3}, passive:'Demolitions: +30% explosion radius', startPet:'robot_pet' },
  { id:'assassin',   n:'Assassin',    i:'🔪', c:'#8a8aa0', weapon:'void_dagger', desc:'Death from the shadows.', unlock:{type:'ach', ach:'kill_1000'}, mods:{critDmg:0.5, speed:15}, passive:'Lethal: +50% crit damage', startPet:'cat' },
  { id:'ninja',      n:'Ninja',       i:'🥷', c:'#8aa0e0', weapon:'shurikens',   desc:'Silent and deadly.', unlock:{type:'gold', cost:3500}, mods:{speed:35, cdr:0.1}, passive:'Shadowstep: +35 speed', startPet:'fox' },
  { id:'paladin',    n:'Paladin',     i:'✨', c:'#ffe98a', weapon:'holy_staff',  desc:'Holy warrior of light.', unlock:{type:'ach', ach:'survive_900'}, mods:{maxHp:30, regen:1, shield:20}, passive:'Righteous: +20 shield', startPet:'fairy' },
  { id:'necromancer',n:'Necromancer', i:'💀', c:'#a0e0a0', weapon:'necro_skull', desc:'Commands the dead.', unlock:{type:'ach', ach:'kill_5000'}, mods:{minionDmg:0.4}, passive:'Death Lord: +40% minion damage', startPet:'ghost_pet' },
  { id:'dragonrider',n:'Dragon Rider',i:'🐲', c:'#e09a5a', weapon:'dragon_breath',desc:'Rides ancient flame.', unlock:{type:'ach', ach:'boss_5'}, mods:{burnCh:0.25, bossDmg:0.25}, passive:'Dragonfire: +25% burn & boss damage', startPet:'dragon' },
  { id:'cowboy',     n:'Cowboy',      i:'🤠', c:'#e0b08a', weapon:'longbow',     desc:'Fastest draw in the west.', unlock:{type:'gold', cost:3000}, mods:{atkSpd:0.1, goldGain:0.2}, passive:'Quickdraw: +10% attack speed', startPet:'dog' },
  { id:'monk',       n:'Monk',        i:'🧘', c:'#e0d08a', weapon:'wind_blade',  desc:'Inner peace, outer pain.', unlock:{type:'ach', ach:'level_30'}, mods:{regen:1.5, speed:20}, passive:'Serenity: +1.5 HP regen', startPet:'cat' },
  { id:'viking',     n:'Viking',      i:'🪓', c:'#c0a080', weapon:'magic_axe',   desc:'Rage of the north.', unlock:{type:'gold', cost:4500}, mods:{maxHp:40, dmg:0.1, speed:-10}, passive:'Berserker: +40 HP', startPet:'wolf' },
  { id:'hunter',     n:'Hunter',      i:'🏹', c:'#a0c080', weapon:'crossbow',    desc:'Never misses.', unlock:{type:'default'}, mods:{crit:0.08, projSpd:0.15}, passive:'Deadeye: +8% crit', startPet:'wolf' },
  { id:'alien',      n:'Alien',       i:'👽', c:'#8ae08a', weapon:'energy_cannon',desc:'Advanced technology.', unlock:{type:'ach', ach:'boss_10'}, mods:{cdr:0.15, projSize:0.2}, passive:'Tech: +15% CDR', startPet:'ufo' }
];
SM.CHARACTER_MAP = {};
SM.CHARACTERS.forEach(c => SM.CHARACTER_MAP[c.id] = c);

/* ---------------- PETS ---------------- */
SM.PETS = [
  { id:'dog',       n:'Loyal Dog',      i:'🐶', c:'#c0a080', desc:'+10% XP gain.', mod:{xpGain:0.10} },
  { id:'cat',       n:'Sly Cat',        i:'🐱', c:'#e0c08a', desc:'+10% gold gain.', mod:{goldGain:0.10} },
  { id:'wolf',      n:'Wild Wolf',      i:'🐺', c:'#a0a8b0', desc:'+8% damage. Bites enemies.', mod:{dmg:0.08}, shoot:1, dmg:8 },
  { id:'dragon',    n:'Baby Dragon',    i:'🐲', c:'#e08a5a', desc:'Breathes fire at enemies.', shoot:2, dmg:10 },
  { id:'phoenix_pet',n:'Phoenix Chick', i:'🐦', c:'#ff9a5a', desc:'+1 revive. Heals you slowly.', mod:{revives:1, regen:1} },
  { id:'bee_pet',   n:'Bee Buddy',      i:'🐝', c:'#ffd24a', desc:'Stings nearby enemies.', shoot:1, dmg:6 },
  { id:'fairy',     n:'Fairy',          i:'🧚', c:'#ffa0f0', desc:'Heals 1 HP/s.', mod:{regen:1} },
  { id:'ghost_pet', n:'Ghost',          i:'👻', c:'#c0d0e0', desc:'+10% crit damage.', mod:{critDmg:0.3} },
  { id:'robot_pet', n:'Mini Robot',     i:'🤖', c:'#8ae0c0', desc:'+8% attack speed.', mod:{atkSpd:0.08} },
  { id:'fox',       n:'Clever Fox',     i:'🦊', c:'#e09a5a', desc:'+10% luck.', mod:{luck:0.10} },
  { id:'tiger',     n:'Tiger Cub',      i:'🐯', c:'#e0b05a', desc:'+10% damage.', mod:{dmg:0.10} },
  { id:'kraken_pet',n:'Baby Kraken',    i:'🐙', c:'#5a8ac0', desc:'+1 pierce.', mod:{pierce:1} },
  { id:'slime_pet', n:'Slime',          i:'🟢', c:'#6ac06a', desc:'+15 max HP.', mod:{maxHp:15} },
  { id:'golem_pet', n:'Mini Golem',     i:'🗿', c:'#a09080', desc:'+5 armor.', mod:{armor:5} },
  { id:'spider_pet',n:'Spider',         i:'🕷️', c:'#b0a0e0', desc:'Poisons enemies it bites.', shoot:1, dmg:6, poison:1 },
  { id:'parrot',    n:'Parrot',         i:'🦜', c:'#5ac07a', desc:'+15% gold gain.', mod:{goldGain:0.15} },
  { id:'ufo',       n:'Pet UFO',        i:'🛸', c:'#8ae08a', desc:'+8% CDR. Zaps enemies.', shoot:2, dmg:7, mod:{cdr:0.08} }
];
SM.PET_MAP = {};
SM.PETS.forEach(p => SM.PET_MAP[p.id] = p);
SM.PETS.forEach((p, idx) => { if (!p.unlock) p.unlock = idx < 3 ? {type:'default'} : {type:'gold', cost: 800 + idx*300}; });

/* ---------------- SKILL TREE (meta progression) ---------------- */
SM.SKILLS = [
  { id:'s_hp',     n:'Vitality',      i:'❤️', desc:'+8 max HP per rank.',       max:10, cost:l=>50+l*40,  apply:(s,l)=>{ s.maxHp+=8*l; } },
  { id:'s_dmg',    n:'Might',         i:'⚔️', desc:'+5% damage per rank.',      max:10, cost:l=>60+l*50,  apply:(s,l)=>{ s.dmg+=0.05*l; } },
  { id:'s_spd',    n:'Agility',       i:'👟', desc:'+8 move speed per rank.',   max:8,  cost:l=>60+l*45,  apply:(s,l)=>{ s.speed+=8*l; } },
  { id:'s_crit',   n:'Precision',     i:'🎯', desc:'+2% crit chance per rank.', max:10, cost:l=>70+l*55,  apply:(s,l)=>{ s.crit+=0.02*l; } },
  { id:'s_xp',     n:'Wisdom',        i:'🔮', desc:'+8% XP gain per rank.',     max:10, cost:l=>60+l*50,  apply:(s,l)=>{ s.xpGain+=0.08*l; } },
  { id:'s_gold',   n:'Prosperity',    i:'💰', desc:'+8% gold gain per rank.',   max:10, cost:l=>60+l*50,  apply:(s,l)=>{ s.goldGain+=0.08*l; } },
  { id:'s_magnet', n:'Magnetism',     i:'🧲', desc:'+15 pickup radius per rank.',max:8, cost:l=>50+l*40,  apply:(s,l)=>{ s.magnet+=15*l; } },
  { id:'s_armor',  n:'Toughness',     i:'🛡️', desc:'+2 armor per rank.',        max:8,  cost:l=>60+l*45,  apply:(s,l)=>{ s.armor+=2*l; } },
  { id:'s_regen',  n:'Regeneration',  i:'💗', desc:'+0.4 HP regen per rank.',   max:8,  cost:l=>70+l*55,  apply:(s,l)=>{ s.regen+=0.4*l; } },
  { id:'s_cdr',    n:'Haste',         i:'⏱️', desc:'+2% CDR per rank.',         max:8,  cost:l=>80+l*60,  apply:(s,l)=>{ s.cdr+=0.02*l; } },
  { id:'s_atk',    n:'Frenzy',        i:'⚡', desc:'+4% attack speed per rank.',max:10, cost:l=>70+l*55,  apply:(s,l)=>{ s.atkSpd+=0.04*l; } },
  { id:'s_luck',   n:'Fortune',       i:'🍀', desc:'+4% luck per rank.',        max:8,  cost:l=>80+l*60,  apply:(s,l)=>{ s.luck+=0.04*l; } },
  { id:'s_revive', n:'Guardian Angel',i:'✨', desc:'+1 revive (rank 1 only).',  max:1,  cost:l=>2000,     apply:(s,l)=>{ s.revives+=l; } },
  { id:'s_reroll', n:'Fate Weaver',   i:'🎲', desc:'+1 level-up reroll.',       max:3,  cost:l=>500+l*400,apply:(s,l)=>{ s.rerolls=(s.rerolls||0)+l; } },
  { id:'s_choice', n:'Open Mind',     i:'🧠', desc:'+1 upgrade choice.',        max:1,  cost:l=>3000,     apply:(s,l)=>{ s.choices=(s.choices||0)+l; } },
  { id:'s_shield', n:'Barrier',       i:'🔷', desc:'+10 shield per rank.',      max:8,  cost:l=>70+l*55,  apply:(s,l)=>{ s.shield+=10*l; } },
  { id:'s_boss',   n:'Giant Slayer',  i:'👹', desc:'+8% boss damage per rank.', max:8,  cost:l=>90+l*70,  apply:(s,l)=>{ s.bossDmg+=0.08*l; } },
  { id:'s_area',   n:'Expansion',     i:'🌀', desc:'+6% area size per rank.',   max:8,  cost:l=>70+l*55,  apply:(s,l)=>{ s.area+=0.06*l; } }
];
SM.SKILL_MAP = {};
SM.SKILLS.forEach(s => SM.SKILL_MAP[s.id] = s);

/* ---------------- CHESTS ---------------- */
SM.CHESTS = [
  { id:'wood',      n:'Wooden Chest',   i:'📦', c:'#a0785a', gold:[15,35],   gem:[0,1],  upg:0 },
  { id:'iron',      n:'Iron Chest',     i:'🧰', c:'#9aa0aa', gold:[30,60],   gem:[0,2],  upg:0.2 },
  { id:'silver',    n:'Silver Chest',   i:'🎁', c:'#c8d0e0', gold:[50,100],  gem:[1,3],  upg:0.4 },
  { id:'gold',      n:'Golden Chest',   i:'🎁', c:'#ffd24a', gold:[100,200], gem:[2,5],  upg:0.6 },
  { id:'diamond',   n:'Diamond Chest',  i:'💎', c:'#8ef0ff', gold:[200,400], gem:[4,8],  upg:0.8 },
  { id:'legendary', n:'Legendary Chest',i:'🎁', c:'#ffa63a', gold:[400,800], gem:[8,15], upg:1 },
  { id:'mythic',    n:'Mythic Chest',   i:'🎁', c:'#ff4d5e', gold:[800,1500],gem:[15,25],upg:1 },
  { id:'divine',    n:'Divine Chest',   i:'👑', c:'#ffe94a', gold:[1500,3000],gem:[25,40],upg:1 }
];
SM.CHEST_MAP = {};
SM.CHESTS.forEach(c => SM.CHEST_MAP[c.id] = c);

/* ---------------- COSMETICS ---------------- */
SM.TRAILS = [
  { id:'t_none', n:'None', c:null, cost:0 },
  { id:'t_gold', n:'Golden Trail', c:'#ffd24a', cost:500 },
  { id:'t_fire', n:'Fire Trail', c:'#ff6a3a', cost:500 },
  { id:'t_ice', n:'Frost Trail', c:'#7fd4ff', cost:500 },
  { id:'t_void', n:'Void Trail', c:'#9a5cff', cost:800 },
  { id:'t_rainbow', n:'Rainbow Trail', c:'rainbow', cost:1500 },
  { id:'t_ghost', n:'Ghost Trail', c:'#c0d0e0', cost:800 },
  { id:'t_poison', n:'Toxic Trail', c:'#8aff5a', cost:800 }
];
SM.HATS = [
  { id:'h_none', n:'None', cost:0 },
  { id:'h_crown', n:'Crown', i:'👑', cost:1000 },
  { id:'h_top', n:'Top Hat', i:'🎩', cost:600 },
  { id:'h_cap', n:'Cap', i:'🧢', cost:300 },
  { id:'h_halo', n:'Halo', i:'😇', cost:1200 },
  { id:'h_horns', n:'Horns', i:'😈', cost:1200 },
  { id:'h_wizard', n:'Wizard Hat', i:'🧙', cost:800 },
  { id:'h_party', n:'Party Hat', i:'🥳', cost:400 },
  { id:'h_viking', n:'Viking Helm', i:'⛑️', cost:700 },
  { id:'h_santa', n:'Santa Hat', i:'🎅', cost:500 }
];
SM.SKINS = [
  { id:'sk_default', n:'Default', c:null, cost:0 },
  { id:'sk_gold', n:'Golden', c:'#ffd24a', cost:1000 },
  { id:'sk_shadow', n:'Shadow', c:'#2a2a3a', cost:800 },
  { id:'sk_neon', n:'Neon', c:'#3aff8a', cost:800 },
  { id:'sk_lava', n:'Lava', c:'#ff5a2a', cost:800 },
  { id:'sk_ice', n:'Glacier', c:'#8ae0ff', cost:800 },
  { id:'sk_royal', n:'Royal', c:'#c060ff', cost:1000 },
  { id:'sk_blood', n:'Blood', c:'#e02a3a', cost:1000 },
  { id:'sk_ghost', n:'Phantom', c:'#e0f0ff', cost:1200 },
  { id:'sk_void', n:'Voidborn', c:'#7a3aff', cost:1500 }
];
SM.TITLES = ['Newcomer','Survivor','Slayer','Champion','Legend','Mythic','Godslayer','Eternal'];

/* ---------------- ACHIEVEMENTS ---------------- */
SM.ACHIEVEMENTS = [];
(function buildAch(){
  const A = SM.ACHIEVEMENTS;
  const tiers = (pre, name, icon, key, vals, rewards) => vals.forEach((v,i)=>A.push({
    id:`${pre}_${v}`, n:`${name} ${['I','II','III','IV','V','VI'][i]}`, i:icon,
    desc:`${key.replace('_',' ')}: reach ${v.toLocaleString()}`, key, goal:v,
    gold:rewards[0]*(i+1), gems:rewards[1]*(i+1)
  }));
  tiers('kill','Exterminator','⚔️','kills',[100,1000,5000,25000,100000,500000],[100,1]);
  tiers('boss','Boss Slayer','👹','bosses',[1,5,10,25,50,100],[200,2]);
  tiers('elite','Elite Hunter','🟣','elites',[10,50,200,1000,5000,20000],[150,1]);
  tiers('survive','Endurance','⏱️','bestTime',[300,600,900,1200,1800,3600],[150,2]);
  tiers('level','Prodigy','🔮','bestLevel',[10,20,30,50,75,100],[120,1]);
  tiers('gold','Rich Stick','💰','totalGold',[1000,10000,50000,250000,1000000,5000000],[100,1]);
  tiers('runs','Veteran','🎮','runs',[1,10,50,100,250,1000],[100,1]);
  tiers('wave','Wave Rider','🌊','bestWave',[5,10,15,20,30,50],[150,2]);
  tiers('evo','Evolutionist','🧬','evos',[1,5,10,25,50,100],[150,2]);
  tiers('chest','Treasure Seeker','🎁','chests',[1,10,50,100,500,1000],[100,1]);
  tiers('crit','Critical Thinker','🎯','crits',[500,5000,25000,100000,500000,2000000],[100,1]);
  tiers('dmg','Damage Dealer','💥','bestDamage',[10000,50000,250000,1000000,5000000,25000000],[150,2]);
  // special achievements
  const S = [
    ['first_blood','First Blood','🩸','Get your first kill.',50,0,'firstBlood'],
    ['no_hit_boss','Untouchable','🛡️','Defeat a boss taking no damage during the fight.',500,5,'noHitBoss'],
    ['evolve_once','Transcendence','🧬','Evolve a weapon down a path.',300,3,'evolveOnce'],
    ['all_chars','Hero Collector','🦸','Unlock every hero.',2000,20,'allChars'],
    ['level_50_run','Ascended','🌟','Reach level 50 in a single run.',400,4,'level50Run'],
    ['curse_win','Cursed Victory','☠️','Finish a 10+ minute run with 3 curses.',600,6,'curseWin'],
    ['goblin_10','Goblin Hunter','👺','Kill 10 treasure goblins in one run.',300,3,'goblin10'],
    ['one_shot','One Punch','👊','Deal 10,000 damage in a single hit.',500,5,'oneShot'],
    ['speedrun','Speedrunner','⚡','Defeat the first boss in under 90 seconds.',400,4,'speedrun'],
    ['pacifist_xp','Scholar of War','📚','Reach level 20 without killing a boss.',250,3,'pacifistXp']
  ];
  S.forEach(s=>A.push({id:s[0],n:s[1],i:s[2],desc:s[3],gold:s[4],gems:s[5],key:s[6],goal:1,special:1}));
})();
SM.ACH_MAP = {};
SM.ACHIEVEMENTS.forEach(a => SM.ACH_MAP[a.id] = a);

/* ---------------- QUEST TEMPLATES ---------------- */
SM.QUEST_DAILY = [
  { id:'q_kill',  n:'Pest Control',    i:'⚔️', desc:'Kill {n} enemies',      key:'kills',  goals:[150,300,500], gold:[150,250,400], gems:[1,2,3] },
  { id:'q_time',  n:'Survivor',        i:'⏱️', desc:'Survive {n} minutes total',key:'runTime',goals:[10,20,30], gold:[150,250,400], gems:[1,2,3] },
  { id:'q_gold',  n:'Gold Fever',      i:'💰', desc:'Collect {n} gold',      key:'gold',   goals:[500,1000,2000], gold:[120,200,350], gems:[1,2,3] },
  { id:'q_level', n:'Quick Learner',   i:'🔮', desc:'Reach level {n}',       key:'level',  goals:[15,25,35], gold:[150,250,400], gems:[1,2,3] },
  { id:'q_boss',  n:'Boss Hunter',     i:'👹', desc:'Defeat {n} bosses',     key:'bosses', goals:[1,2,3], gold:[200,350,500], gems:[2,3,5] },
  { id:'q_chest', n:'Loot Goblin',     i:'🎁', desc:'Open {n} chests',       key:'chests', goals:[2,4,6], gold:[150,250,400], gems:[1,2,3] }
];
SM.QUEST_WEEKLY = [
  { id:'qw_kill', n:'Weekly Slaughter',i:'⚔️', desc:'Kill {n} enemies',      key:'kills',  goals:[5000,10000], gold:[1000,2000], gems:[10,20] },
  { id:'qw_boss', n:'Weekly Hunt',     i:'👹', desc:'Defeat {n} bosses',     key:'bosses', goals:[10,20], gold:[1200,2200], gems:[12,22] },
  { id:'qw_run',  n:'Marathon',        i:'⏱️', desc:'Play {n} runs',         key:'runs',   goals:[15,30], gold:[1000,1800], gems:[10,18] }
];

/* ---------------- DAILY MODIFIERS ---------------- */
SM.MODIFIERS = [
  { id:'m_hp',   n:'Tough Crowd',   i:'❤️', desc:'Enemies have +50% HP', apply:(s)=>{ s.enemyHpMult=(s.enemyHpMult||1)*1.5; } },
  { id:'m_fast', n:'Adrenaline',    i:'💨', desc:'Everyone moves 25% faster', apply:(s)=>{ s.speedPct=(s.speedPct||0)+0.25; s.enemySpdMult=(s.enemySpdMult||1)*1.25; } },
  { id:'m_glass',n:'Glass Arena',   i:'🔮', desc:'+100% damage dealt and taken', apply:(s)=>{ s.dmg+=1.0; s.dmgTakenMult=(s.dmgTakenMult||1)+1.0; } },
  { id:'m_swarm',n:'The Swarm',     i:'🌊', desc:'+80% enemy spawns, +50% XP', apply:(s)=>{ s.spawnRate=(s.spawnRate||1)*1.8; s.xpGain+=0.5; } },
  { id:'m_elite',n:'Elite Night',   i:'🟣', desc:'Elites everywhere', apply:(s)=>{ s.eliteMult=(s.eliteMult||1)*3; } },
  { id:'m_noreg',n:'No Mercy',      i:'🚫', desc:'No health regen', apply:(s)=>{ s.noRegen=1; } },
  { id:'m_boss', n:'Boss Rush',     i:'👹', desc:'Bosses spawn twice as often', apply:(s)=>{ s.bossMod=(s.bossMod||1)*0.5; } },
  { id:'m_loot', n:'Loot Piñata',   i:'🎁', desc:'+100% gold and chest luck', apply:(s)=>{ s.goldGain+=1.0; s.chestLuck+=1.0; } }
];
SM.MODIFIER_MAP = {};
SM.MODIFIERS.forEach(m => SM.MODIFIER_MAP[m.id] = m);

/* ---------------- PATCH NOTES ---------------- */
SM.PATCH_NOTES = [
  { v:'1.1.0', date:'2026-07-29', title:'Neon polish update',
    newChars:[], newWeapons:[],
    balance:['Daily and weekly challenge lobbies now preview the seed, biome, and modifiers before entering'],
    fixes:['Starter sword now renders as a crisp Canvas blade on every browser','Challenge buttons no longer launch a run accidentally'],
    perf:['Premium HUD and menu visual pass with responsive mobile challenge panel'],
    events:['New sword swing animation, slash trail, blade glint, and dedicated whoosh SFX'],
    upcoming:['Co-op mode','PvP Arena','Battle Pass','Guilds','Seasonal events'] },
  { v:'1.0.0', date:'2026-07-29', title:'Launch!',
    newChars:['Knight','Mage','Hunter','Robot','Samurai','Pirate','Assassin','Ninja','Paladin','Necromancer','Dragon Rider','Cowboy','Monk','Viking','Alien'],
    newWeapons:['72 unique weapons with 8-tier evolution chains and dual evolution paths'],
    balance:['Initial release balance pass across all 12 biomes'],
    fixes:['Squashed the bug where stickmen refused to stick'],
    perf:['Object pooling for 60 FPS with thousands of entities'],
    events:['Daily & Weekly challenges are live!'],
    upcoming:['Co-op mode','PvP Arena','Battle Pass','Guilds','Seasonal events'] }
];

/* ---------------- LEADERBOARD BOT NAMES ---------------- */
SM.BOT_NAMES = ['xX_StickSlayer_Xx','NoScopeNina','ArenaLord99','GemGoblin','WaveRider','CritHappens','EvolveOrDie','BossMagnet','LootPiñata','SweatyStick','TouchGrass','MetaSlave','RNGesus','OneHPWonder','PacifistPete','GlassCannonGus','Zoomies','TankMain','DPSQueen','SupportDiff'];

console.log('[SM] Data loaded:', SM.WEAPONS.length, 'weapons,', SM.ENEMIES.length, 'enemy archetypes,', SM.BOSSES.length, 'bosses,', SM.BIOMES.length, 'biomes,', SM.CHARACTERS.length, 'heroes,', SM.PETS.length, 'pets,', SM.ACHIEVEMENTS.length, 'achievements');
})();
