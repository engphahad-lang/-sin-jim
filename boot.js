(function () {
  "use strict";

  const HISTORY_KEY = "sinjim-history-v1";   // الأسئلة المستخدمة (مشتركة بين كل الغرف)
  const ROOM_KEYS = ["sinjim-state-v2", "sinjim-indiv-v1", "sinjim-list-v1", "sinjim-word-v1", "sinjim-mode"]; // تنحفظ داخل الغرفة

  const V = "20261218a";                            // رقم النسخة: يمنع المتصفح من استخدام ملفات قديمة
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const code = (params.get("room") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // الافتراضي: لاعب. الحكم يفتح الرابط بـ view=ctrl (يحتاج تسجيل دخول)، والتلفزيون view=tv
  const local = !code;   // بدون كود غرفة: لعب محلي على هذا الجهاز (مسابقة الفرق)
  const view = local ? "ctrl" : (params.get("view") === "tv" ? "tv" : (params.get("view") === "ctrl" ? "ctrl" : "player"));
  window.SINJIM_VIEW = view;
  window.SINJIM_V = V;
  // صور اللاعبين: إذا فشل التحميل المباشر (حماية الموقع من الربط) نجرب عبر وسيط صور، وإلا نخفي الصورة
  window.imgFallback = function (img) {
    const src = img.getAttribute("src") || "";
    if (!img.dataset.tried && src.indexOf("media.api-sports.io") !== -1) {
      img.dataset.tried = "1";
      const frag = src.indexOf("#") >= 0 ? src.slice(src.indexOf("#")) : "";
      img.removeAttribute("referrerpolicy");
      img.src = "https://wsrv.nl/?url=" + encodeURIComponent(src.split("#")[0]) + frag;
      return;
    }
    img.classList.add("hidden");
    img.style.display = "none";
  };
  window.SINJIM_ROLE = params.get("role") === "judge" ? "judge" : (params.get("role") === "actor" ? "actor" : "");

  // ---------- شاشة الدخول ----------
  function normCode() {
    return $("#joinCode").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  }
  function go(c, v) {
    location.href = location.pathname + "?room=" + encodeURIComponent(c) + (v ? "&view=" + v : "");
  }
  // إنشاء غرفة جديدة بكود عشوائي (أنت المضيف/الحكم) — تفتح فيها مسابقة الفردي واللسته
  function newRoom(mode) {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let c = normCode();   // لو كتبت كود في الخانة نستخدمه، وإلا نسوي واحد عشوائي
    if (c.length < 4) { c = ""; for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)]; }
    const m = typeof mode === "string" ? mode : "";
    location.href = location.pathname + "?room=" + encodeURIComponent(c) + "&view=ctrl" + (m ? "&mode=" + m : "");
  }
  window.SinjimNewRoom = newRoom;
  function showJoin(msg) {
    $("#join").classList.remove("hidden");
    $("#joinMsg").textContent = msg || "";
    $("#joinCode").value = code;
  }
  $("#joinPlay").addEventListener("click", () => {
    const c = normCode();
    if (c.length < 4) { $("#joinMsg").textContent = "الكود لازم يكون 4 حروف أو أرقام على الأقل"; return; }
    go(c, "player");
  });


  // ---------- تحميل ملف السكربت ----------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src + "?v=" + V;
      s.onload = resolve;
      s.onerror = () => reject(new Error("ما قدر يحمّل " + src));
      document.body.appendChild(s);
    });
  }

  // ---------- الاتصال بـ Supabase ----------
  async function connect() {
    const cfg = window.SUPABASE_CONFIG || {};
    if (!cfg.url || !cfg.key || cfg.key.indexOf("PASTE") === 0) {
      throw new Error("لازم تحط رابط ومفتاح Supabase في config.js");
    }
    // اللاعب/التلفزيون: ما نستخدم جلسة تسجيل الدخول المحفوظة بالجوال (وإلا يطلع كأنه حكم ويُرفض جوابه)
    const sb = window.supabase.createClient(cfg.url, cfg.key, view === "ctrl" ? undefined : { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

    // الحكم لازم يسجل دخول، وإلا يرجع لصفحة الدخول
    if (view === "ctrl" && !local) {
      const s = await sb.auth.getSession();
      if (!(s.data && s.data.session)) {
        location.href = "admin.html?next=" + encodeURIComponent(location.pathname + location.search);
        return;
      }
    }

    // الغرفة
    let row = local ? { data: {} } : null;
    if (!local) {
      const roomRes = await sb.from("rooms").select("data").eq("code", code);
      if (roomRes.error) throw roomRes.error;
      row = roomRes.data && roomRes.data[0];
    }
    if (!row) {
      if (view !== "ctrl") throw new Error("ما فيه غرفة بهذا الكود. اطلب الكود الصحيح من المضيف. (المضيف: افتح الرابط الرئيسي بدون كود واضغط «مسابقة فردية» أو «اللسته».)");
      const ins = await sb.from("rooms").insert({ code: code, data: {} });
      if (ins.error) throw ins.error;
      row = { data: {} };
    }

    // الفئات والأسئلة والسجل
    // Supabase يرجّع 1000 صف كحد أقصى، فنجلب الأسئلة على دفعات
    async function fetchAllQuestions() {
      let all = [];
      for (let from = 0; ; from += 1000) {
        const r = await sb.from("questions").select("id,category,points,question,answer,image_url").order("id").range(from, from + 999);
        if (r.error) return r;
        all = all.concat(r.data || []);
        if (!r.data || r.data.length < 1000) return { data: all, error: null };
      }
    }
    const [catRes, qRes, usedRes] = await Promise.all([
      sb.from("categories").select("name,sort_order").order("sort_order"),
      fetchAllQuestions(),
      sb.from("used_questions").select("question_id,questions(category,points,question)").range(0, 9999)
    ]);
    if (qRes.error) throw qRes.error;
    if (catRes.error) throw catRes.error;
    if (usedRes.error) throw usedRes.error;

    const idByKey = {};
    window.QUESTIONS = (qRes.data || []).map((q) => {
      idByKey[q.category + "|" + q.points + "|" + q.question] = q.id;
      return {
        category: q.category,
        points: q.points,
        question: q.question,
        answer: q.answer,
        image: q.image_url || undefined
      };
    });
    window.CATEGORIES = (catRes.data || []).map((c) => c.name);
    const history = (usedRes.data || [])
      .filter((r) => r.questions)
      .map((r) => r.questions.category + "|" + r.questions.points + "|" + r.questions.question);

    // ---------- مخزن محلي مرتبط بالسيرفر ----------
    const LK = "sinjim-local-";
    const cache = Object.assign({}, row.data || {});
    if (local) ROOM_KEYS.forEach((k) => { try { const v = localStorage.getItem(LK + k); if (v != null) cache[k] = v; } catch (e) {} });
    cache[HISTORY_KEY] = JSON.stringify(history);
    let lastPushed = JSON.stringify(row.data || {});
    const knownUsed = new Set(history);
    let pushTimer = null;

    function roomPayload() {
      const out = {};
      ROOM_KEYS.forEach((k) => { if (cache[k] != null) out[k] = cache[k]; });
      return out;
    }

    async function push() {
      if (view !== "ctrl" || local) return;    // التلفزيون واللاعبين يعرضون فقط
      const payload = roomPayload();
      const s = JSON.stringify(payload);
      if (s === lastPushed) return;
      lastPushed = s;
      const r = await sb.from("rooms")
        .update({ data: payload, updated_at: new Date().toISOString() })
        .eq("code", code);
      if (r.error) console.error("حفظ الغرفة فشل:", r.error);
    }
    function schedulePush() {
      clearTimeout(pushTimer);
      pushTimer = setTimeout(push, 250);
    }

    async function flushHistory() {
      if (view !== "ctrl") return;
      const list = JSON.parse(cache[HISTORY_KEY] || "[]");
      if (list.length === 0 && knownUsed.size > 0) {
        knownUsed.clear();
        const d = await sb.from("used_questions").delete().gt("question_id", 0);
        if (d.error) console.error("مسح السجل فشل:", d.error);
        return;
      }
      const rows = [];
      list.forEach((k) => {
        if (knownUsed.has(k)) return;
        knownUsed.add(k);
        if (idByKey[k]) rows.push({ question_id: idByKey[k] });
      });
      if (rows.length) {
        const u = await sb.from("used_questions").upsert(rows, { onConflict: "question_id", ignoreDuplicates: true });
        if (u.error) console.error("حفظ السجل فشل:", u.error);
      }
    }

    window.SinjimStore = {
      getItem(k) {
        return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null;
      },
      setItem(k, v) {
        cache[k] = String(v);
        if (k === HISTORY_KEY) { flushHistory(); return; }
        if (ROOM_KEYS.indexOf(k) !== -1) {
          if (local) { try { localStorage.setItem(LK + k, String(v)); } catch (e) {} }
          else schedulePush();
        }
      },
      removeItem(k) {
        delete cache[k];
        if (ROOM_KEYS.indexOf(k) !== -1) {
          if (local) { try { localStorage.removeItem(LK + k); } catch (e) {} }
          else schedulePush();
        }
      }
    };

    window.SinjimDB = sb;            // نفس الاتصال، يستخدمه جوال اللاعب والحكم للإجابات
    window.SINJIM_CODE = code;   // فاضي في اللعب المحلي

    // ---------- القائمة ----------
    const menu = $("#menu");
    $("#btnMenu").addEventListener("click", () => menu.classList.remove("hidden"));
    // مشاركة رابط الغرفة: نسخ أو مشاركة مباشرة من الجوال
    async function share(url, title) {
      try {
        if (navigator.share) { await navigator.share({ title: title, url: url }); return; }
      } catch (e) { if (e && e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(url); alert("انسخ الرابط وأرسله: تم النسخ ✅\n" + url); }
      catch (e) { prompt("انسخ الرابط وأرسله:", url); }
    }
    $("#mJoinCode").addEventListener("click", () => { menu.classList.add("hidden"); showJoin(); });
    const base = location.origin + location.pathname + "?room=" + code + "&view=player";
    $("#mShare").addEventListener("click", () => share(base, "سين جيم"));
    $("#mShareJudge").addEventListener("click", () => share(base + "&role=judge", "سين جيم — الحكم"));
    if (local) {
      ["#mShare", "#mShareJudge"].forEach((q) => $(q).classList.add("hidden"));
      // في اللعب المحلي: الضغط على «فردية» أو «اللسته» يفتح لك غرفة جديدة بكود تلقائياً
      [["#modeIndiv", "indiv"], ["#modeList", "list"]].forEach(([q, m]) => {
        $(q).addEventListener("click", (e) => { e.stopImmediatePropagation(); newRoom(m); });
      });
      $("#roomTag").classList.add("hidden");
    }
    if (view !== "ctrl") { $("#mShare").classList.add("hidden"); $("#mShareJudge").classList.add("hidden"); }
    $("#mClose").addEventListener("click", () => menu.classList.add("hidden"));
    // انسحاب: يوقف المسابقة الحالية (فرق / فردي / لسته) ويرجعك للصفحة الرئيسية تلعب من جديد
    $("#btnQuit").addEventListener("click", () => {
      if (!confirm("تبي تنسحب من المسابقة وترجع للصفحة الرئيسية؟ ما راح تنحفظ النتيجة الحالية.")) return;
      ROOM_KEYS.forEach((k) => { try { localStorage.removeItem(LK + k); } catch (e) {} });
      location.href = location.pathname;
    });
    if (view !== "ctrl") $("#btnQuit").classList.add("hidden");
    // ملء الشاشة (للتلفزيون)
    const de = document.documentElement;
    const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
    const fsBtn = $("#btnFull");
    const fsToggle = () => {
      try {
        if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else (de.requestFullscreen || de.webkitRequestFullscreen).call(de);
      } catch (e) {}
    };
    if (!(de.requestFullscreen || de.webkitRequestFullscreen)) fsBtn.classList.add("hidden");
    fsBtn.addEventListener("click", fsToggle);
    const fsLabel = () => { fsBtn.textContent = isFull() ? "✕ إغلاق ملء الشاشة" : "⛶ ملء الشاشة"; };
    document.addEventListener("fullscreenchange", fsLabel);
    document.addEventListener("webkitfullscreenchange", fsLabel);
    $("#mExit").addEventListener("click", () => { location.href = location.pathname; });
    $("#mNew").addEventListener("click", () => {
      if (!confirm("تبي تبدأ لعبة جديدة؟ النتيجة الحالية بتنمسح.")) return;
      menu.classList.add("hidden");
      const mm = document.body.dataset.mode;
      const fn = mm === "indiv" ? window.indivReset : (mm === "list" ? window.listReset : window.teamReset);
      if (typeof fn === "function") fn();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.classList.contains("hidden")) menu.classList.add("hidden");
    });

    // ---------- التحديث المباشر من الأجهزة الثانية ----------
    function applyRemote(incoming) {
      const s = JSON.stringify(incoming);
      if (s === lastPushed) return;            // هذا صدى لتحديث أرسلته أنا
      lastPushed = s;
      ROOM_KEYS.forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(incoming, k)) cache[k] = incoming[k];
        else delete cache[k];
      });
      if (typeof window.onRemoteUpdate === "function") window.onRemoteUpdate();
    }
    if (!local) sb.channel("room-" + code)
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: "code=eq." + code },
        (payload) => applyRemote((payload.new && payload.new.data) || {}))
      .subscribe();

    // ---------- تجهيز الشاشة ----------
    if (!local) $("#roomTag").textContent = "الغرفة " + code + (view === "tv" ? " · تلفزيون" : (view === "player" ? " · لاعب" : " · حكم"));
    if (view === "tv") document.body.classList.add("tv");
    document.addEventListener("keydown", (e) => {
      if (view === "tv") e.stopImmediatePropagation();
    }, true);

    // نحمّل الألعاب بعد ما تجهز البيانات
    lastPushed = JSON.stringify(roomPayload());
    if (view === "player") { await loadScript(window.SINJIM_ROLE === "judge" ? "judge.js" : (window.SINJIM_ROLE === "actor" ? "actor.js" : "player.js")); return; }
    const wantMode = params.get("mode");
    if (view === "ctrl" && !local && (wantMode === "indiv" || wantMode === "list")) {
      try { window.SinjimStore.setItem("sinjim-mode", wantMode); } catch (e) {}
      try { history.replaceState(null, "", location.pathname + "?room=" + code + "&view=ctrl"); } catch (e) {}
    }
    await loadScript("game.js");
    await loadScript("indiv.js");
    await loadScript("list.js");
  }

  connect().catch((err) => {
    console.error(err);
    showJoin(err.message || "صار خطأ بالاتصال");
  });
})();
