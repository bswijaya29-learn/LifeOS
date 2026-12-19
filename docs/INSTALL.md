# Instalasi & Build

LifeOS adalah aplikasi Electron yang berjalan sepenuhnya lokal. Tidak ada server, akun, atau koneksi internet yang dibutuhkan setelah dependensi terpasang.

## Prasyarat

| Kebutuhan | Versi |
| --- | --- |
| Node.js | 22.5+ (disarankan 24 LTS) |
| npm | 10+ |
| OS | Linux (Arch/Manjaro prioritas) atau Windows 10/11 |
| RAM | 4 GB minimum, 8 GB nyaman |

SQLite memakai modul bawaan Node `node:sqlite`, jadi tidak ada kompilasi native database.

## Linux — Arch / Manjaro

```bash
sudo pacman -S --needed nodejs npm git
```

Library GUI umumnya sudah tersedia di desktop Arch. Jika Electron gagal membuka jendela karena library hilang, pasang paket berikut:

```bash
sudo pacman -S --needed nss libxss libsecret gtk3 libnotify alsa-lib
```

Clone/copy proyek, lalu:

```bash
cd Control_Life
npm ci
npm run dev
```

`npm run dev` menjalankan Vite di port 5173 dan membuka Electron dengan hot reload.

### Build produksi

```bash
npm run build
npm start
```

`npm start` melakukan build ulang lalu membuka aplikasi dari `dist/` dan `dist-electron/`.

### Packaging Linux

```bash
npm run package   # folder portable: release/linux-unpacked/lifeos
npm run dist      # AppImage: release/*.AppImage
```

Jalankan hasil build:

```bash
./release/linux-unpacked/lifeos
```

Jika muncul error sandbox Chromium pada distro tertentu, jalankan untuk pengujian:

```bash
./release/linux-unpacked/lifeos --no-sandbox
```

Untuk penggunaan normal, lebih baik perbaiki izin `chrome-sandbox` atau gunakan AppImage resmi.

### Pasang sebagai aplikasi desktop (sekali klik)

Cara termudah agar LifeOS bisa dibuka hanya dengan klik icon:

```bash
npm run install:app
```

Perintah tersebut akan:

1. membangun AppImage,
2. menyalin aplikasi ke `~/.local/share/lifeos/LifeOS.AppImage`,
3. memasang icon ke `~/.local/share/icons/hicolor/512x512/apps/lifeos.png`,
4. mendaftarkan **LifeOS** di menu aplikasi, dan
5. membuat shortcut **LifeOS** di Desktop.

Setelah selesai, buka LifeOS dari menu aplikasi atau klik dua kali shortcut di Desktop. Tidak perlu membuka terminal lagi.

Jika AppImage sudah ada dan hanya ingin memperbarui shortcut:

```bash
npm run install:desktop
```

Untuk menghapus shortcut dan salinan aplikasi (database tetap aman):

```bash
npm run uninstall:desktop
```

Jika ingin memasang file AppImage dari lokasi lain:

```bash
node scripts/install-desktop.mjs /path/ke/LifeOS-0.1.0.AppImage
```

### Desktop launcher manual (opsional)

Jika tidak ingin memakai script installer, buat sendiri `~/.local/share/applications/lifeos.desktop`:

```ini
[Desktop Entry]
Type=Application
Name=LifeOS
Comment=Personal productivity & activity tracker
Exec="/path/ke/Control_Life/release/linux-unpacked/lifeos"
Icon=/path/ke/Control_Life/build/icon.png
Terminal=false
Categories=Utility;Office;
```

## Windows 10/11

1. Pasang **Node.js LTS** dari <https://nodejs.org> (pilih installer Windows).
2. Buka PowerShell di folder proyek.
3. Jalankan:

```powershell
npm ci
npm run dev
```

Untuk build produksi:

```powershell
npm start
npm run package
```

Untuk installer Windows:

```powershell
npx electron-builder --win nsis
```

Output ada di `release/`. Build Windows sebaiknya dilakukan di Windows; cross-build dari Linux membutuhkan Wine dan tidak selalu stabil.

## Perintah npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Vite + Electron dengan hot reload |
| `npm run typecheck` | TypeScript strict tanpa emit |
| `npm run build` | Typecheck + bundle Electron + build renderer |
| `npm start` | Build lalu jalankan Electron |
| `npm test` | 39 tes otomatis (`node:test` + `tsx`) |
| `npm run smoke` | Render 10 halaman, simpan screenshot, gagal jika ada error renderer |
| `npm run package` | Linux unpacked directory |
| `npm run dist` | Linux AppImage |
| `npm run install:app` | Build AppImage + pasang shortcut menu & Desktop |
| `npm run install:desktop` | Pasang ulang shortcut dari AppImage yang sudah ada |
| `npm run uninstall:desktop` | Hapus shortcut & salinan aplikasi (data tetap aman) |

## Lokasi data

Default:

- Linux: `~/.config/LifeOS/lifeos.db`
- Windows: `%APPDATA%\LifeOS\lifeos.db`

Folder `userData` juga menyimpan backup/export yang kamu pilih lewat dialog.

Override path database (berguna untuk testing atau menyimpan di drive lain):

```bash
LIFEOS_DB_PATH="$HOME/Documents/lifeos.db" npm start
```

PowerShell:

```powershell
$env:LIFEOS_DB_PATH="$env:USERPROFILE\Documents\lifeos.db"; npm start
```

## Update

1. Backup lewat **Settings → Data & backup → Backup database**.
2. Ganti source dengan versi baru.
3. `npm ci`
4. `npm run build`

Migrasi database berjalan otomatis saat aplikasi dibuka. Migrasi tidak menghapus data pengguna.

## Uninstall

Hapus folder proyek/aplikasi. Jika ingin menghapus seluruh data:

- Linux: `rm -rf ~/.config/LifeOS`
- Windows: hapus `%APPDATA%\LifeOS`

Lakukan backup terlebih dahulu jika mungkin masih dibutuhkan.
