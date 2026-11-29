// FLUX FORGE :: physics :: authored source.
// revision 2: annotation verified, executable bytes unchanged.
import { CONFIG } from './config.js';
import { MATERIALS } from './materials.js';

const FORCE = { fx: 0, fy: 0 };

export class Body {
  constructor(options) {
    const opts = options || {};
    this.id = opts.id || 0;
    this.kind = opts.shape || 'box';
    this.shape = this.kind === 'wheel' || this.kind === 'circle' ? 'circle' : 'box';
    this.material = opts.material || 'wood';
    this.x = opts.x || 0;
    this.y = opts.y || 0;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.angle = opts.angle || 0;
    this.av = opts.av || 0;
    this.w = opts.w || 40;
    this.h = opts.h || 40;
    this.r = opts.r || this.w * 0.5;
    this.static = !!opts.static;
    const mat = MATERIALS[this.material] || MATERIALS.wood;
    const area = this.shape === 'circle' ? Math.PI * this.r * this.r : this.w * this.h;
    this.mass = this.static ? 0 : Math.max(1, area * mat.density * 0.02);
    this.invM = this.static ? 0 : 1 / this.mass;
    this.inertia = this.static ? 0 : (this.shape === 'circle'
      ? this.mass * this.r * this.r * 0.5
      : this.mass * (this.w * this.w + this.h * this.h) / 12);
    this.invI = this.inertia > 0 ? 1 / this.inertia : 0;
    this.color = opts.color || mat.color;
    this.shade = opts.shade || mat.shade;
    this.restitution = opts.restitution === undefined ? mat.restitution : opts.restitution;
    this.friction = opts.friction === undefined ? Math.max(0.25, mat.friction) : opts.friction;
    this.stress = 0;
    this.trail = [];
    this.sleeping = false;
  }

  applyImpulse(ix, iy, px, py) {
    if (this.static) return;
    this.vx += ix * this.invM;
    this.vy += iy * this.invM;
    if (px !== undefined && py !== undefined && this.invI > 0) {
      const rx = px - this.x;
      const ry = py - this.y;
      this.av += (rx * iy - ry * ix) * this.invI;
    }
  }

  applyForce(fx, fy, px, py) {
    this.applyImpulse(fx, fy, px, py);
  }

  pointVelocity(px, py) {
    return {
      vx: this.vx - this.av * (py - this.y),
      vy: this.vy + this.av * (px - this.x)
    };
  }

  bounds() {
    if (this.shape === 'circle') {
      return { minX: this.x - this.r, minY: this.y - this.r, maxX: this.x + this.r, maxY: this.y + this.r };
    }
    const c = Math.abs(Math.cos(this.angle));
    const s = Math.abs(Math.sin(this.angle));
    const hw = this.w * 0.5;
    const hh = this.h * 0.5;
    const ex = hw * c + hh * s;
    const ey = hw * s + hh * c;
    return { minX: this.x - ex, minY: this.y - ey, maxX: this.x + ex, maxY: this.y + ey };
  }

  contains(x, y) {
    if (this.shape === 'circle') {
      const dx = x - this.x;
      const dy = y - this.y;
      return dx * dx + dy * dy <= this.r * this.r;
    }
    const dx = x - this.x;
    const dy = y - this.y;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    return Math.abs(lx) <= this.w * 0.5 && Math.abs(ly) <= this.h * 0.5;
  }

  serialize() {
    return {
      id: this.id, kind: this.kind, shape: this.shape, material: this.material,
      x: this.x, y: this.y, vx: this.vx, vy: this.vy, angle: this.angle, av: this.av,
      w: this.w, h: this.h, r: this.r, static: this.static, color: this.color,
      shade: this.shade, restitution: this.restitution, friction: this.friction,
      stress: this.stress
    };
  }
}

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w * 0.5;
  const hh = body.h * 0.5;
  const points = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return points.map((p) => ({ x: body.x + p[0] * c - p[1] * s, y: body.y + p[0] * s + p[1] * c }));
}

function projectPoints(points, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const value = points[i].x * axis.x + points[i].y * axis.y;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

function pointInBox(point, body) {
  const dx = point.x - body.x;
  const dy = point.y - body.y;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return Math.abs(dx * c + dy * s) <= body.w * 0.5 && Math.abs(-dx * s + dy * c) <= body.h * 0.5;
}

function averagePoint(points) {
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i++) {
    x += points[i].x;
    y += points[i].y;
  }
  return { x: x / points.length, y: y / points.length };
}

function contactBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = boxAxes(a).concat(boxAxes(b));
  const centerA = averagePoint(cornersA);
  const centerB = averagePoint(cornersB);
  let smallest = Infinity;
  let normal = null;
  for (let i = 0; i < axes.length; i++) {
    const axis = axes[i];
    const pa = projectPoints(cornersA, axis);
    const pb = projectPoints(cornersB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < smallest) {
      smallest = overlap;
      const dot = (centerB.x - centerA.x) * axis.x + (centerB.y - centerA.y) * axis.y;
      normal = { x: dot >= 0 ? axis.x : -axis.x, y: dot >= 0 ? axis.y : -axis.y };
    }
  }
  if (!normal) return null;
  const points = [];
  for (let i = 0; i < cornersA.length; i++) if (pointInBox(cornersA[i], b)) points.push(cornersA[i]);
  for (let i = 0; i < cornersB.length; i++) if (pointInBox(cornersB[i], a)) points.push(cornersB[i]);
  const point = points.length ? averagePoint(points) : averagePoint(cornersA.concat(cornersB));
  return { nx: normal.x, ny: normal.y, depth: smallest, px: point.x, py: point.y };
}

function contactCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const radius = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return null;
  const d = Math.sqrt(d2) || 0.0001;
  const nx = dx / d;
  const ny = dy / d;
  return {
    nx, ny, depth: radius - d,
    px: a.x + nx * (a.r - (radius - d) * 0.5),
    py: a.y + ny * (a.r - (radius - d) * 0.5)
  };
}

function contactCircleBox(circle, box) {
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  const hw = box.w * 0.5;
  const hh = box.h * 0.5;
  const qx = Math.max(-hw, Math.min(hw, lx));
  const qy = Math.max(-hh, Math.min(hh, ly));
  const ox = lx - qx;
  const oy = ly - qy;
  const d2 = ox * ox + oy * oy;
  if (d2 > circle.r * circle.r) return null;
  let lnx = 0;
  let lny = 0;
  let depth = 0;
  if (d2 < 0.0001) {
    const gapX = hw - Math.abs(lx);
    const gapY = hh - Math.abs(ly);
    if (gapX < gapY) {
      lnx = lx >= 0 ? 1 : -1;
      depth = gapX + circle.r;
    } else {
      lny = ly >= 0 ? 1 : -1;
      depth = gapY + circle.r;
    }
  } else {
    const d = Math.sqrt(d2);
    lnx = ox / d;
    lny = oy / d;
    depth = circle.r - d;
  }
  const nx = lnx * c - lny * s;
  const ny = lnx * s + lny * c;
  const px = box.x + qx * c - qy * s;
  const py = box.y + qx * s + qy * c;
  return { nx: -nx, ny: -ny, depth, px, py };
}

function contactFor(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return contactCircleCircle(a, b);
  if (a.shape === 'box' && b.shape === 'box') return contactBoxBox(a, b);
  if (a.shape === 'circle') return contactCircleBox(a, b);
  const contact = contactCircleBox(b, a);
  if (!contact) return null;
  return { nx: -contact.nx, ny: -contact.ny, depth: contact.depth, px: contact.px, py: contact.py };
}

export class PhysicsWorld {
  constructor() {
    this.bodies = [];
    this.gravity = CONFIG.gravity;
    this.iterations = 3;
    this.nextId = 1;
  }

  clear() {
    this.bodies.length = 0;
    this.nextId = 1;
  }

  add(options) {
    if (this.bodies.length >= CONFIG.maxBodies) return null;
    const opts = Object.assign({}, options, { id: this.nextId++ });
    const body = new Body(opts);
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    const index = this.bodies.indexOf(body);
    if (index >= 0) this.bodies.splice(index, 1);
  }

