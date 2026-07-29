;(function(){
/* ============================================================
   STICKMAN SURVIVAL ARENA — ENGINE
   Utils, RNG, audio, input, particles, floaters, save system.
   ============================================================ */
window.SM = window.SM || {};

/* ---------------- MATH UTILS ---------------- */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
const angTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const fmt = n => {
  n = Math.floor(n);
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return n.toLocaleString();
};
const fmtTime = s => {
  s = Math.floor(s);
  const m = Math.floor(s / 60), ss = s % 60;
  return m + ':' + String(ss).padStart(2, '0');
};
function hexA(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/* Seeded RNG (mulberry32) for daily challenges */
function makeRNG(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

SM.util = { TAU, clamp, lerp, dist, dist2, angTo, rand, randInt, pick, fmt, fmtTime, hexA, makeRNG, hashStr };

/* ---------------- AUDIO (procedural WebAudio) ---------------- */
SM.Audio = {
  ctx: null, master: null, sfxG: null, musG: null,
  vol: { master: 0.7, music: 0.45, sfx: 0.7 },
  musicTimer: null, musicStep: 0, musicIntensity: 0,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.sfxG = this.ctx.createGain();
      this.musG = this.ctx.createGain();
      this.sfxG.connect(this.master);
      this.musG.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVol();
    } catch (e) { console.warn('Audio unavailable', e); }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  applyVol() {
    if (!this.master) return;
    this.master.gain.value = this.vol.master;
    this.sfxG.gain.value = this.vol.sfx;
    this.musG.gain.value = this.vol.music * 0.5;
  },
  tone(freq, dur, type = 'square', vol = 0.3, slide = 0, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || this.sfxG);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.25, filterFreq = 1200) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxG);
    src.start(t);
  },
  sfx(name, el) {
    if (!this.ctx) return;
    const E = { physical:'#fff', fire:'#ff6a3a', frost:'#7fd4ff', shock:'#ffe14a', poison:'#8aff5a', dark:'#9a5cff', arcane:'#b48cff', holy:'#ffe98a' };
    const base = 300 + (hashStr(el || 'physical') % 200);
    switch (name) {
      case 'shoot': this.tone(base + 200, 0.07, 'square', 0.10, -120); break;
      case 'step': this.noise(0.035, 0.025, 700); break;
      case 'slash': this.noise(0.09, 0.13, 2800); this.tone(base + 520, 0.12, 'sawtooth', 0.08, -260); break;
      case 'hit': this.noise(0.06, 0.12, 900); break;
      case 'crit': this.tone(900, 0.1, 'square', 0.16, -500); this.noise(0.08, 0.14, 1600); break;
      case 'kill': this.tone(200, 0.12, 'triangle', 0.12, -120); break;
      case 'pickup': this.tone(700, 0.08, 'sine', 0.10, 400); break;
      case 'coin': this.tone(1100, 0.06, 'square', 0.08, 300); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.16), i * 70)); break;
      case 'evolve': [400, 600, 800, 1000, 1300, 1600].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'sine', 0.14, f * 0.2), i * 55)); break;
      case 'bosswarn': this.tone(70, 1.2, 'sawtooth', 0.28, -20); this.tone(105, 1.2, 'sawtooth', 0.18, -30); break;
      case 'bossdie': [100, 90, 80, 70, 60, 50].forEach((f, i) => setTimeout(() => { this.tone(f, 0.3, 'sawtooth', 0.22, -20); this.noise(0.25, 0.18, 600); }, i * 90)); break;
      case 'explode': this.noise(0.35, 0.3, 500); this.tone(80, 0.3, 'sine', 0.22, -50); break;
      case 'chest': [660, 880, 990, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.14), i * 80)); break;
      case 'hurt': this.tone(160, 0.16, 'sawtooth', 0.16, -70); this.noise(0.1, 0.12, 400); break;
      case 'death': [300, 250, 200, 150, 100].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'sawtooth', 0.16, -40), i * 120)); break;
      case 'click': this.tone(600, 0.05, 'square', 0.08, 100); break;
      case 'hover': this.tone(440, 0.03, 'sine', 0.04); break;
      case 'dash': this.noise(0.12, 0.1, 2000); break;
      case 'freeze': this.tone(1200, 0.15, 'sine', 0.1, -800); break;
      case 'zap': this.tone(1500, 0.08, 'sawtooth', 0.09, -1000); break;
      case 'heal': this.tone(520, 0.15, 'sine', 0.1, 200); break;
      case 'event': [440, 550, 660].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.14), i * 100)); break;
      case 'achievement': [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'triangle', 0.14), i * 90)); break;
      case 'error': this.tone(200, 0.15, 'square', 0.1, -80); break;
      case 'buy': this.tone(880, 0.1, 'triangle', 0.12, 220); setTimeout(() => this.tone(1320, 0.12, 'triangle', 0.12), 80); break;
    }
  },
  /* Simple generative music loop */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const scale = [0, 3, 5, 7, 10]; // minor pentatonic
    const root = 110;
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.vol.music <= 0 || this.vol.master <= 0) return;
      const s = this.musicStep++;
      const t = this.ctx.currentTime;
      // bass every 2 steps
      if (s % 2 === 0) {
        const bn = [0, 0, 5, 3][Math.floor(s / 8) % 4];
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.value = root * Math.pow(2, bn / 12) / 2;
        g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        o.connect(g); g.connect(this.musG); o.start(t); o.stop(t + 0.5);
      }
      // arpeggio
      if (s % 1 === 0 && Math.random() < 0.55 + this.musicIntensity * 0.3) {
        const oct = 2 + (Math.random() < this.musicIntensity * 0.5 ? 1 : 0);
        const f = root * Math.pow(2, (scale[Math.floor(Math.random() * scale.length)] + 12 * oct) / 12);
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = Math.random() < 0.5 ? 'sine' : 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g); g.connect(this.musG); o.start(t); o.stop(t + 0.35);
      }
      // hi-hat at higher intensity
      if (this.musicIntensity > 0.3 && s % 2 === 1) {
        const len = Math.floor(this.ctx.sampleRate * 0.04);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource(); src.buffer = buf;
        const g = this.ctx.createGain(); g.gain.value = 0.03 + this.musicIntensity * 0.03;
        const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000;
        src.connect(f); f.connect(g); g.connect(this.musG); src.start(t);
      }
    }, 180);
  },
  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } },
  setIntensity(v) { this.musicIntensity = clamp(v, 0, 1); }
};

