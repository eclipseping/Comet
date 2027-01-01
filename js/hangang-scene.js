// 3D Pastel Distant Seoul Horizon & Cinematic Lighting Engine (WebGL)
// Renders ONLY inside the Han River Water Temperature app.
// Combines true 3D pastel architectural geometry (lit/shaded facets, rim light, aerial haze)
// with volumetric sun/moon scattering, soft horizon light-wrap, and shimmering reflective water.

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// Preserved dreamy pastel Seoul palettes (normalized 0..1 RGB) with upgraded lighting cues
const PASTEL_KEYFRAMES = [
  {
    hour: 0.0,
    skyTop: [0.14, 0.17, 0.29],
    skyMid: [0.22, 0.26, 0.40],
    skyLow: [0.34, 0.39, 0.54],
    fog: [0.34, 0.39, 0.54],
    sunColor: [0.84, 0.90, 1.0],
    ambientSky: [0.36, 0.42, 0.60],
    ambientGround: [0.16, 0.20, 0.34],
    waterDeep: [0.16, 0.20, 0.34],
    waterShallow: [0.30, 0.36, 0.52],
    sunStrength: 0.52,
    rimStrength: 0.55,
    cityGlow: 0.85,
    starAlpha: 0.72,
    isDark: true
  },
  {
    hour: 5.1,
    skyTop: [0.28, 0.29, 0.48],
    skyMid: [0.54, 0.46, 0.63],
    skyLow: [0.89, 0.69, 0.74],
    fog: [0.86, 0.69, 0.74],
    sunColor: [1.0, 0.84, 0.76],
    ambientSky: [0.68, 0.58, 0.72],
    ambientGround: [0.42, 0.38, 0.52],
    waterDeep: [0.42, 0.42, 0.58],
    waterShallow: [0.80, 0.66, 0.74],
    sunStrength: 0.88,
    rimStrength: 0.92,
    cityGlow: 0.36,
    starAlpha: 0.24,
    isDark: true
  },
  {
    hour: 7.4,
    skyTop: [0.48, 0.69, 0.90],
    skyMid: [0.69, 0.82, 0.94],
    skyLow: [0.93, 0.92, 0.94],
    fog: [0.90, 0.92, 0.96],
    sunColor: [1.0, 0.96, 0.88],
    ambientSky: [0.76, 0.85, 0.95],
    ambientGround: [0.56, 0.66, 0.78],
    waterDeep: [0.54, 0.70, 0.86],
    waterShallow: [0.76, 0.85, 0.93],
    sunStrength: 1.05,
    rimStrength: 0.78,
    cityGlow: 0.0,
    starAlpha: 0.0,
    isDark: false
  },
  {
    hour: 12.8,
    skyTop: [0.45, 0.68, 0.92],
    skyMid: [0.65, 0.82, 0.96],
    skyLow: [0.88, 0.94, 0.98],
    fog: [0.87, 0.93, 0.97],
    sunColor: [1.0, 0.99, 0.95],
    ambientSky: [0.78, 0.87, 0.96],
    ambientGround: [0.54, 0.67, 0.80],
    waterDeep: [0.50, 0.69, 0.86],
    waterShallow: [0.72, 0.85, 0.94],
    sunStrength: 1.12,
    rimStrength: 0.72,
    cityGlow: 0.0,
    starAlpha: 0.0,
    isDark: false
  },
  {
    hour: 17.7,
    skyTop: [0.45, 0.49, 0.70],
    skyMid: [0.81, 0.60, 0.67],
    skyLow: [0.98, 0.77, 0.65],
    fog: [0.95, 0.75, 0.67],
    sunColor: [1.0, 0.84, 0.64],
    ambientSky: [0.76, 0.62, 0.70],
    ambientGround: [0.50, 0.44, 0.56],
    waterDeep: [0.54, 0.49, 0.63],
    waterShallow: [0.90, 0.71, 0.68],
    sunStrength: 1.24,
    rimStrength: 1.15,
    cityGlow: 0.28,
    starAlpha: 0.04,
    isDark: false
  },
  {
    hour: 19.4,
    skyTop: [0.24, 0.27, 0.46],
    skyMid: [0.44, 0.39, 0.59],
    skyLow: [0.68, 0.52, 0.67],
    fog: [0.61, 0.50, 0.66],
    sunColor: [0.95, 0.84, 0.98],
    ambientSky: [0.52, 0.48, 0.68],
    ambientGround: [0.28, 0.28, 0.44],
    waterDeep: [0.28, 0.30, 0.46],
    waterShallow: [0.54, 0.46, 0.62],
    sunStrength: 0.72,
    rimStrength: 0.80,
    cityGlow: 0.68,
    starAlpha: 0.44,
    isDark: true
  },
  {
    hour: 21.5,
    skyTop: [0.15, 0.18, 0.31],
    skyMid: [0.23, 0.28, 0.42],
    skyLow: [0.35, 0.40, 0.55],
    fog: [0.35, 0.40, 0.55],
    sunColor: [0.85, 0.91, 1.0],
    ambientSky: [0.38, 0.44, 0.62],
    ambientGround: [0.17, 0.21, 0.35],
    waterDeep: [0.17, 0.21, 0.35],
    waterShallow: [0.31, 0.37, 0.53],
    sunStrength: 0.56,
    rimStrength: 0.58,
    cityGlow: 0.85,
    starAlpha: 0.72,
    isDark: true
  },
  {
    hour: 24.0,
    skyTop: [0.14, 0.17, 0.29],
    skyMid: [0.22, 0.26, 0.40],
    skyLow: [0.34, 0.39, 0.54],
    fog: [0.34, 0.39, 0.54],
    sunColor: [0.84, 0.90, 1.0],
    ambientSky: [0.36, 0.42, 0.60],
    ambientGround: [0.16, 0.20, 0.34],
    waterDeep: [0.16, 0.20, 0.34],
    waterShallow: [0.30, 0.36, 0.52],
    sunStrength: 0.52,
    rimStrength: 0.55,
    cityGlow: 0.85,
    starAlpha: 0.72,
    isDark: true
  }
];

