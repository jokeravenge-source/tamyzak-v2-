import { TAU, add, clamp, mix, tint } from './renderer.js';
import { wavelengthColor } from './experiments.js';

const ink = '#172b43';
const steel = '#64839d';
const graphite = '#293d58';
const cyan = '#6bf4ff';
const blue = '#388fe5';
const copper = '#e38649';
const amber = '#ffb56b';
const jade = '#61f1c5';
const violet = '#c782ff';
const white = '#d9edff';
const red = '#f16c66';
const metal = { metal: true };
const glowLine = { halo: true, stride: 2 };

const tones = {
  dielectric: '#51d6fa', rc: '#51d6fa', induction: '#eaaa69', eddy: '#eaaa69',
  self: '#eaaa69', ac: '#ac8dfe', waves: '#54cce7', polar: '#67e3c5',
  slits: '#67e3c5', photo: '#75b6fc', spectrum: '#e591da',
};

const frames = {
  dielectric: { target: [0, 0.82, 0], width: 8.0, height: 4.65, yaw: 0.69, pitch: 0.43 },
  rc: { target: [0, 0.59, 0], width: 7.2, height: 4.05, yaw: 0.44, pitch: 0.55 },
  induction: { target: [0, 1.17, 0], width: 6.5, height: 4.3, yaw: 0.39, pitch: 0.42 },
  eddy: { target: [0, 1.12, 0], width: 7.0, height: 4.2, yaw: 0.28, pitch: 0.37 },
  self: { target: [0, 0.65, 0], width: 6.7, height: 3.85, yaw: 0.51, pitch: 0.48 },
  ac: { target: [0, 0.67, 0], width: 7.25, height: 3.95, yaw: 0.5, pitch: 0.52 },
  waves: { target: [0, 0.49, 0], width: 7.4, height: 4.5, yaw: 0.24, pitch: 0.65 },
  polar: { target: [0, 0.82, 0], width: 7.7, height: 4.0, yaw: 0.59, pitch: 0.43 },
  slits: { target: [0, 0.85, 0], width: 7.8, height: 4.0, yaw: 0.56, pitch: 0.41 },
  photo: { target: [0, 0.84, 0], width: 7.6, height: 3.95, yaw: 0.37, pitch: 0.43 },
  spectrum: { target: [0, 0.84, 0], width: 7.9, height: 4.05, yaw: 0.61, pitch: 0.45 },
};

export const framing = (activity) => frames[activity.scene];

function deck(r, w, d, accent) {
  r.block([0, -0.18, 0], [w - 0.18, 0.2, d - 0.12], '#152940', { ...metal, bevel: 0.14 });
  r.block([0, -0.045, 0], [w, 0.18, d], '#345371', { ...metal, bevel: 0.13, edge: '#3e5b73' });
  const z = d / 2 - 0.022;
  r.line([[-w / 2 + 0.25, -0.065, z], [w / 2 - 0.26, -0.065, z]], accent, 0.018, { alpha: 0.56, bias: 0.18 });
  r.line([[w / 2 - 0.025, -0.065, -d / 2 + 0.23], [w / 2 - 0.025, -0.065, z - 0.18]], accent, 0.017, { alpha: 0.35, bias: 0.12 });
  for (const x of [-w / 2 + 0.23, w / 2 - 0.23]) {
    for (const boltZ of [-d / 2 + 0.22, d / 2 - 0.22]) {
      r.cylinder([x, 0.041, boltZ], [x, 0.065, boltZ], 0.066, steel, { ...metal, segments: 8, bias: 0.24 });
      r.line([[x - 0.026, 0.067, boltZ - 0.021], [x + 0.026, 0.067, boltZ + 0.021]], ink, 0.012, { bias: 0.23 });
    }
  }
  for (let i = 0; i < 5; i += 1) {
    const x = -w / 2 + 0.38 + i * 0.12;
    r.line([[x, 0.057, z - 0.11], [x + 0.055, 0.057, z - 0.24]], accent, 0.013, { bias: 0.31, alpha: 0.64 });
  }
  r.finish();
}

function wire(r, points, color, energized = 0) {
  const first = points[0];
  const last = points.at(-1);
  const pipe = 0.04;
  if (points.length === 4) r.bezier(...points, color, pipe, { lit: true });
  else r.line(points, color, pipe, { lit: true });
  r.point(first, 0.047, color, energized * 0.4);
  r.point(last, 0.047, color, energized * 0.4);
}

function terminal(r, x, y, z, color) {
  r.cylinder([x, y - 0.025, z], [x, y + 0.105, z], 0.075, color, { ...metal, segments: 12 });
  r.cylinder([x, y + 0.10, z], [x, y + 0.125, z], 0.048, '#c8e4f4', { ...metal, segments: 10 });
  return [x, y + 0.12, z];
}

function battery(r, x, z, color = '#436993', small = false) {
  const s = small ? 0.72 : 1;
  r.block([x, 0.285, z], [1.05 * s, 0.46, 0.71], color, metal);
  r.block([x, 0.507, z], [1.08 * s, 0.12, 0.73], '#23384c', metal);
  r.block([x, 0.27, z + 0.356], [0.69 * s, 0.16, 0.014], '#0d2134', { bevel: 0.012, bias: 0.03 });
  r.label([x, 0.27, z + 0.377], small ? '9 V' : '12 V', white, { size: 0.16 });
  const p = terminal(r, x - 0.31 * s, 0.57, z, copper);
  const n = terminal(r, x + 0.31 * s, 0.57, z, blue);
  return { p, n };
}

