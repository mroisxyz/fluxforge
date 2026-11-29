// FLUX FORGE :: fields :: authored source.
// revision 2: annotation verified, executable bytes unchanged.
import { CONFIG, FIELD_INFO } from './config.js';

export const FIELD_KINDS = Object.keys(FIELD_INFO);

export class FieldWorld {
  constructor(rng) {
    this.rng = rng;
    this.fields = [];
    this.phase = 0;
    this.lastPaint = null;
  }

  clear() {
    this.fields.length = 0;
    this.lastPaint = null;
  }

  add(kind, x, y, radius, strength) {
    const info = FIELD_INFO[kind];
    if (!info) return null;
    const field = {
      kind, x, y,
      radius: radius || CONFIG.fieldRadiusDefault,
      strength: strength === undefined ? 2100 : strength,
      phase: this.rng.float() * Math.PI * 2,
      born: this.phase,
      pulse: 0
    };
    this.fields.push(field);
    if (this.fields.length > 48) this.fields.shift();
    return field;
  }

  paint(kind, x, y, radius) {
    const previous = this.lastPaint;
    if (previous && previous.kind === kind && Math.hypot(x - previous.x, y - previous.y) < CONFIG.fieldSpacing) {
      return null;
    }
    const field = this.add(kind, x, y, radius);
    if (field) {
      this.lastPaint = { kind, x, y };
      field.pulse = 1;
    }
    return field;
  }

  endStroke() {
    this.lastPaint = null;
  }

  removeAt(x, y, radius) {
    let removed = 0;
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const field = this.fields[i];
      if (Math.hypot(field.x - x, field.y - y) <= radius + field.radius * 0.4) {
        this.fields.splice(i, 1);
        removed++;
      }
    }
    return removed;
  }

  forceAt(x, y, out, response) {
    out.fx = 0;
    out.fy = 0;
    const resp = response || { attract: 1, repel: 1, vortex: 1 };
    for (let i = 0; i < this.fields.length; i++) {
      const field = this.fields[i];
      const dx = field.x - x;
      const dy = field.y - y;
      const d2 = dx * dx + dy * dy;
      const radius = field.radius;
      if (d2 > radius * radius) continue;
      const distance = Math.sqrt(d2) || 0.0001;
      const falloff = 1 - distance / radius;
      const shaped = falloff * falloff * field.strength;
      const nx = dx / distance;
      const ny = dy / distance;
      if (field.kind === 'attract') {
        out.fx += nx * shaped * resp.attract;
        out.fy += ny * shaped * resp.attract;
      } else if (field.kind === 'repel') {
        out.fx -= nx * shaped * resp.repel;
        out.fy -= ny * shaped * resp.repel;
      } else {
        out.fx += -ny * shaped * resp.vortex + nx * shaped * 0.22;
        out.fy += nx * shaped * resp.vortex + ny * shaped * 0.22;
      }
    }
    return out;
  }

  step(dt) {
    this.phase += dt;
    for (let i = 0; i < this.fields.length; i++) {
      const field = this.fields[i];
      field.pulse = Math.max(0, field.pulse - dt * 1.8);
      field.phase += dt * FIELD_INFO[field.kind].spin;
    }
  }

  snapshot() {
    return this.fields.map((field) => ({
      kind: field.kind, x: field.x, y: field.y, radius: field.radius,
      strength: field.strength, phase: field.phase
    }));
  }

  restore(data) {
    this.fields.length = 0;
    for (let i = 0; i < data.length; i++) {
      const field = data[i];
      const restored = this.add(field.kind, field.x, field.y, field.radius, field.strength);
      if (restored) restored.phase = field.phase;
    }
    this.lastPaint = null;
  }
}
