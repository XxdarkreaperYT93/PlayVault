const CUSTOM_GAMES_KEY = 'playvault_custom_games';
const FAVORITES_KEY = 'playvault_favorites';

const state = {
  games: [],
  activeCategory: 'All',
  searchQuery: '',
  activeGameId: null,
  favorites: new Set(loadJsonArray(FAVORITES_KEY)),
};

const els = {
  stageSection: document.getElementById('stageSection'),
  stageTitle: document.getElementById('stageTitle'),
  stageMeta: document.getElementById('stageMeta'),
  stageFavBtn: document.getElementById('stageFavBtn'),
  stageReloadBtn: document.getElementById('stageReloadBtn'),
  stageFullscreenBtn: document.getElementById('stageFullscreenBtn'),
  stageCloseBtn: document.getElementById('stageCloseBtn'),
  iframeContainer: document.getElementById('iframeContainer'),
  playFeaturedBtn: document.getElementById('playFeaturedBtn'),
  heroJsonBtn: document.getElementById('heroJsonBtn'),
  heroMediaBtn: document.getElementById('heroMediaBtn'),
  heroMediaMeta: document.getElementById('heroMediaMeta'),
  heroMediaTitle: document.getElementById('heroMediaTitle'),
  categoryTabs: document.getElementById('categoryTabs'),
  searchInput: document.getElementById('searchInput'),
  catalogCount: document.getElementById('catalogCount'),
  gameGrid: document.getElementById('gameGrid'),
  openRequestBtn: document.getElementById('openRequestBtn'),
  requestModalBackdrop: document.getElementById('requestModalBackdrop'),
  closeRequestModalBtn: document.getElementById('closeRequestModalBtn'),
  ackRequestBtn: document.getElementById('ackRequestBtn'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  jsonCodeOutput: document.getElementById('jsonCodeOutput'),
  viewJsonBtn: document.getElementById('viewJsonBtn'),
  downloadJsonBtn: document.getElementById('downloadJsonBtn'),
  copyJsonBtn: document.getElementById('copyJsonBtn'),
  modalDownloadBtn: document.getElementById('modalDownloadBtn'),
};

function loadJsonArray(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify([...state.favorites]));
}

function isSafeIframeSrc(src) {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed, window.location.href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildSafeIframeElement(iframeHtml, fallbackTitle) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(iframeHtml || ''), 'text/html');
  const parsedFrame = doc.querySelector('iframe');
  if (!parsedFrame) return null;

  const src = parsedFrame.getAttribute('src') || '';
  if (!isSafeIframeSrc(src)) return null;

  const frame = document.createElement('iframe');
  frame.src = src;
  frame.title = parsedFrame.getAttribute('title') || fallbackTitle || 'Unblocked Game';
  frame.setAttribute('allowfullscreen', '');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.setAttribute('loading', 'eager');

  const allowAttr = parsedFrame.getAttribute('allow');
  frame.setAttribute(
    'allow',
    allowAttr || 'autoplay; fullscreen; gamepad; keyboard-map *; clipboard-write'
  );

  const scrollingAttr = parsedFrame.getAttribute('scrolling');
  if (scrollingAttr) {
    frame.setAttribute('scrolling', scrollingAttr);
  }

  const resolved = new URL(src, window.location.href);
  if (resolved.origin !== window.location.origin) {
    const sandboxAttr = parsedFrame.getAttribute('sandbox');
    frame.setAttribute(
      'sandbox',
      sandboxAttr ||
        'allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-scripts allow-same-origin allow-downloads'
    );
  }
  return frame;
}

function renderCustomSvgCover(game) {
  if (game.id === 'ragdoll-archers' || game.category === 'Action') {
    return `
      <div class="card-cover-fallback">
        <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
          <circle cx="164" cy="80" r="42" fill="#1e293b" stroke="#f8fafc" stroke-width="5"/>
          <circle cx="164" cy="80" r="26" fill="#0f172a" stroke="#f59e0b" stroke-width="5"/>
          <circle cx="164" cy="80" r="10" fill="#ef4444"/>
          <line x1="42" y1="80" x2="156" y2="80" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
          <polygon points="164,80 148,72 152,80 148,88" fill="#f8fafc"/>
          <path d="M56 32 Q28 80 56 128" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
          <line x1="56" y1="32" x2="56" y2="128" stroke="rgba(248,250,252,0.35)" stroke-width="1.5"/>
        </svg>
      </div>
    `;
  }
  return `
    <div class="card-cover-fallback accent-emerald">
      <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
        <rect x="44" y="28" width="152" height="104" rx="10" fill="#0f172a" stroke="rgba(148,163,184,0.28)" stroke-width="2"/>
        <polygon points="108,60 108,100 142,80" fill="#f59e0b"/>
      </svg>
    </div>
  `;
}

