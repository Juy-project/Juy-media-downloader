# Juy Media Downloader

Web publik untuk mencari dan mengunduh video/gambar dari link langsung atau media publik di halaman web.

Live: https://juy-project.github.io/juy-media-downloader/

Catatan: pemindaian halaman bergantung izin CORS situs tujuan. Konten DRM, berbayar, privat, atau butuh login tidak dibypass.

## Backend Worker (untuk situs tanpa CORS seperti Supmedia/Arsiplay)
`worker.js` adalah backend Cloudflare Worker: deploy file itu, lalu isi `API_BASE` di `index.html` dengan URL Worker. Tanpa backend, browser tidak bisa membaca halaman Supmedia karena CORS.
