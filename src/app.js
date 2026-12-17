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
  openModalBtn: document.getElementById('openModalBtn'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelModalBtn: document.getElementById('cancelModalBtn'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  tabAddGame: document.getElementById('tabAddGame'),
  tabViewJson: document.getElementById('tabViewJson'),
  addGameForm: document.getElementById('addGameForm'),
  jsonViewerPane: document.getElementById('jsonViewerPane'),
  jsonCodeOutput: document.getElementById('jsonCodeOutput'),
  formError: document.getElementById('formError'),
  viewJsonBtn: document.getElementById('viewJsonBtn'),
  downloadJsonBtn: document.getElementById('downloadJsonBtn'),
  copyJsonBtn: document.getElementById('copyJsonBtn'),
  modalDownloadBtn: document.getElementById('modalDownloadBtn'),
  gameTitleInput: document.getElementById('gameTitleInput'),
  gameCategoryInput: document.getElementById('gameCategoryInput'),
  gameControlsInput: document.getElementById('gameControlsInput'),
  gameIframeInput: document.getElementById('gameIframeInput'),
  gameDescInput: document.getElementById('gameDescInput'),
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

  const resolved = new URL(src, window.location.href);
  if (resolved.origin !== window.location.origin) {
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-pointer-lock');
  }
  return frame;
}

function renderCustomSvgCover(game) {
  const isEmerald = game.accent === 'emerald';
  if (game.id === 'paddle-rally' || isEmerald) {
    return `
      <div class="card-cover-fallback accent-emerald">
        <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
          <line x1="120" y1="16" x2="120" y2="144" stroke="rgba(148,163,184,0.28)" stroke-width="2" stroke-dasharray="6 6"/>
          <rect x="24" y="42" width="10" height="58" rx="4" fill="#10b981"/>
          <rect x="206" y="64" width="10" height="58" rx="4" fill="#f8fafc"/>
          <circle cx="136" cy="72" r="9" fill="#f59e0b"/>
        </svg>
      </div>
    `;
  }
  return `
    <div class="card-cover-fallback">
      <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
        <rect x="74" y="0" width="26" height="52" rx="3" fill="#10b981"/>
        <rect x="74" y="108" width="26" height="52" rx="3" fill="#10b981"/>
        <rect x="156" y="0" width="26" height="72" rx="3" fill="#10b981"/>
        <rect x="156" y="128" width="26" height="32" rx="3" fill="#10b981"/>
        <circle cx="48" cy="80" r="13" fill="#f59e0b"/>
        <circle cx="53" cy="76" r="2.5" fill="#0f172a"/>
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
    els.playFeaturedBtn.textContent = 'Add Game';
    els.heroMediaMeta.textContent = 'JSON Catalog · Ready for Iframe Embeds';
    els.heroMediaTitle.textContent = 'Add Your First Game';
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
      empty.textContent = 'No games in the catalog yet. Click "Add Game" to add an iframe entry, or edit public/games.json.';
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

function openModal(initialTab = 'add') {
  els.modalBackdrop.classList.remove('hidden');
  switchModalTab(initialTab);
}

function closeModal() {
  els.modalBackdrop.classList.add('hidden');
  els.formError.classList.add('hidden');
}

function switchModalTab(tab) {
  const isAdd = tab === 'add';
  els.tabAddGame.classList.toggle('active', isAdd);
  els.tabViewJson.classList.toggle('active', !isAdd);
  els.addGameForm.classList.toggle('hidden', !isAdd);
  els.jsonViewerPane.classList.toggle('hidden', isAdd);
  if (!isAdd) {
    els.jsonCodeOutput.textContent = JSON.stringify(state.games, null, 2);
  }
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

function normalizeIframeInput(rawInput, title) {
  const trimmed = rawInput.trim();
  if (trimmed.toLowerCase().includes('<iframe')) {
    const frame = buildSafeIframeElement(trimmed, title);
    if (!frame) return null;
    return `<iframe src="${frame.getAttribute('src')}" title="${frame.getAttribute('title')}" allow="fullscreen" allowfullscreen loading="lazy"></iframe>`;
  }
  if (isSafeIframeSrc(trimmed)) {
    const safeTitle = title.replace(/"/g, '&quot;');
    return `<iframe src="${trimmed}" title="${safeTitle}" allow="fullscreen" allowfullscreen loading="lazy"></iframe>`;
  }
  return null;
}

async function loadGamesCatalog() {
  try {
    let res = await fetch('./games.json');
    if (!res.ok) {
      res = await fetch('./public/games.json');
    }
    if (!res.ok) throw new Error('Failed to load games.json');
    const baseGames = await res.json();
    const customGames = loadJsonArray(CUSTOM_GAMES_KEY);
    state.games = [...(Array.isArray(baseGames) ? baseGames : []), ...customGames];
    renderGames();
  } catch {
    els.gameGrid.innerHTML = '<p class="status-message">Could not load games.json. Check that the file is present and valid JSON.</p>';
  }
}

// Event bindings
function handleFeaturedAction() {
  if (state.games.length > 0) launchGame(state.games[0].id);
  else openModal('add');
}

els.playFeaturedBtn.addEventListener('click', handleFeaturedAction);
els.heroMediaBtn.addEventListener('click', handleFeaturedAction);
els.heroJsonBtn.addEventListener('click', () => openModal('json'));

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

els.openModalBtn.addEventListener('click', () => openModal('add'));
els.viewJsonBtn.addEventListener('click', () => openModal('json'));
els.closeModalBtn.addEventListener('click', closeModal);
els.cancelModalBtn.addEventListener('click', closeModal);
els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop) closeModal();
});
els.tabAddGame.addEventListener('click', () => switchModalTab('add'));
els.tabViewJson.addEventListener('click', () => switchModalTab('json'));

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

els.addGameForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = els.gameTitleInput.value.trim();
  const category = els.gameCategoryInput.value;
  const controls = els.gameControlsInput.value.trim() || 'Keyboard / Mouse';
  const rawIframe = els.gameIframeInput.value.trim();
  const description = els.gameDescInput.value.trim() || 'Custom iframe game added to the catalog.';

  const normalizedIframe = normalizeIframeInput(rawIframe, title);
  if (!title || !normalizedIframe) {
    els.formError.textContent = 'Please provide a valid title and either an <iframe> tag or a URL starting with / or https://.';
    els.formError.classList.remove('hidden');
    return;
  }

  const newGame = {
    id: `custom-${Date.now()}`,
    title,
    category,
    controls,
    description,
    thumbnail: '',
    iframe: normalizedIframe,
  };

  const customGames = loadJsonArray(CUSTOM_GAMES_KEY);
  customGames.push(newGame);
  localStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(customGames));

  state.games.push(newGame);
  els.addGameForm.reset();
  els.formError.classList.add('hidden');
  closeModal();
  setCategory('All');
  launchGame(newGame.id);
});

loadGamesCatalog();
