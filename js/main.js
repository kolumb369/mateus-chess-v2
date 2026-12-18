const appState = {
  screen: "menu",
  mode: "bot",
  timeId: "10+0",
  clockW: 600,
  clockB: 600,
  clockStarted: false,
  lastTick: Date.now(),
  over: false,
  summary: null,
  grid: startGrid(),
  turn: "w",
  castle: cloneCastle(FRESH_CASTLE),
  ep: null,
  halfMoves: 0,
  moves: [],
  reviewPly: 0,
  pack: null,
  selected: null,
  online: makeOnlineStateV2(),
  status: "Твій хід (білі)"
};

function resetMatch(mode) {
  stopOnlineV2(appState);
  appState.screen = "game";
  appState.mode = mode;
  appState.over = false;
  appState.summary = null;
  appState.grid = startGrid();
  appState.turn = "w";
  appState.castle = cloneCastle(FRESH_CASTLE);
  appState.ep = null;
  appState.halfMoves = 0;
  appState.moves = [];
  appState.selected = null;
  syncClocksFromPreset(appState);
  appState.pack = mode === "trainer" ? buildTrainerPackV2(appState) : null;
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
    const wFlag = appState.clockW <= 0;
    const sc = appState.mode === "online" ? ((wFlag ? "w" : "b") === appState.online.mySide ? 0 : 1) : (wFlag ? 0 : 1);
    finishV2Match(appState, sc, wFlag ? "Час білих вийшов" : "Час чорних вийшов");
    draw();
    return;
  }
  const wEl = document.getElementById("clk-w");
  const bEl = document.getElementById("clk-b");
  if (wEl) wEl.textContent = fmtTime(appState.clockW);
  if (bEl) bEl.textContent = fmtTime(appState.clockB);
}

function tapSquare(r, c) {
  if (appState.over || appState.screen !== "game") return;
  if (appState.mode === "online" && appState.turn !== appState.online.mySide) return;
  const leg = validMoves(appState.grid, appState.turn, appState);
  if (appState.selected) {
    const [sr, sc] = appState.selected;
    const mv = leg.find((m) => m[0] === sr && m[1] === sc && m[2] === r && m[3] === c);
    if (mv) {
      const mover = appState.turn;
      stepPiece(appState.grid, mv, appState);
      appState.moves.push(mv);
      if (appState.mode === "online") sendOnlineV2(appState, { type: "move", mv });
      if (!appState.clockStarted) { appState.clockStarted = true; appState.lastTick = Date.now(); }
      addMoveIncrement(appState, mover);
      appState.selected = null;
      appState.turn = mover === "w" ? "b" : "w";
      if ((appState.mode === "bot" || appState.mode === "trainer") && appState.turn === "b") {
        const reply = searchBestMoveTimed(appState.grid, appState, "b", 3, 240).move;
        if (reply) {
          stepPiece(appState.grid, reply, appState);
          appState.moves.push(reply);
          addMoveIncrement(appState, "b");
          appState.turn = "w";
        }
      }
      const nextLeg = validMoves(appState.grid, appState.turn, appState);
      if (!nextLeg.length) {
        const chk = isKingAttackedStrict(appState.grid, appState.turn);
        const sc = !chk ? 0.5 : (appState.mode === "online" ? (appState.turn !== appState.online.mySide ? 1 : 0) : (appState.turn === "b" ? 1 : 0));
        finishV2Match(appState, sc, chk ? "Мат" : "Пат");
      } else {
        appState.pack = appState.mode === "trainer" ? buildTrainerPackV2(appState) : null;
        appState.status = appState.mode === "online"
          ? (appState.turn === appState.online.mySide ? "Онлайн: твій хід" : "Онлайн: хід суперника")
          : (appState.turn === "w" ? "Хід білих" : "Хід чорних");
      }
      draw();
      return;
    }
  }
  const ch = appState.grid[r][c];
  appState.selected = ch && ((ch === ch.toUpperCase()) === (appState.turn === "w")) ? [r, c] : null;
  draw();
}

