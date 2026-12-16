# Fresh Graduate Portfolio & Hidden Admin CMS

Web portofolio pribadi minimalis, bilingual (**EN / ID**), dan ringan untuk **fresh graduate** — dibangun dengan **React (Vite)**, **Node.js + Express**, dan **MySQL** (siap pakai di **Laragon / XAMPP**, lengkap dengan fallback otomatis ke **SQLite** jika MySQL tidak aktif).

A minimalist, bilingual (**EN / ID**) personal portfolio with a hidden admin dashboard tailored for **fresh graduates**. Ready to clone from GitHub and run with local **MySQL (Laragon / XAMPP)** or zero-config **SQLite**.

## Fitur Utama / Key Features
- **Public Portfolio:** Hero (IPK/highlight & status), About, Projects (grid 2 kolom + filter kategori + detail modal), Skills, Education & Internship/Organization, Certificates, dan Contact Form.
- **Bilingual (EN / ID):** Toggle bahasa langsung di navbar, deteksi otomatis bahasa browser, fallback otomatis jika salah satu bahasa kosong.
- **Export Portfolio:** Unduh portofolio langsung sebagai **PDF (A4)** atau **Slides (.pptx 16:9)** sesuai bahasa aktif dan section yang tampil.
- **Download CV:** Upload CV PDF terpisah untuk EN & ID di admin (disimpan di folder privat `/storage/cv/` dengan validasi magic-byte `%PDF-`).
- **Hidden Admin Dashboard:** Akses lewat URL rahasia `ADMIN_PATH` (tidak ditautkan di mana pun di halaman publik), proteksi `bcrypt`, JWT `HttpOnly` cookie, CSRF token, dan rate limit login.
- **Light / Dark Mode:** Tema editorial hitam, putih, abu-abu, dan aksen kuning (`#FFD400`).

---

## Cara Menjalankan di Lokal (Laragon / XAMPP)

