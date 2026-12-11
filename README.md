# Heika Tools — Aurora (frontend)

- Pengunjung: https://haeuin.my.id  (root `index.html`, login tampil di tempat bila belum masuk)
- Developer: https://haeuin.my.id/devlop  (`devlop/index.html`, wajib login akun Owner)

Struktur: `assets/` berisi `style.css` (aurora), `ui.js` (nametag, ikon, modal), `auth-inline.js` (login),
`app.js` (pengunjung), `tools-ui.js` (semua tools), `chat-ui.js` (chat), `dev.js` (panel developer),
`api.js` + `config.js` (alamat API). Logo: `assets/img/logo.png`.

Deploy: upload seluruh isi ZIP ke root repo GitHub Pages (termasuk `CNAME`). Hapus folder lama: `heika-tools/`, `login-heika/`, `customer-service/`, `contact/`, `premium/`.
