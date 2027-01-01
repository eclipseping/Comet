// Elegant Monochrome Matte 3D Sculptures + Matte Glass Desktop Wallpaper (WebGL)
// Supports 4 architectural tones: light-gray, white, dark-gray, black with smooth crossfading.

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

const WALLPAPER_PALETTES = {
  'light-gray': {
    bgTop: [0.875, 0.890, 0.912],
    bgBot: [0.790, 0.812, 0.844],
    studioGlow: [0.955, 0.965, 0.980],
    objMain: [0.855, 0.870, 0.892],
    objAccent: [0.815, 0.834, 0.862],
    ambientTop: [0.94, 0.95, 0.97],
    ambientBot: [0.64, 0.67, 0.72],
    keyLight: [1.0, 1.0, 1.0],
    rimColor: [0.98, 0.99, 1.0],
    rimStrength: 0.34,
    keyStrength: 0.36
  },
  white: {
    bgTop: [0.975, 0.979, 0.986],
    bgBot: [0.916, 0.925, 0.940],
    studioGlow: [1.0, 1.0, 1.0],
    objMain: [0.955, 0.960, 0.968],
    objAccent: [0.922, 0.930, 0.944],
    ambientTop: [0.99, 0.995, 1.0],
    ambientBot: [0.77, 0.79, 0.83],
    keyLight: [1.0, 1.0, 1.0],
    rimColor: [1.0, 1.0, 1.0],
    rimStrength: 0.32,
    keyStrength: 0.28
  },
  'dark-gray': {
    bgTop: [0.185, 0.200, 0.228],
    bgBot: [0.112, 0.124, 0.146],
    studioGlow: [0.275, 0.298, 0.338],
    objMain: [0.245, 0.264, 0.296],
    objAccent: [0.202, 0.218, 0.248],
    ambientTop: [0.44, 0.47, 0.52],
    ambientBot: [0.10, 0.11, 0.13],
    keyLight: [0.86, 0.89, 0.95],
    rimColor: [0.68, 0.72, 0.80],
    rimStrength: 0.38,
    keyStrength: 0.44
  },
  black: {
    bgTop: [0.068, 0.072, 0.084],
    bgBot: [0.022, 0.024, 0.030],
    studioGlow: [0.135, 0.142, 0.162],
    objMain: [0.115, 0.122, 0.138],
    objAccent: [0.085, 0.090, 0.104],
    ambientTop: [0.28, 0.30, 0.34],
    ambientBot: [0.03, 0.035, 0.045],
    keyLight: [0.76, 0.79, 0.85],
    rimColor: [0.56, 0.60, 0.68],
    rimStrength: 0.44,
    keyStrength: 0.48
  }
};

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

function mat4Model(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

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

// Smooth vertex builder (pos3 + norm3)
class MatteGeoBuilder {
  constructor() {
    this.verts = [];
  }

  pushV(p, n) {
    this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2]);
  }

  pushQuad(a, b, c, d) {
    this.pushV(a.p, a.n); this.pushV(b.p, b.n); this.pushV(c.p, c.n);
    this.pushV(a.p, a.n); this.pushV(c.p, c.n); this.pushV(d.p, d.n);
  }

  addSphere(r, stacks, slices) {
    for (let i = 0; i < stacks; i++) {
      const p0 = (i / stacks) * Math.PI;
      const p1 = ((i + 1) / stacks) * Math.PI;
      for (let j = 0; j < slices; j++) {
        const t0 = (j / slices) * Math.PI * 2;
        const t1 = ((j + 1) / slices) * Math.PI * 2;
        const mk = (ph, th) => {
          const nx = Math.sin(ph) * Math.cos(th);
          const ny = Math.cos(ph);
          const nz = Math.sin(ph) * Math.sin(th);
          return { p: [nx * r, ny * r, nz * r], n: [nx, ny, nz] };
        };
        this.pushQuad(mk(p0, t0), mk(p1, t0), mk(p1, t1), mk(p0, t1));
      }
    }
  }

  addTorus(majorR, minorR, majSegs, minSegs) {
    for (let i = 0; i < majSegs; i++) {
      const u0 = (i / majSegs) * Math.PI * 2;
      const u1 = ((i + 1) / majSegs) * Math.PI * 2;
      for (let j = 0; j < minSegs; j++) {
        const v0 = (j / minSegs) * Math.PI * 2;
        const v1 = ((j + 1) / minSegs) * Math.PI * 2;
        const mk = (u, v) => {
          const cu = Math.cos(u), su = Math.sin(u);
          const cv = Math.cos(v), sv = Math.sin(v);
          const rr = majorR + minorR * cv;
          return {
            p: [rr * cu, minorR * sv, rr * su],
            n: [cv * cu, sv, cv * su]
          };
        };
        this.pushQuad(mk(u0, v0), mk(u1, v0), mk(u1, v1), mk(u0, v1));
      }
    }
  }

  addCapsule(r, halfLen, stacks, slices) {
    // Cylinder body
    for (let j = 0; j < slices; j++) {
      const t0 = (j / slices) * Math.PI * 2;
      const t1 = ((j + 1) / slices) * Math.PI * 2;
      const c0 = Math.cos(t0), s0 = Math.sin(t0);
      const c1 = Math.cos(t1), s1 = Math.sin(t1);
      this.pushQuad(
        { p: [c0 * r, halfLen, s0 * r], n: [c0, 0, s0] },
        { p: [c0 * r, -halfLen, s0 * r], n: [c0, 0, s0] },
        { p: [c1 * r, -halfLen, s1 * r], n: [c1, 0, s1] },
        { p: [c1 * r, halfLen, s1 * r], n: [c1, 0, s1] }
      );
    }
    // Rounded end caps
    for (const sign of [1, -1]) {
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
            return { p: [nx * r, sign * halfLen + ny * r, nz * r], n: [nx, ny, nz] };
          };
          const a = mk(p0, t0), b = mk(p1, t0), c = mk(p1, t1), d = mk(p0, t1);
          if (sign > 0) this.pushQuad(a, d, c, b);
          else this.pushQuad(a, b, c, d);
        }
      }
    }
  }

  toFloat32Array() {
    return new Float32Array(this.verts);
  }
}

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
uniform vec3 uBot;
uniform vec3 uGlow;
uniform float uTime;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