function meter(r, x, z, symbol, value, accent = cyan, size = 1) {
  r.block([x, 0.206, z], [1.33 * size, 0.31, 1.02 * size], '#4d6a85', { ...metal, bevel: 0.095 });
  r.block([x, 0.370, z], [1.2 * size, 0.075, 0.91 * size], '#102338', { bevel: 0.036, edge: '#7b94b1' });
  const arc = (angle, radius) => [x + size * Math.sin(angle) * radius, 0.421, z + size * (0.2 - Math.cos(angle) * radius)];
  const ticks = Array.from({ length: 23 }, (_, index) => arc(mix(-1.14, 1.14, index / 22), 0.44));
  r.line(ticks, '#608297', 0.016, { bias: 0.36, stride: 3 });
  for (let index = 0; index < 11; index += 1) {
    const angle = mix(-1.14, 1.14, index / 10);
    r.line([arc(angle, 0.44), arc(angle, index % 5 === 0 ? 0.365 : 0.4)], index === 5 ? white : '#93acbf', 0.016, { bias: 0.38 });
  }
  const origin = [x, 0.433, z + size * 0.2];
  r.line([origin, arc(1.00 * clamp(value, -1, 1), 0.413)], accent, 0.027, { bias: 0.41, halo: true });
  r.point(origin, 0.043, accent, 0);
  r.label([x, 0.26, z + size * 0.516], symbol, white, { bias: 0.1, always: true, size: 0.17 });
  const lhs = terminal(r, x - size * 0.43, 0.377, z + size * 0.31, red);
  const rhs = terminal(r, x + size * 0.43, 0.377, z + size * 0.31, blue);
  return { lhs, rhs };
}

export const plateMounts = {
  dielectric: { x: -0.60, z: 0.10, scale: 1 },
  alternating: { x: 0.62, z: -0.36, scale: 0.75 },
};

export function slabPosition(x, z, size, insertion) {
  return [x, 0.48 + 0.825 * size, z - (1 - insertion) * 1.71 * size];
}

function plates(r, x, z, options = {}) {
  const f = options.scale ?? 1;
  const gap = (options.gap ?? 0.68) * f;
  const height = 1.65 * f;
  const depth = 1.71 * f;
  const pivot = 0.48 + height / 2;
  const labels = options.labels ?? ['+', '−'];
  const terminals = [];
  for (const [index, side] of [-1, 1].entries()) {
    const px = x + side * gap;
    const color = index === 0 ? copper : blue;
    const bright = index === 0 ? '#ffb070' : '#78daff';
    r.block([px, 0.117, z], [0.46 * f, 0.15, 1.92 * f], '#2a435d', metal);
    r.cylinder([px, 0.13, z], [px, 0.54, z], 0.078, '#91adc3', metal);
    r.block([px, pivot, z], [0.14 * f, height, depth], color, { ...metal, edge: tint(color, '#ffffff', 0.25), bevel: 0.08 });
    for (const dx of [-0.075, 0.075]) {
      r.block([px + dx * f, pivot, z], [0.022, 1.42 * f, 1.48 * f], bright, { ...metal, alpha: 0.68, bevel: 0.015 });
    }
    for (const y of [0.61, 0.61 + 1.39 * f]) {
      r.line([[px - 0.073 * f, y, z - 0.67 * f], [px - 0.073 * f, y, z + 0.67 * f]], bright, 0.015, { alpha: 0.7 });
      r.line([[px + 0.073 * f, y, z - 0.67 * f], [px + 0.073 * f, y, z + 0.67 * f]], '#d8eeff', 0.014, { alpha: 0.68 });
    }
    if (options.charged) {
      for (const dz of [-0.48, 0, 0.48]) {
        for (const dy of [-0.48, 0, 0.48]) {
          r.label([px - side * 0.104 * f, pivot + dy * f, z + dz * f], labels[index], '#edfaff', { size: 0.21, bias: 0.11 });
        }
      }
    }
    r.label([px, pivot, z + depth / 2 + 0.025], labels[index], white, { size: 0.23, always: true });
    terminals.push(terminal(r, px, 0.175, z + depth * 0.51, color));
  }
  if (options.slab !== undefined) {
    const [sx, sy, sz] = slabPosition(x, z, f, options.slab);
    const railStart = z - 2.30 * f;
    const railEnd = z + 0.77 * f;
    for (const side of [-1, 1]) {
      const railX = x + side * 0.15 * f;
      r.block([railX, 0.245, (railStart + railEnd) / 2], [0.073, 0.22, railEnd - railStart], '#47718a', metal);
      r.line([[railX, 0.366, railStart], [railX, 0.366, railEnd]], '#8dd4d9', 0.017, { alpha: 0.45, bias: 0.04 });
    }
    r.block([sx, sy + 0.07, sz], [0.18 * f, 1.67 * f, 1.65 * f], '#32d9b5', { alpha: 0.56, edge: '#83ffe2', bevel: 0.064, metal: true });
    r.block([sx, sy + 0.91 * f, sz], [0.28 * f, 0.09 * f, 0.61 * f], '#7bffd7', { ...metal, edge: '#aefbe5' });
    r.line([[sx + 0.11, sy + 0.73 * f, sz - 0.63 * f], [sx + 0.11, sy + 0.73 * f, sz + 0.63 * f]], '#bafded', 0.019, { halo: true });
  }
  return terminals;
}

