function detectPhaseV2(g, ply) {
  let pts = 0, queens = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const ch = g[r][c];
    if (!ch) continue;
    const k = ch.toLowerCase();
    if (k === "q") { queens++; pts += 9; }
    else if (k === "r") pts += 5;
    else if (k === "b" || k === "n") pts += 3;
  }
  if (queens === 0 || pts <= 26) return "Ендшпіль";
  if (ply <= 14 && pts >= 52) return "Дебют";
  return "Мітельшпіль";
}

function moveLabelV2(mv) {
  return sqName(mv[0], mv[1]) + "→" + sqName(mv[2], mv[3]) + (mv[4] ? "=" + mv[4].toUpperCase() : "");
}

function buildTrainerPackV2(st) {
  const leg = validMoves(st.grid, st.turn, st);
  if (!leg.length) return null;
  const opp = st.turn === "w" ? "b" : "w";
  const scored = leg.map((mv) => {
    const ng = copyG(st.grid);
    const nm = { castle: cloneCastle(st.castle), ep: st.ep, halfMoves: st.halfMoves || 0 };
    stepPiece(ng, mv, nm);
    const oppLeg = validMoves(ng, opp, nm);
    const chk = isKingAttackedStrict(ng, opp);
    const sc = !oppLeg.length ? (chk ? 29000 : 0) : -fastStaticEval(ng, opp);
    return { mv, label: moveLabelV2(mv), sc, evalTxt: (sc > 0 ? "+" : "") + (sc / 100).toFixed(1) };
  }).sort((a, b) => b.sc - a.sc).slice(0, 4);
  const op = typeof detectOpeningByMoves === "function" ? detectOpeningByMoves(st.moves) : null;
  return {
    phase: detectPhaseV2(st.grid, st.moves.length),
    opening: op && st.moves.length <= 14 ? op : null,
    options: scored,
    selectedIdx: 0
  };
}

function buildArrowsV2(pack) {
  if (!pack || !pack.options.length) return "";
  const pt = (r, c) => [c * 12.5 + 6.25, r * 12.5 + 6.25];
  const arrow = (mv, col, w, op) => {
    const [x1, y1] = pt(mv[0], mv[1]);
    const [x2, y2] = pt(mv[2], mv[3]);
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const ex = x2 - ux * 3, ey = y2 - uy * 3;
    const lx = ex - ux * 2.4 - uy * 1.9, ly = ey - uy * 2.4 + ux * 1.9;
    const rx = ex - ux * 2.4 + uy * 1.9, ry = ey - uy * 2.4 - ux * 1.9;
    return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/><polygon points="${x2},${y2} ${lx},${ly} ${rx},${ry}" fill="${col}" opacity="${op}"/>`;
  };
  const alts = pack.options.filter((_, i) => i !== pack.selectedIdx).map((o) => arrow(o.mv, "#8E939E", 1.4, 0.55)).join("");
  const best = arrow(pack.options[pack.selectedIdx].mv, "#6EE7B7", 2.1, 0.92);
  return `<svg class="v2-arrows" viewBox="0 0 100 100">${alts}${best}</svg>`;
}

function renderTrainerPanelV2(st, onRedraw) {
  const box = document.createElement("div");
  box.className = "tr-box";
  if (!st.pack || !st.pack.options.length) {
    box.textContent = "Доступних ходів немає.";
    return box;
  }
  const head = document.createElement("div");
  head.className = "tr-head";
  head.textContent = st.pack.opening ? `Дебют: ${st.pack.opening.name}` : st.pack.phase;
  box.appendChild(head);
  const grid = document.createElement("div");
  grid.className = "tr-grid";
  st.pack.options.forEach((opt, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tc-pill" + (st.pack.selectedIdx === i ? " on" : "");
    b.textContent = `${i === 0 ? "★ " : ""}${opt.label} (${opt.evalTxt})`;
    b.onclick = () => { st.pack.selectedIdx = i; onRedraw(); };
    grid.appendChild(b);
  });
  box.appendChild(grid);
  if (st.pack.opening) {
    const note = document.createElement("div");
    note.className = "tr-note";
    note.textContent = st.pack.opening.idea;
    box.appendChild(note);
  }
  return box;
}
