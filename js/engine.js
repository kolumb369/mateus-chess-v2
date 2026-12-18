const TT_CACHE = new Map();
function ttGet(key) { return TT_CACHE.get(key); }
function ttSet(key, val) {
  if (TT_CACHE.size > 6000) TT_CACHE.clear();
  TT_CACHE.set(key, val);
}
const ENG_VAL = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
const PST_P = [
  0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50,
  10,10,20,30,30,20,10,10, 5,5,10,27,27,10,5,5,
  0,0,0,24,24,0,0,0, 5,-5,-10,0,0,-10,-5,5,
  5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0
];
const PST_N = [
  -50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40,
  -30,0,12,16,16,12,0,-30, -30,5,16,22,22,16,5,-30,
  -30,0,16,22,22,16,0,-30, -30,5,12,16,16,12,5,-30,
  -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50
];
const PST_B = [
  -20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10,
  -10,0,8,12,12,8,0,-10, -10,6,8,12,12,8,6,-10,
  -10,0,12,12,12,12,0,-10, -10,10,10,10,10,10,10,-10,
  -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20
];
const PST_K = [
  -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
  20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20
];
const posKey = (g, side) => g.map((r) => r.map((x) => x || ".").join("")).join("/") + " " + side;
function pstBonus(kind, r, c, isW) {
  const idx = (isW ? r : 7 - r) * 8 + c;
  if (kind === "p") return PST_P[idx];
  if (kind === "n") return PST_N[idx];
  if (kind === "b") return PST_B[idx];
  if (kind === "k") return PST_K[idx];
  return 0;
}

function tacticScore(g, side) {
  const isW = side === "w";
  const opp = isW ? "b" : "w";
  const mine = rawMoves(g, side);
  const theirs = rawMoves(g, opp);
  const defended = new Set(theirs.map((m) => m[2] * 8 + m[3]));
  const atkCount = {};
  let bonus = 0;
  for (const m of mine) {
    const target = g[m[2]][m[3]];
    if (!target || white(target) === isW) continue;
    const sq = m[0] * 8 + m[1];
    const attV = ENG_VAL[g[m[0]][m[1]].toLowerCase()];
    const tgtV = ENG_VAL[target.toLowerCase()];
    if (tgtV > attV) bonus += Math.min(80, (tgtV - attV) * 0.16);
    if (!defended.has(m[2] * 8 + m[3])) bonus += Math.min(60, tgtV * 0.12);
    atkCount[sq] = (atkCount[sq] || 0) + 1;
  }
  for (const sq in atkCount) {
    if (atkCount[sq] >= 2) bonus += 38;
  }
  return bonus;
}

function evaluatePos(g, side) {
  let sc = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = g[r][c];
    if (!p) continue;
    const w = white(p), k = p.toLowerCase();
    const v = ENG_VAL[k] + pstBonus(k, r, c, w);
    sc += w ? v : -v;
  }
  if (g[1][5] === "") sc += 32;
  if (g[6][5] === "") sc -= 32;
  sc += tacticScore(g, "w") - tacticScore(g, "b");
  return side === "w" ? sc : -sc;
}
const mvv = (g, m) => {
  const cap = g[m[2]][m[3]];
  if (!cap) return 0;
  return ENG_VAL[cap.toLowerCase()] * 10 - ENG_VAL[g[m[0]][m[1]].toLowerCase()];
};

function quiesce(g, side, alpha, beta, qDepth) {
  const stand = evaluatePos(g, side);
  if (stand >= beta || qDepth <= 0) return stand;
  if (stand > alpha) alpha = stand;
  const opp = side === "w" ? "b" : "w";
  const caps = validMoves(g, side)
    .filter((m) => g[m[2]][m[3]] !== "")
    .sort((a, b) => mvv(g, b) - mvv(g, a));
  for (const m of caps) {
    const ng = copyG(g);
    stepPiece(ng, m);
    const val = -quiesce(ng, opp, -beta, -alpha, qDepth - 1);
    if (val >= beta) return beta;
    if (val > alpha) alpha = val;
  }
  return alpha;
}

