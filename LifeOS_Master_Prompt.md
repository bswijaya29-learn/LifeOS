# LifeOS --- Personal Productivity & Daily Activity Tracker

## Konsep

**LifeOS** adalah aplikasi desktop personal productivity yang berfungsi
sebagai pusat kendali aktivitas sehari-hari. Aplikasi membantu pengguna
merencanakan kegiatan, mencatat aktivitas aktual, mengelola tugas,
membangun kebiasaan, melacak pembelajaran, dan mengevaluasi perkembangan
diri.

Aplikasi ini bukan sekadar To-Do List. Fokus utamanya adalah membantu
pengguna membangun konsistensi melalui pencatatan yang sederhana, data
aktual, dan evaluasi yang realistis.

------------------------------------------------------------------------

# PROJECT MASTER PROMPT

## Personal Productivity, Daily Activity Tracker & Task Management Desktop Application

Bertindaklah sebagai Senior Software Engineer, Desktop Application
Architect, UI/UX Designer, dan Product Designer.

Saya ingin kamu membangun sebuah aplikasi desktop bernama **LifeOS**,
yaitu aplikasi personal productivity yang membantu pengguna mengelola
aktivitas sehari-hari, meningkatkan konsistensi, mengatur waktu,
mengelola tugas, serta mengevaluasi perkembangan dirinya.

Aplikasi ini bukan sekadar To-Do List. Aplikasi harus berfungsi sebagai
pusat kendali kehidupan pribadi pengguna.

Prioritaskan aplikasi yang ringan, responsif, modern, mudah digunakan,
dan memiliki sistem tracking yang benar-benar berguna.

## 1. CORE OBJECTIVES

Aplikasi harus membantu pengguna:

1.  Merencanakan aktivitas harian dan mingguan.
2.  Mencatat aktivitas yang benar-benar dilakukan.
3.  Mengukur waktu belajar dan waktu produktif secara aktual.
4.  Mengelola tugas berdasarkan prioritas dan deadline.
5.  Membangun kebiasaan positif secara bertahap.
6.  Mengidentifikasi penyebab ketidakkonsistenan.
7.  Melacak perkembangan akademik dan kemampuan teknis.
8.  Mengurangi kebiasaan menunda pekerjaan.
9.  Mengevaluasi perkembangan diri setiap minggu dan bulan.

Prinsip utama:

-   Track actual progress, not just planned progress.
-   Consistency over perfection.
-   Small progress is still progress.
-   Never punish users for missing a day.
-   Make it easy to restart after failure.
-   Minimize unnecessary interaction.

## 2. DASHBOARD

Buat dashboard utama yang menampilkan:

### A. Daily Overview

-   Tanggal dan waktu saat ini.
-   Sapaan berdasarkan waktu.
-   Daily progress percentage.
-   Jumlah tugas selesai.
-   Jumlah tugas tersisa.
-   Total waktu produktif hari ini.
-   Total waktu belajar aktual.
-   Habit completion rate.
-   Aktivitas yang sedang berlangsung.

### B. Today's Schedule

Menampilkan timeline kegiatan hari ini:

-   Jadwal kuliah.
-   Waktu belajar mandiri.
-   Pengerjaan tugas.
-   Istirahat.
-   Aktivitas pribadi.

Bedakan aktivitas terjadwal dengan aktivitas yang benar-benar
terlaksana.

### C. Quick Actions

Sediakan tombol:

-   Add Task.
-   Start Focus Session.
-   Log Activity.
-   Add Habit.
-   Daily Review.

### D. Daily Insights

Berikan informasi sederhana seperti:

-   Produktivitas dibandingkan kemarin.
-   Kegiatan yang paling banyak menghabiskan waktu.
-   Tugas yang belum selesai.
-   Kebiasaan yang terlewat.
-   Prioritas utama berikutnya.

## 3. TASK MANAGEMENT

Buat sistem manajemen tugas yang mendukung:

-   Task title.
-   Description.
-   Category.
-   Priority: Critical, High, Medium, Low.
-   Deadline.
-   Estimated duration.
-   Actual duration.
-   Status: Backlog, Todo, In Progress, Completed.
-   Subtasks.
-   Notes.
-   Recurring tasks.
-   Tags.

Kategori default:

1.  Akademik.
2.  Programming.
3.  Data Engineering.
4.  Competition & Hackathon.
5.  Personal Development.
6.  Health & Fitness.
7.  Personal Life.

Sediakan tampilan:

-   List View.
-   Kanban Board.
-   Calendar View.
-   Today View.
-   Upcoming Tasks.
-   Overdue Tasks.

Ketika sebuah tugas tidak selesai, pengguna dapat menjadwalkan ulang
tanpa kehilangan riwayat pengerjaannya.

