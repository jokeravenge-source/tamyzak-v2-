export const TAU = Math.PI * 2;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const mix = (a, b, ratio) => a + (b - a) * ratio;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (v, amount) => [v[0] * amount, v[1] * amount, v[2] * amount];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => scale(v, 1 / (Math.hypot(...v) || 1));
const mean = (points) => scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
const between = (a, b, amount) => [mix(a[0], b[0], amount), mix(a[1], b[1], amount), mix(a[2], b[2], amount)];

const colors = new Map();
const light = unit([-0.36, 0.83, 0.46]);

function rgb(hex) {
  if (!colors.has(hex)) {
    const number = Number.parseInt(hex.slice(1), 16);
    colors.set(hex, [(number >> 16) & 255, (number >> 8) & 255, number & 255]);
  }
  return colors.get(hex);
}

export function tint(color, target, amount) {
  const value = rgb(color).map((channel, i) => Math.round(mix(channel, rgb(target)[i], amount)));
  return '#' + value.map(channel => channel.toString(16).padStart(2, '0')).join('');
}

function shade(color, strength, shine = 0) {
  const base = rgb(color);
  return 'rgb(' + base.map((channel, i) => Math.round(clamp(channel * strength + shine * [178, 211, 248][i], 0, 255))).join(',') + ')';
}

function transform(point, position, yaw, roll) {
  const [x, y, z] = point;
  const rx = x * Math.cos(roll) - y * Math.sin(roll);
  const ry = x * Math.sin(roll) + y * Math.cos(roll);
  return add(position, [rx * Math.cos(yaw) + z * Math.sin(yaw), ry, z * Math.cos(yaw) - rx * Math.sin(yaw)]);
}

