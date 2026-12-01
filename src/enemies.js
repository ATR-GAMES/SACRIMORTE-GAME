// The ten enemies. The demon's conjuring has turned the townsfolk into killers (the possessed, the butcher, the nun,
// the choirboy, the man nailed to his cross); his own come with him (the acolyte, the flagellant, the black bishop,
// the goat, the imp). Each one: a look for fig.js, and idle / walk / atk / hurt / death in all eight facings.
// Attack frame 3 is the hit.
import { P_, mixP, gait } from './priest.js?v=1ae33f8';
import { hash } from './raster.js?v=1ae33f8';
import { bakeFig, bakeFigBox } from './fig.js?v=1ae33f8';

const { sin, cos, abs, max, min, PI } = Math, TAU = PI * 2;
const jit = (i, k, a) => (hash(i * 7 + k * 13, k * 5 + 3) - .5) * 2 * (a || 0);
const lerpA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------------------------------------------------------------- props
const CLEAVER = [
  [-1.6, 0, 0, 2.6, .9, .85, 'wood'], [1.2, .3, 0, .6, 1.3, .8, 'iron'],
  [6.0, 1.8, 0, 4.6, 3.4, .5, 'steel', null, 1], [6.0, 4.6, 0, 4.4, .8, .45, 'blood', null, 1],
];
const RITUAL = [
  [-1.6, 0, 0, 2.2, .8, .8, 'bone'], [.8, 0, 0, .55, 2.0, .7, 'gold'], [5.2, 0, 0, 4.4, 1.05, .45, 'iron', null, 1], [9.8, 0, 0, 1.2, .6, .4, 'blood', null, 1],
];
const SCOURGE = [[-1.2, 0, 0, 2.6, .75, .75, 'wood']];
for (const [y, z] of [[.9, .5], [-.9, .5], [.6, -.8], [-.6, -.8]]) SCOURGE.push(
  [4.5, y, z, 3.2, .38, .38, 'rope', null, 1], [10.2, y * 1.7, z * 1.7, 3.2, .38, .38, 'rope', null, 1], [13.6, y * 2.1, z * 2.1, .75, .75, .75, 'iron', null, 1]);
const STAFF = [
  [0, 0, 0, 24, .75, .75, 'iron'], [25.6, 0, 0, .7, 3.3, .7, 'iron', null, 1], [28.8, 0, 0, 3.2, .7, .7, 'iron', null, 1], [32.6, 0, 0, 1.2, 1.2, 1.2, 'ember', null, 1],
];

// ---------------------------------------------------------------- shared animation pieces
// st: ph pelvis height, hunch, hp head pitch, roll head tilt, jerk (possessed twitching), stride, lift, stance,
// armsFwd (held out in front while walking), limp, mod(P, anim, i) for what every pose carries (weapons, the cross).
const stance = (st, L, drop) => ({ pel: [1.5 * L, 0, (st.ph ?? 29.8) - 1.8 * L - (drop || 0)],
  footL: lerpA([1.5, .45, 2.6, 0], [6.5, .5, 2.6, 0], L), footR: lerpA([-1.8, .35, 2.6, 0], [-5.5, .35, 2.6, .45], L), drag: 2.2 * L - .5, flare: .6 + L });
// One keyframe of a blow: o = { lunge, drop, lean, twist, head, jaw, ...anything else for the pose }.
const K = (st, o) => {
  const { lunge = 0, drop = 0, lean = st.hunch, twist = 0, head, jaw, ...x } = o;
  return Object.assign(P_({ ...stance(st, lunge, drop), lean, twist, head: head || [st.hp - lean * .4, -twist * .5, st.roll || 0], jaw: jaw ?? st.jaw ?? 0 }), x);
};
// Right-hand weapon keys: h, d per frame, with a smear on frames 3 and 4.
const nrm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const armed = (parts, keys, extra = {}) => {
  const a = nrm3(keys[2].d), b = nrm3(keys[4].d), sw = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const edge = d => { const n = nrm3(d), t = sw[0] * n[0] + sw[1] * n[1] + sw[2] * n[2], v = [sw[0] - n[0] * t, sw[1] - n[1] * t, sw[2] - n[2] * t]; return Math.hypot(...v) > .25 ? v : [0, 0, -1]; };
  return keys.map((k, i) => ({ ...k.o, armIK: { [-1]: k.h, [1]: extra.left ? extra.left(k.h, k.d, i) : null },
    weapon: { parts, d: k.d, e: k.e || edge(k.d), from: i === 3 || i === 4 ? { h: keys[i - 1].h, d: keys[i - 1].d } : null } }));
};

function human(st) {
  const ph = st.ph ?? 30, mod = (P, a, i) => st.mod ? st.mod(P, a, i) || P : P;
  return {
    idle: { n: 4, fps: st.idleFps || 4, loop: true, pose: i => {
      const b = sin(i / 4 * TAU);
      return mod(P_({ pel: [0, 0, ph - .25 * (1 + b)], lean: st.hunch + .03 * b, head: [st.hp + jit(i, 1, st.jerk), jit(i, 2, st.jerk), (st.roll || 0) + jit(i, 3, st.jerk)],
        armL: st.armL || [.1, .12, .2], armR: st.armR || [.1, .12, .2], footL: [1, .5, 2.6, 0], footR: [-.8, .4, 2.6, 0], jaw: st.jaw || 0, drag: .3 * b, tailPh: i * 1.5, flap: .3 + .1 * b }), 'idle', i);
    } },
    walk: { n: 8, loop: true, stride: st.stride, stance: st.stance || .5, pose: i => {
      const p = i / 8, P = P_({ pel: [st.fwd ?? .3, 0, ph - .8 + .9 * (1 - abs(cos(TAU * p)))], lean: st.hunch + .03, twist: .08 * cos(TAU * p),
        head: [st.hp + jit(i, 4, st.jerk), jit(i, 5, st.jerk), (st.roll || 0) + jit(i, 6, st.jerk)], drag: 1.3, flare: .4, jaw: st.jaw || 0, tailPh: i * .8, flap: .3 });
      gait(P, p, st.stride, st.lift || 3.4, st.stance || .5);
      if (st.limp) { P.footR[2] = 2.6 + (P.footR[2] - 2.6) * .3; P.tilt = .1 * sin(TAU * p); }
      if (st.armsFwd) { const a = st.armsFwd; P.armL = [a[0] - .15 * cos(TAU * p), a[1], a[2]]; P.armR = [a[0] + .15 * cos(TAU * p), a[1], a[2]]; }
      else { P.armL = [.05 - .42 * cos(TAU * p), .1, .22]; P.armR = [.05 + .42 * cos(TAU * p), .1, .22]; }
      return mod(P, 'walk', i);
    } },
    hurt: { n: 3, fps: 10, pose: i => {
      const k = [1, .75, .3][i];
      return mod(P_({ pel: [-1.5 * k, 0, ph - .5 * k], lean: st.hunch * (1 - k) - .4 * k, head: [-.5 * k, .2 * k, (st.roll || 0) + .2 * k], armL: [.5 * k + .1, .8 * k, .4 * k], armR: [.4 * k + .1, .85 * k, .3 * k],
        footR: [-4 * k, .3, 2.6, 0], drag: -2 * k, jaw: .6 * k, flap: .8 * k }), 'hurt', i);
    } },
    death: { n: 8, fps: 9, pose: i => {
      const flat = { pel: [0, 0, 30], footL: [1.5, .5, 2.6, -.4], footR: [.3, .3, 2.6, -.3], pivot: [0, 0, 0], lean: -.1 };
      const F = [
        { pel: [-1.5, 0, ph - .5], lean: -.45, head: [-.55, .2, .2], armL: [.6, .85, .4], armR: [.5, .9, .3], footR: [-4, .3, 2.6, 0], jaw: .8, flap: .9 },
        { pel: [-1, 0, 24], lean: -.3, head: [-.6, .3, .3], armL: [1.2, .9, .3], armR: [1.0, 1.0, .3], footL: [3, .4, 2.6, -.2], footR: [1, .4, 2.6, -.2], jaw: 1, flap: .7 },
        { ...flat, tumble: -.4, ground: true, head: [-.4, .3, .2], armL: [1.3, .9, .3], armR: [1.2, 1.0, .3], slide: -6, jaw: 1, flap: .6 },
        { ...flat, tumble: -.85, ground: true, head: [-.3, .3, .2], armL: [1.6, .9, .3], armR: [1.4, 1.0, .3], slide: -13, jaw: 1, flap: .4 },
        { ...flat, tumble: -1.3, ground: true, head: [-.2, .4, .3], armL: [2.1, .8, .3], armR: [1.8, 1.0, .3], slide: -20, jaw: .9, flap: .2 },
        { ...flat, tumble: -1.58, ground: true, head: [-.1, .7, .4], armL: [2.6, .7, .3], armR: [2.0, 1.1, .3], slide: -24, jaw: .8, flap: .05 },
        { ...flat, tumble: -1.52, ground: true, head: [0, .9, .5], armL: [2.7, .7, .25], armR: [2.1, 1.2, .25], slide: -24, jaw: .9, flap: 0 },
        { ...flat, tumble: -1.56, ground: true, head: [0, 1.0, .5], armL: [2.75, .7, .2], armR: [2.1, 1.25, .2], slide: -24, jaw: 1, flap: 0 },
      ][i];
      return mod(P_(F), 'death', i);
    } },
  };
}

// ---------------------------------------------------------------- the ten
export const ENEMIES = {};

// 1. El poseído: a neighbour, any neighbour. Black eyes weeping blood, head lolling, jerking like something else is
// working his strings.
{
  const st = { ph: 29.6, hunch: .3, hp: .25, roll: .38, jerk: .2, stride: 8, lift: 3, armsFwd: [.55, .18, .5], jaw: .35 };
  const A = human(st);
  A.atk = { n: 6, fps: 11, pose: i => K(st, [
    { lean: .3, armL: [1.4, .4, 1.6], armR: [1.4, .4, 1.6], jaw: .6 },
    { lean: -.12, armL: [2.6, .45, .9], armR: [2.55, .5, .9], head: [-.35, .1, .5], jaw: 1 },
    { lean: -.18, armL: [2.75, .5, .8], armR: [2.7, .55, .8], head: [-.4, .1, .55], jaw: 1 },
    { lunge: 1, lean: .75, armL: [1.6, .15, .3], armR: [1.55, .2, .3], head: [.1, 0, .2], jaw: 1 },
    { lunge: 1, drop: 1.5, lean: .85, armL: [.7, .25, .2], armR: [.75, .25, .2], head: [.4, 0, .1], jaw: .3 },
    { lunge: .3, lean: .45, armL: [.8, .2, .6], armR: [.8, .2, .6], jaw: .5 },
  ][i]) };
  A.atk2 = { n: 6, fps: 12, pose: i => K(st, [ // wild swipes, right then left
    { lean: .3, twist: -.4, armR: [1.2, .9, .6], armL: [.4, .2, .5], jaw: .6 },
    { lean: .25, twist: -.55, armR: [1.6, 1.2, .5], armL: [.4, .2, .5], jaw: 1 },
    { lunge: .6, lean: .5, twist: .4, armR: [1.5, -.4, .3], armL: [1.4, 1.0, .5], jaw: 1 },
    { lunge: .8, lean: .55, twist: -.3, armL: [1.5, -.3, .3], armR: [.8, -.3, .4], jaw: 1 },
    { lunge: .8, lean: .55, twist: -.5, armL: [1.3, -.7, .3], armR: [.6, .3, .4], jaw: .6 },
    { lunge: .3, lean: .4, armL: [.6, .2, .5], armR: [.6, .2, .5], jaw: .4 },
  ][i]) };
  A.atk3 = { n: 6, fps: 10, pose: i => K(st, [ // grabs you and bites
    { lean: .3, armL: [1.3, .5, .4], armR: [1.3, .5, .4], jaw: .5 },
    { lunge: .5, lean: .45, armL: [1.6, .25, .15], armR: [1.6, .25, .15], jaw: .8 },
    { lunge: .7, lean: .2, armL: [1.4, .05, .9], armR: [1.4, .05, .9], head: [-.5, 0, .1], jaw: 1 },
    { lunge: 1, lean: .8, armL: [1.3, .05, 1.1], armR: [1.3, .05, 1.1], head: [.6, 0, 0], jaw: 1 },
    { lunge: 1, lean: .7, armL: [1.1, .1, .9], armR: [1.1, .1, .9], head: [.4, 0, .2], jaw: .4 },
    { lunge: .3, lean: .4, armL: [.6, .2, .5], armR: [.6, .2, .5] },
  ][i]) };
  ENEMIES.poseido = { name: 'Poseído', speed: 34, hp: 3, range: 14, combos: [['atk2', 'atk'], ['atk', 'atk3'], ['atk2'], ['atk2', 'atk', 'atk3']],
    look: { skin: 'flesh', top: 'linen', stains: .25, pants: 'trousers', feet: 'boot', hair: 'wild', hairKey: 'darkhair', eyes: 'void', tears: 1, mouthBlood: 1, stubble: 1, veins: 1 }, anims: A };
}