function getFilteredGames() {
  const query = state.searchQuery.trim().toLowerCase();
  return state.games.filter((game) => {
    const matchesCategory =
      state.activeCategory === 'All' ||
      (state.activeCategory === 'Favorites' && state.favorites.has(game.id)) ||
      game.category === state.activeCategory;

    if (!matchesCategory) return false;
    if (!query) return true;

    return (
      game.title.toLowerCase().includes(query) ||
      (game.description || '').toLowerCase().includes(query) ||
      (game.controls || '').toLowerCase().includes(query) ||
      (game.category || '').toLowerCase().includes(query)
    );
  });
}

function updateHeroSpotlight() {
  const first = state.games[0];
  if (first) {
    els.playFeaturedBtn.textContent = `Play ${first.title}`;
    els.heroMediaMeta.textContent = `Featured · ${first.category} · ${first.controls || 'Keyboard / Mouse'}`;
    els.heroMediaTitle.textContent = first.title;
  } else {
    els.playFeaturedBtn.textContent = 'Ask jo for more game requests';
    els.heroMediaMeta.textContent = 'JSON Catalog';
    els.heroMediaTitle.textContent = 'Ask jo for more game requests';
  }
}

function renderGames() {
  updateHeroSpotlight();
  const filtered = getFilteredGames();
  els.catalogCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'game' : 'games'}`;

  if (filtered.length === 0) {
    els.gameGrid.innerHTML = '';
    const empty = document.createElement('p');
    empty.className = 'status-message';
    if (state.games.length === 0) {
      empty.textContent = 'No games in the catalog yet. Use "Ask jo for more game requests" to request a game.';
    } else if (state.activeCategory === 'Favorites') {
      empty.textContent = 'No favorite games saved yet. Click the heart button on any game card to pin it here.';
    } else {
      empty.textContent = 'No games matched your current filter.';
    }
    els.gameGrid.appendChild(empty);
    return;
  }

  els.gameGrid.innerHTML = '';
  for (const game of filtered) {
    const isFav = state.favorites.has(game.id);
    const isPlaying = state.activeGameId === game.id;

    const card = document.createElement('article');
    card.className = `game-card${isPlaying ? ' is-playing' : ''}`;

    const coverBtn = document.createElement('button');
    coverBtn.type = 'button';
    coverBtn.className = 'card-cover';
    coverBtn.setAttribute('aria-label', `Launch ${game.title}`);
    coverBtn.addEventListener('click', () => launchGame(game.id));

    if (game.thumbnail) {
      const img = document.createElement('img');
      img.src = game.thumbnail;
      img.alt = `${game.title} cover artwork`;
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.addEventListener('error', () => {
        coverBtn.innerHTML = renderCustomSvgCover(game);
      });
      coverBtn.appendChild(img);
    } else {
      coverBtn.innerHTML = renderCustomSvgCover(game);
    }

    const body = document.createElement('div');
    body.className = 'card-body';

    const head = document.createElement('div');
    head.className = 'card-head';

    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'card-title-btn';
    titleBtn.textContent = game.title;
    titleBtn.addEventListener('click', () => launchGame(game.id));

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `fav-icon-btn${isFav ? ' active' : ''}`;
    favBtn.setAttribute('aria-label', isFav ? `Remove ${game.title} from favorites` : `Favorite ${game.title}`);
    favBtn.innerHTML = isFav ? '♥' : '♡';
    favBtn.addEventListener('click', () => toggleFavorite(game.id));

    head.append(titleBtn, favBtn);

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.textContent = `${game.category} · ${game.controls || 'Keyboard / Mouse'}`;

    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = game.description || 'Playable browser game stored in JSON iframe catalog.';

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = `btn ${isPlaying ? 'btn-secondary is-active' : 'btn-primary'} play-btn`;
    playBtn.textContent = isPlaying ? 'Now Playing' : 'Play Game';
    playBtn.addEventListener('click', () => launchGame(game.id));

    footer.appendChild(playBtn);
    body.append(head, meta, desc, footer);
    card.append(coverBtn, body);
    els.gameGrid.appendChild(card);
  }
}

function updateStageFavButton(gameId) {
  const isFav = state.favorites.has(gameId);
  els.stageFavBtn.textContent = isFav ? 'Favorited' : 'Favorite';
  els.stageFavBtn.classList.toggle('is-active', isFav);
}

function launchGame(gameId) {
  const game = state.games.find((g) => g.id === gameId);
  if (!game) return;

  state.activeGameId = game.id;
  els.stageTitle.textContent = game.title;
  els.stageMeta.textContent = `${game.category} · ${game.controls || 'Keyboard / Mouse'}`;
  updateStageFavButton(game.id);

  els.iframeContainer.innerHTML = '';
  const frameEl = buildSafeIframeElement(game.iframe, game.title);
  if (frameEl) {
    els.iframeContainer.appendChild(frameEl);
  } else {
    const errBox = document.createElement('div');
    errBox.className = 'iframe-error';
    errBox.innerHTML = '<strong>Unable to load iframe</strong><span>This game entry does not contain a valid iframe source URL.</span>';
    els.iframeContainer.appendChild(errBox);
  }

  els.stageSection.classList.remove('hidden');
  renderGames();
  els.stageSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeStage() {
  state.activeGameId = null;
  els.iframeContainer.innerHTML = '';
  els.stageSection.classList.add('hidden');
  renderGames();
}

function toggleFavorite(gameId) {
  if (state.favorites.has(gameId)) state.favorites.delete(gameId);
  else state.favorites.add(gameId);
  saveFavorites();
  if (state.activeGameId === gameId) updateStageFavButton(gameId);
  renderGames();
}

function setCategory(category) {
  state.activeCategory = category;
  els.categoryTabs.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.category === category;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('[data-nav-category]').forEach((link) => {
    link.classList.toggle('active', link.dataset.navCategory === category);
  });
  renderGames();
}

function openRequestModal() {
  els.requestModalBackdrop.classList.remove('hidden');
}

function closeRequestModal() {
  els.requestModalBackdrop.classList.add('hidden');
}

function openJsonModal() {
  els.jsonCodeOutput.textContent = JSON.stringify(state.games, null, 2);
  els.modalBackdrop.classList.remove('hidden');
}

function closeJsonModal() {
  els.modalBackdrop.classList.add('hidden');
}

function downloadCatalogJson() {
  const blob = new Blob([JSON.stringify(state.games, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'games.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function loadGamesCatalog() {
  try {
    let res = await fetch('./games.json');
    if (!res.ok) {
      res = await fetch('./public/games.json');
    }
    if (!res.ok) throw new Error('Failed to load games.json');
    const baseGames = await res.json();
    state.games = Array.isArray(baseGames) ? baseGames : [];
    renderGames();
  } catch {
    els.gameGrid.innerHTML = '<p class="status-message">Could not load games.json. Check that the file is present and valid JSON.</p>';
  }
}

// Event bindings
function handleFeaturedAction() {
  if (state.games.length > 0) launchGame(state.games[0].id);
  else openRequestModal();
}

els.playFeaturedBtn.addEventListener('click', handleFeaturedAction);
els.heroMediaBtn.addEventListener('click', handleFeaturedAction);
els.heroJsonBtn.addEventListener('click', openJsonModal);

els.stageCloseBtn.addEventListener('click', closeStage);
els.stageFavBtn.addEventListener('click', () => {
  if (state.activeGameId) toggleFavorite(state.activeGameId);
});
els.stageReloadBtn.addEventListener('click', () => {
  if (state.activeGameId) launchGame(state.activeGameId);
});
els.stageFullscreenBtn.addEventListener('click', () => {
  const frame = els.iframeContainer.querySelector('iframe');
  if (frame && frame.requestFullscreen) {
    frame.requestFullscreen().catch(() => {});
  }
});

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (btn && btn.dataset.category) setCategory(btn.dataset.category);
});

document.querySelectorAll('[data-nav-category]').forEach((link) => {
  link.addEventListener('click', () => {
    setCategory(link.dataset.navCategory);
  });
});

els.searchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderGames();
});

els.openRequestBtn.addEventListener('click', openRequestModal);
els.closeRequestModalBtn.addEventListener('click', closeRequestModal);
els.ackRequestBtn.addEventListener('click', closeRequestModal);
els.requestModalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.requestModalBackdrop) closeRequestModal();
});

els.viewJsonBtn.addEventListener('click', openJsonModal);
els.closeModalBtn.addEventListener('click', closeJsonModal);
els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop) closeJsonModal();
});

els.downloadJsonBtn.addEventListener('click', downloadCatalogJson);
els.modalDownloadBtn.addEventListener('click', downloadCatalogJson);
els.copyJsonBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(state.games, null, 2));
    els.copyJsonBtn.textContent = 'Copied';
    setTimeout(() => {
      els.copyJsonBtn.textContent = 'Copy JSON';
    }, 1500);
  } catch {
    els.copyJsonBtn.textContent = 'Copy Failed';
  }
});

loadGamesCatalog();
