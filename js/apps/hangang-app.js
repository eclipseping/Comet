// Real-time Han River Water Temperature App
// - 3D Pastel Distant Seoul Horizon inside the app
// - Auto-updates every 30 minutes
// - Smooth animated count-up / count-down number transitions when switching stations
// - Minimal LIVE + time scrubber bar (no preset buttons, 2 metric blocks)

import { HanRiverPastelScene, getTimePhaseInfo } from '../hangang-scene.js';
import { RollingNumber } from '../num-motion.js';

const AUTO_REFRESH_MS = 30 * 60 * 1000; // 30 minutes
const SEASONAL_BASE_TEMP = [2.4, 3.2, 6.8, 12.4, 17.6, 22.1, 24.8, 26.2, 22.9, 17.4, 11.3, 5.1];

function getKstClientFallback() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const kst = new Date(utcMs + 9 * 3600000);
  const monthIdx = kst.getMonth();
  const hour = kst.getHours() + kst.getMinutes() / 60;
  const diurnal = Math.sin(((hour - 9) / 24) * Math.PI * 2) * 0.7;
  const base = SEASONAL_BASE_TEMP[monthIdx] + diurnal;
  const stamp = `${kst.getFullYear()}-${String(kst.getMonth() + 1).padStart(2, '0')}-${String(kst.getDate()).padStart(2, '0')} ${String(kst.getHours()).padStart(2, '0')}:00`;

  const stations = [
    { id: '선유', name: '선유', temp: Number(base.toFixed(1)), ph: 7.4, time: stamp },
    { id: '노량진', name: '노량진', temp: Number((base + 0.1).toFixed(1)), ph: 7.5, time: stamp },
    { id: '중랑천', name: '중랑천', temp: Number((base - 0.3).toFixed(1)), ph: 7.5, time: stamp },
    { id: '탄천', name: '탄천', temp: Number((base + 0.5).toFixed(1)), ph: 7.1, time: stamp },
    { id: '안양천', name: '안양천', temp: Number((base + 0.6).toFixed(1)), ph: 7.0, time: stamp }
  ];

  return {
    ok: true,
    live: false,
    source: 'KST 계절 추정치 (오프라인)',
    updatedAt: stamp,
    primary: stations[0],
    stations
  };
}

function getTempContext(temp) {
  if (temp < 6) {
    return {
      label: '차가운 겨울 한강',
      quote: '손끝이 시릴 만큼 맑고 차가운 강물이에요. 잔잔한 겨울 강변의 공기가 느껴집니다.'
    };
  }
  if (temp < 13) {
    return {
      label: '서늘하고 청량함',
      quote: '한강 특유의 선선한 공기가 감도는 온도예요. 천천히 강변을 걷기 좋은 수온입니다.'
    };
  }
  if (temp < 20) {
    return {
      label: '온화하고 잔잔함',
      quote: '계절의 빛이 부드럽게 비치는 평온한 한강입니다. 수면 위로 윤슬이 고요히 흐릅니다.'
    };
  }
  if (temp < 25) {
    return {
      label: '포근한 여름 수온',
      quote: '햇살을 머금은 따뜻한 강물이에요. 선선한 강바람과 함께 야경을 감상하기 좋습니다.'
    };
  }
  return {
    label: '한여름의 열기',
    quote: '한여름의 온기가 깊게 스며든 한강입니다. 해 질 녘의 잔잔한 빛이 잘 어울리는 시간이에요.'
  };
}

function formatHourText(hourFloat) {
  const totalMins = Math.min(1439, Math.max(0, Math.round((((hourFloat % 24) + 24) % 24) * 60)));
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export async function fetchHangangTemperature() {
  try {
    const res = await fetch('/api/hangang', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json && Array.isArray(json.stations) && json.stations.length > 0) {
        return json;
      }
    }
  } catch {
    // Fall through
  }

  return getKstClientFallback();
}

