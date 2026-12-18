const TC_GROUPS = [
  { title: "Пуля", items: [{ id: "1+0", label: "1 хв", sec: 60, inc: 0 }, { id: "1+1", label: "1+1", sec: 60, inc: 1 }, { id: "2+0", label: "2 хв", sec: 120, inc: 0 }] },
  { title: "Бліц", items: [{ id: "3+0", label: "3 хв", sec: 180, inc: 0 }, { id: "3+2", label: "3+2", sec: 180, inc: 2 }, { id: "5+0", label: "5 хв", sec: 300, inc: 0 }] },
  { title: "Рапід", items: [{ id: "10+0", label: "10 хв", sec: 600, inc: 0 }, { id: "10+5", label: "10+5", sec: 600, inc: 5 }, { id: "20+0", label: "20 хв", sec: 1200, inc: 0 }] },
  { title: "Класика", items: [{ id: "60+0", label: "1 год", sec: 3600, inc: 0 }, { id: "120+0", label: "2 год", sec: 7200, inc: 0 }, { id: "off", label: "Без часу", sec: 0, inc: 0 }] }
];

function getPreset(id) {
  for (const g of TC_GROUPS) {
    const hit = g.items.find((x) => x.id === id);
    if (hit) return hit;
  }
  return TC_GROUPS[2].items[0];
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function syncClocksFromPreset(st) {
  const pr = getPreset(st.timeId);
  st.clockW = pr.sec;
  st.clockB = pr.sec;
  st.clockStarted = false;
  st.lastTick = Date.now();
}

function addMoveIncrement(st, side) {
  const pr = getPreset(st.timeId);
  if (pr.id === "off" || !pr.inc || !st.clockStarted) return;
  if (side === "w") st.clockW += pr.inc;
  else st.clockB += pr.inc;
}

function renderTimePicker(st, onChange) {
  const box = document.createElement("div");
  box.className = "tc-box";
  TC_GROUPS.forEach((grp) => {
    const lbl = document.createElement("div");
    lbl.className = "tc-lbl";
    lbl.textContent = grp.title;
    box.appendChild(lbl);
    const row = document.createElement("div");
    row.className = "tc-grid";
    grp.items.forEach((it) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tc-pill" + (st.timeId === it.id ? " on" : "");
      b.textContent = it.label;
      b.onclick = () => {
        st.timeId = it.id;
        syncClocksFromPreset(st);
        onChange();
      };
      row.appendChild(b);
    });
    box.appendChild(row);
  });
  return box;
}
