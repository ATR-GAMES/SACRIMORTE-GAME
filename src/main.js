// The priest in the Cathedral of Our Lady of the Souls (src/cathedral.js), against the demon's ten, with health, stamina, five weapons, the
// roll, prayer and the crucifix, and a great deal of blood. Plus a gallery of every animation in all eight facings.
import { ANIMS, bake, animsFor, animInfo, OX, OY, CINE, bakeCine, P_ } from './priest.js?v=1ae33f8';
import { bakeFig } from './fig.js?v=1ae33f8';
import { WEAPONS, WEAPON_IDS } from './weapons.js?v=1ae33f8';
import { toScreen } from './raster.js?v=1ae33f8';
import { ENEMIES, ENEMY_IDS, ENEMY_ANIMS, bakeEnemy, bakeFaithful, bakeDemon, DEMON, FAITHFUL } from './enemies.js?v=1ae33f8';
import { createIntro } from './intro.js?v=1ae33f8';
import { Sheet, loadPacked } from './atlas.js?v=1ae33f8';
import { initTouch } from './touch.js?v=1ae33f8';
import { initGamepad } from './gamepad.js?v=1ae33f8';
import { MOBILE, PERF } from './device.js?v=1ae33f8';
import * as SFX from './sfx.js?v=1ae33f8';
import { K as GK, V as GV } from './view.js?v=1ae33f8';
import { build as buildCathedral, CELL } from './cathedral.js?v=1ae33f8';
import { makeWorld } from './world.js?v=1ae33f8';
import { createMap } from './map.js?v=1ae33f8';

// The map, and what draws it and keeps everyone out of its walls.
// Statues are the game's own figures carved in pale stone: 0 a saint holding up the cross, 1 a hooded virgin, 2 a kneeling
// monk, 3 Our Lady (veiled, hands joined, a gold halo), 4 an angel (feathered wings), 5 a saint reading from his book.
const statues = [];
const STATUE_STAND = P_({ pel: [0, 0, 29.6], lean: .04, head: [.12, 0, 0], armL: [.5, -.36, 1.6], armR: [.5, -.36, 1.6] });
const ANGEL_LOOK = { skin: 'flesh', top: 'linen', robe: { key: 'linen', len: .95 }, sleeve: 'linen', hair: 'wild', hairKey: 'brownhair', eyes: 'white' };
// The others: 6 a bishop with his crozier, 7 a bishop blessing, 8 a nun praying, hands joined, 9 a hooded monk, his arms
// folded in his sleeves, 10 a saint with open arms, 11 an angel, wings folded, its arms crossed on its breast, 12 a woman mourning on her
// knees, 13 a choirboy praying.
const BISHOP_LOOK = { skin: 'flesh', top: 'cassock', robe: { key: 'cassock', len: .9 }, mantle: 'redcass', chasuble: 'redcass', sleeve: 'cassock', cuff: 1, gear: 'mitre', gearKey: 'cassock', hair: 'long', hairKey: 'hair', feet: 'boot', eyes: 'white' };
const MONK_LOOK = { skin: 'flesh', top: 'habit', robe: { key: 'habit', len: .95 }, sleeve: 'habit', cuff: 1, gear: 'hood', gearKey: 'habit', belt: 'rope', eyes: 'white' };
const BOY_LOOK = { scale: .74, headS: 1.2, skin: 'flesh', top: 'surplice', robe: { key: 'redcass', len: .9 }, over: { key: 'surplice', len: .5 }, sleeve: 'surplice', cuff: 1, hair: 'wild', hairKey: 'brownhair', eyes: 'white' };
const STATUE_POSE = {
  bless: P_({ pel: [0, 0, 29.8], lean: .02, head: [.1, 0, 0], armR: [2.5, .15, .5], armL: [.35, .1, 1.3] }),
  folded: P_({ pel: [0, 0, 29.6], lean: .08, head: [.3, 0, 0], armL: [.55, -.5, 1.75], armR: [.55, -.5, 1.75] }),
  open: P_({ pel: [0, 0, 29.8], lean: -.02, head: [-.1, 0, 0], armL: [.75, .62, .55], armR: [.75, .62, .55] }),
  crossed: P_({ pel: [0, 0, 29.8], lean: .02, head: [.35, 0, 0], armL: [.9, -.62, 1.95], armR: [.9, -.62, 1.95] }),
  mourn: P_({ pel: [-1, 0, 16.5], lean: .3, head: [.75, 0, .15], footL: [6.5, .3, 2.6, 0], footR: [-12, .2, 2.0, 1.35], armL: [.9, -.2, 1.9], armR: [.9, -.2, 1.9] }),
};
const statueFig = (kind, k) => kind === 0 ? bake('cross', 2, k, '') : kind === 1 ? bakeEnemy('acolito', 'idle', 0, k) : kind === 2 ? bake('pray', 5, k, '')
  : kind === 3 ? bakeFig(STATUE_STAND, FAITHFUL[3].look, k) : kind === 4 ? bakeFig(STATUE_STAND, ANGEL_LOOK, k) : kind === 5 ? bakeCine('mass', 0, k)
  : kind === 6 ? bakeEnemy('obispo', 'idle', 0, k) : kind === 7 ? bakeFig(STATUE_POSE.bless, BISHOP_LOOK, k) : kind === 8 ? bakeFig(STATUE_STAND, FAITHFUL[1].look, k)
  : kind === 9 ? bakeFig(STATUE_POSE.folded, MONK_LOOK, k) : kind === 10 ? bakeFig(STATUE_POSE.open, { skin: 'flesh', top: 'linen', robe: { key: 'linen', len: .95 }, sleeve: 'linen', mantle: 'linen', hair: 'long', hairKey: 'darkhair', feet: 'bare', eyes: 'white' }, k) : kind === 11 ? bakeFig(STATUE_POSE.crossed, { ...ANGEL_LOOK, hair: 'long' }, k)
  : kind === 12 ? bakeFig(STATUE_POSE.mourn, FAITHFUL[3].look, k) : bakeFig(STATUE_STAND, BOY_LOOK, k);
// k: the way it looks (0..7, as the figures turn; 1 at the eye).
function statue(kind, k = 1) {
  const id = kind * 8 + k;
  if (statues[id]) return statues[id];
  const s = statueFig(kind, k);
  const src = new ImageData(new Uint8ClampedArray(s.d.buffer.slice(0)), s.w, s.h), d = src.data;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const t = Math.pow((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, .75);
    d[i] = 64 + t * 156; d[i + 1] = 60 + t * 150; d[i + 2] = 60 + t * 144; }
  const full = document.createElement('canvas'); full.width = s.w; full.height = s.h; full.getContext('2d').putImageData(src, 0, 0);
  const c = document.createElement('canvas'); c.width = 40; c.height = 76; const g = c.getContext('2d');
  // where the figure's head is: its topmost row, and the middle of that row
  const fig = document.createElement('canvas'); fig.width = 40; fig.height = 76; const fg = fig.getContext('2d'); fg.drawImage(full, OX - 20, OY - 74, 40, 76, 0, 0, 40, 76);
  const a = fg.getImageData(0, 0, 40, 76).data; let top = 76, hx = 20;
  for (let y = 0; y < 76 && top === 76; y++) { let n = 0, sx = 0; for (let x = 0; x < 40; x++) if (a[(y * 40 + x) * 4 + 3] > 128) { n++; sx += x; } if (n) { top = y; hx = Math.round(sx / n); } }
  const px = (x, y, col) => { g.fillStyle = `rgb(${col})`; g.fillRect(x, y, 1, 1); };
  const away = k >= 4 && k <= 6;                                          // seen from behind: the wings come over the figure
  if (away) g.drawImage(fig, 0, 0);
  if (kind === 4 || kind === 11) {                                        // the wings, folded up behind the shoulders, feather by feather
    for (const side of [-1, 1]) for (let y = 0; y < 30; y++) {
      const reach = Math.round(3 + Math.sin(Math.min(1, y / 22) * Math.PI * .9) * 9 - Math.max(0, y - 22) * .9), y0 = top + 4 + y - 10;
      for (let x = 1; x <= reach; x++) { const edge = x === reach || y === 0, feather = (x + y * 2) % 5 === 0 || (y > 8 && (y + x) % 4 === 0);
        px(hx + side * (2 + x) - (side < 0 ? 1 : 0), y0, edge ? [52, 48, 50] : feather ? [130, 124, 126] : side < 0 ? [196, 190, 188] : [166, 160, 160]); }
    }
  }
  if (!away) g.drawImage(fig, 0, 0);
  if (kind === 3 || kind === 4 || kind === 8 || kind === 10 || kind === 11) {   // a gold halo behind the head
    const cy = top + 4;
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const r = Math.hypot(x, y * 1.15); if (r > 5.6 && r < 7 && y < 3 && a[((cy + y) * 40 + hx + x) * 4 + 3] < 128) px(hx + x, cy + y, y < -2 ? [236, 196, 96] : [190, 146, 58]); }
  }
  return statues[id] = c;
}
const MAP = buildCathedral(), WORLD = makeWorld(MAP, { statue, lowFx: MOBILE }), CHART = createMap(MAP, n => WORLD.doorOpen(n), (w, h) => WORLD.plan(w, h), () => WORLD.outside());

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
// ?clip: for recording clips (tools/clips.mjs): no health, stamina or enemy bars on screen.
const CLIP = new URLSearchParams(location.search).has('clip');
const hud = document.getElementById('hud'), load = document.getElementById('load'), deathEl = document.getElementById('death'), pauseEl = document.getElementById('pause');
const DIRS = ['SE', 'S', 'SO', 'O', 'NO', 'N', 'NE', 'E'];
const NAMES = { idle: 'quieto', walk: 'caminar', run: 'correr', crouch: 'agachado', cwalk: 'agachado andando', jump: 'salto', roll: 'rodar',
  interact: 'interactuar', door: 'abrir puerta', cross: 'crucifijo', parry: 'parry (cubrirse)', shove: 'empujar', pray: 'rezar', hurt: 'herido', death: 'muerte', clean: 'limpiarse la sangre' };
const nameOf = (a, wid) => a.startsWith('atk') ? `golpe ${a[3]}: ${WEAPONS[wid].blows[+a[3] - 1].name}` : NAMES[a];
const wname = wid => wid ? WEAPONS[wid].name : 'sin arma';
const ENAMES = { idle: 'quieto', walk: 'caminar', atk: 'ataque', hurt: 'herido', death: 'muerte' };
const fkey = (a, k, f) => a + '|' + k + '|' + f;

// ---------------------------------------------------------------- tuning
// Weapons: damage per blow, reach, how wide the cut is (the cosine of its half-angle), stamina, knockback.
const WSTAT = {
  cruz:       { dmg: 1.4, reach: 32, cone: .25, stam: 11, knock: 8 },
  daga:       { dmg: 1.0, reach: 28, cone: .35, stam: 9,  knock: 3 },
  machete:    { dmg: 1.6, reach: 33, cone: .2,  stam: 13, knock: 6 },
  hacha:      { dmg: 2.8, reach: 38, cone: .15, stam: 20, knock: 10 },
  candelabro: { dmg: 2.4, reach: 41, cone: -.05, stam: 22, knock: 20 },
  horca:      { dmg: 2.0, reach: 50, cone: .6,  stam: 15, knock: 8 },
};
// Enemies: health, damage, how hard to stagger (a blow must do at least this), demonic (the crucifix burns them).
const ESTAT = {
  poseido:     { hp: 4,   dmg: 7,  poise: 0,   demon: 0 },
  poseida:     { hp: 3.5, dmg: 6,  poise: 0,   demon: 0 },
  carnicero:   { hp: 10,  dmg: 16, poise: 2.4, demon: 0 },
  monja:       { hp: 4,   dmg: 9, poise: 0,   demon: 0 },
  acolito:     { hp: 5,   dmg: 10, poise: 0,   demon: 1 },
  flagelante:  { hp: 6,   dmg: 10, poise: 1.5, demon: 1 },
  nino:        { hp: 2.5, dmg: 6,  poise: 0,   demon: 0 },
  obispo:      { hp: 7,   dmg: 12, poise: 1.5, demon: 1 },
  cabrio:      { hp: 14,  dmg: 20, poise: 2.6, demon: 1 },
  crucificado: { hp: 11,  dmg: 14, poise: 2.4, demon: 0 },
  diablillo:   { hp: 3,   dmg: 6,  poise: 0,   demon: 1 },
};
const HP = 100, ST = 100, ROLL_COST = 26, CROSS_DRAIN = 20, ST_REGEN = 42, PRAY_HEAL = 7, PARRY_COST = 12, PARRY_WIN = .28, GUARD_DRAIN = 14, GUARD_MAX = .85, SHOVE_COST = 16, MAX_POTIONS = 3, POTION_HEAL = 45;

// ---------------------------------------------------------------- sprites
const SETS = {}, CLEAN = {}, ESETS = {}, progress = {};
// Painting sprites is the heaviest thing the game does; it is done in slices of a few milliseconds so frames keep flowing.
let sliceT = 0;
const tick = () => new Promise(r => setTimeout(r, 0));
const yieldIfLate = async () => { if (performance.now() - sliceT > PERF.bakeBudget) { await tick(); sliceT = performance.now(); } };
async function bakeSet(wid) {
  const key = wid || '', pre = await loadPacked('p-' + (key || 'mano'));
  if (pre) {
    for (const a of animsFor(wid)) {
      const n = animInfo(a, wid).n;
      for (let k = 0; k < 8; k++) for (let f = 0; f < n; f++) {
        const fk = fkey(a, k, f);
        if (!pre.frames.has(fk)) { pre.add(fk, bake(a, f, k, wid, 0)); await yieldIfLate(); }
      }
    }
    pre.gore = 0; progress[key] = 1; CLEAN[key] = pre; if (!SETS[key]) SETS[key] = pre; return;
  }
  const list = animsFor(wid), sh = new Sheet();
  const total = list.reduce((s, a) => s + animInfo(a, wid).n * 8, 0); let done = 0;
  for (const a of list) {
    const n = animInfo(a, wid).n;
    for (let k = 0; k < 8; k++) {
      for (let f = 0; f < n; f++) { sh.add(fkey(a, k, f), bake(a, f, k, wid, 0)); done++; progress[key] = done / total; await yieldIfLate(); }
    }
  }
  sh.gore = 0; CLEAN[key] = sh; if (!SETS[key]) SETS[key] = sh;
}
async function bakeEnemySet(id) {
  const pre = await loadPacked('e-' + id);
  if (pre) { progress['e:' + id] = 1; ESETS[id] = pre; return; }
  const E = ENEMIES[id], sh = new Sheet(), total = ENEMY_ANIMS.reduce((s, a) => s + E.anims[a].n * 8, 0); let done = 0;
  for (const a of ENEMY_ANIMS) for (let k = 0; k < 8; k++) {
    for (let f = 0; f < E.anims[a].n; f++) { sh.add(fkey(a, k, f), bakeEnemy(id, a, f, k)); done++; progress['e:' + id] = done / total; await yieldIfLate(); }
  }
  ESETS[id] = sh;
}
// Blood on the priest: repainted row by row (one animation in one facing), what is on screen first.
let goreBusy = false;
const GORE_STEPS = [.05, .2, .4, .65];
const goreLevel = () => GORE_STEPS.filter(t => pl.gore >= t).length;
const GORE_FIRST = ['atk1', 'atk2', 'atk3', 'parry', 'shove', 'idle', 'walk', 'run', 'hurt', 'clean', 'roll'];
function nextRow(sh, lvl) {
  const order = [pl.anim, ...GORE_FIRST, ...Object.keys(sh.rows)];
  for (const dirs of [[pl.k], [0, 1, 2, 3, 4, 5, 6, 7]]) for (const a of order) if (sh.rows[a]) for (const d of dirs) if (sh.rows[a][d] !== lvl) return [a, d];
  return null;
}
// Repainting goes frame by frame inside a row, so no single game frame has to wait for a whole animation.
let goreJob = null;
function goreTick() {
  const key = pl.wid || '', lvl = goreLevel();
  let sh = SETS[key];
  goreBusy = false;
  if (!sh) return;
  if (!lvl) { if (CLEAN[key] && sh !== CLEAN[key]) SETS[key] = CLEAN[key]; return; }
  if (sh === CLEAN[key]) { sh = sh.clone(); sh.rows = {}; for (const a of animsFor(pl.wid)) sh.rows[a] = new Array(8).fill(0); SETS[key] = sh; }
  const t0 = performance.now();
  do {
    if (!goreJob || goreJob.sh !== sh || goreJob.lvl !== lvl) { const r = nextRow(sh, lvl); if (!r) { goreJob = null; break; } goreJob = { sh, lvl, a: r[0], k: r[1], f: 0 }; }
    const j = goreJob, n = info(j.a).n;
    sh.put(fkey(j.a, j.k, j.f), bake(j.a, j.f, j.k, pl.wid, lvl));
    if (++j.f >= n) { sh.rows[j.a][j.k] = lvl; goreJob = null; }
  } while (performance.now() - t0 < PERF.goreBudget);
  goreBusy = !!(goreJob || nextRow(sh, lvl));
}
// Everything not needed at boot is painted in the background; whatever is asked for jumps the queue.
let want = 'cruz', wantE = null;
const needE = [];                                     // enemy sprites that must be ready soon (the faithful's possessed forms)
async function baker() {
  const queue = [...WEAPON_IDS.map(w => ['w', w]), ...ENEMY_IDS.map(e => ['e', e])];
  while (queue.length) {
    const need = pendingSpawn.find(id => !ESETS[id]) || needE.find(id => !ESETS[id]) || (wantE && !ESETS[wantE] ? wantE : null);
    let i = need ? queue.findIndex(q => q[0] === 'e' && q[1] === need) : -1;
    if (i < 0 && want && !SETS[want]) i = queue.findIndex(q => q[0] === 'w' && q[1] === want);
    // On a phone nothing is painted ahead of time: only what has been asked for.
    if (i < 0 && !PERF.prefetch) { await new Promise(r => setTimeout(r, 120)); continue; }
    const [[t, id]] = queue.splice(Math.max(0, i), 1);
    if (t === 'w') await bakeSet(id); else await bakeEnemySet(id);
  }
}
const fpsOf = (name, speed) => { const A = ANIMS[name]; return A.stride ? A.n * speed * A.stance / (2 * A.stride) : A.fps; };

