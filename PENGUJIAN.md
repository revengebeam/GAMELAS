# Pengujian Fase 1

| Pemeriksaan | Hasil |
| --- | --- |
| Chromium desktop dengan WebGL | Perlengkapan dipasang lewat klik dan seret. Pengaturan pelat, elektroda dan ampere berfungsi. WASD dan Spasi menyelesaikan rigi, menampilkan enam bar dan membuka ulang pemilihan APD. |
| Emulasi HP di Chromium | Mode portrait menampilkan “Putar HP” tanpa scroll. Dalam landscape, dua sentuhan independen pada joystick dan BUSUR menyelesaikan latihan hingga hasil. |
| Regresi nilai | Enam komponen dan nilai akhir sama dengan V3 pada 135 kombinasi ketebalan, arus, diameter dan sampel gerak. |
| WebGL dinonaktifkan | Muncul “WebGL terhenti” dan opsi coba lagi. Tombol Main tetap nonaktif. Tidak ada permintaan konteks Canvas 2D. |

## Cek pada perangkat sendiri

1. Buka dalam portrait, putar ke landscape, lalu tekan **Main**. Pada layar lebar, periksa bilah hitam dan posisi tombol terhadap notch.
2. Coba satu jebakan APD, lalu pasang lima APD yang sesuai. Selesaikan satu rigi. Nilai APD seharusnya 85.
3. Sambil menahan BUSUR, gerakkan joystick ke kanan, lalu lepaskan BUSUR di tengah rigi. Endapan harus berhenti. Tahan kembali dan lanjutkan ke ujung kanan.
4. Ganti tab selama busur aktif. Saat kembali, busur harus padam sampai diberi input lagi.
5. Melalui HTTPS, coba gyro dan getaran pada perangkat yang mendukung. Periksa izin sensor saat diminta.

## Batas verifikasi

Pengujian browser otomatis menggunakan Chromium Linux dengan WebGL perangkat lunak. Chrome Android dan Safari iOS pada HP fisik, respons gyro, getaran, lock orientasi serta target 60 FPS PC dan 30 FPS HP masih memerlukan pengukuran pada perangkat nyata.