export function getTimePhaseInfo(hourFloat) {
  const h = ((hourFloat % 24) + 24) % 24;
  if (h >= 4.5 && h < 6.7) return { key: 'dawn', label: '새벽', icon: '🌅', isDark: h < 5.7 };
  if (h >= 6.7 && h < 10.5) return { key: 'morning', label: '아침', icon: '🌤️', isDark: false };
  if (h >= 10.5 && h < 16.5) return { key: 'day', label: '낮', icon: '☀️', isDark: false };
  if (h >= 16.5 && h < 18.8) return { key: 'sunset', label: '노을', icon: '🌇', isDark: false };
  if (h >= 18.8 && h < 20.6) return { key: 'twilight', label: '황혼', icon: '🌆', isDark: true };
  return { key: 'night', label: '밤', icon: '🌙', isDark: true };
}

export function getPastelPalette(hourFloat) {
  const h = ((hourFloat % 24) + 24) % 24;
  let a = PASTEL_KEYFRAMES[0];
  let b = PASTEL_KEYFRAMES[PASTEL_KEYFRAMES.length - 1];
  for (let i = 0; i < PASTEL_KEYFRAMES.length - 1; i++) {
    if (h >= PASTEL_KEYFRAMES[i].hour && h <= PASTEL_KEYFRAMES[i + 1].hour) {
      a = PASTEL_KEYFRAMES[i];
      b = PASTEL_KEYFRAMES[i + 1];
      break;
    }
  }
  const t = smoothstep((h - a.hour) / Math.max(0.0001, b.hour - a.hour));

  const isDayOrb = h >= 5.6 && h <= 18.6;
  let orbX = 0;
  let orbY = 0.26;
  if (isDayOrb) {
    const p = (h - 5.6) / (18.6 - 5.6);
    orbX = lerp(0.56, -0.56, p);
    orbY = 0.08 + Math.sin(p * Math.PI) * 0.42;
  } else {
    const nh = h > 18.6 ? h - 18.6 : h + (24 - 18.6);
    const p = nh / (24 - 18.6 + 5.6);
    orbX = lerp(0.44, -0.44, p);
    orbY = 0.14 + Math.sin(p * Math.PI) * 0.30;
  }

  const len = Math.hypot(orbX, orbY, -1.0);
  const lightDir = [orbX / len, orbY / len, -1.0 / len];

  return {
    hour: h,
    phase: getTimePhaseInfo(h),
    skyTop: lerpVec3(a.skyTop, b.skyTop, t),
    skyMid: lerpVec3(a.skyMid, b.skyMid, t),
    skyLow: lerpVec3(a.skyLow, b.skyLow, t),
    fog: lerpVec3(a.fog, b.fog, t),
    sunColor: lerpVec3(a.sunColor, b.sunColor, t),
    ambientSky: lerpVec3(a.ambientSky, b.ambientSky, t),
    ambientGround: lerpVec3(a.ambientGround, b.ambientGround, t),
    waterDeep: lerpVec3(a.waterDeep, b.waterDeep, t),
    waterShallow: lerpVec3(a.waterShallow, b.waterShallow, t),
    sunStrength: lerp(a.sunStrength, b.sunStrength, t),
    rimStrength: lerp(a.rimStrength, b.rimStrength, t),
    cityGlow: lerp(a.cityGlow, b.cityGlow, t),
    starAlpha: lerp(a.starAlpha, b.starAlpha, t),
    lightDir,
    isMoon: !isDayOrb
  };
}