function negamax(g, side, depth, alpha, beta, ply) {
  const list = validMoves(g, side);
  if (!list.length) {
    if (kingInCheck(g, side)) return -30000 + ply;
    const mat = evaluatePos(g, side);
    return mat > 150 ? -2500 : mat < -150 ? 600 : 0;
  }
  const tk = posKey(g, side) + ":" + depth;
  const cached = ttGet(tk);
  if (cached !== undefined && alpha <= -90000 && beta >= 90000) return cached;
  if (depth <= 0) return quiesce(g, side, alpha, beta, 2);
  list.sort((a, b) => mvv(g, b) - mvv(g, a));
  const opp = side === "w" ? "b" : "w";
  let best = -99999;
  for (const m of list) {
    const ng = copyG(g);
    stepPiece(ng, m);
    const val = -negamax(ng, opp, depth - 1, -beta, -alpha, ply + 1);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  if (alpha <= -90000 && beta >= 90000) ttSet(tk, best);
  return best;
}

function chooseBestEngineMove(g, side, level, seenPos) {
  const list = validMoves(g, side);
  if (!list.length) return null;
  const depth = (level === "easy" || level === "medium" || level === "fast") ? 1 : level === "hard" ? 3 : 2;
  const opp = side === "w" ? "b" : "w";
  const scored = list.map((m) => {
    const ng = copyG(g);
    stepPiece(ng, m);
    let val = -negamax(ng, opp, depth - 1, -99999, 99999, 1);
    const movedV = ENG_VAL[ng[m[2]][m[3]].toLowerCase()] || 0;
    const foeAtk = attackersOfSquare(ng, m[2], m[3], opp);
    if (foeAtk.length) {
      const myDef = isSquareDefendedBy(ng, m[2], m[3], side);
      const minFoe = Math.min(...foeAtk.map((a) => ENG_VAL[a.piece.toLowerCase()]));
      if (!myDef || minFoe < movedV) val -= movedV * 0.85;
    }
    const rep = (seenPos && seenPos[posKey(ng, opp)]) || 0;
    if (rep > 0) val -= rep * 95;
    if (level === "easy") val += (Math.random() - 0.5) * 140;
    if (level === "medium") val += (Math.random() - 0.5) * 110;
    return { m, val };
  }).sort((a, b) => b.val - a.val);
  if (level === "medium" && scored.length > 1 && Math.random() < 0.22) {
    return scored[Math.min(scored.length - 1, 1 + Math.floor(Math.random() * 3))].m;
  }
  const spread = level === "easy" ? 90 : level === "medium" ? 85 : 12;
  const pool = scored.filter((x) => scored[0].val - x.val <= spread);
  return pool[Math.floor(Math.random() * pool.length)].m;
}
function explainMoveForCoach(g, side, m) {
  const [sr, sc, tr, tc] = m;
  const piece = g[sr][sc];
  const cap = g[tr][tc];
  const k = piece.toLowerCase();
  const names = { p: "пішак", n: "кінь", b: "слон", r: "тура", q: "ферзь", k: "король" };
  const from = sqName(sr, sc), to = sqName(tr, tc);
  const ng = copyG(g);
  stepPiece(ng, m);
  const opp = side === "w" ? "b" : "w";
  const parts = [`Хід ${names[k]} ${from}→${to}.`];
  if (cap) {
    const diff = ENG_VAL[cap.toLowerCase()] - ENG_VAL[k];
    parts.push(diff > 0
      ? `Вигідне взяття: забираєш ${names[cap.toLowerCase()]} із перевагою за матеріалом.`
      : `Розмін на ${to}: спрощує позицію й прибирає активну фігуру суперника.`);
  }
  if (kingInCheck(ng, opp)) {
    parts.push("Дає шах і змушує суперника витратити темп на захист короля.");
  }
  if (Math.abs(tr - 3.5) + Math.abs(tc - 3.5) <= 2) {
    parts.push("Підсилює контроль центру та відкриває простір для маневрів.");
  } else if ((k === "n" || k === "b") && (sr === 0 || sr === 7)) {
    parts.push("Вводить легку фігуру в гру — важливий принцип розвитку.");
  }
  const oppBest = validMoves(ng, opp).some((om) => {
    const t = ng[om[2]][om[3]];
    return t && white(t) === (side === "w") && ENG_VAL[t.toLowerCase()] >= 320;
  });
  parts.push(oppBest
    ? "Увага: перевір, чи не лишається твоя фігура під нападом."
    : "Позиція лишається надійною без прямих тактичних втрат.");
  return parts.join(" ");
}
const BOT_OPENINGS = {
  free: { name: "Вільний", seq: [] },
  london: {
    name: "Лондон",
    seq: [
      { uci: "d2d4", note: "Лондонська система: захоплює центр під захистом ферзя." },
      { uci: "c1f4", note: "Лондонська система: виводить слона на f4 до ходу e3." },
      { uci: "e2e3", note: "Лондонська система: укріплює центр пішаковою пірамідою." },
      { uci: "g1f3", note: "Лондонська система: бере під контроль поле e5." }
    ]
  },
  grob: {
    name: "Гроб",
    seq: [
      { uci: "g2g4", note: "Атака Гроба: різкий фланговий випад із підготовкою Bg2." },
      { uci: "f1g2", note: "Атака Гроба: фіанкетує слона на велику діагональ h1–a8." },
      { uci: "h2h3", note: "Атака Гроба: підтримує пішака g4 від розміну." }
    ]
  },
  larsen: {
    name: "Німцовіч-Ларсен",
    seq: [
      { uci: "b2b3", note: "Атака Німцовіча–Ларсена: готує тиск слоном по діагоналі a1–h8." },
      { uci: "c1b2", note: "Атака Німцовіча–Ларсена: слон б’є по центру e5 і f6." },
      { uci: "e2e3", note: "Атака Німцовіча–Ларсена: відкриває королівського слона й тримає центр." },
      { uci: "g1f3", note: "Атака Німцовіча–Ларсена: підсилює контроль поля e5." }
    ]
  }
};

function pickOpeningBookMove(g, openingKey, whitePly) {
  const op = BOT_OPENINGS[openingKey];
  if (!op || !op.seq[whitePly]) return null;
  const item = op.seq[whitePly];
  const leg = validMoves(g, "w");
  const hit = leg.find((m) => sqName(m[0], m[1]) + sqName(m[2], m[3]) === item.uci);
  return hit ? { move: hit, note: item.note } : null;
}
const TRAINER_PLANS = {
  free: [],
  london: [
    { uci: "d7d5", note: "Одразу блокує просування e4 і закріплює центр.", avoid: "Уникай f7f5 — послаблює діагональ біля короля." },
    { uci: "g8f6", note: "Розвиває коня та бере під контроль поле e4.", avoid: "Уникай поспішного Qh4+ — ферзь втратить темпи." },
    { uci: "c7c5", note: "Атакує пішака d4 — головний підрив проти Лондона.", avoid: "Уникай пасивного a7a6 без боротьби за центр." },
    { uci: "b8c6", note: "Підсилює тиск на d4 і готує вихід ферзя на b6.", avoid: "Уникай перекриття пішака c7 конем до ходу c5." }
  ],
  grob: [
    { uci: "d7d5", note: "Бере центр і одразу відкриває слона c8 проти пішака g4.", avoid: "Уникай h7h5 — дозволяє білим закріпити фланг." },
    { uci: "c8g4", note: "Забирає ослабленого пішака g4 із темпом і активністю.", avoid: "Уникай відведення фігур у захист при відкритому центрі." },
    { uci: "e7e6", note: "Відкриває чорнопольного слона й укріплює центр.", avoid: "Уникай ранніх флангових атак до рокіровки." }
  ],
  larsen: [
    { uci: "e7e5", note: "Захоплює центр і обмежує дію білого слона на b2.", avoid: "Уникай b7b6 без потреби — послаблює власну діагональ." },
    { uci: "b8c6", note: "Надійно захищає пішака e5 від удару слона b2.", avoid: "Уникай d7d6 до розвитку коня, якщо e5 висить." },
    { uci: "g8f6", note: "Розвиває королівський фланг і готує швидку рокіровку.", avoid: "Уникай f7f6 — оголює короля по діагоналі a2–g8." }
  ]
};

function buildTrainerGuide(g, side, openingKey, ply, seenPos) {
  const names = { p: "пішак", n: "кінь", b: "слон", r: "тура", q: "ферзь", k: "король" };
  const plan = TRAINER_PLANS[openingKey] || [];
  const leg = validMoves(g, side);
  if (!leg.length) return { move: null, text: "Партію завершено: легальних ходів не залишилось." };
  const step = plan[ply];
  const bookMove = step && leg.find((m) => sqName(m[0], m[1]) + sqName(m[2], m[3]) === step.uci);
  const target = bookMove || chooseBestEngineMove(g, side, "hint", seenPos);
  const p = g[target[0]][target[1]];
  const from = sqName(target[0], target[1]), to = sqName(target[2], target[3]);
  const head = `Хід: ${names[p.toLowerCase()]} ${from}→${to}. `;
  const why = bookMove
    ? step.note + " " + step.avoid
    : "Адаптація до нової позиції: " + explainMoveForCoach(g, side, target) + " Уникай ходів, що залишають фігури без захисту.";
  const ng = copyG(g);
  stepPiece(ng, target);
  const opp = side === "w" ? "b" : "w";
  const oppNext = chooseBestEngineMove(ng, opp, "fast", seenPos);
  const after = oppNext
    ? ` Далі очікуй відповідь суперника ${sqName(oppNext[0], oppNext[1])}→${sqName(oppNext[2], oppNext[3])} і готуй розвиток та безпеку короля.`
    : " Позиція веде до вирішальної переваги.";
  return { move: target, text: head + why + after };
}
const MAT_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const MAT_NAME = { p: "пішак", n: "кінь", b: "слон", r: "тура", q: "ферзь", k: "король" };
const FULL_SET = { p: 8, n: 2, b: 2, r: 2, q: 1 };

function computeMaterial(g, mySide) {
  const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = g[r][c];
    if (!p) continue;
    const k = p.toLowerCase();
    if (MAT_VAL[k]) count[white(p) ? "w" : "b"][k] += 1;
  }
  const opp = mySide === "w" ? "b" : "w";
  const myLost = [], oppLost = [];
  let myPts = 0, oppPts = 0;
  for (const k of ["q", "r", "b", "n", "p"]) {
    const ml = Math.max(0, FULL_SET[k] - count[mySide][k]);
    const ol = Math.max(0, FULL_SET[k] - count[opp][k]);
    for (let i = 0; i < ml; i++) myLost.push(MAT_NAME[k]);
    for (let i = 0; i < ol; i++) oppLost.push(MAT_NAME[k]);
    myPts += count[mySide][k] * MAT_VAL[k];
    oppPts += count[opp][k] * MAT_VAL[k];
  }
  return { myLost, oppLost, diff: myPts - oppPts };
}
function analyzeMoveDetailed(prevG, nextG, side, m, seenPos) {
  const opp = side === "w" ? "b" : "w";
  const mvUci = sqName(m[0], m[1]) + "→" + sqName(m[2], m[3]);
  const best = chooseBestEngineMove(prevG, side, "fast", seenPos);
  const bestScore = best ? (() => {
    const bg = copyG(prevG); stepPiece(bg, best);
    return -quiesce(bg, opp, -99999, 99999, 2);
  })() : 0;
  const playedScore = -quiesce(nextG, opp, -99999, 99999, 2);
  const drop = Math.max(0, bestScore - playedScore);
  const grade = drop <= 25 ? "Відмінний хід"
    : drop <= 75 ? "Хороший хід"
    : drop <= 160 ? "Неточність"
    : drop <= 320 ? "Помилка" : "Серйозна помилка";
  const alt = best && (best[0] !== m[0] || best[1] !== m[1] || best[2] !== m[2] || best[3] !== m[3])
    ? `Краща альтернатива: ${sqName(best[0], best[1])}→${sqName(best[2], best[3])}.`
    : "Це один із найсильніших ходів у позиції.";
  const isW = side === "w";
  const myAtk = rawMoves(nextG, side).filter((x) => {
    const t = nextG[x[2]][x[3]];
    return t && white(t) !== isW && MAT_VAL[t.toLowerCase()];
  });
  const fromPiece = myAtk.filter((x) => x[0] === m[2] && x[1] === m[3]);
  const tac = [];
  if (kingInCheck(nextG, opp)) tac.push("матова/шахова атака на короля");
  if (fromPiece.length >= 2) tac.push("вилка або подвійний удар");
  const oppKing = opp === "w" ? "K" : "k";
  if (myAtk.some((x) => nextG[x[2]][x[3]] === oppKing)) tac.push("прямий тиск або зв’язка по лінії короля");
  const oppReply = chooseBestEngineMove(nextG, opp, "fast", seenPos);
  const hanging = validMoves(nextG, opp).some((x) => x[2] === m[2] && x[3] === m[3]);
  const risk = hanging
    ? `Увага: фігура на ${sqName(m[2], m[3])} потрапляє під удар.`
    : "Фігура не підставлена під пряме взяття.";
  const kingWarn = buildPositionReport(nextG, side);
  const nextTxt = oppReply
    ? `Ймовірна відповідь суперника: ${sqName(oppReply[0], oppReply[1])}→${sqName(oppReply[2], oppReply[3])}.`
    : "У суперника немає легальних ходів.";
  return `${grade} (${mvUci}). ${alt} ` +
    (tac.length ? `Тактика: ${tac.join(", ")}. ` : "Позиційний маневр без прямої вилки. ") +
    `${risk} ${kingWarn} ${nextTxt}`;
}
function attackersOfSquare(g, targetR, targetC, bySide) {
  const isW = bySide === "w";
  const hits = [];
  for (const m of rawMoves(g, bySide)) {
    if (m[2] === targetR && m[3] === targetC) {
      const p = g[m[0]][m[1]];
      if (p && white(p) === isW) {
        hits.push({
          piece: p,
          name: MAT_NAME[p.toLowerCase()],
          from: sqName(m[0], m[1])
        });
      }
    }
  }
  return hits;
}