// 2. El carnicero: huge, slow, the apron black with it, the cleaver he never put down.
{
  const st = { ph: 29.8, hunch: .14, hp: .12, roll: .1, jerk: .05, stride: 6.5, lift: 2.6, armR: [.15, .14, .5],
    mod: (P, a) => { if (!P.weapon) P.weapon = { parts: CLEAVER, e: [1, 0, 0] }; } };
  const A = human(st);
  const keys = armed(CLEAVER, [
    { h: [4, -8, 3], d: [.6, -.1, -.8], o: { lean: .15, armL: [.6, .3, .8] } },
    { h: [1, -6, 24], d: [-.5, 0, .85], o: { lean: -.1, twist: -.25, armL: [1.2, .3, .6] } },
    { h: [0, -6, 25], d: [-.75, 0, .6], o: { lean: -.15, twist: -.3, armL: [1.5, .2, .3] } },
    { h: [12, -3, 16], d: [1, 0, .05], o: { lunge: 1, lean: .4, armL: [.9, .3, .5] } },
    { h: [12, -3, 4], d: [.4, 0, -1], o: { lunge: 1, drop: 3, lean: .6, armL: [.6, .3, .6] } },
    { h: [6, -6, 4], d: [.6, 0, -.8], o: { lunge: .3, lean: .3, armL: [.4, .2, .5] } },
  ].map(k => ({ ...k, e: [1, 0, 0] })));
  A.atk = { n: 6, fps: 9, pose: i => K(st, keys[i]) };
  const keys2 = armed(CLEAVER, [ // across, from his right
    { h: [3, -8, 4], d: [.6, -.1, -.8], o: { lean: .15, armL: [.6, .3, .8] } },
    { h: [1, -13, 13], d: [-.6, -.7, .1], o: { twist: -.6, armL: [.8, .5, .6] } },
    { h: [0, -13.5, 14], d: [-.75, -.6, .2], o: { twist: -.72, armL: [.9, .5, .5] } },
    { h: [14, -2, 14], d: [.8, .55, 0], o: { lunge: .8, twist: .1, lean: .25, armL: [.5, .4, .6] } },
    { h: [8, 9, 13], d: [-.1, 1, -.1], o: { lunge: .8, twist: .62, lean: .2, armL: [.4, .4, .6] } },
    { h: [5, 0, 8], d: [.5, .3, -.8], o: { twist: .2, armL: [.5, .3, .7] } },
  ]);
  A.atk2 = { n: 6, fps: 9, pose: i => K(st, keys2[i]) };
  const keys3 = armed(CLEAVER, [ // the left fist, all his weight behind it
    { h: [3, -8, 4], d: [.6, -.1, -.8], o: { lean: .15, armL: [.4, .3, .9] } },
    { h: [1, -8, 6], d: [.5, -.2, -.8], o: { lean: -.05, twist: .35, armL: [.2, .4, 1.8] } },
    { h: [1, -8, 6], d: [.5, -.2, -.8], o: { lean: -.08, twist: .45, armL: [.1, .45, 2.0] } },
    { h: [3, -8, 5], d: [.6, -.1, -.8], o: { lunge: 1, lean: .45, twist: -.35, armL: [1.55, -.05, .05] } },
    { h: [3, -8, 5], d: [.6, -.1, -.8], o: { lunge: 1, lean: .45, twist: -.4, armL: [1.5, 0, .1] } },
    { h: [3, -8, 4], d: [.6, -.1, -.8], o: { lunge: .3, lean: .2, armL: [.6, .3, .8] } },
  ].map(k => ({ ...k, e: [1, 0, 0] })));
  A.atk3 = { n: 6, fps: 10, pose: i => { const P = K(st, keys3[i]); P.weapon.from = null; return P; } };
  ENEMIES.carnicero = { name: 'Carnicero', speed: 26, hp: 6, range: 18, combos: [['atk2', 'atk'], ['atk3', 'atk'], ['atk'], ['atk2', 'atk3']],
    look: { scale: 1.12, bw: 1.25, belly: 1.6, skin: 'skin', top: 'linen', stains: .2, sleeve: 'linen', forearm: 'skin', pants: 'trousers', feet: 'boot', hair: 'bald',
      stubble: 1, eyes: 'void', mouthBlood: 1, apron: 1, legW: 1.15, armW: 1.2 }, anims: A };
}

// 3. La monja reptante: on all fours under the habit, face turned up at you, quicker than she should be.
{
  const crawl = (p, b = 0) => {
    const hand = ph => [10 + 3.2 * cos(TAU * ph), 0, 1.8 + max(0, sin(TAU * ph)) * 2.6];
    const hl = hand(p), hr = hand(p + .5);
    return P_({ pel: [0, 0, 14.6 + .4 * sin(2 * TAU * p) + b], lean: 1.3, head: [-1.2, .25 * sin(TAU * p), .5], jaw: .45,
      footL: [-12 + 1.4 * cos(TAU * (p + .5)), .9, 2.2, 1.35], footR: [-12 + 1.4 * cos(TAU * p), .9, 2.2, 1.35],
      armIK: { 1: [hl[0], 5.5, hl[2]], [-1]: [hr[0], -5.5, hr[2]] }, armIKbody: true, flare: 1.2, flareFwd: .5 });
  };
  const A = {
    idle: { n: 4, fps: 4, loop: true, pose: i => { const P = crawl(0, .3 * sin(i / 4 * TAU)); P.head = [-1.15 + jit(i, 1, .15), jit(i, 2, .3), .5 + jit(i, 3, .3)]; return P; } },
    walk: { n: 8, loop: true, stride: 3.2, stance: .5, pose: i => crawl(i / 8) },
    atk: { n: 6, fps: 10, pose: i => [
      crawl(0),
      P_({ pel: [-1, 0, 17], lean: .25, head: [-.25, .3, .45], jaw: 1, footL: [-12, .9, 2.2, 1.35], footR: [-12, .9, 2.2, 1.35], armL: [2.5, .5, .8], armR: [2.45, .55, .8], flare: 1.2 }),
      P_({ pel: [-1.5, 0, 17.5], lean: .1, head: [-.35, .3, .5], jaw: 1, footL: [-12, .9, 2.2, 1.35], footR: [-12, .9, 2.2, 1.35], armL: [2.8, .55, .7], armR: [2.75, .6, .7], flare: 1.2 }),
      P_({ pel: [5, 0, 15], lean: 1.2, head: [-1.0, 0, .2], jaw: 1, footL: [-9, .9, 2.2, 1.2], footR: [-9, .9, 2.2, 1.2], armIK: { 1: [25, 4, 6], [-1]: [25, -4, 6] }, armIKbody: true, flare: 1.5 }),
      P_({ pel: [6, 0, 14], lean: 1.35, head: [-.9, 0, .1], jaw: .5, footL: [-8, .9, 2.2, 1.2], footR: [-8, .9, 2.2, 1.2], armIK: { 1: [23, 4, 2], [-1]: [23, -4, 2] }, armIKbody: true, flare: 1.5 }),
      crawl(.25),
    ][i] },
    hurt: { n: 3, fps: 10, pose: i => { const P = crawl(0); const k = [1, .7, .3][i]; P.lean = 1.3 - .6 * k; P.pel[2] += 2 * k; P.head = [-1.2 + .5 * k, .4 * k, .5 + .3 * k]; P.jaw = 1; return P; } },
    death: { n: 8, fps: 9, pose: i => {
      const k = min(1, i / 4), P = crawl(0);
      P.lean = 1.3 + .25 * k; P.pel = [0, 0, 14.6 - 7 * k]; P.head = [-1.2 + 1.3 * k, .9 * k, .5 + .3 * k]; P.jaw = 1;
      P.armIK = { 1: [10 + 4 * k, 8 + 5 * k, 1.5], [-1]: [12 + 2 * k, -7 - 6 * k, 1.5] };
      if (i === 0) { P.lean = .8; P.pel[2] = 17; P.head = [-.4, .3, .8]; }
      if (i >= 2) P.ground = true;
      return P;
    } },
  };
  A.atk2 = { n: 6, fps: 11, pose: i => { // a claw thrown sideways from all fours
    const P = crawl(i === 5 ? .25 : 0);
    if (i >= 1 && i <= 4) { P.jaw = 1; P.head = [-1.1, .2, .3]; }
    if (i === 1) { P.lean = 1.0; P.pel[2] += 1.5; P.armIK[-1] = [12, -13, 10]; }
    if (i === 2) { P.lean = .95; P.pel[2] += 2; P.armIK[-1] = [10, -15, 14]; }
    if (i === 3) { P.lean = 1.2; P.pel[0] = 3; P.armIK[-1] = [21, 4, 5]; }
    if (i === 4) { P.lean = 1.2; P.pel[0] = 3; P.armIK[-1] = [16, 10, 3]; }
    return P;
  } };
  A.atk3 = { n: 6, fps: 9, pose: i => { // rears up screaming, then throws herself on you
    const kn = { footL: [-12, .9, 2.2, 1.35], footR: [-12, .9, 2.2, 1.35], flare: 1.2 };
    return [crawl(0),
      P_({ pel: [-1, 0, 17], lean: .1, head: [-.5, 0, .6], jaw: 1, armL: [1.2, 1.3, .4], armR: [1.2, 1.3, .4], ...kn }),
      P_({ pel: [-1.5, 0, 17.5], lean: 0, head: [-.75, 0, .7], jaw: 1, armL: [1.5, 1.5, .3], armR: [1.5, 1.5, .3], ...kn }),
      P_({ pel: [6, 0, 15], lean: 1.1, head: [-.6, 0, .1], jaw: 1, armL: [1.6, .6, .2], armR: [1.6, .6, .2], ...kn, footL: [-9, .9, 2.2, 1.2], footR: [-9, .9, 2.2, 1.2] }),
      P_({ pel: [7, 0, 14], lean: 1.2, head: [-.5, 0, .1], jaw: .5, armL: [1.4, .1, .6], armR: [1.4, .1, .6], ...kn, footL: [-8, .9, 2.2, 1.2], footR: [-8, .9, 2.2, 1.2] }),
      crawl(.25)][i];
  } };
  ENEMIES.monja = { name: 'Monja reptante', speed: 42, hp: 3, range: 20, combos: [['atk2', 'atk2'], ['atk3'], ['atk2', 'atk'], ['atk']],
    look: { skin: 'flesh', top: 'habit', robe: { key: 'habit', len: .9, torn: 1, mud: 1 }, sleeve: 'habit', cuff: 1, gear: 'veil', gearKey: 'habit',
      eyes: 'ember', tears: 1, mouthBlood: 1, feet: 'bare', invcross: 'silver' }, anims: A };
}

