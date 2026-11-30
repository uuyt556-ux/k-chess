/* K체스 — Web Audio 효과음 (외부 파일 없이 합성)
   사운드 디자인: 고급 원목 체스판에 기물을 내려놓는 소리
   · 어택  = 밴드패스 노이즈 버스트(10~18ms, ~1100Hz) → 나무끼리 부딪히는 '탁'
   · 몸통  = 160~230Hz + 360~450Hz 지수 감쇠 공명 → 묵직한 원목 울림
   · 공간  = 짧은 컨볼루션 리버브(1.15s) → 보드 위 잔향
   · 편차  = 매 수마다 ±5% 피치/볼륨 → 기계적 반복감 제거 */
var KChessAudio = (function () {
  'use strict';
  var ctx = null, master = null, noiseBuf = null, muted = false;
  var STORE_KEY = 'kchess.muted';
  var MASTER_VOL = 0.62;
  var WET = 0.20;

  try { muted = localStorage.getItem(STORE_KEY) === '1'; } catch (e) { }

  function rand(a, b) { return a + Math.random() * (b - a); }
  /* ±5% 미세 편차 */
  function jitter() { return 1 + (Math.random() * 2 - 1) * 0.05; }

  /* 짧은 방/판 울림용 임펄스 응답 */
  function makeIR(c, dur, decay) {
    var rate = c.sampleRate, len = Math.max(1, Math.floor(rate * dur));
    var buf = c.createBuffer(2, len, rate);
    var pre = Math.floor(rate * 0.010);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        if (i < pre) { d[i] = 0; continue; }
        var t = (i - pre) / (len - pre);
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_VOL;

    // 출력단 소프트 리미터 — 여러 레이어가 겹쳐도 찌그러지지 않게
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.20;
    comp.connect(ctx.destination);
    master.connect(comp);

    // 원목 보드 위의 짧은 잔향
    try {
      var conv = ctx.createConvolver();
      conv.buffer = makeIR(ctx, 1.15, 4.2);
      var damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 3400;
      var wetGain = ctx.createGain();
      wetGain.gain.value = WET;
      master.connect(conv);
      conv.connect(damp);
      damp.connect(wetGain);
      wetGain.connect(comp);
    } catch (e) { }

    var len = Math.floor(ctx.sampleRate * 0.8);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function now() { return ctx.currentTime; }

  /* ---------- 기본 질감 ---------- */

  /* 노이즈 어택 — 나무끼리 부딪히는 선명한 '탁' */
  function bandNoise(when, freq, dur, vol, q) {
    if (!ctx || !noiseBuf) return;
    var t = Math.max(when, now());
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = rand(0.92, 1.08);
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q || 1.3;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.0016);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, rand(0, 0.35));
    src.stop(t + dur + 0.02);
  }

  /* 공명 — 지수 감쇠하는 나무 몸통 울림 */
  function woodTone(when, freq, dur, vol, type, glide) {
    if (!ctx) return;
    var t = Math.max(when, now());
    var o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq * (glide ? 1.03 : 1), t);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.0025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  /* 원목 착수음 한 번 — 어택 + 저/중역 공명 + 판 울림 */
  function woodStrike(when, o) {
    if (!ctx) return;
    o = o || {};
    var t = Math.max(when, now());
    var amp = o.gain === undefined ? 1 : o.gain;
    var pitch = o.pitch || 1;
    var bright = o.bright === undefined ? 1 : o.bright;
    var freq = (o.freq || rand(176, 202)) * pitch;   // 160~230Hz 저역 공명

    // 1) 어택: 10~18ms 밴드패스 노이즈 (~1100Hz)
    bandNoise(t, 1100 * pitch * rand(0.96, 1.04), rand(0.010, 0.018), 0.30 * amp * bright, 1.2);
    // 2) 나무결 표면의 아주 미세한 고역
    bandNoise(t + 0.0015, rand(2400, 3100), 0.009, 0.055 * amp * bright, 2.2);
    // 3) 저역 몸통 공명 (160~230Hz, 60~85ms)
    woodTone(t + 0.001, freq, rand(0.062, 0.085), 0.42 * amp, 'sine', 0.94);
    // 4) 중역 공명 (360~450Hz)
    woodTone(t + 0.003, freq * rand(2.05, 2.2), rand(0.042, 0.060), 0.15 * amp, 'triangle', 0.90);
    // 5) 판 전체의 낮은 울림
    woodTone(t + 0.008, freq * 0.52, 0.13, 0.10 * amp, 'sine', 0.97);
  }

  /* 벨/차임 — 날카롭지 않은 비화성 배음 */
  var BELL_R = [1, 2.00, 2.98, 4.16];
  var BELL_G = [1, 0.42, 0.20, 0.09];
  var BELL_D = [1, 0.72, 0.50, 0.34];
  function chime(when, freq, dur, vol) {
    if (!ctx) return;
    var t = Math.max(when, now());
    for (var i = 0; i < BELL_R.length; i++) {
      var o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq * BELL_R[i], t);
      var g = ctx.createGain();
      var v = vol * BELL_G[i];
      var d = Math.max(0.05, dur * BELL_D[i]);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.012);      // 부드러운 어택
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + d + 0.03);
    }
  }

  /* 따뜻한 멜로디 톤 — 부드러운 어택 + 하모닉 레이어 (하프/금관 느낌) */
  function warm(when, freq, dur, vol) {
    if (!ctx) return;
    var t = Math.max(when, now());
    var parts = [[1, 'triangle', 1], [2, 'sine', 0.32], [3, 'sine', 0.12], [0.5, 'sine', 0.18]];
    for (var i = 0; i < parts.length; i++) {
      var o = ctx.createOscillator();
      o.type = parts[i][1];
      o.frequency.setValueAtTime(freq * parts[i][0], t);
      var g = ctx.createGain();
      var v = vol * parts[i][2];
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }
  }

  /* ---------- 공개 API ---------- */
  var api = {
    init: init,
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem(STORE_KEY, muted ? '1' : '0'); } catch (e) { }
      if (master) master.gain.value = muted ? 0 : MASTER_VOL;
    },
    toggle: function () { api.setMuted(!muted); return muted; },
    unlock: function () { init(); },

    /* 버튼 — 가볍고 고급스러운 우드 탭 */
    click: function () {
      if (!init() || muted) return;
      var t = now() + 0.001;
      bandNoise(t, rand(1500, 1900), 0.007, 0.13, 2.0);
      woodTone(t, rand(380, 440) * jitter(), 0.040, 0.11, 'triangle', 0.92);
      woodTone(t + 0.002, rand(820, 900), 0.020, 0.035, 'sine', 0.90);
    },

    /* 기물 이동 */
    move: function () {
      if (!init() || muted) return;
      woodStrike(now() + 0.001, { gain: jitter(), pitch: jitter() });
    },

    /* 기물 잡기 — 더 강하고 묵직한 타격 + 35ms 뒤 2차 미세 클릭 */
    capture: function () {
      if (!init() || muted) return;
      var t = now() + 0.001;
      var p = jitter();
      woodStrike(t, { freq: rand(160, 174), gain: 1.15 * jitter(), pitch: p, bright: 1.15 });
      woodTone(t + 0.004, 92, 0.16, 0.20, 'sine', 0.86);              // 깊은 타격
      bandNoise(t + 0.035, rand(1250, 1500), 0.010, 0.10, 1.6);        // 밀려나는 2차 클릭
      woodTone(t + 0.035, rand(300, 340), 0.045, 0.09, 'triangle', 0.90);
    },

    /* 캐슬링 — 킹 착수 → 110ms 뒤 룩 착수 */
    castle: function () {
      if (!init() || muted) return;
      var t = now() + 0.001;
      woodStrike(t, { freq: rand(184, 196), gain: 1.0, pitch: jitter() });
      woodStrike(t + 0.11, { freq: rand(198, 212), gain: 0.82, pitch: jitter() * 1.02 });
    },

    /* 체크 — 착수음을 살짝 보강한 위에 저음 차임(완전5도) */
    check: function () {
      if (!init() || muted) return;
      var t = now() + 0.001;
      woodStrike(t, { freq: rand(168, 180), gain: 0.70, bright: 0.55, pitch: jitter() });
      chime(t + 0.045, 196.00 * jitter(), 1.5, 0.16);   // G3 저음 차임
      chime(t + 0.070, 293.66 * jitter(), 1.3, 0.09);   // D4 완전5도
    },

    /* 프로모션 — 착수음 + 따뜻한 상승 화음 */
    promote: function () {
      if (!init() || muted) return;
      var t = now() + 0.001;
      woodStrike(t, { freq: rand(190, 204), gain: 1.05, pitch: jitter() });
      var notes = [392.00, 523.25, 659.25, 783.99, 1046.50];
      for (var i = 0; i < notes.length; i++) {
        warm(t + 0.045 + i * 0.075, notes[i], 0.55, 0.085);
      }
      chime(t + 0.36, 1046.50, 0.90, 0.05);
    },

    /* 승리 — 부드러운 어택의 팡파르 + 지속 화음 */
    win: function () {
      if (!init() || muted) return;
      var t = now() + 0.002;
      woodStrike(t, { freq: rand(174, 186), gain: 0.95 });
      var seq = [392.00, 493.88, 587.33, 783.99];
      for (var i = 0; i < seq.length; i++) {
        warm(t + 0.04 + i * 0.115, seq[i], 0.60, 0.085);
      }
      var chord = [392.00, 493.88, 587.33, 783.99, 1046.50];
      for (var j = 0; j < chord.length; j++) {
        warm(t + 0.52, chord[j], 1.70, 0.045);
      }
      woodTone(t + 0.52, 196.00, 1.40, 0.07, 'sine', 0.99);
      chime(t + 0.52, 783.99, 1.80, 0.07);
      chime(t + 0.60, 1174.66, 1.50, 0.045);
    },

    /* 패배 — 낮게 가라앉는 따뜻한 마무리음 */
    lose: function () {
      if (!init() || muted) return;
      var t = now() + 0.002;
      woodStrike(t, { freq: rand(160, 172), gain: 0.90, bright: 0.90 });
      var seq = [392.00, 349.23, 293.66, 220.00];
      for (var i = 0; i < seq.length; i++) {
        warm(t + 0.05 + i * 0.22, seq[i], 0.90, 0.080);
      }
      woodTone(t + 0.70, 110.00, 1.60, 0.09, 'sine', 0.99);
      chime(t + 0.66, 220.00, 1.60, 0.05);
    },

    /* 무승부 — 차분하게 정리되는 두 음 */
    draw: function () {
      if (!init() || muted) return;
      var t = now() + 0.002;
      woodStrike(t, { freq: rand(178, 188), gain: 0.85 });
      warm(t + 0.05, 493.88, 0.80, 0.075);
      warm(t + 0.26, 440.00, 1.10, 0.070);
      chime(t + 0.26, 440.00, 1.20, 0.045);
    },

    /* 둘 수 없는 기물 — 어둡고 짧은 두 번의 노크 */
    illegal: function () {
      if (!init() || muted) return;
      var t = now() + 0.001;
      woodStrike(t, { freq: 132, gain: 0.50, bright: 0.35 });
      woodStrike(t + 0.085, { freq: 124, gain: 0.40, bright: 0.30 });
    }
  };
  return api;
})();
