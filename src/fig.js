// Generic figure builder for the enemies. Same skeleton and renderer as the priest (IK legs, FK or IK arms, sliced
// skirts), but everything he wears is described by a "look": skin, clothes, head (human, goat, imp), headgear
// (hood, veil, capirote, mitre), and extras (wings, tail, horns, a cross nailed to the arms, brands on the chest).
import { renderSprite, hash, M } from './raster.js?v=40939b5';
import { RAMPS, ik, legAt } from './priest.js?v=40939b5';

const { sin, cos, sqrt, PI, abs, max, min, atan2, hypot, ceil } = Math;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1));
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const Rx = (t, v) => [v[0], v[1] * cos(t) - v[2] * sin(t), v[1] * sin(t) + v[2] * cos(t)];
const Ry = (t, v) => [v[0] * cos(t) + v[2] * sin(t), v[1], -v[0] * sin(t) + v[2] * cos(t)];
const Rz = (t, v) => [v[0] * cos(t) - v[1] * sin(t), v[0] * sin(t) + v[1] * cos(t), v[2]];
const AX = f => [f([1, 0, 0]), f([0, 1, 0]), f([0, 0, 1])];
const ID = AX(v => v);

export const FRAMPS = {
  ...RAMPS,
  ember:    [0x6e0c06, 0xc82208, 0xf25c10, 0xff9a20, 0xffe488],
  void:     [0x000000, 0x050405, 0x0a080a, 0x100c10, 0x181418],
  linen:    [0x3a3430, 0x645a50, 0x8e8272, 0xb0a490, 0xcac0ac],
  flesh:    [0x232226, 0x403c3e, 0x666062, 0x8c8584, 0xaaa29e],
  raw:      [0x3a0808, 0x6a1410, 0x8e2a20, 0xb04434, 0xc8645a],
  hide:     [0x120d0b, 0x221914, 0x352820, 0x4a382c, 0x5e4838],
  horn:     [0x2a2420, 0x4e463a, 0x7a6e5a, 0xa49678, 0xc8bc9a],
  darkhorn: [0x0e0c0c, 0x1e1a18, 0x362e2a, 0x52463e, 0x726458],
  imp:      [0x1a0606, 0x3a0c0c, 0x601414, 0x8a2018, 0xa83424],
  crimson:  [0x1a0406, 0x34080c, 0x560e12, 0x7a161a, 0x9a2422],
  surplice: [0x6a665e, 0x9a958a, 0xc4bfb2, 0xe0dcd0, 0xf2efe6],
  redcass:  [0x200608, 0x3e0c10, 0x601418, 0x822020, 0x9e2e2a],
  rope:     [0x2a2014, 0x4a3a24, 0x6e5a38, 0x8e7a4e, 0xaa9668],
  bone:     [0x241e1a, 0x4e443a, 0x827564, 0xb2a48e, 0xd8ccb4],
  habit:    [0x08080b, 0x121217, 0x1c1c23, 0x292932, 0x3a3a46],
  membrane: [0x1a0a0c, 0x2e1216, 0x4a1c20, 0x66282a, 0x803a36],
  trousers: [0x14120f, 0x24201b, 0x363027, 0x4a4234, 0x5e5442],
  apron:    [0x1e1510, 0x34261c, 0x4c3828, 0x644a34, 0x7a5c42],
  darkhair: [0x0a0808, 0x18120f, 0x2a201a, 0x3c2e24, 0x4e3c2e],
  brownhair:[0x1c120a, 0x342214, 0x4e341e, 0x6a4828, 0x845c34],
  char:     [0x050405, 0x0e0c0d, 0x1a1618, 0x282325, 0x3a3335],
  pauldron: [0x0e101e, 0x22263a, 0x404864, 0x6c7898, 0xa8b6d4],
  tatter:   [0x060506, 0x100e0f, 0x1b1819, 0x282425, 0x383233],
  darkwing: [0x050304, 0x100507, 0x1f080b, 0x340c0f, 0x4c1315],
};

const HIPW = 3.3, UARM = 9.8, FARM = 8.4;

