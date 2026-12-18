function detectGamePhase(g, ply) {
  let nonPawnPts = 0;
  let queens = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const ch = g[r][c];
    if (!ch) continue;
    const k = ch.toLowerCase();
    if (k === "q") queens += 1;
    if (k === "n" || k === "b") nonPawnPts += 3;
    else if (k === "r") nonPawnPts += 5;
    else if (k === "q") nonPawnPts += 9;
  }
  if (queens === 0 || nonPawnPts <= 26) return "endgame";
  if ((ply || 0) <= 14 && nonPawnPts >= 52) return "opening";
  return "middlegame";
}

function phaseLabelUa(phase) {
  if (phase === "opening") return "Дебют";
  if (phase === "endgame") return "Ендшпіль";
  return "Мітельшпіль";
}

function describeCandidateMove(prevG, meta, side, mv, scoreCp, phase, threatsBefore) {
  const opp = side === "w" ? "b" : "w";
  const w = side === "w";
  const [sr, sc, tr, tc, promo] = mv;
  const piece = prevG[sr][sc];
  const k = piece ? piece.toLowerCase() : "p";
  const pName = MAT_NAME[k] || "фігура";
  const uci = sqName(sr, sc) + "→" + sqName(tr, tc) + (promo ? "=" + promo.toUpperCase() : "");
  const cap = prevG[tr][tc];
  const ng = copyG(prevG);
  const nm = { castle: cloneCastle(meta.castle), ep: meta.ep, halfMoves: meta.halfMoves || 0 };
  stepPiece(ng, mv, nm);

  const oppInfo = inspectPosition(ng, opp);
  const threatsAfter = findSeriousThreats(ng, side);
  const pros = [];
  const cons = [];

  if (oppInfo.status === "checkmate") pros.push("ставить форсований мат");
  else if (oppInfo.status === "check") pros.push("дає шах і забирає темп");
  if (cap) {
    const gain = (ENG_VAL[cap.toLowerCase()] || 0) - (ENG_VAL[k] || 0);
    if (gain > 0) pros.push(`виграє матеріал (забирає ${MAT_NAME[cap.toLowerCase()]})`);
    else pros.push(`розмінює ${MAT_NAME[cap.toLowerCase()]} і спрощує позицію`);
  }
  if (threatsAfter.length < threatsBefore.length) {
    pros.push("знімає пряму загрозу суперника");
  }

  if (phase === "opening") {
    if (Math.abs(tr - 3.5) + Math.abs(tc - 3.5) <= 2) pros.push("посилює контроль центру");
    if ((k === "n" || k === "b") && (sr === 0 || sr === 7)) pros.push("виводить легку фігуру в гру");
    if (k === "k" && Math.abs(tc - sc) === 2) pros.push("убезпечує короля рокіровкою та підключає туру");
    if (k === "q" && !cap) cons.push("ранній вихід ферзя може потрапити під темпові напади");
  } else if (phase === "middlegame") {
    const tactical = rawMoves(ng, side).filter((x) => {
      const t = ng[x[2]][x[3]];
      return x[0] === tr && x[1] === tc && t && white(t) !== w && ENG_VAL[t.toLowerCase()] >= 300;
    });
    if (tactical.length >= 2) pros.push("створює подвійний удар або вилку");
    else if (tactical.length === 1) pros.push(`атакує ${MAT_NAME[ng[tactical[0][2]][tactical[0][3]].toLowerCase()]}`);
    if (cap && (ENG_VAL[cap.toLowerCase()] || 0) < (ENG_VAL[k] || 0)) {
      cons.push("тактична жертва: потребує точного продовження");
    }
  } else {
    if (k === "k") pros.push("активізує короля, що вирішує долю ендшпілю");
    if (k === "p") {
      const dist = w ? tr : 7 - tr;
      if (promo) pros.push("проводить пішака у нову фігуру");
      else if (dist <= 2) pros.push(`наближає прохідного пішака (${dist} кр. до перетворення)`);
      else pros.push("просуває пішакову структуру вперед");
    }
    if (scoreCp <= -150 && oppInfo.status === "check") pros.push("дає шанс на вічний шах і порятунок партії");
    if (oppInfo.status === "stalemate") pros.push("фіксує пат і рятує складну позицію");
  }

  const foeAttackers = attackersOfSquare(ng, tr, tc, opp);
  if (foeAttackers.length) {
    const defended = isSquareDefendedBy(ng, tr, tc, side);
    const minFoe = Math.min(...foeAttackers.map((a) => ENG_VAL[a.piece.toLowerCase()] || 100));
    if (!defended) cons.push(`клітинка ${sqName(tr, tc)} не захищена`);
    else if (minFoe < (ENG_VAL[k] || 100)) cons.push(`потрапляє під напад дешевшої фігури`);
  }
  if (threatsAfter.length) {
    cons.push(`залишається загроза: ${threatsAfter[0].text}`);
  }
  if (!pros.length) pros.push("підтримує координацію та готує наступний маневр");
  if (!cons.length) cons.push("прямих тактичних недоліків не виявлено");

  const pawns = (scoreCp / 100).toFixed(1);
  const evalTxt = scoreCp > 0 ? "+" + pawns : pawns;
  return {
    move: mv,
    uci,
    shortSan: typeof formatUaShortMove === "function" ? formatUaShortMove(prevG, mv) : uci,
    pieceName: pName,
    evalCp: scoreCp,
    evalTxt,
    pros: pros.join(", "),
    cons: cons.join(", "),
    summary: `${pName} ${uci} (${evalTxt}): переваги — ${pros.join(", ")}; ризики — ${cons.join(", ")}.`
  };
}

