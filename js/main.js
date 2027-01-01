// comet Virtual Desktop Bootstrap
// Matte Glass + Matte 3D Monochrome Wallpapers (light-gray, white, dark-gray, black)
// with bidirectional automatic Light/Dark mode synchronization.

import { APP_REGISTRY, getAppByPath } from './app-registry.js';
import { WindowManager } from './window-manager.js';
import { MatteDesktopWallpaper } from './wallpaper-3d.js';

const SETTINGS_KEY = 'comet_desktop_settings_v4';
const LIGHT_WALLPAPERS = new Set(['light-gray', 'white']);
const DARK_WALLPAPERS = new Set(['dark-gray', 'black']);
const VALID_WALLPAPERS = new Set([...LIGHT_WALLPAPERS, ...DARK_WALLPAPERS]);

const savedPrefs = (() => {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  } catch {
    return {};
  }
})();

let currentWallpaper = VALID_WALLPAPERS.has(savedPrefs.wallpaper) ? savedPrefs.wallpaper : 'light-gray';
let lastLightWallpaper = LIGHT_WALLPAPERS.has(savedPrefs.lastLightWallpaper) ? savedPrefs.lastLightWallpaper : 'light-gray';
let lastDarkWallpaper = DARK_WALLPAPERS.has(savedPrefs.lastDarkWallpaper) ? savedPrefs.lastDarkWallpaper : 'dark-gray';
let currentTheme = DARK_WALLPAPERS.has(currentWallpaper) ? 'dark' : 'light';
let glassLevel = typeof savedPrefs.glassLevel === 'number'
  ? Math.max(0, Math.min(1, savedPrefs.glassLevel))
  : 1.0;

// Mount Matte 3D Monochrome Wallpaper Engine
const wpCanvas = document.getElementById('wallpaper-canvas');
const wallpaperEngine = wpCanvas ? new MatteDesktopWallpaper(wpCanvas, currentWallpaper) : null;

const prefSubscribers = new Set();
function notifyPrefSubscribers() {
  for (const fn of prefSubscribers) {
    fn({ wallpaper: currentWallpaper, theme: currentTheme, glassLevel });
  }
}