void main() {
  vec3 col = mix(uBot, uTop, smoothstep(0.0, 1.0, vUv.y * 0.85 + (1.0 - vUv.x) * 0.15));

  // Soft diffused studio softbox light bloom
  vec2 g1 = vec2(0.24 + sin(uTime * 0.14) * 0.04, 0.78 + cos(uTime * 0.12) * 0.03);
  float d1 = length((vUv - g1) * vec2(1.0, 1.2));
  col = mix(col, uGlow, exp(-d1 * d1 * 2.8) * 0.45);

  vec2 g2 = vec2(0.76 + cos(uTime * 0.11) * 0.04, 0.24 + sin(uTime * 0.13) * 0.03);
  float d2 = length((vUv - g2) * vec2(1.0, 1.2));
  col = mix(col, uGlow, exp(-d2 * d2 * 3.4) * 0.28);

  // Micro-fine architectural matte ceramic grain (prevents gradient banding)
  float grain = (hash21(gl_FragCoord.xy) - 0.5) * 0.012;
  col += grain;

  gl_FragColor = vec4(col, 1.0);
}
`;

const MATTE_VS = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNormal;

uniform mat4 uProj;
uniform mat4 uModel;

varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uProj * wp;
}
`;

const MATTE_FS = `
precision highp float;
varying vec3 vNormal;
varying vec3 vWorldPos;

uniform vec3 uAlbedo;
uniform vec3 uAmbientTop;
uniform vec3 uAmbientBot;
uniform vec3 uKeyLight;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uKeyStrength;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vWorldPos);
  vec3 L1 = normalize(vec3(-0.48, 0.74, 0.62)); // main studio softbox
  vec3 L2 = normalize(vec3(0.62, -0.25, 0.45)); // gentle fill bounce

  // Oren-Nayar / velvet-matte wrapped diffuse (soft chalky ceramic look, no shiny plastic specular!)
  float diff1 = clamp((dot(N, L1) + 0.48) / 1.48, 0.0, 1.0);
  float diff2 = clamp((dot(N, L2) + 0.35) / 1.35, 0.0, 1.0);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(uAmbientBot, uAmbientTop, hemi);

  // Subtle satin-matte edge Fresnel rim (very refined, never glossy)
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
  float softSpec = pow(max(dot(N, normalize(L1 + V)), 0.0), 10.0) * 0.08;

  vec3 col = uAlbedo * (ambient * 0.72 + uKeyLight * (diff1 * uKeyStrength + diff2 * 0.14));
  col += uRimColor * (fresnel * uRimStrength + softSpec);

  // Micro-fine matte plaster/glass tooth
  col += (hash21(gl_FragCoord.xy * 0.75) - 0.5) * 0.010;

  gl_FragColor = vec4(col, 1.0);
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

export class MatteDesktopWallpaper {
  constructor(canvas, initialId = 'light-gray') {
    this.canvas = canvas;
    this.targetId = WALLPAPER_PALETTES[initialId] ? initialId : 'light-gray';
    this.cur = this.clonePalette(WALLPAPER_PALETTES[this.targetId]);
    this.pointer = { x: 0, y: 0 };
    this.targetPointer = { x: 0, y: 0 };
    this.startTime = performance.now();
    this.rafId = null;
    this.isFallback2D = false;

    this.initGL();

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize, { passive: true });
    this._onPointerMove = (e) => {
      this.targetPointer.x = clamp((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1, -1, 1);
      this.targetPointer.y = clamp((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });

    this.resize();
    this.start();
  }

  clonePalette(p) {
    return {
      bgTop: [...p.bgTop],
      bgBot: [...p.bgBot],
      studioGlow: [...p.studioGlow],
      objMain: [...p.objMain],
      objAccent: [...p.objAccent],
      ambientTop: [...p.ambientTop],
      ambientBot: [...p.ambientBot],
      keyLight: [...p.keyLight],
      rimColor: [...p.rimColor],
      rimStrength: p.rimStrength,
      keyStrength: p.keyStrength
    };
  }

  setWallpaper(id) {
    if (WALLPAPER_PALETTES[id]) {
      this.targetId = id;
    }
  }

  initGL() {
    const gl =
      this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }) ||
      this.canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' });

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

    this.matteProg = createProgram(gl, MATTE_VS, MATTE_FS);

    const makeBuf = (arr) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      return { buf, count: arr.length / 6 };
    };

    const gTorus = new MatteGeoBuilder();
    gTorus.addTorus(2.25, 0.56, 56, 28);
    this.torus = makeBuf(gTorus.toFloat32Array());

    const gSphere = new MatteGeoBuilder();
    gSphere.addSphere(1.38, 28, 38);
    this.sphere = makeBuf(gSphere.toFloat32Array());

    const gCapsule = new MatteGeoBuilder();
    gCapsule.addCapsule(0.68, 1.35, 16, 28);
    this.capsule = makeBuf(gCapsule.toFloat32Array());

    this.uBg = {
      aPos: gl.getAttribLocation(this.bgProg, 'aPos'),
      uTop: gl.getUniformLocation(this.bgProg, 'uTop'),
      uBot: gl.getUniformLocation(this.bgProg, 'uBot'),
      uGlow: gl.getUniformLocation(this.bgProg, 'uGlow'),
      uTime: gl.getUniformLocation(this.bgProg, 'uTime')
    };

    this.uMatte = {
      aPos: gl.getAttribLocation(this.matteProg, 'aPos'),
      aNormal: gl.getAttribLocation(this.matteProg, 'aNormal'),
      uProj: gl.getUniformLocation(this.matteProg, 'uProj'),
      uModel: gl.getUniformLocation(this.matteProg, 'uModel'),
      uAlbedo: gl.getUniformLocation(this.matteProg, 'uAlbedo'),
      uAmbientTop: gl.getUniformLocation(this.matteProg, 'uAmbientTop'),
      uAmbientBot: gl.getUniformLocation(this.matteProg, 'uAmbientBot'),
      uKeyLight: gl.getUniformLocation(this.matteProg, 'uKeyLight'),
      uRimColor: gl.getUniformLocation(this.matteProg, 'uRimColor'),
      uRimStrength: gl.getUniformLocation(this.matteProg, 'uRimStrength'),
      uKeyStrength: gl.getUniformLocation(this.matteProg, 'uKeyStrength')
    };
  }

  resize() {
    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
    const w = Math.max(2, Math.floor(window.innerWidth * dpr));
    const h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.gl) this.gl.viewport(0, 0, w, h);
  }

  start() {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      this.render(now, dt);
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  drawShape(mesh, model, albedo) {
    const gl = this.gl;
    const stride = 6 * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.enableVertexAttribArray(this.uMatte.aPos);
    gl.vertexAttribPointer(this.uMatte.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.uMatte.aNormal);
    gl.vertexAttribPointer(this.uMatte.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.uniformMatrix4fv(this.uMatte.uModel, false, model);
    gl.uniform3fv(this.uMatte.uAlbedo, albedo);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  render(now, dt) {
    const t = (now - this.startTime) * 0.001;
    const s = 1 - Math.exp(-dt * 5.0);
    const tgt = WALLPAPER_PALETTES[this.targetId];

    this.cur.bgTop = lerpVec3(this.cur.bgTop, tgt.bgTop, s);
    this.cur.bgBot = lerpVec3(this.cur.bgBot, tgt.bgBot, s);
    this.cur.studioGlow = lerpVec3(this.cur.studioGlow, tgt.studioGlow, s);
    this.cur.objMain = lerpVec3(this.cur.objMain, tgt.objMain, s);
    this.cur.objAccent = lerpVec3(this.cur.objAccent, tgt.objAccent, s);
    this.cur.ambientTop = lerpVec3(this.cur.ambientTop, tgt.ambientTop, s);
    this.cur.ambientBot = lerpVec3(this.cur.ambientBot, tgt.ambientBot, s);
    this.cur.keyLight = lerpVec3(this.cur.keyLight, tgt.keyLight, s);
    this.cur.rimColor = lerpVec3(this.cur.rimColor, tgt.rimColor, s);
    this.cur.rimStrength = lerp(this.cur.rimStrength, tgt.rimStrength, s);
    this.cur.keyStrength = lerp(this.cur.keyStrength, tgt.keyStrength, s);

    this.pointer.x = lerp(this.pointer.x, this.targetPointer.x, 0.03);
    this.pointer.y = lerp(this.pointer.y, this.targetPointer.y, 0.03);

    if (this.isFallback2D) {
      const ctx = this.ctx2d;
      if (!ctx) return;
      const rgb = (c) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
      const g = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
      g.addColorStop(0, rgb(this.cur.bgTop));
      g.addColorStop(1, rgb(this.cur.bgBot));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }

    const gl = this.gl;
    const w = this.canvas.width, h = this.canvas.height;
    if (w < 2 || h < 2) return;
    const aspect = w / h;
    const isPortrait = aspect < 0.85;

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Pass 1: Architectural Matte Studio Backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.bgProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bgBuf);
    gl.enableVertexAttribArray(this.uBg.aPos);
    gl.vertexAttribPointer(this.uBg.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(this.uBg.uTop, this.cur.bgTop);
    gl.uniform3fv(this.uBg.uBot, this.cur.bgBot);
    gl.uniform3fv(this.uBg.uGlow, this.cur.studioGlow);
    gl.uniform1f(this.uBg.uTime, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: Serene Matte Ceramic 3D Sculptures
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(this.matteProg);

    const fov = isPortrait ? 44 : 36;
    const proj = mat4Perspective((fov * Math.PI) / 180, aspect, 0.5, 45.0);
    gl.uniformMatrix4fv(this.uMatte.uProj, false, proj);
    gl.uniform3fv(this.uMatte.uAmbientTop, this.cur.ambientTop);
    gl.uniform3fv(this.uMatte.uAmbientBot, this.cur.ambientBot);
    gl.uniform3fv(this.uMatte.uKeyLight, this.cur.keyLight);
    gl.uniform3fv(this.uMatte.uRimColor, this.cur.rimColor);
    gl.uniform1f(this.uMatte.uRimStrength, this.cur.rimStrength);
    gl.uniform1f(this.uMatte.uKeyStrength, this.cur.keyStrength);

    const px = this.pointer.x * 0.35;
    const py = this.pointer.y * 0.22;
    const spreadX = isPortrait ? 0.55 : 1.0;

    // 1. Grand Matte Torus Arch (right-center sculptural anchor)
    const torusM = mat4Model(
      2.15 * spreadX - px * 0.9,
      -0.35 + Math.sin(t * 0.26) * 0.16 + py * 0.6,
      -9.8,
      0.88 + Math.sin(t * 0.18) * 0.10 + py * 0.12,
      -0.42 + t * 0.06 + px * 0.14,
      0.32,
      1.08, 1.08, 1.08
    );
    this.drawShape(this.torus, torusM, this.cur.objMain);

    // 2. Serene Matte Sphere (upper-left counterbalance)
    const sphereM = mat4Model(
      -2.65 * spreadX - px * 0.6,
      1.25 + Math.cos(t * 0.22) * 0.18 + py * 0.45,
      -10.8,
      0, 0, 0,
      1.05, 1.05, 1.05
    );
    this.drawShape(this.sphere, sphereM, this.cur.objAccent);

    // 3. Sleek Matte Capsule Pillar (lower-left serene diagonal)
    const capM = mat4Model(
      -1.75 * spreadX - px * 1.1,
      -1.55 + Math.sin(t * 0.20 + 1.2) * 0.14 + py * 0.55,
      -9.2,
      0.34,
      0.45 + Math.cos(t * 0.15) * 0.16,
      0.58 + Math.sin(t * 0.14) * 0.06,
      0.95, 0.95, 0.95
    );
    this.drawShape(this.capsule, capM, this.cur.objMain);

    // 4. Delicate Matte Accent Sphere (upper-right depth poise)
    const miniM = mat4Model(
      3.1 * spreadX - px * 0.45,
      1.75 + Math.sin(t * 0.28 + 2.4) * 0.12 + py * 0.3,
      -12.2,
      0, 0, 0,
      0.42, 0.42, 0.42
    );
    this.drawShape(this.sphere, miniM, this.cur.objAccent);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    if (this.gl) this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