// --- Matrix Utilities ---
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function mat4LookAt(eye, center, up) {
  let zx = eye[0] - center[0];
  let zy = eye[1] - center[1];
  let zz = eye[2] - center[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1
  ]);
}

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
    out[col * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

// --- 3D Pastel Architectural Mesh Builder ---
// Vertex: pos(3), normal(3), albedo(3), mat(3: emissiveMask, windowDensity, matType)
// matType: 0 = soft pastel matte (terrain/mountains), 1 = pastel glass-architectural building, 2 = glowing beacon/lamp, 3 = distant bridge subtle light line
class PastelMeshBuilder {
  constructor() {
    this.verts = [];
  }

  pushTri(p0, p1, p2, col, mat = [0, 0, 0]) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [p0, p1, p2]) {
      this.verts.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], mat[0], mat[1], mat[2]);
    }
  }

  pushQuad(p0, p1, p2, p3, col, mat = [0, 0, 0]) {
    this.pushTri(p0, p1, p2, col, mat);
    this.pushTri(p0, p2, p3, col, mat);
  }

  addPrism(cx, baseY, cz, sx, sy, sz, col, mat = [0, 0, 0], topTaper = 1.0, yawDeg = 0) {
    const hx = sx * 0.5, hz = sz * 0.5;
    const tx = hx * topTaper, tz = hz * topTaper;
    const rad = (yawDeg * Math.PI) / 180;
    const cs = Math.cos(rad), sn = Math.sin(rad);
    const rot = (x, y, z) => [cx + x * cs - z * sn, y, cz + x * sn + z * cs];

    const topY = baseY + sy;
    const b0 = rot(-hx, baseY, hz);
    const b1 = rot(hx, baseY, hz);
    const b2 = rot(hx, baseY, -hz);
    const b3 = rot(-hx, baseY, -hz);
    const t0 = rot(-tx, topY, tz);
    const t1 = rot(tx, topY, tz);
    const t2 = rot(tx, topY, -tz);
    const t3 = rot(-tx, topY, -tz);

    this.pushQuad(b0, b1, t1, t0, col, mat);
    this.pushQuad(b1, b2, t2, t1, col, mat);
    this.pushQuad(b2, b3, t3, t2, col, mat);
    this.pushQuad(b3, b0, t0, t3, col, mat);
    this.pushQuad(t0, t1, t2, t3, col, [mat[0] * 0.2, 0, 0]);
  }

  addCylinder(cx, baseY, cz, rBot, rTop, height, segs, col, mat = [0, 0, 0]) {
    const topY = baseY + height;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const b0 = [cx + c0 * rBot, baseY, cz + s0 * rBot];
      const b1 = [cx + c1 * rBot, baseY, cz + s1 * rBot];
      const t0 = [cx + c0 * rTop, topY, cz + s0 * rTop];
      const t1 = [cx + c1 * rTop, topY, cz + s1 * rTop];
      this.pushQuad(b0, b1, t1, t0, col, mat);
      if (rTop > 0.01) {
        this.pushTri([cx, topY, cz], t0, t1, col, [mat[0] * 0.2, 0, 0]);
      }
    }
  }

  addSoftHill(cx, cz, rx, rz, height, segs, col) {
    const rings = 4;
    for (let r = 0; r < rings; r++) {
      const f0 = r / rings;
      const f1 = (r + 1) / rings;
      const y0 = Math.cos(f0 * Math.PI * 0.5) * height;
      const y1 = Math.cos(f1 * Math.PI * 0.5) * height;
      const rad0 = Math.sin(f0 * Math.PI * 0.5);
      const rad1 = Math.sin(f1 * Math.PI * 0.5);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const j0 = 1.0 + 0.10 * Math.sin(a0 * 3.0 + cx * 0.2);
        const j1 = 1.0 + 0.10 * Math.sin(a1 * 3.0 + cx * 0.2);
        const p00 = [cx + Math.cos(a0) * rx * rad0 * j0, y0 - 0.5, cz + Math.sin(a0) * rz * rad0];
        const p10 = [cx + Math.cos(a1) * rx * rad0 * j1, y0 - 0.5, cz + Math.sin(a1) * rz * rad0];
        const p01 = [cx + Math.cos(a0) * rx * rad1 * j0, y1 - 0.5, cz + Math.sin(a0) * rz * rad1];
        const p11 = [cx + Math.cos(a1) * rx * rad1 * j1, y1 - 0.5, cz + Math.sin(a1) * rz * rad1];
        if (r === 0) {
          this.pushTri([cx, height - 0.5, cz], p11, p01, col, [0, 0, 0]);
        } else {
          this.pushQuad(p00, p10, p11, p01, col, [0, 0, 0]);
        }
      }
    }
  }

  addArchCable(pA, pB, thickness, col) {
    const dx = pB[0] - pA[0], dy = pB[1] - pA[1];
    const len = Math.hypot(dx, dy) || 1;
    const px = (-dy / len) * thickness;
    const py = (dx / len) * thickness;
    const a0 = [pA[0] - px, pA[1] - py, pA[2] + thickness];
    const a1 = [pA[0] + px, pA[1] + py, pA[2] + thickness];
    const b0 = [pB[0] - px, pB[1] - py, pB[2] + thickness];
    const b1 = [pB[0] + px, pB[1] + py, pB[2] + thickness];
    this.pushQuad(a0, a1, b1, b0, col, [0.15, 0, 0]);
  }

  toFloat32Array() {
    return new Float32Array(this.verts);
  }
}

