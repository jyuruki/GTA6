// Button order is the browser's "standard" mapping, shared by Xbox and PlayStation.
const names = ['south', 'east', 'west', 'north', 'lb', 'rb', 'lt', 'rt',
  'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right', 'home'];
const buttons = Object.fromEntries(names.map((name, index) => [name, 1 << index]));
const dpad = ['up', 'down', 'left', 'right'];

function family(id) {
  if (/dualsense|dualshock|playstation|sony|054c/i.test(id) || /^wireless controller$/i.test(id)) return 'playstation';
  if (/xbox|xinput|microsoft|045e/i.test(id)) return 'xbox';
  return 'standard';
}

function number(value) {
  return Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
}

// A radial dead zone keeps diagonals circular and preserves low-speed control
// immediately outside the resting position.
function stick(axes, index, deadZone) {
  const x = number(axes?.[index]), y = number(axes?.[index + 1]);
  const length = Math.hypot(x, y);
  if (length <= deadZone) return {x: 0, y: 0};
  const scale = (Math.min(1, length) - deadZone) / ((1 - deadZone) * length);
  return {x: x * scale, y: y * scale};
}

function pressure(button) {
  if (typeof button === 'number') return Math.max(0, number(button));
  if (Number.isFinite(button?.value)) return Math.max(0, number(button.value));
  return button?.pressed ? 1 : 0;
}

function trigger(value) {
  return Math.max(0, (value - .04) / .96);
}

function readDevice(pad, previous, resync) {
  let rawButtons = 0;
  for (let i = 0; i < names.length; i++) {
    const button = pad.buttons?.[i], bit = 1 << i;
    const threshold = previous?.rawButtons & bit ? .39 : .51;
    const down = pressure(button) >= threshold || (i !== 6 && i !== 7 && button?.pressed);
    if (down) rawButtons |= bit;
  }
  const move = stick(pad.axes, 0, .18), look = stick(pad.axes, 2, .16);
  const gas = trigger(pressure(pad.buttons?.[7])), brake = trigger(pressure(pad.buttons?.[6]));
  const moving = !!(move.x || move.y), looking = !!(look.x || look.y);
  const blocked = previous?.blocked ?? {};
  // After switching tabs or reconnecting, each held control must return to
  // neutral independently. A stuck trigger cannot lock out the face buttons.
  const state = {
    rawButtons, moving, looking, gas, brake,
    blocked: {
      buttons: (resync ? rawButtons : blocked.buttons || 0) & rawButtons,
      move: moving && (resync || !!blocked.move),
      look: looking && (resync || !!blocked.look),
      gas: gas > 0 && (resync || !!blocked.gas),
      brake: brake > 0 && (resync || !!blocked.brake)
    },
    move, look
  };
  if (state.blocked.gas) state.blocked.buttons |= buttons.rt;
  if (state.blocked.brake) state.blocked.buttons |= buttons.lt;
  const mask = rawButtons & ~state.blocked.buttons;
  state.press = mask & ~(previous?.mask || 0);
  state.mask = mask;
  // Require a deliberate stick deflection for a second pad to take control.
  // Separate thresholds prevent small oscillations from switching pads.
  state.moveIntent = !state.blocked.move && Math.hypot(move.x, move.y) >= (previous?.moveIntent ? .30 : .55);
  state.lookIntent = !state.blocked.look && Math.hypot(look.x, look.y) >= (previous?.lookIntent ? .30 : .55);
  state.intent = !!(state.press || (state.moveIntent && !previous?.moveIntent) || (state.lookIntent && !previous?.lookIntent));
  return state;
}

function stickDirection(x, y, last) {
  const strength = {left: -x, right: x, up: -y, down: y};
  const horizontal = Math.abs(x), vertical = Math.abs(y);
  if (last && strength[last] >= .34 && strength[last] >= .82 * Math.max(horizontal, vertical)) return last;
  if (Math.max(horizontal, vertical) < .53) return null;
  return horizontal > vertical ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
}

