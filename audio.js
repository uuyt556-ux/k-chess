/* K체스 — Web Audio 효과음 (외부 파일 없이 합성) */
var KChessAudio = (function () {
  'use strict';
  var ctx = null, master = null, noiseBuf = null, muted = false;
  var STORE_KEY = 'kchess.muted';

  try { muted = localStorage.getItem(STORE_KEY) === '1'; } catch (e) { }

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    // 노이즈 버퍼 1초
    var len = Math.floor(ctx.sampleRate * 0.6);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function now() { return ctx.currentTime; }

  function tone(freq, dur, type, vol, when, opt) {
    if (!ctx || muted) return;
    opt = opt || {};
    var t = (when || now()) + (opt.delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opt.slideTo) o.frequency.exponentialRampToValueAtTime(opt.slideTo, t + dur);
    var v = (vol === undefined ? 0.2 : vol);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (opt.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, filterFreq, vol, when, type) {
    if (!ctx || muted || !noiseBuf) return;
    var t = when || now();
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter();
    f.type = type || 'lowpass';
    f.frequency.setValueAtTime(filterFreq || 1400, t);
    f.Q.value = 0.8;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol === undefined ? 0.25 : vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  var api = {
    init: init,
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem(STORE_KEY, muted ? '1' : '0'); } catch (e) { }
      if (master) master.gain.value = muted ? 0 : 0.55;
    },
    toggle: function () { api.setMuted(!muted); return muted; },
    unlock: function () { init(); },
    click: function () {
      init(); var t = now();
      tone(1180, 0.05, 'triangle', 0.09, t);
      tone(1760, 0.045, 'sine', 0.05, t + 0.015);
    },
    move: function () {
      init(); var t = now();
      noise(0.055, 1100, 0.20, t);
      tone(196, 0.10, 'sine', 0.22, t, { slideTo: 120 });
      tone(392, 0.05, 'triangle', 0.05, t);
    },
    capture: function () {
      init(); var t = now();
      noise(0.10, 700, 0.34, t);
      tone(110, 0.16, 'sine', 0.30, t, { slideTo: 62 });
      tone(880, 0.05, 'square', 0.05, t + 0.01);
      noise(0.06, 3200, 0.10, t + 0.02, 'highpass');
    },
    check: function () {
      init(); var t = now();
      tone(740, 0.16, 'triangle', 0.16, t);
      tone(622, 0.28, 'triangle', 0.16, t + 0.14);
      tone(740, 0.20, 'sine', 0.08, t + 0.30);
    },
    castle: function () {
      init(); var t = now();
      noise(0.06, 1000, 0.22, t);
      tone(180, 0.09, 'sine', 0.18, t);
      noise(0.06, 1000, 0.22, t + 0.11);
      tone(180, 0.09, 'sine', 0.18, t + 0.11);
    },
    promote: function () {
      init(); var t = now();
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], 0.26, 'triangle', 0.13, t + i * 0.075);
        tone(notes[i] * 2, 0.18, 'sine', 0.04, t + i * 0.075);
      }
    },
    win: function () {
      init(); var t = now();
      var seq = [392, 523.25, 659.25, 783.99, 1046.5];
      var dur = [0.14, 0.14, 0.14, 0.16, 0.7];
      var time = t;
      for (var i = 0; i < seq.length; i++) {
        tone(seq[i], dur[i], 'sawtooth', 0.10, time);
        tone(seq[i] / 2, dur[i], 'triangle', 0.10, time);
        time += dur[i] * 0.92;
      }
      tone(1568, 0.9, 'sine', 0.06, time - 0.5);
      noise(0.5, 2600, 0.05, time - 0.5, 'highpass');
    },
    lose: function () {
      init(); var t = now();
      var seq = [392, 349.23, 293.66, 220];
      for (var i = 0; i < seq.length; i++) {
        tone(seq[i], 0.34, 'triangle', 0.13, t + i * 0.20);
        tone(seq[i] / 2, 0.34, 'sine', 0.10, t + i * 0.20);
      }
      noise(0.4, 500, 0.10, t + 0.6);
    },
    draw: function () {
      init(); var t = now();
      tone(493.88, 0.3, 'triangle', 0.11, t);
      tone(440, 0.5, 'triangle', 0.11, t + 0.22);
    },
    illegal: function () {
      init(); var t = now();
      tone(150, 0.09, 'square', 0.06, t);
      tone(130, 0.09, 'square', 0.06, t + 0.08);
    }
  };
  return api;
})();
