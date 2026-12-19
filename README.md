# LifeOS
<<<<<<< HEAD
sebuah software yang digunakan untuk memantau aktifitas keseharian kita
=======

LifeOS adalah aplikasi desktop **local-first** untuk mengelola tugas, mencatat aktivitas harian, menjalankan sesi fokus, membangun habit, melacak pembelajaran dan proyek, serta mengevaluasi pola waktu — tanpa akun, tanpa cloud, tanpa pengumpulan data.

Dibangun dengan **Electron + React + TypeScript + SQLite**, berjalan offline di Linux dan Windows.

![Dashboard LifeOS](docs/images/dashboard.png)

## Fitur utama

- **Dashboard** — ringkasan hari ini, progres, agenda, insight, dan saran restart yang tidak menghakimi.
- **Tasks** — prioritas, deadline, estimasi vs aktual, subtask, tag, catatan, recurrence, arsip, tampilan list/kanban/kalender, serta riwayat reschedule.
- **Activity Tracker** — timer berjalan dan entri manual, klasifikasi (produktif, belajar, istirahat, leisure, pribadi), filter, dan riwayat.
- **Focus** — pomodoro, custom, short/long break, dan mode bebas. Setiap sesi otomatis menjadi aktivitas dan dapat menambah durasi aktual ke tugas.
- **Habits** — check-in harian, grid mingguan/bulanan, konsistensi 7/30/90 hari, target fleksibel, dan streak sebagai informasi (bukan hukuman).
- **Calendar** — tampilan bulan/minggu, jadwal kuliah berulang, blok belajar, dan tenggat tugas dalam satu tempat.
- **Learning** — mata kuliah beserta jadwal, catatan materi dan tingkat pemahaman, roadmap skill, resource, serta task latihan.
- **Projects** — kartu proyek, milestone, progres dari tugas yang selesai, dan status proyek.
- **Analytics** — rentang 7/30/90 hari, tampilan harian/mingguan/bulanan, distribusi waktu, rencana vs aktual, reality check, insight, dan review mingguan 6 pertanyaan.
- **Settings** — profil, tema, target, kapasitas harian, durasi fokus, notifikasi, awal minggu, export/import, backup/restore, dan reset.

## Prinsip desain

1. **Mencatat harus cepat.** Timer dan entri manual dapat dimulai dari mana saja.
2. **Tidak ada penalti.** Melewatkan hari, membatalkan sesi, atau menggeser deadline tidak menghapus progres.
3. **Data milikmu.** Semua tersimpan di SQLite lokal dan bisa diekspor/diimpor.
4. **Ringan.** Tanpa library UI atau chart berat; cocok untuk mesin 8 GB RAM.

## Install sebagai aplikasi desktop (Linux)

Cukup jalankan sekali dari folder proyek:

```bash
npm ci
npm run install:app
```

Perintah ini membangun AppImage, memasang LifeOS di `~/.local/share/lifeos`, mendaftarkannya ke menu aplikasi, dan membuat shortcut **LifeOS** di Desktop. Setelah itu LifeOS dibuka hanya dengan klik icon — tanpa terminal dan tanpa `npm`.

Jika AppImage sudah ada dan hanya ingin memperbarui shortcut:

```bash
npm run install:desktop
```

Hapus shortcut dan aplikasi (data tetap aman):

```bash
npm run uninstall:desktop
```

## Menjalankan mode pengembangan

Prasyarat: **Node.js 22.5+** (disarankan Node 24) dan npm. Electron membutuhkan lingkungan desktop Linux (X11/Wayland) atau Windows.

```bash
npm ci
npm run dev      # Vite dev server + Electron
```

Untuk menjalankan versi produksi lokal tanpa memasang shortcut:

```bash
npm start        # build lalu buka Electron
```

Panduan lengkap: [`docs/INSTALL.md`](docs/INSTALL.md).

## Build & packaging

```bash
npm run build     # typecheck + bundle Electron + build renderer
npm test          # 39 automated tests
npm run smoke     # render semua halaman di Electron dan simpan screenshot
npm run package   # Linux unpacked build di release/linux-unpacked
npm run dist      # Linux AppImage di release/LifeOS-0.1.0.AppImage
npm run install:app  # build + pasang shortcut menu & Desktop
```

Build Windows dapat dibuat dari Windows dengan `npx electron-builder --win` (lihat `docs/INSTALL.md`).

## Lokasi data

Default: `app.getPath('userData')/lifeos.db`

- Linux: `~/.config/LifeOS/lifeos.db`
- Windows: `%APPDATA%\LifeOS\lifeos.db`

Override untuk pengujian:

```bash
LIFEOS_DB_PATH=/path/ke/lifeos.db npm start
```

Backup, export JSON/CSV, import, dan restore tersedia di **Settings → Data & backup**.

## Struktur proyek

```
electron/          main process, IPC, database, services
  db.ts            schema, migrasi (PRAGMA user_version), seed
  ipc.ts           satu channel lifeos:api + routing aksi
  main.ts          window, dialog, notifikasi, smoke hook
  preload.ts       typed bridge window.lifeos
  services/        tasks, activities, focus, habits, learning, projects, events, reviews, analytics, data
shared/            tipe domain, util tanggal, kontrak API
src/               React renderer
  pages/           sepuluh halaman aplikasi
  components/      UI primitives, chart SVG, modal
  styles.css       design system gelap/terang
tests/             node:test + tsx
docs/              instalasi, penggunaan, database
```

## Testing

```bash
npm test            # node --import tsx --test tests/*.test.ts
npm run typecheck   # TypeScript strict
npm run smoke       # Electron render check untuk 10 halaman
```

Cakupan tes: migrasi/seed, cascade foreign key, pembuatan tugas + tag/subtask, reschedule history, recurrence, focus session + aktivitas otomatis, habit check-in, jadwal kuliah berulang, materi & skill roadmap, milestone proyek, review/target harian, analitik, escaping CSV, dan round-trip import/export JSON.

## Dokumen

- [`docs/INSTALL.md`](docs/INSTALL.md) — instalasi Linux/Windows, build, packaging.
- [`docs/USAGE.md`](docs/USAGE.md) — alur kerja harian dan penjelasan tiap halaman.
- [`docs/DATABASE.md`](docs/DATABASE.md) — skema, migrasi, backup, dan format export.

## Lisensi

MIT.
>>>>>>> ef4a73e (first commit)
