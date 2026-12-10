(function () {
  "use strict";

  // وضع «اللسته»: ٦ قوائم توب ١٠ لكل مسابقة، والحكم من جواله يحدد مين قال كل إجابة
  const KEY = "sinjim-list-v1";
  const USED_KEY = "sinjim-list-used-v1";
  const MODE_KEY = "sinjim-mode";
  const ROUNDS = 6;
  const TIMER = 30;   // ثواني لكل فريق
  const VIEW = window.SINJIM_VIEW;
  const V = window.SINJIM_V || "";

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  const DB = () => window.SinjimDB;
  const ROOM = () => window.SINJIM_CODE;

  function newState() {
    return { step: "setup", names: ["الفريق الأول", "الفريق الثاني"], cats: null, gid: null, lists: [], idx: 0, res: {}, manual: {}, showAll: {}, deadline: 0, noJudge: false, turn: 0, seen: [], adj: [0, 0] };
  }
  function load() {
    try { const s = JSON.parse(SinjimStore.getItem(KEY)); return s && s.step ? s : null; } catch (e) { return null; }
  }
  function save() { try { SinjimStore.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  let state = load() || newState();

  let bank = [];
  let bankErr = "";
  let adjRows = [];         // تعديلات النقاط اليدوية من الحكم
  let rows = [];            // صفوف الحكم للسؤال الحالي: [{player, choice}]
  let judgeJoined = false;
  let qrAdded = false;

  fetch("data/lists.json?v=" + V, { cache: "no-cache" })
    .then((r) => r.json()).then((j) => { bank = j; render(); })
    .catch(() => { bankErr = "ما قدر يحمّل ملف القوائم"; render(); });

  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
  function usedIds() {
    try { const u = JSON.parse(SinjimStore.getItem(USED_KEY)); return Array.isArray(u) ? u : []; } catch (e) { return []; }
  }

  // ---------- التقاط إجابات الحكم ----------
  const qkey = (idx) => "L|" + state.gid + "|" + idx;
  async function refreshRows() {
    const db = DB();
    if (!db || !state.gid || state.step === "setup") return;
    if (state.step !== "wait") {
      const ar = await db.from("answers").select("player").eq("room", ROOM()).eq("qkey", qkey("adj"));
      if (!ar.error) adjRows = ar.data || [];
    }
    const k = state.step === "wait" ? qkey("join") : qkey(state.idx);
    const r = await db.from("answers").select("player,choice").eq("room", ROOM()).eq("qkey", k);
    if (r.error) { const w = $("#lErr"); if (w) w.textContent = "ما قدر يقرأ الإجابات: " + r.error.message; return; }
    if (state.step === "wait") {
      judgeJoined = (r.data || []).length > 0;
      const w = $("#lErr"); if (w) w.textContent = judgeJoined ? "" : "آخر فحص " + new Date().toLocaleTimeString("en-GB") + " — الحكم لسا ما دخل";
      if (judgeJoined && VIEW === "ctrl") { state.step = "play"; state.idx = 0; startDeadline(); save(); render(); }
      return;
    }
    rows = r.data || [];
    drawBoardOnly();
  }
  function listen() {
    const db = DB();
    if (!db || !ROOM()) return;
    db.channel("lst-" + ROOM())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "answers", filter: "room=eq." + ROOM() },
        () => { if (document.body.dataset.mode === "list") refreshRows(); })
      .subscribe();
  }

  // قيمة كل إجابة: -1 مخفية، 0 معروضة بدون فريق، 1 / 2 الفريق
  function effective(idx) {
    const out = {};
    if (idx === state.idx) rows.forEach((r) => {
      const m = /^a(\d+)$/.exec(r.player);
      if (m) out[+m[1]] = r.choice;
    });
    const man = state.manual[idx] || {};
    Object.keys(man).forEach((k) => { out[+k] = man[k]; });
    return out;
  }
  function totals() {
    const t = [0, 0];
    const add = (map) => Object.keys(map).forEach((k) => {
      const v = map[k];
      if (v === 1 || v === 2) t[v - 1] += (+k + 1) * 100;
    });
    Object.keys(state.res).forEach((i) => add(state.res[i]));
    if (state.step === "play") add(effective(state.idx));
    adjRows.forEach((r) => {
      const m = /^adj\|([12])\|(-?\d+)\|/.exec(r.player);
      if (m) t[+m[1] - 1] += +m[2];
    });
    (state.adj || [0, 0]).forEach((d, i) => { t[i] += d || 0; });
    return t;
  }

  // ---------- التدفق ----------
  function startDeadline() { state.deadline = Date.now() + TIMER * 1000; }
  const allCats = () => Array.from(new Set(bank.map((l) => l.cat || "عام")));
  const chosenCats = () => (Array.isArray(state.cats) && state.cats.length ? state.cats : allCats());
  function setup() {
    const cats = new Set(chosenCats());
    const inCat = bank.filter((l) => cats.has(l.cat || "عام"));
    const used = new Set(usedIds());
    let pool = inCat.filter((l) => !used.has(l.id));
    if (pool.length < ROUNDS) {
      // خلصت قوائم هالفئات: نعيدها من جديد (بدون مسح باقي الفئات)
      pool = inCat.slice();
      try { SinjimStore.setItem(USED_KEY, JSON.stringify(usedIds().filter((id) => !inCat.some((l) => l.id === id)))); } catch (e) {}
    }
    // توزيع متنوّع: نسحب بالدور من الفئات المختارة بدل ما تطلع كلها من فئة وحدة
    const by = {};
    shuffle(pool).forEach((l) => { (by[l.cat || "عام"] = by[l.cat || "عام"] || []).push(l); });
    const keys = shuffle(Object.keys(by));
    const out = [];
    while (out.length < ROUNDS && keys.some((k) => by[k].length)) {
      for (const k of keys) { if (by[k].length && out.length < ROUNDS) out.push(by[k].shift()); }
    }
    return shuffle(out);
  }
  function startGame() {
    const lists = setup();
    if (lists.length < 1) return;
    try { SinjimStore.setItem(USED_KEY, JSON.stringify(usedIds().concat(lists.map((l) => l.id)))); } catch (e) {}
    state = { ...state, step: "wait", gid: String(Date.now()), lists, idx: 0, res: {}, manual: {}, showAll: {}, deadline: 0, noJudge: false, turn: 0, seen: [], adj: [0, 0] };
    rows = []; adjRows = []; judgeJoined = false;
    save(); render();
  }
  function skipJudge() {
    state.step = "play"; state.idx = 0; state.noJudge = true; startDeadline(); save(); render();
  }
  function nextQ() {
    state.res[state.idx] = Object.fromEntries(Object.entries(effective(state.idx)).filter(([, v]) => v === 1 || v === 2));
    rows = [];
    if (state.idx + 1 >= state.lists.length) { state.step = "done"; state.deadline = 0; }
    else { state.idx += 1; state.turn = state.idx % 2; state.seen = []; startDeadline(); }
    save(); render();
    if (state.step === "play") refreshRows();
  }
  function cycle(k) {
    const cur = effective(state.idx)[k];
    const order = [-1, 1, 2, 0];
    const nxt = order[(order.indexOf(cur === undefined ? -1 : cur) + 1) % 4];
    state.manual[state.idx] = state.manual[state.idx] || {};
    state.manual[state.idx][k] = nxt;
    save(); drawBoardOnly(); drawScores();
  }

  // ---------- الرسم ----------
  function qrUrl() { return location.origin + location.pathname + "?room=" + ROOM() + "&view=player&role=judge"; }
  function drawQR() {
    const box = $("#lQR");
    if (!box) return;
    if (!window.QRCode) {
      if (!qrAdded) {
        qrAdded = true;
        const s = document.createElement("script");
        s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
        s.onload = () => { qrAdded = false; drawQR(); };
        document.body.appendChild(s);
      }
      return;
    }
    const url = qrUrl();
    if (box.dataset.url === url) return;
    box.dataset.url = url; box.innerHTML = "";
    new window.QRCode(box, { text: url, width: 220, height: 220, correctLevel: window.QRCode.CorrectLevel.M });
  }
  function turnOn(i) { return state.step === "play" && (state.turn || 0) === i ? "on" : ""; }
  function scoreBar() {
    const t = totals();
    return `<div class="l-scores">
      <div id="lT1" class="l-team t1 ${turnOn(0)}"><span>${esc(state.names[0])}</span><b id="lS1">${t[0]}</b></div>
      <div id="lT2" class="l-team t2 ${turnOn(1)}"><span>${esc(state.names[1])}</span><b id="lS2">${t[1]}</b></div>
    </div>`;
  }
  function drawScores() {
    const t = totals();
    const a = $("#lS1"), b = $("#lS2");
    if (a) a.textContent = t[0];
    if (b) b.textContent = t[1];
    const x = $("#lT1"), y = $("#lT2");
    if (x) x.classList.toggle("on", !!turnOn(0));
    if (y) y.classList.toggle("on", !!turnOn(1));
    const tn = $("#lTurn");
    if (tn && state.step === "play") tn.textContent = "الدور: " + state.names[state.turn || 0];
  }
  function boardHtml() {
    const q = state.lists[state.idx];
    const eff = effective(state.idx);
    const all = !!state.showAll[state.idx];
    return q.answers.map((a, k) => {
      const v = eff[k] === undefined ? -1 : eff[k];
      const shown = v >= 0;
      const cls = shown ? (v === 1 ? "t1" : v === 2 ? "t2" : "seen") : (all ? "miss" : "hid");
      return `<div class="l-row ${cls}" data-k="${k}">
        <span class="l-pts">${(k + 1) * 100}</span>
        <span class="l-ans">${shown || all ? esc(a) : "؟؟؟"}</span>
        ${v === 1 || v === 2 ? `<span class="l-who">${esc(state.names[v - 1])}</span>` : ""}
      </div>`;
    }).join("");
  }
  // المضيف فقط: إذا انكشفت إجابة جديدة ينتقل الدور للفريق الثاني ويعاد المؤقت
  function checkProgress() {
    if (VIEW !== "ctrl" || state.step !== "play") return;
    const eff = effective(state.idx);
    const keys = Object.keys(eff).filter((k) => eff[k] >= 0);
    const seen = state.seen || [];
    const fresh = keys.filter((k) => seen.indexOf(k) < 0);
    const changed = fresh.length || keys.length !== seen.length;
    if (!changed) return;
    if (fresh.length) {
      const v = eff[fresh[fresh.length - 1]];
      if (v === 1) state.turn = 1; else if (v === 2) state.turn = 0;
      startDeadline();
    }
    state.seen = keys;
    save();
  }
  function drawBoardOnly() {
    const b = $("#lBoard");
    if (b && state.step === "play" && state.lists[state.idx]) { checkProgress(); b.innerHTML = boardHtml(); }
    drawScores();
  }
  function timerText() {
    if (!state.deadline) return "";
    return Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
  }
  setInterval(() => {
    const t = $("#lTimer");
    if (!t) return;
    if (VIEW === "ctrl" && state.step === "play" && state.deadline && Date.now() > state.deadline && !state.showAll[state.idx]) {
      state.turn = 1 - (state.turn || 0);   // ما جاوب: الدور للفريق الثاني والوقت يعاد
      startDeadline(); save(); drawScores();
    }
    const s = timerText();
    t.textContent = s;
    t.classList.toggle("low", s !== "" && s <= 10);
  }, 500);

  function render() {
    const root = $("#listScreen");
    if (!root) return;
    const ctrl = VIEW === "ctrl";
    if (bankErr) { root.innerHTML = `<p class="warn">${esc(bankErr)}</p>`; return; }

    if (state.step === "setup") {
      root.innerHTML = `
        <div class="ind-setup">
          <h2 class="ind-title">اللسته</h2>
          <p class="ind-sub">${ROUNDS} قوائم توب ١٠ — كل إجابة لها نقاط من ١٠٠ (الأسهل) إلى ١٠٠٠ (الأصعب) — والحكم يحدد من جواله مين قال الإجابة</p>
          ${ctrl ? `
          <div class="names">
            <label>الفريق الأول <input id="lN1" maxlength="20" value="${esc(state.names[0])}"></label>
            <label>الفريق الثاني <input id="lN2" maxlength="20" value="${esc(state.names[1])}"></label>
          </div>
          <p class="ind-sub">اختاروا الفئات اللي تبونها (${chosenCats().length} من ${allCats().length})</p>
          <div class="l-cats"><button class="l-cat ${chosenCats().length >= allCats().length ? "on" : ""}" data-cat="__all">الكل</button>${allCats().map((c) => {
            const n = bank.filter((l) => (l.cat || "عام") === c).length;
            return `<button class="l-cat ${chosenCats().includes(c) ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}<small>${n}</small></button>`;
          }).join("")}</div>
          <button class="primary" data-act="start" ${bank.length ? "" : "disabled"}>ابدأ — اعرض كود الحكم</button>` : ""}
        </div>`;
    } else if (state.step === "wait") {
      root.innerHTML = `
        <div class="ind-setup l-wait">
          ${scoreBar()}
          <h2 class="ind-title">انتظار الحكم</h2>
          <p class="ind-sub">اختاروا شخص محايد يكون الحكم. يمسح الكود بجواله ويختار الإجابات الصحيحة وينسبها للفريق اللي قالها.</p>
          <div id="lQR" class="qr big"></div>
          <b class="ans-code">${esc(ROOM() || "")}</b>
          <p id="lErr" class="warn"></p>
          <p class="ind-sub">أول ما يدخل الحكم تبدأ أول قائمة تلقائياً</p>
          ${ctrl ? `<button class="ghost small" data-act="nojudge">بدون حكم (أنا أتحكم يدوياً)</button>` : ""}
        </div>`;
      drawQR();
    } else if (state.step === "play") {
      const q = state.lists[state.idx];
      const last = state.idx + 1 >= state.lists.length;
      const allShown = !!state.showAll[state.idx];
      root.innerHTML = `
        <div class="ind-play l-play">
          ${scoreBar()}
          <div class="ind-head">
            <span>قائمة ${state.idx + 1} من ${state.lists.length}</span>
            <span id="lTurn">الدور: ${esc(state.names[state.turn || 0])}</span>
            <span class="l-timer"><span id="lTimer" class="timer">${timerText()}</span></span>
          </div>
          <p class="qtext l-title">${esc(q.title)}</p>
          <div id="lBoard" class="l-board">${boardHtml()}</div>
          ${ctrl ? `<div class="l-actions">
            <button class="ghost small" data-act="timer">إعادة المؤقت (٣٠ ث)</button>
            ${allShown ? "" : `<button class="ghost" data-act="showall">اظهر كل الإجابات</button>`}
            <button class="primary" data-act="next">${last ? "عرض النتيجة" : "القائمة التالية"}</button>
          </div>
          <div class="l-adj">
            <span>تعديل يدوي:</span>
            <button class="ghost small" data-adj="0:-100">${esc(state.names[0])} −١٠٠</button>
            <button class="ghost small" data-adj="0:100">${esc(state.names[0])} +١٠٠</button>
            <button class="ghost small" data-adj="1:-100">${esc(state.names[1])} −١٠٠</button>
            <button class="ghost small" data-adj="1:100">${esc(state.names[1])} +١٠٠</button>
          </div>
          <p class="hint2">اضغط على أي إجابة لتغيير حالتها: الفريق الأول ← الفريق الثاني ← عرض فقط ← إخفاء (تصحيح لأي خطأ من الحكم). لكل فريق ٣٠ ثانية، وإذا ما جاوب ينتقل الدور للثاني</p>` : ""}
        </div>`;
      refreshRows();
    } else {
      const t = totals();
      const win = t[0] === t[1] ? -1 : (t[0] > t[1] ? 0 : 1);
      root.innerHTML = `
        <div class="ind-done">
          <h2 class="ind-title">النتيجة النهائية</h2>
          ${scoreBar()}
          <p class="pl-big l-win">${win < 0 ? "تعادل" : "🏆 الفائز: " + esc(state.names[win])}</p>
          ${ctrl ? `<button class="primary" data-act="again">لعبة جديدة</button>` : ""}
        </div>`;
    }
  }

  // ---------- الأحداث ----------
  const root = $("#listScreen");
  root.addEventListener("click", (e) => {
    const row = e.target.closest(".l-row");
    if (row && VIEW === "ctrl" && state.step === "play") { cycle(+row.dataset.k); return; }
    const ad = e.target.closest("[data-adj]");
    if (ad && VIEW === "ctrl") {
      const [i, d] = ad.dataset.adj.split(":").map(Number);
      state.adj = state.adj || [0, 0];
      state.adj[i] += d;
      save(); drawScores();
      return;
    }
    const ct = e.target.closest("[data-cat]");
    if (ct && VIEW === "ctrl" && state.step === "setup") {
      const c = ct.dataset.cat;
      let cur;
      if (c === "__all") cur = allCats();
      else if (!Array.isArray(state.cats) || state.cats.length >= allCats().length) cur = [c]; // أول نقرة: فئة وحدة بس
      else {
        cur = state.cats.slice(); const i = cur.indexOf(c);
        if (i >= 0) { if (cur.length > 1) cur.splice(i, 1); } else cur.push(c);
      }
      state.cats = cur; save(); render();
      return;
    }
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled || VIEW !== "ctrl") return;
    const a = b.dataset.act;
    if (a === "start") startGame();
    else if (a === "nojudge") skipJudge();
    else if (a === "next") nextQ();
    else if (a === "timer") { startDeadline(); save(); }
    else if (a === "showall") { state.showAll[state.idx] = true; save(); render(); }
    else if (a === "again") reset();
  });
  root.addEventListener("input", (e) => {
    if (e.target.id === "lN1") state.names[0] = e.target.value || "الفريق الأول";
    else if (e.target.id === "lN2") state.names[1] = e.target.value || "الفريق الثاني";
    else return;
    save();
  });
  function reset() {
    state = { ...newState(), names: state.names, cats: state.cats };
    rows = []; save(); render();
  }
  window.listReset = reset;

  const prevRemote = window.onRemoteUpdate;
  window.onRemoteUpdate = function () {
    if (typeof prevRemote === "function") prevRemote();
    if (document.body.dataset.mode !== "list") return;
    if (VIEW === "ctrl") return;
    const prevIdx = state.idx, prevStep = state.step, prevGid = state.gid;
    state = load() || newState();
    if (state.idx !== prevIdx || state.step !== prevStep || state.gid !== prevGid) rows = [];
    render();
    if (state.step === "play" || state.step === "wait" || state.step === "done") refreshRows();
  };
  window.listOnMode = function (m) {
    if (m !== "list") return;
    state = VIEW === "ctrl" ? state : (load() || newState());
    render();
    if (state.step === "wait" || state.step === "play") refreshRows();
  };

  // احتياط: لو فاتنا حدث مباشر، نفحص دخول الحكم كل ٣ ثواني
  setInterval(() => {
    if (document.body.dataset.mode === "list" && state.step === "wait") refreshRows();
  }, 3000);

  listen();
  if (document.body.dataset.mode === "list") window.listOnMode("list");
})();