export function mountHangangApp(container, ctx, windowEl) {
  let state = {
    data: null,
    selectedStationId: null,
    hourOverride: null,
    loading: false
  };

  container.innerHTML = `
    <div class="hangang-stage" data-hg-dark="false">
      <canvas class="hangang-bg-canvas" aria-label="시간에 따라 변하는 3D 파스텔 한강 원경"></canvas>

      <div class="hangang-content">
        <div class="hangang-hero hg-glass">
          <div class="hangang-hero-top">
            <div class="status-badge" data-el="status-badge">
              <span class="dot"></span>
              <span data-el="status-text">불러오는 중...</span>
            </div>
            <button type="button" class="hg-btn" data-action="refresh" title="수온 새로고침">
              <svg data-el="refresh-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
              <span>새로고침</span>
            </button>
          </div>

          <div class="temp-readout-row">
            <div class="temp-big tabular-nums" data-el="temp-wrap">
              <span data-el="temp-num">--.-</span><span class="temp-unit">°C</span>
            </div>
            <div class="temp-mood">
              <div class="temp-mood-title" data-el="mood-title">한강 수온 확인 중</div>
              <div class="temp-mood-sub" data-el="mood-sub">서울시 측정소</div>
            </div>
          </div>

          <div class="hangang-quote" data-el="temp-quote">
            실시간 한강 수온 데이터를 불러오고 있습니다.
          </div>
        </div>

        <div class="hangang-scenic-spacer" aria-hidden="true"></div>

        <div class="hangang-lower">
          <div class="station-strip" data-el="station-strip" aria-label="한강 측정소 선택"></div>

          <div class="metrics-grid">
            <div class="metric-card hg-glass">
              <div class="metric-label">수소이온 (pH)</div>
              <div class="metric-value tabular-nums" data-el="metric-ph">--</div>
              <div class="metric-sub" data-el="metric-ph-sub">수질 정상</div>
            </div>
            <div class="metric-card hg-glass">
              <div class="metric-label">측정 시각</div>
              <div class="metric-value tabular-nums" data-el="metric-time">--:--</div>
              <div class="metric-sub">KST 기준</div>
            </div>
          </div>

          <div class="time-card hg-glass">
            <div class="time-card-header">
              <button type="button" class="live-time-chip is-live" data-action="live-time" title="실시간 KST로 돌아가기">
                <span class="live-chip-dot" aria-hidden="true"></span>
                <span data-el="live-label">LIVE</span>
              </button>
              <span class="time-current-readout tabular-nums" data-el="slider-time">--:--</span>
            </div>

            <input
              type="range"
              min="0"
              max="1439"
              step="1"
              value="720"
              class="liquid-slider"
              data-el="time-slider"
              aria-label="한강 배경 시간 조절"
            />
          </div>

          <div class="hangang-footer">
            <span data-el="source-label">데이터 출처 확인 중...</span>
            <span>30분 자동 갱신</span>
          </div>
        </div>
      </div>
    </div>
  `;

  const stage = container.querySelector('.hangang-stage');
  const canvas = container.querySelector('.hangang-bg-canvas');
  const el = (name) => container.querySelector(`[data-el="${name}"]`);
  const liveTimeBtn = container.querySelector('[data-action="live-time"]');
  const timeSlider = el('time-slider');

  function applyThemeFromPalette(isDark) {
    stage.dataset.hgDark = isDark ? 'true' : 'false';
    if (windowEl) {
      windowEl.style.color = isDark ? 'rgba(255,255,255,0.94)' : 'rgba(24,38,64,0.92)';
    }
  }

  const scene = new HanRiverPastelScene(canvas, {
    onPaletteChange(palette) {
      applyThemeFromPalette(palette.phase.isDark);
    }
  });

  const tempRoller = new RollingNumber(el('temp-num'), '--.-');
  const phRoller = new RollingNumber(el('metric-ph'), '--');

  function syncTimeUI() {
    const activeHour = scene.getCurrentHourKST();
    const phase = getTimePhaseInfo(activeHour);
    const totalMins = state.hourOverride !== null
      ? Math.min(1439, Math.max(0, Math.round(state.hourOverride * 60)))
      : Math.min(1439, Math.max(0, Math.floor(activeHour * 60)));
    const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const mm = String(totalMins % 60).padStart(2, '0');

    applyThemeFromPalette(phase.isDark);

    const isLive = state.hourOverride === null;
    liveTimeBtn.classList.toggle('is-live', isLive);
    el('slider-time').textContent = `${hh}:${mm}`;

    if (document.activeElement !== timeSlider) {
      timeSlider.value = String(totalMins);
    }
  }

  function renderData(animateNumbers = false) {
    const data = state.data;
    if (!data) return;

    const stations = data.stations || [];
    let current = stations.find((s) => s.id === state.selectedStationId || s.name === state.selectedStationId);
    if (!current) {
      current = data.primary || stations[0];
      if (current) state.selectedStationId = current.id;
    }

    const badge = el('status-badge');
    badge.classList.toggle('fallback', !data.live);
    el('status-text').textContent = data.live ? `실시간 · ${current.name}` : `추정치 · ${current.name}`;

    if (current) {
      tempRoller.set(current.temp.toFixed(1), animateNumbers);

      const mood = getTempContext(current.temp);
      el('mood-title').textContent = mood.label;
      el('mood-sub').textContent = `${current.name} 측정소`;
      el('temp-quote').textContent = mood.quote;

      const targetPh = current.ph !== null ? current.ph : 7.4;
      phRoller.set(targetPh.toFixed(1), animateNumbers);

      el('metric-ph-sub').textContent =
        targetPh >= 6.5 && targetPh <= 8.5 ? '양호한 수질' : '정상 범위';

      const timePart = (current.time || data.updatedAt || '').split(' ')[1] || current.time || '방금';
      el('metric-time').textContent = timePart.slice(0, 5);
    }

    el('source-label').textContent = data.source;

    const strip = el('station-strip');
    strip.replaceChildren();
    for (const s of stations) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `station-pill${s.id === state.selectedStationId ? ' active' : ''}`;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = String(s.name ?? '');
      const tempSpan = document.createElement('span');
      tempSpan.className = 'tabular-nums';
      tempSpan.style.opacity = '0.8';
      tempSpan.textContent = `${Number(s.temp).toFixed(1)}°`;
      btn.append(nameSpan, tempSpan);
      btn.addEventListener('click', () => {
        if (state.selectedStationId === s.id) return;
        state.selectedStationId = s.id;
        renderData(true);
      });
      strip.appendChild(btn);
    }
  }

  async function refresh(animateOnChange = false) {
    if (state.loading) return;
    state.loading = true;
    el('refresh-icon').classList.add('spin');
    state.data = await fetchHangangTemperature();
    state.loading = false;
    el('refresh-icon').classList.remove('spin');
    renderData(animateOnChange);
  }

  container.querySelector('[data-action="refresh"]').addEventListener('click', () => refresh(true));

  liveTimeBtn.addEventListener('click', () => {
    state.hourOverride = null;
    scene.setHourOverride(null);
    syncTimeUI();
  });

  timeSlider.addEventListener('input', (e) => {
    const mins = Math.min(1439, Math.max(0, Number.parseInt(e.target.value, 10) || 0));
    const val = mins / 60;
    state.hourOverride = val;
    scene.setHourOverride(val);
    syncTimeUI();
  });

  syncTimeUI();
  refresh(false);

  // Update clock UI every 15s & auto-refresh Han River data every 30 minutes
  const clockTickId = setInterval(syncTimeUI, 15000);
  const dataRefreshId = setInterval(() => refresh(true), AUTO_REFRESH_MS);

  return () => {
    clearInterval(clockTickId);
    clearInterval(dataRefreshId);
    scene.destroy();
  };
}