// ---------------------------------------------------------------- input
const keys = new Set(), hit = new Set();
let ctrlMode = (() => { try { return localStorage.getItem('sacri-ctrl') === 'mouse' ? 'mouse' : 'keys'; } catch { return 'keys'; } })();
const mouse = { x: 0, y: 0, down0: false, down2: false, inCanvas: false };
let mDest = null, mPath = [], mReplan = 0, mTarget = null, mPulse = null, mHover = null, mStuck = 0, mPrevX = 0, mPrevY = 0;
const clearMouseMove = () => { mDest = null; mPath = []; mTarget = null; mouse.down0 = false; mouse.down2 = false; mStuck = 0; mReplan = 0; };
const setCtrlMode = m => { ctrlMode = m === 'mouse' ? 'mouse' : 'keys'; clearMouseMove(); try { localStorage.setItem('sacri-ctrl', ctrlMode); } catch {} };

function hasLOS(x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(dist / (CELL * .45)));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    if (WORLD.solidAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}
function planPath(x0, y0, x1, y1) {
  if (!WORLD.solidAt(x1, y1) && hasLOS(x0, y0, x1, y1)) return [{ x: x1, y: y1 }];
  const si = Math.floor(x0 / CELL), sj = Math.floor(y0 / CELL), gi = Math.floor(x1 / CELL), gj = Math.floor(y1 / CELL);
  if (si === gi && sj === gj) return WORLD.solidAt(x1, y1) ? [] : [{ x: x1, y: y1 }];
  const W = MAP.W, H = MAP.H, key = (i, j) => j * W + i;
  const open = [key(si, sj)], gScore = new Map([[key(si, sj), 0]]), fScore = new Map([[key(si, sj), Math.hypot(gi - si, gj - sj)]]);
  const came = new Map(), closed = new Set();
  let best = key(si, sj), bestD = Math.hypot(gi - si, gj - sj), pops = 0, reached = false;
  const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  while (open.length && pops++ < 2000) {
    let bi = 0, bf = fScore.get(open[0]) ?? 1e9;
    for (let k = 1; k < open.length; k++) { const f = fScore.get(open[k]) ?? 1e9; if (f < bf) { bf = f; bi = k; } }
    const cur = open.splice(bi, 1)[0];
    if (cur === key(gi, gj)) { best = cur; reached = true; break; }
    closed.add(cur);
    const ci = cur % W, cj = (cur / W) | 0, cg = gScore.get(cur) || 0;
    const cd = Math.hypot(gi - ci, gj - cj);
    if (cd < bestD) { bestD = cd; best = cur; }
    for (const [di, dj, cost] of dirs) {
      const ni = ci + di, nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
      const nk = key(ni, nj);
      if (closed.has(nk) || WORLD.solidAt((ni + .5) * CELL, (nj + .5) * CELL)) continue;
      if (di && dj && (WORLD.solidAt((ci + di + .5) * CELL, (cj + .5) * CELL) || WORLD.solidAt((ci + .5) * CELL, (cj + dj + .5) * CELL))) continue;
      const ng = cg + cost;
      if (ng < (gScore.get(nk) ?? 1e9)) {
        came.set(nk, cur); gScore.set(nk, ng); fScore.set(nk, ng + Math.hypot(gi - ni, gj - nj));
        if (!open.includes(nk)) open.push(nk);
      }
    }
  }
  const pts = [];
  for (let c = best; c !== undefined && c !== key(si, sj); c = came.get(c)) {
    pts.push({ x: ((c % W) + .5) * CELL, y: (((c / W) | 0) + .5) * CELL });
  }
  pts.reverse();
  if (reached && !WORLD.solidAt(x1, y1)) {
    if (pts.length) pts[pts.length - 1] = { x: x1, y: y1 };
    else pts.push({ x: x1, y: y1 });
  }
  return pts;
}

function screenToWorld(cx, cy) {
  const r = cv.getBoundingClientRect();
  const sx = (cx - r.left) / view.s - scr.ox, sy = (cy - r.top) / view.s - scr.oy;
  const solve = syv => { const u = sx / Math.SQRT1_2, v = syv / (Math.SQRT1_2 * GK); return [(u + v) * .5, (v - u) * .5]; };
  let [wx, wy] = solve(sy + WORLD.heightAt(pl.x, pl.y));
  [wx, wy] = solve(sy + WORLD.heightAt(wx, wy));
  return [wx, wy];
}
function foeAtScreen(cx, cy) {
  const r = cv.getBoundingClientRect(), px = (cx - r.left) / view.s, py = (cy - r.top) / view.s;
  let best = null, bd = 24;
  for (const f of foes) {
    if (!alive(f)) continue;
    const [fx, fy] = toScreen(f.x, f.y, 0), sx = scr.ox + fx, sy = scr.oy + fy - WORLD.heightAt(f.x, f.y) - 18;
    const d = Math.hypot(px - sx, py - sy);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}
const cursorDir = () => { const [wx, wy] = screenToWorld(mouse.x, mouse.y); return octOf(wx - pl.x, wy - pl.y); };

addEventListener('keydown', e => {
  const k = e.code; if (!keys.has(k)) hit.add(k); keys.add(k);
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(k)) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); clearMouseMove(); });
addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inCanvas = true; });
addEventListener('mouseleave', () => { mouse.inCanvas = false; });
addEventListener('mousedown', e => {
  if (paused || performance.now() - (window.__lastTouch || -1e9) < 900) return;
  hit.add('Mouse' + e.button);
  if (e.button === 2 && !MOBILE && !INTRO.active && !gallery && !CHART.isOpen() && e.target === cv) mouse.down2 = true;
  if (ctrlMode === 'mouse' && !MOBILE && !INTRO.active && !gallery && !CHART.isOpen() && e.target === cv) {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.inCanvas = true;
    if (e.button === 0) {
      mouse.down0 = true;
      const foe = !down('ShiftLeft', 'ShiftRight') ? foeAtScreen(e.clientX, e.clientY) : null;
      if (foe) {
        mTarget = foe; mDest = null; mPath = []; mPulse = { x: foe.x, y: foe.y, t: 0, kind: 'atk' }; mStuck = 0; mReplan = .18;
        const reach = (pl.wid ? WSTAT[pl.wid].reach : 26) + 8;
        if (Math.hypot(foe.x - pl.x, foe.y - pl.y) <= reach) { pl.k = octOf(foe.x - pl.x, foe.y - pl.y); hit.add('MouseAtk'); }
      } else {
        mDest = null; mPath = []; mTarget = null; pl.k = cursorDir(); hit.add('MouseAtk');
      }
    } else if (e.button === 2) {
      const foe = foeAtScreen(e.clientX, e.clientY);
      if (foe) {
        mTarget = foe; mDest = null; mPath = []; mPulse = { x: foe.x, y: foe.y, t: 0, kind: 'atk' }; mouse.down2 = true; mStuck = 0; mReplan = .18;
      } else {
        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        mDest = { x: wx, y: wy }; mTarget = null; mPath = planPath(pl.x, pl.y, wx, wy);
        mPulse = { x: wx, y: wy, t: 0, kind: 'move' }; mouse.down2 = true; mStuck = 0; mReplan = .12;
      }
    }
  }
  e.preventDefault();
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.down0 = false; if (e.button === 2) mouse.down2 = false; });
addEventListener('contextmenu', e => e.preventDefault());
const down = (...c) => c.some(k => keys.has(k)), pressed = c => hit.has(c);

// ---------------------------------------------------------------- the priest
const WALK = 52, RUN = 118, CROUCH = 24, ROLL = 200, JUMPV = 300, G = 1150, SLIDE = 210, SLIDE_COST = 14, GRAB = 20;   // (GRAB: how far above his feet he can still catch a ledge)
const pl = { x: MAP.start[0], y: MAP.start[1], z: 0, vz: 0, k: MAP.startK, mode: 'ground', anim: 'idle', t: 0, timer: 0, vx: 0, vy: 0, kx: 0, ky: 0, crouch: false, wid: '', pending: 'cruz', slotWpn: 'cruz', potions: MAX_POTIONS,
  gore: 0, hp: HP, st: ST, stT: 0, flash: 0, stats: { kills: 0, wounds: 0, t0: performance.now() }, deathT: 0 };
const dust = [], sparks = [], parryRings = [];
const hudFx = { hp: HP, delay: 0, seal: 0, stFlash: 0, potFlash: 0, hitShake: 0, healSweep: 0 };
// ---------------------------------------------------------------- the night begins (src/intro.js)
const figCache = new Map();
function figCanvas(key, make) {
  let c = figCache.get(key); if (c) return c;
  const s = make(); c = document.createElement('canvas'); c.width = s.w; c.height = s.h;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(s.d.buffer.slice(0)), s.w, s.h), 0, 0); figCache.set(key, c); return c;
}
// Live reload (tools/serve.mjs): the page reloads itself when a file changes, and comes back where the priest stood.
const LIVE = (() => { try { const v = sessionStorage.getItem('sacri-live'); sessionStorage.removeItem('sacri-live'); return v ? JSON.parse(v) : null; } catch { return null; } })();
if (LIVE) { pl.x = LIVE.x; pl.y = LIVE.y; }
const NO_INTRO = !!LIVE || new URLSearchParams(location.search).has('sinintro') || new URLSearchParams(location.search).has('clip');
if (MOBILE) MAP.congregation = MAP.congregation.filter((p, n) => n % 2 === 0 || p.y < 40);   // a lighter crowd on a phone
const INTRO = createIntro({ MAP, WORLD, SFX, pl, FOX: OX, FOY: OY, mobile: MOBILE, demonAnims: DEMON.anims, cine: CINE,
  cineSprite: (n, f, k) => figCanvas(['c', n, f, k].join(), () => bakeCine(n, f, k)),
  faithSprite: (n, a, f, k, poss) => figCanvas(['f', n, a, f, k, poss].join(), () => bakeFaithful(n, a, f, k, poss)),
  demonSprite: (a, f, k) => figCanvas(['d', a, f, k].join(), () => bakeDemon(a, f, k)),
  shake: v => { shake = Math.max(shake, v); },
  ready: () => needE.every(id => ESETS[id]),
  possess: list => possess(list) });
needE.push(...INTRO.startNeeds());
if (NO_INTRO) INTRO.skip();
const introLoad = INTRO.preload();   // painted a little each frame while the title is up
const info = a => animInfo(a, pl.wid);
const setAnim = (a) => { if (pl.anim !== a) { pl.anim = a; pl.t = 0; } };
const frameOf = () => { const A = info(pl.anim), f = Math.floor(pl.t * (pl.fps || A.fps || 8)); return A.loop ? f % A.n : Math.min(A.n - 1, f); };
const done = () => Math.floor(pl.t * (pl.fps || info(pl.anim).fps)) >= info(pl.anim).n;
const puff = (n, spread, x = pl.x, y = pl.y) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; dust.push({ x, y, vx: Math.cos(a) * spread * (.5 + Math.random()), vy: Math.sin(a) * spread * (.5 + Math.random()), z: 1, life: .45 + Math.random() * .3, t: 0 }); } };
const spark = (n, x = pl.x, y = pl.y, z = 28, gold = true) => {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = 55 + Math.random() * 110;
    sparks.push({ x, y, z: z + (Math.random() - .5) * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 30 + Math.random() * 90, life: .18 + Math.random() * .18, t: 0, gold });
  }
};
const spend = n => { pl.st = Math.max(0, pl.st - n); pl.stT = .7; };
const startBlow = n => {
  const s = WSTAT[pl.wid]; if (pl.st < s.stam * .4) { pl.tired = .5; SFX.breath(); return false; }
  spend(s.stam); pl.crouch = false; pl.mode = 'atk'; pl.blow = n; pl.queued = false; pl.fps = 0; pl.anim = 'atk' + n; pl.t = 0; pl.lunged = false; pl.swung = false; return true;
};
const dirOf = k => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)];
let hitStop = 0, shake = 0;

// Screen direction → world direction (iso): right = (1,-1)/√2, down = (1,1)/√2.
function moveVec() {
  let sx = 0, sy = 0, padRun = false;
  if (ctrlMode === 'mouse') {
    if (down('ArrowLeft')) sx--; if (down('ArrowRight')) sx++;
    if (down('ArrowUp')) sy--; if (down('ArrowDown')) sy++;
  } else {
    if (down('KeyA', 'ArrowLeft')) sx--; if (down('KeyD', 'ArrowRight')) sx++;
    if (down('KeyW', 'ArrowUp')) sy--; if (down('KeyS', 'ArrowDown')) sy++;
  }
  if (!sx && !sy) {
    const gm = pad?.move();
    if (!gm) return null;
    sx = gm.sx; sy = gm.sy; padRun = gm.run;
  } else {
    const l = Math.hypot(sx, sy); sx /= l; sy /= l;
  }
  const wx = sx + sy, wy = -sx + sy, wl = Math.hypot(wx, wy);
  return { x: wx / wl, y: wy / wl, k: ((Math.round(Math.atan2(wy, wx) / (Math.PI / 4)) % 8) + 8) % 8, padRun };
}
function pickWeapon() {
  let pick;
  if (pressed('Digit1') || pressed('Numpad1')) pick = pl.slotWpn;
  if (pressed('Digit0') || pressed('Backquote') || pressed('Numpad0')) pick = '';
  if (pick !== undefined) { pl.pending = pick; want = pick; }
}
function usePotion() {
  if (pl.mode !== 'ground' || pl.potions <= 0 || pl.hp >= HP) return false;
  pl.potions--;
  pl.hp = Math.min(HP, pl.hp + POTION_HEAL);
  hudFx.hp = Math.max(hudFx.hp, pl.hp);
  hudFx.seal = 1; hudFx.potFlash = 1; hudFx.healSweep = 1; pl.flash = .12;
  pl.crouch = false; pl.mode = 'act'; pl.fps = 0; setAnim('interact');
  spark(10, pl.x, pl.y, 26, true);
  SFX.heal(panOf(pl));
  return true;
}

// The priest takes a blow. Rolling, he isn't there; parrying, he deflects or blocks; praying, he is wide open.
function hurtPriest(dmg, fx, fy, knock = 0, by = null, attacker = null) {
  if (pl.mode === 'dead' || pl.mode === 'roll') return false;
  if (pl.mode === 'parry' && !pl.parryOut && !pl.parried) {
    const l = Math.hypot(fx, fy) || 1, cx = pl.x - fx / l * 9, cy = pl.y - fy / l * 9;
    if (pl.t <= PARRY_WIN) {
      if (fx || fy) pl.k = octOf(-fx, -fy);
      pl.parried = true; pl.t = 0; pl.frame = 3; pl.flash = .16; pl.st = Math.min(ST, pl.st + 16); pl.stT = 0; pl.fightT = 0;
      hudFx.seal = 1; hudFx.stFlash = 1;
      hitStop = .085; shake = Math.max(shake, .16); pad?.rumble(140, .7, .5);
      SFX.parry('perfect', panOf(pl));
      spark(14, cx, cy, 26, true);
      parryRings.push({ x: cx, y: cy, z: 26, t: 0, life: .16, gold: true });
      if (attacker && alive(attacker)) {
        attacker.anim = ''; attacker.fps = 0; eSet(attacker, 'hurt'); attacker.charge = null; attacker.combo = null;
        attacker.flash = .14; attacker.cool = Math.max(attacker.cool, 1.1);
        attacker.kx -= fx / l * 95; attacker.ky -= fy / l * 95;
      }
      return false;
    }
    const fd = dirOf(pl.k), front = (-fx * fd[0] - fy * fd[1]) / l;
    if (front > -0.35) {
      const chip = Math.max(1, dmg * .25);
      spend(Math.min(28, dmg * .9));
      pl.hp -= chip; pl.fightT = 0; hudFx.delay = .32; hudFx.hitShake = .08;
      pl.kx += fx / l * knock * 2; pl.ky += fy / l * knock * 2;
      hitStop = .035; shake = Math.max(shake, .08); pad?.rumble(70, .3, .2);
      SFX.parry('block', panOf(pl));
      spark(5, cx, cy, 25, false);
      parryRings.push({ x: cx, y: cy, z: 25, t: 0, life: .11, gold: false });
      if (pl.hp <= 0) {
        pl.hp = 0; pl.mode = 'dead'; pl.fps = 0; setAnim('death'); pl.frame = null; bleed(pl.x, pl.y, 30, 0, 0, 80, 1.1); fallen(by); SFX.die(panOf(pl));
        pools.push({ x: pl.x, y: pl.y, t: -.8, r: 0, max: 20, el: .5, dx: 1, dy: 1, seed: (Math.random() * 1e9 | 0) + 1 });
        return true;
      }
      if (pl.st <= 0) { pl.mode = 'act'; pl.fps = 0; setAnim('hurt'); pl.frame = null; }
      return false;
    }
  }
  if (pl.mode === 'pray' || pl.mode === 'unpray') dmg *= 1.5;
  pl.hp -= dmg; hudFx.delay = .32; hudFx.hitShake = .16; if (pl.hp > 0) SFX.hurt(panOf(pl), dmg); pl.flash = .12; pl.fightT = 0; pl.stats.wounds++; pl.gore += .02 + dmg / 300; shake = Math.max(shake, .18); pad?.rumble(120, .45, .35);
  const l = Math.hypot(fx, fy) || 1;
  bleed(pl.x, pl.y, 36, fx / l, fy / l, 18 + dmg * 1.5); splat({ x: pl.x + fx / l * 3, y: pl.y + fy / l * 3, r: 2 + dmg / 8, el: 1.2, dx: fx, dy: fy });
  pl.kx += fx / l * knock * 4; pl.ky += fy / l * knock * 4;
  if (pl.hp <= 0) { pl.hp = 0; pl.mode = 'dead'; pl.fps = 0; setAnim('death'); pl.frame = null; bleed(pl.x, pl.y, 30, 0, 0, 80, 1.1); fallen(by); SFX.die(panOf(pl));
    pools.push({ x: pl.x, y: pl.y, t: -.8, r: 0, max: 20, el: .5, dx: 1, dy: 1, seed: (Math.random() * 1e9 | 0) + 1 }); return true; }
  if (pl.mode !== 'air' && pl.mode !== 'prep' && (pl.mode !== 'atk' || dmg >= 15)) { pl.mode = 'act'; pl.fps = 0; setAnim('hurt'); pl.frame = null; pl.crouch = false; }
  return true;
}
// ---------------------------------------------------------------- death
const EPITAPHS = [
  ['Pulvis es, et in pulverem reverteris.', 'Polvo eres, y en polvo te convertirás.', 'Génesis 3, 19'],
  ['Memento mori.', 'Recuerda que has de morir.', ''],
  ['Libera me, Domine, de morte aeterna.', 'Líbrame, Señor, de la muerte eterna.', 'Responsorio de difuntos'],
  ['Dies irae, dies illa, solvet saeclum in favilla.', 'Día de ira aquel día, en que el mundo se reducirá a cenizas.', 'Secuencia de difuntos'],
  ['In manus tuas, Domine, commendo spiritum meum.', 'En tus manos, Señor, encomiendo mi espíritu.', 'Lucas 23, 46'],
  ['Mors certa, hora incerta.', 'La muerte es cierta; la hora, incierta.', ''],
  ['Requiem aeternam dona eis, Domine.', 'Dales, Señor, el descanso eterno.', 'Misa de difuntos'],
  ['Ubi est, mors, victoria tua?', '¿Dónde está, oh muerte, tu victoria?', '1 Corintios 15, 55'],
];
const KILLER = { poseida: 'una poseída', poseido: 'un poseído', carnicero: 'el carnicero', monja: 'la monja reptante', acolito: 'un acólito', flagelante: 'un flagelante',
  nino: 'el niño del coro', obispo: 'el fuego del obispo negro', cabrio: 'el cabrío', crucificado: 'el crucificado', diablillo: 'un diablillo' };