export class Renderer {
  constructor(canvas, view = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: true });
    this.home = { yaw: 0.56, pitch: 0.47, zoom: 1, ...view };
    this.yaw = this.home.yaw;
    this.pitch = this.home.pitch;
    this.zoom = this.home.zoom;
  }

  reset() {
    Object.assign(this, { yaw: this.home.yaw, pitch: this.home.pitch, zoom: this.home.zoom });
  }

  orbit(dx, dy) {
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, 0.11, 1.32);
  }

  magnify(factor) {
    this.zoom = clamp(this.zoom * factor, 0.61, 1.95);
  }

  begin({ target = [0, 0.78, 0], width = 7.3, height = 4.8, detail = true } = {}) {
    const bounds = this.canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !this.context) return false;
    const dpr = Math.min(globalThis.devicePixelRatio ?? 1, detail ? 1.8 : 1.25);
    const pixelWidth = Math.round(bounds.width * dpr);
    const pixelHeight = Math.round(bounds.height * dpr);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    this.w = bounds.width;
    this.h = bounds.height;
    this.ctx = this.context;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.ctx.lineJoin = 'round';
    this.ctx.lineCap = 'round';
    this.detail = detail;
    this.target = target;
    this.size = Math.min(this.w / width, this.h / height) * this.zoom;
    this.right = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
    this.front = [Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)];
    this.up = cross(this.front, this.right);
    this.queue = [];
    return true;
  }

  project(point) {
    const pos = subtract(point, this.target);
    const depth = dot(pos, this.front);
    const factor = 13 / Math.max(6, 13 - depth);
    return [this.w / 2 + dot(pos, this.right) * this.size * factor, this.h / 2 - dot(pos, this.up) * this.size * factor, depth, factor];
  }

  trace(points) {
    this.ctx.beginPath();
    this.ctx.moveTo(points[0][0], points[0][1]);
    for (const point of points.slice(1)) this.ctx.lineTo(point[0], point[1]);
  }

  ground(color) {
    const ctx = this.ctx;
    ctx.save();
    for (let index = -8; index <= 8; index += 1) {
      ctx.globalAlpha = 0.13 * (1 - Math.abs(index) / 9);
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.75;
      this.trace([this.project([index, -0.29, -5]), this.project([index, -0.29, 5])]);
      ctx.stroke();
    }
    for (let index = -5; index <= 5; index += 1) {
      ctx.globalAlpha = 0.13 * (1 - Math.abs(index) / 6);
      this.trace([this.project([-8, -0.29, index]), this.project([8, -0.29, index])]);
      ctx.stroke();
    }
    const center = this.project([0, -0.27, 0]);
    const radius = this.size * 3.5;
    ctx.globalAlpha = 1;
    ctx.translate(center[0], center[1]);
    ctx.scale(1, 0.39);
    const shadow = ctx.createRadialGradient(0, 0, 5, 0, 0, radius);
    shadow.addColorStop(0, 'rgba(0,4,12,.88)');
    shadow.addColorStop(0.69, 'rgba(0,4,12,.40)');
    shadow.addColorStop(1, 'rgba(0,4,12,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  face(vertices, color, options = {}, normal = null) {
    const n = normal ?? unit(cross(subtract(vertices[1], vertices[0]), subtract(vertices[2], vertices[0])));
    const toward = dot(n, this.front);
    if (toward < 0 && !options.twoSided) return;
    const lighting = Math.max(0, dot(toward >= 0 ? n : scale(n, -1), light));
    const points = vertices.map(point => this.project(point));
    const depth = points.reduce((total, point) => total + point[2], 0) / points.length;
    const specular = Math.pow(lighting, 5) * (options.metal ? 0.23 : 0.09);
    const brightness = 0.46 + lighting * 0.65;
    this.queue.push({
      depth: depth + (options.bias ?? 0),
      kind: 'face',
      points,
      fill: options.flat ? color : shade(color, brightness, specular),
      edge: options.edge,
      alpha: options.alpha ?? 1,
      highlight: options.metal && !options.flat && points.length > 3 && lighting > 0.16
        ? shade(color, brightness + 0.13, specular + 0.10) : null,
    });
  }

  block(position, dimensions, color, options = {}) {
    const [w, h, d] = dimensions.map(value => value / 2);
    const r = Math.min(w * 0.45, h * 0.7, d * 0.45, options.bevel ?? 0.08);
    const yaw = options.yaw ?? 0;
    const roll = options.roll ?? 0;
    const line = (y, inset) => {
      const x = w - inset;
      const z = d - inset;
      const k = Math.max(0.001, r - inset * 0.3);
      return [[-x + k, y, -z], [x - k, y, -z], [x, y, -z + k], [x, y, z - k], [x - k, y, z], [-x + k, y, z], [-x, y, z - k], [-x, y, -z + k]].map(vertex => transform(vertex, position, yaw, roll));
    };
    const rings = [line(-h, r / 2), line(-h + r / 2, 0), line(h - r / 2, 0), line(h, r / 2)];
    const solidFace = (vertices) => {
      let normal = unit(cross(subtract(vertices[1], vertices[0]), subtract(vertices[2], vertices[0])));
      if (dot(normal, subtract(mean(vertices), position)) < 0) normal = scale(normal, -1);
      this.face(vertices, color, options, normal);
    };
    solidFace(rings[0]);
    solidFace(rings.at(-1));
    for (let layer = 0; layer < rings.length - 1; layer += 1) {
      for (let i = 0; i < 8; i += 1) {
        const next = (i + 1) % 8;
        solidFace([rings[layer][i], rings[layer][next], rings[layer + 1][next], rings[layer + 1][i]]);
      }
    }
  }

  cylinder(start, end, radius, color, options = {}) {
    const axis = unit(subtract(end, start));
    const basis = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const side = cross(axis, basis);
    const segments = options.segments ?? (this.detail ? 20 : 12);
    const ring = (position, r) => Array.from({ length: segments }, (_, index) => {
      const angle = index * TAU / segments;
      return add(position, add(scale(basis, r * Math.cos(angle)), scale(side, r * Math.sin(angle))));
    });
    const near = ring(start, radius);
    const far = ring(end, radius);
    const hollow = options.hole > 0;
    const innerStart = hollow ? ring(start, options.hole) : [];
    const innerEnd = hollow ? ring(end, options.hole) : [];
    if (!hollow) {
      this.face(near, color, options, scale(axis, -1));
      this.face(far, color, options, axis);
    }
    for (let index = 0; index < segments; index += 1) {
      const next = (index + 1) % segments;
      const normal = unit(subtract(between(near[index], near[next], 0.5), start));
      this.face([near[index], near[next], far[next], far[index]], color, options, normal);
      if (hollow) {
        this.face([near[index], near[next], innerStart[next], innerStart[index]], color, options, scale(axis, -1));
        this.face([far[index], far[next], innerEnd[next], innerEnd[index]], color, options, axis);
        this.face([innerStart[index], innerStart[next], innerEnd[next], innerEnd[index]], color, options, scale(normal, -1));
      }
    }
  }

  line(vertices, color, width = 0.027, options = {}) {
    const points = vertices.map(vertex => this.project(vertex));
    const stride = options.joined ? points.length - 1 : options.stride ?? 1;
    for (let index = 0; index + 1 < points.length; index += stride) {
      const segment = points.slice(index, index + stride + 1);
      const a = segment[0];
      const b = segment.at(-1);
      this.queue.push({
        kind: 'line', depth: (a[2] + b[2]) / 2 + (options.bias ?? 0),
        points: segment, color,
        width: Math.max(0.5, this.size * width * (a[3] + b[3]) / 2),
        alpha: options.alpha ?? 1, lit: options.lit, halo: options.halo,
      });
    }
  }

  bezier(a, b, c, d, color, width, options = {}) {
    const points = Array.from({ length: this.detail ? 21 : 13 }, (_, i) => {
      const t = i / (this.detail ? 20 : 12);
      const m = 1 - t;
      return add(add(scale(a, m ** 3), scale(b, 3 * m * m * t)), add(scale(c, 3 * m * t * t), scale(d, t ** 3)));
    });
    this.line(points, color, width, options);
  }

  point(position, radius, color, power = 0, alpha = 1) {
    const projected = this.project(position);
    this.queue.push({ kind: 'point', depth: projected[2], projected, radius: this.size * radius * projected[3], color, power, alpha });
  }

  label(position, value, color = '#d4e9ff', options = {}) {
    if (!this.detail && !options.always) return;
    const projected = this.project(position);
    this.queue.push({ kind: 'label', depth: projected[2] + (options.bias ?? 0.01), projected, value, color, size: clamp(this.size * (options.size ?? 0.23), 9, 19) });
  }

  finish() {
    const ctx = this.ctx;
    this.queue.sort((a, b) => a.depth - b.depth);
    for (const item of this.queue) {
      ctx.globalAlpha = item.alpha ?? 1;
      if (item.kind === 'face') {
        this.trace(item.points);
        ctx.closePath();
        ctx.fillStyle = item.fill;
        if (item.highlight) {
          const top = Math.min(...item.points.map(point => point[1]));
          const bottom = Math.max(...item.points.map(point => point[1]));
          if (bottom - top > 1) {
            const gloss = ctx.createLinearGradient(0, top, 0, bottom);
            gloss.addColorStop(0, item.highlight);
            gloss.addColorStop(0.30, item.fill);
            gloss.addColorStop(1, item.fill);
            ctx.fillStyle = gloss;
          }
        }
        ctx.fill();
        if (item.edge) {
          ctx.strokeStyle = item.edge;
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      } else if (item.kind === 'line') {
        this.trace(item.points);
        if (item.halo && this.detail) {
          ctx.globalAlpha *= 0.22;
          ctx.lineWidth = item.width * 3.1;
          ctx.strokeStyle = item.color;
          ctx.stroke();
          ctx.globalAlpha = item.alpha;
        }
        ctx.lineWidth = item.width;
        ctx.strokeStyle = item.color;
        ctx.stroke();
        if (item.lit && item.width > 1.6) {
          ctx.globalAlpha *= 0.25;
          ctx.strokeStyle = '#f0f8ff';
          ctx.lineWidth *= 0.33;
          ctx.stroke();
        }
      } else if (item.kind === 'point') {
        const [x, y] = item.projected;
        const radius = Math.max(0.7, item.radius);
        if (item.power > 0.01) {
          const spread = radius * (2.5 + item.power * 2.2);
          const bloom = ctx.createRadialGradient(x, y, 0, x, y, spread);
          const [r, g, b] = rgb(item.color);
          bloom.addColorStop(0, 'rgba(' + [r, g, b, 0.66 * item.power].join(',') + ')');
          bloom.addColorStop(1, 'rgba(' + [r, g, b, 0].join(',') + ')');
          ctx.fillStyle = bloom;
          ctx.fillRect(x - spread, y - spread, spread * 2, spread * 2);
        }
        const body = ctx.createRadialGradient(x - radius * 0.27, y - radius * 0.27, 0, x, y, radius);
        body.addColorStop(0, tint(item.color, '#ffffff', 0.62));
        body.addColorStop(0.52, item.color);
        body.addColorStop(1, tint(item.color, '#101826', 0.42));
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
      } else {
        const [x, y] = item.projected;
        ctx.font = '700 ' + item.size + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2.9;
        ctx.strokeStyle = '#09121d';
        ctx.fillStyle = item.color;
        ctx.strokeText(item.value, x, y);
        ctx.fillText(item.value, x, y);
      }
    }
    ctx.globalAlpha = 1;
    this.queue.length = 0;
  }
}
