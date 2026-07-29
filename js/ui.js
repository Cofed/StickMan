;(function(){
/* ============================================================
   STICKMAN SURVIVAL ARENA — UI
   All DOM screens, HUD, overlays, toasts, touch controls.
   ============================================================ */
window.SM = window.SM || {};
const { fmt, fmtTime, clamp } = SM.util;

SM.UI = {
  el: {},
  banners: [],
  _lastHud: {},
  touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0,

  init() {
    const $ = id => document.getElementById(id);
    ['menu','characters','weapons','inventory','pets','skills','achievements','stats','shop','settings','quests','leaderboards','patchnotes','credits','cosmetics',
      'hud','hud-top','hp-fill','shield-fill','xp-fill','hud-level','hud-time','hud-gold','hud-gems','hud-wave','hud-weapons','bossbar','bossbar-fill','bossbar-name',
      'event-banner','event-name','event-timer-fill','levelup','levelup-cards','levelup-reroll','pause-menu','gameover','gameover-body','boss-intro',
      'blessing','blessing-cards','merchant','merchant-cards','toasts','banner','banner-title','banner-sub','confetti-layer','menu-currency','update-popup',
      'joy-base','joy-knob','btn-dash','btn-pause','hud-kills','challenge-modal','challenge-panel']
      .forEach(id => this.el[id.replace(/-/g, '_')] = $(id));
    this.buildMenu();
    this.bindGlobal();
    this.showScreen('menu');
    if (this.touch) document.body.classList.add('touch');
  },

  /* ---------------- SCREEN NAV ---------------- */
  showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const scr = document.getElementById('screen-' + name);
    if (scr) { scr.classList.add('active'); scr.scrollTop = 0; }
    const inGame = SM.Game.state === 'playing' || SM.Game.state === 'levelup';
    this.el.hud.classList.toggle('hidden', !(inGame) || name !== null && scr && scr.dataset.overlay !== 'game');
    if (name === 'menu') this.refreshMenu();
    if (name === 'characters') this.buildCharacters();
    if (name === 'weapons') this.buildWeapons();
    if (name === 'inventory') this.buildInventory();
    if (name === 'pets') this.buildPets();
    if (name === 'skills') this.buildSkills();
    if (name === 'achievements') this.buildAchievements();
    if (name === 'stats') this.buildStats();
    if (name === 'shop') this.buildShop();
    if (name === 'cosmetics') this.buildCosmetics();
    if (name === 'settings') this.buildSettings();
    if (name === 'quests') this.buildQuests();
    if (name === 'leaderboards') this.buildLeaderboards();
    if (name === 'patchnotes') this.buildPatchNotes();
    SM.Audio.sfx('click');
  },
  goMenu() {
    SM.Game.state = 'menu';
    SM.Game.run = null;
    SM.Audio.stopMusic();
    this.showScreen('menu');
  },

  bindGlobal() {
    document.querySelectorAll('[data-nav]').forEach(b => {
      b.addEventListener('click', () => this.showScreen(b.dataset.nav));
      b.addEventListener('mouseenter', () => SM.Audio.sfx('hover'));
    });
    const bind = (id, fn) => { const e = document.getElementById(id); if (e) e.addEventListener('click', fn); };
    // note: btn-play/quick/daily/weekly are created by buildMenu() and bound in bindGlobal2()
    bind('btn-retry', () => { const c = SM.Game.run ? SM.Game.run.char.id : undefined; this.startRun({ char: c }); });
    bind('btn-gameover-menu', () => { this.el.gameover.classList.remove('show'); this.goMenu(); });
    bind('btn-pause', () => SM.Game.togglePause());
    bind('btn-resume', () => SM.Game.togglePause(false));
    bind('btn-quit', () => { SM.Game.togglePause(false); SM.Game.endRun(); });
    bind('btn-dash', () => { SM.Input.keys.Space = true; setTimeout(() => SM.Input.keys.Space = false, 100); });
    bind('btn-fullscreen', () => this.toggleFullscreen());
    this.el.levelup_reroll.addEventListener('click', () => SM.Game.reroll());
    // One delegated interaction layer keeps dynamically-created cards and menu buttons consistent.
    document.addEventListener('pointerdown', e => {
      const target = e.target.closest('.btn, .card, .cosm-item, .char-card, .pet-card, .skill-card');
      if (!target) return;
      const r = target.getBoundingClientRect(), ripple = document.createElement('i');
      ripple.className = 'ui-ripple'; ripple.style.left = (e.clientX - r.left) + 'px'; ripple.style.top = (e.clientY - r.top) + 'px';
      target.appendChild(ripple); setTimeout(() => ripple.remove(), 520);
      if (target.classList.contains('btn')) SM.Audio.sfx('click');
    });
    document.addEventListener('pointerover', e => { if (e.target.closest('.btn')) SM.Audio.sfx('hover'); });
    // touch joystick
    this.initJoystick();
  },
  initJoystick() {
    const base = this.el.joy_base, knob = this.el.joy_knob;
    let jid = null, cx = 0, cy = 0;
    const start = (x, y) => {
      base.style.left = (x - 55) + 'px';
      base.style.top = (y - 55) + 'px';
      base.classList.add('show');
      cx = x; cy = y;
      SM.Input.joy.active = true;
    };
    const move = (x, y) => {
      let dx = x - cx, dy = y - cy;
      const m = Math.hypot(dx, dy), max = 44;
      if (m > max) { dx = dx / m * max; dy = dy / m * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      SM.Input.joy.dx = dx / max; SM.Input.joy.dy = dy / max;
    };
    const end = () => {
      base.classList.remove('show');
      knob.style.transform = 'translate(0,0)';
      SM.Input.joy.active = false; SM.Input.joy.dx = 0; SM.Input.joy.dy = 0;
      jid = null;
    };
    const cv = SM.Game.canvas;
    cv.addEventListener('touchstart', e => {
      SM.Audio.resume();
      if (SM.Game.state !== 'playing') return;
      const t = e.changedTouches[0];
      if (jid === null && t.clientX < window.innerWidth * 0.6) { jid = t.identifier; start(t.clientX, t.clientY); e.preventDefault(); }
    }, { passive: false });
    cv.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) if (t.identifier === jid) { move(t.clientX, t.clientY); e.preventDefault(); }
    }, { passive: false });
    cv.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === jid) end(); });
    cv.addEventListener('touchcancel', e => { for (const t of e.changedTouches) if (t.identifier === jid) end(); });
  },

  toggleFullscreen() {
    const root = document.documentElement;
    if (document.fullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen();
      return;
    }
    if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
    else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
  },

  /* ---------------- CHALLENGE LOUNGE ---------------- */
  showChallenge(kind) {
    const weekly = kind === 'weekly';
    const ch = SM.Quests.getChallenge(kind);
    const biome = SM.BIOMES[ch.biome];
    const mods = ch.mods.map(id => SM.MODIFIER_MAP[id]).filter(Boolean);
    const title = weekly ? 'WEEKLY GAUNTLET' : 'DAILY RUN';
    const icon = weekly ? '🗓️' : '📅';
    this.el.challenge_panel.innerHTML = `<div class="challenge-kicker">${icon} LIVE CHALLENGE · ${weekly ? 'RESETS MONDAY' : 'RESETS DAILY'}</div>
      <h2>${title}</h2><p class="challenge-date">Seed locked · ${this.nextChallengeReset(weekly)}</p>
      <div class="challenge-biome" style="--accent:${biome.accent}"><span>${biome.i}</span><div><b>${biome.n}</b><small>Featured arena</small></div></div>
      <div class="challenge-mods">${mods.map(m => `<div class="challenge-mod"><span>${m.i}</span><div><b>${m.n}</b><small>${m.desc}</small></div></div>`).join('')}</div>
      <p class="challenge-tip">Every player gets the same seed. Chase a personal best, complete quests, and climb the local leaderboard.</p>
      <div class="challenge-actions"><button class="btn" id="challenge-cancel">← Back</button><button class="btn primary" id="challenge-start">⚔️ Enter Arena</button></div>`;
    this.el.challenge_modal.classList.add('show');
    this.el.challenge_panel.querySelector('#challenge-cancel').onclick = () => this.el.challenge_modal.classList.remove('show');
    this.el.challenge_panel.querySelector('#challenge-start').onclick = () => { this.el.challenge_modal.classList.remove('show'); this.startRun(weekly ? { weekly: true } : { daily: true }); };
    SM.Audio.sfx('event');
  },
  nextChallengeReset(weekly) {
    return SM.Quests.nextReset(weekly);
  },

  /* ---------------- START RUN ---------------- */
  startRun(opts = {}) {
    // Play is a user gesture, so browsers permit the lobby to become a true borderless fullscreen game.
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    SM.Audio.init(); SM.Audio.resume();
    const save = SM.Save.data;
    let o = { char: opts.char || save.selectedChar };
    if (opts.quick) {
      o.char = pick2(save.unlockedChars);
      o.biome = Math.floor(Math.random() * SM.BIOMES.length);
    }
    if (opts.daily || opts.weekly) {
      const q = SM.Quests;
      const ch = q.getChallenge(opts.weekly ? 'weekly' : 'daily');
      o.seed = ch.seed;
      o.modifiers = ch.mods;
      o.biome = ch.biome;
    }
    SM.Game.newRun(o);
    SM.Audio.startMusic();
    this.showScreen(null);
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    this.el.hud.classList.remove('hidden');
    this.el.gameover.classList.remove('show');
    this._lastHud = {};
    this.toast(`${SM.CHARACTER_MAP[o.char].i} ${SM.CHARACTER_MAP[o.char].n}`, 'Run started — survive!');
  },
  onRunStart(run) {
    this._lastHud = {};
  },

  /* ---------------- HUD ---------------- */
  updateHUD(run, dt) {
    if (!run) return;
    const p = run.player, e = this.el;
    const hpFrac = clamp(p.hp / p.maxHp, 0, 1);
    e.hp_fill.style.width = (hpFrac * 100) + '%';
    const shMax = Math.max(1, run.stats.shield);
    e.shield_fill.style.width = (clamp((p.shield || 0) / shMax, 0, 1) * 100) + '%';
    e.xp_fill.style.width = (clamp(run.xp / run.xpNext, 0, 1) * 100) + '%';
    const setTxt = (el, v) => { if (el.__v !== v) { el.__v = v; el.textContent = v; } };
    setTxt(e.hud_level, 'Lv ' + run.level);
    setTxt(e.hud_time, fmtTime(run.time));
    setTxt(e.hud_gold, '💰 ' + fmt(run.gold));
    setTxt(e.hud_kills, '☠ ' + fmt(run.kills));
    setTxt(e.hud_wave, 'Wave ' + run.wave);
    // weapons
    const wk = run.weapons.map(w => w.def.id + w.level + (w.path || '')).join(',');
    if (e.hud_weapons.__v !== wk) {
      e.hud_weapons.__v = wk;
      e.hud_weapons.innerHTML = run.weapons.map(w => {
        const evolved = w.path ? ' evolved' : '';
        return `<div class="wicon${evolved}" style="border-color:${w.path ? SM.Game.elementColor(w.path === 'a' ? w.def.pa.e : w.def.pb.e) : w.def.c}" title="${SM.Game.weaponName(w)} — Lv ${w.level}">${w.def.i}<span>${w.level}</span></div>`;
      }).join('');
    }
    // boss bar
    if (run.boss && run.boss.state === 'fight') {
      e.bossbar.classList.add('show');
      e.bossbar_fill.style.width = (clamp(run.boss.hp / run.boss.maxHp, 0, 1) * 100) + '%';
      setTxt(e.bossbar_name, `${run.boss.def.i} ${run.boss.def.n}${run.boss.enraged ? ' 😡' : ''}`);
      e.bossbar_fill.classList.toggle('enrage', !!run.boss.enraged);
    } else e.bossbar.classList.remove('show');
    // event timer
    if (run.event) {
      e.event_banner.classList.add('show');
      setTxt(e.event_name, run.event.def.n);
      e.event_timer_fill.style.width = (clamp(run.event.t / run.event.def.dur, 0, 1) * 100) + '%';
    } else e.event_banner.classList.remove('show');
    // pause button visibility on touch
  },

  /* ---------------- LEVEL UP ---------------- */
  showLevelUp(choices, run, boosted) {
    const e = this.el;
    e.levelup.classList.add('show');
    e.levelup.querySelector('.lu-title').textContent = boosted ? '🎁 BONUS REWARD!' : '⬆️ LEVEL UP!';
    e.levelup_reroll.textContent = `🎲 Reroll (${run.rerollsLeft})`;
    e.levelup_reroll.disabled = (run.rerollsLeft || 0) <= 0;
    e.levelup_cards.innerHTML = choices.map((up, i) => {
      const r = SM.RARITIES[up.rarity] || SM.RARITIES.common;
      const cls = up.isCurse ? 'curse' : up.rarity + (r.rainbow ? ' rainbow' : '');
      return `<div class="card ${cls}" data-idx="${i}" style="--rc:${r.c};--rg:${r.glow}">
        <div class="card-rarity">${up.isCurse ? '⚠️ CURSE' : r.n}</div>
        <div class="card-icon">${up.i}</div>
        <div class="card-name">${up.n}</div>
        <div class="card-desc">${up.desc}</div>
      </div>`;
    }).join('');
    this._choices = choices;
    e.levelup_cards.querySelectorAll('.card').forEach(c => {
      c.addEventListener('click', () => {
        const up = this._choices[+c.dataset.idx];
        SM.Game.chooseUpgrade(up);
      });
      c.addEventListener('mouseenter', () => SM.Audio.sfx('hover'));
    });
  },
  hideLevelUp() {
    this.el.levelup.classList.remove('show');
  },

  /* ---------------- BOSS ---------------- */
  showBossIntro(def) {
    const e = this.el.boss_intro;
    e.innerHTML = `
      <div class="bi-icon">${def.i}</div>
      <div class="bi-warn">⚠ WARNING ⚠</div>
      <div class="bi-name" style="color:${def.c}">${def.n}</div>
      <div class="bi-title">${def.title}</div>
      <div class="bi-line">"${def.line}"</div>`;
    e.classList.add('show');
    setTimeout(() => e.classList.remove('show'), 2400);
  },
  showBossBar() { this.el.bossbar.classList.add('show'); },
  hideBossBar() { this.el.bossbar.classList.remove('show'); },

  /* ---------------- EVENT BANNER ---------------- */
  showEventBanner(ev) {},
  hideEventBanner() { this.el.event_banner.classList.remove('show'); },

  /* ---------------- BLESSING ---------------- */
  showBlessing(opts) {
    const e = this.el.blessing;
    this.el.blessing_cards.innerHTML = opts.map((b, i) => `
      <div class="card divine" data-idx="${i}" style="--rc:#ffd94a;--rg:rgba(255,217,74,.8)">
        <div class="card-rarity">😇 BLESSING</div>
        <div class="card-icon">${b.i}</div>
        <div class="card-name">${b.n}</div>
        <div class="card-desc">${b.desc}</div>
      </div>`).join('');
    e.classList.add('show');
    this.el.blessing_cards.querySelectorAll('.card').forEach(c => {
      c.addEventListener('click', () => SM.Game.chooseBlessing(opts[+c.dataset.idx]));
    });
  },

  /* ---------------- MERCHANT ---------------- */
  showMerchant(offers, gold) {
    const e = this.el.merchant;
    this._offers = offers;
    this.el.merchant_cards.innerHTML = `
      <div class="merch-gold">Your gold: 💰 <b>${fmt(gold)}</b></div>
      <div class="merch-row">` + offers.map((up, i) => {
        const r = SM.RARITIES[up.rarity] || SM.RARITIES.common;
        return `<div class="card ${up.rarity}" data-idx="${i}" style="--rc:${r.c};--rg:${r.glow}">
          <div class="card-rarity">${r.n}</div>
          <div class="card-icon">${up.i}</div>
          <div class="card-name">${up.n}</div>
          <div class="card-desc">${up.desc}</div>
          <div class="card-cost">💰 ${fmt(up.cost)}</div>
        </div>`;
      }).join('') + `</div>
      <button class="btn primary" id="btn-merch-leave">Leave Shop</button>`;
    e.classList.add('show');
    this.el.merchant_cards.querySelectorAll('.card').forEach(c => {
      c.addEventListener('click', () => {
        const up = this._offers[+c.dataset.idx];
        if (SM.Game.buyOffer(up)) {
          this.el.merchant.classList.remove('show');
          this.toast('🧙 Purchased!', up.n);
        } else this.toast('💰 Not enough gold!', 'Defeat more enemies');
      });
    });
    document.getElementById('btn-merch-leave').addEventListener('click', () => {
      SM.Game.overlay = null;
      e.classList.remove('show');
    });
  },
  hideOverlay(name) {
    if (name === 'blessing') this.el.blessing.classList.remove('show');
    if (name === 'merchant') this.el.merchant.classList.remove('show');
  },

  /* ---------------- PAUSE / GAME OVER ---------------- */
  setPause(on) {
    this.el.pause_menu.classList.toggle('show', on);
  },
  showGameOver(run, newAch) {
    const e = this.el;
    e.hud.classList.add('hidden');
    e.pause_menu.classList.remove('show');
    this.hideLevelUp();
    const st = run;
    const surv = run.time >= 600;
    e.gameover.querySelector('.go-title').textContent = surv ? '🏆 IMPRESSIVE RUN!' : '💀 YOU DIED';
    e.gameover_body.innerHTML = `
      <div class="go-grid">
        <div><span>⏱️ Survived</span><b>${fmtTime(run.time)}</b></div>
        <div><span>🔮 Level</span><b>${run.level}</b></div>
        <div><span>☠️ Kills</span><b>${fmt(run.kills)}</b></div>
        <div><span>👹 Bosses</span><b>${run.bossKills}</b></div>
        <div><span>🟣 Elites</span><b>${run.eliteKills}</b></div>
        <div><span>💥 Damage</span><b>${fmt(run.damageDone)}</b></div>
        <div><span>💰 Gold</span><b>+${fmt(run.gold)}</b></div>
        <div><span>💎 Gems</span><b>+${run.gems}</b></div>
        <div><span>🌊 Wave</span><b>${run.wave}</b></div>
        <div><span>🧬 Evolutions</span><b>${(run.weapons.filter(w => w.path).length)}</b></div>
      </div>
      ${newAch && newAch.length ? `<div class="go-ach"><h3>🏅 Achievements Unlocked!</h3>${newAch.map(a => `<div class="go-ach-item">${a.i} <b>${a.n}</b> — +${a.gold}💰 +${a.gems}💎</div>`).join('')}</div>` : ''}
    `;
    e.gameover.classList.add('show');
    if (surv) this.confetti(60);
  },

  /* ---------------- BANNER & TOASTS ---------------- */
  banner(title, sub, color) {
    const e = this.el.banner;
    this.el.banner_title.textContent = title;
    this.el.banner_sub.textContent = sub || '';
    e.style.setProperty('--bc', color || '#ffd24a');
    e.classList.remove('show');
    void e.offsetWidth;
    e.classList.add('show');
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => e.classList.remove('show'), 2600);
  },
  toast(title, sub, icon) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<div class="toast-t">${title}</div><div class="toast-s">${sub || ''}</div>`;
    this.el.toasts.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3600);
    if (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
  },
  chestFx(c) {
    this.confetti(24, c.c);
  },
  confetti(n, color) {
    const layer = this.el.confetti_layer;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div');
      p.className = 'confetti';
      const hue = Math.floor(Math.random() * 360);
      p.style.background = color && color !== 'rainbow' ? color : `hsl(${hue},90%,60%)`;
      p.style.left = (30 + Math.random() * 40) + '%';
      p.style.setProperty('--dx', (Math.random() * 300 - 150) + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      p.style.animationDelay = (Math.random() * 0.2) + 's';
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1800);
    }
  },

  /* ---------------- CURRENCY ---------------- */
  currencyHTML() {
    const s = SM.Save.data;
    return `💰 <b>${fmt(s.gold)}</b> &nbsp; 💎 <b>${fmt(s.gems)}</b>`;
  },
  refreshMenu() {
    this.el.menu_currency.innerHTML = this.currencyHTML();
    const s = SM.Save.data;
    const best = s.stats.bestTime;
    const bestEl = document.getElementById('menu-best');
    if (bestEl) bestEl.innerHTML = `${best > 0 ? fmtTime(best) : '—'} · ${fmt(s.stats.kills)} kills`;
    const levelEl = document.getElementById('menu-level');
    if (levelEl) levelEl.textContent = s.stats.bestLevel || 1;
    const charEl = document.getElementById('menu-char');
    const ch = SM.CHARACTER_MAP[s.selectedChar];
    const pet = SM.PET_MAP[s.selectedPet];
    if (charEl) charEl.textContent = `${ch.i} ${ch.n}${pet ? '  ·  ' + pet.i + ' ' + pet.n : ''}`;
  },

  /* ---------------- MENU BUILD ---------------- */
  buildMenu() {
    const m = document.getElementById('menu-buttons');
    const btns = [
      ['btn-play', '▶ Play', 'primary'],
      ['btn-quick', '⚡ Quick Play', ''],
      ['btn-daily', '📅 Daily Challenge', ''],
      ['btn-weekly', '🗓️ Weekly Challenge', ''],
      [null, '🦸 Characters', '', 'characters'],
      [null, '⚔️ Weapons', '', 'weapons'],
      [null, '🎒 Armory', '', 'inventory'],
      [null, '🐾 Pets', '', 'pets'],
      [null, '🌳 Skill Tree', '', 'skills'],
      [null, '🧴 Cosmetics', '', 'cosmetics'],
      [null, '🛒 Shop', '', 'shop'],
      [null, '📜 Quests', '', 'quests'],
      [null, '🏅 Achievements', '', 'achievements'],
      [null, '🏆 Leaderboards', '', 'leaderboards'],
      [null, '📊 Statistics', '', 'stats'],
      [null, '⚙️ Settings', '', 'settings'],
      [null, '📰 Patch Notes', '', 'patchnotes'],
      [null, '💠 Credits', '', 'credits']
    ];
    const button = b => `<button class="btn ${b[2]}" ${b[0] ? 'id="' + b[0] + '"' : ''} ${b[3] ? 'data-nav="' + b[3] + '"' : ''}>${b[1]}</button>`;
    const group = (label, items, cls = '') => `<div class="menu-section ${cls}"><div class="menu-section-title">${label}</div><div class="menu-section-grid">${items.map(button).join('')}</div></div>`;
    m.innerHTML = `<div class="menu-primary">${button(btns[0])}</div>
      ${group('PLAY MODES', btns.slice(1, 4), 'play-modes')}
      ${group('COLLECTION', btns.slice(4, 10), 'collection')}
      ${group('PROGRESSION & COMMUNITY', btns.slice(10, 15), 'progression')}
      ${group('SYSTEM', btns.slice(15), 'system')}`;
    this.bindGlobal2(m);
  },
  bindGlobal2(root) {
    root.querySelectorAll('[data-nav]').forEach(b => {
      b.addEventListener('click', () => this.showScreen(b.dataset.nav));
      b.addEventListener('mouseenter', () => SM.Audio.sfx('hover'));
    });
    const bind = (id, fn) => { const e = root.querySelector('#' + id); if (e) e.addEventListener('click', fn); };
    bind('btn-play', () => this.startRun());
    bind('btn-quick', () => this.startRun({ quick: true }));
    bind('btn-daily', () => this.showChallenge('daily'));
    bind('btn-weekly', () => this.showChallenge('weekly'));
  },

  /* ---------------- INVENTORY / ARMORY ---------------- */
  buildInventory() {
    const save = SM.Save.data, body = document.getElementById('inventory-body');
    const unlocked = new Set(save.unlockedWeapons || SM.WEAPONS.map(w => w.id));
    document.getElementById('inventory-count').textContent = `${unlocked.size} / ${SM.WEAPONS.length} discovered`;
    const selected = SM.WEAPON_MAP[SM.CHARACTER_MAP[save.selectedChar].weapon];
    body.innerHTML = `<div class="armory-hero"><div class="armory-orb">${selected.i}</div><div><div class="armory-kicker">EQUIPPED STARTER</div><h3>${selected.n}</h3><p>${selected.desc}</p></div></div>
      <div class="armory-filter"><b>COLLECTION</b><span>Every weapon evolves through eight levels and branches into two endgame paths.</span></div>
      <div class="armory-grid">${SM.WEAPONS.map((w, i) => `<div class="armory-item ${unlocked.has(w.id) ? '' : 'locked'}" style="--wc:${w.c}"><span class="armory-index">${String(i + 1).padStart(2, '0')}</span><span class="armory-icon">${w.i}</span><b>${w.n}</b><small>${unlocked.has(w.id) ? 'DISCOVERED' : 'LOCKED'}</small></div>`).join('')}</div>`;
  },

  /* ---------------- CHARACTERS ---------------- */
  buildCharacters() {
    const save = SM.Save.data;
    const g = document.getElementById('char-grid');
    document.getElementById('char-currency').innerHTML = this.currencyHTML();
    g.innerHTML = SM.CHARACTERS.map(c => {
      const owned = save.unlockedChars.includes(c.id);
      const sel = save.selectedChar === c.id;
      let lockTxt = '';
      if (!owned) {
        if (c.unlock.type === 'gold') lockTxt = `💰 ${fmt(c.unlock.cost)}`;
        else if (c.unlock.type === 'ach') {
          const a = SM.ACH_MAP[c.unlock.ach];
          lockTxt = `🔒 ${a ? a.n : 'Achievement'}`;
        }
      }
      return `<div class="char-card ${owned ? '' : 'locked'} ${sel ? 'selected' : ''}" data-id="${c.id}" style="--cc:${c.c}">
        <div class="char-i">${c.i}</div>
        <div class="char-n">${c.n}</div>
        <div class="char-d">${c.desc}</div>
        <div class="char-p">✨ ${c.passive}</div>
        <div class="char-w">Weapon: ${SM.WEAPON_MAP[c.weapon].i} ${SM.WEAPON_MAP[c.weapon].n}</div>
        ${!owned ? `<div class="char-lock">${lockTxt}</div>` : sel ? `<div class="char-sel">✔ SELECTED</div>` : `<div class="char-sel2">Tap to select</div>`}
      </div>`;
    }).join('');
    g.querySelectorAll('.char-card').forEach(el => {
      el.addEventListener('click', () => {
        const c = SM.CHARACTER_MAP[el.dataset.id];
        if (save.unlockedChars.includes(c.id)) {
          save.selectedChar = c.id;
          SM.Save.dirty = true; SM.Save.save();
          SM.Audio.sfx('buy');
          this.buildCharacters();
          return;
        }
        if (c.unlock.type === 'gold') {
          if (save.gold >= c.unlock.cost) {
            save.gold -= c.unlock.cost;
            save.unlockedChars.push(c.id);
            save.selectedChar = c.id;
            SM.Save.dirty = true; SM.Save.save();
            SM.Audio.sfx('achievement');
            this.toast('🦸 Hero Unlocked!', c.n);
            this.confetti(40, c.c);
            this.buildCharacters();
          } else { SM.Audio.sfx('error'); this.toast('💰 Not enough gold', `Need ${fmt(c.unlock.cost)}`); }
        } else {
          SM.Audio.sfx('error');
          this.toast('🔒 Locked', 'Complete the required achievement');
        }
      });
      el.addEventListener('mouseenter', () => SM.Audio.sfx('hover'));
    });
  },

  /* ---------------- WEAPONS CODEX ---------------- */
  buildWeapons() {
    const g = document.getElementById('weapon-grid');
    g.innerHTML = SM.WEAPONS.map(w => {
      const evoNames = w.evo || [1, 2, 3, 4, 5, 6, 7, 8].map((l, i) => ['', 'Steel ', 'Enchanted ', 'Runic ', 'Dragon ', 'Celestial ', 'Galactic ', 'Infinite '][i] + w.n);
      return `<div class="wpn-card" style="--wc:${w.c}">
        <div class="wpn-head">${w.i} <b>${w.n}</b></div>
        <div class="wpn-desc">${w.desc}</div>
        <div class="wpn-evo"><span>Evolutions:</span> ${evoNames.join(' → ')}</div>
        <div class="wpn-paths">
          <div class="wpn-path" style="--pc:${SM.Game.elementColor(w.pa.e)}">🧬 Lv8 Path A: <b>${w.pa.n} ${w.n}</b> <em>(${w.pa.e})</em></div>
          <div class="wpn-path" style="--pc:${SM.Game.elementColor(w.pb.e)}">🧬 Lv8 Path B: <b>${w.pb.n} ${w.n}</b> <em>(${w.pb.e})</em></div>
        </div>
      </div>`;
    }).join('');
  },

  /* ---------------- PETS ---------------- */
  buildPets() {
    const save = SM.Save.data;
    document.getElementById('pet-currency').innerHTML = this.currencyHTML();
    const g = document.getElementById('pet-grid');
    g.innerHTML = SM.PETS.map(p => {
      const owned = save.unlockedPets.includes(p.id);
      const sel = save.selectedPet === p.id;
      return `<div class="pet-card ${owned ? '' : 'locked'} ${sel ? 'selected' : ''}" data-id="${p.id}" style="--pc:${p.c}">
        <div class="pet-i">${p.i}</div>
        <div class="pet-n">${p.n}</div>
        <div class="pet-d">${p.desc}</div>
        ${!owned ? `<div class="char-lock">💰 ${fmt(p.unlock.cost)}</div>` : sel ? `<div class="char-sel">✔ ACTIVE</div>` : `<div class="char-sel2">Tap to select</div>`}
      </div>`;
    }).join('');
    g.querySelectorAll('.pet-card').forEach(el => {
      el.addEventListener('click', () => {
        const p = SM.PET_MAP[el.dataset.id];
        if (save.unlockedPets.includes(p.id)) {
          save.selectedPet = p.id; SM.Save.dirty = true; SM.Save.save();
          SM.Audio.sfx('buy'); this.buildPets(); return;
        }
        if (save.gold >= p.unlock.cost) {
          save.gold -= p.unlock.cost;
          save.unlockedPets.push(p.id);
          save.selectedPet = p.id;
          SM.Save.dirty = true; SM.Save.save();
          SM.Audio.sfx('achievement');
          this.toast('🐾 Pet Unlocked!', p.n);
          this.confetti(30, p.c);
          this.buildPets();
        } else { SM.Audio.sfx('error'); this.toast('💰 Not enough gold', `Need ${fmt(p.unlock.cost)}`); }
      });
      el.addEventListener('mouseenter', () => SM.Audio.sfx('hover'));
    });
  },

  /* ---------------- SKILL TREE ---------------- */
  buildSkills() {
    const save = SM.Save.data;
    document.getElementById('skill-currency').innerHTML = this.currencyHTML();
    const g = document.getElementById('skill-grid');
    g.innerHTML = SM.SKILLS.map(sk => {
      const rank = save.skills[sk.id] || 0;
      const maxed = rank >= sk.max;
      const cost = maxed ? 0 : sk.cost(rank);
      const afford = save.gold >= cost;
      return `<div class="skill-card ${maxed ? 'maxed' : ''}" data-id="${sk.id}">
        <div class="skill-head">${sk.i} <b>${sk.n}</b></div>
        <div class="skill-desc">${sk.desc}</div>
        <div class="skill-rank">${'▮'.repeat(rank)}${'▯'.repeat(sk.max - rank)} ${rank}/${sk.max}</div>
        <div class="skill-cost">${maxed ? '✔ MAXED' : `💰 ${fmt(cost)}${afford ? '' : ' (need more)'}`}</div>
      </div>`;
    }).join('');
    g.querySelectorAll('.skill-card').forEach(el => {
      el.addEventListener('click', () => {
        const sk = SM.SKILL_MAP[el.dataset.id];
        const rank = save.skills[sk.id] || 0;
        if (rank >= sk.max) return;
        const cost = sk.cost(rank);
        if (save.gold >= cost) {
          save.gold -= cost;
          save.skills[sk.id] = rank + 1;
          SM.Save.dirty = true; SM.Save.save();
          SM.Audio.sfx('buy');
          this.toast('🌳 Skill Upgraded!', `${sk.n} → ${rank + 1}`);
          this.buildSkills();
        } else { SM.Audio.sfx('error'); this.toast('💰 Not enough gold', `Need ${fmt(cost)}`); }
      });
      el.addEventListener('mouseenter', () => SM.Audio.sfx('hover'));
    });
  },

  /* ---------------- COSMETICS ---------------- */
  buildCosmetics() {
    const save = SM.Save.data;
    document.getElementById('cosm-currency').innerHTML = this.currencyHTML();
    const sec = (title, items, ownedKey, selKey, kind) => `
      <h3>${title}</h3>
      <div class="cosm-row">${items.map(it => {
        const owned = save[ownedKey].includes(it.id);
        const sel = save[selKey] === it.id;
        const preview = it.i || (it.c ? `<span class="cosm-swatch" style="background:${it.c === 'rainbow' ? 'linear-gradient(90deg,red,orange,yellow,green,blue,violet)' : it.c}"></span>` : '—');
        return `<div class="cosm-item ${sel ? 'selected' : ''} ${owned ? '' : 'locked'}" data-kind="${kind}" data-id="${it.id}">
          <div class="cosm-prev">${preview}</div>
          <div class="cosm-n">${it.n}</div>
          <div class="cosm-cost">${owned ? (sel ? '✔' : 'Select') : `💰 ${fmt(it.cost)}`}</div>
        </div>`;
      }).join('')}</div>`;
    document.getElementById('cosm-body').innerHTML =
      sec('🎨 Player Skins', SM.SKINS, 'skins', 'selectedSkin', 'skin') +
      sec('✨ Trails', SM.TRAILS, 'trails', 'selectedTrail', 'trail') +
      sec('🎩 Hats', SM.HATS, 'hats', 'selectedHat', 'hat');
    document.getElementById('cosm-body').querySelectorAll('.cosm-item').forEach(el => {
      el.addEventListener('click', () => {
        const kind = el.dataset.kind, id = el.dataset.id;
        const list = kind === 'skin' ? SM.SKINS : kind === 'trail' ? SM.TRAILS : SM.HATS;
        const it = list.find(x => x.id === id);
        const ownedKey = kind === 'skin' ? 'skins' : kind === 'trail' ? 'trails' : 'hats';
        const selKey = kind === 'skin' ? 'selectedSkin' : kind === 'trail' ? 'selectedTrail' : 'selectedHat';
        if (save[ownedKey].includes(id)) {
          save[selKey] = id; SM.Save.dirty = true; SM.Save.save();
          SM.Audio.sfx('buy'); this.buildCosmetics(); return;
        }
        if (save.gold >= it.cost) {
          save.gold -= it.cost;
          save[ownedKey].push(id);
          save[selKey] = id;
          SM.Save.dirty = true; SM.Save.save();
          SM.Audio.sfx('achievement');
          this.toast('🧴 Cosmetic Unlocked!', it.n);
          this.confetti(24, it.c);
          this.buildCosmetics();
        } else { SM.Audio.sfx('error'); this.toast('💰 Not enough gold', `Need ${fmt(it.cost)}`); }
      });
    });
  },

  /* ---------------- SHOP ---------------- */
  buildShop() {
    const save = SM.Save.data;
    document.getElementById('shop-currency').innerHTML = this.currencyHTML();
    const box = document.getElementById('shop-body');
    const allCos = [...SM.TRAILS.slice(1), ...SM.HATS.slice(1), ...SM.SKINS.slice(1)];
    box.innerHTML = `
      <div class="shop-hero">
        <h3>🎁 Mystery Box</h3>
        <p>Contains a random cosmetic you don't own. Duplicates convert to 200💰.</p>
        <button class="btn primary" id="btn-mystery">Open Mystery Box — 💎 50</button>
      </div>
      <div class="shop-hero">
        <h3>💰 Gem Bundles</h3>
        <p>Earn gems from achievements and quests — everything is obtainable through gameplay. No pay-to-win, ever.</p>
        <button class="btn" id="btn-gembundle">Watch the void convert 5000💰 → 💎 10</button>
      </div>
      <div class="shop-hero">
        <h3>🚀 Boosters (this run only)</h3>
        <p>Boosters are free and cosmetic-level only: start your next run with a headstart of XP.</p>
        <button class="btn" id="btn-booster">+25% XP next run — 💰 1000</button>
      </div>`;
    document.getElementById('btn-mystery').addEventListener('click', () => {
      if (save.gems < 50) { SM.Audio.sfx('error'); this.toast('💎 Not enough gems', 'Earn gems from achievements & quests'); return; }
      save.gems -= 50;
      const owned = new Set([...save.trails, ...save.hats, ...save.skins]);
      const pool = allCos.filter(c => !owned.has(c.id));
      if (pool.length === 0) { save.gold += 200; SM.Save.save(); this.toast('🎁 All cosmetics owned!', '+200💰 refund'); this.buildShop(); return; }
      const win = pool[Math.floor(Math.random() * pool.length)];
      if (SM.TRAILS.includes(win)) save.trails.push(win.id);
      else if (SM.HATS.includes(win)) save.hats.push(win.id);
      else save.skins.push(win.id);
      SM.Save.dirty = true; SM.Save.save();
      SM.Audio.sfx('chest');
      this.confetti(50, win.c);
      this.toast('🎁 Mystery Box: ' + win.n, 'New cosmetic unlocked!');
      this.buildShop();
    });
    document.getElementById('btn-gembundle').addEventListener('click', () => {
      if (save.gold < 5000) { SM.Audio.sfx('error'); this.toast('💰 Not enough gold', 'Need 5000'); return; }
      save.gold -= 5000; save.gems += 10;
      SM.Save.dirty = true; SM.Save.save();
      SM.Audio.sfx('buy');
      this.toast('💎 +10 Gems', 'The void is pleased');
      this.buildShop();
    });
    document.getElementById('btn-booster').addEventListener('click', () => {
      if (save.gold < 1000) { SM.Audio.sfx('error'); this.toast('💰 Not enough gold', 'Need 1000'); return; }
      save.gold -= 1000; save._booster = true;
      SM.Save.dirty = true; SM.Save.save();
      SM.Audio.sfx('buy');
      this.toast('🚀 Booster armed!', '+25% XP on your next run');
      this.buildShop();
    });
  },

  /* ---------------- ACHIEVEMENTS ---------------- */
  buildAchievements() {
    const save = SM.Save.data;
    const g = document.getElementById('ach-grid');
    const done = Object.values(save.achievements).filter(a => a.c).length;
    document.getElementById('ach-count').textContent = `${done} / ${SM.ACHIEVEMENTS.length} unlocked`;
    g.innerHTML = SM.ACHIEVEMENTS.map(a => {
      const rec = save.achievements[a.id] || { p: 0, c: false };
      const prog = clamp(rec.c ? a.goal : (SM.Save.data.stats[a.key] || 0), 0, a.goal);
      const pct = clamp(prog / a.goal * 100, 0, 100);
      return `<div class="ach-card ${rec.c ? 'done' : ''}">
        <div class="ach-head">${a.i} <b>${a.n}</b></div>
        <div class="ach-desc">${a.desc}</div>
        <div class="ach-bar"><div style="width:${pct}%"></div></div>
        <div class="ach-prog">${fmt(Math.min(prog, a.goal))} / ${fmt(a.goal)} · Reward: ${a.gold}💰 ${a.gems}💎</div>
      </div>`;
    }).join('');
  },

  /* ---------------- STATS ---------------- */
  buildStats() {
    const s = SM.Save.data.stats;
    const fav = (obj) => {
      let bk = '—', bv = 0;
      for (const k in obj) if (obj[k] > bv) { bv = obj[k]; bk = k; }
      return bk;
    };
    const favW = fav(s.weaponKills || {});
    const favWDef = SM.WEAPON_MAP[favW];
    const favH = SM.CHARACTER_MAP[fav(s.heroRuns || {})];
    const favP = SM.PET_MAP[fav(s.petRuns || {})];
    const topUpg = fav(s.upgradeUse || {});
    const rows = [
      ['🎮 Runs Played', fmt(s.runs)],
      ['⏱️ Total Play Time', fmtTime(s.totalPlayTime)],
      ['🏆 Longest Run', fmtTime(s.bestTime)],
      ['🌊 Highest Wave', s.bestWave || 1],
      ['🔮 Highest Level', s.bestLevel || 1],
      ['💥 Highest Damage (run)', fmt(s.bestDamage)],
      ['☠️ Enemies Killed', fmt(s.kills)],
      ['👹 Bosses Defeated', fmt(s.bosses)],
      ['🟣 Elites Defeated', fmt(s.elites)],
      ['💰 Total Gold Earned', fmt(s.totalGold)],
      ['🔮 Total XP Collected', fmt(s.totalXp)],
      ['🎯 Critical Hits', fmt(s.crits)],
      ['🎁 Chests Opened', fmt(s.chests)],
      ['🧬 Weapon Evolutions', fmt(s.evos || 0)],
      ['👣 Distance Traveled', fmt(s.distance) + ' m'],
      ['⚔️ Favorite Weapon', favWDef ? favWDef.i + ' ' + favWDef.n : '—'],
      ['🦸 Favorite Hero', favH ? favH.i + ' ' + favH.n : '—'],
      ['🐾 Favorite Pet', favP ? favP.i + ' ' + favP.n : '—'],
      ['⬆️ Most Used Upgrade', topUpg === '—' ? '—' : topUpg]
    ];
    document.getElementById('stats-body').innerHTML = rows.map(r => `<div class="stat-row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
  },

  /* ---------------- SETTINGS ---------------- */
  buildSettings() {
    const st = SM.settings;
    const b = document.getElementById('settings-body');
    const slider = (key, label, min, max, step, fmtFn) => `
      <div class="set-row"><span>${label}</span>
        <input type="range" data-set="${key}" min="${min}" max="${max}" step="${step}" value="${st[key]}">
        <b class="set-val">${fmtFn ? fmtFn(st[key]) : Math.round(st[key] * 100) + '%'}</b>
      </div>`;
    const toggle = (key, label) => `
      <div class="set-row"><span>${label}</span>
        <label class="switch"><input type="checkbox" data-tog="${key}" ${st[key] ? 'checked' : ''}><i></i></label>
      </div>`;
    const select = (key, label, opts) => `
      <div class="set-row"><span>${label}</span>
        <select data-sel="${key}">${opts.map(o => `<option value="${o[0]}" ${st[key] == o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
      </div>`;
    b.innerHTML = `
      <h3>🔊 Audio</h3>
      ${slider('masterVol', 'Master Volume', 0, 1, 0.05)}
      ${slider('musicVol', 'Music', 0, 1, 0.05)}
      ${slider('sfxVol', 'Sound Effects', 0, 1, 0.05)}
      <h3>🎨 Graphics</h3>
      ${select('quality', 'Graphics Quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}
      ${select('particles', 'Particle Amount', [[0.3, 'Low'], [0.6, 'Medium'], [1, 'High']])}
      ${select('fpsLimit', 'FPS Limit', [[30, '30'], [60, '60'], [120, '120']])}
      <h3>🕹️ Gameplay & Accessibility</h3>
      ${toggle('screenShake', 'Screen Shake')}
      ${toggle('damageNumbers', 'Damage Numbers')}
      ${toggle('healthBars', 'Enemy Health Bars')}
      ${toggle('colorblind', 'Colorblind Mode (high contrast)')}
      ${toggle('autosave', 'Autosave (every 5s)')}
      <h3>💾 Save Data</h3>
      <div class="set-row"><span>Manual save</span><button class="btn small" id="btn-save-now">Save Now</button></div>
      <div class="set-row"><span>Cloud save (export)</span><button class="btn small" id="btn-export">Export</button></div>
      <div class="set-row"><span>Import save</span><button class="btn small" id="btn-import">Import</button></div>
      <div class="set-row danger"><span>Reset all progress</span><button class="btn small danger" id="btn-reset">Reset</button></div>
    `;
    b.querySelectorAll('[data-set]').forEach(inp => {
      inp.addEventListener('input', () => {
        const k = inp.dataset.set;
        st[k] = parseFloat(inp.value);
        inp.parentElement.querySelector('.set-val').textContent = (k === 'fpsLimit') ? inp.value : Math.round(st[k] * 100) + '%';
        this.applySettings();
      });
    });
    b.querySelectorAll('[data-tog]').forEach(inp => {
      inp.addEventListener('change', () => { st[inp.dataset.tog] = inp.checked; this.applySettings(); });
    });
    b.querySelectorAll('[data-sel]').forEach(inp => {
      inp.addEventListener('change', () => {
        const k = inp.dataset.sel;
        st[k] = k === 'fpsLimit' ? parseInt(inp.value) : (isNaN(parseFloat(inp.value)) ? inp.value : parseFloat(inp.value));
        this.applySettings();
      });
    });
    document.getElementById('btn-save-now').addEventListener('click', () => { SM.Save.save(); SM.Audio.sfx('buy'); this.toast('💾 Saved!', 'Progress secured'); });
    document.getElementById('btn-export').addEventListener('click', () => {
      const code = SM.Save.export();
      navigator.clipboard && navigator.clipboard.writeText(code).catch(() => {});
      prompt('Copy this save code (also copied to clipboard):', code);
    });
    document.getElementById('btn-import').addEventListener('click', () => {
      const code = prompt('Paste your save code:');
      if (code && SM.Save.import(code)) { this.toast('💾 Imported!', 'Save loaded'); this.buildSettings(); }
      else if (code) { SM.Audio.sfx('error'); this.toast('❌ Import failed', 'Invalid save code'); }
    });
    document.getElementById('btn-reset').addEventListener('click', () => {
      if (confirm('Really reset ALL progress? This cannot be undone.')) {
        localStorage.removeItem('stickman_survival_arena_v1');
        SM.Save.load();
        this.toast('🗑️ Reset complete', 'Fresh start!');
        this.buildSettings();
      }
    });
  },
  applySettings() {
    const st = SM.settings;
    SM.Audio.vol.master = st.masterVol;
    SM.Audio.vol.music = st.musicVol;
    SM.Audio.vol.sfx = st.sfxVol;
    SM.Audio.applyVol();
    SM.Particles.quality = st.particles;
    document.body.classList.toggle('colorblind', !!st.colorblind);
    SM.Save.dirty = true;
    clearTimeout(this._setSaveT);
    this._setSaveT = setTimeout(() => SM.Save.save(), 600);
  },

  /* ---------------- QUESTS ---------------- */
  buildQuests() {
    const q = SM.Quests;
    q.ensure();
    const save = SM.Save.data;
    const render = (list, kind) => list.map(qd => {
      const done = qd.prog >= qd.goal;
      const claimed = qd.claimed;
      return `<div class="quest-card ${done ? 'done' : ''} ${claimed ? 'claimed' : ''}" data-kind="${kind}" data-id="${qd.id}">
        <div class="quest-head">${qd.i} <b>${qd.n}</b></div>
        <div class="quest-desc">${qd.desc}</div>
        <div class="ach-bar"><div style="width:${clamp(qd.prog / qd.goal * 100, 0, 100)}%"></div></div>
        <div class="quest-prog">${fmt(Math.min(qd.prog, qd.goal))} / ${fmt(qd.goal)} · ${qd.gold}💰 ${qd.gems}💎
          ${claimed ? ' ✔ Claimed' : done ? ' <button class="btn small primary quest-claim">Claim</button>' : ''}</div>
      </div>`;
    }).join('');
    const d = q.current();
    document.getElementById('quest-body').innerHTML = `
      <h3>📅 Daily Quests <small>(resets ${q.nextReset('daily')})</small></h3>
      <div class="quest-list">${render(d.daily, 'daily')}</div>
      <h3>🗓️ Weekly Quests <small>(resets ${q.nextReset('weekly')})</small></h3>
      <div class="quest-list">${render(d.weekly, 'weekly')}</div>`;
    document.querySelectorAll('.quest-claim').forEach(btn => {
      btn.addEventListener('click', ev => {
        ev.stopPropagation();
        const card = btn.closest('.quest-card');
        q.claim(card.dataset.kind, card.dataset.id);
        SM.Audio.sfx('achievement');
        this.toast('📜 Quest Complete!', 'Rewards collected');
        this.confetti(30);
        this.buildQuests();
      });
    });
  },

  /* ---------------- LEADERBOARDS ---------------- */
  buildLeaderboards() {
    const save = SM.Save.data;
    const weekSeed = Math.floor(Date.now() / (7 * 86400000));
    const rng = SM.util.makeRNG(weekSeed * 7919 + 13);
    const cats = [
      ['⏱️ Longest Survival', 'bestTime', v => fmtTime(v)],
      ['🌊 Highest Wave', 'bestWave', v => 'Wave ' + v],
      ['💥 Most Damage', 'bestDamage', v => fmt(v)],
      ['☠️ Most Kills', 'kills', v => fmt(v)],
      ['🔮 Highest Level', 'bestLevel', v => 'Lv ' + v]
    ];
    const name = 'You ⭐';
    document.getElementById('lb-body').innerHTML = cats.map(cat => {
      const [label, key, f] = cat;
      const entries = SM.BOT_NAMES.slice(0, 12).map((n, i) => {
        const base = (0.3 + rng() * 0.7);
        let v;
        if (key === 'bestTime') v = Math.floor(base * 2400);
        else if (key === 'bestWave') v = Math.floor(base * 40) + 1;
        else if (key === 'bestDamage') v = Math.floor(base * 8000000);
        else if (key === 'kills') v = Math.floor(base * 400000);
        else v = Math.floor(base * 90) + 5;
        return { n, v };
      });
      const pv = save.stats[key] || (key === 'bestWave' ? 1 : 0);
      entries.push({ n: name, v: pv, me: true });
      entries.sort((a, b) => b.v - a.v);
      return `<div class="lb-cat"><h3>${label}</h3>
        ${entries.slice(0, 13).map((en, i) => `<div class="lb-row ${en.me ? 'me' : ''}"><span class="lb-rank">${i + 1}</span><span class="lb-name">${en.n}</span><b>${f(en.v)}</b></div>`).join('')}
      </div>`;
    }).join('');
  },

  /* ---------------- PATCH NOTES ---------------- */
  buildPatchNotes() {
    document.getElementById('patch-body').innerHTML = SM.PATCH_NOTES.map(p => `
      <div class="patch-card">
        <h3>v${p.v} — ${p.title} <small>${p.date}</small></h3>
        ${p.newChars && p.newChars.length ? `<h4>🦸 New Heroes</h4><ul>${p.newChars.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${p.newWeapons && p.newWeapons.length ? `<h4>⚔️ New Weapons</h4><ul>${p.newWeapons.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${p.balance ? `<h4>⚖️ Balance</h4><ul>${p.balance.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${p.fixes ? `<h4>🐛 Fixes</h4><ul>${p.fixes.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${p.perf ? `<h4>🚀 Performance</h4><ul>${p.perf.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${p.events ? `<h4>🎉 Events</h4><ul>${p.events.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
        ${p.upcoming ? `<h4>🔮 Coming Soon</h4><ul>${p.upcoming.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      </div>`).join('');
  },
  showUpdatePopup() {
    const p = SM.PATCH_NOTES[0];
    const e = this.el.update_popup;
    e.innerHTML = `
      <div class="up-inner">
        <div class="up-badge">UPDATE</div>
        <h2>v${p.v} — ${p.title}</h2>
        <div class="up-date">${p.date}</div>
        <ul>
          <li>🦸 ${SM.CHARACTERS.length} unlockable heroes</li>
          <li>⚔️ ${SM.WEAPONS.length} weapons, each with 8 evolution tiers + dual evolution paths</li>
          <li>👹 ${SM.BOSSES.length} bosses with 3 phases + enrage</li>
          <li>🌍 ${SM.BIOMES.length} rotating biomes, ${SM.ENEMIES.length} enemy archetypes with unique AI</li>
          <li>🌳 Permanent skill tree · 🐾 pets · 📜 quests · 🏅 ${SM.ACHIEVEMENTS.length} achievements</li>
          <li>🎨 Cosmetics, curses, blessings, random events & more</li>
        </ul>
        <button class="btn primary" id="btn-up-close">Let's fight! ⚔️</button>
      </div>`;
    e.classList.add('show');
    document.getElementById('btn-up-close').addEventListener('click', () => {
      e.classList.remove('show');
      SM.Save.data.seenPatch = SM.VERSION;
      SM.Save.save();
    });
  }
};

function pick2(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
})();
