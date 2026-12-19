# Database, Migrasi & Backup

LifeOS memakai SQLite melalui modul bawaan Node `node:sqlite` (`DatabaseSync`). Tidak ada ORM dan tidak ada server database.

## Lokasi & konfigurasi

- Default: `app.getPath('userData')/lifeos.db`
- Override: environment variable `LIFEOS_DB_PATH`
- PRAGMA saat dibuka:
  - `journal_mode = WAL`
  - `foreign_keys = ON`
  - `busy_timeout = 5000`
  - `synchronous = NORMAL`

WAL menghasilkan file pendamping `lifeos.db-wal` dan `lifeos.db-shm`. Backup sebaiknya melalui menu **Settings → Data & backup → Backup database**, yang melakukan checkpoint sebelum menyalin.

## Konvensi waktu

- Tanggal: `YYYY-MM-DD`
- Tanggal + waktu: `YYYY-MM-DDTHH:mm:ss` dalam **waktu lokal** (tanpa timezone)
- Default `created_at`/`updated_at` memakai `strftime(...,'localtime')`

Keputusan ini menjaga input pengguna tetap sesuai jam dinding, tanpa konversi timezone yang membingungkan untuk pencatatan pribadi.

## Versi skema

Versi disimpan di `PRAGMA user_version`. Saat ini **3**.

| Versi | Nama | Isi |
| --- | --- | --- |
| 1 | core | settings, categories, tasks, subtasks, tags, task_tags, task_history, activities, focus_sessions, active_timer, active_focus |
| 2 | personal-development | projects, milestones, courses, course_materials, skills, skill_resources, skill_tasks, habits, habit_logs, events, reviews, daily_targets; kolom relasi course/project/skill |
| 3 | reporting-indexes | index untuk completed_at, created_at, hari aktivitas, hari fokus, habit, dan recurrence event |

### Cara migrasi bekerja

1. `openDatabase()` membuka file, menyalakan WAL dan foreign keys.
2. `migrate()` membaca `PRAGMA user_version`.
3. Setiap migrasi dengan `version > current` dijalankan dalam transaksi `BEGIN IMMEDIATE`.
4. Jika sukses, `user_version` diperbarui dan transaksi di-commit.
5. Jika gagal, transaksi di-rollback dan aplikasi menampilkan error tanpa membuka jendela.

Migrasi bersifat maju (forward-only). Tidak ada downgrade otomatis. Backup dibuat sebelum upgrade besar.

## Tabel

### Inti

| Tabel | Fungsi |
| --- | --- |
| `settings` | key/value pengaturan aplikasi |
| `categories` | kategori aktivitas dan tugas (seed 7 kategori) |
| `tasks` | tugas: prioritas, status, deadline, estimasi/aktual, recurrence, reschedule_count, arsip |
| `subtasks` | checklist per tugas, cascade delete |
| `tags` / `task_tags` | tag many-to-many |
| `task_history` | audit perubahan: created, status, completed, reopened, rescheduled, recurrence, archive |
| `activities` | catatan waktu: nama, kategori, klasifikasi, start/end, durasi detik, relasi tugas/kursus/skill, source |
| `focus_sessions` | sesi fokus selesai: mode, planned/actual seconds, completed, activity_id |
| `active_timer` | satu baris timer aktivitas yang sedang berjalan (`id='activity'`) |
| `active_focus` | satu baris sesi fokus yang sedang berjalan (`id='focus'`) |

### Pertumbuhan

| Tabel | Fungsi |
| --- | --- |
| `projects` | proyek + status + tech stack |
| `milestones` | tonggak proyek, cascade delete |
| `courses` | mata kuliah + jadwal mingguan sebagai JSON |
| `course_materials` | materi yang dipelajari, pemahaman 0–5, menit belajar |
| `skills` | skill per roadmap, level, progress, jam |
| `skill_resources` | link/resource belajar |
| `skill_tasks` | langkah roadmap |
| `habits` | definisi habit, target mingguan, arsip |
| `habit_logs` | check-in unik per `(habit_id, date)` |
| `events` | jadwal/agenda, recurrence, relasi kursus/tugas |
| `reviews` | review harian/mingguan, payload JSON, unik per `(type, period_start)` |
| `daily_targets` | override target per tanggal |

