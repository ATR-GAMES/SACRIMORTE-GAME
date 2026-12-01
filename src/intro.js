// The night begins: the midnight vigil, the demon bursting in through the great window, the priest thrown down, the
// curse, the faithful turning — every one of them coming for him.
// A timeline of shots and events. main.js hands in what it needs (env) and asks, each frame: how wide the shot is and
// where it looks, what to draw in the world (the faithful, the demon, the priest's own poses, flying glass), what lights
// there are, and what goes over the screen (black bars, titles, words). Esc, Enter or Space skips it.
import { toScreen } from './view.js?v=1ae33f8';
import { CELL, F } from './cathedral.js?v=1ae33f8';
import { FAITHFUL, FAITHFUL_ANIMS, DEMON } from './enemies.js?v=1ae33f8';
import { crossPiece } from './world.js?v=1ae33f8';

const GLASS = [[118, 56, 168], [156, 70, 172], [196, 64, 86], [220, 164, 72], [66, 82, 176], [180, 40, 60], [230, 220, 240]];
// ---- rubble: chunks of pixel art, each a broken piece of what it came from (a floor slab, black or white marble, a
// block of the vault, a slate off the roof, plaster, a splintered beam), with a lit top, sides in shade, a dark
// outline. Made once per kind, size, piece and turn, and kept.
const KINDS = {
  slab: { cols: [[110, 100, 116], [96, 88, 104], [122, 112, 126]], th: .22, n: 4 },               // the sanctuary's floor
  stone: { cols: [[116, 106, 120], [98, 90, 104], [132, 122, 134], [84, 76, 90]], th: .34, n: 5 },  // blocks of wall and vault
  marbleW: { cols: [[186, 176, 188], [170, 162, 174]], th: .22, n: 4, vein: [134, 126, 140] },
  marbleB: { cols: [[46, 40, 56], [58, 50, 68]], th: .22, n: 4, vein: [96, 88, 106] },
  slate: { cols: [[70, 60, 94], [60, 52, 84], [82, 70, 106]], th: .1, plate: 1 },                 // off the roof: thin plates
  plaster: { cols: [[156, 144, 146], [138, 128, 132]], th: .26, n: 5 },
  beam: { cols: [[108, 70, 44], [90, 58, 36]], th: .45, beam: 1 },                                 // splintered timber
};
const CHUNKS = new Map();
const seeded = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
function chunkSprite(kind, s, seed, rot) {
  const key = kind + s + '.' + seed + '.' + rot; let S = CHUNKS.get(key); if (S) return S;
  const K = KINDS[kind], R = seeded(seed * 7919 + s * 31 + 1), base = K.cols[seed % K.cols.length];
  // the outline of its top, seen from above, then squashed for the view
  let P = [];
  const turn = rot * Math.PI / 2 + R() * .5, ca = Math.cos(turn), sa = Math.sin(turn);
  if (K.beam) { const L = s * 1.15, w = Math.max(1.2, s * .3);
    P = [[-L, -w], [L * .7, -w], [L * .95, -w * .2], [L * .78, w * .3], [L, w], [-L * .85, w], [-L * 1.05, w * .1], [-L * .8, -w * .4]]; }
  else if (K.plate) { const w = s * .62, h = s * .42, b = R();                             // a slate: square-cut, one corner broken off
    P = [[-w, -h], [w * (.2 + b * .5), -h], [w, -h * (.1 + b * .6)], [w, h], [-w, h]]; }
  else { const n = K.n + (R() * 2 | 0);                                                     // broken stone: few corners, sharp
    for (let i = 0; i < n; i++) { const a = (i + (R() - .5) * .7) / n * Math.PI * 2, r = s * .5 * (.55 + R() * .55); P.push([Math.cos(a) * r, Math.sin(a) * r]); } }
  P = P.map(([x, y]) => [x * ca - y * sa, (x * sa + y * ca) * .62]);
  // a slate or a beam turning edge-on in the air: thinner, and taller on its edge
  const edge = (kind === 'slate' || kind === 'beam') && (rot & 1) === 1; if (edge) P = P.map(([x, y]) => [x, y * .35]);
  const hz = Math.max(1, Math.round(s * K.th * (edge ? 2.2 : 1)));
  const inP = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const ext = Math.ceil(Math.max(...P.map(p => Math.abs(p[0])))) + 2, eyt = Math.ceil(Math.max(...P.map(p => Math.abs(p[1])))) + 2;
  const W = ext * 2, H = eyt * 2 + hz, cx = ext, cy = eyt;                                  // (cx, cy: the middle of its top)
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), D = im.data, fill = new Uint8Array(W * H);
  const put = (x, y, col) => { const o = (y * W + x) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255; fill[y * W + x] = 1; };
  const fa = Math.cos(seed * 1.7 + 1), fb = Math.sin(seed * 1.7 + 1) * 1.6;
  const tone = (v, x, y) => { const q = Math.round((v + ((x + y * 2) & 3) * .025) * 10) / 10; return base.map(b => Math.max(0, Math.min(255, b * q))); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = x + .5 - cx, py = y + .5 - cy;
    if (inP(px, py)) {                                                                       // the top: lit from the upper left
      let v = 1.02 - .16 * px / s - .3 * py / s + (((x * 7 + y * 13 + seed) % 5) - 2) * .018;
      if (!K.plate && !K.beam && px * fa + py * fb > 0) v -= .13;                              // the top broken into two facets
      if (!inP(px - 1, py - 1)) v += .2; else if (!inP(px + 1, py + 1)) v -= .1;
      let col = tone(v, x, y);
      if (K.vein && Math.abs(Math.sin(px * .7 + py * 1.3 + seed)) < .1) col = K.vein;
      if (K.plate && !edge && Math.abs(px + s * .2) < .6 && Math.abs(py + .4) < .6) col = [24, 18, 32];   // the nail hole
      if (kind === 'beam' && !edge && (y + Math.round(px * .1)) % 2 === 0) col = col.map(v2 => v2 * .86);   // the grain
      put(x, y, col); continue; }
    for (let k = 1; k <= hz; k++) if (inP(px, py - k)) { put(x, y, tone(.66 - .14 * px / s - .1 * k / hz, x, y)); break; }   // its sides, in shade
  }
  if (s >= 7 && kind !== 'slate' && kind !== 'beam') {                                     // a crack across the top of the bigger ones
    let x = cx - s * .2 + R() * 2, y = cy - 1;
    for (let i = 0; i < s * .55; i++) { const xi = Math.round(x), yi = Math.round(y);
      if (xi >= 0 && yi >= 0 && xi < W && yi < H && fill[yi * W + xi]) { const o = (yi * W + xi) * 4; D[o] *= .55; D[o + 1] *= .55; D[o + 2] *= .55; }
      x += .8; y += (R() - .45) * .9; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (fill[y * W + x]) continue;      // the dark outline
    if ((x > 0 && fill[y * W + x - 1]) || (x < W - 1 && fill[y * W + x + 1]) || (y > 0 && fill[(y - 1) * W + x]) || (y < H - 1 && fill[(y + 1) * W + x])) {
      const o = (y * W + x) * 4; D[o] = 18; D[o + 1] = 14; D[o + 2] = 22; D[o + 3] = 235; } }
  g.putImageData(im, 0, 0);
  // (and as runs of pixels, for the floor's rubble layer, which takes only rectangles)
  const runs = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W;) { const o = (y * W + x) * 4; if (!D[o + 3]) { x++; continue; }
    let n = 1; while (x + n < W && D[o + n * 4 + 3] && D[o + n * 4] === D[o] && D[o + n * 4 + 1] === D[o + 1] && D[o + n * 4 + 2] === D[o + 2]) n++;
    runs.push([x - cx, y - cy - hz, n, 'rgba(' + D[o] + ',' + D[o + 1] + ',' + D[o + 2] + ',' + (D[o + 3] / 255).toFixed(2) + ')']); x += n; }
  S = { c, runs, ox: cx, oy: cy + hz, d: ext };
  CHUNKS.set(key, S); return S;
}
// Few big pieces, more small ones, many grains.
const SIZES = () => { const r = Math.random(); return r < .06 ? 13 : r < .18 ? 10 : r < .36 ? 7 : r < .62 ? 5 : 3; };
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