Jangan otomatis menganggap tugas yang sudah melewati deadline sebagai
tugas yang gagal. Berikan opsi untuk melanjutkan, menjadwalkan ulang,
atau membatalkannya.

## 4. DAILY ACTIVITY TRACKER

Ini merupakan salah satu fitur terpenting.

Pengguna harus bisa mencatat aktivitas yang benar-benar dilakukan.

Setiap aktivitas memiliki:

-   Activity name.
-   Category.
-   Start time.
-   End time.
-   Duration.
-   Productivity classification.
-   Description.
-   Related task (optional).

Contoh:

-   Belajar Database: 09.00--10.30.
-   Mengerjakan project Python: 13.00--14.00.
-   Menonton materi kuliah: 19.00--19.45.
-   Bermain game: 20.00--21.00.

Sediakan:

-   Manual activity logging.
-   Start/Stop activity timer.
-   Activity history.
-   Daily timeline.
-   Activity editing.
-   Activity filtering.

Sistem harus mampu membedakan:

-   Planned time.
-   Actual time.
-   Productive time.
-   Break time.
-   Leisure time.

Jangan menyamakan estimasi waktu dengan waktu aktual.

## 5. FOCUS TIMER

Buat fitur Focus Mode dengan:

-   Pomodoro timer.
-   Custom timer.
-   Short break.
-   Long break.
-   Focus session history.
-   Total focus duration.
-   Task association.

Ketika pengguna memulai focus session, aplikasi harus mencatat aktivitas
secara otomatis.

Ketika sesi berakhir, tampilkan ringkasan:

-   Durasi sesi.
-   Tugas yang dikerjakan.
-   Apakah sesi berhasil diselesaikan.
-   Catatan singkat.

Jangan memaksa pengguna menggunakan teknik Pomodoro. Sediakan opsi sesi
bebas.

## 6. HABIT TRACKER

Buat sistem pelacakan kebiasaan.

Contoh habit:

-   Belajar programming.
-   Membaca buku.
-   Latihan problem solving.
-   Olahraga.
-   Tidur tepat waktu.
-   Mengurangi scrolling media sosial.
-   Review materi kuliah.

Fitur:

-   Daily habit checklist.
-   Weekly habit overview.
-   Monthly habit calendar.
-   Completion rate.
-   Habit history.
-   Streak tracking.

**PENTING:** Jangan menggunakan sistem streak yang terlalu menghukum.

Jika pengguna melewatkan satu hari, jangan membuat seluruh progres
terasa sia-sia. Tampilkan konsistensi dalam periode 7, 30, dan 90 hari.

## 7. ACADEMIC & SKILL DEVELOPMENT TRACKER

Buat modul khusus pengembangan akademik dan kemampuan teknis.

### Academic

-   Daftar mata kuliah.
-   Jadwal perkuliahan.
-   Tugas setiap mata kuliah.
-   Deadline.
-   Materi yang sudah dipelajari.
-   Catatan pemahaman.
-   Riwayat waktu belajar.

### Technical Skills

Buat skill roadmap yang dapat diedit.

Contoh roadmap awal:

**Data Engineering:**

-   Python.
-   SQL.
-   Database Design.
-   Data Structures & Algorithms.
-   ETL / ELT.
-   Data Pipeline.
-   Apache Airflow.
-   Docker.
-   Cloud Fundamentals.
-   Data Warehouse.

**Problem Solving:**

-   Basic Logic.
-   Mathematics.
-   Algorithmic Thinking.
-   Competitive Programming.
-   System Design.

Setiap skill memiliki:

-   Current level.
-   Target level.
-   Learning resources.
-   Learning tasks.
-   Progress percentage.
-   Study hours.
-   Notes.

Jangan mengklaim pengguna sudah menguasai skill hanya karena
menyelesaikan sebuah tugas. Progress harus berdasarkan evaluasi yang
dapat diedit pengguna.

## 8. PROJECT TRACKER

Buat halaman khusus untuk mengelola proyek pribadi dan kompetisi.

Informasi proyek:

-   Project name.
-   Description.
-   Category.
-   Start date.
-   Target date.
-   Status.
-   Technology stack.
-   Milestones.
-   Tasks.
-   Notes.
-   Progress.

Contoh proyek:

-   Data Engineering Portfolio.
-   Python Projects.
-   Rust & C++ Projects.
-   Hackathon Preparation.
-   Personal Website.

Sediakan milestone tracking agar proyek besar dapat dipecah menjadi
pekerjaan kecil.

## 9. ANALYTICS & SELF EVALUATION

Buat halaman statistik yang menampilkan:

### Daily Analytics

-   Total productive hours.
-   Study hours.
-   Completed tasks.
-   Habit completion.
-   Time distribution.

### Weekly Analytics

