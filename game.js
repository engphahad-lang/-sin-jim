(function () {
  "use strict";

  const KEY = "sinjim-state-v2";
  const HISTORY_KEY = "sinjim-history-v1";
  const TIMER = 30;                       // ثواني لكل سؤال
  const SLOTS = [200, 200, 400, 400, 600, 600]; // 6 خانات لكل فئة
  const LEVELS = [200, 400, 600];
  const PICKS_EACH = 3;                   // كل فريق يختار 3 فئات
  const GRID_COLS = 4;

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  // ---------- البيانات ----------
  const bank = [];
  const seenIds = new Set();
  (window.QUESTIONS || []).forEach((q) => {
    if (!q || !q.category || !q.points || !q.question || !q.answer) return;
    const id = q.category + "|" + q.points + "|" + q.question;
    if (seenIds.has(id)) return;
    seenIds.add(id);
    bank.push({ ...q, id });
  });
  const byId = {};
  bank.forEach((q) => { byId[q.id] = q; });
  const catNames = [...new Set([...(window.CATEGORIES || []), ...bank.map((q) => q.category)])];

  // ---------- سجل الأسئلة المستخدمة (عشان ما تتكرر بين الألعاب) ----------
  function loadHistory() {
    try {
      const h = JSON.parse(SinjimStore.getItem(HISTORY_KEY));
      return new Set(Array.isArray(h) ? h : []);
    } catch (e) { return new Set(); }
  }
  // يدمج مع السجل المحفوظ حتى ما تنمسح أسئلة المسابقة الفردية
  function saveHistory() {
    const merged = loadHistory();
    usedQ.forEach((id) => merged.add(id));
    usedQ = merged;
    try { SinjimStore.setItem(HISTORY_KEY, JSON.stringify([...usedQ])); } catch (e) {}
  }
  let usedQ = loadHistory();

  // ---------- الحالة ----------
  function newState(teams) {
    return {
      teams: teams || [{ name: "الفريق 1", score: 0 }, { name: "الفريق 2", score: 0 }],
      phase: "pick",   // pick: اختيار الفئات | play: اللعب
      picks: [],       // [{ cat, team }]
      cats: [],
      cells: {},       // "فئة|رقم الخانة" => id السؤال
      opened: [],      // الخانات اللي انفتحت
      turn: 0
    };
  }
  function load() {
    try {
      const s = JSON.parse(SinjimStore.getItem(KEY));
      return s && s.teams && s.phase ? s : null;
    } catch (e) { return null; }
  }
  function save() {
    try { SinjimStore.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  let state = load() || newState();
  let current = null;   // { key, q, wrong: [] }
  let timerLeft = TIMER;
  let timerId = null;

  // ---------- أدوات الأسئلة ----------
  function pool(cat, p) {
    return bank.filter((q) => q.category === cat && q.points === p && !usedQ.has(q.id));
  }
  function catReady(cat) {
    return LEVELS.every((p) => pool(cat, p).length >= 2);
  }
  function pickTeam() {
    return state.picks.length % 2;   // بالتناوب: فريق 1 ثم فريق 2
  }
  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  // ---------- شاشة اختيار الفئات ----------
  const CAT_ICONS = {
    "الكويت": { img: "data/icons/kw.svg", bg: "#0b3d2e" },
    "معلومات دينية": { e: "🕌", bg: "#1d4d3a" },
    "قصص الأنبياء": { e: "🌙", bg: "#2d3a6b" },
    "الجغرافيا": { e: "🗺️", bg: "#1f5a73" },
    "معلومات عامة": { e: "💡", bg: "#6b4a1d" },
    "الدول": { e: "🌍", bg: "#1b4f8a" },
    "كأس العالم": { e: "🏆", bg: "#7a5a10" },
    "تشكيلات": { e: "⚽", bg: "#1b6b3a" },
    "رقم اللاعب": { e: "👕", bg: "#5a2a7a" },
    "مسيرة لاعب": { e: "👟", bg: "#7a3a1b" },
    "عيون اللاعب": { e: "👀", bg: "#3a3a5a" },
    "القرآن الكريم": { e: "📖", bg: "#14503a" },
    "جماد نبات إنسان": { e: "🔤", bg: "#6b2a4a" },
    "ولا كلمة": { e: "🤫", bg: "#7a1b3a" },
  };
  function catIcon(c) {
    const i = CAT_ICONS[c] || { e: "❓", bg: "#2a2f66" };
    const inner = i.img ? `<img src="${i.img}" alt="">` : `<b>${i.e}</b>`;
    return `<i class="cat-ico" style="background:${i.bg}">${inner}</i>`;
  }

  function renderPick() {
    const names = state.teams;
    $("#t1").value = names[0].name;
    $("#t2").value = names[1].name;

    const done = state.picks.length >= PICKS_EACH * 2;
    const pickedBy = new Map(state.picks.map((p) => [p.cat, p.team]));

    $("#catGrid").innerHTML = catNames.map((c, i) => {
      const team = pickedBy.get(c);
      const picked = team !== undefined;
      const ready = catReady(c);
      const disabled = picked || !ready || done;
      const label = picked ? esc(names[team].name) : (ready ? "" : "ما تكفي الأسئلة");
      const cls = ["cat", picked ? "picked t" + team : "", !ready && !picked ? "locked" : ""].join(" ");
      return `<div class="cat-wrap">
        <button class="${cls}" data-cat="${esc(c)}"
                data-r="${Math.floor(i / GRID_COLS)}" data-c="${i % GRID_COLS}"
                ${disabled ? "disabled" : ""}>${catIcon(c)}<span>${esc(c)}</span><small>${label}</small></button>
        <button type="button" class="cat-info" data-info="${esc(c)}" aria-label="نموذج سؤال من فئة ${esc(c)}">!</button>
      </div>`;
    }).join("");

    const el = $("#pickStatus");
    if (done) {
      el.textContent = "تم اختيار الفئات — اضغط ابدأ اللعب";
    } else {
      const t = pickTeam();
      const n = state.picks.filter((p) => p.team === t).length + 1;
      el.textContent = `دور: ${names[t].name} — يختار فئة (${n} من ${PICKS_EACH})`;
    }
    $("#startBtn").disabled = !done;
    $("#undoPick").disabled = state.picks.length === 0;
  }

  function startGame() {
    if (state.picks.length < PICKS_EACH * 2) return;
    usedQ = loadHistory();   // أحدث سجل (ممكن المسابقة الفردية أضافت أسئلة)
    if (!state.picks.every((p) => catReady(p.cat))) return;

    const cats = state.picks.map((p) => p.cat);
    const cells = {};
    for (const cat of cats) {
      LEVELS.forEach((p, li) => {
        shuffle(pool(cat, p)).slice(0, 2).forEach((q, k) => {
          cells[cat + "|" + (li * 2 + k)] = q.id;
          usedQ.add(q.id);       // يتسجل فوراً: ما يتكرر في الألعاب الجاية
        });
      });
    }

    state = {
      teams: state.teams.map((t) => ({ name: t.name, score: 0 })),
      phase: "play",
      picks: state.picks,
      cats,
      cells,
      opened: [],
      turn: 0
    };
    saveHistory();
    save();
    renderAll();
  }

  function resetToPick() {
    state = newState(state.teams.map((t) => ({ name: t.name, score: 0 })));
    save();
    renderAll();
  }

  window.teamReset = resetToPick;

  // ---------- شاشة اللعب ----------
  function renderScores() {
    $("#scores").innerHTML = state.teams.map((t, i) => `
      <div class="team ${i === state.turn ? "turn" : ""}">
        <input class="tname" data-i="${i}" value="${esc(t.name)}" maxlength="20">
        <div class="score">${t.score}</div>
        <div class="adj">
          <button data-adj="${i}" data-d="-100" aria-label="خصم 100">−</button>
          <button data-adj="${i}" data-d="100" aria-label="إضافة 100">+</button>
        </div>
      </div>`).join("");
  }

  function renderBoard() {
    const board = $("#board");
    const cats = state.cats;
    board.style.gridTemplateColumns = `repeat(${cats.length}, minmax(0, 1fr))`;
    board.style.gridTemplateRows = `auto repeat(${SLOTS.length}, minmax(0, 1fr))`;

    let html = cats.map((c) => `<div class="hdr">${esc(c)}</div>`).join("");
    SLOTS.forEach((p, r) => {
      cats.forEach((c, ci) => {
        const key = c + "|" + r;
        const opened = state.opened.includes(key);
        html += `<button class="cell${opened ? " used" : ""}" data-key="${esc(key)}"
                   data-r="${r + 1}" data-c="${ci}" ${opened ? "disabled" : ""}>${opened ? "" : p}</button>`;
      });
    });
    board.innerHTML = html;
  }

  function renderStatus() {
    const el = $("#status");
    const total = Object.keys(state.cells).length;
    const left = total - state.opened.length;
    const endBox = $("#endBox");
    if (left === 0) {
      const [a, b] = state.teams;
      const title = a.score === b.score
        ? "انتهت اللعبة — تعادل!"
        : "🏆 الفائز: " + (a.score > b.score ? a.name : b.name);
      el.textContent = title;
      $("#endTitle").textContent = title;
      endBox.classList.remove("hidden");
    } else {
      el.textContent = `دور: ${state.teams[state.turn].name} — المتبقي ${left} خانة`;
      endBox.classList.add("hidden");
    }
  }

  function renderAll() {
    const playing = state.phase === "play";
    $("#pickScreen").classList.toggle("hidden", playing);
    $("#gameScreen").classList.toggle("hidden", !playing);
    if (playing) {
      renderScores();
      renderBoard();
      renderStatus();
    } else {
      renderPick();
    }
  }

  // ---------- السؤال ----------
  function openCell(key) {
    if (state.opened.includes(key)) return;
    const id = state.cells[key];
    const q = id && byId[id];
    if (!q) return;

    current = { key, q, wrong: [] };
    state.opened.push(key);
    state.active = { key, revealed: false, wrong: [] };   // يظهر على التلفزيون
    save();
    renderAll();
    showQuestion();
  }

  // ---------- فئة «ولا كلمة»: الممثل يمسح الكيو آر ويشوف الكلمة بجواله ----------
  const WORDLESS = "ولا كلمة", WORD_KEY = "sinjim-word-v1", WL_TIME = 60;
  const isWl = (q) => q && q.category === WORDLESS;
  function parseWl(q) {
    const i = q.question.indexOf("|");
    return i < 0 ? { type: "", word: q.question } : { type: q.question.slice(0, i).trim(), word: q.question.slice(i + 1).trim() };
  }
  let wlQrAdded = false, wlPeeking = false;
  function wlUrl() { return location.origin + location.pathname + "?room=" + window.SINJIM_CODE + "&view=player&role=actor"; }
  function drawWlQR() {
    const box = $("#wlQR");
    if (!window.SINJIM_CODE) { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    if (!window.QRCode) {
      if (!wlQrAdded) {
        wlQrAdded = true;
        const s = document.createElement("script");
        s.src = "qrcode.min.js?v=1";
        s.onload = () => { wlQrAdded = false; drawWlQR(); };
        document.body.appendChild(s);
      }
      return;
    }
    const url = wlUrl();
    if (box.dataset.url === url) return;
    box.dataset.url = url; box.innerHTML = "";
    new window.QRCode(box, { text: url, width: 200, height: 200, correctLevel: window.QRCode.CorrectLevel.M });
  }
  function wlInstructions(q) {
    const w = parseWl(q);
    return "ولا كلمة" + (w.type ? " — النوع: " + w.type : "") + "\n" +
      "اختاروا ممثل من فريقكم (غير مكرر)، وهو الوحيد اللي يمسح الكيو آر ويشوف الكلمة. يمثلها بدون أي كلمة وفريقه يخمّن. بعد ما يمسح الكيو آر اضغطوا «جاهز».";
  }
  function showWordless(q) {
    const w = parseWl(q);
    const ctrl = window.SINJIM_VIEW === "ctrl";
    $("#qText").textContent = wlInstructions(q);
    $("#qText").style.whiteSpace = "pre-line";
    $("#wlBox").classList.remove("hidden");
    drawWlQR();
    wlPeeking = false;
    const local = !window.SINJIM_CODE;
    $("#wlPeek").classList.toggle("hidden", !(local && ctrl));
    $("#wlRoom").classList.toggle("hidden", !(local && ctrl));
    $("#wlPeek").textContent = "اظهر الكلمة للممثل (بدون غرفة)";
    $("#wlReady").classList.toggle("hidden", !ctrl);
    $("#wlReady").disabled = false;
    stopTimer(); timerLeft = WL_TIME; drawTimer();
    if (ctrl) {
      try { SinjimStore.setItem(WORD_KEY, JSON.stringify({ k: current.key + "|" + Date.now(), type: w.type, word: w.word })); } catch (e) {}
    }
  }
  function hideWordless() {
    $("#wlBox").classList.add("hidden");
    $("#qText").style.whiteSpace = "";
    if (window.SINJIM_VIEW === "ctrl") { try { SinjimStore.removeItem(WORD_KEY); } catch (e) {} }
  }
  function wlReady() {
    if (state.active) { state.active.ready = Date.now(); save(); }
    current.readyStarted = true;
    $("#wlReady").disabled = true;
    startTimer(WL_TIME);
  }

  function showQuestion() {
    const q = current.q;
    hideWordless();
    $("#qCat").textContent = q.category;
    $("#qPts").textContent = q.points;
    $("#qText").textContent = q.question;
    $("#qAnswer").textContent = q.answer;
    $("#qAnswer").classList.add("hidden");
    $("#qText").style.whiteSpace = "";

    const img = $("#qImg");
    if (q.image) {
      img.referrerPolicy = "no-referrer";
      img.dataset.tried = ""; img.style.display = ""; img.onerror = () => window.imgFallback(img);
      img.classList.remove("unmasked");
      img.src = q.image;
      img.classList.remove("hidden");
    } else {
      img.removeAttribute("src");
      img.classList.add("hidden");
    }

    $("#revealBtn").classList.remove("hidden");
    $("#awardBox").classList.add("hidden");
    $("#awardBox").innerHTML = "";
    $("#qModal").classList.remove("hidden");
    if (isWl(q)) { showWordless(q); }
    else startTimer();
    $("#revealBtn").focus();
  }

  function reveal() {
    stopTimer();
    if (state.active) { state.active.revealed = true; save(); }
    showReveal();
  }

  function showReveal() {
    stopTimer();
    if (isWl(current.q)) { const w = parseWl(current.q); $("#qText").textContent = "ولا كلمة" + (w.type ? " — " + w.type : ""); $("#qText").style.whiteSpace = ""; $("#wlBox").classList.add("hidden"); if (window.SINJIM_VIEW === "ctrl") { try { SinjimStore.removeItem(WORD_KEY); } catch (e) {} } }
    $("#qImg").classList.add("unmasked");
    $("#qAnswer").classList.remove("hidden");
    $("#revealBtn").classList.add("hidden");
    renderAward();
    $("#awardBox").classList.remove("hidden");
  }

  function renderAward() {
    const p = current.q.points;
    const eligible = state.teams.map((t, i) => i).filter((i) => !current.wrong.includes(i));
    $("#awardBox").innerHTML = eligible.map((i) => `
      <div class="award-row">
        <span>${esc(state.teams[i].name)}</span>
        <button data-win="${i}" class="ok">✔ صح (+${p})</button>
        <button data-lose="${i}" class="bad">✖ غلط (−${p})</button>
      </div>`).join("") +
      `<button class="none" data-win="-1">لا أحد</button>`;
    const first = $("#awardBox button");
    if (first) first.focus();
  }

  function award(i) {
    if (i >= 0) {
      state.teams[i].score += current.q.points;
      state.turn = i;                 // الفريق الصحيح يكمل الدور
    } else {
      state.turn = 1 - state.turn;
    }
    finish();
  }

  function wrong(i) {
    state.teams[i].score -= current.q.points;
    current.wrong.push(i);
    if (state.active) { state.active.wrong = current.wrong.slice(); save(); }
    if (current.wrong.length >= state.teams.length) {
      state.turn = 1 - state.turn;
      finish();
    } else {
      renderAward();                  // الفريق الثاني فرصة للإجابة
    }
  }

  function finish() {
    state.active = null;
    save();
    closeQ();
    renderAll();
  }

  function closeQ() {
    stopTimer();
    hideWordless();
    current = null;
    $("#qModal").classList.add("hidden");
    if (state.active) { state.active = null; save(); }
  }

  // تحديث قادم من جهاز ثاني (الجوال يتحكم، التلفزيون يعرض)
  function syncModal() {
    const a = state.active;
    if (!a) {
      if (current) { stopTimer(); current = null; $("#qModal").classList.add("hidden"); }
      return;
    }
    if (!current || current.key !== a.key) {
      current = { key: a.key, q: byId[state.cells[a.key]], wrong: [] };
      showQuestion();
    }
    current.wrong = a.wrong || [];
    if (a.ready && !current.readyStarted && isWl(current.q) && !a.revealed) { current.readyStarted = true; startTimer(WL_TIME); }
    if (a.revealed) showReveal();
  }

  window.onRemoteUpdate = function () {
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;   // لا نقاطع الكتابة في حقل اسم الفريق
    state = load() || newState();
    usedQ = loadHistory();
    syncModal();
    renderAll();
  };

  // ---------- المؤقت ----------
  function drawTimer() {
    const el = $("#qTimer");
    el.textContent = timerLeft;
    el.classList.toggle("low", timerLeft <= 5);
    $("#toggleTimer").textContent = timerId ? "⏸" : "▶";
  }
  function tick() {
    timerLeft = Math.max(0, timerLeft - 1);
    if (timerLeft === 0) stopTimer();
    drawTimer();
  }
  function startTimer(sec) {
    stopTimer();
    timerLeft = sec || TIMER;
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

  // ---------- تأكيد داخل الصفحة (الـ confirm ما يشتغل في المعاينة) ----------
  function twoStep(btn, label, action) {
    if (btn.dataset.armed === "1") {
      btn.dataset.armed = "";
      btn.textContent = label;
      action();
      return;
    }
    btn.dataset.armed = "1";
    btn.textContent = "اضغط مرة ثانية للتأكيد";
    setTimeout(() => {
      if (btn.dataset.armed === "1") {
        btn.dataset.armed = "";
        btn.textContent = label;
      }
    }, 3000);
  }

  // ---------- التنقل بالريموت / الكيبورد ----------
  function moveFocus(key, sel) {
    const items = [...document.querySelectorAll(sel)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const cur = document.activeElement;
    if (!cur || !items.includes(cur)) { items[0].focus(); return; }

    const r0 = +cur.dataset.r, c0 = +cur.dataset.c;
    let best = null, bestScore = Infinity;
    for (const el of items) {
      const dr = +el.dataset.r - r0;
      const dc = +el.dataset.c - c0;
      let ok, score;
      if (key === "ArrowRight") { ok = dc > 0; score = dc + Math.abs(dr) * 3; }
      else if (key === "ArrowLeft") { ok = dc < 0; score = -dc + Math.abs(dr) * 3; }
      else if (key === "ArrowDown") { ok = dr > 0; score = dr + Math.abs(dc) * 3; }
      else { ok = dr < 0; score = -dr + Math.abs(dc) * 3; }
      if (ok && score < bestScore) { best = el; bestScore = score; }
    }
    if (best) best.focus();
  }

  document.addEventListener("keydown", (e) => {
    if (!$("#sampleModal").classList.contains("hidden")) {
      if (e.key === "Escape") $("#sampleModal").classList.add("hidden");
      return;
    }
    const modalOpen = !$("#qModal").classList.contains("hidden");

    if (!modalOpen) {
      if (e.target && e.target.tagName === "INPUT") return;
      if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        moveFocus(e.key, state.phase === "pick" ? ".cat:not([disabled])" : ".cell:not([disabled])");
      }
      return;
    }

    if (e.key === "Escape") { e.preventDefault(); closeQ(); return; }
    if (e.key === " ") { e.preventDefault(); toggleTimer(); return; }
    if (e.key === "Enter" && !$("#revealBtn").classList.contains("hidden")) {
      e.preventDefault(); reveal(); return;
    }
    if (!current || $("#awardBox").classList.contains("hidden")) return;

    const k = e.key;
    if (k === "0") { e.preventDefault(); award(-1); return; }
    if (k === "1" || k === "2") {
      const i = Number(k) - 1;
      if (!current.wrong.includes(i)) { e.preventDefault(); award(i); }
      return;
    }
    if (k === "3" || k === "4") {
      const i = Number(k) - 3;
      if (!current.wrong.includes(i)) { e.preventDefault(); wrong(i); }
    }
  });

  // ---------- الأحداث ----------
  // نموذج سؤال للفئة (علامة التعجب)
  let sampleCat = "", sampleLast = "";
  function showSample(cat) {
    const pool = bank.filter((q) => q.category === cat);
    if (!pool.length) return;
    let q = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) { let n = 0; while (q.id === sampleLast && n++ < 10) q = pool[Math.floor(Math.random() * pool.length)]; }
    sampleCat = cat; sampleLast = q.id;
    $("#sCat").textContent = cat;
    $("#sPts").textContent = q.points;
    $("#sText").textContent = isWl(q) ? "مثال: " + parseWl(q).type + " — «" + parseWl(q).word + "»\nفي اللعب الحقيقي الكلمة تطلع بجوال الممثل فقط (يمسح الكيو آر) ويمثلها بدون كلام." : q.question;
    $("#sText").style.whiteSpace = "pre-line";
    $("#sAnswer").textContent = q.answer;
    $("#sAnswer").classList.add("hidden");
    $("#sShow").classList.remove("hidden");
    const img = $("#sImg");
    if (q.image) { img.classList.remove("unmasked"); img.dataset.tried = ""; img.style.display = ""; img.referrerPolicy = "no-referrer"; img.onerror = () => window.imgFallback(img); img.src = q.image; img.classList.remove("hidden"); } else { img.removeAttribute("src"); img.classList.add("hidden"); }
    $("#sampleModal").classList.remove("hidden");
  }
  $("#sShow").addEventListener("click", () => { $("#sImg").classList.add("unmasked"); $("#sAnswer").classList.remove("hidden"); $("#sShow").classList.add("hidden"); });
  $("#sAnother").addEventListener("click", () => showSample(sampleCat));
  $("#sClose").addEventListener("click", () => $("#sampleModal").classList.add("hidden"));
  $("#sampleModal").addEventListener("click", (e) => { if (e.target.id === "sampleModal") $("#sampleModal").classList.add("hidden"); });

  $("#catGrid").addEventListener("click", (e) => {
    const info = e.target.closest(".cat-info");
    if (info) { showSample(info.dataset.info); return; }
    const b = e.target.closest(".cat");
    if (!b || b.disabled) return;
    if (state.picks.length >= PICKS_EACH * 2) return;
    const cat = b.dataset.cat;
    if (state.picks.some((p) => p.cat === cat)) return;
    state.picks.push({ cat, team: pickTeam() });
    save();
    renderAll();
  });

  $("#undoPick").addEventListener("click", () => {
    if (!state.picks.length) return;
    state.picks.pop();
    save();
    renderAll();
  });

  $("#startBtn").addEventListener("click", startGame);

  $("#clearHistory").addEventListener("click", (e) => {
    twoStep(e.currentTarget, "مسح سجل الأسئلة", () => {
      usedQ = new Set();
      try { SinjimStore.setItem(HISTORY_KEY, "[]"); } catch (e) {}
      renderAll();
    });
  });

  $("#endAgain").addEventListener("click", resetToPick);
  $("#endExit").addEventListener("click", () => { location.href = location.pathname; });

  function renameTeam(i, value) {
    state.teams[i].name = value.trim() || "الفريق " + (i + 1);
    save();
    renderAll();
  }
  $("#t1").addEventListener("change", (e) => renameTeam(0, e.target.value));
  $("#t2").addEventListener("change", (e) => renameTeam(1, e.target.value));

  $("#scores").addEventListener("change", (e) => {
    if (!e.target.matches(".tname")) return;
    renameTeam(+e.target.dataset.i, e.target.value);
  });

  $("#scores").addEventListener("click", (e) => {
    const b = e.target.closest("[data-adj]");
    if (!b) return;
    state.teams[+b.dataset.adj].score += Number(b.dataset.d);
    save();
    renderAll();
  });

  $("#board").addEventListener("click", (e) => {
    const b = e.target.closest(".cell");
    if (b && !b.disabled) openCell(b.dataset.key);
  });

  $("#awardBox").addEventListener("click", (e) => {
    const w = e.target.closest("[data-win]");
    const l = e.target.closest("[data-lose]");
    if (w) award(Number(w.dataset.win));
    else if (l) wrong(Number(l.dataset.lose));
  });

  $("#revealBtn").addEventListener("click", reveal);
  $("#wlReady").addEventListener("click", wlReady);
  $("#wlRoom").addEventListener("click", () => { if (window.SinjimNewRoom) window.SinjimNewRoom(); });
  $("#wlPeek").addEventListener("click", () => {
    const w = parseWl(current.q);
    wlPeeking = !wlPeeking;
    $("#qText").textContent = wlPeeking ? "الكلمة (للممثل فقط): " + w.word : wlInstructions(current.q);
    $("#wlPeek").textContent = wlPeeking ? "اخفِ الكلمة" : "اظهر الكلمة للممثل (بدون غرفة)";
  });
  $("#toggleTimer").addEventListener("click", toggleTimer);
  $("#closeQ").addEventListener("click", closeQ);

  // ---------- البداية ----------
  renderAll();
  syncModal();
})();
