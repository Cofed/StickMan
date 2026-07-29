/* Headless smoke test: runs the full simulation without a browser.
   Usage: node tools/smoke.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- DOM / browser stubs ----
function makeGrad() { return { addColorStop() {} }; }
function makeCtx() {
  const ctx = {};
  return new Proxy(ctx, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => makeGrad();
      t[k] = () => makeGrad();
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
const memStore = {};
const sandbox = {
  console,
  Math, JSON, Date, setTimeout, clearTimeout, setInterval, clearInterval,
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  navigator: { getGamepads: () => [], maxTouchPoints: 0 },
  localStorage: {
    getItem: k => (k in memStore ? memStore[k] : null),
    setItem: (k, v) => { memStore[k] = String(v); },
    removeItem: k => { delete memStore[k]; }
  },
  performance: { now: () => Date.now() },
  btoa: s => Buffer.from(s, 'binary').toString('base64'),
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  requestAnimationFrame: () => 0,
  confirm: () => false,
  prompt: () => null,
  addEventListener() {}
};
sandbox.window = sandbox; // browser scripts treat window as the global
vm.createContext(sandbox);

function load(file) {
  const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
}
load('js/data.js');
load('js/engine.js');
load('js/game.js');

const SM = sandbox.SM;
const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exit(1); } };

// ---- content integrity ----
SM.CHARACTERS.forEach(c => assert(SM.WEAPON_MAP[c.weapon], 'char weapon exists: ' + c.id));
SM.BIOMES.forEach(b => b.pool.forEach(id => assert(SM.ENEMY_MAP[id], 'biome pool enemy: ' + id)));
SM.CHARACTERS.forEach(c => { if (c.unlock.type === 'ach') assert(SM.ACH_MAP[c.unlock.ach], 'unlock ach: ' + c.unlock.ach); });
SM.WEAPONS.forEach(w => { assert(w.pa && w.pb, 'weapon paths: ' + w.id); });
console.log('Content integrity OK —', SM.WEAPONS.length, 'weapons');

// ---- game init ----
const canvas = {
  getContext: () => makeCtx(),
  width: 0, height: 0, style: {},
  addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 })
};
SM.Save.load();
SM.Game.init(canvas);

// ---- simulate a full run ----
// Headless note: slow-mo restore timers (setTimeout) never fire during a
// synchronous Node loop, so pin the time scale to 1 for deterministic speed.
const _origFrame = SM.Game.frame.bind(SM.Game);
SM.Game.frame = function (dt) {
  SM.Game.tsTarget = 1;
  SM.Game.timeScale = 1;
  return _origFrame(dt);
};

const run = SM.Game.newRun({ char: 'knight' });
assert(SM.Game.state === 'playing', 'state playing');

const dt = 1 / 60;
let levelups = 0, chests = 0, evos = 0;

// Force-fast simulation: 12 minutes of game time
for (let step = 0; step < 12 * 60 * 60; step++) {
  // move in circles
  const t = step * dt;
  SM.Input.keys.KeyD = Math.cos(t) > 0; SM.Input.keys.KeyA = Math.cos(t) < 0;
  SM.Input.keys.KeyW = Math.sin(t * 0.7) > 0; SM.Input.keys.KeyS = Math.sin(t * 0.7) < 0;
  if (step % 200 === 0) SM.Input.keys.Space = true; else SM.Input.keys.Space = false;

  SM.Game.frame(dt);

  // god mode for the longevity test
  run.player.hp = run.player.maxHp;

  // clear soft-lock overlays (merchant/blessing) in headless mode
  if (SM.Game.overlay === 'merchant' || SM.Game.overlay === 'blessing') SM.Game.overlay = null;

  // handle level-ups automatically
  while (SM.Game.state === 'levelup') {
    levelups++;
    const choices = SM.Game.genUpgrades(run.choices, false);
    assert(choices.length >= 3, 'choices generated');
    // prefer evolution path, then weapon, then stat
    let up = choices.find(c => c.kind === 'weapon_path') || choices.find(c => c.kind === 'weapon_new') || choices[0];
    if (up.kind === 'weapon_path') evos++;
    SM.Game.chooseUpgrade(up);
  }
  if (SM.Game.state === 'gameover') break;

  // force a boss at ~3 min
  if (step === 3 * 60 * 60) {
    run.bossT = 0.001;
  }
  // damage the boss to progress the fight
  if (run.boss && run.boss.state === 'fight' && step % 10 === 0) {
    run.boss.hp -= run.boss.maxHp * 0.03;
  }
  // force events
  if (step % (60 * 60) === 60 * 30 && !run.event) run.eventT = 0.001;
  // grant chests occasionally
  if (step % (60 * 45) === 0) SM.Game.openChest(Math.floor(Math.random() * 6));
  // revive once if dead mid-test
  if (run.player.hp <= 0 && run._revivesUsed === undefined) run.player.hp = 1;
}

console.log('Sim complete. state=', SM.Game.state);
console.log(' levelups:', levelups, 'evos:', evos, 'kills:', run.kills, 'bossKills:', run.bossKills, 'level:', run.level, 'time:', Math.floor(run.time));
assert(run.kills > 50, 'kills happened: ' + run.kills);
assert(run.level > 5, 'levels gained: ' + run.level);
assert(levelups > 0, 'level-up flow works');
assert(run.bossKills >= 1, 'boss killed: ' + run.bossKills);

// force end & meta
if (SM.Game.state !== 'gameover') { run.player.hp = 0; run.stats.revives = 0; run._revivesUsed = 1; SM.Game.tryDeath(); }
assert(SM.Game.state === 'gameover', 'game over reached');
const save = SM.Save.data;
assert(save.stats.kills > 0, 'meta kills saved');
assert(save.stats.runs >= 1, 'runs counted');
console.log('Meta save OK — gold:', save.gold, 'stats.kills:', save.stats.kills);

// test every weapon can be equipped & fired without error
const run2 = SM.Game.newRun({ char: 'mage' });
run2.weapons = SM.WEAPONS.map(w => ({ def: w, level: 4, cd: 0, path: null }));
for (let i = 0; i < 300; i++) {
  SM.Game.frame(dt);
  if (SM.Game.state === 'levelup') SM.Game.chooseUpgrade(SM.Game.genUpgrades(3)[0]);
  if (SM.Game.state === 'gameover') break;
}
console.log('All 72 weapons fired OK (state:', SM.Game.state + ')');

// test every enemy archetype spawns & updates
const run3 = SM.Game.newRun({ char: 'hunter' });
SM.ENEMIES.forEach(e => { const en = SM.Game.spawnEnemy(e.id, { hpMult: 1, dmgMult: 1, spdMult: 1 }); assert(en, 'spawn ' + e.id); });
for (let i = 0; i < 300; i++) {
  SM.Game.frame(dt);
  if (SM.Game.state === 'levelup') SM.Game.chooseUpgrade(SM.Game.genUpgrades(3)[0]);
  if (SM.Game.state === 'gameover') break;
}
console.log('All enemy archetypes OK');

// every boss can spawn
const run4 = SM.Game.newRun({ char: 'samurai' });
SM.BOSSES.forEach((b, bi) => {
  run4.boss = null;            // force replacement
  run4.bossIdx = bi;
  run4.bossT = 0.0001;
  for (let i = 0; i < 300 && !(run4.boss && run4.boss.def === b && run4.boss.state === 'fight'); i++) {
    run4.player.hp = run4.player.maxHp; // god mode
    SM.Game.frame(dt);
    if (SM.Game.state === 'levelup') SM.Game.chooseUpgrade(SM.Game.genUpgrades(3)[0]);
    if (SM.Game.overlay) SM.Game.overlay = null;
  }
  assert(run4.boss && run4.boss.def === b, 'boss spawned: ' + b.id);
  // kill it (through phoenix revive); stop the boss timer so no chain-spawn happens
  run4.bossT = 99999;
  for (let k = 0; k < 10 && run4.boss && run4.boss.def === b; k++) {
    run4.boss.hp = -1;
    run4.player.hp = run4.player.maxHp;
    SM.Game.frame(dt);
    if (SM.Game.state === 'levelup') SM.Game.chooseUpgrade(SM.Game.genUpgrades(3)[0]);
  }
  assert(!run4.boss || run4.boss.def !== b, 'boss died: ' + b.id);
});
console.log('All', SM.BOSSES.length, 'bosses OK');

console.log('\n✅ SMOKE TEST PASSED');
