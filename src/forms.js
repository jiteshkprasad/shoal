// Every point in a formation belongs to a fish. The surfaces are sampling guides.
export const COUNT = 9600;
export const SPECIES = [
  {
    name: 'Humpback whale',
    short: 'Whale',
    latin: 'Megaptera novaeangliae',
    yaw: 0.22,
    pitch: 0.24,
    width: 16.3,
    height: 6.9,
  },
  {
    name: 'Giant manta ray',
    short: 'Manta',
    latin: 'Mobula birostris',
    yaw: -0.29,
    pitch: 0.72,
    width: 16.1,
    height: 8.4,
  },
  {
    name: 'Pacific sea nettle',
    short: 'Sea nettle',
    latin: 'Chrysaora fuscescens',
    yaw: 0.13,
    pitch: 0.06,
    width: 9.3,
    height: 9.7,
  },
];
const TAU = Math.PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
export function randomStream(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => {
  const s = Math.hypot(...v) || 1;
  return v.map((x) => x / s);
};

class Skin {
  triangles = [];
  area = 0;

  patch(nu, nv, surface, { reverse = false, density = 1, pigment = () => 0.6 } = {}) {
    const grid = [];
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const u = i / nu,
          v = j / nv,
          e = 0.0002;
        const p = surface(u, v);
        const du = sub(surface(clamp(u + e), v), surface(clamp(u - e), v));
        const dv = sub(surface(u, clamp(v + e)), surface(u, clamp(v - e)));
        const n = unit(reverse ? cross(dv, du) : cross(du, dv));
        grid.push({ p, n, tone: pigment(u, v, p) });
      }
    }
    const tri = (a, b, c) => {
      const area = Math.hypot(...cross(sub(b.p, a.p), sub(c.p, a.p))) * 0.5 * density;
      if (area < 0.000001) return;
      this.area += area;
      this.triangles.push({ a, b, c, end: this.area });
    };
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j,
          b = a + nv + 1;
        tri(grid[a], grid[b], grid[a + 1]);
        tri(grid[b], grid[b + 1], grid[a + 1]);
      }
    }
  }

  sample(rand) {
    const hit = rand() * this.area;
    let lo = 0,
      hi = this.triangles.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.triangles[mid].end < hit) lo = mid + 1;
      else hi = mid;
    }
    const { a, b, c } = this.triangles[lo];
    const root = Math.sqrt(rand()),
      w = root * rand(),
      v = root - w,
      u = 1 - root;
    const n = unit(a.n.map((x, i) => u * x + v * b.n[i] + w * c.n[i]));
    // A school has depth and a handful of loose swimmers around its edges.
    const loose = rand();
    const depth =
      (rand() - 0.6) * 0.11 + (loose < 0.022 ? 0.38 + rand() * 0.57 : loose < 0.105 ? rand() * 0.27 : 0);
    const p = a.p.map((x, i) => u * x + v * b.p[i] + w * c.p[i] + n[i] * depth);
    return { p, n, tone: clamp(u * a.tone + v * b.tone + w * c.tone) };
  }
}