// 4. El acólito: the demon's congregation, hooded in crimson, a pentagram on the breast, a sacrificial knife in both
// hands held low before him as if in procession.
{
  const carry = { h: [7.5, -1, 3], d: [.15, 0, -1] };
  const left = (h) => [h[0] - .5, h[1] + 2.2, h[2] + .6];
  const st = { ph: 30, hunch: .08, hp: .2, roll: 0, jerk: .04, stride: 6, lift: 3,
    mod: (P, a) => { if (!P.weapon) { P.weapon = { parts: RITUAL, d: carry.d, e: [1, 0, 0] }; if (a === 'idle' || a === 'walk') P.armIK = { [-1]: carry.h, 1: left(carry.h) }; } } };
  const A = human(st);
  const keys = armed(RITUAL, [
    { ...carry, o: { lean: .08 } },
    { h: [3, -1, 23], d: [.6, 0, -.3], o: { lean: -.12, head: [-.1, 0, 0] } },
    { h: [2, -1, 24.5], d: [.65, 0, -.25], o: { lean: -.2, head: [-.15, 0, 0] } },
    { h: [12, -1, 14], d: [.5, 0, -.9], o: { lunge: .9, lean: .45 } },
    { h: [13, -1, 5], d: [.3, 0, -1], o: { lunge: 1, drop: 3, lean: .62 } },
    { h: [8, -1, 4], d: [.2, 0, -1], o: { lunge: .4, lean: .25 } },
  ].map(k => ({ ...k, e: [1, 0, 0] })), { left: (h) => left(h) });
  A.atk = { n: 6, fps: 10, pose: i => K(st, keys[i]) };
  const keys2 = armed(RITUAL, [ // one-handed, a slash across the throat
    { ...carry, o: {} },
    { h: [1, -11, 12], d: [-.5, -.8, 0], o: { twist: -.55, armL: [.5, .3, .8] } },
    { h: [0, -11.5, 12.5], d: [-.6, -.75, .1], o: { twist: -.65, armL: [.5, .3, .8] } },
    { h: [13, -1, 12], d: [.85, .5, 0], o: { lunge: .8, twist: .1, lean: .25, armL: [.5, .3, .8] } },
    { h: [7, 9, 11], d: [0, 1, 0], o: { lunge: .8, twist: .6, lean: .2, armL: [.5, .3, .8] } },
    { ...carry, o: { twist: .1 } },
  ], { left: (h, d, i) => i === 0 || i === 5 ? left(h) : null });
  A.atk2 = { n: 6, fps: 11, pose: i => K(st, keys2[i]) };
  const keys3 = armed(RITUAL, [ // two quick thrusts, both hands on the hilt
    { ...carry, o: {} },
    { h: [13, -2, 12], d: [1, 0, 0], o: { lunge: .5, lean: .3 } },
    { h: [3, -3, 11], d: [.95, 0, .1], o: { lunge: .4, lean: .05 } },
    { h: [15, -2, 12], d: [1, 0, -.05], o: { lunge: 1, lean: .45 } },
    { h: [15, -2, 12], d: [1, 0, -.05], o: { lunge: 1, lean: .45 } },
    { ...carry, o: {} },
  ].map(k => ({ ...k, e: [0, 0, -1] })), { left: (h) => left(h) });
  A.atk3 = { n: 6, fps: 12, pose: i => K(st, keys3[i]) };
  ENEMIES.acolito = { name: 'Acólito', speed: 30, hp: 3, range: 16, combos: [['atk3'], ['atk2', 'atk'], ['atk3', 'atk2'], ['atk']],
    look: { skin: 'skin', top: 'crimson', robe: { key: 'crimson', len: .9, mud: 1 }, sleeve: 'crimson', cuff: 1, gear: 'hood', gearKey: 'crimson', eyes: 'ember',
      belt: 'rope', pentagram: 'gold', feet: 'bare' }, anims: A };
}

// 5. El flagelante: capirote, bare back torn open by his own scourge. Standing still he whips himself.
{
  const st = { ph: 30, hunch: .12, hp: .08, roll: .05, jerk: .04, stride: 5.5, lift: 2.4, armR: [.2, .2, .3],
    mod: (P) => { if (!P.weapon) P.weapon = { parts: SCOURGE, e: [0, 0, 1] }; } };
  const A = human(st);
  A.idle = { n: 6, fps: 7, loop: true, pose: i => {
    const R = [[.2, .2, .3], [1.6, -.1, 1.0], [2.6, -.35, 1.3], [2.9, -.55, 1.9], [2.4, -.4, 1.6], [1.0, 0, .8]][i];
    return P_({ pel: [0, 0, 29.7], lean: .18 + (i === 3 ? .1 : 0), head: [.12 + (i === 3 ? .12 : 0), 0, .05], armR: R, armL: [.5, .2, 1.4], footL: [1, .5, 2.6, 0], footR: [-.8, .4, 2.6, 0],
      weapon: { parts: SCOURGE, e: [0, 0, 1] } });
  } };
  const keys = armed(SCOURGE, [
    { h: [3, -7, 2], d: [.3, -.2, -1], o: { lean: .2 } },
    { h: [-2, -7, 22], d: [-.6, -.2, .7], o: { lean: -.12, twist: -.2 } },
    { h: [-3, -7, 23], d: [-.8, -.1, .5], o: { lean: -.18, twist: -.25 } },
    { h: [12, -3, 16], d: [1, 0, -.1], o: { lunge: 1, lean: .35 } },
    { h: [12, -3, 8], d: [.6, 0, -.8], o: { lunge: 1, drop: 1.5, lean: .5 } },
    { h: [5, -6, 4], d: [.3, -.2, -1], o: { lunge: .3, lean: .3 } },
  ].map(k => ({ ...k, e: [0, 0, 1] })));
  A.atk = { n: 6, fps: 11, pose: i => K(st, keys[i]) };
  const keys2 = armed(SCOURGE, [ // a flat lash across
    { h: [3, -7, 2], d: [.3, -.2, -1], o: { lean: .2 } },
    { h: [0, -12, 13], d: [-.5, -.85, .1], o: { twist: -.6 } },
    { h: [-1, -12.5, 13], d: [-.6, -.8, .15], o: { twist: -.7 } },
    { h: [13, -1, 13], d: [.85, .5, 0], o: { lunge: .8, twist: .15, lean: .25 } },
    { h: [6, 9, 12], d: [-.1, 1, -.1], o: { lunge: .8, twist: .6, lean: .2 } },
    { h: [4, -3, 4], d: [.3, 0, -1], o: { twist: .15 } },
  ].map(k => ({ ...k, e: [0, 0, 1] })));
  A.atk2 = { n: 6, fps: 11, pose: i => K(st, keys2[i]) };
  const keys3 = armed(SCOURGE, [ // from the ground up
    { h: [3, -7, 2], d: [.3, -.2, -1], o: { lean: .2 } },
    { h: [-2, -8, 0], d: [-.4, -.2, -1], o: { lean: .3, drop: 2 } },
    { h: [-3, -8, -1], d: [-.5, -.1, -1], o: { lean: .35, drop: 2.5 } },
    { h: [12, -3, 12], d: [.9, 0, .4], o: { lunge: .8, lean: .1 } },
    { h: [6, -5, 22], d: [.2, -.1, 1], o: { lunge: .8, lean: -.15 } },
    { h: [4, -6, 6], d: [.3, -.2, -.8], o: {} },
  ].map(k => ({ ...k, e: [0, 0, 1] })));
  A.atk3 = { n: 6, fps: 11, pose: i => K(st, keys3[i]) };
  ENEMIES.flagelante = { name: 'Flagelante', speed: 28, hp: 4, range: 22, combos: [['atk2', 'atk3'], ['atk'], ['atk2', 'atk'], ['atk3', 'atk2']],
    look: { skin: 'skin', top: 'skin', wounds: 1, sleeve: 'skin', robe: { key: 'cassock', len: .9, torn: 1, blood: .12 }, gear: 'capirote', gearKey: 'hat', feet: 'bare', belt: 'rope' }, anims: A };
}

// 6. El niño del coro: red cassock, white surplice, eyes gone. Stands too still, head on one side. Then leaps.
{
  const st = { ph: 30, hunch: .02, hp: .15, roll: .45, jerk: .14, stride: 7, lift: 3.4, armL: [.02, .06, .05], armR: [.02, .06, .05] };
  const A = human(st);
  A.atk = { n: 6, fps: 11, pose: i => [
    P_({ pel: [-.5, 0, 21.5], lean: .45, head: [-.2, 0, .4], armL: [-.6, .25, .3], armR: [-.6, .25, .3], footL: [2.5, .5, 2.6, 0], footR: [-.5, .5, 2.6, 0], flare: 1 }),
    P_({ pel: [0, 0, 30], rise: 9, lean: .5, head: [-.3, 0, .2], armL: [1.5, .3, .4], armR: [1.5, .3, .4], footL: [3, .4, 10, .4], footR: [0, .4, 8, .5], jaw: 1, lift: 3 }),
    P_({ pel: [0, 0, 30], rise: 14, lean: .7, head: [-.4, 0, .1], armL: [1.65, .2, .2], armR: [1.65, .2, .2], footL: [2, .4, 9, .4], footR: [-1, .4, 7, .5], jaw: 1, lift: 4 }),
    P_({ pel: [1, 0, 30], rise: 7, lean: .95, head: [-.6, 0, 0], armL: [1.75, .1, .15], armR: [1.75, .1, .15], footL: [0, .4, 6, .5], footR: [-3, .4, 5, .5], jaw: 1, lift: 3 }),
    P_({ pel: [-.5, 0, 21], lean: .6, head: [-.4, 0, .2], armL: [.9, .4, .3], armR: [.9, .4, .3], footL: [3, .6, 2.6, 0], footR: [-1.5, .6, 2.6, .2], jaw: .6, flare: 1.4 }),
    P_({ pel: [0, 0, 28], lean: .15, head: [.1, 0, .4], armL: [.1, .1, .1], armR: [.1, .1, .1] }),
  ][i] };
  A.atk2 = { n: 6, fps: 13, pose: i => [ // a flurry of scratches
    P_({ pel: [0, 0, 29], lean: .3, head: [0, 0, .4], armL: [1.4, .4, 1.4], armR: [.9, .4, .7], jaw: .6 }),
    P_({ pel: [1, 0, 28.5], lean: .45, head: [0, 0, .3], armL: [1.5, .2, .4], armR: [1.8, .4, 1.5], jaw: 1, footL: [3, .5, 2.6, 0] }),
    P_({ pel: [1.5, 0, 28.5], lean: .5, head: [0, 0, .3], armL: [1.9, .4, 1.5], armR: [1.5, .2, .4], jaw: 1, footL: [3, .5, 2.6, 0] }),
    P_({ pel: [2, 0, 28], lean: .6, head: [0, 0, .2], armL: [1.5, .15, .3], armR: [1.95, .4, 1.4], jaw: 1, footL: [4, .5, 2.6, 0], footR: [-2, .4, 2.6, .3] }),
    P_({ pel: [1.5, 0, 28.5], lean: .55, head: [0, 0, .3], armL: [1.0, .3, .6], armR: [1.2, .3, .5], jaw: .5, footL: [3, .5, 2.6, 0] }),
    P_({ pel: [0, 0, 29.5], lean: .15, head: [.1, 0, .4], armL: [.1, .1, .1], armR: [.1, .1, .1] }),
  ][i] };
  A.atk3 = { n: 6, fps: 10, pose: i => [ // low, then the teeth
    P_({ pel: [0, 0, 22], lean: .5, head: [-.3, 0, .3], armL: [.3, .3, .4], armR: [.3, .3, .4], footL: [2.5, .6, 2.6, 0], footR: [-1, .6, 2.6, .2], flare: 1 }),
    P_({ pel: [-.5, 0, 20], lean: .62, head: [-.5, 0, .2], armL: [-.3, .3, .4], armR: [-.3, .3, .4], footL: [2.5, .6, 2.6, 0], footR: [-1, .6, 2.6, .3], jaw: .6, flare: 1.2 }),
    P_({ pel: [-.5, 0, 20], lean: .65, head: [-.6, 0, .2], armL: [-.4, .3, .4], armR: [-.4, .3, .4], footL: [2.5, .6, 2.6, 0], footR: [-1, .6, 2.6, .3], jaw: 1, flare: 1.2 }),
    P_({ pel: [5, 0, 22], lean: 1.0, head: [-.8, 0, 0], armL: [-.4, .35, .3], armR: [-.4, .35, .3], footL: [6, .6, 2.6, 0], footR: [-4, .6, 2.6, .5], jaw: 1, flare: 1.5 }),
    P_({ pel: [5, 0, 22], lean: .9, head: [-.6, 0, .1], armL: [.2, .3, .3], armR: [.2, .3, .3], footL: [6, .6, 2.6, 0], footR: [-4, .6, 2.6, .5], jaw: .2, flare: 1.5 }),
    P_({ pel: [0, 0, 28], lean: .15, head: [.1, 0, .4], armL: [.1, .1, .1], armR: [.1, .1, .1] }),
  ][i] };
  ENEMIES.nino = { name: 'Niño del coro', speed: 38, hp: 2, range: 14, leap: 1, combos: [['atk2', 'atk3'], ['atk2'], ['atk3', 'atk2']],
    look: { scale: .66, headS: 1.32, skin: 'flesh', top: 'surplice', robe: { key: 'redcass', len: .9 }, over: { key: 'surplice', len: .5 }, sleeve: 'surplice', cuff: 1,
      hair: 'bowl', hairKey: 'brownhair', eyes: 'void', tears: 1, mouthBlood: 1, feet: 'boot' }, anims: A };
}

