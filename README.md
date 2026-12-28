# Juy Media Downloader

Web tool untuk mencari dan mengunduh video, gambar, dan audio dari link mana saja.

**Live:** https://juy-project.github.io/juy-media-downloader/

## Fitur

- **Link langsung** — Tempel link file media (jpg, png, gif, mp4, webm, mp3, dll) langsung download
- **Scan halaman web** — Otomatis menemukan semua media di halaman publik (gambar, video, audio)
- **YouTube thumbnail** — Ambil thumbnail HD dari video YouTube
- **Lazy-load support** — Deteksi gambar yang pakai lazy loading (data-src, data-lazy-src, dll)
- **Open Graph & meta tags** — Ambil media dari og:image, og:video, twitter:image
- **JSON-LD** — Ekstrak media dari structured data
- **Srcset parsing** — Ambil semua resolusi gambar dari srcset
- **Background images** — Deteksi gambar dari inline CSS background-image
- **Link ke file media** — Scan semua link `<a>` yang mengarah ke file media
- **CORS proxy** — Otomatis pakai proxy untuk melewati blokir CORS
- **Filter** — Filter hasil berdasarkan tipe (video/gambar/audio)
- **Preview** — Tampilkan preview gambar dan video sebelum download
- **Responsive** — Tampilan bagus di desktop dan mobile

## Cara Pakai

1. Buka https://juy-project.github.io/juy-media-downloader/
2. Tempel link video, gambar, atau halaman web
3. Klik "Cari" atau tekan Enter
4. Download media yang ditemukan

## Catatan

- Pemindaian halaman bergantung pada izin CORS dan ketersediaan proxy
- Konten DRM, berbayar, privat, atau butuh login tidak dibypass
- Gunakan untuk konten milikmu atau yang boleh diunduh