export function buildFig(P, L, facing) {
  const prims = [], decals = [];
  const E = (c, ax, r, key, mat, x) => { const p = { c, ax, r, key, mat, ...x }; prims.push(p); return p; };
  const chain = (a, b, r0, r1, key, mat, x) => {
    const n = max(1, ceil(len(sub(b, a)) / max(.75, (r0 + r1) * .35)));
    for (let i = 0; i <= n; i++) { const t = i / n, r = r0 + (r1 - r0) * t; E(lerp(a, b, t), ID, [r, r, r], key, mat, { t, ...x }); }
  };
  const rod = (a, b, r, key, mat, x) => { // one long ellipsoid from a to b
    const d = nrm(sub(b, a)), o = abs(d[2]) < .9 ? [0, 0, 1] : [1, 0, 0], Y = nrm(crs(o, d)), Z = crs(d, Y);
    return E(lerp(a, b, .5), [d, Y, Z], [len(sub(b, a)) / 2 + r * .5, r, r], key, mat, x);
  };
  const panel = (e, a, b, key, x) => { // a thin sheet over the triangle e-a-b
    const c = mul(add(add(e, a), b), 1 / 3), A1 = nrm(sub(a, b)), n = nrm(crs(sub(a, e), sub(b, e))), A2 = crs(n, A1);
    E(c, [A1, A2, n], [len(sub(a, b)) / 2 + .6, len(sub(c, e)) + .4, .35], key, null, x);
  };
  const pel = P.pel, bw = L.bw || 1, skin = L.skin || 'skin';
  const U = v => Rz(P.twist, Ry(P.lean, Rx(P.tilt, v))), Ui = v => Rx(-P.tilt, Ry(-P.lean, Rz(-P.twist, v)));
  const up = v => add(pel, U(v));

  // Skin with lash wounds and blood, for bare torsos.
  const woundMat = (q0, q1, q2, p, px, py) => {
    if (!L.wounds) return;
    const s = (q2 * 9 + q1 * 3.5 + 20) % 2;
    if (s < .35 && hash((q1 * 5 + 30) | 0, (q2 * 9 + 30) | 0) > .3) M.key = hash((q1 * 7) | 0, (q2 * 11) | 0) > .5 ? 'raw' : 'blood';
  };
  const furMat = (q0, q1, q2, p, px, py) => { M.tone = (hash(((q1 + 2) * 7) | 0, ((q2 + 2) * 9 + ((px + py) & 1)) | 0) - .5) * .3; };
  const stainMat = (q0, q1, q2) => { if (L.stains && hash(((q1 + 2) * 2.6 + (q0 > 0 ? 0 : 17)) | 0, ((q2 + 2) * 2.2) | 0) > 1 - L.stains) M.key = 'blood'; };
  const bloodStreakMat = (intensity = .5, start = .35) => (q0, q1, q2, p) => {
    const t = p.t ?? 0;
    if (t < start) return;
    const ang = atan2(q1, q0);
    const wave = .5 + .35 * sin(ang * 10 + t * 4);
    const reach = (t - start) / (1 - start);
    const v = wave * .5 + reach * .68 + intensity * .32;
    if (v > 1.06) M.key = 'blood';
    else if (v > .84) M.key = 'crimson';
  };
  const charMat = (q0, q1, q2, p, px, py) => {
    M.tone += .05 * sin(q1 * 8);
    if ((q0 < .1 || q2 < 0) && ((px + py) & 1)) M.tone -= .09;
  };
  const boneMat = (q0, q1, q2) => {
    if (q2 > .25 && q0 > .2) M.tone += .15;
    else if (abs(q2) > .75) M.tone -= .18;
  };
  const metalMat = (q0, q1, q2) => { M.tone += (q2 > .2 && q0 > .1) ? .26 : -.06; };
  const wingMat = (q0, q1, q2, p, px, py) => {
    if (sin(q0 * 14) > .84) { M.key = 'crimson'; M.tone = .1; }
    else if (q1 > .42) { M.key = 'char'; M.tone = -.14; }
    else if (((px + py) & 1) && q1 > .15) M.tone -= .1;
  };
  const topMat = L.top === skin ? woundMat : L.top === 'hide' ? furMat : L.top === 'char' ? charMat : stainMat;

  // ---------------------------------------------------------------- legs
  const legs = {}, legKey = L.pants || 'pants';
  for (const s of [1, -1]) {
    const F = s > 0 ? P.footL : P.footR;
    const Hj = add(pel, Rz(P.twist * .35, [0, s * HIPW * bw, -.6]));
    const Lg = ik(Hj, [F[0], s * (HIPW * bw + F[1]), F[2]], nrm([1, s * .14, 0]));
    legs[s] = Lg;
    const mid = lerp(Lg.K, Lg.A, .6), demonLeg = L.legStyle === 'demon';
    const lm = demonLeg ? bloodStreakMat(.45, .45) : legKey === 'hide' ? furMat : null;
    if (demonLeg) {
      chain(Lg.H, Lg.K, 3.1 * (L.legW || 1), 2.3 * (L.legW || 1), legKey, charMat);
      chain(Lg.K, mid, 2.5 * (L.legW || 1), 1.85, legKey, lm);
      chain(mid, Lg.A, 1.85, 1.65, legKey, lm);
      rod(Lg.K, add(Lg.K, [2.2, s * .6, 1.4]), .55, 'bone', boneMat); // knee spur
      E(add(Lg.A, [0, 0, 1.8]), ID, [2.05, 2.05, .85], 'iron'); // ankle shackle
    } else {
      chain(Lg.H, Lg.K, 2.6 * (L.legW || 1), 2.1 * (L.legW || 1), legKey, lm);
      const lowKey = L.feet === 'boot' ? (L.boot || 'boot') : legKey;
      chain(Lg.K, mid, 2.1 * (L.legW || 1), 1.9, legKey, lm);
      chain(mid, Lg.A, 1.95, L.feet === 'hoof' ? 1.4 : 1.7, lowKey, lm);
    }
    const fp = F[3] || 0, fx = nrm([cos(fp), s * .12, -sin(fp)]), fy = nrm(crs([0, 0, 1], fx)), fz = crs(fx, fy);
    if (L.feet === 'hoof') E(add(Lg.A, add(mul(fx, .6), mul(fz, -1.4))), [fx, fy, fz], [2.0, 1.6, 1.4], 'void');
    else if (L.feet === 'bare' || L.feet === 'claw') {
      E(add(Lg.A, add(mul(fx, 1.6), mul(fz, -1.4))), [fx, fy, fz], demonLeg ? [3.3, 1.85, 1.15] : [3.0, 1.5, 1.0], skin, demonLeg ? bloodStreakMat(.55, 0) : null);
      if (L.feet === 'claw') {
        for (const o of [-1, 0, 1]) {
          const b = add(Lg.A, add(add(mul(fx, demonLeg ? 3.8 : 4.3), mul(fy, o * (demonLeg ? 1.05 : .9))), mul(fz, -1.6)));
          if (demonLeg) {
            const m = add(b, add(mul(fx, 1.8), mul(fz, -.2))), tip = add(m, add(mul(fx, 1.2), mul(fz, -.5)));
            rod(b, m, .42, 'bone'); rod(m, tip, .26, 'blood');
          } else E(b, [fx, fy, fz], [1.2, .35, .35], 'horn');
        }
        if (demonLeg) rod(add(Lg.A, mul(fz, -.6)), add(Lg.A, add(mul(fx, -2.4), mul(fz, -1.4))), .36, 'bone');
      }
    } else E(add(Lg.A, add(mul(fx, 1.7), mul(fz, -1.15))), [fx, fy, fz], [3.3, 1.7, 1.35], L.boot || 'boot');
  }

  // ---------------------------------------------------------------- skirts (robes, habits, the surplice over a cassock)
  const slices = [];
  const skirt = (R, grow) => {
    const NS = max(6, Math.round(19 * R.len / .9));
    for (let i = 0; i < NS; i++) {
      const t = i / (NS - 1) * R.len, a = legAt(legs[1], t), b = legAt(legs[-1], t);
      const c = mul(add(a, b), .5);
      c[0] -= P.drag * t * t; c[2] += P.lift * t * t; c[0] += P.flareFwd * t * t;
      if (!P.tumble) c[2] = max(c[2], 1.4);
      let A = [a[0] - b[0], a[1] - b[1], 0]; const sep = hypot(A[0], A[1]);
      A = sep > .01 ? [A[0] / sep, A[1] / sep, 0] : [0, 1, 0];
      if (A[1] < 0) A = mul(A, -1);
      const B = crs(A, [0, 0, 1]);
      const ra = sep / 2 + (2.7 + 1.7 * t) * bw + grow + P.flare * t * t, rb = 3.9 + 1.2 * t + grow + P.flare * .6 * t * t;
      const last = i === NS - 1;
      E(c, [A, B, [0, 0, 1]], [ra, rb, 1.35], R.key, skirtMat(R), { cyl: true, t, idx: i, clip: last && R.torn ? hemClip : null });
      if (!grow) slices.push({ c, A, B, ra, rb });
    }
  };
  const skirtMat = R => (q0, q1, q2, p) => {
    const ang = atan2(q1, q0);
    M.tone = .1 * sin(ang * 7 + p.t * 4) * (.25 + p.t);
    if (R.mud && p.t > .7 && hash(((ang + 4) * 5) | 0, p.idx) < (p.t - .7) * 4.2) M.key = 'mud';
    if (R.blood && hash(((ang + 4) * 4) | 0, (p.t * 9) | 0) > 1 - R.blood) M.key = 'blood';
  };
  const hemClip = (q0, q1, q2) => q2 < .35 && hash(((atan2(q1, q0) + 4) * 7) | 0, 9) > .52;
  if (L.robe) skirt(L.robe, 0);
  if (L.over) skirt(L.over, .7);
  if (L.tatter) { // charcoal-ash waist belt + 9 flowing shredded cloth strips with follow-through
    E(up([0, 0, .8]), AX(U), [4.5, 5.8 * bw, 1.05], 'tatter', charMat);
    for (const a of [-.5, 0, .5, 1.4, -1.4]) E(up([4.4 * cos(a), 5.6 * bw * sin(a), .8]), AX(U), [.65, .65, .65], 'bone', boneMat);
    const strips = [
      [0, 15, 1.9], [1.15, 22, 2.2], [-1.15, 23, 2.2], [1.65, 25, 2.4], [-1.65, 24, 2.4],
      [2.15, 27, 2.5], [-2.15, 28, 2.5], [2.65, 29, 2.6], [-2.65, 30, 2.6],
    ];
    const tatMat = bloodStreakMat(.78, .48);
    const ph = P.tailPh || 0;
    for (let si = 0; si < strips.length; si++) {
      const [ang, slen, sw0] = strips[si], ns = 9;
      const rad0 = [cos(ang), sin(ang), 0], tang = [-sin(ang), cos(ang), 0];
      for (let i = 0; i < ns; i++) {
        const t = i / (ns - 1), flare = (ang === 0 ? .6 : 1.6 + (P.flare || 0) * 1.1) * t * t;
        const sway = sin(ph * .8 + t * 2.6 + si) * 1.6 * t;
        const rx = (ang === 0 ? 4.4 : 4.2) * cos(ang) + rad0[0] * flare + tang[0] * sway - (P.drag || 0) * .25 * t * t;
        const ry = 5.4 * bw * sin(ang) + rad0[1] * flare + tang[1] * sway;
        const rz = max(1.4, pel[2] - .4 - t * slen + (P.lift || 0) * .2 * t * t);
        const w = sw0 * (1 - .74 * t * t) * (1 + .12 * sin(i * 2.1 + si));
        E([pel[0] + rx, pel[1] + ry, rz], [rad0, tang, [0, 0, 1]], [.55, w, slen / ns * .8 + .6],
          'tatter', tatMat, { t, clip: t > .72 ? (q0, q1) => abs(q1) > (1 - t) * 2.4 : null });
      }
    }
  }
  const near = w => { let best = null, bd = 1e9; for (const s of slices) { const d = abs(s.c[2] - w); if (d < bd) { bd = d; best = s; } } return best; };
  const front = w => { const s = near(w); return s ? s.c[0] + sqrt((s.ra * s.A[0]) ** 2 + (s.rb * s.B[0]) ** 2) : pel[0] + 3.5; };

  // ---------------------------------------------------------------- torso
  const top = L.top || 'linen', bel = L.belly || 0;
  const torsoMat = L.hunch ? bloodStreakMat(.42, .4) : topMat;
  E(up([0, 0, 5]), AX(U), [3.9 + bel * .6, 5.3 * bw, 5.4], top, torsoMat);
  E(up([.3, 0, 12.6]), AX(U), [4.3, 6.0 * bw, 6.6], top, torsoMat);
  if (bel) E(up([2.0 + bel, 0, 6.5]), AX(U), [3.0 + bel * 1.2, 4.6 * bw, 4.8], top, topMat);
  if (L.hunch) { // gnarled gargoyle hump + forward-craning neck
    E(up([-2.8, 0, 15.6]), AX(U), [4.8, 6.2 * bw, 4.2], top, charMat);
    E(up([-4.4, 0, 17.6]), AX(U), [4.2, 5.0 * bw, 3.6], top, charMat);
    E(up([-2.0, 0, 18.8]), AX(U), [3.4, 4.4 * bw, 2.6], top, charMat);
  }
  E(up([-.2, 0, 15.8]), AX(U), [4.2, 7.0 * bw, 3.1], L.mantle || top, L.mantle ? null : topMat);
  if (L.mantle) E(up([-.2, 0, 16.0]), AX(U), [5.2, 7.9 * bw, 3.4], L.mantle);
  if (L.hunch) chain(up([1.0, 0, 17.0]), up([4.8, 0, 18.6]), 2.1, 1.85, skin, bloodStreakMat(.5, .2));
  else chain(up([.3, 0, 18]), up([.6, 0, 23]), 1.95, 1.8, skin);
  const chestF = w => max(.3 + 4.3 * sqrt(max(0, 1 - ((w - 12.6) / 6.6) ** 2)), 3.9 + bel * .6 * sqrt(max(0, 1 - ((w - 5) / 5.4) ** 2)), bel ? 2 + bel + (3 + bel * 1.2) * sqrt(max(0, 1 - ((w - 6.5) / 4.8) ** 2)) : 0);
  if (L.belt) E(up([0, 0, 2.2]), AX(U), [4.6 + bel, 5.9 * bw, .9], L.belt);
  if (L.chasuble) { // the bishop's front panel
    E(up([chestF(11) - .2, 0, 10]), AX(U), [1.0, 4.6 * bw, 9.5], L.chasuble, null, { noLine: true });
    for (let w = 4; w <= 16; w += 1.1) decals.push({ p: up([chestF(w) + .9, 0, w]), n: U([1, 0, 0]), key: 'ember', l: 2, tol: 2.6, face: 0 });
    for (const l of [-1.7, -.6, .6, 1.7]) decals.push({ p: up([chestF(7) + .9, l, 7]), n: U([1, 0, 0]), key: 'ember', l: 2, tol: 2.6, face: 0 });
  }
  if (L.apron) { // hangs from the chest past the knees
    const pts = [];
    for (let w = 16; w >= 4; w -= 1.5) pts.push(up([chestF(w) + .6, 0, w]));
    let last = pts[pts.length - 1];
    for (let j = 1; j <= 9; j++) { const w = last[2] - 1.5; last = [max(last[0] - P.drag * .05 * j, front(w) + .6), last[1], w]; if (!L.robe) last[0] = max(last[0], pel[0] + 4.5 + P.footL[0] * .4 * (j / 9)); pts.push(last); }
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dn = nrm(sub(b, a)), W = nrm(crs(dn, U([1, 0, 0]))), T = crs(dn, W);
      E(lerp(a, b, .5), [dn, W, T], [len(sub(b, a)) / 2 + .5, 4.8 * bw, .6], 'apron', (q0, q1) => { if (hash(((q1 + 2) * 3) | 0, i) > .55) M.key = 'blood'; }, { noLine: true });
    }
  }
  // Brands and pendants on the chest.
  const chestPt = (l, w, o = .15) => ({ p: up([chestF(w) + o, l, w]), n: U([1, 0, 0]) });
  if (L.pentagram) {
    const pts = [0, 1, 2, 3, 4].map(k => { const a = -PI / 2 + k * TAU5; return [cos(a) * 2.8, 11.2 + sin(a) * 2.8]; });
    for (let k = 0; k < 5; k++) { const a = pts[k], b = pts[(k + 2) % 5]; for (let t = 0; t <= 1; t += .2) { const l = a[0] + (b[0] - a[0]) * t, w = a[1] + (b[1] - a[1]) * t; decals.push({ ...chestPt(l, w), key: L.pentagram, l: 3, tol: 2.4, face: 0 }); } }
  }
  if (L.invcross) {
    for (let w = 8; w <= 14; w += .9) decals.push({ ...chestPt(0, w), key: L.invcross, l: 3, tol: 2.4, face: 0 });
    for (const l of [-1.6, -.8, .8, 1.6]) decals.push({ ...chestPt(l, 9.6), key: L.invcross, l: 3, tol: 2.4, face: 0 });
  }
  if (L.ribs) { // exposed bone ribcage + sternum framing a compact fiery OSL chest core
    E(up([3.0, 0, 11.8]), AX(U), [2.3, 3.0 * bw, 4.2], 'void', null, { noLine: true });
    E(up([4.2, 0, 11.8]), AX(U), [1.8, 2.2 * bw, 2.7], 'ember', () => { M.tone = .75; }, { noCast: true, noLine: true, glow: true, glowR: 48, glowI: 1.7 });
    rod(up([4.0, 0, 15.2]), up([3.6, 0, 7.2]), .72, 'bone', boneMat); // central sternum
    for (const s of [1, -1]) {
      decals.push({ p: up([4.3, s * 2.2 * bw, 13.4]), n: U([1, 0, 0]), key: 'ember', l: 3, tol: 2.0, face: 0 });
      decals.push({ p: up([4.2, s * 2.5 * bw, 9.6]), n: U([1, 0, 0]), key: 'ember', l: 3, tol: 2.0, face: 0 });
    }
    for (const w of [14.8, 13.0, 11.2, 9.4, 7.6]) {
      const rw = (w > 11 ? 6.2 : 5.4) * bw, rf = w > 11 ? 5.2 : 4.7;
      for (const s of [1, -1]) {
        const p0 = up([-1.2, s * rw, w + .5]), p1 = up([rf * .72, s * rw * .78, w]), p2 = up([rf + .25, s * 1.45, w - .55]);
        rod(p0, p1, .58, 'bone', boneMat);
        rod(p1, p2, .44, 'bone', boneMat);
      }
    }
  }
  if (L.spine) { // prominent exposed pale-bone vertebral column & dorsal spines
    for (let i = 0; i < 9; i++) {
      const t = i / 8, z = 3.0 + t * 18.0;
      const sx = L.hunch ? -3.6 - 2.0 * sin(t * PI) : -3.6;
      const spLen = L.hunch ? 3.4 + 1.2 * sin(t * PI) : 2.6 + .7 * sin(t * PI);
      E(up([sx, 0, z]), AX(U), [1.15, 1.05, 1.15], 'bone', boneMat);
      if (i % 2 === 0 || i > 4) rod(up([sx - .1, 0, z]), up([sx - spLen, 0, z + (L.hunch ? 2.5 : 2.0)]), .66 - .15 * t, 'bone', boneMat);
    }
  }
  if (L.shroud) { // raw charcoal shoulders with jagged dirty-bone spikes (no armor pauldrons)
    E(up([-2.2, 0, 14.5]), AX(U), [4.2, 7.2 * bw, 5.2], 'char', charMat);
    for (const s of [1, -1]) {
      E(up([-.4, s * 6.4 * bw, 15.8]), AX(U), [4.2, 3.3, 4.2], 'char', charMat);
      rod(up([-.2, s * 6.2 * bw, 17.8]), up([-1.8, s * 9.8 * bw, 23.2]), .72, 'bone', boneMat);
      rod(up([1.2, s * 6.8 * bw, 16.8]), up([2.6, s * 10.2 * bw, 20.6]), .54, 'bone', boneMat);
      rod(up([-1.8, s * 5.6 * bw, 16.4]), up([-4.2, s * 8.4 * bw, 19.2]), .48, 'bone', boneMat);
    }
  }

  // ---------------------------------------------------------------- head
  const HS = L.headS || 1.12, N0 = L.hunch ? up([4.6, 0, 17.4]) : up([.3, 0, 21]);
  const HR = v => U(Rz(P.head[1], Ry(P.head[0], Rx(P.head[2], v)))), hp = v => add(N0, HR(mul(v, HS)));
  const EH = (c, r, key, mat, x, ax) => E(hp(c), ax || AX(HR), mul(r, HS), key, mat, x);
  const onEl = (q, c, r) => { const n = nrm(q); return { p: hp([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]]), n: HR(nrm([n[0] / r[0], n[1] / r[1], n[2] / r[2]])) }; };
  const jaw = P.jaw || 0, HC = [.4, 0, 4.9], HRAD = [4.0, 3.6, 4.6];
  const hairKey = L.hairKey || 'hair';
  const kind = L.headKind || 'human';
  if (kind === 'goat') {
    const SN = v => HR(Ry(.38, v));
    EH([-.2, 0, 5.6], [3.7, 3.4, 3.9], 'hide', furMat);
    EH([3.6, 0, 3.6], [4.0, 2.1, 2.2], 'hide', furMat, null, AX(SN));
    EH([7.0, 0, 2.0], [1.5, 1.7, 1.6], 'hide', (q0, q1, q2) => { M.tone = -.15; });
    EH([4.6, 0, 1.6 - jaw * 1.4], [3.1, 1.5, .9], 'hide', furMat, null, AX(v => HR(Ry(.38 + jaw * .4, v))));
    for (const s of [1, -1]) {
      EH([-.4, s * 3.7, 5.2], [.9, 2.4, .55], 'hide', furMat, null, AX(v => HR(Rx(s * .5, v))));
      const pts = [];
      for (let k = 0; k <= 16; k++) { const t = k / 16, th = t * 1.75 * PI, R = 4.4 * (1 - .42 * t); pts.push([-1.8 - R * sin(th), s * (3.0 + 2.6 * t), 6.4 + R * cos(th)]); }
      for (let k = 0; k < pts.length; k++) { const t = k / 16, r = 1.45 * (1 - .72 * t) + .25; EH(pts[k], [r, r, r], 'horn', () => { M.tone = (k % 3 === 0) ? -.15 : .05; }); }
      decals.push({ ...onEl([.55, s * .78, .18], [-.2, 0, 5.6], [3.7, 3.4, 3.9]), key: 'ember', l: 4, tol: 2.4, face: -.3 });
    }
    chain(hp([5.0, 0, .6]), hp([4.2, 0, -3.6]), .95 * HS, .35 * HS, 'hide', furMat);
  } else if (kind === 'archdemon') {
    const skMat = (q0, q1, q2, p, px, py) => {
      const a1 = abs(q1);
      if (q0 > .12 && q2 > -.16 && q2 < .48 && a1 > .1 && a1 < .76) M.key = 'void';
      else if (q0 > .26 && q2 < -.06 && q2 > -.54 && a1 < .17) M.key = 'void';
      else if (q0 < -.15 || (q2 < -.1 && a1 > .44)) { M.key = 'char'; charMat(q0, q1, q2, p, px, py); }
      else {
        boneMat(q0, q1, q2, p, px, py);
        if (q2 > .36) M.tone -= .14;
        if (hash(((q1 + 2) * 11) | 0, ((q2 + 2) * 13) | 0) > .87) M.tone -= .28; // cranial fissures
      }
    };
    const SC = [.2, 0, 5.5], SR = [3.6, 2.6, 5.0];
    EH(SC, SR, 'bone', skMat);
    EH([-.8, 0, 5.8], [2.9, 2.8, 4.4], 'char', charMat); // dark charred back of skull
    // Angry V-shaped overhanging brow ridge + sharp zygomatic cheekbones
    for (const s of [1, -1]) {
      rod(hp([2.9, s * .25, 6.0]), hp([2.3, s * 2.6, 7.5]), .88, 'bone', boneMat);
      EH([2.4, s * 2.2, 3.7], [1.65, .88, .85], 'bone', boneMat);
    }
    // Upper maxilla with raw gums & 4 jagged canine fangs
    EH([2.2, 0, 3.3], [2.4, 1.85, .85], 'bone', boneMat);
    EH([2.3, 0, 2.85], [2.2, 1.65, .45], 'raw');
    for (const s of [1, -1]) {
      rod(hp([3.9, s * 1.05, 2.85]), hp([4.15, s * .95, 1.2]), .34, 'bone', boneMat);
      rod(hp([4.0, s * .42, 2.8]), hp([4.2, s * .38, 1.65]), .26, 'bone', boneMat);
    }
    // Gaping void mouth cavity + inner throat glow when roaring
    EH([2.0, 0, 2.35 - jaw * 1.1], [2.45, 1.75, 1.55 + jaw * 1.1], 'void');
    if (jaw > .5) EH([1.2, 0, 2.0 - jaw * .8], [1.3, .95, .95], 'ember', () => { M.tone = .55; }, { noCast: true, noLine: true, glow: true });
    // Hinged lower bone jaw + stretched bloody jaw tendons + 4 lower fangs
    EH([1.6 + jaw * .45, 0, 1.15 - jaw * 2.1], [2.75, 1.8, 1.15], 'bone', boneMat);
    for (const s of [1, -1]) {
      rod(hp([.9, s * 1.65, 3.5]), hp([1.4 + jaw * .3, s * 1.45, 1.4 - jaw * 1.8]), .38, 'raw');
      rod(hp([1.2, s * 1.5, 3.2]), hp([1.6 + jaw * .3, s * 1.35, 1.4 - jaw * 1.8]), .26, 'blood');
      rod(hp([3.65, s * .95, 1.55 - jaw * 2.1]), hp([3.9, s * .85, 2.75 - jaw * 2.0]), .28, 'bone', boneMat);
      rod(hp([3.85, s * .38, 1.55 - jaw * 2.1]), hp([4.05, s * .35, 2.45 - jaw * 2.0]), .22, 'bone', boneMat);
    }
    // Upper/lower teeth decals + heavy crimson blood streaks & drips
    for (const l of [-.55, -.28, 0, .28, .55]) {
      decals.push({ ...onEl([.95, l, -.15], [2.2, 0, 3.3], [2.4, 1.85, .85]), key: 'bone', l: 4, tol: 2.2, face: .05 });
      decals.push({ ...onEl([.95, l * .9, .45], [1.6 + jaw * .45, 0, 1.15 - jaw * 2.1], [2.75, 1.8, 1.15]), key: 'bone', l: 4, tol: 2.2, face: .05 });
    }
    for (const l of [-.5, -.2, .12, .45]) for (const z of [-.15, -.38, -.62, -.85]) decals.push({ ...onEl([.92, l, z], [1.6 + jaw * .45, 0, 1.15 - jaw * 2.1], [2.75, 1.8, 1.15]), key: 'blood', l: 2, tol: 2 });
    // 2 tiny piercing fiery red-orange eyes inside hollow black sockets + heavy blood tears
    for (const s of [1, -1]) {
      decals.push({ ...onEl([.9, s * .36, .09], SC, SR), key: 'ember', l: 4, tol: 2.2, face: -.15 });
      for (const z of [-.06, -.22, -.38, -.54]) decals.push({ ...onEl([.89, s * .42, z], SC, SR), key: 'blood', l: 2, tol: 2.0 });
    }
    // Thick S-curved dark ribbed horns sweeping back and forward with sharp tips
    for (const s of [1, -1]) {
      for (let k = 0; k <= 16; k++) {
        const t = k / 16, r = 1.9 * (1 - .82 * t) + .22;
        const p = [-0.6 - 5.2 * sin(t * 2.15) + 4.4 * t * t, s * (2.3 + 7.8 * sin(t * 1.8) - 1.4 * t * t), 7.6 + 12.6 * t - 1.8 * t * t];
        EH(p, [r, r, r], 'darkhorn', () => { M.tone = (k % 3 === 0) ? -.2 : .06; });
      }
      chain(hp([0.8, s * 2.6, 6.8]), hp([2.4, s * 5.2, 9.4]), .72 * HS, .2 * HS, 'darkhorn', boneMat);
    }
  } else {
    // human, or the imp's small head
    const headMat = (q0, q1, q2) => {
      const a1 = abs(q1), H = L.hair;
      const hairy = H === 'short' || H === 'wild' ? (q2 > .42 || q0 < -.25 || (a1 > .78 && q2 > -.2)) : H === 'bowl' ? (q2 > .3 || q0 < -.15 || (a1 > .76 && q2 > -.3)) : H === 'long' ? (q2 > .45 || q0 < 0 || a1 > .72) : false;
      if (hairy) { M.key = hairKey; M.tone = (hash((q1 * 9) | 0, (q0 * 5) | 0) - .5) * .3; return; }
      M.tone = q2 > .3 ? -.08 : 0;
      if (q2 > 0 && q2 < .36 && a1 > .12 && a1 < .64 && q0 > .3) M.tone = L.eyes === 'void' ? -.6 : -.3;
      else if (q2 < -.06 && q2 > -.55 && a1 > .4) M.tone = -.12;
      if (L.veins && hash(((q1 + 2) * 6) | 0, ((q2 + 2) * 8) | 0) > .86) M.key = 'raw';
    };
    EH(HC, HRAD, skin, headMat);
    EH([1.2 + jaw * .4, 0, 2.4 - jaw * 1.3], [3.0, 2.6, 2.3], skin, (q0, q1, q2, p, px, py) => { if (L.stubble && q2 < .25 && q0 > -.4 && ((px + py) & 1)) M.tone = -.2; });
    EH([4.3, 0, 4.1], [1.0, .75, 1.4], skin);
    if (L.hair === 'long') EH([-1.8, 0, 2.6], [2.6, 3.7, 5.6], hairKey, (q0, q1) => { M.tone = (hash((q1 * 11) | 0, 2) - .5) * .32; }, { clip: (q0, q1, q2) => q2 < -.4 && hash((q1 * 12 + 40) | 0, 5) < (-.4 - q2) * 2.2 });
    if (L.hair === 'wild') for (const [x, y, z] of [[-1, 2.5, 8.6], [.5, -2.2, 8.9], [-2.8, .3, 8], [1.6, .9, 9.2]]) EH([x, y, z], [1.6, 1.5, 1.3], hairKey);
    if (kind === 'imp') {
      for (const s of [1, -1]) {
        EH([-.2, s * 3.9, 5.8], [.6, 2.7, .9], skin, null, null, AX(v => HR(Rx(-s * .7, v))));
        chain(hp([1.0, s * 2.0, 8.4]), hp([2.4, s * 3.0, 11.2]), .95 * HS, .55 * HS, 'horn');
        chain(hp([2.4, s * 3.0, 11.2]), hp([4.2, s * 3.2, 12.4]), .55 * HS, .2 * HS, 'horn');
      }
    }
    if (L.horns === 'small') for (const s of [1, -1]) chain(hp([1.2, s * 2.2, 8.6]), hp([2.8, s * 3.4, 11.6]), .9 * HS, .3 * HS, 'horn');
    // Eyes, tears of blood, the mouth.
    for (const s of [1, -1]) {
      const e = onEl([.86, s * .37, .15], HC, HRAD);
      decals.push({ ...e, key: L.eyes === 'void' ? 'void' : L.eyes === 'white' ? 'eye' : 'ember', l: L.eyes === 'void' ? 0 : 4, tol: 2.2, face: .05 });
      if (L.eyes === 'void') decals.push({ ...onEl([.86, s * .26, .15], HC, HRAD), key: 'void', l: 0, tol: 2.2, face: .05 });
      if (L.tears) for (const z of [-.05, -.25, -.45]) decals.push({ ...onEl([.9, s * .36, z], HC, HRAD), key: 'blood', l: 2, tol: 2.2 });
    }
    const mo = onEl([.95, 0, -.3 - jaw * .4], [1.2, 0, 2.4 - jaw * 1.3], [3.0, 2.6, 2.3]);
    decals.push({ ...mo, key: jaw > .3 ? 'void' : 'blood', l: 0, tol: 2 });
    if (L.mouthBlood) for (const z of [-.55, -.75]) decals.push({ ...onEl([.93, .1, z], [1.2, 0, 2.4 - jaw * 1.3], [3.0, 2.6, 2.3]), key: 'blood', l: 2, tol: 2 });
    if (kind === 'imp') for (const l of [-.45, -.15, .15, .45]) decals.push({ ...onEl([.9, l, -.15], [1.2, 0, 2.4], [3.0, 2.6, 2.3]), key: 'bone', l: 4, tol: 2 });
  }

  // Headgear.
  const gear = L.gear;
  if (gear === 'hood' || gear === 'veil') {
    const key = L.gearKey;
    EH([-.5, 0, 5.6], [5.3, 5.0, 5.9], key, (q0, q1, q2) => { if (q0 > .2) M.tone = -.1; }, { clip: (q0, q1, q2) => q0 > .3 && q2 < .6 && abs(q1) < .8 });
    E(up([-.8, 0, 18.4]), AX(U), [5.6, 7.2 * bw, 3.6], key);
    if (gear === 'veil') {
      E(up([-4.0, 0, 13]), AX(U), [2.0, 5.6 * bw, 8.5], key);
      EH([.25, 0, 4.7], [4.35, 4.0, 4.95], 'collar', null, { clip: (q0, q1, q2) => q0 > .5 && q2 < .5 && q2 > -.62 && abs(q1) < .62 });
      E(up([2.6, 0, 18.4]), AX(U), [2.6, 4.4, 2.6], 'collar');
    }
  } else if (gear === 'capirote') {
    const key = L.gearKey || 'hat';
    for (let k = 0; k <= 11; k++) { const t = k / 11, r = 4.5 * (1 - t) + .45; EH([-.4 + t * .3, 0, 7.6 + t * 17], [r, r * .96, 1.7], key); }
    E(hp([4.3, 0, 3.4]), AX(HR), [1.1 * HS, 4.5 * HS, 5.6 * HS], key, null, { noLine: true });
    E(up([chestF(15) + .9, 0, 15.5]), AX(U), [.9, 5.2 * bw, 4.8], key);
    for (const s of [1, -1]) decals.push({ p: hp([5.7, s * 1.5, 5.4]), n: HR([1, 0, 0]), key: 'void', l: 0, tol: 2.8, face: 0 },
      { p: hp([5.7, s * 1.0, 5.4]), n: HR([1, 0, 0]), key: 'void', l: 0, tol: 2.8, face: 0 });
  } else if (gear === 'mitre') {
    const key = L.gearKey || 'cassock';
    for (let k = 0; k <= 12; k++) { const t = k / 12; EH([-.4, 0, 9.6 + t * 7.4], [2.7 * (1 - .25 * t), 4.0 * (1 - t) + .45, .75], key, (q0, q1) => { if (abs(q1) < .12) M.tone = -.2; }); }
    EH([-.4, 0, 9.2], [3.9, 3.8, 1.5], key);
    for (let z = 10; z <= 15.4; z += .9) decals.push({ p: hp([2.4, 0, z]), n: HR([1, 0, 0]), key: 'redcass', l: 4, tol: 1.6, face: .25 });
    for (const l of [-1.2, -.5, .5, 1.2]) decals.push({ p: hp([2.45, l, 11.2]), n: HR([1, 0, 0]), key: 'redcass', l: 4, tol: 1.6, face: .25 });
  }

  // ---------------------------------------------------------------- arms
  const hands = {}, fore = {};
  const uarm = L.claws === 'long' ? 11.4 : UARM, farm = L.claws === 'long' ? 10.2 : FARM;
  for (const s of [1, -1]) {
    const S0 = [-.2, s * 6.0 * bw, 16.2];
    let T = P.armIK && P.armIK[s];
    if (T && P.armIKbody) T = Ui(sub(T, pel));
    let El, Wr, Hc, d2;
    if (T) {
      const L1 = uarm, L2 = farm + 1.5, dh = nrm(sub(T, S0)), d = min(len(sub(T, S0)), L1 + L2 - .05);
      const Tt = add(S0, mul(dh, d)), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = sqrt(max(0, L1 * L1 - a * a));
      const pl = [-.55, s * .4, -.55], pole = nrm(sub(pl, mul(dh, dot(pl, dh))));
      El = add(S0, add(mul(dh, a), mul(pole, h))); d2 = nrm(sub(Tt, El)); Wr = sub(Tt, mul(d2, 1.5)); Hc = Tt;
    } else {
      const [p, ab, e] = s > 0 ? P.armL : P.armR;
      const d1 = [sin(p) * cos(ab), s * sin(ab), -cos(p) * cos(ab)];
      d2 = [sin(p + e) * cos(ab), s * sin(ab), -cos(p + e) * cos(ab)];
      El = add(S0, mul(d1, uarm)); Wr = add(El, mul(d2, farm)); Hc = add(Wr, mul(d2, 1.5));
    }
    const upKey = L.sleeve || top, foreKey = L.forearm || upKey, am = k => k === skin ? woundMat : k === 'hide' ? furMat : null;
    if (L.claws === 'long') {
      const aw = L.armW || 1;
      chain(up(S0), up(El), 3.1 * aw, 2.0 * aw, upKey, charMat);
      E(up(lerp(S0, El, .42)), AX(U), [3.0 * aw, 2.8 * aw, 3.2 * aw], upKey, charMat);
      chain(up(El), up(Wr), 2.55 * aw, 1.75 * aw, foreKey, bloodStreakMat(.88, .22));
      // 2 sharp bone spikes bursting from each forearm
      rod(up(lerp(El, Wr, .35)), add(up(lerp(El, Wr, .35)), U([-1.6, s * 2.2, 2.4])), .45, 'bone', boneMat);
      rod(up(lerp(El, Wr, .65)), add(up(lerp(El, Wr, .65)), U([-1.2, s * 1.8, 1.9])), .36, 'bone', boneMat);
      E(up(Hc), AX(U), [2.5, 2.25, 1.85], skin, bloodStreakMat(.92, 0));
      hands[s] = up(Hc); fore[s] = U(d2);
      const D = U(d2), side = nrm(crs(D, U([0, 0, 1]))), down = U([0, 0, -1]);
      // Opposable hooked thumb
      const tb = add(up(Hc), add(mul(D, .9), mul(side, -s * 1.5))), tm = add(tb, add(mul(D, 2.2), add(mul(side, -s * 1.3), mul(down, 1.0))));
      const tt = add(tm, add(mul(D, 1.1), add(mul(side, s * .45), mul(down, 1.5))));
      rod(tb, tm, .5, 'char', charMat); rod(tm, tt, .38, 'bone', boneMat); rod(tt, add(tt, mul(down, 1.1)), .26, 'blood');
      // 4 fanned, varied-length, sharply hooked talons + vertical blood drops
      const spread = [-1.6, -.52, .52, 1.55], lens = [5.2, 6.8, 6.4, 4.8];
      const dp = P.dripPh || 0;
      for (let j = 0; j < 4; j++) {
        const sp = spread[j], ln = lens[j];
        const b = add(up(Hc), add(mul(D, 1.6), mul(side, sp * .9)));
        const m = add(b, add(mul(D, ln * .55), add(mul(side, sp * .55), mul(down, .4))));
        const tip = add(m, add(mul(D, ln * .45), add(mul(side, -sp * .2), mul(down, 1.85))));
        const end = add(tip, add(mul(D, .6), mul(down, 1.4)));
        rod(b, m, .5, 'char', charMat); rod(m, tip, .4, 'bone', boneMat); rod(tip, end, .28, 'blood');
        if (j % 2 === 0) {
          const drop = ((dp + j * .7) % 1) * 2.8;
          E(add(end, [0, 0, -drop - .8]), ID, [.34, .34, .82], 'blood');
        }
      }
      rod(up(El), add(up(El), U([-2.6, s * 1.6, 1.6])), .62, 'bone', boneMat); // elbow spur
    } else {
      chain(up(S0), up(El), 2.5 * (L.armW || 1), 2.15 * (L.armW || 1), upKey, am(upKey));
      chain(up(El), up(Wr), 2.15 * (L.armW || 1), L.cuff ? 2.5 : 1.8 * (L.armW || 1), foreKey, am(foreKey));
      E(up(Hc), AX(U), [1.95, 1.7, 2.05], skin);
      hands[s] = up(Hc); fore[s] = U(d2);
      if (L.claws) {
        const D = U(d2), side = nrm(crs(D, U([0, 0, 1])));
        for (const o of [-1, 0, 1]) { const b = add(up(Hc), add(mul(D, 1.6), mul(side, o * .9))); rod(b, add(b, add(mul(D, 2.8), mul(U([0, 0, -1]), .9))), .42, 'horn'); }
      }
    }
    if (L.nailed) {
      decals.push({ p: add(up(Hc), U([1.6, 0, 1.2])), n: null, key: 'iron', l: 3, tol: 3 });
      decals.push({ p: add(up(Hc), U([1.4, 0, -1])), n: null, key: 'blood', l: 2, tol: 3 });
    }
  }
  if (P.glow) { // ragged pixel-art flames & ash smoke (NEVER smooth spheres)
    if (L.headKind === 'archdemon') {
      const fp = P.flamePh || 0;
      for (const s of [1, -1]) {
        const h0 = add(hands[s], U([1.2, 0, 1.4]));
        E(h0, ID, [1.7, 1.7, 2.1], 'ember', () => { M.tone = .55; }, { noCast: true, noLine: true, glow: true, glowR: 48, glowI: 1.55 });
        for (let t = 0; t < 8; t++) {
          const ang = fp + t * .85 + s, h = 4.2 + 5.2 * abs(sin(ang * 1.4));
          const p0 = add(h0, [cos(ang) * 1.6, sin(ang) * 1.6, t * .55]);
          const p1 = add(p0, [cos(ang + .5) * 2.1, sin(ang + .5) * 2.1, h]);
          rod(p0, p1, .85 - .07 * t, t < 4 ? 'ember' : t < 6 ? 'blood' : 'char', null, { noCast: true, noLine: true });
        }
      }
    } else {
      E(add(hands[1], U([1.2, 0, 1.2])), ID, [P.glow, P.glow, P.glow], 'ember', () => { M.tone = .5; }, { noCast: true, noLine: true, glow: true, glowR: 42, glowI: 1.3 });
    }
  }
  if (P.slashArc) { // bloody melee smear arc in crimson & bone
    for (let i = 0; i < 8; i++) {
      const t = i / 7, th = -1.1 + t * 2.2;
      const p0 = up([8 + 6 * cos(th), 14 * sin(th), 18 - t * 12]);
      const p1 = up([9 + 7 * cos(th + .25), 15 * sin(th + .25), 16.5 - t * 12]);
      rod(p0, p1, i % 3 === 0 ? .55 : .95, i % 3 === 0 ? 'bone' : i % 2 ? 'blood' : 'crimson', null, { noCast: true, noLine: true, smear: true });
    }
  }

  // ---------------------------------------------------------------- what's in the right hand
  if (P.weapon && P.weapon.parts) {
    const w = P.weapon;
    const frame = (X, Yv) => { let Y = sub(Yv, mul(X, dot(Yv, X))); if (len(Y) < .05) Y = crs(X, [0, 0, 1]); if (len(Y) < .05) Y = [0, 1, 0]; Y = nrm(Y); return [X, Y, crs(X, Y)]; };
    const put = (G, F, ghost) => {
      for (const p of w.parts) {
        if (ghost && !p[8]) continue;
        const c = add(G, add(mul(F[0], p[0]), add(mul(F[1], p[1]), mul(F[2], p[2]))));
        if (ghost) E(c, F, [p[3] * .9, p[4] * 1.4 + .5, p[5] + .7], 'smear', null, { noCast: true, noLine: true, smear: true, zb: 4 });
        else E(c, F, [p[3], p[4], p[5]], p[6], p[7]);
      }
    };
    const G = hands[-1], X = w.d ? nrm(U(w.d)) : nrm(add(fore[-1], U([.9, 0, -.1]))), Yv = U(w.e || [0, 0, -1]);
    put(G, frame(X, Yv));
    if (w.from) { const G0 = up(w.from.h), X0 = nrm(U(w.from.d)); for (const t of [.1, .22, .34, .46, .58, .7]) put(lerp(G0, G, t), frame(nrm(lerp(X0, X, t)), Yv), true); }
  }

  // ---------------------------------------------------------------- extras
  if (L.cross) { // nailed by the hands to a beam across the shoulders, the upright dragging behind
    rod(up([-3.4, -16, 17.2]), up([-3.4, 16, 17.2]), 1.5, 'wood', crossMat);
    const top3 = up([-3.6, 0, 27]), foot = P.tumble ? up([-3.6, 0, -14]) : [pel[0] - 24, 0, 1.2];
    rod(top3, foot, 1.6, 'wood', crossMat);
  }
  if (L.wings === 'archdemon') {
    const f = P.flap ?? .25, sp = P.wingSpread ?? .38, dp = P.dripPh || 0;
    const batClip = (q0, q1) => q1 > .24 - .52 * (1 - q0 * q0) || (abs(q0) < .42 && abs(q1) < .24 && sin(q0 * 18) > .48);
    for (const s of [1, -1]) {
      const B = [-3.8, s * 2.2, 16.4];
      const Wb = [B[0] - 4.2 - 1.5 * sp, s * (5.2 + 5.0 * sp), B[2] + 5.5 + 3.0 * f];
      const El = [Wb[0] - 2.0 - 2.5 * sp, s * (7.2 + 9.5 * sp), Wb[2] + 6.5 + 8.5 * f + 3.0 * sp];
      rod(up(B), up(Wb), 1.45, 'bone', boneMat);
      rod(up(Wb), up(El), 1.12, 'bone', boneMat);
      // Prominent hooked bone thumb-claw at high apex
      const thM = [El[0] + 1.8, El[1] + s * 1.2, El[2] + 4.8];
      const thT = [thM[0] + 2.2, thM[1] + s * .4, thM[2] + 1.6];
      rod(up(El), up(thM), .72, 'bone', boneMat);
      rod(up(thM), up(thT), .34, 'blood');
      // 4 bat fingers fanning outward and DOWNWARD from the high apex El
      const specs = [
        [24 + 14 * sp, -.35 - .25 * sp, 1.02 + .22 * f, -3.5 + 4.0 * f],
        [24 + 10 * sp, -.25 - .15 * sp, .74 + .18 * f, -10.5 + 3.0 * f],
        [21 + 7 * sp,  -.18 - .08 * sp, .46 + .14 * f, -16.5 + 2.0 * f],
        [17 + 4 * sp,  -.12,            .20 + .08 * f, -20.5 + 1.0 * f],
      ];
      const tips = specs.map(([Lf, dx, dy, dz]) => {
        const d = nrm([dx, s * dy, dz / 24]);
        return add(El, mul(d, Lf));
      });
      const mids = tips.map((t, j) => add(lerp(El, t, .54), [-1.2, s * (1.2 + .8 * sp), 2.4 - j * .7]));
      const outers = tips.map(t => lerp(El, t, .84));
      for (let j = 0; j < 4; j++) {
        rod(up(El), up(mids[j]), .78, 'bone', boneMat);
        rod(up(mids[j]), up(outers[j]), .48, 'bone', boneMat);
        rod(up(outers[j]), up(tips[j]), .30, j === 0 ? 'blood' : 'bone', boneMat);
        if (j >= 1) {
          const dOff = ((dp + j * .5) % 1) * 3.2;
          E(add(up(tips[j]), [0, 0, -1.0 - dOff]), ID, [.4, .4, 1.0], 'blood');
        }
      }
      const body = [-3.8, s * 2.0, 4.8];
      for (let j = 0; j < 3; j++) {
        panel(up(El), up(mids[j]), up(mids[j + 1]), 'darkwing', { noLine: true, mat: wingMat });
        panel(up(mids[j]), up(outers[j]), up(outers[j + 1]), 'darkwing', { noLine: true, clip: batClip, mat: wingMat });
      }
      panel(up(El), up(mids[3]), up(body), 'darkwing', { noLine: true, clip: batClip, mat: wingMat });
      panel(up(mids[3]), up(outers[3]), up(body), 'darkwing', { noLine: true, clip: batClip, mat: wingMat });
    }
  } else if (L.wings) {
    const f = P.flap ?? .3;
    for (const s of [1, -1]) {
      const B = [-3.4, s * 2.8, 15.6], a = -.35 + f * 1.4;
      const dirA = nrm([-.55, s * cos(a), sin(a)]), El = add(B, mul(dirA, 7 * L.wings));
      const tips = [0, 1, 2].map(j => { const fa = a + .55 - j * .62; return add(El, mul(nrm([-.45 - .25 * j, s * cos(fa), sin(fa)]), (10 - j * 1.6) * L.wings)); });
      chain(up(B), up(El), .7, .55, skin);
      for (const t of tips) chain(up(El), up(t), .5, .25, skin);
      const body = [-3.6, s * 2.2, 6];
      panel(up(El), up(tips[0]), up(tips[1]), 'membrane', { noLine: true });
      panel(up(El), up(tips[1]), up(tips[2]), 'membrane', { noLine: true });
      panel(up(El), up(tips[2]), up(body), 'membrane', { noLine: true });
    }
  }
  if (L.tail === 'archdemon') {
    const ph = P.tailPh || 0, base = add(pel, [-3.6, 0, 1.2]);
    let prev = base;
    for (let k = 1; k <= 12; k++) {
      const t = k / 12, p = add(base, [-t * 19, sin(ph + t * 3.4) * 5.2 * t, -6 * t + 14 * t * t]);
      rod(prev, p, 1.45 - .95 * (k - .5) / 12, 'char', charMat);
      if (k % 3 === 0) rod(p, add(p, [1.2, 0, 2.2]), .35, 'bone', boneMat);
      prev = p;
    }
    const tip = add(prev, [-3.2, sin(ph + 3.4) * 1.6, 2.2]);
    rod(prev, tip, .68, 'bone', boneMat);
    rod(tip, add(tip, [-1.6, 0, 1.0]), .36, 'blood');
  } else if (L.tail) {
    const ph = P.tailPh || 0, base = add(pel, [-3.4, 0, 1]);
    let prev = base;
    for (let k = 1; k <= 12; k++) {
      const t = k / 12, p = add(base, [-t * 13 * L.tail, sin(ph + t * 3) * 3.2 * t, -5 * t + 11 * t * t]);
      chain(prev, p, 1.15 - .7 * (k - 1) / 12, 1.15 - .7 * t, skin); prev = p;
    }
    E(prev, ID, [1.5, 1.5, .5], skin, () => { M.tone = -.1; });
  }

  // ---------------------------------------------------------------- into the world
  const tb = P.tumble || 0, pv = P.pivot || [0, 0, 12];
  const T = v => add(Ry(tb, sub(v, pv)), pv), TD = v => Ry(tb, v);
  for (const p of prims) { p.c = T(p.c); p.ax = p.ax.map(TD); }
  for (const d of decals) { d.p = T(d.p); if (d.n) d.n = TD(d.n); }
  if (P.ground) {
    let mn = 1e9;
    for (const p of prims) mn = min(mn, p.c[2] - sqrt((p.r[0] * p.ax[0][2]) ** 2 + (p.r[1] * p.ax[1][2]) ** 2 + (p.r[2] * p.ax[2][2]) ** 2));
    for (const p of prims) p.c[2] -= mn;
    for (const d of decals) d.p[2] -= mn;
  }
  if (P.slide) { for (const p of prims) p.c[0] -= P.slide; for (const d of decals) d.p[0] -= P.slide; }
  if (P.rise) { for (const p of prims) p.c[2] += P.rise; for (const d of decals) d.p[2] += P.rise; }
  const S = L.scale || 1;
  for (const p of prims) { p.c = mul(Rz(facing, p.c), S); p.ax = p.ax.map(v => Rz(facing, v)); p.r = mul(p.r, S); }
  for (const d of decals) { d.p = mul(Rz(facing, d.p), S); if (d.n) d.n = Rz(facing, d.n); }
  return { prims, decals };
}
const TAU5 = PI * 2 / 5;
const crossMat = (q0, q1, q2) => { M.tone = (hash(((q0 + 2) * 9) | 0, ((q1 + 2) * 2) | 0) - .5) * .25; };

export const FSW = 144, FSH = 136, FOX = 72, FOY = 96;
export function bakeFigBox(P, L, k, W, H, ox, oy) { const { prims, decals } = buildFig(P, L, k * PI / 4); return renderSprite(prims, decals, FRAMPS, W, H, ox, oy); }
export function bakeFig(P, L, k) {
  const { prims, decals } = buildFig(P, L, k * PI / 4);
  return renderSprite(prims, decals, FRAMPS, FSW, FSH, FOX, FOY);
}
