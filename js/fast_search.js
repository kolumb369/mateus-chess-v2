const FAST_TT = new Map();
const FAST_TT_LIMIT = 18000;
const PIECE_CP = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function fastBoardKey(g, side) {
  let s = side + ":";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) s += g[r][c] || ".";
  }
  return s;
}

function fastStaticEval(g, side) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const ch = g[r][c];
      if (!ch) continue;
      const k = ch.toLowerCase();
      const base = PIECE_CP[k] || 0;
      const center = (k === "p" || k === "n" || k === "b")
        ? Math.round((3.5 - (Math.abs(r - 3.5) + Math.abs(c - 3.5)) * 0.5) * 8)
        : 0;
      score += (ch === ch.toUpperCase() ? 1 : -1) * (base + center);
    }
  }
  return side === "w" ? score : -score;
}

function orderMovesMvvLva(g, moves, ttMoveKey) {
  return moves.slice().sort((a, b) => {
    const ka = `${a[0]}${a[1]}${a[2]}${a[3]}${a[4] || ""}`;
    const kb = `${b[0]}${b[1]}${b[2]}${b[3]}${b[4] || ""}`;
    if (ka === ttMoveKey) return -1;
    if (kb === ttMoveKey) return 1;
    const va = g[a[2]][a[3]] ? (PIECE_CP[g[a[2]][a[3]].toLowerCase()] || 0) * 10 - (PIECE_CP[(g[a[0]][a[1]] || "p").toLowerCase()] || 0) : 0;
    const vb = g[b[2]][b[3]] ? (PIECE_CP[g[b[2]][b[3]].toLowerCase()] || 0) * 10 - (PIECE_CP[(g[b[0]][b[1]] || "p").toLowerCase()] || 0) : 0;
    const pa = a[4] ? 800 : 0;
    const pb = b[4] ? 800 : 0;
    return (vb + pb) - (va + pa);
  });
}

function fastAlphaBeta(g, meta, side, depth, alpha, beta, deadlineMs, ply) {
  if (Date.now() > deadlineMs) return { score: fastStaticEval(g, side), aborted: true };
  const key = fastBoardKey(g, side);
  const cached = FAST_TT.get(key);
  if (cached && cached.depth >= depth) {
    if (cached.flag === "EXACT") return { score: cached.score, best: cached.best };
    if (cached.flag === "LOWER" && cached.score > alpha) alpha = cached.score;
    else if (cached.flag === "UPPER" && cached.score < beta) beta = cached.score;
    if (alpha >= beta) return { score: cached.score, best: cached.best };
  }
  const leg = typeof getStrictLegalMoves === "function"
    ? getStrictLegalMoves(g, side, meta)
    : validMoves(g, side, meta);
  const inChk = typeof isKingAttackedStrict === "function"
    ? isKingAttackedStrict(g, side)
    : kingInCheck(g, side);
  if (leg.length === 0) return { score: inChk ? (-29000 + ply) : 0 };
  if (depth <= 0) return { score: fastStaticEval(g, side) };

  const opp = side === "w" ? "b" : "w";
  const ordered = orderMovesMvvLva(g, leg, cached ? cached.bestKey : "");
  const alphaOrig = alpha;
  let bestScore = -99999;
  let bestMove = ordered[0];
  let bestKey = "";

  for (let i = 0; i < ordered.length; i++) {
    const mv = ordered[i];
    const ng = copyG(g);
    const nm = meta && meta.castle
      ? { castle: cloneCastle(meta.castle), ep: meta.ep || null, halfMoves: meta.halfMoves || 0 }
      : { castle: cloneCastle(FRESH_CASTLE), ep: null, halfMoves: 0 };
    stepPiece(ng, mv, nm);
    const child = fastAlphaBeta(ng, nm, opp, depth - 1, -beta, -alpha, deadlineMs, ply + 1);
    if (child.aborted) return { score: bestScore > -90000 ? bestScore : fastStaticEval(g, side), best: bestMove, aborted: true };
    const val = -child.score;
    if (val > bestScore) {
      bestScore = val;
      bestMove = mv;
      bestKey = `${mv[0]}${mv[1]}${mv[2]}${mv[3]}${mv[4] || ""}`;
    }
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }

  if (FAST_TT.size >= FAST_TT_LIMIT) FAST_TT.clear();
  FAST_TT.set(key, {
    depth,
    score: bestScore,
    best: bestMove,
    bestKey,
    flag: bestScore <= alphaOrig ? "UPPER" : (bestScore >= beta ? "LOWER" : "EXACT")
  });
  return { score: bestScore, best: bestMove };
}

function searchBestMoveTimed(g, meta, side, maxDepth, budgetMs) {
  const leg = typeof getStrictLegalMoves === "function"
    ? getStrictLegalMoves(g, side, meta)
    : validMoves(g, side, meta);
  if (!leg.length) return { move: null, score: 0 };
  const deadline = Date.now() + Math.max(40, budgetMs || 280);
  let chosen = leg[0];
  let chosenScore = fastStaticEval(g, side);
  for (let d = 1; d <= (maxDepth || 3); d++) {
    const res = fastAlphaBeta(g, meta, side, d, -99999, 99999, deadline, 0);
    if (res.best) {
      chosen = res.best;
      chosenScore = res.score;
    }
    if (res.aborted || Math.abs(chosenScore) > 28000) break;
  }
  return { move: chosen, score: chosenScore };
}

if (typeof chooseBestEngineMove === "function" && typeof _origChooseBest !== "function") {
  var _origChooseBest = chooseBestEngineMove;
  chooseBestEngineMove = function (g, side, level, seenPos) {
    if (level === "hard") {
      const meta = (typeof state !== "undefined" && state && state.castle)
        ? { castle: cloneCastle(state.castle), ep: state.ep || null, halfMoves: state.halfMoves || 0 }
        : { castle: cloneCastle(FRESH_CASTLE), ep: null, halfMoves: 0 };
      const res = searchBestMoveTimed(g, meta, side, 3, 280);
      if (res && res.move) return res.move;
    }
    return _origChooseBest.apply(this, arguments);
  };
}
