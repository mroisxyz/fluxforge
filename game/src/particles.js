// FLUX FORGE :: particles :: authored source.
// Pooled particle physics, state motion and material reactions.
import { CONFIG } from './config.js';
import { MATERIALS, STATE, reactionFor } from './materials.js';

const MAX_PARTICLES = CONFIG.maxParticles;
const FORCE = { fx: 0, fy: 0 };

const REACTION_EFFECTS = {
  ignite(world, a, b) {
    const victim = a.type === 'fire' ? b : a;
    if (victim.type === 'fire' || victim.type === 'explosive') return;
    if (MATERIALS[victim.type].flammability < 0.2) return;
    victim.type = 'fire';
    victim.life = 0.45 + world.rng.float() * 0.8;
    victim.maxLife = victim.life;
    victim.glow = 1;
    world.effects.spark(victim.x, victim.y, '#ff9b42', 3, world.rng);
  },
  quench(world, a, b) {
    const fire = a.type === 'fire' ? a : (b.type === 'fire' ? b : null);
    if (!fire) return;
    world.effects.spark(fire.x, fire.y, '#9fe8ff', 4, world.rng);
    world.particles.kill(fire.id);
  },
  dissolve(world, a, b) {
    const victim = a.type === 'acid' ? b : a;
    if (victim.type === 'acid') return;
    world.effects.spark(victim.x, victim.y, '#8dff5a', 3, world.rng);
    world.particles.kill(victim.id);
  },
  detonate(world, a, b) {
    const x = (a.x + b.x) * 0.5;
    const y = (a.y + b.y) * 0.5;
    world.particles.kill(a.id);
    world.particles.kill(b.id);
    world.effects.explode(x, y, 92, world.rng);
    world.physics.explode(x, y, 150, 1100);
    world.chainExplode(x, y, 120, world.rng);
  },
  melt(world, a, b) {
    const ice = a.type === 'ice' ? a : (b.type === 'ice' ? b : null);
    if (!ice) return;
    ice.type = 'water';
    ice.life = 0;
    ice.maxLife = 0;
    ice.glow = 0;
    world.effects.spark(ice.x, ice.y, '#bdeaff', 2, world.rng);
  },
  fizz(world, a, b) {
    world.effects.spark((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#8dff5a', 2, world.rng);
  }
};

export class ParticleWorld {
  constructor(width, height, rng) {
    this.rng = rng;
    this.size = CONFIG.particleSize;
    this.pool = new Array(MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool[i] = {
        id: i, x: 0, y: 0, vx: 0, vy: 0, type: 'sand', life: 0,
        maxLife: 0, glow: 0, tint: 0, next: -1, alive: false
      };
    }
    this.free = [];
    for (let i = MAX_PARTICLES - 1; i >= 0; i--) this.free.push(i);
    this.active = [];
    this.next = new Int32Array(MAX_PARTICLES);
    this.heads = new Int32Array(1);
    this.count = 0;
    this.resize(width, height);
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.cols = Math.ceil(this.width / this.size);
    this.rows = Math.ceil(this.height / this.size);
    this.heads = new Int32Array(this.cols * this.rows);
    this.heads.fill(-1);
  }

  clear() {
    for (let i = 0; i < this.active.length; i++) {
      const p = this.pool[this.active[i]];
      if (p.alive) {
        p.alive = false;
        this.free.push(p.id);
      }
    }
    this.active.length = 0;
    this.count = 0;
    this.heads.fill(-1);
  }

  spawn(type, x, y, options) {
    const opts = options || {};
    const material = MATERIALS[type];
    if (!material) return null;
    const id = this.free.pop();
    if (id === undefined) return null;
    const p = this.pool[id];
    p.alive = true;
    p.type = type;
    p.x = x;
    p.y = y;
    p.vx = opts.vx || 0;
    p.vy = opts.vy || 0;
    p.maxLife = opts.life || (material.state === STATE.GAS ? 0.6 + this.rng.float() * 1.1 : 0);
    p.life = p.maxLife;
    p.glow = material.glow;
    p.tint = this.rng.float();
    this.active.push(id);
    this.count = this.active.length;
    return p;
  }

  kill(id) {
    const p = this.pool[id];
    if (!p || !p.alive) return;
    p.alive = false;
    this.free.push(id);
  }

  paint(type, cx, cy, radius, density) {
    const amount = Math.max(1, Math.floor(radius * radius * 0.045 * (density || 1)));
    for (let i = 0; i < amount; i++) {
      const angle = this.rng.angle();
      const dist = Math.sqrt(this.rng.float()) * radius;
      this.spawn(type, cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist);
    }
    return amount;
  }

  step(dt, world) {
    const list = this.active;
    for (let k = 0; k < list.length; k++) {
      const p = this.pool[list[k]];
      if (!p.alive) continue;
      const material = MATERIALS[p.type];
      world.fields.forceAt(p.x, p.y, FORCE, material.field);
      const densityScale = 1 / Math.sqrt(Math.max(0.25, material.density));
      const buoyancy = material.state === STATE.GAS ? -0.22 : 1;
      p.vx += FORCE.fx * densityScale * dt;
      p.vy += (CONFIG.gravity * buoyancy * densityScale + FORCE.fy * densityScale) * dt;
      const drag = material.state === STATE.GAS ? 0.965 : (material.state === STATE.LIQUID ? 0.986 : 0.994);
      p.vx *= drag;
      p.vy *= drag;
      p.vx = Math.max(-CONFIG.maxVelocity, Math.min(CONFIG.maxVelocity, p.vx));
      p.vy = Math.max(-CONFIG.maxVelocity, Math.min(CONFIG.maxVelocity, p.vy));
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.maxLife > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          if (p.type === 'fire' && this.rng.chance(0.35)) {
            world.effects.spark(p.x, p.y, '#ffd36a', 1, this.rng);
          }
          this.kill(p.id);
          continue;
        }
      }
      this.constrainToBounds(p, material);
    }
    this.rebuildGrid();
    this.resolveStateMovement();
    this.rebuildGrid();
    this.resolveBodyCollisions(world.physics);
    this.resolveReactions(world);
    this.compact();
  }

  constrainToBounds(p, material) {
    const bounce = material.restitution * 0.5;
    if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx) * bounce; }
    if (p.x > this.width) { p.x = this.width; p.vx = -Math.abs(p.vx) * bounce; }
    if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy) * bounce; }
    if (p.y > this.height) {
      p.y = this.height;
      p.vy = -Math.abs(p.vy) * bounce;
      p.vx *= 0.82;
    }
  }

  rebuildGrid() {
    this.heads.fill(-1);
    for (let i = 0; i < this.active.length; i++) {
      const id = this.active[i];
      const p = this.pool[id];
      if (!p.alive) continue;
      const cx = Math.max(0, Math.min(this.cols - 1, (p.x / this.size) | 0));
      const cy = Math.max(0, Math.min(this.rows - 1, (p.y / this.size) | 0));
      const cell = cy * this.cols + cx;
      this.next[id] = this.heads[cell];
      this.heads[cell] = id;
    }
  }

  occupancy(cx, cy, limit) {
    if (cx < 0 || cx >= this.cols || cy >= this.rows) return 1;
    if (cy < 0) return 0;
    let id = this.heads[cy * this.cols + cx];
    let total = 0;
    while (id !== -1 && total < limit) {
      if (this.pool[id].alive) total++;
      id = this.next[id];
    }
    return total;
  }

  resolveStateMovement() {
    const size = this.size;
    const cols = this.cols;
    const rows = this.rows;
    const list = this.active;
    for (let k = 0; k < list.length; k++) {
      const p = this.pool[list[k]];
      if (!p.alive) continue;
      const material = MATERIALS[p.type];
      if (material.state === STATE.GAS) {
        p.vy = -Math.abs(p.vy) * 0.85;
        p.vx += (this.rng.float() - 0.5) * 24;
        continue;
      }
      const cx = Math.max(0, Math.min(cols - 1, (p.x / size) | 0));
      const cy = Math.max(0, Math.min(rows - 1, (p.y / size) | 0));
      const below = this.occupancy(cx, cy + 1, 4);
      if (below === 0) {
        if (material.state === STATE.LIQUID) p.vx *= 0.997;
        continue;
      }
      p.vy = p.vy > 0 ? p.vy * 0.1 : p.vy;
      if (material.state === STATE.LIQUID) {
        const left = this.occupancy(cx - 1, cy + 1, 4);
        const right = this.occupancy(cx + 1, cy + 1, 4);
        p.vx += (left - right) * 8 + (this.rng.float() - 0.5) * 5;
        p.vx *= 0.94;
      } else {
        const left = this.occupancy(cx - 1, cy + 1, 2);
        const right = this.occupancy(cx + 1, cy + 1, 2);
        if (left === 0 && right > 0) p.vx -= 16;
        else if (right === 0 && left > 0) p.vx += 16;
        else p.vx += (this.rng.float() - 0.5) * 3;
        p.vx *= material.friction;
      }
      let neighbour = this.heads[cy * cols + cx];
      let checks = 0;
      while (neighbour !== -1 && checks < 3) {
        const q = this.pool[neighbour];
        if (q !== p && q.alive) {
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.0001 && d2 < 4) {
            const d = Math.sqrt(d2);
            p.vx += (dx / d) * 5;
            p.vy += (dy / d) * 5;
          }
        }
        neighbour = this.next[neighbour];
        checks++;
      }
    }
  }

  resolveBodyCollisions(physics) {
    const size = this.size;
    const cols = this.cols;
    const rows = this.rows;
    for (let b = 0; b < physics.bodies.length; b++) {
      const body = physics.bodies[b];
      const bounds = body.bounds();
      const x0 = Math.max(0, Math.floor(bounds.minX / size));
      const x1 = Math.min(cols - 1, Math.floor(bounds.maxX / size));
      const y0 = Math.max(0, Math.floor(bounds.minY / size));
      const y1 = Math.min(rows - 1, Math.floor(bounds.maxY / size));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          let id = this.heads[cy * cols + cx];
          while (id !== -1) {
            const nextId = this.next[id];
            const p = this.pool[id];
            if (p.alive) this.collideParticleBody(p, body);
            id = nextId;
          }
        }
      }
    }
  }

  collideParticleBody(p, body) {
    let nx = 0;
    let ny = 0;
    let depth = 0;
    let px = 0;
    let py = 0;
    if (body.shape === 'circle') {
      const dx = p.x - body.x;
      const dy = p.y - body.y;
      const radius = body.r + this.size * 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 >= radius * radius) return;
      const d = Math.sqrt(d2) || 0.0001;
      nx = dx / d;
      ny = dy / d;
      depth = radius - d;
      px = body.x + nx * body.r;
      py = body.y + ny * body.r;
    } else {
      const dx = p.x - body.x;
      const dy = p.y - body.y;
      const c = Math.cos(body.angle);
      const s = Math.sin(body.angle);
      const lx = dx * c + dy * s;
      const ly = -dx * s + dy * c;
      const hw = body.w * 0.5;
      const hh = body.h * 0.5;
      if (Math.abs(lx) > hw + this.size || Math.abs(ly) > hh + this.size) return;
      const qx = Math.max(-hw, Math.min(hw, lx));
      const qy = Math.max(-hh, Math.min(hh, ly));
      const ox = lx - qx;
      const oy = ly - qy;
      const d2 = ox * ox + oy * oy;
      let lnx = 0;
      let lny = 0;
      if (d2 < 0.0001) {
        const gapX = hw - Math.abs(lx);
        const gapY = hh - Math.abs(ly);
        if (gapX < gapY) {
          lnx = lx >= 0 ? 1 : -1;
          depth = gapX + this.size * 0.5;
        } else {
          lny = ly >= 0 ? 1 : -1;
          depth = gapY + this.size * 0.5;
        }
      } else {
        const d = Math.sqrt(d2);
        if (d > this.size * 0.5) return;
        lnx = ox / d;
        lny = oy / d;
        depth = this.size * 0.5 - d;
      }
      nx = lnx * c - lny * s;
      ny = lnx * s + lny * c;
      px = body.x + qx * c - qy * s;
      py = body.y + qx * s + qy * c;
    }
    p.x += nx * depth;
    p.y += ny * depth;
    const bodyPointVx = body.vx - body.av * (py - body.y);
    const bodyPointVy = body.vy + body.av * (px - body.x);
    const rvx = p.vx - bodyPointVx;
    const rvy = p.vy - bodyPointVy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const j = -(1 + 0.12) * vn;
      p.vx += nx * j * 0.82;
      p.vy += ny * j * 0.82;
      body.applyImpulse(-nx * j * 0.18, -ny * j * 0.18, px, py);
    }
    p.vx *= 0.92;
    p.vy *= 0.92;
  }

  resolveReactions(world) {
    const list = this.active;
    const size = this.size;
    const cols = this.cols;
    const rows = this.rows;
    for (let k = 0; k < list.length; k++) {
      const p = this.pool[list[k]];
      if (!p.alive) continue;
      const cx = (p.x / size) | 0;
      const cy = (p.y / size) | 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = cy + oy;
        if (ny < 0 || ny >= rows) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = cx + ox;
          if (nx < 0 || nx >= cols) continue;
          let id = this.heads[ny * cols + nx];
          while (id !== -1) {
            const nextId = this.next[id];
            if (id > p.id && p.alive) {
              const q = this.pool[id];
              if (q.alive) {
                const reaction = reactionFor(p.type, q.type);
                if (reaction && world.rng.chance(reaction.chance)) {
                  const handler = REACTION_EFFECTS[reaction.effect];
                  if (handler) handler(world, p, q);
                }
              }
            }
            id = nextId;
          }
        }
      }
    }
  }

  compact() {
    let write = 0;
    for (let i = 0; i < this.active.length; i++) {
      if (this.pool[this.active[i]].alive) this.active[write++] = this.active[i];
    }
    this.active.length = write;
    this.count = write;
  }

  snapshot() {
    const result = [];
    for (let i = 0; i < this.active.length; i++) {
      const p = this.pool[this.active[i]];
      if (!p.alive) continue;
      result.push({ t: p.type, x: p.x, y: p.y, vx: p.vx, vy: p.vy, l: p.life, m: p.maxLife });
    }
    return result;
  }

  restore(data) {
    this.clear();
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      const p = this.spawn(d.t, d.x, d.y, { vx: d.vx, vy: d.vy, life: d.m });
      if (p) {
        p.life = d.l;
        p.maxLife = d.m;
      }
    }
  }
}
