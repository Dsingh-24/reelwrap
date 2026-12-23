import './styles/studio.css';
import { findAirport, searchAirports } from './data/airports.js';
import {
  JOURNEY_PRESETS,
  ROUTE_COLORS,
  TRANSPORT_MODES,
  defaultJourneyState,
  findPlace,
  searchDestinations,
  searchOnlinePlace,
} from './data/destinations.js';
import {
  DEFAULT_MONTAGE_STATE,
  DEFAULT_STATS_STATE,
  GLOBE_THEMES,
  TRIP_PRESETS,
} from './data/presets.js';
import { AudioEngine } from './engine/audio.js';
import { clampLat, computeTripStats, distanceKm, formatDuration, kmToMiles, wrapLng } from './engine/geo.js';
import { getLegPathCoords, onRoadRouteLoaded } from './engine/tiles.js';
import {
  buildLegsFromParsed,
  parseGoogleTimelineFiles,
  parsePhotosExif,
} from './engine/importers.js';
import {
  ASPECT_PRESETS,
  detectSupportedFormats,
  exportCanvasVideo,
  exportPngSnapshot,
  pickBestFormat,
  triggerDownload,
} from './engine/recorder.js';
import { TEMPLATES, getTemplate } from './engine/templates.js';

const STORAGE_KEY = 'reelwrap_studio_state_v2';

// ── Inline Crisp SVG Icons (zero icon-library bloat) ──
const ICONS = {
  map: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`,
  globe: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  plane: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>`,
  stats: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-3"/></svg>`,
  film: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/></svg>`,
  play: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l15 8-15 8V4z"/></svg>`,
  pause: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
  restart: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  download: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  image: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
  plus: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4h6v2"/></svg>`,
  up: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
  down: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
  frame: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7V4h3M17 4h3v3M4 17v3h3M17 20h3v-3"/></svg>`,
  music: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
};

