/* Heika Tools — helper UI: dom, ikon, nametag animasi, avatar, modal, toast, island, skeleton. */
(function () {
  "use strict";
  var SVGNS = "http://www.w3.org/2000/svg";

  function h(tag, attrs) {
    var el = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) return c.forEach(function (x) { add(el, x); });
    el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  function icon(name, size, opt) {
    opt = opt || {};
    var s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size || 22); s.setAttribute("height", size || 22);
    s.setAttribute("fill", opt.fill || "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", opt.stroke || "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = (window.HEIKA_ICONS || {})[name] || "";
    return s;
  }
  function logoImg(size) { return h("img", { src: "/assets/img/logo.png", alt: "Heika Tools", width: size, height: size, style: "display:block" }); }

  /* tema: gelap bawaan, bisa cerah; disimpan per perangkat */
  /* gaya tetap: neo brutalism gelap (satu-satunya tampilan) */
  var STYLES = [["default", "Neo Brutalism"]];
  function getTheme() { return "dark"; }
  function getStyle() { return "default"; }
  function applyTheme() { document.documentElement.setAttribute("data-theme", "dark"); document.documentElement.setAttribute("data-style", "default"); }
  function setTheme() { applyTheme(); }
  function setStyle() { applyTheme(); }
  applyTheme();

  /* format */
  var fmtNum = function (n) { return Number(n || 0).toLocaleString("id-ID"); };
  function fmtBytes(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function fmtUptime(s) { var d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return (d ? d + " hari " : "") + (hh ? hh + " jam " : "") + m + " menit"; }
  function fmtRupiah(n) { return "Rp" + fmtNum(n); }
  function ago(t) {
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 45) return "baru saja";
    if (s < 3600) return Math.round(s / 60) + " menit lalu";
    if (s < 86400) return Math.round(s / 3600) + " jam lalu";
    return Math.round(s / 86400) + " hari lalu";
  }
  function clock(t) { return new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":"); }

  /* nametag
     verified: teks hijau + centang hijau polos
     beta: teks abu tanpa ikon
     premium: teks putih neon + centang putih di lingkaran biru
     owner (Developer): teks diketik, lalu </> muncul berurutan, lalu "Hae"; latar ungu neon bergerak terus
     lovers: ikon hati bergeser ke pojok, garis muncul, lalu teks custom */
  function checkSvg(size, color) { return icon("check", size, { stroke: "3", fill: "none" }); }
  function tag(role, opts) {
    opts = opts || {};
    if (role === "owner") return ownerTag();
    if (role === "lovers") return loversTag(opts.text || "Lovers");
    if (role === "premium") return h("span", { class: "nt nt-premium" }, h("span", { class: "nt-ic" }, checkSvg(11)), h("span", { text: "Premium" }));
    if (role === "verified") return h("span", { class: "nt nt-verified" }, h("span", { class: "nt-ic" }, checkSvg(11)), h("span", { text: "Verified" }));
    if (role === "unverif") return h("span", { class: "nt nt-beta", text: "Beta" });
    return null;
  }
  function ownerTag() {
    var word = "Developer", wrap = h("span", { class: "nt nt-owner" });
    var pill = h("span", { class: "ow-pill" });
    var txt = h("span", { class: "ow-text" });
    word.split("").forEach(function (c, i) {
      var s = h("span", { class: "ow-ch", text: c }); s.style.animationDelay = (i * 0.085) + "s"; txt.appendChild(s);
    });
    pill.appendChild(txt);
    var roleIc = h("span", { class: "ow-role" }, icon("code2", 14, { stroke: "2.6" }));
    var crown = h("span", { class: "ow-crown" }, icon("crown2", 15));
    wrap.appendChild(pill); wrap.appendChild(roleIc); wrap.appendChild(crown);
    var tType = word.length * 85 + 250;
    setTimeout(function () { wrap.classList.add("typed"); }, tType);
    setTimeout(function () { wrap.classList.add("swap"); }, tType + 500);
    return wrap;
  }
  function loversTag(text) {
    return h("span", { class: "nt nt-lovers" },
      h("span", { class: "lv-heart" }, icon("heart", 14, { fill: "currentColor", stroke: "0" })),
      h("span", { class: "lv-sweep" }),
      h("span", { class: "lv-txt", text: text }));
  }

  /* avatar lingkaran */
  function avatar(user, size) {
    var el = h("div", { class: "avatar-c" });
    el.style.width = el.style.height = (size || 38) + "px";
    el.style.fontSize = Math.round((size || 38) * 0.42) + "px";
    if (user && user.av) el.appendChild(h("img", { src: window.HEIKA_CONFIG.API_BASE + "/api/avatar/" + user.id + "?v=" + user.av, alt: "" }));
    else el.textContent = ((user && user.username) || "?").charAt(0).toUpperCase();
    return el;
  }

  /* skeleton */
  function skeleton(lines, h2) {
    var box = h("div", { class: "card" });
    if (h2) box.appendChild(h("div", { class: "sk sk-line", style: "height:20px;width:45%" }));
    for (var i = 0; i < (lines || 3); i++) box.appendChild(h("div", { class: "sk sk-line", style: "width:" + (60 + (i * 13) % 35) + "%" }));
    return box;
  }

  /* status pill kecil di atas: baterai, hari, jam (tampil saat tidak ada island notifikasi) */
  var statusEl = null, statusTimer = null, batteryInfo = null;
  function statusPill() {
    if (statusEl) return statusEl;
    statusEl = h("div", { class: "tb-status", "aria-hidden": "true" });
    var batt = h("span", { class: "bat" });
    var clk = h("span", { text: "" }), day = h("span", { text: "" });
    statusEl.appendChild(batt);
    day.className = "day"; statusEl.appendChild(day);
    statusEl.appendChild(clk);
    function paint() {
      var d = new Date();
      clk.textContent = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":");
      day.textContent = d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
      if (batteryInfo) {
        clear(batt);
        batt.appendChild(icon(batteryInfo.charging ? "bolt" : "battery", 13));
        batt.appendChild(document.createTextNode(Math.round(batteryInfo.level * 100) + "%"));
      }
    }
    paint();
    clearInterval(statusTimer); statusTimer = setInterval(paint, 15000);
    if (navigator.getBattery) navigator.getBattery().then(function (b) {
      batteryInfo = { level: b.level, charging: b.charging }; paint();
      b.addEventListener("levelchange", function () { batteryInfo.level = b.level; paint(); });
      b.addEventListener("chargingchange", function () { batteryInfo.charging = b.charging; paint(); });
    }, function () {});
    return statusEl;
  }
  function setStatusVisible(v) { statusPill(); }

  /* animasi klik global: ripple halus + tekan */
  (function () {
    var SEL = "button, a, .tile, .menu-item, .navbar a, .iconbtn, .seg button, .sw, .chip-btn";
    document.addEventListener("pointerdown", function (e) {
      var el = e.target.closest && e.target.closest(SEL);
      if (!el || el.disabled || el.hasAttribute("data-noripple")) return;
      var r = el.getBoundingClientRect();
      var dot = document.createElement("span");
      dot.className = "ripple";
      var size = Math.max(r.width, r.height) * 2;
      dot.style.width = dot.style.height = size + "px";
      dot.style.left = (e.clientX - r.left - size / 2) + "px";
      dot.style.top = (e.clientY - r.top - size / 2) + "px";
      el.appendChild(dot);
      setTimeout(function () { dot.remove(); }, 650);
    }, { passive: true });
  })();

  /* popup notifikasi: turun dari bawah menu Heika, ada tombol X */
  var dropEl, dropTimer, dropQ = [], dropBusy = false;
  var SHORT = { reply: "Pesan", warning: "Pelanggaran", update: "Announcement", info: "Info", role: "Role", contact: "Balasan CS", invoice: "Premium" };
  function dropNotice(opt) { dropQ.push(opt); if (!dropBusy) dropNext(); }
  function dropNext() {
    var o = dropQ.shift();
    if (!o) { dropBusy = false; return; }
    dropBusy = true;
    if (!dropEl) { dropEl = h("div", { class: "drop-notice" }); document.body.appendChild(dropEl); }
    clear(dropEl);
    var label = SHORT[o.kind] || "Notif";
    var text = (o.title || "").slice(0, 46);
    dropEl.appendChild(h("div", { class: "dn-body" }, h("div", { class: "dn-label", text: label }), h("div", { class: "dn-text", text: text })));
    dropEl.appendChild(h("button", { class: "dn-x", "aria-label": "Tutup", onclick: function (e) { e.stopPropagation(); hide(); } }, icon("x", 13)));
    dropEl.style.cursor = o.onClick ? "pointer" : "default";
    dropEl.onclick = function () { if (o.onClick) { hide(); o.onClick(); } };
    dropEl.classList.remove("show"); void dropEl.offsetWidth; dropEl.classList.add("show");
    clearTimeout(dropTimer); dropTimer = setTimeout(hide, o.duration || 4200);
    function hide() { clearTimeout(dropTimer); dropEl.classList.remove("show"); setTimeout(dropNext, 360); }
  }

  /* toast */
  var toastEl, toastTimer;
  function toast(msg, kind) {
    if (!toastEl) { toastEl = h("div", { class: "toast" }); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.className = "toast show" + (kind === "err" ? " err" : "");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.className = "toast"; }, 2800);
  }

  /* modal */
  function modal(opt) {
    var back = h("div", { class: "modal-back" });
    var box = h("div", { class: "modal" + (opt.sheet ? " sheet" : "") });
    var head = h("div", { class: "modal-head" }, h("h2", { text: opt.title || "" }), h("button", { class: "iconbtn", "aria-label": "Tutup", onclick: close }, icon("x", 18)));
    var body = h("div", { class: "modal-body" }, opt.body);
    box.appendChild(head); box.appendChild(body);
    if (opt.actions && opt.actions.length) {
      var row = h("div", { class: "modal-actions" });
      opt.actions.forEach(function (a) {
        row.appendChild(h("button", { class: "btn sm " + (a.kind || "outline"), text: a.label, onclick: function () { if (a.onClick) { var r = a.onClick(close); if (r === false) return; } if (a.close !== false) close(); } }));
      });
      box.appendChild(row);
    }
    back.appendChild(box);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    document.body.appendChild(back);
    requestAnimationFrame(function () { back.classList.add("show"); });
    function close() { back.classList.remove("show"); setTimeout(function () { back.remove(); if (opt.onClose) opt.onClose(); }, 300); }
    return { close: close, body: body, box: box };
  }
  function confirmBox(title, text, okLabel, onOk, kind) {
    return modal({ title: title, body: h("p", { class: "desc", text: text }), actions: [{ label: "Batal", kind: "ghost" }, { label: okLabel || "Ya", kind: kind || "", onClick: onOk }] });
  }

  /* dynamic island (selalu ada tombol x) */
  var islandEl, islandTimer, islandQueue = [], islandBusy = false;
  function islandShow(opt) { islandQueue.push(opt); if (!islandBusy) islandNext(); }
  function islandNext() {
    var opt = islandQueue.shift();
    if (!opt) { islandBusy = false; setStatusVisible(true); return; }
    islandBusy = true;
    if (!islandEl) { islandEl = h("div", { class: "island", role: "status" }); document.body.appendChild(islandEl); }
    clear(islandEl);
    islandEl.appendChild(h("div", { class: "island-ic" }, icon(opt.icon || "bell", 17)));
    islandEl.appendChild(h("div", { class: "island-tx" }, h("div", { class: "island-t1", text: opt.title || "" }), h("div", { class: "island-t2", text: opt.text || "" })));
    islandEl.appendChild(h("button", { class: "island-x", "aria-label": "Tutup", onclick: function (e) { e.stopPropagation(); hide(); } }, icon("x", 14)));
    islandEl.classList.toggle("ok", !!opt.ok);
    islandEl.style.cursor = opt.onClick ? "pointer" : "default";
    islandEl.onclick = function () { if (opt.onClick) { hide(); opt.onClick(); } };
    islandEl.classList.remove("show"); void islandEl.offsetWidth; islandEl.classList.add("show");
    clearTimeout(islandTimer);
    islandTimer = setTimeout(hide, opt.duration || 4000);
    setStatusVisible(false);
    function hide() { clearTimeout(islandTimer); islandEl.classList.remove("show"); setTimeout(function () { if (!islandQueue.length) { islandBusy = false; setStatusVisible(true); } else islandNext(); }, 420); }
  }

  window.HeikaUI = { h: h, add: add, clear: clear, icon: icon, logoImg: logoImg, getTheme: getTheme, setTheme: setTheme,
    fmtNum: fmtNum, fmtBytes: fmtBytes, fmtUptime: fmtUptime, fmtRupiah: fmtRupiah, ago: ago, clock: clock,
    tag: tag, avatar: avatar, skeleton: skeleton, statusPill: statusPill, dropNotice: dropNotice, STYLES: STYLES, getStyle: getStyle, setStyle: setStyle, toast: toast, modal: modal, confirm: confirmBox, island: islandShow };
})();