function capacitorScene(r, d) {
  deck(r, 5.7, 4.08, cyan);
  const { x, z } = plateMounts.dielectric;
  const terminals = plates(r, x, z, { charged: true, slab: d.insertion });
  if (d.meter || d.connected) {
    const device = d.connected ? battery(r, 1.76, 0.72) : meter(r, 1.80, 0.75, 'V', mix(-0.82, 0.84, d.voltage / 12), cyan, 1.02);
    const [positive, negative] = d.connected ? [device.p, device.n] : [device.lhs, device.rhs];
    wire(r, [terminals[0], [-1.4, 0.13, 1.57], [2.53, 0.06, 1.62], positive], '#e27d56', 0.6);
    wire(r, [terminals[1], [0.53, 0.35, 0.65], [2.90, 0.09, 0.4], negative], '#58c7ff', 0.6);
  } else {
    r.label([1.66, 0.51, 0.7], 'Q = const', cyan, { always: true, size: 0.18 });
  }
  const alpha = 0.45 + d.voltage / 24 + Math.sin(d.clock * 2.2) * 0.05;
  for (const y of [0.88, 1.22, 1.56, 1.88]) {
    for (const z of [-0.43, 0.04, 0.49]) {
      const start = x - 0.53;
      const end = x + 0.52;
      r.line([[start, y, z], [end, y, z]], cyan, 0.015, { ...glowLine, alpha, bias: -0.08 });
      r.line([[end - 0.115, y + 0.05, z], [end, y, z], [end - 0.115, y - 0.05, z]], cyan, 0.013, { alpha, bias: -0.08 });
    }
  }
  r.block([1.9, 0.103, -0.76], [1.06, 0.14, 0.61], ink, { ...metal, edge: '#445f76' });
  r.line([[1.56, 0.18, -0.77], [2.24, 0.18, -0.77]], '#407996', 0.028, { bias: 0.44 });
  r.point([1.54, 0.193, -0.76], 0.044, jade, 0.82);
}

function lamp(r, x, z, charge, name, color = amber) {
  r.cylinder([x, 0.06, z], [x, 0.22, z], 0.245, graphite, metal);
  r.cylinder([x, 0.22, z], [x, 0.35, z], 0.115, '#a7ac9b', metal);
  r.point([x, 0.49, z], 0.167, tint('#677188', color, 0.15 + charge * 0.85), charge);
  r.label([x, 0.19, z + 0.245], name, white, { size: 0.19 });
  return [x, 0.20, z];
}

function switcher(r, x, z, state, double = false) {
  r.block([x, 0.118, z], [0.92, 0.15, double ? 0.65 : 0.44], '#344e63', metal);
  const pivot = terminal(r, x - 0.28, 0.211, z, copper);
  const one = terminal(r, x + 0.29, 0.211, z + (double ? 0.18 : 0), copper);
  const two = double ? terminal(r, x + 0.29, 0.211, z - 0.18, copper) : one;
  const tip = state ? (state === 2 ? two : one) : add(one, [-0.09, 0.29, 0]);
  r.cylinder(pivot, tip, 0.039, '#d3dbdb', { ...metal, segments: 8 });
  if (double) {
    r.label([one[0] + 0.05, 0.31, one[2] + 0.1], '1', white, { size: 0.15 });
    r.label([two[0] + 0.05, 0.31, two[2] - 0.10], '2', white, { size: 0.15 });
  }
  return { pivot, one, two };
}

function resistor(r, x, z) {
  r.cylinder([x - 0.36, 0.24, z], [x + 0.36, 0.24, z], 0.107, '#d3b695', { ...metal, segments: 14 });
  const stripes = ['#bc735f', '#363e52', '#d16d5b', '#e9cc6c'];
  stripes.forEach((color, i) => {
    const start = x - 0.24 + i * 0.138;
    r.cylinder([start, 0.24, z], [start + 0.043, 0.24, z], 0.111, color, { segments: 14, ...metal });
  });
}

function rcScene(r, d) {
  deck(r, 6.05, 3.48, cyan);
  const [a, b] = plates(r, 0.31, -0.46, { scale: 0.69, charged: d.voltage > 0.8, labels: ['A', 'B'] });
  const g = meter(r, -1.12, -0.30, 'G', d.deflection, cyan, 0.76);
  const s = switcher(r, 1.83, 0.14, d.engaged ? (d.discharge ? 2 : 1) : 0, true);
  const dc = battery(r, 0.78, 1.03);
  const current = Math.abs(d.deflection);
  const l1 = lamp(r, -2.12, 0.85, d.discharge ? 0 : current, 'L₁');
  const l2 = lamp(r, -2.12, -0.99, d.discharge ? current : 0, 'L₂', jade);
  resistor(r, -0.54, 1.24);
  wire(r, [a, [a[0] - 0.12, 0.24, 0.52], [g.rhs[0] + 0.12, 0.18, 0.37], g.rhs], '#77afdd');
  wire(r, [b, [1.22, 0.19, 0.37], [1.27, 0.15, 0.21], s.pivot], '#77afdd');
  wire(r, [g.lhs, [-1.98, 0.2, 0.37], [-2.02, 0.2, -0.56], l2], '#8ba9c4');
  wire(r, [g.lhs, [-1.91, 0.2, 0.27], [-1.83, 0.21, 0.70], l1], '#e68451');
  wire(r, [l1, [-2.07, 0.20, 1.26], [-0.90, 0.24, 1.24]], '#e68451');
  wire(r, [[-0.18, 0.24, 1.24], [0.20, 0.24, 1.24], [0.21, 0.27, 1.02], dc.p], '#e68451');
  wire(r, [dc.n, [1.75, 0.21, 1.26], [2.58, 0.18, 1.09], s.one], '#e68451');
  wire(r, [l2, [-2.05, 0.12, -1.58], [2.73, 0.14, -1.61], s.two], '#70bad8');
}

function coil(r, start, end, radius, turns, orientation = 'x', options = {}) {
  const ring = radius * 1.09;
  const axis = orientation === 'x' ? [1, 0, 0] : [0, 1, 0];
  const offset = (p, m) => [p[0] + axis[0] * m, p[1] + axis[1] * m, p[2]];
  const color = options.color ?? copper;
  const hub = options.hole ? { hole: radius * 0.67, alpha: 0.93 } : {};
  r.cylinder(offset(start, -0.075), start, ring, '#7894a8', { ...metal, ...hub });
  r.cylinder(end, offset(end, 0.075), ring, '#7894a8', { ...metal, ...hub });
  r.cylinder(start, end, radius * 0.90, '#384658', { hole: options.hole ? radius * 0.67 : 0, ...metal });
  const count = turns * (r.detail ? 13 : 9);
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const t = index / count;
    const angle = TAU * turns * t;
    const base = start.map((v, i) => mix(v, end[i], t));
    const radial = radius * Math.cos(angle);
    return add(base, [orientation === 'x' ? 0 : radial, orientation === 'x' ? radial : 0, radius * Math.sin(angle)]);
  });
  r.line(points, color, options.gauge ?? radius * 0.16, { lit: true, bias: 0.028 });
  if (options.lit) {
    r.line(points.filter((_, index) => index % 2 === 0), '#ffcb88', radius * 0.044, { alpha: 0.74, bias: 0.046, halo: true });
  }
  return [points[0], points.at(-1)];
}

