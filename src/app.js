const FAVORITES_KEY = 'playvault_favorites';
const CURVE_COLORS = ['#2d70b3', '#c74440', '#2f7245', '#6042a6', '#fa7e19'];

const state = {
  mode: 'graphing', // 'graphing' | 'playvault'
  games: [],
  activeCategory: 'All',
  searchQuery: '',
  activeGameId: null,
  drawerOpen: true,
  favorites: new Set(loadJsonArray(FAVORITES_KEY)),
  graph: {
    centerX: 0,
    centerY: 0,
    scale: 44,
    dragging: false,
    lastX: 0,
    lastY: 0,
    visibleEquations: new Set(['sine', 'quad']),
  },
};

const els = {
  // Mode shells
  graphingShell: document.getElementById('graphingShell'),
  playvaultShell: document.getElementById('playvaultShell'),
  enterDarkSideBtn: document.getElementById('enterDarkSideBtn'),
  // Graphing mode
  sideDrawer: document.getElementById('sideDrawer'),
  sideTabToggle: document.getElementById('sideTabToggle'),
  sideTabArrow: document.getElementById('sideTabArrow'),
  graphView: document.getElementById('graphView'),
  graphCanvas: document.getElementById('graphCanvas'),
  zoomInBtn: document.getElementById('zoomInBtn'),
  zoomOutBtn: document.getElementById('zoomOutBtn'),
  zoomResetBtn: document.getElementById('zoomResetBtn'),
  stageSection: document.getElementById('stageSection'),
  stageTitle: document.getElementById('stageTitle'),
  stageMeta: document.getElementById('stageMeta'),
  stageFavBtn: document.getElementById('stageFavBtn'),
  stageReloadBtn: document.getElementById('stageReloadBtn'),
  stageFullscreenBtn: document.getElementById('stageFullscreenBtn'),
  stageCloseBtn: document.getElementById('stageCloseBtn'),
  iframeContainer: document.getElementById('iframeContainer'),
  categoryTabs: document.getElementById('categoryTabs'),
  searchInput: document.getElementById('searchInput'),
  catalogCount: document.getElementById('catalogCount'),
  gameList: document.getElementById('gameList'),
  brandHome: document.getElementById('brandHome'),
  // PlayVault mode
  pvBrandHome: document.getElementById('pvBrandHome'),
  pvStageSection: document.getElementById('pvStageSection'),
  pvStageTitle: document.getElementById('pvStageTitle'),
  pvStageMeta: document.getElementById('pvStageMeta'),
  pvStageFavBtn: document.getElementById('pvStageFavBtn'),
  pvStageReloadBtn: document.getElementById('pvStageReloadBtn'),
  pvStageFullscreenBtn: document.getElementById('pvStageFullscreenBtn'),
  pvStageCloseBtn: document.getElementById('pvStageCloseBtn'),
  pvIframeContainer: document.getElementById('pvIframeContainer'),
  pvPlayFeaturedBtn: document.getElementById('pvPlayFeaturedBtn'),
  pvHeroMediaBtn: document.getElementById('pvHeroMediaBtn'),
  pvHeroCover: document.getElementById('pvHeroCover'),
  pvHeroMediaMeta: document.getElementById('pvHeroMediaMeta'),
  pvHeroMediaTitle: document.getElementById('pvHeroMediaTitle'),
  pvCategoryTabs: document.getElementById('pvCategoryTabs'),
  pvSearchInput: document.getElementById('pvSearchInput'),
  pvCatalogCount: document.getElementById('pvCatalogCount'),
  pvGameGrid: document.getElementById('pvGameGrid'),
  // Shared Modals
  requestModalBackdrop: document.getElementById('requestModalBackdrop'),
  closeRequestModalBtn: document.getElementById('closeRequestModalBtn'),
  ackRequestBtn: document.getElementById('ackRequestBtn'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  jsonCodeOutput: document.getElementById('jsonCodeOutput'),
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
  frame.title = parsedFrame.getAttribute('title') || fallbackTitle || 'Game Viewport';
  frame.setAttribute('allowfullscreen', '');
  frame.setAttribute(
    'referrerpolicy',
    parsedFrame.getAttribute('referrerpolicy') || 'no-referrer'
  );
  frame.setAttribute('loading', 'eager');

  const allowAttr = parsedFrame.getAttribute('allow');
  frame.setAttribute(
    'allow',
    allowAttr || 'autoplay; fullscreen; camera *; gamepad; keyboard-map *; clipboard-write'
  );

  const scrollingAttr = parsedFrame.getAttribute('scrolling');
  if (scrollingAttr) {
    frame.setAttribute('scrolling', scrollingAttr);
  }

  const resolved = new URL(src, window.location.href);
  if (resolved.origin !== window.location.origin) {
    const sandboxAttr = parsedFrame.getAttribute('sandbox');
    if (sandboxAttr) {
      frame.setAttribute('sandbox', sandboxAttr);
    }
  }
  return frame;
}

function renderCustomSvgCover(game) {
  if (!game) {
    return `
      <div class="pv-cover-fallback">
        <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
          <rect x="44" y="28" width="152" height="104" rx="10" fill="#0f172a" stroke="rgba(148,163,184,0.28)" stroke-width="2"/>
          <polygon points="108,60 108,100 142,80" fill="#f59e0b"/>
        </svg>
      </div>
    `;
  }
  if (game.id === 'ddlc' || game.category === 'Story') {
    return `
      <div class="pv-cover-fallback accent-emerald">
        <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
          <rect x="68" y="22" width="104" height="116" rx="8" fill="#1e293b" stroke="#f8fafc" stroke-width="2.5"/>
          <rect x="68" y="22" width="18" height="116" rx="4" fill="#f59e0b"/>
          <line x1="100" y1="52" x2="154" y2="52" stroke="rgba(248,250,252,0.55)" stroke-width="3" stroke-linecap="round"/>
          <line x1="100" y1="72" x2="146" y2="72" stroke="rgba(148,163,184,0.45)" stroke-width="3" stroke-linecap="round"/>
          <line x1="100" y1="92" x2="138" y2="92" stroke="rgba(148,163,184,0.45)" stroke-width="3" stroke-linecap="round"/>
          <polygon points="148,22 148,50 156,43 164,50 164,22" fill="#ef4444"/>
        </svg>
      </div>
    `;
  }
  if (game.id === 'tag-game' || game.category === 'Arcade') {
    return `
      <div class="pv-cover-fallback">
        <svg viewBox="0 0 240 160" width="100%" height="100%" aria-hidden="true">
          <rect x="26" y="114" width="188" height="14" rx="4" fill="#1e293b"/>
          <rect x="64" y="76" width="56" height="10" rx="4" fill="#334155"/>
          <rect x="136" y="54" width="56" height="10" rx="4" fill="#334155"/>
          <rect x="78" y="48" width="24" height="24" rx="5" fill="#10b981"/>
          <rect x="150" y="26" width="24" height="24" rx="5" fill="#f59e0b"/>
          <polygon points="162,10 156,20 168,20" fill="#ef4444"/>
        </svg>
      </div>
    `;
  }
  if (game.id === 'ragdoll-archers' || game.category === 'Action') {
    return `
      <div class="pv-cover-fallback">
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
    <div class="pv-cover-fallback accent-emerald">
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

function renderGraphingList(filtered) {
  els.catalogCount.textContent = String(filtered.length);
  if (filtered.length === 0) {
    els.gameList.innerHTML = '';
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      state.games.length === 0
        ? 'No games in catalog yet.'
        : state.activeCategory === 'Favorites'
          ? 'No saved games yet.'
          : 'No matching entries found.';
    els.gameList.appendChild(empty);
    return;
  }

  els.gameList.innerHTML = '';
  filtered.forEach((game, idx) => {
    const isFav = state.favorites.has(game.id);
    const isPlaying = state.activeGameId === game.id;
    const color = CURVE_COLORS[idx % CURVE_COLORS.length];

    const row = document.createElement('div');
    row.className = `expr-row${isPlaying ? ' is-playing' : ''}`;

    const gutter = document.createElement('div');
    gutter.className = 'expr-gutter';
    gutter.innerHTML = `
      <span class="expr-num">${idx + 1}</span>
      <span class="expr-curve-icon" style="border-color: ${color}" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none">
          <path d="M2 12 C5 3, 11 13, 14 4" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </span>
    `;

    const body = document.createElement('div');
    body.className = 'expr-body';

    const launchBtn = document.createElement('button');
    launchBtn.type = 'button';
    launchBtn.className = 'expr-launch';
    launchBtn.addEventListener('click', () => launchGame(game.id));

    const titleEl = document.createElement('span');
    titleEl.className = 'expr-title';
    titleEl.textContent = game.title;

    const metaEl = document.createElement('span');
    metaEl.className = 'expr-meta';
    metaEl.textContent = `${game.category} · ${game.controls || 'Keyboard / Mouse'}`;

    launchBtn.append(titleEl, metaEl);

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `fav-icon-btn${isFav ? ' active' : ''}`;
    favBtn.setAttribute('aria-label', isFav ? `Remove ${game.title} from saved` : `Save ${game.title}`);
    favBtn.textContent = isFav ? '♥' : '♡';
    favBtn.addEventListener('click', () => toggleFavorite(game.id));

    body.append(launchBtn, favBtn);
    row.append(gutter, body);
    els.gameList.appendChild(row);
  });
}

function updatePlayVaultHero() {
  const first = state.games[0];
  if (first) {
    els.pvPlayFeaturedBtn.textContent = `Play ${first.title}`;
    els.pvHeroMediaMeta.textContent = `Featured · ${first.category} · ${first.controls || 'Keyboard / Mouse'}`;
    els.pvHeroMediaTitle.textContent = first.title;
    els.pvHeroCover.outerHTML = renderCustomSvgCover(first).replace('class="pv-cover-fallback', 'id="pvHeroCover" class="pv-cover-fallback');
    els.pvHeroCover = document.getElementById('pvHeroCover');
  } else {
    els.pvPlayFeaturedBtn.textContent = 'Ask jo for more game requests';
    els.pvHeroMediaMeta.textContent = 'JSON Catalog';
    els.pvHeroMediaTitle.textContent = 'Ask jo for more game requests';
  }
}

function renderPlayVaultGrid(filtered) {
  updatePlayVaultHero();
  els.pvCatalogCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'game' : 'games'}`;

  if (filtered.length === 0) {
    els.pvGameGrid.innerHTML = '';
    const empty = document.createElement('p');
    empty.className = 'pv-status-message';
    empty.textContent =
      state.activeCategory === 'Favorites'
        ? 'No favorite games saved yet. Click the heart icon on any game card to pin it here.'
        : 'No games matched your current filter.';
    els.pvGameGrid.appendChild(empty);
    return;
  }

  els.pvGameGrid.innerHTML = '';
  for (const game of filtered) {
    const isFav = state.favorites.has(game.id);
    const isPlaying = state.activeGameId === game.id;

    const card = document.createElement('article');
    card.className = `pv-game-card${isPlaying ? ' is-playing' : ''}`;

    const coverBtn = document.createElement('button');
    coverBtn.type = 'button';
    coverBtn.className = 'pv-card-cover';
    coverBtn.setAttribute('aria-label', `Launch ${game.title}`);
    coverBtn.innerHTML = renderCustomSvgCover(game);
    coverBtn.addEventListener('click', () => launchGame(game.id));

    const body = document.createElement('div');
    body.className = 'pv-card-body';

    const head = document.createElement('div');
    head.className = 'pv-card-head';

    const titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'pv-card-title-btn';
    titleBtn.textContent = game.title;
    titleBtn.addEventListener('click', () => launchGame(game.id));

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `pv-fav-btn${isFav ? ' active' : ''}`;
    favBtn.setAttribute('aria-label', isFav ? `Remove ${game.title} from favorites` : `Favorite ${game.title}`);
    favBtn.textContent = isFav ? '♥' : '♡';
    favBtn.addEventListener('click', () => toggleFavorite(game.id));

    head.append(titleBtn, favBtn);

    const meta = document.createElement('div');
    meta.className = 'pv-card-meta';
    meta.textContent = `${game.category} · ${game.controls || 'Keyboard / Mouse'}`;

    const desc = document.createElement('p');
    desc.className = 'pv-card-desc';
    desc.textContent = game.description || 'Playable browser game stored in JSON catalog.';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = `pv-btn ${isPlaying ? 'pv-btn-secondary is-active' : 'pv-btn-primary'} pv-play-btn`;
    playBtn.textContent = isPlaying ? 'Now Playing' : 'Play Game';
    playBtn.addEventListener('click', () => launchGame(game.id));

    body.append(head, meta, desc, playBtn);
    card.append(coverBtn, body);
    els.pvGameGrid.appendChild(card);
  }
}

function renderGames() {
  const filtered = getFilteredGames();
  renderGraphingList(filtered);
  renderPlayVaultGrid(filtered);
}

function updateStageFavButtons(gameId) {
  const isFav = state.favorites.has(gameId);
  els.stageFavBtn.textContent = isFav ? 'Saved' : 'Save';
  els.stageFavBtn.classList.toggle('is-active', isFav);
  els.pvStageFavBtn.textContent = isFav ? 'Favorited' : 'Favorite';
  els.pvStageFavBtn.classList.toggle('is-active', isFav);
}

function mountIframeInto(container, game) {
  container.innerHTML = '';
  const frameEl = buildSafeIframeElement(game.iframe, game.title);
  if (frameEl) {
    container.appendChild(frameEl);
  } else {
    const errBox = document.createElement('div');
    errBox.className = 'iframe-error';
    errBox.textContent = 'Unable to load this iframe source URL.';
    container.appendChild(errBox);
  }
}

function launchGame(gameId) {
  const game = state.games.find((g) => g.id === gameId);
  if (!game) return;

  state.activeGameId = game.id;
  updateStageFavButtons(game.id);

  const metaLine = `${game.category} · ${game.controls || 'Keyboard / Mouse'}`;
  els.stageTitle.textContent = game.title;
  els.stageMeta.textContent = metaLine;
  els.pvStageTitle.textContent = game.title;
  els.pvStageMeta.textContent = metaLine;

  if (state.mode === 'graphing') {
    els.pvIframeContainer.innerHTML = '';
    els.pvStageSection.classList.add('hidden');
    mountIframeInto(els.iframeContainer, game);
    els.graphView.classList.add('hidden');
    els.stageSection.classList.remove('hidden');
  } else {
    els.iframeContainer.innerHTML = '';
    els.stageSection.classList.add('hidden');
    mountIframeInto(els.pvIframeContainer, game);
    els.pvStageSection.classList.remove('hidden');
    els.pvStageSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  renderGames();
}

function closeStage() {
  state.activeGameId = null;
  els.iframeContainer.innerHTML = '';
  els.pvIframeContainer.innerHTML = '';
  els.stageSection.classList.add('hidden');
  els.pvStageSection.classList.add('hidden');
  if (state.mode === 'graphing') {
    els.graphView.classList.remove('hidden');
    drawGraph();
  }
  renderGames();
}

function switchMode(nextMode) {
  if (state.mode === nextMode) return;
  const activeId = state.activeGameId;
  els.iframeContainer.innerHTML = '';
  els.pvIframeContainer.innerHTML = '';
  els.stageSection.classList.add('hidden');
  els.pvStageSection.classList.add('hidden');

  state.mode = nextMode;
  const isPlayVault = nextMode === 'playvault';

  document.body.classList.toggle('is-playvault', isPlayVault);
  els.graphingShell.classList.toggle('hidden', isPlayVault);
  els.playvaultShell.classList.toggle('hidden', !isPlayVault);
  document.title = isPlayVault
    ? 'PlayVault Arcade — Unblocked Browser Games'
    : 'Graphing Calculator — Untitled Graph';

  if (activeId) {
    launchGame(activeId);
  } else if (!isPlayVault) {
    els.graphView.classList.remove('hidden');
    drawGraph();
  } else {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function toggleFavorite(gameId) {
  if (state.favorites.has(gameId)) state.favorites.delete(gameId);
  else state.favorites.add(gameId);
  saveFavorites();
  if (state.activeGameId === gameId) updateStageFavButtons(gameId);
  renderGames();
}

function setCategory(category) {
  state.activeCategory = category;

  els.categoryTabs.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.category === category;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  els.pvCategoryTabs.querySelectorAll('.pv-tab-btn').forEach((btn) => {
    const active = btn.dataset.category === category;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('[data-nav-category]').forEach((link) => {
    link.classList.toggle('active', link.dataset.navCategory === category);
  });

  if (state.mode === 'graphing' && !state.drawerOpen) toggleDrawer(true);
  renderGames();
}

function toggleDrawer(forceState) {
  state.drawerOpen = typeof forceState === 'boolean' ? forceState : !state.drawerOpen;
  els.sideDrawer.classList.toggle('collapsed', !state.drawerOpen);
  els.sideTabToggle.setAttribute('aria-expanded', String(state.drawerOpen));
  els.sideTabArrow.textContent = state.drawerOpen ? '«' : '»';
  setTimeout(drawGraph, 220);
}

// Interactive Coordinate Graphing Canvas
function niceStep(rawStep) {
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

function drawGraph() {
  const canvas = els.graphCanvas;
  if (state.mode !== 'graphing' || !canvas || els.graphView.classList.contains('hidden')) return;
  const rect = canvas.parentElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = rect.width;
  const h = rect.height;
  const { centerX, centerY, scale } = state.graph;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const worldToScreenX = (wx) => w / 2 + (wx - centerX) * scale;
  const worldToScreenY = (wy) => h / 2 - (wy - centerY) * scale;
  const screenToWorldX = (sx) => centerX + (sx - w / 2) / scale;
  const screenToWorldY = (sy) => centerY - (sy - h / 2) / scale;

  const minX = screenToWorldX(0);
  const maxX = screenToWorldX(w);
  const minY = screenToWorldY(h);
  const maxY = screenToWorldY(0);

  const majorStep = niceStep(85 / scale);
  const minorStep = majorStep / 5;

  ctx.strokeStyle = '#f1f3f5';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.floor(minX / minorStep) * minorStep; x <= maxX; x += minorStep) {
    const sx = Math.round(worldToScreenX(x)) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  for (let y = Math.floor(minY / minorStep) * minorStep; y <= maxY; y += minorStep) {
    const sy = Math.round(worldToScreenY(y)) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();

  ctx.strokeStyle = '#dcdfe4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.floor(minX / majorStep) * majorStep; x <= maxX; x += majorStep) {
    const sx = Math.round(worldToScreenX(x)) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
  }
  for (let y = Math.floor(minY / majorStep) * majorStep; y <= maxY; y += majorStep) {
    const sy = Math.round(worldToScreenY(y)) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
  }
  ctx.stroke();

  const originX = worldToScreenX(0);
  const originY = worldToScreenY(0);
  ctx.strokeStyle = '#4b5563';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (originX >= 0 && originX <= w) {
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, h);
  }
  if (originY >= 0 && originY <= h) {
    ctx.moveTo(0, originY);
    ctx.lineTo(w, originY);
  }
  ctx.stroke();

  ctx.fillStyle = '#4b5563';
  ctx.font = '11px "JetBrains Mono", monospace';
  const labelY = Math.min(h - 16, Math.max(14, originY + 14));
  const labelX = Math.min(w - 28, Math.max(8, originX + 6));

  ctx.textAlign = 'center';
  for (let x = Math.floor(minX / majorStep) * majorStep; x <= maxX; x += majorStep) {
    if (Math.abs(x) < majorStep * 0.1) continue;
    ctx.fillText(Number(x.toFixed(4)).toString(), worldToScreenX(x), labelY);
  }

  ctx.textAlign = 'left';
  for (let y = Math.floor(minY / majorStep) * majorStep; y <= maxY; y += majorStep) {
    if (Math.abs(y) < majorStep * 0.1) continue;
    ctx.fillText(Number(y.toFixed(4)).toString(), labelX, worldToScreenY(y) + 4);
  }

  const plotCurve = (fn, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let started = false;
    for (let sx = 0; sx <= w; sx += 2) {
      const wy = fn(screenToWorldX(sx));
      if (!Number.isFinite(wy)) {
        started = false;
        continue;
      }
      const sy = worldToScreenY(wy);
      if (sy < -500 || sy > h + 500) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(sx, sy);
        started = true;
      } else {
        ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();
  };

  if (state.graph.visibleEquations.has('sine')) plotCurve((x) => 2 * Math.sin(x), '#2d70b3');
  if (state.graph.visibleEquations.has('quad')) plotCurve((x) => 0.25 * x * x - 2, '#c74440');
  if (state.graph.visibleEquations.has('cos')) plotCurve((x) => Math.cos(1.5 * x), '#2f7245');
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
    els.gameList.innerHTML = '<p class="empty-state">Could not load games.json.</p>';
    els.pvGameGrid.innerHTML = '<p class="pv-status-message">Could not load games.json.</p>';
  }
}

// Mode switching bindings
els.enterDarkSideBtn.addEventListener('click', () => switchMode('playvault'));
document.querySelectorAll('.enter-graphing-trigger').forEach((btn) => {
  btn.addEventListener('click', () => switchMode('graphing'));
});

// Graphing mode bindings
els.sideTabToggle.addEventListener('click', () => toggleDrawer());
els.brandHome.addEventListener('click', (e) => {
  e.preventDefault();
  closeStage();
});
els.pvBrandHome.addEventListener('click', (e) => {
  e.preventDefault();
  closeStage();
});

els.stageCloseBtn.addEventListener('click', closeStage);
els.pvStageCloseBtn.addEventListener('click', closeStage);

[els.stageFavBtn, els.pvStageFavBtn].forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.activeGameId) toggleFavorite(state.activeGameId);
  });
});

[els.stageReloadBtn, els.pvStageReloadBtn].forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.activeGameId) launchGame(state.activeGameId);
  });
});