function findKingSquare(g, side) {
  const k = side === "w" ? "K" : "k";
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (g[r][c] === k) return [r, c];
  }
  return null;
}

function inspectPosition(g, side) {
  const opp = side === "w" ? "b" : "w";
  const ksq = findKingSquare(g, side);
  const attackers = ksq ? attackersOfSquare(g, ksq[0], ksq[1], opp) : [];
  const inChk = attackers.length > 0;
  const leg = validMoves(g, side);
  const status = !leg.length ? (inChk ? "checkmate" : "stalemate") : (inChk ? "check" : "ok");
  return {
    status,
    inCheck: inChk,
    kingSq: ksq ? sqName(ksq[0], ksq[1]) : null,
    attackers,
    legalCount: leg.length
  };
}
function findHangingPieces(g, side) {
  const isW = side === "w";
  const opp = isW ? "b" : "w";
  const out = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = g[r][c];
    if (!p || white(p) !== isW || p.toLowerCase() === "k") continue;
    const foes = attackersOfSquare(g, r, c, opp);
    if (!foes.length) continue;
    const friends = attackersOfSquare(g, r, c, side);
    const minFoe = Math.min(...foes.map((x) => ENG_VAL[x.piece.toLowerCase()]));
    const myVal = ENG_VAL[p.toLowerCase()];
    if (!friends.length || minFoe < myVal) {
      out.push(`${MAT_NAME[p.toLowerCase()]} на ${sqName(r, c)}`);
    }
  }
  return out;
}

