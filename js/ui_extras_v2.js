const V2_EN = {
  "ШАХОВИЙ ТРЕНАЖЕР": "CHESS TRAINER",
  "ГРА 1×1 ЗА КОДОМ": "1V1 BY ROOM CODE",
  "Пуля": "Bullet", "Бліц": "Blitz", "Рапід": "Rapid", "Класика": "Classical",
  "1 хв": "1 min", "2 хв": "2 min", "3 хв": "3 min", "5 хв": "5 min",
  "10 хв": "10 min", "20 хв": "20 min", "1 год": "1 hr", "2 год": "2 hr",
  "Без часу": "Unlimited",
  "Грати з ботом": "Play Bot", "Тренажер": "Trainer",
  "Сам із собою": "Pass & Play", "Онлайн за кодом": "Online by Code",
  "Створити кімнату (білі)": "Create Room (White)",
  "Приєднатися (чорні)": "Join (Black)",
  "Головне меню": "Main Menu", "Меню": "Menu",
  "Аналіз": "Analysis", "До партії": "Back to Game",
  "‹ Назад": "‹ Prev", "Вперед ›": "Next ›",
  "Білі": "White", "Чорні": "Black",
  "Нічия": "Draw", "Здатися": "Resign",
  "Запит надіслано": "Offer sent",
  "Прийняти": "Accept", "Відхилити": "Decline",
  "Твій хід (білі)": "Your turn (White)",
  "Хід білих": "White to move", "Хід чорних": "Black to move",
  "Онлайн: твій хід (білі)": "Online: your turn (White)",
  "Онлайн: хід суперника (білі)": "Online: opponent turn (White)",
  "Онлайн: твій хід": "Online: your turn",
  "Онлайн: хід суперника": "Online: opponent turn",
  "Реванш": "Rematch", "Нова гра": "New Game",
  "ПЕРЕМОГА": "VICTORY", "ПОРАЗКА": "DEFEAT", "НІЧИЯ": "DRAW",
  "Мат": "Checkmate", "Пат": "Stalemate",
  "Здача партії": "Resignation", "Суперник здався": "Opponent resigned",
  "Нічия за згодою": "Draw by agreement",
  "Час білих вийшов": "White flagged", "Час чорних вийшов": "Black flagged",
  "Тренувальна партія — рейтинг не змінюється": "Training game — rating unchanged",
  "Твій нікнейм": "Your nickname", "4 цифри коду друга": "4-digit friend code"
};

function getV2Lang() {
  try { return localStorage.getItem("mateus_v2_lang") === "en" ? "en" : "uk"; }
  catch (_) { return "uk"; }
}

function setV2Lang(lang) {
  try { localStorage.setItem("mateus_v2_lang", lang === "en" ? "en" : "uk"); } catch (_) {}
  draw();
}

function applyV2Lang() {
  const lang = getV2Lang();
  document.documentElement.lang = lang;
  if (lang !== "en") return;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const p = n.parentElement;
    if (!p || p.tagName === "SCRIPT" || p.tagName === "STYLE" || p.closest(".v2-lang")) continue;
    let t = n.nodeValue;
    if (!t || !t.trim()) continue;
    const tr = t.trim();
    if (V2_EN[tr]) { n.nodeValue = t.replace(tr, V2_EN[tr]); continue; }
    Object.keys(V2_EN).forEach((k) => { if (t.includes(k)) t = t.split(k).join(V2_EN[k]); });
    n.nodeValue = t;
  }
  document.querySelectorAll("input[placeholder]").forEach((inp) => {
    if (V2_EN[inp.placeholder]) inp.placeholder = V2_EN[inp.placeholder];
  });
}

function finishV2Match(st, score, reason) {
  if (st.over && st.summary) return;
  st.over = true;
  st.pack = null;
  const prof = readV2Profile();
  const oldElo = prof.elo;
  const isRated = st.mode === "bot" || st.mode === "online";
  let delta = 0;
  let newElo = oldElo;
  if (isRated) {
    const oppElo = st.mode === "online" ? (st.online.opp.elo || 500) : 600;
    const exp = 1 / (1 + Math.pow(10, (oppElo - oldElo) / 400));
    delta = Math.round(32 * (score - exp));
    newElo = Math.max(100, oldElo + delta);
    prof.elo = newElo;
    if (score === 1) prof.w += 1;
    else if (score === 0.5) prof.d += 1;
    else prof.l += 1;
    try { localStorage.setItem("mateus_v2_profile", JSON.stringify(prof)); } catch (_) {}
  }
  const title = score === 1 ? "ПЕРЕМОГА" : score === 0 ? "ПОРАЗКА" : "НІЧИЯ";
  const deltaStr = st.mode === "trainer"
    ? "Тренувальна партія — рейтинг не змінюється"
    : (!isRated ? "0 Elo" : `${delta >= 0 ? "+" + delta : delta} Elo`);
  st.status = `${title}: ${reason}`;
  st.summary = { title, reason, oldElo, newElo, deltaStr, plies: st.moves.length };
}

function mountV2Overlays(st) {
  document.querySelectorAll(".v2-lang, .v2-modal-bg").forEach((el) => el.remove());
  if (st.screen === "menu") {
    const bar = document.createElement("div");
    bar.className = "v2-lang";
    const cur = getV2Lang();
    [["uk", "UA"], ["en", "EN"]].forEach(([c, lbl]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "v2-lang-b" + (cur === c ? " on" : "");
      b.textContent = lbl;
      b.onclick = () => setV2Lang(c);
      bar.appendChild(b);
    });
    document.body.appendChild(bar);
  }
  if (st.screen === "game" && st.over && st.summary) {
    const s = st.summary;
    const bg = document.createElement("div");
    bg.className = "v2-modal-bg";
    const card = document.createElement("div");
    card.className = "v2-modal";
    card.innerHTML = `<div class="v2-m-title">${s.title}</div><div class="v2-m-sub">${s.reason}</div><div class="v2-m-meta">${s.oldElo} → ${s.newElo} Elo · ${s.deltaStr} · ${Math.ceil(s.plies / 2)} (${s.plies})</div>`;
    const grid = document.createElement("div");
    grid.className = "row-2";
    const bRe = document.createElement("button");
    bRe.className = "btn primary"; bRe.textContent = "Реванш";
    bRe.onclick = () => {
      if (st.mode === "online" && st.online.active) startOnlineBoardV2(st, st.online.mySide === "w" ? "b" : "w", st.timeId);
      else resetMatch(st.mode);
    };
    const bNew = document.createElement("button");
    bNew.className = "btn"; bNew.textContent = "Нова гра";
    bNew.onclick = () => { stopOnlineV2(st); resetMatch(st.mode === "online" ? "bot" : st.mode); };
    const bAn = document.createElement("button");
    bAn.className = "btn"; bAn.textContent = "Аналіз";
    bAn.onclick = () => { st.summary = null; st.reviewPly = 0; st.screen = "review"; draw(); };
    const bMenu = document.createElement("button");
    bMenu.className = "btn"; bMenu.textContent = "Меню";
    bMenu.onclick = () => { st.summary = null; stopOnlineV2(st); st.screen = "menu"; draw(); };
    grid.appendChild(bRe); grid.appendChild(bNew);
    if (st.mode !== "online") grid.appendChild(bAn);
    grid.appendChild(bMenu);
    card.appendChild(grid);
    bg.appendChild(card);
    document.body.appendChild(bg);
  }
  applyV2Lang();
}