function buildDistantPastelSeoulGeometry() {
  const mb = new PastelMeshBuilder();

  // 1. Distant Soft 3D Mountain Layers (Bukhansan & Seoul basin) — pastel pale tones
  mb.addSoftHill(-44, -108, 42, 24, 15.5, 16, [0.70, 0.74, 0.84]);
  mb.addSoftHill(-4, -118, 48, 26, 17.5, 16, [0.68, 0.73, 0.84]);
  mb.addSoftHill(42, -112, 44, 24, 15.0, 16, [0.71, 0.75, 0.85]);

  // Namsan 3D Hill (center-left iconic soft dome)
  const namsanX = -8.5;
  const namsanZ = -86;
  const namsanH = 10.6;
  mb.addSoftHill(namsanX, namsanZ, 21, 14, namsanH, 16, [0.66, 0.74, 0.78]);

  // 2. Distant 3D Pastel Namsan Seoul Tower
  const tBaseY = namsanH - 1.2;
  mb.addPrism(namsanX, tBaseY, namsanZ, 2.8, 1.3, 2.2, [0.88, 0.90, 0.94], [0.2, 0, 0], 0.92, 18);
  mb.addCylinder(namsanX, tBaseY + 1.2, namsanZ, 0.48, 0.40, 7.6, 12, [0.92, 0.93, 0.96], [0.1, 0, 0]);
  mb.addCylinder(namsanX, tBaseY + 8.7, namsanZ, 1.15, 1.52, 1.35, 14, [0.86, 0.91, 0.98], [0.92, 0, 2]);
  mb.addCylinder(namsanX, tBaseY + 10.05, namsanZ, 1.35, 0.92, 0.72, 14, [0.94, 0.95, 0.98], [0.35, 0, 0]);
  mb.addCylinder(namsanX, tBaseY + 10.75, namsanZ, 0.18, 0.04, 4.8, 8, [0.95, 0.96, 0.99], [0.35, 0, 0]);
  mb.addPrism(namsanX, tBaseY + 15.35, namsanZ, 0.34, 0.48, 0.34, [0.72, 0.93, 1.0], [1.0, 0, 2]);

  // 3. Far Bank Minimal Embankment
  mb.addPrism(0, -0.4, -71, 210, 1.3, 10.0, [0.74, 0.78, 0.84], [0, 0, 0]);
  mb.addPrism(0, 0.9, -70.5, 200, 0.35, 4.5, [0.68, 0.78, 0.76], [0, 0, 0]);

  // 4. Distant 3D Pastel Seoul Skyline (angled slightly so sunlit & shaded 3D faces read clearly!)
  const buildings = [
    // Left (Yeouido pastel cluster + warm champagne 63-style tower)
    { x: -38, z: -76, w: 3.4, h: 11.4, d: 3.0, c: [0.94, 0.88, 0.80], taper: 0.95, yaw: 16 },
    { x: -32.5, z: -79, w: 4.0, h: 8.6, d: 3.4, c: [0.82, 0.86, 0.93], taper: 1.0, yaw: -12 },
    { x: -27.2, z: -75, w: 3.2, h: 13.0, d: 3.2, c: [0.80, 0.86, 0.94], taper: 0.96, yaw: 20 },
    { x: -22.2, z: -78, w: 4.2, h: 7.8, d: 3.4, c: [0.86, 0.88, 0.93], taper: 1.0, yaw: 10 },
    { x: -17.4, z: -74, w: 3.0, h: 6.8, d: 2.8, c: [0.84, 0.87, 0.93], taper: 1.0, yaw: -14 },
    // Center (Ichon / Yongsan airy pastel towers)
    { x: -4.2, z: -76, w: 3.6, h: 7.5, d: 3.0, c: [0.86, 0.89, 0.94], taper: 1.0, yaw: 14 },
    { x: 1.2, z: -78, w: 4.0, h: 10.6, d: 3.4, c: [0.81, 0.87, 0.95], taper: 0.98, yaw: -18 },
    { x: 6.4, z: -75, w: 3.4, h: 8.8, d: 3.0, c: [0.88, 0.90, 0.95], taper: 1.0, yaw: 12 },
    { x: 11.5, z: -79, w: 4.2, h: 11.8, d: 3.4, c: [0.80, 0.86, 0.94], taper: 0.95, yaw: -15 },
    { x: 16.8, z: -76, w: 3.6, h: 8.0, d: 3.0, c: [0.85, 0.88, 0.94], taper: 1.0, yaw: 18 },
    { x: 21.8, z: -78, w: 3.4, h: 9.8, d: 3.2, c: [0.82, 0.87, 0.94], taper: 1.0, yaw: -10 },
    // Right flank
    { x: 34.5, z: -78, w: 3.8, h: 9.0, d: 3.2, c: [0.84, 0.88, 0.94], taper: 1.0, yaw: 15 },
    { x: 40.2, z: -76, w: 3.6, h: 7.2, d: 3.0, c: [0.87, 0.89, 0.94], taper: 1.0, yaw: -12 }
  ];

  for (const b of buildings) {
    mb.addPrism(b.x, 0.7, b.z, b.w, b.h, b.d, b.c, [0.72, 1.35, 1], b.taper, b.yaw);
  }

  // 5. Distant 3D Tapered Lotte World Tower (slender, elegant, rotated 28° to catch light on faceted glass!)
  const lotteX = 27.6;
  const lotteZ = -82;
  mb.addPrism(lotteX, 0.7, lotteZ, 3.8, 22.8, 3.8, [0.86, 0.91, 0.97], [0.78, 1.8, 1], 0.26, 28);
  mb.addPrism(lotteX, 23.4, lotteZ, 1.0, 0.85, 1.0, [0.88, 0.95, 1.0], [1.0, 0, 2], 0.72, 28);

  // 6. Delicate, Far-Off 3D Han River Bridge (pushed back to z = -54 so it stays serene & understated!)
  const bridgeZ = -54.0;
  const deckY = 2.05;
  mb.addPrism(0, deckY, bridgeZ, 160, 0.44, 2.2, [0.90, 0.92, 0.96], [0.06, 0, 0]);
  // Delicate luminous rim line along bridge deck
  mb.addPrism(0, deckY + 0.08, bridgeZ + 1.15, 156, 0.14, 0.12, [0.94, 0.96, 1.0], [0.95, 0, 3]);

  // Slender piers
  for (let px = -56; px <= 56; px += 14) {
    mb.addPrism(px, -0.4, bridgeZ, 0.75, 2.6, 1.8, [0.82, 0.85, 0.90], [0.05, 0, 0], 0.9);
  }

  // Delicate far twin minimalist bridge pylons + subtle thin cables (distant scale!)
  for (const px of [-14, 14]) {
    const pyTop = 7.4;
    mb.addPrism(px - 0.55, 0.0, bridgeZ, 0.34, pyTop, 0.45, [0.93, 0.95, 0.98], [0.12, 0, 0], 0.7);
    mb.addPrism(px + 0.55, 0.0, bridgeZ, 0.34, pyTop, 0.45, [0.93, 0.95, 0.98], [0.12, 0, 0], 0.7);
    mb.addPrism(px, 5.2, bridgeZ, 1.35, 0.24, 0.42, [0.93, 0.95, 0.98], [0.12, 0, 0]);
    mb.addPrism(px, pyTop, bridgeZ, 0.42, 0.32, 0.42, [1.0, 0.93, 0.82], [0.9, 0, 2]);

    for (let c = 1; c <= 4; c++) {
      const ay = 4.6 + c * 0.65;
      const span = c * 2.4;
      mb.addArchCable([px, ay, bridgeZ], [px - span, deckY + 0.35, bridgeZ], 0.028, [0.92, 0.94, 0.98]);
      mb.addArchCable([px, ay, bridgeZ], [px + span, deckY + 0.35, bridgeZ], 0.028, [0.92, 0.94, 0.98]);
    }
  }

  return mb.toFloat32Array();
}

function buildPastelWaterGrid(cols, rows) {
  const positions = [];
  const indices = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    // Start well behind the camera (+16.0) so moving cursor downward NEVER exposes a bottom gap!
    const z = lerp(16.0, -76.0, v * v * 0.58 + v * 0.42);
    const halfWidth = lerp(42, 128, v);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      positions.push(lerp(-halfWidth, halfWidth, u), 0.0, z);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i0 = r * stride + c;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }
  return { positions: new Float32Array(positions), indices: new Uint16Array(indices) };
}

// --- GLSL Shaders with Enhanced Volumetric Scattering, Rim Light & Soft Pastel Reflections ---
const SKY_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}
`;

const SKY_FS = `
precision highp float;
varying vec2 vUv;

uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyLow;
uniform vec3 uSunColor;
uniform vec3 uLightDir;
uniform float uTime;
uniform float uAspect;
uniform float uStarAlpha;
uniform float uSunStrength;
uniform float uIsMoon;
uniform vec2 uCamOffset;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise2D(p);
    p = p * 2.04 + vec2(11.7, 6.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 dir = normalize(vec3(ndc.x * uAspect * 0.52 + uCamOffset.x * 0.08, ndc.y * 0.48 + 0.08 + uCamOffset.y * 0.05, -1.0));

  float h = clamp((dir.y + 0.02) * 1.48, 0.0, 1.0);
  vec3 col = mix(uSkyLow, uSkyMid, smoothstep(0.0, 0.42, h));
  col = mix(col, uSkyTop, smoothstep(0.32, 0.96, h));

  // Volumetric multi-layer Mie scattering glow around Sun / Moon
  vec3 L = normalize(uLightDir);
  float cDot = max(dot(dir, L), 0.0);

  // Soft, restrained pastel Mie scattering glow around Sun / Moon
  float broadBloom = pow(cDot, 4.5) * 0.14;
  float midHalo = pow(cDot, 22.0) * 0.18;
  float innerCorona = pow(cDot, 110.0) * 0.22;
  float disc = smoothstep(uIsMoon > 0.5 ? 0.9988 : 0.9982, uIsMoon > 0.5 ? 0.9994 : 0.9991, cDot);

  // Subtle horizon atmospheric light-wrap beneath the sun/moon
  float sunHoriz = exp(-abs(dir.y - 0.02) * 9.0) * pow(max(dot(normalize(vec2(dir.x, dir.z)), normalize(vec2(L.x, L.z))), 0.0), 3.0);
  col += uSunColor * (broadBloom + midHalo + innerCorona + sunHoriz * 0.11) * uSunStrength * 0.62;
  col = mix(col, mix(uSunColor, vec3(1.0, 0.99, 0.96), 0.55), disc * 0.78);

  // Soft pastel backlit clouds (lit softly on sun-facing edges!)
  if (dir.y > 0.015) {
    vec2 cuv = dir.xz / (dir.y + 0.24);
    cuv.x += uTime * 0.008;
    float c1 = fbm(cuv * 0.58);
    float c2 = fbm(cuv * 1.25 - vec2(uTime * 0.005, 0.0));
    float cloud = smoothstep(0.50, 0.82, c1 * 0.72 + c2 * 0.28);
    float mask = smoothstep(0.015, 0.20, dir.y) * smoothstep(0.95, 0.30, dir.y);
    vec3 cloudCol = mix(mix(uSkyLow, vec3(1.0), 0.35), uSunColor, pow(cDot, 4.0) * 0.68);
    col = mix(col, cloudCol, cloud * mask * (uIsMoon > 0.5 ? 0.16 : 0.34));
  }

  // Delicate pastel stars at night
  if (uStarAlpha > 0.01 && dir.y > 0.06) {
    vec2 sg = floor(vec2(atan(dir.x, -dir.z) * 165.0, dir.y * 230.0));
    float r = hash21(sg);
    if (r > 0.993) {
      float tw = 0.55 + 0.45 * sin(uTime * (1.6 + r * 3.0) + r * 80.0);
      col += vec3(0.92, 0.95, 1.0) * tw * smoothstep(0.06, 0.30, dir.y) * uStarAlpha * 0.75;
    }
  }

  // Soft creamy mist near horizon
  float mist = exp(-abs(dir.y) * 13.0);
  col = mix(col, mix(uSkyLow, uSunColor, 0.22), mist * 0.28);

  gl_FragColor = vec4(col, 1.0);
}
`;

const MESH_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute vec3 aMat;

uniform mat4 uViewProj;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vMat;

void main() {
  vWorldPos = aPos;
  vNormal = aNormal;
  vColor = aColor;
  vMat = aMat;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const MESH_FS = `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vMat;

uniform vec3 uCamPos;
uniform vec3 uLightDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform float uSunStrength;
uniform float uRimStrength;
uniform float uCityGlow;
uniform float uTime;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uLightDir);
  vec3 V = normalize(uCamPos - vWorldPos);

  // Soft wrapped diffuse lighting (gives clay/pastel 3D softness without harsh dark blacks!)
  float ndotl = dot(N, L);
  float wrapDiff = clamp((ndotl + 0.38) / 1.38, 0.0, 1.0);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(uAmbientGround, uAmbientSky, hemi);

  vec3 lit = vColor * (ambient * 0.76 + uSunColor * wrapDiff * uSunStrength * 0.46);

  // Restrained Fresnel Rim Light + Subtle Architectural Sun Specular
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  float sunSide = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 28.0);

  float matType = vMat.z;
  float rimAmt = (matType > 0.5 ? 0.26 : 0.15) * uRimStrength;
  lit += uSunColor * fresnel * sunSide * rimAmt;
  if (matType > 0.5 && matType < 1.5) {
    lit += uSunColor * spec * uSunStrength * 0.12;
  }

  // Soft pastel illuminated windows at dusk/night (subtle, dreamy, never harsh)
  if (matType > 0.5 && matType < 1.5 && abs(N.y) < 0.5) {
    vec2 wc = vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y) * vMat.y;
    vec2 cell = floor(wc);
    vec2 fr = fract(wc);
    float inWin = step(0.28, fr.x) * step(fr.x, 0.74) * step(0.30, fr.y) * step(fr.y, 0.70);
    float seed = hash21(cell + floor(vWorldPos.x * 0.4));
    float isLit = step(0.54, seed);
    vec3 winCol = mix(vec3(1.0, 0.88, 0.70), vec3(0.76, 0.90, 1.0), step(0.78, seed));
    lit += winCol * inWin * isLit * vMat.x * uCityGlow * 0.58;
  }

  // Soft glowing beacons (Namsan Tower observation pod & crown lights)
  if (matType > 1.5 && matType < 2.5) {
    float pulse = 0.88 + 0.12 * sin(uTime * 1.2 + vWorldPos.x * 0.2);
    lit = mix(lit, vColor * 1.18 * pulse, clamp(uCityGlow * 0.75 + 0.16, 0.0, 1.0));
  }

  // Subtle bridge ribbon glow & soft moving pastel light glints at dusk/night
  if (matType > 2.5) {
    float car1 = exp(-pow(fract((vWorldPos.x + uTime * 3.8) * 0.024) - 0.5, 2.0) * 600.0);
    float car2 = exp(-pow(fract((vWorldPos.x - uTime * 3.1) * 0.021) - 0.5, 2.0) * 600.0);
    vec3 glow = mix(vec3(1.0, 0.90, 0.76), vec3(0.76, 0.88, 1.0), 0.5 + 0.5 * sin(vWorldPos.x * 0.10 + uTime * 0.3));
    vec3 traffic = vec3(1.0, 0.94, 0.82) * car1 * 0.75 + vec3(1.0, 0.62, 0.68) * car2 * 0.65;
    lit = mix(lit, glow * 1.08 + traffic, clamp(uCityGlow * 0.80 + 0.15, 0.0, 1.0));
  }

  // Dreamy Pastel Aerial Perspective + Horizon Sun Light-Wrap (keeps distant 3D skyline airy & hazy!)
  float dist = length(uCamPos - vWorldPos);
  float distFog = smoothstep(32.0, 128.0, dist);
  float lowMist = exp(-max(vWorldPos.y, 0.0) * 0.16) * 0.34;
  float fogAmt = clamp(distFog * 0.72 + lowMist, 0.0, 0.82);

  // Subtle sun scattering bleed into the fog behind the distant 3D skyline
  vec3 viewDir = normalize(vWorldPos - uCamPos);
  float sunScatter = pow(max(dot(viewDir, L), 0.0), 5.0) * 0.14 * uSunStrength;
  vec3 scatteredFog = uFogColor + uSunColor * sunScatter;

  lit = mix(lit, scatteredFog, fogAmt);

  gl_FragColor = vec4(lit, 1.0);
}
`;

const WATER_VS = `
precision highp float;
attribute vec3 aPos;

