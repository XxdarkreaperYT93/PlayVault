const FAVORITES_KEY = 'playvault_favorites';
const CURVE_COLORS = ['#2d70b3', '#c74440', '#2f7245', '#6042a6', '#fa7e19'];

const state = {
  games: [],
  activeCategory: 'All',
  searchQuery: '',
  activeGameId: null,
  drawerOpen: true,
  favorites: new Set(loadJsonArray(FAVORITES_KEY)),
  graph: {
    centerX: 0,
    centerY: 0,
    scale: 44, // pixels per unit
    dragging: false,
    lastX: 0,
    lastY: 0,
    visibleEquations: new Set(['sine', 'quad']),
  },
};

const els = {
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
  brandHome: document.getElementById('brandHome'),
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

function renderGames() {
  const filtered = getFilteredGames();
  els.catalogCount.textContent = String(filtered.length);

  if (filtered.length === 0) {
    els.gameList.innerHTML = '';
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    if (state.games.length === 0) {
      empty.textContent = 'No games in catalog yet. Click "Ask jo for more game requests" to request one.';
    } else if (state.activeCategory === 'Favorites') {
      empty.textContent = 'No saved games yet. Click the heart icon on any row to bookmark it.';
    } else {
      empty.textContent = 'No matching entries found.';
    }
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

function updateStageFavButton(gameId) {
  const isFav = state.favorites.has(gameId);
  els.stageFavBtn.textContent = isFav ? 'Saved' : 'Save';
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
    errBox.textContent = 'Unable to load this iframe source URL.';
    els.iframeContainer.appendChild(errBox);
  }

  els.graphView.classList.add('hidden');
  els.stageSection.classList.remove('hidden');
  renderGames();
}

function closeStage() {
  state.activeGameId = null;
  els.iframeContainer.innerHTML = '';
  els.stageSection.classList.add('hidden');
  els.graphView.classList.remove('hidden');
  renderGames();
  drawGraph();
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
  if (!state.drawerOpen) toggleDrawer(true);
  renderGames();
}

function toggleDrawer(forceState) {
  state.drawerOpen = typeof forceState === 'boolean' ? forceState : !state.drawerOpen;
  els.sideDrawer.classList.toggle('collapsed', !state.drawerOpen);
  els.sideTabToggle.setAttribute('aria-expanded', String(state.drawerOpen));
  els.sideTabArrow.textContent = state.drawerOpen ? '«' : '»';
  setTimeout(drawGraph, 220);
}

// Interactive Desmos-style Coordinate Graphing Canvas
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
  if (!canvas || els.graphView.classList.contains('hidden')) return;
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

  // Minor gridlines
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

  // Major gridlines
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

  // Axes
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

  // Axis tick labels
  ctx.fillStyle = '#4b5563';
  ctx.font = '11px "JetBrains Mono", monospace';
  const labelY = Math.min(h - 16, Math.max(14, originY + 14));
  const labelX = Math.min(w - 28, Math.max(8, originX + 6));

  ctx.textAlign = 'center';
  for (let x = Math.floor(minX / majorStep) * majorStep; x <= maxX; x += majorStep) {
    if (Math.abs(x) < majorStep * 0.1) continue;
    const sx = worldToScreenX(x);
    const label = Number(x.toFixed(4)).toString();
    ctx.fillText(label, sx, labelY);
  }

  ctx.textAlign = 'left';
  for (let y = Math.floor(minY / majorStep) * majorStep; y <= maxY; y += majorStep) {
    if (Math.abs(y) < majorStep * 0.1) continue;
    const sy = worldToScreenY(y);
    const label = Number(y.toFixed(4)).toString();
    ctx.fillText(label, labelX, sy + 4);
  }

  const plotCurve = (fn, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let started = false;
    for (let sx = 0; sx <= w; sx += 2) {
      const wx = screenToWorldX(sx);
      const wy = fn(wx);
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

  if (state.graph.visibleEquations.has('sine')) {
    plotCurve((x) => 2 * Math.sin(x), '#2d70b3');
  }
  if (state.graph.visibleEquations.has('quad')) {
    plotCurve((x) => 0.25 * x * x - 2, '#c74440');
  }
  if (state.graph.visibleEquations.has('cos')) {
    plotCurve((x) => Math.cos(1.5 * x), '#2f7245');
  }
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
  }
}

// Event bindings
els.sideTabToggle.addEventListener('click', () => toggleDrawer());
els.brandHome.addEventListener('click', (e) => {
  e.preventDefault();
  closeStage();
});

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
  link.addEventListener('click', (e) => {
    e.preventDefault();
    setCategory(link.dataset.navCategory);
  });
});

els.searchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderGames();
});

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

drawGraph();
loadGamesCatalog();
