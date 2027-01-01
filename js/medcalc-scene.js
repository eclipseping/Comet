// Subtle Pastel Reactive 3D Background Engine for Nurse Drug Calculator (WebGL)
// Smoothly transitions between 4 understated 3D pastel sculptures depending on selected mode:
//   0 ('iv')       -> 3D Pastel IV Drip & Falling Droplet + Ripple Ring
//   1 ('dose')     -> 3D Pastel Two-Tone Capsule Pill & Minimal Vial
//   2 ('weight')   -> 3D Pastel Harmonic Balance Scale & Spheres
//   3 ('infusion') -> 3D Pastel Precision Infusion Gyro Rings & Core

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

const MODE_LIST = ['iv', 'dose', 'weight', 'infusion'];

const MODE_PALETTES = {
  iv: {
    bgTop: [0.87, 0.94, 0.98],
    bgMid: [0.80, 0.90, 0.96],
    bgBot: [0.74, 0.85, 0.95],
    glow: [0.96, 0.99, 1.0],
    ambientTop: [0.90, 0.96, 1.0],
    ambientBot: [0.68, 0.78, 0.90]
  },
  dose: {
    bgTop: [0.89, 0.95, 0.92],
    bgMid: [0.84, 0.92, 0.90],
    bgBot: [0.80, 0.88, 0.91],
    glow: [0.97, 1.0, 0.98],
    ambientTop: [0.92, 0.98, 0.95],
    ambientBot: [0.70, 0.80, 0.82]
  },
  weight: {
    bgTop: [0.91, 0.89, 0.97],
    bgMid: [0.86, 0.85, 0.95],
    bgBot: [0.81, 0.82, 0.93],
    glow: [0.98, 0.96, 1.0],
    ambientTop: [0.94, 0.92, 1.0],
    ambientBot: [0.72, 0.72, 0.86]
  },
  infusion: {
    bgTop: [0.96, 0.90, 0.92],
    bgMid: [0.92, 0.85, 0.91],
    bgBot: [0.86, 0.82, 0.92],
    glow: [1.0, 0.96, 0.97],
    ambientTop: [1.0, 0.94, 0.96],
    ambientBot: [0.78, 0.72, 0.84]
  }
};

// --- Minimal Matrix4 Utilities ---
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

function mat4Model(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  // R = Rz * Ry * Rx
  const r00 = cz * cy;
  const r01 = cz * syr * sxr - szr * cx;
  const r02 = cz * syr * cx + szr * sxr;

  const r10 = szr * cy;
  const r11 = szr * syr * sxr + cz * cx;
  const r12 = szr * syr * cx - cz * sxr;

  const r20 = -syr;
  const r21 = cy * sxr;
  const r22 = cy * cx;

  return new Float32Array([
    r00 * sx, r10 * sx, r20 * sx, 0,
    r01 * sy, r11 * sy, r21 * sy, 0,
    r02 * sz, r12 * sz, r22 * sz, 0,
    tx, ty, tz, 1
  ]);
}

// --- Smooth Procedural 3D Geometry Builder (pos3 + norm3 + col3) ---
class PastelShapeBuilder {
  constructor() {
    this.verts = [];
  }

  pushVert(p, n, c) {
    this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
  }

  pushSmoothQuad(p0, n0, p1, n1, p2, n2, p3, n3, col) {
    this.pushVert(p0, n0, col);
    this.pushVert(p1, n1, col);
    this.pushVert(p2, n2, col);
    this.pushVert(p0, n0, col);
    this.pushVert(p2, n2, col);
    this.pushVert(p3, n3, col);
  }

