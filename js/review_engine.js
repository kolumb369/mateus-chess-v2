function revReplay(moves, ply) {
  const g = startGrid();
  const meta = { castle: cloneCastle(FRESH_CASTLE), ep: null, halfMoves: 0 };
  const lim = Math.max(0, Math.min(ply, moves.length));
  let last = null;
  for (let i = 0; i < lim; i++) {
    stepPiece(g, moves[i], meta);
    last = moves[i];
  }
  return { grid: g, meta, last };
}

function revIsAttacked(g, tr, tc, bySide) {
  const byW = bySide === "w";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const ch = g[r][c];
      if (!ch || (ch === ch.toUpperCase()) !== byW) continue;
      const k = ch.toLowerCase();
      if (k === "p") {
        const dr = byW ? -1 : 1;
        if (r + dr === tr && Math.abs(c - tc) === 1) return true;
      } else if (k === "n") {
        const ar = Math.abs(r - tr), ac = Math.abs(c - tc);
        if ((ar === 2 && ac === 1) || (ar === 1 && ac === 2)) return true;
      } else if (k === "k") {
        if (Math.abs(r - tr) <= 1 && Math.abs(c - tc) <= 1 && (r !== tr || c !== tc)) return true;
      } else {
        const dr = Math.sign(tr - r), dc = Math.sign(tc - c);
        const diag = Math.abs(tr - r) === Math.abs(tc - c) && dr !== 0;
        const ortho = (r === tr || c === tc) && (dr !== 0 || dc !== 0);
        if ((k === "b" && diag) || (k === "r" && ortho) || (k === "q" && (diag || ortho))) {
          let rr = r + dr, cc = c + dc, ok = true;
          while (rr !== tr || cc !== tc) {
            if (g[rr][cc]) { ok = false; break; }
            rr += dr; cc += dc;
          }
          if (ok) return true;
        }
      }
    }
  }
  return false;
}

function revKingSq(g, side) {
  const tgt = side === "w" ? "K" : "k";
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (g[r][c] === tgt) return [r, c];
  return null;
}

function revLegalMoves(g, side, meta) {
  const isW = side === "w";
  const opp = isW ? "b" : "w";
  const raw = [];
  const push = (sr, sc, tr, tc, pr) => raw.push(pr ? [sr, sc, tr, tc, pr] : [sr, sc, tr, tc]);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const ch = g[r][c];
      if (!ch || (ch === ch.toUpperCase()) !== isW) continue;
      const k = ch.toLowerCase();
      if (k === "p") {
        const dir = isW ? -1 : 1;
        const startR = isW ? 6 : 1;
        const promoR = isW ? 0 : 7;
        const r1 = r + dir;
        if (inside(r1, c) && !g[r1][c]) {
          if (r1 === promoR) ["q", "r", "b", "n"].forEach((p) => push(r, c, r1, c, p));
          else push(r, c, r1, c);
          const r2 = r + dir * 2;
          if (r === startR && inside(r2, c) && !g[r2][c]) push(r, c, r2, c);
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inside(r1, nc)) continue;
          const t = g[r1][nc];
          if (t && (t === t.toUpperCase()) !== isW) {
            if (r1 === promoR) ["q", "r", "b", "n"].forEach((p) => push(r, c, r1, nc, p));
            else push(r, c, r1, nc);
          } else if (meta && meta.ep && meta.ep[0] === r1 && meta.ep[1] === nc) {
            push(r, c, r1, nc);
          }
        }
      } else if (k === "n") {
        for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
          const nr = r + dr, nc = c + dc;
          if (inside(nr, nc) && (!g[nr][nc] || (g[nr][nc] === g[nr][nc].toUpperCase()) !== isW)) push(r, c, nr, nc);
        }
      } else if (k === "k") {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nr = r + dr, nc = c + dc;
          if (inside(nr, nc) && (!g[nr][nc] || (g[nr][nc] === g[nr][nc].toUpperCase()) !== isW)) push(r, c, nr, nc);
        }
        const home = isW ? 7 : 0;
        if (meta && meta.castle && r === home && c === 4 && !revIsAttacked(g, home, 4, opp)) {
          if (meta.castle[isW ? "wK" : "bK"] && !g[home][5] && !g[home][6] && !revIsAttacked(g, home, 5, opp) && !revIsAttacked(g, home, 6, opp)) push(home, 4, home, 6);
          if (meta.castle[isW ? "wQ" : "bQ"] && !g[home][1] && !g[home][2] && !g[home][3] && !revIsAttacked(g, home, 3, opp) && !revIsAttacked(g, home, 2, opp)) push(home, 4, home, 2);
        }
      } else {
        const dirs = k === "b" ? [[-1,-1],[-1,1],[1,-1],[1,1]] : k === "r" ? [[-1,0],[1,0],[0,-1],[0,1]] : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (inside(nr, nc)) {
            if (!g[nr][nc]) push(r, c, nr, nc);
            else {
              if ((g[nr][nc] === g[nr][nc].toUpperCase()) !== isW) push(r, c, nr, nc);
              break;
            }
            nr += dr; nc += dc;
          }
        }
      }
    }
  }
  return raw.filter((mv) => {
    const ng = copyG(g);
    const nm = { castle: cloneCastle(meta.castle), ep: meta.ep || null, halfMoves: meta.halfMoves || 0 };
    stepPiece(ng, mv, nm);
    const ks = revKingSq(ng, side);
    return ks ? !revIsAttacked(ng, ks[0], ks[1], opp) : true;
  });
}