function defaultFlightState() {
  const preset = TRIP_PRESETS[0];
  return {
    theme: 'midnight',
    title: preset.title,
    subtitle: preset.subtitle,
    handle: preset.handle,
    units: 'km',
    pace: 'balanced',
    vehicleStyle: 'jet',
    highlightCountries: true,
    showLabels: true,
    showStats: true,
    flights: preset.flights.map((f) => ({ ...f, from: { ...f.from }, to: { ...f.to } })),
  };
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const saved = loadSavedState();

const appState = {
  templateId: saved?.templateId || 'satellite-journey',
  aspectId: saved?.aspectId || '9:16',
  inspectorTab: 'stops',
  showSafeZone: false,
  playing: true,
  speed: 1,
  time: 1.9, // Open directly on a crisp live satellite route frame!
  journey: saved?.journey ? { ...saved.journey, introPhoto: null } : defaultJourneyState(),
  flight: saved?.flight || defaultFlightState(),
  stats: saved?.stats || structuredClone(DEFAULT_STATS_STATE),
  montage: { ...structuredClone(DEFAULT_MONTAGE_STATE) },
};

const audioEngine = new AudioEngine();

let lastFrameMs = performance.now();
let lastCueKey = -2;
let userGlobeOverride = null; // Manual orbit override when paused and dragging
let dragState = null;
let selectedFrom = findAirport('DEL');
let selectedTo = findAirport('NRT');
let jSelectedFrom = findPlace('Luang Prabang');
let jSelectedTo = findPlace('Hanoi');
let jSelectedMode = 'plane';
let showBulkModal = false;
let showExportModal = false;
let showCustomCity = false;
let importModalState = null; // { mode: 'timeline'|'exif', parsed: null, year: '2026', minKm: 80, replace: true, previewLegs: [] }
let exportAbort = null;
let toastTimer = null;

function persistState() {
  try {
    const { introPhoto, ...journeyClean } = appState.journey;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        templateId: appState.templateId,
        aspectId: appState.aspectId,
        journey: journeyClean,
        flight: appState.flight,
        stats: appState.stats,
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

function getActiveTemplateState() {
  if (appState.templateId === 'satellite-journey') return appState.journey;
  if (appState.templateId === 'year-stats') return appState.stats;
  if (appState.templateId === 'beat-montage') return appState.montage;
  return appState.flight;
}

function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  clearTimeout(toastTimer);
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  toastTimer = setTimeout(() => el.remove(), 2400);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatClock(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  const tenths = Math.floor((s % 1) * 10);
  return `${m}:${String(r).padStart(2, '0')}.${tenths}`;
}

// ── Build Base Shell ──
const root = document.getElementById('app');
root.innerHTML = `
  <div class="studio-shell">
    <header class="studio-header">
      <div class="brand">
        <div class="brand-mark">${ICONS.plane}</div>
        <h1 class="brand-name">ReelWrap</h1>
        <span class="brand-tag">OPEN SOURCE</span>
      </div>

      <nav class="template-switcher" id="template-switcher" aria-label="Reel templates">
        ${TEMPLATES.map((tpl) => {
          const icon =
            tpl.id === 'satellite-journey'
              ? ICONS.map
              : tpl.id === 'flight-globe'
              ? ICONS.globe
              : tpl.id === 'year-stats'
              ? ICONS.stats
              : ICONS.film;
          return `<button type="button" class="template-tab ${tpl.id === appState.templateId ? 'active' : ''}" data-tpl="${tpl.id}" title="${escapeHtml(tpl.shortDesc)}">${icon}<span>${tpl.name}</span></button>`;
        }).join('')}
      </nav>

      <div class="header-actions">
        <div class="aspect-group" id="aspect-group" aria-label="Aspect ratio">
          ${Object.values(ASPECT_PRESETS)
            .map(
              (a) =>
                `<button type="button" class="aspect-btn ${a.id === appState.aspectId ? 'active' : ''}" data-aspect="${a.id}" title="${a.name}">${a.label}</button>`
            )
            .join('')}
        </div>
        <button type="button" class="btn btn-primary" id="btn-open-export">
          ${ICONS.download}
          <span>Export Reel</span>
        </button>
      </div>
    </header>

    <main class="studio-body">
      <aside class="inspector" aria-label="Editor inspector">
        <div class="inspector-tabs" id="inspector-tabs"></div>
        <div class="inspector-scroll" id="inspector-body"></div>
      </aside>

      <section class="stage" aria-label="Live reel preview">
        <div class="stage-top-meta">
          <span class="stage-meta-pill" id="meta-resolution">1080 × 1920</span>
          <button type="button" class="stage-meta-btn" id="btn-safezone" title="Toggle Instagram Reels UI safe zones">
            ${ICONS.frame}
            <span>Safe Zone</span>
          </button>
          <button type="button" class="stage-meta-btn" id="btn-snapshot" title="Save current frame as PNG">
            ${ICONS.image}
            <span>Save PNG</span>
          </button>
        </div>

        <div class="canvas-viewport">
          <div class="canvas-frame" id="canvas-frame">
            <canvas id="preview-canvas"></canvas>
            <div class="safezone-overlay hidden" id="safezone-overlay">
              <div class="safezone-top"><span class="safezone-tag">IG Header Safe Zone</span></div>
              <div class="safezone-right"></div>
              <div class="safezone-bottom"><span class="safezone-tag">Caption & Controls Safe Zone</span></div>
            </div>
          </div>
        </div>

        <div class="transport">
          <div class="timeline-track-wrap" id="timeline-scrubber" role="slider" aria-label="Playback timeline" tabindex="0">
            <div class="timeline-rail">
              <div class="timeline-fill" id="timeline-fill"></div>
            </div>
            <div class="timeline-ticks" id="timeline-ticks"></div>
            <div class="timeline-knob" id="timeline-knob"></div>
          </div>
          <div class="transport-controls">
            <div class="transport-left">
              <button type="button" class="play-btn" id="btn-play" title="Play / Pause (Space)">
                ${ICONS.pause}
              </button>
              <button type="button" class="btn btn-ghost btn-icon" id="btn-restart" title="Restart">
                ${ICONS.restart}
              </button>
              <span class="time-readout" id="time-readout">0:00.0 / 0:00.0</span>
            </div>
            <div class="transport-right">
              <span class="leg-readout" id="leg-readout">—</span>
              <button type="button" class="btn btn-sm btn-ghost input-mono" id="btn-speed" title="Playback speed">1×</button>
            </div>
          </div>
        </div>
      </section>
    </main>

    <div id="modal-root"></div>
  </div>
`;

const canvas = document.getElementById('preview-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const canvasFrame = document.getElementById('canvas-frame');
const timelineFill = document.getElementById('timeline-fill');
const timelineKnob = document.getElementById('timeline-knob');
const timelineTicks = document.getElementById('timeline-ticks');
const timeReadout = document.getElementById('time-readout');
const legReadout = document.getElementById('leg-readout');
const btnPlay = document.getElementById('btn-play');
const btnSpeed = document.getElementById('btn-speed');
const metaRes = document.getElementById('meta-resolution');
const inspectorTabsEl = document.getElementById('inspector-tabs');
const inspectorBodyEl = document.getElementById('inspector-body');
const modalRoot = document.getElementById('modal-root');

function updateCanvasResolution() {
  const aspect = ASPECT_PRESETS[appState.aspectId] || ASPECT_PRESETS['9:16'];
  // Preview renders at crisp 720-equivalent scale for buttery 60fps; Export renders full 1080/1920!
  const scaleFactor = 0.67;
  canvas.width = Math.round(aspect.width * scaleFactor);
  canvas.height = Math.round(aspect.height * scaleFactor);
  canvasFrame.className = 'canvas-frame';
  if (aspect.id === '1:1') canvasFrame.classList.add('ratio-1-1');
  if (aspect.id === '16:9') canvasFrame.classList.add('ratio-16-9');
  const tpl = getTemplate(appState.templateId);
  if (tpl.draggable) canvasFrame.classList.add('draggable');
  metaRes.textContent = `${aspect.width} × ${aspect.height}`;
}

function renderTimelineTicks() {
  const tpl = getTemplate(appState.templateId);
  const tl = tpl.getTimeline(getActiveTemplateState());
  timelineTicks.innerHTML = tl.ticks
    .map((p) => `<span class="timeline-tick" style="left:${(p * 100).toFixed(2)}%"></span>`)
    .join('');
}

function setPlaying(val) {
  appState.playing = val;
  btnPlay.innerHTML = val ? ICONS.pause : ICONS.play;
  if (val) {
    userGlobeOverride = null;
    audioEngine.syncStart(appState.time);
  } else {
    audioEngine.syncPause();
  }
}

// ── Inspector Rendering ──
function getTabsForTemplate() {
  if (appState.templateId === 'satellite-journey') {
    return [
      { id: 'stops', label: 'Stops' },
      { id: 'style', label: 'Style' },
      { id: 'audio', label: 'Hook & Audio' },
    ];
  }
  if (appState.templateId === 'flight-globe') {
    return [
      { id: 'routes', label: 'Routes' },
      { id: 'style', label: 'Style' },
      { id: 'audio', label: 'Audio & Text' },
    ];
  }
  if (appState.templateId === 'year-stats') {
    return [
      { id: 'items', label: 'Numbers' },
      { id: 'style', label: 'Style' },
      { id: 'audio', label: 'Audio & Text' },
    ];
  }
  return [
    { id: 'photos', label: 'Photos' },
    { id: 'style', label: 'Style' },
    { id: 'audio', label: 'Audio & Text' },
  ];
}

function renderInspector() {
  const tabs = getTabsForTemplate();
  if (!tabs.some((t) => t.id === appState.inspectorTab)) {
    appState.inspectorTab = tabs[0].id;
  }

  inspectorTabsEl.innerHTML = tabs
    .map(
      (t) =>
        `<button type="button" class="inspector-tab ${t.id === appState.inspectorTab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
    )
    .join('');

  inspectorTabsEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.inspectorTab = btn.dataset.tab;
      renderInspector();
    });
  });

  if (appState.inspectorTab === 'stops') renderJourneyStopsTab();
  else if (appState.inspectorTab === 'routes') renderRoutesTab();
  else if (appState.inspectorTab === 'items') renderStatsItemsTab();
  else if (appState.inspectorTab === 'photos') renderPhotosTab();
  else if (appState.inspectorTab === 'style') renderStyleTab();
  else renderAudioTextTab();
}

function renderJourneyStopsTab() {
  const st = appState.journey;
  const useMiles = st.units === 'mi';
  let totalKm = 0;
  const countries = new Set();
  for (const l of st.legs) {
    const info = getLegPathCoords(l);
    totalKm += info.roadKm || distanceKm(l.from, l.to);
    if (l.from.country) countries.add(l.from.country);
    if (l.to.country) countries.add(l.to.country);
  }
  const totalDisp = Math.round(useMiles ? kmToMiles(totalKm) : totalKm).toLocaleString();

  inspectorBodyEl.innerHTML = `
    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">Auto-Import (100% Local)</h2>
      </div>
      <div class="import-strip">
        <button type="button" class="import-btn" id="btn-import-timeline" title="Import Google Maps Timeline JSON or Takeout files">
          ${ICONS.download}<span>Timeline JSON</span>
        </button>
        <button type="button" class="import-btn" id="btn-import-photos" title="Extract GPS travel path from local 2026 photos">
          ${ICONS.image}<span>Photo GPS</span>
        </button>
      </div>
    </div>

    <div class="section-divider"></div>

    <div class="inspector-section">
      <h2 class="section-title">Journey Presets</h2>
      <div class="chip-row">
        ${JOURNEY_PRESETS.map(
          (p) => `<button type="button" class="chip" data-jpreset="${p.id}">${escapeHtml(p.name)}</button>`
        ).join('')}
      </div>
    </div>

    <div class="route-summary-bar">
      <span><strong>${st.legs.length}</strong> legs</span>
      <span><strong>${countries.size}</strong> countries</span>
      <span><strong id="j-summary-dist">${totalDisp}</strong> ${useMiles ? 'mi' : 'km'}</span>
    </div>

    <div class="inspector-section">
      <h2 class="section-title">Add Travel Leg</h2>
      <div class="airport-adder">
        <div class="field-row">
          <div class="field autocomplete">
            <label class="field-label">From</label>
            <input class="input" id="jac-from" value="${jSelectedFrom ? escapeHtml(jSelectedFrom.city) : ''}" placeholder="Any city or town" autocomplete="off" />
            <div class="autocomplete-list hidden" id="jac-from-list"></div>
          </div>
          <div class="field autocomplete">
            <label class="field-label">To</label>
            <input class="input" id="jac-to" value="${jSelectedTo ? escapeHtml(jSelectedTo.city) : ''}" placeholder="Any city or town" autocomplete="off" />
            <div class="autocomplete-list hidden" id="jac-to-list"></div>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Transport Mode</label>
          <div class="segmented" id="jmode-seg">
            ${TRANSPORT_MODES.map(
              (m) =>
                `<button type="button" data-jmode="${m.id}" class="${jSelectedMode === m.id ? 'active' : ''}">${m.label}</button>`
            ).join('')}
          </div>
        </div>
        <button type="button" class="btn btn-primary" id="btn-add-jleg">${ICONS.plus}<span>Add Stop</span></button>
      </div>
      <p class="helper-note">Road legs (Car, Bus, Train) automatically snap to real highways when online. Type any town name to search worldwide.</p>
    </div>

    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">2026 Journey (${st.legs.length})</h2>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-export-jjson">JSON</button>
      </div>
      <div class="flight-list">
        ${
          st.legs.length === 0
            ? `<p class="helper-note">No stops yet. Pick a preset or add your first stop above.</p>`
            : st.legs
                .map(
                  (l, i) => `
          <div class="flight-item" style="grid-template-columns:18px 1fr auto;gap:7px;">
            <span class="flight-index">${i + 1}</span>
            <div class="flight-main" data-jump-jleg="${i}" title="Jump preview to this leg">
              <div class="flight-codes" style="font-family:var(--font-sans);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;">
                ${escapeHtml(l.from.city)} <span class="flight-arrow">→</span> ${escapeHtml(l.to.city)}
              </div>
              <div class="flight-meta" style="display:flex;align-items:center;gap:6px;margin-top:2px;">
                <select class="select" data-leg-mode="${i}" onclick="event.stopPropagation()" style="padding:1px 4px;font-size:10.5px;width:58px;height:20px;line-height:1;" title="Transport mode">
                  ${TRANSPORT_MODES.map((m) => `<option value="${m.id}" ${l.mode === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}
                </select>
                <span>${escapeHtml(l.to.country || l.from.country || '')}</span>
              </div>
            </div>
            <div class="flight-actions">
              <button type="button" class="btn btn-ghost btn-icon-sm" data-jup="${i}" ${i === 0 ? 'disabled' : ''} title="Move up">${ICONS.up}</button>
              <button type="button" class="btn btn-ghost btn-icon-sm" data-jdown="${i}" ${i === st.legs.length - 1 ? 'disabled' : ''} title="Move down">${ICONS.down}</button>
              <button type="button" class="btn btn-danger-ghost btn-icon-sm" data-jdel="${i}" title="Remove">${ICONS.trash}</button>
            </div>
          </div>`
                )
                .join('')
        }
      </div>
    </div>
  `;

  document.getElementById('btn-import-timeline')?.addEventListener('click', () => {
    importModalState = {
      mode: 'timeline',
      parsed: null,
      loading: false,
      year: '2026',
      minKm: 80,
      replace: true,
      previewLegs: [],
    };
    renderModals();
  });

  document.getElementById('btn-import-photos')?.addEventListener('click', () => {
    importModalState = {
      mode: 'exif',
      parsed: null,
      loading: false,
      year: '2026',
      minKm: 60,
      replace: true,
      previewLegs: [],
    };
    renderModals();
  });

  inspectorBodyEl.querySelectorAll('[data-jpreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = JOURNEY_PRESETS.find((x) => x.id === btn.dataset.jpreset);
      if (!p) return;
      st.hookTitle = p.hookTitle;
      st.legs = p.legs.map((l) => ({ ...l, from: { ...l.from }, to: { ...l.to } }));
      appState.time = 0.9;
      persistState();
      renderTimelineTicks();
      renderJourneyStopsTab();
      showToast(`Loaded "${p.name}"`);
    });
  });

  setupPlaceAutocomplete('jac-from', 'jac-from-list', (p) => {
    jSelectedFrom = p;
  });
  setupPlaceAutocomplete('jac-to', 'jac-to-list', (p) => {
    jSelectedTo = p;
  });

  inspectorBodyEl.querySelectorAll('[data-jmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      jSelectedMode = btn.dataset.jmode;
      inspectorBodyEl.querySelectorAll('[data-jmode]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.getElementById('btn-add-jleg')?.addEventListener('click', () => {
    if (!jSelectedFrom || !jSelectedTo) {
      showToast('Pick valid From & To places');
      return;
    }
    st.legs.push({
      id: `j-${Date.now()}`,
      from: { ...jSelectedFrom },
      to: { ...jSelectedTo },
      mode: jSelectedMode,
      note: '',
    });
    jSelectedFrom = jSelectedTo;
    jSelectedTo = null;
    persistState();
    renderTimelineTicks();
    renderJourneyStopsTab();
    showToast(`Added ${st.legs.at(-1).from.city} → ${st.legs.at(-1).to.city}`);
  });

  inspectorBodyEl.querySelectorAll('[data-jump-jleg]').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.jumpJleg);
      const tl = getTemplate('satellite-journey').getTimeline(st);
      appState.time = tl.introEnd + idx * tl.legDur + 0.9;
    });
  });

  inspectorBodyEl.querySelectorAll('[data-leg-mode]').forEach((sel) => {
    sel.addEventListener('change', () => {
      st.legs[Number(sel.dataset.legMode)].mode = sel.value;
      persistState();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-jup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.jup);
      if (i <= 0) return;
      [st.legs[i - 1], st.legs[i]] = [st.legs[i], st.legs[i - 1]];
      persistState();
      renderJourneyStopsTab();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-jdown]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.jdown);
      if (i >= st.legs.length - 1) return;
      [st.legs[i], st.legs[i + 1]] = [st.legs[i + 1], st.legs[i]];
      persistState();
      renderJourneyStopsTab();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-jdel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      st.legs.splice(Number(btn.dataset.jdel), 1);
      persistState();
      renderTimelineTicks();
      renderJourneyStopsTab();
    });
  });

  document.getElementById('btn-export-jjson')?.addEventListener('click', () => {
    const { introPhoto, ...clean } = st;
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    triggerDownload(blob, 'reelwrap-2026-journey.json');
    showToast('Exported journey JSON');
  });
}

