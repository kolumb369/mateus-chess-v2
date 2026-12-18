function findKingSquare(g, side) {
  const target = side === "w" ? "K" : "k";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (g[r][c] === target) return [r, c];
    }
  }
  return null;
}

function isKingAttackedStrict(g, side) {
  const kSq = findKingSquare(g, side);
  if (!kSq) return false;
  const opp = side === "w" ? "b" : "w";
  if (typeof isSquareDefendedBy === "function") {
    return isSquareDefendedBy(g, kSq[0], kSq[1], opp);
  }
  return typeof kingInCheck === "function" ? kingInCheck(g, side) : false;
}

function findCheckingAttackers(g, kingSide) {
  const kSq = findKingSquare(g, kingSide);
  if (!kSq) return [];
  const [kr, kc] = kSq;
  const opp = kingSide === "w" ? "b" : "w";
  const oppIsW = opp === "w";
  const found = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const ch = g[r][c];
      if (!ch || white(ch) !== oppIsW) continue;
      const k = ch.toLowerCase();
      let hits = false;
      if (k === "p") {
        const dr = oppIsW ? -1 : 1;
        hits = (r + dr === kr) && Math.abs(c - kc) === 1;
      } else if (k === "n") {
        const adr = Math.abs(r - kr), adc = Math.abs(c - kc);
        hits = (adr === 2 && adc === 1) || (adr === 1 && adc === 2);
      } else if (k === "k") {
        hits = Math.abs(r - kr) <= 1 && Math.abs(c - kc) <= 1 && (r !== kr || c !== kc);
      } else {
        const dr = Math.sign(kr - r), dc = Math.sign(kc - c);
        const diag = Math.abs(kr - r) === Math.abs(kc - c) && dr !== 0;
        const ortho = (r === kr || c === kc) && (dr !== 0 || dc !== 0);
        if ((k === "b" && diag) || (k === "r" && ortho) || (k === "q" && (diag || ortho))) {
          let rr = r + dr, cc = c + dc, clear = true;
          while (rr !== kr || cc !== kc) {
            if (g[rr][cc]) { clear = false; break; }
            rr += dr; cc += dc;
          }
          hits = clear;
        }
      }
      if (hits) {
        found.push({
          from: [r, c],
          to: [kr, kc],
          move: [r, c, kr, kc],
          piece: ch,
          name: (typeof MAT_NAME !== "undefined" && MAT_NAME[k]) ? MAT_NAME[k] : "фігура",
          sq: sqName(r, c)
        });
      }
    }
  }
  return found;
}

function isMoveTrulyLegal(g, side, mv, meta) {
  if (!mv || mv.length < 4) return false;
  const [sr, sc, tr, tc] = mv;
  if (!inside(sr, sc) || !inside(tr, tc)) return false;
  const ch = g[sr][sc];
  if (!ch || white(ch) !== (side === "w")) return false;
  const tgt = g[tr][tc];
  if (tgt && white(tgt) === (side === "w")) return false;
  const ng = copyG(g);
  const nm = meta && meta.castle
    ? { castle: cloneCastle(meta.castle), ep: meta.ep || null, halfMoves: meta.halfMoves || 0 }
    : { castle: cloneCastle(FRESH_CASTLE), ep: null, halfMoves: 0 };
  stepPiece(ng, mv, nm);
  return !isKingAttackedStrict(ng, side);
}

function getStrictLegalMoves(g, side, meta) {
  const raw = typeof _origValidMoves === "function" ? _origValidMoves(g, side, meta) : [];
  return raw.filter((m) => isMoveTrulyLegal(g, side, m, meta));
}

if (typeof validMoves === "function" && typeof _origValidMoves !== "function") {
  var _origValidMoves = validMoves;
  validMoves = function (g, side, meta) {
    return getStrictLegalMoves(g, side, meta);
  };
}
