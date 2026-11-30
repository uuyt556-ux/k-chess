/* K체스 — 정식 체스 규칙 엔진
 * 보드 인덱스: 0 = a8 ... 63 = h1 (row 0 = 8랭크)
 * 기물: 백색 대문자 PNBRQK, 흑색 소문자 pnbrqk
 */
var KChessEngine = (function () {
  'use strict';

  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  var KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  var KINGD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  var BISHOP = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var ROOK = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  var FILES = 'abcdefgh';

  function colorOf(p) { return p ? (p >= 'A' && p <= 'Z' ? 'w' : 'b') : null; }
  function isWhite(p) { return p >= 'A' && p <= 'Z'; }
  function idx(r, f) { return r * 8 + f; }
  function onBoard(r, f) { return r >= 0 && r < 8 && f >= 0 && f < 8; }
  function sqName(i) { return FILES[i & 7] + (8 - (i >> 3)); }

  function fromFEN(fen) {
    fen = fen || START_FEN;
    var parts = fen.split(' ');
    var board = new Array(64).fill('');
    var rows = parts[0].split('/');
    for (var r = 0; r < 8; r++) {
      var f = 0;
      for (var k = 0; k < rows[r].length; k++) {
        var c = rows[r][k];
        if (c >= '1' && c <= '8') f += parseInt(c, 10);
        else board[idx(r, f++)] = c;
      }
    }
    var st = {
      board: board,
      turn: parts[1] || 'w',
      castling: parts[2] && parts[2] !== '-' ? parts[2] : '',
      ep: parts[3] && parts[3] !== '-' ? (FILES.indexOf(parts[3][0]) + (8 - parseInt(parts[3][1], 10)) * 8) : null,
      half: parts[4] ? parseInt(parts[4], 10) : 0,
      full: parts[5] ? parseInt(parts[5], 10) : 1,
      history: [],
      posKeys: []
    };
    st.posKeys.push(positionKey(st));
    return st;
  }

  function newGame() { return fromFEN(START_FEN); }

  function positionKey(st) {
    return st.board.join('') + '|' + st.turn + '|' + st.castling + '|' + (st.ep === null ? '-' : st.ep);
  }

  function findKing(b, color) {
    var k = color === 'w' ? 'K' : 'k';
    for (var i = 0; i < 64; i++) if (b[i] === k) return i;
    return -1;
  }

  function attacked(b, sq, by) {
    var r = sq >> 3, f = sq & 7, i, rr, ff, p;
    // pawns
    if (by === 'w') {
      if (r + 1 < 8) {
        if (f > 0 && b[idx(r + 1, f - 1)] === 'P') return true;
        if (f < 7 && b[idx(r + 1, f + 1)] === 'P') return true;
      }
    } else {
      if (r - 1 >= 0) {
        if (f > 0 && b[idx(r - 1, f - 1)] === 'p') return true;
        if (f < 7 && b[idx(r - 1, f + 1)] === 'p') return true;
      }
    }
    // knights
    var kn = by === 'w' ? 'N' : 'n';
    for (i = 0; i < 8; i++) {
      rr = r + KNIGHT[i][0]; ff = f + KNIGHT[i][1];
      if (onBoard(rr, ff) && b[idx(rr, ff)] === kn) return true;
    }
    // king
    var kg = by === 'w' ? 'K' : 'k';
    for (i = 0; i < 8; i++) {
      rr = r + KINGD[i][0]; ff = f + KINGD[i][1];
      if (onBoard(rr, ff) && b[idx(rr, ff)] === kg) return true;
    }
    // sliders — rook/queen
    var rq = by === 'w' ? ['R', 'Q'] : ['r', 'q'];
    for (i = 0; i < 4; i++) {
      rr = r + ROOK[i][0]; ff = f + ROOK[i][1];
      while (onBoard(rr, ff)) {
        p = b[idx(rr, ff)];
        if (p) { if (p === rq[0] || p === rq[1]) return true; break; }
        rr += ROOK[i][0]; ff += ROOK[i][1];
      }
    }
    // sliders — bishop/queen
    var bq = by === 'w' ? ['B', 'Q'] : ['b', 'q'];
    for (i = 0; i < 4; i++) {
      rr = r + BISHOP[i][0]; ff = f + BISHOP[i][1];
      while (onBoard(rr, ff)) {
        p = b[idx(rr, ff)];
        if (p) { if (p === bq[0] || p === bq[1]) return true; break; }
        rr += BISHOP[i][0]; ff += BISHOP[i][1];
      }
    }
    return false;
  }

  function inCheck(st, color) {
    var k = findKing(st.board, color);
    if (k < 0) return false;
    return attacked(st.board, k, color === 'w' ? 'b' : 'w');
  }

  function pseudoMoves(st, color, capturesOnly) {
    var b = st.board, moves = [], i, r, f, p, type, dir;
    color = color || st.turn;
    for (i = 0; i < 64; i++) {
      p = b[i];
      if (!p || colorOf(p) !== color) continue;
      r = i >> 3; f = i & 7;
      type = p.toLowerCase();
      if (type === 'p') {
        dir = color === 'w' ? -1 : 1;
        var startRow = color === 'w' ? 6 : 1;
        var promoRow = color === 'w' ? 0 : 7;
        var one = r + dir;
        if (onBoard(one, f) && !b[idx(one, f)]) {
          addPawnMove(moves, i, idx(one, f), one === promoRow, null, p);
          var two = r + 2 * dir;
          if (!capturesOnly && r === startRow && !b[idx(two, f)]) {
            moves.push({ from: i, to: idx(two, f), piece: p, double: true });
          }
        }
        for (var df = -1; df <= 1; df += 2) {
          var nf = f + df, nr = r + dir;
          if (!onBoard(nr, nf)) continue;
          var t = b[idx(nr, nf)];
          if (t && colorOf(t) !== color) {
            addPawnMove(moves, i, idx(nr, nf), nr === promoRow, t, p);
          } else if (!t && st.ep === idx(nr, nf)) {
            var capSq = idx(r, nf);
            moves.push({ from: i, to: idx(nr, nf), piece: p, ep: true, captured: b[capSq] });
          }
        }
      } else if (type === 'n') {
        for (var n = 0; n < 8; n++) {
          var rr = r + KNIGHT[n][0], ff = f + KNIGHT[n][1];
          if (!onBoard(rr, ff)) continue;
          var tn = b[idx(rr, ff)];
          if (tn && colorOf(tn) === color) continue;
          if (capturesOnly && !tn) continue;
          moves.push({ from: i, to: idx(rr, ff), piece: p, captured: tn || null });
        }
      } else if (type === 'k') {
        for (var kd = 0; kd < 8; kd++) {
          var kr = r + KINGD[kd][0], kf = f + KINGD[kd][1];
          if (!onBoard(kr, kf)) continue;
          var tk = b[idx(kr, kf)];
          if (tk && colorOf(tk) === color) continue;
          if (capturesOnly && !tk) continue;
          moves.push({ from: i, to: idx(kr, kf), piece: p, captured: tk || null });
        }
        if (!capturesOnly) addCastles(st, moves, i, p, color);
      } else {
        var dirs = type === 'b' ? BISHOP : type === 'r' ? ROOK : BISHOP.concat(ROOK);
        for (var d = 0; d < dirs.length; d++) {
          rr = r + dirs[d][0]; ff = f + dirs[d][1];
          while (onBoard(rr, ff)) {
            var ts = b[idx(rr, ff)];
            if (ts) {
              if (colorOf(ts) !== color) moves.push({ from: i, to: idx(rr, ff), piece: p, captured: ts });
              break;
            }
            if (!capturesOnly) moves.push({ from: i, to: idx(rr, ff), piece: p, captured: null });
            rr += dirs[d][0]; ff += dirs[d][1];
          }
        }
      }
    }
    return moves;
  }

  function addPawnMove(moves, from, to, promo, captured, piece) {
    if (promo) {
      var promos = ['q', 'r', 'b', 'n'];
      for (var i = 0; i < 4; i++) {
        moves.push({ from: from, to: to, piece: piece, promo: promos[i], captured: captured || null });
      }
      return;
    }
    moves.push({ from: from, to: to, piece: piece, promo: null, captured: captured || null });
  }

  function addCastles(st, moves, i, p, color) {
    var b = st.board;
    var kSide = color === 'w' ? 'K' : 'k';
    var qSide = color === 'w' ? 'Q' : 'q';
    var home = color === 'w' ? 60 : 4;
    if (i !== home) return;
    var enemy = color === 'w' ? 'b' : 'w';
    if (attacked(b, home, enemy)) return;
    if (st.castling.indexOf(kSide) >= 0 &&
      !b[home + 1] && !b[home + 2] &&
      b[home + 3] === (color === 'w' ? 'R' : 'r') &&
      !attacked(b, home + 1, enemy) && !attacked(b, home + 2, enemy)) {
      moves.push({ from: home, to: home + 2, piece: p, castle: 'K', captured: null });
    }
    if (st.castling.indexOf(qSide) >= 0 &&
      !b[home - 1] && !b[home - 2] && !b[home - 3] &&
      b[home - 4] === (color === 'w' ? 'R' : 'r') &&
      !attacked(b, home - 1, enemy) && !attacked(b, home - 2, enemy)) {
      moves.push({ from: home, to: home - 2, piece: p, castle: 'Q', captured: null });
    }
  }

  function make(st, m) {
    var b = st.board;
    var p = b[m.from];
    var color = colorOf(p);
    var undo = {
      move: m,
      piece: p,
      captured: null,
      capSq: -1,
      castling: st.castling,
      ep: st.ep,
      half: st.half,
      full: st.full,
      turn: st.turn
    };
    // en passant capture
    if (m.ep) {
      var capSq = m.to + (color === 'w' ? 8 : -8);
      undo.captured = b[capSq];
      undo.capSq = capSq;
      b[capSq] = '';
    } else if (b[m.to]) {
      undo.captured = b[m.to];
      undo.capSq = m.to;
    }
    b[m.from] = '';
    if (m.promo) {
      b[m.to] = color === 'w' ? m.promo.toUpperCase() : m.promo;
    } else {
      b[m.to] = p;
    }
    // castling rook move
    if (m.castle) {
      var rf, rt;
      if (m.castle === 'K') { rf = m.to + 1; rt = m.to - 1; }
      else { rf = m.to - 2; rt = m.to + 1; }
      b[rt] = b[rf];
      b[rf] = '';
      undo.rookFrom = rf; undo.rookTo = rt;
    }
    // castling rights
    var cast = st.castling;
    if (p === 'K') cast = cast.replace('K', '').replace('Q', '');
    if (p === 'k') cast = cast.replace('k', '').replace('q', '');
    if (m.from === 63 || m.to === 63) cast = cast.replace('K', '');
    if (m.from === 56 || m.to === 56) cast = cast.replace('Q', '');
    if (m.from === 7 || m.to === 7) cast = cast.replace('k', '');
    if (m.from === 0 || m.to === 0) cast = cast.replace('q', '');
    st.castling = cast;
    // en passant square
    st.ep = m.double ? (m.from + m.to) / 2 : null;
    // counters
    st.half = (p.toLowerCase() === 'p' || undo.captured) ? 0 : st.half + 1;
    if (st.turn === 'b') st.full++;
    st.turn = st.turn === 'w' ? 'b' : 'w';
    return undo;
  }

  function unmake(st, undo) {
    var b = st.board, m = undo.move;
    b[m.from] = undo.piece;
    b[m.to] = '';
    if (undo.castling && m.castle) {
      b[undo.rookFrom] = b[undo.rookTo];
      b[undo.rookTo] = '';
    }
    if (undo.captured) b[undo.capSq] = undo.captured;
    st.castling = undo.castling;
    st.ep = undo.ep;
    st.half = undo.half;
    st.full = undo.full;
    st.turn = undo.turn;
  }

  function legalMoves(st, color, capturesOnly) {
    color = color || st.turn;
    var res = [], ps = pseudoMoves(st, color, capturesOnly);
    for (var i = 0; i < ps.length; i++) {
      var m = ps[i];
      var u = make(st, m);
      if (!inCheck(st, color)) res.push(m);
      unmake(st, u);
    }
    return res;
  }

  function insufficientMaterial(b) {
    var minors = [], bishops = [], hasOther = false;
    for (var i = 0; i < 64; i++) {
      var p = b[i];
      if (!p) continue;
      var t = p.toLowerCase();
      if (t === 'k') continue;
      if (t === 'p' || t === 'r' || t === 'q') { hasOther = true; break; }
      minors.push({ t: t, light: (((i >> 3) + (i & 7)) % 2) === 0 });
      if (t === 'b') bishops.push((((i >> 3) + (i & 7)) % 2) === 0);
    }
    if (hasOther) return false;
    if (minors.length === 0) return true;
    if (minors.length === 1) return true; // K+B or K+N
    if (minors.length === 2 && bishops.length === 2 && bishops[0] === bishops[1]) return true;
    return false;
  }

  function repetitionCount(st) {
    var key = positionKey(st), n = 0;
    for (var i = 0; i < st.posKeys.length; i++) if (st.posKeys[i] === key) n++;
    return n;
  }

  /* 현재 상태의 결과/합법수 판정 */
  function status(st) {
    var legal = legalMoves(st, st.turn);
    var check = inCheck(st, st.turn);
    if (!legal.length) {
      if (check) return { over: true, type: 'checkmate', winner: st.turn === 'w' ? 'b' : 'w', check: true, moves: legal };
      return { over: true, type: 'stalemate', winner: null, check: false, moves: legal };
    }
    if (st.half >= 100) return { over: true, type: 'fifty', winner: null, check: check, moves: legal };
    if (repetitionCount(st) >= 3) return { over: true, type: 'repetition', winner: null, check: check, moves: legal };
    if (insufficientMaterial(st.board)) return { over: true, type: 'material', winner: null, check: check, moves: legal };
    return { over: false, type: null, winner: null, check: check, moves: legal };
  }

  function toSan(st, m) {
    var p = st.board[m.from];
    var type = p ? p.toLowerCase() : 'p';
    var s = '';
    if (m.castle) {
      s = m.castle === 'K' ? 'O-O' : 'O-O-O';
    } else if (type === 'p') {
      if (m.captured) s += FILES[m.from & 7] + 'x';
      s += sqName(m.to);
      if (m.promo) s += '=' + m.promo.toUpperCase();
    } else {
      s += type.toUpperCase();
      var others = legalMoves(st).filter(function (o) {
        return o.from !== m.from && o.to === m.to && st.board[o.from] === p;
      });
      if (others.length) {
        var sameFile = others.some(function (o) { return (o.from & 7) === (m.from & 7); });
        var sameRank = others.some(function (o) { return (o.from >> 3) === (m.from >> 3); });
        if (!sameFile) s += FILES[m.from & 7];
        else if (!sameRank) s += (8 - (m.from >> 3));
        else s += sqName(m.from);
      }
      if (m.captured) s += 'x';
      s += sqName(m.to);
    }
    var u = make(st, m);
    var chk = inCheck(st, st.turn);
    var mate = legalMoves(st, st.turn).length === 0;
    unmake(st, u);
    if (chk) s += mate ? '#' : '+';
    return s;
  }

  function material(b) {
    var w = 0, bl = 0;
    for (var i = 0; i < 64; i++) {
      var p = b[i];
      if (!p) continue;
      var t = p.toLowerCase();
      if (t === 'k') continue;
      if (isWhite(p)) w += VAL[t];
      else bl += VAL[t];
    }
    return { w: w, b: bl, diff: w - bl };
  }

  function applyMove(st, m) {
    var san = toSan(st, m);
    var u = make(st, m);
    st.posKeys.push(positionKey(st));
    st.history.push({ move: m, undo: u, san: san });
    return san;
  }

  function undoMove(st) {
    var h = st.history.pop();
    if (!h) return null;
    unmake(st, h.undo);
    st.posKeys.pop();
    return h;
  }

  return {
    START_FEN: START_FEN,
    VAL: VAL,
    newGame: newGame,
    fromFEN: fromFEN,
    boardFromFEN: fromFEN,
    colorOf: colorOf,
    isWhite: isWhite,
    idx: idx,
    sqName: sqName,
    legalMoves: legalMoves,
    pseudoMoves: pseudoMoves,
    inCheck: inCheck,
    attacked: attacked,
    make: make,
    unmake: unmake,
    status: status,
    toSan: toSan,
    applyMove: applyMove,
    undoMove: undoMove,
    material: material,
    insufficientMaterial: insufficientMaterial,
    findKing: findKing
  };
})();