function inductionScene(r, d) {
  deck(r, 5.84, 3.25, amber);
  r.block([-0.67, 0.12, -0.22], [1.58, 0.16, 1.39], graphite, metal);
  const c = coil(r, [-0.67, 0.25, -0.22], [-0.67, 1.09, -0.22], 0.58, 11, 'y', { hole: true, lit: Math.abs(d.deflection) > 0.03 });
  const g = meter(r, 1.62, 0.73, 'G', d.deflection, amber, 1.09);
  wire(r, [c[0], [-0.38, 0.12, 1.53], [0.8, 0.12, 1.57], g.lhs], '#f3a55b');
  wire(r, [c[1], [0.31, 0.62, -0.84], [2.45, 0.14, 0.0], g.rhs], '#6ba9dd');
  const y = 1.22 + d.distance * 0.80;
  if (d.method === 'magnet') {
    r.block([-0.67, y + 0.24, -0.22], [0.36, 0.48, 0.38], '#df555b', { ...metal, edge: '#ee9790' });
    r.block([-0.67, y + 0.72, -0.22], [0.36, 0.49, 0.38], '#498bd4', { ...metal, edge: '#8cbcf0' });
    r.label([-0.67, y + 0.24, -0.01], 'N', white, { always: true, size: 0.19 });
    r.label([-0.67, y + 0.72, -0.01], 'S', white, { always: true, size: 0.19 });
  } else {
    const yy = d.method === 'switch' ? 0.76 : y;
    const primary = coil(r, [-0.67, yy, -0.22], [-0.67, yy + 0.66, -0.22], 0.32, 8, 'y', { hole: true, color: '#f3bd68', lit: d.method === 'coil' || d.closed });
    const bat = battery(r, -1.87, 0.93, '#43698e', true);
    const s = d.method === 'switch' ? switcher(r, -0.25, 1.02, Number(d.closed)) : null;
    wire(r, [primary[1], [-2.08, yy + 0.3, -0.25], [-2.43, 0.26, 0.56], bat.n], '#d89859');
    if (s) {
      wire(r, [primary[0], [-0.03, 0.28, 0.68], s.pivot], '#6bb9ef');
      wire(r, [s.one, [-0.32, 0.21, 1.39], [-2.32, 0.22, 1.48], bat.p], '#6bb9ef');
    } else {
      wire(r, [primary[0], [-0.10, yy, 0.57], [-1.8, 0.34, 1.77], bat.p], '#6bb9ef');
    }
  }
  if (d.method !== 'switch' || d.closed) {
    for (const dz of [-0.36, 0, 0.36]) {
      r.bezier([-0.69, y + 0.14, -0.22 + dz / 3], [-1.44, y - 0.05, -0.22 + dz], [-1.09, 0.36, -0.22 + dz], [-0.69, 0.45, -0.22 + dz / 2], '#edb466', 0.024, { alpha: 0.42, halo: true });
      r.bezier([-0.57, y + 0.14, -0.22 + dz / 3], [0.2, y - 0.07, -0.22 + dz], [-0.16, 0.32, -0.22 + dz], [-0.61, 0.45, -0.22 + dz / 2], '#edb466', 0.024, { alpha: 0.42, halo: true });
    }
  }
}

function pendulum(r, x, angle, slotted, field) {
  const z = 0.27;
  const pivotY = 2.45;
  const position = (dy, dx = 0) => [x - dy * Math.sin(angle) + dx * Math.cos(angle), pivotY + dy * Math.cos(angle) + dx * Math.sin(angle), z];
  r.cylinder([x, 0.07, -0.92], [x, pivotY, -0.92], 0.102, '#83a5bb', metal);
  r.cylinder([x, pivotY, -0.92], [x, pivotY, z + 0.064], 0.073, '#83a5bb', metal);
  r.cylinder([x, pivotY, z], position(-1.54), 0.045, '#c3d1d2', metal);
  r.point([x, pivotY, z + 0.11], 0.094, '#8fb8cd');
  if (slotted) {
    r.block(position(-1.63), [0.78, 0.23, 0.08], '#cfdae0', { ...metal, roll: angle, edge: '#eef7ff' });
    for (let i = -3; i <= 3; i += 1) r.block(position(-1.89, i * 0.11), [0.070, 0.40, 0.079], '#adccd9', { ...metal, roll: angle, bevel: 0.021 });
  } else {
    r.block(position(-1.82), [0.77, 0.58, 0.08], '#d1dce1', { ...metal, roll: angle, edge: '#f0f8fe', bevel: 0.025 });
  }
  r.block([x, 0.14, z], [0.91, 0.20, 1.12], '#27354d', metal);
  r.block([x, 0.34, z - 0.36], [0.79, 0.27, 0.26], field ? '#dc6469' : '#6a768c', metal);
  r.block([x, 0.34, z + 0.36], [0.79, 0.27, 0.26], field ? '#4489d6' : '#6a768c', metal);
  if (field) {
    for (let i = -1; i <= 1; i += 1) {
      r.line([[x + i * 0.22, 0.41, z - 0.28], [x + i * 0.22, 0.41, z + 0.28]], violet, 0.018, { halo: true, alpha: 0.62 });
    }
  }
}

