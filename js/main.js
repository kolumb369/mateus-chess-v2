const appState = {
  screen: "menu",
  mode: "bot",
  timeId: "10+0",
  clockW: 600,
  clockB: 600,
  clockStarted: false,
  lastTick: Date.now(),
  over: false,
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
  appState.over = false;
  appState.grid = startGrid();
  appState.turn = "w";
  appState.castle = cloneCastle(FRESH_CASTLE);
  appState.ep = null;
  appState.halfMoves = 0;
  appState.selected = null;
  syncClocksFromPreset(appState);
  appState.status = "Твій хід (білі)";
  draw();
}

function tickClock() {
  if (appState.screen !== "game" || appState.over || !appState.clockStarted || appState.timeId === "off") {
    appState.lastTick = Date.now();
    return;
  }
  const now = Date.now();
  const dt = Math.min(2, (now - appState.lastTick) / 1000);
  appState.lastTick = now;
  if (appState.turn === "w") appState.clockW = Math.max(0, appState.clockW - dt);
  else appState.clockB = Math.max(0, appState.clockB - dt);
  if (appState.clockW <= 0 || appState.clockB <= 0) {
    appState.over = true;
    appState.status = appState.clockW <= 0 ? "Час білих вийшов" : "Час чорних вийшов";
    draw();
    return;
  }
  const wEl = document.getElementById("clk-w");
  const bEl = document.getElementById("clk-b");
  if (wEl) wEl.textContent = fmtTime(appState.clockW);
  if (bEl) bEl.textContent = fmtTime(appState.clockB);
}

function tapSquare(r, c) {
  if (appState.over) return;
  const leg = validMoves(appState.grid, appState.turn, appState);
  if (appState.selected) {
    const [sr, sc] = appState.selected;
    const mv = leg.find((m) => m[0] === sr && m[1] === sc && m[2] === r && m[3] === c);
    if (mv) {
      const mover = appState.turn;
      stepPiece(appState.grid, mv, appState);
      if (!appState.clockStarted) {
        appState.clockStarted = true;
        appState.lastTick = Date.now();
      }
      addMoveIncrement(appState, mover);
      appState.selected = null;
      appState.turn = mover === "w" ? "b" : "w";
      if (appState.mode === "bot" && appState.turn === "b") {
        const reply = searchBestMoveTimed(appState.grid, appState, "b", 3, 240).move;
        if (reply) {
          stepPiece(appState.grid, reply, appState);
          addMoveIncrement(appState, "b");
          appState.turn = "w";
        }
      }
      const nextLeg = validMoves(appState.grid, appState.turn, appState);
      if (!nextLeg.length) {
        appState.over = true;
        appState.status = isKingAttackedStrict(appState.grid, appState.turn) ? "Мат" : "Пат";
      } else {
        appState.status = appState.turn === "w" ? "Хід білих" : "Хід чорних";
      }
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
    root.appendChild(renderTimePicker(appState, draw));
    [["Грати з ботом", "bot", true], ["Сам із собою", "solo", false]].forEach(([label, mode, prim]) => {
      const b = document.createElement("button");
      b.className = "btn" + (prim ? " primary" : "");
      b.textContent = label;
      b.onclick = () => resetMatch(mode);
      root.appendChild(b);
    });
    return;
  }
  if (appState.timeId !== "off") {
    const bar = document.createElement("div");
    bar.className = "clocks";
    bar.innerHTML = `<div class="clk ${appState.turn === "b" ? "turn" : ""}"><span>Чорні</span><span id="clk-b">${fmtTime(appState.clockB)}</span></div><div class="clk ${appState.turn === "w" ? "turn" : ""}"><span>Білі</span><span id="clk-w">${fmtTime(appState.clockW)}</span></div>`;
    root.appendChild(bar);
  }
  const st = document.createElement("div");
  st.className = "status";
  st.textContent = appState.status;
  root.appendChild(st);
  const leg = validMoves(appState.grid, appState.turn, appState);
  const dots = appState.selected ? leg.filter((m) => m[0] === appState.selected[0] && m[1] === appState.selected[1]) : [];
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
if (!window.__v2Clk) window.__v2Clk = setInterval(tickClock, 500);
draw();
