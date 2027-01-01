// Central App & Project Registry
// Large, optically centered solid white icons over each app's signature gradient.

import { mountHangangApp } from './apps/hangang-app.js';
import { mountMedCalcApp } from './apps/medcalc-app.js';
import { mountSettingsApp } from './apps/settings-app.js';

export const APP_REGISTRY = [
  {
    id: 'hangang',
    name: '한강 수온',
    route: '/hangang',
    category: 'project',
    fullBleed: true,
    defaultSize: { width: 500, height: 590 },
    defaultPos: { x: 110, y: 28 },
    iconGradient: 'linear-gradient(145deg, rgba(114, 198, 255, 0.94), rgba(76, 146, 240, 0.92))',
    iconSvg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="#ffffff" aria-hidden="true">
        <!-- Optically centered solid white water droplet -->
        <path d="M14 3.2C14 3.2 6.8 11.5 6.8 16.5a7.2 7.2 0 0 0 14.4 0C21.2 11.5 14 3.2 14 3.2Z"/>
      </svg>
    `,
    mount: mountHangangApp
  },
  {
    id: 'medcalc',
    name: '약물 계산기',
    route: '/medcalc',
    category: 'project',
    fullBleed: true,
    defaultSize: { width: 510, height: 640 },
    defaultPos: { x: 240, y: 36 },
    iconGradient: 'linear-gradient(145deg, rgba(122, 212, 196, 0.95), rgba(86, 168, 206, 0.94))',
    iconSvg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="#ffffff" aria-hidden="true">
        <defs>
          <mask id="comet-syringe-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="28" height="28">
            <rect width="28" height="28" fill="#ffffff"/>
            <!-- 2 transparent graduation notches on the elongated barrel -->
            <rect x="13.7" y="11.4" width="4.4" height="1.45" rx="0.72" fill="#000000"/>
            <rect x="13.7" y="15.3" width="4.4" height="1.45" rx="0.72" fill="#000000"/>
          </mask>
        </defs>
        <g transform="rotate(45 14 14)" mask="url(#comet-syringe-cut)">
          <!-- Plunger thumb pad & stem -->
          <rect x="9.9" y="0.9" width="8.2" height="2.1" rx="1.05"/>
          <rect x="12.7" y="2.7" width="2.6" height="3.6"/>
          <!-- Barrel flange -->
          <rect x="8.5" y="6.0" width="11.0" height="2.2" rx="1.1"/>
          <!-- Elongated syringe barrel -->
          <rect x="10.2" y="7.9" width="7.6" height="12.3" rx="1.7"/>
          <!-- Compact Luer needle hub -->
          <path d="M12.3 19.9h3.4l-.45 2.0h-2.5Z"/>
          <!-- Slender realistic needle -->
          <path d="M13.45 21.7h1.1l-.28 5.5a.27.27 0 0 1-.54 0Z"/>
        </g>
      </svg>
    `,
    mount: mountMedCalcApp
  },
  {
    id: 'settings',
    name: '설정',
    route: '/settings',
    category: 'system',
    fullBleed: false,
    defaultSize: { width: 400, height: 556 },
    defaultPos: { x: 660, y: 42 },
    iconGradient: 'linear-gradient(145deg, rgba(162, 174, 194, 0.94), rgba(116, 130, 154, 0.94))',
    iconSvg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="#ffffff" aria-hidden="true">
        <defs>
          <mask id="comet-gear-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="28" height="28">
            <rect width="28" height="28" fill="#ffffff"/>
            <circle cx="14" cy="14" r="3.5" fill="#000000"/>
          </mask>
        </defs>
        <g mask="url(#comet-gear-cut)">
          <circle cx="14" cy="14" r="7.7"/>
          <rect x="12.05" y="3.4" width="3.9" height="21.2" rx="1.65"/>
          <rect x="12.05" y="3.4" width="3.9" height="21.2" rx="1.65" transform="rotate(45 14 14)"/>
          <rect x="12.05" y="3.4" width="3.9" height="21.2" rx="1.65" transform="rotate(90 14 14)"/>
          <rect x="12.05" y="3.4" width="3.9" height="21.2" rx="1.65" transform="rotate(135 14 14)"/>
        </g>
      </svg>
    `,
    mount: mountSettingsApp
  }
];

export function getAppById(id) {
  return APP_REGISTRY.find((a) => a.id === id) || null;
}

export function getAppByPath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/') return null;
  const byRoute = APP_REGISTRY.find((a) => a.route === clean);
  if (byRoute) return byRoute;
  const match = clean.match(/^\/app\/([^/]+)$/);
  if (match) return getAppById(match[1]);
  return null;
}