### Prasyarat
- **Node.js 18+** ([nodejs.org](https://nodejs.org))
- **Laragon** atau **XAMPP** (dengan layanan **MySQL** aktif)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/username/nama-repo-kamu.git
cd nama-repo-kamu
npm install
```

### 2. Salin File Environment (`.env`)
```bash
cp .env.example .env
```
*(Di Windows PowerShell: `Copy-Item .env.example .env`)*

Default `.env.example` sudah disesuaikan untuk **Laragon / XAMPP**:
```env
DB_CLIENT=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=portfolio_db
```
*(Jika MySQL kamu memakai password atau port berbeda, ubah di `.env`.)*

### 3. Nyalakan MySQL & Siapkan Database
Nyalakan **MySQL** di Laragon atau XAMPP, lalu pilih **salah satu** cara:

- **Cara A (Otomatis — disarankan):** Langsung jalankan `npm run dev`. Server akan otomatis membuat database `portfolio_db`, seluruh tabel, dan data contoh fresh graduate (*Raka Pratama*).
- **Cara B (Import manual via phpMyAdmin):**
  1. Buka `http://localhost/phpmyadmin`
  2. Klik tab **Import**
  3. Pilih file `database/portfolio_mysql.sql`
  4. Klik **Go / Import**

### 4. Jalankan Aplikasi
```bash
npm run dev
```
- **Halaman publik:** `http://localhost:3000`
- **Halaman admin (rahasia):** `http://localhost:3000/x-7f3k2-panel` *(sesuai `ADMIN_PATH` di `.env`)*

Pada kunjungan pertama ke halaman admin, kamu akan melihat form **Claim Admin Account** untuk membuat username dan password admin pertama kali secara aman (disimpan dalam bentuk hash `bcrypt` di database).

> **Opsional — Mode SQLite (tanpa Laragon/XAMPP):**
> Ubah `DB_CLIENT=sqlite` di `.env`. Database lokal akan otomatis dibuat di `data/portfolio.db`.

---

## Keamanan Sebelum Push ke GitHub

File `.gitignore` sudah dikonfigurasi agar data sensitif **tidak ikut ter-commit**:
- `.env` dan `.env.*` (kecuali `.env.example`)
- `data/` (database SQLite lokal & cache export)
- `storage/cv/` (file CV PDF privat)
- `uploads/*` (gambar upload milikmu; hanya `uploads/.gitkeep` yang disimpan)

**Tips sebelum deploy ke server publik:**
1. Ganti `ADMIN_PATH` ke slug rahasia milikmu sendiri (contoh: `/panel-rahasia-82a1`).
2. Isi `JWT_SECRET` dengan string acak panjang (minimal 32 karakter).
3. Jangan pernah mengisi password asli di `.env.example` atau `database/portfolio_mysql.sql`.

---

## Script Tersedia / Available Scripts
```bash
npm run dev                 # Jalankan backend Express + Vite dev server (port 3000)
npm run build               # Build frontend ke folder dist/
npm start                   # Jalankan server produksi
npm run seed                # Isi data awal (skip jika sudah ada)
npm run seed -- --force     # Reset konten portofolio ke data contoh (akun admin tetap aman)
npm run migrate:bilingual   # Migrasi data lama 1 bahasa ke format { en, id }
npm run lint                # Cek TypeScript tanpa build
```

## Struktur Folder
```
/
├── database/
│   └── portfolio_mysql.sql  # File SQL siap import ke phpMyAdmin (Laragon/XAMPP)
├── server.ts                # Entry point Express + Vite dev / static prod
├── server/
│   ├── config.ts            # Konfigurasi env (MySQL / SQLite, admin auth, limit)
│   ├── db.ts                # Adapter async dual-driver (mysql2 & better-sqlite3)
│   ├── export.ts            # Generator PDF (pdfkit) & PPTX (pptxgenjs) + cache
│   ├── i18n.ts              # Helper parsing & fallback bilingual { en, id }
│   ├── middleware.ts        # Auth JWT HttpOnly cookie, CSRF, rate limiter, lockout
│   ├── routes.ts            # REST API publik & admin
│   ├── upload.ts            # Validasi upload gambar & CV PDF (%PDF- magic bytes)
│   └── validation.ts        # Validasi payload dengan Zod
├── scripts/
│   ├── seed.ts              # Script seed database (MySQL & SQLite)
│   └── migrate-bilingual.ts # Script migrasi bilingual
├── src/
│   ├── locales/             # en.json & id.json
│   ├── components/public/   # Komponen halaman portofolio publik
│   ├── components/admin/    # Dashboard CMS & form CRUD bilingual
│   └── pages/               # PublicPortfolio, AdminGate, NotFound
├── uploads/                 # Gambar upload publik (di-gitignore)
├── storage/cv/              # File CV PDF privat (di-gitignore)
├── data/                    # Database SQLite & cache export (di-gitignore)
└── .env.example             # Template konfigurasi MySQL Laragon/XAMPP
```

---

## Deploy Statis ke GitHub Pages (justkee.github.io)

Repo ini juga bisa di-deploy sebagai situs statis ke GitHub Pages lewat
`.github/workflows/deploy.yml`. Syaratnya nama repo harus persis
`JustKee.github.io` (user site), lalu di **Settings → Pages → Build and
deployment → Source** pilih **GitHub Actions**. Setiap push ke `main`
akan build dan deploy otomatis ke https://justkee.github.io/.

Mode statis (`VITE_STATIC_MODE=true` saat build) berbeda dari mode
full-stack lokal:

- Data portofolio dibaca dari snapshot `public/data/portfolio.json`,
  bukan `/api/portfolio`. Admin page hanya bekerja di server lokal
  (Laragon/MySQL), jadi alur sinkronisasinya: edit konten di admin
  lokal → `npm run dev` tetap menyala → jalankan
  `npm run export:static` (menulis ulang snapshot dari
  `GET /api/portfolio` dan menyalin gambar `/uploads/*` ke
  `public/uploads/`) → commit + push. GitHub Actions deploy ulang
  otomatis. Ekspor SQL dari phpMyAdmin tidak perlu dan tidak bisa
  langsung dipakai situs statis.
- Form kontak membuka aplikasi email pengunjung (`mailto:`), karena
  tidak ada backend untuk menyimpan pesan.
- Dashboard admin dan export PDF/PPTX disembunyikan (butuh backend
  Express + database); jalankan mode full-stack lokal untuk memakainya.
- Tombol download CV hanya muncul jika `cv_files` di snapshot diisi dan
  file PDF-nya ditaruh di `public/` (mis. `public/cv.pdf`).

Menjalankan mode statis di lokal untuk pratinjau:
`VITE_STATIC_MODE=true npm run build && npm run preview`.