-   Total waktu belajar.
-   Total waktu produktif.
-   Rata-rata tugas selesai.
-   Aktivitas yang paling sering dilakukan.
-   Hari paling produktif.
-   Perbandingan planned vs actual.

### Monthly Analytics

-   Produktivitas bulanan.
-   Habit consistency.
-   Learning progress.
-   Project progress.
-   Perbandingan dengan bulan sebelumnya.

Gunakan grafik yang mudah dipahami.

Sediakan weekly review dengan pertanyaan:

1.  Apa pencapaian terbaik minggu ini?
2.  Apa yang tidak berhasil?
3.  Mengapa beberapa tugas tidak selesai?
4.  Apa penyebab waktu terbuang?
5.  Apa yang harus diperbaiki minggu depan?
6.  Apa tiga prioritas utama minggu depan?

Berikan insight berdasarkan data aktual, bukan motivasi generik.

## 10. ANTI-PROCRASTINATION SYSTEM

Buat sistem khusus untuk membantu pengguna yang kesulitan menjaga
konsistensi.

### A. Minimum Daily Progress

Pengguna dapat menentukan target minimum harian yang realistis.

Contoh:

-   Belajar minimal 25 menit.
-   Menyelesaikan satu subtask.
-   Membaca minimal 5 halaman.

### B. Task Breakdown

Ketika tugas terlalu besar, sistem mendorong pengguna memecahnya menjadi
pekerjaan kecil.

### C. Restart Mode

Jika pengguna tidak produktif selama beberapa hari, tampilkan mode
pemulihan:

-   Jangan menampilkan pesan yang menyalahkan pengguna.
-   Tampilkan tugas yang masih relevan.
-   Berikan rekomendasi satu pekerjaan kecil.
-   Kurangi beban rencana harian.
-   Bantu pengguna kembali memulai.

### D. Overplanning Warning

Jika terlalu banyak tugas dimasukkan dalam satu hari, berikan peringatan
bahwa kapasitas waktu pengguna terbatas.

### E. Reality Check

Bandingkan estimasi waktu dengan waktu aktual untuk membantu pengguna
memperbaiki perencanaan.

## 11. CALENDAR & SCHEDULING

Buat kalender:

-   Daily.
-   Weekly.
-   Monthly.

Dukung:

-   Recurring schedule.
-   Class schedule.
-   Deadline.
-   Study session.
-   Personal events.

Jadwal harus bisa diedit dan tidak mengharuskan semua aktivitas
dimasukkan secara manual setiap hari.

## 12. UI/UX DESIGN

Gunakan desain desktop modern dan minimalis.

Preferensi desain:

-   Dark mode sebagai default.
-   Sidebar navigation.
-   Clean dashboard.
-   Modern typography.
-   Consistent spacing.
-   Subtle animations.
-   Minimal visual clutter.
-   Responsive desktop layout.

Referensi visual:

-   Linear.
-   Notion.
-   Todoist.
-   TickTick.
-   Modern productivity dashboards.

Hindari:

-   Terlalu banyak warna.
-   Dashboard penuh angka yang tidak berguna.
-   Animasi berlebihan.
-   Terlalu banyak klik untuk mencatat aktivitas.
-   Gamifikasi yang mengganggu produktivitas.

Navigasi utama:

1.  Dashboard.
2.  Tasks.
3.  Activity Tracker.
4.  Focus.
5.  Habits.
6.  Calendar.
7.  Learning.
8.  Projects.
9.  Analytics.
10. Settings.

## 13. TECHNICAL REQUIREMENTS

Bangun aplikasi desktop yang ringan dan dapat berjalan secara lokal.

Prioritaskan:

-   Tauri.
-   Rust.
-   Frontend TypeScript.
-   React.
-   SQLite.

Namun, evaluasi kompatibilitas dan kompleksitas implementasi sebelum
menentukan stack final.

Persyaratan:

-   Offline-first.
-   Local database.
-   Data persistence.
-   Tidak membutuhkan akun atau login.
-   Tidak membutuhkan layanan cloud berbayar.
-   Tidak membutuhkan API key.
-   Tidak mengirim data pribadi ke server eksternal.
-   Backup dan restore database.
-   Export data ke CSV dan JSON.
-   Import data.
-   Reliable error handling.

Target sistem operasi:

-   Linux (prioritas Arch Linux).
-   Windows.

Perhatikan keterbatasan perangkat:

-   RAM 8 GB.
-   CPU Intel generasi lama.
-   Penyimpanan terbatas.

Hindari penggunaan teknologi yang terlalu berat tanpa alasan teknis yang
kuat.

## 14. DATA INTEGRITY

Pastikan:

-   Data tidak hilang ketika aplikasi ditutup.
-   Timer tidak menghasilkan durasi yang salah.
-   Tidak ada aktivitas duplikat akibat kesalahan pencatatan.
-   Relasi database konsisten.
-   Task history tetap tersimpan ketika tugas dijadwalkan ulang.
-   Statistik dihitung dari data aktual.
-   Data dapat dibackup dan dipulihkan.

Gunakan database migration dan validasi input.

## 15. DEVELOPMENT APPROACH

Jangan membangun seluruh fitur sekaligus tanpa perencanaan.

Lakukan tahapan berikut:

### Phase 1: Foundation

-   Project setup.
-   Desktop shell.
-   Database.
-   Navigation.
-   Dashboard.

### Phase 2: Core Productivity

-   Task management.
-   Activity tracking.
-   Focus timer.
-   Calendar.

### Phase 3: Personal Development

-   Habit tracker.
-   Academic tracker.
-   Skill tracker.
-   Project tracker.

### Phase 4: Analytics

-   Daily analytics.
-   Weekly review.
-   Monthly analytics.
-   Productivity insights.

### Phase 5: Reliability & Polish

-   Backup and restore.
-   Import/export.
-   Testing.
-   Performance optimization.
-   UI refinement.
-   Linux and Windows build.

Setiap fase harus dapat dijalankan dan diuji sebelum melanjutkan ke fase
berikutnya.

## 16. EXPECTED DELIVERABLES

Saya mengharapkan:

1.  Aplikasi desktop yang benar-benar berfungsi.
2.  Source code terstruktur dan mudah dikembangkan.
3.  Database schema.
4.  Database migrations.
5.  Dokumentasi instalasi.
6.  Dokumentasi penggunaan.
7.  Automated tests untuk fungsi penting.
8.  Build aplikasi Linux.
9.  Build aplikasi Windows jika environment memungkinkan.

Jangan membuat sekadar UI prototype dengan tombol yang tidak berfungsi.

Setiap fitur yang ditampilkan harus memiliki implementasi nyata atau
diberi label dengan jelas sebagai fitur yang belum tersedia.

## FINAL INSTRUCTION

Sebelum menulis kode:

1.  Analisis kebutuhan aplikasi.
2.  Tentukan arsitektur terbaik.
3.  Buat struktur folder.
4.  Rancang database schema.
5.  Buat roadmap implementasi.
6.  Jelaskan keputusan teknis.

Setelah itu mulai implementasi secara bertahap.

Jangan berhenti setelah membuat desain dashboard.

Prioritas utama adalah aplikasi yang ringan, stabil, benar-benar bisa
digunakan setiap hari, dan membantu pengguna membangun konsistensi
melalui data serta evaluasi nyata.

------------------------------------------------------------------------

# Rekomendasi Urutan Implementasi

Jangan membangun seluruh modul sekaligus. Selesaikan fitur inti sampai
benar-benar dapat digunakan sebelum menambahkan fitur berikutnya.

## Tahap 1 --- MVP (Wajib)

-   [ ] Dashboard harian.
-   [ ] To-Do List dan deadline.
-   [ ] Activity Tracker dengan timer.
-   [ ] Focus Mode.
-   [ ] Calendar.
-   [ ] Daily Review.

## Tahap 2 --- Pengembangan Diri

-   [ ] Habit Tracker.
-   [ ] Academic Tracker.
-   [ ] Skill Roadmap.
-   [ ] Project Tracker.

## Tahap 3 --- Evaluasi dan Keandalan

-   [ ] Weekly Analytics.
-   [ ] Monthly Analytics.
-   [ ] Planned vs Actual.
-   [ ] Anti-Procrastination System.
-   [ ] Backup dan Export.

# Prinsip Produk yang Tidak Boleh Dilupakan

1.  **Jangan sampai aplikasi berubah menjadi pekerjaan tambahan.**
    Mencatat aktivitas harus bisa dilakukan dalam beberapa detik.
2.  **Jangan hanya mengukur berapa banyak tugas selesai.** Ukur juga
    waktu belajar aktual, perkembangan skill, dan kualitas pemahaman.
3.  **Jangan menghukum pengguna ketika gagal konsisten.** Aplikasi harus
    membantu pengguna kembali bekerja, bukan membuatnya merasa bersalah
    karena melewatkan satu hari.
4.  **Utamakan fungsi daripada tampilan.** Dashboard yang indah tetapi
    tombolnya tidak bekerja bukan aplikasi produktivitas.
5.  **Bangun secara bertahap.** MVP yang stabil lebih berguna daripada
    banyak fitur setengah jadi.

Target akhirnya bukan memiliki dashboard yang terlihat produktif.
Targetnya adalah memiliki sistem yang membuat pengguna benar-benar
produktif, bahkan ketika motivasinya sedang tidak ada.