function findMateThreat(g, attackerSide, maxPlies) {
  const defSide = attackerSide === "w" ? "b" : "w";
  const list = validMoves(g, attackerSide);
  for (const m of list) {
    const g1 = copyG(g);
    stepPiece(g1, m);
    const info1 = inspectPosition(g1, defSide);
    if (info1.status === "checkmate") {
      return { plies: 1, uci: sqName(m[0], m[1]) + "→" + sqName(m[2], m[3]) };
    }
    if (maxPlies >= 2 && info1.inCheck) {
      const defs = validMoves(g1, defSide);
      if (defs.length && defs.every((dm) => {
        const g2 = copyG(g1);
        stepPiece(g2, dm);
        return Boolean(findMateThreat(g2, attackerSide, 1));
      })) {
        return { plies: 2, uci: sqName(m[0], m[1]) + "→" + sqName(m[2], m[3]) };
      }
    }
  }
  return null;
}

function buildPositionReport(g, side) {
  const opp = side === "w" ? "b" : "w";
  const info = inspectPosition(g, side);
  const who = info.attackers.map((a) => `${a.name} (${a.from})`).join(", ");
  if (info.status === "checkmate") {
    return `МАТ на ${info.kingSq}! Атакує: ${who}. Легальних ходів: 0 — король не може відійти, перекрити лінію чи забрати атакуючу фігуру. Партію завершено.`;
  }
  if (info.status === "stalemate") {
    return `ПАТ: король на ${info.kingSq} не під ударом, але легальних ходів 0. Нічия.`;
  }
  const notes = [];
  if (info.status === "check") {
    notes.push(`ШАХ королю на ${info.kingSq}! Атакує: ${who}. Потрібно відійти, перекрити лінію або забрати фігуру.`);
  }
  const mate = findMateThreat(g, opp, 2);
  if (mate) {
    notes.push(`Загроза мату у ${mate.plies} хід(и): суперник готує ${mate.uci}.`);
  }
  const hang = findHangingPieces(g, side);
  if (hang.length) {
    notes.push(`Незахищені або під вигідним ударом: ${hang.join(", ")}.`);
  }
  return notes.length ? notes.join(" ") : `Король на ${info.kingSq} не під шахом, прямих загроз мату немає.`;
}
Object.assign(BOT_OPENINGS, {
  french: {
    name: "Французький",
    side: "b",
    whiteFirst: "e2e4",
    seq: [
      { uci: "e7e6", note: "Французький захист: готує надійний підрив d5." },
      { uci: "d7d5", note: "Французький захист: атакує пішака e4 і фіксує центр." },
      { uci: "c7c5", note: "Французький захист: тисне на базу пішакового ланцюга d4." },
      { uci: "b8c6", note: "Французький захист: підсилює тиск на центр d4." }
    ]
  },
  slav: {
    name: "Слов'янський",
    side: "b",
    whiteFirst: "d2d4",
    seq: [
      { uci: "d7d5", note: "Слов'янський захист: одразу блокує центр на d5." },
      { uci: "c7c6", note: "Слов'янський захист: укріплює d5 і лишає слона c8 відкритим." },
      { uci: "g8f6", note: "Слов'янський захист: розвиває коня й контролює поле e4." },
      { uci: "c8f5", note: "Слов'янський захист: виводить слона за межі пішакового ланцюга." }
    ]
  },
  kid: {
    name: "Староіндійський",
    side: "b",
    whiteFirst: "d2d4",
    seq: [
      { uci: "g8f6", note: "Староіндійський захист: гнучкий контроль полів e4 та d5." },
      { uci: "g7g6", note: "Староіндійський захист: готує фіанкето слона на g7." },
      { uci: "f8g7", note: "Староіндійський захист: слон тисне по великій діагоналі h8–a1." },
      { uci: "d7d6", note: "Староіндійський захист: готує контрудар e5 або c5." }
    ]
  },
  modern: {
    name: "Сучасний",
    side: "b",
    whiteFirst: "e2e4",
    seq: [
      { uci: "g7g6", note: "Сучасний захист: віддає центр на старті під майбутній підрив." },
      { uci: "f8g7", note: "Сучасний захист: слон на g7 одразу тисне на центр d4." },
      { uci: "d7d6", note: "Сучасний захист: прикриває e5 і готує маневри фігур." },
      { uci: "b8d7", note: "Сучасний захист: гнучко підтримує просування e5 чи c5." }
    ]
  }
});