function setupPlaceAutocomplete(inputId, listId, onSelect) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  if (!input || !list) return;

  const paintList = (hits, query) => {
    let html = hits
      .map(
        (d, idx) => `
      <button type="button" class="autocomplete-item" data-hidx="${idx}">
        <span class="ac-left">
          <span class="ac-code" style="width:22px;color:var(--ink-muted);">${escapeHtml(d.iso || '•')}</span>
          <span class="ac-city">${escapeHtml(d.city)}</span>
        </span>
        <span class="ac-country">${escapeHtml(d.country)}</span>
      </button>`
      )
      .join('');

    if (query.trim().length >= 2) {
      html += `<button type="button" class="autocomplete-item" id="${listId}-online" style="border-top:1px solid var(--border-subtle);margin-top:2px;color:var(--accent);">Search world map for "${escapeHtml(query.trim())}"</button>`;
    }
    list.innerHTML = html || `<div style="padding:8px;color:var(--ink-muted);font-size:12px;">Type any town name…</div>`;
    list.classList.remove('hidden');

    list.querySelectorAll('[data-hidx]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const picked = hits[Number(btn.dataset.hidx)];
        if (picked) {
          onSelect(picked);
          input.value = picked.city;
        }
        list.classList.add('hidden');
      });
    });

    document.getElementById(`${listId}-online`)?.addEventListener('mousedown', async (e) => {
      e.preventDefault();
      list.innerHTML = `<div style="padding:8px;color:var(--ink-muted);font-size:12px;">Searching OpenStreetMap…</div>`;
      const online = await searchOnlinePlace(query);
      if (!online.length) {
        list.innerHTML = `<div style="padding:8px;color:var(--ink-muted);font-size:12px;">No places found</div>`;
        return;
      }
      paintList(online, '');
    });
  };

  input.addEventListener('focus', () => {
    input.select();
    paintList(searchDestinations('', 8), '');
  });
  input.addEventListener('input', () => paintList(searchDestinations(input.value, 6), input.value));
  input.addEventListener('blur', () => setTimeout(() => list.classList.add('hidden'), 180));
}

function renderRoutesTab() {
  const st = appState.flight;
  const stats = computeTripStats(st.flights);
  const useMiles = st.units === 'mi';
  const totalDisp = Math.round(useMiles ? kmToMiles(stats.totalKm) : stats.totalKm).toLocaleString();

  inspectorBodyEl.innerHTML = `
    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">Starter Trips</h2>
      </div>
      <div class="chip-row">
        ${TRIP_PRESETS.map(
          (p) => `<button type="button" class="chip" data-preset="${p.id}">${escapeHtml(p.name)}</button>`
        ).join('')}
      </div>
    </div>

    <div class="route-summary-bar">
      <span><strong>${stats.flightsCount}</strong> legs</span>
      <span><strong>${stats.countriesCount}</strong> countries</span>
      <span><strong>${totalDisp}</strong> ${useMiles ? 'mi' : 'km'}</span>
      <span><strong>${formatDuration(stats.totalHours)}</strong></span>
    </div>

    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">Add Flight Leg</h2>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-toggle-custom-city">
          ${showCustomCity ? 'Airport Search' : 'Custom Lat/Lng'}
        </button>
      </div>

      ${
        showCustomCity
          ? `
        <div class="airport-adder">
          <div class="field-row">
            <div class="field">
              <label class="field-label">From Code & City</label>
              <input class="input input-mono" id="cf-code" placeholder="e.g. COK" maxlength="5" />
            </div>
            <div class="field">
              <label class="field-label">Lat, Lng</label>
              <input class="input input-mono" id="cf-coord" placeholder="10.15, 76.40" />
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="field-label">To Code & City</label>
              <input class="input input-mono" id="ct-code" placeholder="e.g. GOI" maxlength="5" />
            </div>
            <div class="field">
              <label class="field-label">Lat, Lng</label>
              <input class="input input-mono" id="ct-coord" placeholder="15.38, 73.83" />
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="field-label">Month</label>
              <input class="input" type="month" id="add-date" value="2026-12" />
            </div>
            <div class="field">
              <label class="field-label">Note (optional)</label>
              <input class="input" id="add-note" placeholder="Beach week" maxlength="24" />
            </div>
          </div>
          <button type="button" class="btn btn-primary" id="btn-add-custom-leg">${ICONS.plus}<span>Add Custom Flight</span></button>
        </div>
      `
          : `
        <div class="airport-adder">
          <div class="field-row">
            <div class="field autocomplete">
              <label class="field-label">From</label>
              <input class="input input-mono" id="ac-from" value="${selectedFrom ? `${selectedFrom.code} · ${selectedFrom.city}` : ''}" placeholder="Search city or IATA" autocomplete="off" />
              <div class="autocomplete-list hidden" id="ac-from-list"></div>
            </div>
            <div class="field autocomplete">
              <label class="field-label">To</label>
              <input class="input input-mono" id="ac-to" value="${selectedTo ? `${selectedTo.code} · ${selectedTo.city}` : ''}" placeholder="Search city or IATA" autocomplete="off" />
              <div class="autocomplete-list hidden" id="ac-to-list"></div>
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="field-label">Month</label>
              <input class="input" type="month" id="add-date" value="2026-12" />
            </div>
            <div class="field">
              <label class="field-label">Note (optional)</label>
              <input class="input" id="add-note" placeholder="Short caption" maxlength="24" />
            </div>
          </div>
          <button type="button" class="btn btn-primary" id="btn-add-leg">${ICONS.plus}<span>Add Flight</span></button>
        </div>
      `
      }
    </div>

    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">Flight Log (${st.flights.length})</h2>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn btn-sm btn-ghost" id="btn-bulk-import">Bulk Paste</button>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-export-json">JSON</button>
        </div>
      </div>

      <div class="flight-list" id="flight-list">
        ${
          st.flights.length === 0
            ? `<p class="helper-note">No flights yet. Add a leg above or pick a starter trip.</p>`
            : st.flights
                .map(
                  (f, i) => `
          <div class="flight-item" data-leg-idx="${i}">
            <span class="flight-index">${i + 1}</span>
            <div class="flight-main" data-jump-leg="${i}" title="Jump preview to this leg">
              <div class="flight-codes">
                <span>${escapeHtml(f.from.code)}</span>
                <span class="flight-arrow">→</span>
                <span>${escapeHtml(f.to.code)}</span>
              </div>
              <div class="flight-meta">${escapeHtml(f.date || '2026')}${f.note ? ' · ' + escapeHtml(f.note) : ''}</div>
            </div>
            <div class="flight-actions">
              <button type="button" class="btn btn-ghost btn-icon-sm" data-move-up="${i}" ${i === 0 ? 'disabled' : ''} title="Move up">${ICONS.up}</button>
              <button type="button" class="btn btn-ghost btn-icon-sm" data-move-down="${i}" ${i === st.flights.length - 1 ? 'disabled' : ''} title="Move down">${ICONS.down}</button>
              <button type="button" class="btn btn-danger-ghost btn-icon-sm" data-del-leg="${i}" title="Remove">${ICONS.trash}</button>
            </div>
          </div>`
                )
                .join('')
        }
      </div>
    </div>
  `;

  // Bind preset chips
  inspectorBodyEl.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = TRIP_PRESETS.find((x) => x.id === btn.dataset.preset);
      if (!p) return;
      appState.flight.title = p.title;
      appState.flight.subtitle = p.subtitle;
      appState.flight.handle = p.handle;
      appState.flight.flights = p.flights.map((f) => ({ ...f, from: { ...f.from }, to: { ...f.to } }));
      appState.time = 0;
      userGlobeOverride = null;
      persistState();
      renderTimelineTicks();
      renderInspector();
      showToast(`Loaded "${p.name}" preset`);
    });
  });

  // Custom city toggle
  document.getElementById('btn-toggle-custom-city')?.addEventListener('click', () => {
    showCustomCity = !showCustomCity;
    renderRoutesTab();
  });

  // Autocomplete wiring
  if (!showCustomCity) {
    setupAirportAutocomplete('ac-from', 'ac-from-list', (a) => {
      selectedFrom = a;
    });
    setupAirportAutocomplete('ac-to', 'ac-to-list', (a) => {
      selectedTo = a;
    });

    document.getElementById('btn-add-leg')?.addEventListener('click', () => {
      if (!selectedFrom || !selectedTo) {
        showToast('Pick valid From & To airports');
        return;
      }
      if (selectedFrom.code === selectedTo.code) {
        showToast('Origin and destination must differ');
        return;
      }
      const date = document.getElementById('add-date')?.value || '2026-12';
      const note = document.getElementById('add-note')?.value.trim() || '';
      appState.flight.flights.push({
        id: `${selectedFrom.code}-${selectedTo.code}-${Date.now()}`,
        from: { ...selectedFrom },
        to: { ...selectedTo },
        date,
        note,
      });
      // Convenient daisy-chain: next flight starts where the last one landed!
      const landed = selectedTo;
      selectedFrom = landed;
      selectedTo = null;
      persistState();
      renderTimelineTicks();
      renderInspector();
      showToast(`Added ${appState.flight.flights.at(-1).from.code} → ${appState.flight.flights.at(-1).to.code}`);
    });
  } else {
    document.getElementById('btn-add-custom-leg')?.addEventListener('click', () => {
      const fCode = (document.getElementById('cf-code').value || '').trim().toUpperCase();
      const tCode = (document.getElementById('ct-code').value || '').trim().toUpperCase();
      const fPair = (document.getElementById('cf-coord').value || '').split(',').map((n) => parseFloat(n.trim()));
      const tPair = (document.getElementById('ct-coord').value || '').split(',').map((n) => parseFloat(n.trim()));
      if (!fCode || !tCode || fPair.length !== 2 || tPair.length !== 2 || fPair.some(Number.isNaN) || tPair.some(Number.isNaN)) {
        showToast('Enter codes and valid lat, lng pairs');
        return;
      }
      const date = document.getElementById('add-date')?.value || '2026-12';
      const note = document.getElementById('add-note')?.value.trim() || '';
      appState.flight.flights.push({
        id: `custom-${Date.now()}`,
        from: { code: fCode, city: fCode, country: '', lat: fPair[0], lng: fPair[1] },
        to: { code: tCode, city: tCode, country: '', lat: tPair[0], lng: tPair[1] },
        date,
        note,
      });
      persistState();
      renderTimelineTicks();
      renderInspector();
      showToast(`Added ${fCode} → ${tCode}`);
    });
  }

  // Flight list actions
  inspectorBodyEl.querySelectorAll('[data-jump-leg]').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.jumpLeg);
      const tl = getTemplate('flight-globe').getTimeline(appState.flight);
      appState.time = tl.introEnd + idx * tl.legDuration + 0.1;
      userGlobeOverride = null;
    });
  });

  inspectorBodyEl.querySelectorAll('[data-move-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.moveUp);
      if (i <= 0) return;
      const arr = appState.flight.flights;
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      persistState();
      renderRoutesTab();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-move-down]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.moveDown);
      const arr = appState.flight.flights;
      if (i >= arr.length - 1) return;
      [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
      persistState();
      renderRoutesTab();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-del-leg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.delLeg);
      appState.flight.flights.splice(i, 1);
      persistState();
      renderTimelineTicks();
      renderRoutesTab();
    });
  });

  document.getElementById('btn-bulk-import')?.addEventListener('click', () => {
    showBulkModal = true;
    renderModals();
  });

  document.getElementById('btn-export-json')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(appState.flight, null, 2)], { type: 'application/json' });
    triggerDownload(blob, 'reelwrap-2026-flights.json');
    showToast('Exported trip JSON');
  });
}