  addSphere(cx, cy, cz, rx, ry, rz, stacks, slices, col) {
    for (let i = 0; i < stacks; i++) {
      const phi0 = (i / stacks) * Math.PI;
      const phi1 = ((i + 1) / stacks) * Math.PI;
      for (let j = 0; j < slices; j++) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const pt = (phi, th) => {
          const nx = Math.sin(phi) * Math.cos(th);
          const ny = Math.cos(phi);
          const nz = Math.sin(phi) * Math.sin(th);
          return { p: [cx + nx * rx, cy + ny * ry, cz + nz * rz], n: [nx, ny, nz] };
        };
        const a = pt(phi0, th0), b = pt(phi1, th0), c = pt(phi1, th1), d = pt(phi0, th1);
        this.pushSmoothQuad(a.p, a.n, b.p, b.n, c.p, c.n, d.p, d.n, col);
      }
    }
  }

  addTeardrop(cx, cy, cz, r, h, stacks, slices, col) {
    for (let i = 0; i < stacks; i++) {
      const t0 = i / stacks;
      const t1 = (i + 1) / stacks;
      const profile = (t) => {
        const y = lerp(h * 0.62, -h * 0.42, t);
        const rad = r * Math.sin(t * Math.PI) * Math.pow(t, 0.42);
        return { y, rad };
      };
      const pr0 = profile(t0), pr1 = profile(t1);
      for (let j = 0; j < slices; j++) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const mk = (pr, th) => {
          const c = Math.cos(th), s = Math.sin(th);
          const p = [cx + c * pr.rad, cy + pr.y, cz + s * pr.rad];
          const l = Math.hypot(c, 0.35, s) || 1;
          return { p, n: [c / l, 0.35 / l, s / l] };
        };
        const a = mk(pr0, th0), b = mk(pr1, th0), c = mk(pr1, th1), d = mk(pr0, th1);
        this.pushSmoothQuad(a.p, a.n, b.p, b.n, c.p, c.n, d.p, d.n, col);
      }
    }
  }

  addCylinder(cx, cy, cz, rTop, rBot, height, slices, col, rotZ = 0) {
    const czr = Math.cos(rotZ), szr = Math.sin(rotZ);
    const xf = (x, y, z) => [cx + x * czr - y * szr, cy + x * szr + y * czr, cz + z];
    const xfn = (x, y, z) => [x * czr - y * szr, x * szr + y * czr, z];
    const hy = height * 0.5;

    for (let j = 0; j < slices; j++) {
      const a0 = (j / slices) * Math.PI * 2;
      const a1 = ((j + 1) / slices) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0 = xf(c0 * rTop, hy, s0 * rTop);
      const p1 = xf(c0 * rBot, -hy, s0 * rBot);
      const p2 = xf(c1 * rBot, -hy, s1 * rBot);
      const p3 = xf(c1 * rTop, hy, s1 * rTop);
      const n0 = xfn(c0, 0.08, s0);
      const n1 = xfn(c1, 0.08, s1);
      this.pushSmoothQuad(p0, n0, p1, n0, p2, n1, p3, n1, col);

      // Top & bottom soft caps
      const topCenter = xf(0, hy, 0), topN = xfn(0, 1, 0);
      this.pushVert(topCenter, topN, col);
      this.pushVert(p3, topN, col);
      this.pushVert(p0, topN, col);

      const botCenter = xf(0, -hy, 0), botN = xfn(0, -1, 0);
      this.pushVert(botCenter, botN, col);
      this.pushVert(p1, botN, col);
      this.pushVert(p2, botN, col);
    }
  }

  addTorus(cx, cy, cz, majorR, minorR, majorSegs, minorSegs, col, tiltX = 0, tiltZ = 0) {
    const cxr = Math.cos(tiltX), sxr = Math.sin(tiltX);
    const czr = Math.cos(tiltZ), szr = Math.sin(tiltZ);
    const rot = (x, y, z) => {
      // Tilt X then Z
      const y1 = y * cxr - z * sxr;
      const z1 = y * sxr + z * cxr;
      return [x * czr - y1 * szr, x * szr + y1 * czr, z1];
    };

    for (let i = 0; i < majorSegs; i++) {
      const u0 = (i / majorSegs) * Math.PI * 2;
      const u1 = ((i + 1) / majorSegs) * Math.PI * 2;
      for (let j = 0; j < minorSegs; j++) {
        const v0 = (j / minorSegs) * Math.PI * 2;
        const v1 = ((j + 1) / minorSegs) * Math.PI * 2;
        const mk = (u, v) => {
          const cu = Math.cos(u), su = Math.sin(u);
          const cv = Math.cos(v), sv = Math.sin(v);
          const rr = majorR + minorR * cv;
          const pr = rot(rr * cu, minorR * sv, rr * su);
          const nr = rot(cv * cu, sv, cv * su);
          return { p: [cx + pr[0], cy + pr[1], cz + pr[2]], n: nr };
        };
        const a = mk(u0, v0), b = mk(u1, v0), c = mk(u1, v1), d = mk(u0, v1);
        this.pushSmoothQuad(a.p, a.n, b.p, b.n, c.p, c.n, d.p, d.n, col);
      }
    }
  }

  addCapsuleTwoTone(cx, cy, cz, r, halfLen, colTop, colBot, tiltZ = 0.55) {
    const stacks = 10, slices = 22;
    const czr = Math.cos(tiltZ), szr = Math.sin(tiltZ);
    const rot = (x, y, z) => [cx + x * czr - y * szr, cy + x * szr + y * czr, cz + z];
    const rotn = (x, y, z) => [x * czr - y * szr, x * szr + y * czr, z];

    // Cylinder halves
    this.addCylinder(cx - Math.sin(tiltZ) * halfLen * 0.5, cy + Math.cos(tiltZ) * halfLen * 0.5, cz, r, r, halfLen, slices, colTop, tiltZ);
    this.addCylinder(cx + Math.sin(tiltZ) * halfLen * 0.5, cy - Math.cos(tiltZ) * halfLen * 0.5, cz, r, r, halfLen, slices, colBot, tiltZ);

    // Top & bottom hemispheres
    for (let hemi = 0; hemi < 2; hemi++) {
      const sign = hemi === 0 ? 1 : -1;
      const col = hemi === 0 ? colTop : colBot;
      for (let i = 0; i < stacks; i++) {
        const p0 = (i / stacks) * (Math.PI * 0.5);
        const p1 = ((i + 1) / stacks) * (Math.PI * 0.5);
        for (let j = 0; j < slices; j++) {
          const t0 = (j / slices) * Math.PI * 2;
          const t1 = ((j + 1) / slices) * Math.PI * 2;
          const mk = (ph, th) => {
            const nx = Math.cos(ph) * Math.cos(th);
            const ny = sign * Math.sin(ph);
            const nz = Math.cos(ph) * Math.sin(th);
            return { p: rot(nx * r, sign * halfLen + ny * r, nz * r), n: rotn(nx, ny, nz) };
          };
          const a = mk(p0, t0), b = mk(p1, t0), c = mk(p1, t1), d = mk(p0, t1);
          if (sign > 0) this.pushSmoothQuad(a.p, a.n, d.p, d.n, c.p, c.n, b.p, b.n, col);
          else this.pushSmoothQuad(a.p, a.n, b.p, b.n, c.p, c.n, d.p, d.n, col);
        }
      }
    }
  }

  // Smooth pillowed 3D IV Fluid Bag mesh (soft rounded cushion with fluid color transition)
  addIvBagPillow(cx, cy, cz, rx, ry, rz, stacks, slices, colUpper, colFluid, fluidSplit = 0.14) {
    const powS = (val, p) => Math.sign(val) * Math.pow(Math.abs(val), p);
    for (let i = 0; i < stacks; i++) {
      const phi0 = (i / stacks) * Math.PI;
      const phi1 = ((i + 1) / stacks) * Math.PI;
      const yMid = Math.cos((phi0 + phi1) * 0.5);
      // Smoothly shade lower ~62% of the IV bag with serene pastel fluid aqua
      const col = yMid < fluidSplit ? colFluid : colUpper;

      for (let j = 0; j < slices; j++) {
        const th0 = (j / slices) * Math.PI * 2;
        const th1 = ((j + 1) / slices) * Math.PI * 2;
        const pt = (phi, th) => {
          const sp = Math.sin(phi), cp = Math.cos(phi);
          const ct = Math.cos(th), st = Math.sin(th);
          // Superellipsoid pillow shape: gently rounded rectangular bag silhouette, plump front/back
          const sx = powS(sp, 0.72) * powS(ct, 0.62);
          const sy = powS(cp, 0.66);
          const sz = powS(sp, 0.85) * powS(st, 0.92);
          const taper = 1.0 - 0.08 * Math.max(0, sy); // slightly narrower near top hang seal
          const p = [cx + sx * rx * taper, cy + sy * ry, cz + sz * rz];
          const nx = sx / Math.max(0.12, rx);
          const ny = sy / Math.max(0.12, ry);
          const nz = sz / Math.max(0.12, rz);
          const l = Math.hypot(nx, ny, nz) || 1;
          return { p, n: [nx / l, ny / l, nz / l] };
        };
        const a = pt(phi0, th0), b = pt(phi1, th0), c = pt(phi1, th1), d = pt(phi0, th1);
        this.pushSmoothQuad(a.p, a.n, b.p, b.n, c.p, c.n, d.p, d.n, col);
      }
    }
  }

  addRoundedPlate(cx, cy, cz, sx, sy, sz, col) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const f0 = [cx - hx, cy - hy, cz + hz], f1 = [cx + hx, cy - hy, cz + hz];
    const f2 = [cx + hx, cy + hy, cz + hz], f3 = [cx - hx, cy + hy, cz + hz];
    const b0 = [cx - hx, cy - hy, cz - hz], b1 = [cx + hx, cy - hy, cz - hz];
    const b2 = [cx + hx, cy + hy, cz - hz], b3 = [cx - hx, cy + hy, cz - hz];
    this.pushSmoothQuad(f0, [0, 0, 1], f1, [0, 0, 1], f2, [0, 0, 1], f3, [0, 0, 1], col);
    this.pushSmoothQuad(b1, [0, 0, -1], b0, [0, 0, -1], b3, [0, 0, -1], b2, [0, 0, -1], col);
    this.pushSmoothQuad(f3, [0, 1, 0], f2, [0, 1, 0], b2, [0, 1, 0], b3, [0, 1, 0], col);
    this.pushSmoothQuad(b0, [0, -1, 0], b1, [0, -1, 0], f1, [0, -1, 0], f0, [0, -1, 0], col);
    this.pushSmoothQuad(b0, [-1, 0, 0], f0, [-1, 0, 0], f3, [-1, 0, 0], b3, [-1, 0, 0], col);
    this.pushSmoothQuad(f1, [1, 0, 0], b1, [1, 0, 0], b2, [1, 0, 0], f2, [1, 0, 0], col);
  }

  toFloat32Array() {
    return new Float32Array(this.verts);
  }
}