/* ---------------- INPUT ---------------- */
SM.Input = {
  keys: {}, mouse: { x: 0, y: 0, down: false }, joy: { active: false, dx: 0, dy: 0 },
  gamepadAxis: { x: 0, y: 0 },
  init(canvas) {
    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    canvas.addEventListener('mousemove', e => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', () => { this.mouse.down = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  },
  moveVector() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.KeyW || k.ArrowUp) y -= 1;
    if (k.KeyS || k.ArrowDown) y += 1;
    if (k.KeyA || k.ArrowLeft) x -= 1;
    if (k.KeyD || k.ArrowRight) x += 1;
    // gamepad
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp) continue;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.2) { x += ax; y += ay; }
    }
    if (this.joy.active) { x += this.joy.dx; y += this.joy.dy; }
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y, m: Math.min(1, m) };
  },
  dashPressed() { return this.keys.Space || this.keys.ShiftLeft; }
};

/* ---------------- PARTICLE SYSTEM (pooled) ---------------- */
SM.Particles = {
  pool: [], active: [],
  quality: 1, // 0.3 low, 0.6 med, 1 high
  spawn(x, y, opts = {}) {
    if (Math.random() > this.quality && !opts.force) return;
    let p = this.pool.pop();
    if (!p) p = {};
    p.x = x; p.y = y;
    const a = opts.ang !== undefined ? opts.ang + (opts.spread || 0) * (Math.random() - 0.5) : rand(TAU);
    const sp = (opts.speed || 100) * rand(0.5, 1.3);
    p.vx = Math.cos(a) * sp + (opts.vx || 0);
    p.vy = Math.sin(a) * sp + (opts.vy || 0);
    p.life = p.maxLife = opts.life || rand(0.3, 0.7);
    p.size = (opts.size || 3) * rand(0.7, 1.3);
    p.color = opts.color || '#fff';
    p.grav = opts.grav || 0;
    p.drag = opts.drag !== undefined ? opts.drag : 2;
    p.glow = opts.glow || false;
    p.shrink = opts.shrink !== false;
    this.active.push(p);
    if (this.active.length > 1400) this.active.shift();
  },
  burst(x, y, n, opts) { for (let i = 0; i < n; i++) this.spawn(x, y, opts); },
  ring(x, y, n, color, speed = 200, life = 0.5, size = 3) {
    for (let i = 0; i < n; i++) this.spawn(x, y, { ang: (i / n) * TAU, spread: 0.1, speed, color, life, size, drag: 3 });
  },
  update(dt) {
    const arr = this.active;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr.splice(i, 1); this.pool.push(p); continue; }
      p.vy += p.grav * dt;
      const dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  },
  draw(ctx, cam) {
    const arr = this.active;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const t = p.life / p.maxLife;
      const s = p.shrink ? p.size * t : p.size;
      ctx.globalAlpha = Math.min(1, t * 1.5);
      ctx.fillStyle = p.color;
      if (p.glow) { ctx.shadowColor = p.color; ctx.shadowBlur = s * 3; }
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, Math.max(0.5, s), 0, TAU);
      ctx.fill();
      if (p.glow) ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  },
  clear() { while (this.active.length) this.pool.push(this.active.pop()); }
};