// The script. Times in seconds. Lines: [from, to, who, words].
const LINES = [
  [3.8, 8.8, 'El padre', 'Hermanos, recemos por las almas de nuestros difuntos… Requiem aeternam dona eis, Domine.'],
  [9.8, 11.4, 'El padre', '…¿Qué fue eso?'],
  [17.0, 21.4, 'El demonio', '¿Rezas por los muertos, padre? Esta noche… ellos rezarán por ti.'],
  [26.8, 29.0, 'El demonio', 'Esto es solo el principio.'],
  [34.1, 36.7, 'El padre', 'Señor… perdónalos.'],
];
const END = 37.2;
// Shots: [from, wide?, where]. wide: the whole hall; otherwise close in on the place named.
const SHOTS = [
  [0, 1, 'dolly'], [5.2, 0, 'mass'], [9.4, 1, 'high'], [12.0, 1, 'track'],
  [14.5, 0, 'stare'], [21.6, 1, 'hall'], [26.8, 0, 'stare'], [29.2, 1, 'hall'], [31.4, 0, 'priest'],
];

export function createIntro(env) {
  const { MAP, WORLD, SFX, pl } = env, C = CELL;
  const [wx, wy] = MAP.windowAt.map(v => v * C), [dx0, dy0] = MAP.demonAt.map(v => v * C), pl0 = [pl.x, pl.y];
  const faithful = MAP.congregation.map(p => ({ ...p, x: p.x * C, y: p.y * C, x0: p.x * C, y0: p.y * C, ph: Math.random() * 9, possessed: false }));
  const shards = [], blasts = [], dust = [], dropped = [], embers = [], mist = [];
  const st = { t: 0, active: true, fired: new Set(), demon: null, mood: 'sit', moodT: 0, priest: { name: 'mass', t: 0, k: 2 }, transformWanted: false, transformed: false, roofPainted: false, flash: 0, red: 0, bolt: 0, slow: 0, ring: -1, hint: 0, shake: 0 };
  const cam = { x: MAP.windowAt[0] * C, y: (MAP.windowAt[1] + 18) * C, wide: true };
  const at = (cx, cy) => [cx * C, cy * C];
  const PLACES = {
    hall: at(MAP.windowAt[0] - 1, MAP.windowAt[1] + 10),
    mass: [pl0[0], pl0[1] + 3.2 * C],
    high: at(MAP.windowAt[0] + 1, MAP.windowAt[1] + 3),
    stare: [(pl0[0] + dx0) / 2, (pl0[1] + dy0) / 2 + C],
    priest: [pl0[0], pl0[1] + C],
  };

  // ---- what happens, when
  const once = (key, t, fn) => { if (st.t >= t && !st.fired.has(key)) { st.fired.add(key); fn(); } };
  function shatter(quiet) {
    WORLD.breakWindow();
    if (quiet) return;
    st.flash = 1; st.shake = 1;
    for (let n = 0; n < 5; n++) setTimeout(() => SFX.shatter((Math.random() - .5) * .8), n * 60);
    SFX.stomp(0); setTimeout(() => SFX.stomp(0), 120);
    // the glass blown inward, over the altar and down the hall
    for (let n = 0; n < 320; n++) {
      const sp = 120 + Math.random() * 380, a = (Math.random() - .5) * 1.5;
      shards.push({ x: wx + (Math.random() - .5) * 13 * C, y: wy + Math.random() * C, z: 40 + Math.random() * 180,
        vx: Math.sin(a) * sp, vy: Math.cos(a) * sp, vz: 40 + Math.random() * 160, col: GLASS[Math.random() * GLASS.length | 0], s: Math.random() < .35 ? 6 : 4, spin: Math.random() * 6 });
    }
  }
  // A chunk with its foot at (cx, cy) on screen; lying, it casts a little shade on the floor, and the bigger ones
  // scatter a few grains of grit about them.
  function drawChunk(g, cx, cy, kind, s, seed, rot, lying) {
    const S = chunkSprite(kind, s, seed & 7, rot & 3);
    if (lying) {
      g.fillStyle = 'rgba(8,6,10,.45)'; g.fillRect(cx - S.d + 3, cy - 1, S.d * 2 - 3, Math.max(2, s >> 2));
      if (s >= 7) { const base = KINDS[kind].cols[0];
        for (let i = 0; i < s >> 1; i++) { const a = (seed * 3 + i) * 2.4, r = s * .55 + (i * 5 % 7);
          g.fillStyle = 'rgb(' + base.map(v => v * (.6 + (i % 3) * .15) | 0).join() + ')'; g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * .55), 1, 1); } }
    }
    if (g.drawImage) g.drawImage(S.c, Math.round(cx - S.ox), Math.round(cy - S.oy));
    else for (const [x, y, n, col] of S.runs) { g.fillStyle = col; g.fillRect(cx + x, cy + y, n, 1); }
  }
  function paintRubble(x, y, kind, s, seed = 0, rot = 0) {
    if (WORLD.solidAt?.(x, y)) return;
    const [sx, sy] = toScreen(x, y, 0), rx = Math.round(sx), ry = Math.round(sy - WORLD.heightAt(x, y));
    drawChunk(WORLD.debris || WORLD.blood, rx, ry, kind, s, seed, rot, true);
  }
  // What the floor breaks into where he strikes it; what the roof comes down as.
  const floorKind = (() => { const f = MAP.floor[Math.floor(dy0 / C) * MAP.W + Math.floor(dx0 / C)];
    return f === F.MARBLE || f === F.CHECKER ? () => Math.random() < .5 ? 'marbleW' : 'marbleB' : () => Math.random() < .78 ? 'slab' : 'stone'; })();
  const roofKind = () => { const r = Math.random(); return r < .42 ? 'slate' : r < .74 ? 'stone' : r < .9 ? 'plaster' : 'beam'; };
  const piece = (kind, extra) => ({ kind, s: kind === 'beam' ? Math.max(5, SIZES()) : SIZES(), seed: Math.random() * 8 | 0, spin: Math.random() * 6, stone: true, ...extra });
  function paintCrater(x, y) {
    const [sx, sy] = toScreen(x, y, 0), cx = Math.round(sx), cy = Math.round(sy - WORLD.heightAt(x, y)), g = WORLD.debris || WORLD.blood;
    const fillJagged = (rx, ry, col, jag) => {
      g.fillStyle = col;
      for (let dy = -ry; dy <= ry; dy++) {
        const base = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2));
        const jL = jag ? Math.round(Math.sin(dy * 1.3 + rx) * jag) : 0;
        const jR = jag ? Math.round(Math.cos(dy * 1.7 - ry) * jag) : 0;
        const x0 = Math.round(cx - base + jL), x1 = Math.round(cx + base + jR);
        if (x1 > x0) g.fillRect(x0, cy + dy, x1 - x0, 1);
      }
    };
    fillJagged(56, 34, 'rgba(12,8,10,.38)', 3);
    fillJagged(46, 28, 'rgba(18,15,18,.84)', 3);
    fillJagged(34, 20, 'rgba(10,8,11,.94)', 2);
    fillJagged(22, 13, 'rgba(3,2,4,.99)', 1);
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2 + (i % 2 ? .14 : -.1), r0 = 16, r1 = 44 + (i % 4) * 10;
      for (let r = r0; r <= r1; r += 2) {
        const j = Math.sin(r * .38 + i * 1.7) * 2.6;
        const px = Math.round(cx + Math.cos(a) * r - Math.sin(a) * j);
        const py = Math.round(cy + (Math.sin(a) * r + Math.cos(a) * j) * .62);
        const th = r < 34 ? 3 : 2;
        g.fillStyle = 'rgba(8,6,8,.96)'; g.fillRect(px, py, th, 2);
        g.fillStyle = 'rgba(140,130,118,.52)'; g.fillRect(px, py + 1, 1, 1);
        if (i % 2 === 0 && r > 32 && r < 46 && r % 6 === 0) {
          const ba = a + (i % 4 === 0 ? .45 : -.45);
          for (let br = 2; br <= 18; br += 2) {
            const bx = Math.round(px + Math.cos(ba) * br), by = Math.round(py + Math.sin(ba) * br * .62);
            g.fillStyle = 'rgba(10,8,10,.88)'; g.fillRect(bx, by, 2, 1);
            g.fillStyle = 'rgba(130,120,108,.4)'; g.fillRect(bx, by + 1, 1, 1);
          }
        }
      }
    }
    for (let i = 0; i < 45; i++) {
      const a = i / 45 * Math.PI * 2 + (i % 3) * .12, r = 20 + (i % 6) * 7.5;
      paintRubble(x + Math.cos(a) * r, y + Math.sin(a) * r, floorKind(), i % 7 === 0 ? 10 : i % 3 === 0 ? 7 : i % 2 ? 5 : 3, i, i);
    }
  }
  function addDust(x, y, z, n, spMin, spMax, vzMin, vzMax) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = spMin + Math.random() * (spMax - spMin);
      dust.push({ x: x + (Math.random() - .5) * 24, y: y + (Math.random() - .5) * 24, z: z + Math.random() * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: vzMin + Math.random() * (vzMax - vzMin),
        s: 6 + Math.random() * 10, t: 0, dur: .55 + Math.random() * .55 });
    }
  }
  function smashFloor(x, y) {
    paintCrater(x, y);
    WORLD.gust?.(x, y, 16 * C, 1, .5);
    st.shake = 1.65; st.flash = .45; st.slow = .24;
    SFX.stomp(0); setTimeout(() => SFX.stomp(0), 75); setTimeout(() => SFX.stomp(0), 170);
    setTimeout(() => SFX.shatter(-.4), 30); setTimeout(() => SFX.shatter(.4), 105); setTimeout(() => SFX.shatter(0), 190);
    blasts.push(
      { x, y, r: 10, maxR: 185, t: 0, dur: .58, col: '220,205,185' },
      { x, y, r: 6, maxR: 135, t: 0, dur: .44, col: '175,160,145' },
      { x, y, r: 4, maxR: 85, t: 0, dur: .32, col: '255,140,80' },
    );
    addDust(x, y, 2, 42, 45, 190, 30, 115);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 170;
      embers.push({ x: x + (Math.random() - .5) * 22, y: y + (Math.random() - .5) * 22, z: 6,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 90 + Math.random() * 140,
        t: 0, dur: .45 + Math.random() * .4, col: i & 1 ? '255,150,40' : '235,55,25', s: 2 });
    }
    for (let n = 0; n < 220; n++) {
      const sp = 80 + Math.random() * 340, a = Math.random() * Math.PI * 2;
      shards.push(piece(floorKind(), { x: x + (Math.random() - .5) * 28, y: y + (Math.random() - .5) * 28, z: 4,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 150 + Math.random() * 270 }));
    }
  }
  function paintRoofRubble(x, y) {
    if (st.roofPainted) return;
    st.roofPainted = true;
    const g = WORLD.debris || WORLD.blood;
    for (let i = 0; i < 140; i++) {
      const a = i * 2.39996 + Math.random() * .4, r = 18 + (i / 140) ** .8 * 237 * (.8 + Math.random() * .3);   // (thicker toward the middle)
      const rx = x + Math.cos(a) * r, ry = y + Math.sin(a) * r;
      if (WORLD.solidAt?.(rx, ry)) continue;
      const kind = roofKind(); paintRubble(rx, ry, kind, kind === 'beam' ? 8 : i % 9 === 0 ? 13 : i % 4 === 0 ? 10 : i % 2 ? 5 : 7, i, i);
      if (i % 3 === 0) {
        const [sx, sy] = toScreen(rx, ry, 0);
        g.fillStyle = 'rgba(20,16,18,.26)';
        g.fillRect(Math.round(sx - 4), Math.round(sy - WORLD.heightAt(rx, ry) - 2), 8, 4);
      }
    }
  }
  function smashRoof(x, y) {
    paintRoofRubble(x, y);
    WORLD.gust?.(x, y, 16 * C, 1, .25);
    st.shake = 1.3; st.flash = .25;
    SFX.stomp(0); setTimeout(() => SFX.stomp(0), 90); setTimeout(() => SFX.stomp(0), 190);
    setTimeout(() => SFX.shatter(-.3), 40); setTimeout(() => SFX.shatter(.4), 130);
    blasts.push({ x, y, r: 12, maxR: 165, t: 0, dur: .62, col: '175,165,150' });
    addDust(x, y, 210, 32, 25, 95, -90, 20);
    for (let n = 0; n < 220; n++) {
      const sp = 25 + Math.random() * 90, a = Math.random() * Math.PI * 2;
      shards.push(piece(roofKind(), { x: x + (Math.random() - .5) * 16 * C, y: y + (Math.random() - .42) * 14 * C, z: 220 + Math.random() * 140,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: -90 + Math.random() * 80 }));
    }
  }
  function dropItems() {
    dropped.push(
      { kind: 'bible', x: pl.x - 6, y: pl.y + 8, z: 22, vx: -28, vy: 34, vz: 65, settled: false },
      { kind: 'cross', x: pl.x + 8, y: pl.y + 6, z: 24, vx: 32, vy: 28, vz: 78, settled: false },
    );
  }
  // The great crucifix snaps as the demon bursts in: its top half stays hanging, the bottom half drops, tips forward off
  // the wall and lies on its back on the floor (painted there, like the rubble).
  const PIECE = crossPiece(), P_DROP = .3, P_TIP = .62, fx = wx, fy = wy + 6;
  let pieceImg = null;
  function pieceCanvas() {
    if (pieceImg) return pieceImg;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of PIECE.hung) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const c = document.createElement('canvas'); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1; const g = c.getContext('2d');
    for (const [x, y, col] of PIECE.hung) { g.fillStyle = `rgb(${col.map(v => Math.round(v))})`; g.fillRect(x - x0, y - y0, 1, 1); }
    return (pieceImg = { c, x0, y0 });
  }
  function pieceDown(quiet) {
    if (st.pieceDown) return; st.pieceDown = true; st.piece = null;
    const [sx, sy] = toScreen(fx, fy, 0), X = Math.round(sx), Y = Math.round(sy - WORLD.heightAt(fx, fy + 4)), g = WORLD.debris || WORLD.blood;
    for (const [dx, dy, col] of PIECE.lying) { g.fillStyle = `rgb(${col.map(v => Math.round(v))})`; g.fillRect(X + dx, Y + dy, 1, 1); }
    const [bx, by, br] = PIECE.bar; WORLD.addBar(fx, fy, fx + bx, fy + by, br);           // solid where it lies
    if (quiet) return;
    SFX.stomp(0); st.shake = Math.max(st.shake, .7);
    addDust(fx - 40, fy + 20, 2, 16, 25, 80, 10, 45);
    for (let n = 0; n < 26; n++) { const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 110;   // splinters
      shards.push({ x: fx - 60 + Math.random() * 50, y: fy + 10 + Math.random() * 30, z: 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 60 + Math.random() * 110,
        kind: 'beam', s: Math.random() < .3 ? 4 : 3, seed: n & 7, spin: Math.random() * 6, stone: true }); }
  }
  function drawPiece(g, ox, oy) {
    const P = pieceCanvas(), t = st.piece.t, h = WORLD.heightAt(fx, fy + 4), fall = Math.max(0, PIECE.nailZ - PIECE.foot);
    const [nx, ny] = toScreen(wx, wy, 0), nailX = nx + ox, nailY = ny - h - PIECE.nailZ + oy;
    const drop = fall * Math.min(1, t / P_DROP) ** 2, tip = t < P_DROP ? 0 : ((t - P_DROP) / (P_TIP - P_DROP)) ** 2 * -1.45;
    g.save(); g.translate(Math.round(nailX), Math.round(nailY + drop + PIECE.foot)); g.rotate(tip);   // about its foot
    g.drawImage(P.c, P.x0, P.y0 - PIECE.foot); g.restore();
  }
  function setDemon(anim, k) {
    if (!st.demon) return;
    st.demon.anim = anim; st.demon.t = 0;
    if (k !== undefined) st.demon.k = k;
  }
  function events() {
    once('pray', 2.5, () => SFX.prayOn(true));
    once('rumble', 9.4, () => { SFX.prayOn(false); SFX.stomp(0); st.shake = .5; st.bolt = 1; st.mood = 'look'; st.moodT = 0; st.priest = { name: 'alarm', t: 0, k: 2 }; });
    once('rumble2', 10.8, () => { SFX.stomp(0); st.shake = .55; st.bolt = .85; });
    once('turn', 11.2, () => { st.priest = { name: 'alarm', t: 0, k: 6 }; pl.k = 6; });     // he turns to the window
    once('preFlash', 11.75, () => { st.bolt = 1; SFX.stomp(0); st.shake = .45; });
    // the demon bursts through it in a fast straight swoop, surges up, then slams down into the floor
    once('burst', 12, () => { shatter(false); st.slow = .14; WORLD.gust?.(wx, wy + 4 * C, 12 * C, 1, .55); st.demon = { x: wx, y: wy - C, z: 115, anim: 'swoop', t: 0, k: 2 }; SFX.cry('obispo', 'death', 0); st.mood = 'fear'; st.moodT = 0; });
    once('crossSnap', 12.05, () => { st.piece = { t: 0 }; SFX.stomp(0); });             // the crucifix snaps across, its bottom half falls
    once('fall', 12.2, () => { st.priest = { name: 'fall', t: 0, k: 2 }; dropItems(); }); // thrown back onto the floor, dropping Bible & Cross
    once('cower', 13.0, () => { st.priest = { name: 'cower', t: 0, k: 2 }; });
    once('land', 12.85, () => { setDemon('land', 6); });                                  // dives straight down toward the stone
    once('landHit', 13.25, () => { smashFloor(dx0, dy0); });                              // slams violently, cratering the floor
    once('stare', 14.55, () => { setDemon('stare', 6); });                                // hunched, staring down at the priest
    once('speak1', 17.0, () => { setDemon('speak', 6); SFX.cry('obispo', 'atk', 0); });
    once('turnP', 21.6, () => { setDemon('stand', 2); });                                 // turns toward the people
    once('curse', 22.4, () => { setDemon('curse', 2); });                                 // slow escalating dark ritual (plays once)
    once('curseHit', 24.15, () => {
      st.ring = 0; SFX.cry('cabrio', 'death', 0); SFX.stomp(0); st.shake = .85;
      const MCOLS = [[16, 2, 5], [48, 4, 9], [165, 12, 18]];
      for (let i = 0; i < 36; i++) {
        const a = i / 36 * Math.PI * 2 + (Math.random() - .5) * .25, sp = 55 + Math.random() * 140;
        mist.push({
          x: dx0 + Math.cos(a) * 18, y: dy0 + Math.sin(a) * 18, z: 6 + Math.random() * 22,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 8 + Math.random() * 18,
          r: 20 + Math.random() * 14, grow: 18 + Math.random() * 16,
          t: 0, dur: 1.6 + Math.random() * 1.0, col: MCOLS[i % MCOLS.length],
        });
      }
    });
    once('stand', 26.4, () => {
      for (const f of faithful) if (!f.possessed) {
        f.possessed = true;
        for (let m = 0; m < 4; m++) embers.push({ x: f.x + (Math.random() - .5) * 18, y: f.y + (Math.random() - .5) * 18, z: 8 + Math.random() * 18, vx: (Math.random() - .5) * 20, vy: (Math.random() - .5) * 20, vz: 28 + Math.random() * 35, t: 0, dur: 1.1 + Math.random() * .6, col: m & 1 ? '210,30,24' : '140,12,18', s: 2 });
      }
    });
    once('speak2', 26.8, () => { setDemon('speak', 6); SFX.cry('obispo', 'atk', 0); });
    once('leave', 29.2, () => { setDemon('depart', 6); st.demon.leaving = 0; });
    once('turnF', 30.8, () => { st.transformWanted = true; });
    once('rise', 31.4, () => { st.priest = { name: 'rise', t: 0, k: 2 }; });
    once('pickup', 32.25, () => { st.priest = { name: 'pickup', t: 0, k: 2 }; });
    once('grabItems', 32.9, () => { dropped.length = 0; });
    once('stood', 36.7, () => { st.priest = null; pl.k = 2; });
  }
  // The faithful become the possessed, as soon as their sprites are ready.
  function tryTransform() {
    if (!st.transformWanted || st.transformed || !env.ready()) return;
    st.transformed = true;
    env.possess(faithful.map(f => ({ id: FAITHFUL[f.n].into, x: f.x, y: f.y })));
    faithful.length = 0;
    for (let n = 0; n < 8; n++) setTimeout(() => SFX.cry(n & 1 ? 'poseida' : 'poseido', n % 3 ? 'atk' : 'death', (Math.random() - .5) * 1.4), n * 120);
  }
  function update(dt) {
    const adt = st.slow > 0 ? dt * .2 : dt;
    if (st.slow > 0) st.slow = Math.max(0, st.slow - dt);
    if (st.active) {
      st.t += adt; events();
      const sh = [...SHOTS].reverse().find(s => st.t >= s[0]);
      cam.wide = !!sh[1];
      let tx, ty;
      if (sh[2] === 'dolly') {
        const p = ease(st.t / 5.2);
        tx = MAP.windowAt[0] * C; ty = (MAP.windowAt[1] + 18 - 9 * p) * C;
      } else if (sh[2] === 'track' && st.demon) {
        tx = st.demon.x * .6 + dx0 * .4; ty = st.demon.y * .6 + dy0 * .4 + C;
      } else [tx, ty] = PLACES[sh[2]];
      const k = Math.min(1, dt * (st.t < .3 ? 30 : sh[2] === 'track' ? 5.5 : 2.2));
      cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      if (st.t >= END) finish();
    }
    const D = st.demon;
    if (D) {
      D.t += adt;
      if (Math.random() < (D.anim === 'curse' ? .85 : .28)) {
        embers.push({
          x: D.x + (Math.random() - .5) * 38, y: D.y + (Math.random() - .5) * 38,
          z: D.z + 10 + Math.random() * 45,
          vx: (Math.random() - .5) * 28, vy: (Math.random() - .5) * 28, vz: 32 + Math.random() * 52,
          t: 0, dur: .75 + Math.random() * .75, col: Math.random() < .45 ? '255,140,36' : '220,38,24', s: Math.random() < .35 ? 2 : 1,
        });
      }
      if (D.leaving === undefined) {
        if (st.t < 12.85) {
          const u = Math.min(1, Math.max(0, (st.t - 12) / .85)), p = 1 - (1 - u) ** 2;
          D.x = wx + (dx0 - wx) * p; D.y = wy - C + (dy0 - wy + C) * p; D.z = 115 + 55 * Math.sin(u * Math.PI * .55);
        } else {
          const lz = Math.min(1, Math.max(0, (st.t - 12.85) / .4));
          D.x = dx0; D.y = dy0; D.z = 170 * (1 - lz * lz);
        }
      } else {
        D.leaving += adt;
        if (D.leaving < .5) {
          D.x = dx0; D.y = dy0; D.z = 0;
        } else {
          if (!D.lifted) {
            D.lifted = true; st.shake = .85; SFX.stomp(0);
            WORLD.gust?.(dx0, dy0, 16 * C, 1, .2);
            blasts.push({ x: dx0, y: dy0, r: 6, maxR: 110, t: 0, dur: .42, col: '185,175,160' });
            addDust(dx0, dy0, 4, 18, 50, 150, 15, 70);
            for (let n = 0; n < 45; n++) {
              const sp = 60 + Math.random() * 180, a = Math.random() * Math.PI * 2;
              shards.push({ x: dx0 + (Math.random() - .5) * 20, y: dy0 + (Math.random() - .5) * 20, z: 3,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 80 + Math.random() * 130,
                kind: floorKind(), s: Math.random() < .4 ? 5 : 3, seed: Math.random() * 8 | 0, spin: Math.random() * 6, stone: true });
            }
          }
          const u = Math.min(1, (D.leaving - .5) / 1.65);
          D.x = dx0; D.y = dy0; D.z = 470 * u * u + 12 * Math.max(0, Math.sin((D.leaving - .5) * Math.PI * 3.3));
          if (!D.smashed && D.leaving >= 1.45) { D.smashed = true; smashRoof(dx0, dy0); }
          if (D.leaving > 2.15) st.demon = null;
        }
      }
    }
    if (st.piece) { st.piece.t += adt; if (st.piece.t >= P_TIP) pieceDown(false); }
    if (st.priest) st.priest.t += adt;
    if (st.active && st.t >= 12.2 && st.t < 31.4) {
      pl.y = pl0[1] + .55 * C * ease((st.t - 12.2) / .55);
    } else if (st.active && st.t >= 31.4 && st.t < 32.25) {
      pl.y = pl0[1] + .55 * C * (1 - ease((st.t - 31.4) / .85));
    } else if (st.active && st.t >= 32.25) {
      pl.y = pl0[1];
    }
    st.moodT += adt;
    const [dsx, dsy] = st.ring >= 0 ? toScreen(dx0, dy0, 0) : [0, 0], Rw = st.ring * 460;
    for (const f of faithful) {
      f.ph += adt;
      if (st.mood === 'fear' && !f.possessed) {
        const u = ease((st.moodT - (f.ph % .2)) / .45);
        f.y = f.y0 - .95 * C * u;
        f.x = f.x0 + (f.n - 1.5) * 3 * u;
      }
      if (st.ring >= 0 && !f.possessed) {
        const [fsx, fsy] = toScreen(f.x, f.y, 0), d = Math.hypot(fsx - dsx, (fsy - dsy) / .68);
        if (Rw >= d + 24) {
          f.possessed = true;
          for (let m = 0; m < 4; m++) embers.push({ x: f.x + (Math.random() - .5) * 18, y: f.y + (Math.random() - .5) * 18, z: 8 + Math.random() * 18, vx: (Math.random() - .5) * 20, vy: (Math.random() - .5) * 20, vz: 28 + Math.random() * 35, t: 0, dur: 1.1 + Math.random() * .6, col: m & 1 ? '210,30,24' : '140,12,18', s: 2 });
          SFX.cry(f.n & 1 ? 'poseida' : 'poseido', 'hurt', (Math.random() - .5) * 1.4);
        }
      }
    }
    if (st.ring >= 0) { st.ring += adt; st.red = Math.max(st.red, Math.max(0, 1 - Math.abs(st.ring - .6) * 1.2)); if (st.ring > 3.2) st.ring = -1; }
    st.red = Math.max(0, st.red - dt * .35); st.flash = Math.max(0, st.flash - dt * 1.6); st.bolt = Math.max(0, st.bolt - dt * 2.8);
    if (st.shake > 0) { env.shake(st.shake * .3); st.shake = Math.max(0, st.shake - dt); }
    tryTransform();
    // glass in the air, tumbling; where it lands it stays, glinting on the stone
    for (const s of shards) {
      s.vz -= 520 * adt; s.x += s.vx * adt; s.y += s.vy * adt; s.z += s.vz * adt; s.vx *= .995; s.vy *= .995; s.spin += adt * 14;
      if (s.z <= 0) {
        if (s.stone) paintRubble(s.x, s.y, s.kind, s.s, s.seed, Math.floor(s.spin) & 2);   // (lying flat, never on its edge)
        else { const [sx, sy] = toScreen(s.x, s.y, 0), g = WORLD.debris || WORLD.blood; g.fillStyle = `rgb(${s.col})`; g.fillRect(Math.round(sx), Math.round(sy - WORLD.heightAt(s.x, s.y)), s.s > 4 ? 2 : 1, 1); }
        s.dead = 1;
      }
    }
    for (let n = shards.length - 1; n >= 0; n--) if (shards[n].dead) shards.splice(n, 1);
    for (let n = blasts.length - 1; n >= 0; n--) { const b = blasts[n]; b.t += adt; b.r = b.maxR * Math.min(1, b.t / b.dur); if (b.t >= b.dur) blasts.splice(n, 1); }
    for (let n = dust.length - 1; n >= 0; n--) {
      const d = dust[n]; d.t += adt; d.x += d.vx * adt; d.y += d.vy * adt; d.z = Math.max(0, d.z + d.vz * adt); d.vx *= .94; d.vy *= .94; d.s += adt * 10;
      if (d.t >= d.dur) dust.splice(n, 1);
    }
    for (let n = embers.length - 1; n >= 0; n--) {
      const e = embers[n]; e.t += adt; e.x += e.vx * adt; e.y += e.vy * adt; e.z += e.vz * adt;
      if (e.t >= e.dur) embers.splice(n, 1);
    }
    for (let n = mist.length - 1; n >= 0; n--) {
      const m = mist[n]; m.t += adt; m.x += m.vx * adt; m.y += m.vy * adt; m.z += m.vz * adt;
      m.vx *= .985; m.vy *= .985; m.r += m.grow * adt;
      if (m.t >= m.dur) mist.splice(n, 1);
    }
    for (const it of dropped) {
      if (it.settled) continue;
      it.vz -= 420 * adt; it.x += it.vx * adt; it.y += it.vy * adt; it.z += it.vz * adt;
      if (it.z <= 0) {
        it.z = 0;
        if (Math.abs(it.vz) > 45) { it.vz = -it.vz * .25; it.vx *= .4; it.vy *= .4; }
        else { it.vx = it.vy = it.vz = 0; it.settled = true; }
      }
    }
    if (st.hint > 0) st.hint -= dt;
  }
  function finish() {
    if (!st.active) return;
    const wasBroken = st.fired.has('burst'), wasCrater = st.fired.has('landHit');
    for (const key of ['burst', 'crossSnap', 'fall', 'cower', 'land', 'landHit', 'stare', 'curse', 'curseHit', 'stand', 'leave', 'turnF', 'rise', 'pickup', 'grabItems', 'stood']) st.fired.add(key);
    if (!wasBroken) shatter(true);
    if (!wasCrater) paintCrater(dx0, dy0);
    pieceDown(true);
    if (!st.roofPainted) paintRoofRubble(dx0, dy0);
    dropped.length = 0;
    pl.x = pl0[0]; pl.y = pl0[1];
    st.demon = null; st.priest = null; st.transformWanted = true; st.active = false; st.hint = 7; pl.k = 2; SFX.prayOn(false); cam.wide = false;
  }
  // The priest's own pose while the cinematic has him (null: drawn as usual).
  function priestPose() {
    const P = st.priest; if (!P) return null;
    const A = env.cine[P.name], raw = Math.floor(P.t * A.fps), f = A.loop ? raw % A.n : Math.min(A.n - 1, raw);
    return { name: P.name, f, k: P.k };
  }
  // Things in the world, to sort with everything else.
  function drawables(ox, oy) {
    const out = [];
    const anim = st.mood;
    for (const f of faithful) {
      const a = f.possessed ? 'stand' : (anim === 'fear' ? 'fear' + f.n : anim), FA = FAITHFUL_ANIMS[a];
      let fr;
      if (!f.possessed && anim === 'fear') {
        const raw = Math.floor(Math.max(0, st.moodT - (f.ph % .25)) * FA.fps);
        fr = raw < 4 ? raw : 4 + ((raw - 4) % (FA.n - 4));
      } else fr = Math.floor(f.ph * FA.fps) % FA.n;
      const spr = env.faithSprite(f.n, a, fr, 6, f.possessed); if (!spr) continue;
      const [sx, sy] = toScreen(f.x, f.y, 0), y = sy - WORLD.heightAt(f.x, f.y) + oy, x = sx + ox;
      out.push({ d: f.x + f.y, draw: g => g.drawImage(spr, Math.round(x - env.FOX), Math.round(y - env.FOY)) });
    }
    for (const it of dropped) {
      const [sx, sy] = toScreen(it.x, it.y, it.z), [gx, gy] = toScreen(it.x, it.y, 0), h = WORLD.heightAt(it.x, it.y);
      const x = Math.round(sx + ox), y = Math.round(sy - h + oy), shY = Math.round(gy - h + oy);
      out.push({ d: it.x + it.y, draw: g => {
        g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(x - 4, shY - 1, 8, 3);
        if (it.kind === 'bible') {
          g.fillStyle = '#362014'; g.fillRect(x - 4, y - 3, 9, 6);
          g.fillStyle = '#e0d8bc'; g.fillRect(x - 3, y - 2, 3, 4); g.fillRect(x + 1, y - 2, 3, 4);
          g.fillStyle = '#8a6c2c'; g.fillRect(x, y - 3, 1, 6);
        } else {
          g.fillStyle = '#767a80'; g.fillRect(x - 4, y - 1, 8, 2); g.fillRect(x - 2, y - 3, 2, 6);
          g.fillStyle = '#d2d4d4'; g.fillRect(x - 3, y - 1, 6, 1);
          g.fillStyle = '#b89448'; g.fillRect(x - 2, y - 1, 2, 1);
        }
      } });
    }
    if (st.piece) out.push({ d: fx + fy + C * .6, draw: g => drawPiece(g, ox, oy) });
    const D = st.demon;
    if (D) {
      const A = DEMON.anims[D.anim], raw = Math.floor(D.t * A.fps), fr = A.loop === false ? Math.min(A.n - 1, raw) : raw % A.n;
      const spr = env.demonSprite(D.anim, fr, D.k), [, , bx, by] = DEMON.box;
      if (spr) { const [sx, sy] = toScreen(D.x, D.y, D.z), x = sx + ox, y = sy - WORLD.heightAt(D.x, D.y) + oy;
        out.push({ d: D.x + D.y + C * 2, draw: g => g.drawImage(spr, Math.round(x - bx), Math.round(y - by)) }); }
    }
    return out;
  }
  // In the world, over everything standing: the glass, roof rubble, dust, shockwaves, and the curse rolling out.
  function drawFx(g, ox, oy) {
    for (const b of blasts) {
      const [sx, sy] = toScreen(b.x, b.y, 0), a = Math.max(0, (1 - b.t / b.dur) * .55);
      g.strokeStyle = `rgba(${b.col},${a})`; g.lineWidth = 2;
      g.beginPath(); g.ellipse(sx + ox, sy + oy - WORLD.heightAt(b.x, b.y), Math.max(1, b.r), Math.max(1, b.r * .62), 0, 0, 7); g.stroke();
    }
    for (const d of dust) {
      const [sx, sy] = toScreen(d.x, d.y, d.z), a = Math.max(0, (1 - d.t / d.dur) * .42), s = Math.round(d.s);
      g.fillStyle = `rgba(92,86,80,${a})`; g.fillRect(Math.round(sx + ox - s / 2), Math.round(sy + oy - s / 2), s, Math.round(s * .7));
    }
    for (const s of shards) {
      const [sx, sy] = toScreen(s.x, s.y, s.z);
      if (s.stone) {
        if (s.s >= 5) {                                                                  // its shadow on the floor below
          const [gx, gy] = toScreen(s.x, s.y, 0), w = Math.max(3, s.s - 1);
          g.fillStyle = 'rgba(0,0,0,.3)';
          g.fillRect(Math.round(gx + ox - w / 2), Math.round(gy + oy - WORLD.heightAt(s.x, s.y) - 1), w, 2);
        }
        drawChunk(g, Math.round(sx + ox), Math.round(sy + oy), s.kind, s.s, s.seed, Math.floor(s.spin), false);
      } else { const glint = Math.sin(s.spin) > .7; g.fillStyle = glint ? '#fff4e0' : `rgb(${s.col})`; g.fillRect(Math.round(sx + ox), Math.round(sy + oy), s.s, Math.sin(s.spin) > 0 ? s.s : 1); }
    }
    for (const e of embers) {
      const [sx, sy] = toScreen(e.x, e.y, e.z), a = Math.max(0, 1 - e.t / e.dur);
      g.fillStyle = `rgba(${e.col},${a * .85})`; g.fillRect(Math.round(sx + ox), Math.round(sy + oy), e.s, e.s);
    }
    if (st.ring >= 0) {
      const [sx, sy] = toScreen(dx0, dy0, 0), R = Math.max(16, st.ring * 460), gy = sy + oy - WORLD.heightAt(dx0, dy0);
      const a = Math.max(0, 1 - st.ring / 2.8);
      if (a > 0) {
        g.save();
        g.translate(sx + ox, gy);
        g.scale(1, .68);
        const rg = g.createRadialGradient(0, 0, Math.max(1, R * .52), 0, 0, R);
        rg.addColorStop(0, 'rgba(10,0,2,0)');
        rg.addColorStop(.38, `rgba(14,0,4,${a * .78})`);
        rg.addColorStop(.72, `rgba(185,12,18,${a * .82})`);
        rg.addColorStop(.88, `rgba(245,38,24,${a * .52})`);
        rg.addColorStop(1, 'rgba(160,8,14,0)');
        g.fillStyle = rg;
        g.beginPath(); g.ellipse(0, 0, R, R, 0, 0, 7); g.fill();
        const puff = (count, rad, pr, cols, al) => {
          for (let i = 0; i < count; i++) {
            const th = i / count * Math.PI * 2 + st.ring * (count === 28 ? .25 : -.3);
            const wob = 1 + .06 * Math.sin(i * 3.7 + st.ring * 5);
            const px = Math.cos(th) * rad * wob, py = Math.sin(th) * rad * wob;
            const col = cols[i & 1], pg = g.createRadialGradient(px, py, 0, px, py, pr);
            pg.addColorStop(0, `rgba(${col},${al})`);
            pg.addColorStop(.55, `rgba(${col},${al * .58})`);
            pg.addColorStop(1, `rgba(${col},0)`);
            g.fillStyle = pg;
            g.beginPath(); g.ellipse(px, py, pr, pr, 0, 0, 7); g.fill();
          }
        };
        puff(28, R * .8, 24 + R * .06, ['16,2,5', '45,4,8'], a * .72);
        puff(32, R * .92, 20 + R * .05, ['185,14,18', '230,28,20'], a * .64);
        g.restore();
      }
    }
    for (const m of mist) {
      const [sx, sy] = toScreen(m.x, m.y, m.z), u = m.t / m.dur, a = Math.sin(u * Math.PI) * (1 - u * .35) * .68;
      if (a <= .01) continue;
      g.save();
      g.translate(sx + ox, sy + oy);
      g.scale(1, .68);
      const mg = g.createRadialGradient(0, 0, 0, 0, 0, m.r);
      mg.addColorStop(0, `rgba(${m.col},${a})`);
      mg.addColorStop(.55, `rgba(${m.col},${a * .62})`);
      mg.addColorStop(1, `rgba(${m.col},0)`);
      g.fillStyle = mg;
      g.beginPath(); g.ellipse(0, 0, m.r, m.r, 0, 0, 7); g.fill();
      g.restore();
    }
  }
  const lights = () => {
    const L = [];
    if (st.demon) {
      const curse = st.demon.anim === 'curse';
      L.push({ x: st.demon.x, y: st.demon.y, z: st.demon.z + 90, col: curse ? [255, 45, 25] : [255, 60, 40], r: curse ? 210 : 165, flicker: 3 });
    }
    if (st.bolt > 0) L.push({ x: wx, y: wy + C, z: 90, col: [150, 180, 255], r: 220 * st.bolt + 60 });
    if (st.t > 12 || !st.active) L.push({ x: wx, y: wy + C, z: 60, col: [70, 84, 140], r: 140 });   // the night through the hole
    if (st.active && st.priest && (st.priest.name === 'mass' || st.priest.name === 'pickup')) L.push({ x: pl.x, y: pl.y, z: 45, col: [255, 210, 140], r: 85, flicker: 1 });
    return L;
  };
  // Over everything, in screen units (W × H): the vignette, bars, storm/curse tints, title card, and words.
  function overlay(g, W, H) {
    const bar = st.active ? Math.round(H * .115 * ease(Math.min(st.t, END - st.t) / .8)) : 0;
    if (st.active) {
      const vg = g.createRadialGradient(W / 2, H / 2, H * .28, W / 2, H / 2, W * .72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, st.demon ? 'rgba(24,2,6,.52)' : 'rgba(0,0,0,.48)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
    }
    if (st.bolt > 0) { g.fillStyle = `rgba(170,195,255,${st.bolt * .28})`; g.fillRect(0, 0, W, H); }
    if (st.red > 0) { g.fillStyle = `rgba(150,0,10,${st.red * .38})`; g.fillRect(0, 0, W, H); }
    if (st.flash > 0) { g.fillStyle = `rgba(255,250,240,${st.flash * .85})`; g.fillRect(0, 0, W, H); }
    if (st.active && st.t < 1.3) { g.fillStyle = `rgba(0,0,0,${1 - ease(st.t / 1.3)})`; g.fillRect(0, 0, W, H); }
    if (bar) { g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar); }
    g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (st.active && st.t > .4 && st.t < 4.4) {                                          // grand Gothic title card
      const a = ease((st.t - .4) / .9) * (1 - ease((st.t - 3.4) / 1.0));
      g.globalAlpha = a;
      const rw = Math.min(220, W * .46), ty = H * .41;
      g.fillStyle = 'rgba(130,24,18,.75)'; g.fillRect(Math.round(W / 2 - rw / 2), Math.round(ty - 24), Math.round(rw), 1);
      g.fillStyle = 'rgba(184,148,72,.6)'; g.fillRect(Math.round(W / 2 - rw * .35), Math.round(ty + 25), Math.round(rw * .7), 1);
      g.font = '30px "Jacquard 24"'; g.fillStyle = '#0c0102'; g.fillText(MAP.name, W / 2 + 1, ty + 2); g.fillStyle = '#b81d14'; g.fillText(MAP.name, W / 2, ty);
      g.font = '16px "Pixelify Sans"'; g.fillStyle = '#d4c4a4'; g.fillText('VIGILIA DE DIFUNTOS · MEDIANOCHE', W / 2, ty + 18);
    }
    const line = st.active && LINES.find(([a, b]) => st.t >= a && st.t < b);
    if (line) {                                                                           // the words, written as they are said
      const [a, b, who, words] = line, n = Math.floor((st.t - a) * 38), shown = words.slice(0, n), fade = ease((st.t - a) / .18) * Math.min(1, (b - st.t) / .3);
      const demon = who === 'El demonio', bw = Math.min(W - 24, 388), bx = Math.round(W / 2 - bw / 2), by = Math.round(H - bar - 54);
      g.globalAlpha = fade; g.fillStyle = 'rgba(6,2,5,.88)'; g.fillRect(bx, by, bw, 48);
      g.fillStyle = demon ? '#8e1414' : '#6c5c4a'; g.fillRect(bx, by, bw, 1); g.fillRect(bx, by + 47, bw, 1);
      g.fillStyle = demon ? '#4a0808' : '#3a3028'; g.fillRect(bx + 6, by + 2, bw - 12, 1);
      g.textAlign = 'left'; g.font = '16px "Jacquard 24"'; g.fillStyle = demon ? '#d43622' : '#b82418'; g.fillText(who, bx + 10, by + 15);
      g.font = '16px "Pixelify Sans"'; g.fillStyle = demon ? '#eed0c4' : '#d4c4a4';
      const ws = shown.split(' '), lines = ['']; for (const w of ws) { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(t).width > bw - 20) lines.push(w); else lines[lines.length - 1] = t; }
      lines.slice(0, 2).forEach((l, i) => g.fillText(l, bx + 10, by + 30 + i * 13));
    }
    if (st.active && st.t > 4) { g.globalAlpha = .55; g.textAlign = 'right'; g.font = '16px "Pixelify Sans"'; g.fillStyle = '#8a7a68'; g.fillText('ESC · SALTAR', W - 8, H - Math.max(4, bar - 12)); }
    if (!st.active && st.hint > 0) {                                                      // what he can do now
      g.globalAlpha = Math.min(1, st.hint / .6); g.textAlign = 'center'; g.font = '16px "Pixelify Sans"';
      const txt = env.mobile ? 'TOCA EL BOTÓN DE ATAQUE · GOLPEA CON LA CRUZ' : 'CLIC / J · GOLPEA CON LA CRUZ', y = Math.round(H * .8);
      g.fillStyle = 'rgba(6,2,4,.6)'; const w = g.measureText(txt).width + 16; g.fillRect(Math.round(W / 2 - w / 2), y - 13, Math.round(w), 18);
      g.fillStyle = '#000'; g.fillText(txt, W / 2 + 1, y + 1); g.fillStyle = '#c8b89a'; g.fillText(txt, W / 2, y);
    }
    g.restore();
  }
  // Everything that must be painted before it is needed (all of it small, but the demon is big).
  function* preload() {
    { const [ax, ay] = toScreen(PLACES.hall[0], PLACES.hall[1]); yield* [...(function* () {})()]; for (const _ of WORLD.warmFloor(ax - 1000, ay - 700, ax + 1000, ay + 700)) yield () => {}; }
    for (let n = 0; n < 4; n++) {
      for (const a of ['sit', 'look', 'fear' + n]) for (let f = 0; f < FAITHFUL_ANIMS[a].n; f++) yield () => env.faithSprite(n, a, f, 6, false);
      for (let f = 0; f < FAITHFUL_ANIMS.stand.n; f++) yield () => env.faithSprite(n, 'stand', f, 6, true);
    }
    for (const [name, A] of Object.entries(env.cine)) for (let f = 0; f < A.n; f++) yield () => env.cineSprite(name, f, 2);
    for (let f = 0; f < env.cine.alarm.n; f++) yield () => env.cineSprite('alarm', f, 6);
    for (const [a, k] of [['swoop', 2], ['land', 6], ['stare', 6], ['stand', 2], ['speak', 6], ['curse', 2], ['depart', 6]]) {
      const A = DEMON.anims[a];
      for (let f = 0; f < A.n; f++) yield () => env.demonSprite(a, f, k);
    }
  }
  return { get active() { return st.active; }, get t() { return st.t; }, cam, update, drawables, drawFx, lights, overlay, priestPose, preload, skip: finish, startNeeds: () => ['poseido', 'poseida'] };
}
