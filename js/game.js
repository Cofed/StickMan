;(function(){
/* ============================================================
   STICKMAN SURVIVAL ARENA — CORE GAME
   Simulation, combat, spawning, bosses, events, rendering.
   ============================================================ */
window.SM = window.SM || {};
const { clamp, lerp, dist, dist2, angTo, rand, randInt, pick, fmt, fmtTime, hexA, TAU, makeRNG, hashStr } = SM.util;

const MAX_WEAPONS = 6;
const MAX_PASSIVES = 8;
const RAR_MULT = { common:1, uncommon:1.3, rare:1.6, epic:2, legendary:2.5, mythic:3, divine:4, celestial:5, secret:7 };

SM.Game = {
  canvas: null, ctx: null, W: 0, H: 0, dpr: 1,
  state: 'menu',           // menu | playing | levelup | bossintro | gameover
  paused: false,
  overlay: null,           // chest | blessing | merchant | null (sim paused while set)
  run: null,
  cam: { x: 0, y: 0, shake: 0, zoom: 1, zoomT: 1 },
  timeScale: 1, tsTarget: 1,
  clock: 0,                // always-ticking render clock
  flashA: 0, flashC: '#fff',
  hash: null, _q: [],

  /* ---------------- SETUP ---------------- */
  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hash = new SM.SpatialHash(140);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  },
  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, SM.settings.quality === 'low' ? 1 : 2);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = this.W * this.dpr;
    this.canvas.height = this.H * this.dpr;
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
  },
  shake(a) { if (SM.settings.screenShake) this.cam.shake = Math.min(30, this.cam.shake + a); },
  flash(c, a) { this.flashC = c; this.flashA = a; },
  slowmo(scale, dur) { this.tsTarget = scale; clearTimeout(this._smT); this._smT = setTimeout(() => this.tsTarget = 1, dur); },
  zoomPulse(z) { this.cam.zoomT = z; setTimeout(() => this.cam.zoomT = 1, 400); },

  /* ---------------- RUN LIFECYCLE ---------------- */
  newRun(opts = {}) {
    const save = SM.Save.data;
    const char = SM.CHARACTER_MAP[opts.char || save.selectedChar] || SM.CHARACTERS[0];
    const pet = SM.PET_MAP[opts.pet || save.selectedPet] || null;
    const seed = opts.seed || (Math.random() * 1e9 | 0);
    const rng = opts.seed ? makeRNG(seed) : Math.random;
    const biomeIdx = opts.biome !== undefined ? opts.biome : (opts.seed ? (seed % SM.BIOMES.length) : 0);
    const modifiers = opts.modifiers || [];

    const run = {
      rng, seed,
      time: 0, wave: 1,
      biomeIdx, biomeT: 0,
      player: null, enemies: [], projectiles: [], eProjectiles: [], pickups: [],
      aoes: [], beams: [], singularities: [], pools: [], minions: [],
      orbitWeapons: [], // computed per frame
      level: 1, xp: 0, xpNext: this.xpFor(1),
      gold: 0, gems: 0,
      kills: 0, bossKills: 0, eliteKills: 0, damageDone: 0, critHits: 0, goblins: 0, chests: 0,
      weapons: [{ def: SM.WEAPON_MAP[char.weapon], level: 1, cd: 0, path: null }],
      passives: {}, statUps: {}, curses: [],
      blessingUsed: false, blessingT: 240,
      event: null, eventT: rand(50, 70), eventFx: {},
      spawnT: 0, eliteT: rand(40, 60),
      bossIdx: 0, bossT: 180 * this.bossModBase(), boss: null, bossNoHit: true, bossStartTime: 0,
      merchant: null,
      rerolls: 1, choices: 3,
      modifiers,
      char, pet,
      pendingLevels: 0,
      stats: {}, // computed
      runUpgCount: {},
      over: false
    };
    run.player = {
      x: 0, y: 0, vx: 0, vy: 0, r: 14, hp: 100, maxHp: 100, shield: 0,
      dir: 0, walkT: 0, iframes: 0, dashCd: 0, dashT: 0, dashAng: 0,
      hurtT: 0, petAng: 0, trailT: 0, atkFlash: 0
    };
    this.run = run;
    this.recompute();
    run.player.hp = run.player.maxHp;
    run.player.shield = run.stats.shield;
    if (save._booster) {
      run.stats.xpGain += 0.25;
      delete save._booster;
      SM.Save.dirty = true;
      if (SM.UI) SM.UI.toast('🚀 Booster Active!', '+25% XP this run');
    }
    const trailDef = SM.TRAILS.find(t => t.id === save.selectedTrail);
    run.trailColor = trailDef ? trailDef.c : null;
    this.cam.x = 0; this.cam.y = 0; this.cam.shake = 0;
    SM.Particles.clear(); SM.Floaters.clear();
    this.state = 'playing';
    this.paused = false;
    this.overlay = null;
    SM.Audio.setIntensity(0.15);
    // snapshot for quests/achievements
    run._snap = this.questSnapshot();
    run._curseCount = 0;
    if (SM.UI) SM.UI.onRunStart(run);
    return run;
  },
  bossModBase() { return 1; },
  xpFor(l) { return Math.floor(6 + l * 4 + Math.pow(l, 1.55)); },

  questSnapshot() {
    const s = SM.Save.data.stats;
    return { kills: s.kills, bosses: s.bosses, gold: s.totalGold, runs: s.runs, chests: s.chests, time: s.totalPlayTime, level: 0, runTime: 0 };
  },

  /* ---------------- STATS ---------------- */
  recompute(keepRatio) {
    const run = this.run; if (!run) return;
    const p = run.player;
    const hpRatio = keepRatio && p.maxHp ? p.hp / p.maxHp : 1;
    const shRatio = keepRatio && p.maxHp ? (p.shield || 0) / Math.max(1, this._lastShield || 1) : 1;
    // base
    const s = {};
    SM.STATS.forEach(d => { s[d.k] = d.base; });
    s.rerolls = 1; s.choices = 3; s.minionDmg = 1; s.petSpd = 1;
    s.dmgTakenMult = 1; s.enemyHpMult = 1; s.enemySpdMult = 1; s.bossHpMult = 1; s.eliteMult = 1; s.spawnRate = 1; s.bossMod = 1;
    // character
    const cm = run.char.mods || {};
    for (const k in cm) {
      if (k === 'dmg' || k === 'atkSpd' || k === 'goldGain' || k === 'crit' || k === 'critDmg' || k === 'cdr' || k === 'projSpd' || k === 'explodeR' || k === 'projSize') s[k] += cm[k];
      else s[k] = (s[k] || 0) + cm[k];
    }
    // pet
    if (run.pet && run.pet.mod) for (const k in run.pet.mod) s[k] = (s[k] || 0) + run.pet.mod[k];
    // skill tree
    SM.SKILLS.forEach(sk => {
      const l = SM.Save.data.skills[sk.id] || 0;
      if (l > 0) sk.apply(s, l);
    });
    // stat upgrades taken this run
    for (const k in run.statUps) {
      const def = SM.STATS.find(d => d.k === k);
      if (def) s[k] += def.add * run.statUps[k];
    }
    if (run._statBonus) for (const k in run._statBonus) s[k] = (s[k] || 0) + run._statBonus[k];
    // passives
    for (const id in run.passives) {
      const def = SM.PASSIVE_MAP[id];
      if (def) def.apply(s, run.passives[id]);
    }
    // curses
    run.curses.forEach(c => c.apply(s));
    // blessings
    (run.blessings || []).forEach(b => b.apply(s));
    // run modifiers (daily/weekly challenges)
    run.modifiers.forEach(id => { const m = SM.MODIFIER_MAP[id]; if (m) m.apply(s); });
    // percent modifiers
    s.maxHp = Math.max(20, Math.round(s.maxHp * (1 + (s.maxHpPct || 0))));
    s.speed = Math.max(60, s.speed * (1 + (s.speedPct || 0)));
    if (s.noRegen) { s.regen = 0; s.shieldRegen = 0; }
    s.petDmg = (s.petDmg || 1) * (1 + ((s.minionDmg || 1) - 1) * 0.5);
    this._lastShield = s.shield;
    run.stats = s;
    p.maxHp = s.maxHp;
    p.hp = Math.min(p.hp, s.maxHp);
    if (keepRatio) { p.hp = Math.max(1, Math.round(s.maxHp * hpRatio)); p.shield = Math.round((s.shield || 0) * shRatio); }
    run.rerolls = s.rerolls || 1;
    run.choices = Math.min(5, s.choices || 3);
  },

  /* ---------------- MAIN FRAME ---------------- */
  frame(dtReal) {
    this.clock += dtReal;
    // time scale easing
    this.timeScale = lerp(this.timeScale, this.tsTarget, Math.min(1, dtReal * 10));
    const dt = dtReal * this.timeScale;

    if (this.state === 'menu' || this.state === 'gameover') {
      this.drawMenuBG(dtReal);
      SM.Particles.update(dtReal);
      return;
    }
    const run = this.run; if (!run) return;

    const simActive = this.state === 'playing' && !this.paused && !this.overlay;
    if (simActive) this.update(dt);
    SM.Particles.update(simActive ? dt : dtReal * 0.2);
    SM.Floaters.update(simActive ? dt : dtReal * 0.2);
    this.updateCamera(dtReal, simActive);
    this.draw(dtReal);
    if (SM.UI) SM.UI.updateHUD(run, dtReal);
  },

  updateCamera(dt, active) {
    const run = this.run; if (!run) return;
    const p = run.player, cam = this.cam;
    cam.x = lerp(cam.x, p.x - this.W / 2, Math.min(1, dt * 6));
    cam.y = lerp(cam.y, p.y - this.H / 2, Math.min(1, dt * 6));
    cam.shake = Math.max(0, cam.shake - dt * 40);
    cam.zoom = lerp(cam.zoom, cam.zoomT, Math.min(1, dt * 4));
  },

  /* ---------------- UPDATE ---------------- */
  update(dt) {
    const run = this.run;
    run.time += dt;
    run.wave = 1 + Math.floor(run.time / 60);
    run.biomeT += dt;
    if (run.biomeT > 300) { // biome change every 5 min
      run.biomeT = 0;
      run.biomeIdx = (run.biomeIdx + 1) % SM.BIOMES.length;
      const b = SM.BIOMES[run.biomeIdx];
      if (SM.UI) SM.UI.banner(`${b.i} ${b.n}`, 'New region entered', b.accent);
      SM.Audio.sfx('event');
    }
    this.updatePlayer(dt);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateWeapons(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateAoes(dt);
    this.updateBeams(dt);
    this.updateSingularities(dt);
    this.updatePools(dt);
    this.updateMinions(dt);
    this.updateEvents(dt);
    this.updateBlessing(dt);
    this.updateMerchant(dt);
    // difficulty music intensity
    SM.Audio.setIntensity(clamp(0.15 + run.time / 900 + (run.boss ? 0.3 : 0) + (run.event ? 0.15 : 0), 0, 1));
    // ambient particles
    this.ambient(dt);
    SM.Save.autosave(dt);
  },

  ambient(dt) {
    const run = this.run;
    const biome = SM.BIOMES[run.biomeIdx];
    if (Math.random() < 0.4 * SM.Particles.quality) {
      const x = this.cam.x + rand(0, this.W), y = this.cam.y + rand(0, this.H);
      if (biome.id === 'snow' || biome.id === 'moon' || biome.id === 'space')
        SM.Particles.spawn(x, y, { speed: 15, ang: Math.PI / 2, spread: 0.6, life: 1.6, size: 1.6, color: 'rgba(200,220,255,.5)', drag: 0 });
      else if (biome.id === 'volcano' || biome.id === 'hell')
        SM.Particles.spawn(x, y, { speed: 30, ang: -Math.PI / 2, spread: 0.8, life: 1.4, size: 2, color: 'rgba(255,140,60,.5)', drag: 0.4, glow: true });
      else if (biome.id === 'crystal' || biome.id === 'temple')
        SM.Particles.spawn(x, y, { speed: 8, life: 2, size: 1.4, color: 'rgba(160,140,255,.4)', drag: 0.2 });
      else
        SM.Particles.spawn(x, y, { speed: 10, life: 1.8, size: 1.3, color: 'rgba(140,200,150,.3)', drag: 0.3 });
    }
  },

  /* ---------------- PLAYER ---------------- */
  updatePlayer(dt) {
    const run = this.run, p = run.player, s = run.stats;
    const mv = SM.Input.moveVector();
    p.dir = (mv.x || mv.y) ? Math.atan2(mv.y, mv.x) : p.dir;
    // dash
    p.dashCd = Math.max(0, p.dashCd - dt);
    if (SM.Input.dashPressed() && p.dashCd <= 0 && (mv.x || mv.y)) {
      p.dashT = 0.16; p.dashCd = 2.2; p.dashAng = Math.atan2(mv.y, mv.x);
      p.iframes = Math.max(p.iframes, 0.25);
      SM.Audio.sfx('dash');
    }
    let spd = s.speed;
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.x += Math.cos(p.dashAng) * 900 * dt;
      p.y += Math.sin(p.dashAng) * 900 * dt;
      SM.Particles.spawn(p.x, p.y, { speed: 20, life: 0.3, size: 4, color: run.char.c, drag: 3 });
    } else {
      p.x += mv.x * spd * dt * (mv.m || 1);
      p.y += mv.y * spd * dt * (mv.m || 1);
    }
    if (mv.x || mv.y) {
      p.walkT += dt * spd * 0.045;
      p._stepT = (p._stepT || 0) - dt;
      if (p._stepT <= 0 && p.dashT <= 0) {
        p._stepT = 0.23;
        SM.Audio.sfx('step');
        SM.Particles.spawn(p.x, p.y + 10, { speed: 18, ang: Math.PI / 2, life: 0.16, size: 2.2, color: 'rgba(180,210,255,.35)', drag: 5 });
      }
    } else p._stepT = 0;
    SM.Save.data.stats.distance += Math.hypot(mv.x, mv.y) * spd * dt * 0.01;
    p.iframes = Math.max(0, p.iframes - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.atkFlash = Math.max(0, p.atkFlash - dt);
    // regen
    if (s.regen && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + s.regen * dt);
    // shield
    if (s.shield > 0) p.shield = Math.min(s.shield, (p.shield || 0) + (s.shieldRegen || 2) * dt);
    // cosmetic trail
    if (run.trailColor && (mv.x || mv.y)) {
      p.trailT -= dt;
      if (p.trailT <= 0) {
        p.trailT = 0.03;
        const c = run.trailColor === 'rainbow' ? `hsl(${(this.clock * 200) % 360},100%,65%)` : run.trailColor;
        SM.Particles.spawn(p.x, p.y + 6, { speed: 10, life: 0.4, size: 4, color: c, drag: 2, glow: true });
      }
    }
    // pet orbit
    run.petAng = (run.petAng || 0) + dt * 1.6 * (s.petSpd || 1);
    if (run.pet && run.pet.shoot) {
      run.petCd = (run.petCd || 0) - dt;
      if (run.petCd <= 0) {
        const e = this.hash.nearest(p.x, p.y, 500);
        if (e) {
          run.petCd = 1.3;
          const a = angTo(p.x, p.y, e.x, e.y);
          run.projectiles.push(this.mkProj(p.x, p.y, a, 420, (run.pet.dmg || 8) * s.petDmg, { size: 4, color: run.pet.c, element: run.pet.poison ? 'poison' : 'physical', friendly: true, life: 1.4, fromPet: true }));
        }
      }
    }
    // low hp heartbeat vignette handled in UI
  },

  hurtPlayer(dmg, src) {
    const run = this.run, p = run.player, s = run.stats;
    if (p.iframes > 0 || run.over) return;
    if (run.boss && run.boss.state === 'fight') run.bossNoHit = false;
    let d = Math.max(1, dmg - s.armor * 0.5) * (s.dmgTakenMult || 1);
    // berserk
    if (s.berserk && p.hp < p.maxHp * 0.5) { /* damage dealt, not taken */ }
    if (p.shield > 0) {
      const abs = Math.min(p.shield, d);
      p.shield -= abs; d -= abs;
      SM.Particles.burst(p.x, p.y, 6, { color: '#5ac8ff', speed: 120, life: 0.3, size: 3 });
    }
    if (d > 0) {
      p.hp -= d;
      p.iframes = 0.55; p.hurtT = 0.4;
      this.shake(5); SM.Audio.sfx('hurt');
      SM.Floaters.spawn(p.x, p.y - 20, '-' + fmt(d), { color: '#ff6a6a', size: 13, force: true });
    }
    if (p.hp <= 0) this.tryDeath();
  },
  tryDeath() {
    const run = this.run, p = run.player, s = run.stats;
    if (run.over) return;
    if ((s.revives || 0) > 0 && !run._revivesUsed) run._revivesUsed = 0;
    run._revivesUsed = run._revivesUsed || 0;
    if ((s.revives || 0) > run._revivesUsed) {
      run._revivesUsed++;
      const full = s.phoenix;
      p.hp = full ? p.maxHp : p.maxHp * 0.5;
      p.iframes = 2;
      this.flash(full ? '#ff9a3a' : '#ffffff', 0.8);
      this.shake(14); this.slowmo(0.3, 700);
      SM.Particles.ring(p.x, p.y, 40, full ? '#ff9a3a' : '#ffffff', 380, 0.7, 5);
      // nova clears nearby enemies
      this.areaDamage(p.x, p.y, 260, full ? 300 : 100, { element: 'holy', kb: 3 });
      SM.Audio.sfx('evolve');
      if (SM.UI) SM.UI.banner('✨ REVIVED!', full ? 'The Phoenix flame saves you!' : 'A guardian angel saves you!', '#ffe98a');
      return;
    }
    this.endRun();
  },
  endRun() {
    const run = this.run;
    if (run.over) return;
    run.over = true;
    this.slowmo(0.25, 1500);
    SM.Audio.sfx('death');
    SM.Audio.setIntensity(0);
    const p = run.player;
    SM.Particles.burst(p.x, p.y, 60, { color: run.char.c, speed: 260, life: 1, size: 4, glow: true });
    this.state = 'gameover';
    this.finishMeta();
  },
  finishMeta() {
    const run = this.run, save = SM.Save.data, st = save.stats;
    st.kills += run.kills; st.bosses += run.bossKills; st.elites += run.eliteKills;
    st.runs += 1;
    st.totalGold += run.gold; st.totalPlayTime += run.time;
    st.totalXp += run.xpTotal || 0;
    st.crits += run.critHits; st.chests += run.chests;
    st.bestTime = Math.max(st.bestTime, run.time);
    st.bestLevel = Math.max(st.bestLevel, run.level);
    st.bestWave = Math.max(st.bestWave, run.wave);
    st.bestDamage = Math.max(st.bestDamage, run.damageDone);
    save.gold += run.gold; save.gems += run.gems;
    // favorites
    let wk = st.weaponKills || (st.weaponKills = {});
    for (const k in run._wkills || {}) wk[k] = (wk[k] || 0) + run._wkills[k];
    st.heroRuns = st.heroRuns || {}; st.heroRuns[run.char.id] = (st.heroRuns[run.char.id] || 0) + 1;
    if (run.pet) { st.petRuns = st.petRuns || {}; st.petRuns[run.pet.id] = (st.petRuns[run.pet.id] || 0) + 1; }
    st.upgradeUse = st.upgradeUse || {};
    for (const k in run.runUpgCount) st.upgradeUse[k] = (st.upgradeUse[k] || 0) + run.runUpgCount[k];
    // special achievement flags
    if (run.level >= 50) st.level50Run = 1;
    if (run.curses.length >= 3 && run.time >= 600) st.curseWin = 1;
    if (run.goblins >= 10) st.goblin10 = 1;
    if (run.level >= 20 && run.bossKills === 0) st.pacifistXp = 1;
    if (SM.CHARACTERS.every(c => save.unlockedChars.includes(c.id))) st.allChars = 1;
    // quests
    if (SM.Quests) SM.Quests.onRunEnd(run);
    // achievements
    const newAch = SM.Quests ? SM.Quests.checkAchievements() : [];
    SM.Save.dirty = true;
    SM.Save.save();
    if (SM.UI) SM.UI.showGameOver(run, newAch);
  },

  /* ---------------- SPAWNING ---------------- */
  updateSpawning(dt) {
    const run = this.run, s = run.stats;
    const t = run.time;
    const hpMult = (1 + t / 60 * 0.32 + Math.pow(t / 60, 1.35) * 0.11) * (s.enemyHpMult || 1);
    const dmgMult = 1 + t / 60 * 0.13;
    const spdMult = (1 + Math.min(0.55, t / 1800 * 0.55)) * (s.enemySpdMult || 1) * (run.eventFx.spawnSpd || 1);
    let interval = Math.max(0.16, 1.15 - t * 0.0075) / (s.spawnRate || 1) * (run.eventFx.spawnMult ? 1 / run.eventFx.spawnMult : 1);
    const maxEnemies = Math.floor((240 + t * 0.5) * (SM.settings.quality === 'low' ? 0.6 : 1));
    run.spawnT -= dt;
    if (run.spawnT <= 0 && run.enemies.length < maxEnemies && !(run.boss && run.boss.state === 'intro')) {
      run.spawnT = interval * rand(0.7, 1.3);
      const batch = 1 + Math.floor(t / 150);
      const biome = SM.BIOMES[run.biomeIdx];
      for (let i = 0; i < batch && run.enemies.length < maxEnemies; i++) {
        const archId = pick(biome.pool);
        this.spawnEnemy(archId, { hpMult, dmgMult, spdMult });
      }
    }
    // store current mults for elite/boss spawns
    run._mults = { hpMult, dmgMult, spdMult };
    // elites
    run.eliteT -= dt;
    if (run.eliteT <= 0) {
      run.eliteT = rand(38, 62) / (s.eliteMult || 1);
      const n = randInt(1, Math.min(4, Math.ceil((s.eliteMult || 1))));
      for (let i = 0; i < n; i++) {
        const archId = pick(SM.BIOMES[run.biomeIdx].pool);
        this.spawnEnemy(archId, { hpMult, dmgMult, spdMult, elite: true });
      }
      if (SM.UI) SM.UI.banner('🟣 Elite enemy appeared!', 'It guards valuable loot', '#b45cff');
    }
  },
  spawnEnemy(archId, o = {}) {
    const run = this.run, p = run.player;
    const arch = SM.ENEMY_MAP[archId]; if (!arch) return null;
    const a = rand(TAU);
    const rr = Math.max(this.W, this.H) / 2 + rand(60, 160);
    const e = {
      arch, id: archId,
      x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr,
      hp: arch.hp * (o.hpMult || 1) * (arch.elite ? 1 : 1),
      spd: arch.spd * (o.spdMult || 1),
      dmg: arch.dmg * (o.dmgMult || 1),
      r: arch.r, xp: arch.xp, gold: arch.gold,
      elite: !!o.elite, boss: null,
      statuses: {}, ai: arch.ai,
      t: rand(10), atkCd: rand(0.5, 1.5), hitCd: 0,
      alpha: 1, flash: 0, dir: 0,
      state: null, stateT: 0, spawnT: 0.36, orbAng: rand(TAU), orbR: rand(200, 320)
    };
    if (o.elite) {
      e.hp *= 9; e.dmg *= 1.4; e.r *= 1.55; e.xp *= 6; e.gold *= 8;
      e.maxHp = e.hp;
    } else e.maxHp = e.hp;
    run.enemies.push(e);
    return e;
  },

  /* ---------------- ENEMY AI ---------------- */
  updateEnemies(dt) {
    const run = this.run, p = run.player;
    const hash = this.hash;
    hash.clear();
    for (let i = 0; i < run.enemies.length; i++) hash.insert(run.enemies[i]);
    if (run.boss && run.boss.state === 'fight') hash.insert(run.boss);
    const repel = run.eventFx.repel;
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      e.t += dt; e.spawnT = Math.max(0, (e.spawnT || 0) - dt); e.flash = Math.max(0, e.flash - dt * 4);
      e.hitCd = Math.max(0, e.hitCd - dt);
      this.applyStatuses(e, dt);
      if (e.hp <= 0) { this.killEnemy(i); continue; }
      const freezeT = e.statuses.freeze ? e.statuses.freeze.t : 0;
      let slow = e.statuses.slow ? 0.5 : 1;
      if (freezeT > 0) slow = 0.25;
      const d = dist(e.x, e.y, p.x, p.y);
      const ang = angTo(e.x, e.y, p.x, p.y);
      e.dir = ang;
      if (freezeT <= 0 && !repel) this.enemyAI(e, dt, d, ang, slow);
      else if (repel && d < 500) {
        e.x -= Math.cos(ang) * 160 * dt;
        e.y -= Math.sin(ang) * 160 * dt;
      }
      // separation (cheap, only nearby via hash)
      if (i % 2 === (run._sepTick || 0)) {
        const near = hash.query(e.x, e.y, e.r * 2.2, this._q);
        let sx = 0, sy = 0;
        for (let j = 0; j < near.length; j++) {
          const o = near[j];
          if (o === e) continue;
          const dd = dist2(e.x, e.y, o.x, o.y);
          const min = (e.r + o.r) * 0.9;
          if (dd < min * min && dd > 0.01) {
            const f = (min - Math.sqrt(dd)) / min;
            sx += (e.x - o.x) / Math.sqrt(dd) * f; sy += (e.y - o.y) / Math.sqrt(dd) * f;
          }
        }
        e.x += sx * 140 * dt; e.y += sy * 140 * dt;
      }
      // contact damage
      if (d < e.r + p.r && e.hitCd <= 0 && e.dmg > 0 && freezeT <= 0) {
        e.hitCd = 0.6;
        this.hurtPlayer(e.dmg, e);
        if (run.stats.thorns) this.damageEnemy(e, e.dmg * run.stats.thorns * 4, { noFx: true });
        if (e.arch.poison) this.applyStatus(e, 'poison', 3, run.stats.armor > 0 ? 2 : 3);
      }
      // cull far enemies
      if (d > 2400) { run.enemies.splice(i, 1); }
    }
    run._sepTick = 1 - (run._sepTick || 0);
  },
  enemyAI(e, dt, d, ang, slow) {
    const run = this.run, p = run.player;
    const spd = e.spd * slow;
    switch (e.ai) {
      case 'chase':
        e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
        break;
      case 'ranged': {
        const want = 230;
        if (d > want + 40) { e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt; }
        else if (d < want - 60) { e.x -= Math.cos(ang) * spd * 0.7 * dt; e.y -= Math.sin(ang) * spd * 0.7 * dt; }
        e.atkCd -= dt;
        if (e.atkCd <= 0 && d < 560) {
          e.atkCd = e.arch.shoot === 2 ? 2.6 : 2.0;
          const a = ang + rand(-0.08, 0.08);
          const col = e.arch.freeze ? '#7fd4ff' : e.arch.c;
          run.eProjectiles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 6, dmg: e.dmg, life: 3.5, c: col, freeze: !!e.arch.freeze });
        }
        break;
      }
      case 'charge':
        if (!e.state) {
          e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
          e.atkCd -= dt;
          if (e.atkCd <= 0 && d < 420 && d > 120) { e.state = 'wind'; e.stateT = 0.7; e.lockAng = ang; }
        } else if (e.state === 'wind') {
          e.stateT -= dt;
          if (e.stateT <= 0) { e.state = 'dash'; e.stateT = 0.5; }
        } else if (e.state === 'dash') {
          e.x += Math.cos(e.lockAng) * spd * 6 * dt; e.y += Math.sin(e.lockAng) * spd * 6 * dt;
          e.stateT -= dt;
          if (e.stateT <= 0) { e.state = null; e.atkCd = rand(2.2, 3.4); }
        }
        break;
      case 'explode':
        e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
        if (d < 46 && !e.state) { e.state = 'fuse'; e.stateT = 0.6; }
        if (e.state === 'fuse') {
          e.stateT -= dt;
          if (Math.random() < 0.3) SM.Particles.spawn(e.x, e.y - e.r, { speed: 30, ang: -Math.PI / 2, life: 0.4, size: 3, color: '#ffd24a', glow: true });
          if (e.stateT <= 0) {
            SM.Particles.burst(e.x, e.y, 24, { color: '#ff9a3a', speed: 240, life: 0.5, size: 4, glow: true });
            this.shake(6); SM.Audio.sfx('explode');
            if (dist(e.x, e.y, p.x, p.y) < (e.arch.radius || 60)) this.hurtPlayer(e.dmg, e);
            e.hp = 0; e._noDrop = true;
          }
        }
        break;
      case 'teleport':
        e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
        e.atkCd -= dt;
        if (e.atkCd <= 0) {
          e.atkCd = rand(2, 3.2);
          SM.Particles.burst(e.x, e.y, 10, { color: e.arch.c, speed: 120, life: 0.4, size: 3 });
          const a2 = rand(TAU), r2 = rand(140, 260);
          e.x = p.x + Math.cos(a2) * r2; e.y = p.y + Math.sin(a2) * r2;
          SM.Particles.burst(e.x, e.y, 10, { color: e.arch.c, speed: 120, life: 0.4, size: 3 });
        }
        break;
      case 'healer': {
        if (d < 200) { e.x -= Math.cos(ang) * spd * dt; e.y -= Math.sin(ang) * spd * dt; }
        else if (d > 320) { e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt; }
        e.atkCd -= dt;
        if (e.atkCd <= 0) {
          e.atkCd = 2.5;
          const near = this.hash.query(e.x, e.y, e.arch.healR, this._q);
          for (const o of near) if (o !== e && o.hp < o.maxHp) {
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.08);
            SM.Particles.spawn(o.x, o.y, { speed: 40, ang: -Math.PI / 2, life: 0.5, size: 3, color: '#5aff8a', glow: true });
          }
        }
        break;
      }
      case 'shielder': {
        e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
        const near = this.hash.query(e.x, e.y, e.arch.shieldR, this._q);
        for (const o of near) if (o !== e) o.statuses.shielded = { t: 0.3 };
        break;
      }
      case 'summoner':
      case 'necro': {
        if (d < 260) { e.x -= Math.cos(ang) * spd * dt; e.y -= Math.sin(ang) * spd * dt; }
        else if (d > 400) { e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt; }
        e.atkCd -= dt;
        if (e.atkCd <= 0 && run.enemies.length < 280) {
          e.atkCd = e.ai === 'necro' ? 5 : 4;
          for (let k = 0; k < 2; k++) {
            const m = this.spawnEnemy(e.ai === 'necro' ? 'walker' : pick(['runner', 'walker']), run._mults || {});
            if (m) { m.x = e.x + rand(-30, 30); m.y = e.y + rand(-30, 30); m.hp *= 0.5; m.maxHp = m.hp; }
          }
          SM.Particles.burst(e.x, e.y, 12, { color: e.arch.c, speed: 100, life: 0.5, size: 3, glow: true });
        }
        break;
      }
      case 'stealth':
        e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
        e.alpha = d < 130 ? lerp(e.alpha, 1, dt * 4) : lerp(e.alpha, 0.12, dt * 2);
        break;
      case 'orbit':
        e.orbAng += dt * 1.4;
        e.orbR = Math.max(90, e.orbR - dt * 14);
        const tx = p.x + Math.cos(e.orbAng) * e.orbR, ty = p.y + Math.sin(e.orbAng) * e.orbR;
        e.x = lerp(e.x, tx, dt * 2.5); e.y = lerp(e.y, ty, dt * 2.5);
        break;
      case 'burrow':
        if (!e.state) {
          e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
          e.atkCd -= dt;
          if (e.atkCd <= 0) { e.state = 'under'; e.stateT = 1.4; e.alpha = 0; }
        } else if (e.state === 'under') {
          e.x += Math.cos(ang) * spd * 2.4 * dt; e.y += Math.sin(ang) * spd * 2.4 * dt;
          e.stateT -= dt;
          if (e.stateT <= 0) {
            e.state = null; e.alpha = 1; e.atkCd = rand(3, 4.5);
            SM.Particles.burst(e.x, e.y, 14, { color: e.arch.c, speed: 160, life: 0.5, size: 4 });
            if (dist(e.x, e.y, p.x, p.y) < 70) this.hurtPlayer(e.dmg, e);
          }
        }
        break;
      case 'swoop':
        e.x += Math.cos(ang) * spd * dt + Math.cos(e.t * 6) * 40 * dt;
        e.y += Math.sin(ang) * spd * dt + Math.sin(e.t * 6) * 40 * dt;
        break;
      case 'flee': {
        const fa = angTo(p.x, p.y, e.x, e.y);
        e.x += Math.cos(fa) * spd * dt + Math.cos(e.t * 3) * 30 * dt;
        e.y += Math.sin(fa) * spd * dt + Math.sin(e.t * 3) * 30 * dt;
        break;
      }
      default:
        e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
    }
  },
  applyStatuses(e, dt) {
    const st = e.statuses;
    if (st.burn) {
      st.burn.t -= dt;
      st.burn.acc = (st.burn.acc || 0) + dt;
      if (st.burn.acc > 0.4) {
        st.burn.acc = 0;
        this.damageEnemy(e, st.burn.dps * 0.4, { noFx: true, element: 'fire' });
        if (Math.random() < 0.5) SM.Particles.spawn(e.x, e.y, { speed: 40, ang: -Math.PI / 2, spread: 1, life: 0.4, size: 3, color: '#ff9a3a', glow: true });
      }
      if (st.burn.t <= 0) delete st.burn;
    }
    if (st.poison) {
      st.poison.t -= dt;
      st.poison.acc = (st.poison.acc || 0) + dt;
      if (st.poison.acc > 0.5) {
        st.poison.acc = 0;
        this.damageEnemy(e, st.poison.dps * 0.5, { noFx: true, element: 'poison' });
        if (Math.random() < 0.4) SM.Particles.spawn(e.x, e.y, { speed: 20, ang: -Math.PI / 2, life: 0.6, size: 3, color: '#8aff5a' });
      }
      if (st.poison.t <= 0) delete st.poison;
    }
    if (st.freeze) {
      st.freeze.t -= dt;
      if (st.freeze.t <= 0) delete st.freeze;
    }
    if (st.shock) {
      st.shock.t -= dt;
      if (st.shock.t <= 0) delete st.shock;
    }
    if (st.slow) {
      st.slow.t -= dt;
      if (st.slow.t <= 0) delete st.slow;
    }
    if (st.shielded) {
      st.shielded.t -= dt;
      if (st.shielded.t <= 0) delete st.shielded;
    }
  },
  applyStatus(e, kind, dur, dps) {
    if (e.boss && kind === 'freeze') dur = Math.min(dur, 0.5);
    const cur = e.statuses[kind];
    if (cur) { cur.t = Math.max(cur.t, dur); if (dps) cur.dps = Math.max(cur.dps || 0, dps); }
    else e.statuses[kind] = { t: dur, dps: dps || 0, acc: 0 };
  },
  killEnemy(idx) {
    const run = this.run, s = run.stats;
    const e = run.enemies[idx];
    run.enemies.splice(idx, 1);
    if (e._noDrop) return;
    run.kills++;
    if (!SM.Save.data.stats.firstBlood) SM.Save.data.stats.firstBlood = 1;
    if (e._wk) { run._wkills = run._wkills || {}; run._wkills[e._wk] = (run._wkills[e._wk] || 0) + 1; }
    if (e.id === 'goblin') run.goblins++;
    // death fx
    const col = e.elite ? '#e0b0ff' : e.arch.c;
    SM.Particles.burst(e.x, e.y, e.elite ? 26 : 9, { color: col, speed: e.elite ? 260 : 150, life: 0.5, size: e.elite ? 4.5 : 3, glow: e.elite });
    SM.Particles.ring(e.x, e.y, e.elite ? 16 : 8, col, e.elite ? 300 : 160, 0.35, 2.5);
    if (e.arch.split && !e.arch.small) {
      for (let k = 0; k < e.arch.split; k++) {
        const m = this.spawnEnemy('slime', run._mults || {});
        if (m) { m.x = e.x + rand(-18, 18); m.y = e.y + rand(-18, 18); m.hp = e.maxHp * 0.3; m.maxHp = m.hp; m.r = 9; }
      }
    }
    // drops
    const xpMult = (run.eventFx.xpMult || 1) * s.xpGain;
    const goldMult = (run.eventFx.goldMult || 1) * s.goldGain;
    if (e.xp > 0) this.dropPickup('xp', e.x, e.y, { value: e.xp * xpMult });
    const g = e.gold * goldMult;
    if (g > 0) {
      const n = e.elite ? 6 : Math.min(4, Math.max(1, Math.round(g / 5)));
      for (let k = 0; k < n; k++) this.dropPickup('coin', e.x + rand(-14, 14), e.y + rand(-14, 14), { value: g / n });
    }
    if (Math.random() < 0.012 + (s.luck || 0) * 0.01) this.dropPickup('heart', e.x, e.y, { value: Math.max(10, run.player.maxHp * 0.1) });
    if (Math.random() < 0.004) this.dropPickup('magnet', e.x, e.y, {});
    if (e.elite) {
      run.eliteKills++;
      const tier = clamp(Math.floor(run.time / 180) + (Math.random() < (s.chestLuck || 0) * 0.5 ? 1 : 0), 0, SM.CHESTS.length - 1);
      this.dropPickup('chest', e.x, e.y, { tier });
      this.shake(4);
    }
    // phoenix feather heal handled via weapon flag
    SM.Audio.sfx('kill');
  },
  dropPickup(type, x, y, o = {}) {
    const run = this.run;
    const pk = {
      type, x, y, vx: rand(-60, 60), vy: rand(-60, 60),
      value: o.value || 0, tier: o.tier || 0, t: rand(10), life: type === 'heart' || type === 'magnet' ? 12 : 30
    };
    run.pickups.push(pk);
    if (run.pickups.length > 900) run.pickups.splice(0, run.pickups.length - 900);
  },

  /* ---------------- DAMAGE PIPELINE ---------------- */
  damageEnemy(e, rawDmg, o = {}) {
    const run = this.run, s = run.stats;
    if (!e || e.hp <= 0) return 0;
    if (e.statuses && e.statuses.shielded && !o.ignoreShield) rawDmg *= 0.45;
    let dmg = rawDmg * s.dmg;
    if (s.berserk && run.player.hp < run.player.maxHp * 0.5) dmg *= 1 + s.berserk;
    if (e.boss) dmg *= s.bossDmg || 1;
    else if (e.elite) dmg *= s.eliteDmg || 1;
    if (e.statuses && e.statuses.shock) dmg *= 1.3;
    if (e.arch && e.arch.armor) dmg *= (1 - e.arch.armor);
    let crit = false;
    if (Math.random() < (s.crit || 0)) { crit = true; dmg *= s.critDmg || 1.5; run.critHits++; }
    e.hp -= dmg;
    e.flash = 1;
    run.damageDone += dmg;
    const wid = (o.w && o.w.id) || o.id;
    if (!o.fromPet && wid) e._wk = wid;
    if (dmg > 10000 && !run._oneShot) { run._oneShot = 1; SM.Save.data.stats.oneShot = 1; }
    if (!o.noFx) {
      const col = crit ? '#ffd24a' : (o.element && o.element !== 'physical' ? this.elementColor(o.element) : '#ffffff');
      SM.Floaters.spawn(e.x, e.y - e.r - 4, fmt(dmg), { color: col, size: crit ? 18 : 12, bold: crit, force: crit && dmg > 200 });
      if (crit) {
        SM.Particles.burst(e.x, e.y, 5, { color: '#ffd24a', speed: 180, life: 0.3, size: 3, glow: true });
        SM.Audio.sfx('crit');
      } else if (Math.random() < 0.25) SM.Audio.sfx('hit', o.element);
      if (e.hp <= 0 && e.boss) {} // handled in boss death
    }
    if (s.lifeSteal && !o.fromPet) {
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + dmg * s.lifeSteal);
    }
    return dmg;
  },
  elementColor(el) {
    return { fire:'#ff6a3a', frost:'#7fd4ff', shock:'#ffe14a', poison:'#8aff5a', dark:'#9a5cff', arcane:'#b48cff', holy:'#ffe98a', physical:'#ffffff' }[el] || '#fff';
  },
  hitEffects(e, w, dmg) {
    // status application from weapon + player stats
    const s = this.run.stats;
    const el = w.element || 'physical';
    const ch = (base) => Math.min(1, (base || 0) + (s[{ fire:'burnCh', frost:'freezeCh', shock:'shockCh', poison:'poisonCh' }[el]] || 0));
    if (w.burn || s.burnCh) if (Math.random() < ch(w.burn)) this.applyStatus(e, 'burn', 3, dmg * 0.5);
    if (w.freeze || s.freezeCh) if (Math.random() < ch(w.freeze)) { this.applyStatus(e, 'freeze', 1.2); if (Math.random() < 0.2) SM.Audio.sfx('freeze'); }
    if (w.shock || s.shockCh) if (Math.random() < ch(w.shock)) { this.applyStatus(e, 'shock', 2); if (Math.random() < 0.2) SM.Audio.sfx('zap'); }
    if (w.poison || s.poisonCh) if (Math.random() < ch(w.poison)) this.applyStatus(e, 'poison', 4, dmg * 0.4);
    if (w.slow) if (Math.random() < w.slow) this.applyStatus(e, 'slow', 2);
    if (w.steal) this.run.player.hp = Math.min(this.run.player.maxHp, this.run.player.hp + dmg * w.steal);
    if (w.heal) this.run.player.hp = Math.min(this.run.player.maxHp, this.run.player.hp + w.heal);
    // knockback
    const kb = (w.kb || 0.4) * (this.run.stats.knockback || 1);
    if (kb > 0 && !(e.arch && e.arch.noKb)) {
      const a = angTo(this.run.player.x, this.run.player.y, e.x, e.y);
      e.x += Math.cos(a) * kb * 14; e.y += Math.sin(a) * kb * 14;
    }
  },
  areaDamage(x, y, radius, dmg, o = {}) {
    const run = this.run;
    const near = this.hash.query(x, y, radius, this._q);
    for (const e of near) {
      if (dist2(x, y, e.x, e.y) < (radius + e.r) * (radius + e.r)) {
        const dealt = this.damageEnemy(e, dmg, o);
        this.hitEffects(e, o, dealt);
      }
    }
  },

  /* ---------------- WEAPONS ---------------- */
  weaponName(w) {
    const def = w.def;
    if (w.path) {
      const pd = w.path === 'a' ? def.pa : def.pb;
      return pd.n + ' ' + def.n;
    }
    if (def.evo) return def.evo[Math.min(def.evo.length - 1, w.level - 1)];
    const tiers = ['', 'Steel ', 'Enchanted ', 'Runic ', 'Dragon ', 'Celestial ', 'Galactic ', 'Infinite '];
    return tiers[Math.min(7, w.level - 1)] + def.n;
  },
  weaponDmg(w) {
    let d = w.def.dmg * (1 + (w.level - 1) * 0.21);
    if (w.path) d *= 1.9;
    return d;
  },
  weaponCd(w) {
    const s = this.run.stats;
    return Math.max(0.05, w.def.cd * (1 - Math.min(0.55, s.cdr || 0)) / (s.atkSpd || 1));
  },
  updateWeapons(dt) {
    const run = this.run, p = run.player;
    // rebuild spatial hash queries use enemies hash (built in updateEnemies)
    for (const w of run.weapons) {
      w.cd -= dt;
      if (w.cd > 0) continue;
      const def = w.def;
      const elem = w.path ? (w.path === 'a' ? def.pa.e : def.pb.e) : def.e;
      const col = w.path ? this.elementColor(elem) : def.c;
      const dmg = this.weaponDmg(w);
      const s = run.stats;
      const target = this.hash.nearest(p.x, p.y, 900);
      const aimA = target ? angTo(p.x, p.y, target.x, target.y) : p.dir;
      const cd = this.weaponCd(w);
      const wObj = { def, element: elem, color: col, burn: def.burn, freeze: def.freeze, shock: def.shock, poison: def.poison, slow: def.slow, steal: def.steal, heal: def.heal, kb: def.kb, level: w.level, id: def.id };
      const count = (def.count || 1) + (['aimed', 'spread', 'homing', 'launch', 'boomerang', 'rain', 'chain'].includes(def.t) ? (s.projCount || 0) + (w.level >= 4 ? 1 : 0) + (w.level >= 7 ? 1 : 0) : 0);
      const area = s.area || 1;
      w.cd = cd;
      p.atkFlash = 0.1;
      switch (def.t) {
        case 'aimed': {
          if (!target) { w.cd = 0.2; break; }
          for (let i = 0; i < count; i++) {
            const a = aimA + rand(-(def.jitter || 0.05), def.jitter || 0.05) + (count > 1 ? (i - (count - 1) / 2) * 0.09 : 0);
            run.projectiles.push(this.mkProj(p.x, p.y, a, (def.speed || 420) * (s.projSpd || 1), dmg, { size: 5 * (def.size || 1) * (s.projSize || 1), color: col, element: elem, pierce: (def.pierce || 0) + (s.pierce || 0), rico: (s.ricochet || 0) + (def.rico || 0), w: wObj }));
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'spread': {
          const a0 = target ? aimA : p.dir;
          for (let i = 0; i < count; i++) {
            const a = a0 + (count > 1 ? (i / (count - 1) - 0.5) * (def.spread || 0.6) : 0);
            run.projectiles.push(this.mkProj(p.x, p.y, a, (def.speed || 430) * (s.projSpd || 1), dmg, { size: 5 * (s.projSize || 1), color: col, element: elem, pierce: (s.pierce || 0), rico: (s.ricochet || 0) + (def.rico || 0), w: wObj }));
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'homing': {
          for (let i = 0; i < count; i++) {
            const a = rand(TAU);
            const pr = this.mkProj(p.x, p.y, a, (def.speed || 320) * (s.projSpd || 1), dmg, { size: 5 * (s.projSize || 1), color: col, element: elem, homing: true, life: 2.4, w: wObj });
            if (def.chaos) pr.chaos = true;
            run.projectiles.push(pr);
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'orbit': {
          // handled in draw/update loop via weapon state
          w._orbit = w._orbit || { ang: rand(TAU) };
          w._orbit.count = (def.count || 1) + (w.level >= 3 ? 1 : 0) + (w.level >= 6 ? 1 : 0) + Math.floor((s.projCount || 0) / 2);
          w._orbit.radius = (def.radius || 80) * area;
          w._orbit.size = 11 * (def.size || 1) * (s.projSize || 1);
          w._orbit.dmg = dmg;
          w._orbit.rot = def.rot || 2.4;
          w._orbit.element = elem; w._orbit.color = col; w._orbit.kb = def.kb || 0.5;
          w._orbit.w = wObj;
          w.cd = 0.1;
          break;
        }
        case 'aura': {
          const r = (def.radius || 110) * area;
          SM.Particles.ring(p.x, p.y, Math.floor(20 * SM.Particles.quality) + 8, col, r * 2.2, 0.4, 3);
          if (def.chain) {
            // storm: chain zaps
            let cur = this.hash.nearest(p.x, p.y, r);
            const hitList = [];
            for (let i = 0; i < def.chain + Math.floor(w.level / 2) && cur; i++) {
              hitList.push(cur);
              const dealt = this.damageEnemy(cur, dmg, {});
              this.hitEffects(cur, wObj, dealt);
              SM.Particles.spawn(cur.x, cur.y, { speed: 60, life: 0.25, size: 4, color: col, glow: true });
              let next = null, bd = 220 * 220;
              const near = this.hash.query(cur.x, cur.y, 220, this._q);
              for (const n of near) if (!hitList.includes(n) && dist2(cur.x, cur.y, n.x, n.y) < bd) { bd = dist2(cur.x, cur.y, n.x, n.y); next = n; }
              cur = next;
            }
          } else {
            this.areaDamage(p.x, p.y, r, dmg, wObj);
          }
          this.shake(1.5);
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'slash': {
          const r = (def.range || 80) * area;
          const arc = def.arc || 1.5;
          const a0 = target ? aimA : p.dir;
          w._slashFx = { a: a0, r, arc, t: 0.24, maxT: 0.24, color: col, weapon: def.id };
          // Layered sword feedback: sparks, dust, a tiny camera punch, and a readable hit-stop-like flash.
          for (let k = 0; k < 8 * SM.Particles.quality; k++) SM.Particles.spawn(p.x + Math.cos(a0) * r * rand(.45, .95), p.y + Math.sin(a0) * r * rand(.45, .95), { speed: rand(50, 170), ang: a0 + rand(-arc / 2, arc / 2), life: rand(.12, .28), size: rand(2, 4), color: col, drag: 5, glow: true });
          this.shake(2.5); this.zoomPulse(1.025);
          const near = this.hash.query(p.x, p.y, r + 30, this._q);
          for (const e of near) {
            const d2 = dist2(p.x, p.y, e.x, e.y);
            if (d2 > (r + e.r) * (r + e.r)) continue;
            let da = Math.abs(((angTo(p.x, p.y, e.x, e.y) - a0 + Math.PI * 3) % TAU) - Math.PI);
            if (da < arc / 2) {
              const dealt = this.damageEnemy(e, dmg, {});
              this.hitEffects(e, Object.assign({}, wObj, { kb: (wObj.kb || 0.6) * 1.6 }), dealt);
            }
          }
          if (def.wave) {
            run.projectiles.push(this.mkProj(p.x + Math.cos(a0) * 30, p.y + Math.sin(a0) * 30, a0, 380 * (s.projSpd || 1), dmg * 0.8, { size: 9 * (s.projSize || 1), color: col, element: elem, pierce: 99, life: 0.5, wave: true, w: wObj }));
          }
          SM.Audio.sfx('slash', elem);
          break;
        }
        case 'cone': {
          const r = (def.range || 110) * area;
          const arc = def.arc || 0.9;
          const a0 = target ? aimA : p.dir;
          for (let i = 0; i < 3 * SM.Particles.quality + 1; i++) {
            SM.Particles.spawn(p.x, p.y, { ang: a0, spread: arc, speed: r * rand(2.5, 4), life: rand(0.18, 0.32), size: rand(3, 6), color: col, drag: 3, glow: true });
          }
          const near = this.hash.query(p.x, p.y, r + 20, this._q);
          for (const e of near) {
            const d2 = dist2(p.x, p.y, e.x, e.y);
            if (d2 > (r + e.r) * (r + e.r)) continue;
            let da = Math.abs(((angTo(p.x, p.y, e.x, e.y) - a0 + Math.PI * 3) % TAU) - Math.PI);
            if (da < arc / 2 + 0.15) {
              const dealt = this.damageEnemy(e, dmg, {});
              this.hitEffects(e, wObj, dealt);
            }
          }
          w.cd = cd; // fast ticks
          if (Math.random() < 0.3) SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'chain': {
          let cur = target;
          const hitList = [];
          let prevX = p.x, prevY = p.y;
          for (let i = 0; i < count + Math.floor(w.level / 3); i++) {
            if (!cur) break;
            hitList.push(cur);
            SM.Particles.spawn((prevX + cur.x) / 2, (prevY + cur.y) / 2, { speed: 30, life: 0.2, size: 3, color: col, glow: true });
            const dealt = this.damageEnemy(cur, dmg * (i === 0 ? 1 : 0.85), {});
            this.hitEffects(cur, wObj, dealt);
            this.drawLightning(prevX, prevY, cur.x, cur.y, col);
            prevX = cur.x; prevY = cur.y;
            let next = null, bd = (def.range || 280) * (def.range || 280);
            const near = this.hash.query(cur.x, cur.y, def.range || 280, this._q);
            for (const n of near) if (!hitList.includes(n)) {
              const dd = dist2(cur.x, cur.y, n.x, n.y);
              if (dd < bd) { bd = dd; next = n; }
            }
            cur = next;
          }
          if (hitList.length) SM.Audio.sfx('zap');
          else w.cd = 0.25;
          break;
        }
        case 'beam': {
          const a0 = target ? aimA : p.dir;
          run.beams.push({ x: p.x, y: p.y, ang: a0, len: (def.len || 400) * area, dur: def.dur || 0.8, t: 0, dmg: dmg * 0.4, color: col, width: 14 * (s.projSize || 1), w: wObj, track: !!target });
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'launch': {
          if (!target) { w.cd = 0.3; break; }
          for (let i = 0; i < count; i++) {
            const a = aimA + (count > 1 ? (i - (count - 1) / 2) * 0.2 : 0);
            const pr = this.mkProj(p.x, p.y, a, (def.speed || 340) * (s.projSpd || 1), dmg, { size: 8 * (s.projSize || 1), color: col, element: elem, explode: (def.radius || 70) * area * (1 + (s.explodeR || 0)), pull: def.pull, pool: def.pool, w: wObj, life: 2 });
            run.projectiles.push(pr);
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'boomerang': {
          for (let i = 0; i < count; i++) {
            const a = aimA + (count > 1 ? (i - (count - 1) / 2) * 0.3 : 0);
            const pr = this.mkProj(p.x, p.y, a, (def.speed || 360) * (s.projSpd || 1), dmg, { size: 9 * (s.projSize || 1), color: col, element: elem, boomerang: true, pierce: 99, life: 1.8, w: wObj });
            pr.spin = 0;
            run.projectiles.push(pr);
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'rain': {
          for (let i = 0; i < count; i++) {
            let tx, ty;
            const t2 = this.hash.nearest(p.x + rand(-400, 400), p.y + rand(-400, 400), 500) || pick(run.enemies);
            if (t2) { tx = t2.x + rand(-40, 40); ty = t2.y + rand(-40, 40); }
            else { tx = p.x + rand(-380, 380); ty = p.y + rand(-380, 380); }
            run.aoes.push({ x: tx, y: ty, r: (def.radius || 50) * area, delay: 0.55 + i * 0.12, t: 0, dmg, element: elem, color: col, w: wObj, type: 'meteor' });
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'slam': {
          let tx = p.x, ty = p.y;
          if (target) { tx = target.x; ty = target.y; }
          const r = (def.radius || 90) * area;
          run.aoes.push({ x: tx, y: ty, r, delay: 0.3, t: 0, dmg, element: elem, color: col, w: Object.assign({}, wObj, { kb: def.kb || 2 }), type: 'slam', pull: def.pull });
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'singularity': {
          const t2 = target || { x: p.x + Math.cos(p.dir) * 200, y: p.y + Math.sin(p.dir) * 200 };
          run.singularities.push({ x: t2.x, y: t2.y, r: (def.radius || 120) * area, dur: def.dur || 2.2, t: 0, dmg, pull: def.pull || 160, color: col, w: wObj });
          SM.Audio.sfx('shoot', elem);
          break;
        }
        case 'minion': {
          for (let i = 0; i < (def.count || 2); i++) {
            run.minions.push({
              x: p.x + rand(-30, 30), y: p.y + rand(-30, 30),
              hp: 30, t: (def.dur || 8), r: 10, spd: 240 * (s.petSpd || 1),
              dmg: dmg * (s.minionDmg || 1), color: col, element: elem,
              shoot: def.shoot, cd: 0, w: wObj
            });
          }
          SM.Audio.sfx('shoot', elem);
          break;
        }
      }
    }
    // orbital weapons continuous
    for (const w of run.weapons) {
      if (w.def.t !== 'orbit' || !w._orbit) continue;
      const o = w._orbit;
      o.ang += dt * o.rot;
      for (let i = 0; i < o.count; i++) {
        const a = o.ang + (i / o.count) * TAU;
        const ox = p.x + Math.cos(a) * o.radius, oy = p.y + Math.sin(a) * o.radius;
        const near = this.hash.query(ox, oy, o.size + 24, this._q);
        for (const e of near) {
          if (dist2(ox, oy, e.x, e.y) < (o.size + e.r) * (o.size + e.r)) {
            if (!e._orbCd || e._orbCd <= 0) {
              e._orbCd = 0.22;
              const dealt = this.damageEnemy(e, o.dmg * 0.5, {});
              this.hitEffects(e, Object.assign({}, o.w, { kb: o.kb }), dealt);
            }
          }
        }
      }
    }
    // decay enemy orb cd
    for (const e of run.enemies) if (e._orbCd > 0) e._orbCd -= dt;
  },
  mkProj(x, y, ang, speed, dmg, o = {}) {
    return {
      x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      dmg, r: o.size || 5, color: o.color || '#fff', element: o.element || 'physical',
      pierce: o.pierce || 0, rico: o.rico || 0, homing: o.homing, explode: o.explode || 0,
      boomerang: o.boomerang, wave: o.wave, pull: o.pull, pool: o.pool, chaos: o.chaos,
      life: o.life || 2.2, t: 0, hit: [], w: o.w || null, friendly: true, fromPet: o.fromPet,
      spin: 0, ox: x, oy: y, returning: false
    };
  },
  drawLightning(x1, y1, x2, y2, col) {
    const run = this.run;
    run._lightning = run._lightning || [];
    run._lightning.push({ x1, y1, x2, y2, col, t: 0.15 });
  },

  /* ---------------- PROJECTILES ---------------- */
  updateProjectiles(dt) {
    const run = this.run, p = run.player;
    // player projectiles
    for (let i = run.projectiles.length - 1; i >= 0; i--) {
      const pr = run.projectiles[i];
      pr.t += dt; pr.life -= dt; pr.spin += dt * 14;
      if (pr.homing) {
        const tgt = this.hash.nearest(pr.x, pr.y, 420);
        if (tgt) {
          const want = angTo(pr.x, pr.y, tgt.x, tgt.y);
          const cur = Math.atan2(pr.vy, pr.vx);
          let da = ((want - cur + Math.PI * 3) % TAU) - Math.PI;
          const na = cur + clamp(da, -6 * dt, 6 * dt);
          const sp = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
        }
      }
      if (pr.boomerang && !pr.returning && dist2(pr.ox, pr.oy, pr.x, pr.y) > 300 * 300) pr.returning = true;
      if (pr.boomerang && pr.returning) {
        const a = angTo(pr.x, pr.y, p.x, p.y);
        const sp = Math.hypot(pr.vx, pr.vy);
        pr.vx = lerp(pr.vx, Math.cos(a) * sp, dt * 6);
        pr.vy = lerp(pr.vy, Math.sin(a) * sp, dt * 6);
        if (dist2(pr.x, pr.y, p.x, p.y) < 24 * 24) { run.projectiles.splice(i, 1); continue; }
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      // trail
      if (Math.random() < 0.5 * SM.Particles.quality) SM.Particles.spawn(pr.x, pr.y, { speed: 8, life: 0.2, size: pr.r * 0.5, color: pr.color, drag: 2, glow: true });
      // collide
      const near = this.hash.query(pr.x, pr.y, pr.r + 30, this._q);
      let exploded = false, dead = false;
      for (const e of near) {
        if (pr.hit.includes(e)) continue;
        if (dist2(pr.x, pr.y, e.x, e.y) < (pr.r + e.r) * (pr.r + e.r)) {
          pr.hit.push(e);
          let el = pr.element;
          if (pr.chaos) el = pick(['fire', 'frost', 'shock', 'poison', 'arcane']);
          const dealt = this.damageEnemy(e, pr.dmg, { element: el, fromPet: pr.fromPet });
          if (pr.w) this.hitEffects(e, Object.assign({}, pr.w, { element: el }), dealt);
          if (pr.explode) { this.explode(pr.x, pr.y, pr.explode, pr.dmg * 0.7, pr.w, el); exploded = true; }
          else {
            SM.Particles.burst(pr.x, pr.y, 3, { color: pr.color, speed: 100, life: 0.2, size: 2.5 });
          }
          if (pr.boomerang) continue; // boomerang hits repeatedly
          if (exploded) { dead = true; break; }
          if (pr.pierce > 0) { pr.pierce--; }
          else if (pr.rico > 0 && Math.random() < pr.rico) {
            // ricochet to nearby enemy
            let next = null, bd = 300 * 300;
            for (const n of near) if (!pr.hit.includes(n)) {
              const dd = dist2(pr.x, pr.y, n.x, n.y);
              if (dd < bd) { bd = dd; next = n; }
            }
            if (next) {
              const a = angTo(pr.x, pr.y, next.x, next.y);
              const sp = Math.hypot(pr.vx, pr.vy);
              pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp;
              pr.rico--;
              continue;
            }
            dead = true;
          } else { dead = true; }
          break;
        }
      }
      if (dead) { run.projectiles.splice(i, 1); continue; }
      if (pr.life <= 0) {
        if (pr.pool) this.makePool(pr.x, pr.y, 60, pr);
        run.projectiles.splice(i, 1);
      }
    }
    // enemy projectiles
    for (let i = run.eProjectiles.length - 1; i >= 0; i--) {
      const pr = run.eProjectiles[i];
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      if (dist2(pr.x, pr.y, p.x, p.y) < (pr.r + p.r) * (pr.r + p.r)) {
        this.hurtPlayer(pr.dmg);
        if (pr.freeze) this.applyStatus({ statuses: {} }, 'freeze', 0); // no-op
        run.eProjectiles.splice(i, 1); continue;
      }
      if (pr.life <= 0) run.eProjectiles.splice(i, 1);
    }
    // lightning fx decay
    if (run._lightning) {
      for (let i = run._lightning.length - 1; i >= 0; i--) {
        run._lightning[i].t -= dt;
        if (run._lightning[i].t <= 0) run._lightning.splice(i, 1);
      }
    }
  },
  explode(x, y, radius, dmg, w, element) {
    const run = this.run;
    this.areaDamage(x, y, radius, dmg, Object.assign({}, w || {}, { element: element || (w && w.element) || 'fire' }));
    const col = this.elementColor(element || (w && w.element) || 'fire');
    SM.Particles.burst(x, y, Math.floor(18 * SM.Particles.quality) + 6, { color: col, speed: radius * 3.2, life: 0.5, size: 5, glow: true, drag: 4 });
    SM.Particles.ring(x, y, 18, col, radius * 4, 0.35, 3.5);
    SM.Particles.burst(x, y, 6, { color: '#333', speed: 60, life: 0.8, size: 6, drag: 1.5 });
    this.shake(6); SM.Audio.sfx('explode');
    if (w && w.pool) this.makePool(x, y, radius * 0.8, { element: element || w.element, dmg: dmg * 0.3, w });
  },
  makePool(x, y, r, o) {
    this.run.pools.push({ x, y, r, dur: 3, t: 0, dps: o.dmg * 0.25, element: o.element || 'fire', w: o.w || { element: o.element } });
  },

  /* ---------------- AOES / BEAMS / SINGULARITIES / POOLS / MINIONS ---------------- */
  updateAoes(dt) {
    const run = this.run;
    for (let i = run.aoes.length - 1; i >= 0; i--) {
      const a = run.aoes[i];
      a.t += dt;
      if (a.t >= a.delay) {
        // detonate
        if (a.hurtsPlayer && dist(a.x, a.y, run.player.x, run.player.y) < a.r + run.player.r) {
          this.hurtPlayer(a.dmg * 0.8);
        }
        this.areaDamage(a.x, a.y, a.r, a.dmg, a.w || {});
        const col = a.color || this.elementColor(a.element);
        SM.Particles.burst(a.x, a.y, Math.floor(16 * SM.Particles.quality) + 6, { color: col, speed: a.r * 3, life: 0.5, size: 4, glow: true, drag: 3.5 });
        SM.Particles.ring(a.x, a.y, 14, col, a.r * 3.4, 0.4, 3);
        if (a.type === 'meteor') {
          SM.Particles.burst(a.x, a.y, 8, { color: '#555', speed: 50, life: 0.9, size: 5, drag: 1.5 });
          this.shake(3);
        } else this.shake(5);
        if (a.pull) {
          const near = this.hash.query(a.x, a.y, a.r * 2.5, this._q);
          for (const e of near) {
            const an = angTo(e.x, e.y, a.x, a.y);
            e.x += Math.cos(an) * 46; e.y += Math.sin(an) * 46;
          }
        }
        SM.Audio.sfx(a.type === 'meteor' ? 'explode' : 'hit');
        run.aoes.splice(i, 1);
      }
    }
  },
  updateBeams(dt) {
    const run = this.run;
    for (let i = run.beams.length - 1; i >= 0; i--) {
      const b = run.beams[i];
      b.t += dt;
      if (b.track) {
        const tgt = this.hash.nearest(run.player.x, run.player.y, 900);
        if (tgt) b.ang = angTo(run.player.x, run.player.y, tgt.x, tgt.y);
      }
      // damage enemies along beam
      const steps = 8;
      for (let k = 1; k <= steps; k++) {
        const px = b.x + Math.cos(b.ang) * b.len * (k / steps);
        const py = b.y + Math.sin(b.ang) * b.len * (k / steps);
        const near = this.hash.query(px, py, b.width + 26, this._q);
        for (const e of near) {
          if (dist2(px, py, e.x, e.y) < (b.width + e.r) * (b.width + e.r)) {
            if (!e._beamCd || e._beamCd <= 0) {
              e._beamCd = 0.15;
              const dealt = this.damageEnemy(e, b.dmg, { element: b.w ? b.w.element : 'shock' });
              if (b.w) this.hitEffects(e, b.w, dealt);
            }
          }
        }
      }
      if (b.t > b.dur) run.beams.splice(i, 1);
    }
    for (const e of run.enemies) if (e._beamCd > 0) e._beamCd -= dt;
  },
  updateSingularities(dt) {
    const run = this.run;
    for (let i = run.singularities.length - 1; i >= 0; i--) {
      const sg = run.singularities[i];
      sg.t += dt;
      const near = this.hash.query(sg.x, sg.y, sg.r * 2.4, this._q);
      for (const e of near) {
        const d = dist(sg.x, sg.y, e.x, e.y);
        if (d < sg.r * 2.2 && !(e.arch && e.arch.noKb)) {
          const a = angTo(e.x, e.y, sg.x, sg.y);
          const f = sg.pull * dt * (d < sg.r ? 2 : 1);
          e.x += Math.cos(a) * f; e.y += Math.sin(a) * f;
        }
        if (d < sg.r && (!e._sgCd || e._sgCd <= 0)) {
          e._sgCd = 0.3;
          const dealt = this.damageEnemy(e, sg.dmg, { element: sg.w ? sg.w.element : 'dark' });
          if (sg.w) this.hitEffects(e, sg.w, dealt);
        }
      }
      for (const e of run.enemies) if (e._sgCd > 0) e._sgCd -= dt;
      if (Math.random() < 0.6) SM.Particles.spawn(sg.x + rand(-sg.r, sg.r), sg.y + rand(-sg.r, sg.r), { speed: 60, ang: angTo(sg.x, sg.y, sg.x, sg.y), life: 0.4, size: 3, color: sg.color, drag: 0.5, glow: true });
      if (sg.t > sg.dur) run.singularities.splice(i, 1);
    }
  },
  updatePools(dt) {
    const run = this.run;
    for (let i = run.pools.length - 1; i >= 0; i--) {
      const pl = run.pools[i];
      pl.t += dt;
      const near = this.hash.query(pl.x, pl.y, pl.r, this._q);
      for (const e of near) {
        if (dist2(pl.x, pl.y, e.x, e.y) < pl.r * pl.r && (!e._poolCd || e._poolCd <= 0)) {
          e._poolCd = 0.4;
          this.damageEnemy(e, pl.dps, { element: pl.element, noFx: true });
          if (pl.element === 'fire') this.applyStatus(e, 'burn', 2, pl.dps);
          if (pl.element === 'frost') this.applyStatus(e, 'freeze', 0.8);
        }
      }
      for (const e of run.enemies) if (e._poolCd > 0) e._poolCd -= dt;
      if (Math.random() < 0.3) SM.Particles.spawn(pl.x + rand(-pl.r, pl.r) * 0.7, pl.y + rand(-pl.r, pl.r) * 0.7, { speed: 30, ang: -Math.PI / 2, life: 0.6, size: 3, color: this.elementColor(pl.element), glow: true });
      if (pl.t > pl.dur) run.pools.splice(i, 1);
    }
  },
  updateMinions(dt) {
    const run = this.run;
    for (let i = run.minions.length - 1; i >= 0; i--) {
      const m = run.minions[i];
      m.t -= dt; m.cd -= dt;
      const tgt = this.hash.nearest(m.x, m.y, 600);
      if (tgt) {
        const a = angTo(m.x, m.y, tgt.x, tgt.y);
        const d = dist(m.x, m.y, tgt.x, tgt.y);
        if (m.shoot && d < 400) {
          if (m.cd <= 0) {
            m.cd = 1.1;
            run.projectiles.push(this.mkProj(m.x, m.y, a, 400, m.dmg, { size: 4, color: m.color, element: m.element, life: 1.4, w: m.w, fromPet: true }));
          }
          if (d > 180) { m.x += Math.cos(a) * m.spd * 0.6 * dt; m.y += Math.sin(a) * m.spd * 0.6 * dt; }
        } else {
          m.x += Math.cos(a) * m.spd * dt; m.y += Math.sin(a) * m.spd * dt;
          if (d < m.r + tgt.r + 4 && m.cd <= 0) {
            m.cd = 0.5;
            const dealt = this.damageEnemy(tgt, m.dmg, { element: m.element, fromPet: true });
            if (m.w) this.hitEffects(tgt, m.w, dealt);
          }
        }
      } else {
        // follow player
        const a = angTo(m.x, m.y, run.player.x, run.player.y);
        if (dist(m.x, m.y, run.player.x, run.player.y) > 120) { m.x += Math.cos(a) * m.spd * dt; m.y += Math.sin(a) * m.spd * dt; }
      }
      if (m.t <= 0) {
        SM.Particles.burst(m.x, m.y, 8, { color: m.color, speed: 100, life: 0.4, size: 3 });
        run.minions.splice(i, 1);
      }
    }
  },

  /* ---------------- PICKUPS ---------------- */
  updatePickups(dt) {
    const run = this.run, p = run.player, s = run.stats;
    const magnet = s.magnet || 70;
    for (let i = run.pickups.length - 1; i >= 0; i--) {
      const pk = run.pickups[i];
      pk.t += dt; pk.life -= dt;
      pk.vx *= (1 - 4 * dt); pk.vy *= (1 - 4 * dt);
      pk.x += pk.vx * dt; pk.y += pk.vy * dt;
      const d2 = dist2(pk.x, pk.y, p.x, p.y);
      const mr = pk.type === 'chest' || pk.type === 'magnet' ? 40 : magnet;
      if (pk.type === 'magnet') {
        // magnet pulls everything
        if (d2 < 300 * 300) {
          for (const o of run.pickups) {
            const a = angTo(o.x, o.y, p.x, p.y);
            o.vx += Math.cos(a) * 600 * dt; o.vy += Math.sin(a) * 600 * dt;
          }
        }
      }
      if (d2 < mr * mr && pk.type !== 'chest') {
        const a = angTo(pk.x, pk.y, p.x, p.y);
        const pull = 900;
        pk.vx += Math.cos(a) * pull * dt; pk.vy += Math.sin(a) * pull * dt;
      }
      if (d2 < (p.r + 12) * (p.r + 12)) {
        this.collect(pk);
        run.pickups.splice(i, 1); continue;
      }
      if (pk.life <= 0) run.pickups.splice(i, 1);
    }
  },
  collect(pk) {
    const run = this.run, s = run.stats;
    switch (pk.type) {
      case 'xp': {
        run.xp += pk.value;
        run.xpTotal = (run.xpTotal || 0) + pk.value;
        SM.Audio.sfx('pickup');
        SM.Particles.spawn(run.player.x, run.player.y, { speed: 60, ang: -Math.PI / 2, life: 0.3, size: 3, color: '#5ad0ff', glow: true });
        while (run.xp >= run.xpNext) {
          run.xp -= run.xpNext;
          run.level++;
          run.xpNext = this.xpFor(run.level);
          run.pendingLevels++;
        }
        if (run.pendingLevels > 0 && this.state === 'playing' && !this.overlay) this.openLevelUp();
        break;
      }
      case 'coin': {
        const v = pk.value;
        run.gold += v;
        SM.Audio.sfx('coin');
        break;
      }
      case 'heart':
        run.player.hp = Math.min(run.player.maxHp, run.player.hp + pk.value);
        SM.Audio.sfx('heal');
        SM.Floaters.spawn(run.player.x, run.player.y - 20, '+' + fmt(pk.value), { color: '#5aff8a', size: 14, force: true });
        break;
      case 'magnet':
        SM.Audio.sfx('levelup');
        break;
      case 'chest':
        this.openChest(pk.tier);
        break;
    }
  },
  openChest(tierIdx) {
    const run = this.run;
    run.chests++;
    const s = run.stats;
    tierIdx = clamp(tierIdx + (Math.random() < (s.chestLuck || 0) * 0.4 ? 1 : 0), 0, SM.CHESTS.length - 1);
    const c = SM.CHESTS[tierIdx];
    const gold = Math.round(rand(c.gold[0], c.gold[1]) * (s.goldGain || 1));
    const gems = randInt(c.gem[0], c.gem[1]);
    run.gold += gold; run.gems += gems;
    SM.Audio.sfx('chest');
    this.flash(c.c, 0.35);
    if (tierIdx >= 4) this.slowmo(0.4, 500);
    SM.Particles.burst(run.player.x, run.player.y, 30, { color: c.c, speed: 260, life: 0.8, size: 4, glow: true });
    SM.Particles.ring(run.player.x, run.player.y, 20, c.c, 300, 0.5, 3);
    SM.Floaters.spawn(run.player.x, run.player.y - 30, `${c.i} +${fmt(gold)}💰`, { color: c.c, size: 16, bold: true, force: true });
    if (gems > 0) SM.Floaters.spawn(run.player.x, run.player.y - 52, `+${gems}💎`, { color: '#5ad0ff', size: 14, force: true });
    if (SM.UI) SM.UI.chestFx(c);
    if (c.upg && Math.random() < c.upg) {
      run.pendingLevels++;
      if (this.state === 'playing' && !this.overlay) this.openLevelUp(true);
    }
  },

  /* ---------------- LEVEL UP / UPGRADES ---------------- */
  rollRarity() {
    const run = this.run, s = run.stats;
    const luck = (s.luck || 0) + (s.rareCh || 0);
    let w = [40, 26, 16 + (s.rareCh || 0) * 40, 9, 4.5, 2 + (s.mythicCh || 0) * 60, 1, 0.35, 0.08];
    w = w.map((v, i) => v * (1 + luck * i * 0.16));
    let total = w.reduce((a, b) => a + b, 0);
    let r = this.run.rng() * total;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return SM.RARITY_ORDER[i]; }
    return 'common';
  },
  genUpgrades(n, boost) {
    const run = this.run, s = run.stats;
    const out = [];
    const usedKinds = new Set();
    let attempts = 0;
    while (out.length < n && attempts < 80) {
      attempts++;
      const rarity = boost ? SM.RARITY_ORDER[Math.min(SM.RARITY_ORDER.length - 1, SM.RARITY_ORDER.indexOf(this.rollRarity()) + 2)] : this.rollRarity();
      const up = this.makeUpgrade(rarity);
      if (!up) continue;
      const key = up.kind + ':' + (up.id || '');
      if (usedKinds.has(key)) continue;
      usedKinds.add(key);
      out.push(up);
    }
    // ensure at least something
    while (out.length < n) out.push({ kind: 'stat', id: 'dmg', rarity: 'common', n: '+Damage', i: '⚔️', desc: '+10% damage' });
    return out;
  },
  makeUpgrade(rarity) {
    const run = this.run, s = run.stats, rng = run.rng;
    const rarIdx = SM.RARITY_ORDER.indexOf(rarity);
    const roll = rng();
    // weapon evolution path (highest priority if available)
    const maxed = run.weapons.filter(w => w.level >= 8 && !w.path);
    if (maxed.length && roll < 0.9) {
      const w = pick(maxed);
      const path = rng() < 0.5 ? 'a' : 'b';
      const pd = path === 'a' ? w.def.pa : w.def.pb;
      return { kind: 'weapon_path', weapon: w, path, rarity: 'legendary', n: pd.n + ' ' + w.def.n, i: w.def.i, desc: `Evolve! ${pd.n} path — +90% damage, inflicts ${pd.e} effects.`, element: pd.e };
    }
    if (roll < 0.34) {
      // weapon level up
      const up = run.weapons.filter(w => w.level < 8);
      if (up.length) {
        const w = pick(up);
        const levels = 1 + (rarIdx >= 4 ? 1 : 0) + (rarIdx >= 6 ? 1 : 0);
        return { kind: 'weapon_lvl', weapon: w, levels, rarity, n: this.weaponName(w), i: w.def.i, desc: `${w.def.n} → Lv ${Math.min(8, w.level + levels)} (${w.def.desc})`, element: w.def.e };
      }
    }
    if (roll < 0.52) {
      // new weapon
      if (run.weapons.length < MAX_WEAPONS) {
        const owned = new Set(run.weapons.map(w => w.def.id));
        const pool = SM.WEAPONS.filter(w => !owned.has(w.id));
        if (pool.length) {
          const def = pick(pool);
          const startLvl = Math.min(5, 1 + Math.floor(rarIdx / 2));
          return { kind: 'weapon_new', id: def.id, rarity, n: def.n, i: def.i, desc: `New weapon! ${def.desc}`, startLvl, element: def.e };
        }
      }
    }
    if (roll < 0.74) {
      // passive
      const ownedKeys = Object.keys(run.passives);
      const upgradable = ownedKeys.filter(id => run.passives[id] < SM.PASSIVE_MAP[id].max);
      if (upgradable.length && (rng() < 0.6 || ownedKeys.length >= MAX_PASSIVES)) {
        const id = pick(upgradable);
        const p = SM.PASSIVE_MAP[id];
        return { kind: 'passive', id, rarity, n: p.n, i: p.i, desc: `Lv ${run.passives[id] + 1} — ${p.desc}`, levels: 1 + (rarIdx >= 5 ? 1 : 0) };
      }
      const fresh = SM.PASSIVES.filter(p => !ownedKeys.includes(p.id));
      if (fresh.length && ownedKeys.length < MAX_PASSIVES) {
        const p = pick(fresh);
        return { kind: 'passive', id: p.id, rarity, n: p.n, i: p.i, desc: p.desc, levels: rarIdx >= 5 ? 2 : 1, isNew: true };
      }
    }
    // stat upgrade
    const avail = SM.STATS.filter(d => (run.statUps[d.k] || 0) < d.max);
    if (avail.length) {
      const d = pick(avail);
      const ranks = Math.min(d.max - (run.statUps[d.k] || 0), Math.max(1, Math.ceil(rarIdx / 2)));
      const mult = RAR_MULT[rarity];
      const amt = d.add;
      const valTxt = d.f === 'pct' ? `+${Math.round(amt * mult * ranks * 100)}%` : d.f === 'mult' ? `+${Math.round(amt * mult * ranks * 100)}%` : `+${fmt(amt * mult * ranks)}`;
      return { kind: 'stat', id: d.k, rarity, n: d.n, i: d.i, desc: `${valTxt} ${d.n.toLowerCase()}${ranks > 1 ? ` (x${ranks})` : ''}${mult > 1 ? ` ✨${mult}x` : ''}`, ranks, mult };
    }
    return null;
  },
  openLevelUp(boosted) {
    const run = this.run;
    run.pendingLevels = Math.max(0, run.pendingLevels - 1);
    run.rerollsLeft = run.rerolls;
    const n = run.choices;
    const choices = this.genUpgrades(n, boosted);
    // maybe add a curse offer
    if (run.level >= 6 && run.curses.length < 3 && run.rng() < 0.18) {
      const avail = SM.CURSES.filter(c => !run.curses.includes(c));
      if (avail.length) {
        const c = pick(avail);
        choices.push({ kind: 'curse', curse: c, rarity: 'mythic', n: c.n, i: c.i, desc: '⚠️ ' + c.desc, isCurse: true });
      }
    }
    this.state = 'levelup';
    this._boosted = boosted;
    if (SM.UI) SM.UI.showLevelUp(choices, run, !!boosted);
    SM.Audio.sfx('levelup');
    this.flash('#ffffff', 0.25);
    this.zoomPulse(1.05);
  },
  reroll() {
    const run = this.run;
    if ((run.rerollsLeft === undefined ? run.rerolls : run.rerollsLeft) <= 0) return false;
    run.rerollsLeft = (run.rerollsLeft === undefined ? run.rerolls : run.rerollsLeft) - 1;
    const choices = this.genUpgrades(run.choices, this._boosted);
    if (SM.UI) SM.UI.showLevelUp(choices, run, !!this._boosted);
    SM.Audio.sfx('click');
    return true;
  },
  chooseUpgrade(up) {
    const run = this.run, s = run.stats;
    run.runUpgCount[up.n] = (run.runUpgCount[up.n] || 0) + 1;
    switch (up.kind) {
      case 'weapon_new': {
        const def = SM.WEAPON_MAP[up.id];
        run.weapons.push({ def, level: up.startLvl || 1, cd: 0, path: null });
        this.flash('#ffffff', 0.4);
        SM.Audio.sfx('chest');
        break;
      }
      case 'weapon_lvl':
        up.weapon.level = Math.min(8, up.weapon.level + (up.levels || 1));
        SM.Audio.sfx('buy');
        break;
      case 'weapon_path': {
        up.weapon.path = up.path;
        SM.Save.data.stats.evos = (SM.Save.data.stats.evos || 0) + 1;
        SM.Save.data.stats.evolveOnce = 1;
        this.flash(this.elementColor(up.element), 0.6);
        this.shake(10); this.slowmo(0.35, 700); this.zoomPulse(1.12);
        SM.Audio.sfx('evolve');
        SM.Particles.ring(run.player.x, run.player.y, 40, this.elementColor(up.element), 400, 0.8, 5);
        if (SM.UI) SM.UI.banner('🧬 WEAPON EVOLVED!', up.n, this.elementColor(up.element));
        break;
      }
      case 'passive':
        run.passives[up.id] = Math.min(SM.PASSIVE_MAP[up.id].max, (run.passives[up.id] || 0) + (up.levels || 1));
        SM.Audio.sfx('buy');
        break;
      case 'stat':
        run.statUps[up.id] = (run.statUps[up.id] || 0) + (up.ranks || 1);
        if (up.mult && up.mult > 1) {
          // apply multiplier by adding extra fractional ranks stored separately
          const def = SM.STATS.find(d => d.k === up.id);
          run._statBonus = run._statBonus || {};
          run._statBonus[up.id] = (run._statBonus[up.id] || 0) + def.add * (up.mult - 1) * (up.ranks || 1);
        }
        SM.Audio.sfx('buy');
        break;
      case 'curse':
        run.curses.push(up.curse);
        run._curseCount = run.curses.length;
        this.flash('#ff4d5e', 0.4); this.shake(8);
        SM.Audio.sfx('bosswarn');
        break;
      case 'blessing':
        run.blessings = run.blessings || [];
        run.blessings.push(up.blessing);
        this.flash('#ffe98a', 0.5);
        SM.Audio.sfx('evolve');
        break;
    }
    this.recompute(true);
    this.state = 'playing';
    if (SM.UI) SM.UI.hideLevelUp();
    if (run.pendingLevels > 0) setTimeout(() => { if (this.state === 'playing') this.openLevelUp(); }, 250);
  },

  /* ---------------- EVENTS ---------------- */
  updateEvents(dt) {
    const run = this.run, s = run.stats;
    if (run.event) {
      run.event.t -= dt;
      this.eventTick(run.event, dt);
      if (run.event.t <= 0) {
        run.event = null;
        run.eventFx = {};
        if (SM.UI) SM.UI.hideEventBanner();
      }
    } else {
      run.eventT -= dt;
      if (run.eventT <= 0) {
        run.eventT = rand(65, 105) / (s.eventCh || 1);
        const ev = pick(SM.EVENTS);
        run.event = { def: ev, t: ev.dur, tick: 0 };
        run.eventFx = ev.fx ? Object.assign({}, ev.fx) : {};
        if (SM.UI) { SM.UI.showEventBanner(ev); SM.UI.banner(ev.n, ev.desc, '#ffd24a'); }
        SM.Audio.sfx('event');
        if (ev.id === 'goblins') for (let i = 0; i < 3; i++) this.spawnEnemy('goblin', run._mults || {});
        if (ev.id === 'boss_rush') for (let i = 0; i < 2; i++) this.spawnEnemy(pick(SM.BIOMES[run.biomeIdx].pool), Object.assign({}, run._mults || {}, { elite: true }));
        if (ev.id === 'zombie_horde') for (let i = 0; i < 14; i++) this.spawnEnemy('walker', run._mults || {});
        if (ev.id === 'time_freeze') for (const e of run.enemies) this.applyStatus(e, 'freeze', ev.dur);
        if (ev.id === 'merchant') {
          const a = rand(TAU);
          run.merchant = { x: run.player.x + Math.cos(a) * 260, y: run.player.y + Math.sin(a) * 260 };
        }
        if (ev.id === 'black_hole_evt') {
          run.singularities.push({ x: run.player.x + rand(-300, 300), y: run.player.y + rand(-300, 300), r: 180, dur: ev.dur, t: 0, dmg: 20 + run.level * 2, pull: 240, color: '#8a5aff', w: { element: 'dark' } });
        }
      }
    }
  },
  eventTick(ev, dt) {
    const run = this.run;
    ev.tick -= dt;
    if (ev.tick > 0) return;
    ev.tick = 0.7;
    const p = run.player;
    switch (ev.def.id) {
      case 'meteor_shower': {
        const t = pick(run.enemies);
        const x = t ? t.x + rand(-60, 60) : p.x + rand(-400, 400);
        const y = t ? t.y + rand(-60, 60) : p.y + rand(-400, 400);
        run.aoes.push({ x, y, r: 55, delay: 0.7, t: 0, dmg: 30 + run.level * 3, element: 'fire', color: '#ff8a4a', w: { element: 'fire', burn: 0.5 }, type: 'meteor' });
        break;
      }
      case 'golden_rain':
        for (let i = 0; i < 4; i++) this.dropPickup('coin', p.x + rand(-340, 340), p.y + rand(-340, 340), { value: 5 + run.level * 0.8 });
        break;
      case 'xp_storm':
        for (let i = 0; i < 4; i++) this.dropPickup('xp', p.x + rand(-340, 340), p.y + rand(-340, 340), { value: 3 + run.level * 0.5 });
        break;
      case 'healing_rain':
        p.hp = Math.min(p.maxHp, p.hp + 5);
        if (Math.random() < 0.4) SM.Particles.spawn(p.x + rand(-160, 160), p.y + rand(-160, 160), { speed: 40, ang: Math.PI / 2, life: 0.8, size: 2.5, color: '#5aff8a' });
        break;
    }
  },

  /* ---------------- BLESSING ---------------- */
  updateBlessing(dt) {
    const run = this.run;
    if (run.blessingUsed) return;
    run.blessingT -= dt;
    if (run.blessingT <= 0 && this.state === 'playing' && !this.overlay) {
      run.blessingUsed = true;
      const opts = [pick(SM.BLESSINGS)];
      let b2 = pick(SM.BLESSINGS);
      while (b2 === opts[0]) b2 = pick(SM.BLESSINGS);
      opts.push(b2);
      this.overlay = 'blessing';
      SM.Audio.sfx('evolve');
      this.flash('#ffe98a', 0.3);
      if (SM.UI) SM.UI.showBlessing(opts);
    }
  },
  chooseBlessing(b) {
    this.run.blessings = this.run.blessings || [];
    this.run.blessings.push(b);
    this.recompute(true);
    this.overlay = null;
    if (SM.UI) SM.UI.hideOverlay('blessing');
    if (SM.UI) SM.UI.banner('😇 ' + b.n, b.desc, '#ffe98a');
  },

  /* ---------------- MERCHANT ---------------- */
  updateMerchant(dt) {
    const run = this.run;
    if (!run.merchant) return;
    if (run.event && run.event.def.id === 'merchant') {
      const d = dist(run.merchant.x, run.merchant.y, run.player.x, run.player.y);
      if (d < 60 && this.state === 'playing' && !this.overlay) {
        this.overlay = 'merchant';
        const offers = this.genUpgrades(3, false).map(up => {
          up.cost = Math.round((40 + run.level * 12) * rand(0.9, 1.4));
          return up;
        });
        if (SM.UI) SM.UI.showMerchant(offers, run.gold);
      }
    } else if (!run.event) {
      run.merchant = null;
      if (SM.UI) SM.UI.hideOverlay('merchant');
    }
  },
  buyOffer(up) {
    const run = this.run;
    if (run.gold < up.cost) { SM.Audio.sfx('error'); return false; }
    run.gold -= up.cost;
    this.chooseUpgrade(up);
    // chooseUpgrade sets state='playing' and hides levelup overlay; ensure merchant closes
    this.overlay = null;
    if (SM.UI) SM.UI.hideOverlay('merchant');
    return true;
  },

  /* ---------------- BOSS ---------------- */
  updateBoss(dt) {
    const run = this.run, s = run.stats;
    if (!run.boss) {
      run.bossT -= dt * (1 / (s.bossMod || 1));
      if (run.bossT <= 0) this.spawnBoss();
      return;
    }
    const b = run.boss;
    b.flash = Math.max(0, (b.flash || 0) - dt * 4);
    if (b.state === 'intro') {
      b.t += dt;
      // drift to position
      b.x = lerp(b.x, run.player.x + 340, dt * 1.2);
      b.y = lerp(b.y, run.player.y, dt * 1.2);
      if (b.t > 2.2) { b.state = 'fight'; b.atkCd = 1.5; run.bossNoHit = true; run.bossStartTime = run.time; }
      return;
    }
    const p = run.player;
    b.t += dt;
    const hpFrac = b.hp / b.maxHp;
    b.phase = hpFrac > 0.66 ? 0 : hpFrac > 0.33 ? 1 : 2;
    b.enraged = hpFrac < 0.2;
    const spd = b.def.spd * (run._mults ? run._mults.spdMult : 1) * (b.enraged ? 1.5 : 1);
    const d = dist(b.x, b.y, p.x, p.y);
    const ang = angTo(b.x, b.y, p.x, p.y);
    // movement
    if (!b.charge) {
      if (d > 260) { b.x += Math.cos(ang) * spd * dt; b.y += Math.sin(ang) * spd * dt; }
      else if (d < 170) { b.x -= Math.cos(ang) * spd * 0.6 * dt; b.y -= Math.sin(ang) * spd * 0.6 * dt; }
    }
    // charge
    if (b.charge) {
      if (b.charge.wind > 0) {
        b.charge.wind -= dt;
        if (b.charge.wind <= 0) { b.charge.dir = angTo(b.x, b.y, p.x, p.y); }
      } else {
        b.charge.t -= dt;
        b.x += Math.cos(b.charge.dir) * 620 * dt;
        b.y += Math.sin(b.charge.dir) * 620 * dt;
        SM.Particles.spawn(b.x, b.y, { speed: 30, life: 0.4, size: 6, color: b.def.c, drag: 2, glow: true });
        if (dist(b.x, b.y, p.x, p.y) < b.r + p.r + 6) this.hurtPlayer(b.touchDmg * 1.6);
        if (b.charge.t <= 0) b.charge = null;
      }
    }
    // spiral
    if (b.spiral) {
      b.spiral.t -= dt;
      b.spiral.ang += dt * 7;
      b.spiral.acc -= dt;
      if (b.spiral.acc <= 0) {
        b.spiral.acc = 0.09;
        for (let k = 0; k < 3; k++) {
          const a = b.spiral.ang + k * (TAU / 3);
          run.eProjectiles.push({ x: b.x, y: b.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 7, dmg: b.touchDmg, life: 4, c: b.def.c });
        }
      }
      if (b.spiral.t <= 0) b.spiral = null;
    }
    // laser
    if (b.laser) {
      b.laser.t -= dt;
      b.laser.ang += b.laser.rot * dt;
      // damage player if on beam
      const lx = Math.cos(b.laser.ang), ly = Math.sin(b.laser.ang);
      const dx = p.x - b.x, dy = p.y - b.y;
      const proj = dx * lx + dy * ly;
      if (proj > 0 && proj < b.laser.len) {
        const perp = Math.abs(dx * ly - dy * lx);
        if (perp < 16 + p.r) this.hurtPlayer(b.touchDmg * 0.8);
      }
      if (b.laser.t <= 0) b.laser = null;
    }
    // contact damage
    if (d < b.r + p.r) this.hurtPlayer(b.touchDmg * 0.6);
    // attacks
    b.atkCd -= dt;
    if (b.atkCd <= 0 && !b.charge && !b.spiral && !b.laser) {
      b.atkCd = (b.enraged ? rand(1.4, 2.2) : rand(2.4, 3.4));
      const atk = b.def.attacks[b.phase] || pick(b.def.attacks);
      this.bossAttack(b, atk);
      if (b.enraged && Math.random() < 0.4) this.bossAttack(b, pick(b.def.attacks));
    }
    // death
    if (b.hp <= 0) this.bossDeath(b);
  },
  spawnBoss() {
    const run = this.run;
    const idx = Math.min(run.bossIdx, SM.BOSSES.length - 1);
    const def = SM.BOSSES[idx];
    const timeScale = 1 + run.time / 300 * 0.5;
    const bossScale = 1 + run.bossIdx * 0.55;
    const hp = def.hp * bossScale * timeScale * (run.stats.bossHpMult || 1);
    run.boss = {
      def, x: run.player.x + 500, y: run.player.y,
      hp, maxHp: hp, r: def.r, boss: true, statuses: {}, flash: 0,
      touchDmg: 14 + run.time * 0.06,
      state: 'intro', t: 0, phase: 0, enraged: false,
      atkCd: 0, idx, _revived: false
    };
    run.bossIdx++;
    this.state = 'playing';
    SM.Audio.sfx('bosswarn');
    this.shake(10); this.flash('#ff2a3a', 0.35); this.slowmo(0.4, 800);
    if (SM.UI) { SM.UI.showBossIntro(def); SM.UI.showBossBar(run.boss); }
    // clear some enemies for the arena
    if (run.enemies.length > 80) run.enemies.splice(0, run.enemies.length - 80);
  },
  bossAttack(b, atk) {
    const run = this.run, p = run.player;
    switch (atk) {
      case 'ring': {
        const n = 14 + b.idx * 2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + rand(-0.05, 0.05);
          run.eProjectiles.push({ x: b.x, y: b.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, r: 7, dmg: b.touchDmg, life: 4.5, c: b.def.c });
        }
        break;
      }
      case 'aimed': {
        const a0 = angTo(b.x, b.y, p.x, p.y);
        for (let k = 0; k < 3; k++) for (let i = -2; i <= 2; i++) {
          const a = a0 + i * 0.14;
          run.eProjectiles.push({ x: b.x, y: b.y, vx: Math.cos(a) * (220 + k * 40), vy: Math.sin(a) * (220 + k * 40), r: 6, dmg: b.touchDmg, life: 4, c: b.def.c });
        }
        break;
      }
      case 'spiral':
        b.spiral = { t: 2, ang: rand(TAU), acc: 0 };
        break;
      case 'charge':
        b.charge = { wind: 0.8, t: 0.55, dir: 0 };
        SM.Floaters.spawn(b.x, b.y - b.r - 16, '!', { color: '#ff4d5e', size: 22, bold: true, force: true });
        break;
      case 'summon': {
        for (let i = 0; i < 4 + b.idx; i++) {
          const e = this.spawnEnemy(pick(['walker', 'runner', 'brute']), run._mults || {});
          if (e) { e.x = b.x + rand(-120, 120); e.y = b.y + rand(-120, 120); }
        }
        break;
      }
      case 'meteors': {
        for (let i = 0; i < 4; i++) {
          run.aoes.push({ x: p.x + rand(-160, 160), y: p.y + rand(-160, 160), r: 65, delay: 0.9 + i * 0.25, t: 0, dmg: b.touchDmg * 1.2, element: 'fire', color: b.def.c, w: { element: 'fire', kb: 1.5 }, type: 'meteor', hurtsPlayer: true });
        }
        break;
      }
      case 'laser':
        b.laser = { t: 2.2, ang: angTo(b.x, b.y, p.x, p.y), rot: (Math.random() < 0.5 ? 1 : -1) * 1.1, len: 700 };
        break;
      case 'nova': {
        for (let k = 0; k < 2; k++) {
          const n = 20;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + k * 0.13;
            run.eProjectiles.push({ x: b.x, y: b.y, vx: Math.cos(a) * (120 + k * 60), vy: Math.sin(a) * (120 + k * 60), r: 6, dmg: b.touchDmg, life: 5, c: b.def.c });
          }
        }
        break;
      }
    }
  },
  bossDeath(b) {
    const run = this.run;
    // phoenix boss revive
    if (b.def.revive && !b._revived) {
      b._revived = true;
      b.hp = b.maxHp * 0.5;
      this.flash('#ff9a3a', 0.6); this.shake(12);
      SM.Particles.ring(b.x, b.y, 40, '#ff9a3a', 400, 0.8, 5);
      if (SM.UI) SM.UI.banner('🔥 ' + b.def.n + ' rises again!', 'The phoenix flame burns eternal', '#ff9a3a');
      SM.Audio.sfx('evolve');
      return;
    }
    run.boss = null;
    run.bossKills++;
    run.bossT = 180 * (run.stats.bossMod || 1);
    this.slowmo(0.25, 1200);
    this.shake(18);
    this.flash('#ffffff', 0.5);
    SM.Audio.sfx('bossdie');
    SM.Particles.burst(b.x, b.y, 80, { color: b.def.c, speed: 380, life: 1.1, size: 6, glow: true });
    SM.Particles.ring(b.x, b.y, 50, b.def.c, 500, 0.9, 5);
    SM.Particles.ring(b.x, b.y, 30, '#ffffff', 340, 0.7, 4);
    // loot
    for (let i = 0; i < 12; i++) this.dropPickup('coin', b.x + rand(-60, 60), b.y + rand(-60, 60), { value: (30 + b.idx * 20) * run.stats.goldGain });
    const tier = clamp(Math.floor(2 + b.idx * 0.7), 0, SM.CHESTS.length - 1);
    this.dropPickup('chest', b.x, b.y, { tier });
    this.dropPickup('heart', b.x + 40, b.y, { value: run.player.maxHp * 0.3 });
    // no-hit achievement
    if (run.bossNoHit) SM.Save.data.stats.noHitBoss = 1;
    if (run.bossKills === 1 && (run.time - run.bossStartTime) < 90) SM.Save.data.stats.speedrun = 1;
    run.eProjectiles.length = 0;
    if (SM.UI) { SM.UI.hideBossBar(); SM.UI.banner(`👑 ${b.def.n} defeated!`, 'Massive loot dropped!', '#ffd24a'); }
  },

  /* ---------------- DRAW ---------------- */
  draw(dtReal) {
    const run = this.run;
    const ctx = this.ctx;
    const cam = this.cam;
    const shX = cam.shake ? rand(-cam.shake, cam.shake) * 0.5 : 0;
    const shY = cam.shake ? rand(-cam.shake, cam.shake) * 0.5 : 0;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const biome = SM.BIOMES[run.biomeIdx];
    // background gradient
    const g = ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, biome.bg1);
    g.addColorStop(1, biome.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
    // parallax dots
    ctx.save();
    const sp = 90;
    const ox = -(cam.x * 0.6) % sp, oy = -(cam.y * 0.6) % sp;
    ctx.fillStyle = hexA(biome.accent, 0.16);
    for (let x = ox - sp; x < this.W + sp; x += sp) for (let y = oy - sp; y < this.H + sp; y += sp) {
      ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // world transform with zoom
    ctx.save();
    const z = cam.zoom;
    ctx.translate(this.W / 2, this.H / 2);
    ctx.scale(z, z);
    ctx.translate(-this.W / 2 + shX, -this.H / 2 + shY);

    const camO = { x: cam.x, y: cam.y };
    // event tint
    if (run.event) {
      const id = run.event.def.id;
      if (id === 'blood_moon') { ctx.fillStyle = 'rgba(255,30,50,.10)'; ctx.fillRect(0, 0, this.W, this.H); }
      if (id === 'golden_rain' || id === 'double_gold') { ctx.fillStyle = 'rgba(255,210,74,.06)'; ctx.fillRect(0, 0, this.W, this.H); }
      if (id === 'xp_storm' || id === 'double_xp') { ctx.fillStyle = 'rgba(90,208,255,.06)'; ctx.fillRect(0, 0, this.W, this.H); }
      if (id === 'healing_rain') { ctx.fillStyle = 'rgba(90,255,138,.06)'; ctx.fillRect(0, 0, this.W, this.H); }
    }
    // pools
    for (const pl of run.pools) {
      const a = 0.35 * (1 - pl.t / pl.dur);
      ctx.fillStyle = hexA(this.elementColor(pl.element).slice(0, 7), a);
      ctx.beginPath(); ctx.arc(pl.x - camO.x, pl.y - camO.y, pl.r, 0, TAU); ctx.fill();
    }
    // aoe warnings
    for (const a of run.aoes) {
      const prog = a.t / a.delay;
      const col = a.color || '#ff8a4a';
      ctx.strokeStyle = hexA(col.length === 7 ? col : '#ff8a4a', 0.25 + prog * 0.5);
      ctx.fillStyle = hexA(col.length === 7 ? col : '#ff8a4a', 0.08 + prog * 0.15);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(a.x - camO.x, a.y - camO.y, a.r, 0, TAU); ctx.fill(); ctx.stroke();
      if (a.type === 'meteor') {
        const my = a.y - camO.y - (1 - prog) * 300;
        ctx.fillStyle = col.length === 7 ? col : '#ff8a4a';
        ctx.beginPath(); ctx.arc(a.x - camO.x, my, 7, 0, TAU); ctx.fill();
      }
    }
    // pickups
    for (const pk of run.pickups) {
      const x = pk.x - camO.x, y = pk.y - camO.y + Math.sin(pk.t * 4) * 2;
      if (x < -40 || x > this.W + 40 || y < -40 || y > this.H + 40) continue;
      switch (pk.type) {
        case 'xp': {
          const s = pk.value > 20 ? 7 : pk.value > 8 ? 5.5 : 4;
          ctx.shadowColor = '#5ad0ff'; ctx.shadowBlur = 8;
          ctx.fillStyle = pk.value > 20 ? '#ff5ad0' : pk.value > 8 ? '#5affa0' : '#5ad0ff';
          ctx.beginPath();
          ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.7, y);
          ctx.closePath(); ctx.fill();
          ctx.shadowBlur = 0;
          break;
        }
        case 'coin': {
          ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 6;
          ctx.fillStyle = '#ffd24a';
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill();
          ctx.fillStyle = '#b08a20';
          ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
          ctx.shadowBlur = 0;
          break;
        }
        case 'heart':
          ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('❤️', x, y + 5);
          break;
        case 'magnet':
          ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('🧲', x, y + 5);
          break;
        case 'chest': {
          const c = SM.CHESTS[pk.tier];
          ctx.shadowColor = c.c; ctx.shadowBlur = 14;
          ctx.font = `${20 + pk.tier * 2}px sans-serif`; ctx.textAlign = 'center';
          ctx.fillText(c.i, x, y + 7);
          ctx.shadowBlur = 0;
          break;
        }
      }
    }
    // singularities
    for (const sg of run.singularities) {
      const x = sg.x - camO.x, y = sg.y - camO.y;
      const grd = ctx.createRadialGradient(x, y, 2, x, y, sg.r);
      grd.addColorStop(0, 'rgba(10,0,30,.95)');
      grd.addColorStop(0.7, hexA(sg.color, 0.35));
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(x, y, sg.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = hexA(sg.color, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, sg.r * (0.6 + Math.sin(this.clock * 6) * 0.1), 0, TAU); ctx.stroke();
    }
    // minions
    for (const m of run.minions) {
      const x = m.x - camO.x, y = m.y - camO.y;
      ctx.fillStyle = m.color;
      ctx.shadowColor = m.color; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x - 3, y - 2, 1.6, 0, TAU); ctx.arc(x + 3, y - 2, 1.6, 0, TAU); ctx.fill();
    }
    // enemies
    for (const e of run.enemies) {
      const x = e.x - camO.x, y = e.y - camO.y;
      if (x < -60 || x > this.W + 60 || y < -60 || y > this.H + 60) continue;
      this.drawEnemy(ctx, e, x, y);
    }
    // boss
    if (run.boss) this.drawBoss(ctx, run.boss, camO);
    // player
    this.drawPlayer(ctx, run.player, run, camO);
    // projectiles
    for (const pr of run.projectiles) {
      const x = pr.x - camO.x, y = pr.y - camO.y;
      if (x < -40 || x > this.W + 40 || y < -40 || y > this.H + 40) continue;
      ctx.save();
      ctx.shadowColor = pr.color; ctx.shadowBlur = 10;
      ctx.fillStyle = pr.color;
      if (pr.wave) {
        ctx.globalAlpha = clamp(pr.life / 0.5, 0, 1);
        ctx.strokeStyle = pr.color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, pr.r + (0.5 - pr.life) * 30, Math.atan2(pr.vy, pr.vx) - 0.7, Math.atan2(pr.vy, pr.vx) + 0.7); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(x, y, pr.r, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.arc(x, y, pr.r * 0.4, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // enemy projectiles
    for (const pr of run.eProjectiles) {
      const x = pr.x - camO.x, y = pr.y - camO.y;
      if (x < -40 || x > this.W + 40 || y < -40 || y > this.H + 40) continue;
      ctx.fillStyle = pr.c;
      ctx.shadowColor = pr.c; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(x, y, pr.r, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    }
    // beams
    for (const b of run.beams) {
      const x = b.x - camO.x, y = b.y - camO.y;
      const a = clamp(1 - b.t / b.dur, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color; ctx.shadowBlur = 16;
      ctx.lineWidth = b.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(b.ang) * b.len, y + Math.sin(b.ang) * b.len);
      ctx.stroke();
      ctx.lineWidth = b.width * 0.4;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.restore();
    }
    // boss laser
    if (run.boss && run.boss.laser) {
      const b = run.boss, l = b.laser;
      const x = b.x - camO.x, y = b.y - camO.y;
      ctx.save();
      ctx.strokeStyle = l.t < 0.5 ? '#ff2a3a' : b.def.c;
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 20;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(l.ang) * l.len, y + Math.sin(l.ang) * l.len);
      ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.restore();
    }
    // lightning
    if (run._lightning) for (const lt of run._lightning) {
      ctx.strokeStyle = lt.col;
      ctx.shadowColor = lt.col; ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const seg = 5;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg;
        const x = lerp(lt.x1, lt.x2, t) - camO.x + (k > 0 && k < seg ? rand(-8, 8) : 0);
        const y = lerp(lt.y1, lt.y2, t) - camO.y + (k > 0 && k < seg ? rand(-8, 8) : 0);
        k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // orbital weapons
    for (const w of run.weapons) {
      if (w.def.t !== 'orbit' || !w._orbit) continue;
      const o = w._orbit;
      for (let i = 0; i < o.count; i++) {
        const a = o.ang + (i / o.count) * TAU;
        const x = run.player.x + Math.cos(a) * o.radius - camO.x;
        const y = run.player.y + Math.sin(a) * o.radius - camO.y;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a * 2);
        ctx.shadowColor = o.color; ctx.shadowBlur = 10;
        ctx.fillStyle = o.color;
        if (w.def.id === 'holy_cross' || w.def.id === 'magic_books') {
          ctx.font = `${o.size * 1.6}px sans-serif`; ctx.textAlign = 'center';
          ctx.fillText(w.def.i, 0, o.size * 0.5);
        } else {
          ctx.beginPath();
          ctx.moveTo(0, -o.size); ctx.lineTo(o.size * 0.6, 0); ctx.lineTo(0, o.size); ctx.lineTo(-o.size * 0.6, 0);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    }
    // slash fx
    for (const w of run.weapons) {
      if (w._slashFx) {
        w._slashFx.t -= dtReal;
        const f = w._slashFx;
        if (f.t <= 0) { w._slashFx = null; continue; }
        const px = run.player.x - camO.x, py = run.player.y - camO.y;
        const a = clamp(f.t / (f.maxT || 0.24), 0, 1);
        const progress = 1 - a;
        ctx.save();
        // Three-pass slash: soft bloom, colored core, then a hot white edge.
        ctx.globalAlpha = a * .28;
        ctx.strokeStyle = f.color; ctx.shadowColor = f.color; ctx.shadowBlur = 28; ctx.lineWidth = 16;
        ctx.beginPath(); ctx.arc(px, py, f.r + progress * 9, f.a - f.arc / 2 + progress * .25, f.a + f.arc / 2 + progress * .25); ctx.stroke();
        ctx.globalAlpha = a * .88; ctx.shadowBlur = 14; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(px, py, f.r + progress * 9, f.a - f.arc / 2 + progress * .25, f.a + f.arc / 2 + progress * .25); ctx.stroke();
        ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.shadowBlur = 5; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(px, py, f.r + progress * 9, f.a - f.arc / 2 + progress * .25, f.a + f.arc / 2 + progress * .25); ctx.stroke();
        // A readable, high-contrast weapon silhouette: the starter sword is never hidden by emoji/font support.
        if (f.weapon === 'sword' || f.weapon === 'laser_sword') {
          const swing = 1 - a;
          const wa = f.a - f.arc * .52 + swing * f.arc * 1.04;
          const hx = px + Math.cos(wa) * 10, hy = py + Math.sin(wa) * 10;
          const tip = f.r + 22;
          ctx.save(); ctx.translate(hx, hy); ctx.rotate(wa);
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.shadowColor = f.color; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(tip, 0); ctx.stroke();
          ctx.strokeStyle = f.color; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(tip, 0); ctx.stroke();
          ctx.fillStyle = '#ffe6a2'; ctx.strokeStyle = '#7e4e30'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(tip + 10, 0); ctx.lineTo(tip - 1, -5); ctx.lineTo(tip - 1, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(0,7); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }
    // merchant
    if (run.merchant && run.event) {
      const x = run.merchant.x - camO.x, y = run.merchant.y - camO.y;
      ctx.font = '26px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🧙', x, y + Math.sin(this.clock * 3) * 4);
      ctx.fillStyle = '#ffd24a';
      ctx.font = 'bold 12px Rubik';
      ctx.fillText('SHOP', x, y - 24);
    }
    // particles & floaters
    SM.Particles.draw(ctx, camO);
    SM.Floaters.draw(ctx, camO);
    ctx.restore();

    // screen flash
    if (this.flashA > 0) {
      ctx.fillStyle = hexA(this.flashC.slice(0, 7), this.flashA);
      ctx.fillRect(0, 0, this.W, this.H);
      this.flashA = Math.max(0, this.flashA - dtReal * 2.4);
    }
    // low hp vignette
    const p = run.player;
    const hpFrac = p.hp / p.maxHp;
    if (hpFrac < 0.35) {
      const a = (0.35 - hpFrac) / 0.35 * (0.35 + Math.sin(this.clock * 6) * 0.08);
      const vg = ctx.createRadialGradient(this.W / 2, this.H / 2, Math.min(this.W, this.H) * 0.3, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.7);
      vg.addColorStop(0, 'rgba(255,0,0,0)');
      vg.addColorStop(1, `rgba(200,0,0,${a})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, this.W, this.H);
    }
    if (p.hurtT > 0) {
      ctx.fillStyle = `rgba(255,40,40,${p.hurtT * 0.4})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }
  },
  drawEnemy(ctx, e, x, y) {
    const col = e.statuses.freeze ? '#9adfff' : (e.flash > 0.3 ? '#ffffff' : e.arch.c);
    ctx.save();
    ctx.globalAlpha = (e.alpha !== undefined ? e.alpha : 1) * (e.spawnT > 0 ? clamp(1 - e.spawnT / 0.36, 0.15, 1) : 1);
    if (e.spawnT > 0) {
      ctx.strokeStyle = hexA(e.arch.c, 0.55); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, e.r + (1 - e.spawnT / 0.36) * 16, 0, TAU); ctx.stroke();
    }
    if (e.elite) {
      ctx.shadowColor = '#e0b0ff'; ctx.shadowBlur = 16;
      ctx.strokeStyle = '#e0b0ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, e.r + 4, 0, TAU); ctx.stroke();
    }
    if (e.statuses.burn) { ctx.shadowColor = '#ff9a3a'; ctx.shadowBlur = 10; }
    if (e.statuses.poison) { ctx.shadowColor = '#8aff5a'; ctx.shadowBlur = 10; }
    // body
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, e.r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // eyes
    const ex = Math.cos(e.dir) * e.r * 0.35, ey = Math.sin(e.dir) * e.r * 0.35;
    ctx.fillStyle = e.statuses.freeze ? '#1a3a5a' : '#0d0f16';
    ctx.beginPath();
    ctx.arc(x + ex - e.r * 0.22, y + ey - e.r * 0.1, e.r * 0.16, 0, TAU);
    ctx.arc(x + ex + e.r * 0.22, y + ey - e.r * 0.1, e.r * 0.16, 0, TAU);
    ctx.fill();
    // charge telegraph
    if (e.state === 'wind') {
      ctx.strokeStyle = `rgba(255,77,94,${0.5 + Math.sin(e.t * 30) * 0.4})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, e.r + 6, 0, TAU); ctx.stroke();
    }
    if (e.statuses.shielded) {
      ctx.strokeStyle = 'rgba(90,200,255,.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, e.r + 3, 0, TAU); ctx.stroke();
    }
    // hp bar
    if (SM.settings.healthBars && e.hp < e.maxHp && (e.elite || e.maxHp > 40)) {
      const w = e.r * 2;
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(x - w / 2, y - e.r - 8, w, 3.5);
      ctx.fillStyle = e.elite ? '#e0b0ff' : '#5aff8a';
      ctx.fillRect(x - w / 2, y - e.r - 8, w * clamp(e.hp / e.maxHp, 0, 1), 3.5);
    }
    if (e.elite) {
      ctx.fillStyle = '#e0b0ff';
      ctx.font = 'bold 10px Rubik';
      ctx.textAlign = 'center';
      ctx.fillText('★ ELITE ' + e.arch.n.toUpperCase(), x, y - e.r - 12);
    }
    ctx.restore();
  },
  drawBoss(ctx, b, camO) {
    const x = b.x - camO.x, y = b.y - camO.y;
    ctx.save();
    const pulse = 1 + Math.sin(this.clock * 4) * 0.03;
    // glow ring
    const grd = ctx.createRadialGradient(x, y, b.r * 0.5, x, y, b.r * 2.4);
    grd.addColorStop(0, hexA(b.def.c, 0.25));
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(x, y, b.r * 2.4, 0, TAU); ctx.fill();
    // charge windup telegraph
    if (b.charge && b.charge.wind > 0) {
      ctx.strokeStyle = `rgba(255,42,58,${0.6 + Math.sin(this.clock * 25) * 0.4})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, b.r + 10, 0, TAU); ctx.stroke();
    }
    // body
    ctx.shadowColor = b.enraged ? '#ff2a3a' : b.def.c;
    ctx.shadowBlur = 30;
    ctx.fillStyle = b.flash && b.flash > 0 ? '#fff' : (b.enraged ? '#c03040' : b.def.c);
    ctx.beginPath(); ctx.arc(x, y, b.r * pulse, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // horns
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    ctx.moveTo(x - b.r * 0.6, y - b.r * 0.7); ctx.lineTo(x - b.r * 0.85, y - b.r * 1.35); ctx.lineTo(x - b.r * 0.35, y - b.r * 0.85);
    ctx.moveTo(x + b.r * 0.6, y - b.r * 0.7); ctx.lineTo(x + b.r * 0.85, y - b.r * 1.35); ctx.lineTo(x + b.r * 0.35, y - b.r * 0.85);
    ctx.fill();
    // eyes
    ctx.fillStyle = b.enraged ? '#ffd24a' : '#1a0a12';
    ctx.beginPath();
    ctx.arc(x - b.r * 0.3, y - b.r * 0.1, b.r * 0.14, 0, TAU);
    ctx.arc(x + b.r * 0.3, y - b.r * 0.1, b.r * 0.14, 0, TAU);
    ctx.fill();
    // mouth
    ctx.strokeStyle = '#1a0a12'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y + b.r * 0.35, b.r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // icon badge
    ctx.font = `${b.r * 0.55}px sans-serif`; ctx.textAlign = 'center';
    ctx.globalAlpha = 0.9;
    ctx.fillText(b.def.i, x, y - b.r - 14);
    ctx.globalAlpha = 1;
    if (b.state === 'intro') {
      ctx.fillStyle = '#fff';
      ctx.font = `bold 15px Orbitron, sans-serif`;
      ctx.fillText(b.def.n, x, y + b.r + 26);
    }
    ctx.restore();
  },
  drawPlayer(ctx, p, run, camO) {
    const x = p.x - camO.x, y = p.y - camO.y;
    const s = run.stats;
    ctx.save();
    // Subtle idle breathing keeps the hero alive even when the player is not moving.
    const idleBob = Math.sin(this.clock * 3.2) * 1.35;
    ctx.translate(0, idleBob);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(x, y + 16, 12, 5, 0, 0, TAU); ctx.fill();
    const skin = SM.Save.data.selectedSkin;
    const skinDef = SM.SKINS.find(k => k.id === skin);
    const bodyCol = (skinDef && skinDef.c) ? skinDef.c : run.char.c;
    const flicker = p.iframes > 0 && Math.sin(this.clock * 40) > 0;
    ctx.globalAlpha = flicker ? 0.4 : 1;
    // legs (animated)
    const w1 = Math.sin(p.walkT) * 6, w2 = Math.sin(p.walkT + Math.PI) * 6;
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 2); ctx.lineTo(x - 5 + w1, y + 16);
    ctx.moveTo(x, y + 2); ctx.lineTo(x + 5 + w2, y + 16);
    // body
    ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 4);
    // arms toward aim
    const aa = p.dir;
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + Math.cos(aa - 0.5) * 11, y - 5 + Math.sin(aa - 0.5) * 11);
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + Math.cos(aa + 0.4) * 12, y - 5 + Math.sin(aa + 0.4) * 12);
    ctx.stroke();
    // Persistent starter-weapon silhouette. This is drawn with Canvas geometry instead of an emoji,
    // so the sword remains visible on every browser, OS, and font stack.
    if (run.weapons && run.weapons.some(w => w.def.id === 'sword')) {
      ctx.save(); ctx.translate(x + Math.cos(aa) * 8, y - 5 + Math.sin(aa) * 8); ctx.rotate(aa);
      ctx.lineCap = 'round'; ctx.shadowColor = '#d9e8ff'; ctx.shadowBlur = 8;
      ctx.strokeStyle = '#eaf4ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(2,0); ctx.lineTo(18,0); ctx.stroke();
      ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(18,0); ctx.lineTo(24,0); ctx.stroke();
      ctx.strokeStyle = '#b77b43'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-3,-6); ctx.lineTo(-3,6); ctx.stroke();
      ctx.restore();
    }
    // head
    ctx.shadowColor = bodyCol; ctx.shadowBlur = p.atkFlash > 0 ? 16 : 8;
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.arc(x, y - 15, 8.5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // eyes
    ctx.fillStyle = '#0d0f16';
    const ex = Math.cos(aa) * 3, ey = Math.sin(aa) * 3;
    ctx.beginPath();
    ctx.arc(x - 3 + ex * 0.6, y - 16 + ey * 0.6, 1.5, 0, TAU);
    ctx.arc(x + 3 + ex * 0.6, y - 16 + ey * 0.6, 1.5, 0, TAU);
    ctx.fill();
    // hat cosmetic
    const hatDef = SM.HATS.find(h => h.id === SM.Save.data.selectedHat);
    if (hatDef && hatDef.i) {
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(hatDef.i, x, y - 21);
    }
    // shield ring
    if (p.shield > 0) {
      ctx.strokeStyle = hexA('#5ac8ff', 0.35 + 0.25 * (p.shield / Math.max(1, s.shield)));
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y - 4, 22, 0, TAU); ctx.stroke();
    }
    // pet
    if (run.pet) {
      const pr = 38;
      const px = x + Math.cos(run.petAng || 0) * pr, py = y - 4 + Math.sin(run.petAng || 0) * pr * 0.6 + Math.sin(this.clock * 3) * 3;
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(run.pet.i, px, py);
    }
    ctx.restore();
  },
  drawMenuBG(dt) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const t = this.clock;
    const g = ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, '#070a14');
    g.addColorStop(0.55, '#0b1226');
    g.addColorStop(1, '#101a33');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
    // drifting orbs
    for (let i = 0; i < 14; i++) {
      const x = ((i * 347.3 + t * (12 + i * 3)) % (this.W + 200)) - 100;
      const y = this.H * (0.15 + 0.7 * ((i * 173.7) % 100) / 100) + Math.sin(t * 0.6 + i) * 30;
      const hue = (i * 47 + t * 20) % 360;
      const r = 26 + (i % 5) * 14;
      const grd = ctx.createRadialGradient(x, y, 1, x, y, r);
      grd.addColorStop(0, `hsla(${hue},85%,65%,.16)`);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    // faint grid
    ctx.strokeStyle = 'rgba(120,160,255,.05)';
    ctx.lineWidth = 1;
    const sp = 80;
    const ox = -(t * 10) % sp;
    for (let x = ox; x < this.W; x += sp) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); ctx.stroke(); }
    for (let y = 0; y < this.H; y += sp) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke(); }
  },

  /* ---------------- PAUSE ---------------- */
  togglePause(force) {
    if (this.state !== 'playing' && !this.paused) return;
    this.paused = force !== undefined ? force : !this.paused;
    if (SM.UI) SM.UI.setPause(this.paused);
  }
};
})();
