import { getAnimeDetail } from './api.js';
import { $, escapeHTML } from './utils.js';

const statusEl = $('#status');
const root = $('#detail');
const id = new URLSearchParams(location.search).get('id');

function stat(label, value) {
  return `<div class="stat"><span class="muted">${label}</span><strong>${escapeHTML(value ?? '-')}</strong></div>`;
}

function render(a) {
  document.title = `${a.title} - AniVerse`;

  root.innerHTML = `
    <div class="detail-grid">
      <img class="detail-poster" src="${a.poster}" alt="Poster ${escapeHTML(a.title)}" />
      <div class="detail-info">
        <h1>${escapeHTML(a.title)}</h1>
        ${a.titleJp ? `<p class="muted">${escapeHTML(a.titleJp)}</p>` : ''}
        <div class="tags">
          ${a.genres.map((g) => `<span class="tag">${escapeHTML(g)}</span>`).join('')}
        </div>
        <div class="stats">
          <div class="stat stat-score"><span>Skor</span><strong>${a.score ? a.score.toFixed(1) : 'N/A'}</strong></div>
          ${stat('Peringkat', a.rank ? `#${a.rank}` : '-')}
          ${stat('Episode', a.episodes)}
          ${stat('Status', a.status)}
          ${stat('Tipe', a.type)}
          ${stat('Tayang', a.aired)}
          ${stat('Studio', a.studios.join(', ') || '-')}
          ${stat('Durasi', a.duration)}
        </div>
        <h2>Sinopsis</h2>
        <p class="synopsis">${escapeHTML(a.synopsis || 'Sinopsis belum tersedia.')}</p>
        <a class="btn" href="${escapeHTML(a.url)}" target="_blank" rel="noopener">Lihat di AniList</a>
      </div>
    </div>
    ${
      a.trailerId
        ? `<section class="trailer"><h2>Trailer</h2>
            <div class="video"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(a.trailerId)}" title="Trailer ${escapeHTML(a.title)}" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>
          </section>`
        : ''
    }`;
}

async function init() {
  if (!id || !/^\d+$/.test(id)) {
    statusEl.innerHTML = '<strong>ID anime tidak valid.</strong>';
    return;
  }
  statusEl.textContent = 'Memuat detail...';
  try {
    const anime = await getAnimeDetail(id);
    statusEl.textContent = '';
    render(anime);
  } catch (err) {
    statusEl.innerHTML = `<strong>${escapeHTML(err.message)}</strong><br /><button class="btn btn-ghost" id="retry">Coba lagi</button>`;
    $('#retry').addEventListener('click', init);
  }
}

init();
