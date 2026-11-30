// Standard Gamepad API support (Xbox, PlayStation, Switch Pro, generic USB/BT controllers).
// Polled each frame; feeds edge-triggered actions into `hit`, held triggers into `keys` via `padHeld`,
// and analog/d-pad movement via `move()`. Never clobbers keyboard-held keys.

const DEAD = 0.22, RUN_T = 0.78, TRIG_T = 0.35, NAV_REP = 0.22;

export function initGamepad({ keys, hit, weapons, getWid, setWid, state }) {
  let idx = null, id = '', prev = [];
  const padHeld = new Set();
  const nav = { x: 0, y: 0, tx: 0, ty: 0 };

  const releaseHeld = () => {
    for (const k of padHeld) keys.delete(k);
    padHeld.clear();
    prev = [];
    nav.x = nav.y = 0; nav.tx = nav.ty = 0;
  };

  if (typeof addEventListener === 'function') {
    addEventListener('gamepadconnected', e => {
      if (idx === null) { idx = e.gamepad.index; id = e.gamepad.id || 'Mando'; }
    });
    addEventListener('gamepaddisconnected', e => {
      if (e.gamepad.index === idx) { idx = null; id = ''; releaseHeld(); }
    });
  }

  function activePad() {
    const list = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    if (!list) return null;
    if (idx !== null && list[idx]?.connected) return list[idx];
    for (const gp of list) if (gp?.connected) { idx = gp.index; id = gp.id || 'Mando'; return gp; }
    if (idx !== null) { idx = null; id = ''; releaseHeld(); }
    return null;
  }

  const btn = (gp, i) => {
    const b = gp.buttons?.[i];
    return b ? (b.pressed || b.value > TRIG_T) : false;
  };
  const setHold = (code, on) => {
    if (on) { keys.add(code); padHeld.add(code); }
    else if (padHeld.has(code)) { padHeld.delete(code); keys.delete(code); }
  };

  function poll(dt) {
    const gp = activePad();
    if (!gp) return;
    const S = state();
    const cur = Array.from({ length: 16 }, (_, i) => btn(gp, i));
    const edge = i => cur[i] && !prev[i];

    // Held triggers: LT -> crucifix (KeyF), RT -> run (ShiftLeft)
    const lt = cur[6], rt = cur[7];
    if (edge(6)) hit.add('KeyF');
    setHold('KeyF', lt);
    setHold('ShiftLeft', rt);

    // Face & shoulder buttons
    if (edge(2)) hit.add('PadAtk');                                             // X / □ : attack combo
    if (edge(0)) hit.add(S.paused || S.intro || S.dead ? 'Enter' : 'Space');    // A / ✕ : accept / jump
    if (edge(1)) hit.add(S.paused || S.map || S.gallery ? 'Escape' : 'KeyQ');   // B / ○ : back / roll
    if (edge(3)) hit.add(S.door ? 'KeyE' : 'KeyR');                             // Y / △ : door / pray
    if (edge(8)) hit.add('KeyM');                                               // Select : map
    if (edge(9)) hit.add('Escape');                                             // Start : pause / skip
    if (edge(11)) hit.add('KeyC');                                              // R3 : crouch / slide

    // LB / RB : cycle weapons
    if (edge(4) || edge(5)) {
      const w = getWid();
      const i = Math.max(0, weapons.indexOf(w));
      const next = weapons[(i + (edge(5) ? 1 : weapons.length - 1)) % weapons.length];
      setWid(next);
    }

    // Menu / gallery navigation (D-Pad + left stick with repeat cooldown)
    if (S.paused || S.gallery) {
      const ax = gp.axes?.[0] || 0, ay = gp.axes?.[1] || 0;
      const dx = cur[15] ? 1 : cur[14] ? -1 : (ax > 0.5 ? 1 : ax < -0.5 ? -1 : 0);
      const dy = cur[13] ? 1 : cur[12] ? -1 : (ay > 0.5 ? 1 : ay < -0.5 ? -1 : 0);
      if (dx !== nav.x) { nav.x = dx; nav.tx = 0; if (dx) hit.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); }
      else if (dx) { nav.tx += dt; if (nav.tx >= NAV_REP) { nav.tx = 0; hit.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); } }
      if (dy !== nav.y) { nav.y = dy; nav.ty = 0; if (dy) hit.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); }
      else if (dy) { nav.ty += dt; if (nav.ty >= NAV_REP) { nav.ty = 0; hit.add(dy > 0 ? 'ArrowDown' : 'ArrowUp'); } }
    } else {
      nav.x = nav.y = 0; nav.tx = nav.ty = 0;
    }

    prev = cur;
  }

  function move() {
    const gp = activePad();
    if (!gp) return null;
    const ax = gp.axes?.[0] || 0, ay = gp.axes?.[1] || 0;
    const mag = Math.hypot(ax, ay);
    const runHold = btn(gp, 7) || btn(gp, 10);
    if (mag > DEAD) {
      const s = Math.min(1, (mag - DEAD) / (1 - DEAD));
      return { sx: (ax / mag) * s, sy: (ay / mag) * s, run: mag > RUN_T || runHold };
    }
    const dx = (btn(gp, 15) ? 1 : 0) - (btn(gp, 14) ? 1 : 0);
    const dy = (btn(gp, 13) ? 1 : 0) - (btn(gp, 12) ? 1 : 0);
    if (!dx && !dy) return null;
    const l = Math.hypot(dx, dy);
    return { sx: dx / l, sy: dy / l, run: runHold };
  }

  function rumble(ms = 90, weak = 0.35, strong = 0.25) {
    const gp = activePad();
    try {
      gp?.vibrationActuator?.playEffect?.('dual-rumble', {
        startDelay: 0, duration: ms, weakMagnitude: weak, strongMagnitude: strong,
      });
    } catch {}
  }

  return {
    poll,
    move,
    rumble,
    get connected() { return !!activePad(); },
    get id() { return id; },
  };
}
