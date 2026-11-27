(function () {
  "use strict";

  const ADMIN_EMAIL = "engphahad@gmail.com";
  const CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const next = params.get("next");

  const sb = window.supabase.createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.key);

  function isAdmin(session) {
    return !!(session && session.user && (session.user.email || "").toLowerCase() === ADMIN_EMAIL);
  }
  function newCode() {
    let c = "";
    for (let i = 0; i < 4; i++) c += CHARS[Math.floor(Math.random() * CHARS.length)];
    return c;
  }
  function cleanCode(v) { return v.toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function base() { return location.origin + location.pathname.replace(/admin\.html$/, ""); }

  function updateLinks() {
    const code = cleanCode($("#roomCode").value);
    const ok = code.length >= 4;
    $("#linkCtrl").href = ok ? "index.html?room=" + code + "&view=ctrl" : "#";
    $("#linkTv").href = ok ? "index.html?room=" + code + "&view=tv" : "#";
    $("#playerUrl").textContent = ok ? base() + "index.html?room=" + code : "";
  }

  function showAdmin() {
    $("#loginBox").classList.add("hidden");
    $("#adminBox").classList.remove("hidden");
    $("#logout").classList.remove("hidden");
    if (!$("#roomCode").value) $("#roomCode").value = newCode();
    updateLinks();
    if (next) location.href = next;
  }
  function showLogin(msg) {
    $("#adminBox").classList.add("hidden");
    $("#logout").classList.add("hidden");
    $("#loginBox").classList.remove("hidden");
    $("#loginMsg").textContent = msg || "";
  }

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#loginMsg").textContent = "جاري الدخول...";
    const r = await sb.auth.signInWithPassword({
      email: $("#email").value.trim(),
      password: $("#pass").value
    });
    if (r.error) return showLogin("الإيميل أو كلمة السر غلط");
    if (!isAdmin(r.data.session)) {
      await sb.auth.signOut();
      return showLogin("هذا الحساب ما عنده صلاحية الحكم");
    }
    showAdmin();
  });

  $("#logout").addEventListener("click", async () => {
    await sb.auth.signOut();
    location.href = location.pathname;
  });

  $("#newCode").addEventListener("click", () => {
    $("#roomCode").value = newCode();
    updateLinks();
  });
  $("#roomCode").addEventListener("input", updateLinks);

  (async function init() {
    const s = await sb.auth.getSession();
    const session = s.data && s.data.session;
    if (isAdmin(session)) showAdmin();
    else showLogin("");
  })();
})();
