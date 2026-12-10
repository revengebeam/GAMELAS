# Bengkel SMAW · Fase 1

Latihan rigi lurus dalam bengkel 3D. Buka **Main**, pasang lima APD pada karakter, atur mesin, lalu gerakkan elektroda virtual sepanjang sambungan dari kiri ke kanan. Di ujung sambungan, lihat rigi, bintang dan enam komponen nilai.

## Main di HP

Buka tautan pratinjau di Chrome atau Safari, putar HP mendatar, lalu ketuk **Main**. Saat memilih APD, seret ikon ke bagian tubuh atau ketuk ikon lalu ketuk tanda **+**. Saat mengelas, tahan **BUSUR** dengan ibu jari kanan sambil menggeser joystick kiri ke kanan. Geser area bengkel dengan jari lain untuk memutar kamera.

Tombol roda gigi membuka pengaturan grafis, suara, layar penuh dan gyro. Untuk gyro, buka melalui HTTPS dan beri izin bila diminta. Posisi awal HP menjadi titik netral setiap kali latihan dilanjutkan. Dukungan sensor, getaran, layar penuh dan kunci orientasi mengikuti perangkat serta browser.

## Jalankan dari ZIP

1. Ekstrak ZIP. Buka terminal di folder yang berisi `index.html`.
2. Jalankan `python -m http.server 8000`.
3. Di komputer yang sama, buka `http://localhost:8000`. Untuk HP pada Wi-Fi yang sama, buka alamat IP lokal komputer dengan port 8000, misalnya `http://192.168.1.12:8000`. Ganti angka IP dengan alamat komputer sendiri.

Three.js, font, ikon dan modul disertakan. Server menyajikan file langsung tanpa instalasi paket atau proses build.

## Kontrol PC

| Tindakan | Kontrol |
| --- | --- |
| Pasang APD | Seret ke karakter atau klik ikon lalu tanda + |
| Atur arus | Seret knob mesin ke atas atau bawah, atau gunakan penggeser |
| Gerakkan elektroda | WASD atau tombol panah |
| Nyalakan busur | Tahan Spasi saat bergerak |
| Ikuti sambungan dengan mouse | Tahan klik kiri dan seret dari ujung kiri |
| Putar kamera | Tahan klik kanan dan geser |
| Ulangi latihan | Pilih Ulang di layar hasil |

## Cakupan versi

Fase 1 mencakup arena WebGL 16:9, kontrol PC dan HP, serta satu latihan rigi lurus dengan penilaian V3. Berkas `PENGUJIAN.md` memuat hasil uji dan batas verifikasi. Mekanik busur lanjutan dijadwalkan untuk Fase 2.