function setupAirportAutocomplete(inputId, listId, onSelect) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  if (!input || !list) return;

  const showResults = (q) => {
    const hits = searchAirports(q, 8);
    if (!hits.length) {
      list.innerHTML = `<div style="padding:8px;color:var(--ink-muted);font-size:12px;">No matches — try Custom Lat/Lng</div>`;
    } else {
      list.innerHTML = hits
        .map(
          (a) => `
        <button type="button" class="autocomplete-item" data-code="${a.code}">
          <span class="ac-left">
            <span class="ac-code">${a.code}</span>
            <span class="ac-city">${escapeHtml(a.city)}</span>
          </span>
          <span class="ac-country">${escapeHtml(a.country)}</span>
        </button>`
        )
        .join('');
    }
    list.classList.remove('hidden');

    list.querySelectorAll('[data-code]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const found = findAirport(btn.dataset.code);
        if (found) {
          onSelect(found);
          input.value = `${found.code} · ${found.city}`;
        }
        list.classList.add('hidden');
      });
    });
  };

  input.addEventListener('focus', () => {
    input.select();
    showResults('');
  });
  input.addEventListener('input', () => showResults(input.value));
  input.addEventListener('blur', () => {
    setTimeout(() => list.classList.add('hidden'), 140);
  });
}

function renderStatsItemsTab() {
  const st = appState.stats;
  inspectorBodyEl.innerHTML = `
    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">Recap Metrics</h2>
        <button type="button" class="btn btn-sm" id="btn-add-stat">${ICONS.plus}<span>Add</span></button>
      </div>
      <p class="helper-note">Numeric values automatically animate with a smooth odometer count-up.</p>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${st.items
          .map(
            (item, i) => `
          <div style="display:grid;grid-template-columns:1fr 78px 54px 26px;gap:5px;align-items:center;">
            <input class="input" data-stat-label="${i}" value="${escapeHtml(item.label)}" placeholder="Label" />
            <input class="input input-mono" data-stat-val="${i}" value="${escapeHtml(item.value)}" placeholder="Value" />
            <input class="input input-mono" data-stat-unit="${i}" value="${escapeHtml(item.unit)}" placeholder="Unit" />
            <button type="button" class="btn btn-danger-ghost btn-icon-sm" data-del-stat="${i}" title="Remove">${ICONS.trash}</button>
          </div>`
          )
          .join('')}
      </div>
    </div>
  `;

  inspectorBodyEl.querySelectorAll('[data-stat-label]').forEach((el) => {
    el.addEventListener('input', () => {
      st.items[Number(el.dataset.statLabel)].label = el.value;
      persistState();
    });
  });
  inspectorBodyEl.querySelectorAll('[data-stat-val]').forEach((el) => {
    el.addEventListener('input', () => {
      st.items[Number(el.dataset.statVal)].value = el.value;
      persistState();
    });
  });
  inspectorBodyEl.querySelectorAll('[data-stat-unit]').forEach((el) => {
    el.addEventListener('input', () => {
      st.items[Number(el.dataset.statUnit)].unit = el.value;
      persistState();
    });
  });
  inspectorBodyEl.querySelectorAll('[data-del-stat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      st.items.splice(Number(btn.dataset.delStat), 1);
      persistState();
      renderTimelineTicks();
      renderStatsItemsTab();
    });
  });
  document.getElementById('btn-add-stat')?.addEventListener('click', () => {
    st.items.push({ id: `s-${Date.now()}`, label: 'Cities Explored', value: '14', unit: '' });
    persistState();
    renderTimelineTicks();
    renderStatsItemsTab();
  });
}