function snapshot(index, type, changed, state, released, nav, lostActive = false) {
  const held = state?.mask || 0, pressed = state?.press || 0;
  const move = state && !state.blocked.move ? state.move : null;
  const look = state && !state.blocked.look ? state.look : null;
  const throttle = state && !state.blocked.gas ? state.gas : 0;
  const brake = state && !state.blocked.brake ? state.brake : 0;
  return {
    connected: index !== null, index, type, changed, lostActive, nav,
    active: !!(held || move?.x || move?.y || look?.x || look?.y || throttle || brake),
    moveX: move?.x || 0, moveY: -move?.y || 0, lookX: look?.x || 0, lookY: look?.y || 0, throttle, brake,
    held: name => !!(held & buttons[name]), pressed: name => !!(pressed & buttons[name]),
    released: name => !!(released & buttons[name])
  };
}

const idle = Object.freeze(snapshot(null, 'standard', false, null, 0, null));

export function createGamepadInput(readPads = () => globalThis.navigator?.getGamepads?.()) {
  let devices = new Map(), selected = null, lastButtons = 0;
  let resync = false, navDirection = null, repeatAt = 0;
  const seen = new Set();
  function reset() {
    resync = true;
    navDirection = null;
    lastButtons = 0;
  }

  // UI transitions happen after polling. Suppress only controls observed on
  // the old screen, so the next fresh press belongs to the new screen.
  function blockHeld() {
    navDirection = null;
    lastButtons = 0;
    for (const state of devices.values()) {
      state.blocked.buttons |= state.rawButtons;
      state.blocked.move = state.moving;
      state.blocked.look = state.looking;
      state.blocked.gas = state.gas > 0;
      state.blocked.brake = state.brake > 0;
    }
  }

  function poll(now = performance.now()) {
    if (globalThis.document?.hidden) {
      const released = lastButtons;
      reset();
      return released ? snapshot(null, 'standard', false, null, released, null) : idle;
    }
    let pads;
    try { pads = readPads() } catch { pads = [] }
    let current;
    for (const pad of pads || []) {
      if (!pad || pad.connected === false || pad.mapping !== 'standard') continue;
      current ??= new Map();
      const key = pad.index + ':' + pad.id;
      const previous = devices.get(key);
      const state = readDevice(pad, previous, seen.has(key) && (resync || !previous));
      state.index = pad.index;
      state.type = previous?.type || family(pad.id);
      current.set(key, state);
      seen.add(key);
    }
    if (!current) {
      resync = false;
      if (selected === null) return idle;
      devices.clear();
      selected = null;
      navDirection = null;
      const released = lastButtons;
      lastButtons = 0;
      return snapshot(null, 'standard', true, null, released, null, true);
    }
    resync = false;
    const oldSelected = selected;
    if (!current.get(selected)?.intent) {
      for (const [key, state] of current) {
        if (state.intent) { selected = key; break }
      }
    }
    if (!current.has(selected)) selected = current.keys().next().value;
    const changed = selected !== oldSelected, state = current.get(selected);
    if (changed) navDirection = null;
    // A held control on the alternate pad does not become a new command just
    // because the previous pad disconnected. Fresh actions still take effect.
    const previous = devices.get(selected);
    if (changed && previous && state) {
      state.blocked.buttons |= state.rawButtons & previous.rawButtons;
      state.blocked.move ||= state.moving && previous.moving && (previous.moveIntent || !state.moveIntent);
      state.blocked.look ||= state.looking && previous.looking && (previous.lookIntent || !state.lookIntent);
      state.blocked.gas ||= state.gas > 0 && previous.gas > 0;
      state.blocked.brake ||= state.brake > 0 && previous.brake > 0;
      state.mask &= ~state.blocked.buttons;
      state.press &= state.mask;
    }
    devices = current;
    const mask = state?.mask || 0, released = lastButtons & ~mask;
    lastButtons = mask;

    const direction = dpad.find(name => mask & buttons[name])
      || (!state.blocked.move && stickDirection(state.move.x, state.move.y, navDirection)) || null;
    let nav = null;
    if (direction !== navDirection) {
      navDirection = direction;
      nav = direction;
      repeatAt = now + 370;
    } else if (direction && now >= repeatAt) {
      nav = direction;
      repeatAt = now + 115;
    }
    const lostActive = oldSelected !== null && !current.has(oldSelected);
    return snapshot(state.index, state.type, changed, state, released, nav, lostActive);
  }
  return {poll, reset, blockHeld};
}
