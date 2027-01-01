// Vercel Serverless Function: Real-time Han River Water Temperature API
// Primary: Official Seoul Open Data API (WPOSInformationTime) — works out of the box with
//          the public 'sample' key (latest 5 rows) or an optional SEOUL_OPEN_DATA_KEY env var.
// Secondary: api.hangang.life (community wrapper)
// Fallback: KST seasonal estimate if all upstream servers are unreachable.

const SEASONAL_BASE_TEMP = [
  2.4,  // Jan
  3.2,  // Feb
  6.8,  // Mar
  12.4, // Apr
  17.6, // May
  22.1, // Jun
  24.8, // Jul
  26.2, // Aug
  22.9, // Sep
  17.4, // Oct
  11.3, // Nov
  5.1   // Dec
];

const DEFAULT_STATIONS = [
  { id: '선유', name: '선유', offset: 0.0, ph: 7.4 },
  { id: '노량진', name: '노량진', offset: 0.1, ph: 7.5 },
  { id: '중랑천', name: '중랑천', offset: -0.3, ph: 7.5 },
  { id: '탄천', name: '탄천', offset: 0.5, ph: 7.1 },
  { id: '안양천', name: '안양천', offset: 0.6, ph: 7.0 }
];

// Prefer main Han River stem stations (선유, 노량진) ahead of tributaries
const STATION_PRIORITY = ['선유', '노량진', '광진', '구리', '중랑천', '탄천', '안양천'];

const MAX_UPSTREAM_BYTES = 512 * 1024;
const TEMP_MIN = -5;
const TEMP_MAX = 45;
const PH_MIN = 0;
const PH_MAX = 14;

function sanitizeText(value, maxLen) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isValidTemp(t) {
  return Number.isFinite(t) && t >= TEMP_MIN && t <= TEMP_MAX;
}

function isValidPh(p) {
  return Number.isFinite(p) && p >= PH_MIN && p <= PH_MAX;
}

function getKstNow() {
  const now = new Date();
  return new Date(now.getTime() + 9 * 60 * 60 * 1000);
}