### Relasi penting

- `tasks.category_id` → categories (SET NULL)
- `tasks.course_id` → courses (SET NULL)
- `tasks.project_id` → projects (SET NULL)
- `activities.task_id` → tasks (SET NULL)
- `activities.course_id` → courses (SET NULL)
- `activities.skill_id` → skills (SET NULL)
- `focus_sessions.activity_id` → activities (SET NULL)
- `habit_logs.habit_id` → habits (CASCADE)
- `subtasks`, `milestones`, `course_materials`, `skill_*` → parent (CASCADE)

Foreign keys diuji dengan `PRAGMA foreign_key_check` saat import.

## Seed

Saat pertama kali dibuka:

- 7 kategori: Akademik, Programming, Data Engineering, Competition & Hackathon, Personal Development, Health & Fitness, Personal Life.
- 15 skill dalam dua roadmap: Data Engineering dan Problem Solving.
- 5 habit awal.
- Pengaturan default (profil, target, durasi fokus, tema).

`settings.seedVersion = '1'` mencegah duplikasi skill/habit saat database dibuka ulang.

## Export JSON

Struktur:

```json
{
  "meta": {
    "app": "LifeOS",
    "version": 1,
    "schemaVersion": 3,
    "exportedAt": "2026-12-12T10:00:00.000Z"
  },
  "data": {
    "settings": [],
    "categories": [],
    "tasks": [],
    "activities": []
  }
}
```

Semua tabel pada `DATA_TABLES` disertakan. Baris diekspor apa adanya (snake_case). Import:

1. Validasi `meta.app === 'LifeOS'`.
2. Foreign keys dimatikan sementara.
3. Tabel pengguna dikosongkan.
4. Baris dimasukkan dengan `INSERT OR REPLACE`, hanya kolom yang dikenal skema saat ini.
5. `PRAGMA foreign_key_check`; jika ada pelanggaran, seluruh transaksi di-rollback.
6. Seed dijalankan kembali untuk memastikan kategori/pengaturan dasar ada.

## Export CSV

File yang dihasilkan:

- `tasks.csv`
- `activities.csv`
- `focus_sessions.csv`
- `habits.csv`
- `habit_logs.csv`
- `daily_summary.csv` (90 hari terakhir)

Escaping mengikuti RFC 4180: nilai yang mengandung koma, kutip, atau newline dibungkus tanda kutip dan tanda kutip internal digandakan.

## Backup & restore

- **Backup**: checkpoint WAL lalu salin file `.db` ke lokasi pilihan pengguna.
- **Restore**: buat salinan pengaman `*.before-restore-<timestamp>.bak`, tutup database, ganti file, buka ulang, jalankan migrasi.
- **Reset**: hapus tabel pengguna; kategori dan pengaturan dipertahankan. Nomor autoincrement pengguna direset.

## Menambah migrasi

Tambahkan objek baru ke array `migrations` di `electron/db.ts`:

```ts
{
  version: 4,
  name: 'nama-migrasi',
  sql: `
    ALTER TABLE tasks ADD COLUMN new_field TEXT NOT NULL DEFAULT '';
  `,
}
```

Aturan:

- Versi harus naik berurutan.
- Jangan mengubah migrasi lama yang sudah dirilis.
- Gunakan transaksi implisit dari `migrate()` (jangan menulis `BEGIN`/`COMMIT` sendiri di SQL migrasi).
- Tambahkan tes di `tests/db.test.ts` dan pastikan `schemaVersion()` diperbarui ekspektasinya.
