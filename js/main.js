;(function(){
/* ============================================================
   STICKMAN SURVIVAL ARENA — MAIN / BOOT
   Game loop, quests, achievements, daily/weekly challenges.
   ============================================================ */
window.SM = window.SM || {};
const { hashStr, makeRNG, fmt, fmtTime } = SM.util;

/* ---------------- QUESTS & CHALLENGES ---------------- */
SM.Quests = {
  dateKey(weekly) {
    const d = new Date();
    if (!weekly) return d.toISOString().slice(0, 10);
    const onejan = new Date(d.getFullYear(), 0, 1);
    const wk = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
    return d.getFullYear() + '-W' + wk;
  },
  ensure() {
    const save = SM.Save.data;
    const q = save.quests = save.quests || {};
    const dKey = this.dateKey(false), wKey = this.dateKey(true);
    if (q.dailyDate !== dKey) {
      const rng = makeRNG(hashStr('daily-' + dKey));
      const pool = [...SM.QUEST_DAILY].sort(() => rng() - 0.5).slice(0, 3);
      q.daily = pool.map(t => {
        const gi = Math.floor(rng() * t.goals.length);
        return { id: t.id, prog: 0, claimed: false, gi };
      });
      q.dailyDate = dKey;
      save.dirty = true;
    }
    if (q.weeklyDate !== wKey) {
      const rng = makeRNG(hashStr('weekly-' + wKey));
      const pool = [...SM.QUEST_WEEKLY].sort(() => rng() - 0.5).slice(0, 2);
      q.weekly = pool.map(t => {
        const gi = Math.floor(rng() * t.goals.length);
        return { id: t.id, prog: 0, claimed: false, gi };
      });
      q.weeklyDate = wKey;
      save.dirty = true;
    }
  },
  tpl(id, weekly) { return (weekly ? SM.QUEST_WEEKLY : SM.QUEST_DAILY).find(t => t.id === id); },
  current() {
    this.ensure();
    const q = SM.Save.data.quests;
    const dec = (list, weekly) => list.map(e => {
      const t = this.tpl(e.id, weekly);
      const goal = t.goals[e.gi];
      return {
        id: e.id, i: t.i, n: t.n,
        desc: t.desc.replace('{n}', fmt(goal)),
        goal, prog: e.prog, claimed: e.claimed,
        gold: t.gold[e.gi], gems: t.gems[e.gi]
      };
    });
    return { daily: dec(q.daily, false), weekly: dec(q.weekly, true) };
  },
  onRunEnd(run) {
    this.ensure();
    const q = SM.Save.data.quests;
    const vals = {
      kills: run.kills, runTime: Math.floor(run.time / 60), gold: Math.floor(run.gold),
      level: run.level, bosses: run.bossKills, chests: run.chests, runs: 1
    };
    const apply = (list) => list.forEach(e => {
      const t = this.tpl(e.id, false) || this.tpl(e.id, true);
      if (!t) return;
      const v = vals[t.key];
      if (t.key === 'level' || t.key === 'runTime') e.prog = Math.max(e.prog, v || 0);
      else e.prog += (v || 0);
    });
    apply(q.daily);
    apply(q.weekly);
    SM.Save.dirty = true;
  },
  claim(kind, id) {
    const save = SM.Save.data;
    const list = kind === 'daily' ? save.quests.daily : save.quests.weekly;
    const e = list.find(x => x.id === id);
    if (!e || e.claimed) return;
    const t = this.tpl(id, kind === 'weekly');
    e.claimed = true;
    save.gold += t.gold[e.gi];
    save.gems += t.gems[e.gi];
    SM.Save.dirty = true; SM.Save.save();
  },
  nextReset(weekly) {
    const now = new Date();
    if (!weekly) {
      const t = new Date(now); t.setUTCHours(24, 0, 0, 0);
      const h = Math.floor((t - now) / 3600000);
      return `in ${h}h`;
    }
    const d = now.getUTCDay();
    const days = (8 - d) % 7 || 7;
    return `in ${days}d`;
  },
  /* Daily / weekly seeded challenges */
  getChallenge(kind) {
    const key = this.dateKey(kind === 'weekly');
    const rng = makeRNG(hashStr(kind + '-' + key));
    const mods = [];
    const pool = [...SM.MODIFIERS];
    for (let i = 0; i < 3; i++) mods.push(pool.splice(Math.floor(rng() * pool.length), 1)[0].id);
    const biome = Math.floor(rng() * SM.BIOMES.length);
    return { seed: hashStr(kind + key + '-arena'), mods, biome };
  },
  /* Achievements */
  checkAchievements() {
    const save = SM.Save.data;
    const st = save.stats;
    const newAch = [];
    for (const a of SM.ACHIEVEMENTS) {
      const rec = save.achievements[a.id] || (save.achievements[a.id] = { p: 0, c: false });
      if (rec.c) continue;
      const v = st[a.key] || 0;
      rec.p = Math.max(rec.p, v);
      if (v >= a.goal) {
        rec.c = true;
        save.gold += a.gold;
        save.gems += a.gems;
        newAch.push(a);
        if (SM.UI) SM.UI.toast(`🏅 Achievement: ${a.n}`, `+${a.gold}💰 +${a.gems}💎`, a.i);
        SM.Audio.sfx('achievement');
      }
    }
    if (newAch.length) SM.Save.dirty = true;
    return newAch;
  }
};

/* ---------------- BOOT ---------------- */
function boot() {
  SM.Save.load();
  const canvas = document.getElementById('game-canvas');
  SM.Game.init(canvas);
  SM.Input.init(canvas);
  SM.UI.init();
  SM.Quests.ensure();
  document.body.classList.toggle('colorblind', !!SM.settings.colorblind);

  // unlock audio on first gesture
  const unlock = () => { SM.Audio.init(); SM.Audio.resume(); if (SM.Game.state === 'playing') SM.Audio.startMusic(); };
  window.addEventListener('pointerdown', unlock, { once: false });
  window.addEventListener('keydown', unlock, { once: false });

  // pause key
  window.addEventListener('keydown', e => {
    if ((e.code === 'Escape' || e.code === 'KeyP') && (SM.Game.state === 'playing' || SM.Game.paused)) {
      SM.Game.togglePause();
    }
  });

  // update popup
  if (SM.Save.data.seenPatch !== SM.VERSION) {
    setTimeout(() => SM.UI.showUpdatePopup(), 600);
  }

  // main loop with fps limit
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const fps = SM.settings.fpsLimit || 60;
    const minDt = 1000 / fps;
    if (now - last < minDt - 1.2) return;
    let dt = (now - last) / 1000;
    last = now;
    dt = Math.min(dt, 0.05);
    SM.Game.frame(dt);
  }
  requestAnimationFrame(loop);

  // save on unload
  window.addEventListener('beforeunload', () => { if (SM.Save.dirty) SM.Save.save(); });

  console.log('%cSTICKMAN SURVIVAL ARENA%c v' + SM.VERSION + ' — WASD to move, auto-attack, survive!',
    'color:#ffd24a;font-size:18px;font-weight:bold', 'color:#8ab0e0');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
})();
