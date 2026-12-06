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
  let pending = null;     // الإجابة المختارة بانتظار تحديد الفريق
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

    let sheet = "";
    if (pending !== null && q.answers[pending] !== undefined) {
      sheet = `<div class="jd-sheet">
        <p>${esc(q.answers[pending])} — ${(pending + 1) * 100}</p>
        <button class="b1" data-t="1">${esc(s.names[0])}</button>
        <button class="b2" data-t="2">${esc(s.names[1])}</button>
        <button class="ghost" data-t="0">عرض فقط (بدون نقاط)</button>
        <button class="ghost" data-t="x">إلغاء</button>
      </div>`;
    }
    box.innerHTML = `
      <p class="pl-msg">قائمة ${s.idx + 1} من ${s.lists.length}</p>
      <p class="jd-q">${esc(q.title)}</p>
      ${rowsHtml}${sheet}<div style="height:${sheet ? 260 : 0}px"></div>`;
  }

  box.addEventListener("click", async (e) => {
    const s = load();
    if (!s || s.step !== "play") return;
    const row = e.target.closest(".jd-row");
    if (row && !row.disabled) { pending = +row.dataset.k; render(); return; }
    const b = e.target.closest("[data-t]");
    if (!b || busy || pending === null) return;
    const t = b.dataset.t;
    if (t === "x") { pending = null; render(); return; }
    busy = true;
    const k = pending;
    const r = await DB.from("answers").upsert(
      { room: ROOM, qkey: qkey(s, s.idx), player: "a" + k, choice: +t },
      { onConflict: "room,qkey,player", ignoreDuplicates: true });
    busy = false;
    pending = null;
    if (r.error) box.insertAdjacentHTML("afterbegin", `<p class="pl-msg">ما انحفظت، جرّب مرة ثانية</p>`);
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
    if (k !== lastKey) { lastKey = k; rows = []; pending = null; }
    render();
    refresh();
  };
  window.onRemoteUpdate();
})();