function renderPhotosTab() {
  const st = appState.montage;
  inspectorBodyEl.innerHTML = `
    <div class="inspector-section">
      <div class="section-header">
        <h2 class="section-title">Local Photos (${st.photos.length})</h2>
        ${st.photos.length ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-clear-photos">Clear</button>` : ''}
      </div>
      <div class="photo-dropzone" id="photo-dropzone">
        <strong style="font-size:12.5px;">Click or drop images here</strong>
        <p>JPG, PNG, WebP — processed locally, never uploaded.</p>
        <input type="file" id="photo-input" accept="image/*" multiple class="hidden" />
      </div>
      <div class="photo-thumbs">
        ${st.photos
          .map(
            (p, i) => `
          <div class="photo-thumb">
            <img src="${p.url}" alt="Slide ${i + 1}" />
            <button type="button" class="photo-thumb-remove" data-del-photo="${i}" title="Remove">×</button>
          </div>`
          )
          .join('')}
      </div>
    </div>
  `;

  const dropzone = document.getElementById('photo-dropzone');
  const fileInput = document.getElementById('photo-input');

  const ingestFiles = (files) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!imageFiles.length) return;
    let loaded = 0;
    imageFiles.forEach((file) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        st.photos.push({ id: `${Date.now()}-${Math.random()}`, url, img, name: file.name });
        loaded++;
        if (loaded === imageFiles.length) {
          appState.time = 1.45;
          renderTimelineTicks();
          renderPhotosTab();
          showToast(`Added ${imageFiles.length} photo${imageFiles.length > 1 ? 's' : ''}`);
        }
      };
      img.src = url;
    });
  };

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => ingestFiles(e.target.files));
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    ingestFiles(e.dataTransfer.files);
  });

  inspectorBodyEl.querySelectorAll('[data-del-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.delPhoto);
      const [removed] = st.photos.splice(i, 1);
      if (removed?.url) URL.revokeObjectURL(removed.url);
      renderTimelineTicks();
      renderPhotosTab();
    });
  });

  document.getElementById('btn-clear-photos')?.addEventListener('click', () => {
    st.photos.forEach((p) => URL.revokeObjectURL(p.url));
    st.photos = [];
    renderTimelineTicks();
    renderPhotosTab();
  });
}

function renderStyleTab() {
  const active = getActiveTemplateState();
  const isJourney = appState.templateId === 'satellite-journey';
  const isGlobe = appState.templateId === 'flight-globe';
  const isMontage = appState.templateId === 'beat-montage';

  if (isJourney) {
    inspectorBodyEl.innerHTML = `
      <div class="inspector-section">
        <h2 class="section-title">Route Color</h2>
        <div class="theme-grid">
          ${ROUTE_COLORS.map(
            (rc) => `
            <button type="button" class="theme-swatch ${active.routeColor === rc.id ? 'active' : ''}" data-rcolor="${rc.id}">
              <div class="swatch-preview">
                <span style="background:#0d1a26"></span>
                <span style="background:#1c2c24"></span>
                <span style="background:${rc.color};flex:1.6;"></span>
              </div>
              <span class="swatch-name">${rc.name}</span>
            </button>`
          ).join('')}
        </div>
      </div>

      <div class="section-divider"></div>

      <div class="inspector-section">
        <div class="section-header">
          <h2 class="section-title">Video Speed & Length</h2>
          <span class="field-value" id="j-total-dur-lbl">Total: ${formatClock(getTemplate('satellite-journey').getTimeline(active).total)}</span>
        </div>
        <div class="field">
          <label class="field-label">Fit to Target Length</label>
          <div class="segmented">
            <button type="button" data-jtarget="0" class="${!active.targetDuration && !active.secPerLeg ? 'active' : ''}">Auto</button>
            <button type="button" data-jtarget="15" class="${Number(active.targetDuration) === 15 ? 'active' : ''}">15s</button>
            <button type="button" data-jtarget="30" class="${Number(active.targetDuration) === 30 ? 'active' : ''}">30s</button>
            <button type="button" data-jtarget="60" class="${Number(active.targetDuration) === 60 ? 'active' : ''}">60s</button>
            <button type="button" data-jtarget="90" class="${Number(active.targetDuration) === 90 ? 'active' : ''}">90s</button>
          </div>
        </div>
        <div class="field">
          <label class="field-label">
            <span>Seconds per stop</span>
            <span class="field-value" id="j-sec-lbl">${getTemplate('satellite-journey').getTimeline(active).legDur.toFixed(2)}s</span>
          </label>
          <input
            type="range"
            class="range"
            id="j-sec-slider"
            min="0.2"
            max="4.5"
            step="0.05"
            value="${getTemplate('satellite-journey').getTimeline(active).legDur.toFixed(2)}"
          />
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field-label">Auto Pace</label>
            <div class="segmented">
              <button type="button" data-jpace="fast" class="${!active.targetDuration && !active.secPerLeg && active.pace === 'fast' ? 'active' : ''}">Fast</button>
              <button type="button" data-jpace="balanced" class="${!active.targetDuration && !active.secPerLeg && active.pace === 'balanced' ? 'active' : ''}">Mid</button>
              <button type="button" data-jpace="cinematic" class="${!active.targetDuration && !active.secPerLeg && active.pace === 'cinematic' ? 'active' : ''}">Slow</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label">Units</label>
            <div class="segmented">
              <button type="button" data-junit="km" class="${active.units === 'km' ? 'active' : ''}">KM</button>
              <button type="button" data-junit="mi" class="${active.units === 'mi' ? 'active' : ''}">MI</button>
            </div>
          </div>
        </div>
      </div>

      <div class="section-divider"></div>

      <div class="inspector-section">
        <h2 class="section-title">Map Overlays</h2>
        <label class="toggle-row">
          <span><span class="toggle-label">Highlight Country Borders</span><span class="toggle-hint">White outline & subtle tint on visited countries</span></span>
          <span class="switch"><input type="checkbox" id="jtog-borders" ${active.showBorders ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
        <label class="toggle-row">
          <span><span class="toggle-label">City Flag Pins</span><span class="toggle-hint">Country flag + city name on each stop</span></span>
          <span class="switch"><input type="checkbox" id="jtog-flags" ${active.showCityFlags ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
        <label class="toggle-row">
          <span><span class="toggle-label">+km Distance Pop</span><span class="toggle-hint">Shows distance added on each leg</span></span>
          <span class="switch"><input type="checkbox" id="jtog-pop" ${active.showDistancePop ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
        <label class="toggle-row">
          <span><span class="toggle-label">Bottom Country Stamp</span><span class="toggle-hint">Large flag & country name near bottom</span></span>
          <span class="switch"><input type="checkbox" id="jtog-stamp" ${active.showCountryStamp ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
      </div>
    `;

    inspectorBodyEl.querySelectorAll('[data-rcolor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        active.routeColor = btn.dataset.rcolor;
        persistState();
        renderStyleTab();
      });
    });
    inspectorBodyEl.querySelectorAll('[data-jtarget]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.jtarget) || 0;
        active.targetDuration = val;
        active.secPerLeg = 0;
        appState.time = Math.min(appState.time, getTemplate('satellite-journey').getTimeline(active).total * 0.5);
        persistState();
        renderTimelineTicks();
        renderStyleTab();
      });
    });
    const jSecSlider = document.getElementById('j-sec-slider');
    jSecSlider?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      active.secPerLeg = val;
      active.targetDuration = 0;
      const tl = getTemplate('satellite-journey').getTimeline(active);
      const sl = document.getElementById('j-sec-lbl');
      const tot = document.getElementById('j-total-dur-lbl');
      if (sl) sl.textContent = `${tl.legDur.toFixed(2)}s`;
      if (tot) tot.textContent = `Total: ${formatClock(tl.total)}`;
      renderTimelineTicks();
    });
    jSecSlider?.addEventListener('change', () => {
      persistState();
      renderStyleTab();
    });
    inspectorBodyEl.querySelectorAll('[data-jpace]').forEach((btn) => {
      btn.addEventListener('click', () => {
        active.pace = btn.dataset.jpace;
        active.targetDuration = 0;
        active.secPerLeg = 0;
        persistState();
        renderTimelineTicks();
        renderStyleTab();
      });
    });
    inspectorBodyEl.querySelectorAll('[data-junit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        active.units = btn.dataset.junit;
        persistState();
        renderStyleTab();
      });
    });
    document.getElementById('jtog-borders')?.addEventListener('change', (e) => {
      active.showBorders = e.target.checked;
      persistState();
    });
    document.getElementById('jtog-flags')?.addEventListener('change', (e) => {
      active.showCityFlags = e.target.checked;
      persistState();
    });
    document.getElementById('jtog-pop')?.addEventListener('change', (e) => {
      active.showDistancePop = e.target.checked;
      persistState();
    });
    document.getElementById('jtog-stamp')?.addEventListener('change', (e) => {
      active.showCountryStamp = e.target.checked;
      persistState();
    });
    return;
  }

  inspectorBodyEl.innerHTML = `
    <div class="inspector-section">
      <h2 class="section-title">Color Theme</h2>
      <div class="theme-grid">
        ${Object.values(GLOBE_THEMES)
          .map(
            (th) => `
          <button type="button" class="theme-swatch ${active.theme === th.id ? 'active' : ''}" data-theme="${th.id}">
            <div class="swatch-preview">
              <span style="background:${th.bgTop}"></span>
              <span style="background:${th.oceanCenter}"></span>
              <span style="background:${th.land}"></span>
              <span style="background:${th.accent}"></span>
            </div>
            <span class="swatch-name">${th.name}</span>
          </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="section-divider"></div>

    ${
      !isMontage
        ? isGlobe
          ? `
      <div class="inspector-section">
        <div class="section-header">
          <h2 class="section-title">Video Speed & Length</h2>
          <span class="field-value" id="g-total-dur-lbl">Total: ${formatClock(getTemplate('flight-globe').getTimeline(active).total)}</span>
        </div>
        <div class="field">
          <label class="field-label">Fit to Target Length</label>
          <div class="segmented">
            <button type="button" data-gtarget="0" class="${!active.targetDuration && !active.secPerLeg ? 'active' : ''}">Auto</button>
            <button type="button" data-gtarget="15" class="${Number(active.targetDuration) === 15 ? 'active' : ''}">15s</button>
            <button type="button" data-gtarget="30" class="${Number(active.targetDuration) === 30 ? 'active' : ''}">30s</button>
            <button type="button" data-gtarget="60" class="${Number(active.targetDuration) === 60 ? 'active' : ''}">60s</button>
            <button type="button" data-gtarget="90" class="${Number(active.targetDuration) === 90 ? 'active' : ''}">90s</button>
          </div>
        </div>
        <div class="field">
          <label class="field-label">
            <span>Seconds per flight</span>
            <span class="field-value" id="g-sec-lbl">${getTemplate('flight-globe').getTimeline(active).legDuration.toFixed(2)}s</span>
          </label>
          <input
            type="range"
            class="range"
            id="g-sec-slider"
            min="0.2"
            max="4.5"
            step="0.05"
            value="${getTemplate('flight-globe').getTimeline(active).legDuration.toFixed(2)}"
          />
        </div>
        <div class="segmented" id="pace-seg">
          <button type="button" data-pace="fast" class="${!active.targetDuration && !active.secPerLeg && active.pace === 'fast' ? 'active' : ''}">Fast</button>
          <button type="button" data-pace="balanced" class="${!active.targetDuration && !active.secPerLeg && active.pace === 'balanced' ? 'active' : ''}">Balanced</button>
          <button type="button" data-pace="cinematic" class="${!active.targetDuration && !active.secPerLeg && active.pace === 'cinematic' ? 'active' : ''}">Cinematic</button>
        </div>
      </div>
    `
          : `
      <div class="inspector-section">
        <h2 class="section-title">Pacing</h2>
        <div class="segmented" id="pace-seg">
          <button type="button" data-pace="fast" class="${active.pace === 'fast' ? 'active' : ''}">Fast</button>
          <button type="button" data-pace="balanced" class="${active.pace === 'balanced' ? 'active' : ''}">Balanced</button>
          <button type="button" data-pace="cinematic" class="${active.pace === 'cinematic' ? 'active' : ''}">Cinematic</button>
        </div>
      </div>
    `
        : `
      <div class="inspector-section">
        <h2 class="section-title">Cut Rhythm (BPM)</h2>
        <div class="segmented" id="bpm-seg">
          <button type="button" data-bpm="90" class="${Number(active.bpm) === 90 ? 'active' : ''}">90 BPM</button>
          <button type="button" data-bpm="120" class="${Number(active.bpm) === 120 ? 'active' : ''}">120 BPM</button>
          <button type="button" data-bpm="140" class="${Number(active.bpm) === 140 ? 'active' : ''}">140 BPM</button>
        </div>
        <label class="toggle-row">
          <span><span class="toggle-label">Flash Cuts</span><span class="toggle-hint">Subtle white pop on each cut</span></span>
          <span class="switch"><input type="checkbox" id="tog-flash" ${active.flashCuts ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
        <label class="toggle-row">
          <span><span class="toggle-label">Film Grain</span><span class="toggle-hint">Light editorial texture overlay</span></span>
          <span class="switch"><input type="checkbox" id="tog-grain" ${active.filmGrain ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
      </div>
    `
    }

    ${
      isGlobe
        ? `
      <div class="section-divider"></div>
      <div class="inspector-section">
        <h2 class="section-title">Globe & Route Options</h2>
        <div class="field-row">
          <div class="field">
            <label class="field-label">Units</label>
            <div class="segmented" id="unit-seg">
              <button type="button" data-unit="km" class="${active.units === 'km' ? 'active' : ''}">KM</button>
              <button type="button" data-unit="mi" class="${active.units === 'mi' ? 'active' : ''}">MI</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label">Marker</label>
            <div class="segmented" id="vehicle-seg">
              <button type="button" data-veh="jet" class="${active.vehicleStyle === 'jet' ? 'active' : ''}">Jet</button>
              <button type="button" data-veh="dot" class="${active.vehicleStyle === 'dot' ? 'active' : ''}">Dot</button>
            </div>
          </div>
        </div>

        <label class="toggle-row">
          <span><span class="toggle-label">Highlight Visited Countries</span><span class="toggle-hint">Illuminates each country on landing</span></span>
          <span class="switch"><input type="checkbox" id="tog-countries" ${active.highlightCountries ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
        <label class="toggle-row">
          <span><span class="toggle-label">City Pill Labels</span><span class="toggle-hint">Show IATA & city badges on globe</span></span>
          <span class="switch"><input type="checkbox" id="tog-labels" ${active.showLabels ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
        <label class="toggle-row">
          <span><span class="toggle-label">Live Odometer Strip</span><span class="toggle-hint">Rolling distance, flights & air time</span></span>
          <span class="switch"><input type="checkbox" id="tog-stats" ${active.showStats ? 'checked' : ''} /><span class="switch-track"></span></span>
        </label>
      </div>
    `
        : ''
    }
  `;

  inspectorBodyEl.querySelectorAll('[data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active.theme = btn.dataset.theme;
      persistState();
      renderStyleTab();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-gtarget]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active.targetDuration = Number(btn.dataset.gtarget) || 0;
      active.secPerLeg = 0;
      appState.time = Math.min(appState.time, getTemplate('flight-globe').getTimeline(active).total * 0.5);
      persistState();
      renderTimelineTicks();
      renderStyleTab();
    });
  });

  const gSecSlider = document.getElementById('g-sec-slider');
  gSecSlider?.addEventListener('input', (e) => {
    active.secPerLeg = Number(e.target.value);
    active.targetDuration = 0;
    const tl = getTemplate('flight-globe').getTimeline(active);
    const sl = document.getElementById('g-sec-lbl');
    const tot = document.getElementById('g-total-dur-lbl');
    if (sl) sl.textContent = `${tl.legDuration.toFixed(2)}s`;
    if (tot) tot.textContent = `Total: ${formatClock(tl.total)}`;
    renderTimelineTicks();
  });
  gSecSlider?.addEventListener('change', () => {
    persistState();
    renderStyleTab();
  });

  inspectorBodyEl.querySelectorAll('[data-pace]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active.pace = btn.dataset.pace;
      active.targetDuration = 0;
      active.secPerLeg = 0;
      persistState();
      renderTimelineTicks();
      renderStyleTab();
    });
  });

  inspectorBodyEl.querySelectorAll('[data-bpm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active.bpm = Number(btn.dataset.bpm);
      renderTimelineTicks();
      renderStyleTab();
    });
  });

  document.getElementById('tog-flash')?.addEventListener('change', (e) => {
    active.flashCuts = e.target.checked;
  });
  document.getElementById('tog-grain')?.addEventListener('change', (e) => {
    active.filmGrain = e.target.checked;
  });

  inspectorBodyEl.querySelectorAll('[data-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active.units = btn.dataset.unit;
      persistState();
      renderStyleTab();
    });
  });
  inspectorBodyEl.querySelectorAll('[data-veh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      active.vehicleStyle = btn.dataset.veh;
      persistState();
      renderStyleTab();
    });
  });

  document.getElementById('tog-countries')?.addEventListener('change', (e) => {
    active.highlightCountries = e.target.checked;
    persistState();
  });
  document.getElementById('tog-labels')?.addEventListener('change', (e) => {
    active.showLabels = e.target.checked;
    persistState();
  });
  document.getElementById('tog-stats')?.addEventListener('change', (e) => {
    active.showStats = e.target.checked;
    persistState();
  });
}