els.stageFullscreenBtn.addEventListener('click', () => {
  const frame = els.iframeContainer.querySelector('iframe');
  if (frame && frame.requestFullscreen) frame.requestFullscreen().catch(() => {});
});
els.pvStageFullscreenBtn.addEventListener('click', () => {
  const frame = els.pvIframeContainer.querySelector('iframe');
  if (frame && frame.requestFullscreen) frame.requestFullscreen().catch(() => {});
});

function handlePlayVaultFeatured() {
  if (state.games.length > 0) launchGame(state.games[0].id);
  else openRequestModal();
}

els.pvPlayFeaturedBtn.addEventListener('click', handlePlayVaultFeatured);
els.pvHeroMediaBtn.addEventListener('click', handlePlayVaultFeatured);

els.categoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (btn && btn.dataset.category) setCategory(btn.dataset.category);
});
els.pvCategoryTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.pv-tab-btn');
  if (btn && btn.dataset.category) setCategory(btn.dataset.category);
});

document.querySelectorAll('[data-nav-category]').forEach((link) => {
  link.addEventListener('click', (e) => {
    if (state.mode === 'graphing') e.preventDefault();
    setCategory(link.dataset.navCategory);
  });
});

function handleSearchInput(e) {
  state.searchQuery = e.target.value;
  els.searchInput.value = state.searchQuery;
  els.pvSearchInput.value = state.searchQuery;
  renderGames();
}