function buildModeGeometries() {
  // 0. IV Flow Rate: Stylized Pastel 3D IV Fluid Bag (수액 팩) + Hanging Loop + Dual Ports + Drip Chamber
  const iv = new PastelShapeBuilder();
  // Soft pillowed IV fluid bag body (airy pearl-white upper air space + calm pastel sky-aqua fluid below)
  iv.addIvBagPillow(0, 0.24, 0, 0.84, 1.08, 0.34, 20, 30, [0.91, 0.96, 0.99], [0.68, 0.87, 0.98], 0.16);
  // Top heat-sealed header strip + suspension ring
  iv.addRoundedPlate(0, 1.32, 0, 1.18, 0.14, 0.08, [0.86, 0.93, 0.98]);
  iv.addTorus(0, 1.50, 0, 0.16, 0.042, 26, 10, [0.82, 0.91, 0.98], Math.PI * 0.5, 0);
  // Subtle minimalist graduation mark bars on front of the bag
  iv.addRoundedPlate(0.24, 0.56, 0.33, 0.34, 0.036, 0.025, [0.96, 0.99, 1.0]);
  iv.addRoundedPlate(0.28, 0.28, 0.35, 0.26, 0.036, 0.025, [0.96, 0.99, 1.0]);
  iv.addRoundedPlate(0.24, 0.00, 0.35, 0.34, 0.036, 0.025, [0.96, 0.99, 1.0]);
  iv.addRoundedPlate(0.28, -0.28, 0.33, 0.26, 0.036, 0.025, [0.96, 0.99, 1.0]);
  // Bottom dual IV ports (main infusion port + side medication port)
  iv.addCylinder(-0.24, -0.92, 0, 0.11, 0.095, 0.28, 18, [0.85, 0.93, 0.98]);
  iv.addCylinder(0.24, -0.90, 0, 0.09, 0.085, 0.22, 18, [0.78, 0.89, 0.97]);
  iv.addCylinder(0.24, -1.03, 0, 0.098, 0.098, 0.07, 18, [0.64, 0.84, 0.96]); // pastel cap
  // Main infusion tube + subtle drip chamber below left port
  iv.addCylinder(-0.24, -1.16, 0, 0.042, 0.042, 0.24, 14, [0.88, 0.95, 0.99]);
  iv.addCylinder(-0.24, -1.46, 0, 0.13, 0.11, 0.42, 20, [0.80, 0.92, 0.99]);
  iv.addCylinder(-0.24, -1.78, 0, 0.036, 0.036, 0.28, 14, [0.86, 0.94, 0.99]);

  // 1. Dosage: Two-tone Pastel Capsule Pill + Floating Minimal Vial
  const dose = new PastelShapeBuilder();
  dose.addCapsuleTwoTone(-0.22, 0.12, 0.1, 0.42, 0.56, [0.64, 0.86, 0.82], [0.97, 0.95, 0.93], 0.62);
  dose.addCylinder(0.86, -0.26, -0.25, 0.30, 0.30, 0.92, 22, [0.88, 0.95, 0.94], -0.22);
  dose.addCylinder(0.97, 0.28, -0.25, 0.22, 0.22, 0.22, 20, [0.76, 0.88, 0.94], -0.22);
  dose.addSphere(-0.98, -0.58, 0.25, 0.20, 0.20, 0.20, 12, 18, [0.96, 0.86, 0.82]);

  // 2. Weight-Based Dosing: Minimalist Pastel Balance Beam + Two Spheres + Fulcrum
  const weight = new PastelShapeBuilder();
  weight.addCylinder(0, -0.78, 0, 0.08, 0.46, 0.82, 24, [0.82, 0.80, 0.96]); // soft fulcrum cone
  weight.addCylinder(0, -0.26, 0, 0.075, 0.075, 2.35, 18, [0.92, 0.91, 0.99], Math.PI * 0.5 - 0.12); // beam
  weight.addSphere(-1.05, 0.05, 0, 0.42, 0.42, 0.42, 16, 22, [0.78, 0.78, 0.98]); // left sphere
  weight.addSphere(1.06, -0.34, 0, 0.32, 0.32, 0.32, 16, 22, [0.93, 0.84, 0.95]); // right sphere
  weight.addTorus(0, -1.16, 0, 0.68, 0.045, 32, 10, [0.86, 0.84, 0.97], 0.0, 0.0);

  // 3. Continuous Infusion: Precision Concentric Pastel Gyro Rings + Luminous Core
  const infusion = new PastelShapeBuilder();
  infusion.addSphere(0, 0, 0, 0.46, 0.46, 0.46, 18, 26, [0.97, 0.82, 0.86]);
  infusion.addTorus(0, 0, 0, 0.96, 0.085, 42, 14, [0.94, 0.86, 0.94], 0.58, 0.34);
  infusion.addTorus(0, 0, 0, 1.32, 0.062, 46, 12, [0.85, 0.85, 0.97], -0.48, -0.52);
  infusion.addSphere(0.94, 0.34, 0.22, 0.13, 0.13, 0.13, 10, 14, [0.99, 0.92, 0.86]);
  infusion.addSphere(-1.12, -0.42, -0.18, 0.11, 0.11, 0.11, 10, 14, [0.84, 0.90, 0.99]);

  return [
    iv.toFloat32Array(),
    dose.toFloat32Array(),
    weight.toFloat32Array(),
    infusion.toFloat32Array()
  ];
}

