/* K체스 — 화면/대국 진행 */
(function () {
  'use strict';
  var E = KChessEngine, AI = KChessAI, ART = KChessArt, SND = KChessAudio;

  var $ = function (id) { return document.getElementById(id); };
  var FILES = 'abcdefgh';
  var INIT_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  var STORE = 'kchess.prefs.v1';

  var App = {
    mode: 'ai',
    level: 'medium',
    myChar: 'shaman',
    oppChar: 'swordsman',
    theme: 'wood',
    humanColor: 'w',
    st: null,
    legal: [],
    selected: null,
    busy: false,
    over: false,
    result: null,
    lastMove: null,
    promoPending: null,
    history: []
  };

  /* ---------- 설정 저장 ---------- */
  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(STORE) || '{}');
      if (p.mode) App.mode = p.mode;
      if (p.level) App.level = p.level;
      if (p.myChar) App.myChar = p.myChar;
      if (p.oppChar) App.oppChar = p.oppChar;
      if (p.theme) App.theme = p.theme;
    } catch (e) { }
  }
  function savePrefs() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        mode: App.mode, level: App.level, myChar: App.myChar, oppChar: App.oppChar, theme: App.theme
      }));
    } catch (e) { }
  }
  function charById(id) {
    for (var i = 0; i < ART.CHARS.length; i++) if (ART.CHARS[i].id === id) return ART.CHARS[i];
    return ART.CHARS[0];
  }
  function themeById(id) {
    for (var i = 0; i < ART.THEMES.length; i++) if (ART.THEMES[i].id === id) return ART.THEMES[i];
    return ART.THEMES[0];
  }
  function levelLabel() {
    return App.mode === 'pvp' ? '2인 대전' : ({ easy: 'AI · 초급', medium: 'AI · 중급', hard: 'AI · 고급' })[App.level];
  }

  /* ---------- 화면 전환 ---------- */
  function show(id) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) screens[i].classList.toggle('is-active', screens[i].id === id);
    window.scrollTo(0, 0);
    var sc = document.querySelector('#screen-setup .setup-scroll');
    if (id === 'screen-setup' && sc) sc.scrollTop = 0;
  }

  /* ---------- 준비 화면 ---------- */
  function renderSetup() {
    // 모드
    var chips = document.querySelectorAll('#modeRow .mode-chip');
    for (var i = 0; i < chips.length; i++) {
      var c = chips[i];
      var on = App.mode === 'pvp' ? c.dataset.mode === 'pvp' : (c.dataset.mode === 'ai' && c.dataset.level === App.level);
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    // 캐릭터
    var grid = $('charGrid');
    grid.innerHTML = ART.CHARS.map(function (ch) {
      var on = ch.id === App.myChar;
      return '<button type="button" class="char-card' + (on ? ' is-on' : '') + '" data-char="' + ch.id + '" role="option" aria-selected="' + on + '" aria-label="' + ch.full + ' 선택">' +
        ART.charSVG(ch.id) +
        '<span class="char-meta"><b>' + ch.name + '</b><small>' + ch.title + '</small></span>' +
        '</button>';
    }).join('');
    // 상대
    var row = $('oppRow');
    row.innerHTML = ART.CHARS.map(function (ch) {
      var on = ch.id === App.oppChar;
      return '<button type="button" class="opp-chip' + (on ? ' is-on' : '') + '" data-opp="' + ch.id + '" role="option" aria-selected="' + on + '" aria-label="상대 ' + ch.full + '">' +
        '<span class="opp-face">' + ART.charSVG(ch.id, true) + '</span><span>' + ch.name + '</span>' +
        '</button>';
    }).join('');
    // 테마
    var tr = $('themeRow');
    tr.innerHTML = ART.THEMES.map(function (t) {
      return '<button type="button" class="theme-card' + (t.id === App.theme ? ' is-on' : '') + '" data-theme-card="' + t.id + '" role="option" aria-selected="' + (t.id === App.theme) + '">' +
        '<span class="t-prev" data-theme="' + t.id + '">' + prevTiles() + '</span>' +
        '<span class="t-name">' + t.name + '</span><span class="t-sub">' + t.sub + '</span>' +
        '</button>';
    }).join('');
    renderSpotlight();
    updateSummary();
  }

  function prevTiles() {
    var s = '';
    for (var i = 0; i < 16; i++) {
      var r = i >> 2, f = i & 3;
      s += '<i class="' + (((r + f) % 2 === 0) ? 'light' : 'dark') + '"></i>';
    }
    return s;
  }

  function renderSpotlight() {
    var ch = charById(App.myChar);
    var el = $('charSpotlight');
    el.style.setProperty('--acc', ch.accent);
    el.innerHTML = '<span class="cs-accent"></span><div class="cs-body">' +
      '<b>' + ch.full + ' <span>' + ch.title + '</span></b>' +
      '<p>' + ch.desc + '</p>' +
      '<p class="cs-quote">“' + ch.quote + '”</p></div>';
  }

  function updateSummary() {
    var ch = charById(App.myChar), oc = charById(App.oppChar), th = themeById(App.theme);
    $('setupSummary').textContent = levelLabel() + ' · ' + th.name + ' · ' + ch.name + ' vs ' + (App.mode === 'pvp' ? oc.name : oc.name + '(AI)');
    $('oppCharNote').textContent = App.mode === 'pvp'
      ? '흑 기물을 맡을 두 번째 대가를 고르세요.'
      : 'AI가 이 캐릭터로 나옵니다. 원하면 바꿀 수 있어요.';
  }

  /* ---------- 판 ---------- */
  function buildBoard() {
    var board = $('board');
    var html = '';
    for (var i = 0; i < 64; i++) {
      var r = i >> 3, f = i & 7;
      var dark = (r + f) % 2 === 1;
      html += '<div class="sq ' + (dark ? 'dark' : 'light') + '" data-sq="' + i + '" role="gridcell"></div>';
    }
    board.innerHTML = html;
    // 좌표 눈금 (프레임 여백에 표시)
    var frame = board.parentElement;
    var old = frame.querySelectorAll('.coord-rail');
    for (var k = 0; k < old.length; k++) old[k].remove();
    var filesHtml = '', ranksHtml = '';
    for (var n = 0; n < 8; n++) {
      filesHtml += '<span>' + FILES[n] + '</span>';
      ranksHtml += '<span>' + (8 - n) + '</span>';
    }
    frame.insertAdjacentHTML('beforeend', '<div class="coord-rail files" aria-hidden="true">' + filesHtml + '</div>');
    frame.insertAdjacentHTML('beforeend', '<div class="coord-rail ranks" aria-hidden="true">' + ranksHtml + '</div>');
    board.addEventListener('click', onBoardClick);
  }

  function onBoardClick(e) {
    if (!App.st || App.over || App.busy) return;
    if (App.mode === 'ai' && App.st.turn !== App.humanColor) return;
    var sqEl = e.target.closest ? e.target.closest('.sq') : null;
    if (!sqEl) return;
    var i = parseInt(sqEl.dataset.sq, 10);
    handleSquare(i);
  }

  function handleSquare(i) {
    var st = App.st;
    var p = st.board[i];
    if (App.selected !== null) {
      var moves = App.legal.filter(function (m) { return m.from === App.selected && m.to === i; });
      if (moves.length) {
        if (moves[0].promo) { openPromotion(moves); return; }
        doMove(moves[0]);
        return;
      }
      if (p && E.colorOf(p) === st.turn) {
        selectSquare(i);
        SND.click();
        return;
      }
      if (p) { SND.illegal(); toast('그 기물은 지금 움직일 수 없어요.'); }
      clearSelection();
      return;
    }
    if (p && E.colorOf(p) === st.turn) {
      selectSquare(i);
      SND.click();
      return;
    }
    if (p) toast('상대 기물입니다. 내 기물을 먼저 고르세요.');
  }

  function selectSquare(i) {
    App.selected = i;
    render();
  }

  function clearSelection() {
    App.selected = null;
    render();
  }

  function render() {
    var st = App.st;
    if (!st) return;
    var lm = App.lastMove;
    var inCheck = E.inCheck(st, st.turn);
    var checkSq = inCheck ? E.findKing(st.board, st.turn) : -1;
    App.legal = E.legalMoves(st, st.turn);
    var legalTo = {};
    if (App.selected !== null) {
      for (var k = 0; k < App.legal.length; k++) {
        if (App.legal[k].from === App.selected) legalTo[App.legal[k].to] = true;
      }
    }
    var board = $('board');
    var squares = board.children;
    for (var i = 0; i < 64; i++) {
      var sq = squares[i];
      var r = i >> 3, f = i & 7;
      var cls = 'sq ' + ((r + f) % 2 === 1 ? 'dark' : 'light');
      if (lm && (i === lm.from || i === lm.to)) cls += ' last';
      if (App.selected === i) cls += ' sel';
      if (legalTo[i]) cls += ' legal';
      if (st.board[i]) cls += ' has-piece';
      if (i === checkSq) cls += ' check';
      if (lm && i === lm.to) cls += ' just-moved';
      sq.className = cls;
      var inner = '';
      if (st.board[i]) inner += ART.pieceSVG(st.board[i]);
      sq.innerHTML = inner;
      var label = E.sqName(i) + (st.board[i] ? ' ' + st.board[i] : '');
      sq.setAttribute('aria-label', label);
    }
    updatePanels();
  }

  /* ---------- 정보 패널 ---------- */
  function missingPieces(color) {
    var st = App.st, cur = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    for (var i = 0; i < 64; i++) {
      var p = st.board[i];
      if (!p) continue;
      if (E.colorOf(p) !== color) continue;
      var t = p.toLowerCase();
      if (cur[t] !== undefined) cur[t]++;
    }
    var out = [];
    ['q', 'r', 'b', 'n', 'p'].forEach(function (t) {
      var n = INIT_COUNT[t] - cur[t];
      for (var j = 0; j < n; j++) out.push(t);
    });
    return out;
  }

  function capsHTML(pieces, color) {
    if (!pieces.length) return '<span class="cap-none">잡은 기물 없음</span>';
    return pieces.map(function (t) {
      var p = color === 'w' ? t.toUpperCase() : t;
      return '<span class="cap-p">' + ART.pieceSVG(p) + '</span>';
    }).join('');
  }

  function updatePanels() {
    var st = App.st;
    var mat = E.material(st.board);
    var myColor = App.humanColor;
    if (App.mode === 'pvp') {
      $('meName').textContent = charById(App.myChar).name;
      $('meTitle').textContent = '백 · ' + charById(App.myChar).title;
      $('oppName').textContent = charById(App.oppChar).name;
      $('oppTitle').textContent = '흑 · ' + charById(App.oppChar).title;
    } else {
      $('meName').textContent = charById(App.myChar).full;
      $('meTitle').textContent = charById(App.myChar).title;
      $('oppName').textContent = charById(App.oppChar).full + ' (AI)';
      $('oppTitle').textContent = charById(App.oppChar).title;
    }
    // 잡은 기물: 내가 잡은 것 = 상대 색이 사라진 것
    var oppColor = myColor === 'w' ? 'b' : 'w';
    $('meCaps').innerHTML = capsHTML(missingPieces(oppColor), oppColor);
    $('oppCaps').innerHTML = capsHTML(missingPieces(myColor), myColor);
    var myAdv = myColor === 'w' ? mat.diff : -mat.diff;
    $('meScore').textContent = myAdv > 0 ? '+' + (myAdv / 100).toFixed(myAdv % 100 === 0 ? 0 : 1) : (myAdv < 0 ? (myAdv / 100).toFixed(1) : '±0');
    $('meScore').className = 'pb-score' + (myAdv < 0 ? ' neg' : '');
    $('oppScore').textContent = myAdv < 0 ? '+' + (-myAdv / 100).toFixed(-myAdv % 100 === 0 ? 0 : 1) : (myAdv > 0 ? (myAdv / 100).toFixed(1) : '±0');
    $('oppScore').className = 'pb-score' + (myAdv > 0 ? ' neg' : '');

    var myTurn = st.turn === myColor;
    $('meBar').classList.toggle('is-turn', myTurn);
    $('oppBar').classList.toggle('is-turn', !myTurn);

    if (App.mode === 'pvp') {
      $('turnText').textContent = (st.turn === 'w' ? '백' : '흑') + '의 차례';
    } else {
      $('turnText').textContent = myTurn ? '내 차례' : '상대(AI) 차례';
    }
    var hint = '기물을 눌러 이동하세요';
    if (E.inCheck(st, st.turn)) hint = '체크! 왕을 지켜야 합니다';
    if (App.busy) hint = '상대가 수를 읽고 있습니다';
    $('turnHint').textContent = hint;
    $('turnDot').className = 'turn-dot' + (st.turn === 'b' ? ' black' : '');

    if (mat.diff === 0) $('materialText').textContent = '동점';
    else if (mat.diff > 0) $('materialText').textContent = '백 +' + (mat.diff / 100).toFixed(mat.diff % 100 === 0 ? 0 : 1);
    else $('materialText').textContent = '흑 +' + (-mat.diff / 100).toFixed(-mat.diff % 100 === 0 ? 0 : 1);
    var pct = 50 + Math.max(-44, Math.min(44, mat.diff / 18));
    $('evalFill').style.width = pct + '%';

    // 기보
    var hist = st.history;
    var list = $('movesList');
    var html = '';
    for (var i = 0; i < hist.length; i += 2) {
      html += '<li class="mv-no">' + (i / 2 + 1) + '.</li>';
      html += '<li class="mv' + (i === hist.length - 1 ? ' is-last' : '') + '">' + hist[i].san + '</li>';
      html += '<li class="mv' + (i + 1 === hist.length - 1 ? ' is-last' : '') + '">' + (hist[i + 1] ? hist[i + 1].san : '') + '</li>';
    }
    list.innerHTML = html;
    $('moveCount').textContent = hist.length + '수';
    $('movesEmpty').classList.toggle('hide', hist.length > 0);
    if (list.lastElementChild) {
      var panel = list.parentElement;
      if (panel.scrollHeight > 200) list.scrollTop = list.scrollHeight;
    }
    $('btnUndo').classList.toggle('is-off', !hist.length || App.busy);
  }

  /* ---------- 수 두기 ---------- */
  function doMove(m) {
    var st = App.st;
    var isCap = !!m.captured || m.ep;
    var san = E.applyMove(st, m);
    App.lastMove = m;
    App.selected = null;
    App.history = st.history;

    if (isCap) SND.capture();
    else if (m.castle) SND.castle();
    else if (m.promo) SND.promote();
    else SND.move();

    render();
    var s = E.status(st);
    if (s.check && !s.over) setTimeout(function () { SND.check(); }, 120);
    if (s.over) { endGame(s); return; }
    if (s.check) toast('체크!');
    if (App.mode === 'ai' && st.turn !== App.humanColor) aiTurn();
  }

  function aiTurn() {
    if (App.over) return;
    App.busy = true;
    $('boardThink').classList.add('show');
    updatePanels();
    setTimeout(function () {
      var res = AI.bestMove(App.st, App.level);
      App.busy = false;
      $('boardThink').classList.remove('show');
      if (!res || !res.move) {
        var s = E.status(App.st);
        if (s.over) endGame(s);
        else render();
        return;
      }
      doMove(res.move);
    }, 90);
  }

  /* ---------- 승급 ---------- */
  function openPromotion(moves) {
    App.promoPending = moves;
    var grid = $('promoGrid');
    var color = App.st.turn;
    var names = { q: '퀸', r: '룩', b: '비숍', n: '나이트' };
    grid.innerHTML = ['q', 'r', 'b', 'n'].map(function (t) {
      var p = color === 'w' ? t.toUpperCase() : t;
      return '<button type="button" class="promo-btn" data-promo="' + t + '">' + ART.pieceSVG(p) + '<span>' + names[t] + '</span></button>';
    }).join('');
    $('promoModal').classList.add('show');
  }
  function closePromotion() {
    $('promoModal').classList.remove('show');
    App.promoPending = null;
  }

  /* ---------- 결과 ---------- */
  function endGame(s) {
    App.over = true;
    App.busy = false;
    App.result = s;
    $('boardThink').classList.remove('show');
    var myColor = App.humanColor;
    var title = '', sub = '', emoji = '';
    if (s.type === 'checkmate') {
      var won = App.mode === 'pvp' ? null : (s.winner === myColor);
      if (App.mode === 'pvp') {
        title = (s.winner === 'w' ? '백' : '흑') + ' 승리';
        sub = '체크메이트! ' + charById(s.winner === 'w' ? App.myChar : App.oppChar).name + '의 완승입니다.';
        emoji = '♛';
        SND.win();
      } else if (won) {
        title = '승리!';
        sub = '체크메이트! ' + charById(App.myChar).name + '의 완승입니다.';
        emoji = '👑';
        SND.win();
      } else {
        title = '패배';
        sub = '체크메이트. ' + charById(App.oppChar).name + '의 수읽기가 한 수 앞섰습니다.';
        emoji = 'dark';
        SND.lose();
      }
    } else if (s.type === 'resign') {
      var iWon = s.winner === myColor;
      title = App.mode === 'pvp' ? ((s.winner === 'w' ? '백' : '흑') + ' 승리') : (iWon ? '승리!' : '패배');
      sub = '기권으로 대국이 끝났습니다.';
      emoji = iWon ? '👑' : 'dark';
      if (iWon) SND.win(); else SND.lose();
    } else {
      title = '무승부';
      emoji = '½';
      if (s.type === 'stalemate') sub = '스테일메이트 — 움직일 수 있는 수가 없습니다.';
      else if (s.type === 'material') sub = '기물이 부족해 승부를 낼 수 없습니다.';
      else if (s.type === 'repetition') sub = '3회 동형반복으로 무승부입니다.';
      else if (s.type === 'fifty') sub = '50수 규칙으로 무승부입니다.';
      else sub = '대국이 무승부로 끝났습니다.';
      SND.draw();
    }
    $('resultTitle').textContent = title;
    $('resultSub').textContent = sub;
    $('resultEmblem').innerHTML = emoji === 'dark'
      ? ART.pieceSVG('k')
      : '<span class="emblem-badge">' + emoji + '</span>';
    $('resultChars').innerHTML =
      '<div class="rc"><span class="rc-face">' + ART.charSVG(App.myChar, true) + '</span><small>' + charById(App.myChar).name + ' (백)</small></div>' +
      '<span class="rc-vs">VS</span>' +
      '<div class="rc"><span class="rc-face">' + ART.charSVG(App.oppChar, true) + '</span><small>' + charById(App.oppChar).name + ' (흑)</small></div>';
    $('resultModal').classList.add('show');
    updatePanels();
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(text) {
    var el = $('boardToast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  /* ---------- 확인 대화상자 ---------- */
  function askConfirm(title, body, okLabel) {
    return new Promise(function (resolve) {
      var wrap = document.createElement('div');
      wrap.className = 'modal show';
      wrap.innerHTML = '<div class="modal-card"><h3>' + title + '</h3><p>' + body + '</p>' +
        '<div class="result-actions"><button class="btn btn-gold" data-ok="1">' + okLabel + '</button>' +
        '<button class="btn btn-line" data-cancel="1">취소</button></div></div>';
      document.body.appendChild(wrap);
      wrap.addEventListener('click', function (e) {
        var ok = e.target.closest('[data-ok]'), cancel = e.target.closest('[data-cancel]') || (e.target === wrap);
        if (!ok && !cancel) return;
        wrap.remove();
        resolve(!!ok);
      });
    });
  }

  /* ---------- 게임 시작/조작 ---------- */
  function startGame() {
    App.st = E.newGame();
    App.selected = null;
    App.over = false;
    App.busy = false;
    App.result = null;
    App.lastMove = null;
    App.promoPending = null;
    App.history = [];
    $('promoModal').classList.remove('show');
    $('resultModal').classList.remove('show');
    $('boardThink').classList.remove('show');
    $('gameModeLabel').textContent = levelLabel();
    applyTheme(App.theme);
    renderAvatars();
    render();
    show('screen-game');
    SND.unlock();
    if (App.mode === 'ai' && App.st.turn !== App.humanColor) aiTurn();
  }

  function renderAvatars() {
    $('meAva').innerHTML = ART.charSVG(App.myChar, true);
    $('oppAva').innerHTML = ART.charSVG(App.oppChar, true);
  }

  function applyTheme(id) {
    App.theme = id;
    $('boardShell').setAttribute('data-theme', id);
    $('board').setAttribute('data-theme', id);
    var cards = document.querySelectorAll('[data-theme-card]');
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].dataset.themeCard === id;
      cards[i].classList.toggle('is-on', on);
      cards[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && document.getElementById('screen-game').classList.contains('is-active')) meta.setAttribute('content', '#efe3cd');
  }

  function undo() {
    if (!App.st || App.busy) return;
    if (!App.st.history.length) return;
    var target = App.mode === 'ai' ? App.humanColor : null;
    // 결과 화면이 떠 있으면 닫는다
    if (App.over) {
      App.over = false;
      $('resultModal').classList.remove('show');
    }
    var popped = 0;
    while (App.st.history.length && popped < 4) {
      E.undoMove(App.st);
      popped++;
      if (App.mode === 'pvp') break;
      if (App.st.turn === target) break;
    }
    App.selected = null;
    App.history = App.st.history;
    App.lastMove = App.st.history.length ? App.st.history[App.st.history.length - 1].move : null;
    render();
    SND.click();
  }

  /* ---------- 이벤트 ---------- */
  function bindEvents() {
    $('btnEnter').addEventListener('click', function () { SND.click(); renderSetup(); show('screen-setup'); });
    $('btnSetupBack').addEventListener('click', function () { SND.click(); show('screen-title'); });

    $('modeRow').addEventListener('click', function (e) {
      var b = e.target.closest('.mode-chip');
      if (!b) return;
      if (b.dataset.mode === 'pvp') { App.mode = 'pvp'; }
      else { App.mode = 'ai'; App.level = b.dataset.level; }
      SND.click();
      renderSetup();
      savePrefs();
    });

    $('charGrid').addEventListener('click', function (e) {
      var b = e.target.closest('.char-card');
      if (!b) return;
      App.myChar = b.dataset.char;
      if (App.oppChar === App.myChar) {
        var idx = ART.CHARS.findIndex(function (c) { return c.id === App.myChar; });
        App.oppChar = ART.CHARS[(idx + 2) % ART.CHARS.length].id;
      }
      SND.click();
      renderSetup();
      savePrefs();
    });

    $('oppRow').addEventListener('click', function (e) {
      var b = e.target.closest('.opp-chip');
      if (!b) return;
      if (b.dataset.opp === App.myChar) { toastSimple('내 캐릭터와 다른 캐릭터를 골라 주세요.'); return; }
      App.oppChar = b.dataset.opp;
      SND.click();
      renderSetup();
      savePrefs();
    });

    $('themeRow').addEventListener('click', function (e) {
      var b = e.target.closest('.theme-card');
      if (!b) return;
      App.theme = b.dataset.themeCard;
      SND.click();
      renderSetup();
      savePrefs();
    });

    $('btnStart').addEventListener('click', function () { SND.click(); startGame(); });
    $('btnLobby').addEventListener('click', function () {
      SND.click();
      if (!App.over && App.st && App.st.history.length) {
        askConfirm('로비로 돌아갈까요?', '진행 중인 대국은 저장되지 않습니다.', '로비로').then(function (ok) {
          if (ok) { App.over = true; renderSetup(); show('screen-setup'); }
        });
      } else {
        App.over = true; renderSetup(); show('screen-setup');
      }
    });

    $('btnSound').addEventListener('click', function () {
      var m = SND.toggle();
      $('btnSound').textContent = m ? '🔇' : '🔊';
      $('btnSound').classList.toggle('is-off', m);
      if (!m) SND.click();
    });

    $('btnUndo').addEventListener('click', undo);
    $('btnNew').addEventListener('click', function () {
      SND.click();
      if (App.st && App.st.history.length && !App.over) {
        askConfirm('새 게임', '현재 대국을 끝내고 같은 설정으로 다시 시작할까요?', '새 게임').then(function (ok) { if (ok) startGame(); });
      } else startGame();
    });
    $('btnResign').addEventListener('click', function () {
      SND.click();
      if (App.over || !App.st) return;
      askConfirm('기권하시겠습니까?', '기권하면 상대의 승리로 대국이 끝납니다.', '기권').then(function (ok) {
        if (!ok) return;
        var loser = App.mode === 'pvp' ? App.st.turn : App.humanColor;
        endGame({ over: true, type: 'resign', winner: loser === 'w' ? 'b' : 'w', check: false, moves: [] });
      });
    });

    $('promoGrid').addEventListener('click', function (e) {
      var b = e.target.closest('.promo-btn');
      if (!b || !App.promoPending) return;
      var type = b.dataset.promo;
      var mv = App.promoPending.filter(function (m) { return m.promo === type; })[0];
      closePromotion();
      if (mv) doMove(mv);
    });
    $('promoModal').addEventListener('click', function (e) {
      if (e.target === $('promoModal')) { closePromotion(); render(); }
    });

    $('btnRematch').addEventListener('click', function () { SND.click(); startGame(); });
    $('btnResultLobby').addEventListener('click', function () { SND.click(); renderSetup(); show('screen-setup'); });

    $('btnThemeToggle').addEventListener('click', function () { SND.click(); openThemeModal(); });
    $('btnThemeClose').addEventListener('click', function () { SND.click(); $('themeModal').classList.remove('show'); });
    $('themeModal').addEventListener('click', function (e) { if (e.target === $('themeModal')) $('themeModal').classList.remove('show'); });
    $('themeRowModal').addEventListener('click', function (e) {
      var b = e.target.closest('.theme-card');
      if (!b) return;
      applyTheme(b.dataset.themeCard);
      SND.click();
      savePrefs();
      renderThemeModal();
      toast('체스판 테마를 바꿨습니다.');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        $('promoModal').classList.remove('show');
        $('themeModal').classList.remove('show');
      }
    });
  }

  function toastSimple(text) {
    toast(text);
  }

  function openThemeModal() {
    renderThemeModal();
    $('themeModal').classList.add('show');
    $('themeModal').classList.add('sheet');
  }

  function renderThemeModal() {
    $('themeRowModal').innerHTML = ART.THEMES.map(function (t) {
      return '<button type="button" class="theme-card' + (t.id === App.theme ? ' is-on' : '') + '" data-theme-card="' + t.id + '">' +
        '<span class="t-prev" data-theme="' + t.id + '">' + prevTiles() + '</span>' +
        '<span class="t-name">' + t.name + '</span><span class="t-sub">' + t.sub + '</span></button>';
    }).join('');
  }

  /* ---------- 시작 ---------- */
  function init() {
    loadPrefs();
    $('emblem').innerHTML = ART.emblemSVG();
    $('btnSound').textContent = SND.isMuted() ? '🔇' : '🔊';
    $('btnSound').classList.toggle('is-off', SND.isMuted());
    buildBoard();
    renderSetup();
    bindEvents();
    document.body.addEventListener('pointerdown', function once() {
      SND.unlock();
      document.body.removeEventListener('pointerdown', once);
    });
  }

  window.__KC = {
    app: App,
    engine: E,
    startGame: startGame,
    setPosition: function (fen) {
      App.st = E.fromFEN(fen);
      App.selected = null; App.over = false; App.busy = false;
      App.lastMove = null; App.history = [];
      $('resultModal').classList.remove('show');
      $('gameModeLabel').textContent = levelLabel();
      applyTheme(App.theme);
      renderAvatars();
      render();
      show('screen-game');
    },
    render: render,
    doMove: doMove,
    status: function () { return E.status(App.st); },
    aiTurn: aiTurn
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
