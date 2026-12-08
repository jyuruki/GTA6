import test from 'node:test';
import assert from 'node:assert/strict';
import {createGamepadInput} from '../gamepad.js';

function controller(index = 0, id = 'Xbox Wireless Controller') {
  return {
    mapping: 'standard', connected: true, id, index,
    axes: [0, 0, 0, 0],
    buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))
  };
}
function press(pad, index, value) {
  pad.buttons[index] = {value, pressed: value > .5};
}

test('a first controller button press is available on reveal, once per press', () => {
  const pad = controller();
  let devices = [];
  const input = createGamepadInput(() => devices);
  assert.equal(input.poll(0).connected, false);
  input.reset(); // A prior window focus change cannot consume a new device's reveal press.
  devices = [pad];
  press(pad, 0, 1);
  const first = input.poll(16);
  assert.ok(first.active && first.changed && first.held('south') && first.pressed('south'));
  assert.equal(first.type, 'xbox');
  const held = input.poll(32);
  assert.ok(held.held('south') && !held.pressed('south') && !held.changed);
  press(pad, 0, 0);
  const up = input.poll(48);
  assert.ok(up.released('south') && !up.held('south') && !up.active);
  assert.equal(input.poll(64).released('south'), false);
  assert.equal(first.held('south'), true, 'the earlier snapshot stays stable');
});

test('browser standard mapping supports both families and leaves unknown layouts idle', () => {
  const legacy = controller(0, 'Generic USB'), sony = controller(2, '054C-0CE6-DualSense Wireless Controller');
  legacy.mapping = '';
  let devices = [legacy, null, sony];
  const input = createGamepadInput(() => devices);
  assert.equal(input.poll(0).type, 'playstation');
  devices = [legacy, null, null, controller(3, 'Generic Standard Gamepad')];
  const generic = input.poll(16);
  assert.ok(generic.connected && generic.changed);
  assert.equal(generic.type, 'standard');
  devices = [legacy];
  assert.equal(input.poll(32).connected, false);
  assert.equal(createGamepadInput(() => {throw new Error('gamepads unavailable')}).poll(0).connected, false);
  assert.equal(createGamepadInput(() => undefined).poll(0).connected, false);
});

test('radial analog sticks preserve direction and partial travel; independent triggers have analog travel and hysteresis', () => {
  const pad = controller(), input = createGamepadInput(() => [pad]);
  pad.axes = [.1, .1, -.1, .09];
  press(pad, 6, .02);
  assert.equal(input.poll(0).active, false, 'normal resting drift is idle');
  pad.axes = [.6, -.6, 1, 1];
  press(pad, 6, .24); press(pad, 7, .62);
  let f = input.poll(16);
  assert.ok(f.moveX > .4 && f.moveX < .65 && f.moveX === f.moveY);
  assert.ok(f.lookX > .7 && f.lookY > .7 && Math.abs(Math.hypot(f.lookX, f.lookY)-1) < 1e-8);
  assert.ok(f.throttle > .55 && f.throttle < .65 && f.brake > .19 && f.brake < .25);
  assert.ok(f.pressed('rt') && !f.held('lt'));
  press(pad, 7, .43); f = input.poll(32);
  assert.ok(f.held('rt') && !f.pressed('rt'));
  press(pad, 7, .34); f = input.poll(48);
  assert.ok(f.released('rt') && f.throttle > 0);
  pad.axes = [0, -1, 0, -1];
  assert.equal(input.poll(64).moveY, 1);
  assert.equal(input.poll(80).lookY, -1);
});

test('D-pad and stick navigation repeat on elapsed time, tolerate diagonal jitter and restart after neutral', () => {
  const pad = controller(), input = createGamepadInput(() => [pad]);
  press(pad, 13, 1);
  assert.equal(input.poll(0).nav, 'down');
  assert.equal(input.poll(200).nav, null);
  assert.equal(input.poll(369).nav, null);
  assert.equal(input.poll(370).nav, 'down');
  assert.equal(input.poll(484).nav, null);
  assert.equal(input.poll(485).nav, 'down');
  assert.equal(input.poll(2000).nav, 'down', 'a delayed frame produces one repeat');
  assert.equal(input.poll(2001).nav, null);
  press(pad, 13, 0); input.poll(2100);
  pad.axes = [.9, -.64, 0, 0];
  assert.equal(input.poll(2120).nav, 'right');
  pad.axes = [.73, -.82, 0, 0];
  assert.equal(input.poll(2140).nav, null, 'minor diagonal jitter does not flip the chosen direction');
  pad.axes = [0, -.85, 0, 0];
  assert.equal(input.poll(2160).nav, 'up');
  pad.axes = [0, 0, 0, 0];
  assert.equal(input.poll(2180).nav, null);
  pad.axes = [-1, 0, 0, 0];
  assert.equal(input.poll(2200).nav, 'left');
});

