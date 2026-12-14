import { getAnimeList, getGenres } from './api.js';
import { $, debounce, escapeHTML } from './utils.js';

const grid = $('#grid');
const statusEl = $('#status');
const loadMoreBtn = $('#load-more');
const input = $('#search-input');
const form = $('#search-form');
const title = $('#catalog-title');
const count = $('#catalog-count');
const chipsEl = $('#genre-filter');

const state = { q: '', genre: '', page: 1, hasNext: false, loading: false };
let requestId = 0; // mencegah respons lama menimpa respons baru

function cardHTML(a) {
  const score = a.score ? a.score.toFixed(1) : 'N/A';
  const meta = [a.type, a.year, a.episodes ? `${a.episodes} eps` : null].filter(Boolean).join(' • ');
  return `
    <a class="card" href="./detail.html?id=${a.id}" aria-label="${escapeHTML(a.title)}">
      <div class="card-img">
        <img src="${a.poster}" alt="Poster ${escapeHTML(a.title)}" loading="lazy" />
        <span class="badge">${score}</span>
      </div>
      <div class="card-body">
        <h3>${escapeHTML(a.title)}</h3>
        <p class="muted">${escapeHTML(meta) || '-'}</p>
      </div>
    </a>`;
}

function skeletons(n = 8) {
  return Array.from({ length: n }, () => '<div class="card skeleton"><div class="card-img"></div><div class="card-body"><h3>&nbsp;</h3></div></div>').join('');
}

function updateTitle() {
  if (state.q) title.textContent = `Hasil untuk "${state.q}"`;
  else if (state.genre) title.textContent = 'Hasil filter genre';
  else title.textContent = 'Anime populer';
}

async function load({ append = false } = {}) {
  const id = ++requestId;
  state.loading = true;
  statusEl.textContent = '';
  loadMoreBtn.hidden = true;

  if (!append) grid.innerHTML = skeletons();
  else loadMoreBtn.textContent = 'Memuat...';

  try {
    const res = await getAnimeList({ q: state.q, genre: state.genre, page: state.page });
    if (id !== requestId) return;

    // API kadang mengembalikan duplikat antar halaman, buang yang sudah tampil
    const seen = new Set([...grid.querySelectorAll('.card[data-id]')].map((el) => el.dataset.id));
    const items = res.items.filter((a) => !seen.has(String(a.id)));

    const html = items.map(cardHTML).join('');
    if (append) {
      grid.querySelectorAll('.skeleton').forEach((el) => el.remove());
      grid.insertAdjacentHTML('beforeend', html);
    } else {
      grid.innerHTML = html;
    }
    grid.querySelectorAll('.card:not([data-id])').forEach((el) => {
      el.dataset.id = new URL(el.href).searchParams.get('id');
    });

    state.hasNext = res.hasNext;
    const total = res.total;
    count.textContent = total ? `${total.toLocaleString('id-ID')} anime` : '';

    if (!grid.children.length) {
      statusEl.innerHTML = '<strong>Anime tidak ditemukan.</strong><br />Coba kata kunci lain atau hapus filter genre.';
    }
  } catch (err) {
    if (id !== requestId) return;
    if (!append) grid.innerHTML = '';
    statusEl.innerHTML = `<strong>${escapeHTML(err.message)}</strong><br /><button class="btn btn-ghost" id="retry">Coba lagi</button>`;
    $('#retry').addEventListener('click', () => load({ append }));
    state.hasNext = false;
  } finally {
    if (id === requestId) {
      state.loading = false;
      loadMoreBtn.textContent = 'Muat lebih banyak';
      loadMoreBtn.hidden = !state.hasNext;
    }
  }
}

function reset() {
  state.page = 1;
  updateTitle();
  load();
}

// ---- Pencarian ----
const doSearch = debounce(() => {
  const q = input.value.trim();
  if (q === state.q) return;
  state.q = q;
  reset();
}, 500);

input.addEventListener('input', doSearch);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  state.q = input.value.trim();
  reset();
  $('#katalog').scrollIntoView({ behavior: 'smooth' });
});

// ---- Load more ----
loadMoreBtn.addEventListener('click', () => {
  if (state.loading) return;
  state.page += 1;
  load({ append: true });
});

// ---- Filter genre ----
function renderChips(genres) {
  const picked = genres.slice(0, 14);
  chipsEl.innerHTML =
    `<button class="chip active" data-genre="">Semua</button>` +
    picked.map((g) => `<button class="chip" data-genre="${escapeHTML(g)}">${escapeHTML(g)}</button>`).join('');
}

chipsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  chipsEl.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === btn));
  state.genre = btn.dataset.genre;
  reset();
});

async function initGenres() {
  try {
    const res = await getGenres();
    // Ambil genre umum saja (hindari genre dewasa)
    const blocked = ['Hentai', 'Ecchi'];
    renderChips(res.filter((g) => !blocked.includes(g)));
  } catch {
    chipsEl.hidden = true; // fitur tambahan, boleh gagal diam-diam
  }
}

// Mulai: muat daftar dulu, genre menyusul (jeda kecil agar tidak kena rate limit)
load();
setTimeout(initGenres, 400);
