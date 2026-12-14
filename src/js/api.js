// Pembungkus AniList GraphQL API (https://anilist.gitbook.io/anilist-apiv2-docs)
// Tanpa API key. Semua respons dinormalisasi supaya UI tidak bergantung pada bentuk data API.
const ENDPOINT = 'https://graphql.anilist.co';
const TIMEOUT_MS = 12000;
const memory = new Map();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readCache(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = sessionStorage.getItem('av:' + key);
    if (raw) {
      const data = JSON.parse(raw);
      memory.set(key, data);
      return data;
    }
  } catch { /* abaikan */ }
  return null;
}

function writeCache(key, data) {
  memory.set(key, data);
  try { sessionStorage.setItem('av:' + key, JSON.stringify(data)); } catch { /* storage penuh */ }
}

async function gql(query, variables = {}, retries = 2) {
  const key = JSON.stringify([query, variables]);
  const cached = readCache(key);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
  } catch (err) {
    throw new Error(
      err.name === 'AbortError'
        ? 'Server terlalu lama merespons. Cek koneksi lalu coba lagi.'
        : 'Tidak bisa terhubung ke server. Cek koneksi internet.'
    );
  } finally {
    clearTimeout(timer);
  }

  // Terkena rate limit: tunggu lalu coba lagi
  if (res.status === 429 && retries > 0) {
    const wait = Number(res.headers.get('Retry-After')) || 2;
    await sleep(Math.min(wait, 10) * 1000);
    return gql(query, variables, retries - 1);
  }
  if (res.status === 404) throw new Error('Data tidak ditemukan.');
  if (!res.ok) throw new Error(`Gagal memuat data (kode ${res.status}).`);

  const json = await res.json();
  if (json.errors?.length) throw new Error('Data tidak ditemukan atau permintaan ditolak.');

  writeCache(key, json.data);
  return json.data;
}

// ---------- Normalisasi ----------
const STATUS_ID = {
  FINISHED: 'Selesai tayang',
  RELEASING: 'Sedang tayang',
  NOT_YET_RELEASED: 'Belum tayang',
  CANCELLED: 'Dibatalkan',
  HIATUS: 'Hiatus',
};

const FORMAT_LABEL = { TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music' };

function dateStr(d) {
  if (!d?.year) return null;
  return [d.day, d.month, d.year].filter(Boolean).join('/');
}

function cleanText(html = '') {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalize(m) {
  const start = dateStr(m.startDate);
  const end = dateStr(m.endDate);
  const rank = m.rankings?.find((r) => r.type === 'RATED' && r.allTime)?.rank;
  return {
    id: m.id,
    title: m.title?.english || m.title?.romaji || 'Tanpa judul',
    titleJp: m.title?.native || '',
    poster: m.coverImage?.extraLarge || m.coverImage?.large || '',
    score: m.averageScore ? m.averageScore / 10 : null,
    type: FORMAT_LABEL[m.format] || m.format || null,
    year: m.seasonYear || m.startDate?.year || null,
    episodes: m.episodes || null,
    // khusus detail
    genres: m.genres || [],
    synopsis: cleanText(m.description || ''),
    status: STATUS_ID[m.status] || m.status || null,
    duration: m.duration ? `${m.duration} menit/ep` : null,
    aired: start ? (end && end !== start ? `${start} - ${end}` : start) : null,
    studios: (m.studios?.nodes || []).map((s) => s.name),
    rank: rank || null,
    trailerId: m.trailer?.site === 'youtube' ? m.trailer.id : null,
    url: m.siteUrl || '',
  };
}

// ---------- Query ----------
const LIST_QUERY = `
query ($page: Int, $perPage: Int, $search: String, $genre: String, $sort: [MediaSort]) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { total hasNextPage }
    media(type: ANIME, search: $search, genre: $genre, sort: $sort, isAdult: false) {
      id
      title { romaji english native }
      coverImage { large extraLarge }
      averageScore format seasonYear episodes
      startDate { year }
    }
  }
}`;

const DETAIL_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    title { romaji english native }
    coverImage { large extraLarge }
    description(asHtml: false)
    genres averageScore episodes status format duration seasonYear siteUrl
    startDate { year month day }
    endDate { year month day }
    studios(isMain: true) { nodes { name } }
    trailer { id site }
    rankings { rank type allTime }
    isAdult
  }
}`;

const GENRE_QUERY = `query { GenreCollection }`;

export async function getAnimeList({ q = '', genre = '', page = 1, perPage = 24 } = {}) {
  const data = await gql(LIST_QUERY, {
    page,
    perPage,
    search: q || undefined,
    genre: genre || undefined,
    sort: [q ? 'SEARCH_MATCH' : 'POPULARITY_DESC'],
  });
  return {
    items: data.Page.media.map(normalize),
    hasNext: data.Page.pageInfo.hasNextPage,
    total: data.Page.pageInfo.total,
  };
}

export async function getAnimeDetail(id) {
  const data = await gql(DETAIL_QUERY, { id: Number(id) });
  if (!data.Media || data.Media.isAdult) throw new Error('Data tidak ditemukan.');
  return normalize(data.Media);
}

export async function getGenres() {
  const data = await gql(GENRE_QUERY);
  return data.GenreCollection;
}
