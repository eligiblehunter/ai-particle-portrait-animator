# AI Particle Portrait Animator

Aplikasi web ringan untuk mengubah beberapa foto menjadi animasi generative particle portrait. Dibuat dengan HTML, CSS, JavaScript, dan Canvas agar dapat dicoba dari browser Android tanpa API berbayar.

## Fitur MVP
- Unggah beberapa foto sekaligus.
- Foto diubah menjadi titik partikel berwarna.
- Transisi morphing antar foto, termasuk foto orang yang sama maupun berbeda.
- Atur jumlah partikel, ukuran, kecepatan, dan durasi.
- Efek scatter dan glow pada latar gelap.
- Rekam pratinjau menjadi WebM melalui browser yang mendukung MediaRecorder.

## Menjalankan
Aktifkan GitHub Pages dari Settings → Pages → Deploy from a branch → main → /(root), lalu buka alamat Pages yang diberikan GitHub.

## Ekspor MP4
Browser merekam ke WebM. Untuk mengubahnya menjadi MP4, gunakan FFmpeg:
```bash
ffmpeg -i input.webm -vf "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2" -r 30 -c:v libx264 -pix_fmt yuv420p -movflags +faststart output.mp4
```

## Batasan MVP
Versi ini menggunakan sampling piksel, bukan face recognition atau penyelarasan landmark wajah. Hasil transisi merupakan morph visual antarkumpulan partikel. Foto wajah yang jelas dan pencahayaan baik biasanya memberi hasil lebih baik.

## Privasi
Foto diproses di browser pada perangkat pengguna dan tidak dikirim ke server oleh aplikasi ini.
