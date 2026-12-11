/* Heika Tools — login/daftar/beta di dalam halaman (tanpa halaman terpisah). Progres "colokan" bergerak saat memproses. */
(function () {
  "use strict";
  var API = window.HeikaAPI, U = window.HeikaUI, h = U.h, icon = U.icon;

  // opt: { ownerOnly, onDone(user), notice }
  function render(root, opt) {
    opt = opt || {};
    U.clear(root);
    var mode = "login";
    var card = h("div", { class: "auth-card" });
    var wrap = h("div", { class: "auth" + (opt.compact ? " compact" : "") }, card);
    root.appendChild(wrap);

    function paint() {
      U.clear(card);
      card.appendChild(h("div", { class: "brand-lg" }, U.logoImg(52), h("div", null, h("div", { class: "eyebrow", text: "Selamat datang" }))));
      var title = mode === "register" ? "Buat akun" : mode === "beta" ? "Masuk beta" : "Masuk";
      var sub = mode === "register" ? "Gratis, cukup beberapa detik." : mode === "beta" ? "Hanya username dan password." : "Gunakan username atau gmail kamu.";
      card.appendChild(h("h1", { text: title }));
      card.appendChild(h("p", { class: "sub-c", text: opt.notice || sub }));
      if (mode === "login") card.appendChild(h("div", { class: "note", text: "Belum punya akun? Klik Daftar di bawah untuk membuat akun, akunmu belum terdaftar kalau belum pernah daftar." }));
      var err = h("div", { class: "err", hidden: true });
      var plug = h("div", { class: "plug" }, h("i"));
      var btn = h("button", { class: "btn full lg", type: "submit", text: mode === "register" ? "Daftar" : mode === "beta" ? "Masuk beta" : "Masuk" });
      var form = h("form", { class: "form-anim" });
      if (mode === "login") {
        var who = h("input", { class: "in", autocomplete: "username", placeholder: "Username atau gmail", autocapitalize: "none" });
        var pw = h("input", { class: "in", type: "password", autocomplete: "current-password", placeholder: "Password" });
        add(form, [h("label", { class: "f", text: "Username / gmail" }), who, h("label", { class: "f", text: "Password" }), pw]);
        form.addEventListener("submit", function (e) { e.preventDefault(); run(function () { return API.post("/api/auth/login", { login: who.value, password: pw.value }); }); });
      } else if (mode === "register") {
        var u = h("input", { class: "in", autocomplete: "username", placeholder: "Minimal 3 karakter", maxlength: "20", autocapitalize: "none" });
        var em = h("input", { class: "in", type: "email", autocomplete: "email", placeholder: "nama@gmail.com" });
        var p = h("input", { class: "in", type: "password", autocomplete: "new-password", placeholder: "Min 6, ada huruf besar, kecil, angka, simbol" });
        add(form, [h("label", { class: "f", text: "Username" }), u, h("label", { class: "f", text: "Gmail" }), em, h("label", { class: "f", text: "Password" }), p]);
        form.addEventListener("submit", function (e) { e.preventDefault(); run(function () { return API.post("/api/auth/register", { username: u.value, password: p.value, email: em.value }); }); });
      } else {
        var n = h("input", { class: "in", placeholder: "Username", maxlength: "20", autocapitalize: "none" });
        var bp = h("input", { class: "in", type: "password", autocomplete: "new-password", placeholder: "Min 6, ada huruf besar, kecil, angka, simbol" });
        add(form, [h("label", { class: "f", text: "Username" }), n, h("label", { class: "f", text: "Password" }), bp]);
        form.addEventListener("submit", function (e) { e.preventDefault(); run(function () { return API.post("/api/auth/beta", { name: n.value, password: bp.value }); }); });
      }
      form.appendChild(btn); form.appendChild(plug); form.appendChild(err);
      card.appendChild(form);

      function run(fn) {
        err.hidden = true; btn.disabled = true; plug.classList.add("run");
        fn().then(function (r) {
          if (opt.ownerOnly && r.user.role !== "owner") return API.post("/api/auth/logout", {}, { token: r.token }).then(function () {}, function () {}).then(function () { throw new Error("Akun ini bukan Developer."); });
          API.setToken(r.token); opt.onDone(r.user);
        }).catch(function (x) {
          err.textContent = x.message + (mode === "login" && /salah/i.test(x.message) ? " Kalau kamu belum punya akun, klik Daftar di bawah." : "");
          err.hidden = false;
        }).then(function () { btn.disabled = false; plug.classList.remove("run"); });
      }

      var links = h("div", { class: "switch-line" });
      if (mode === "login") {
        links.appendChild(h("span", null, "Belum punya akun? "));
        links.appendChild(h("button", { type: "button", onclick: function () { mode = "register"; paint(); } }, "Daftar sekarang"));
        links.appendChild(h("br"));
        links.appendChild(h("button", { type: "button", onclick: function () { mode = "beta"; paint(); } }, "Ragu? Masuk beta"));
      } else {
        links.appendChild(h("button", { type: "button", onclick: function () { mode = "login"; paint(); } }, "Kembali ke masuk"));
      }
      card.appendChild(links);
    }
    function add(form, arr) { arr.forEach(function (x) { form.appendChild(x); }); }
    paint();
  }
  window.HeikaAuth = { render: render };
})();