const ash = [];
let epi = 0;
function fallen(by) {
  pl.deathT = 0; ash.length = 0;
  epi = (epi + 1 + (Math.random() * (EPITAPHS.length - 1) | 0)) % EPITAPHS.length;
  const [la, es, src] = EPITAPHS[epi], s = pl.stats, secs = Math.round((performance.now() - s.t0) / 1000);
  deathEl.className = '';
  deathEl.innerHTML = '<div class="d-title">¡Has caído!</div>';
}
function revive() {
  deathEl.className = ''; deathEl.innerHTML = ''; pl.stats = { kills: 0, wounds: 0, t0: performance.now() };
  foes.length = 0; bolts.length = 0; pendingSpawn.length = 0;
  Object.assign(pl, { hp: HP, st: ST, mode: 'ground', x: MAP.start[0], y: MAP.start[1], k: MAP.startK, z: 0, kx: 0, ky: 0, gore: 0, potions: MAX_POTIONS, frame: null }); setAnim('idle');
  Object.assign(hudFx, { hp: HP, delay: 0, seal: 0, stFlash: 0, potFlash: 0, hitShake: 0, healSweep: 0 });
}

function update(dt) {
  if (INTRO.active) {
    for (const t0 = performance.now(); performance.now() - t0 < 8;) { const n = introLoad.next(); if (n.done) break; n.value(); }
    INTRO.update(dt); pl.t += dt; setAnim('idle'); pl.fps = 0;
    if (pl.pending !== null && SETS[pl.pending]) { pl.wid = pl.pending; pl.pending = null; }
    WORLD.tick(dt); updateBlood(dt);
    cam.x += (INTRO.cam.x - cam.x) * Math.min(1, dt * 4); cam.y += (INTRO.cam.y - cam.y) * Math.min(1, dt * 4);
    place.t = 99; return;
  }
  INTRO.update(dt);
  pl.t += dt;
  pickWeapon();
  if (pl.pending !== null && SETS[pl.pending] && pl.mode !== 'atk') {
    const old = pl.wid || ''; if (CLEAN[old]) SETS[old] = CLEAN[old];
    if (pl.wid !== pl.pending) SFX.equip(pl.pending);
    pl.wid = pl.pending; pl.pending = null; if (!info(pl.anim)) setAnim('idle');
  }
  if (mPulse) { mPulse.t += dt; if (mPulse.t > .36) mPulse = null; }
  mHover = (ctrlMode === 'mouse' && !MOBILE && mouse.inCanvas && !paused && !INTRO.active && !gallery) ? foeAtScreen(mouse.x, mouse.y) : null;
  if (ctrlMode === 'mouse' && !MOBILE) cv.style.cursor = (!paused && !INTRO.active && !gallery && mHover) ? 'crosshair' : 'default';
  if (ctrlMode === 'mouse' && pressed('KeyS')) clearMouseMove();
  const kmv = moveVec();
  if (kmv) { mDest = null; mPath = []; mTarget = null; }
  let mv = kmv, mouseRun = false, mouseAttack = false;
  if (ctrlMode === 'mouse' && !MOBILE && !kmv && pl.mode !== 'dead') {
    mReplan = Math.max(0, mReplan - dt);
    if (mouse.down2 && !mTarget && !down('ShiftLeft', 'ShiftRight') && pl.mode === 'ground') {
      const [wx, wy] = screenToWorld(mouse.x, mouse.y); mDest = { x: wx, y: wy };
      if (!WORLD.solidAt(wx, wy) && hasLOS(pl.x, pl.y, wx, wy)) mPath = [{ x: wx, y: wy }];
      else if (mReplan <= 0) { mPath = planPath(pl.x, pl.y, wx, wy); mReplan = .12; }
    }
    if (mouse.down0 && (down('ShiftLeft', 'ShiftRight') || !mTarget) && mouse.inCanvas) {
      pl.k = cursorDir();
      if (pl.wid) mouseAttack = true;
    }
    if (mTarget) {
      if (!alive(mTarget) || !foes.includes(mTarget)) { mTarget = null; mPath = []; }
      else {
        const dx = mTarget.x - pl.x, dy = mTarget.y - pl.y, d = Math.hypot(dx, dy) || .001;
        const reach = (pl.wid ? WSTAT[pl.wid].reach : 26) + 8;
        if (d <= reach) { pl.k = octOf(dx, dy); mPath = []; if (pl.wid) mouseAttack = true; }
        else {
          if (!mPath.length || mReplan <= 0) { mPath = planPath(pl.x, pl.y, mTarget.x, mTarget.y); mReplan = .18; }
          const wp = mPath[0] || { x: mTarget.x, y: mTarget.y };
          const wdx = wp.x - pl.x, wdy = wp.y - pl.y, wd = Math.hypot(wdx, wdy) || .001;
          if (mPath.length > 1 && wd < 10) mPath.shift();
          else { mv = { x: wdx / wd, y: wdy / wd, k: octOf(wdx, wdy) }; mouseRun = true; }
        }
      }
    } else if (mPath.length) {
      while (mPath.length > 1 && (Math.hypot(mPath[0].x - pl.x, mPath[0].y - pl.y) < 10 || hasLOS(pl.x, pl.y, mPath[1].x, mPath[1].y))) mPath.shift();
      const wp = mPath[0], dx = wp.x - pl.x, dy = wp.y - pl.y, d = Math.hypot(dx, dy);
      if (d < 5) { mPath.shift(); if (!mPath.length) { mDest = null; mStuck = 0; } }
      else {
        mv = { x: dx / d, y: dy / d, k: octOf(dx, dy) };
        mouseRun = true;
        if (!mouse.down2) {
          if (Math.hypot(pl.x - mPrevX, pl.y - mPrevY) < 6 * dt) mStuck += dt; else mStuck = 0;
          if (mStuck > .25 && mStuck < .4 && mDest && mReplan <= 0) { mPath = planPath(pl.x, pl.y, mDest.x, mDest.y); mReplan = .5; }
          if (mStuck > .85) { mDest = null; mPath = []; mStuck = 0; }
        }
      }
    }
  }
  const shift = down('ShiftLeft', 'ShiftRight') || !!mv?.padRun || (mouseRun && !pl.crouch);
  if ((pressed('KeyT') || pressed('Enter') || pressed('NumpadEnter')) && pl.mode === 'dead' && pl.deathT > 1.8) revive();
  const blowKey = ctrlMode === 'mouse'
    ? ((pressed('MouseAtk') || pressed('PadAtk') || mouseAttack) ? 0 : pressed('KeyJ') ? 1 : pressed('KeyK') ? 2 : pressed('KeyL') ? 3 : -1)
    : ((pressed('Mouse0') || pressed('PadAtk')) ? 0 : pressed('KeyJ') ? 1 : pressed('KeyK') ? 2 : pressed('KeyL') ? 3 : -1);
  if (ctrlMode === 'mouse' && pressed('MouseAtk') && mouse.inCanvas) pl.k = cursorDir();
  const canRoll = () => pl.st >= 10;
  const parryPressed = pressed('KeyG') || (ctrlMode === 'keys' && pressed('Mouse2'));
  const parryHeld = down('KeyG') || (ctrlMode === 'keys' && mouse.down2);
  const canParry = () => pl.st >= 8;
  const canShove = () => pl.st >= 10;
  const startParry = m => {
    if (!canParry()) { pl.tired = .4; SFX.breath(); return false; }
    if (m) pl.k = m.k; else if (ctrlMode === 'mouse' && mouse.inCanvas) pl.k = cursorDir();
    mDest = null; mPath = []; mTarget = null;
    pl.crouch = false; spend(PARRY_COST); pl.mode = 'parry'; pl.t = 0; pl.fps = 0;
    pl.parried = false; pl.parryHold = 0; pl.parryOut = false; pl.frame = 0;
    setAnim('parry'); SFX.parry('raise', panOf(pl));
    return true;
  };
  const startShove = m => {
    if (!canShove()) { pl.tired = .4; SFX.breath(); return false; }
    if (m) pl.k = m.k; else if (ctrlMode === 'mouse' && mouse.inCanvas) pl.k = cursorDir();
    mDest = null; mPath = []; mTarget = null;
    pl.crouch = false; spend(SHOVE_COST); pl.mode = 'shove'; pl.t = 0; pl.fps = 0;
    pl.shoved = false; pl.frame = null;
    setAnim('shove');
    return true;
  };

  switch (pl.mode) {
    case 'ground': {
      if (pressed('KeyC') && !(mv && shift)) pl.crouch = !pl.crouch;
      let speed = 0;
      if (mv) { pl.k = mv.k; speed = pl.crouch ? CROUCH : shift ? RUN : WALK; pl.x += mv.x * speed * dt; pl.y += mv.y * speed * dt; }
      const a = mv ? (pl.crouch ? 'cwalk' : shift ? 'run' : 'walk') : pl.cleaning ? 'clean' : (pl.crouch ? 'crouch' : 'idle');
      if (a === 'clean') pl.crouch = false;
      setAnim(a); pl.fps = mv ? fpsOf(a, speed) : 0;
      if (mv) { const f = frameOf(); if ((f === 0 || f === info(a).n / 2) && f !== pl.stepF) SFX.step(a === 'run', a === 'cwalk', WORLD.floorAt(pl.x, pl.y)); pl.stepF = f; } else pl.stepF = -1;
      if (a === 'run' && Math.random() < dt * 6) puff(1, 6);
      pl.vx = mv ? mv.x * speed : 0; pl.vy = mv ? mv.y * speed : 0;
      if (blowKey >= 0 && pl.wid) { if (mv) pl.k = mv.k; startBlow(blowKey || 1); }
      else if (pressed('Space')) { if (!mv && ctrlMode === 'mouse' && mouse.inCanvas) pl.k = cursorDir(); pl.crouch = false; pl.mode = 'prep'; pl.timer = .055; pl.fps = 0; setAnim('jump'); SFX.jump(); }
      else if (pressed('KeyC') && mv && shift && pl.st >= 10) { pl.crouch = false; spend(SLIDE_COST); pl.mode = 'slide'; pl.t = 0; pl.fps = 0; setAnim('roll'); puff(4, 10); SFX.roll(); }   // running, a slide
      else if (pressed('KeyQ') && canRoll()) { if (mv) pl.k = mv.k; else if (ctrlMode === 'mouse' && mouse.inCanvas) pl.k = cursorDir(); mDest = null; mPath = []; mTarget = null; spend(ROLL_COST); pl.mode = 'roll'; pl.fps = 0; setAnim('roll'); puff(4, 10); SFX.roll(); }
      else if (parryPressed) { startParry(mv); }
      else if (pressed('KeyZ')) { startShove(mv); }
      else if (pressed('KeyE')) {
        // a door or a gate: he turns to it and pushes it; it moves when his hand is on it
        const dn = WORLD.doorNear(pl.x, pl.y);
        if (dn >= 0) { const [mx, my] = WORLD.doorMid(dn); if (Math.hypot(mx - pl.x, my - pl.y) > 4) pl.k = octOf(mx - pl.x, my - pl.y);
          mDest = null; mPath = []; mTarget = null; pl.mode = 'door'; pl.doorDone = false; pl.fps = 0; setAnim('door'); }
        else { pl.mode = 'act'; pl.fps = 0; setAnim('interact'); }
      }
      else if (pressed('KeyR')) { pl.mode = 'pray'; pl.fps = 0; setAnim('pray'); }
      else if (pressed('KeyF') && pl.st > 5) { pl.mode = 'cross'; pl.fps = 0; setAnim('cross'); }
      else if (pressed('Digit2') || pressed('Numpad2')) { usePotion(); }
      break;
    }
    case 'atk': {
      if (blowKey === 0 && pl.blow < 3 && frameOf() >= 2) pl.queued = true;
      if (blowKey > 0 && frameOf() >= 4) pl.queuedTo = blowKey;
      // Rolling or parrying out of a blow once it has landed.
      if (pressed('KeyQ') && frameOf() >= 4 && canRoll()) { if (mv) pl.k = mv.k; spend(ROLL_COST); pl.mode = 'roll'; pl.fps = 0; setAnim('roll'); puff(4, 10); SFX.roll(); break; }
      if (parryPressed && frameOf() >= 4 && startParry(mv)) break;
      if (pressed('KeyZ') && frameOf() >= 4 && startShove(mv)) break;
      const f = frameOf();
      if (f >= 2 && !pl.swung) { pl.swung = true; SFX.swing(pl.wid, pl.blow, panOf(pl)); }
      if (f === 3 || f === 4) { const d = dirOf(pl.k), sp = WEAPONS[pl.wid].two ? 34 : 44; pl.x += d[0] * sp * dt; pl.y += d[1] * sp * dt; }
      if (f === 3 && !pl.lunged) { pl.lunged = true; puff(2, 6); }
      if (done()) {
        if (pl.queued && startBlow(pl.blow + 1)) {}
        else if (pl.queuedTo) { const n = pl.queuedTo; pl.queuedTo = 0; if (!startBlow(n)) { pl.mode = 'ground'; setAnim('idle'); } }
        else { pl.mode = 'ground'; setAnim('idle'); }
      }
      break;
    }
    case 'prep':
      pl.t = 0; pl.timer -= dt;
      if (pl.timer <= 0) { pl.mode = 'air'; pl.vz = JUMPV; pl.airT = 0; }
      break;
    case 'air': {
      pl.airT += dt;
      if (mv) { pl.vx += (mv.x * WALK - pl.vx) * Math.min(1, dt * 2); pl.vy += (mv.y * WALK - pl.vy) * Math.min(1, dt * 2); pl.k = mv.k; }
      pl.x += pl.vx * dt; pl.y += pl.vy * dt; pl.z += pl.vz * dt; pl.vz -= G * dt;
      pl.frame = pl.airT < .07 ? 1 : pl.vz > JUMPV * .3 ? 2 : pl.vz > -JUMPV * .3 ? 3 : 4;
      // a ledge just ahead, a little above his feet: he catches its edge and pulls himself up onto it
      { const d = dirOf(pl.k), ax = pl.x + d[0] * 11, ay = pl.y + d[1] * 11, top = WORLD.ledgeAt(ax, ay);
        if (top > pl.z && top - pl.z <= GRAB && pl.vz < JUMPV * .6) { pl.x = ax - d[0] * 3; pl.y = ay - d[1] * 3; pl.z = top; pl.vz = 0; pl.vx *= .3; pl.vy *= .3; pl.mode = 'land'; pl.timer = .16; puff(3, 8); SFX.land(); break; } }
      const under = WORLD.supportAt(pl.x, pl.y);
      if (pl.z <= under && pl.vz <= 0) { pl.z = under; pl.vz = 0; pl.mode = 'land'; pl.timer = .085; puff(6, 12); SFX.land(); }
      break;
    }
    case 'land':
      pl.frame = 5; pl.timer -= dt; pl.vx *= .8; pl.vy *= .8; pl.x += pl.vx * dt; pl.y += pl.vy * dt;
      if (pl.timer <= 0) { pl.mode = 'ground'; pl.frame = null; }
      break;
    case 'roll': {
      const d = dirOf(pl.k), sp = ROLL * (1 - Math.min(1, pl.t * 1.6) * .45);
      pl.x += d[0] * sp * dt; pl.y += d[1] * sp * dt;
      if (done()) { pl.mode = 'ground'; puff(3, 8); }
      break;
    }
    case 'slide': {                                                                    // a running slide: fast, slowing; over low things in the way
      const d = dirOf(pl.k), sp = SLIDE * Math.max(0, 1 - pl.t * 1.5);
      pl.x += d[0] * sp * dt; pl.y += d[1] * sp * dt; pl.vx = d[0] * sp; pl.vy = d[1] * sp;
      { const top = WORLD.ledgeAt(pl.x + d[0] * 9, pl.y + d[1] * 9); if (top > pl.z && top - pl.z <= GRAB * .8) pl.z = top; }
      if (Math.random() < dt * 20) puff(1, 5);
      if (pl.t > .55 || sp < 40) { pl.mode = 'ground'; pl.frame = null; }
      break;
    }
    case 'act': if (done()) pl.mode = 'ground'; break;
    case 'door':
      if (!pl.doorDone && frameOf() >= 2) { pl.doorDone = true;                       // his hands on it: now it moves
        const dr = WORLD.toggleDoor(pl.x, pl.y, [pl, ...foes.filter(alive)]); if (dr) SFX.door(dr.open, panOf(dr)); }
      if (done()) pl.mode = 'ground'; break;
    case 'pray':
      if (pl.t * ANIMS.pray.fps >= 3) { pl.frame = 3 + Math.floor((pl.t * ANIMS.pray.fps - 3) / 2) % 3; pl.hp = Math.min(HP, pl.hp + PRAY_HEAL * dt); hudFx.seal = Math.max(hudFx.seal, .45 + .25 * Math.sin(performance.now() / 180)); if (hudFx.healSweep <= 0) hudFx.healSweep = 1; }
      if (pressed('KeyR') || mv || pressed('Space')) { pl.mode = 'unpray'; pl.timer = .35; }
      break;
    case 'unpray':
      pl.timer -= dt; pl.frame = pl.timer > .2 ? 2 : pl.timer > .08 ? 1 : 0;
      if (pl.timer <= 0) { pl.mode = 'ground'; pl.frame = null; }
      break;
    case 'cross':
      if (pl.t * 8 >= 2) pl.frame = 2 + Math.floor(pl.t * 3) % 2;
      pl.st = Math.max(0, pl.st - CROSS_DRAIN * dt); pl.stT = .7;
      if (!down('KeyF') || pl.st <= 0) { pl.mode = 'ground'; pl.frame = null; }
      break;
    case 'parry': {
      if (pl.parried) {
        pl.frame = pl.t < .14 ? 3 : 4;
        if (pl.t >= .06) {
          if (blowKey >= 0 && pl.wid) { startBlow(blowKey || 1); break; }
          if (pressed('KeyZ') && startShove(mv)) break;
          if (pressed('KeyQ') && canRoll()) { if (mv) pl.k = mv.k; spend(ROLL_COST); pl.mode = 'roll'; pl.fps = 0; setAnim('roll'); puff(4, 10); SFX.roll(); break; }
        }
        if (pl.t >= .24) { pl.mode = 'ground'; pl.frame = null; }
      } else if (pl.parryOut) {
        pl.frame = 4;
        if (pl.t >= .09) { pl.mode = 'ground'; pl.frame = null; }
      } else {
        pl.frame = pl.t < .06 ? 0 : pl.t < PARRY_WIN ? 1 : 2;
        if (pl.t >= PARRY_WIN) {
          if (parryHeld && pl.st > 0 && pl.parryHold < GUARD_MAX) {
            pl.frame = 2; pl.parryHold += dt; pl.st = Math.max(0, pl.st - GUARD_DRAIN * dt); pl.stT = .5;
            if (pressed('KeyZ') && startShove(mv)) break;
            if (pressed('KeyQ') && canRoll()) { if (mv) pl.k = mv.k; spend(ROLL_COST); pl.mode = 'roll'; pl.fps = 0; setAnim('roll'); puff(4, 10); SFX.roll(); break; }
          } else {
            pl.parryOut = true; pl.t = 0; pl.frame = 4;
          }
        }
      }
      break;
    }
    case 'shove': {
      const f = frameOf();
      if (f === 1 || f === 2) { const d = dirOf(pl.k); pl.x += d[0] * 28 * dt; pl.y += d[1] * 28 * dt; }
      if (f === 2 && !pl.shoved) { pl.shoved = true; priestShove(); }
      if (done()) { pl.mode = 'ground'; setAnim('idle'); }
      break;
    }
    case 'dead': break;
  }
  if (pl.mode === 'ground' || pl.mode === 'act' || pl.mode === 'door' || pl.mode === 'dead' || pl.mode === 'atk' || pl.mode === 'roll' || pl.mode === 'shove') pl.frame = null;
  // standing on something and walking off its edge: he falls
  if (pl.z > 0 && pl.mode !== 'air' && pl.mode !== 'prep' && pl.mode !== 'dead') { const under = WORLD.supportAt(pl.x, pl.y);
    if (under < pl.z - 1) { pl.mode = 'air'; pl.vz = 0; pl.airT = .2; setAnim('jump'); pl.fps = 0; } else pl.z = under; }

  // Knocked back, stamina, flashes.
  pl.x += pl.kx * dt; pl.y += pl.ky * dt; pl.kx *= Math.exp(-dt * 7); pl.ky *= Math.exp(-dt * 7);
  pl.stT -= dt; if (pl.stT <= 0 && pl.mode !== 'cross' && pl.mode !== 'parry') pl.st = Math.min(ST, pl.st + ST_REGEN * dt);
  pl.flash = Math.max(0, pl.flash - dt); pl.tired = Math.max(0, (pl.tired || 0) - dt);
  if (pl.hp >= hudFx.hp) { hudFx.hp = pl.hp; hudFx.delay = 0; }
  else if (hudFx.delay > 0) hudFx.delay -= dt;
  else hudFx.hp = Math.max(pl.hp, hudFx.hp - Math.max(18, (hudFx.hp - pl.hp) * 3.8) * dt);
  hudFx.seal = Math.max(0, hudFx.seal - dt * 2.4);
  hudFx.stFlash = Math.max(0, hudFx.stFlash - dt * 3.2);
  hudFx.potFlash = Math.max(0, hudFx.potFlash - dt * 2.8);
  hudFx.hitShake = Math.max(0, hudFx.hitShake - dt);
  hudFx.healSweep = Math.max(0, hudFx.healSweep - dt * 2.2);
  WORLD.tick(dt);
  WORLD.collide(pl, 7);
  mPrevX = pl.x; mPrevY = pl.y;
  WORLD.prefetch(pl.x, pl.y, MOBILE ? 3 : 4);
  // The camera follows him, looking a little ahead of where he goes; some places pull it toward what matters there.
  {
    const C = 20 * Math.SQRT2, ci = pl.x / C, cj = pl.y / C, Z = MAP.zones.find(z => ci >= z.r[0] && ci < z.r[2] && cj >= z.r[1] && cj < z.r[3]);
    look.x += (pl.vx * .45 - look.x) * Math.min(1, dt * 2); look.y += (pl.vy * .45 - look.y) * Math.min(1, dt * 2);
    let tx = pl.x + look.x, ty = pl.y + look.y;
    const c = Z?.cam;
    if (c?.at) { tx += (c.at[0] * C - tx) * c.w; ty += (c.at[1] * C - ty) * c.w; }
    if (c?.axis) tx += (c.axis[0] * C - tx) * c.axis[1];
    if (c?.ahead) ty += c.ahead * C;
    const k = Math.min(1, dt * 3.2); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    // Its name, as he comes in.
    if (Z && Z.name !== place.name && pl.mode !== 'dead') { place.name = Z.name; place.t = 0; }
    CHART.enter(Z); CHART.reveal(pl.x, pl.y);
    place.t += dt;
  }

  if (pressed('KeyN')) { const id = ENEMY_IDS[spawnIdx % ENEMY_IDS.length]; spawnIdx++; wantE = id; pendingSpawn.push(id); }
  if (pressed('KeyB')) for (let i = 0; i < 6; i++) { const id = ENEMY_IDS[Math.random() * ENEMY_IDS.length | 0]; pendingSpawn.push(id); }
  if (pressed('KeyX')) { foes.length = 0; bolts.length = 0; pendingSpawn.length = 0; drops.length = 0; pools.length = 0; splats.length = 0; resetFloor(); pl.gore = 0; }
  updateFoes(dt);
  updateBlood(dt);
  // Once the killing is over he comes clean again (standing still, wiping himself down).
  pl.fightT = (pl.fightT ?? 99) + dt;
  pl.gore = Math.min(1, pl.gore);
  const living = foes.filter(f => f.anim !== "death"), near = living.some(f => Math.hypot(f.x - pl.x, f.y - pl.y) < 70);
  pl.cleaning = pl.mode !== 'dead' && pl.gore > 0 && ((!living.length && pl.fightT > 2.5) || (!near && pl.fightT > 8));
  if (pl.cleaning && pl.anim === 'clean') pl.gore = Math.max(0, pl.gore - .1 * dt);
  for (const p of dust) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += 8 * dt; p.vx *= .92; p.vy *= .92; }
  for (let i = dust.length - 1; i >= 0; i--) if (dust[i].t > dust[i].life) dust.splice(i, 1);
  for (const s of sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz -= 260 * dt; s.vx *= .95; s.vy *= .95; }
  for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t > sparks[i].life || sparks[i].z < 0) sparks.splice(i, 1);
  for (const r of parryRings) r.t += dt;
  for (let i = parryRings.length - 1; i >= 0; i--) if (parryRings[i].t > parryRings[i].life) parryRings.splice(i, 1);
}