function formatKstTimestamp(date) {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:00`;
}

function formatYmdHr(ymd, hr) {
  const cleanYmd = sanitizeText(ymd, 16);
  const cleanHr = sanitizeText(hr, 12);
  if (/^\d{8}$/.test(cleanYmd)) {
    return sanitizeText(`${cleanYmd.slice(0, 4)}-${cleanYmd.slice(4, 6)}-${cleanYmd.slice(6, 8)} ${cleanHr}`, 32);
  }
  return sanitizeText(`${cleanYmd} ${cleanHr}`, 32);
}

function sortStations(stations) {
  return [...stations].sort((a, b) => {
    const ia = STATION_PRIORITY.findIndex((p) => a.name.includes(p));
    const ib = STATION_PRIORITY.findIndex((p) => b.name.includes(p));
    const pa = ia === -1 ? 99 : ia;
    const pb = ib === -1 ? 99 : ib;
    return pa - pb;
  });
}

function parseSeoulWposRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  // Deduplicate by station name — rows arrive newest-first so keep first valid measurement per station
  const seen = new Map();
  for (const row of rows) {
    const name = sanitizeText(row?.MSRSTN_NM || row?.SITE_ID, 24);
    if (!name || seen.has(name)) continue;

    const temp = Number.parseFloat(row?.WATT ?? row?.W_TEMP);
    if (!isValidTemp(temp)) continue;

    const ph = Number.parseFloat(row?.TOT_PH ?? row?.W_PH);
    const time = formatYmdHr(row?.YMD ?? row?.MSR_DATE, row?.HR ?? row?.MSR_TIME);

    seen.set(name, {
      id: name,
      name,
      temp: Number(temp.toFixed(1)),
      ph: isValidPh(ph) ? Number(ph.toFixed(1)) : null,
      time
    });
  }

  return sortStations(Array.from(seen.values()));
}

function normalizeHangangLife(raw) {
  if (!raw || raw.STATUS === 'ERR') return [];
  const stations = [];

  const nestedMap = raw?.DATAs?.DATA?.HANGANG || raw?.DATAS?.DATA?.HANGANG || raw?.data?.HANGANG;
  if (nestedMap && typeof nestedMap === 'object' && !Array.isArray(nestedMap)) {
    for (const [rawName, info] of Object.entries(nestedMap)) {
      const name = sanitizeText(rawName, 24);
      if (!name) continue;
      const temp = Number.parseFloat(info?.TEMP ?? info?.temp);
      if (!isValidTemp(temp)) continue;
      const ph = Number.parseFloat(info?.PH ?? info?.ph);
      stations.push({
        id: name,
        name,
        temp: Number(temp.toFixed(1)),
        ph: isValidPh(ph) ? Number(ph.toFixed(1)) : null,
        time: sanitizeText(info?.LAST_UPDATE || info?.TIME || info?.time, 32)
      });
    }
  }

  return sortStations(stations);
}

function buildFallbackPayload(reason) {
  const kst = getKstNow();
  const monthIdx = kst.getUTCMonth();
  const hour = kst.getUTCHours() + kst.getUTCMinutes() / 60;
  const diurnal = Math.sin(((hour - 9) / 24) * Math.PI * 2) * 0.7;
  const base = SEASONAL_BASE_TEMP[monthIdx] + diurnal;
  const stamp = formatKstTimestamp(kst);

  const stations = DEFAULT_STATIONS.map((s) => ({
    id: s.name,
    name: s.name,
    temp: Number((base + s.offset).toFixed(1)),
    ph: s.ph,
    time: stamp
  }));

  return {
    ok: true,
    live: false,
    source: 'KST 계절 추정치 (오프라인 폴백)',
    reason: 'upstream_unavailable',
    updatedAt: stamp,
    primary: stations[0],
    stations
  };
}

async function fetchWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'error',
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Comet/1.0'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > MAX_UPSTREAM_BYTES) {
      throw new Error('upstream_payload_too_large');
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  const reqUrl = new URL(req.url || '/', 'http://localhost');
  if ([...reqUrl.searchParams.keys()].length > 0) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=600');
    res.status(400).json({ ok: false, error: 'Query parameters are not supported' });
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200');

  if (req.method === 'HEAD') {
    res.status(200).end();
    return;
  }

  const errors = [];

  // 1. Official Seoul Open Data API (WPOSInformationTime)
  // Note: openapi.seoul.go.kr:8088 only supports HTTP (no HTTPS on :443 or :8088).
  // Prefer the built-in public 'sample' key (latest 5 rows) unless a dedicated key is required.
  const seoulKey = (process.env.SEOUL_OPEN_DATA_KEY || 'sample').trim();
  const limit = seoulKey === 'sample' ? 5 : 10;
  try {
    const seoulUrl = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(seoulKey)}/json/WPOSInformationTime/1/${limit}/`;
    const raw = await fetchWithTimeout(seoulUrl, 8000);
    const rows = raw?.WPOSInformationTime?.row;
    const stations = parseSeoulWposRows(rows);
    if (stations.length > 0) {
      const primary = stations[0];
      return res.status(200).json({
        ok: true,
        live: true,
        source: '서울시 열린데이터광장 (수질자동측정망)',
        updatedAt: primary.time || formatKstTimestamp(getKstNow()),
        primary,
        stations
      });
    }
    errors.push(`seoul_wpos:empty(${raw?.WPOSInformationTime?.RESULT?.CODE || raw?.RESULT?.CODE || 'unknown'})`);
  } catch (err) {
    errors.push(`seoul_wpos:${err?.message || 'error'}`);
  }

  // 2. Secondary fallback: Public Hangang Life API
  try {
    const raw = await fetchWithTimeout('https://api.hangang.life/', 4000);
    const stations = normalizeHangangLife(raw);
    if (stations.length > 0) {
      const primary = stations[0];
      return res.status(200).json({
        ok: true,
        live: true,
        source: '서울시 수질자동측정망 (hangang.life)',
        updatedAt: primary.time || formatKstTimestamp(getKstNow()),
        primary,
        stations
      });
    }
    errors.push(`hangang_life:${raw?.MSG || 'empty'}`);
  } catch (err) {
    errors.push(`hangang_life:${err?.message || 'error'}`);
  }

  if (errors.length > 0) {
    console.warn('[api/hangang] fallback triggered:', errors.join('; '));
  }
  return res.status(200).json(buildFallbackPayload('upstream_unavailable'));
}
