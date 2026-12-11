/* Heika Tools — aplikasi utama (pengunjung). Root "/" langsung ke sini; login ditampilkan di tempat bila belum masuk. */
(function () {
  "use strict";
  var API = window.HeikaAPI, U = window.HeikaUI, TOOLS = window.HEIKA_TOOLS, CFG = window.HEIKA_CONFIG;
  var h = U.h, clear = U.clear, icon = U.icon, fmtNum = U.fmtNum;
  var root = document.getElementById("root");
  var toolById = {}; TOOLS.forEach(function (t) { toolById[t.id] = t; });
  var TOOL_ICON = window.HEIKA_TOOL_ICON || {};
  var LAYOUT_KEY = "heika-tools-layout";
  var me = null, view = null, nav = null, bellBadge = null, cur = "", cleanups = [], unread = 0, lastNotifId = null, syncTimer = null, chat = null, pendingFocus = null, mounted = false, stats = null, cools = {}, skew = 0;
  var toolQuery = "", layout = "rail";
  try { stats = JSON.parse(localStorage.getItem("heika-stats") || "null"); layout = localStorage.getItem(LAYOUT_KEY) || "rail"; } catch (e) {}

  function setStats(s) { stats = Object.assign({}, stats || {}, s); try { localStorage.setItem("heika-stats", JSON.stringify(stats)); } catch (e) {} }
  function loadStats() { return API.get("/api/stats", { timeout: 12000 }).then(function (s) { setStats(s); return s; }); }
  function onLeave(fn) { cleanups.push(fn); }
  function leaveAll() { cleanups.forEach(function (f) { try { f(); } catch (e) {} }); cleanups = []; if (chat) { chat.destroy(); chat = null; } }
  function vid() {
    var v = ""; try { v = localStorage.getItem("heika-vid") || ""; } catch (e) {}
    if (!/^[A-Za-z0-9_-]{12,64}$/.test(v)) { var a = new Uint8Array(18); crypto.getRandomValues(a); v = Array.prototype.map.call(a, function (x) { return x.toString(36).padStart(2, "0"); }).join("").slice(0, 32); try { localStorage.setItem("heika-vid", v); } catch (e) {} }
    return v;
  }
  var visited = false;
  function registerVisit() { if (visited) return; visited = true; API.post("/api/visit", { vid: vid() }, { timeout: 12000 }).then(function (r) { setStats({ visitors: r.visitors }); if (cur === "home") paintHomeNumbers(); }, function () { visited = false; }); }

  /* ── kerangka: skeleton saat memuat ── */
  function skeletonShell() {
    clear(root);
    root.appendChild(topbar(true));
    var w = h("main", { class: "wrap" }, h("div", { class: "sk", style: "height:28px;width:40%;margin:8px 4px 18px" }), U.skeleton(2, true), U.skeleton(4, true));
    root.appendChild(w);
  }
  function topbar(loading) {
    var bar = h("header", { class: "topbar" });
    bar.appendChild(h("div", { class: "brand" }, U.logoImg(30), h("span", { text: "Heika" })));
    if (!loading) bar.appendChild(U.statusPill());
    bar.appendChild(h("div", { class: "spacer" }));
    if (loading) return bar;

    bellBadge = h("span", { class: "dot-badge", hidden: true, text: "0" });
    bar.appendChild(h("button", { class: "iconbtn", "aria-label": "Notifikasi", onclick: openNotifs }, icon("bell", 19), bellBadge));
    return bar;
  }
  function openStyles() {
    var body = h("div", { class: "style-grid" });
    var m = U.modal({ title: "Gaya tampilan", body: body, sheet: true, actions: [{ label: "Tutup", kind: "outline" }] });
    U.STYLES.forEach(function (st) {
      var on = U.getStyle() === st[0];
      body.appendChild(h("button", { class: "style-card" + (on ? " on" : ""), "data-s": st[0], onclick: function () { U.setStyle(st[0]); m.close(); U.toast("Gaya: " + st[1]); } },
        h("span", { class: "sc-prev sp-" + st[0] }, h("i"), h("b")), h("span", { class: "sc-name", text: st[1] })));
    });
  }
  function paintBell() { if (!bellBadge) return; bellBadge.hidden = !unread; bellBadge.textContent = unread > 9 ? "9+" : String(unread); }

  /* ── scroll: topbar & navigasi hilang saat turun, muncul lagi saat naik ── */
  var lastY = 0, toTopBtn = null;
  window.addEventListener("scroll", function () {
    var y = window.scrollY || 0, d = y - lastY;
    if (Math.abs(d) < 6 && y > 6) return;
    var bars = [document.querySelector(".topbar"), document.querySelector(".navbar")];
    var hide = d > 0 && y > 90;
    if (y <= 6) hide = false;
    bars.forEach(function (b) { if (b) b.classList.toggle("bar-hide", hide); });
    lastY = y;
    if (toTopBtn) toTopBtn.classList.toggle("show", cur === "tools" && y > 420);
  }, { passive: true });
  function ensureToTop() {
    if (toTopBtn) return toTopBtn;
    toTopBtn = h("button", { class: "to-top", "aria-label": "Kembali ke atas", onclick: function () { window.scrollTo({ top: 0, behavior: "smooth" }); } }, icon("arrow", 22, { stroke: "3" }));
    toTopBtn.firstChild.style.transform = "rotate(-135deg)";
    document.body.appendChild(toTopBtn);
    return toTopBtn;
  }

  /* ── navigasi bawah ── */
  var NAV = [["home", "Home", "home"], ["tools", "Tools", "tools"], ["chat", "Chat", "chat"], ["profile", "Profil", "user"]];
  function navbar() {
    var n = h("nav", { class: "navbar" });
    NAV.forEach(function (it) { n.appendChild(h("a", { href: "#/" + it[0], "data-k": it[0] }, icon(it[2], 20), it[1])); });
    return n;
  }
  function setNav(k) { if (!nav) return; Array.prototype.forEach.call(nav.children, function (a) { a.classList.toggle("on", a.getAttribute("data-k") === k); }); }

  /* ── masuk: cek sesi, maintenance, banned ── */
  function fullScreen(title, text, extra) {
    leaveAll(); mounted = false; clear(root);
    root.appendChild(h("div", { class: "auth" }, h("div", { class: "auth-card", style: "text-align:center" }, U.logoImg(56), h("h1", { style: "font-size:24px;margin:14px 0 6px", text: title }), h("p", { class: "sub-c", text: text }), extra)));
  }
  function showMaintenance() {
    fullScreen("Server sedang maintenance", "Kami sedang melakukan perbaikan. Halaman ini akan terbuka otomatis saat selesai.");
    var t = setInterval(function () { loadStats().then(function (s) { if (!s.maintenance) { clearInterval(t); boot(); } }, function () {}); }, 8000);
  }
  function showBanned(msg, appealed) {
    var box = h("div", { style: "margin-top:14px" });
    function paint(done) {
      clear(box);
      if (done) return box.appendChild(h("p", { class: "note", text: "Banding sudah dikirim. Tunggu owner membuka akses akunmu, paling lama 6-30 jam." }));
      box.appendChild(h("button", { class: "btn full", onclick: function () { API.post("/api/ban/appeal", {}).then(function () { paint(true); U.toast("Banding terkirim."); }, function (e) { U.toast(e.message, "err"); }); } }, "Ajukan banding"));
    }
    paint(!!appealed);
    fullScreen("Akun diblokir", msg || "Akun kamu diblokir oleh developer.", h("div", null, box, h("button", { class: "btn outline full", style: "margin-top:10px", onclick: function () { API.setToken(""); boot(); } }, "Keluar")));
  }
  window.addEventListener("heika:auth", function () { if (mounted) { API.setToken(""); boot(); } });
  window.addEventListener("heika:banned", function (e) { showBanned(e.detail); });
  window.addEventListener("heika:maintenance", function () { if (mounted) showMaintenance(); });

  function boot() {
    var token = API.getToken();
    skeletonShell();
    if (!token) return enterGuest();
    Promise.all([loadStats().catch(function () { return null; }), API.post("/api/auth/me", {}, { timeout: 12000 }).catch(function (e) { return { err: e }; })]).then(function (r) {
      var st = r[0], who = r[1];
      if (who && who.err) {
        if (who.err.code === "banned") return showBanned(who.err.message, who.err.body && who.err.body.appealed);
        if (who.err.code === "maintenance") return showMaintenance();
        if (who.err.status === 0) return fullScreen("Terjadi error", "Coba lagi sebentar.", h("button", { class: "btn", text: "Coba lagi", onclick: boot }));
        API.setToken(""); return loginScreen();
      }
      if (st && st.maintenance && who.user.role !== "owner") return showMaintenance();
      enter(who.user);
    });
  }
  function enterGuest() {
    ensureToTop();
    me = null; mounted = false; clear(root);
    root.appendChild(topbar(false));
    view = h("main", { class: "wrap", id: "view" });
    root.appendChild(view);
    nav = navbar(); root.appendChild(nav);
    U.statusPill();
    loadStats().catch(function () {}).then(function () {
      if (!location.hash || location.hash === "#") location.hash = "#/home";
      route();
    });
    registerVisit();
  }
  function openLoginPopup(message) {
    var body = h("div");
    var m = U.modal({ title: "Masuk dulu", body: body, actions: [{ label: "Tutup", kind: "outline" }] });
    window.HeikaAuth.render(body, { compact: true, notice: message || "Masuk atau daftar untuk memakai tools dan fitur akun.", onDone: function () { m.close(); boot(); } });
  }
  function lockedView(title, text) {
    view.appendChild(h("h1", { class: "page-title", text: title }));
    view.appendChild(h("div", { class: "card enter" },
      h("p", { class: "desc", style: "margin:0 0 14px", text: text }),
      h("button", { class: "btn full lg", onclick: function () { openLoginPopup(); } }, "Masuk / Daftar")));
  }
  function loginScreen() {
    leaveAll(); mounted = false; clear(root);
    window.HeikaAuth.render(root, { onDone: function () { boot(); } });
  }

  function enter(user) {
    ensureToTop();
    me = user; mounted = true;
    clear(root);
    root.appendChild(topbar(false));
    view = h("main", { class: "wrap", id: "view" });
    root.appendChild(view);
    nav = navbar(); root.appendChild(nav);
    U.statusPill();
    if (!location.hash || location.hash === "#") location.hash = "#/home";
    route(); registerVisit(); sync();
  }
  window.addEventListener("hashchange", function () { if (view && root.contains(view)) route(); });

  /* ── notifikasi & sinkron ── */
  var KIND_ICON = { update: "megaphone", warning: "warning", info: "info", role: "shield", reply: "reply", contact: "mail", invoice: "crown" };
  function openNotifs() {
    var body = h("div", { style: "display:grid;gap:10px" }, U.skeleton(2));
    U.modal({ title: "Notifikasi", body: body, sheet: true });
    API.post("/api/me/notifs", { markRead: true }).then(function (r) {
      unread = 0; paintBell(); clear(body);
      if (!r.notifs.length) return body.appendChild(h("div", { class: "empty", text: "Belum ada notifikasi." }));
      r.notifs.forEach(function (n, i) {
        body.appendChild(h("div", { class: "card", style: "margin:0;animation-delay:" + (i * 0.05) + "s" }, h("div", { class: "row", style: "justify-content:flex-start;gap:12px" }, h("div", { class: "ibox sm" }, icon(KIND_ICON[n.kind] || "bell", 16)), h("div", null, h("b", { text: n.title }), n.body ? h("p", { class: "hint", style: "margin:4px 0 0", text: n.body }) : null, h("small", { class: "hint", text: U.ago(n.createdAt) })))));
      });
    }, function (e) { clear(body); body.appendChild(h("div", { class: "err", text: e.message })); });
  }
  function onNotif(n) {
    if (n.kind === "reply") { if (cur === "chat") return; U.dropNotice({ kind: "reply", title: "@" + (n.title || "").replace(/^@/, "") + " berpesan", onClick: function () { pendingFocus = n.data && n.data.msgId; location.hash = "#/chat"; } }); }
    else U.dropNotice({ kind: n.kind, title: n.title || "", onClick: openNotifs });
  }
  function sync() {
    if (!mounted) return;
    API.post("/api/me/sync", { notifAfter: lastNotifId }, { timeout: 10000 }).then(function (r) {
      if (!mounted) return;
      if (r.now) skew = r.now - Date.now();
      me = Object.assign(me, r.user); unread = r.unread; paintBell(); applyCooldowns(r.cooldowns);
      if (lastNotifId === null) lastNotifId = r.lastNotifId;
      else if (r.notifs.length) { r.notifs.forEach(onNotif); lastNotifId = r.notifs[r.notifs.length - 1].id; }
    }, function () {}).then(function () { if (mounted) syncTimer = setTimeout(sync, document.hidden ? 20000 : 6000); });
  }

  /* ── jeda pemakaian tools WhatsApp ── */
  var cool = {
    left: function (id) { var c = cools[id]; return c && !c.finished ? Math.max(0, c.until - Date.now()) : 0; },
    set: function (id, serverUntil) { cools[id] = { until: serverUntil - skew, finished: false }; }
  };
  function applyCooldowns(map) { Object.keys(map || {}).forEach(function (id) { var until = map[id] - skew; if (until > Date.now()) cools[id] = { until: until, finished: false }; }); }

  /* ── router ── */
  function route() {
    leaveAll();
    var parts = (location.hash.replace(/^#\/?/, "") || "home").split("/");
    var key = parts[0];
    if (!me && (key === "chat" || key === "profile")) {
      cur = "home"; setNav("home");
      renderHome();
      openLoginPopup(key === "chat" ? "Masuk dulu untuk membuka Chat Global." : "Masuk dulu untuk membuka Profil.");
      return;
    }
    if (key === "tool" && toolById[parts[1]]) { cur = "tool"; setNav("tools"); renderTool(toolById[parts[1]]); }
    else if (key === "tools") { cur = "tools"; setNav("tools"); renderTools(); }
    else if (key === "chat") { cur = "chat"; setNav("chat"); renderChat(); }
    else if (key === "profile") { cur = "profile"; setNav("profile"); renderProfile(parts[1]); }
    else { cur = "home"; setNav("home"); renderHome(); }
    window.scrollTo(0, 0);
    if (view) { view.classList.remove("page-in"); void view.offsetWidth; view.classList.add("page-in"); }
  }

  /* ── HOME: angka, grafik, info perangkat ── */
  var homeNums = {};
  // banner dari developer: video (autoplay, muted, loop), gif, atau foto
  function bannerEl(b) {
    if (!b || !b.url) return null;
    var el;
    if (b.kind === "video") el = h("video", { src: b.url, autoplay: true, muted: true, loop: true, playsinline: true, preload: "auto" });
    else el = h("img", { src: b.url, alt: "", loading: "eager" });
    return h("div", { class: "banner enter" }, el);
  }
  function renderHome() {
    clear(view);
    view.appendChild(h("h1", { class: "page-title", text: me ? "Halo, " + me.username : "Selamat datang" }));
    var bn = bannerEl(stats && stats.banner);
    if (bn) view.appendChild(bn);
    var v = h("div", { class: "stat-big", text: stats ? fmtNum(stats.visitors || 0) : "0" });
    var t = h("div", { class: "stat-big", text: stats ? fmtNum(stats.totalUsage || 0) : "0" });
    homeNums = { v: v, t: t };
    view.appendChild(h("div", { class: "stat-grid" },
      h("div", { class: "card enter" }, v, h("div", { class: "stat-lbl", text: "Pengunjung" })),
      h("div", { class: "card enter enter-d1" }, t, h("div", { class: "stat-lbl", text: "Tools dipakai" }))));
    var chartBox = h("div", { class: "card enter enter-d2" }, h("h2", { text: "Tools paling sering dipakai" }), h("p", { class: "sub", text: "Dihitung dari penggunaan semua pengunjung." }));
    view.appendChild(chartBox);
    if (!stats) chartBox.appendChild(U.skeleton(3));
    else paintChart(chartBox);
    var dev = h("div", { class: "card enter enter-d3" }, h("h2", { text: "Perangkatmu" }));
    view.appendChild(dev); buildDevice(dev);
    var refresh = function () { loadStats().then(function () { if (cur === "home") { paintHomeNumbers(); paintChartAgain(chartBox); } }, function () {}); };
    var tm = setInterval(refresh, 30000); onLeave(function () { clearInterval(tm); });
    refresh();
  }
  function paintHomeNumbers() { if (!homeNums.v || !stats) return; homeNums.v.textContent = fmtNum(stats.visitors || 0); homeNums.t.textContent = fmtNum(stats.totalUsage || 0); }
  function paintChartAgain(box) { if (!box.isConnected) return; clear(box); box.appendChild(h("h2", { text: "Tools paling sering dipakai" })); box.appendChild(h("p", { class: "sub", text: "Dihitung dari penggunaan semua pengunjung." })); paintChart(box); }
  function paintChart(box) {
    var rows = (stats.usage || []).filter(function (u) { return toolById[u.id]; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
    if (!rows.some(function (r) { return r.count > 0; })) return box.appendChild(h("div", { class: "empty", text: "Belum ada data." }));
    var max = Math.max.apply(null, rows.map(function (r) { return r.count; }).concat([1]));
    var bars = h("div", { class: "bars" });
    rows.forEach(function (r, i) {
      var fill = h("i");
      bars.appendChild(h("div", { class: "bar-row enter", style: "animation-delay:" + (i * 0.06) + "s" }, h("div", { class: "meta" }, h("span", { text: toolById[r.id].name }), h("span", { text: fmtNum(r.count) + "x" })), h("div", { class: "bar" }, fill)));
      requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.width = Math.max(r.count ? 4 : 0, Math.round((r.count / max) * 100)) + "%"; }); });
    });
    box.appendChild(bars);
  }
  function buildDevice(box) {
    var ua = navigator.userAgent, os = /Android ([\d.]+)/.exec(ua) ? "Android " + /Android ([\d.]+)/.exec(ua)[1] : /iPhone OS ([\d_]+)/.exec(ua) ? "iOS " + /iPhone OS ([\d_]+)/.exec(ua)[1].replace(/_/g, ".") : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "-";
    var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    var clockEl = h("div", { class: "clock", text: "--:--:--" }), dayEl = h("div", { class: "hint", text: "" });
    function tick() { var d = new Date(); clockEl.textContent = d.toLocaleTimeString("id-ID", { hour12: false }).replace(/\./g, ":"); dayEl.textContent = d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }
    tick(); var tk = setInterval(tick, 1000); onLeave(function () { clearInterval(tk); });
    var batt = h("span", { text: "..." }), net = h("span", { text: navigator.onLine ? "Online" : "Offline" });
    box.appendChild(h("div", { class: "stat" },
      h("div", { class: "r" }, h("span", { text: "Sistem" }), h("span", { text: os })),
      h("div", { class: "r" }, h("span", { text: "Zona waktu" }), h("span", { text: tz || "-" })),
      h("div", { class: "r" }, h("span", { text: "Layar" }), h("span", { text: screen.width + " × " + screen.height })),
      h("div", { class: "r" }, h("span", { text: "Jaringan" }), net),
      h("div", { class: "r" }, h("span", { text: "Baterai" }), batt)));
    box.insertBefore(h("div", { style: "margin:6px 0 12px" }, clockEl, dayEl), box.firstChild.nextSibling);
    if (navigator.getBattery) navigator.getBattery().then(function (b) { batt.textContent = Math.round(b.level * 100) + "% · " + (b.charging ? "mengisi" : "tidak mengisi"); }, function () { batt.textContent = "-"; });
    else batt.textContent = "-";
    var c = navigator.connection; if (c && c.effectiveType) net.textContent = c.effectiveType.toUpperCase() + (navigator.onLine ? " · online" : " · offline");
  }

  /* ── TOOLS: pencarian + rail horizontal / grid ── */
  var toolCat = "Semua";
  function renderTools() {
    clear(view);
    view.appendChild(h("h1", { class: "page-title", text: "Tools" }));
    var cats = ["Semua"].concat(window.HEIKA_GROUPS);
    var row = h("div", { class: "cat-row" }, cats.map(function (c) {
      return h("button", { class: "cat-chip" + (c === toolCat ? " on" : ""), onclick: function () { toolCat = c; renderTools(); } }, c);
    }));
    view.appendChild(row);
    view.appendChild(h("div", { class: "cat-hint" }, "Geser kategori ke kanan", h("span", { class: "arrow", text: "›" })));
    var search = h("input", { class: "in", placeholder: "Cari tools...", value: toolQuery, autocomplete: "off" });
    search.addEventListener("input", function () { toolQuery = search.value.trim().toLowerCase(); paintRail(); });
    view.appendChild(h("div", { class: "tools-bar enter" }, h("div", { class: "search" }, icon("search", 17), search)));
    var holder = h("div", { class: "enter enter-d1 grid-mode" }); view.appendChild(holder);
    function paintRail() {
      clear(holder);
      var off = (stats && stats.tools) || {}, names = (stats && stats.toolNames) || {};
      var list = TOOLS.filter(function (t) {
        if (toolCat !== "Semua" && t.group !== toolCat) return false;
        return !toolQuery || (names[t.id] || t.name).toLowerCase().indexOf(toolQuery) >= 0;
      });
      list.sort(function (a, b) { return (off[a.id] === false ? 1 : 0) - (off[b.id] === false ? 1 : 0); });
      if (!list.length) return holder.appendChild(h("div", { class: "empty", text: "Tidak ada tools yang cocok." }));
      var grid = h("div", { class: "rail" });
      list.forEach(function (t, i) {
        var isOff = off[t.id] === false, prem = !!t.premium;
        var mark = isOff ? h("span", { class: "tmark", text: "Mati" }) : prem ? h("span", { class: "tmark lock", text: "Premium" }) : null;
        grid.appendChild(h("button", { class: "tile" + (isOff ? " off" : ""), style: "animation-delay:" + (i * 0.03) + "s", onclick: function () {
          if (!me) return openLoginPopup("Masuk dulu untuk memakai " + (names[t.id] || t.name) + ".");
          if (prem && !canPremium()) return U.toast("Tools ini khusus akun Premium.", "err");
          location.hash = "#/tool/" + t.id;
        } }, mark, h("div", { class: "tico" }, icon(TOOL_ICON[t.id] || "tools", 19)), h("div", { class: "tname", text: names[t.id] || t.name })));
      });
      holder.appendChild(grid);
    }
    paintRail();
  }
  function canPremium() { return !!me && (me.role === "premium" || me.role === "owner" || me.role === "lovers"); }

  function renderTool(tool) {
    if (tool.premium && !canPremium()) { U.toast("Tools ini khusus akun Premium.", "err"); location.hash = "#/tools"; return; }
    clear(view);
    var names = (stats && stats.toolNames) || {};
    var ico = h("div", { class: "tico" }, icon(TOOL_ICON[tool.id] || "tools", 24));
    view.appendChild(h("a", { class: "back", href: "#/tools" }, icon("back", 17), "Tools"));
    view.appendChild(h("div", { class: "tool-head enter" }, ico, h("h2", { text: names[tool.id] || tool.name })));
    view.appendChild(h("p", { class: "sub", style: "margin:0 0 12px;color:var(--muted)", text: tool.desc }));
    view.appendChild(h("div", { class: "tags", style: "margin-bottom:14px" }, tool.tags.map(function (x) { return h("span", { class: "tag" + (/WhatsApp|Ke WhatsApp/.test(x) ? " wa" : "") + (x === "Premium" ? " prem" : ""), text: x }); })));
    var box = h("div", { class: "enter enter-d1" }); view.appendChild(box);
    window.HeikaToolUI.render(tool, box, { stats: stats, onLeave: onLeave, cool: cool, fromApp: true });
  }

  /* ── CHAT ── */
  function renderChat() {
    clear(view);
    chat = window.HeikaChat.mount(view, { onBack: null });
    if (pendingFocus) { var id = pendingFocus; pendingFocus = null; chat.ready.then(function () { if (!chat.focusMessage(id)) U.toast("Chat tidak ditemukan atau sudah di-refresh.", "err"); }); }
  }

  /* ── PROFIL ── */
  function renderProfile(sub) {
    clear(view);
    if (sub === "settings") return pageSettings();
    view.appendChild(h("h1", { class: "page-title", text: "Profil" }));
    var card = h("div", { class: "card profile-head enter" }, U.avatar(me, 84), h("div", { class: "pname", text: me.username }), tagFor(me), h("div", { class: "pmail", text: me.email }));
    if (me.role === "premium" && me.premiumDaysLeft != null) card.appendChild(h("div", { class: "hint", text: "Premium: sisa " + me.premiumDaysLeft + " hari" }));
    view.appendChild(card);
    var items = [{ icon: "settings", label: "Pengaturan", href: "#/profile/settings" }, { icon: "mail", label: "Kontak developer", onClick: contactModal }];
    if (me.kind === "beta") items = [{ icon: "mail", label: "Kontak developer", onClick: contactModal }];
    var menu = h("div", { class: "menu enter enter-d1" });
    items.forEach(function (it) {
      if (it.href) menu.appendChild(h("a", { class: "menu-item", href: it.href }, icon(it.icon, 19), it.label, h("span", { class: "go" }, icon("arrow", 16))));
      else menu.appendChild(h("button", { class: "menu-item", onclick: it.onClick }, icon(it.icon, 19), it.label, h("span", { class: "go" }, icon("arrow", 16))));
    });
    view.appendChild(menu);
    view.appendChild(h("button", { class: "btn outline full enter enter-d2", onclick: function () { API.post("/api/auth/logout", {}).then(function () {}, function () {}).then(function () { API.setToken(""); boot(); }); } }, icon("logout", 18), "Keluar"));
  }
  function tagFor(u) { return U.tag(u.role, { text: u.loversText || "Lovers" }) || h("span", { class: "hint", text: "" }); }
  function contactModal() {
    var ta = h("textarea", { class: "in", rows: "5", placeholder: "Tulis laporan atau request untuk developer (maks 250 kata)" });
    var err = h("div", { class: "err", hidden: true });
    U.modal({ title: "Kontak developer", body: h("div", null, ta, err), actions: [{ label: "Batal", kind: "ghost" }, { label: "Kirim", kind: "", close: false, onClick: function (close) {
      var words = (ta.value.trim().match(/\S+/g) || []).length;
      if (!words) return err.hidden = false, err.textContent = "Tulis pesan dulu.";
      if (words > 250) return err.hidden = false, err.textContent = "Maksimal 250 kata.";
      API.post("/api/me/contact", { text: ta.value }).then(function () { close(); U.toast("Pesan terkirim ke developer."); }, function (e) { err.hidden = false; err.textContent = e.message; });
      return false;
    } }] });
  }
  function pageSettings() {
    view.appendChild(h("a", { class: "back", href: "#/profile" }, icon("back", 17), "Profil"));
    view.appendChild(h("h1", { class: "page-title", text: "Pengaturan" }));
    if (me.kind === "beta") return view.appendChild(h("div", { class: "card" }, h("p", { class: "sub", text: "Akun beta tidak bisa mengganti username dan foto profil." })));
    var newAvatar, preview = h("div", { style: "display:flex;justify-content:center;margin:6px 0 12px" });
    function paintAvatar() { clear(preview); if (newAvatar) preview.appendChild(h("img", { src: newAvatar, class: "avatar-lg", style: "border-radius:50%" })); else preview.appendChild(U.avatar(me, 84)); }
    var name = h("input", { class: "in", value: me.username, maxlength: "20", autocapitalize: "none" });
    var file = h("input", { type: "file", accept: "image/*", style: "display:none" });
    file.addEventListener("change", function () { if (!file.files[0]) return; fileToAvatar(file.files[0]).then(function (d) { newAvatar = d; paintAvatar(); }, function (e) { U.toast(e.message, "err"); }); });
    var loversIn = h("input", { class: "in", value: me.loversText || "", maxlength: "16", placeholder: "Teks nametag Lovers" });
    var err = h("div", { class: "err", hidden: true });
    var save = h("button", { class: "btn full lg", text: "Simpan perubahan" });
    save.addEventListener("click", function () {
      err.hidden = true; save.disabled = true;
      var body = { username: name.value }; if (newAvatar !== undefined) body.avatar = newAvatar;
      if (me.role === "lovers") body.loversText = loversIn.value;
      API.post("/api/me/profile", body, { timeout: 30000 }).then(function (r) { me = Object.assign(me, r.user); newAvatar = undefined; U.toast("Perubahan disimpan."); paintAvatar(); }, function (e) { err.textContent = e.message; err.hidden = false; }).then(function () { save.disabled = false; });
    });
    paintAvatar();
    view.appendChild(h("div", { class: "card enter" }, preview,
      h("div", { style: "display:flex;gap:8px;justify-content:center" }, h("button", { class: "btn sm outline", onclick: function () { file.click(); } }, "Ganti foto"), h("button", { class: "btn sm ghost", onclick: function () { newAvatar = ""; paintAvatar(); } }, "Hapus foto"), file),
      h("label", { class: "f", text: "Username" }), name,
      me.role === "lovers" ? h("div", null, h("label", { class: "f", text: "Teks nametag Lovers" }), loversIn) : null,
      h("div", { style: "margin-top:16px" }, save), err));
  }
  function fileToAvatar(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var s = Math.min(img.width, img.height), c = document.createElement("canvas"); c.width = c.height = 192; c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 192, 192); URL.revokeObjectURL(url); resolve(c.toDataURL("image/jpeg", 0.85)); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("File bukan gambar yang valid.")); };
      img.src = url;
    });
  }

  boot();
})();
