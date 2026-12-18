const V2_ROOM_PREFIX = "mateus-v2-room-";

function readV2Profile() {
  try {
    const p = JSON.parse(localStorage.getItem("mateus_v2_profile") || "{}");
    return {
      name: p.name || "Гравець",
      elo: Number(p.elo) || 500,
      w: Number(p.w) || 0,
      d: Number(p.d) || 0,
      l: Number(p.l) || 0
    };
  } catch (_) {
    return { name: "Гравець", elo: 500, w: 0, d: 0, l: 0 };
  }
}

function saveV2ProfileName(name) {
  const p = readV2Profile();
  p.name = (name || "").trim().slice(0, 20) || "Гравець";
  try { localStorage.setItem("mateus_v2_profile", JSON.stringify(p)); } catch (_) {}
}

function makeOnlineStateV2() {
  return {
    active: false,
    peer: null,
    conn: null,
    mySide: "w",
    code: "",
    joinCode: "",
    opp: { name: "Суперник", elo: 500, w: 0, d: 0, l: 0 },
    drawIncoming: false,
    drawSent: false,
    showOpp: false,
    note: "Створи кімнату або введи 4 цифри коду друга."
  };
}

function stopOnlineV2(st) {
  const on = st.online;
  if (!on) return;
  try { if (on.conn) on.conn.close(); } catch (_) {}
  try { if (on.peer) on.peer.destroy(); } catch (_) {}
  st.online = makeOnlineStateV2();
}

function sendOnlineV2(st, pkt) {
  if (st.online && st.online.conn && st.online.conn.open) {
    try { st.online.conn.send(pkt); } catch (_) {}
  }
}

function startOnlineBoardV2(st, side, timeId) {
  if (timeId) st.timeId = timeId;
  st.screen = "game";
  st.mode = "online";
  st.over = false;
  st.grid = startGrid();
  st.turn = "w";
  st.castle = cloneCastle(FRESH_CASTLE);
  st.ep = null;
  st.halfMoves = 0;
  st.moves = [];
  st.selected = null;
  st.pack = null;
  st.online.active = true;
  st.online.mySide = side;
  st.online.drawIncoming = false;
  st.online.drawSent = false;
  st.online.showOpp = false;
  syncClocksFromPreset(st);
  st.status = side === "w" ? "Онлайн: твій хід (білі)" : "Онлайн: хід суперника (білі)";
  draw();
}

function bindConnV2(st, conn, isHost) {
  st.online.conn = conn;
  conn.on("open", () => {
    const me = readV2Profile();
    if (isHost) {
      sendOnlineV2(st, { type: "start", profile: me, timeId: st.timeId });
      startOnlineBoardV2(st, "w", st.timeId);
    } else {
      sendOnlineV2(st, { type: "hello", profile: me });
    }
  });
  conn.on("data", (msg) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.profile) st.online.opp = msg.profile;
    if (msg.type === "hello" && isHost) {
      sendOnlineV2(st, { type: "start", profile: readV2Profile(), timeId: st.timeId });
      if (!st.online.active) startOnlineBoardV2(st, "w", st.timeId);
      else draw();
    } else if (msg.type === "start" && !isHost) {
      if (!st.online.active) startOnlineBoardV2(st, "b", msg.timeId);
    } else if (msg.type === "move" && Array.isArray(msg.mv) && !st.over) {
      if (st.turn === st.online.mySide) return;
      const mover = st.turn;
      st.online.drawIncoming = false;
      st.online.drawSent = false;
      stepPiece(st.grid, msg.mv, st);
      st.moves.push(msg.mv);
      if (!st.clockStarted) { st.clockStarted = true; st.lastTick = Date.now(); }
      addMoveIncrement(st, mover);
      st.turn = mover === "w" ? "b" : "w";
      const nextLeg = validMoves(st.grid, st.turn, st);
      if (!nextLeg.length) {
        st.over = true;
        st.status = isKingAttackedStrict(st.grid, st.turn) ? "Поразка: мат" : "Нічия: пат";
      } else {
        st.status = st.turn === st.online.mySide ? "Онлайн: твій хід" : "Онлайн: хід суперника";
      }
      draw();
    } else if (msg.type === "draw_offer" && !st.over) {
      st.online.drawIncoming = true;
      draw();
    } else if (msg.type === "draw_decline" && !st.over) {
      st.online.drawSent = false;
      st.status = st.online.opp.name + " відхилив нічию";
      draw();
    } else if (msg.type === "draw_accept" && !st.over) {
      st.online.drawIncoming = false;
      st.online.drawSent = false;
      st.over = true;
      st.status = "Нічия за згодою";
      draw();
    } else if (msg.type === "resign" && !st.over) {
      st.over = true;
      st.status = "Перемога: суперник здався";
      draw();
    }
  });
  conn.on("close", () => {
    st.online.active = false;
    st.online.note = "Суперник відʼєднався.";
    if (st.screen === "game" && !st.over) st.status = "Суперник відʼєднався";
    draw();
  });
}

