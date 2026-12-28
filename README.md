# Zeitplan

**Zeitplan** (bahasa Jerman, artinya *jadwal*) adalah aplikasi produktivitas
untuk semua kalangan: menulis, merencanakan, dan mengatur **jadwal, catatan,
proyek, dan tugas dalam satu tempat**. Untuk belajar, bekerja, berkarya,
sampai urusan keluarga.

- 💰 Gratis, tanpa iklan, tanpa langganan
- 📱 Android (unduhan APK langsung, **bukan** Play Store / App Store)
- 📥 Unduh APK lewat landing page: https://www.zeitplan.my.id
- 🌐 Landing page: https://www.zeitplan.my.id (kode sumber: https://github.com/aryaxrya/zeitplan-landing-page)
- 👨‍💻 Pengembang: **ARYAXRYA**

## Status: v3.0.0 (Android)

v3.0.0 sudah terdistribusi: APK diunduh dari
[zeitplan.my.id](https://www.zeitplan.my.id), yang mengarah ke file
MediaFire. Zeitplan adalah aplikasi **local-first**: data tersimpan di HP
(AsyncStorage), tanpa server dan tanpa akun wajib. Cocok untuk dipakai
sendiri sehari-hari.

### Yang baru di v3.0.0

- **Tampilan baru Soft Pastel Bento** — latar gradasi lembut, kartu pastel
  membulat (ungu, kuning, hijau, biru, pink), tipografi bersih, dan ikon
  yang diperbarui di seluruh aplikasi
- **Navbar interaktif** — saat menggulir ke bawah, bilah menu memendek
  halus menjadi lingkaran berisi ikon tab aktif; menggulir ke atas
  memanjangkannya lagi. Tekan-tahan lalu geser untuk berpindah tab
- **Tema warna** — mode Terang/Gelap/Sistem plus warna tema preset
  (biru, ungu, pink, hijau, oranye) dan **warna kustom** pilihan sendiri
  (spektrum warna, kecerahan, kode hex); warna otomatis disesuaikan agar
  teks tetap terbaca
- **Smart Weather Card** — kartu cuaca di Beranda (suhu, kondisi,
  kelembapan, angin, prakiraan per jam) dari data terbuka
  [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Kota dipilih manual,
  **tanpa izin lokasi** dan tanpa API key
- **Notifikasi hari penting** — ucapan otomatis di hari nasional dan hari
  besar (Hari Kemerdekaan, Hari Bumi, Natal, Tahun Baru, Idul Fitri, dan
  lainnya) mengikuti kalender tahunan
- **Pusat Notifikasi** — tombol lonceng di Beranda berisi riwayat
  pengingat agenda, tugas, dan ucapan hari penting, terbaru di atas;
  geser untuk menghapus satu per satu, atau hapus semua sekaligus
- **Kategori kustom** — buat kategori sendiri (nama + warna) saat membuat
  atau mengubah agenda/tugas, selain kategori bawaan
- **Statistik mingguan** di Profil — grafik batang tugas selesai 7 hari
  terakhir
- **Dua bahasa** — Bahasa Indonesia (bawaan) dan English, bisa diganti di
  Profil
- **Widget mengikuti tema dan bahasa** — widget layar beranda menyesuaikan
  warna tema, mode gelap/terang, dan bahasa aplikasi
- **Ikon dan splash screen baru**, font **Inter** (OFL-1.1)
- **Streak diperbarui** — animasi api lebih hidup dan tahap tertinggi
  **Inferno** berwarna ungu menyala

### Yang bisa dilakukan

- **Hari Ini** — dashboard: sapaan, kartu cuaca, streak, agenda hari ini,
  ringkasan progres, tugas paling mendesak, dan pengingat
- **Jadwal** — jadwal mingguan (Senin–Minggu) dan kalender bulanan; agenda
  berulang mingguan atau tanggal tertentu, dengan judul, lokasi opsional,
  pesan opsional, jam, kategori (termasuk kustom), dan pengingat per agenda
  (mati, saat dimulai, 5/10/30 menit, 1 jam, 1 hari, atau 1 minggu
  sebelumnya). Tabel mingguan bisa diunduh sebagai gambar PNG atau file
  Excel (.xlsx), lengkap dengan kolom Lokasi dan Pesan
- **Jadwal Bersama** — buat jadwal bersama (nama, agenda, dan tugas
  sendiri), lalu bagikan lewat tautan. Penerima membuka tautan di web
  atau di aplikasi dan melihat salinan jadwalnya; tabelnya bisa diunduh
  sebagai PNG/Excel. **Tautan berisi salinan (snapshot) saat dibuat,
  bukan sinkronisasi langsung** — perubahan pemilik setelah itu tidak
  otomatis muncul di salinan penerima, dan penerima tidak bisa mengubah
  jadwal pemilik
- **Tugas** — tugas dengan deadline (tanggal + jam), prioritas, kategori
  (termasuk kustom), dan sub-tugas; centang tugas dan sub-tugas sinkron
  dua arah. Semua itu bisa diubah lagi di layar ubah tugas
- **Catatan** — catatan bebas + checklist per topik/proyek, bisa disematkan,
  dikunci dengan pola (lupa pola bisa dipulihkan lewat pertanyaan
  keamanan), dan dihapus ke Sampah (pulih dalam 30 hari). Catatan terkunci
  hanya tampil di halaman Catatan Terkunci
- **Streak** — hitung hari beruntun menyelesaikan minimal 1 tugas dalam
  4 tahap mingguan (Minggu 1–4) dengan animasi api, sampai tahap Inferno
  ungu menyala; statistik mingguan ada di Profil
- **Pengingat** — notifikasi agenda sesuai pengaturan per agenda,
  notifikasi tugas H-1 pukul 19:00 dan 1 jam sebelum deadline, ucapan
  hari penting, dan Pusat Notifikasi di Beranda
- **Widget** — widget layar beranda Android berisi agenda dan tugas hari
  ini, mengikuti tema warna, mode gelap/terang, dan bahasa aplikasi
- **Login Google & tamu** — login dengan akun Google, atau masuk sebagai
  tamu dengan nama. Data tiap akun terpisah di HP yang sama
- **Cadangan manual (pindah perangkat)** — karena tidak ada server, pindah
  perangkat memakai file cadangan: buat file cadangan di Penyimpanan &
  Data, simpan/kirim file itu (Drive/WhatsApp/email), lalu pulihkan di HP
  baru setelah login dengan akun yang sama. Foto profil dan foto catatan
  tidak ikut pindah (hanya teks, jadwal, dan tugas). Memulihkan mengganti
  seluruh data akun yang sedang login, jadi simpan file cadangan di tempat
  aman
- **Traktir Admin** — dukung pengembangan lewat QRIS di halaman Tentang

### Privasi & izin

- Semua data tersimpan lokal di HP, tanpa server, tanpa iklan, tanpa
  pelacak/analitik pihak ketiga. Data tidak dijual atau dibagikan.
- Izin aplikasi hanya dua: **notifikasi** dan **foto**. Tidak ada izin
  lokasi, kamera, atau mikrofon — cuaca memakai kota yang dipilih manual.
- Login Google hanya mengambil nama, email, dan foto profil dari akun
  Google; kata sandi hanya dimasukkan di halaman resmi Google.
- Kebijakan privasi lengkap: https://www.zeitplan.my.id/privasi

## Teknologi

- **React Native 0.88 + Expo SDK 58 + TypeScript**, data lokal AsyncStorage
- Font **Inter** (OFL-1.1), ikon Material (Apache-2.0) dan Lucide (ISC)
- Data cuaca terbuka **Open-Meteo** (CC BY 4.0), tanpa API key
- Widget Android native lewat config plugin Expo
  (`plugins/with-zeitplan-widget/`)

## Lisensi & sumber terbuka

Zeitplan berlisensi **MIT** — lihat file [`LICENSE`](LICENSE).
Bebas dipakai, diubah, dan dibagikan, selama pemberitahuan hak cipta
dan lisensi MIT tetap disertakan.

Aturan sumber terbuka yang diterapkan di repo ini:

- **Kode** — semua kode di repo ini berlisensi MIT.
- **Pustaka** — semua dependensi adalah sumber terbuka (mayoritas MIT,
  Apache-2.0, dan sejenisnya). Daftar lengkap beserta sumbernya ada di
  [`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
- **Ikon & font** — tidak ada aset proprietary. Font Inter (OFL-1.1),
  ikon Material dan Lucide (Apache-2.0 / ISC). Logo aplikasi adalah
  karya asli.
- **Data** — tidak ada data contoh di aplikasi; instalasi baru mulai
  kosong. Data cuaca dari Open-Meteo (CC BY 4.0).

## Struktur proyek

```
App.tsx                  Entry point + navigasi 5 tab + navbar interaktif
src/
  types.ts               Tipe data (agenda, tugas, catatan, jadwal bersama)
  lib/theme.ts           Generator palet tema warna + pastel bento
  lib/i18n.ts            Kamus Bahasa Indonesia / English
  lib/dates.ts           Helper tanggal dua bahasa
  lib/weather.ts         Cuaca Open-Meteo (kota manual, tanpa izin lokasi)
  lib/holidays.ts        Hari penting + ucapan tahunan
  lib/notifications.ts   Penjadwalan notifikasi agenda, tugas, hari penting
  lib/notificationInbox.ts  Pusat Notifikasi (riwayat + hapus swipe)
  lib/store.tsx          State + AsyncStorage (simpan lokal, per akun)
  lib/shareCodec.ts      Codec tautan berbagi jadwal (snapshot)
  lib/backup.ts          Cadangan manual (file JSON)
  lib/saveImage.ts       Simpan/bagikan gambar ke galeri
  lib/widgetData.ts      Data widget layar beranda (tema + bahasa)
  lib/excelExport.ts     Export tabel jadwal ke Excel (.xlsx)
  components/ui.tsx      Kartu bento, chip, tombol
  components/WeatherCard.tsx    Smart Weather Card
  components/FlameIcon.tsx      Animasi api streak
  components/CategoryPicker.tsx Pemilih kategori + buat kategori kustom
  screens/               Layar Hari Ini, Jadwal, Tugas, Catatan, Profil,
                         Berbagi Jadwal, Tema, Tentang, Lisensi, dll.
assets/                  Ikon, logo, dan splash aplikasi
plugins/
  with-zeitplan-widget/  Plugin widget Android
```

Kode sumber landing page (zeitplan.my.id) ada di repo terpisah:
https://github.com/aryaxrya/zeitplan-landing-page


## Lisensi

MIT — lihat [`LICENSE`](LICENSE). Hak cipta © 2026 Aryadana Agung Karama.
Pustaka pihak ketiga yang dipakai tercantum di
[`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