function renderAudioTextTab() {
  const active = getActiveTemplateState();
  const isJourney = appState.templateId === 'satellite-journey';

  inspectorBodyEl.innerHTML = `
    ${
      isJourney
        ? `
      <div class="inspector-section">
        <h2 class="section-title">Opening Photo Hook (Optional)</h2>
        <p class="helper-note">Show a quick 1.6s selfie or travel clip photo before zooming onto the satellite map.</p>
        <div class="audio-box">
          <span class="audio-name">${active.introPhoto ? 'Opening photo loaded' : 'Starts directly on map'}</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn btn-sm" id="btn-pick-hook">${ICONS.image}<span>Photo</span></button>
            ${active.introPhoto ? `<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-clear-hook">${ICONS.trash}</button>` : ''}
          </div>
          <input type="file" id="hook-photo-input" accept="image/*" class="hidden" />
        </div>
        <div class="field">
          <label class="field-label">Hook Headline</label>
          <input class="input" id="txt-hook-title" value="${escapeHtml(active.hookTitle || '')}" maxlength="32" placeholder="My 2026 travel wrapped" />
        </div>
        <div class="field">
          <label class="field-label">Social Handle (optional)</label>
          <input class="input input-mono" id="txt-handle" value="${escapeHtml(active.handle || '')}" placeholder="@yourhandle" maxlength="24" />
        </div>
      </div>
      <div class="section-divider"></div>
    `
        : `
      <div class="inspector-section">
        <h2 class="section-title">Reel Titles</h2>
        <div class="field">
          <label class="field-label">Headline</label>
          <input class="input" id="txt-title" value="${escapeHtml(active.title || '')}" maxlength="22" />
        </div>
        <div class="field">
          <label class="field-label">Subtitle / Kicker</label>
          <input class="input" id="txt-subtitle" value="${escapeHtml(active.subtitle || '')}" maxlength="32" />
        </div>
        <div class="field">
          <label class="field-label">Social Handle (optional)</label>
          <input class="input input-mono" id="txt-handle" value="${escapeHtml(active.handle || '')}" placeholder="@yourhandle" maxlength="24" />
        </div>
      </div>
      <div class="section-divider"></div>
    `
    }

    <div class="inspector-section">
      <h2 class="section-title">Audio & Sound Cues</h2>
      <p class="helper-note">Upload your own track (MP3/WAV/M4A) to bake directly into the exported video, or add trending audio later in Instagram.</p>
      <div class="audio-box">
        <span class="audio-name">${audioEngine.trackName ? escapeHtml(audioEngine.trackName) : 'No audio track loaded'}</span>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn btn-sm" id="btn-pick-audio">${ICONS.music}<span>Load</span></button>
          ${audioEngine.trackName ? `<button type="button" class="btn btn-sm btn-danger-ghost" id="btn-clear-audio">${ICONS.trash}</button>` : ''}
        </div>
        <input type="file" id="audio-file-input" accept="audio/*" class="hidden" />
      </div>
      <div class="field">
        <label class="field-label"><span>Volume</span><span class="field-value" id="vol-label">${Math.round(audioEngine.volume * 100)}%</span></label>
        <input type="range" class="range" id="vol-slider" min="0" max="100" value="${Math.round(audioEngine.volume * 100)}" />
      </div>
      <label class="toggle-row">
        <span><span class="toggle-label">Subtle Transition Cues</span><span class="toggle-hint">Soft Web Audio chimes on takeoff & finale</span></span>
        <span class="switch"><input type="checkbox" id="tog-sfx" ${audioEngine.sfxEnabled ? 'checked' : ''} /><span class="switch-track"></span></span>
      </label>
    </div>
  `;

  document.getElementById('txt-hook-title')?.addEventListener('input', (e) => {
    active.hookTitle = e.target.value;
    persistState();
  });
  const hookInput = document.getElementById('hook-photo-input');
  document.getElementById('btn-pick-hook')?.addEventListener('click', () => hookInput?.click());
  hookInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (active.introPhoto?.url) URL.revokeObjectURL(active.introPhoto.url);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      active.introPhoto = { url, img, name: file.name };
      appState.time = 0.2;
      renderTimelineTicks();
      renderAudioTextTab();
      showToast('Added opening photo hook');
    };
    img.src = url;
  });
  document.getElementById('btn-clear-hook')?.addEventListener('click', () => {
    if (active.introPhoto?.url) URL.revokeObjectURL(active.introPhoto.url);
    active.introPhoto = null;
    renderTimelineTicks();
    renderAudioTextTab();
  });

  document.getElementById('txt-title')?.addEventListener('input', (e) => {
    active.title = e.target.value;
    persistState();
  });
  document.getElementById('txt-subtitle')?.addEventListener('input', (e) => {
    active.subtitle = e.target.value;
    persistState();
  });
  document.getElementById('txt-handle')?.addEventListener('input', (e) => {
    active.handle = e.target.value;
    persistState();
  });

  const fileInput = document.getElementById('audio-file-input');
  document.getElementById('btn-pick-audio')?.addEventListener('click', () => fileInput.click());
  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    audioEngine.loadFile(file);
    if (appState.playing) audioEngine.syncStart(appState.time);
    renderAudioTextTab();
    showToast(`Loaded audio: ${file.name}`);
  });
  document.getElementById('btn-clear-audio')?.addEventListener('click', () => {
    audioEngine.clearTrack();
    renderAudioTextTab();
  });
  document.getElementById('vol-slider')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    audioEngine.setVolume(v / 100);
    const lbl = document.getElementById('vol-label');
    if (lbl) lbl.textContent = `${v}%`;
  });
  document.getElementById('tog-sfx')?.addEventListener('change', (e) => {
    audioEngine.sfxEnabled = e.target.checked;
  });
}