// --- Soft Pastel Background & Clay-Glass 3D Shaders ---
const BG_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}
`;

const BG_FS = `
precision highp float;
varying vec2 vUv;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uBot;
uniform vec3 uGlow;
uniform float uTime;

void main() {
  vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.55, vUv.y));
  col = mix(col, uTop, smoothstep(0.45, 1.0, vUv.y));

  // Subtle calm translucent breathing glow behind the 3D object
  vec2 g1 = vec2(0.5 + sin(uTime * 0.25) * 0.06, 0.52 + cos(uTime * 0.2) * 0.04);
  float d1 = length((vUv - g1) * vec2(1.0, 1.25));
  col = mix(col, uGlow, exp(-d1 * d1 * 4.2) * 0.42);

  gl_FragColor = vec4(col, 1.0);
}
`;

const OBJ_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;

uniform mat4 uProj;
uniform mat4 uModel;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vColor;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vColor = aColor;
  gl_Position = uProj * wp;
}
`;

const OBJ_FS = `
precision highp float;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vColor;

uniform vec3 uAmbientTop;
uniform vec3 uAmbientBot;
uniform float uAlpha;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vWorldPos);
  vec3 L = normalize(vec3(0.48, 0.72, 0.65));

  // Soft pastel clay shading (high wrap -> silky, gentle, never harsh dark shadows)
  float wrap = clamp((dot(N, L) + 0.62) / 1.62, 0.0, 1.0);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(uAmbientBot, uAmbientTop, hemi);

  // Subtle translucent glass-like Fresnel rim highlight
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 32.0);

  vec3 col = vColor * (ambient * 0.64 + vec3(1.0, 0.99, 0.98) * wrap * 0.48);
  col += vec3(1.0, 0.995, 1.0) * (fresnel * 0.34 + spec * 0.22);

  gl_FragColor = vec4(col, uAlpha);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

function createProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

export class MedCalcPastel3DScene {
  constructor(canvas, initialMode = 'iv') {
    this.canvas = canvas;
    this.activeMode = MODE_LIST.includes(initialMode) ? initialMode : 'iv';
    this.weights = MODE_LIST.map((m) => (m === this.activeMode ? 1 : 0));
    this.curPalette = {
      bgTop: [...MODE_PALETTES[this.activeMode].bgTop],
      bgMid: [...MODE_PALETTES[this.activeMode].bgMid],
      bgBot: [...MODE_PALETTES[this.activeMode].bgBot],
      glow: [...MODE_PALETTES[this.activeMode].glow],
      ambientTop: [...MODE_PALETTES[this.activeMode].ambientTop],
      ambientBot: [...MODE_PALETTES[this.activeMode].ambientBot]
    };
    this.impulse = 0;
    this.spinAccum = 0;
    this.pointer = { x: 0, y: 0 };
    this.targetPointer = { x: 0, y: 0 };
    this.startTime = performance.now();
    this.rafId = null;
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

  setMode(modeId) {
    if (!MODE_LIST.includes(modeId)) return;
    if (this.activeMode !== modeId) {
      this.activeMode = modeId;
      this.nudge(0.85);
    } else {
      this.nudge(0.38);
    }
  }

  // Gentle organic reaction whenever the nurse clicks any button/preset inside the calculator
  nudge(strength = 0.5) {
    this.impulse = clamp(this.impulse + strength, 0, 1.25);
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
    this.bgProg = createProgram(gl, BG_VS, BG_FS);
    this.bgBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bgBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.objProg = createProgram(gl, OBJ_VS, OBJ_FS);
    const meshes = buildModeGeometries();
    this.meshBuffers = meshes.map((arr) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      return { buf, count: arr.length / 9 };
    });

    this.uBg = {
      aPos: gl.getAttribLocation(this.bgProg, 'aPos'),
      uTop: gl.getUniformLocation(this.bgProg, 'uTop'),
      uMid: gl.getUniformLocation(this.bgProg, 'uMid'),
      uBot: gl.getUniformLocation(this.bgProg, 'uBot'),
      uGlow: gl.getUniformLocation(this.bgProg, 'uGlow'),
      uTime: gl.getUniformLocation(this.bgProg, 'uTime')
    };

    this.uObj = {
      aPos: gl.getAttribLocation(this.objProg, 'aPos'),
      aNormal: gl.getAttribLocation(this.objProg, 'aNormal'),
      aColor: gl.getAttribLocation(this.objProg, 'aColor'),
      uProj: gl.getUniformLocation(this.objProg, 'uProj'),
      uModel: gl.getUniformLocation(this.objProg, 'uModel'),
      uAmbientTop: gl.getUniformLocation(this.objProg, 'uAmbientTop'),
      uAmbientBot: gl.getUniformLocation(this.objProg, 'uAmbientBot'),
      uAlpha: gl.getUniformLocation(this.objProg, 'uAlpha')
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
    if (this.gl) this.gl.viewport(0, 0, w, h);
  }

  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      this.render(now, dt);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  render(now, dt) {
    const t = (now - this.startTime) * 0.001;
    const smooth = 1 - Math.exp(-dt * 5.2);

    // Smoothly interpolate pastel background palette & active 3D sculpture weights
    const targetPal = MODE_PALETTES[this.activeMode];
    this.curPalette.bgTop = lerpVec3(this.curPalette.bgTop, targetPal.bgTop, smooth);
    this.curPalette.bgMid = lerpVec3(this.curPalette.bgMid, targetPal.bgMid, smooth);
    this.curPalette.bgBot = lerpVec3(this.curPalette.bgBot, targetPal.bgBot, smooth);
    this.curPalette.glow = lerpVec3(this.curPalette.glow, targetPal.glow, smooth);
    this.curPalette.ambientTop = lerpVec3(this.curPalette.ambientTop, targetPal.ambientTop, smooth);
    this.curPalette.ambientBot = lerpVec3(this.curPalette.ambientBot, targetPal.ambientBot, smooth);

    for (let i = 0; i < MODE_LIST.length; i++) {
      const targetW = MODE_LIST[i] === this.activeMode ? 1 : 0;
      this.weights[i] = lerp(this.weights[i], targetW, 1 - Math.exp(-dt * 6.5));
    }

    // Damped spring kinetic impulse on button clicks
    this.spinAccum += dt * (0.28 + this.impulse * 1.45);
    this.impulse *= Math.exp(-dt * 3.4);

    this.pointer.x = lerp(this.pointer.x, this.targetPointer.x, 0.05);
    this.pointer.y = lerp(this.pointer.y, this.targetPointer.y, 0.05);

    if (this.isFallback2D) {
      const ctx = this.ctx2d;
      if (!ctx) return;
      const rgb = (c) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
      const g = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      g.addColorStop(0, rgb(this.curPalette.bgTop));
      g.addColorStop(1, rgb(this.curPalette.bgBot));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }

    const gl = this.gl;
    const w = this.canvas.width, h = this.canvas.height;
    if (w < 2 || h < 2) return;
    const aspect = w / h;

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Pass 1: Soft Pastel Breathing Backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.bgProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bgBuf);
    gl.enableVertexAttribArray(this.uBg.aPos);
    gl.vertexAttribPointer(this.uBg.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(this.uBg.uTop, this.curPalette.bgTop);
    gl.uniform3fv(this.uBg.uMid, this.curPalette.bgMid);
    gl.uniform3fv(this.uBg.uBot, this.curPalette.bgBot);
    gl.uniform3fv(this.uBg.uGlow, this.curPalette.glow);
    gl.uniform1f(this.uBg.uTime, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: Smoothly Morphing / Floating 3D Pastel Sculptures
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.objProg);
    const fov = aspect < 0.8 ? 44 : 38;
    const proj = mat4Perspective((fov * Math.PI) / 180, aspect, 0.5, 40.0);
    gl.uniformMatrix4fv(this.uObj.uProj, false, proj);
    gl.uniform3fv(this.uObj.uAmbientTop, this.curPalette.ambientTop);
    gl.uniform3fv(this.uObj.uAmbientBot, this.curPalette.ambientBot);

    const stride = 9 * 4;
    for (let i = 0; i < this.meshBuffers.length; i++) {
      const weight = this.weights[i];
      if (weight < 0.015) continue;

      const mesh = this.meshBuffers[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      gl.enableVertexAttribArray(this.uObj.aPos);
      gl.vertexAttribPointer(this.uObj.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(this.uObj.aNormal);
      gl.vertexAttribPointer(this.uObj.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(this.uObj.aColor);
      gl.vertexAttribPointer(this.uObj.aColor, 3, gl.FLOAT, false, stride, 6 * 4);

      const scale = lerp(0.55, 1.02, weight) * (1 + this.impulse * 0.045);
      const bobY = Math.sin(t * 1.15 + i * 1.4) * 0.14 + this.impulse * 0.10 - (1 - weight) * 0.75;
      const posX = this.pointer.x * 0.28 + (aspect > 1.0 ? 0.15 : 0);
      const posY = 0.08 + bobY - this.pointer.y * 0.18;
      const posZ = -5.6 - (1 - weight) * 2.2;

      // Tailored serene rotation per sculpture
      let rx = 0.20 + Math.sin(t * 0.65 + i) * 0.08 + this.pointer.y * 0.18;
      let ry = this.spinAccum + (1 - weight) * 1.4 + this.pointer.x * 0.35;
      let rz = Math.sin(t * 0.5 + i) * 0.06;
      if (i === 0) {
        // Keep the 3D IV Fluid Bag gracefully facing forward with subtle 3D depth sway
        rx = 0.08 + Math.sin(t * 0.55) * 0.05 + this.pointer.y * 0.14;
        ry = Math.sin(t * 0.48) * 0.36 + this.pointer.x * 0.32 + this.impulse * 0.48;
        rz = Math.sin(t * 0.65) * 0.045;
      } else if (i === 2) {
        // Gentle harmonic rocking for Balance Scale
        ry = Math.sin(t * 0.45) * 0.35 + this.pointer.x * 0.32 + this.impulse * 0.45;
        rz = Math.sin(t * 1.2) * 0.09 + this.impulse * 0.10;
      }

      const model = mat4Model(posX, posY, posZ, rx, ry, rz, scale, scale, scale);
      gl.uniformMatrix4fv(this.uObj.uModel, false, model);
      gl.uniform1f(this.uObj.uAlpha, clamp(weight * 0.90, 0, 0.90));
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    gl.disableVertexAttribArray(this.uObj.aNormal);
    gl.disableVertexAttribArray(this.uObj.aColor);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('pointermove', this._onPointerMove);
    if (this.gl) {
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
}
