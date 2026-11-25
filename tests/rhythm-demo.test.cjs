const test = require('node:test');
const assert = require('node:assert/strict');
const { example, standardize, Recorder, Player, mount } = require('../assets/rhythm-demo.js');

test('normalization keeps every mark and letter boundary but uses standard timing', () => {
  const standard = standardize(example);
  assert.equal(standard.length, example.length);
  assert.deepEqual(standard.filter((_, i) => i % 2 === 0), [360, 120, 360, 120, 360, 360, 120, 360]);
  assert.equal(standard[7], 360);
  assert.notDeepEqual(standard, example);
});

test('recorder preserves actual hold and gap durations without microphone input', () => {
  const r = new Recorder();
  r.press(1000); r.release(1110);
  r.press(1270); r.release(1620);
  assert.deepEqual(r.sample, [110, 160, 350]);
  assert.equal(r.press(1700), true);
  assert.equal(r.press(1800), false);
  r.cancel();
  assert.deepEqual(r.sample, [110, 160, 350]);
});

test('recording rejects oversized or backwards events without damaging the last sample', () => {
  const r = new Recorder();
  r.press(1000); r.release(1100);
  assert.equal(r.press(1000), false);
  assert.equal(r.press(32000), false);
  assert.deepEqual(r.sample, [100]);
  assert.throws(() => standardize([100, -5, 100]), /timing/);
  assert.throws(() => standardize([Infinity]), /timing/);
});

test('stop during audio unlock prevents a late resume from starting a tone', async () => {
  let resume;
  let starts = 0;
  const context = {
    state: 'suspended', currentTime: 0,
    resume: () => new Promise(resolve => { resume = resolve; }),
    createOscillator: () => { starts++; throw Error('must not start'); },
  };
  const player = new Player(() => context);
  const pending = player.play(example);
  player.stop(); resume();
  await pending;
  assert.equal(starts, 0);
});

test('player schedules measured timings, ends cleanly, and stops a previous sample', async () => {
  const events = [];
  const oscillators = [];
  const context = {
    state: 'running', currentTime: 5, destination: {},
    createGain: () => ({ gain: { setValueAtTime: (v, t) => events.push([v, t]), linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }),
    createOscillator: () => {
      const osc = { frequency: { value: 0 }, connect() {}, disconnect() {}, start: t => events.push(['start', t]), stop: t => events.push(['stop', t]), onended: null };
      oscillators.push(osc); return osc;
    },
  };
  const player = new Player(() => context);
  await player.play([110, 160, 350]);
  assert.equal(player.playing, true);
  assert.ok(events.some(([v, t]) => v === 0 && Math.abs(t - 5.13) < .0001));
  await player.play([120]);
  assert.equal(oscillators.length, 2);
  oscillators[0].onended();
  assert.equal(player.playing, true);
  oscillators[1].onended();
  assert.equal(player.playing, false);
});


test('mounted playback ignores an obsolete unlock rejection after a newer sample starts', async () => {
  class Element extends EventTarget {
    constructor() { super(); this.attributes = {}; this.disabled = false; this.textContent = ''; }
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) { return this.attributes[name]; }
  }
  let audio;
  class Audio {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.resumes = 0; audio = this; }
    resume() {
      if (++this.resumes === 1) return new Promise((resolve, reject) => { this.rejectOld = reject; });
      this.state = 'running'; return Promise.resolve();
    }
    createOscillator() { return { frequency: { value: 0 }, connect() {}, disconnect() {}, start() {}, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
  }
  const ids = Object.fromEntries(['rhythm-demo', 'rhythm-key', 'rhythm-original', 'rhythm-standard', 'rhythm-stop', 'rhythm-reset', 'rhythm-status', 'rhythm-pattern'].map(id => [id, new Element()]));
  ids['rhythm-demo'].querySelectorAll = () => ['key', 'original', 'standard', 'stop', 'reset'].map(id => ids['rhythm-' + id]);
  const win = new EventTarget();
  win.AudioContext = Audio;
  win.MutationObserver = class { observe() {} };
  const doc = new EventTarget();
  doc.defaultView = win;
  doc.documentElement = new Element();
  doc.getElementById = id => ids[id];
  mount(doc);
  ids['rhythm-original'].dispatchEvent(new Event('click'));
  ids['rhythm-standard'].dispatchEvent(new Event('click'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ids['rhythm-standard'].getAttribute('aria-pressed'), 'true');
  audio.rejectOld(Error('obsolete unlock failure'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ids['rhythm-standard'].getAttribute('aria-pressed'), 'true');
  assert.match(ids['rhythm-status'].textContent, /Playing/);
  ids['rhythm-stop'].dispatchEvent(new Event('click'));
  assert.equal(ids['rhythm-standard'].getAttribute('aria-pressed'), 'false');
});