// ── Modals (Bulk Route Paste + Export Video) ──
function renderModals() {
  if (importModalState) {
    const im = importModalState;
    const isTimeline = im.mode === 'timeline';
    const selectedCount = im.previewLegs.filter((l) => l.included).length;

    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="imp-title">
          <div class="modal-header">
            <h3 class="modal-title" id="imp-title">${isTimeline ? 'Import Google Maps Timeline' : 'Import Travel Path from Photos'}</h3>
            <button type="button" class="btn btn-ghost btn-icon-sm" id="modal-close">${ICONS.close}</button>
          </div>
          <div class="modal-body">
            <p class="helper-note">100% private — parsed locally in your browser using an offline global city index. Nothing is uploaded to any server.</p>

            ${
              isTimeline
                ? `
              <details class="import-guide">
                <summary>How to export your Timeline JSON (Android / iPhone)</summary>
                <ul>
                  <li><strong>Android:</strong> Settings → Location → Location services → Timeline → <em>Export Timeline data</em></li>
                  <li><strong>iPhone:</strong> Google Maps → Profile → Settings → Location & Privacy (or <em>Personal content</em>) → <em>Export Timeline data</em> → <em>Save to Files</em></li>
                  <li>Supports Android <code>Timeline.json</code>, iPhone <code>location-history.json</code> (array format), and legacy Takeout files.</li>
                </ul>
              </details>
            `
                : `
              <p class="helper-note">Drop a batch of JPG, PNG, WebP, or iPhone HEIC photos from your trip. ReelWrap reads each photo's GPS coordinates & date, groups them by city, and infers flights vs. road legs.</p>
            `
            }

            <label class="photo-dropzone" id="imp-dropzone" for="imp-file-input">
              <strong style="font-size:12.5px;">${
                im.loading
                  ? 'Reading files locally…'
                  : isTimeline
                  ? 'Tap or drop Timeline JSON file(s)'
                  : 'Tap or drop trip photos'
              }</strong>
              <p>${
                isTimeline
                  ? 'Supports Android Timeline.json, iPhone location-history.json, or Takeout files'
                  : 'Images stay strictly on your device'
              }</p>
              <input type="file" id="imp-file-input" ${isTimeline ? '' : 'accept="image/*,.heic,.heif"'} multiple style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;" />
            </label>

            ${
              im.parsed
                ? `
              <span class="import-badge">${escapeHtml(im.parsed.format)}</span>

              <div class="field-row">
                <div class="field">
                  <label class="field-label">Year Filter</label>
                  <select class="select" id="imp-year">
                    <option value="all" ${im.year === 'all' ? 'selected' : ''}>All years (${im.parsed.totalEvents.toLocaleString()})</option>
                    ${im.parsed.years
                      .map((y) => {
                        const cnt = im.parsed.yearCounts?.[y] || 0;
                        return `<option value="${y}" ${String(im.year) === String(y) ? 'selected' : ''}>${y}${cnt ? ` (${cnt.toLocaleString()})` : ''}</option>`;
                      })
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label class="field-label"><span>Min Leg Distance</span><span class="field-value" id="imp-minkm-val">${im.minKm} km</span></label>
                  <input type="range" class="range" id="imp-minkm" min="15" max="500" step="5" value="${im.minKm}" />
                </div>
              </div>

              <div class="section-header" style="margin-bottom:-4px;">
                <span class="helper-note" style="margin:0;"><strong>${im.previewLegs.length}</strong> inter-city trip${im.previewLegs.length === 1 ? '' : 's'} matched (showing all)</span>
                ${
                  im.previewLegs.length > 0
                    ? `<div style="display:flex;gap:4px;">
                        <button type="button" class="btn btn-sm btn-ghost" id="imp-sel-all">All</button>
                        <button type="button" class="btn btn-sm btn-ghost" id="imp-sel-none">None</button>
                      </div>`
                    : ''
                }
              </div>

              <div class="import-preview-list" id="imp-preview-list">
                ${
                  im.previewLegs.length === 0
                    ? `<p class="helper-note" style="padding:10px 4px;">No inter-city trips matched this year & distance filter. Try lowering the minimum distance or choosing "All years".</p>`
                    : im.previewLegs
                        .map(
                          (l, idx) => `
                    <label class="import-preview-row">
                      <input type="checkbox" data-imp-chk="${idx}" ${l.included ? 'checked' : ''} />
                      <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        <strong>${escapeHtml(l.from.city)}</strong> → <strong>${escapeHtml(l.to.city)}</strong>
                        <span style="color:var(--ink-muted);margin-left:6px;font-size:11px;">${escapeHtml(l.date || '')}</span>
                      </span>
                      <span style="font-family:var(--font-mono);font-size:11px;color:var(--ink-secondary);white-space:nowrap;">
                        ${l.mode} · ${Math.round(l.km).toLocaleString()} km
                      </span>
                    </label>`
                        )
                        .join('')
                }
              </div>

              <label class="toggle-row">
                <span><span class="toggle-label">Replace current journey stops</span></span>
                <span class="switch"><input type="checkbox" id="imp-replace" ${im.replace ? 'checked' : ''} /><span class="switch-track"></span></span>
              </label>
            `
                : ''
            }
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" id="imp-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="imp-apply" ${selectedCount === 0 ? 'disabled' : ''}>
              Import ${selectedCount > 0 ? `${selectedCount} Stop${selectedCount > 1 ? 's' : ''}` : 'Stops'}
            </button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      importModalState = null;
      modalRoot.innerHTML = '';
    };
    document.getElementById('modal-close').onclick = close;
    document.getElementById('imp-cancel').onclick = close;
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') close();
    });

    const handleFiles = async (files) => {
      if (!files || !files.length) return;
      im.loading = true;
      renderModals();
      try {
        const parsed = isTimeline ? await parseGoogleTimelineFiles(files) : await parsePhotosExif(files);
        im.parsed = parsed;
        if (parsed.years.includes(2026)) im.year = '2026';
        else if (parsed.years.length > 0) im.year = String(parsed.years[0]);
        else im.year = 'all';
        im.previewLegs = buildLegsFromParsed(parsed, { year: im.year, minKm: im.minKm, maxLegs: 0 }).legs;
        if (isTimeline && parsed.totalEvents === 0) {
          if (parsed.invalidJsonFiles > 0 && parsed.parsedFiles === 0) {
            showToast('Not a valid JSON file — pick the exported .json (not a ZIP)');
          } else if (parsed.format === 'unknown') {
            showToast('Unrecognized JSON format — expected Google Maps Timeline export');
          } else {
            showToast('File loaded, but no visits or trips were found inside');
          }
        } else if (!im.previewLegs.length && !isTimeline && parsed.gpsFound === 0) {
          showToast('No GPS metadata found in those photos');
        }
      } catch (err) {
        showToast(`Could not read file: ${err.message || 'Invalid format'}`);
      } finally {
        im.loading = false;
        renderModals();
      }
    };

    const dz = document.getElementById('imp-dropzone');
    const fi = document.getElementById('imp-file-input');
    fi.addEventListener('change', (e) => {
      const picked = e.target.files ? Array.from(e.target.files) : [];
      fi.value = '';
      handleFiles(picked);
    });
    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      dz.classList.add('dragover');
    });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      handleFiles(e.dataTransfer.files);
    });

    document.getElementById('imp-year')?.addEventListener('change', (e) => {
      im.year = e.target.value;
      im.previewLegs = buildLegsFromParsed(im.parsed, { year: im.year, minKm: im.minKm, maxLegs: 0 }).legs;
      renderModals();
    });

    const minSlider = document.getElementById('imp-minkm');
    minSlider?.addEventListener('input', (e) => {
      im.minKm = Number(e.target.value);
      const lbl = document.getElementById('imp-minkm-val');
      if (lbl) lbl.textContent = `${im.minKm} km`;
    });
    minSlider?.addEventListener('change', () => {
      im.previewLegs = buildLegsFromParsed(im.parsed, { year: im.year, minKm: im.minKm, maxLegs: 0 }).legs;
      renderModals();
    });

    const syncApplyCount = () => {
      const count = im.previewLegs.filter((l) => l.included).length;
      const applyBtn = document.getElementById('imp-apply');
      if (applyBtn) {
        applyBtn.disabled = count === 0;
        applyBtn.textContent = count > 0 ? `Import ${count} Stop${count > 1 ? 's' : ''}` : 'Import Stops';
      }
    };

    document.getElementById('imp-sel-all')?.addEventListener('click', () => {
      im.previewLegs.forEach((l) => (l.included = true));
      modalRoot.querySelectorAll('[data-imp-chk]').forEach((c) => (c.checked = true));
      syncApplyCount();
    });
    document.getElementById('imp-sel-none')?.addEventListener('click', () => {
      im.previewLegs.forEach((l) => (l.included = false));
      modalRoot.querySelectorAll('[data-imp-chk]').forEach((c) => (c.checked = false));
      syncApplyCount();
    });

    modalRoot.querySelectorAll('[data-imp-chk]').forEach((chk) => {
      chk.addEventListener('change', () => {
        im.previewLegs[Number(chk.dataset.impChk)].included = chk.checked;
        syncApplyCount();
      });
    });

    document.getElementById('imp-replace')?.addEventListener('change', (e) => {
      im.replace = e.target.checked;
    });

    document.getElementById('imp-apply')?.addEventListener('click', () => {
      const picked = im.previewLegs
        .filter((l) => l.included)
        .map(({ included, km, ...rest }) => rest);
      if (!picked.length) return;
      if (im.replace) appState.journey.legs = picked;
      else appState.journey.legs.push(...picked);
      if (im.year !== 'all') appState.journey.hookTitle = `My ${im.year} travel wrapped`;
      let speedMsg = '';
      if (appState.journey.legs.length > 18 && !appState.journey.targetDuration && !appState.journey.secPerLeg) {
        appState.journey.targetDuration = 30;
        speedMsg = ' · fitted to 30s';
      }
      appState.time = 0.9;
      persistState();
      renderTimelineTicks();
      renderJourneyStopsTab();
      close();
      showToast(`Imported ${picked.length} stop${picked.length > 1 ? 's' : ''}${speedMsg}`);
    });
    return;
  }

  if (showBulkModal) {
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="bulk-title">
          <div class="modal-header">
            <h3 class="modal-title" id="bulk-title">Bulk Paste Flight Routes</h3>
            <button type="button" class="btn btn-ghost btn-icon-sm" id="modal-close">${ICONS.close}</button>
          </div>
          <div class="modal-body">
            <p class="helper-note">Enter one flight per line using IATA codes: <code>DEL-DXB 2026-01 London bound</code>. Optional month & note after the route.</p>
            <textarea class="textarea" id="bulk-input" rows="7" placeholder="DEL-DXB 2026-01 Winter escape\nDXB-LHR 2026-01\nLHR-JFK 2026-05 Spring in NYC\nJFK-DEL 2026-06"></textarea>
            <label class="toggle-row">
              <span><span class="toggle-label">Replace existing flights</span></span>
              <span class="switch"><input type="checkbox" id="bulk-replace" checked /><span class="switch-track"></span></span>
            </label>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" id="bulk-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="bulk-apply">Import Routes</button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      showBulkModal = false;
      modalRoot.innerHTML = '';
    };
    document.getElementById('modal-close').onclick = close;
    document.getElementById('bulk-cancel').onclick = close;
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') close();
    });
    document.getElementById('bulk-apply').onclick = () => {
      const text = document.getElementById('bulk-input').value || '';
      const replace = document.getElementById('bulk-replace').checked;
      const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
      const parsed = [];
      const skipped = [];

      for (const line of lines) {
        const m = /^([A-Za-z]{3})\s*[-–>→]\s*([A-Za-z]{3})(?:\s+(\d{4}-\d{2}(?:-\d{2})?))?(?:\s+(.+))?$/.exec(line);
        if (!m) {
          skipped.push(line);
          continue;
        }
        const from = findAirport(m[1]);
        const to = findAirport(m[2]);
        if (!from || !to) {
          skipped.push(line);
          continue;
        }
        parsed.push({
          id: `${from.code}-${to.code}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          from: { ...from },
          to: { ...to },
          date: m[3] || '2026',
          note: (m[4] || '').trim(),
        });
      }

      if (!parsed.length) {
        showToast('No valid routes found');
        return;
      }
      if (replace) appState.flight.flights = parsed;
      else appState.flight.flights.push(...parsed);
      appState.time = 0;
      persistState();
      renderTimelineTicks();
      renderRoutesTab();
      close();
      showToast(`Imported ${parsed.length} leg${parsed.length > 1 ? 's' : ''}${skipped.length ? ` (${skipped.length} skipped)` : ''}`);
    };
    return;
  }

  if (showExportModal) {
    const aspect = ASPECT_PRESETS[appState.aspectId] || ASPECT_PRESETS['9:16'];
    const tpl = getTemplate(appState.templateId);
    const tl = tpl.getTimeline(getActiveTemplateState());
    const formats = detectSupportedFormats();
    const best = pickBestFormat('auto');

    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="exp-title">
          <div class="modal-header">
            <h3 class="modal-title" id="exp-title">Export Video Reel</h3>
            <button type="button" class="btn btn-ghost btn-icon-sm" id="modal-close">${ICONS.close}</button>
          </div>
          <div class="modal-body" id="export-body">
            <div class="export-summary">
              <div class="export-kv">
                <span class="export-k">Resolution</span>
                <span class="export-v">${aspect.width}×${aspect.height}</span>
              </div>
              <div class="export-kv">
                <span class="export-k">Duration</span>
                <span class="export-v">${tl.total.toFixed(1)}s</span>
              </div>
              <div class="export-kv">
                <span class="export-k">Watermark</span>
                <span class="export-v" style="color:var(--success)">None</span>
              </div>
            </div>

            <div class="field-row">
              <div class="field">
                <label class="field-label">Format</label>
                <select class="select" id="exp-format">
                  ${
                    formats.length
                      ? formats.map((f) => `<option value="${f.ext}">${f.label}</option>`).join('')
                      : `<option value="webm">WebM</option>`
                  }
                </select>
              </div>
              <div class="field">
                <label class="field-label">Frame Rate</label>
                <select class="select" id="exp-fps">
                  <option value="30" selected>30 fps (Fast)</option>
                  <option value="60">60 fps (Ultra Smooth)</option>
                </select>
              </div>
            </div>

            <p class="helper-note">Rendered locally frame-by-frame as <code>${best.label}</code> with full duration metadata for Instagram & WhatsApp sharing.</p>

            <div id="export-progress-wrap" class="hidden" style="display:flex;flex-direction:column;gap:6px;">
              <div class="field-label">
                <span id="export-status-text">Rendering…</span>
                <span class="field-value" id="export-pct">0%</span>
              </div>
              <div class="progress-track"><div class="progress-fill" id="export-fill"></div></div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-ghost" id="exp-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="exp-start">${ICONS.download}<span>Render & Download</span></button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      if (exportAbort) {
        exportAbort.abort();
        exportAbort = null;
      }
      showExportModal = false;
      modalRoot.innerHTML = '';
    };
    document.getElementById('modal-close').onclick = close;
    document.getElementById('exp-cancel').onclick = close;

    document.getElementById('exp-start').onclick = async () => {
      const startBtn = document.getElementById('exp-start');
      const prefExt = document.getElementById('exp-format').value;
      const fps = Number(document.getElementById('exp-fps').value) || 30;
      const format = pickBestFormat(prefExt);
      const wrap = document.getElementById('export-progress-wrap');
      const fill = document.getElementById('export-fill');
      const pct = document.getElementById('export-pct');
      const stTxt = document.getElementById('export-status-text');

      startBtn.disabled = true;
      wrap.classList.remove('hidden');
      setPlaying(false);
      exportAbort = new AbortController();

      try {
        if (typeof tpl.preload === 'function') {
          stTxt.textContent = 'Preloading crisp satellite tiles & road routes…';
          await tpl.preload(getActiveTemplateState(), aspect.width, aspect.height);
        }
        const blob = await exportCanvasVideo({
          width: aspect.width,
          height: aspect.height,
          fps,
          bitrate: fps === 60 ? 10_000_000 : 7_500_000,
          duration: tl.total,
          format,
          renderFrame: (c, w, h, t) => tpl.renderFrame(c, w, h, t, getActiveTemplateState(), null),
          audioEngine,
          signal: exportAbort.signal,
          onProgress: (p, tCur, tTot) => {
            const pVal = Math.round(p * 100);
            fill.style.width = `${pVal}%`;
            pct.textContent = `${pVal}%`;
            stTxt.textContent = `Encoding ${tCur.toFixed(1)}s / ${tTot.toFixed(1)}s…`;
          },
        });
        const actualExt = blob.type.includes('mp4') ? 'mp4' : 'webm';
        const fname = `reelwrap-${tpl.id}-${aspect.id.replace(':', 'x')}.${actualExt}`;
        const mb = (blob.size / (1024 * 1024)).toFixed(1);
        triggerDownload(blob, fname);
        showToast(`Saved ${fname} (${mb} MB)`);
        close();
      } catch (err) {
        if (err?.name !== 'AbortError') {
          showToast(`Export error: ${err.message || 'Unsupported browser codec'}`);
        }
        startBtn.disabled = false;
      } finally {
        exportAbort = null;
      }
    };
    return;
  }

  modalRoot.innerHTML = '';
}

// ── Top Bar & Stage Events ──
document.getElementById('template-switcher').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tpl]');
  if (!btn) return;
  appState.templateId = btn.dataset.tpl;
  const tpl = getTemplate(appState.templateId);
  appState.inspectorTab = tpl.defaultTab;
  appState.time = 0;
  userGlobeOverride = null;
  document.querySelectorAll('.template-tab').forEach((b) => b.classList.toggle('active', b.dataset.tpl === tpl.id));
  persistState();
  updateCanvasResolution();
  renderTimelineTicks();
  renderInspector();
});

document.getElementById('aspect-group').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-aspect]');
  if (!btn) return;
  appState.aspectId = btn.dataset.aspect;
  document.querySelectorAll('.aspect-btn').forEach((b) => b.classList.toggle('active', b.dataset.aspect === appState.aspectId));
  persistState();
  updateCanvasResolution();
});

document.getElementById('btn-open-export').addEventListener('click', () => {
  showExportModal = true;
  renderModals();
});

document.getElementById('btn-safezone').addEventListener('click', (e) => {
  appState.showSafeZone = !appState.showSafeZone;
  e.currentTarget.classList.toggle('active', appState.showSafeZone);
  document.getElementById('safezone-overlay').classList.toggle('hidden', !appState.showSafeZone);
});

document.getElementById('btn-snapshot').addEventListener('click', () => {
  const aspect = ASPECT_PRESETS[appState.aspectId] || ASPECT_PRESETS['9:16'];
  const tpl = getTemplate(appState.templateId);
  exportPngSnapshot({
    width: aspect.width,
    height: aspect.height,
    t: appState.time,
    renderFrame: (c, w, h, t) => tpl.renderFrame(c, w, h, t, getActiveTemplateState(), userGlobeOverride),
    filename: `reelwrap-${tpl.id}-frame.png`,
  });
  showToast('Saved high-res PNG frame');
});

btnPlay.addEventListener('click', () => setPlaying(!appState.playing));

document.getElementById('btn-restart').addEventListener('click', () => {
  appState.time = 0;
  lastCueKey = -2;
  userGlobeOverride = null;
  setPlaying(true);
});

const speeds = [0.75, 1, 1.5, 2];
btnSpeed.addEventListener('click', () => {
  const next = speeds[(speeds.indexOf(appState.speed) + 1) % speeds.length];
  appState.speed = next;
  btnSpeed.textContent = `${next}×`;
});

// Timeline Scrubbing
const scrubber = document.getElementById('timeline-scrubber');
let scrubbing = false;

function scrubToEvent(e) {
  const rect = scrubber.getBoundingClientRect();
  const p = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const tl = getTemplate(appState.templateId).getTimeline(getActiveTemplateState());
  appState.time = p * tl.total;
  userGlobeOverride = null;
}

scrubber.addEventListener('pointerdown', (e) => {
  scrubbing = true;
  scrubber.setPointerCapture(e.pointerId);
  scrubToEvent(e);
});
scrubber.addEventListener('pointermove', (e) => {
  if (scrubbing) scrubToEvent(e);
});
scrubber.addEventListener('pointerup', () => {
  scrubbing = false;
});

// Interactive Globe Orbit Dragging (pauses & lets you spin the Earth freely!)
canvas.addEventListener('pointerdown', (e) => {
  const tpl = getTemplate(appState.templateId);
  if (!tpl.draggable) return;
  if (!userGlobeOverride) {
    const first = appState.flight.flights[0];
    userGlobeOverride = {
      lng: first ? first.from.lng : 40,
      lat: first ? first.from.lat : 20,
    };
  }
  setPlaying(false);
  dragState = { x: e.clientX, y: e.clientY, startLng: userGlobeOverride.lng, startLat: userGlobeOverride.lat };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState || !userGlobeOverride) return;
  const dx = e.clientX - dragState.x;
  const dy = e.clientY - dragState.y;
  userGlobeOverride.lng = wrapLng(dragState.startLng - dx * 0.38);
  userGlobeOverride.lat = clampLat(dragState.startLat + dy * 0.35);
});

canvas.addEventListener('pointerup', () => {
  dragState = null;
});

// Spacebar play/pause shortcut (when not typing in inputs)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    setPlaying(!appState.playing);
  }
});

// ── Main Render Loop ──
function loop(now) {
  const dt = Math.min(0.1, (now - lastFrameMs) / 1000);
  lastFrameMs = now;

  const tpl = getTemplate(appState.templateId);
  const state = getActiveTemplateState();
  const tl = tpl.getTimeline(state);

  if (appState.playing && !scrubbing && !showExportModal) {
    appState.time += dt * appState.speed;
    if (appState.time >= tl.total) {
      appState.time = 0;
      lastCueKey = -2;
    }
  }

  const info = tpl.renderFrame(ctx, canvas.width, canvas.height, appState.time, state, userGlobeOverride);

  // Play subtle preview audio cue on transitions when playing
  if (appState.playing && !showExportModal && typeof info.cueKey === 'number' && info.cueKey !== lastCueKey) {
    if (info.cueType && audioEngine.ctx?.state === 'running') {
      audioEngine.playLegCue(info.cueType);
    }
    lastCueKey = info.cueKey;
  }

  const pct = tl.total > 0 ? Math.min(100, (appState.time / tl.total) * 100) : 0;
  timelineFill.style.width = `${pct}%`;
  timelineKnob.style.left = `${pct}%`;
  timeReadout.textContent = `${formatClock(appState.time)} / ${formatClock(tl.total)}`;
  legReadout.textContent = info.statusText || '—';

  requestAnimationFrame(loop);
}

// Live-sync the left Stops summary bar as soon as OSRM returns exact highway distances
onRoadRouteLoaded(() => {
  const el = document.getElementById('j-summary-dist');
  if (!el || appState.templateId !== 'satellite-journey') return;
  const st = appState.journey;
  let totalKm = 0;
  for (const l of st.legs) {
    const info = getLegPathCoords(l);
    totalKm += info.roadKm || distanceKm(l.from, l.to);
  }
  const useMiles = st.units === 'mi';
  el.textContent = Math.round(useMiles ? kmToMiles(totalKm) : totalKm).toLocaleString();
});

// ── Boot ──
updateCanvasResolution();
renderTimelineTicks();
renderInspector();
requestAnimationFrame(loop);