test('reset blocks held buttons, pedals and sticks independently until each returns to neutral', () => {
  const pad = controller(), input = createGamepadInput(() => [pad]);
  press(pad, 0, 1); press(pad, 7, .7); pad.axes = [1, 0, -.6, .7];
  input.poll(0);
  input.reset();
  let f = input.poll(1000);
  assert.ok(!f.pressed('south') && !f.held('south') && !f.active);
  assert.deepEqual([f.throttle, f.moveX, f.lookX, f.nav], [0, 0, 0, null]);
  press(pad, 1, 1);
  assert.ok(input.poll(1016).pressed('east'), 'an unrelated fresh button works immediately');
  press(pad, 0, 0); press(pad, 7, 0); pad.axes = [0, 0, 0, 0]; input.poll(1032);
  press(pad, 0, 1); press(pad, 7, 1); pad.axes = [1, 0, 0, 0];
  f = input.poll(1048);
  assert.ok(f.pressed('south') && f.pressed('rt'));
  assert.deepEqual([f.throttle, f.moveX, f.nav], [1, 1, 'right']);
});

test('disconnect releases the old pad immediately; reconnecting with a held control never replays it', () => {
  const pad = controller(), input = createGamepadInput(() => [pad]);
  press(pad, 4, 1); press(pad, 7, .46);
  input.poll(0);
  pad.connected = false;
  const off = input.poll(16);
  assert.ok(!off.connected && off.changed && off.lostActive && off.released('lb'));
  assert.equal(off.throttle, 0);
  pad.connected = true;
  const reconnect = input.poll(32);
  assert.ok(reconnect.connected && reconnect.changed && !reconnect.active && !reconnect.held('lb'));
  press(pad, 4, 0); press(pad, 7, 0); input.poll(48);
  press(pad, 4, 1);
  assert.ok(input.poll(64).pressed('lb'));
});

test('a second controller takes over on fresh input; held controls on the previous device do not take it back', () => {
  const one = controller(0), two = controller(1, 'DualShock 4');
  const input = createGamepadInput(() => [one, two]);
  assert.equal(input.poll(0).index, 0);
  press(one, 4, 1); padForward(one);
  assert.ok(input.poll(16).pressed('lb'));
  press(two, 0, 1);
  let f = input.poll(32);
  assert.ok(f.index === 1 && f.changed && !f.lostActive && f.pressed('south') && f.released('lb'));
  assert.equal(input.poll(48).index, 1);
  two.connected = false;
  f = input.poll(64);
  assert.ok(f.index === 0 && f.lostActive && !f.held('lb') && !f.active && f.released('south'));
  press(one, 4, 0); one.axes[1] = 0; input.poll(80);
  padForward(one); f = input.poll(96);
  assert.equal(f.moveY, 1);
  assert.equal(f.lostActive, false);
  function padForward(pad) {pad.axes[1] = -1}
});

test('background frames release gameplay controls and suppress input still held on return', () => {
  const pad = controller(), input = createGamepadInput(() => [pad]);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    const document = {hidden: false};
    Object.defineProperty(globalThis, 'document', {configurable: true, value: document});
    press(pad, 6, 1); press(pad, 9, 1); pad.axes = [.7, 0, 0, .9];
    assert.ok(input.poll(0).pressed('menu'));
    document.hidden = true;
    const hidden = input.poll(16);
    assert.ok(!hidden.active && hidden.released('menu') && hidden.released('lt'));
    document.hidden = false;
    const resumed = input.poll(6000);
    assert.ok(resumed.connected && !resumed.active && !resumed.pressed('menu'));
    press(pad, 0, 1);
    assert.ok(input.poll(6016).pressed('south'));
    press(pad, 9, 0); input.poll(6032);
    press(pad, 9, 1);
    assert.ok(input.poll(6048).pressed('menu'));
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else delete globalThis.document;
  }
});

test('leaving a menu or scene suppresses old held inputs and preserves a fresh press on the very next frame', () => {
  const pad = controller(), input = createGamepadInput(() => [pad]);
  press(pad, 0, 1); press(pad, 7, .32); pad.axes[1] = -1;
  input.poll(0);
  input.blockHeld();
  press(pad, 1, 1); press(pad, 7, 1); pad.axes[2] = .9;
  const next = input.poll(16);
  assert.ok(next.pressed('east') && next.lookX > .8, 'fresh commands are immediately available');
  assert.ok(!next.held('south') && !next.held('rt'));
  assert.deepEqual([next.moveY, next.throttle, next.nav], [0, 0, null]);
  press(pad, 0, 0); press(pad, 7, 0); pad.axes[1] = 0; input.poll(32);
  press(pad, 0, 1); press(pad, 7, 1); pad.axes[1] = 1;
  const rearmed = input.poll(48);
  assert.ok(rearmed.pressed('south') && rearmed.pressed('rt'));
  assert.deepEqual([rearmed.throttle, rearmed.moveY, rearmed.nav], [1, -1, 'down']);
});
