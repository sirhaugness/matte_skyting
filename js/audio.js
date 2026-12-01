/* Enkle lydeffekter laget med WebAudio – ingen lydfiler trengs. */
(function (root) {
  'use strict';
  let ctx = null, master = null, muted = false, noiseBuf = null;

  function init() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function env(g, t0, attack, dur, vol) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
  }

  function tone(o) {
    if (!ctx || muted) return;
    const f = o.f || 440, dur = o.dur || 0.2, vol = o.vol || 0.2, delay = o.delay || 0;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    env(g, t0, 0.01, dur, vol);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.08);
  }

  function noise(o) {
    if (!ctx || muted) return;
    const dur = o.dur || 0.15, vol = o.vol || 0.3, delay = o.delay || 0;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = o.freq || 1500;
    filt.Q.value = o.q || 0.7;
    const g = ctx.createGain();
    env(g, t0, 0.005, dur, vol);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  function bleat(pitch, vol) {
    if (!ctx || muted) return;
    pitch = pitch || 1; vol = vol || 0.22;
    const t0 = ctx.currentTime;
    const dur = 0.55;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(360 * pitch, t0);
    osc.frequency.linearRampToValueAtTime(300 * pitch, t0 + dur);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 26;
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 950; filt.Q.value = 2.5;
    const g = ctx.createGain();
    env(g, t0, 0.04, dur, vol);
    osc.connect(filt); filt.connect(g); g.connect(master);
    osc.start(t0); lfo.start(t0);
    osc.stop(t0 + dur + 0.1); lfo.stop(t0 + dur + 0.1);
  }

  root.Sfx = {
    init: init,
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    setMuted: function (m) { muted = !!m; },
    // o = lydprofil for våpenet (valgfri): { f, to, type, noise, vol }
    shoot: function (o) {
      o = o || {};
      noise({ dur: 0.12, vol: 0.35, freq: o.noise || 2600 });
      tone({ f: o.f || 900, to: o.to || 140, dur: 0.14, type: o.type || 'square', vol: o.vol || 0.1 });
    },
    bleat: bleat,
    happyBleat: function () { bleat(1.25, 0.2); },
    sadBleat: function () { bleat(0.8, 0.2); },
    select: function () { tone({ f: 700, to: 1000, dur: 0.1, type: 'triangle', vol: 0.2 }); },
    deselect: function () { tone({ f: 600, to: 380, dur: 0.1, type: 'triangle', vol: 0.18 }); },
    ding: function () {
      tone({ f: 1318, dur: 0.5, type: 'sine', vol: 0.22 });
      tone({ f: 1976, dur: 0.4, type: 'sine', vol: 0.12 });
    },
    correct: function () {
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone({ f: f, dur: 0.22, type: 'triangle', vol: 0.22, delay: i * 0.08 });
      });
    },
    wrong: function () {
      tone({ f: 220, to: 110, dur: 0.3, type: 'sawtooth', vol: 0.14 });
    },
    thud: function () {
      noise({ dur: 0.2, vol: 0.5, freq: 170, q: 0.5 });
      tone({ f: 95, to: 38, dur: 0.24, type: 'sine', vol: 0.35 });
    },
    whoosh: function () { noise({ dur: 0.2, vol: 0.2, freq: 1700, q: 0.4 }); },
    snort: function () { noise({ dur: 0.28, vol: 0.28, freq: 650, q: 0.6 }); tone({ f: 120, to: 70, dur: 0.25, type: 'sawtooth', vol: 0.08 }); },
    fall: function () { tone({ f: 640, to: 70, dur: 1.0, type: 'triangle', vol: 0.2 }); },
    coin: function () {
      tone({ f: 1568, dur: 0.12, type: 'square', vol: 0.08 });
      tone({ f: 2093, dur: 0.22, type: 'square', vol: 0.08, delay: 0.07 });
    },
    fanfare: function () {
      const seq = [523, 523, 523, 659, 784, 659, 784, 1047];
      const len = [0.12, 0.12, 0.12, 0.2, 0.2, 0.2, 0.2, 0.6];
      let t = 0;
      seq.forEach(function (f, i) {
        tone({ f: f, dur: len[i] + 0.1, type: 'triangle', vol: 0.22, delay: t });
        t += len[i] + 0.05;
      });
    }
  };
})(window);