// ---------------------------------------------------------------- blood
const splats = [], drops = [], pools = [];
const BLOOD = ['#2e0404', '#4a0808', '#6a0e0c', '#8a1610', '#a82018', '#c2301e'];
const rnd = (a, b) => a + Math.random() * (b - a);
const srand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function paintSplat(g, s) {
  const [sx, sy] = toScreen(s.x, s.y, 0), cx = Math.round(sx), cy = Math.round(sy - WORLD.heightAt(s.x, s.y));   // map screen space: the world's blood layer (lifted on the dais)
  const R = srand(s.seed), r = s.r, el = s.el || 0;
  let [dx, dy] = toScreen(s.dx || 1, s.dy || 0, 0); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const ra = r * (1 + el), W = Math.ceil(ra + 2), H = Math.ceil(ra * GK * 1.2 + 2);
  for (let j = -H; j <= H; j++) for (let i = -W; i <= W; i++) {
    const y2 = j / (GK * 1.1), a = i * dx + y2 * dy, b = -i * dy + y2 * dx, d = (a / ra) ** 2 + (b / r) ** 2;
    if (d > 1 + (R() - .5) * .55) continue;
    let c = s.pool ? (d < .55 ? 1 : d < .85 ? 2 : 1) : (d < .35 ? 3 : d < .8 ? 2 : 1);
    if (R() < .08) c += 1; if (s.pool && d > .88 && R() < .3) c = 4;
    if (s.dark) c = Math.max(0, c - 1);
    g.fillStyle = BLOOD[Math.min(5, c)]; g.fillRect(cx + i, cy + j, 1, 1);
  }
  const n = s.pool ? 0 : Math.round(r * .8 + el * 2);
  for (let k = 0; k < n; k++) {
    const t = R() * Math.PI * 2, rr = r * (1.3 + R() * (1.2 + el)), ox = Math.cos(t) * rr + dx * el * r * R(), oy = Math.sin(t) * rr * GK * 1.1 + dy * el * r * R();
    g.fillStyle = BLOOD[2 + (R() < .4 ? 1 : 0)]; g.fillRect(Math.round(cx + ox), Math.round(cy + oy), 1, 1);
  }
}
function splat(s) { s.seed = s.seed || (Math.random() * 1e9 | 0) + 1; splats.push(s); if (splats.length > PERF.splats) splats.shift(); paintSplat(WORLD.blood, s); }
function resetFloor() { WORLD.clearBlood(); for (const s of splats) paintSplat(WORLD.blood, s); }
function bleed(x, y, z, dx, dy, n, power = 1) {
  n = Math.round(n * PERF.blood);
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(dy, dx) + rnd(-.9, .9) * (dx || dy ? 1 : 3.5), sp = rnd(20, 150) * power;
    drops.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), z: z + rnd(-4, 4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rnd(10, 130) * power, sz: Math.random() < .25 ? 2 : 1 });
  }
}
function gibs(x, y, z, n) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(30, 110); drops.push({ x, y, z: z + rnd(-6, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rnd(60, 170), sz: 3, gib: 1 }); } }
function drip(x, y, z) { drops.push({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), z, vx: rnd(-6, 6), vy: rnd(-6, 6), vz: rnd(-10, 10), sz: 1 }); }
function updateBlood(dt) {
  for (const d of drops) {
    d.vz -= 430 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    if (d.z <= 0) {
      const sp = Math.hypot(d.vx, d.vy);
      if (d.gib && !d.bounced) { d.bounced = 1; d.z = 0; d.vz = -d.vz * .3; d.vx *= .5; d.vy *= .5; splat({ x: d.x, y: d.y, r: 2.2, dark: 1 }); continue; }
      splat({ x: d.x, y: d.y, r: d.gib ? 2 : d.sz === 2 ? rnd(1.8, 3) : rnd(1, 1.8), el: Math.min(1.4, sp / 85), dx: d.vx, dy: d.vy, dark: d.gib });
      d.dead = 1;
    }
  }
  for (let i = drops.length - 1; i >= 0; i--) if (drops[i].dead) drops.splice(i, 1);
  for (const p of pools) {
    p.t += dt; if (p.t < 0) continue;
    p.r = Math.min(p.max, p.max * (1 - Math.exp(-p.t / 2.2)));
    if (p.t > 7 && !p.done) { p.done = 1; splat({ x: p.x, y: p.y, r: p.r, el: p.el, dx: p.dx, dy: p.dy, pool: 1, seed: p.seed }); }
  }
  for (let i = pools.length - 1; i >= 0; i--) if (pools[i].done) pools.splice(i, 1);
}

// ---------------------------------------------------------------- enemies
const foes = [], bolts = [];
let spawnIdx = 0;
const pendingSpawn = [];
const octOf = (dx, dy) => ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
const eInfo = (f) => ENEMIES[f.id].anims[f.anim];
const eSet = (f, a) => { if (f.anim !== a) { f.anim = a; f.t = 0; f.struck = false; } };
const eFrame = f => { const A = eInfo(f), n = Math.floor(f.t * (f.fps || A.fps || 8)); return A.loop ? n % A.n : Math.min(A.n - 1, n); };
const eDone = f => Math.floor(f.t * (f.fps || eInfo(f).fps)) >= eInfo(f).n;
const alive = f => f.anim !== 'death';
function spawnFoe(id) {
  // Somewhere free a little way off.
  const [x, y] = WORLD.freeNear(pl.x, pl.y, 200, 300);
  foes.push({ id, x, y, k: 0, anim: 'idle', t: Math.random(), hp: ESTAT[id].hp, fps: 0, dead: 0, cool: .8 + Math.random() * .8,
    side: Math.random() < .5 ? 1 : -1, flash: 0, barT: 0, kx: 0, ky: 0, seed: Math.random() * 100 });
  SFX.summon(panOf(foes[foes.length - 1]), id);
}
// The faithful, turned: each where it sat, and every one of them comes for him.
function possess(list) {
  list.sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y));
  list.forEach((p, n) => foes.push({ id: p.id, x: p.x, y: p.y, k: 6, anim: 'idle', t: Math.random(), hp: ESTAT[p.id].hp, fps: 0, dead: 0, cool: 1 + Math.random() * 1.5,
    side: Math.random() < .5 ? 1 : -1, flash: 0, barT: 0, kx: 0, ky: 0, seed: Math.random() * 100 }));
}
// The priest's blow, landing on frame 3 of every swing.
function priestBlow() {
  const s = WSTAT[pl.wid], fd = dirOf(pl.k), mult = pl.blow === 3 ? 1.5 : 1;
  let any = false;
  for (const f of foes) {
    if (!alive(f)) continue;
    const dx = f.x - pl.x, dy = f.y - pl.y, d = Math.hypot(dx, dy) || 1, sc = ENEMIES[f.id].look.scale || 1;
    if (d > s.reach + 6 * sc || (dx * fd[0] + dy * fd[1]) / d < s.cone) continue;
    any = true;
    const dmg = s.dmg * mult, E = ESTAT[f.id];
    f.hp -= dmg; f.flash = .1; f.barT = 3;
    const kb = s.knock * mult / Math.max(1, sc * sc); f.kx += dx / d * kb * 6; f.ky += dy / d * kb * 6;
    bleed(f.x, f.y, 34 * sc, dx / d, dy / d, Math.round(30 + dmg * 16), WEAPONS[pl.wid].two ? 1.25 : 1);
    splat({ x: f.x + dx / d * 4, y: f.y + dy / d * 4, r: 3 + dmg * 1.2 * sc, el: 1.5, dx, dy });
    pl.gore += .02 + dmg * .015; pl.fightT = 0;
    SFX.hit(pl.wid, pl.blow, f.hp <= 0, panOf(f));
    if (f.hp <= 0) {
      SFX.cry(f.id, 'death', panOf(f));
      f.anim = ''; f.fps = 0; eSet(f, 'death'); f.charge = null; pl.stats.kills++;
      bleed(f.x, f.y, 30 * sc, dx / d, dy / d, 110, 1.3); bleed(f.x, f.y, 26 * sc, 0, 0, 40, .8); gibs(f.x, f.y, 30 * sc, 10); pl.gore += .04;
      pools.push({ x: f.x, y: f.y, t: -.7, r: 0, max: 16 * sc + Math.random() * 5, el: .6, dx, dy, seed: (Math.random() * 1e9 | 0) + 1 });
    } else if (dmg >= E.poise) { f.anim = ''; f.fps = 0; eSet(f, 'hurt'); f.charge = null; f.combo = null; SFX.pain(f.id, pl.wid, pl.blow, panOf(f), true); }
    else SFX.pain(f.id, pl.wid, pl.blow, panOf(f), false);
  }
  if (any) { hitStop = .055; shake = Math.max(shake, .12); }
}
function priestShove() {
  const fd = dirOf(pl.k);
  let any = false;
  for (const f of foes) {
    if (!alive(f)) continue;
    const dx = f.x - pl.x, dy = f.y - pl.y, d = Math.hypot(dx, dy) || 1, sc = ENEMIES[f.id].look.scale || 1;
    if (d > 44 + 6 * sc || (dx * fd[0] + dy * fd[1]) / d < -.1) continue;
    any = true;
    const push = 135 / Math.max(1, sc * sc * .9);
    f.kx += dx / d * push; f.ky += dy / d * push;
    f.flash = .08; f.combo = null; f.charge = null; f.cool = Math.max(f.cool, .55);
    if (ESTAT[f.id].poise < 2.0 || !isAtk(f.anim)) { f.anim = ''; f.fps = 0; eSet(f, 'hurt'); }
  }
  puff(6, 16, pl.x + fd[0] * 14, pl.y + fd[1] * 14);
  if (any) { hitStop = .035; shake = Math.max(shake, .09); pad?.rumble(80, .4, .25); SFX.shove(true, panOf(pl)); }
  else SFX.shove(false, panOf(pl));
}
// How close each one stands to the priest, and how far its blows reach from there.
const sepOf = f => 8 * ((ENEMIES[f.id].look.scale || 1) + 1);
const reachOf = f => sepOf(f) + ENEMIES[f.id].range * .5 + 5;
const isAtk = a => a === 'atk' || a === 'atk2' || a === 'atk3';
const MULT = { atk: 1, atk2: .8, atk3: 1.4 };
const startAttack = (f, a, leap = false) => { f.fps = 0; f.anim = ''; eSet(f, a); f.leapA = leap; if (Math.random() < .55) SFX.cry(f.id, 'atk', panOf(f)); };
const nextCombo = f => { const C = ENEMIES[f.id].combos; f.combo = [...C[Math.random() * C.length | 0]]; startAttack(f, f.combo.shift()); };
function walkAnim(f, sp) { const A = ENEMIES[f.id].anims.walk; eSet(f, 'walk'); f.fps = A.hop ? 9 : A.n * sp * A.stance / (2 * A.stride); }

