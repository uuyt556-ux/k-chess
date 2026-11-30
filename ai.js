/* K체스 — AI (미니맥스 + 알파베타 + 기물/위치 평가) */
var KChessAI = (function () {
  'use strict';
  var E = KChessEngine;
  var MATE = 100000;
  var INF = 1000000;

  var PST = {
    p: [
      0, 0, 0, 0, 0, 0, 0, 0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
      5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0,
      5, -5, -10, 0, 0, -10, -5, 5,
      5, 10, 10, -20, -20, 10, 10, 5,
      0, 0, 0, 0, 0, 0, 0, 0
    ],
    n: [
      -50, -40, -30, -30, -30, -30, -40, -50,
      -40, -20, 0, 0, 0, 0, -20, -40,
      -30, 0, 10, 15, 15, 10, 0, -30,
      -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30,
      -30, 5, 10, 15, 15, 10, 5, -30,
      -40, -20, 0, 5, 5, 0, -20, -40,
      -50, -40, -30, -30, -30, -30, -40, -50
    ],
    b: [
      -20, -10, -10, -10, -10, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 10, 10, 5, 0, -10,
      -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10,
      -10, 10, 10, 10, 10, 10, 10, -10,
      -10, 5, 0, 0, 0, 0, 5, -10,
      -20, -10, -10, -10, -10, -10, -10, -20
    ],
    r: [
      0, 0, 0, 0, 0, 0, 0, 0,
      5, 10, 10, 10, 10, 10, 10, 5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      0, 0, 0, 5, 5, 0, 0, 0
    ],
    q: [
      -20, -10, -10, -5, -5, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 5, 5, 5, 0, -10,
      -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5,
      -10, 5, 5, 5, 5, 5, 0, -10,
      -10, 0, 5, 0, 0, 0, 0, -10,
      -20, -10, -10, -5, -5, -10, -10, -20
    ],
    k: [
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20,
      -10, -20, -20, -20, -20, -20, -20, -10,
      20, 20, 0, 0, 0, 0, 20, 20,
      20, 30, 10, 0, 0, 10, 30, 20
    ],
    kEnd: [
      -50, -40, -30, -20, -20, -30, -40, -50,
      -30, -20, -10, 0, 0, -10, -20, -30,
      -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -30, 0, 0, 0, 0, -30, -30,
      -50, -30, -30, -30, -30, -30, -30, -50
    ]
  };

  function evaluate(st) {
    var b = st.board;
    var score = 0, i, p, t, minimal = true;
    var wBishops = 0, bBishops = 0, wPawns = 0, bPawns = 0;
    for (i = 0; i < 64; i++) {
      p = b[i];
      if (!p) continue;
      t = p.toLowerCase();
      if (t === 'q' || t === 'r') minimal = false;
      if (E.isWhite(p)) {
        if (t === 'b') wBishops++;
        if (t === 'p') wPawns++;
        score += E.VAL[t] + PST[t][i];
      } else {
        if (t === 'b') bBishops++;
        if (t === 'p') bPawns++;
        score -= E.VAL[t] + PST[t][i ^ 56];
      }
    }
    var endgame = minimal || (wPawns + bPawns) <= 6;
    if (endgame) {
      // 왕 위치 재평가 (미들게임 PST 대신 엔드게임 PST로 교체)
      var wk = E.findKing(b, 'w'), bk = E.findKing(b, 'k');
      if (wk >= 0) score += PST.kEnd[wk] - PST.k[wk];
      if (bk >= 0) score -= PST.kEnd[bk ^ 56] - PST.k[bk ^ 56];
    }
    if (wBishops >= 2) score += 30;
    if (bBishops >= 2) score -= 30;
    return score;
  }

  function mvvLva(m) {
    var s = 0;
    if (m.captured) s += 1000 + E.VAL[m.captured.toLowerCase()] - E.VAL[m.piece.toLowerCase()] / 10;
    if (m.promo) s += 800;
    return s;
  }

  function orderMoves(moves) {
    var arr = moves.slice();
    arr.sort(function (a, b) { return mvvLva(b) - mvvLva(a); });
    return arr;
  }

  var nodes = 0, deadline = 0, aborted = false;

  function timeUp() {
    if (aborted) return true;
    nodes++;
    if ((nodes & 255) === 0 && Date.now() > deadline) { aborted = true; }
    return aborted;
  }

  function quiesce(st, alpha, beta, ply, color) {
    if (timeUp()) return evaluate(st) * (color === 'w' ? 1 : -1);
    var stand = evaluate(st) * (color === 'w' ? 1 : -1);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 32) return alpha;
    var moves = orderMoves(E.pseudoMoves(st, color, true));
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var u = E.make(st, m);
      if (E.inCheck(st, color)) { E.unmake(st, u); continue; }
      var score = -quiesce(st, -beta, -alpha, ply + 1, color === 'w' ? 'b' : 'w');
      E.unmake(st, u);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function search(st, depth, alpha, beta, ply, color) {
    if (timeUp()) return 0;
    if (depth <= 0) return quiesce(st, alpha, beta, ply, color);
    var moves = orderMoves(E.pseudoMoves(st, color));
    var legal = 0, best = -INF;
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var u = E.make(st, m);
      if (E.inCheck(st, color)) { E.unmake(st, u); continue; }
      legal++;
      var score = -search(st, depth - 1, -beta, -alpha, ply + 1, color === 'w' ? 'b' : 'w');
      E.unmake(st, u);
      if (aborted) return 0;
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    if (!legal) return E.inCheck(st, color) ? -MATE + ply : 0;
    return best;
  }

  function rootSearch(st, depth, alpha, beta, color) {
    var moves = orderMoves(E.legalMoves(st, color));
    var best = null, bestScore = -INF;
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var u = E.make(st, m);
      var score = -search(st, depth - 1, -beta, -alpha, 1, color === 'w' ? 'b' : 'w');
      E.unmake(st, u);
      if (aborted) break;
      if (score > bestScore) { bestScore = score; best = m; }
      if (score > alpha) alpha = score;
    }
    return { move: best, score: bestScore, aborted: aborted };
  }

  var LEVELS = {
    easy: { depth: 1, time: 220, noise: 90, randomChance: 0.22 },
    medium: { depth: 2, time: 700, noise: 25, randomChance: 0.05 },
    hard: { depth: 4, time: 1800, noise: 0, randomChance: 0 }
  };

  /**
   * @param {object} st 엔진 상태
   * @param {string} level easy|medium|hard
   */
  function bestMove(st, level) {
    var cfg = LEVELS[level] || LEVELS.medium;
    var color = st.turn;
    var legal = E.legalMoves(st, color);
    if (!legal.length) return null;

    nodes = 0; aborted = false; deadline = Date.now() + cfg.time;

    if (Math.random() < cfg.randomChance && legal.length > 1) {
      return { move: legal[Math.floor(Math.random() * legal.length)], score: 0, depth: 0 };
    }

    var best = null, bestScore = -INF, reachedDepth = 0;
    for (var d = 1; d <= cfg.depth; d++) {
      var res = rootSearch(st, d, -INF, INF, color);
      if (res.aborted) break;
      if (res.move) { best = res.move; bestScore = res.score; reachedDepth = d; }
      if (Math.abs(res.score) > MATE - 100) break;
      if (Date.now() > deadline - 40) break;
    }
    if (!best) best = legal[Math.floor(Math.random() * legal.length)];

    if (cfg.noise > 0) {
      // 같은 수준의 후보 중에서 약간 흔들기 (초급/중급이 너무 기계적이지 않게)
      var cands = legal.filter(function (m) { return m !== best; });
      if (cands.length && Math.random() < 0.35) {
        var alt = cands[Math.floor(Math.random() * cands.length)];
        // 잡기 손해가 큰 수는 피한다
        if (!(best.captured && !alt.captured)) best = alt;
      }
    }
    return { move: best, score: bestScore, depth: reachedDepth };
  }

  return { bestMove: bestMove, evaluate: evaluate, LEVELS: LEVELS };
})();
