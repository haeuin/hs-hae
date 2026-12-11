/* Heika Tools — semua halaman tools. HeikaToolUI.render(tool, view, ctx) */
(function () {
  "use strict";
  var API = window.HeikaAPI, U = window.HeikaUI, CFG = window.HEIKA_CONFIG;
  var h = U.h, add = U.add, clear = U.clear, icon = U.icon, fmtBytes = U.fmtBytes;
  var MB = 1048576;
  var TOOL_ICON = window.HEIKA_TOOL_ICON || {};

  function field(label, input) { return [h("label", { class: "f", text: label }), input]; }
  function filePicker(opt) {
    var input = h("input", { type: "file", accept: opt.accept });
    var nameEl = h("div", { class: "fn", text: opt.label }), sizeEl = h("div", { class: "fs", text: "" });
    var box = h("label", { class: "file" }, h("span", { class: "fi" }, icon(opt.icon || "file", 22)), h("div", null, nameEl, sizeEl), input);
    var api = { el: box, file: null };
    input.addEventListener("change", function () {
      api.file = input.files && input.files[0] || null;
      box.classList.toggle("has", !!api.file);
      nameEl.textContent = api.file ? api.file.name : opt.label;
      sizeEl.textContent = api.file ? fmtBytes(api.file.size) : "";
      if (opt.onChange) opt.onChange(api.file);
    });
    return api;
  }
  function segmented(options, onChange) {
    var value = options[0][0], wrap = h("div", { class: "seg" });
    options.forEach(function (o) {
      var b = h("button", { type: "button", class: o[0] === value ? "on" : "", text: o[1], onclick: function () {
        value = o[0]; Array.prototype.forEach.call(wrap.children, function (c) { c.classList.remove("on"); }); b.classList.add("on"); onChange(value);
      } });
      wrap.appendChild(b);
    });
    return { el: wrap, get: function () { return value; } };
  }
  function progressUi() {
    var msg = h("span", { text: "" }), pct = h("span", { text: "" }), fill = h("i"), spin = h("div", { class: "spin" });
    var el = h("div", { class: "prog", hidden: true }, h("div", { class: "pm" }, h("div", { class: "l" }, spin, msg), pct), h("div", { class: "bar" }, fill));
    return { el: el, set: function (p, m) {
      if (el.hidden) setTimeout(function () { try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {} }, 50);
      el.hidden = false; spin.style.display = p >= 100 ? "none" : "";
      fill.style.width = Math.max(2, Math.min(100, p)) + "%"; pct.textContent = Math.round(p) + "%"; if (m) msg.textContent = m;
    }, hide: function () { el.hidden = true; } };
  }
  function resultBox() { return h("div", { class: "res", hidden: true }); }
  function copyText(text) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { U.toast("Tersalin"); }, function () { U.toast("Gagal menyalin", "err"); });
    else { var t = h("textarea", { style: "position:fixed;opacity:0" }); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); U.toast("Tersalin"); } catch (e) {} t.remove(); }
  }
  function readDuration(file) {
    return new Promise(function (resolve) {
      var v = document.createElement("video"), u = URL.createObjectURL(file), done = false;
      var fin = function (d) { if (done) return; done = true; URL.revokeObjectURL(u); resolve(d); };
      v.preload = "metadata"; v.muted = true; v.onloadedmetadata = function () { fin(isFinite(v.duration) ? v.duration : 0); }; v.onerror = function () { fin(0); };
      setTimeout(function () { fin(0); }, 4000); v.src = u;
    });
  }
  function waInput() {
    return h("input", { class: "in", type: "tel", inputmode: "numeric", placeholder: "628123456789", autocomplete: "off" });
  }
  function kvBox(obj) {
    var kv = h("div", { class: "kv" });
    Object.keys(obj || {}).forEach(function (k) { kv.appendChild(h("div", null, h("span", { text: k }), h("span", { text: String(obj[k]) }))); });
    return kv;
  }

  function actionButton(label, run, ui, ctx, opt) {
    opt = opt || {};
    var labelOf = typeof label === "function" ? label : function () { return label; };
    var btn = h("button", { class: "btn full lg", text: labelOf() });
    var errBox = h("div", { class: "err", hidden: true });
    var timer = null, busy = false;
    var coolOn = function () { return opt.cool ? (typeof opt.cool === "function" ? opt.cool() : true) : false; };
    var left = function () { return coolOn() ? ctx.cool.left(opt.toolId) : 0; };
    function paint() { if (busy) return; var l = left(); btn.disabled = l > 0; btn.textContent = l > 0 ? "Tunggu " + Math.ceil(l / 1000) + " detik" : labelOf(); }
    paint(); timer = setInterval(paint, 500); ctx.onLeave(function () { clearInterval(timer); });
    function coolPopup() {
      var l = Math.max(1, Math.ceil(left() / 1000));
      U.modal({ title: "Mohon tunggu", body: h("p", { style: "margin:0;color:var(--muted)", text: "Fitur ini bisa dipakai lagi dalam sekitar " + l + " detik." }) });
    }
    btn.addEventListener("click", function () {
      if (left() > 0) return coolPopup();
      errBox.hidden = true; ui.result.hidden = true;
      busy = true; btn.disabled = true; btn.textContent = "Memproses...";
      Promise.resolve().then(run).then(function (r) { if (r && r.cooldownUntil && opt.cool) ctx.cool.set(opt.toolId, r.cooldownUntil); }, function (e) {
        ui.progress.hide();
        if (e && e.code === "cooldown" && e.body && e.body.until) { ctx.cool.set(opt.toolId, e.body.until); coolPopup(); return; }
        errBox.textContent = e && e.message ? e.message : "Terjadi error."; errBox.hidden = false;
      }).then(function () { busy = false; paint(); });
    });
    return { btn: btn, err: errBox };
  }
  function uploadJob(path, form, ui) {
    ui.progress.set(1, "Mengunggah...");
    return API.upload(path, form, function (p) { ui.progress.set(p * 0.3, "Mengunggah " + p + "%"); }).then(function (job) {
      ui.progress.set(32, "Menunggu giliran..."); return API.waitJob(job, function (j) { ui.progress.set(32 + (j.progress || 0) * 0.68, j.message || "Memproses..."); });
    });
  }
  function postJob(path, body, ui) {
    ui.progress.set(5, "Mengirim permintaan...");
    return API.post(path, body, { timeout: 30000 }).then(function (job) { return API.waitJob(job, function (j) { ui.progress.set(Math.max(10, j.progress || 0), j.message || "Memproses..."); }); });
  }
  function waDone(box, r, extra) {
    clear(box); box.hidden = false;
    box.appendChild(h("div", { class: "err ok", text: (r.message || "Berhasil dikirim.") + " Tujuan: " + (r.target || "") }));
    if (extra) box.appendChild(h("div", { class: "note", text: extra }));
    box.appendChild(h("a", { class: "btn full", href: r.waLink || ("https://wa.me/" + CFG.BOT_NUMBER), target: "_blank", rel: "noopener", text: "Cek hasilnya" }));
  }
  function showImage(box, r, opt) {
    opt = opt || {};
    return API.blob(r.url).then(function (blob) {
      var u = URL.createObjectURL(blob);
      clear(box); box.hidden = false;
      if (opt.title) box.appendChild(h("div", { class: "err ok", text: opt.title }));
      box.appendChild(h("img", { class: "preview", src: u, alt: "Hasil" }));
      box.appendChild(h("button", { class: "btn full", onclick: function () { API.saveBlob(blob, r.name || "heika.png"); } }, icon("download", 18), " Unduh hasil"));
      return blob;
    });
  }
  function imagePicker(label) {
    var prev = h("img", { class: "preview", hidden: true, alt: "Pratinjau" });
    var p = filePicker({ accept: "image/*", icon: "image", label: label || "Pilih foto", onChange: function (f) { prev.hidden = !f; if (f) prev.src = URL.createObjectURL(f); } });
    p.preview = prev; return p;
  }

  /* ── Stiker Audio ── */
  function stickerAudio(card, ctx) {
    var info = h("div", { class: "note", hidden: true });
    var picker = filePicker({ accept: "video/*", icon: "video", label: "Pilih video", onChange: function (f) {
      info.hidden = true;
      if (f && f.size > 50 * MB) { info.hidden = false; info.className = "err"; info.textContent = "Video terlalu besar (" + fmtBytes(f.size) + "). Maksimal 50 MB."; return; }
      if (f) readDuration(f).then(function (d) { if (d > 15.3) { info.hidden = false; info.className = "note"; info.textContent = "Video " + Math.round(d) + " detik akan dipotong jadi 15 detik."; } });
    } });
    var wa = waInput(), wm = h("input", { class: "in", placeholder: "Nama pack", maxlength: "30", autocomplete: "off" }), au = h("input", { class: "in", placeholder: "Nama pembuat", maxlength: "30", autocomplete: "off" });
    var ui = { progress: progressUi(), result: resultBox() };
    var act = actionButton("Buat stiker audio", function () {
      var f = picker.file;
      if (!f) throw new Error("Pilih video terlebih dahulu.");
      if (f.size > 50 * MB) throw new Error("Video maksimal 50 MB.");
      if (!wa.value.trim()) throw new Error("Isi nomor WhatsApp tujuan.");
      var fd = new FormData(); fd.append("video", f); fd.append("target", wa.value.trim()); fd.append("wm", wm.value); fd.append("author", au.value);
      return uploadJob("/api/stickeraudio", fd, ui).then(function (r) { ui.progress.set(100, "Selesai"); waDone(ui.result, r, r.trimmed ? "Video " + r.originalSeconds + " detik dipotong jadi " + r.seconds + " detik." : null); return r; });
    }, ui, ctx, { cool: true, toolId: "sticker-audio" });
    [field("Video", picker.el), info, field("Nomor WhatsApp", wa), h("div", { class: "grid2" }, h("div", null, field("Nama pack", wm)), h("div", null, field("Pembuat", au))), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
  }

  /* ── Brat (gambar / video, terpisah) ── */
  function bratTool(isVideo) {
    return function (card, ctx) {
      var ta = h("textarea", { class: "in", rows: "3", maxlength: isVideo ? "60" : "200", placeholder: "Teks brat..." });
      var theme = h("select", { class: "in" }, [["white", "Putih"], ["black", "Hitam"], ["green", "Hijau"]].map(function (t) { return h("option", { value: t[0], text: t[1] }); }));
      var blur = h("select", { class: "in" }, [0, 1, 2, 3].map(function (n) { return h("option", { value: n, text: n === 0 ? "Tanpa blur" : "Blur " + n }); }));
      var wa = waInput();
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton(isVideo ? "Buat stiker brat video" : "Buat gambar brat", function () {
        if (!ta.value.trim()) throw new Error("Tulis teks terlebih dahulu.");
        if (isVideo && !wa.value.trim()) throw new Error("Isi nomor WhatsApp tujuan.");
        var body = { text: ta.value.trim(), theme: theme.value, blur: Number(blur.value), target: wa.value.trim() };
        return postJob(isVideo ? "/api/brat-video" : "/api/brat-image", body, ui).then(function (r) {
          ui.progress.set(100, "Selesai");
          if (isVideo) { waDone(ui.result, r); return r; }
          return showImage(ui.result, r, { title: "Gambar brat siap." }).then(function () { return r; });
        });
      }, ui, ctx, { cool: isVideo, toolId: isVideo ? "brat-video" : "brat-image" });
      var rows = [field("Teks", ta), h("div", { class: "grid2" }, h("div", null, field("Tema", theme)), h("div", null, field("Blur", blur)))];
      if (isVideo) rows.push(field("Nomor WhatsApp", wa));
      rows.push(act.btn, act.err, ui.progress.el, ui.result);
      rows.forEach(function (x) { add(card, x); });
    };
  }

  /* ── SW HD (premium) ── */
  function swhd(card, ctx) {
    var info = h("div", { class: "note", hidden: true }), tooLong = false;
    var picker = filePicker({ accept: "video/*,image/*", icon: "video", label: "Pilih video atau foto", onChange: function (f) {
      info.hidden = true; tooLong = false;
      if (!f) return;
      if (f.size > 100 * MB) { info.hidden = false; info.className = "err"; info.textContent = "File terlalu besar (" + fmtBytes(f.size) + "). Maksimal 100 MB."; return; }
      if (/^video\//.test(f.type)) readDuration(f).then(function (d) { if (d > 30.5) { tooLong = true; info.hidden = false; info.className = "err"; info.textContent = "Durasi " + Math.round(d) + " detik. Maksimal 30 detik."; } });
    } });
    var wa = waInput();
    var ui = { progress: progressUi(), result: resultBox() };
    var act = actionButton("Proses SW HD", function () {
      var f = picker.file;
      if (!f) throw new Error("Pilih file terlebih dahulu.");
      if (f.size > 100 * MB) throw new Error("File maksimal 100 MB.");
      if (tooLong) throw new Error("Durasi video maksimal 30 detik.");
      if (!wa.value.trim()) throw new Error("Isi nomor WhatsApp tujuan.");
      var fd = new FormData(); fd.append("file", f); fd.append("target", wa.value.trim());
      return uploadJob("/api/swhd", fd, ui).then(function (r) { ui.progress.set(100, "Selesai"); waDone(ui.result, r); return r; });
    }, ui, ctx, { cool: true, toolId: "swhd" });
    [field("File", picker.el), info, field("Nomor WhatsApp", wa), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
  }

  /* ── Downloader (9 platform terpisah, satu fungsi berbagi) ── */
  function dlTool(toolId) {
    return function (card, ctx) {
      var url = h("input", { class: "in", type: "url", placeholder: "Tempel link di sini...", inputmode: "url" });
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton("Ambil media", function () {
        if (!url.value.trim()) throw new Error("Tempel link terlebih dahulu.");
        return postJob("/api/dl", { tool: toolId, url: url.value.trim() }, ui).then(function (r) {
          ui.progress.hide(); clear(ui.result); ui.result.hidden = false;
          ui.result.appendChild(h("div", { class: "err ok", text: (r.title || "Media") + " siap diunduh." }));
          if ((r.rows || []).length) ui.result.appendChild(h("div", { style: "margin-top:10px" }, kvBox(Object.fromEntries(r.rows))));
          (r.files || []).forEach(function (f) {
            var b = h("button", { class: "btn sm", text: "Unduh" });
            b.addEventListener("click", function () {
              b.disabled = true; b.textContent = "Mengunduh...";
              API.blob(f.url).then(function (blob) { API.saveBlob(blob, f.name); }).then(function () {}, function (e) { U.toast(e.message, "err"); }).then(function () { b.disabled = false; b.textContent = "Unduh"; });
            });
            ui.result.appendChild(h("div", { class: "dl" }, h("div", null, f.name, h("small", { text: (f.type || "file") + " · " + fmtBytes(f.size) })), b));
          });
          (r.links || []).forEach(function (l) {
            ui.result.appendChild(h("div", { class: "dl" }, h("div", null, l.name, h("small", { text: "File besar" + (l.size ? " · " + l.size : "") })), h("a", { class: "btn sm", href: l.url, target: "_blank", rel: "noopener", text: "Buka" })));
          });
        });
      }, ui, ctx);
      [field("Link media", url), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
    };
  }

  /* ── Foto → gambar (upscale lama dihapus dari daftar; removebg, meledak) ── */
  function photoTool(opts) {
    return function (card, ctx) {
      var picker = imagePicker("Pilih foto");
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton(opts.label, function () {
        var f = picker.file;
        if (!f) throw new Error("Pilih foto terlebih dahulu.");
        if (f.size > 16 * MB) throw new Error("Foto maksimal 16 MB.");
        var fd = new FormData(); fd.append("file", f);
        return uploadJob(opts.path, fd, ui).then(function (r) {
          ui.progress.set(100, "Mengambil hasil...");
          return showImage(ui.result, r, { title: opts.done }).then(function () { ui.progress.hide(); });
        });
      }, ui, ctx);
      [field("Foto", picker.el), picker.preview, act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
    };
  }
  var removeBg = photoTool({ path: "/api/removebg", label: "Hapus background", done: "Background dihapus." });
  var meledak = photoTool({ path: "/api/meledak", label: "Buat foto meledak", done: "Foto meledak siap." });

  /* ── QC & IQC ── */
  function textMaker(path, label, ph) {
    return function (card, ctx) {
      var ta = h("textarea", { class: "in", rows: "4", maxlength: "400", placeholder: ph });
      var name = h("input", { class: "in", maxlength: "30", placeholder: "Nama pengirim (opsional)" });
      var cnt = h("span", { class: "cnt", text: "0/400" });
      ta.addEventListener("input", function () { cnt.textContent = ta.value.length + "/400"; });
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton(label, function () {
        if (!ta.value.trim()) throw new Error("Tulis teks terlebih dahulu.");
        return postJob(path, { text: ta.value.trim(), name: name.value.trim() }, ui).then(function (r) {
          return showImage(ui.result, r, { title: "Gambar siap." }).then(function () { ui.progress.hide(); });
        });
      }, ui, ctx);
      [field("Teks", ta), h("div", { style: "margin-top:6px" }, cnt), field("Nama", name), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
    };
  }
  var qc = textMaker("/api/qc", "Buat QC", "Tulis teks atau emoji...");
  var iqc = textMaker("/api/iqc", "Buat IQC", "Tulis pesan...");

  /* ── Foto Live ── */
  function fotoLive(card, ctx) {
    var picker = filePicker({ accept: "video/*", icon: "video", label: "Pilih video" });
    var ui = { progress: progressUi(), result: resultBox() };
    var act = actionButton("Buat foto live", function () {
      var f = picker.file;
      if (!f) throw new Error("Pilih video terlebih dahulu.");
      if (f.size > 50 * MB) throw new Error("Video maksimal 50 MB.");
      var fd = new FormData(); fd.append("file", f);
      return uploadJob("/api/photolive", fd, ui).then(function (r) {
        ui.progress.set(100, "Mengambil hasil...");
        return Promise.all([API.blob(r.video.url), API.blob(r.cover.url)]).then(function (bl) {
          ui.progress.hide(); clear(ui.result); ui.result.hidden = false;
          ui.result.appendChild(h("div", { class: "err ok", text: "Klip " + r.seconds + " detik siap." }));
          ui.result.appendChild(h("video", { class: "preview", src: URL.createObjectURL(bl[0]), autoplay: true, muted: true, playsinline: true, loop: true, poster: URL.createObjectURL(bl[1]) }));
          ui.result.appendChild(h("button", { class: "btn full", onclick: function () { API.saveBlob(bl[0], r.video.name); } }, icon("download", 18), " Unduh video"));
        });
      });
    }, ui, ctx);
    [field("Video", picker.el), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
  }

  /* ── Foto/Video ke QRIS ── */
  var BG_PRESETS = ["#ffffff", "#fff7e0", "#e6f0ff", "#ffe3ec", "#e7ffe9", "#f1e6ff"];
  var FG_PRESETS = ["#000000", "#1b2a6b", "#6b1b3a", "#0b5d2a", "#7a2e00", "#4a1b8f"];
  function colorField(label, presets, def) {
    var input = h("input", { type: "color", class: "color-in", value: def });
    var row = h("div", { class: "swatches" });
    presets.forEach(function (c) { var b = h("button", { type: "button", class: "sw", "aria-label": c, onclick: function () { input.value = c; } }); b.style.background = c; row.appendChild(b); });
    return { el: h("div", null, h("label", { class: "f", text: label }), h("div", { class: "color-row" }, input, row)), get: function () { return input.value; } };
  }
  function qris(kind) {
    var isVid = kind === "video";
    return function (card, ctx) {
      var info = h("div", { class: "note", hidden: true }), tooLong = false;
      var picker = filePicker({ accept: isVid ? "video/*" : "image/*", icon: isVid ? "video" : "image", label: isVid ? "Pilih video" : "Pilih foto", onChange: function (f) {
        info.hidden = true; tooLong = false;
        if (!f) return;
        var max = isVid ? 80 * MB : 16 * MB;
        if (f.size > max) { info.hidden = false; info.className = "err"; info.textContent = "File terlalu besar (" + fmtBytes(f.size) + "). Maksimal " + (isVid ? "80" : "16") + " MB."; return; }
        if (isVid) readDuration(f).then(function (d) { if (d > 60.5) { tooLong = true; info.hidden = false; info.className = "err"; info.textContent = "Durasi " + Math.round(d) + " detik. Maksimal 1 menit."; } });
      } });
      var bg = colorField("Warna background", BG_PRESETS, "#ffffff"), fg = colorField("Warna QRIS", FG_PRESETS, "#000000");
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton(isVid ? "Buat QRIS video" : "Buat QRIS foto", function () {
        var f = picker.file;
        if (!f) throw new Error(isVid ? "Pilih video terlebih dahulu." : "Pilih foto terlebih dahulu.");
        if (f.size > (isVid ? 80 : 16) * MB) throw new Error("File terlalu besar.");
        if (tooLong) throw new Error("Durasi video maksimal 1 menit.");
        var fd = new FormData(); fd.append("file", f); fd.append("bg", bg.get()); fd.append("fg", fg.get());
        return uploadJob(isVid ? "/api/videoqris" : "/api/imgqris", fd, ui).then(function (r) {
          ui.progress.set(100, "Mengambil hasil...");
          return showImage(ui.result, r, { title: "QRIS siap. Scan untuk melihat " + (isVid ? "video." : "foto.") }).then(function () {
            ui.progress.hide();
            ui.result.appendChild(h("div", { class: "linkbox" }, h("input", { class: "in", readonly: true, value: r.link }), h("button", { class: "btn sm", onclick: function () { copyText(r.link); } }, "Salin")));
          });
        });
      }, ui, ctx);
      [field(isVid ? "Video" : "Foto", picker.el), info, h("div", { class: "grid2" }, bg.el, fg.el), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
    };
  }

  /* ── Cek akun (8 kategori, satu fungsi berbagi) ── */
  function checkTool(toolId) {
    var withZone = toolId === "cek-ml";
    var ph = { "cek-roblox": "username", "cek-ml": "ID Mobile Legends", "cek-ff": "123456789", "cek-wa": "628123456789", "cek-channel-wa": "https://whatsapp.com/channel/xxxx", "cek-group-wa": "https://chat.whatsapp.com/xxxx", "cek-tiktok": "username", "cek-pinterest": "username" }[toolId] || "";
    return function (card, ctx) {
      var q = h("input", { class: "in", placeholder: ph, autocapitalize: "none", autocomplete: "off" });
      var zone = h("input", { class: "in", placeholder: "Zone ID", inputmode: "numeric" });
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton("Cek", function () {
        if (!q.value.trim()) throw new Error("Isi data terlebih dahulu.");
        if (withZone && !zone.value.trim()) throw new Error("Isi Zone ID.");
        ui.progress.set(30, "Mengecek...");
        var value = withZone ? q.value.trim() + " " + zone.value.trim() : q.value.trim();
        return API.post("/api/check", { tool: toolId, value: value, zone: zone.value.trim() }, { timeout: 40000 }).then(function (r) {
          ui.progress.hide(); clear(ui.result); ui.result.hidden = false;
          if (r.avatar) ui.result.appendChild(h("img", { class: "avatar-lg", style: "border-radius:50%;object-fit:cover", src: r.avatar, alt: "", referrerpolicy: "no-referrer", onerror: function () { this.remove(); } }));
          ui.result.appendChild(h("h2", { style: "margin:0 0 10px;font-size:16px", text: r.title }));
          ui.result.appendChild(kvBox(r.data));
        });
      }, ui, ctx);
      var rows = [field("Input", q)];
      if (withZone) rows.push(field("Zone ID", zone));
      rows.push(act.btn, act.err, ui.progress.el, ui.result);
      rows.forEach(function (x) { add(card, x); });
    };
  }

  /* ── Teks: text→biner, biner→teks, zodiak (hasil langsung, tanpa antrian) ── */
  function textTool(toolId, label, placeholder, multiline) {
    return function (card, ctx) {
      var input = multiline ? h("textarea", { class: "in", rows: "4", placeholder: placeholder }) : h("input", { class: "in", placeholder: placeholder, autocomplete: "off" });
      var ui = { progress: progressUi(), result: resultBox() };
      var act = actionButton(label, function () {
        if (!input.value.trim()) throw new Error("Isi dulu kolomnya.");
        ui.progress.set(40, "Memproses...");
        return API.post("/api/" + ({ text2binary: "text2binary", binary2text: "binary2text", zodiak: "zodiak" })[toolId], { value: input.value.trim() }).then(function (r) {
          ui.progress.hide(); clear(ui.result); ui.result.hidden = false;
          ui.result.appendChild(h("h2", { style: "margin:0 0 10px;font-size:17px", text: r.title }));
          if (r.data) ui.result.appendChild(kvBox(r.data));
          if (r.text && !r.data) ui.result.appendChild(h("div", { class: "kv", style: "padding:12px;font-family:ui-monospace,monospace;font-size:13px;word-break:break-all;white-space:pre-wrap" }, r.text));
          if (r.text && r.data) ui.result.appendChild(h("p", { class: "hint", text: "Hiburan semata, bukan ramalan pasti." }));
          if (!r.data && !r.text) ui.result.appendChild(h("div", { class: "kv" }, h("div", null, h("span", { text: "Hasil" }), h("span", { text: "" }))));
          if (!r.data && r.text === undefined) return;
          var out = r.text || ""; if (out) ui.result.appendChild(h("button", { class: "btn full", style: "margin-top:10px", onclick: function () { copyText(out); } }, icon("copy", 17), " Salin hasil"));
        });
      }, ui, ctx);
      [field(toolId === "zodiak" ? "Tanggal lahir" : "Input", input), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
    };
  }
  var text2binary = textTool("text2binary", "Ubah ke biner", "Tulis teks di sini...", true);
  var binary2text = textTool("binary2text", "Ubah ke teks", "Contoh: 01001000 01101001", true);
  var zodiak = textTool("zodiak", "Cek zodiak", "17-08-2000 atau 17-08", false);

  /* ── Stalker Sosmed: satu sistem, platform dipilih di dropdown ── */
  var STALK = [
    ["Roblox", "username", false], ["Mobile Legends", "ID Mobile Legends", true], ["Free Fire", "ID Free Fire", false],
    ["WhatsApp", "628123456789", false], ["Channel WA", "https://whatsapp.com/channel/xxxx", false], ["Group WA", "https://chat.whatsapp.com/xxxx", false],
    ["TikTok", "username", false], ["Pinterest", "username", false]
  ];
  function stalkerTool(card, ctx) {
    var sel = h("select", { class: "in" }, STALK.map(function (p) { return h("option", { value: p[0], text: p[0] }); }));
    var q = h("input", { class: "in", placeholder: STALK[0][1], autocapitalize: "none", autocomplete: "off" });
    var zone = h("input", { class: "in", placeholder: "Zone ID", inputmode: "numeric" });
    var zoneWrap = h("div", { hidden: true }, field("Zone ID", zone));
    sel.addEventListener("change", function () {
      var p = STALK.filter(function (x) { return x[0] === sel.value; })[0];
      q.placeholder = p[1]; zoneWrap.hidden = !p[2];
    });
    var ui = { progress: progressUi(), result: resultBox() };
    var act = actionButton("Cek akun", function () {
      var p = STALK.filter(function (x) { return x[0] === sel.value; })[0];
      if (!q.value.trim()) throw new Error("Isi data terlebih dahulu.");
      if (p[2] && !zone.value.trim()) throw new Error("Isi Zone ID.");
      ui.progress.set(30, "Mengecek...");
      return API.post("/api/check", { tool: "stalker", platform: sel.value, value: q.value.trim(), zone: zone.value.trim() }, { timeout: 40000 }).then(function (r) {
        ui.progress.hide(); clear(ui.result); ui.result.hidden = false;
        if (r.avatar) ui.result.appendChild(h("img", { class: "avatar-lg", src: r.avatar, alt: "", referrerpolicy: "no-referrer", onerror: function () { this.remove(); } }));
        ui.result.appendChild(h("h2", { style: "margin:0 0 10px;font-size:16px", text: r.title }));
        ui.result.appendChild(kvBox(r.data));
      });
    }, ui, ctx);
    [field("Platform", sel), field("Input", q), zoneWrap, act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
  }

  /* ── Tourl ── */
  function tourl(card, ctx) {
    var picker = filePicker({ accept: "*/*", icon: "file", label: "Pilih file" });
    var ui = { progress: progressUi(), result: resultBox() };
    var act = actionButton("Buat link", function () {
      var f = picker.file;
      if (!f) throw new Error("Pilih file terlebih dahulu.");
      if (f.size > 50 * MB) throw new Error("File maksimal 50 MB.");
      var fd = new FormData(); fd.append("file", f);
      return uploadJob("/api/tourl", fd, ui).then(function (r) {
        ui.progress.hide(); clear(ui.result); ui.result.hidden = false;
        ui.result.appendChild(h("div", { class: "err ok", text: "Link siap dipakai." }));
        ui.result.appendChild(h("div", { class: "linkbox" }, h("input", { class: "in", readonly: true, value: r.url }), h("button", { class: "btn sm", onclick: function () { copyText(r.url); } }, "Salin")));
        ui.result.appendChild(h("div", { style: "margin-top:12px" }, kvBox({ Server: r.host, Ukuran: fmtBytes(r.size), "Masa aktif": r.retention || "-" })));
      });
    }, ui, ctx);
    [field("File", picker.el), act.btn, act.err, ui.progress.el, ui.result].forEach(function (x) { add(card, x); });
  }

  var RENDER = {
    "sticker-audio": stickerAudio, "brat-image": bratTool(false), "brat-video": bratTool(true), swhd: swhd,
    "remove-bg": removeBg, meledak: meledak, qc: qc, iqc: iqc, "foto-live": fotoLive,
    "img-qris": qris("image"), "video-qris": qris("video"),
    aio: dlTool("aio"), stalker: stalkerTool,
    tourl: tourl, text2binary: text2binary, binary2text: binary2text, zodiak: zodiak
  };

  function render(tool, view, ctx) {
    var off = ctx.stats && ctx.stats.tools && ctx.stats.tools[tool.id] === false;
    if (!ctx.fromApp) {
      clear(view);
      view.appendChild(h("a", { class: "back", href: "#/tools" }, icon("back", 18), "Tools"));
      var names0 = (ctx.stats && ctx.stats.toolNames && ctx.stats.toolNames[tool.id]) || tool.name;
      view.appendChild(h("div", { class: "card" }, h("h2", { text: names0 }), h("p", { class: "desc", text: tool.desc })));
    }
    if (off) { view.appendChild(h("div", { class: "err", text: "Tool ini sedang dimatikan oleh developer." })); return; }
    var card = h("div", { class: "card" });
    view.appendChild(card);
    RENDER[tool.id](card, ctx);
  }

  window.HeikaToolUI = { render: render };
})();