uniform mat4 uViewProj;
uniform float uTime;

varying vec3 vWorldPos;
varying vec3 vNormal;

float waveHeight(vec2 p, float t) {
  float w1 = sin(p.x * 0.18 + p.y * 0.16 + t * 0.85) * 0.09;
  float w2 = cos(p.x * 0.36 - p.y * 0.28 + t * 1.15) * 0.05;
  float w3 = sin(p.x * 0.72 + p.y * 0.55 - t * 1.45) * 0.025;
  return w1 + w2 + w3;
}

void main() {
  vec3 pos = aPos;
  float fade = clamp(1.0 - abs(pos.z) / 80.0, 0.20, 1.0);
  float h = waveHeight(pos.xz, uTime) * fade;
  pos.y += h;

  float eps = 0.28;
  float hx = waveHeight(pos.xz + vec2(eps, 0.0), uTime) * fade;
  float hz = waveHeight(pos.xz + vec2(0.0, eps), uTime) * fade;
  vNormal = normalize(vec3(h - hx, eps, h - hz));
  vWorldPos = pos;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

const WATER_FS = `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;

uniform vec3 uCamPos;
uniform vec3 uSkyTop;
uniform vec3 uSkyLow;
uniform vec3 uFogColor;
uniform vec3 uWaterDeep;
uniform vec3 uWaterShallow;
uniform vec3 uSunColor;
uniform vec3 uLightDir;
uniform float uSunStrength;
uniform float uCityGlow;
uniform float uTime;

void main() {
  vec3 V = normalize(uCamPos - vWorldPos);
  vec2 p = vWorldPos.xz;

  // Silky pastel micro-ripples
  float r1 = sin(p.x * 1.9 + p.y * 1.6 + uTime * 1.4) * 0.026;
  float r2 = cos(p.x * 3.1 - p.y * 2.4 - uTime * 1.1) * 0.020;
  vec3 N = normalize(vNormal + vec3(r1 + r2, 0.0, r1 - r2));

  // Soft Fresnel sky reflection
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  fresnel = clamp(fresnel * 0.82 + 0.18, 0.0, 1.0);

  vec3 R = reflect(-V, N);
  vec3 skyRefl = mix(uSkyLow, uSkyTop, clamp(R.y * 1.35, 0.0, 1.0));
  vec3 baseWater = mix(uWaterDeep, uWaterShallow, clamp(0.45 + vWorldPos.y * 2.4, 0.0, 1.0));
  vec3 col = mix(baseWater, skyRefl, fresnel * 0.72);

  // Subtle, gentle Sun / Moon reflection on the river (restrained pastel shimmer)
  vec3 L = normalize(uLightDir);
  vec3 H = normalize(L + V);
  float specBroad = pow(max(dot(N, H), 0.0), 18.0) * 0.11;
  float specMid = pow(max(dot(N, H), 0.0), 80.0) * 0.18;
  float specSparkle = pow(max(dot(N, H), 0.0), 240.0) * 0.28;
  col += uSunColor * (specBroad + specMid + specSparkle) * uSunStrength;

  // Soft pastel bokeh reflections from distant bridge & Seoul skyline at dusk/night
  float bridgeBand = exp(-pow((vWorldPos.z + 50.0) * 0.14, 2.0));
  float shimmer = 0.65 + 0.35 * sin(vWorldPos.x * 1.4 + uTime * 2.1 + N.x * 14.0);
  vec3 cityPastel = mix(vec3(1.0, 0.84, 0.68), vec3(0.72, 0.88, 1.0), 0.5 + 0.5 * sin(vWorldPos.x * 0.18));
  col += cityPastel * bridgeBand * shimmer * uCityGlow * 0.24;

  // Smooth atmospheric horizon blend into pastel mist
  float dist = length(uCamPos - vWorldPos);
  float fogAmt = smoothstep(26.0, 74.0, dist);
  vec3 viewDir = normalize(vWorldPos - uCamPos);
  float sunScatter = pow(max(dot(viewDir, L), 0.0), 5.0) * 0.10 * uSunStrength;
  col = mix(col, uFogColor + uSunColor * sunScatter, fogAmt * 0.86);

  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

function createProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  return p;
}

export class HanRiverPastelScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.onPaletteChange = options.onPaletteChange || null;
    this.hourOverride = options.hourOverride ?? null;
    this.pointer = { x: 0, y: 0 };
    this.targetPointer = { x: 0, y: 0 };
    this.startTime = performance.now();
    this.rafId = null;
    this.lastIsDark = null;
    this.isFallback2D = false;

    this.initGL();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement || this.canvas);

    this._onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.targetPointer.x = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      this.targetPointer.y = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });

    this.resize();
    this.start();
  }

  getCurrentHourKST() {
    if (typeof this.hourOverride === 'number') {
      return ((this.hourOverride % 24) + 24) % 24;
    }
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const kst = new Date(utcMs + 9 * 3600000);
    return kst.getHours() + kst.getMinutes() / 60 + kst.getSeconds() / 3600;
  }

  setHourOverride(val) {
    this.hourOverride = val;
  }

  initGL() {
    const gl =
      this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }) ||
      this.canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });

    if (!gl) {
      this.isFallback2D = true;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }
    this.gl = gl;

    // Sky
    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // Distant 3D Pastel Seoul Mesh
    this.meshProg = createProgram(gl, MESH_VS, MESH_FS);
    const meshVerts = buildDistantPastelSeoulGeometry();
    this.meshVertCount = meshVerts.length / 12;
    this.meshBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshBuf);
    gl.bufferData(gl.ARRAY_BUFFER, meshVerts, gl.STATIC_DRAW);

    // Water Grid
    this.waterProg = createProgram(gl, WATER_VS, WATER_FS);
    const isMobile = window.innerWidth < 768;
    const grid = buildPastelWaterGrid(isMobile ? 56 : 84, isMobile ? 38 : 56);
    this.waterPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waterPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.positions, gl.STATIC_DRAW);
    this.waterIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.waterIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid.indices, gl.STATIC_DRAW);
    this.waterIndexCount = grid.indices.length;

    // Uniform locations
    this.uSky = {
      aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
      uSkyTop: gl.getUniformLocation(this.skyProg, 'uSkyTop'),
      uSkyMid: gl.getUniformLocation(this.skyProg, 'uSkyMid'),
      uSkyLow: gl.getUniformLocation(this.skyProg, 'uSkyLow'),
      uSunColor: gl.getUniformLocation(this.skyProg, 'uSunColor'),
      uLightDir: gl.getUniformLocation(this.skyProg, 'uLightDir'),
      uTime: gl.getUniformLocation(this.skyProg, 'uTime'),
      uAspect: gl.getUniformLocation(this.skyProg, 'uAspect'),
      uStarAlpha: gl.getUniformLocation(this.skyProg, 'uStarAlpha'),
      uSunStrength: gl.getUniformLocation(this.skyProg, 'uSunStrength'),
      uIsMoon: gl.getUniformLocation(this.skyProg, 'uIsMoon'),
      uCamOffset: gl.getUniformLocation(this.skyProg, 'uCamOffset')
    };

    this.uMesh = {
      aPos: gl.getAttribLocation(this.meshProg, 'aPos'),
      aNormal: gl.getAttribLocation(this.meshProg, 'aNormal'),
      aColor: gl.getAttribLocation(this.meshProg, 'aColor'),
      aMat: gl.getAttribLocation(this.meshProg, 'aMat'),
      uViewProj: gl.getUniformLocation(this.meshProg, 'uViewProj'),
      uCamPos: gl.getUniformLocation(this.meshProg, 'uCamPos'),
      uLightDir: gl.getUniformLocation(this.meshProg, 'uLightDir'),
      uSunColor: gl.getUniformLocation(this.meshProg, 'uSunColor'),
      uAmbientSky: gl.getUniformLocation(this.meshProg, 'uAmbientSky'),
      uAmbientGround: gl.getUniformLocation(this.meshProg, 'uAmbientGround'),
      uFogColor: gl.getUniformLocation(this.meshProg, 'uFogColor'),
      uSunStrength: gl.getUniformLocation(this.meshProg, 'uSunStrength'),
      uRimStrength: gl.getUniformLocation(this.meshProg, 'uRimStrength'),
      uCityGlow: gl.getUniformLocation(this.meshProg, 'uCityGlow'),
      uTime: gl.getUniformLocation(this.meshProg, 'uTime')
    };

    this.uWater = {
      aPos: gl.getAttribLocation(this.waterProg, 'aPos'),
      uViewProj: gl.getUniformLocation(this.waterProg, 'uViewProj'),
      uTime: gl.getUniformLocation(this.waterProg, 'uTime'),
      uCamPos: gl.getUniformLocation(this.waterProg, 'uCamPos'),
      uSkyTop: gl.getUniformLocation(this.waterProg, 'uSkyTop'),
      uSkyLow: gl.getUniformLocation(this.waterProg, 'uSkyLow'),
      uFogColor: gl.getUniformLocation(this.waterProg, 'uFogColor'),
      uWaterDeep: gl.getUniformLocation(this.waterProg, 'uWaterDeep'),
      uWaterShallow: gl.getUniformLocation(this.waterProg, 'uWaterShallow'),
      uSunColor: gl.getUniformLocation(this.waterProg, 'uSunColor'),
      uLightDir: gl.getUniformLocation(this.waterProg, 'uLightDir'),
      uSunStrength: gl.getUniformLocation(this.waterProg, 'uSunStrength'),
      uCityGlow: gl.getUniformLocation(this.waterProg, 'uCityGlow')
    };
  }

  resize() {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(rect.width * dpr));
    const h = Math.max(2, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, w, h);
    }
  }

  start() {
    const frame = (now) => {
      this.render(now);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  render(now) {
    const t = (now - this.startTime) * 0.001;
    const hour = this.getCurrentHourKST();
    const p = getPastelPalette(hour);

    if (this.onPaletteChange && p.phase.isDark !== this.lastIsDark) {
      this.lastIsDark = p.phase.isDark;
      this.onPaletteChange(p);
    }

    this.pointer.x = lerp(this.pointer.x, this.targetPointer.x, 0.04);
    this.pointer.y = lerp(this.pointer.y, this.targetPointer.y, 0.04);

    if (this.isFallback2D) {
      this.render2DFallback(p);
      return;
    }

    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w < 2 || h < 2) return;
    const aspect = w / h;
    const isTall = aspect < 0.85;

    // Gentle distant perspective framing — bounded vertical parallax so water always fills cleanly
    const swayX = Math.sin(t * 0.16) * 1.1 + this.pointer.x * 2.4;
    const swayY = Math.cos(t * 0.20) * 0.14 - this.pointer.y * 0.34;
    const camPos = isTall
      ? [swayX * 0.7, 5.2 + swayY, 6.0]
      : [swayX, 4.8 + swayY, 2.5];
    const target = isTall
      ? [0.0, 2.2 - this.pointer.y * 0.4, -62.0]
      : [0.0, 2.8 - this.pointer.y * 0.4, -64.0];

    const fov = isTall ? 52 : 42;
    const proj = mat4Perspective((fov * Math.PI) / 180, aspect, 0.5, 240.0);
    const view = mat4LookAt(camPos, target, [0, 1, 0]);
    const viewProj = mat4Multiply(proj, view);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Pass 1: Volumetric Pastel Sky Dome
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(this.uSky.aPos);
    gl.vertexAttribPointer(this.uSky.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.uniform3fv(this.uSky.uSkyTop, p.skyTop);
    gl.uniform3fv(this.uSky.uSkyMid, p.skyMid);
    gl.uniform3fv(this.uSky.uSkyLow, p.skyLow);
    gl.uniform3fv(this.uSky.uSunColor, p.sunColor);
    gl.uniform3fv(this.uSky.uLightDir, p.lightDir);
    gl.uniform1f(this.uSky.uTime, t);
    gl.uniform1f(this.uSky.uAspect, aspect);
    gl.uniform1f(this.uSky.uStarAlpha, p.starAlpha);
    gl.uniform1f(this.uSky.uSunStrength, p.sunStrength);
    gl.uniform1f(this.uSky.uIsMoon, p.isMoon ? 1.0 : 0.0);
    gl.uniform2f(this.uSky.uCamOffset, this.pointer.x, -this.pointer.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: 3D Pastel Distant Seoul Skyline, Mountains & Far Bridge
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(this.meshProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshBuf);

    const stride = 12 * 4;
    gl.enableVertexAttribArray(this.uMesh.aPos);
    gl.vertexAttribPointer(this.uMesh.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.uMesh.aNormal);
    gl.vertexAttribPointer(this.uMesh.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(this.uMesh.aColor);
    gl.vertexAttribPointer(this.uMesh.aColor, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(this.uMesh.aMat);
    gl.vertexAttribPointer(this.uMesh.aMat, 3, gl.FLOAT, false, stride, 9 * 4);

    gl.uniformMatrix4fv(this.uMesh.uViewProj, false, viewProj);
    gl.uniform3fv(this.uMesh.uCamPos, camPos);
    gl.uniform3fv(this.uMesh.uLightDir, p.lightDir);
    gl.uniform3fv(this.uMesh.uSunColor, p.sunColor);
    gl.uniform3fv(this.uMesh.uAmbientSky, p.ambientSky);
    gl.uniform3fv(this.uMesh.uAmbientGround, p.ambientGround);
    gl.uniform3fv(this.uMesh.uFogColor, p.fog);
    gl.uniform1f(this.uMesh.uSunStrength, p.sunStrength);
    gl.uniform1f(this.uMesh.uRimStrength, p.rimStrength);
    gl.uniform1f(this.uMesh.uCityGlow, p.cityGlow);
    gl.uniform1f(this.uMesh.uTime, t);
    gl.drawArrays(gl.TRIANGLES, 0, this.meshVertCount);

    gl.disableVertexAttribArray(this.uMesh.aNormal);
    gl.disableVertexAttribArray(this.uMesh.aColor);
    gl.disableVertexAttribArray(this.uMesh.aMat);

    // Pass 3: Silky 3D Pastel Han River Water Surface
    gl.useProgram(this.waterProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waterPosBuf);
    gl.enableVertexAttribArray(this.uWater.aPos);
    gl.vertexAttribPointer(this.uWater.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.waterIdxBuf);

    gl.uniformMatrix4fv(this.uWater.uViewProj, false, viewProj);
    gl.uniform1f(this.uWater.uTime, t);
    gl.uniform3fv(this.uWater.uCamPos, camPos);
    gl.uniform3fv(this.uWater.uSkyTop, p.skyTop);
    gl.uniform3fv(this.uWater.uSkyLow, p.skyLow);
    gl.uniform3fv(this.uWater.uFogColor, p.fog);
    gl.uniform3fv(this.uWater.uWaterDeep, p.waterDeep);
    gl.uniform3fv(this.uWater.uWaterShallow, p.waterShallow);
    gl.uniform3fv(this.uWater.uSunColor, p.sunColor);
    gl.uniform3fv(this.uWater.uLightDir, p.lightDir);
    gl.uniform1f(this.uWater.uSunStrength, p.sunStrength);
    gl.uniform1f(this.uWater.uCityGlow, p.cityGlow);
    gl.drawElements(gl.TRIANGLES, this.waterIndexCount, gl.UNSIGNED_SHORT, 0);
  }

  render2DFallback(p) {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const w = this.canvas.width, h = this.canvas.height;
    const rgb = (c) => `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgb(p.skyTop));
    g.addColorStop(0.55, rgb(p.skyLow));
    g.addColorStop(1, rgb(p.waterDeep));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('pointermove', this._onPointerMove);
    if (this.gl) {
      const ext = this.gl.getExtension('WEBGL_lose_context');
      ext?.loseContext();
    }
  }
}