// 7. El obispo negro: the demon's own prelate. Mitre with the cross turned over, a staff crowned the same way, and in
// the other hand hellfire he throws from afar.
{
  const staff = (dz = 1) => ({ parts: STAFF, d: [.08, 0, dz], e: [0, 1, 0] });
  const st = { ph: 30, hunch: -.02, hp: .05, roll: 0, jerk: .02, stride: 5.5, lift: 2.6, armR: [.25, .2, 1.05], armL: [.55, .2, 1.4],
    mod: (P, a) => { if (!P.weapon) P.weapon = staff(); if (a === 'walk') { P.armR = [.25, .2, 1.05]; P.armL = [.55, .2, 1.4]; } } };
  const A = human(st);
  A.atk = { n: 6, fps: 8, pose: i => K(st, [
    { armR: [.25, .2, 1.05], armL: [.55, .2, 1.4], weapon: staff() },
    { lean: -.15, armR: [2.1, .25, .4], armL: [-.4, .35, .5], weapon: staff(), glow: .9, head: [-.2, 0, 0] },
    { lean: -.05, armR: [2.2, .25, .35], armL: [1.2, .3, .6], weapon: staff(), glow: 1.6, head: [-.1, 0, 0] },
    { lunge: .5, lean: .2, armR: [1.9, .25, .4], armL: [1.6, .05, .05], weapon: staff(), glow: 2.6 },
    { lunge: .5, lean: .22, armR: [1.7, .25, .5], armL: [1.55, .05, .1], weapon: staff(), glow: 1.2 },
    { lean: .05, armR: [.4, .2, 1.0], armL: [.8, .2, 1.2], weapon: staff() },
  ][i]) };
  const swing = (d) => ({ parts: STAFF, d, e: [0, 1, 0] });
  A.atk2 = { n: 6, fps: 10, pose: i => K(st, [ // the staff, swung like a club when you get too close
    { armR: [.25, .2, 1.05], armL: [.55, .2, 1.4], weapon: staff() },
    { twist: -.6, armR: [1.2, 1.0, .5], armL: [.6, .3, 1.2], weapon: swing([-.3, -.9, .3]) },
    { twist: -.72, armR: [1.3, 1.1, .4], armL: [.6, .3, 1.2], weapon: swing([-.4, -.85, .35]) },
    { lunge: .7, twist: .3, lean: .2, armR: [1.5, .2, .2], armL: [.5, .3, 1.0], weapon: swing([.9, .4, .15]) },
    { lunge: .7, twist: .6, lean: .2, armR: [1.4, -.4, .3], armL: [.5, .3, 1.0], weapon: swing([.3, .95, .1]) },
    { armR: [.4, .2, 1.0], armL: [.8, .2, 1.2], weapon: staff() },
  ][i]) };
  A.atk3 = { n: 6, fps: 7, pose: i => K(st, [ // both arms up: a spray of three
    { armR: [.25, .2, 1.05], armL: [.55, .2, 1.4], weapon: staff() },
    { lean: -.2, armR: [2.3, .3, .3], armL: [2.6, .5, .2], weapon: staff(), glow: 1.2, head: [-.3, 0, 0] },
    { lean: -.25, armR: [2.4, .3, .25], armL: [2.75, .5, .15], weapon: staff(), glow: 2.2, head: [-.35, 0, 0] },
    { lunge: .5, lean: .15, armR: [2.0, .3, .3], armL: [1.6, .6, .1], weapon: staff(), glow: 3 },
    { lunge: .5, lean: .18, armR: [1.8, .3, .4], armL: [1.5, .5, .1], weapon: staff(), glow: 1 },
    { lean: .05, armR: [.4, .2, 1.0], armL: [.8, .2, 1.2], weapon: staff() },
  ][i]) };
  ENEMIES.obispo = { name: 'Obispo negro', speed: 22, hp: 5, range: 16, ranged: true, combos: [['atk2'], ['atk2', 'atk2']],
    look: { scale: 1.1, skin: 'flesh', top: 'cassock', robe: { key: 'cassock', len: .9 }, mantle: 'redcass', chasuble: 'redcass', sleeve: 'cassock', cuff: 1,
      gear: 'mitre', gearKey: 'cassock', eyes: 'ember', hair: 'long', hairKey: 'hair', feet: 'boot' }, anims: A };
}

// 8. El cabrío: goat-headed, ram-horned, hooved, the pentagram burned into his chest still glowing.
{
  const st = { ph: 29.2, hunch: .34, hp: -.1, roll: 0, jerk: .03, stride: 9, lift: 4, armsFwd: [.35, .32, .5], armL: [.3, .3, .5], armR: [.3, .3, .5] };
  const A = human(st);
  A.atk = { n: 6, fps: 9, pose: i => K(st, [
    { lean: .34, armL: [.3, .3, .5], armR: [.3, .3, .5] },
    { drop: 3, lean: .62, head: [.95, 0, 0], armL: [-.4, .45, .4], armR: [-.4, .45, .4] },
    { drop: 3.5, lean: .72, head: [1.05, 0, 0], armL: [-.55, .5, .4], armR: [-.55, .5, .4] },
    { lunge: 1, drop: 2, lean: .82, head: [1.05, 0, 0], armL: [-.2, .5, .5], armR: [-.2, .5, .5] },
    { lunge: 1, lean: .3, twist: .45, head: [.2, -.2, 0], armL: [1.6, .5, .3], armR: [2.3, .4, .3] },
    { lunge: .3, lean: .35, armL: [.5, .3, .5], armR: [.8, .3, .6] },
  ][i]) };
  A.atk2 = { n: 6, fps: 10, pose: i => K(st, [ // both claws, one after the other
    { lean: .34, armL: [.3, .3, .5], armR: [.3, .3, .5] },
    { lean: .3, twist: -.5, armR: [2.0, .8, .6], armL: [.4, .4, .5] },
    { lunge: .6, lean: .5, twist: .4, armR: [1.5, -.3, .3], armL: [1.8, .8, .5] },
    { lunge: .9, lean: .55, twist: -.4, armL: [1.5, -.3, .3], armR: [.8, .3, .4] },
    { lunge: .9, lean: .5, twist: -.5, armL: [1.2, -.6, .3], armR: [.6, .3, .4] },
    { lunge: .3, lean: .35, armL: [.4, .3, .5], armR: [.4, .3, .5] },
  ][i]) };
  A.atk3 = { n: 6, fps: 8, pose: i => K(st, [ // both fists brought down on the ground: it shakes
    { lean: .3, armL: [.3, .3, .5], armR: [.3, .3, .5] },
    { lean: -.2, head: [-.3, 0, 0], armL: [2.9, .3, .6], armR: [2.9, .3, .6], jaw: 1 },
    { lean: -.25, head: [-.35, 0, 0], armL: [3.0, .25, .5], armR: [3.0, .25, .5], jaw: 1 },
    { lunge: .8, drop: 4, lean: .9, head: [.5, 0, 0], armL: [1.3, .15, .1], armR: [1.3, .15, .1], jaw: .5 },
    { lunge: .8, drop: 5, lean: 1.0, head: [.6, 0, 0], armL: [.9, .2, .1], armR: [.9, .2, .1] },
    { lunge: .3, lean: .4, armL: [.4, .3, .5], armR: [.4, .3, .5] },
  ][i]) };
  ENEMIES.cabrio = { name: 'Cabrío', speed: 30, hp: 8, range: 22, combos: [['atk2', 'atk3'], ['atk'], ['atk2', 'atk'], ['atk3']], aoe: ['atk3'],
    look: { scale: 1.3, headKind: 'goat', skin: 'hide', top: 'hide', pants: 'hide', sleeve: 'hide', feet: 'hoof', claws: 1, bw: 1.15, legW: 1.2, armW: 1.25, pentagram: 'ember', tail: .5 }, anims: A };
}

// 9. El crucificado: a man nailed through the hands to a cross he drags behind him. He swings it.
{
  const nail = s => [-2.4, s * 13.0, 16.9];
  const st = { ph: 29.4, hunch: .3, hp: .7, roll: .35, jerk: .08, stride: 4.5, lift: 1.6, limp: 1,
    mod: (P, a) => { P.armIK = { 1: nail(1), [-1]: nail(-1) }; P.armIKbody = false; } };
  const A = human(st);
  A.atk = { n: 6, fps: 8, pose: i => {
    const P = K(st, [
      { lean: .3 }, { lean: .25, twist: -.8, head: [.2, .5, .2] }, { lean: .22, twist: -.95, head: [.1, .6, .2] },
      { lunge: .7, lean: .35, twist: .55, head: [.1, -.3, .2] }, { lunge: .8, lean: .35, twist: 1.0, head: [.2, -.5, .3] }, { lunge: .3, lean: .3, twist: .35 },
    ][i]);
    return st.mod(P) || P;
  } };
  A.death = { n: 8, fps: 8, pose: i => {
    const flat = { pel: [0, 0, 30], footL: [-1.5, .5, 2.6, 1.2], footR: [-.5, .2, 3.4, 1.0], pivot: [0, 0, 0], ground: true, lean: .05, head: [.3, .8, .3] };
    const P = P_([
      { pel: [-1, 0, 28.8], lean: -.2, head: [-.3, .2, .3] },
      { pel: [-1.5, 0, 20.5], lean: .1, head: [.6, .2, .2], footL: [-5, .3, 2.6, .6], footR: [-3.5, .3, 2.6, .5] },
      { pel: [-2, 0, 15.5], lean: .3, head: [.9, .2, .25], footL: [-12, .3, 2, 1.3], footR: [-11.5, .3, 2, 1.3] },
      { ...flat, tumble: .5, slide: 6 }, { ...flat, tumble: 1.0, slide: 14 }, { ...flat, tumble: 1.45, slide: 22 }, { ...flat, tumble: 1.57, slide: 24 }, { ...flat, tumble: 1.55, slide: 24, head: [.3, 1.0, .4] },
    ][i]);
    return st.mod(P) || P;
  } };
  A.atk2 = { n: 6, fps: 8, pose: i => { const P = K(st, [ // the other way round
      { lean: .3 }, { lean: .25, twist: .8, head: [.2, -.5, .2] }, { lean: .22, twist: .95, head: [.1, -.6, .2] },
      { lunge: .7, lean: .35, twist: -.55, head: [.1, .3, .2] }, { lunge: .8, lean: .35, twist: -1.0, head: [.2, .5, .3] }, { lunge: .3, lean: .3, twist: -.35 },
    ][i]); st.mod(P); return P; } };
  A.atk3 = { n: 6, fps: 8, pose: i => { // reared back, then the whole cross brought down in front of him
    const P = K(st, [{ lean: .3 }, { lean: -.3, head: [-.3, 0, .2] }, { lean: -.42, head: [-.4, 0, .2] },
      { lunge: 1, lean: 1.0, head: [.9, 0, .2] }, { lunge: 1, drop: 2, lean: 1.12, head: [1.0, 0, .2] }, { lunge: .3, lean: .5 }][i]);
    st.mod(P); return P;
  } };
  ENEMIES.crucificado = { name: 'Crucificado', speed: 18, hp: 7, range: 22, combos: [['atk', 'atk2'], ['atk3'], ['atk2', 'atk', 'atk3']], aoe: ['atk', 'atk2'],
    look: { skin: 'flesh', top: 'flesh', wounds: 1, sleeve: 'flesh', pants: 'trousers', feet: 'bare', hair: 'long', hairKey: 'darkhair', eyes: 'void', tears: 1, mouthBlood: 1,
      cross: 1, nailed: 1, stubble: 1 }, anims: A };
}