function eddyScene(r, d) {
  deck(r, 5.75, 3.0, amber);
  pendulum(r, -1.32, d.solidAngle, false, d.field);
  pendulum(r, 1.31, d.slottedAngle, true, d.field);
}

function selfScene(r, d) {
  deck(r, 5.55, 3.05, amber);
  const bat = battery(r, -1.71, 0.48, '#476989', true);
  const sw = switcher(r, -1.08, -0.82, Number(d.closed));
  r.block([0.65, 0.118, -0.47], [1.92, 0.18, 0.95], graphite, metal);
  r.cylinder([-0.33, 0.67, -0.47], [1.56, 0.67, -0.47], 0.2, '#a4afbe', metal);
  const ends = coil(r, [-0.07, 0.67, -0.47], [1.15, 0.67, -0.47], 0.43, 12, 'x', { lit: d.closed || d.flash > 0.03 });
  r.block([1.18, 0.11, 0.92], [1.62, 0.16, 0.56], '#334c5f', metal);
  const a = [0.58, 0.49, 0.92];
  const b = [1.78, 0.49, 0.92];
  r.cylinder(a, b, 0.13, d.flash > 0 ? '#ffbd71' : '#56738e', { alpha: 0.57, ...metal });
  r.cylinder([a[0] - 0.12, a[1], a[2]], a, 0.152, '#b0a89b', metal);
  r.cylinder(b, [b[0] + 0.12, b[1], b[2]], 0.152, '#b0a89b', metal);
  if (d.flash > 0.025) {
    r.line([a, b], '#ffb14e', 0.13, { halo: true, alpha: d.flash, bias: 0.13 });
    r.point([1.14, 0.51, 0.99], 0.102, '#ffac47', d.flash, d.flash);
  }
  r.label([1.2, 0.24, 1.22], 'Ne', white, { size: 0.20, always: true });
  wire(r, [bat.p, [-2.42, 0.15, -0.13], [-1.76, 0.23, -1.03], sw.pivot], '#e88b5b');
  wire(r, [sw.one, [-0.59, 0.26, -0.66], [-0.56, 0.56, -0.52], ends[0]], '#e88b5b');
  wire(r, [ends[1], [2.40, 0.32, -0.74], [2.04, 0.11, 1.31], bat.n], '#72c7ff');
  wire(r, [ends[0], [-0.36, 0.28, 0.16], [0.21, 0.35, 0.61], a], '#e88b5b');
  wire(r, [ends[1], [1.74, 0.58, -0.05], [2.04, 0.46, 0.57], b], '#72c7ff');
}

function oscillator(r, x, z, d) {
  r.block([x, 0.26, z], [1.39, 0.39, 0.91], '#4b4878', { ...metal, edge: '#676491' });
  r.block([x, 0.46, z - 0.056], [1.10, 0.055, 0.55], '#121d37', { bevel: 0.028 });
  const trace = Array.from({ length: 29 }, (_, i) => {
    const t = i / 28;
    return [x + mix(-0.48, 0.48, t), 0.494, z - 0.057 + (d.on ? 0.15 : 0) * Math.sin(t * TAU * (1 + d.frequency / 90) - d.clock * 3)];
  });
  r.line(trace, violet, 0.021, { ...glowLine, bias: 0.43 });
  r.label([x, 0.24, z + 0.48], 'AC', white, { always: true, size: 0.18 });
  return [terminal(r, x - 0.45, 0.456, z + 0.32, copper), terminal(r, x + 0.45, 0.456, z + 0.32, blue)];
}

function acScene(r, d) {
  deck(r, 6.15, d.variableC ? 3.95 : 3.45, violet);
  const osc = oscillator(r, -1.9, 0.90, d);
  const sw = switcher(r, -1.91, -0.65, Number(d.on));
  const a = meter(r, 0.08, 1.06, 'A', mix(-0.9, 0.9, clamp(d.current / 0.24, 0, 1)), amber, 0.82);
  const v = meter(r, 1.85, 0.97, 'V', d.on ? 0.6 : -0.85, violet, 0.82);
  let comp;
  if (d.inductive) {
    r.block([0.64, 0.143, -0.62], [2.87, 0.19, 1.02], '#32465e', metal);
    if (d.core) {
      const x = mix(2.55, 0.66, d.insertion / 100);
      r.cylinder([x - 0.87, 0.74, -0.62], [x + 0.76, 0.74, -0.62], 0.22, '#b4c8d8', { ...metal, segments: 18 });
      r.cylinder([x + 0.76, 0.74, -0.62], [x + 0.87, 0.74, -0.62], 0.23, '#667997', metal);
    }
    comp = coil(r, [-0.20, 0.74, -0.62], [1.42, 0.74, -0.62], 0.46, 13, 'x', { hole: true, lit: d.on });
  } else {
    const { x, z, scale } = plateMounts.alternating;
    comp = plates(r, x, z, { scale, charged: d.on && Math.sin(d.clock * 2) > -0.35, slab: d.variableC ? d.insertion / 100 : undefined });
  }
  wire(r, [osc[0], [-2.8, 0.1, 0.08], [-2.38, 0.19, -0.54], sw.pivot], '#dd8b63');
  wire(r, [sw.one, [-1.08, 0.17, -0.7], [-0.66, 0.21, -0.49], comp[0]], '#dd8b63');
  wire(r, [comp[1], [2.09, 0.16, -0.42], [1.4, 0.19, 1.43], a.rhs], '#8fb2ff');
  wire(r, [a.lhs, [-0.73, 0.18, 1.54], [-1.01, 0.17, 1.14], osc[1]], '#8fb2ff');
  wire(r, [comp[0], [-0.62, 0.37, 0.21], [1.28, 0.23, 0.42], v.lhs], '#ca9dfc');
  wire(r, [comp[1], [2.50, 0.14, -0.29], [2.82, 0.19, 0.81], v.rhs], '#87b0e6');
}