function updateFoes(dt) {
  for (const id of pendingSpawn.splice(0)) { if (ESETS[id]) spawnFoe(id); else pendingSpawn.push(id); }
  if (pl.mode !== 'atk' || frameOf() < 3) pl.hitDone = false;
  if (pl.mode === 'atk' && frameOf() === 3 && !pl.hitDone) { pl.hitDone = true; priestBlow(); }
  // The crucifix held up: the demon's own burn and are driven back, the possessed cower.
  const crossUp = pl.mode === 'cross' && pl.t * 8 >= 2, cd = dirOf(pl.k);
  SFX.crossOn(crossUp); SFX.prayOn(pl.mode === 'pray'); SFX.lowHp(pl.hp, pl.mode === 'pray' || pl.mode === 'dead');
  for (const f of foes) {
    f.t += dt; f.flash = Math.max(0, f.flash - dt); f.barT = Math.max(0, f.barT - dt);
    f.x += f.kx * dt; f.y += f.ky * dt; f.kx *= Math.exp(-dt * 8); f.ky *= Math.exp(-dt * 8);
    const E = ENEMIES[f.id], S = ESTAT[f.id], sc = E.look.scale || 1, dx = pl.x - f.x, dy = pl.y - f.y, d = Math.hypot(dx, dy) || 1;
    if (!alive(f)) { if (eDone(f)) f.dead += dt; continue; }
    if (f.dormant) {                                                                    // twitching where it stands, until he comes
      if (d < 95 || f.hp < S.hp || pl.mode === 'dead' && false) { f.dormant = false; f.cool = .3; SFX.cry(f.id, 'atk', panOf(f)); }
      else { f.k = octOf(dx, dy); eSet(f, 'idle'); f.fps = 7; continue; }
    }
    f.cowed = false;
    if (crossUp && d < 85 && (-dx * cd[0] - dy * cd[1]) / d > .45) {
      f.cowed = true; SFX.cry(f.id, 'cow', panOf(f)); f.x -= dx / d * 34 * dt; f.y -= dy / d * 34 * dt; f.combo = null; f.charge = null;
      if (S.demon) { f.burn = (f.burn || 0) + dt; if (f.burn > .45) { f.burn = 0; f.hp -= .5; SFX.sizzle(panOf(f)); f.flash = .1; f.barT = 3; bleed(f.x, f.y, 30 * sc, -dx / d, -dy / d, 6, .6);
        if (f.hp <= 0) { f.anim = ''; eSet(f, 'death'); pl.stats.kills++; SFX.cry(f.id, 'death', panOf(f)); bleed(f.x, f.y, 30 * sc, 0, 0, 60, 1); pools.push({ x: f.x, y: f.y, t: -.7, r: 0, max: 14 * sc, el: .3, dx: 1, dy: 0, seed: (Math.random() * 1e9 | 0) + 1 }); continue; } } }
      if (isAtk(f.anim) && eFrame(f) < 3) eSet(f, 'idle');
      if (f.anim !== 'hurt' && !isAtk(f.anim)) { f.k = octOf(dx, dy); eSet(f, 'idle'); f.fps = 0; }
      continue;
    }
    if (f.anim === 'hurt') { if (eDone(f)) { eSet(f, 'idle'); f.cool = Math.max(f.cool, .25); f.combo = null; } continue; }

    // The goat's charge: locked onto a line, gores whatever is at the end of it.
    if (f.charge) {
      const c = f.charge; c.t += dt;
      f.x += c.dx * 125 * dt; f.y += c.dy * 125 * dt; f.fps = 22;
      if (d < sepOf(f) + 6) { hurtPriest(S.dmg, c.dx, c.dy, 30, f.id, f); f.charge = null; if (f.anim !== 'hurt') { startAttack(f, 'atk'); f.t = 3 / eInfo(f).fps; f.struck = true; f.cool = 1.2; } }
      else if (c.t > 1.1) { f.charge = null; eSet(f, 'idle'); f.cool = .8; }
      continue;
    }
    // In the middle of a blow.
    if (isAtk(f.anim)) {
      const fr = eFrame(f);
      if (fr <= 1 && !f.leapA) f.k = octOf(dx, dy);                       // turns to follow you while winding up
      const ef = dirOf(f.k);
      if (f.leapA && fr >= 1 && fr <= 3) { const v = f.id === 'monja' ? 75 : f.id === 'diablillo' ? 95 : 120; f.x += ef[0] * v * dt; f.y += ef[1] * v * dt; }
      else if ((fr === 3 || fr === 4) && d > sepOf(f) + 2 && !(f.id === 'obispo' && f.anim !== 'atk2')) { f.x += ef[0] * 30 * dt; f.y += ef[1] * 30 * dt; }
      if (fr === 3 && !f.struck) {
        f.struck = true;
        const mult = MULT[f.anim];
        if (f.id === 'obispo' && f.anim !== 'atk2') SFX.fire(panOf(f)); else SFX.eswing(f.id, E.look.scale, panOf(f));
        if (f.id === 'obispo' && f.anim !== 'atk2') {
          const n = f.anim === 'atk3' ? 3 : 1, a0 = Math.atan2(dy, dx);
          for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * .32; bolts.push({ x: f.x + ef[0] * 12, y: f.y + ef[1] * 12, z: 32, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, t: 0, dmg: S.dmg * (n > 1 ? .8 : 1), by: f.id }); }
        } else {
          const aoe = (E.aoe || []).includes(f.anim), front = (dx * ef[0] + dy * ef[1]) / d;
          if (d < reachOf(f) + 8 && (aoe || front > .2)) hurtPriest(S.dmg * mult, dx, dy, f.id === 'carnicero' || f.id === 'crucificado' || f.id === 'cabrio' ? 14 : 5, f.id, f);
          if (aoe && f.id === 'cabrio') { shake = Math.max(shake, .25); SFX.stomp(panOf(f)); puff(14, 30, f.x + ef[0] * 14, f.y + ef[1] * 14); }
        }
      }
      if (eDone(f)) {
        if (f.combo && f.combo.length && d < reachOf(f) + 16 && pl.mode !== 'dead') { f.k = octOf(dx, dy); startAttack(f, f.combo.shift()); }
        else { f.combo = null; eSet(f, 'idle'); f.fps = 0; f.cool = .45 + Math.random() * .7; f.back = Math.random() < .3 ? .35 : 0; f.strafe = Math.random() < .55 ? (Math.random() < .5 ? 1 : -1) : 0; f.leapA = false; }
      }
      continue;
    }
    f.cool -= dt;
    if (pl.mode === 'dead') { eSet(f, 'idle'); f.fps = 0; continue; }
    f.k = octOf(dx, dy);
    const R = reachOf(f);
    // Their own tricks from a distance.
    if (f.cool <= 0) {
      if (f.id === 'cabrio' && d > 55 && d < 140) { f.charge = { dx: dx / d, dy: dy / d, t: 0 }; SFX.snort(panOf(f)); SFX.cry(f.id, 'atk', panOf(f)); eSet(f, 'walk'); continue; }
      if (E.leap && d > R + 6 && d < 78) { startAttack(f, 'atk', true); continue; }
      if (f.id === 'monja' && d > R + 4 && d < 52) { startAttack(f, 'atk', true); continue; }
      if (f.id === 'obispo' && d > R + 6 && d < 170) { startAttack(f, Math.random() < .4 ? 'atk3' : 'atk'); continue; }
    }
    // Close enough: stand and fight. Strike in combos; between them, step back, circle, or wait.
    if (d <= R + 4) {
      if (f.cool <= 0) { nextCombo(f); continue; }
      let mx = 0, my = 0, sp = 0;
      if (f.back > 0) { f.back -= dt; mx = -dx / d; my = -dy / d; sp = E.speed * .6; }
      else if (f.strafe) { mx = -dy / d * f.strafe; my = dx / d * f.strafe; sp = E.speed * .35; }
      if (sp) { f.x += mx * sp * dt; f.y += my * sp * dt; walkAnim(f, sp); } else { eSet(f, 'idle'); f.fps = 0; }
      continue;
    }
    // The bishop would rather keep his distance.
    if (f.id === 'obispo' && d < 70) { f.x -= dx / d * E.speed * dt; f.y -= dy / d * E.speed * dt; walkAnim(f, E.speed); continue; }
    let mx = dx / d, my = dy / d;
    if (f.id === 'monja' && d > R + 20) { mx += -dy / d * .9 * f.side; my += dx / d * .9 * f.side; }             // circles in
    if (f.id === 'diablillo') { const w = Math.sin(f.t * 5 + f.seed) * 1.1; mx += -dy / d * w; my += dx / d * w; } // zigzags
    const l = Math.hypot(mx, my); mx /= l; my /= l;
    let sp = E.speed;
    if (f.id === 'poseido' && Math.sin(f.t * 1.7 + f.seed) > .93) sp = 0;                                        // twitching stops
    if (f.id === 'obispo' && d < 110) sp = 0;
    f.x += mx * sp * dt; f.y += my * sp * dt;
    if (sp) { walkAnim(f, sp); f.k = octOf(mx, my); } else { eSet(f, 'idle'); f.fps = 0; }
  }
  // Keep them out of each other and out of the priest.
  const others = [...foes, pl];
  for (const a of foes) {
    if (!alive(a) || a.dormant) continue;                                               // the still ones keep their place
    for (const b of others) {
      if (a === b || (b !== pl && !alive(b))) continue;
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      const m = b === pl ? sepOf(a) : 9 * ((ENEMIES[a.id].look.scale || 1) + (ENEMIES[b.id].look.scale || 1));
      if (d > 0 && d < m) { const k = b === pl ? 1 : .5; a.x += dx / d * (m - d) * k; a.y += dy / d * (m - d) * k; }
    }
    WORLD.collide(a, 7 * (ENEMIES[a.id].look.scale || 1));
  }
  for (const f of foes) {
    if (!alive(f)) continue;
    const hurt = 1 - f.hp / ESTAT[f.id].hp, always = f.id === 'crucificado' || f.id === 'flagelante';
    f.dripT = (f.dripT || 0) - dt;
    if ((hurt > 0 || always) && f.dripT <= 0) { f.dripT = .5 / (hurt * 3 + (always ? 1 : 0) + .2); drip(f.x, f.y, 26 * (ENEMIES[f.id].look.scale || 1)); }
  }
  for (let i = foes.length - 1; i >= 0; i--) if (foes[i].dead > 30) foes.splice(i, 1);
  for (const b of bolts) {
    b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const dx = b.x - pl.x, dy = b.y - pl.y, d = Math.hypot(dx, dy) || 1;
    if (crossUp && d < 40 && (dx * cd[0] + dy * cd[1]) / d > .3) { b.t = 9; puff(6, 14, b.x, b.y); SFX.shatter(panOf(b)); continue; }   // shattered on the cross
    if (pl.mode === 'parry' && !pl.parryOut && !pl.parried && pl.t <= PARRY_WIN && d < 18) { b.t = 9; hurtPriest(b.dmg, b.vx, b.vy, 4, b.by, null); continue; }
    if (WORLD.solidAt(b.x, b.y)) { b.t = 9; puff(4, 10, b.x, b.y); continue; }
    if (d < 10 && pl.z < 20) { b.t = 9; if (hurtPriest(b.dmg, b.vx, b.vy, 4, b.by)) SFX.sizzle(panOf(pl)); }
  }
  for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].t > 2.2) bolts.splice(i, 1);
}

// ---------------------------------------------------------------- drawing
const view = { w: 400, h: 225, s: 3 }, cam = { x: LIVE ? LIVE.x : MAP.start[0], y: LIVE ? LIVE.y : MAP.start[1] }, look = { x: 0, y: 0 }, place = { name: '', t: 99 };
const panOf = o => Math.max(-1, Math.min(1, ((o.x - o.y) - (cam.x - cam.y)) * Math.SQRT1_2 / (view.w / 2) * .85));
let gallery = false, gIdx = 0, gT = 0, gWid = '', gWho = 0;
// The usual scale: close in, the way Diablo's camera sits over its hero. The cinematic's wide shots pull back to the hall.
let wideShot = false;
// (on a phone one CSS pixel a game pixel: a phone's screen is small, so the world is drawn at its finest, not doubled)
// The design view (from the pause menu): the camera far back, the whole church and its grounds in view, as when the
// map was being laid out. Remembered across reloads.
let designView = (() => { try { return localStorage.getItem('sacri-vista') === 'diseno'; } catch { return false; } })();
const baseScale = () => designView ? Math.max(.3125, Math.floor(Math.min(innerWidth / 680, innerHeight / 380)) * .15625)
  : MOBILE ? 1 : Math.max(2, Math.floor(Math.min(innerWidth / 680, innerHeight / 380)));
function resize() {
  const W = innerWidth, H = innerHeight;
  // The cinematic's wide shots pull back to half the scale: a whole number, so every pixel stays a clean square.
  view.s = gallery ? Math.max(1, Math.floor(Math.min(W / 560, H / 290))) : baseScale();   // the cinematic uses the same camera as the game
  view.w = Math.ceil(W / view.s); view.h = Math.ceil(H / view.s);
  cv.width = view.w; cv.height = view.h; cv.style.width = view.w * view.s + 'px'; cv.style.height = view.h * view.s + 'px';
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize);