// Longitudinal cross sections measured from the tail to the rostrum.
const profiles = [
  [-6.62, 1.36, 0.13, 0.13],
  [-6.05, 0.97, 0.28, 0.25],
  [-5.0, 0.48, 0.39, 0.36],
  [-3.8, 0.19, 0.58, 0.54],
  [-2.4, 0.12, 0.91, 0.83],
  [-0.8, 0.16, 1.23, 1.13],
  [0.7, 0.15, 1.46, 1.4],
  [2.3, 0.13, 1.48, 1.53],
  [3.7, 0.17, 1.3, 1.44],
  [4.9, 0.21, 1.08, 1.25],
  [5.8, 0.3, 0.82, 1.06],
  [6.4, 0.38, 0.55, 0.83],
  [6.68, 0.46, 0.33, 0.55],
  [6.79, 0.53, 0.08, 0.14],
  [6.81, 0.53, 0.02, 0.035],
];
function profile(x) {
  let i = 0;
  while (i < profiles.length - 2 && x > profiles[i + 1][0]) i++;
  const a = profiles[i],
    b = profiles[i + 1],
    l = profiles[Math.max(0, i - 1)],
    r = profiles[Math.min(profiles.length - 1, i + 2)];
  const h = b[0] - a[0],
    t = clamp((x - a[0]) / h),
    t2 = t * t,
    t3 = t2 * t;
  return [1, 2, 3].map(
    (k) =>
      (2 * t3 - 3 * t2 + 1) * a[k] +
      ((t3 - 2 * t2 + t) * h * (b[k] - l[k])) / (b[0] - l[0]) +
      (-2 * t3 + 3 * t2) * b[k] +
      ((t3 - t2) * h * (r[k] - a[k])) / (r[0] - a[0]),
  );
}
const spineZ = (x) => -0.47 * Math.sin((6.81 - x) * 0.24) + 0.11 * Math.sin(x * 0.65);
function humpback() {
  const skin = new Skin();
  skin.patch(
    106,
    106,
    (u, v) => {
      const x = -6.62 + 13.43 * u,
        [cy, ry, rz] = profile(x),
        a = v * TAU;
      return [x, cy + ry * Math.cos(a), spineZ(x) + rz * Math.sin(a)];
    },
    {
      reverse: true,
      pigment: (u, v, p) => {
        const a = v * TAU,
          up = Math.cos(a),
          x = p[0],
          y = p[1];
        const belly = clamp((-up + 0.24) * 1.5),
          throat = clamp((x - 0.4) / 2);
        const pleats =
          Math.pow(0.5 + 0.5 * Math.cos(a * 46 + x * 0.46 + Math.sin(x * 0.7) * 0.4), 4) *
          throat *
          belly;
        let tone = 0.32 + 0.52 * belly - 0.33 * pleats + 0.05 * Math.sin(x * 2.4 + a * 5);
        const jaw = 0.13 + (x - 3.55) * 0.13 + 0.04 * Math.sin(x * 1.3);
        if (x > 3.3) tone -= 0.54 * Math.exp(-Math.pow((y - jaw) / 0.1, 2)) * clamp((x - 3.3) * 1.6);
        tone -= 0.78 * Math.exp(-Math.pow((x - 3.45) / 0.25, 2) - Math.pow((y - 0.15) / 0.16, 2));
        return tone;
      },
    },
  );
  for (const side of [-1, 1]) {
    // Flukes have a central notch, swept leading edges and an opposing bank.
    skin.patch(
      40,
      24,
      (s, v) => {
        const a = v * TAU,
          taper = Math.pow(1 - s, 0.72);
        const chord = (0.61 + 0.61 * Math.sin(Math.PI * s)) * taper + 0.014;
        return [
          -6.4 - 1.35 * s + chord * Math.cos(a),
          1.32 + 0.5 * s - side * 1.04 * s + 0.135 * taper * Math.sin(a),
          spineZ(-6.5) + side * (0.045 + 2.84 * s) + 0.06 * Math.cos(a) * s,
        ];
      },
      { reverse: side > 0, pigment: (s, v) => 0.4 + 0.3 * Math.sin(v * TAU) + 0.09 * Math.sin(s * 18) },
    );
    // The near pectoral sweeps down and back, well clear of the belly.
    skin.patch(
      49,
      24,
      (s, v) => {
        const a = v * TAU,
          taper = Math.pow(1 - s, 0.59);
        const chord = (0.43 + 0.18 * Math.sin(Math.PI * s)) * taper + 0.014;
        return [
          2.0 -
            3.05 * s +
            0.25 * Math.sin(Math.PI * s) +
            chord * (1 + 0.065 * Math.sin(s * 32)) * Math.cos(a),
          -0.24 -
            (side > 0 ? 2.05 : 1.38) * s +
            0.16 * Math.sin(s * TAU) +
            (0.16 * taper + 0.006) * Math.sin(a),
          spineZ(2) + side * (1.15 + 2.16 * s + 0.08 * Math.sin(Math.PI * s)),
        ];
      },
      { reverse: side > 0, density: 1.08, pigment: (s, v) => 0.81 + 0.14 * Math.sin(s * 18 + v * 4) },
    );
  }
  skin.patch(
    24,
    20,
    (s, v) => {
      const a = v * TAU,
        taper = Math.pow(1 - s, 0.78);
      return [
        -1.97 - 0.47 * s + (0.62 * taper + 0.01) * Math.cos(a),
        1.05 + 0.64 * s,
        spineZ(-2) + (0.18 * taper + 0.006) * Math.sin(a),
      ];
    },
    { pigment: () => 0.33 },
  );
  return skin;
}

function manta() {
  const skin = new Skin();
  for (const side of [-1, 1]) {
    skin.patch(
      76,
      64,
      (s, v) => {
        const a = v * TAU,
          lead = 2.45 - 3.66 * Math.pow(s, 0.85) + 0.24 * Math.sin(Math.PI * s);
        const rear = -2.55 + 1.31 * s + 0.32 * Math.sin(s * TAU),
          mid = (lead + rear) * 0.5;
        const thick = 0.065 + 0.7 * Math.pow(1 - s, 2.25) + 0.1 * Math.sin(Math.PI * s);
        return [
          side * 7.05 * s,
          -0.34 * Math.sin(s * Math.PI) + 0.57 * s * s + thick * Math.sin(a),
          mid + Math.max(0.022, (lead - rear) * 0.5) * Math.cos(a),
        ];
      },
      {
        reverse: side < 0,
        pigment: (s, v, p) => {
          const top = Math.sin(v * TAU),
            shoulder = Math.exp(-Math.pow((p[2] - (1.44 - s * 3.5)) / 0.38, 2));
          return 0.3 + 0.48 * clamp(-top) + 0.59 * shoulder * (1 - clamp((s - 0.55) * 3)) + 0.12 * s;
        },
      },
    );
    skin.patch(
      33,
      22,
      (s, v) => {
        const a = v * TAU,
          r = 0.26 * (1 - 0.7 * s);
        return [
          side * (0.73 + 0.32 * s + 0.1 * Math.sin(s * 4)) + r * Math.cos(a),
          0.04 + 0.34 * s * s + r * Math.sin(a),
          1.8 + 1.66 * s,
        ];
      },
      { reverse: true, pigment: () => 0.69 },
    );
  }
  skin.patch(
    54,
    14,
    (s, v) => {
      const a = v * TAU,
        r = 0.225 * Math.pow(1 - s, 0.8) + 0.017;
      return [
        0.95 * s * s + 0.3 * Math.sin(s * 6) * s + r * Math.cos(a),
        0.13 + 0.46 * s * s + r * Math.sin(a),
        -1.94 - 5.2 * s,
      ];
    },
    { density: 1.25, pigment: () => 0.52 },
  );
  return skin;
}