function pickBlackOpeningMove(g, openingKey, blackPly) {
  const op = BOT_OPENINGS[openingKey];
  if (!op || op.side !== "b" || !op.seq[blackPly]) return null;
  const item = op.seq[blackPly];
  const hit = validMoves(g, "b").find((m) => sqName(m[0], m[1]) + sqName(m[2], m[3]) === item.uci);
  return hit ? { move: hit, note: item.note } : null;
}
function computeCoachArrows(g, side, seenPos) {
  const opp = side === "w" ? "b" : "w";
  const good = chooseBestEngineMove(g, side, "hint", seenPos);
  const threats = findSeriousThreats(g, side);
  const parts = [];
  if (threats.length) {
    parts.push("Серйозні загрози: " + threats.map((t) => t.text).join("; ") + ".");
  } else {
    parts.push("Прямих серйозних загроз зараз немає.");
  }
  if (good) {
    const [sr, sc, tr, tc] = good;
    const p = g[sr][sc];
    const ng = copyG(g);
    stepPiece(ng, good);
    const left = findSeriousThreats(ng, side).length;
    const fix = left < threats.length ? "знімає загрозу" : "покращує позицію";
    parts.push(`Відповідь (зелена стрілка): ${MAT_NAME[p.toLowerCase()]} ${sqName(sr, sc)}→${sqName(tr, tc)} (${fix}).`);
  }
  return { good, threats: threats.map((t) => t.m), why: parts.join(" ") };
}
function isSquareDefendedBy(g, tr, tc, side) {
  const w = side === "w";
  const pr = w ? tr + 1 : tr - 1;
  const pawn = w ? "P" : "p";
  if (inside(pr, tc - 1) && g[pr][tc - 1] === pawn) return true;
  if (inside(pr, tc + 1) && g[pr][tc + 1] === pawn) return true;
  for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
    const r = tr + dr, c = tc + dc;
    if (inside(r, c) && g[r][c] === (w ? "N" : "n")) return true;
  }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const r = tr + dr, c = tc + dc;
    if (inside(r, c) && g[r][c] === (w ? "K" : "k")) return true;
  }
  const rays = [
    [[-1,-1],[-1,1],[1,-1],[1,1]], ["b", "q"],
    [[-1,0],[1,0],[0,-1],[0,1]], ["r", "q"]
  ];
  for (let i = 0; i < rays.length; i += 2) {
    for (const [dr, dc] of rays[i]) {
      let r = tr + dr, c = tc + dc;
      while (inside(r, c)) {
        const ch = g[r][c];
        if (ch) {
          if (white(ch) === w && rays[i + 1].includes(ch.toLowerCase())) return true;
          break;
        }
        r += dr; c += dc;
      }
    }
  }
  return false;
}
function findSeriousThreats(g, side) {
  const opp = side === "w" ? "b" : "w";
  const isW = side === "w";
  const list = validMoves(g, opp);
  const scored = [];
  const seen = new Set();
  for (const m of list) {
    const [sr, sc, tr, tc] = m;
    const key = `${sr}${sc}${tr}${tc}`;
    if (seen.has(key)) continue;
    const att = g[sr][sc];
    const tgt = g[tr][tc];
    if (!att) continue;
    const ng = copyG(g);
    stepPiece(ng, m);
    const givesMate = !validMoves(ng, side).length && kingInCheck(ng, side);
    const givesChk = kingInCheck(ng, side);
    let sev = 0;
    let reason = "";
    if (givesMate) {
      sev = 5000;
      reason = "мат у 1 хід";
    } else if (tgt && white(tgt) === isW) {
      const av = ENG_VAL[att.toLowerCase()];
      const tv = ENG_VAL[tgt.toLowerCase()];
      const canRecap = isSquareDefendedBy(ng, tr, tc, side);
      if (!canRecap && tv >= 100) {
        sev = 260 + tv;
        reason = `б’є незахищену фігуру (${MAT_NAME[tgt.toLowerCase()]})`;
      } else if (tv > av) {
        sev = 240 + (tv - av);
        reason = `вигідний удар по ${MAT_NAME[tgt.toLowerCase()]}`;
      }
    } else if (givesChk) {
      sev = 210;
      reason = "дає шах королю";
    }
    if (sev > 0) {
      seen.add(key);
      scored.push({ m, sev, text: `${MAT_NAME[att.toLowerCase()]} ${sqName(sr, sc)}→${sqName(tr, tc)} (${reason})` });
    }
  }
  return scored.sort((a, b) => b.sev - a.sev).slice(0, 4);
}
