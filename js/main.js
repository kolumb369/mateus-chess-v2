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
  const rows = Array.from({ length: 8 }, (_, i) => (flipped ? 7 - i : i));
  const cols = Array.from({ length: 8 }, (_, i) => (flipped ? 7 - i : i));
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

function addBtn(parent, label, primary, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn" + (primary ? " primary" : "");
  b.textContent = label;
  b.onclick = fn;
  parent.appendChild(b);
}

function draw() {
  const root = document.getElementById("app");
  if (!root) return;
  root.innerHTML = "";
  const sc = appState.screen;
  if (sc === "menu") {
    root.innerHTML = `<h1 class="title">MATEUS CHESS</h1><p class="sub">—  ШАХОВИЙ ТРЕНАЖЕР  —</p>`;
    addBtn(root, "Грати", true, () => { appState.screen = "play"; draw(); });
    addBtn(root, "Профіль", false, () => { appState.screen = "profile"; draw(); });
    addBtn(root, "Теорія", false, () => { appState.screen = "theory"; draw(); });
    addBtn(root, "Налаштування", false, () => { appState.screen = "settings"; draw(); });
  } else if (sc === "play") {
    root.innerHTML = `<h1 class="title">ГРАТИ</h1><p class="sub">—  РЕЖИМ І ЧАС  —</p>`;
    root.appendChild(renderTimePicker(appState, draw));
    addBtn(root, "Грати з ботом", true, () => resetMatch("bot"));
    addBtn(root, "Тренажер", false, () => resetMatch("trainer"));
    addBtn(root, "Сам із собою", false, () => resetMatch("solo"));
    addBtn(root, "Онлайн за кодом", false, () => { appState.screen = "online"; draw(); });
    addBtn(root, "Назад", false, () => { appState.screen = "menu"; draw(); });
  } else if (sc === "profile") {
    const prof = readV2Profile();
    root.innerHTML = `<h1 class="title">ПРОФІЛЬ</h1><p class="sub">—  ${prof.elo} ELO  —</p>`;
    const box = document.createElement("div");
    box.className = "tr-box tr-note";
    box.textContent = `${prof.name} · Перемог: ${prof.w} · Нічиїх: ${prof.d} · Поразок: ${prof.l}`;
    root.appendChild(box);
    addBtn(root, "Назад", true, () => { appState.screen = "menu"; draw(); });
  } else if (sc === "theory") {
    root.innerHTML = `<h1 class="title">ТЕОРІЯ</h1><p class="sub">—  ОСНОВИ ДЕБЮТУ  —</p>`;
    const box = document.createElement("div");
    box.className = "tr-box tr-note";
    box.textContent = "Контролюй центр (e4, d4, e5, d5), швидко виводь коней і слонів, рокіруйся для безпеки короля та не ходи двічі однією фігурою без потреби.";
    root.appendChild(box);
    addBtn(root, "Тренажер", true, () => resetMatch("trainer"));
    addBtn(root, "Назад", false, () => { appState.screen = "menu"; draw(); });
  } else if (sc === "settings") {
    const prof = readV2Profile();
    root.innerHTML = `<h1 class="title">НАЛАШТУВАННЯ</h1><p class="sub">—  ПРОФІЛЬ І МОВА  —</p>`;
    const inp = document.createElement("input");
    inp.className = "v2-inp";
    inp.placeholder = "Твій нікнейм";
    inp.maxLength = 20;
    inp.value = prof.name;
    inp.oninput = () => saveV2ProfileName(inp.value);
    root.appendChild(inp);
    const langRow = document.createElement("div");
    langRow.className = "row-2";
    const cur = getV2Lang();
    addBtn(langRow, "Українська", cur === "uk", () => setV2Lang("uk"));
    addBtn(langRow, "English", cur === "en", () => setV2Lang("en"));
    root.appendChild(langRow);
    addBtn(root, "Назад", true, () => { appState.screen = "menu"; draw(); });
  } else if (sc === "online") {
    renderOnlineScreenV2(root, appState);
  } else if (sc === "review") {
    const info = analyzeReviewStep(appState.moves, appState.reviewPly, "w");
    const st = document.createElement("div");
    st.className = "status";
    st.textContent = `Аналіз · хід ${appState.reviewPly} / ${appState.moves.length}`;
    root.appendChild(st);
    root.appendChild(renderGridV2(info.grid, [], null, false));
    const note = document.createElement("div");
    note.className = "tr-box tr-note";
    note.textContent = info.text;
    root.appendChild(note);
    const nav = document.createElement("div");
    nav.className = "row-2";
    addBtn(nav, "‹ Назад", false, () => { appState.reviewPly = Math.max(0, appState.reviewPly - 1); draw(); });
    addBtn(nav, "Вперед ›", false, () => { appState.reviewPly = Math.min(appState.moves.length, appState.reviewPly + 1); draw(); });
    root.appendChild(nav);
    addBtn(root, "До партії", true, () => { appState.screen = "game"; draw(); });
  } else {
    const isOn = appState.mode === "online";
    if (isOn) {
      const opp = appState.online.opp;
      const ob = document.createElement("div");
      ob.className = "opp-bar";
      ob.innerHTML = `<span>${opp.name}</span><span>${opp.elo} Elo · Профіль</span>`;
      ob.onclick = () => { appState.online.showOpp = !appState.online.showOpp; draw(); };
      root.appendChild(ob);
      if (appState.online.showOpp) {
        const card = document.createElement("div");
        card.className = "tr-box tr-note";
        card.textContent = `${opp.name} · ${opp.elo} Elo · Перемог: ${opp.w}, Нічиїх: ${opp.d}, Поразок: ${opp.l}`;
        root.appendChild(card);
      }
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
    root.appendChild(renderGridV2(appState.grid, dots, appState.mode === "trainer" ? appState.pack : null, isOn && appState.online.mySide === "b"));
    if (appState.mode === "trainer") root.appendChild(renderTrainerPanelV2(appState, draw));
    if (isOn && appState.online.drawIncoming && !appState.over) {
      const box = document.createElement("div");
      box.className = "tr-box";
      box.innerHTML = `<div class="tr-head">${appState.online.opp.name} пропонує нічию</div>`;
      const r = document.createElement("div");
      r.className = "row-2";
      addBtn(r, "Прийняти", true, () => { appState.online.drawIncoming = false; sendOnlineV2(appState, { type: "draw_accept" }); finishV2Match(appState, 0.5, "Нічия за згодою"); draw(); });
      addBtn(r, "Відхилити", false, () => { appState.online.drawIncoming = false; sendOnlineV2(appState, { type: "draw_decline" }); draw(); });
      box.appendChild(r);
      root.appendChild(box);
    }
    const row = document.createElement("div");
    row.className = "row-2";
    if (isOn) {
      addBtn(row, appState.online.drawSent ? "Запит надіслано" : "Нічия", false, () => {
        if (!appState.over && !appState.online.drawSent) { appState.online.drawSent = true; sendOnlineV2(appState, { type: "draw_offer" }); draw(); }
      });
      addBtn(row, "Здатися", false, () => {
        if (!appState.over) { sendOnlineV2(appState, { type: "resign" }); finishV2Match(appState, 0, "Здача партії"); draw(); }
      });
    } else {
      addBtn(row, "Аналіз", false, () => { appState.reviewPly = 0; appState.screen = "review"; draw(); });
      addBtn(row, "Меню", false, () => { appState.screen = "menu"; draw(); });
    }
    root.appendChild(row);
    if (isOn) addBtn(root, "Меню", false, () => { stopOnlineV2(appState); appState.screen = "menu"; draw(); });
  }
  mountV2Overlays(appState);
}

if (!window.__v2Clk) window.__v2Clk = setInterval(tickClock, 500);
draw();
