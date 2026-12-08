(function () {
  "use strict";

  const KEY = "sinjim-indiv-v1";
  const HISTORY_KEY = "sinjim-history-v1";   // نفس سجل مسابقة الفرق: ما تتكرر الأسئلة بين الوضعين
  const MODE_KEY = "sinjim-mode";
  const MIN_PLAYERS = 1;
  const MAX_PLAYERS = 100;
  const TIMER = 30;
  const ROUND_OPTIONS = [10, 15, 20, 25];
  const PRIZE_LABELS = ["الأول", "الثاني", "الثالث"];

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  // ---------- البيانات ----------
  // فئات ما تظهر في المسابقة الفردية
  const SOLO_SKIP = new Set(["ولا كلمة", "تشكيلات", "رقم اللاعب", "مسيرة لاعب", "عيون اللاعب", "من هذا اللاعب؟", "جماد نبات إنسان"]);
  const bank = (window.QUESTIONS || [])
    .filter((q) => q && q.category && q.points && q.question && q.answer && !SOLO_SKIP.has(q.category))
    .map((q) => ({ ...q, id: q.category + "|" + q.points + "|" + q.question }));
  const byId = {};
  bank.forEach((q) => { byId[q.id] = q; });

  function readHistory() {
    try {
      const h = JSON.parse(SinjimStore.getItem(HISTORY_KEY));
      return new Set(Array.isArray(h) ? h : []);
    } catch (e) { return new Set(); }
  }
  function markUsed(ids) {
    const h = readHistory();
    ids.forEach((id) => h.add(id));
    try { SinjimStore.setItem(HISTORY_KEY, JSON.stringify([...h])); } catch (e) {}
  }
  function availableQuestions(exclude) {
    const used = readHistory();
    (exclude || []).forEach((id) => used.add(id));
    return bank.filter((q) => !used.has(q.id));
  }
  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  // ---------- الحالة ----------
  // step: setup | ask (السؤال معروض) | pick (إظهار الإجابة واختيار الفائز) | next | done
  function newState() {
    return {
      step: "setup",
      names: Array(MIN_PLAYERS).fill(""),
      prizes: ["جائزة نقدية", "جائزة ثانية", "جائزة ثالثة"],
      rounds: 10,
      players: [],     // [{ name, score }]
      qids: [],        // أسئلة المسابقة بالترتيب (تزيد إذا صار تعادل)
      idx: 0,
      tieIdx: null,    // فهارس المتعادلين أثناء سؤال الحسم
      winners: [],     // فهارس اللاعبين اللي جاوبوا صح في السؤال الحالي
      gid: null,       // رقم المسابقة (يفرّق إجابات المسابقات بنفس الغرفة)
      qs: [],          // لكل سؤال: الخيارات وفهرس الجواب الصحيح ونص السؤال
      unresolved: false
    };
  }
  function load() {
    try {
      const s = JSON.parse(SinjimStore.getItem(KEY));
      return s && s.step ? s : null;
    } catch (e) { return null; }
  }
  function save() {
    try { SinjimStore.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  let state = load() || newState();

  let timerLeft = TIMER;
  let timerId = null;

  // ---------- أدوات ----------
  function cleanNames() { return state.names.map((n) => n.trim()).filter(Boolean); }
  function hasDuplicates(list) { return new Set(list).size !== list.length; }
  function setupProblem() {
    const names = cleanNames();
    if (names.length < MIN_PLAYERS) return "لازم " + MIN_PLAYERS + " لاعبين على الأقل";
    if (hasDuplicates(names)) return "في أسماء مكررة — غيّر الاسم";
    if (availableQuestions().length === 0) return "ما فيه أسئلة متاحة — امسح سجل الأسئلة من مسابقة الفرق";
    return "";
  }
  function eligibleList() {
    return state.tieIdx || state.players.map((_, i) => i);
  }
  function currentQ() {
    return byId[state.qids[state.idx]];
  }

  // ---------- الخيارات والإجابات من الجوال ----------
  const DB = () => window.SinjimDB;
  const ROOM = () => window.SINJIM_CODE;
  let answerRows = [];      // إجابات السؤال الحالي: [{ player, choice }]
  let qrScriptAdded = false;

  // الخيارات الخاطئة المكتوبة: سطر لكل سؤال: نص السؤال TAB خاطئ1 TAB خاطئ2 TAB خاطئ3
  const DIST = {};
  const CORR = {};   // نص مختصر للجواب الصح (عمود خامس اختياري)
  try {
    fetch("data/distractors.txt?v=20261208i", { cache: "no-cache" })
      .then((r) => (r.ok ? r.text() : ""))
      .then((t) => {
        t.split("\n").forEach((line) => {
          const parts = line.split("\t").map((x) => x.trim());
          if (parts.length >= 4 && parts[0]) {
            DIST[parts[0]] = parts.slice(1, 4).filter(Boolean);
            if (parts[4]) CORR[parts[0]] = parts[4];
          }
        });
      })
      .catch(() => {});
  } catch (e) {}
  // نص قصير للخيار: نشيل التفاصيل بين الأقواس (عشان الجواب الصح ما ينعرف من طوله)
  function shortOpt(s) {
    const t = String(s).split("(")[0].split(" - ")[0]
      .replace(/\s*(عليه|عليها|عليهما|عليهم)\s+السلام/g, "")
      .replace(/\s*رضي الله\s+(عنه|عنها|عنهما|عنهم)/g, "")
      .trim().replace(/[.،؛:]+$/, "").trim();
    return t || String(s).trim();
  }
  // 3 خيارات خاطئة بنفس الطول تقريباً، من نفس الفئة أولاً، والجواب الصح بمكان عشوائي
  function makeOpts(q) {
    const correct = CORR[q.question] || shortOpt(q.answer);
    const len = correct.length;
    const pool = shuffle(bank
      .map((b) => ({ s: shortOpt(b.answer), cat: b.category }))
      .filter((c) => c.s && c.s !== correct && !c.s.includes("(") && !q.question.includes(c.s)));
    const near = (c) => c.s.length >= len * 0.6 - 1 && c.s.length <= len * 1.5 + 2;
    const ordered = [
      ...pool.filter((c) => c.cat === q.category && near(c)),
      ...pool.filter((c) => c.cat !== q.category && near(c)),
      ...pool.filter((c) => c.cat === q.category && !near(c)),
      ...pool.filter((c) => c.cat !== q.category && !near(c))
    ];
    // خيارات خاطئة مكتوبة يدوياً لهذا السؤال (data/distractors.txt) تنطبق أولاً
    const picks = [];
    for (const d0 of (DIST[q.question] || [])) {
      const d = CORR[q.question] ? d0 : shortOpt(d0);
      if (picks.length === 3) break;
      if (d !== correct && !picks.includes(d)) picks.push(d);
    }
    for (const c of ordered) {
      if (picks.length === 3) break;
      if (!picks.includes(c.s)) picks.push(c.s);
    }
    const opts = shuffle([correct, ...picks]);
    return { opts, ci: opts.indexOf(correct), q: q.question, c: q.category, p: q.points, img: q.image || "" };
  }
  function qsFor(i) {
    state.qs = state.qs || [];
    if (!state.qs[i] && byId[state.qids[i]]) {
      state.qs[i] = makeOpts(byId[state.qids[i]]);
      save();
    }
    return state.qs[i];
  }
  function answerKey() { return state.gid + "|" + state.idx; }
  async function refreshAnswers() {
    const db = DB();
    if (!db || !ROOM() || state.step === "setup" || state.step === "done") return;
    const r = await db.from("answers").select("player,choice").eq("room", ROOM()).eq("qkey", answerKey());
    if (!r.error) answerRows = r.data || [];
  }
  function updateCounts() {
    // ما نعرض عدد كل اختيار (عشان ما يعرف الناس الاختيار الأكثر من الشاشة)، بس العدد الإجمالي
    const t = $("#iAnsTotal");
    if (t) t.textContent = answerRows.length;
    const bar = $("#iAnsBar");
    if (bar) {
      const pct = state.players.length ? Math.round((answerRows.length / state.players.length) * 100) : 0;
      bar.style.width = pct + "%";
    }
  }
  function drawQR() {
    const box = $("#iQR");
    if (!box || !ROOM()) return;
    const url = location.origin + location.pathname + "?room=" + ROOM() + "&view=player";
    if (!window.QRCode) {
      if (!qrScriptAdded) {
        qrScriptAdded = true;
        const s = document.createElement("script");
        s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
        s.onload = () => { qrScriptAdded = false; drawQR(); };
        document.body.appendChild(s);
      }
      return;
    }
    if (box.dataset.url === url) return;
    box.dataset.url = url;
    box.innerHTML = "";
    new window.QRCode(box, { text: url, width: 150, height: 150, correctLevel: window.QRCode.CorrectLevel.M });
  }
  function listenAnswers() {
    const db = DB();
    if (!db || !ROOM()) return;
    db.channel("ans-" + ROOM())
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "answers", filter: "room=eq." + ROOM() },
        () => { refreshAnswers().then(updateCounts); })
      .subscribe();
  }

  // ---------- المؤقت ----------
  function drawTimer() {
    const el = $("#iTimer");
    if (el) {
      el.textContent = timerLeft;
      el.classList.toggle("low", timerLeft <= 5);
    }
    const btn = $("#iTimerBtn");
    if (btn) btn.textContent = timerId ? "⏸" : "▶";
  }
  function tick() {
    timerLeft = Math.max(0, timerLeft - 1);
    if (timerLeft === 0) stopTimer();
    drawTimer();
  }
  function startTimer() {
    stopTimer();
    timerLeft = TIMER;
    timerId = setInterval(tick, 1000);
    drawTimer();
  }
  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    drawTimer();
  }
  function toggleTimer() {
    if (timerId) stopTimer();
    else if (timerLeft > 0) { timerId = setInterval(tick, 1000); drawTimer(); }
  }

  // ---------- التدفق ----------
  function startGame() {
    if (setupProblem()) return;
    const players = cleanNames().map((name) => ({ name, score: 0 }));
    const pool = shuffle(availableQuestions());
    const n = Math.min(state.rounds, pool.length);
    const qids = pool.slice(0, n).map((q) => q.id);
    const qs = qids.map((id) => makeOpts(byId[id]));
    markUsed(qids);
    state = {
      ...state,
      step: "ask",
      players,
      qids,
      qs,
      gid: String(Date.now()),
      idx: 0,
      tieIdx: null,
      winners: [],
      unresolved: false
    };
    answerRows = [];
    save();
    startTimer();
    render();
  }

  // يكشف الجواب ويعطي النقطة لكل من اختار الخيار الصح (من المتعادلين إذا كان سؤال حسم)
  async function reveal() {
    stopTimer();
    await refreshAnswers();
    const elig = eligibleList();
    const ci = qsFor(state.idx).ci;
    const pts = currentQ().points;
    const win = [];
    answerRows.forEach((r) => {
      const i = state.players.findIndex((p) => p.name === r.player);
      if (i >= 0 && r.choice === ci && elig.includes(i) && !win.includes(i)) win.push(i);
    });
    win.forEach((i) => { state.players[i].score += pts; });
    state.winners = win;
    state.step = "next";
    save();
    render();
  }

  function next() {
    state.winners = [];
    state.idx += 1;
    answerRows = [];
    if (state.idx < state.qids.length) {
      state.step = "ask";
      save();
      startTimer();
      render();
      return;
    }
    endRound();
  }

  // بعد آخر سؤال: إذا فيه تعادل على المركز الأول نضيف سؤال حسم للمتعادلين فقط
  function endRound() {
    const top = Math.max(...state.players.map((p) => p.score));
    const tied = state.players.map((p, i) => i).filter((i) => state.players[i].score === top);

    if (tied.length > 1) {
      const pool = shuffle(availableQuestions(state.qids));
      if (pool.length) {
        markUsed([pool[0].id]);
        state.qids.push(pool[0].id);      // idx يشير الآن للسؤال الجديد
        state.qs.push(makeOpts(pool[0]));
        state.tieIdx = tied;
        state.step = "ask";
        save();
        startTimer();
        render();
        return;
      }
      state.unresolved = true;            // ما بقت أسئلة للحسم
    }
    state.tieIdx = null;
    state.step = "done";
    save();
    render();
  }

  function backToSetup() {
    stopTimer();
    state = { ...newState(), names: state.names, prizes: state.prizes, rounds: state.rounds };
    save();
    render();
  }

  // ---------- العرض ----------
  function renderSetup() {
    const rows = state.names.map((n, i) => `
      <div class="ip-row">
        <span class="ip-num">${i + 1}</span>
        <input data-n="${i}" value="${esc(n)}" maxlength="20" placeholder="اسم اللاعب" autocomplete="off">
        ${state.names.length > MIN_PLAYERS
          ? `<button class="ghost small" data-act="rm" data-i="${i}" aria-label="حذف اللاعب">✕</button>`
          : ""}
      </div>`).join("");

    return `
      <div class="ind-setup">
        <h2 class="ind-title">مسابقة فردية</h2>
        <p class="ind-sub">كل لاعب يلعب لحاله — الأسئلة من كل الفئات — والفائز يأخذ الجائزة</p>

        <div class="ind-row">
          <label class="ind-field">عدد اللاعبين
            <input type="number" id="iPlayers" min="${MIN_PLAYERS}" max="${MAX_PLAYERS}" value="${state.names.length}" inputmode="numeric">
          </label>
        </div>

        <div class="ip-list">${rows}</div>
        <div class="ind-row">
          <button class="ghost" data-act="add" ${state.names.length >= MAX_PLAYERS ? "disabled" : ""}>+ إضافة لاعب</button>
          <span id="iCount" class="ind-count"></span>
        </div>

        <div class="ind-row">
          <label class="ind-field">عدد الأسئلة
            <select id="iRounds">
              ${ROUND_OPTIONS.map((r) => `<option value="${r}" ${r === state.rounds ? "selected" : ""}>${r}</option>`).join("")}
            </select>
          </label>
        </div>

        <div class="prize-box">
          <h3>الجوائز</h3>
          ${state.prizes.map((p, i) => `
            <label class="ind-field">المركز ${PRIZE_LABELS[i]}
              <input data-p="${i}" value="${esc(p)}" maxlength="40">
            </label>`).join("")}
        </div>

        <p id="iWarn" class="warn"></p>
        <button class="primary" data-act="start" id="iStart">ابدأ المسابقة</button>
      </div>`;
  }

  function updateSetupUI() {
    const count = cleanNames().length;
    const problem = setupProblem();
    const avail = availableQuestions().length;
    const c = $("#iCount");
    if (c) c.textContent = `عدد اللاعبين: ${count} (الحد الأدنى ${MIN_PLAYERS})`;
    const w = $("#iWarn");
    if (w) w.textContent = problem || (avail < state.rounds ? `الأسئلة المتاحة ${avail} فقط — بتكون المسابقة بعدد الأسئلة المتاحة` : "");
    const s = $("#iStart");
    if (s) s.disabled = !!problem;
  }

  function renderPlay() {
    const q = currentQ();
    const qs = qsFor(state.idx);
    const sb = state.players.map((p, i) => `
      <div class="ip-score ${state.tieIdx && !state.tieIdx.includes(i) ? "dim" : ""}">
        <span>${esc(p.name)}</span><b>${p.score}</b>
      </div>`).join("");

    const showAnswer = state.step !== "ask";
    const opts = qs.opts.map((o, k) => `
      <div class="opt ${showAnswer && k === qs.ci ? "ok" : ""}">
        <span class="opt-l">${"ABCD"[k]}</span>
        <span class="opt-t">${esc(o)}</span>
      </div>`).join("");

    let body = "";
    if (state.step === "ask") {
      body = `<button class="primary" data-act="reveal" id="iReveal">اظهر الإجابة</button>`;
    } else if (state.step === "next") {
      const w = state.winners || [];
      const line = w.length
        ? w.map((i) => `<span class="win-chip">🏆 ${esc(state.players[i].name)} <span class="gain">+${q.points}</span></span>`).join(" ")
        : "ما أحد جاوب صح";
      const last = state.idx + 1 >= state.qids.length;
      body = `
        <div class="qanswer">${esc(q.answer)}</div>
        <p class="result">${line}</p>
        <button class="primary" data-act="next" id="iNext">${last ? "عرض النتيجة" : "السؤال التالي"}</button>`;
    }

    const head = state.tieIdx
      ? `<p class="tie-note">سؤال حسم — بين المتعادلين فقط</p>`
      : "";

    const qr = state.step === "ask" ? `
      <div class="ans-box">
        <div id="iQR" class="qr"></div>
        <div class="ans-info">
          <p>امسحوا الكود بالجوال وجاوبوا</p>
          <b class="ans-code">${esc(ROOM() || "")}</b>
          <p>أجاب <span id="iAnsTotal">${answerRows.length}</span> من ${state.players.length}</p>
          <div class="ans-bar"><span id="iAnsBar"></span></div>
        </div>
      </div>` : "";

    return `
      <div class="ind-play">
        <div class="ind-scores">${sb}</div>
        <div class="ind-head">
          <span>سؤال ${state.idx + 1} من ${state.qids.length}</span>
          <span class="ind-cat">${esc(q.category)}</span>
          <span class="q-pts">${q.points}</span>
        </div>
        ${head}
        ${state.step === "ask" ? `
          <div class="timer-row">
            <button id="iTimerBtn" class="ghost small" data-act="timer">⏸</button>
            <span id="iTimer" class="timer">${timerLeft}</span>
          </div>` : ""}
        ${qs.img ? `<img class="qimg ${state.step !== "ask" ? "unmasked" : ""}" referrerpolicy="no-referrer" src="${esc(qs.img)}" alt="" onerror="window.imgFallback(this)">` : ""}
        <p class="qtext">${esc(q.question)}</p>
        <div class="opt-list">${opts}</div>
        ${qr}
        ${body}
      </div>`;
  }

  function renderDone() {
    const sorted = state.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
    const rows = sorted.map((p, pos) => {
      const tie = pos > 0 && sorted[pos - 1].score === p.score
        || (pos < sorted.length - 1 && sorted[pos + 1].score === p.score);
      return `
        <div class="rank ${pos < 3 ? "top" + pos : ""}">
          <span class="pos">${pos + 1}</span>
          <span class="rn">${esc(p.name)}${tie ? ' <small class="tie-tag">تعادل</small>' : ""}</span>
          <b>${p.score}</b>
          ${pos < 3 ? `<span class="prize">${esc(state.prizes[pos])}</span>` : ""}
        </div>`;
    }).join("");

    return `
      <div class="ind-done">
        <h2 class="ind-title">النتيجة النهائية</h2>
        ${state.unresolved ? `<p class="warn">بقى تعادل بدون حسم — ما توفرت أسئلة إضافية</p>` : ""}
        <div class="ranks">${rows}</div>
        <button class="primary" data-act="again">مسابقة فردية جديدة</button>
        <button class="ghost" data-act="exit">خروج</button>
      </div>`;
  }

  function render() {
    const root = $("#indivScreen");
    if (state.step === "setup") root.innerHTML = renderSetup();
    else if (state.step === "done") root.innerHTML = renderDone();
    else root.innerHTML = renderPlay();

    if (state.step === "setup") updateSetupUI();
    if (state.step === "ask") { const b = $("#iReveal"); if (b) b.focus(); }
    if (state.step === "next") { const b = $("#iNext"); if (b) b.focus(); }
    drawTimer();
    if (state.step !== "setup" && state.step !== "done") {
      refreshAnswers().then(updateCounts);
      drawQR();
    }
  }

  // ---------- تبديل الوضع ----------
  function setMode(m) {
    document.body.dataset.mode = m;
    try { SinjimStore.setItem(MODE_KEY, m); } catch (e) {}
    $("#modeTeam").classList.toggle("on", m === "team");
    $("#modeIndiv").classList.toggle("on", m === "indiv");
    $("#modeList").classList.toggle("on", m === "list");
    if (m === "indiv") render();
    else stopTimer();
    if (typeof window.listOnMode === "function") window.listOnMode(m);
  }

  // ---------- الأحداث ----------
  const root = $("#indivScreen");

  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    const act = b.dataset.act;

    if (act === "add") {
      if (state.names.length < MAX_PLAYERS) {
        state.names.push("");
        save();
        render();
        const inputs = root.querySelectorAll("[data-n]");
        if (inputs.length) inputs[inputs.length - 1].focus();
      }
    } else if (act === "rm") {
      const i = +b.dataset.i;
      if (state.names.length > MIN_PLAYERS) {
        state.names.splice(i, 1);
        save();
        render();
      }
    } else if (act === "start") startGame();
    else if (act === "reveal") reveal();
    else if (act === "next") next();
    else if (act === "timer") toggleTimer();
    else if (act === "again") backToSetup();
    else if (act === "exit") location.href = location.pathname;
  });

  root.addEventListener("input", (e) => {
    if (e.target.matches("[data-n]")) {
      state.names[+e.target.dataset.n] = e.target.value;
      save();
      updateSetupUI();
    } else if (e.target.matches("[data-p]")) {
      state.prizes[+e.target.dataset.p] = e.target.value;
      save();
    }
  });

  root.addEventListener("change", (e) => {
    if (e.target.id === "iPlayers") {
      const n = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Math.floor(+e.target.value) || MIN_PLAYERS));
      while (state.names.length < n) state.names.push("");
      state.names = state.names.slice(0, n);
      save();
      render();
    } else if (e.target.id === "iRounds") {
      state.rounds = +e.target.value;
      save();
      render();
    }
  });

  // الكيبورد والريموت
  document.addEventListener("keydown", (e) => {
    if (document.body.dataset.mode !== "indiv") return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT") return;

    const k = e.key;
    if (k === " " && state.step === "ask") { e.preventDefault(); toggleTimer(); return; }

    if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(k)) {
      const items = [...root.querySelectorAll("button:not([disabled])")];
      if (!items.length) return;
      e.preventDefault();
      const cur = items.indexOf(document.activeElement);
      const step = (k === "ArrowRight" || k === "ArrowDown") ? 1 : -1;
      const nextIdx = cur < 0 ? 0 : Math.min(items.length - 1, Math.max(0, cur + step));
      items[nextIdx].focus();
    }
  });

  // ---------- تحديث قادم من جهاز ثاني ----------
  const prevRemote = window.onRemoteUpdate;
  window.onRemoteUpdate = function () {
    if (typeof prevRemote === "function") prevRemote();
    const m = readMode();
    if (m !== document.body.dataset.mode) { setMode(m); return; }
    if (m === "indiv") {
      // لا نعيد الرسم وأنت تكتب في حقل (وإلا يطلع المؤشر من الحقل بعد كل حرف)
      const ae = document.activeElement;
      if (ae && root.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return;
      state = load() || newState(); render();
    }
  };

  // ---------- البداية ----------
  $("#modeTeam").addEventListener("click", () => setMode("team"));
  $("#modeIndiv").addEventListener("click", () => setMode("indiv"));
  $("#modeList").addEventListener("click", () => setMode("list"));

  function readMode() {
    let m = "team";
    try { m = SinjimStore.getItem(MODE_KEY); } catch (e) {}
    return m === "indiv" || m === "list" ? m : "team";
  }
  const initialMode = readMode();
  window.indivReset = backToSetup;
  listenAnswers();
  setMode(initialMode);
})();
