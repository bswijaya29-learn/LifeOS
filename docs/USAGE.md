# Panduan Penggunaan

LifeOS dirancang untuk dipakai setiap hari dengan gesekan seminimal mungkin. Tidak ada skor moral, streak yang menghukum, atau target yang memaksa.

## Alur harian yang disarankan

1. **Pagi** — buka Dashboard, lihat agenda dan satu tugas terpenting. Mulai timer aktivitas atau sesi fokus.
2. **Saat bekerja** — biarkan timer berjalan. Jika berpindah konteks, hentikan dan catat aktivitas baru. Tidak perlu sempurna.
3. **Sore/malam** — tandai habit, selesaikan tugas yang realistis, lalu isi review harian.
4. **Akhir minggu** — buka Analytics, isi review mingguan 6 pertanyaan, dan pilih satu prioritas untuk minggu depan.

Semua tombol penting dapat dijangkau dari sidebar. Sesi fokus/aktivitas yang berjalan muncul di kiri bawah sidebar.

## Dashboard

- **Hero** menampilkan progres hari ini dari kombinasi tugas, waktu belajar, dan habit.
- **Aksi cepat** membuka form tugas, memulai fokus, mencatat aktivitas, atau mengisi review harian.
- **Agenda hari ini** menggabungkan jadwal, aktivitas, dan tenggat.
- **Insight** menyoroti pola kecil yang bisa ditindaklanjuti, bukan menghakimi.
- Jika beberapa hari tidak ada aktivitas, muncul tawaran **restart ringan**: satu tugas, satu habit, atau satu sesi belajar.

## Tasks

Tampilan: Hari ini, Mendatang, Lewat tenggat, Semua, Backlog, Selesai, Kanban, dan Kalender.

- **Prioritas**: critical, high, medium, low.
- **Status**: backlog, todo, in progress, completed.
- **Estimasi vs aktual**: isi estimasi saat membuat tugas; durasi aktual dapat diisi saat menyelesaikan atau lewat focus timer.
- **Subtask & tag**: pecah pekerjaan dan beri label.
- **Recurrence**: harian, mingguan, bulanan. Saat tugas berulang diselesaikan, salinan berikutnya dibuat otomatis.
- **Reschedule**: ubah deadline kapan saja. Riwayat perubahan tersimpan, tidak ada penalti.
- **Kanban**: seret kartu antar kolom.
- **Arsip**: sembunyikan tugas tanpa menghapus riwayat.

## Activity Tracker

Dua cara mencatat:

1. **Timer** — isi nama aktivitas, klasifikasi, kategori/tugas (opsional), lalu mulai. Timer berjalan di latar belakang.
2. **Catat manual** — isi waktu mulai, durasi/waktu selesai, dan klasifikasi.

Klasifikasi: **produktif**, **belajar**, **istirahat**, **leisure**, **pribadi**. Waktu belajar dihitung sebagai produktif di analitik, tetapi tetap dilacak terpisah.

## Focus

Mode: **Pomodoro**, **Custom**, **Short break**, **Long break**, **Bebas**.

- Kaitkan sesi ke tugas agar durasi aktual otomatis ditambahkan.
- Niat sesi (opsional) membantu mengingat tujuan.
- Sesi selesai otomatis dicatat sebagai aktivitas; istirahat dicatat sebagai klasifikasi break.
- Setelah sesi berakhir, muncul ringkasan berisi durasi, tugas, status penyelesaian, dan catatan.
- Membatalkan sesi tidak menghasilkan catatan dan tidak ada penalti.
- Durasi default diatur di Settings.

## Habits

- Check-in harian dengan satu klik.
- Target mingguan fleksibel (1–7×), bukan kewajiban harian.
- **Konsistensi 7/30/90 hari** menghitung hari yang benar-benar tercatat dibanding kesempatan yang ada.
- **Streak** hanya informasi. Jika putus, satu check-in sudah memulai lagi.
- Tampilan minggu/bulan memudahkan melihat pola, bukan menghakimi.
- Habit dapat diarsipkan; riwayat tetap tersimpan.

## Calendar

- Tampilan **bulan** dan **minggu**.
- Jadwal kuliah dibuat dari Learning dan muncul otomatis setiap minggu.
- Tambahkan blok belajar, istirahat, atau agenda pribadi.
- Tenggat tugas muncul di tanggalnya dan bisa dibuka langsung.
- Klik ganda tanggal untuk menambah jadwal cepat.

## Learning

### Courses
- Nama, kode, dosen, semester, warna, dan catatan.
- Jadwal mingguan (hari, jam, ruangan) otomatis tampil di Calendar.
- Catat **materi yang dipelajari**: tanggal, menit belajar, tingkat pemahaman 0–5, dan catatan.
- Progres tugas terkait terlihat di kartu mata kuliah.

### Skills & roadmap
- Kelompokkan skill per roadmap (mis. Data Engineering, Problem Solving).
- Level saat ini → level target dan progress manual.
- Tambahkan resource (judul + URL) dan task roadmap.
- Waktu latihan dihitung dari aktivitas yang dikaitkan ke skill.

## Projects

- Status: planning, active, paused, completed, archived.
- Milestone dengan tanggal dan status.
- Progres dihitung dari tugas yang selesai dan milestone.
- Tech stack disimpan sebagai daftar dipisah koma.
- Tugas terkait tetap tersimpan jika proyek dihapus.

## Analytics

- **Harian**: 7/30/90 hari terakhir.
- **Mingguan**: agregasi 8 minggu.
- **Bulanan**: bulan berjalan/terpilih, termasuk ringkasan Learning, Projects, dan status tugas.
- **Distribusi waktu** per klasifikasi.
- **Rencana vs aktual** memakai estimasi dan durasi aktual tugas.
- **Reality check** 30 hari menunjukkan rata-rata estimasi vs aktual.
- **Review mingguan** berisi enam pertanyaan: apa yang berjalan baik, apa yang tidak, ke mana waktu pergi, apa yang perlu dihentikan, apa yang perlu dilanjutkan, dan prioritas minggu depan.
- Insight bersifat saran. Angka rendah berarti data belum banyak, bukan usaha yang kurang.

## Settings

- **Profil & tampilan** — nama dan tema gelap/terang.
- **Target & kapasitas** — target belajar, tugas, habit, kapasitas harian, dan batas hari untuk saran restart.
- **Timer fokus** — durasi pomodoro dan istirahat.
- **Minggu & notifikasi** — awal minggu (Senin/Minggu) dan notifikasi desktop.
- **Data & backup**:
  - **Export JSON** — seluruh tabel dalam satu file.
  - **Export CSV** — tugas, aktivitas, sesi fokus, habit, log habit, ringkasan harian.
  - **Backup database** — salinan file SQLite.
  - **Restore backup** — ganti data dari file `.db` (dibuat salinan pengaman otomatis).
  - **Import JSON** — pulihkan dari export sebelumnya.
  - **Reset** — hapus data pengguna, pertahankan kategori dan pengaturan.

## Tips menjaga konsistensi

- Pilih satu tugas terpenting, bukan daftar panjang.
- Catat aktivitas setelah selesai, bukan menunggu sempurna.
- Gunakan estimasi kasar; analytics akan membantumu menyesuaikan.
- Review mingguan cukup 5–10 menit.
- Jika tertinggal beberapa hari, mulai dari satu hal kecil. Dashboard akan menawarkan jalan masuk kembali.
