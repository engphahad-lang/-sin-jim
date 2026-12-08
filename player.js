(function () {
  "use strict";

  const KEY = "sinjim-indiv-v1";
  const NAME_KEY = "sinjim-player-name";
  const PICKS_KEY = "sinjim-player-picks";
  const ROOM = window.SINJIM_CODE;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  // الصفحة كلها لجوال اللاعب
  document.body.innerHTML = `
    <header class="top"><h1>سين جيم</h1></header>
    <main class="pl-wrap"><div id="plBody"></div></main>`;
  document.body.classList.add("player");
  const box = document.getElementById("plBody");

  let me = "";
  try { me = localStorage.getItem(NAME_KEY) || ""; } catch (e) {}
  let picks = {};
  try { picks = JSON.parse(localStorage.getItem(PICKS_KEY) || "{}") || {}; } catch (e) { picks = {}; }

  function loadState() {
    try {
      const s = JSON.parse(SinjimStore.getItem(KEY));
      return s && s.step ? s : null;
    } catch (e) { return null; }
  }
  function playerIndex(state) {
    if (!state || !me) return -1;
    const n = me.trim().toLowerCase();
    return state.players.findIndex((p) => p.name.trim().toLowerCase() === n);
  }
  function keyOf(state) { return state.gid + "|" + state.idx; }
  function msg(text) { return `<p class="pl-msg">${esc(text)}</p>`; }

  function nameForm(err) {
    return `
      <form id="plForm" class="pl-card">
        <label for="plName">اكتب اسمك كما هو في القائمة</label>
        <input id="plName" maxlength="20" autocomplete="off" value="${esc(me)}">
        <button class="primary" type="submit">دخول</button>
        <p class="warn">${esc(err || "")}</p>
      </form>`;
  }

  function render() {
    const state = loadState();
    if (!state || !state.players || !state.players.length) {
      box.innerHTML = msg("المضيف لسا ما بدأ المسابقة. استنوا شوي.");
      return;
    }
    const i = playerIndex(state);
    if (i < 0) { box.innerHTML = nameForm(me ? "الاسم مو موجود بالقائمة، تأكد منه" : ""); return; }

    const p = state.players[i];
    let html = `<div class="pl-head"><span>${esc(p.name)}</span><b>${p.score}</b></div>`;

    if (state.step === "done") {
      const ranked = state.players
        .map((x, k) => ({ name: x.name, score: x.score, k }))
        .sort((a, b) => b.score - a.score);
      const rows = ranked.map((r, pos) => `
        <div class="pl-rank ${r.k === i ? "me" : ""}">
          <span>${pos + 1}. ${esc(r.name)}</span><b>${r.score}</b>
        </div>`).join("");
      html += `
        <div class="pl-card">
          <p class="pl-big">انتهت المسابقة</p>
          ${rows}
          <p class="pl-msg">استنوا الحكم يبدأ مسابقة جديدة</p>
        </div>`;
    } else if (state.step === "setup") {
      html += msg("استنوا الحكم يبدأ المسابقة");
    } else {
      const qs = state.qs && state.qs[state.idx];
      const k = keyOf(state);
      const mine = picks[k];
      if (!qs) {
        html += msg("استنوا السؤال...");
      } else if (state.tieIdx && !state.tieIdx.includes(i)) {
        html += msg("هذا سؤال حسم بين المتعادلين فقط. استنوا النتيجة");
      } else if (state.step === "ask") {
        if (qs.img) html += `<img class="qimg" referrerpolicy="no-referrer" src="${esc(qs.img)}" alt="" onerror="window.imgFallback(this)">`;
        html += `<p class="pl-q">${esc(qs.q)}</p>`;
        if (mine === undefined) {
          html += `<div class="pl-opts">${qs.opts.map((o, c) => `
            <button class="pl-opt" data-choice="${c}"><span class="opt-l">${"ABCD"[c]}</span><span>${esc(o)}</span></button>`).join("")}
          </div>`;
        } else {
          html += msg("تم استلام جوابك ✅ استنوا النتيجة");
        }
      } else {
        if (qs.img) html += `<img class="qimg unmasked" referrerpolicy="no-referrer" src="${esc(qs.img)}" alt="" onerror="window.imgFallback(this)">`;
        html += `<p class="pl-q">${esc(qs.q)}</p>`;
        html += `<p class="pl-answer">الجواب الصحيح: ${esc(qs.opts[qs.ci])}</p>`;
        if (mine === undefined) html += msg("ما جاوبت على هذا السؤال");
        else if (mine === qs.ci) html += `<p class="pl-big ok">صح ✅ <span class="gain">+${qs.p}</span></p>`;
        else html += `<p class="pl-big bad">غلط ❌</p>`;
      }
    }
    box.innerHTML = html;
  }

  // دخول الاسم
  box.addEventListener("submit", (e) => {
    if (!e.target.matches("#plForm")) return;
    e.preventDefault();
    const name = e.target.querySelector("#plName").value.trim();
    const state = loadState();
    if (!state || !state.players) { render(); return; }
    const n = name.toLowerCase();
    if (!state.players.some((p) => p.name.trim().toLowerCase() === n)) {
      me = name;
      box.innerHTML = nameForm("الاسم مو موجود بالقائمة، تأكد منه");
      return;
    }
    me = name;
    try { localStorage.setItem(NAME_KEY, me); } catch (err) {}
    render();
  });

  // اختيار الجواب
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-choice]");
    if (!b) return;
    const state = loadState();
    if (!state || state.step !== "ask") return;
    const i = playerIndex(state);
    if (i < 0) return;
    const k = keyOf(state);
    if (picks[k] !== undefined) return;
    const choice = +b.dataset.choice;
    picks[k] = choice;
    try { localStorage.setItem(PICKS_KEY, JSON.stringify(picks)); } catch (err) {}
    render();

    const r = await window.SinjimDB.from("answers").upsert(
      { room: ROOM, qkey: k, player: state.players[i].name, choice: choice },
      { onConflict: "room,qkey,player", ignoreDuplicates: true }
    );
    if (r.error) {
      delete picks[k];
      try { localStorage.setItem(PICKS_KEY, JSON.stringify(picks)); } catch (err) {}
      render();
      box.insertAdjacentHTML("afterbegin", msg("ما انحفظ جوابك، جرّب مرة ثانية (" + (r.error.message || r.error.code || "خطأ") + ")"));
    }
  });

  window.onRemoteUpdate = function () {
    if (box.querySelector("#plForm")) return;   // لا نمسح الاسم اللي يكتبه اللاعب
    render();
  };

  render();
})();