/* ---------------- FLOATING TEXT (pooled) ---------------- */
SM.Floaters = {
  pool: [], active: [],
  spawn(x, y, text, opts = {}) {
    if (SM.settings && !SM.settings.damageNumbers && !opts.force) return;
    let f = this.pool.pop();
    if (!f) f = {};
    f.x = x + rand(-8, 8); f.y = y + rand(-6, 6);
    f.text = String(text);
    f.life = f.maxLife = opts.life || 0.8;
    f.vy = opts.vy || -60;
    f.size = opts.size || 14;
    f.color = opts.color || '#fff';
    f.bold = opts.bold || false;
    this.active.push(f);
    if (this.active.length > 200) this.active.shift();
  },
  update(dt) {
    const arr = this.active;
    for (let i = arr.length - 1; i >= 0; i--) {
      const f = arr[i];
      f.life -= dt;
      if (f.life <= 0) { arr.splice(i, 1); this.pool.push(f); continue; }
      f.y += f.vy * dt; f.vy *= (1 - 2 * dt);
    }
  },
  draw(ctx, cam) {
    const arr = this.active;
    ctx.textAlign = 'center';
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      const t = f.life / f.maxLife;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = (f.bold ? 'bold ' : '') + f.size + 'px Rubik, sans-serif';
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.lineWidth = 3;
      ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  },
  clear() { while (this.active.length) this.pool.push(this.active.pop()); }
};

/* ---------------- SPATIAL HASH (for enemy queries) ---------------- */
class SpatialHash {
  constructor(cell = 120) { this.cell = cell; this.map = new Map(); }
  clear() { this.map.clear(); }
  _key(x, y) { return ((x / this.cell) | 0) + ',' + ((y / this.cell) | 0); }
  insert(e) {
    const k = this._key(e.x, e.y);
    let a = this.map.get(k);
    if (!a) { a = []; this.map.set(k, a); }
    a.push(e);
  }
  query(x, y, r, out = []) {
    out.length = 0;
    const c = this.cell;
    const x0 = ((x - r) / c) | 0, x1 = ((x + r) / c) | 0;
    const y0 = ((y - r) / c) | 0, y1 = ((y + r) / c) | 0;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const a = this.map.get(cx + ',' + cy);
      if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
    }
    return out;
  }
  nearest(x, y, maxR) {
    let best = null, bd = maxR * maxR;
    for (let ring = 0; ring <= (maxR / this.cell | 0) + 1; ring++) {
      const c = this.cell;
      const x0 = ((x) / c | 0) - ring, x1 = ((x) / c | 0) + ring;
      const y0 = ((y) / c | 0) - ring, y1 = ((y) / c | 0) + ring;
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const a = this.map.get(cx + ',' + cy);
        if (!a) continue;
        for (let i = 0; i < a.length; i++) {
          const e = a[i];
          const d = dist2(x, y, e.x, e.y);
          if (d < bd) { bd = d; best = e; }
        }
      }
      if (best) break;
    }
    return best;
  }
}
SM.SpatialHash = SpatialHash;