function shadow(x, y, rx, ry, a) {
  ctx.fillStyle = `rgba(20,16,24,${a})`;
  for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + .5)) ** 2)); ctx.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); }
}
// The same sprite added on top of itself: a white-hot flash, cheap everywhere.
const scr = { ox: 0, oy: 0 };   // where the map's origin was drawn last frame
const glow = (fn, a) => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; fn(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; };
const drawS = (sh, a, k, f, x, y) => sh.draw(ctx, fkey(a, k, f), Math.round(x - OX), Math.round(y - OY));
const bar = (x, y, w, h, v, fg, bg = '#2a2228') => { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = fg; ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, v))), h); };
const HUD_ICON = {
  '': ['.........', '..####...', '.######..', '.#######.', '.#######.', '.######..', '..#####..', '...###...', '.........'],
  cruz: ['....#....', '...###...', '#########', '...###...', '....#....', '....#....', '....#....', '....#....', '...###...'],
  daga: ['........#', '.......#.', '......#..', '.....#...', '....#....', '..##.....', '..##.....', '.#.......', '#........'],
  machete: ['.......##', '......###', '.....###.', '....###..', '...###...', '..##.....', '..#......', '.#.......', '#........'],
  hacha: ['.....###.', '....####.', '...#####.', '....##...', '...#.....', '..#......', '.#.......', '#........', '.........'],
  candelabro: ['#...#...#', '#...#...#', '#########', '....#....', '....#....', '....#....', '....#....', '...###...', '..#####..'],
  horca: ['#.#.#....', '#.#.#....', '#####....', '..#......', '..#......', '..#......', '..#......', '..#......', '..#......'],
};
const HUD_DIG = {
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
};
function hudDigit(n, x, y, col) {
  const d = HUD_DIG[n]; if (!d) return;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (d[j][i] === '#') {
    ctx.fillStyle = '#080406'; ctx.fillRect(x + i + 1, y + j + 1, 1, 1);
    ctx.fillStyle = col; ctx.fillRect(x + i, y + j, 1, 1);
  }
}
function drawWaxSeal(cx, cy, intact, flash, idx = 0) {
  const hws = [2, 4, 5, 5, 6, 6, 6, 6, 6, 5, 5, 4, 2];
  const phase = (performance.now() / 1000 * .75 + idx * 1.05) % 3.4;
  const sheenOn = intact && phase < .42, sheenOff = Math.round((phase / .42) * 14 - 7);
  for (let idxY = 0; idxY < hws.length; idxY++) {
    const dy = idxY - 6, hw = hws[idxY];
    ctx.fillStyle = '#0e0412'; ctx.fillRect(cx - hw - 1, cy + dy, hw * 2 + 3, 1);
    if (intact) {
      ctx.fillStyle = flash ? '#fff4d0' : '#540812'; ctx.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
      if (Math.abs(dy) <= 5) {
        const iw = hw - 1;
        ctx.fillStyle = flash ? '#ffffff' : dy < -2 ? '#e83e36' : dy < 2 ? '#c81c20' : '#9e1018';
        ctx.fillRect(cx - iw, cy + dy, iw * 2 + 1, 1);
        if (!flash && dy < 0 && iw > 2) {
          ctx.fillStyle = dy < -3 ? '#ff7a68' : '#e83e36';
          ctx.fillRect(cx - iw, cy + dy, iw, 1);
        }
      }
      if (sheenOn && Math.abs(dy) <= 5) {
        const sx = cx + sheenOff - dy;
        if (sx >= cx - hw + 1 && sx <= cx + hw - 1) {
          ctx.fillStyle = 'rgba(255,248,242,.48)';
          ctx.fillRect(sx, cy + dy, 1, 1);
        }
      }
    } else {
      ctx.fillStyle = '#18101c'; ctx.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
      if (Math.abs(dy) <= 5) {
        const iw = hw - 1;
        ctx.fillStyle = dy < -1 ? '#36283c' : '#281c2c';
        ctx.fillRect(cx - iw, cy + dy, iw * 2 + 1, 1);
        if (dy < -2 && iw > 1) { ctx.fillStyle = '#46364c'; ctx.fillRect(cx - iw, cy + dy, iw, 1); }
      }
    }
  }
  if (intact) {
    // Lower-right internal caustic refraction glow
    if (!flash) {
      ctx.fillStyle = '#ff5e48'; ctx.fillRect(cx, cy + 3, 4, 1); ctx.fillRect(cx + 2, cy + 1, 2, 2);
      ctx.fillStyle = '#ff9274'; ctx.fillRect(cx + 1, cy + 4, 2, 1); ctx.fillRect(cx + 3, cy + 2, 1, 1);
    }
    // Delicate translucent crystalline cross glint
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(255,220,205,.38)';
    ctx.fillRect(cx, cy - 3, 1, 7); ctx.fillRect(cx - 3, cy, 7, 1);
    // Crisp pure-white glass specular highlight
    ctx.fillStyle = '#ffd8cc'; ctx.fillRect(cx - 3, cy - 3, 3, 1); ctx.fillRect(cx - 3, cy - 2, 1, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 3, cy - 3, 2, 1); ctx.fillRect(cx - 3, cy - 2, 1, 1);
    if (sheenOn && phase < .22) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 4, cy - 3, 3, 1); ctx.fillRect(cx - 3, cy - 4, 1, 3);
    }
  } else {
    ctx.fillStyle = '#09040c';
    ctx.fillRect(cx - 3, cy - 3, 2, 1); ctx.fillRect(cx - 2, cy - 2, 1, 2);
    ctx.fillRect(cx - 1, cy, 2, 1); ctx.fillRect(cx + 1, cy + 1, 2, 1); ctx.fillRect(cx + 2, cy + 2, 1, 2);
    ctx.fillRect(cx + 2, cy - 2, 2, 1); ctx.fillRect(cx + 1, cy - 1, 1, 1);
    ctx.fillRect(cx - 2, cy + 2, 1, 2);
  }
}
function lanceBar(x, y, w, h, tip, val, trail, pal, opts = {}) {
  const rowW = j => {
    const d = Math.abs(j - (h - 1) / 2) / ((h - 1) / 2 || 1);
    return w - Math.round(d * tip);
  };
  const bodyW = w - tip;
  // Outer 1px obsidian outline
  ctx.fillStyle = '#090508';
  ctx.fillRect(x - 1, y - 3, bodyW + 2, 1);
  ctx.fillRect(x - 1, y + h + 2, bodyW + 2, 1);
  for (let j = -2; j <= h + 1; j++) {
    const rw = rowW(Math.max(0, Math.min(h - 1, j)));
    ctx.fillRect(x - 2, y + j, 1, 1);
    ctx.fillRect(x + rw + 2, y + j, 1, 1);
  }
  // Double-beveled bronze frame (top/bottom)
  ctx.fillStyle = '#d4aa62'; ctx.fillRect(x - 1, y - 2, bodyW + 1, 1);
  ctx.fillStyle = '#8c6a3e'; ctx.fillRect(x - 1, y - 1, bodyW + 1, 1);
  ctx.fillStyle = '#5c3f20'; ctx.fillRect(x - 1, y + h, bodyW + 1, 1);
  ctx.fillStyle = '#3e2914'; ctx.fillRect(x - 1, y + h + 1, bodyW + 1, 1);
  for (let j = 0; j < h; j++) {
    const rw = rowW(j);
    ctx.fillStyle = j < h / 2 ? '#c49a58' : '#7a582c';
    ctx.fillRect(x - 1, y + j, 1, 1); ctx.fillRect(x + rw, y + j, 1, 1);
    ctx.fillStyle = j < h / 2 ? '#8c6a3e' : '#52381c';
    ctx.fillRect(x + rw + 1, y + j, 1, 1);
    ctx.fillStyle = j === 0 ? '#180d14' : '#12090e';
    ctx.fillRect(x, y + j, rw, 1);
  }
  // Trailing damage bar
  const tv = Math.max(0, Math.min(1, trail)), fv = Math.max(0, Math.min(1, val));
  const tw = Math.round(w * tv), fw = Math.round(w * fv);
  if (tw > fw) {
    for (let j = 0; j < h; j++) {
      const rw = Math.min(tw, rowW(j));
      if (rw > fw) { ctx.fillStyle = j === 0 ? '#fff4d2' : j === h - 1 ? '#b89b64' : '#e8d49c'; ctx.fillRect(x + fw, y + j, rw - fw, 1); }
    }
  }
  // 4-tone liquid fill
  if (fw > 0) {
    for (let j = 0; j < h; j++) {
      const rw = Math.min(fw, rowW(j));
      if (rw <= 0) continue;
      ctx.fillStyle = j === 0 ? pal.top : j === 1 ? pal.hi : j === h - 1 ? pal.bot : j >= h - 2 ? pal.lo : pal.mid;
      ctx.fillRect(x, y + j, rw, 1);
      if (fw < w && rw === fw) { ctx.fillStyle = pal.edge; ctx.fillRect(x + rw - 1, y + j, 1, 1); }
    }
  }
  // Glass graduation ticks at 25%, 50%, 75%
  if (opts.ticks) {
    for (const q of [.25, .5, .75]) {
      const tx = x + Math.round(bodyW * q);
      ctx.fillStyle = tx < x + fw ? 'rgba(255,235,210,.22)' : 'rgba(255,235,210,.08)';
      ctx.fillRect(tx, y, 1, h);
    }
  }
  // Heal sweep shimmer across filled bar
  if (opts.sweep > 0 && fw > 4) {
    const sx = x + Math.round((1 - opts.sweep) * (fw - 4));
    ctx.fillStyle = 'rgba(255,248,210,.45)';
    ctx.fillRect(sx, y, Math.min(4, x + fw - sx), h);
  }
  // Forged bronze spearhead finial cap on right end
  const fx = x + w + 1, fcy = y + Math.floor(h / 2), fh = Math.max(2, Math.floor(h / 2) + 1);
  for (let j = -fh; j <= fh; j++) {
    const span = Math.max(1, Math.round((1 - Math.abs(j) / (fh + .5)) * (tip + 2)));
    ctx.fillStyle = '#090508'; ctx.fillRect(fx, fcy + j, span + 1, 1);
    if (Math.abs(j) < fh) {
      ctx.fillStyle = j <= 0 ? '#d8b070' : '#7c5a2c';
      ctx.fillRect(fx, fcy + j, Math.max(1, span - 1), 1);
    }
  }
  ctx.fillStyle = '#3e2914'; ctx.fillRect(fx - 1, y, 1, h);
  ctx.fillStyle = '#fff0c4'; ctx.fillRect(fx + tip, fcy, 1, 1);
}
function drawHud() {
  const sx = hudFx.hitShake > 0 ? Math.round(Math.sin(hudFx.hitShake * 90)) : 0;
  const sy = hudFx.hitShake > 0 ? Math.round(Math.cos(hudFx.hitShake * 110)) : 0;
  const x0 = 10 + sx, y0 = 9 + sy, R = 15, cx = x0 + R + 1, cy = y0 + R + 1;
  // Forged bronze clasp joining the diamond seal and both bars
  ctx.fillStyle = '#090508'; ctx.fillRect(cx + R - 5, cy - 11, 10, 21);
  ctx.fillStyle = '#5c3f20'; ctx.fillRect(cx + R - 4, cy - 10, 8, 19);
  ctx.fillStyle = '#8c6a3e'; ctx.fillRect(cx + R - 4, cy - 10, 7, 17);
  ctx.fillStyle = '#d4aa62'; ctx.fillRect(cx + R - 4, cy - 10, 7, 1);

  // Health & stamina lance bars extending from the seal
  lanceBar(cx + 11, cy - 8, 114, 8, 4, pl.hp / HP, hudFx.hp / HP,
    { top: '#eb6c52', hi: '#c82820', mid: '#a21916', lo: '#761010', bot: '#4a080a', edge: '#ffe8b8' },
    { ticks: true, sweep: hudFx.healSweep });
  const stPal = hudFx.stFlash > 0
    ? { top: '#ffffff', hi: '#fff6d0', mid: '#f0cf78', lo: '#a68230', bot: '#6e5218', edge: '#ffffff' }
    : pl.tired > 0
      ? { top: '#ffe8a0', hi: '#ffcf60', mid: '#d89020', lo: '#8a5410', bot: '#563208', edge: '#fff2c4' }
      : { top: '#eae4d8', hi: '#c8c0b0', mid: '#9e9688', lo: '#6e685e', bot: '#4a443e', edge: '#ffffff' };
  lanceBar(cx + 10, cy + 3, 82, 5, 3, pl.st / ST, 0, stPal);

  // Double-beveled diamond reliquary seal (drawn over the clasp & bar roots)
  const lowPulse = pl.hp / HP < .35 ? (.5 + .5 * Math.sin(performance.now() / 150)) : 0;
  for (let dy = -R - 1; dy <= R + 1; dy++) {
    const ady = Math.abs(dy), w0 = R + 1 - ady;
    ctx.fillStyle = '#090508'; ctx.fillRect(cx - w0, cy + dy, w0 * 2 + 1, 1);
    if (ady <= R) {
      const w1 = R - ady;
      ctx.fillStyle = dy < 0 ? '#d8b070' : '#7a582c'; ctx.fillRect(cx - w1, cy + dy, w1 * 2 + 1, 1);
      if (ady <= R - 1) {
        const w2 = R - 1 - ady;
        ctx.fillStyle = dy < 0 ? '#a88248' : '#52381c'; ctx.fillRect(cx - w2, cy + dy, w2 * 2 + 1, 1);
        if (ady <= R - 2) {
          const w3 = R - 2 - ady;
          ctx.fillStyle = '#180e16'; ctx.fillRect(cx - w3, cy + dy, w3 * 2 + 1, 1);
          if (ady <= R - 3) {
            const w4 = R - 3 - ady;
            ctx.fillStyle = '#70522b'; ctx.fillRect(cx - w4, cy + dy, w4 * 2 + 1, 1);
            if (ady <= R - 4) {
              const w5 = R - 4 - ady;
              ctx.fillStyle = hudFx.seal > 0 ? '#2e2010' : lowPulse > .4 ? '#280a10' : '#110918';
              ctx.fillRect(cx - w5, cy + dy, w5 * 2 + 1, 1);
              if (ady <= R - 7) {
                const w6 = R - 7 - ady;
                ctx.fillStyle = hudFx.seal > 0 ? '#3e2c16' : lowPulse > .4 ? '#380e14' : '#22142c';
                ctx.fillRect(cx - w6, cy + dy, w6 * 2 + 1, 1);
              }
            }
          }
        }
      }
    }
  }
  // Subtle stained-glass lead lines & inner bronze halo ring
  ctx.fillStyle = '#0b0510';
  for (let i = -9; i <= 9; i++) { ctx.fillRect(cx + i, cy, 1, 1); ctx.fillRect(cx, cy + i, 1, 1); }
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const d = Math.hypot(dx, dy);
    if (d >= 4.2 && d <= 5.4) { ctx.fillStyle = dx + dy < 0 ? '#9c7840' : '#5e4422'; ctx.fillRect(cx + dx, cy + dy, 1, 1); }
  }
  // Flared Gothic gold cross inside the seal
  const crCol = hudFx.seal > 0 ? '#fff2b8' : lowPulse > .5 ? '#e0483c' : '#d8b068';
  ctx.fillStyle = '#080406';
  ctx.fillRect(cx, cy - 6, 3, 14); ctx.fillRect(cx - 5, cy - 2, 12, 3);
  ctx.fillRect(cx - 1, cy - 7, 4, 2); ctx.fillRect(cx - 1, cy + 6, 4, 2);
  ctx.fillStyle = crCol;
  ctx.fillRect(cx - 1, cy - 7, 2, 14); ctx.fillRect(cx - 5, cy - 3, 10, 2);
  ctx.fillRect(cx - 2, cy - 7, 4, 1); ctx.fillRect(cx - 2, cy + 6, 4, 1);
  ctx.fillRect(cx - 5, cy - 4, 1, 4); ctx.fillRect(cx + 4, cy - 4, 1, 4);
  ctx.fillStyle = '#f2d488'; ctx.fillRect(cx - 1, cy - 7, 1, 13); ctx.fillRect(cx - 5, cy - 3, 9, 1);
  ctx.fillStyle = '#fff6d4'; ctx.fillRect(cx - 1, cy - 3, 2, 1);
  // 4 ornate gold corner finials
  for (const [fx, fy] of [[cx, cy - R - 1], [cx, cy + R + 1], [cx - R - 1, cy], [cx + R + 1, cy]]) {
    ctx.fillStyle = '#090508'; ctx.fillRect(fx - 2, fy - 2, 5, 5);
    ctx.fillStyle = '#8c6a3e'; ctx.fillRect(fx - 1, fy - 1, 3, 3);
    ctx.fillStyle = '#d8b070'; ctx.fillRect(fx - 1, fy - 1, 2, 2);
    ctx.fillStyle = '#fff2c4'; ctx.fillRect(fx - 1, fy - 1, 1, 1);
  }

  // Top-right: Violet embroidered exorcism stole ([1] weapon, [2] 3 crimson wax seals)
  const w = 27, rx = view.w - w - 12, ry = MOBILE ? 26 : 7, bodyH = 108, scx = rx + 13;
  // Bronze hanging rod with finial knobs
  ctx.fillStyle = '#09040b'; ctx.fillRect(rx - 5, ry - 1, w + 10, 4);
  ctx.fillStyle = '#8c6a3e'; ctx.fillRect(rx - 4, ry, w + 8, 2);
  ctx.fillStyle = '#d8b070'; ctx.fillRect(rx - 3, ry, w + 6, 1);
  for (const fx of [rx - 5, rx + w + 1]) {
    ctx.fillStyle = '#09040b'; ctx.fillRect(fx - 1, ry - 2, 6, 6);
    ctx.fillStyle = '#8c6a3e'; ctx.fillRect(fx, ry - 1, 4, 4);
    ctx.fillStyle = '#d8b070'; ctx.fillRect(fx, ry - 1, 3, 1);
  }
  // Violet silk body + gold embroidered side trim
  const sy0 = ry + 3;
  ctx.fillStyle = '#09040b'; ctx.fillRect(rx - 1, sy0, w + 2, bodyH);
  ctx.fillStyle = '#1e0c28'; ctx.fillRect(rx, sy0, w, bodyH);
  ctx.fillStyle = '#2a1236'; ctx.fillRect(rx + 3, sy0, w - 6, bodyH);
  ctx.fillStyle = '#3a1b4a'; ctx.fillRect(rx + 9, sy0, w - 18, bodyH);
  ctx.fillStyle = '#14071c'; ctx.fillRect(rx, sy0, w, 1);
  for (let j = 0; j < bodyH; j++) {
    ctx.fillStyle = j % 2 === 0 ? '#d4ae60' : '#a8803e';
    ctx.fillRect(rx + 1, sy0 + j, 2, 1); ctx.fillRect(rx + w - 3, sy0 + j, 2, 1);
  }
  // Swallowtail pointed hem & golden fringe
  const hy = sy0 + bodyH;
  for (let j = 0; j < 7; j++) {
    const hw = 13 - j * 2;
    if (hw < 0) break;
    ctx.fillStyle = '#09040b'; ctx.fillRect(scx - hw - 1, hy + j, hw * 2 + 3, 1);
    ctx.fillStyle = '#2a1236'; ctx.fillRect(scx - hw, hy + j, hw * 2 + 1, 1);
    ctx.fillStyle = '#d4ae60'; ctx.fillRect(scx - hw, hy + j, 2, 1); ctx.fillRect(scx + hw - 1, hy + j, 2, 1);
  }
  for (let i = 1; i < w - 1; i += 2) {
    const d = Math.abs(i - 13), fy = hy + Math.min(6, Math.floor((13 - d) / 2)) + 1;
    ctx.fillStyle = '#d8b068'; ctx.fillRect(rx + i, fy, 1, 2);
    ctx.fillStyle = '#9c7434'; ctx.fillRect(rx + i, fy + 2, 1, 2);
    if (i % 4 === 1) { ctx.fillStyle = '#66481c'; ctx.fillRect(rx + i, fy + 4, 1, 1); }
  }
  // Upper section: [1] Embroidered gold weapon (2x crisp pixel scale)
  const wOn = pl.wid === pl.slotWpn, wIc = HUD_ICON[pl.slotWpn];
  if (wIc) {
    const ix = rx + 5, iy = ry + 11, col = wOn ? '#e8c474' : '#6e5642';
    wIc.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '#') {
        ctx.fillStyle = '#120618'; ctx.fillRect(ix + i * 2 + 1, iy + j * 2 + 1, 2, 2);
        ctx.fillStyle = wOn && j < 3 ? '#fff0c4' : col; ctx.fillRect(ix + i * 2, iy + j * 2, 2, 2);
      }
    });
  }
  hudDigit(1, rx + w - 7, ry + 28, wOn ? '#d8b468' : '#7a6650');
  // Gold embroidered divider
  for (let i = 4; i < w - 4; i += 2) { ctx.fillStyle = '#8c6a36'; ctx.fillRect(rx + i, ry + 37, 1, 1); }
  // Lower section: [2] 3 embossed crimson wax seals
  hudDigit(2, rx + w - 7, ry + 43, pl.potions > 0 ? '#d8b468' : '#6c5a58');
  for (let i = 0; i < MAX_POTIONS; i++) drawWaxSeal(scx, ry + 57 + i * 19, i < pl.potions, hudFx.potFlash > 0 && i === pl.potions, i);
}

