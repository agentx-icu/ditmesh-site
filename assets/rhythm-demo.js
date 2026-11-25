/* Local timing demo. No microphone, storage, network or Tox connection. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.DitMeshRhythm = api; api.mount(root.document); }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // An illustrative CQ pattern, not a recording attributed to a person.
  const example = Object.freeze([350, 130, 90, 130, 370, 120, 100, 470,
    400, 100, 350, 110, 110, 100, 340]);
  const limitMs = 30000;

  function validate(sample) {
    if (!Array.isArray(sample) || !sample.length || sample.length > 31 ||
        sample.length % 2 !== 1 ||
        sample.some(ms => !Number.isFinite(ms) || ms <= 0) ||
        sample.reduce((sum, ms) => sum + ms, 0) > limitMs) {
      throw new Error('Invalid or oversized timing sample');
    }
  }

  function standardize(sample) {
    validate(sample);
    return sample.map((ms, i) => i % 2 === 0
      ? (ms < 240 ? 120 : 360)
      : (ms < 240 ? 120 : ms < 600 ? 360 : 840));
  }

  class Recorder {
    constructor() { this.reset(); }
    reset() { this.sample = []; this.down = null; this.up = null; }
    press(now) {
      if (this.down !== null || !Number.isFinite(now) || now < 0 ||
          this.sample.length >= 31 ||
          (this.up !== null && (now < this.up || now - this.up >= limitMs))) return false;
      this.down = now;
      return true;
    }
    release(now) {
      if (this.down === null) return false;
      const down = this.down;
      this.down = null;
      const next = [...this.sample];
      if (this.up !== null) next.push(down - this.up);
      next.push(now - down);
      try { validate(next); } catch (_) { return false; }
      this.sample = next;
      this.up = now;
      return true;
    }
    cancel() { this.down = null; }
  }

  class Player {
    constructor(contextFactory, onChange = () => {}) {
      this.factory = contextFactory;
      this.onChange = onChange;
      this.context = null;
      this.tone = null;
      this.gain = null;
      this.request = 0;
      this.playing = false;
    }
    stop() {
      this.request++;
      if (this.gain && this.context) {
        this.gain.gain.cancelScheduledValues(0);
        this.gain.gain.setValueAtTime(0, this.context.currentTime);
      }
      if (this.tone) {
        try { this.tone.stop(); } catch (_) { /* Already ended. */ }
        this.tone.disconnect();
      }
      if (this.gain) this.gain.disconnect();
      this.tone = this.gain = null;
      this.playing = false;
      this.onChange(false);
    }
    async play(sample) {
      validate(sample);
      this.stop();
      const request = this.request;
      const context = this.context || (this.context = this.factory());
      if (!context) throw new Error('Audio is unavailable');
      if (context.state === 'suspended') await context.resume();
      if (request !== this.request) return;
      if (context.state !== 'running') throw new Error('Audio is unavailable');
      const tone = context.createOscillator();
      const gain = context.createGain();
      this.tone = tone; this.gain = gain;
      tone.frequency.value = 600;
      tone.connect(gain); gain.connect(context.destination);
      let at = context.currentTime + .02;
      gain.gain.setValueAtTime(0, context.currentTime);
      sample.forEach((ms, i) => {
        const end = at + ms / 1000;
        if (i % 2 === 0) {
          const ramp = Math.min(.004, ms / 4000);
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(.14, at + ramp);
          gain.gain.setValueAtTime(.14, end - ramp);
          gain.gain.linearRampToValueAtTime(0, end);
        }
        gain.gain.setValueAtTime(0, end);
        at = end;
      });
      tone.onended = () => {
        tone.disconnect(); gain.disconnect();
        if (request !== this.request) return;
        this.tone = this.gain = null;
        this.playing = false;
        this.onChange(false);
      };
      this.playing = true;
      this.onChange(true);
      tone.start(context.currentTime + .02);
      tone.stop(at + .02);
    }
    dispose() {
      this.stop();
      if (this.context && this.context.close) this.context.close().catch(() => {});
      this.context = null;
    }
  }

  function mount(doc) {
    const box = doc && doc.getElementById('rhythm-demo');
    if (!box) return;
    const win = doc.defaultView;
    const key = doc.getElementById('rhythm-key');
    const original = doc.getElementById('rhythm-original');
    const standard = doc.getElementById('rhythm-standard');
    const stop = doc.getElementById('rhythm-stop');
    const reset = doc.getElementById('rhythm-reset');
    const status = doc.getElementById('rhythm-status');
    const pattern = doc.getElementById('rhythm-pattern');
    const recorder = new Recorder();
    let message = 'example';
    let source = null;
    const messages = {
      example: ['Illustrative CQ sample. Record below to compare your own timing.', '当前为 CQ 节奏示例。可在下方拍发，比较自己的真实时序。'],
      recorded: ['Your timing sample is ready. It stays in this tab.', '你的时序已记录，只保留在当前标签页。'],
      playing: ['Playing. Stop or press Escape to end.', '正在播放。可点停止或按 Escape 结束。'],
      held: ['Key down. Release to finish this mark.', '电键按下中，松开即可完成当前点或划。'],
      limit: ['Keep the sample under 30 seconds and 16 marks. Clear to try again.', '样本最多 30 秒、16 个点划。清除后可重新拍发。'],
      unavailable: ['Audio could not start. Check browser audio permissions and try again.', '声音未能启动，请检查浏览器声音权限后重试。']
    };
    const sample = () => recorder.sample.length ? recorder.sample : example;
    const render = () => {
      const zh = doc.documentElement.getAttribute('data-lang') === 'zh';
      status.textContent = messages[message][zh ? 1 : 0];
      pattern.textContent = sample().map((ms, i) => i % 2 === 0
        ? (ms < 240 ? '·' : '−') : (ms < 240 ? ' ' : ms < 600 ? '   ' : ' / ')).join('');
      key.setAttribute('aria-pressed', source === 'pointer' || source === 'keyboard' ? 'true' : 'false');
    };
    const player = new Player(() => {
      const Audio = win.AudioContext || win.webkitAudioContext;
      return Audio ? new Audio() : null;
    }, playing => {
      stop.disabled = !playing;
      original.setAttribute('aria-pressed', playing && source === 'original' ? 'true' : 'false');
      standard.setAttribute('aria-pressed', playing && source === 'standard' ? 'true' : 'false');
      if (!playing && message === 'playing') {
        message = recorder.sample.length ? 'recorded' : 'example';
      }
      render();
    });
    const release = () => {
      if (source !== 'pointer' && source !== 'keyboard') return;
      source = null;
      message = recorder.release(win.performance.now()) ? 'recorded' : 'limit';
      render();
    };
    const cancel = () => {
      recorder.cancel(); source = null; player.stop();
      message = recorder.sample.length ? 'recorded' : 'example'; render();
    };
    const press = type => {
      if (source === 'pointer' || source === 'keyboard') return;
      player.stop();
      source = recorder.press(win.performance.now()) ? type : null;
      message = source ? 'held' : 'limit'; render();
    };
    key.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault(); key.focus(); key.setPointerCapture(event.pointerId); press('pointer');
    });
    key.addEventListener('pointerup', release);
    key.addEventListener('pointercancel', cancel);
    key.addEventListener('lostpointercapture', () => { if (source === 'pointer') cancel(); });
    key.addEventListener('keydown', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault(); if (!event.repeat) press('keyboard');
    });
    key.addEventListener('keyup', event => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault(); release();
    });
    key.addEventListener('blur', () => { if (source === 'keyboard') cancel(); });
    const play = kind => {
      recorder.cancel(); source = kind;
      const pending = player.play(kind === 'original' ? sample() : standardize(sample()));
      const request = player.request;
      stop.disabled = false;
      pending.then(() => {
        if (request !== player.request || !player.playing) return;
        message = 'playing'; render();
      }).catch(() => {
        if (request !== player.request) return;
        player.stop(); message = 'unavailable'; render();
      });
    };
    original.addEventListener('click', () => play('original'));
    standard.addEventListener('click', () => play('standard'));
    stop.addEventListener('click', cancel);
    reset.addEventListener('click', () => { cancel(); recorder.reset(); message = 'example'; render(); });
    doc.addEventListener('keydown', event => { if (event.key === 'Escape') cancel(); });
    win.addEventListener('blur', cancel);
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) cancel(); });
    win.addEventListener('pagehide', () => { cancel(); player.dispose(); });
    new win.MutationObserver(render).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
    box.querySelectorAll('button').forEach(button => { button.disabled = false; });
    stop.disabled = true;
    render();
  }

  return { example, standardize, Recorder, Player, mount };
});
