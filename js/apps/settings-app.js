// System Settings App
// Row 1 (Light): 라이트 그레이, 화이트
// Row 2 (Dark):  다크 그레이, 블랙
// Bidirectional automatic sync between Theme Toggle and Monochrome Matte Wallpapers.

const WALLPAPERS = [
  {
    id: 'light-gray',
    label: '라이트 그레이',
    tone: '라이트',
    preview: 'radial-gradient(circle at 28% 30%, rgba(255,255,255,0.72), transparent 56%), radial-gradient(circle at 74% 72%, rgba(182,190,204,0.65), transparent 52%), linear-gradient(150deg, #e2e6ec 0%, #cdd3dc 100%)'
  },
  {
    id: 'white',
    label: '화이트',
    tone: '라이트',
    preview: 'radial-gradient(circle at 28% 30%, rgba(255,255,255,0.96), transparent 56%), radial-gradient(circle at 74% 72%, rgba(226,230,238,0.72), transparent 52%), linear-gradient(150deg, #fafbfc 0%, #ebeff4 100%)'
  },
  {
    id: 'dark-gray',
    label: '다크 그레이',
    tone: '다크',
    preview: 'radial-gradient(circle at 28% 30%, rgba(92,100,114,0.58), transparent 56%), radial-gradient(circle at 74% 72%, rgba(50,55,66,0.65), transparent 52%), linear-gradient(150deg, #323740 0%, #1d2027 100%)'
  },
  {
    id: 'black',
    label: '블랙',
    tone: '다크',
    preview: 'radial-gradient(circle at 28% 30%, rgba(56,60,70,0.44), transparent 56%), radial-gradient(circle at 74% 72%, rgba(26,28,34,0.58), transparent 52%), linear-gradient(150deg, #13151b 0%, #050608 100%)'
  }
];

const SUN_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

export function mountSettingsApp(container, ctx) {
  const currentWp = ctx.getWallpaper();
  const currentTheme = ctx.getTheme();
  const currentLevel = ctx.getGlassLevel();

  container.innerHTML = `
    <div class="settings-app">
      <div class="settings-section">
        <div class="settings-heading">화면 테마</div>
        <div class="theme-toggle-row">
          <div class="theme-toggle-label">
            <span class="theme-toggle-title" data-el="theme-title"></span>
            <span class="theme-toggle-sub" data-el="theme-sub"></span>
          </div>
          <button
            type="button"
            role="switch"
            class="theme-switch"
            data-ctrl="theme"
            aria-checked="false"
            aria-label="다크 모드 전환"
          >
            <span class="theme-switch-thumb" data-el="theme-thumb"></span>
          </button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-heading">데스크톱 배경화면</div>
        <div class="wallpaper-grid" data-el="wallpaper-grid"></div>
      </div>

      <div class="settings-section">
        <div class="settings-heading">리퀴드 글래스</div>

        <div class="settings-row">
          <div class="settings-row-head">
            <span>리퀴드 글래스 효과</span>
          </div>
          <input
            type="range"
            class="liquid-slider"
            min="0"
            max="1"
            step="0.01"
            value="1.00"
            data-ctrl="glass"
            aria-label="리퀴드 글래스 효과 조절"
          />
        </div>

        <div>
          <button type="button" class="glass-pill" data-action="reset">기본 설정으로 복원</button>
        </div>
      </div>
    </div>
  `;

  const themeBtn = container.querySelector('[data-ctrl="theme"]');
  const themeTitle = container.querySelector('[data-el="theme-title"]');
  const themeSub = container.querySelector('[data-el="theme-sub"]');
  const themeThumb = container.querySelector('[data-el="theme-thumb"]');
  const wallpaperGrid = container.querySelector('[data-el="wallpaper-grid"]');
  const glassSlider = container.querySelector('[data-ctrl="glass"]');

  for (const wp of WALLPAPERS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wallpaper-option';
    btn.dataset.wp = wp.id;

    const swatch = document.createElement('span');
    swatch.className = 'wallpaper-swatch';
    swatch.style.background = wp.preview;

    const meta = document.createElement('span');
    meta.className = 'wallpaper-option-meta';

    const label = document.createElement('span');
    label.textContent = wp.label;

    const badge = document.createElement('span');
    badge.className = 'wallpaper-badge';
    badge.textContent = wp.tone;

    meta.append(label, badge);
    btn.append(swatch, meta);
    wallpaperGrid.appendChild(btn);
  }

  function syncUI({ wallpaper, theme, glassLevel }) {
    const dark = theme === 'dark';
    themeBtn.setAttribute('aria-checked', String(dark));
    themeTitle.textContent = dark ? '다크 모드' : '라이트 모드';
    themeSub.textContent = dark
      ? '독·리퀴드 글래스에 블랙 틴트 적용 중'
      : '기본 화이트 리퀴드 글래스 적용 중';
    themeThumb.innerHTML = dark ? MOON_SVG : SUN_SVG;

    container.querySelectorAll('[data-wp]').forEach((b) => {
      b.classList.toggle('active', b.dataset.wp === wallpaper);
    });

    if (document.activeElement !== glassSlider) {
      glassSlider.value = Number(glassLevel).toFixed(2);
    }
  }

  syncUI({ wallpaper: currentWp, theme: currentTheme, glassLevel: currentLevel });

  themeBtn.addEventListener('click', () => {
    ctx.setTheme(ctx.getTheme() === 'dark' ? 'light' : 'dark');
  });

  container.querySelectorAll('[data-wp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.setWallpaper(btn.dataset.wp);
    });
  });

  glassSlider.addEventListener('input', () => {
    ctx.setGlassLevel(Number.parseFloat(glassSlider.value));
  });

  container.querySelector('[data-action="reset"]').addEventListener('click', () => {
    ctx.resetPreferences();
  });

  const unsub = ctx.onPrefsChange(syncUI);
  return () => unsub();
}