function hostRoomV2(st) {
  stopOnlineV2(st);
  if (typeof Peer === "undefined") { st.online.note = "PeerJS не завантажився."; draw(); return; }
  const code = String(1000 + Math.floor(Math.random() * 9000));
  st.online.code = code;
  st.online.note = "Створення кімнати " + code + "...";
  draw();
  const peer = new Peer(V2_ROOM_PREFIX + code);
  st.online.peer = peer;
  peer.on("open", () => { st.online.note = "Код кімнати: " + code + ". Передай другу."; draw(); });
  peer.on("connection", (conn) => bindConnV2(st, conn, true));
  peer.on("error", () => { st.online.note = "Помилка мережі, спробуй ще раз."; draw(); });
}

function joinRoomV2(st) {
  const code = String(st.online.joinCode || "").replace(/\D/g, "").slice(0, 4);
  if (code.length !== 4) { st.online.note = "Введи рівно 4 цифри коду."; draw(); return; }
  stopOnlineV2(st);
  if (typeof Peer === "undefined") { st.online.note = "PeerJS не завантажився."; draw(); return; }
  st.online.code = code;
  st.online.note = "Підключення до " + code + "...";
  draw();
  const peer = new Peer();
  st.online.peer = peer;
  peer.on("open", () => bindConnV2(st, peer.connect(V2_ROOM_PREFIX + code, { reliable: true }), false));
  peer.on("error", () => { st.online.note = "Кімнату " + code + " не знайдено."; draw(); });
}

function renderOnlineScreenV2(root, st) {
  const me = readV2Profile();
  root.innerHTML = `<h1 class="title">ОНЛАЙН</h1><p class="sub">— ГРА 1×1 ЗА КОДОМ —</p>`;
  const note = document.createElement("div");
  note.className = "tr-box tr-note";
  note.textContent = st.online.note;
  root.appendChild(note);
  const nick = document.createElement("input");
  nick.className = "v2-inp";
  nick.placeholder = "Твій нікнейм";
  nick.maxLength = 20;
  nick.value = me.name;
  nick.oninput = () => saveV2ProfileName(nick.value);
  root.appendChild(nick);
  const hostBtn = document.createElement("button");
  hostBtn.className = "btn primary";
  hostBtn.textContent = "Створити кімнату (білі)";
  hostBtn.onclick = () => hostRoomV2(st);
  root.appendChild(hostBtn);
  const inp = document.createElement("input");
  inp.className = "v2-inp";
  inp.placeholder = "4 цифри коду друга";
  inp.maxLength = 4;
  inp.value = st.online.joinCode;
  inp.oninput = () => { st.online.joinCode = inp.value; };
  root.appendChild(inp);
  const joinBtn = document.createElement("button");
  joinBtn.className = "btn";
  joinBtn.textContent = "Приєднатися (чорні)";
  joinBtn.onclick = () => joinRoomV2(st);
  root.appendChild(joinBtn);
  const back = document.createElement("button");
  back.className = "btn";
  back.textContent = "Головне меню";
  back.onclick = () => { stopOnlineV2(st); st.screen = "menu"; draw(); };
  root.appendChild(back);
}