els.searchInput.addEventListener('input', handleSearchInput);
els.pvSearchInput.addEventListener('input', handleSearchInput);

document.querySelectorAll('.eq-row').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.eq;
    if (state.graph.visibleEquations.has(key)) {
      state.graph.visibleEquations.delete(key);
      btn.classList.remove('active');
    } else {
      state.graph.visibleEquations.add(key);
      btn.classList.add('active');
    }
    drawGraph();
  });
});

els.zoomInBtn.addEventListener('click', () => {
  state.graph.scale = Math.min(240, state.graph.scale * 1.25);
  drawGraph();
});
els.zoomOutBtn.addEventListener('click', () => {
  state.graph.scale = Math.max(8, state.graph.scale / 1.25);
  drawGraph();
});
els.zoomResetBtn.addEventListener('click', () => {
  state.graph.centerX = 0;
  state.graph.centerY = 0;
  state.graph.scale = 44;
  drawGraph();
});

els.graphCanvas.addEventListener('pointerdown', (e) => {
  state.graph.dragging = true;
  state.graph.lastX = e.clientX;
  state.graph.lastY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!state.graph.dragging) return;
  const dx = e.clientX - state.graph.lastX;
  const dy = e.clientY - state.graph.lastY;
  state.graph.lastX = e.clientX;
  state.graph.lastY = e.clientY;
  state.graph.centerX -= dx / state.graph.scale;
  state.graph.centerY += dy / state.graph.scale;
  drawGraph();
});
window.addEventListener('pointerup', () => {
  state.graph.dragging = false;
});
els.graphCanvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    state.graph.scale = Math.max(8, Math.min(240, state.graph.scale * factor));
    drawGraph();
  },
  { passive: false }
);
window.addEventListener('resize', drawGraph);

// Shared modal bindings
document.querySelectorAll('.open-request-trigger').forEach((btn) => {
  btn.addEventListener('click', openRequestModal);
});
els.closeRequestModalBtn.addEventListener('click', closeRequestModal);
els.ackRequestBtn.addEventListener('click', closeRequestModal);
els.requestModalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.requestModalBackdrop) closeRequestModal();
});

document.querySelectorAll('.view-json-trigger').forEach((btn) => {
  btn.addEventListener('click', openJsonModal);
});
els.closeModalBtn.addEventListener('click', closeJsonModal);
els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop) closeJsonModal();
});

document.querySelectorAll('.download-json-trigger').forEach((btn) => {
  btn.addEventListener('click', downloadCatalogJson);
});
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

drawGraph();
loadGamesCatalog();