function drawPlay() {
  ctx.fillStyle = '#0b090a'; ctx.fillRect(0, 0, view.w, view.h);
  // The cinematic's wide shots draw the world smaller (Z < 1), so the whole hall fits on the same canvas.
  // (the cinematic's wide shots use a smaller whole-number scale instead: see resize)
  const Z = 1, VW = view.w, VH = view.h;
  ctx.save();
  // ox, oy: where the map's origin lands on screen, so the camera's spot is in the middle (a little low: he stands, the view is above).
  const sk = shake > 0 ? 2 : 0, [csx, csy] = toScreen(cam.x, cam.y, 0);
  const ox = Math.round(VW / 2 - csx) + (sk ? Math.round(rnd(-sk, sk)) : 0), oy = Math.round(VH / 2 + 18 - csy) + (sk ? Math.round(rnd(-sk, sk)) : 0);
  scr.ox = ox; scr.oy = oy;
  WORLD.focus(pl.x, pl.y);
  WORLD.drawFloor(ctx, ox, oy, VW, VH, INTRO.active ? 6 : 2);
  for (const p of pools) if (p.t > 0 && !p.done) {
    if (!p.cv || p.r - p.cr >= .8) {
      const R = Math.ceil(p.r * (1 + p.el)) + 4; p.cv = p.cv || document.createElement('canvas'); p.cv.width = R * 2 + 1; p.cv.height = Math.ceil(R * GK * 2.6) + 4;
      p.cr = p.r; const [sx, sy] = toScreen(p.x, p.y, 0); p.ax = Math.round(sx) - R; p.ay = Math.round(sy - WORLD.heightAt(p.x, p.y)) - Math.ceil(R * GK * 1.3) - 2;
      const g = p.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, -p.ax, -p.ay); g.clearRect(p.ax, p.ay, p.cv.width, p.cv.height); paintSplat(g, { x: p.x, y: p.y, r: p.r, el: p.el, dx: p.dx, dy: p.dy, pool: 1, seed: p.seed });
    }
    ctx.drawImage(p.cv, p.ax + ox, p.ay + oy);
  }
  for (const p of dust) { const [sx, sy] = toScreen(p.x, p.y, p.z), a = 1 - p.t / p.life; ctx.fillStyle = `rgba(120,112,108,${a * .55})`; ctx.fillRect(Math.round(ox + sx), Math.round(oy + sy), 2, 2); }
  if (ctrlMode === 'mouse' && mDest && mPath.length) {
    const [dx, dy] = toScreen(mDest.x, mDest.y, 0);
    ctx.strokeStyle = 'rgba(235,200,120,.38)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(ox + dx, oy + dy - WORLD.heightAt(mDest.x, mDest.y), 4.5, 4.5 * GK, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (mPulse) {
    const p = mPulse.t / .36, [sx, sy] = toScreen(mPulse.x, mPulse.y, 0), px = ox + sx, py = oy + sy - WORLD.heightAt(mPulse.x, mPulse.y);
    if (mPulse.kind === 'atk') {
      const rx = 14 - p * 8;
      ctx.strokeStyle = `rgba(225,48,38,${(1 - p) * .88})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(px, py, rx, rx * GK, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(255,95,70,${1 - p})`;
      ctx.fillRect(Math.round(px - 1), Math.round(py - rx * GK - 2), 2, 3);
      ctx.fillRect(Math.round(px - 1), Math.round(py + rx * GK - 1), 2, 3);
    } else {
      const rx = 4 + p * 12, rx2 = Math.max(1, 10 - p * 8);
      ctx.strokeStyle = `rgba(235,200,120,${(1 - p) * .8})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(px, py, rx, rx * GK, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(170,220,145,${(1 - p) * .65})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(px, py, rx2, rx2 * GK, 0, 0, Math.PI * 2); ctx.stroke();
      const cy = Math.round(py - (1 - p) * 7);
      ctx.fillStyle = `rgba(235,215,150,${1 - p})`;
      ctx.fillRect(Math.round(px - 2), cy - 2, 4, 1); ctx.fillRect(Math.round(px - 1), cy - 1, 2, 2);
    }
  }
  const tFoe = (mTarget && alive(mTarget)) ? mTarget : (mHover && alive(mHover)) ? mHover : null;
  if (tFoe) {
    const [sx, sy] = toScreen(tFoe.x, tFoe.y, 0);
    ctx.strokeStyle = 'rgba(220,48,38,.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(ox + sx, oy + sy - WORLD.heightAt(tFoe.x, tFoe.y), 13, 13 * GK, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // The crucifix's reach, a faint holy glare on the floor.
  if (pl.mode === 'cross' && pl.t * 8 >= 2) {
    const cd = dirOf(pl.k), [cx, cy] = toScreen(pl.x + cd[0] * 40, pl.y + cd[1] * 40, 0);
    const g = ctx.createRadialGradient(ox + cx, oy + cy, 2, ox + cx, oy + cy, 46); g.addColorStop(0, 'rgba(255,236,170,.32)'); g.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = g; ctx.fillRect(ox + cx - 50, oy + cy - 50, 100, 100);
  }
  const [gx, gy0] = toScreen(pl.x, pl.y, 0), gy = gy0 - WORLD.heightAt(pl.x, pl.y), hz = pl.z;   // lifted when he stands on the dais
  const lying = pl.anim === 'death' && frameOf() >= 7, f = pl.frame ?? frameOf();
  const onTop = pl.z > 0 && WORLD.supportAt(pl.x, pl.y) > 0, sup = Math.min(hz, WORLD.supportAt(pl.x, pl.y));
  const list = [{ d: pl.x + pl.y + (onTop ? 45 : 0), draw: () => {
    shadow(ox + gx, oy + gy - sup * GV, Math.max(6, (lying ? 20 : 12) - (hz - sup) * .12), Math.max(3, (5 - hz * .05) * GK * 2), Math.max(.08, .22 - hz * .004));
    const cp = INTRO.priestPose();
    if (cp) { const c = figCanvas(['c', cp.name, cp.f, cp.k].join(), () => bakeCine(cp.name, cp.f, cp.k)); ctx.drawImage(c, Math.round(ox + gx - OX), Math.round(oy + gy - OY)); }
    else drawS(SETS[pl.wid], pl.anim, pl.k, f, ox + gx, oy + gy - hz * GV);
    if (pl.flash > 0) glow(() => drawS(SETS[pl.wid], pl.anim, pl.k, f, ox + gx, oy + gy - hz * GV), .75);
    ctx.globalAlpha = 1;
  } }];
  for (const e of foes) if (WORLD.shownAt(e.x, e.y)) list.push({ d: e.x + e.y - (!alive(e) && eDone(e) ? 40 : 0), draw: () => {
    const [sx, sy0] = toScreen(e.x, e.y, 0), sy = sy0 - WORLD.heightAt(e.x, e.y), sc = ENEMIES[e.id].look.scale || 1;
    ctx.globalAlpha = e.dead > 28 ? Math.max(0, 1 - (e.dead - 28) / 2) : 1;
    shadow(ox + sx, oy + sy, Math.round(12 * sc), Math.max(3, Math.round(5 * sc * GK * 2)), .2);
    drawS(ESETS[e.id], e.anim, e.k, eFrame(e), ox + sx, oy + sy);
    if (e.flash > 0) glow(() => drawS(ESETS[e.id], e.anim, e.k, eFrame(e), ox + sx, oy + sy), .8);
    else if (e.cowed && ESTAT[e.id].demon) glow(() => drawS(ESETS[e.id], e.anim, e.k, eFrame(e), ox + sx, oy + sy), .35 + .2 * Math.sin(performance.now() / 70));
    ctx.globalAlpha = 1;
    if (alive(e) && e.barT > 0 && !CLIP) bar(Math.round(ox + sx - 9), Math.round(oy + sy - 64 * sc), 18, 2, e.hp / ESTAT[e.id].hp, '#b8261c');
  } });
  list.push(...WORLD.blocks(ox, oy, VW, VH, INTRO.active ? -1e5 : ox + gx, oy + gy - 24, pl.x + pl.y, pl.x, pl.y), ...INTRO.drawables(ox, oy));
  list.sort((p, q) => p.d - q.d).forEach(o => o.draw(ctx));
  // Behind the church, out in the open: his shape shows through it, so he is never lost.
  if (WORLD.hidden() && !INTRO.active && !INTRO.priestPose()) { ctx.globalAlpha = .55; drawS(SETS[pl.wid], pl.anim, pl.k, f, ox + gx, oy + gy - hz * GV); ctx.globalAlpha = 1; }
  for (const d of drops) {
    const up = WORLD.heightAt(d.x, d.y), [sx, sy] = toScreen(d.x, d.y, d.z).map((v, n) => n ? v - up : v), [tx, ty] = toScreen(d.x - d.vx * .02, d.y - d.vy * .02, d.z - d.vz * .02).map((v, n) => n ? v - up : v);
    ctx.fillStyle = BLOOD[2]; ctx.fillRect(Math.round(ox + tx), Math.round(oy + ty), 1, 1);
    ctx.fillStyle = d.gib ? BLOOD[1] : BLOOD[4]; ctx.fillRect(Math.round(ox + sx), Math.round(oy + sy), d.sz, d.sz);
    if (d.gib) { ctx.fillStyle = BLOOD[5]; ctx.fillRect(Math.round(ox + sx), Math.round(oy + sy), 1, 1); }
  }
  for (const b of bolts) {
    const [sx, sy] = toScreen(b.x, b.y, b.z), fl = (b.t * 20 | 0) & 1, [tx, ty] = toScreen(b.x - b.vx * .06, b.y - b.vy * .06, b.z);
    ctx.fillStyle = 'rgba(138,22,6,.6)'; ctx.fillRect(Math.round(ox + tx - 2), Math.round(oy + ty - 2), 4, 4);
    ctx.fillStyle = '#ff6a1e'; ctx.fillRect(Math.round(ox + sx - 3), Math.round(oy + sy - 3), 6, 6);
    ctx.fillStyle = fl ? '#ffc050' : '#d0380e'; ctx.fillRect(Math.round(ox + sx - 1), Math.round(oy + sy - 2), 3, 3);
  }
  for (const r of parryRings) {
    const p = r.t / r.life, a = 1 - p, [sx, sy] = toScreen(r.x, r.y, r.z);
    const px = Math.round(ox + sx), py = Math.round(oy + sy - WORLD.heightAt(r.x, r.y));
    const arm = Math.max(2, Math.round((r.gold ? 6 : 4) * (1 - p * .55)));
    ctx.fillStyle = r.gold ? `rgba(255,210,100,${a * .85})` : `rgba(200,220,245,${a * .75})`;
    ctx.fillRect(px - arm, py, arm * 2 + 1, 1);
    ctx.fillRect(px, py - arm, 1, arm * 2 + 1);
    if (r.gold && p < .65) {
      const d = Math.max(1, Math.round(arm * .45));
      ctx.fillRect(px - d, py - d, 1, 1); ctx.fillRect(px + d, py - d, 1, 1);
      ctx.fillRect(px - d, py + d, 1, 1); ctx.fillRect(px + d, py + d, 1, 1);
    }
    ctx.fillStyle = `rgba(255,252,235,${a})`;
    ctx.fillRect(px - 1, py - 1, 2, 2);
  }
  for (const s of sparks) {
    const p = 1 - s.t / s.life, up = WORLD.heightAt(s.x, s.y), [sx, sy] = toScreen(s.x, s.y, s.z), [tx, ty] = toScreen(s.x - s.vx * .025, s.y - s.vy * .025, s.z - s.vz * .025);
    ctx.fillStyle = s.gold ? `rgba(255,190,70,${p * .7})` : `rgba(180,200,230,${p * .6})`;
    ctx.fillRect(Math.round(ox + tx), Math.round(oy + ty - up), 1, 1);
    ctx.fillStyle = s.gold ? `rgba(255,248,200,${p})` : `rgba(235,240,255,${p})`;
    ctx.fillRect(Math.round(ox + sx), Math.round(oy + sy - up), s.gold && p > .5 ? 2 : 1, s.gold && p > .5 ? 2 : 1);
  }
  // The dark: candles, moonlight through the windows, his own small light, fire, the crucifix.
  INTRO.drawFx(ctx, ox, oy);
  const dyn = [{ x: pl.x, y: pl.y, z: 26 + WORLD.heightAt(pl.x, pl.y) / GV, col: [150, 140, 128], r: 60 }, ...INTRO.lights()];
  for (const b of bolts) dyn.push({ x: b.x, y: b.y, z: b.z, col: [255, 120, 40], r: 34, flicker: 1 });
  if (pl.mode === 'cross' && pl.t * 8 >= 2) dyn.push({ x: pl.x, y: pl.y, z: 40, col: [240, 210, 130], r: 70, flicker: 2 });
  if (parryRings.length) dyn.push({ x: parryRings[0].x, y: parryRings[0].y, z: 28, col: [255, 225, 140], r: 36, flicker: 1 });
  WORLD.lightUp(ctx, ox, oy, VW, VH, dyn, performance.now() / 1000, { noFog: Z < 1 });
  ctx.restore();
  // The edges of the view sink into black.
  // (out in the open, with the whole grounds in view, the edges of the screen darken only a little)
  const outV = WORLD.outside() && !INTRO.active, vg = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * (outV ? .6 : .42), view.w / 2, view.h / 2, view.w * (outV ? .75 : .62));
  vg.addColorStop(0, 'rgba(4,2,6,0)'); vg.addColorStop(1, outV ? 'rgba(4,2,6,.22)' : 'rgba(4,2,6,.62)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, view.w, view.h);
  { const k = baseScale() / view.s; ctx.save(); ctx.scale(k, k); INTRO.overlay(ctx, view.w / k, view.h / k); ctx.restore(); }
  // The name of the place he has walked into: comes up in the old red letters, stays a moment, goes.
  if (place.t < 4.2 && place.name) {
    const a = place.t < .6 ? place.t / .6 : place.t > 3.2 ? Math.max(0, (4.2 - place.t)) : 1;
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '24px "Jacquard 24"';
    const y = Math.round(view.h * .2), bw = Math.min(view.w, ctx.measureText(place.name).width + 120);
    const band = ctx.createLinearGradient(view.w / 2 - bw / 2, 0, view.w / 2 + bw / 2, 0);   // a soft dark band so it reads over anything
    band.addColorStop(0, 'rgba(6,2,4,0)'); band.addColorStop(.25, 'rgba(6,2,4,.55)'); band.addColorStop(.75, 'rgba(6,2,4,.55)'); band.addColorStop(1, 'rgba(6,2,4,0)');
    ctx.fillStyle = band; ctx.fillRect(Math.round(view.w / 2 - bw / 2), y - 22, Math.round(bw), 32);
    ctx.fillStyle = '#140103'; ctx.fillText(place.name, Math.round(view.w / 2), y + 2); ctx.fillStyle = '#a3150f'; ctx.fillText(place.name, Math.round(view.w / 2), y);
    const w = Math.min(view.w * .5, ctx.measureText(place.name).width + 30); ctx.fillStyle = 'rgba(163,21,15,.5)'; ctx.fillRect(Math.round(view.w / 2 - w / 2), y + 5, Math.round(w), 1);
    ctx.restore();
  }
  // Near a door: what E does.
  const dn = pl.mode === 'ground' ? WORLD.doorNear(pl.x, pl.y) : -1;
  if (dn >= 0 && !CLIP && !MOBILE) {
    const txt = 'E  ' + (WORLD.doorOpen(dn) ? 'cerrar' : 'abrir'); ctx.save(); ctx.font = '16px "Pixelify Sans"'; ctx.textAlign = 'center';
    const w = ctx.measureText(txt).width + 14, x = Math.round(view.w / 2), y = Math.round(view.h * .74);
    ctx.fillStyle = 'rgba(6,2,4,.6)'; ctx.fillRect(Math.round(x - w / 2), y - 13, Math.round(w), 18);
    ctx.fillStyle = '#000'; ctx.fillText(txt, x + 1, y + 1); ctx.fillStyle = '#c8b89a'; ctx.fillText(txt, x, y); ctx.restore();
  }
  // Health and stamina; red at the edges when he's close to the end.
  const low = 1 - pl.hp / HP;
  if (low > .55 && pl.mode !== 'dead' && !CLIP) { const a = (low - .55) * (.9 + .3 * Math.sin(performance.now() / 160)); const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * .35, view.w / 2, view.h / 2, view.w * .7); g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, `rgba(120,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h); }
  if (pl.mode === 'dead') drawDeath(ox + gx, oy + gy);
  else if (!CLIP && !INTRO.active) drawHud();
  if (hud.style.opacity !== '0') hud.style.opacity = 0;
  if (touch) touch.draw(ctx);
}