function waveScene(r, d) {
  deck(r, 5.77, 3.95, cyan);
  const nx = r.detail ? 30 : 23;
  const nz = r.detail ? 22 : 16;
  const wx = 2.58;
  const wz = 1.70;
  const sourceX = 0.79;
  const surface = (x, z) => {
    if (!d.on) return 0.26;
    const distance1 = Math.hypot(x + sourceX, z);
    const distance2 = Math.hypot(x - sourceX, z);
    const w1 = Math.sin(distance1 * 7.3 - d.clock * 4.8) / (1 + distance1 * 0.36);
    const w2 = Math.sin(distance2 * 7.3 - d.clock * 4.8 + d.angle) / (1 + distance2 * 0.36);
    return 0.28 + (w1 + w2) * 0.125;
  };
  const grid = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => {
    const x = mix(-wx, wx, i / nx);
    const z = mix(-wz, wz, j / nz);
    return [x, surface(x, z), z];
  }));
  const palette = Array.from({ length: 17 }, (_, i) => tint('#164070', '#70f0f7', i / 16));
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const v = grid[i][j];
      const color = palette[clamp(Math.round((v[1] - 0.10) * 47), 0, 16)];
      r.face([v, grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]], color, { twoSided: true, edge: color });
    }
  }
  for (const z of [-1.77, 1.77]) r.block([0, 0.25, z], [5.42, 0.35, 0.16], '#427c9a', { ...metal, edge: '#6db4c6' });
  for (const x of [-2.67, 2.67]) r.block([x, 0.25, 0], [0.16, 0.35, 3.45], '#427c9a', { ...metal, edge: '#6db4c6' });
  for (const x of [-sourceX, sourceX]) {
    r.cylinder([x, 0.27, 0], [x, 0.89, 0], 0.057, '#c7e6ee', metal);
    r.point([x, 0.52 + (d.on ? Math.sin(d.clock * 4.8 + (x > 0 ? d.angle : 0)) * 0.1 : 0), 0], 0.099, cyan, d.on ? 0.86 : 0);
    r.label([x, 0.98, 0], x < 0 ? 'S₁' : 'S₂', white, { always: true });
  }
  r.point([0, surface(0, 0) + 0.035, 0], 0.057, '#fdca66', 0.83);
  r.line([[0, 0.34, 0], [0, 0.78, 0]], '#ffc778', 0.014, { alpha: 0.64 });
}

function opticsRail(r, color = jade) {
  deck(r, 6.65, 2.32, color);
  r.block([0, 0.122, 0], [6.19, 0.15, 0.54], '#203a50', metal);
  for (const z of [-0.20, 0.20]) r.line([[-3.08, 0.205, z], [3.08, 0.205, z]], '#92b6c5', 0.019, { bias: 0.09 });
  for (let i = -12; i <= 12; i += 1) {
    const x = i * 0.24;
    r.line([[x, 0.205, 0.14], [x, 0.205, 0.14 - (i % 4 === 0 ? 0.10 : 0.052)]], '#7090a8', 0.014, { bias: 0.10 });
  }
}

function opticMount(r, x, y, z = 0) {
  r.block([x, 0.14, z], [0.56, 0.17, 0.84], '#35556d', metal);
  r.cylinder([x, 0.17, z], [x, y, z], 0.065, '#97adb9', metal);
}

function source(r, x, y, color, on = true, z = 0) {
  opticMount(r, x, y - 0.1, z);
  r.cylinder([x - 0.37, y, z], [x + 0.24, y, z], 0.28, '#516580', metal);
  r.cylinder([x + 0.09, y, z], [x + 0.28, y, z], 0.29, '#152b45', metal);
  r.cylinder([x + 0.27, y, z], [x + 0.29, y, z], 0.165, on ? color : '#344659', { ...metal, flat: on });
  if (on) r.point([x + 0.31, y, z], 0.082, color, 0.95);
}

function lightWave(r, x1, x2, y, z, axis, amplitude, color, time, opacity = 1) {
  const count = Math.max(10, Math.round(Math.abs(x2 - x1) * 30));
  const vertices = Array.from({ length: count + 1 }, (_, i) => {
    const x = mix(x1, x2, i / count);
    const step = Math.sin(x * 13 - time * 5.5) * amplitude;
    return [x, y + step * Math.cos(axis), z + step * Math.sin(axis)];
  });
  r.line(vertices, color, 0.029, { ...glowLine, alpha: opacity, bias: 0.008 });
}

function disc(r, x, y, radius, angle, color) {
  opticMount(r, x, y - radius + 0.025);
  r.cylinder([x - 0.066, y, 0], [x + 0.066, y, 0], radius + 0.064, '#819aaa', { ...metal, hole: radius, segments: 32 });
  r.cylinder([x - 0.021, y, 0], [x + 0.021, y, 0], radius, color, { alpha: 0.29, flat: true, segments: 30 });
  for (let i = -3; i <= 3; i += 1) {
    const offset = i * radius * 0.23;
    const length = Math.sqrt(radius ** 2 - offset ** 2) * 0.91;
    const line = (t, side) => [x + side * 0.027, y + t * Math.cos(angle) - offset * Math.sin(angle), t * Math.sin(angle) + offset * Math.cos(angle)];
    for (const side of [-1, 1]) r.line([line(-length, side), line(length, side)], i === 0 ? white : color, i === 0 ? 0.034 : 0.015, { alpha: i === 0 ? 0.9 : 0.42, bias: 0.13 });
  }
}