function revScoreMove(prevG, meta, side, mv) {
  const opp = side === "w" ? "b" : "w";
  const ng = copyG(prevG);
  const nm = { castle: cloneCastle(meta.castle), ep: meta.ep || null, halfMoves: meta.halfMoves || 0 };
  stepPiece(ng, mv, nm);
  const oppLeg = revLegalMoves(ng, opp, nm);
  const ks = revKingSq(ng, opp);
  const oppChk = ks ? revIsAttacked(ng, ks[0], ks[1], side) : false;
  if (oppLeg.length === 0) return oppChk ? 29000 : 0;
  return typeof fastStaticEval === "function" ? -fastStaticEval(ng, opp) : 0;
}

function analyzeReviewStep(moves, ply, viewerSide) {
  const cur = revReplay(moves, ply);
  if (ply <= 0) {
    return {
      grid: cur.grid, last: null, bestMove: null, threatMoves: [],
      badge: "Старт", isDrop: false, alternatives: [],
      text: "Стартова позиція партії. Натискай «Вперед ›» або обери хід зі списку нижче."
    };
  }
  const prev = revReplay(moves, ply - 1);
  const mover = (ply - 1) % 2 === 0 ? "w" : "b";
  const opp = mover === "w" ? "b" : "w";
  const mv = moves[ply - 1];
  const leg = revLegalMoves(prev.grid, mover, prev.meta);
  const uciOf = (m) => sqName(m[0], m[1]) + "→" + sqName(m[2], m[3]) + (m[4] ? "=" + m[4].toUpperCase() : "");
  const ranked = leg.map((c) => ({ m: c, uci: uciOf(c), sc: revScoreMove(prev.grid, prev.meta, mover, c) })).sort((a, b) => b.sc - a.sc);
  const best = ranked[0] || null;
  const playedUci = uciOf(mv);
  const played = ranked.find((x) => x.uci === playedUci) || { m: mv, uci: playedUci, sc: revScoreMove(prev.grid, prev.meta, mover, mv) };
  const loss = best ? Math.max(0, best.sc - played.sc) : 0;
  const badge = loss === 0 ? "Найкращий" : loss <= 25 ? "Відмінний" : loss <= 70 ? "Хороший" : loss <= 150 ? "Неточність" : loss <= 300 ? "Помилка" : "Груба помилка";

  const oppLeg = revLegalMoves(cur.grid, opp, cur.meta);
  const oppKs = revKingSq(cur.grid, opp);
  const oppChk = oppKs ? revIsAttacked(cur.grid, oppKs[0], oppKs[1], mover) : false;
  const attackers = (oppChk && typeof findCheckingAttackers === "function") ? findCheckingAttackers(cur.grid, opp) : [];
  const atkText = attackers.map((a) => `${a.name} із поля ${a.sq}`).join(" і ");
  let statusNote = "";
  if (oppLeg.length === 0 && oppChk) statusNote = `МАТ королю на ${sqName(oppKs[0], oppKs[1])}! Загроза: ${atkText}.`;
  else if (oppLeg.length === 0 && !oppChk) statusNote = "ПАТ! У суперника немає жодного легального ходу (нічия).";
  else if (oppChk) statusNote = `ШАХ королю на ${sqName(oppKs[0], oppKs[1])}! Загроза виникла від: ${atkText}.`;

  const movedP = prev.grid[mv[0]][mv[1]] || cur.grid[mv[2]][mv[3]];
  const capP = prev.grid[mv[2]][mv[3]];
  const pName = movedP ? MAT_NAME[movedP.toLowerCase()] : "фігура";
  const happened = capP ? `${pName} ${playedUci} забрав ${MAT_NAME[capP.toLowerCase()]}` : `${pName} перейшов ${playedUci}`;
  const better = best && best.uci !== playedUci ? `краще було ${best.uci}` : "зіграно найточніше легальне продовження";
  const bal = computeMaterial(cur.grid, viewerSide || "w").diff;
  return {
    grid: cur.grid,
    last: mv,
    bestMove: best ? best.m : null,
    threatMoves: attackers.map((a) => a.move),
    badge,
    isDrop: loss > 70,
    alternatives: ranked.slice(0, 3).map((x) => `${x.uci} (${(x.sc / 100).toFixed(1)})`),
    text: [`[${badge}] Що відбулося: ${happened}.`, statusNote, `Як краще: ${better}.`, `Вплив: матеріальний баланс ${bal > 0 ? "+" + bal : bal}.`].filter(Boolean).join(" ")
  };
}
