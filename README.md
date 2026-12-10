# SMAW Simulator V3 — Full 3D Evolution

Simulator bengkel virtual berbahasa Indonesia. Setiap sesi dimulai dengan pemilihan APD, dilanjutkan dengan pengaturan mesin, pengelasan interaktif, dan inspeksi hasil.

## Menjalankan

1. Ekstrak ZIP dan buka terminal di folder `SMAW-V3` yang berisi `index.html`.
2. Jalankan `python -m http.server 8000`. Di Windows, perintah `py -m http.server 8000` juga dapat digunakan.
3. Buka **http://localhost:8000** di peramban modern.

Three.js, model prosedural, tekstur, ikon, font, dan suara tersedia secara lokal. Setelah ZIP diekstrak, server lokal dapat digunakan tanpa sambungan internet. Membuka HTML langsung lewat penjelajah berkas dapat membuat peramban memblokir modul JavaScript.

## Kontrol

| Tahap | Interaksi |
| --- | --- |
| Persiapan APD | Ketuk kartu lalu penanda tubuh, atau seret kartu ke pekerja. Mengetuk kartu yang sama dua kali juga memasangnya. Pilihan jebakan memberi umpan balik dan memengaruhi skor APD. |
| Pengaturan mesin | Pilih plat dan diameter E6013. Seret knob pada model mesin ke atas atau bawah. Knob panel, slider, dan tombol ±5 A mengatur nilai yang sama. |
| Pengelasan | Setelah kamera mendekat, tahan pada tanda MULAI dan geser mengikuti sambungan. Di layar sempit, lepas untuk memusatkan kamera lalu lanjutkan dari ujung rigi. |
| Kamera dan HUD | Pilih sudut pandang di menu Kamera. Reset kamera mengembalikan mode otomatis. Tombol HUD menyembunyikan atau menampilkan informasi latihan. Tombol di kanan atas gambar mengaktifkan layar penuh. |
| Evaluasi | Periksa bentuk rigi, keenam komponen nilai, dan komentar sesi. Ulangi dari pengaturan mesin atau mulai kembali dari APD. |

Menu **Grafis** mengatur kualitas Low, Medium, atau High. Pilihan disimpan di peramban. High memakai bloom jika perangkat mendukung target render warna floating-point. Saat WebGL tidak tersedia, simulator memakai Canvas dari versi referensi.

## Catatan perubahan

- Fondasi HTML yang diunggah tetap menjalankan logika APD, jebakan, pemeriksaan, parameter, suara, pengambilan sampel gerakan, laporan, dan pengulangan. Fungsi `buildEvaluationReport()` dipertahankan utuh.
- Bengkel dibuat dari geometri lokal dengan tekstur permukaan prosedural, penyangga meja, pelat, klem, kabel, loker, perkakas, lampu, dan panel mesin yang menampilkan ampere sesi.
- Karakter memiliki sendi bahu, siku, tangan, pinggang, dan lutut. Perlengkapan mengikuti pilihan APD. Kedua tangan terhubung ke pegangan saat gerakan kerja. Tampilan dekat menampilkan rig tangan dan peralatan.
- Kamera mengikuti urutan bengkel, meja kerja, kedua tangan, dan inspeksi. Raycaster memetakan pointer ke bidang pelat. Pada layar lebar, seluruh sambungan masuk bingkai agar bisa diselesaikan dalam satu tarikan. Di layar sempit, kamera memusatkan kembali ujung rigi ketika sentuhan dilepas.
- Sampel gerakan yang sama menyuplai laporan, cetakan rigi 2D, dan rigi 3D. Lebar serta warna rigi merespons gerakan dan pendinginan. Cahaya busur, percikan, dan asap muncul pada posisi ujung elektroda.
- Satu loop animasi menangani simulasi dan tampilan. Objek berulang memakai instancing. Percikan, asap, dan rigi memiliki kapasitas tetap. Saat tab disembunyikan, loop dan bunyi mesin dihentikan.

## Struktur

```text
SMAW-V3/
  index.html
  README.md
  PENGUJIAN.md
  assets/
    css/         Gaya dasar serta antarmuka V3
    fonts/       Barlow Condensed, DM Sans, dan lisensi OFL
    icons/       Ikon antarmuka dan lisensi Lucide
    vendor/      Three.js 0.160.1, modul pendukung, dan lisensi MIT
    js/
      simulation.js   Alur latihan, audio, evaluasi dan fallback Canvas
      engine.js       Renderer, kamera, input 3D dan pengaturan grafis
      model.js        Geometri, material dan instancing
      workshop.js     Bengkel, meja, pelat dan mesin
      character.js    Karakter, APD, kedua tangan, holder dan kabel
      effects.js      Deposisi rigi, pendinginan, percikan dan asap
      bloom.js        Ekstraksi dan penggabungan pijaran pada preset High
```

Model dan tekstur dibuat oleh modul JavaScript saat aplikasi dibuka. Aplikasi tidak membutuhkan unduhan model eksternal atau alat build.
