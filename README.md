# AniVerse

Katalog anime sederhana berbasis **Vite + Vanilla JS (HTML, CSS, JS)** yang memakai [AniList GraphQL API](https://anilist.gitbook.io/anilist-apiv2-docs). Tidak perlu API key.

## Fitur

- **Daftar konten**: grid anime populer dengan tombol "Muat lebih banyak"
- **Pencarian**: pencarian judul dengan debounce 500 ms
- **Detail konten**: poster, skor, peringkat, genre, studio, sinopsis, dan trailer
- **Filter genre** (fitur tambahan)
- Loading skeleton, penanganan error + tombol coba lagi, timeout, dan retry otomatis saat kena rate limit
- Responsif (mobile & desktop)

## Teknologi

- HTML, CSS, JavaScript (ES Modules)
- [Vite](https://vitejs.dev) sebagai dev server dan bundler (Node.js)
- AniList GraphQL API

## Cara menjalankan

Pastikan Node.js 18+ sudah terpasang.

```bash
npm install
npm run dev      # buka http://localhost:5173
npm run build    # hasil build ada di folder dist/
```

## Struktur folder

```
aniverse/
├── index.html        # beranda: daftar + pencarian
├── detail.html       # halaman detail (detail.html?id=ID)
├── vite.config.js
├── public/favicon.svg
└── src/
    ├── css/style.css
    └── js/
        ├── api.js     # fetch ke AniList + cache + timeout + retry
        ├── home.js    # daftar, pencarian, filter, load more
        ├── detail.js  # tampilan detail
        └── utils.js
```

## Palet warna

| Warna | Hex |
|---|---|
| Aqua | `#87CBD0` |
| Background | `#232323` |
| Lime | `#A5CC4C` |

## Catatan

AniList membatasi sekitar 90 request per menit. Aplikasi memakai cache (memori + sessionStorage), timeout 12 detik, dan retry otomatis.
