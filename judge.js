(function () {
  "use strict";

  // جوال الحكم في وضع «اللسته»
  const KEY = "sinjim-list-v1";
  const ROOM = window.SINJIM_CODE;
  const DB = window.SinjimDB;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  document.body.innerHTML = `
    <header class="top"><h1>الحكم</h1></header>
    <main class="pl-wrap"><div id="jdBody"></div></main>`;
  document.body.classList.add("player");
  const box = document.getElementById("jdBody");

  let rows = [];          // إجابات السؤال الحالي من الحكم وغيره
  let adjRows = [];
  let sel = null;         // الفريق المختار من الحكم (null = صاحب الدور)
  let joinedGid = null;
  let busy = false;

  function load() {
    try { const s = JSON.parse(SinjimStore.getItem(KEY)); return s && s.step ? s : null; } catch (e) { return null; }
  }
  const qkey = (s, idx) => "L|" + s.gid + "|" + idx;

  async function join(s) {
    if (joinedGid === s.gid) return;
    const r = await DB.from("answers").upsert(
      { room: ROOM, qkey: qkey(s, "join"), player: "judge", choice: 0 },
      { onConflict: "room,qkey,player", ignoreDuplicates: true });
    if (!r.error) joinedGid = s.gid;
    else { const w = document.getElementById("jdErr"); if (w) w.textContent = "ما انحفظ دخولك: " + r.error.message; }
  }
  async function refresh() {
    const s = load();
    if (!s || s.step !== "play") return;
    const ar = await DB.from("answers").select("player").eq("room", ROOM).eq("qkey", qkey(s, "adj"));
    if (!ar.error) adjRows = ar.data || [];
    const r = await DB.from("answers").select("player,choice").eq("room", ROOM).eq("qkey", qkey(s, s.idx));
    if (!r.error) { rows = r.data || []; render(); }
  }
  function status(s) {
    const out = {};
    rows.forEach((r) => { const m = /^a(\d+)$/.exec(r.player); if (m) out[+m[1]] = r.choice; });
    const man = (s.manual && s.manual[s.idx]) || {};
    Object.keys(man).forEach((k) => { out[+k] = man[k]; });
    return out;
  }

  function totals(s) {
    const t = [0, 0];
    const add = (map) => Object.keys(map).forEach((k) => { const v = map[k]; if (v === 1 || v === 2) t[v - 1] += (+k + 1) * 100; });
    Object.keys(s.res || {}).forEach((i) => add(s.res[i]));
    add(status(s));
    adjRows.forEach((r) => { const m = /^adj\|([12])\|(-?\d+)\|/.exec(r.player); if (m) t[+m[1] - 1] += +m[2]; });
    (s.adj || [0, 0]).forEach((d, i) => { t[i] += d || 0; });
    return t;
  }

  function render() {
    const s = load();
    if (!s || s.step === "setup") { box.innerHTML = `<p class="pl-msg">استنوا المضيف يبدأ لعبة اللسته</p>`; return; }
    if (s.step === "wait") { box.innerHTML = `<p class="pl-msg">تم دخولك كحكم ✅ استنوا تبدأ القائمة الأولى</p><p id="jdErr" class="warn"></p>`; join(s); return; }
    if (s.step === "done") { box.innerHTML = `<p class="pl-big">انتهت اللعبة 🏆</p><p class="pl-msg">شكراً يا حكم</p>`; return; }

    const q = s.lists[s.idx];
    const st = status(s);
    const rowsHtml = q.answers.map((a, k) => {
      const v = st[k] === undefined ? -1 : st[k];
      const cls = v === 1 ? "t1" : v === 2 ? "t2" : v === 0 ? "seen" : "";
      const tag = v === 1 ? s.names[0] : v === 2 ? s.names[1] : v === 0 ? "معروضة" : "";
      return `<button class="jd-row ${cls}" data-k="${k}" ${v >= 0 ? "disabled" : ""}>
        <span class="l-pts">${(k + 1) * 100}</span><span style="flex:1">${esc(a)}</span><small>${esc(tag)}</small>
      </button>`;
    }).join("");

    const cur = sel === null ? (s.turn || 0) + 1 : sel;
    const teams = `<div class="jd-teams">
      <button class="jd-team b1 ${cur === 1 ? "on" : ""}" data-sel="1">${esc(s.names[0])}${(s.turn || 0) === 0 ? " ⏱" : ""}</button>
      <button class="jd-team b2 ${cur === 2 ? "on" : ""}" data-sel="2">${esc(s.names[1])}${(s.turn || 0) === 1 ? " ⏱" : ""}</button>
    </div>
    <button class="jd-none ${cur === 0 ? "on" : ""}" data-sel="0">عرض الإجابة بدون نقاط</button>`;
    const tt = totals(s);
    const adjBox = `<div class="jd-adj"><p>تعديل النقاط يدوياً (لتصحيح الأخطاء)</p>
      ${[0, 1].map((i) => `<div class="jd-adjrow"><button data-adj="${i + 1}:-100">−١٠٠</button><span>${esc(s.names[i])}: <b>${tt[i]}</b></span><button data-adj="${i + 1}:100">+١٠٠</button></div>`).join("")}
    </div>`;
    box.innerHTML = `
      <p class="pl-msg">قائمة ${s.idx + 1} من ${s.lists.length}</p>
      <p class="jd-q">${esc(q.title)}</p>
      <p class="pl-msg">١) اختر الفريق (الأزرق أو البرتقالي) ٢) اضغط على الإجابة اللي قالها</p>
      ${teams}
      ${rowsHtml}${adjBox}`;
  }

  box.addEventListener("click", async (e) => {
    const s = load();
    if (!s || s.step !== "play") return;
    const ad = e.target.closest("[data-adj]");
    if (ad) {
      if (busy) return;
      const [tm, d] = ad.dataset.adj.split(":");
      busy = true;
      const r = await DB.from("answers").insert({ room: ROOM, qkey: qkey(s, "adj"), player: "adj|" + tm + "|" + d + "|" + Date.now() + Math.random().toString(36).slice(2, 6), choice: 0 });
      busy = false;
      if (r.error) box.insertAdjacentHTML("afterbegin", `<p class="pl-msg">ما انحفظ التعديل: ${esc(r.error.message)}</p>`);
      await refresh();
      return;
    }
    const t = e.target.closest("[data-sel]");
    if (t) { sel = +t.dataset.sel; render(); return; }
    const row = e.target.closest(".jd-row");
    if (!row || row.disabled || busy) return;
    const k = +row.dataset.k;
    const team = sel === null ? (s.turn || 0) + 1 : sel;
    busy = true;
    const r = await DB.from("answers").upsert(
      { room: ROOM, qkey: qkey(s, s.idx), player: "a" + k, choice: team },
      { onConflict: "room,qkey,player", ignoreDuplicates: true });
    busy = false;
    sel = null;
    if (r.error) box.insertAdjacentHTML("afterbegin", `<p class="pl-msg">ما انحفظت، جرّب مرة ثانية: ${esc(r.error.message)}</p>`);
    await refresh();
    render();
  });

  DB.channel("jd-" + ROOM)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "answers", filter: "room=eq." + ROOM },
      () => refresh())
    .subscribe();

  let lastKey = "";
  window.onRemoteUpdate = function () {
    const s = load();
    const k = s ? s.gid + "|" + s.idx + "|" + s.step : "";
    if (k !== lastKey) { lastKey = k; rows = []; sel = null; }
    render();
    refresh();
  };
  window.onRemoteUpdate();
})();