// 10. El diablillo: small, red-black, bat-winged, hopping, all claws and grin.
{
  const st = { ph: 22, hunch: .45, hp: -.35, roll: 0, jerk: .1, stride: 6, lift: 3, armsFwd: [.6, .35, 1.0], armL: [.6, .35, 1.0], armR: [.6, .35, 1.0] };
  const A = human(st);
  const crouchF = { footL: [2, .6, 2.6, 0], footR: [-.5, .6, 2.6, .2] };
  A.idle = { n: 4, fps: 6, loop: true, pose: i => { const b = sin(i / 4 * TAU); return P_({ pel: [0, 0, 21 + .5 * b], lean: .45, head: [-.35, jit(i, 2, .2), jit(i, 3, .15)], armL: [.6, .35, 1.0], armR: [.6, .35, 1.0], ...crouchF, flap: .45 + .45 * b, tailPh: i * 1.6 }); } };
  A.walk = { n: 6, loop: true, stride: 6, stance: .5, hop: true, pose: i => {
    const p = i / 6, k = sin(PI * p);
    return P_({ pel: [0, 0, 20 + 5 * k], rise: 10 * k, lean: .45 - .15 * k, head: [-.35, 0, 0], armL: [.7 + .4 * k, .4, .9], armR: [.7 + .4 * k, .4, .9],
      footL: [1.5 - 2 * k, .6, 2.6 + 2 * k, .4 * k], footR: [-.5 - 2 * k, .6, 2.6 + 2 * k, .4 * k], flap: .5 + .5 * cos(TAU * p), tailPh: i });
  } };
  A.atk = { n: 6, fps: 11, pose: i => [
    P_({ pel: [-.5, 0, 17], lean: .55, head: [-.4, 0, 0], armL: [-.3, .4, .6], armR: [-.3, .4, .6], ...crouchF, flap: 1 }),
    P_({ pel: [0, 0, 24], rise: 10, lean: .55, head: [-.5, 0, 0], armL: [1.6, .3, .3], armR: [1.6, .3, .3], footL: [1, .5, 8, .5], footR: [-1, .5, 7, .5], flap: 0, jaw: 1 }),
    P_({ pel: [0, 0, 24], rise: 15, lean: .6, head: [-.5, 0, 0], armL: [2.2, .4, .3], armR: [2.2, .4, .3], footL: [1, .5, 8, .5], footR: [-1, .5, 7, .5], flap: 1, jaw: 1 }),
    P_({ pel: [1, 0, 24], rise: 7, lean: .85, head: [-.7, 0, 0], armL: [1.2, .2, .2], armR: [1.4, .2, .2], footL: [0, .5, 6, .5], footR: [-2, .5, 5, .5], flap: .2, jaw: 1 }),
    P_({ pel: [0, 0, 17], lean: .7, head: [-.5, 0, 0], armL: [.5, .4, .3], armR: [.5, .4, .3], ...crouchF, flap: .7 }),
    P_({ pel: [0, 0, 21], lean: .45, head: [-.35, 0, 0], armL: [.6, .35, 1.0], armR: [.6, .35, 1.0], ...crouchF, flap: .4 }),
  ][i] };
  const base = (o) => P_({ pel: [0, 0, 21], lean: .45, head: [-.35, 0, 0], armL: [.6, .35, 1.0], armR: [.6, .35, 1.0], ...crouchF, flap: .4, ...o });
  A.atk2 = { n: 6, fps: 12, pose: i => base([ // a slash, standing
    {}, { armR: [2.2, .7, .4], flap: .8, jaw: .6 }, { armR: [2.4, .75, .4], flap: .9, jaw: 1, lean: .35 },
    { armR: [1.3, -.4, .2], armL: [1.8, .6, .4], lean: .7, pel: [2, 0, 21], jaw: 1, flap: .3 }, { armL: [1.3, -.4, .2], armR: [.8, .3, .6], lean: .7, pel: [2, 0, 21], flap: .2 }, {},
  ][i]) };
  A.atk3 = { n: 6, fps: 11, pose: i => base([ // spins: wings and tail
    {}, { twist: -.6, flap: 1, tailPh: 1 }, { twist: -.9, flap: 1, tailPh: 2 },
    { twist: .8, flap: 0, tailPh: 4, lean: .55, jaw: 1 }, { twist: 1.2, flap: .5, tailPh: 5, lean: .5 }, { tailPh: 6 },
  ][i]) };
  ENEMIES.diablillo = { name: 'Diablillo', speed: 44, hp: 2, range: 14, leap: 1, combos: [['atk2', 'atk3'], ['atk2', 'atk2'], ['atk3']], aoe: ['atk3'],
    look: { scale: .62, headKind: 'imp', headS: 1.35, skin: 'imp', top: 'imp', pants: 'imp', sleeve: 'imp', feet: 'claw', claws: 1, wings: 1.1, tail: .9, eyes: 'ember', bw: .9 }, anims: A };
}

// 0. La poseída: a woman from the pews, her shawl still on her head.
{
  const st = { ph: 29.4, hunch: .32, hp: .3, roll: -.4, jerk: .22, stride: 7.5, lift: 3, armsFwd: [.6, .2, .5], jaw: .4 };
  const A = human(st);
  A.atk = ENEMIES.poseido.anims.atk; A.atk2 = ENEMIES.poseido.anims.atk2; A.atk3 = ENEMIES.poseido.anims.atk3;
  ENEMIES.poseida = { name: 'Poseída', speed: 36, hp: 3, range: 14, combos: ENEMIES.poseido.combos,
    look: { skin: 'flesh', top: 'habit', robe: { key: 'habit', len: .95 }, sleeve: 'habit', gear: 'veil', gearKey: 'darkhair', eyes: 'void', tears: 1, mouthBlood: 1, veins: 1, bw: .9 }, anims: A };
}

// ---------------------------------------------------------------- the faithful (the night begins with them at prayer)
// Looks without the possession; each turns into its possessed kind. sit: sitting in a pew, hands joined; stand: up,
// shaking, as the curse takes them.
const SIT = (o = {}) => P_({ pel: [-1.4, 0, 17.2], lean: .16, head: [.3, 0, 0], footL: [6.6, .5, 2.6, 0], footR: [6.4, -.2, 2.6, 0],
  armL: [.35, -.34, 2.0], armR: [.35, -.34, 2.0], flare: 1.2, flareFwd: 1, ...o });
