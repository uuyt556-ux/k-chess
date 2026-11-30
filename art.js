/* K체스 — 아트: 기물 SVG, 캐릭터 일러스트, 로고, 테마 */
var KChessArt = (function () {
  'use strict';

  var THEMES = [
    { id: 'wood', name: '클래식 원목', sub: '비자나무 · 월넛', tag: '정통의 품격' },
    { id: 'marble', name: '화이트 마블', sub: '대리석 · 설화석', tag: '고요한 전장' },
    { id: 'bamboo', name: '대나무 숲', sub: '그린 · 아이보리', tag: '맑은 숲의 기운' },
    { id: 'navy', name: '로얄 네이비', sub: '네이비 · 골드', tag: '왕실의 위엄' },
    { id: 'onyx', name: '다크 오닉스', sub: '흑요석 · 백금', tag: '심연의 대국' },
    { id: 'rose', name: '파스텔 로즈', sub: '로즈 · 스톤', tag: '우아한 승부' }
  ];

  /* ---------- 기물 ---------- */
  var BASE = '<path d="M28 84h44c1 5-2 9-6 9H34c-4 0-7-4-6-9z"/>';

  var PIECE_PATHS = {
    p:
      '<circle cx="50" cy="32" r="13"/>' +
      '<path d="M50 43c-2 12-7 19-12 27-3 5-4 9-4 11h32c0-2-1-6-4-11-5-8-10-15-12-27z"/>' +
      '<path d="M31 79h38v4c0 3-2 4-5 4H36c-3 0-5-1-5-4z"/>' + BASE,
    r:
      '<path d="M27 19h10v6h7v-6h12v6h7v-6h10v15l-7 6v27l7 6v7H27v-7l7-6V40l-7-6z"/>' +
      '<path class="hi" d="M36 44h28v27H36z"/>' + BASE,
    n:
      '<path d="M34 88C33 75 37 63 45 54C49 49 52 43 53 36L50 18L46 10C45 7 49 5 51 8L56 20C58 26 61 29 66 31C74 34 81 38 86 43L90 47C91 50 89 52 86 51L80 49C79 54 74 57 68 57C62 61 58 69 58 78C58 82 59 86 61 88Z"/>' +
      '<path d="M46 28c-4 12-6 26-5 40" class="line"/>' +
      '<circle class="eye" cx="76" cy="40" r="2.5"/>' +
      '<circle class="eye" cx="86" cy="46" r="1.4"/>' +
      BASE,
    b:
      '<circle cx="50" cy="12" r="5"/>' +
      '<path d="M50 19c11 8 19 20 19 31 0 10-8 17-19 17s-19-7-19-17c0-11 8-23 19-31z"/>' +
      '<path class="line" d="M50 27v29M45 34h10"/>' +
      '<path d="M36 67h28v5H36z"/>' +
      '<path d="M50 72c-3 5-6 8-9 12h18c-3-4-6-7-9-12z"/>' +
      '<path d="M34 84h32v3c0 3-2 4-5 4H39c-3 0-5-1-5-4z"/>' + BASE,
    q:
      '<circle cx="28" cy="25" r="4.5"/><circle cx="39" cy="18" r="4.5"/><circle cx="50" cy="14" r="4.8"/><circle cx="61" cy="18" r="4.5"/><circle cx="72" cy="25" r="4.5"/>' +
      '<path d="M25 28l8 30c11 6 23 6 34 0l8-30-10 13-6-19-9 12-9-12-6 19z"/>' +
      '<path d="M33 58h34v5H33z"/>' +
      '<path d="M50 63c-4 7-8 11-12 16h24c-4-5-8-9-12-16z"/>' +
      '<path d="M29 81h42v3c0 3-2 5-5 5H34c-3 0-5-2-5-5z"/>' +
      BASE,
    k:
      '<path d="M45 4h10v10h10v9H55v12H45V23H35v-9h10z"/>' +
      '<path d="M22 40c4-10 12-13 19-7l9-8 9 8c7-6 15-3 19 7l-5 22H27z"/>' +
      '<path class="hi" d="M35 42h30v18H35z"/>' +
      '<path d="M30 61h40v5H30z"/>' +
      '<path d="M50 66c-4 7-9 11-13 16h26c-4-5-9-9-13-16z"/>' +
      '<path d="M26 84h48v3c0 3-2 5-5 5H31c-3 0-5-2-5-5z"/>' + BASE
  };

  function pieceSVG(p) {
    var t = p.toLowerCase();
    var white = p === p.toUpperCase();
    return '<svg class="piece-svg ' + (white ? 'pw' : 'pb') + ' t-' + t + '" viewBox="0 0 100 100" aria-hidden="true">' +
      '<g class="body">' + (PIECE_PATHS[t] || '') + '</g></svg>';
  }

  /* ---------- 캐릭터 ---------- */
  var CHARS = [
    {
      id: 'shaman', name: '주술사', full: '주술사 무당', title: '영혼의 목소리', accent: '#3ee6b8',
      quote: '영혼들이 네 수를 지켜보고 있다.',
      desc: '죽은 자의 목소리로 다음 수를 듣는 자. 판 위의 기운을 읽는다.'
    },
    {
      id: 'swordsman', name: '검사', full: '검사 청람', title: '칼날의 계율', accent: '#7fc4ff',
      quote: '한 번의 베기, 단 한 번의 기회.',
      desc: '검을 뽑기 전에 이미 승부를 정하는 냉철한 결투가.'
    },
    {
      id: 'hero', name: '용사', full: '용사 태양', title: '불굴의 선봉', accent: '#ffb057',
      quote: '부러져도 다시 일어선다!',
      desc: '아무리 밀려도 앞으로 나아가는 열정의 전사. 정면 돌파를 즐긴다.'
    },
    {
      id: 'archmage', name: '대마법사', full: '대마법사 아르벨', title: '별의 서고', accent: '#b79bff',
      quote: '모든 수는 이미 별에 적혀 있지.',
      desc: '수백 년의 지혜를 담은 별의 마법사. 판 전체를 한눈에 내려다본다.'
    },
    {
      id: 'assassin', name: '암살자', full: '그림자 암살자 녹스', title: '소리 없는 그림자', accent: '#c07bff',
      quote: '네가 눈치챌 때, 이미 늦었다.',
      desc: '어둠 속에서 급소를 노리는 사냥꾼. 한 수의 함정을 즐긴다.'
    },
    {
      id: 'paladin', name: '성기사', full: '성기사 루멘', title: '빛의 맹세', accent: '#ffd873',
      quote: '빛이 나의 방패가 되리라.',
      desc: '굳건한 신념으로 진형을 지키는 수호자. 흔들리지 않는 수를 둔다.'
    }
  ];

  function charSVG(id, face) {
    var cls = 'char-svg' + (face ? ' face' : '');
    return '<img class="' + cls + '" src="' + id + '.webp" alt="" draggable="false" loading="lazy" decoding="async">';
  }

  /* ---------- 로고 엠블럼 ---------- */
  function emblemSVG() {
    var sword =
      '<g transform="translate(150 150) rotate(44) scale(1.26)">' +
      '<path d="M-7 -128L7 -128L8 34L0 50L-8 34Z" fill="url(#lg_blade)" stroke="#f6e6b6" stroke-width="1.2"/>' +
      '<path d="M0 -120V34" stroke="#b9c3cf" stroke-width="1.6" opacity=".7"/>' +
      '<rect x="-28" y="34" width="56" height="9" rx="4" fill="url(#lg_gold)"/>' +
      '<rect x="-5" y="42" width="10" height="26" rx="4" fill="#3a2a12" stroke="#e8c778" stroke-width="1.4"/>' +
      '<circle cx="0" cy="74" r="7" fill="url(#lg_gold)"/>' +
      '</g>';
    var king =
      '<g transform="translate(90 84) scale(1.2)">' +
      '<path d="M45 4h10v10h10v9H55v12H45V23H35v-9h10z" fill="url(#lg_gold)"/>' +
      '<path d="M22 40c4-10 12-13 19-7l9-8 9 8c7-6 15-3 19 7l-5 22H27z" fill="url(#lg_gold)"/>' +
      '<path d="M30 61h40v5H30z" fill="#f7e6b0" opacity=".85"/>' +
      '<path d="M50 66c-4 7-9 11-13 16h26c-4-5-9-9-13-16z" fill="url(#lg_gold)"/>' +
      '<path d="M26 84h48v4c0 3-2 5-5 5H31c-3 0-5-2-5-5z" fill="url(#lg_gold)"/>' +
      '<path d="M26 84h48v3c0 2-2 4-5 4H31c-3 0-5-2-5-4z" fill="#f2d99b" opacity=".55"/>' +
      '<path d="M50 30v22" stroke="#8a5c18" stroke-width="1.4" opacity=".5"/>' +
      '</g>';
    return '' +
      '<svg class="emblem-svg" viewBox="0 0 300 310" role="img" aria-label="K체스 로고">' +
      '<defs>' +
      '<radialGradient id="lg_halo" cx=".5" cy=".45" r=".55"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset=".6" stop-color="#ffd98a" stop-opacity=".12"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="lg_navy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2f52"/><stop offset=".55" stop-color="#101c33"/><stop offset="1" stop-color="#070d18"/></linearGradient>' +
      '<linearGradient id="lg_gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset=".35" stop-color="#e9c56f"/><stop offset=".7" stop-color="#c2933b"/><stop offset="1" stop-color="#8a5f19"/></linearGradient>' +
      '<linearGradient id="lg_gold2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9ae"/><stop offset=".5" stop-color="#d8ab4e"/><stop offset="1" stop-color="#a5762a"/></linearGradient>' +
      '<linearGradient id="lg_blade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#cfd8e3"/><stop offset="1" stop-color="#7f8b9c"/></linearGradient>' +
      '</defs>' +
      '<circle cx="150" cy="150" r="148" fill="url(#lg_halo)"/>' +
      '<circle cx="150" cy="150" r="139" fill="none" stroke="#d8ab4e" stroke-width="1.2" stroke-dasharray="2 7" opacity=".5"/>' +
      '<circle cx="46" cy="86" r="3" fill="#ffe9ae" opacity=".8"/>' +
      '<circle cx="256" cy="96" r="2.4" fill="#ffe9ae" opacity=".7"/>' +
      '<circle cx="252" cy="216" r="2" fill="#ffe9ae" opacity=".6"/>' +
      '<circle cx="52" cy="222" r="2.4" fill="#ffe9ae" opacity=".5"/>' +
      '<path d="M150 18L268 56V158C268 220 216 266 150 292C84 266 32 220 32 158V56Z" fill="url(#lg_navy)" stroke="url(#lg_gold)" stroke-width="7"/>' +
      '<path d="M150 30L257 64V156C257 212 210 254 150 279C90 254 43 212 43 156V64Z" fill="none" stroke="#e3bd6d" stroke-width="1.6" opacity=".7"/>' +
      '<path d="M150 18L268 56V158C268 220 216 266 150 292C84 266 32 220 32 158V56Z" fill="none" stroke="#fff2c8" stroke-width="1" opacity=".45"/>' +
      '<g opacity=".14" stroke="#9fb4d6" stroke-width="1">' +
      '<path d="M60 104h180M60 134h180M60 164h180M60 194h180"/>' +
      '</g>' +
      '<circle cx="150" cy="150" r="82" fill="#0a1526" opacity=".5"/>' +
      '<circle cx="150" cy="150" r="82" fill="none" stroke="#d8ab4e" stroke-width="1.4" opacity=".55"/>' +
      king +
      '<rect x="74" y="228" width="152" height="24" rx="4" fill="url(#lg_gold)"/>' +
      '<rect x="76" y="230" width="148" height="20" rx="3" fill="none" stroke="#8a5f19" stroke-width="1" opacity=".6"/>' +
      '<text x="150" y="245" text-anchor="middle" font-family="Georgia, serif" font-size="14" font-weight="700" letter-spacing="5.2" fill="#1a2540">K CHESS</text>' +
      '<path d="M150 44l2.2 4.6 5.1.6-3.8 3.5 1.1 5.1-4.6-2.6-4.6 2.6 1.1-5.1-3.8-3.5 5.1-.6z" fill="#ffe9ae" opacity=".95"/>' +
      '</svg>';
  }

  return {
    THEMES: THEMES,
    CHARS: CHARS,
    pieceSVG: pieceSVG,
    charSVG: charSVG,
    emblemSVG: emblemSVG
  };
})();