function persistPrefs() {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        wallpaper: currentWallpaper,
        theme: currentTheme,
        lastLightWallpaper,
        lastDarkWallpaper,
        glassLevel
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function applyPreferences() {
  const root = document.documentElement;
  root.dataset.wallpaper = currentWallpaper;
  root.dataset.theme = currentTheme;
  wallpaperEngine?.setWallpaper(currentWallpaper);

  const t = Math.max(0, Math.min(1, glassLevel));
  const blurPx = 2 + 22 * t;
  const opacity = 0.10 + 0.90 * t;
  const sheen = 0.14 + 0.86 * t;
  const borderScale = 0.42 + 0.58 * t;
  const cardScale = 0.22 + 0.78 * t;

  root.style.setProperty('--glass-blur', `${blurPx.toFixed(1)}px`);
  root.style.setProperty('--glass-opacity', opacity.toFixed(3));
  root.style.setProperty('--glass-sheen', sheen.toFixed(3));
  root.style.setProperty('--glass-border-scale', borderScale.toFixed(3));
  root.style.setProperty('--glass-card-scale', cardScale.toFixed(3));
}
applyPreferences();

const stageEl = document.getElementById('window-stage');
const dockEl = document.getElementById('desktop-dock');

const appContext = {
  getWallpaper: () => currentWallpaper,
  // Selecting a wallpaper automatically switches Light/Dark mode to match!
  setWallpaper(wpId) {
    if (!VALID_WALLPAPERS.has(wpId)) return;
    currentWallpaper = wpId;
    if (DARK_WALLPAPERS.has(wpId)) {
      lastDarkWallpaper = wpId;
      currentTheme = 'dark';
    } else {
      lastLightWallpaper = wpId;
      currentTheme = 'light';
    }
    applyPreferences();
    persistPrefs();
    notifyPrefSubscribers();
  },
  getTheme: () => currentTheme,
  // Toggling Light/Dark mode automatically switches wallpaper to matching monochrome tone!
  setTheme(mode) {
    const nextTheme = mode === 'dark' ? 'dark' : 'light';
    currentTheme = nextTheme;
    if (nextTheme === 'dark' && !DARK_WALLPAPERS.has(currentWallpaper)) {
      currentWallpaper = lastDarkWallpaper;
    } else if (nextTheme === 'light' && !LIGHT_WALLPAPERS.has(currentWallpaper)) {
      currentWallpaper = lastLightWallpaper;
    }
    applyPreferences();
    persistPrefs();
    notifyPrefSubscribers();
  },
  getGlassLevel: () => glassLevel,
  setGlassLevel(level) {
    glassLevel = Math.max(0, Math.min(1, Number(level)));
    applyPreferences();
    persistPrefs();
    notifyPrefSubscribers();
  },
  resetPreferences() {
    currentWallpaper = 'light-gray';
    lastLightWallpaper = 'light-gray';
    lastDarkWallpaper = 'dark-gray';
    currentTheme = 'light';
    glassLevel = 1.0;
    applyPreferences();
    persistPrefs();
    notifyPrefSubscribers();
  },
  onPrefsChange(fn) {
    prefSubscribers.add(fn);
    return () => prefSubscribers.delete(fn);
  }
};

const wm = new WindowManager(stageEl, {
  getContext: () => appContext,
  onStateChange: syncDockState
});

function buildDock() {
  dockEl.replaceChildren();
  let insertedDivider = false;
  const domParser = new DOMParser();

  for (const app of APP_REGISTRY) {
    if (app.category === 'system' && !insertedDivider) {
      const divider = document.createElement('div');
      divider.className = 'dock-divider';
      dockEl.appendChild(divider);
      insertedDivider = true;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-item';
    btn.dataset.appId = app.id;
    btn.setAttribute('aria-label', app.name);

    const tooltip = document.createElement('span');
    tooltip.className = 'dock-tooltip';
    tooltip.textContent = app.name;

    const icon = document.createElement('span');
    icon.className = 'dock-icon';
    icon.style.background = app.iconGradient;
    const svgDoc = domParser.parseFromString(String(app.iconSvg || '').trim(), 'image/svg+xml');
    const svgEl = svgDoc.documentElement;
    if (svgEl && svgEl.namespaceURI === 'http://www.w3.org/2000/svg' && svgEl.tagName.toLowerCase() === 'svg') {
      icon.appendChild(document.importNode(svgEl, true));
    }

    const dot = document.createElement('span');
    dot.className = 'dock-dot';

    btn.append(tooltip, icon, dot);

    btn.addEventListener('click', () => {
      wm.toggleFromDock(app);
    });

    dockEl.appendChild(btn);
  }

  const items = Array.from(dockEl.querySelectorAll('.dock-item'));
  dockEl.addEventListener('pointermove', (e) => {
    if (window.innerWidth <= 768) return;
    const dockRect = dockEl.getBoundingClientRect();
    const px = ((e.clientX - dockRect.left) / Math.max(1, dockRect.width)) * 100;
    dockEl.style.setProperty('--mx', `${px.toFixed(1)}%`);
    dockEl.style.setProperty('--my', '15%');

    for (const item of items) {
      const rect = item.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const dist = Math.abs(e.clientX - center);
      const influence = Math.max(0, 1 - dist / 120);
      const scale = 1 + influence * influence * 0.32;
      const lift = influence * influence * -9;
      item.style.transform = `translateY(${lift.toFixed(1)}px) scale(${scale.toFixed(3)})`;
    }
  });

  dockEl.addEventListener('pointerleave', () => {
    for (const item of items) {
      item.style.transform = '';
    }
  });
}

function syncDockState() {
  dockEl.querySelectorAll('.dock-item[data-app-id]').forEach((item) => {
    item.classList.toggle('running', wm.isRunning(item.dataset.appId));
  });
}

window.addEventListener('popstate', () => {
  const routeApp = getAppByPath(window.location.pathname);
  if (routeApp) {
    wm.open(routeApp, { standalone: true });
  } else if (wm.standaloneId) {
    wm.exitStandalone();
  }
});

// 24-hour fixed desktop clock
function updateDesktopClock() {
  const clockEl = document.getElementById('desktop-clock');
  if (!clockEl) return;
  const now = new Date();
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const mm = now.getMonth() + 1;
  const dd = now.getDate();
  const dow = days[now.getDay()];
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  clockEl.textContent = `${mm}월 ${dd}일 (${dow})  ${hh}:${min}`;
  clockEl.dateTime = now.toISOString();
}

updateDesktopClock();
setInterval(updateDesktopClock, 10000);

buildDock();
const initialRouteApp = getAppByPath(window.location.pathname);
if (initialRouteApp) {
  wm.open(initialRouteApp, { standalone: true });
}