export const FAITHFUL = [
  { into: 'poseido', look: { skin: 'flesh', top: 'linen', pants: 'trousers', feet: 'boot', hair: 'wild', hairKey: 'darkhair', eyes: 'white', stubble: 1 } },
  { into: 'poseida', look: { skin: 'flesh', top: 'habit', robe: { key: 'habit', len: .95 }, sleeve: 'habit', gear: 'veil', gearKey: 'darkhair', eyes: 'white', bw: .9 } },
  { into: 'poseido', look: { skin: 'flesh', top: 'apron', pants: 'trousers', feet: 'boot', hair: 'wild', hairKey: 'brownhair', eyes: 'white' } },
  { into: 'poseida', look: { skin: 'flesh', top: 'habit', robe: { key: 'habit', len: .95 }, sleeve: 'habit', gear: 'veil', gearKey: 'linen', eyes: 'white', bw: .9 } },
];
export const FAITHFUL_ANIMS = {
  sit: { n: 12, fps: 5, pose: i => [
    SIT({ head: [.28, 0, 0], lean: .15 }),
    SIT({ head: [.26, 0, 0], lean: .15 }),
    SIT({ head: [.14, 0, 0], lean: .14 }),
    SIT({ head: [-.04, 0, 0], lean: .14, armL: [.42, -.3, 1.95], armR: [.45, -.28, 1.9] }), // looking toward the priest
    SIT({ head: [-.06, 0, 0], lean: .14, armL: [.4, -.3, 1.95], armR: [.9, -.05, 1.7] }),
    SIT({ head: [-.02, 0, 0], lean: .14, armL: [.4, -.3, 1.95], armR: [1.32, .12, 1.42] }), // sign of the cross: forehead
    SIT({ head: [.06, 0, 0], lean: .14, armL: [.4, -.3, 1.95], armR: [.85, -.08, 1.8] }),  // chest
    SIT({ head: [.1, -.04, 0], lean: .14, armL: [.4, -.3, 1.95], armR: [.88, -.28, 1.65] }), // left shoulder
    SIT({ head: [.1, .04, 0], lean: .14, armL: [.4, -.3, 1.95], armR: [.88, .32, 1.62] }),  // right shoulder
    SIT({ head: [.18, 0, 0], lean: .15, armL: [.38, -.32, 1.98], armR: [.52, -.25, 1.9] }),
    SIT({ head: [.25, 0, 0], lean: .15 }),
    SIT({ head: [.28, 0, 0], lean: .15 }),
  ][i] },
  look: { n: 6, fps: 6, pose: i => [
    SIT({ head: [-.08, .08, 0], lean: .1 }),
    SIT({ head: [-.22, .12, 0], lean: .06 }),
    SIT({ head: [-.3, -.06, 0], lean: .04, armL: [.48, -.22, 1.88], armR: [.48, -.22, 1.88] }),
    SIT({ head: [-.3, .08, 0], lean: .04, armL: [.52, -.18, 1.82], armR: [.54, -.18, 1.8] }),
    SIT({ head: [-.32, .02, 0], lean: .03, armL: [.54, -.16, 1.8], armR: [.56, -.16, 1.78] }),
    SIT({ head: [-.32, 0, 0], lean: .03 }),
  ][i] },
  // terrified: 4 distinct fall/collapse animations (0-3) + visibly animated terror loops (4-7)
  fear0: { n: 8, fps: 6, pose: i => [
    SIT({ lean: -.15, head: [-.4, 0, 0], armL: [1.3, .6, .7], armR: [1.4, .55, .8], jaw: .6 }),
    SIT({ pel: [-2.8, 0, 14], lean: -.5, head: [-.5, .1, 0], armL: [1.6, .8, .5], armR: [1.7, .75, .5], footL: [7, .5, 4, .4], footR: [5, -.2, 3.5, .3], jaw: .8 }),
    SIT({ pel: [-3.2, 0, 11.5], lean: -.78, head: [-.4, .12, 0], armL: [.8, .85, .35], armR: [1.0, .8, .4], footL: [8.5, .6, 5, .5], footR: [6, -.2, 4, .4], ground: true, jaw: .7 }),
    SIT({ pel: [-3.5, 0, 9.5], lean: -.85, head: [-.3, .06, 0], armL: [-.5, .6, .25], armR: [.8, .35, 1.2], footL: [9.5, .7, 2.6, 0], footR: [7, -.2, 3.2, .3], ground: true, jaw: .5 }),
    SIT({ pel: [-3.5, 0, 9.5], lean: -.78, head: [-.32, -.24, -.06], armL: [-.95, .5, .2], armR: [1.45, .15, 1.3], footL: [9.5, .7, 2.6, 0], footR: [7, -.2, 3.2, .3], ground: true, jaw: .3 }),
    SIT({ pel: [-3.5, 0, 10.2], lean: -.66, head: [-.24, .18, .06], armL: [-.95, .5, .2], armR: [1.95, .35, 1.75], footL: [9.5, .7, 2.6, 0], footR: [7, -.2, 3.2, .3], ground: true, jaw: .85 }),
    SIT({ pel: [-3.5, 0, 9.8], lean: -.72, head: [-.3, .26, .08], armL: [-.95, .5, .2], armR: [1.7, .45, 1.55], footL: [9.5, .7, 2.6, 0], footR: [7, -.2, 3.2, .3], ground: true, jaw: .6 }),
    SIT({ pel: [-3.5, 0, 9.4], lean: -.84, head: [-.38, -.16, -.04], armL: [-.95, .5, .2], armR: [1.3, .1, 1.15], footL: [9.5, .7, 2.6, 0], footR: [7, -.2, 3.2, .3], ground: true, jaw: .2 }),
  ][i] },
  fear1: { n: 8, fps: 6, pose: i => [
    SIT({ lean: .05, head: [-.35, 0, 0], armL: [1.2, .4, 1.2], armR: [1.3, .4, 1.2], jaw: .6 }),
    SIT({ pel: [-1.5, 0, 14], lean: .35, head: [.1, 0, 0], armL: [1.5, .3, 1.5], armR: [1.5, .3, 1.5], jaw: .7 }),
    SIT({ pel: [-.5, 0, 11.8], lean: .6, head: [.42, .08, 0], armL: [1.65, .15, 1.65], armR: [1.65, .15, 1.65], footL: [5, .4, 2.6, 0], footR: [4.5, -.2, 2.6, 0], ground: true, jaw: .5 }),
    SIT({ pel: [0, 0, 10.5], lean: .74, head: [.56, -.06, 0], armL: [1.7, .05, 1.7], armR: [1.7, .05, 1.7], footL: [4, .4, 2.6, 0], footR: [3.8, -.2, 2.6, 0], ground: true, jaw: .3 }),
    SIT({ pel: [0, 0, 10.5], lean: .64, head: [.38, -.22, -.06], armL: [1.45, .15, 1.45], armR: [1.85, .1, 1.75], footL: [4, .4, 2.6, 0], footR: [3.8, -.2, 2.6, 0], ground: true, jaw: .2 }),
    SIT({ pel: [0, 0, 11.2], lean: .8, head: [.62, .22, .06], armL: [1.85, .05, 1.8], armR: [1.5, .15, 1.5], footL: [4, .4, 2.6, 0], footR: [3.8, -.2, 2.6, 0], ground: true, jaw: .75 }),
    SIT({ pel: [0, 0, 10.8], lean: .72, head: [.48, .26, .08], armL: [1.72, .12, 1.7], armR: [1.72, .12, 1.7], footL: [4, .4, 2.6, 0], footR: [3.8, -.2, 2.6, 0], ground: true, jaw: .4 }),
    SIT({ pel: [0, 0, 10.3], lean: .6, head: [.34, -.14, -.04], armL: [1.55, .2, 1.5], armR: [1.8, .12, 1.7], footL: [4, .4, 2.6, 0], footR: [3.8, -.2, 2.6, 0], ground: true, jaw: .15 }),
  ][i] },
  fear2: { n: 8, fps: 6, pose: i => [
    SIT({ lean: -.1, twist: .2, tilt: .15, head: [-.35, -.1, 0], armL: [1.4, .6, 1.0], armR: [1.1, .5, .8], jaw: .6 }),
    SIT({ pel: [-1, 2, 13.5], lean: .25, twist: .35, tilt: .28, head: [-.2, -.15, 0], armL: [1.2, .5, .6], armR: [.8, .6, .4], footL: [5, .6, 3.5, .3], footR: [3, -.3, 2.6, 0], jaw: .7 }),
    SIT({ pel: [0, 4, 11.5], lean: .48, twist: .45, tilt: .38, head: [-.1, -.2, 0], armL: [1.5, .4, .9], armR: [.5, .5, .2], footL: [4, .7, 2.6, 0], footR: [2, -.4, 2.6, 0], ground: true, jaw: .6 }),
    SIT({ pel: [0, 5, 10.5], lean: .55, twist: .45, tilt: .38, head: [-.25, -.25, .1], armL: [1.65, .35, 1.1], armR: [.45, .5, .15], footL: [4, .7, 2.6, 0], footR: [2, -.4, 2.6, 0], ground: true, jaw: .5 }),
    SIT({ pel: [0, 5, 10.5], lean: .44, twist: .38, tilt: .32, head: [-.36, -.32, .14], armL: [1.9, .45, 1.35], armR: [.45, .5, .15], footL: [4, .7, 2.6, 0], footR: [2, -.4, 2.6, 0], ground: true, jaw: .85 }),
    SIT({ pel: [0, 5, 11.1], lean: .58, twist: .48, tilt: .42, head: [-.18, -.08, .04], armL: [1.35, .25, .85], armR: [.45, .5, .15], footL: [4, .7, 2.6, 0], footR: [2, -.4, 2.6, 0], ground: true, jaw: .35 }),
    SIT({ pel: [0, 5, 10.8], lean: .52, twist: .44, tilt: .36, head: [-.3, .14, -.04], armL: [1.75, .4, 1.2], armR: [.45, .5, .15], footL: [4, .7, 2.6, 0], footR: [2, -.4, 2.6, 0], ground: true, jaw: .7 }),
    SIT({ pel: [0, 5, 10.3], lean: .6, twist: .5, tilt: .4, head: [-.22, -.24, .1], armL: [1.45, .3, .95], armR: [.45, .5, .15], footL: [4, .7, 2.6, 0], footR: [2, -.4, 2.6, 0], ground: true, jaw: .25 }),
  ][i] },
  fear3: { n: 8, fps: 6, pose: i => [
    SIT({ lean: -.05, tilt: -.18, twist: -.15, head: [-.3, .1, 0], armL: [1.5, .4, 1.4], armR: [1.5, .4, 1.4], jaw: .7 }),
    SIT({ pel: [-1.5, -2, 13.5], lean: .2, tilt: -.32, twist: -.25, head: [.1, .15, -.1], armL: [1.8, .25, 1.7], armR: [1.8, .25, 1.7], jaw: .6 }),
    SIT({ pel: [-1, -3, 11.5], lean: .42, tilt: -.42, twist: -.3, head: [.35, .1, -.15], armL: [1.9, .15, 1.85], armR: [1.9, .15, 1.85], footL: [4.5, .4, 2.6, 0], footR: [4, -.2, 2.6, 0], ground: true, jaw: .4 }),
    SIT({ pel: [-1, -3.5, 11], lean: .5, tilt: -.42, twist: -.3, head: [.45, .06, -.15], armL: [1.95, .1, 1.9], armR: [1.95, .1, 1.9], footL: [4.5, .4, 2.6, 0], footR: [4, -.2, 2.6, 0], ground: true, jaw: .3 }),
    SIT({ pel: [-1, -3.5, 11], lean: .42, tilt: -.34, twist: -.22, head: [.32, .24, -.08], armL: [1.72, .2, 1.65], armR: [2.05, .08, 1.95], footL: [4.5, .4, 2.6, 0], footR: [4, -.2, 2.6, 0], ground: true, jaw: .65 }),
    SIT({ pel: [-1, -3.5, 11.5], lean: .58, tilt: -.48, twist: -.36, head: [.52, -.16, -.2], armL: [2.05, .08, 1.95], armR: [1.72, .2, 1.65], footL: [4.5, .4, 2.6, 0], footR: [4, -.2, 2.6, 0], ground: true, jaw: .2 }),
    SIT({ pel: [-1, -3.5, 11.2], lean: .52, tilt: -.44, twist: -.32, head: [.44, -.22, -.16], armL: [1.95, .12, 1.88], armR: [1.95, .12, 1.88], footL: [4.5, .4, 2.6, 0], footR: [4, -.2, 2.6, 0], ground: true, jaw: .55 }),
    SIT({ pel: [-1, -3.5, 10.8], lean: .44, tilt: -.36, twist: -.24, head: [.36, .18, -.1], armL: [1.8, .18, 1.75], armR: [1.98, .1, 1.92], footL: [4.5, .4, 2.6, 0], footR: [4, -.2, 2.6, 0], ground: true, jaw: .15 }),
  ][i] },
  stand: { n: 4, fps: 10, pose: i => P_({ pel: [0, 0, 29.4], lean: .35 + .1 * (i & 1), head: [.4 + jit(i, 1, .3), jit(i, 2, .4), jit(i, 3, .5)],
    armL: [.3 + .4 * (i & 1), .5, .3], armR: [.5 - .3 * (i & 1), .5, .4], footL: [1, .5, 2.6, 0], footR: [-1, .4, 2.6, 0], jaw: .5 + .5 * (i & 1) }) },
};
export const bakeFaithful = (n, anim, f, k, possessed) => bakeFig(FAITHFUL_ANIMS[anim].pose(f), possessed ? { ...FAITHFUL[n].look, eyes: 'void', tears: 1, veins: 1 } : FAITHFUL[n].look, k);