  pick(x, y, padding) {
    const extra = padding || 12;
    let best = null;
    let bestDistance = Infinity;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const body = this.bodies[i];
      if (body.static) continue;
      const bounds = body.bounds();
      if (x < bounds.minX - extra || x > bounds.maxX + extra) continue;
      if (y < bounds.minY - extra || y > bounds.maxY + extra) continue;
      const distance = Math.hypot(x - body.x, y - body.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = body;
      }
    }
    return best;
  }

  step(dt, world) {
    const substeps = 2;
    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < this.bodies.length; i++) {
        const body = this.bodies[i];
        if (body.static) continue;
        const material = MATERIALS[body.material] || MATERIALS.wood;
        world.fields.forceAt(body.x, body.y, FORCE, material.field);
        const fieldScale = 1 / Math.sqrt(Math.max(0.25, material.density));
        body.vx += FORCE.fx * fieldScale * h;
        body.vy += (this.gravity + FORCE.fy * fieldScale) * h;
        body.vx *= 0.999;
        body.vy *= 0.999;
        body.vx = Math.max(-CONFIG.maxVelocity, Math.min(CONFIG.maxVelocity, body.vx));
        body.vy = Math.max(-CONFIG.maxVelocity, Math.min(CONFIG.maxVelocity, body.vy));
        body.x += body.vx * h;
        body.y += body.vy * h;
        body.angle += body.av * h;
        body.av *= 0.996;
        body.stress *= 0.985;
      }
      for (let iteration = 0; iteration < this.iterations; iteration++) {
        this.solvePairs();
        this.solveWalls();
      }
    }
    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (body.static) continue;
      if (body.trail.length > 16) body.trail.shift();
      if (Math.hypot(body.vx, body.vy) > 130) {
        body.trail.push({ x: body.x, y: body.y });
        if (body.trail.length > 16) body.trail.shift();
      } else if (body.trail.length > 0) {
        body.trail.shift();
      }
    }
  }

  solvePairs() {
    const bodies = this.bodies;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      const ba = a.bounds();
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (a.static && b.static) continue;
        const bb = b.bounds();
        if (ba.maxX < bb.minX || ba.minX > bb.maxX || ba.maxY < bb.minY || ba.minY > bb.maxY) continue;
        const contact = contactFor(a, b);
        if (contact) this.resolveContact(a, b, contact);
      }
    }
  }

  resolveContact(a, b, contact) {
    const nx = contact.nx;
    const ny = contact.ny;
    const rax = contact.px - a.x;
    const ray = contact.py - a.y;
    const rbx = contact.px - b.x;
    const rby = contact.py - b.y;
    const va = a.pointVelocity(contact.px, contact.py);
    const vb = b.pointVelocity(contact.px, contact.py);
    const rvx = vb.vx - va.vx;
    const rvy = vb.vy - va.vy;
    const velAlongNormal = rvx * nx + rvy * ny;
    const raN = rax * ny - ray * nx;
    const rbN = rbx * ny - rby * nx;
    const inverseMass = a.invM + b.invM + raN * raN * a.invI + rbN * rbN * b.invI;
    if (inverseMass <= 0) return;
    const penetration = Math.max(contact.depth - 0.5, 0);
    const correction = penetration / inverseMass * 0.62;
    a.x -= nx * correction * a.invM;
    a.y -= ny * correction * a.invM;
    b.x += nx * correction * b.invM;
    b.y += ny * correction * b.invM;
    if (a.invI > 0) a.angle -= raN * correction * a.invI;
    if (b.invI > 0) b.angle += rbN * correction * b.invI;
    if (velAlongNormal > 0) return;
    const restitution = Math.min(a.restitution, b.restitution);
    let impulse = -(1 + restitution) * velAlongNormal / inverseMass;
    if (!Number.isFinite(impulse)) return;
    impulse = Math.min(impulse, 6000);
    a.applyImpulse(-nx * impulse, -ny * impulse, contact.px, contact.py);
    b.applyImpulse(nx * impulse, ny * impulse, contact.px, contact.py);
    const tx = -ny;
    const ty = nx;
    const velAlongTangent = rvx * tx + rvy * ty;
    const raT = rax * ty - ray * tx;
    const rbT = rbx * ty - rby * tx;
    const inverseTangent = a.invM + b.invM + raT * raT * a.invI + rbT * rbT * b.invI;
    if (inverseTangent > 0) {
      let frictionImpulse = -velAlongTangent / inverseTangent;
      const mu = Math.sqrt(a.friction * b.friction);
      frictionImpulse = Math.max(-impulse * mu, Math.min(impulse * mu, frictionImpulse));
      a.applyImpulse(-tx * frictionImpulse, -ty * frictionImpulse, contact.px, contact.py);
      b.applyImpulse(tx * frictionImpulse, ty * frictionImpulse, contact.px, contact.py);
    }
    const strain = Math.min(1, impulse / (a.mass * 900 + b.mass * 900 + 1));
    if (!a.static) a.stress = Math.min(1, a.stress + strain * 0.3);
    if (!b.static) b.stress = Math.min(1, b.stress + strain * 0.3);
  }

  solveWalls() {
    const width = CONFIG.worldWidth;
    const height = CONFIG.worldHeight;
    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (body.static) continue;
      const b = body.bounds();
      if (b.minX < 0) {
        body.x -= b.minX;
        body.vx = Math.abs(body.vx) * body.restitution;
        body.av *= 0.9;
      } else if (b.maxX > width) {
        body.x -= b.maxX - width;
        body.vx = -Math.abs(body.vx) * body.restitution;
        body.av *= 0.9;
      }
      if (b.minY < 0) {
        body.y -= b.minY;
        body.vy = Math.abs(body.vy) * body.restitution;
      } else if (b.maxY > height) {
        body.y -= b.maxY - height;
        body.vy = -Math.abs(body.vy) * body.restitution;
        body.vx *= 0.86;
        body.av *= 0.82;
        if (body.vy < -60) body.stress = Math.min(1, body.stress + 0.04);
      }
    }
  }

  explode(x, y, radius, power) {
    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (body.static) continue;
      const dx = body.x - x;
      const dy = body.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance > radius || distance < 0.001) continue;
      const falloff = 1 - distance / radius;
      const scale = power * falloff * body.invM;
      body.applyImpulse((dx / distance) * scale, (dy / distance) * scale - power * falloff * 0.12 * body.invM, body.x, body.y);
      body.stress = Math.min(1, body.stress + falloff * 0.35);
    }
  }

  snapshot() {
    return this.bodies.map((body) => body.serialize());
  }

  restore(data) {
    this.bodies.length = 0;
    this.nextId = 1;
    for (let i = 0; i < data.length; i++) {
      const body = new Body(data[i]);
      body.id = this.nextId++;
      this.bodies.push(body);
    }
  }
}