function polarizationScene(r, d) {
  opticsRail(r);
  const y = 1.19;
  source(r, -2.60, y, '#78f8e7');
  disc(r, -0.83, y, 0.67, d.firstAngle, jade);
  if (d.plates === 2) disc(r, 0.73, y, 0.67, d.secondAngle, violet);
  else r.block([0.73, 0.218, 0], [0.48, 0.09, 0.74], '#3d5970', { ...metal, edge: '#63839a' });
  opticMount(r, 2.48, y - 0.2);
  r.cylinder([2.33, y, 0], [2.66, y, 0], 0.33, '#708797', metal);
  r.cylinder([2.28, y, 0], [2.36, y, 0], 0.249, tint('#172839', '#80fbe7', d.intensity * 1.78), { ...metal, flat: d.intensity > 0.1 });
  const rays = [0, Math.PI / 3, 2 * Math.PI / 3];
  rays.forEach((angle, i) => lightWave(r, -2.28, -0.90, y, 0, angle, 0.215, ['#84fff3', '#a5d0ff', '#d493ff'][i], d.clock + i * 0.43, 0.80));
  lightWave(r, -0.78, d.plates === 2 ? 0.68 : 2.31, y, 0, d.firstAngle, 0.21, jade, d.clock);
  if (d.plates === 2 && d.intensity > 0.005) {
    lightWave(r, 0.78, 2.29, y, 0, d.secondAngle, 0.21 * Math.sqrt(d.intensity * 2), jade, d.clock, 0.25 + d.intensity * 1.5);
  }
  if (d.intensity > 0.01) r.point([2.24, y, 0], 0.081, jade, d.intensity * 1.7, 0.7);
  r.label([-0.83, 2.04, 0], 'P', jade);
  if (d.plates === 2) r.label([0.73, 2.04, 0], 'A', violet);
}

function barrier(r, x, y, gaps, accent) {
  opticMount(r, x, 0.51);
  const edges = [-0.71, ...gaps.flatMap(gap => [gap[0] - gap[1] / 2, gap[0] + gap[1] / 2]), 0.71];
  for (let i = 0; i < edges.length; i += 2) {
    const low = edges[i];
    const high = edges[i + 1];
    r.block([x, y, (low + high) / 2], [0.091, 1.33, high - low], '#4c617d', { ...metal, edge: '#7186a4', bevel: 0.023 });
  }
  for (const sign of [-1, 1]) r.block([x, y + sign * 0.66, 0], [0.13, 0.10, 1.47], '#8298af', metal);
  for (const [z, width] of gaps) {
    r.line([[x + 0.051, y - 0.57, z - width / 2], [x + 0.051, y + 0.56, z - width / 2]], accent, 0.014, { alpha: 0.62 });
  }
}

function screen(r, x, y, depth = 1.84) {
  opticMount(r, x, 0.52);
  r.block([x, y, 0], [0.14, 1.62, depth], '#7c9bae', { ...metal, edge: '#9db7c9' });
  r.block([x, y, 0], [0.151, 1.39, depth - 0.20], '#112339', { bevel: 0.05 });
}

function screenBand(r, x, y, low, high, color, alpha, height = 0.6) {
  if (alpha < 0.025) return;
  for (const side of [-1, 1]) {
    const xx = x + side * 0.084;
    r.face([[xx, y - height, low], [xx, y + height, low], [xx, y + height, high], [xx, y - height, high]], color,
      { flat: true, alpha, bias: 0.21, twoSided: true });
  }
}

function slitPattern(r, d) {
  const y = 1.20;
  opticsRail(r);
  source(r, -2.61, y, d.beam);
  const first = d.young ? -1.45 : -0.75;
  const slotWidth = d.young ? 0.098 : mix(0.07, 0.35, (d.slit - 0.08) / 0.52);
  const gap = mix(0.18, 0.5, (d.slit - 0.08) / 0.52);
  barrier(r, first, y, d.young || d.stage >= 2 ? [[0, d.young ? 0.075 : slotWidth]] : [], d.beam);
  lightWave(r, -2.29, first - 0.045, y, 0, 0, 0.075, d.beam, d.clock);
  if (d.young && d.stage >= 2) {
    barrier(r, -0.07, y, [[-gap, 0.082], [gap, 0.082]], d.beam);
    for (const sign of [-1, 1]) r.line([[first + 0.05, y, 0], [-0.13, y, sign * gap]], d.beam, 0.025, { ...glowLine, alpha: 0.72 });
  }
  if ((d.young && d.stage >= 2) || (!d.young && d.stage >= 3)) screen(r, 2.57, y, 2.07);
  if (d.stage < 3) return;
  const slits = d.young ? [-gap, gap] : [0];
  for (const z of slits) {
    for (const to of [-0.68, -0.34, 0, 0.34, 0.68]) {
      r.line([[d.young ? 0.012 : first + 0.065, y, z], [2.45, y, to]], d.beam, 0.019, { ...glowLine, alpha: 0.22 });
    }
  }
  const samples = 104;
  for (let i = 0; i < samples; i += 1) {
    const from = mix(-0.925, 0.925, i / samples);
    const to = mix(-0.925, 0.925, (i + 1) / samples);
    const mm = (from + to) * 3.7;
    const envelope = Math.PI * mm / (d.young ? d.spacing * 4 : d.spacing);
    const sinc = Math.abs(envelope) > 0.001 ? Math.sin(envelope) / envelope : 1;
    const intensity = sinc ** 2 * (d.young ? Math.cos(Math.PI * mm / d.spacing) ** 2 : 1);
    screenBand(r, 2.57, y, from, to + 0.007, d.beam, intensity ** 0.59);
  }
}