function renderGridV2(grid, dots, pack, flipped) {
  const board = document.createElement("div");
  board.className = "board";
  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  rows.forEach((r) => cols.forEach((c) => {
    const sq = document.createElement("div");
    const isSel = appState.screen === "game" && appState.selected && appState.selected[0] === r && appState.selected[1] === c;
    const isDot = dots.some((m) => m[2] === r && m[3] === c);
    sq.className = "sq" + (isSel ? " sel" : "") + (isDot ? " dot" : "");
    const ch = grid[r][c];
    if (ch) {
      const key = (ch === ch.toUpperCase() ? "w" : "b") + ch.toUpperCase();
      sq.innerHTML = `<img src="assets/pieces/2d-matte/${key}.png" alt="${key}">`;
    }
    sq.onclick = () => tapSquare(r, c);
    board.appendChild(sq);
  }));
  if (pack) board.insertAdjacentHTML("beforeend", buildArrowsV2(pack));
  return board;
}

function draw() {
  const root = document.getElementById("app");
  root.innerHTML = "";
  if (appState.screen === "menu") {
    root.innerHTML = `<h1 class="title">MATEUS CHESS</h1><p class="sub">— ШАХОВИЙ ТРЕНАЖЕР —</p>`;
    root.appendChild(renderTimePicker(appState, draw));
    [["Грати з ботом", "bot", true], ["Тренажер", "trainer", false], ["Сам із собою", "solo", false]].forEach(([label, mode, prim]) => {
      const b = document.createElement("button");
      b.className = "btn" + (prim ? " primary" : "");
      b.textContent = label;
      b.onclick = () => resetMatch(mode);
      root.appendChild(b);
    });
    const onBtn = document.createElement("button");
    onBtn.className = "btn";
    onBtn.textContent = "Онлайн за кодом";
    onBtn.onclick = () => { appState.screen = "online"; draw(); };
    root.appendChild(onBtn);
    return;
  }
  if (appState.screen === "online") { renderOnlineScreenV2(root, appState); return; }
  if (appState.screen === "review") {
    const info = analyzeReviewStep(appState.moves, appState.reviewPly, "w");
    const st = document.createElement("div"); st.className = "status";
    st.textContent = `Аналіз · хід ${appState.reviewPly} / ${appState.moves.length}`;
    root.appendChild(st);
    root.appendChild(renderGridV2(info.grid, [], null, false));
    const note = document.createElement("div"); note.className = "tr-box tr-note"; note.textContent = info.text; root.appendChild(note);
    const nav = document.createElement("div"); nav.className = "row-2";
    const prev = document.createElement("button"); prev.className = "btn"; prev.textContent = "‹ Назад";
    prev.onclick = () => { appState.reviewPly = Math.max(0, appState.reviewPly - 1); draw(); };
    const next = document.createElement("button"); next.className = "btn"; next.textContent = "Вперед ›";
    next.onclick = () => { appState.reviewPly = Math.min(appState.moves.length, appState.reviewPly + 1); draw(); };
    nav.appendChild(prev); nav.appendChild(next); root.appendChild(nav);
    const back = document.createElement("button"); back.className = "btn primary"; back.textContent = "До партії";
    back.onclick = () => { appState.screen = "game"; draw(); };
    root.appendChild(back);
    return;
  }
  const isOn = appState.mode === "online";
  if (isOn) {
    const opp = appState.online.opp;
    const ob = document.createElement("div"); ob.className = "opp-bar";
    ob.innerHTML = `<span>${opp.name}</span><span>${opp.elo} Elo · Профіль</span>`;
    ob.onclick = () => { appState.online.showOpp = !appState.online.showOpp; draw(); };
    root.appendChild(ob);
    if (appState.online.showOpp) {
      const card = document.createElement("div"); card.className = "tr-box tr-note";
      card.textContent = `${opp.name} · ${opp.elo} Elo · Перемог: ${opp.w}, Нічиїх: ${opp.d}, Поразок: ${opp.l}`;
      root.appendChild(card);
    }
  }
  if (appState.timeId !== "off") {
    const bar = document.createElement("div"); bar.className = "clocks";
    bar.innerHTML = `<div class="clk ${appState.turn === "b" ? "turn" : ""}"><span>Чорні</span><span id="clk-b">${fmtTime(appState.clockB)}</span></div><div class="clk ${appState.turn === "w" ? "turn" : ""}"><span>Білі</span><span id="clk-w">${fmtTime(appState.clockW)}</span></div>`;
    root.appendChild(bar);
  }
  const st = document.createElement("div"); st.className = "status"; st.textContent = appState.status; root.appendChild(st);
  const leg = validMoves(appState.grid, appState.turn, appState);
  const dots = appState.selected ? leg.filter((m) => m[0] === appState.selected[0] && m[1] === appState.selected[1]) : [];
  root.appendChild(renderGridV2(appState.grid, dots, appState.mode === "trainer" ? appState.pack : null, isOn && appState.online.mySide === "b"));
  if (appState.mode === "trainer") root.appendChild(renderTrainerPanelV2(appState, draw));
  if (isOn && appState.online.drawIncoming && !appState.over) {
    const box = document.createElement("div"); box.className = "tr-box";
    box.innerHTML = `<div class="tr-head">${appState.online.opp.name} пропонує нічию</div>`;
    const r = document.createElement("div"); r.className = "row-2";
    const ok = document.createElement("button"); ok.className = "btn primary"; ok.textContent = "Прийняти";
    ok.onclick = () => { appState.online.drawIncoming = false; sendOnlineV2(appState, { type: "draw_accept" }); finishV2Match(appState, 0.5, "Нічия за згодою"); draw(); };
    const no = document.createElement("button"); no.className = "btn"; no.textContent = "Відхилити";
    no.onclick = () => { appState.online.drawIncoming = false; sendOnlineV2(appState, { type: "draw_decline" }); draw(); };
    r.appendChild(ok); r.appendChild(no); box.appendChild(r); root.appendChild(box);
  }
  const row = document.createElement("div"); row.className = "row-2";
  if (isOn) {
    const dr = document.createElement("button"); dr.className = "btn";
    dr.textContent = appState.online.drawSent ? "Запит надіслано" : "Нічия";
    dr.onclick = () => { if (!appState.over && !appState.online.drawSent) { appState.online.drawSent = true; sendOnlineV2(appState, { type: "draw_offer" }); draw(); } };
    const rs = document.createElement("button"); rs.className = "btn"; rs.textContent = "Здатися";
    rs.onclick = () => { if (!appState.over) { sendOnlineV2(appState, { type: "resign" }); finishV2Match(appState, 0, "Здача партії"); draw(); } };
    row.appendChild(dr); row.appendChild(rs);
  } else {
    const rev = document.createElement("button"); rev.className = "btn"; rev.textContent = "Аналіз";
    rev.onclick = () => { appState.reviewPly = 0; appState.screen = "review"; draw(); };
    const back = document.createElement("button"); back.className = "btn"; back.textContent = "Меню";
    back.onclick = () => { appState.screen = "menu"; draw(); };
    row.appendChild(rev); row.appendChild(back);
  }
  root.appendChild(row);
  if (isOn) {
    const exit = document.createElement("button"); exit.className = "btn"; exit.textContent = "Меню";
    exit.onclick = () => { stopOnlineV2(appState); appState.screen = "menu"; draw(); };
    root.appendChild(exit);
  }
}
if (!window.__v2Clk) window.__v2Clk = setInterval(tickClock, 500);
draw();

const _v2BaseDraw = draw;
draw = function () { _v2BaseDraw(); mountV2Overlays(appState); };
draw();