function computeTrainerOptions(grid, meta, side, ply, seenPos) {
  const leg = validMoves(grid, side, meta);
  if (!leg.length) return { phase: detectGamePhase(grid, ply), options: [], threats: [] };
  const phase = detectGamePhase(grid, ply);
  const opp = side === "w" ? "b" : "w";
  const threatsBefore = findSeriousThreats(grid, side);

  const quick = leg.map((m) => {
    const ng = copyG(grid);
    const nm = { castle: cloneCastle(meta.castle), ep: meta.ep, halfMoves: meta.halfMoves || 0 };
    stepPiece(ng, m, nm);
    const oppInfo = inspectPosition(ng, opp);
    let sc = oppInfo.status === "checkmate"
      ? 29000
      : oppInfo.status === "stalemate"
        ? 0
        : -quiesce(ng, opp, -99999, 99999, 1);
    const key = posKey(ng, opp);
    if (seenPos && seenPos[key]) sc -= seenPos[key] * 25;
    return { m, sc };
  }).sort((a, b) => b.sc - a.sc);

  const topPool = quick.slice(0, Math.min(8, quick.length)).map((item) => {
    const ng = copyG(grid);
    const nm = { castle: cloneCastle(meta.castle), ep: meta.ep, halfMoves: meta.halfMoves || 0 };
    stepPiece(ng, item.m, nm);
    const oppInfo = inspectPosition(ng, opp);
    const deep = oppInfo.status === "checkmate"
      ? 29000
      : oppInfo.status === "stalemate"
        ? 0
        : -negamax(ng, opp, 1, -99999, 99999, 1);
    return { m: item.m, sc: deep };
  }).sort((a, b) => b.sc - a.sc);

  const chosen = [];
  const used = new Set();
  for (const item of topPool) {
    const tag = sqName(item.m[0], item.m[1]) + sqName(item.m[2], item.m[3]) + (item.m[4] || "");
    if (used.has(tag)) continue;
    used.add(tag);
    chosen.push(describeCandidateMove(grid, meta, side, item.m, item.sc, phase, threatsBefore));
    if (chosen.length >= 4) break;
  }
  return {
    phase,
    phaseUa: phaseLabelUa(phase),
    options: chosen,
    threats: threatsBefore
  };
}