function photoScene(r, d) {
  deck(r, 6.2, 3.08, cyan);
  const y = 1.25;
  source(r, -2.33, y, d.beam, d.light, -0.04);
  opticMount(r, -0.59, 0.84);
  opticMount(r, 1.45, 0.85);
  r.cylinder([-1.29, y, 0], [1.74, y, 0], 0.60, '#78c7ec', { hole: 0.575, alpha: 0.18, edge: '#69abc066', segments: 25 });
  for (const x of [-1.23, 1.69]) r.cylinder([x - 0.059, y, 0], [x + 0.059, y, 0], 0.625, '#7b9eb7', { ...metal, hole: 0.54, segments: 24 });
  r.cylinder([1.13, y, 0], [1.21, y, 0], 0.47, '#82a9c6', { ...metal, edge: '#a9c3d5' });
  r.cylinder([-0.82, y, 0], [-0.75, y, 0], 0.46, '#c98c58', { ...metal, hole: 0.30, edge: '#fac592' });
  r.label([1.17, y + 0.75, 0], 'E −', cyan, { always: true, size: 0.17 });
  r.label([-0.79, y + 0.75, 0], 'C +', amber, { always: true, size: 0.17 });
  if (d.light) lightWave(r, -2.02, 1.12, y, -0.06, 0, 0.108, d.beam, d.clock, 0.81);
  if (d.emitting) {
    const count = Math.ceil(mix(3, 13, d.current / 12));
    for (let i = 0; i < count; i += 1) {
      const t = (d.clock * (0.49 + d.voltage * 0.06) + i * 0.277) % 1;
      const angle = i * 2.399;
      const radial = 0.12 + (i % 4) * 0.039;
      r.point([mix(1.09, -0.745, t), y + radial * Math.cos(angle), radial * Math.sin(angle)], 0.041, jade, 0.94, 0.52 + Math.sin(Math.PI * t) * 0.48);
    }
  }
  const a = meter(r, -0.95, 1.01, 'A', mix(-0.88, 0.94, d.current / 12), jade, 0.84);
  const v = meter(r, 1.59, 0.99, 'V', mix(-0.88, 0.94, d.voltage / 10), cyan, 0.84);
  wire(r, [[-0.79, 0.86, 0.14], [-1.26, 0.27, 0.39], a.lhs], '#e39259');
  wire(r, [[1.18, 0.86, 0.14], [2.11, 0.26, 0.51], v.rhs], '#5fa9ee');
  wire(r, [a.rhs, [-0.13, 0.21, 1.43], [0.79, 0.21, 1.43], v.lhs], '#7b9ecc');
}

function glassPrism(r, x, y, angle) {
  opticMount(r, x, 0.66);
  const yaw = (angle - 45) * Math.PI / 180 * 0.58;
  const point = (dx, height, dz) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y + height, dz * Math.cos(yaw) - dx * Math.sin(yaw)];
  const bottom = [point(-0.50, -0.52, -0.52), point(0.68, -0.52, -0.05), point(-0.20, -0.52, 0.68)];
  const top = bottom.map(p => add(p, [0, 1.19, 0]));
  const options = { alpha: 0.32, twoSided: true, edge: '#a0efff', metal: true };
  r.face(bottom, '#459ac5', options);
  r.face(top, '#9ae9fc', options);
  for (let i = 0; i < 3; i += 1) {
    const j = (i + 1) % 3;
    r.face([bottom[i], top[i], top[j], bottom[j]], ['#62c4da', '#9b88de', '#62c7ed'][i], options);
    r.line([bottom[i], top[i]], '#b0f5ff', 0.018, { alpha: 0.77 });
  }
  r.line([...top, top[0]], '#d0f9ff', 0.021, { ...glowLine, alpha: 0.83 });
}

const spectralLines = {
  hydrogen: [410, 434, 486, 656],
  neon: [540, 585, 594, 603, 614, 626, 640, 656, 668, 703],
  mercury: [405, 436, 546, 577, 579],
};
const spectrumColors = { hydrogen: '#eba1fd', neon: '#ff9158', mercury: '#b7a5ff', filament: '#ffe7b5' };

function spectrumScene(r, d) {
  const y = 1.15;
  opticsRail(r, '#d5a0ff');
  const color = spectrumColors[d.source];
  source(r, -2.73, y, color);
  r.cylinder([-2.11, 0.47, -0.51], [-2.11, 1.42, -0.51], 0.092, color, { ...metal, alpha: 0.68 });
  r.line([[-2.11, 0.52, -0.50], [-2.11, 1.38, -0.50]], color, 0.046, { halo: true, bias: 0.14 });
  barrier(r, -1.55, y, [[0, 0.08]], color);
  glassPrism(r, -0.15, y, d.angle);
  screen(r, 2.66, y, 2.24);
  r.line([[-2.41, y, 0], [-1.57, y, 0], [-0.62, y, 0], [0.1, y, 0.12]], color, 0.045, { ...glowLine, alpha: 0.8 });
  const bands = d.continuous ? Array.from({ length: 62 }, (_, i) => mix(407, 697, i / 61)) : spectralLines[d.source];
  const shift = (d.angle - 45) * 0.019;
  for (const [i, wavelength] of bands.entries()) {
    const position = mix(-0.86, 0.86, (wavelength - 405) / 300) + shift;
    const beam = wavelengthColor(wavelength);
    if (!d.continuous || i % 6 === 0) r.line([[0.10, y, 0.12], [2.55, y, position]], beam, 0.018, { ...glowLine, alpha: d.clarity * 0.58 });
    if (position < -0.98 || position > 0.98) continue;
    const halfWidth = d.continuous ? 0.017 : 0.013 + (1 - d.clarity) * 0.019;
    screenBand(r, 2.66, y, position - halfWidth, position + halfWidth, beam, d.clarity * 0.98);
  }
}

const paint = {
  dielectric: capacitorScene, rc: rcScene, induction: inductionScene, eddy: eddyScene, self: selfScene,
  ac: acScene, waves: waveScene, polar: polarizationScene, slits: slitPattern, photo: photoScene, spectrum: spectrumScene,
};

export function drawScene(renderer, activity, frame, detail = true) {
  const view = framing(activity);
  if (!renderer.begin({ ...view, detail })) return;
  renderer.ground(tint(tones[activity.scene], '#304864', 0.39));
  paint[activity.scene](renderer, frame);
  renderer.finish();
}
