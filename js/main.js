const appState = {
  screen: "menu",
  mode: "bot",
  grid: startGrid(),
  turn: "w",
  castle: cloneCastle(FRESH_CASTLE),
  ep: null,
  halfMoves: 0,
  selected: null,
  status: "Твій хід (білі)"
};

function resetMatch(mode) {
  appState.screen = "game";
  appState.mode = mode;
  appState.grid = startGrid();
  appState.turn = "w";
  appState.castle = cloneCastle(FRESH_CASTLE);
  appState.ep = null;
  appState.halfMoves = 0;
  appState.selected = null;
  appState.status = "Твій хід (білі)";
  draw();
}

function tapSquare(r, c) {
  const leg = validMoves(appState.grid, appState.turn, appState);
  if (appState.selected) {
    const [sr, sc] = appState.selected;
    const mv = leg.find((m) => m[0] === sr && m[1] === sc && m[2] === r && m[3] === c);
    if (mv) {
      stepPiece(appState.grid, mv, appState);
      appState.selected = null;
      appState.turn = appState.turn === "w" ? "b" : "w";
      if (appState.mode === "bot" && appState.turn === "b") {
        const reply = searchBestMoveTimed(appState.grid, appState, "b", 3, 240).move;
        if (reply) {
          stepPiece(appState.grid, reply, appState);
          appState.turn = "w";
        }
      }
      const nextLeg = validMoves(appState.grid, appState.turn, appState);
      appState.status = nextLeg.length
        ? (appState.turn === "w" ? "Хід білих" : "Хід чорних")
        : (isKingAttackedStrict(appState.grid, appState.turn) ? "Мат" : "Пат");
      draw();
      return;
    }
  }
  const ch = appState.grid[r][c];
  appState.selected = ch && ((ch === ch.toUpperCase()) === (appState.turn === "w")) ? [r, c] : null;
  draw();
}

function draw() {
  const root = document.getElementById("app");
  root.innerHTML = "";
  if (appState.screen === "menu") {
    root.innerHTML = `<h1 class="title">MATEUS CHESS</h1><p class="sub">— ШАХОВИЙ ТРЕНАЖЕР —</p>`;
    [["Грати з ботом", "bot", true], ["Сам із собою", "solo", false]].forEach(([label, mode, prim]) => {
      const b = document.createElement("button");
      b.className = "btn" + (prim ? " primary" : "");
      b.textContent = label;
      b.onclick = () => resetMatch(mode);
      root.appendChild(b);
    });
    return;
  }
  const st = document.createElement("div");
  st.className = "status";
  st.textContent = appState.status;
  root.appendChild(st);

  const leg = validMoves(appState.grid, appState.turn, appState);
  const dots = appState.selected
    ? leg.filter((m) => m[0] === appState.selected[0] && m[1] === appState.selected[1])
    : [];
  const board = document.createElement("div");
  board.className = "board";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = document.createElement("div");
      const isSel = appState.selected && appState.selected[0] === r && appState.selected[1] === c;
      const isDot = dots.some((m) => m[2] === r && m[3] === c);
      sq.className = "sq" + (isSel ? " sel" : "") + (isDot ? " dot" : "");
      const ch = appState.grid[r][c];
      if (ch) {
        const key = (ch === ch.toUpperCase() ? "w" : "b") + ch.toUpperCase();
        sq.innerHTML = `<img src="assets/pieces/2d-matte/${key}.png" alt="${key}">`;
      }
      sq.onclick = () => tapSquare(r, c);
      board.appendChild(sq);
    }
  }
  root.appendChild(board);

  const back = document.createElement("button");
  back.className = "btn";
  back.textContent = "Головне меню";
  back.onclick = () => { appState.screen = "menu"; draw(); };
  root.appendChild(back);
}
draw();