/* ---------------- SAVE SYSTEM ---------------- */
const SAVE_KEY = 'stickman_survival_arena_v1';
SM.defaultSave = function () {
  return {
    v: SM.VERSION,
    lastVersion: null,
    gold: 0, gems: 0,
    skills: {},               // id -> rank
    unlockedChars: ['knight', 'mage', 'hunter'],
    selectedChar: 'knight',
    unlockedPets: ['dog', 'cat', 'wolf'],
    selectedPet: 'dog',
    trails: ['t_none'], selectedTrail: 't_none',
    hats: ['h_none'], selectedHat: 'h_none',
    skins: ['sk_default'], selectedSkin: 'sk_default',
    achievements: {},          // id -> {p: progress, c: claimed}
    stats: {
      kills: 0, bosses: 0, elites: 0, runs: 0, wins: 0,
      bestTime: 0, bestLevel: 0, bestWave: 0, bestDamage: 0,
      totalGold: 0, totalXp: 0, totalPlayTime: 0,
      chests: 0, crits: 0, evos: 0, distance: 0,
      firstBlood: 0, noHitBoss: 0, evolveOnce: 0, allChars: 0,
      level50Run: 0, curseWin: 0, goblin10: 0, oneShot: 0, speedrun: 0, pacifistXp: 0,
      weaponKills: {}, heroRuns: {}, petRuns: {}, upgradeUse: {}
    },
    quests: { dailyDate: null, weeklyDate: null, daily: null, weekly: null },
    settings: null,
    seenPatch: null
  };
};
SM.settings = {
  masterVol: 0.7, musicVol: 0.45, sfxVol: 0.7,
  quality: 'high', particles: 1, screenShake: true, damageNumbers: true,
  healthBars: true, colorblind: false, fpsLimit: 60, autosave: true
};
SM.Save = {
  data: null, dirty: false, _timer: 0,
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.data = raw ? JSON.parse(raw) : SM.defaultSave();
    } catch (e) { this.data = SM.defaultSave(); }
    const def = SM.defaultSave();
    // merge missing keys
    for (const k in def) if (this.data[k] === undefined) this.data[k] = def[k];
    for (const k in def.stats) if (this.data.stats[k] === undefined) this.data.stats[k] = def.stats[k];
    if (this.data.settings) Object.assign(SM.settings, this.data.settings);
    SM.Audio.vol.master = SM.settings.masterVol;
    SM.Audio.vol.music = SM.settings.musicVol;
    SM.Audio.vol.sfx = SM.settings.sfxVol;
    SM.Particles.quality = SM.settings.particles;
  },
  save() {
    this.data.settings = Object.assign({}, SM.settings);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { console.warn('Save failed', e); }
    this.dirty = false;
  },
  autosave(dt) {
    if (!SM.settings.autosave) return;
    this._timer += dt;
    if (this._timer > 5 && this.dirty) { this._timer = 0; this.save(); }
  },
  export() {
    this.save();
    return btoa(encodeURIComponent(localStorage.getItem(SAVE_KEY) || ''));
  },
  import(str) {
    try {
      const json = decodeURIComponent(atob(str.trim()));
      JSON.parse(json); // validate
      localStorage.setItem(SAVE_KEY, json);
      this.load();
      return true;
    } catch (e) { return false; }
  }
};
})();