function nettle() {
  const skin = new Skin();
  const bell = (u, v) => {
    const a = v * TAU,
      polar = u * 1.68,
      s = Math.sin(polar);
    const r = 2.68 * s * (1 + 0.039 * Math.sin(a * 16 + 0.3) * Math.pow(s, 7));
    return [
      r * Math.cos(a),
      1.03 + 2.38 * Math.cos(polar) + 0.092 * Math.cos(a * 16) * Math.pow(s, 8),
      r * Math.sin(a),
    ];
  };
  skin.patch(46, 144, bell, {
    reverse: true,
    pigment: (u, v) => 0.6 + 0.27 * Math.cos(v * TAU * 16 + u * 0.65) * Math.sin(u * 2.1) + 0.1 * u,
  });
  skin.patch(
    14,
    132,
    (u, v) => {
      const a = v * TAU,
        p = bell(1, v),
        r = 1 - 0.21 * u;
      return [
        p[0] * r,
        p[1] - 0.3 * Math.sin(u * Math.PI) + 0.095 * Math.sin(32 * a) * Math.sin(Math.PI * u),
        p[2] * r,
      ];
    },
    { reverse: true, pigment: () => 0.88 },
  );
  // Folded oral arms, separate from the thin fishing tentacles.
  for (let arm = 0; arm < 4; arm++) {
    skin.patch(
      80,
      12,
      (s, v) => {
        const a = (arm * TAU) / 4 + s * 4.05,
          fold = v * TAU,
          width = (0.29 + 0.18 * Math.sin(s * 24 + arm)) * (1 - s * 0.73);
        const r = 0.48 + 0.31 * Math.sin(s * 5 + arm) + s * 0.37;
        return [
          r * Math.cos(a) + 1.77 * s * s + width * Math.cos(a + fold),
          0.85 - s * (4.9 + 0.18 * arm) + 0.12 * Math.sin(fold * 3 + s * 19) * (1 - s * 0.55),
          r * Math.sin(a) + width * Math.sin(a + fold),
        ];
      },
      { density: 0.85, pigment: (s, v) => 0.47 + 0.29 * Math.sin(s * 33 + v * 7) },
    );
  }
  for (let arm = 0; arm < 20; arm++) {
    const start = (arm * TAU) / 20,
      length = 3.8 + 2.46 * (0.5 + 0.5 * Math.sin(arm * 7.12));
    skin.patch(
      53,
      8,
      (s, v) => {
        const a = start + 0.19 * Math.sin(s * 6 + start) + s * 0.19,
          radius = 2.33 - 0.45 * s + 0.25 * Math.sin(s * 8 + start);
        const w = 0.057 * (1 - s * 0.77),
          b = v * TAU;
        return [
          radius * Math.cos(a) + 2.19 * s * s + 0.3 * s * Math.sin(s * 8 + arm) + w * Math.cos(b),
          0.91 - length * s,
          radius * Math.sin(a) + 0.17 * s * Math.cos(s * 10 + arm) + w * Math.sin(b),
        ];
      },
      { density: 1.38, pigment: (s) => 0.64 + 0.2 * Math.sin(s * 22 + arm) },
    );
  }
  return skin;
}

function morton(p) {
  const spread = (value) => {
    let x = Math.floor(clamp(value) * 255);
    x = (x | (x << 8)) & 0x0f00f;
    x = (x | (x << 4)) & 0xc30c3;
    return (x | (x << 2)) & 0x249249;
  };
  return spread((p[0] + 8) / 16) | (spread((p[1] + 5.5) / 10) << 1) | (spread((p[2] + 8) / 16) << 2);
}
export function makeSchool() {
  const forms = [humpback, manta, nettle].map((factory, index) => {
    const skin = factory(),
      rand = randomStream(61739 + index * 321);
    const samples = Array.from({ length: COUNT }, () => {
      const value = skin.sample(rand);
      value.key = morton(value.p);
      return value;
    }).sort((a, b) => a.key - b.key);
    const position = new Float32Array(COUNT * 3),
      normalTone = new Float32Array(COUNT * 4);
    samples.forEach(({ p, n, tone }, i) => {
      position.set(p, i * 3);
      normalTone.set([...n, tone], i * 4);
    });
    return { position, normalTone };
  });
  const rng = randomStream(782);
  const traits = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) traits.set([rng(), rng(), rng(), rng()], i * 4);
  return { forms, traits };
}
