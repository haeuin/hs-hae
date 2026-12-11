/* Heika Tools — panel developer (role owner). Akses: /?heika=devloptools */
(function () {
  "use strict";
  var API = window.HeikaAPI, U = window.HeikaUI, TOOLS = window.HEIKA_TOOLS, CFG = window.HEIKA_CONFIG;
  var h = U.h, clear = U.clear, icon = U.icon, fmtNum = U.fmtNum;
  var root = document.getElementById("root");
  var names = {}; TOOLS.forEach(function (t) { names[t.id] = t; });
  var call = function (path, body) { return API.post(path, body || {}, { timeout: 30000 }); };
  var ROLE_OPTS = [["owner", "Developer"], ["lovers", "Lovers"], ["premium", "Premium"], ["verified", "Verified"], ["unverif", "Beta"]];

  function boot() {
    clear(root);
    if (!API.getToken()) return boot2();
    API.post("/api/auth/me", {}).then(function (r) {
      if (r.user.role !== "owner") { API.setToken(""); boot2(); return; }
      panel();
    }, function () { boot2(); });
  }

  function boot2() { clear(root); window.HeikaAuth.render(root, { ownerOnly: true, notice: "Panel developer. Masuk dengan akun Owner.", onDone: function () { boot(); } }); }
  var tab = "dash", badges = {}, body, navEl, stopFns = [];
  var TABS = [["dash", "Dashboard", "dash"], ["devtools", "Dev Tools", "wrench"], ["service", "Service", "headset"], ["chat", "Chat", "chat"], ["stats", "Statistik", "layers"], ["settings", "Setting", "settings"]];
  function panel() {
    clear(root);
    var wrap = h("main", { class: "wrap dev-wrap" });
    var bar = h("div", { class: "topbar" });
    bar.appendChild(h("button", { class: "iconbtn", "aria-label": "Ganti tema", onclick: function () { U.setTheme(U.getTheme() === "light" ? "dark" : "light"); } }, icon("moon", 19)));
    bar.appendChild(h("div", { class: "brand", style: "margin-left:4px" }, U.logoImg(28), "Heika Tools — Developer"));
    bar.appendChild(h("div", { class: "spacer" }));
    bar.appendChild(h("button", { class: "iconbtn", "aria-label": "Keluar", onclick: function () { API.post("/api/auth/logout", {}).then(function () {}, function () {}).then(function () { API.setToken(""); boot2(); }); } }, icon("logout", 20)));
    root.appendChild(bar);
    body = h("div"); wrap.appendChild(body); root.appendChild(wrap);
    navEl = h("div", { class: "dnav" }); root.appendChild(navEl);
    paintNav(); show(tab);
    refreshBadges(); var t = setInterval(refreshBadges, 20000); stopFns.push(function () { clearInterval(t); });
  }
  function paintNav() {
    clear(navEl);
    TABS.forEach(function (t) {
      var n = t[0] === "service" ? (badges.contacts || 0) + (badges.reports || 0) + (badges.service || 0) : t[0] === "devtools" ? (badges.invoices || 0) : 0;
      navEl.appendChild(h("button", { class: tab === t[0] ? "on" : "", onclick: function () { show(t[0]); } }, icon(t[2], 20), t[1] + (n ? " (" + n + ")" : "")));
    });
  }
  function refreshBadges() { call("/api/admin/overview").then(function (d) { badges = { contacts: d.unreadContacts, reports: d.openReports, service: d.openService, invoices: d.pendingInvoices }; paintNav(); }, function () {}); }
  function show(t) {
    stopFns.forEach(function (f) { try { f(); } catch (e) {} }); stopFns = [];
    tab = t; paintNav(); clear(body);
    ({ dash: dash, devtools: devtools, service: service, chat: chatTab, stats: statsTab, settings: settings })[t]();
  }
  function err(box, e) { clear(box); box.appendChild(h("div", { class: "err", text: e.message })); }
  function loading(box) { clear(box); box.appendChild(h("div", { class: "empty", text: "Memuat..." })); }
  function chip(text, cls) { return h("span", { class: "chip " + (cls || ""), text: text }); }

  /* ── Dashboard ── */
  function dash() {
    var box = h("div"); body.appendChild(box); loading(box);
    call("/api/admin/overview").then(function (d) {
      clear(box);
      var card = function (num, label, go) { var c = h("div", { class: "card statc" }, h("div", { class: "big", text: num }), h("div", { class: "big-l", text: label })); if (go) { c.style.cursor = "pointer"; c.addEventListener("click", function () { show(go); }); } return c; };
      box.appendChild(h("div", { class: "grid2" }, card(fmtNum(d.visitors), "Pengunjung"), card(fmtNum(d.visitorsReal), "Pengunjung asli"), card(fmtNum(d.accounts), "Akun", "devtools"), card(fmtNum(d.online), "Online sekarang", "chat")));
      box.appendChild(h("div", { class: "grid2" }, card(fmtNum(d.pendingInvoices), "Invoice tertunda", "devtools"), card(fmtNum(d.openReports), "Laporan terbuka", "service")));
      var row = function (k, v) { return h("div", { class: "r" }, h("span", { text: k }), h("span", { text: v })); };
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Server" }), h("div", { class: "stat" },
        h("div", { class: "r" }, h("span", { text: "Bot WhatsApp" }), h("span", { class: "pill " + (d.bot ? "on" : "off2"), text: d.bot ? "Online" : "Offline" })),
        row("Nomor bot", "+" + d.botNumber), row("Aktif sejak", U.fmtUptime(d.uptime || 0) + " lalu"), row("Link API", d.tunnel || "tidak aktif"), row("Maintenance", d.maintenance ? "Aktif" : "Mati"))));
      box.appendChild(h("button", { class: "btn outline full", onclick: function () { show("dash"); } }, icon("refresh", 18), " Segarkan"));
    }, function (e) { err(box, e); });
  }

  /* ── Dev Tools: akun + invoice + diskon ── */
  function devtools() {
    var seg = h("div", { class: "grid2" },
      h("button", { class: "btn", onclick: function () { paintUsers(); } }, "Akun"),
      h("button", { class: "btn outline", onclick: function () { paintInvoices(); } }, "Invoice & Diskon"));
    body.appendChild(seg);
    var area = h("div", { style: "margin-top:14px" }); body.appendChild(area);
    paintUsers();
    function setActive(i) { seg.children[0].className = "btn" + (i === 0 ? "" : " outline"); seg.children[1].className = "btn" + (i === 1 ? "" : " outline"); }
    seg.children[0].onclick = function () { setActive(0); paintUsers(); };
    seg.children[1].onclick = function () { setActive(1); paintInvoices(); };

    function paintUsers() {
      clear(area);
      var q = h("input", { class: "in", placeholder: "Cari username / gmail / ID...", style: "margin-top:0" });
      var list = h("div", { style: "margin-top:14px" });
      area.appendChild(q); area.appendChild(list);
      var timer;
      function load() { loading(list); call("/api/admin/users", { q: q.value }).then(paintList, function (e) { err(list, e); }); }
      function act(u, action, extra) { return call("/api/admin/user", Object.assign({ id: u.id, action: action, q: q.value }, extra || {})).then(function (r) { paintList(r); U.toast("Tersimpan"); refreshBadges(); }, function (e) { U.toast(e.message, "err"); }); }
      function paintList(r) {
        clear(list);
        if (!r.users.length) return list.appendChild(h("div", { class: "empty", text: "Tidak ada akun." }));
        list.appendChild(h("p", { class: "hint", style: "margin:0 0 10px", text: r.users.length + " akun" }));
        r.users.forEach(function (u) {
          var isSelf = u.id === 1;
          var sel = h("select", { class: "in sm" }, ROLE_OPTS.map(function (o) { return h("option", { value: o[0], text: o[1], selected: o[0] === u.role }); }));
          sel.addEventListener("change", function () {
            var next = sel.value;
            if (next === "owner") return U.confirm("Jadikan Owner?", "@" + u.username + " akan punya akses penuh ke panel developer.", "Ya, jadikan", function () { act(u, "role", { role: next }); }, "danger");
            act(u, "role", { role: next });
          });
          var pidIn = h("input", { class: "in sm", style: "width:90px", value: u.pid || "", placeholder: "ID" });
          var pidBtn = h("button", { class: "btn sm outline", text: "Set ID", onclick: function () { act(u, "pid", { pid: pidIn.value }); } });
          var meta = h("div", { class: "uchips" }, chip(u.pid ? "#" + u.pid : "tanpa ID", "id"), u.banned ? chip("Diblokir", "bad") : null, u.expiresAt ? chip("Beta", "warn") : null, u.lastSeen ? chip("Aktif " + U.ago(u.lastSeen)) : null);
          var actions = isSelf ? h("p", { class: "hint", text: "Akun developer utama." }) : h("div", { class: "uact" }, sel, pidIn, pidBtn,
            u.banned ? h("button", { class: "btn sm", text: "Unban", onclick: function () { act(u, "unban"); } }) : h("button", { class: "btn sm danger", text: "Ban", onclick: function () {
              var reason = h("input", { class: "in", placeholder: "Alasan (opsional)" });
              U.modal({ title: "Blokir @" + u.username, body: reason, actions: [{ label: "Batal", kind: "ghost" }, { label: "Blokir", kind: "danger", onClick: function () { act(u, "ban", { reason: reason.value }); } }] });
            } }),
            h("button", { class: "btn sm ghost", onclick: function () { U.confirm("Hapus akun?", "@" + u.username + " dan semua datanya akan dihapus permanen.", "Hapus", function () { act(u, "delete"); }, "danger"); } }, icon("trash", 16)));
          list.appendChild(h("div", { class: "card ucard" }, h("div", { class: "uhead" }, U.avatar({ username: u.username, role: u.role, av: u.av }, 42),
            h("div", { style: "min-width:0;flex:1" }, h("div", { class: "uname" }, h("b", { text: "@" + u.username }), U.tag(u.role, 13)), h("div", { class: "hint", style: "word-break:break-all", text: u.email }))), meta, actions));
        });
      }
      q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(load, 300); });
      load();
    }

    function paintInvoices() {
      clear(area);
      var discBox = h("div", { class: "card" }, h("h2", { text: "Buat kode diskon" }));
      var pct = h("select", { class: "in sm" }, [10, 25, 40].map(function (p) { return h("option", { value: p, text: p + "%" }); }));
      var quota = h("input", { class: "in sm", type: "number", min: "1", value: "10", style: "width:90px" });
      var makeBtn = h("button", { class: "btn sm", text: "Buat kode" });
      var discList = h("div", { style: "margin-top:12px" });
      discBox.appendChild(h("div", { class: "uact" }, pct, quota, makeBtn)); discBox.appendChild(discList);
      makeBtn.addEventListener("click", function () { call("/api/admin/discount/create", { percent: pct.value, quota: quota.value }).then(function (r) { U.toast("Kode: " + r.discount.code); paintDisc(r.items); }, function (e) { U.toast(e.message, "err"); }); });
      function paintDisc(items) {
        clear(discList);
        (items || []).forEach(function (d) { discList.appendChild(h("div", { class: "row", style: "padding:7px 0;border-top:1px solid var(--border);font-size:13px" }, h("b", { text: d.code + " (" + d.percent + "%)" }), h("span", { class: "hint", text: d.used + "/" + d.quota + " dipakai" }))); });
      }
      call("/api/admin/discounts").then(function (r) { paintDisc(r.items); }, function () {});
      area.appendChild(discBox);

      var invBox = h("div"); area.appendChild(invBox); loading(invBox);
      call("/api/admin/invoices").then(function (r) { paintInv(r.items); }, function (e) { err(invBox, e); });
      function paintInv(items) {
        clear(invBox);
        invBox.appendChild(h("h2", { style: "margin:16px 0 8px", text: "Invoice tertunda" }));
        if (!items.length) { invBox.appendChild(h("div", { class: "card empty", text: "Tidak ada invoice tertunda." })); return; }
        items.forEach(function (inv) {
          var fileIn = h("input", { type: "file", accept: "image/*", style: "display:none" });
          var qrisBtn = h("button", { class: "btn sm outline", text: inv.qris ? "Ganti QRIS" : "Upload QRIS", onclick: function () { fileIn.click(); } });
          fileIn.addEventListener("change", function () {
            if (!fileIn.files[0]) return;
            var r = new FileReader(); r.onload = function () { call("/api/admin/invoice/qris", { id: inv.id, qris: r.result }).then(function (x) { paintInv(x.items); U.toast("QRIS terpasang."); }, function (e) { U.toast(e.message, "err"); }); };
            r.readAsDataURL(fileIn.files[0]);
          });
          var card = h("div", { class: "card" },
            h("div", { class: "row" }, h("b", { text: inv.username + " · " + U.fmtRupiah(inv.amount) }), chip(inv.id)),
            h("p", { class: "hint", style: "margin:4px 0", text: inv.email + (inv.discountCode ? " · kode " + inv.discountCode : "") }),
            inv.qris ? h("img", { src: inv.qris, style: "width:120px;border-radius:8px;border:1px solid var(--border);margin:8px 0" }) : null,
            h("div", { class: "uact" }, qrisBtn, fileIn,
              h("button", { class: "btn sm", text: "Terima (jadi Premium)", onclick: function () { call("/api/admin/invoice/decide", { id: inv.id, accept: true }).then(function (x) { paintInv(x.items); refreshBadges(); U.toast("Diterima."); }, function (e) { U.toast(e.message, "err"); }); } }),
              h("button", { class: "btn sm danger", text: "Tolak", onclick: function () {
                var reason = h("input", { class: "in", placeholder: "Alasan penolakan" });
                U.modal({ title: "Tolak invoice", body: reason, actions: [{ label: "Batal", kind: "ghost" }, { label: "Tolak", kind: "danger", onClick: function () { call("/api/admin/invoice/decide", { id: inv.id, accept: false, reason: reason.value }).then(function (x) { paintInv(x.items); refreshBadges(); }, function (e) { U.toast(e.message, "err"); }); } }] });
              } })));
          invBox.appendChild(card);
        });
      }
    }
  }

  /* ── Service: CS, notify, laporan ── */
  function service() {
    var seg = h("div", { class: "grid2" },
      h("button", { class: "btn", text: "CS & Pesan" }), h("button", { class: "btn outline", text: "Notifikasi" }));
    var seg2 = h("div", { class: "grid2", style: "margin-top:8px" }, h("button", { class: "btn outline", text: "Laporan" }));
    body.appendChild(seg); body.appendChild(seg2);
    var area = h("div", { style: "margin-top:14px" }); body.appendChild(area);
    function setActive(which) {
      [seg.children[0], seg.children[1], seg2.children[0]].forEach(function (b, i) { b.className = "btn" + (i === which ? "" : " outline"); });
    }
    seg.children[0].onclick = function () { setActive(0); paintCS(); };
    seg.children[1].onclick = function () { setActive(1); paintNotify(); };
    seg2.children[0].onclick = function () { setActive(2); paintReports(); };
    paintCS();

    function paintCS() {
      clear(area);
      area.appendChild(h("h2", { style: "margin:0 0 10px", text: "Pesan masuk" }));
      var box = h("div"); area.appendChild(box); loading(box);
      call("/api/admin/contacts").then(function (r) { paintContacts(box, r.items); }, function (e) { err(box, e); });
      area.appendChild(h("h2", { style: "margin:20px 0 10px", text: "Sesi Customer Service" }));
      var box2 = h("div"); area.appendChild(box2); loading(box2);
      call("/api/admin/service").then(function (r) { paintService(box2, r.items); }, function (e) { err(box2, e); });
    }
    function paintContacts(box, items) {
      clear(box);
      if (!items.length) return box.appendChild(h("div", { class: "card empty", text: "Belum ada pesan Contact Dev." }));
      items.forEach(function (c) {
        var ta = h("textarea", { class: "in", rows: "2", placeholder: "Balas ke @" + c.username + "..." });
        var send = h("button", { class: "btn sm", text: "Kirim balasan", onclick: function () {
          if (!ta.value.trim()) return U.toast("Tulis balasan dulu.", "err");
          send.disabled = true;
          call("/api/admin/contact/reply", { id: c.id, text: ta.value }).then(function (r) { U.toast("Balasan terkirim. Pesan terhapus otomatis."); paintContacts(box, r.items); refreshBadges(); }, function (e) { U.toast(e.message, "err"); send.disabled = false; });
        } });
        box.appendChild(h("div", { class: "card msgc" },
          h("div", { class: "uhead" }, U.avatar({ username: c.username, role: c.role, av: 0 }, 36), h("div", { style: "min-width:0;flex:1" }, h("div", { class: "uname" }, h("b", { text: "@" + c.username }), chip(c.pid ? "#" + c.pid : "beta", "id")), h("div", { class: "hint", style: "word-break:break-all", text: c.email + " · " + U.ago(c.createdAt) }))),
          h("p", { class: "ctext", text: c.text }), ta, h("div", { class: "uact", style: "margin-top:8px" }, send, h("button", { class: "btn sm ghost", onclick: function () { call("/api/admin/contact/delete", { id: c.id }).then(function (r) { paintContacts(box, r.items); refreshBadges(); }); } }, icon("trash", 16)))));
      });
    }
    function paintService(box, items) {
      clear(box);
      if (!items.length) return box.appendChild(h("div", { class: "card empty", text: "Belum ada sesi CS." }));
      items.forEach(function (c) {
        box.appendChild(h("div", { class: "card" }, h("div", { class: "row" }, h("b", { text: c.username + " (" + c.email + ")" }), h("button", { class: "iconbtn", onclick: function () { call("/api/admin/service/delete", { id: c.id }).then(function (r) { paintService(box, r.items); refreshBadges(); }); } }, icon("trash", 16))),
          h("p", { class: "ctext", text: c.text }), h("small", { class: "hint", text: U.ago(c.createdAt) })));
      });
    }
    function paintNotify() {
      clear(area);
      var to = h("input", { class: "in", placeholder: "Kosongkan = SEMUA akun (termasuk yang baru daftar). Atau username/gmail/#ID" });
      var kind = h("select", { class: "in" }, [["update", "Update"], ["warning", "Peringatan"], ["info", "Info"]].map(function (k) { return h("option", { value: k[0], text: k[1] }); }));
      var title = h("input", { class: "in", maxlength: "80", placeholder: "Judul" });
      var text = h("textarea", { class: "in", rows: "3", maxlength: "400", placeholder: "Isi notifikasi (opsional)" });
      var hist = h("div");
      var send = h("button", { class: "btn lg", text: "Kirim notifikasi", onclick: function () {
        send.disabled = true;
        call("/api/admin/notify", { to: to.value, kind: kind.value, title: title.value, body: text.value }).then(function (r) { U.toast("Notifikasi terkirim."); title.value = ""; text.value = ""; paintHist(r.items); }, function (e) { U.toast(e.message, "err"); }).then(function () { send.disabled = false; });
      } });
      area.appendChild(h("div", { class: "card" }, h("h2", { text: "Kirim notifikasi" }), h("p", { class: "hint", text: "Semua notifikasi otomatis terhapus dalam 24 jam." }), h("label", { class: "f", text: "Tujuan" }), to, h("label", { class: "f", text: "Jenis" }), kind, h("label", { class: "f", text: "Judul" }), title, h("label", { class: "f", text: "Isi" }), text, send));
      area.appendChild(hist);
      function paintHist(items) {
        clear(hist);
        if (!items.length) return;
        hist.appendChild(h("h2", { style: "margin:16px 0 8px", text: "Terkirim" }));
        items.forEach(function (n) { hist.appendChild(h("div", { class: "card" }, h("div", { class: "row" }, h("b", { text: n.title }), h("div", null, chip(n.to ? "@" + n.to : "Semua", n.to ? "" : "id"), h("button", { class: "iconbtn", onclick: function () { call("/api/admin/notify/delete", { id: n.id }).then(function (r) { paintHist(r.items); }); } }, icon("trash", 16)))), n.body ? h("p", { class: "ctext", style: "margin:6px 0 0", text: n.body }) : null, h("small", { class: "hint", text: U.ago(n.createdAt) }))); });
      }
      call("/api/admin/notifs").then(function (r) { paintHist(r.items); }, function () {});
    }
    function paintReports() {
      clear(area);
      var box = h("div"); area.appendChild(box); loading(box);
      call("/api/admin/reports").then(function (r) { paintList(r.items); }, function (e) { err(box, e); });
      function paintList(items) {
        clear(box);
        if (!items.length) return box.appendChild(h("div", { class: "card empty", text: "Belum ada laporan." }));
        items.forEach(function (r) {
          var ctx = h("div", { class: "rctx" }, r.context.map(function (m) { return h("div", null, h("b", { text: "@" + m.username + ": " }), m.text); }));
          box.appendChild(h("div", { class: "card" },
            h("div", { class: "row" }, h("span", null, h("b", { text: "@" + r.reporter }), " → ", h("b", { style: "color:var(--red)", text: "@" + r.target })), chip(r.status === "open" ? "Terbuka" : "Selesai", r.status === "open" ? "warn" : "")),
            h("p", { class: "ctext", text: r.text }), h("p", { class: "hint", style: "margin:4px 0", text: U.ago(r.createdAt) + " · konteks:" }), ctx,
            h("div", { class: "uact", style: "margin-top:10px" },
              h("button", { class: "btn sm danger", text: "Blokir target", onclick: function () {
                U.confirm("Blokir @" + r.target + "?", "Akun akan diblokir dengan alasan laporan ini.", "Blokir", function () {
                  call("/api/admin/user", { id: r.targetId, action: "ban", reason: "Dilaporkan: " + r.text.slice(0, 80) }).then(function () { return call("/api/admin/report/status", { id: r.id, status: "done" }); }).then(function (x) { paintList(x.items); refreshBadges(); U.toast("Akun diblokir."); }, function (e) { U.toast(e.message, "err"); });
                }, "danger");
              } }),
              h("button", { class: "btn sm outline", text: r.status === "open" ? "Tandai selesai" : "Buka lagi", onclick: function () { call("/api/admin/report/status", { id: r.id, status: r.status === "open" ? "done" : "open" }).then(function (x) { paintList(x.items); refreshBadges(); }); } }))));
        });
      }
    }
  }

  /* ── Chat global ── */
  function chatTab() {
    var holder = h("div"); body.appendChild(holder);
    var c = window.HeikaChat.mount(holder, { admin: true });
    stopFns.push(function () { c.destroy(); });
  }

  /* ── Statistik ── */
  function statsTab() {
    var box = h("div"); body.appendChild(box); loading(box);
    call("/api/admin/overview").then(function (d) {
      clear(box);
      var rows = (d.usage || []).slice().sort(function (a, b) { return b.count - a.count; });
      var max = Math.max.apply(null, rows.map(function (r) { return r.count; }).concat([1]));
      var bars = h("div", { class: "bars" });
      rows.forEach(function (r) { var fill = h("i"); fill.style.width = Math.max(r.count ? 4 : 0, Math.round(r.count / max * 100)) + "%"; bars.appendChild(h("div", { class: "bar-row" }, h("div", { class: "meta" }, h("span", { text: names[r.id] ? names[r.id].name : r.id }), h("span", { text: fmtNum(r.count) + "x" })), h("div", { class: "bar" }, fill))); });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Pemakaian tools" }), bars));
      var q = d.queues || {};
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Antrian proses" }), h("div", { class: "stat" }, Object.keys(q).map(function (k) { return h("div", { class: "r" }, h("span", { text: k }), h("span", { text: q[k].running + " jalan · " + q[k].waiting + " antre" })); }))));
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Statistik perangkat (sesi ini)" }), h("div", { class: "stat" },
        h("div", { class: "r" }, h("span", { text: "User agent" }), h("span", { style: "text-align:right;word-break:break-all;max-width:60%", text: navigator.userAgent.slice(0, 60) + "..." })),
        h("div", { class: "r" }, h("span", { text: "Bahasa" }), h("span", { text: navigator.language })),
        h("div", { class: "r" }, h("span", { text: "Resolusi layar" }), h("span", { text: screen.width + "×" + screen.height })))));
    }, function (e) { err(box, e); });
  }

  /* ── Setting ── */
  function toggle(on, onChange) {
    var b = h("button", { class: "switch" + (on ? " on" : "") });
    b.addEventListener("click", function () { var next = !b.classList.contains("on"); b.disabled = true; onChange(next).then(function () { b.classList.toggle("on", next); }, function (e) { U.toast(e.message, "err"); }).then(function () { b.disabled = false; }); });
    return b;
  }
  function settings() {
    var box = h("div"); body.appendChild(box); loading(box);
    call("/api/admin/overview").then(function (d) {
      clear(box);
      var vis = h("input", { class: "in", type: "number", min: "0", inputmode: "numeric", value: String(d.visitors) });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Jumlah pengunjung" }), vis, h("button", { class: "btn", style: "margin-top:10px", onclick: function () { call("/api/admin/settings", { visitors: vis.value }).then(function (r) { vis.value = r.visitors; U.toast("Tersimpan."); }, function (e) { U.toast(e.message, "err"); }); } }, "Simpan")));
      var inputs = {}; var usageRows = h("div", { class: "tbl" });
      (d.usage || []).forEach(function (u) { var i = h("input", { class: "in sm num", type: "number", min: "0", value: String(u.count) }); inputs[u.id] = i; usageRows.appendChild(h("div", { class: "row" }, h("b", { style: "font-size:13.5px", text: names[u.id] ? names[u.id].name : u.id }), i)); });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Jumlah tools dipakai" }), usageRows, h("button", { class: "btn", style: "margin-top:10px", onclick: function () { var usage = {}; Object.keys(inputs).forEach(function (k) { usage[k] = inputs[k].value; }); call("/api/admin/settings", { usage: usage }).then(function () { U.toast("Tersimpan."); }, function (e) { U.toast(e.message, "err"); }); } }, "Simpan")));
      box.appendChild(h("div", { class: "card" }, h("div", { class: "row" }, h("div", null, h("h2", { text: "Mode maintenance" })), toggle(d.maintenance, function (v) { return call("/api/admin/settings", { maintenance: v }); }))));
      var nameRows = h("div", { class: "tbl" }), nameInputs = {};
      TOOLS.forEach(function (t) { var i = h("input", { class: "in sm", value: (d.toolNames && d.toolNames[t.id]) || "", placeholder: t.name }); nameInputs[t.id] = i; nameRows.appendChild(h("div", { class: "row" }, h("span", { class: "hint", style: "width:90px;flex:none", text: t.name }), i)); });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Nama tools" }), nameRows, h("button", { class: "btn", style: "margin-top:10px", text: "Simpan semua nama", onclick: function () {
        Promise.all(Object.keys(nameInputs).map(function (id) { return call("/api/admin/tool-name", { id: id, name: nameInputs[id].value }); })).then(function () { U.toast("Nama tools tersimpan."); }, function (e) { U.toast(e.message, "err"); });
      } })));
      var list = h("div", { class: "tbl" });
      TOOLS.forEach(function (t) { list.appendChild(h("div", { class: "row" }, h("b", { style: "font-size:13.5px", text: t.name }), toggle(d.tools[t.id] !== false, function (v) { var o = {}; o[t.id] = v; return call("/api/tools/visibility", { tools: o }); }))); });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Tools aktif" }), list));
      var bnIn = h("input", { class: "in", value: d.banner ? d.banner.url : "", placeholder: "https://.../video.mp4 atau .gif / foto", autocapitalize: "none" });
      var bnHint = h("p", { class: "hint", text: d.banner ? "Tipe: " + d.banner.kind + ". Video otomatis diputar dan diulang." : "Belum ada banner." });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Banner statistik" }), h("p", { class: "sub", text: "Tampil di atas statistik Home. Video otomatis diputar dan diulang (tanpa suara)." }),
        h("label", { class: "f", text: "Link video / GIF / foto (https)" }), bnIn, bnHint,
        h("div", { class: "uact" },
          h("button", { class: "btn", text: "Simpan banner", onclick: function () { call("/api/admin/settings", { banner: bnIn.value.trim() }).then(function (r) { U.toast(r.banner ? "Banner tersimpan." : "Banner dihapus."); bnHint.textContent = r.banner ? "Tipe: " + r.banner.kind + ". Video otomatis diputar dan diulang." : "Belum ada banner."; }, function (e) { U.toast(e.message, "err"); }); } }),
          h("button", { class: "btn outline", text: "Hapus banner", onclick: function () { bnIn.value = ""; call("/api/admin/settings", { banner: "" }).then(function () { U.toast("Banner dihapus."); bnHint.textContent = "Belum ada banner."; }, function (e) { U.toast(e.message, "err"); }); } }))));
      var sub = h("input", { class: "in", value: d.tunnelSubdomain || "", placeholder: "heika-tools" });
      var apiIn = h("input", { class: "in", value: API.BASE, placeholder: "https://api.haeuin.my.id" });
      box.appendChild(h("div", { class: "card" }, h("h2", { text: "Link API" }), h("p", { class: "hint", text: "Saat ini: " + (d.tunnel || "tidak aktif") }),
        h("label", { class: "f", text: "Subdomain LocalTunnel (cadangan)" }), sub, h("button", { class: "btn outline", style: "margin-top:10px", onclick: function () { call("/api/admin/settings", { tunnelSubdomain: sub.value }).then(function () { U.toast("Tersimpan, menyambung ulang..."); }, function (e) { U.toast(e.message, "err"); }); } }, "Simpan & sambung ulang"),
        h("label", { class: "f", text: "Link API untuk browser ini" }), apiIn, h("button", { class: "btn sm", style: "margin-top:8px", onclick: function () { try { localStorage.setItem("heika-api-base", apiIn.value.trim().replace(/\/+$/, "")); } catch (e) {} location.reload(); } }, "Pakai link ini")));
    }, function (e) { err(box, e); });
  }

  boot();
})();