// Colour drains out of the world, the dark closes in on the body until only it and its blood are lit, and ash rises.
function drawDeath(px, py) {
  const t = pl.deathT, dk = Math.min(1, t / 2.4), e = dk * dk * (3 - 2 * dk);
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${e * .8})`; ctx.fillRect(0, 0, view.w, view.h);
  ctx.globalCompositeOperation = 'source-over';
  const cy = py - 6, r0 = 8 + 10 * (1 - e), r1 = r0 + 26 + (1 - e) * view.w;
  const g = ctx.createRadialGradient(px, cy, r0, px, cy, r1);
  g.addColorStop(0, `rgba(40,4,6,${.55 * e})`); g.addColorStop(.45, `rgba(16,2,4,${.85 * e})`); g.addColorStop(1, `rgba(6,0,2,${.96 * e})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  const v = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * .3, view.w / 2, view.h / 2, view.w * .75);
  v.addColorStop(0, 'rgba(90,0,0,0)'); v.addColorStop(1, `rgba(70,0,6,${.5 * e})`); ctx.fillStyle = v; ctx.fillRect(0, 0, view.w, view.h);
  for (const a of ash) {
    const k = Math.min(1, a.t / .6) * Math.max(0, 1 - a.t / a.life);
    ctx.fillStyle = a.ember ? `rgba(220,${70 + (a.seed * 60 | 0)},20,${k * .9})` : `rgba(150,140,140,${k * .5})`;
    ctx.fillRect(Math.round(a.x), Math.round(a.y), a.s, a.s);
  }
}
function updateAsh(dt) {
  if (pl.mode !== 'dead') { ash.length = 0; return; }
  for (const a of ash) { a.t += dt; a.x += (a.vx + Math.sin(a.t * 1.3 + a.seed * 9) * 4) * dt; a.y += a.vy * dt; }
  for (let i = ash.length - 1; i >= 0; i--) if (ash[i].t > ash[i].life) ash.splice(i, 1);
}

// ---------------------------------------------------------------- pause
let paused = false, pSel = 0, pPage = 'main';
const P_ITEMS = [['Continuar', () => setPause(false)], ['Controles', () => { pPage = 'keys'; renderPause(); }],
  ['Invocar enemigo', () => { const id = ENEMY_IDS[spawnIdx % ENEMY_IDS.length]; spawnIdx++; wantE = id; pendingSpawn.push(id); setPause(false); }],
  ['Horda de seis', () => { for (let i = 0; i < 6; i++) pendingSpawn.push(ENEMY_IDS[Math.random() * ENEMY_IDS.length | 0]); setPause(false); }],
  ['Reiniciar combate', () => { restart(); setPause(false); }], [() => 'Sonido: ' + SFX.label(), () => { SFX.cycle(); renderPause(); }],
  [() => 'Movimiento: ' + (ctrlMode === 'mouse' ? 'ratón (Diablo / LoL)' : 'teclado'), () => { setCtrlMode(ctrlMode === 'mouse' ? 'keys' : 'mouse'); renderPause(); }],
  [() => 'Vista: ' + (designView ? 'diseño' : 'juego'), () => { designView = !designView; try { localStorage.setItem('sacri-vista', designView ? 'diseno' : 'juego'); } catch {} resize(); renderPause(); }], ['Galería', () => { setPause(false); gallery = true; gT = 0; gWid = pl.wid; resize(); hud.style.opacity = 1; }]];
const P_KEYS = [['WASD / flechas', 'caminar'], ['Shift', 'correr'], ['Q', 'rodar (esquiva, invulnerable)'], ['Clic der. / G', 'parry (cubrirse y desviar golpes)'], ['Z', 'empujar (aleja enemigos en área frontal)'], ['Espacio', 'saltar'], ['C', 'agacharse / levantarse'],
  ['1 · 0', 'sacar / guardar arma equipada'], ['2', 'beber poción de cura (3)'], ['Clic', 'golpe (clic otra vez encadena 1 → 2 → 3)'], ['J / K / L', 'golpe 1 / 2 / 3'],
  ['R', 'rezar: cura, pero te deja expuesto'], ['F (mantener)', 'crucifijo: repele, y quema a los demoníacos'], ['E', 'interactuar'],
  ['N', 'invocar al siguiente enemigo'], ['B', 'horda de seis'], ['M', 'mapa'], ['X', 'quitar enemigos y limpiar la sangre'], ['V', 'sonido: anterior / retro / no'], ['Tab', 'galería de animaciones'], ['Esc / P', 'pausa']];
const P_MOUSE = [['Clic der. (suelo / mantener)', 'moverse hacia el cursor rodeando obstáculos'],
  ['Clic der. / izq. (enemigo)', 'perseguir y atacar objetivo'],
  ['Clic izq. / Shift+Clic', 'atacar quieto hacia el cursor (mantener: combo)'],
  ['G', 'parry (cubrirse y desviar golpes)'],
  ['Z', 'empujar (aleja enemigos en área frontal)'],
  ['S · Q', 'detenerse · rodar hacia el cursor']];
const P_PAD = [['Stick izq. / Cruceta', 'caminar (inclinar al máximo o RT/L3: correr)'],
  ['X / □', 'golpe (encadena 1 → 2 → 3)'], ['A / ✕', 'saltar · aceptar en menú'],
  ['B / ○', 'rodar · volver en menú'], ['Y / △', 'puerta o rezar (curar)'],
  ['LT (mantener)', 'crucifijo: repele y quema'], ['LB / RB', 'cambiar arma'],
  ['R3 · Select · Start', 'agacharse/deslizar · mapa · pausa']];
function renderPause() {
  if (pPage === 'keys') {
    const base = ctrlMode === 'mouse' ? [...P_MOUSE, ...P_KEYS.slice(3)] : P_KEYS;
    const list = pad?.connected ? [...base, ['Mando', 'conectado'], ...P_PAD] : [...base, ...P_PAD];
    pauseEl.innerHTML = `<div class="p-title">Controles (${ctrlMode === 'mouse' ? 'Ratón · Diablo / LoL' : 'Teclado'}${pad?.connected ? ' + Mando' : ''})</div><div class="p-keys">${list.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('')}</div>
      <div class="p-item sel" data-i="back">Volver</div>`;
  } else {
    pauseEl.innerHTML = `<div class="p-title">Pausa</div>${P_ITEMS.map(([t], i) => `<div class="p-item${i === pSel ? ' sel' : ''}" data-i="${i}">${typeof t === 'function' ? t() : t}</div>`).join('')}
      <div class="p-hint">↑ ↓ elegir · Enter aceptar · Esc continuar${pad?.connected ? ' · Mando conectado' : ''}</div>`;
  }
  for (const el of pauseEl.querySelectorAll('.p-item')) {
    el.onmouseenter = () => { if (el.dataset.i !== 'back') { pSel = +el.dataset.i; for (const o of pauseEl.querySelectorAll('.p-item')) o.classList.toggle('sel', o === el); } };
    el.onclick = () => { if (el.dataset.i === 'back') { pPage = 'main'; renderPause(); } else P_ITEMS[+el.dataset.i][1](); };
  }
}
function setPause(on) {
  paused = on; pPage = 'main'; if (on) { pSel = 0; SFX.prayOn(false); clearMouseMove(); }
  pauseEl.classList.toggle('on', on); if (on) renderPause(); else pauseEl.innerHTML = '';
  keys.clear();
}
function pauseInput() {
  if (pPage === 'keys') { if (pressed('Escape') || pressed('Enter') || pressed('Space') || pressed('Backspace')) { pPage = 'main'; renderPause(); } return; }
  if (pressed('Escape') || pressed('KeyP')) { setPause(false); return; }
  const n = P_ITEMS.length;
  if (pressed('ArrowDown') || pressed('KeyS')) { pSel = (pSel + 1) % n; renderPause(); }
  if (pressed('ArrowUp') || pressed('KeyW')) { pSel = (pSel + n - 1) % n; renderPause(); }
  if (pressed('Enter') || pressed('Space') || pressed('NumpadEnter')) P_ITEMS[pSel][1]();
}
function restart() {
  revive(); drops.length = 0; pools.length = 0; splats.length = 0; resetFloor();
}
// The world behind the menu: frozen, drained and dimmed.
function drawPauseVeil() {
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgba(128,128,128,.85)'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * .1, view.w / 2, view.h / 2, view.w * .7);
  g.addColorStop(0, 'rgba(12,2,4,.86)'); g.addColorStop(1, 'rgba(6,0,2,.96)'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
}

function drawGallery(dt) {
  gT += dt;
  const whoN = ENEMY_IDS.length + 1;
  if (pressed('ArrowDown') || pressed('KeyS')) { gWho = (gWho + 1) % whoN; gIdx = 0; gT = 0; }
  if (pressed('ArrowUp') || pressed('KeyW')) { gWho = (gWho + whoN - 1) % whoN; gIdx = 0; gT = 0; }
  const eid = gWho ? ENEMY_IDS[gWho - 1] : null;
  if (!eid) {
    WEAPON_IDS.forEach((w, i) => { if (pressed('Digit' + (i + 1))) { gWid = w; want = w; gT = 0; } });
    if (pressed('Digit0') || pressed('Backquote')) { gWid = ''; gT = 0; }
  } else wantE = eid;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, view.w, view.h);
  const who = eid ? ENEMIES[eid].name : 'Padre · ' + wname(gWid);
  const sh = eid ? ESETS[eid] : CLEAN[gWid];
  if (!sh) {
    const pr = eid ? progress['e:' + eid] : progress[gWid];
    hud.innerHTML = `<b>galería</b> · ${who}<br><i>pintando… ${Math.round((pr || 0) * 100)}%</i><br>↑ / ↓: cambiar personaje · Tab: volver a jugar`;
    return;
  }
  const names = eid ? ENEMY_ANIMS : animsFor(gWid);
  if (pressed('ArrowRight') || pressed('KeyD')) { gIdx = (gIdx + 1) % names.length; gT = 0; }
  if (pressed('ArrowLeft') || pressed('KeyA')) { gIdx = (gIdx + names.length - 1) % names.length; gT = 0; }
  gIdx %= names.length;
  const name = names[gIdx], A = eid ? ENEMIES[eid].anims[name] : animInfo(name, gWid);
  const fps = A.hop ? 9 : A.stride ? (eid ? A.n * ENEMIES[eid].speed * A.stance / (2 * A.stride) : fpsOf(name, name === 'run' ? RUN : name === 'walk' ? WALK : CROUCH)) : A.fps;
  const f = A.loop ? Math.floor(gT * fps) % A.n : Math.min(A.n - 1, Math.floor(gT * fps) % (A.n + 6));
  const cw = Math.min(80, Math.floor(view.w / 8)), x0 = Math.floor((view.w - cw * 8) / 2) + cw / 2;
  ctx.font = '8px monospace'; ctx.textAlign = 'center';
  for (let k = 0; k < 8; k++) { const x = x0 + k * cw, y = 125; shadow(x, y, 11, 4, .18); drawS(sh, name, k, f, x, y); ctx.fillStyle = '#8a8288'; ctx.fillText(DIRS[k], x, y + 14); }
  const n = A.n, fw = Math.min(cw, Math.floor(view.w / n), name === 'death' ? 80 : 60), fx0 = Math.floor((view.w - fw * n) / 2) + fw / 2;
  for (let i = 0; i < n; i++) { const x = fx0 + i * fw, y = 255; shadow(x, y, 11, 4, .12); drawS(sh, name, 1, i, x, y); ctx.fillStyle = '#b0a8ae'; ctx.fillText(i + 1, x, y + 14); }
  ctx.textAlign = 'left';
  if (touch) touch.draw(ctx);
  const an = eid ? ENAMES[name] : nameOf(name, gWid);
  hud.innerHTML = `<b>galería</b> · <b>${who}</b> (${gWho + 1}/${whoN}) · ${an} (${gIdx + 1}/${names.length}) · ${n} cuadros × 8 direcciones<br>↑ / ↓: cambiar personaje · ← / →: cambiar animación${eid ? '' : ' · 1-5 / 0: arma del padre'} · Tab: volver a jugar`;
}

let last = performance.now();
function frame(now) {
  let dt = Math.min(.05, (now - last) / 1000); last = now;
  pad.poll(dt);
  if (paused) { pauseInput(); hit.clear(); if (paused) { drawPlay(); drawPauseVeil(); } requestAnimationFrame(frame); last = performance.now(); return; }
  if (wideShot !== (INTRO.active && INTRO.cam.wide)) { wideShot = INTRO.active && INTRO.cam.wide; resize(); }
  if (INTRO.active && !gallery) {
    if (pressed('Escape') || pressed('Enter') || pressed('Space') || pressed('NumpadEnter')) INTRO.skip();
    if (hitStop > 0) hitStop = 0; shake = Math.max(0, shake - dt);
    update(dt); drawPlay(); hit.clear(); requestAnimationFrame(frame); return;
  }
  // The map: the world holds still under it.
  if (CHART.isOpen()) {
    if (pressed('KeyM') || pressed('Escape') || pressed('KeyP') || pressed('Tab')) CHART.setOpen(false);
    hit.clear(); drawPlay(); drawPauseVeil(); CHART.draw(pl.x, pl.y, pl.k, place.name); requestAnimationFrame(frame); last = performance.now(); return;
  }
  if (!gallery && pl.mode !== 'dead' && pressed('KeyM')) { CHART.setOpen(true); SFX.prayOn(false); hit.clear(); requestAnimationFrame(frame); return; }
  if (!gallery && pl.mode !== 'dead' && (pressed('Escape') || pressed('KeyP'))) { setPause(true); hit.clear(); requestAnimationFrame(frame); return; }
  if (pressed('KeyV')) SFX.cycle();
  if (pressed('Tab')) { gallery = !gallery; gT = 0; gWid = pl.wid; resize(); }
  if (gallery) { hud.style.opacity = 1; SFX.prayOn(false); }
  if (gallery) drawGallery(dt);
  else {
    // A blow that lands freezes the world for a moment.
    if (hitStop > 0) { hitStop -= dt; dt = 0; }
    shake = Math.max(0, shake - (now - (frame.p || now)) / 1000); frame.p = now;
    const real = dt;
    if (pl.mode === 'dead') {
      pl.deathT += real; dt *= pl.deathT < 1.3 ? .3 : 1; updateAsh(real);
      if (pl.deathT > 1.2 && !deathEl.classList.contains('on')) deathEl.classList.add('on');
      if (pl.deathT > 1.8) deathEl.classList.add('ready');
    }
    update(dt); goreTick(); drawPlay();
  }
  hit.clear();
  requestAnimationFrame(frame);
}

const touch = MOBILE ? initTouch({ keys, hit, view, weapons: ['', pl.slotWpn],
  state: () => ({ mode: pl.mode, wid: pl.pending ?? pl.wid, st: pl.st, paused, gallery, map: CHART.isOpen(), door: pl.mode === 'ground' && WORLD.doorNear(pl.x, pl.y) >= 0 }) }) : null;
const pad = initGamepad({ keys, hit, weapons: ['', ...WEAPON_IDS],
  getWid: () => (gallery ? gWid : (pl.pending ?? pl.wid)),
  setWid: w => { if (gallery) { gWid = w; want = w || want; gT = 0; } else { const nw = w ? pl.slotWpn : ''; pl.pending = nw; want = nw || want; } },
  state: () => ({ paused, intro: INTRO.active, map: CHART.isOpen(), gallery, dead: pl.mode === 'dead', door: pl.mode === 'ground' && WORLD.doorNear(pl.x, pl.y) >= 0 }) });
resize();
try { document.fonts.load('24px "Jacquard 24"'); document.fonts.load('16px "Pixelify Sans"'); } catch {}   // the place names need the old letters ready
await bakeSet('');
load.remove();
const mem = () => { /* atlas pages, painted or downloaded */ const sets = new Set([...Object.values(SETS), ...Object.values(CLEAN), ...Object.values(ESETS)]); let b = 0; for (const s of sets) b += s.bytes; return Math.round(b / 1048576) + ' MB'; };
window.__S = { MOBILE, MAP, WORLD, INTRO, cam, pad, get ctrlMode() { return ctrlMode; }, setCtrlMode, screenOf: (x, y, z = 0) => { const [a, b] = toScreen(x, y, z); return [scr.ox + a, scr.oy + b]; }, setPause, hurtPriest, goreLevel, pl, SETS, ESETS, foes, progress, ANIMS, mem, spawn: id => { wantE = id; pendingSpawn.push(id); },
  setGallery: (on, i = 0, w = '', who = 0) => { gallery = on; gIdx = i; gWid = w; gWho = who; want = w || want; wantE = who ? ENEMY_IDS[who - 1] : wantE; gT = 0; resize(); } };
requestAnimationFrame(frame);
baker();
