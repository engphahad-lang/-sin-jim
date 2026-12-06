(function () {
  "use strict";

  // جوال الممثل في فئة «ولا كلمة»: تظهر له الكلمة وهو يمثلها بدون كلام
  const KEY = "sinjim-word-v1";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  document.body.innerHTML = `
    <header class="top"><h1>ولا كلمة</h1></header>
    <main class="pl-wrap"><div id="acBody"></div></main>`;
  document.body.classList.add("player");
  const box = document.getElementById("acBody");
  let shownFor = "", visible = false;

  function load() {
    try { return JSON.parse(SinjimStore.getItem(KEY)); } catch (e) { return null; }
  }
  function render() {
    const w = load();
    if (!w || !w.word) { visible = false; shownFor = ""; box.innerHTML = `<p class="pl-msg">استنوا المضيف يفتح سؤال «ولا كلمة»، وبعدين امسح الكيو آر من جديد أو حدّث الصفحة.</p>`; return; }
    if (w.k !== shownFor) { shownFor = w.k; visible = false; }
    box.innerHTML = `
      <p class="pl-msg">${w.type ? "النوع: <b>" + esc(w.type) + "</b>" : ""}</p>
      ${visible
        ? `<p class="pl-big ac-word">${esc(w.word)}</p><button class="ghost" id="acHide">اخفِ الكلمة</button>`
        : `<button class="primary" id="acShow">اضغط لإظهار الكلمة (بدون ما حد يشوف)</button>`}
      <p class="pl-msg">مثّلها بدون أي كلمة، وفريقك يخمّن. لا تعطي أحد الجوال.</p>`;
  }
  box.addEventListener("click", (e) => {
    if (e.target.id === "acShow") { visible = true; render(); }
    else if (e.target.id === "acHide") { visible = false; render(); }
  });
  window.onRemoteUpdate = render;
  render();
})();
