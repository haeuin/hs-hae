/* Heika Tools — chat global (dipakai halaman Heika Tools dan panel developer). */
(function () {
  "use strict";
  var U = window.HeikaUI, API = window.HeikaAPI, h = U.h, icon = U.icon;
  var EMOJIS = ["👍", "😂", "😓", "😳", "🤤", "😡"];

  function openProfile(uid) {
    if (!uid) return;
    var body = h("div", { class: "pv" }, U.skeleton(3));
    U.modal({ title: "Profil", body: body });
    API.post("/api/user/preview", { id: uid }).then(function (r) {
      var u = r.user; U.clear(body);
      body.appendChild(h("div", { class: "pv-head" }, U.avatar({ id: u.id, username: u.username, av: u.av }, 84),
        h("div", { class: "pv-name", text: "@" + u.username }), U.tag(u.role, { text: u.loversText || "Lovers" })));
      var rows = [];
      if (u.pid) rows.push(["ID", "#" + u.pid]);
      rows.push(["Bergabung", new Date(u.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })]);
      body.appendChild(h("div", { class: "kv", style: "margin-top:14px" }, rows.map(function (x) { return h("div", null, h("span", { text: x[0] }), h("span", { text: x[1] })); })));
      if (u.usage && u.usage.length) body.appendChild(h("div", { style: "margin-top:14px" }, h("div", { class: "eyebrow", text: "Sering dipakai" }), u.usage.slice(0, 4).map(function (t) { return h("div", { class: "kv-line", text: t.id + " · " + t.count + "x" }); })));
    }, function (e) { U.clear(body); body.appendChild(h("div", { class: "err", text: e.message })); });
  }
  function mount(root, opt) {
    opt = opt || {};
    var after = 0, epoch = null, me = 0, skew = 0, msgs = {}, replyTo = null, dead = false, timer = null, firstDone;
    var ready = new Promise(function (res) { firstDone = res; });

    var head = h("div", { class: "chat-head" },
      opt.onBack ? h("button", { class: "iconbtn", "aria-label": "Kembali", onclick: opt.onBack }, icon("back", 20)) : null,
      h("div", { class: "chat-title" }, h("b", { text: "Chat Global" })));
    var empty = h("div", { class: "chat-empty" }, icon("chat", 30), h("p", { text: "Belum ada chat. Mulai percakapan!" }));
    var inner = h("div", { class: "chat-inner" });
    var list = h("div", { class: "chat-list" }, empty, inner);
    var rText = h("span", { style: "display:grid" });
    var rBar = h("div", { class: "reply-bar", hidden: true }, icon("reply", 15), h("div", { class: "rbody" }, rText), h("button", { class: "iconbtn", "aria-label": "Batal", onclick: function () { setReply(null); } }, icon("x", 15)));
    var input = h("input", { class: "chat-in", type: "text", maxlength: "300", placeholder: "Tulis pesan...", autocomplete: "off", enterkeyhint: "send" });
    var sendBtn = h("button", { class: "chat-send", "aria-label": "Kirim", onclick: send }, icon("send", 18));
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); send(); } });
    var screen = h("div", { class: "chat-screen" + (opt.admin ? " admin" : "") }, head, list, rBar, h("div", { class: "chat-compose" }, input, sendBtn));
    var down = h("button", { class: "chat-down", "aria-label": "Ke pesan terbaru", onclick: function () { list.scrollTo({ top: list.scrollHeight, behavior: "smooth" }); } }, icon("arrow", 20, { stroke: "3" }));
    down.firstChild.style.transform = "rotate(90deg)";
    screen.appendChild(down);
    list.addEventListener("scroll", function () { down.classList.toggle("show", list.scrollHeight - list.scrollTop - list.clientHeight > 160); }, { passive: true });
    root.appendChild(screen);

    function nearBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 90; }
    function toBottom() { list.scrollTop = list.scrollHeight; }
    function setReply(m) {
      replyTo = m; rBar.hidden = !m;
      if (m) { U.clear(rText); rText.appendChild(h("b", { text: "Membalas @" + m.username })); rText.appendChild(h("span", { text: m.text })); input.focus(); }
    }

    function actions(m) {
      var mod;
      var body = h("div", null,
        h("div", { class: "react-bar" }, EMOJIS.map(function (e) { return h("button", { onclick: function () {
          API.post("/api/chat/react", { messageId: m.id, emoji: e }).then(function (r) { paintReacts(m.id, r.reactions); mod.close(); }, function (err) { U.toast(err.message, "err"); });
        } }, e); })),
        m.uid !== me ? h("div", { class: "act-btns", style: "margin-top:12px" },
          h("button", { class: "btn outline", onclick: function () {
            mod.close();
            U.confirm("Laporkan chat ini?", "Chat ini akan dikirim ke developer beserta isi chat di sekitarnya.", "Laporkan", function () {
              API.post("/api/chat/report", { messageId: m.id }).then(function () { U.toast("Laporan terkirim ke developer."); }, function (e) { U.toast(e.message, "err"); });
            }, "danger");
          } }, icon("flag", 16), " Report"),
          h("button", { class: "btn", onclick: function () { mod.close(); setReply(m); } }, icon("reply", 16), " Reply")) : null);
      mod = U.modal({ title: "@" + m.username, body: body, sheet: true });
    }
    function hold(node, m) {
      var t = null, sx = 0, sy = 0, fired = false;
      var stop = function () { if (t) { clearTimeout(t); t = null; } };
      node.addEventListener("pointerdown", function (e) {
        if (e.button > 0) return;
        fired = false; sx = e.clientX; sy = e.clientY;
        t = setTimeout(function () { t = null; fired = true; try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) {} actions(m); }, 420);
      });
      node.addEventListener("pointermove", function (e) { if (t && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) stop(); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { node.addEventListener(ev, stop); });
      node.addEventListener("contextmenu", function (e) { e.preventDefault(); if (!fired) actions(m); });
    }
    function reactRow(reactions) {
      var row = h("div", { class: "reacts" });
      Object.keys(reactions || {}).forEach(function (e) { row.appendChild(h("span", { class: "react-chip", text: e + " " + reactions[e] })); });
      return row;
    }
    function paintReacts(id, reactions) {
      var el = msgs[id]; if (!el) return;
      var old = el.querySelector(".reacts"); if (old) old.remove();
      if (reactions && Object.keys(reactions).length) el.querySelector(".col").appendChild(reactRow(reactions));
    }

    function build(m) {
      var mine = m.uid === me;
      var meta = h("div", { class: "meta" }, h("button", { class: "uname-btn", text: "@" + m.username, onclick: function () { openProfile(m.uid); } }), U.tag(m.role, { text: m.loversText || "Lovers" }));
      var quote = m.reply ? h("div", { class: "quote" }, h("b", { text: "@" + m.reply.username }), h("div", { text: m.reply.text })) : null;
      var bub = h("div", { class: "bub" }, h("div", { class: "tx", text: m.text }), h("div", { class: "tm", text: U.clock(m.t) }));
      hold(bub, m);
      var col = h("div", { class: "col" }, meta, quote, bub, m.reactions ? reactRow(m.reactions) : null);
      var el = h("div", { class: "msg" + (mine ? " mine" : ""), "data-id": m.id },
        h("button", { class: "av", "aria-label": "Lihat profil", onclick: function () { openProfile(m.uid); } }, U.avatar({ id: m.uid, username: m.username, role: m.role, av: m.av }, 28)), col);
      return el;
    }
    function refreshEmpty() { empty.style.display = Object.keys(msgs).length ? "none" : ""; }
    function addMessages(arr) {
      var stick = nearBottom(), mineNew = false;
      arr.forEach(function (m) {
        if (msgs[m.id]) return;
        var el = build(m); el.__m = m; msgs[m.id] = el; inner.appendChild(el);
        if (m.uid === me) mineNew = true;
      });
      refreshEmpty();
      if (stick || mineNew) toBottom();
    }
    function resetUi() { Object.keys(msgs).forEach(function (k) { msgs[k].remove(); }); msgs = {}; setReply(null); refreshEmpty(); }

    function send() {
      var text = input.value.trim();
      if (!text || sendBtn.disabled) return;
      sendBtn.disabled = true;
      API.post("/api/chat/send", { text: text, replyTo: replyTo ? replyTo.id : undefined }).then(function (r) {
        input.value = ""; setReply(null); addMessages([r.message]); toBottom();
      }, function (e) { U.toast(e.message, "err"); }).then(function () { sendBtn.disabled = false; input.focus(); });
    }
    function poll() {
      if (dead) return;
      API.post("/api/chat/list", { after: after }, { timeout: 10000 }).then(function (r) {
        if (dead) return;
        me = r.me; skew = r.now ? r.now - Date.now() : 0;
        if (epoch !== null && r.epoch !== epoch) resetUi();
        epoch = r.epoch;
        if (r.messages.length) { addMessages(r.messages); after = Math.max(after, r.messages[r.messages.length - 1].id); }
        if (firstDone) { firstDone(); firstDone = null; }
        timer = setTimeout(poll, document.hidden ? 6000 : 2000);
      }, function () { timer = setTimeout(poll, 4000); });
    }
    poll();
    return {
      ready: ready,
      destroy: function () { dead = true; clearTimeout(timer); },
      focusMessage: function (id) {
        var el = msgs[id]; if (!el) return false;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        if (el.__m && el.__m.uid !== me) setReply(el.__m);
        return true;
      }
    };
  }
  window.HeikaChat = { mount: mount };
})();