// ---------------------------------------------------------------- the demon who comes through the window
// Tall, gaunt, hunched skull-faced archdemon: ember eyes, unhinged bloody jaw, exposed ribcage, long talons, bat wings.
export const DEMON = {
  box: [500, 500, 250, 385],                                                          // its sprite: width, height, the feet
  look: { scale: 2.55, hunch: 1, headKind: 'archdemon', headS: 1.34, skin: 'char', top: 'char', pants: 'char',
    tatter: 1, legStyle: 'demon', sleeve: 'char', feet: 'claw', claws: 'long',
    wings: 'archdemon', tail: 'archdemon', ribs: 1, spine: 1, shroud: 1, eyes: 'ember', bw: 1.08, armW: 1.05, legW: 1.05 },
  anims: {
    swoop: { n: 8, fps: 9, loop: false, pose: i => {
      const t = i / 7, fl = [.85, .55, .1, -.45, -.6, -.35, .15, .65][i], tb = 1.18 - .16 * t;
      return P_({ pel: [0, 0, 28], tumble: tb, pivot: [0, 0, 14], lean: .42, tilt: .06 * Math.sin(t * TAU), twist: .08 * Math.cos(t * PI),
        head: [-.85, 0, 0], armL: [1.95 - .15 * t, .55, .35], armR: [1.95 - .15 * t, .55, .35],
        footL: [-8.5, .4, 6.0, 1.05], footR: [-9.5, .4, 7.5, 1.1],
        flap: fl, wingSpread: 1.0, jaw: .35 + .45 * Math.sin(t * PI), tailPh: t * 3.5, dripPh: t, drag: 5.5, flare: 1.5 });
    } },
    land: { n: 10, fps: 7, loop: false, pose: i => [
      P_({ pel: [0, 0, 28], tumble: .75, pivot: [0, 0, 14], lean: .42, head: [-.45, 0, 0], armL: [1.5, .5, .4], armR: [1.5, .5, .4], footL: [-4.5, .5, 4.5, .8], footR: [-5.5, .5, 5.5, .85], flap: .9, wingSpread: 1.0, jaw: .65, tailPh: 0, dripPh: 0, flare: 1.5 }),
      P_({ pel: [0, 0, 26], tumble: .4, pivot: [0, 0, 14], lean: .52, head: [-.32, 0, 0], armL: [1.2, .45, .55], armR: [1.2, .45, .55], footL: [1.2, .6, 3.2, .4], footR: [-1.4, .6, 3.4, .45], flap: .92, wingSpread: .98, jaw: .55, tailPh: .5, dripPh: .1, flare: 1.45 }),
      P_({ pel: [0, 0, 23], tumble: .15, pivot: [0, 0, 14], lean: .68, head: [-.22, 0, 0], armL: [.85, .4, .75], armR: [.85, .4, .75], footL: [3.2, .65, 2.8, 0], footR: [-2.6, .65, 2.8, 0], flap: .45, wingSpread: .94, jaw: .4, tailPh: 1.0, dripPh: .2, flare: 1.35 }),
      P_({ pel: [0, 0, 20], lean: .78, head: [-.12, 0, 0], armL: [.55, .38, .95], armR: [.55, .38, .95], footL: [4.2, .75, 2.8, 0], footR: [-3.2, .75, 2.8, 0], flap: -.25, wingSpread: .9, jaw: .25, tailPh: 1.4, dripPh: .3, flare: 1.2 }),
      P_({ pel: [0, 0, 22], lean: .72, tilt: .04, head: [-.24, .06, 0], armL: [.7, .52, 1.2], armR: [.7, .52, 1.2], footL: [3.6, .65, 2.8, 0], footR: [-2.6, .65, 2.8, 0], flap: .08, wingSpread: .7, jaw: .18, tailPh: 1.8, dripPh: .4, flare: 1.1 }),
      P_({ pel: [0, 0, 24], lean: .68, head: [-.28, .08, 0], armL: [.75, .5, 1.15], armR: [.75, .5, 1.15], footL: [3.2, .62, 2.8, 0], footR: [-2.5, .62, 2.8, 0], flap: .1, wingSpread: .56, jaw: .22, tailPh: 2.1, dripPh: .5, flare: 1.05 }),
      P_({ pel: [0, 0, 26], lean: .64, head: [-.26, .04, 0], armL: [.78, .48, 1.08], armR: [.78, .48, 1.08], footL: [2.9, .6, 2.8, 0], footR: [-2.4, .6, 2.8, 0], flap: .14, wingSpread: .46, jaw: .18, tailPh: 2.4, dripPh: .6, flare: 1.0 }),
      P_({ pel: [0, 0, 27], lean: .61, head: [-.24, 0, 0], armL: [.8, .46, 1.04], armR: [.8, .46, 1.04], footL: [2.7, .58, 2.8, 0], footR: [-2.3, .58, 2.8, 0], flap: .18, wingSpread: .4, jaw: .14, tailPh: 2.6, dripPh: .7, flare: 1.0 }),
      P_({ pel: [0, 0, 28], lean: .59, head: [-.22, -.03, 0], armL: [.82, .45, 1.0], armR: [.82, .45, 1.0], footL: [2.6, .56, 2.8, 0], footR: [-2.2, .56, 2.8, 0], flap: .2, wingSpread: .36, jaw: .12, tailPh: 2.8, dripPh: .8, flare: 1.0 }),
      P_({ pel: [0, 0, 28], lean: .58, head: [-.22, 0, 0], armL: [.82, .45, 1.0], armR: [.82, .45, 1.0], footL: [2.5, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: .22, wingSpread: .34, jaw: .12, tailPh: 3.0, dripPh: .9, flare: 1.0 }),
    ][i] },
    stare: { n: 10, fps: 3.5, loop: false, pose: i => {
      const t = i / 9;
      return P_({ pel: [0, 0, 28 + .4 * Math.sin(t * PI * 2)],
        lean: [.58, .6, .62, .6, .59, .61, .63, .61, .59, .58][i],
        tilt: [0, .03, .05, .04, 0, -.04, -.06, -.03, .02, 0][i],
        twist: [0, .04, .07, .05, 0, -.05, -.08, -.05, .02, 0][i],
        head: [-.22 - .06 * Math.sin(t * PI), [-.02, .08, .14, .12, .04, -.08, -.12, -.06, .04, 0][i], [.02, .06, .08, .05, 0, -.06, -.08, -.04, .02, 0][i]],
        armL: [.82 + .08 * Math.sin(t * PI), .46 + .04 * i / 9, 1.02 + .1 * Math.sin(t * PI * 1.5)],
        armR: [.82 + .06 * Math.cos(t * PI), .46 - .03 * Math.sin(t * PI), 1.02 + .08 * Math.cos(t * PI)],
        footL: [2.5, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0],
        flap: .2 + .08 * Math.sin(t * PI * 2), wingSpread: .32 + .06 * Math.sin(t * PI),
        jaw: [.1, .14, .24, .32, .2, .12, .18, .28, .18, .12][i], tailPh: t * 2.4, dripPh: t, flare: 1.02 });
    } },
    hover: { n: 8, fps: 6, pose: i => {
      const p = i / 8 * TAU, b = Math.sin(p), c = Math.cos(p), fl = .28 + .58 * Math.sin(p - .4);
      return P_({ pel: [0, 0, 30], rise: 4 * b, lean: .52 - .06 * c, tilt: .05 * b, twist: .06 * c,
        head: [-.22 + .06 * b, .06 * c, 0], armL: [.85 + .2 * c, .5 + .1 * b, .9 + .12 * b], armR: [.85 + .2 * c, .5 - .1 * b, .9 - .12 * b],
        footL: [.8 - .7 * b, .42, 1.8 - .4 * b, .6 + .2 * b], footR: [-.8 + .6 * b, .42, 1.0 + .4 * b, .7 - .2 * b],
        flap: fl, wingSpread: .85 + .12 * b, jaw: .22 + .18 * Math.max(0, b), tailPh: p, dripPh: i / 8, flare: 1.2 + .15 * fl });
    } },
    stand: { n: 8, fps: 3.5, pose: i => {
      const p = i / 8 * TAU, b = Math.sin(p), c = Math.cos(p);
      return P_({ pel: [0, 0, 28 + .5 * b], lean: .58 + .04 * b, tilt: .03 * c, twist: .05 * c,
        head: [-.22 + .05 * b, .08 * c, .03 * b], armL: [.82 + .1 * b, .46 + .05 * c, 1.0 + .08 * b], armR: [.82 - .08 * b, .46 - .05 * c, 1.0 - .08 * b],
        footL: [2.5, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0],
        flap: .22 + .1 * b, wingSpread: .34 + .04 * b, jaw: .14 + .12 * Math.max(0, b), tailPh: p, dripPh: i / 8, flare: 1.02 + .1 * b });
    } },
    walk: { n: 8, fps: 7, pose: i => {
      const p = i / 8 * TAU, s = Math.sin(p), c = Math.cos(p), liftL = Math.max(0, s), liftR = Math.max(0, -s);
      return P_({ pel: [0, 0, 27 + 1.2 * Math.abs(c)], lean: .6 + .05 * Math.abs(c), tilt: .07 * s, twist: .14 * c,
        head: [-.24, -.08 * c, .05 * s],
        armL: [1.0 - .45 * c, .44 + .06 * s, 1.05 + .15 * liftR], armR: [1.0 + .45 * c, .44 - .06 * s, 1.05 + .15 * liftL],
        footL: [7.0 * c, .6, 2.6 + 5.0 * liftL, -.25 * liftL], footR: [-7.0 * c, .6, 2.6 + 5.0 * liftR, -.25 * liftR],
        flap: .18 + .14 * Math.abs(s), wingSpread: .38, jaw: .2 + .12 * Math.abs(c), tailPh: p - .8, dripPh: i / 8, drag: 2.5, flare: 1.15 });
    } },
    speak: { n: 12, fps: 3.6, loop: false, pose: i => {
      const t = i / 11;
      return P_({
        pel: [0, 0, 28 + [.2, .4, .5, .3, .1, .4, .6, .5, .2, 0, -.2, 0][i]],
        lean: [.58, .55, .5, .54, .58, .52, .46, .5, .56, .6, .62, .58][i],
        tilt: [0, .04, .07, .03, -.04, -.07, -.03, .05, .08, .04, -.02, 0][i],
        twist: [.04, .1, .16, .08, -.06, -.14, -.08, .08, .15, .06, -.04, 0][i],
        head: [[-.2, -.24, -.3, -.24, -.18, -.26, -.32, -.25, -.18, -.22, -.26, -.22][i], [0, .08, .14, .06, -.06, -.12, -.04, .1, .16, .08, -.04, 0][i], [0, .04, .07, .03, -.04, -.06, 0, .05, .06, .02, -.02, 0][i]],
        armL: [[.85, .95, 1.15, 1.0, .85, .9, 1.1, .95, .82, .85, .9, .82][i], .46, [1.0, .85, .7, .85, 1.05, .95, .75, .9, 1.05, 1.0, .95, 1.0][i]],
        armR: [[1.15, 1.55, 1.85, 1.45, 1.2, 1.65, 1.95, 1.6, 1.3, 1.1, .95, .85][i], [.4, .28, .2, .32, .42, .25, .18, .3, .38, .44, .46, .46][i], [.9, .65, .45, .7, .85, .55, .4, .6, .8, .9, .95, 1.0][i]],
        footL: [2.2, .55, 2.8, 0], footR: [-2.0, .55, 2.8, 0],
        flap: [.22, .28, .38, .3, .22, .32, .44, .34, .24, .2, .18, .22][i],
        wingSpread: [.34, .4, .52, .44, .36, .46, .58, .48, .38, .35, .34, .34][i],
        jaw: [.15, .55, .88, .4, .22, .72, .95, .45, .82, .5, .25, .14][i],
        tailPh: t * 3.8, dripPh: t, flare: 1.12 });
    } },
    curse: { n: 16, fps: 4, loop: false, pose: i => [
      P_({ pel: [0, 0, 27], lean: .68, head: [-.05, 0, 0], armL: [.9, .2, 1.1], armR: [.9, .2, 1.1], footL: [2.4, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: .08, wingSpread: .3, jaw: .15, tailPh: 0, dripPh: 0, flare: .9 }),
      P_({ pel: [0, 0, 25], lean: .72, twist: -.08, head: [.08, -.06, 0], armL: [1.05, -.1, 1.3], armR: [1.05, -.1, 1.3], footL: [2.4, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: -.05, wingSpread: .26, jaw: .2, tailPh: .4, dripPh: .06, flare: .8 }),
      P_({ pel: [0, 0, 23], lean: .76, twist: -.15, head: [.18, -.1, 0], armL: [1.2, -.3, 1.5], armR: [1.2, -.3, 1.5], footL: [2.4, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: -.15, wingSpread: .24, jaw: .3, tailPh: .9, dripPh: .12, flare: .7 }),
      P_({ pel: [0, 0, 23], lean: .74, twist: .08, head: [.12, .06, 0], armL: [1.25, -.35, 1.55], armR: [1.25, -.35, 1.55], footL: [2.4, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: -.1, wingSpread: .28, jaw: .42, tailPh: 1.4, dripPh: .18, flare: .75 }),
      P_({ pel: [0, 0, 26], rise: 1, lean: .48, head: [-.15, 0, 0], armL: [1.55, .25, 1.0], armR: [1.55, .25, 1.0], footL: [2.0, .55, 2.8, 0], footR: [-2.0, .55, 2.8, 0], flap: .28, wingSpread: .5, jaw: .6, tailPh: 1.9, glow: 1, flamePh: .4, dripPh: .25, flare: 1.1 }),
      P_({ pel: [0, 0, 29], rise: 3, lean: .2, tilt: .04, head: [-.28, .05, 0], armL: [2.05, .6, .65], armR: [2.05, .6, .65], footL: [1.6, .5, 2.6, 0], footR: [-1.6, .5, 2.6, 0], flap: .58, wingSpread: .68, jaw: .8, tailPh: 2.4, glow: 1, flamePh: 1.2, dripPh: .31, flare: 1.35 }),
      P_({ pel: [0, 0, 31], rise: 5, lean: -.04, tilt: -.04, head: [-.38, -.06, 0], armL: [2.45, .8, .4], armR: [2.45, .8, .4], footL: [1.4, .5, 2.6, 0], footR: [-1.4, .5, 2.6, 0], flap: .82, wingSpread: .84, jaw: .95, tailPh: 2.9, glow: 1, flamePh: 2.1, dripPh: .37, flare: 1.6 }),
      P_({ pel: [0, 0, 32], rise: 6, lean: -.2, tilt: .06, head: [-.46, .08, 0], armL: [2.85, .95, .25], armR: [2.85, .95, .25], footL: [1.4, .5, 2.6, 0], footR: [-1.4, .5, 2.6, 0], flap: .96, wingSpread: 1.0, jaw: 1, tailPh: 3.5, glow: 1, flamePh: 3.1, dripPh: .44, flare: 1.85 }),
      P_({ pel: [0, 0, 32], rise: 6, lean: -.22, tilt: -.06, twist: .1, head: [-.48, -.08, 0], armL: [2.9, 1.0, .2], armR: [2.9, 1.0, .2], footL: [1.4, .5, 2.6, 0], footR: [-1.4, .5, 2.6, 0], flap: .94, wingSpread: 1.0, jaw: 1, tailPh: 4.1, glow: 1, flamePh: 4.0, dripPh: .5, flare: 1.9 }),
      P_({ pel: [0, 0, 31], rise: 5, lean: -.14, tilt: .05, twist: -.1, head: [-.42, .08, 0], armL: [2.75, .9, .3], armR: [2.75, .9, .3], footL: [1.4, .5, 2.6, 0], footR: [-1.4, .5, 2.6, 0], flap: .88, wingSpread: .96, jaw: .95, tailPh: 4.7, glow: 1, flamePh: 5.0, dripPh: .56, flare: 1.8 }),
      P_({ pel: [0, 0, 30], rise: 4, lean: .04, tilt: -.04, head: [-.32, -.04, 0], armL: [2.4, .75, .45], armR: [2.4, .75, .45], footL: [1.6, .5, 2.6, 0], footR: [-1.6, .5, 2.6, 0], flap: .78, wingSpread: .9, jaw: .85, tailPh: 5.3, glow: 1, flamePh: 5.9, dripPh: .62, flare: 1.65 }),
      P_({ pel: [0, 0, 29], rise: 2, lean: .3, tilt: .03, head: [-.22, .05, 0], armL: [1.85, .55, .4], armR: [1.85, .55, .4], footL: [2.0, .55, 2.8, 0], footR: [-1.8, .55, 2.8, 0], flap: .62, wingSpread: .8, jaw: .65, tailPh: 5.9, glow: 1, flamePh: 6.7, dripPh: .69, flare: 1.45 }),
      P_({ pel: [0, 0, 29], rise: 1, lean: .44, head: [-.24, 0, 0], armL: [1.5, .4, .55], armR: [1.5, .4, .55], footL: [2.2, .55, 2.8, 0], footR: [-2.0, .55, 2.8, 0], flap: .46, wingSpread: .66, jaw: .48, tailPh: 6.4, glow: 1, flamePh: 7.5, dripPh: .75, flare: 1.3 }),
      P_({ pel: [0, 0, 28], rise: 0, lean: .52, head: [-.22, -.04, 0], armL: [1.2, .45, .8], armR: [1.2, .45, .8], footL: [2.4, .55, 2.8, 0], footR: [-2.1, .55, 2.8, 0], flap: .34, wingSpread: .52, jaw: .32, tailPh: 6.9, glow: 1, flamePh: 8.2, dripPh: .81, flare: 1.15 }),
      P_({ pel: [0, 0, 28], lean: .56, head: [-.22, 0, 0], armL: [.95, .46, .95], armR: [.95, .46, .95], footL: [2.5, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: .26, wingSpread: .4, jaw: .2, tailPh: 7.3, dripPh: .87, flare: 1.05 }),
      P_({ pel: [0, 0, 28], lean: .58, head: [-.22, 0, 0], armL: [.82, .45, 1.0], armR: [.82, .45, 1.0], footL: [2.5, .55, 2.8, 0], footR: [-2.2, .55, 2.8, 0], flap: .22, wingSpread: .34, jaw: .14, tailPh: 7.7, dripPh: .94, flare: 1.0 }),
    ][i] },
    depart: { n: 20, fps: 10, loop: false, pose: i => [
      // 0-4: grounded coil & high wide bat-wing spread
      P_({ pel: [0, 0, 26], lean: .62, head: [-.22, 0, 0], armL: [.9, .45, 1.1], armR: [.9, .45, 1.1], footL: [2.6, .55, 2.8, 0], footR: [-2.3, .55, 2.8, 0], flap: .3, wingSpread: .45, jaw: .2, tailPh: 0, dripPh: 0, flare: 1.05 }),
      P_({ pel: [0, 0, 24], lean: .65, head: [-.28, 0, 0], armL: [1.05, .6, .95], armR: [1.05, .6, .95], footL: [2.8, .6, 2.8, 0], footR: [-2.4, .6, 2.8, 0], flap: .55, wingSpread: .65, jaw: .3, tailPh: .4, dripPh: .05, flare: 1.15 }),
      P_({ pel: [0, 0, 23], lean: .66, head: [-.35, 0, 0], armL: [1.2, .72, .8], armR: [1.2, .72, .8], footL: [2.8, .6, 2.8, 0], footR: [-2.4, .6, 2.8, 0], flap: .78, wingSpread: .84, jaw: .42, tailPh: .8, dripPh: .1, flare: 1.3 }),
      P_({ pel: [0, 0, 22], lean: .64, head: [-.4, 0, 0], armL: [1.4, .82, .65], armR: [1.4, .82, .65], footL: [2.8, .6, 2.8, 0], footR: [-2.4, .6, 2.8, 0], flap: .95, wingSpread: .96, jaw: .55, tailPh: 1.2, dripPh: .15, flare: 1.45 }),
      P_({ pel: [0, 0, 22], lean: .56, head: [-.44, 0, 0], armL: [1.65, .85, .5], armR: [1.65, .85, .5], footL: [2.4, .55, 2.8, 0], footR: [-2.1, .55, 2.8, 0], flap: 1.0, wingSpread: 1.0, jaw: .7, tailPh: 1.6, dripPh: .2, flare: 1.55 }),
      // 5-7: liftoff downstroke #1 — body straight vertical, wings slam down
      P_({ pel: [0, 0, 29], rise: 3, lean: .25, head: [-.45, 0, 0], armL: [2.1, .55, .3], armR: [2.1, .55, .3], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .4, wingSpread: 1.0, jaw: .9, tailPh: 2.0, dripPh: .25, drag: 2.0, flare: 1.6 }),
      P_({ pel: [0, 0, 30], rise: 5, lean: .16, head: [-.45, 0, 0], armL: [2.35, .45, .25], armR: [2.35, .45, .25], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.25, wingSpread: 1.0, jaw: 1.0, tailPh: 2.4, dripPh: .3, drag: 2.4, flare: 1.55 }),
      P_({ pel: [0, 0, 31], rise: 6, lean: .12, head: [-.45, 0, 0], armL: [2.45, .4, .22], armR: [2.45, .4, .22], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.75, wingSpread: 1.0, jaw: .85, tailPh: 2.8, dripPh: .35, drag: 2.6, flare: 1.45 }),
      // 8-10: folded upstroke #1
      P_({ pel: [0, 0, 30], rise: 4, lean: .14, head: [-.45, 0, 0], armL: [2.35, .42, .25], armR: [2.35, .42, .25], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.45, wingSpread: .68, jaw: .65, tailPh: 3.2, dripPh: .4, drag: 2.6, flare: 1.35 }),
      P_({ pel: [0, 0, 29], rise: 3, lean: .15, head: [-.45, 0, 0], armL: [2.25, .45, .28], armR: [2.25, .45, .28], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .25, wingSpread: .72, jaw: .5, tailPh: 3.6, dripPh: .45, drag: 2.6, flare: 1.4 }),
      P_({ pel: [0, 0, 29], rise: 3, lean: .14, head: [-.45, 0, 0], armL: [2.3, .45, .26], armR: [2.3, .45, .26], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .95, wingSpread: .78, jaw: .45, tailPh: 4.0, dripPh: .5, drag: 2.6, flare: 1.5 }),
      // 11-13: power downstroke #2
      P_({ pel: [0, 0, 30], rise: 4, lean: .12, head: [-.45, 0, 0], armL: [2.45, .42, .24], armR: [2.45, .42, .24], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .35, wingSpread: 1.0, jaw: .6, tailPh: 4.4, dripPh: .55, drag: 2.8, flare: 1.55 }),
      P_({ pel: [0, 0, 31], rise: 6, lean: .12, head: [-.45, 0, 0], armL: [2.55, .4, .22], armR: [2.55, .4, .22], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.25, wingSpread: 1.0, jaw: .75, tailPh: 4.8, dripPh: .6, drag: 2.8, flare: 1.55 }),
      P_({ pel: [0, 0, 31], rise: 6, lean: .12, head: [-.45, 0, 0], armL: [2.55, .38, .22], armR: [2.55, .38, .22], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.75, wingSpread: 1.0, jaw: .6, tailPh: 5.2, dripPh: .65, drag: 2.8, flare: 1.45 }),
      // 14-16: folded upstroke #2
      P_({ pel: [0, 0, 30], rise: 4, lean: .14, head: [-.45, 0, 0], armL: [2.45, .4, .24], armR: [2.45, .4, .24], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.4, wingSpread: .7, jaw: .45, tailPh: 5.6, dripPh: .7, drag: 2.8, flare: 1.35 }),
      P_({ pel: [0, 0, 29], rise: 3, lean: .14, head: [-.45, 0, 0], armL: [2.4, .42, .25], armR: [2.4, .42, .25], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .28, wingSpread: .75, jaw: .4, tailPh: 6.0, dripPh: .75, drag: 2.8, flare: 1.4 }),
      P_({ pel: [0, 0, 29], rise: 4, lean: .12, head: [-.45, 0, 0], armL: [2.5, .4, .22], armR: [2.5, .4, .22], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .95, wingSpread: .8, jaw: .5, tailPh: 6.4, dripPh: .8, drag: 2.8, flare: 1.5 }),
      // 17-19: ceiling-breach downstroke #3 — claws thrusting straight overhead
      P_({ pel: [0, 0, 30], rise: 5, lean: .12, head: [-.45, 0, 0], armL: [2.65, .36, .2], armR: [2.65, .36, .2], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: .3, wingSpread: 1.0, jaw: .85, tailPh: 6.8, dripPh: .85, drag: 3.0, flare: 1.6 }),
      P_({ pel: [0, 0, 31], rise: 6, lean: .12, head: [-.45, 0, 0], armL: [2.7, .35, .2], armR: [2.7, .35, .2], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.3, wingSpread: 1.0, jaw: .95, tailPh: 7.2, dripPh: .9, drag: 3.0, flare: 1.6 }),
      P_({ pel: [0, 0, 31], rise: 6, lean: .12, head: [-.45, 0, 0], armL: [2.7, .35, .2], armR: [2.7, .35, .2], footL: [.4, .35, 1.0, 1.05], footR: [-.4, .35, 1.0, 1.05], flap: -.75, wingSpread: 1.0, jaw: .9, tailPh: 7.6, dripPh: .95, drag: 3.0, flare: 1.55 }),
    ][i] },
    atk: { n: 6, fps: 10, pose: i => [
      P_({ pel: [0, 0, 28], lean: .54, twist: -.48, head: [-.2, .25, 0], armL: [.8, .5, .9], armR: [1.4, .85, .9], footL: [2.8, .55, 2.6, 0], footR: [-2.5, .55, 2.6, 0], flap: .55, wingSpread: .65, jaw: .45, tailPh: -.6, dripPh: 0, flare: 1.1 }),
      P_({ pel: [0, 0, 27], lean: .58, twist: -.72, head: [-.22, .35, 0], armL: [.9, .6, 1.1], armR: [1.8, 1.0, .8], footL: [3.2, .6, 2.6, 0], footR: [-2.8, .6, 2.6, 0], flap: .75, wingSpread: .82, jaw: .7, tailPh: -1.1, dripPh: .16, flare: 1.2 }),
      P_({ pel: [3, 0, 29], lean: .64, twist: .58, head: [-.26, -.2, 0], armL: [-.3, .5, .7], armR: [2.1, -.65, .2], footL: [5.5, .5, 2.6, 0], footR: [-3.5, .6, 2.6, 0], flap: .35, wingSpread: .9, jaw: 1, slashArc: 1, tailPh: .4, dripPh: .33, flare: 1.5 }),
      P_({ pel: [4, 0, 29], lean: .66, twist: .78, head: [-.28, -.28, 0], armL: [-.4, .45, .8], armR: [1.5, -.85, .25], footL: [6.0, .5, 2.6, 0], footR: [-3.8, .6, 2.6, 0], flap: .2, wingSpread: .78, jaw: .9, slashArc: .6, tailPh: 1.2, dripPh: .5, flare: 1.6 }),
      P_({ pel: [2, 0, 28], lean: .6, twist: .42, head: [-.24, -.12, 0], armL: [.4, .5, .9], armR: [1.1, -.2, .7], footL: [4.2, .55, 2.6, 0], footR: [-2.8, .55, 2.6, 0], flap: .22, wingSpread: .55, jaw: .45, tailPh: 1.8, dripPh: .66, flare: 1.3 }),
      P_({ pel: [0, 0, 28], lean: .58, twist: .12, head: [-.22, 0, 0], armL: [.7, .48, .95], armR: [.85, .4, .9], footL: [2.6, .55, 2.6, 0], footR: [-2.2, .55, 2.6, 0], flap: .24, wingSpread: .38, jaw: .2, tailPh: 2.1, dripPh: .83, flare: 1.1 }),
    ][i] },
  },
};
export const bakeDemon = (anim, f, k) => bakeFigBox(DEMON.anims[anim].pose(f), DEMON.look, k, ...DEMON.box);

export const ENEMY_IDS = Object.keys(ENEMIES);
export const ENEMY_ANIMS = ['idle', 'walk', 'atk', 'atk2', 'atk3', 'hurt', 'death'];
export const bakeEnemy = (id, anim, f, k) => bakeFig(ENEMIES[id].anims[anim].pose(f), ENEMIES[id].look, k);
