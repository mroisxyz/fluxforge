// FLUX FORGE :: render :: authored source.
// Canvas draw passes, cached backdrop and non-overlapping field labels.
import { CONFIG, PALETTE, FIELD_INFO } from './config.js';
import { MATERIALS } from './materials.js';
import { worldPoint } from './joints.js';

export class Effects {
  constructor(rng) {
    this.rng = rng;
    this.sparks = [];
    this.waves = [];
    this.shake = 0;
  }

  clear() {
    this.sparks.length = 0;
    this.waves.length = 0;
    this.shake = 0;
  }

  spark(x, y, color, count, rng) {
    const random = rng || this.rng;
    for (let i = 0; i < count; i++) {
      if (this.sparks.length > 620) this.sparks.shift();
      const angle = random.angle();
      const speed = random.range(35, 220);
      this.sparks.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        life: random.range(0.25, 0.8), maxLife: 0.8, color, size: random.range(1.5, 3.5)
      });
    }
  }

  wave(x, y, radius, color) {
    if (this.waves.length > 40) this.waves.shift();
    this.waves.push({ x, y, radius, life: 0.55, maxLife: 0.55, color });
  }

  explode(x, y, radius, rng) {
    const random = rng || this.rng;
    this.spark(x, y, PALETTE.orange, 42, random);
    this.spark(x, y, PALETTE.gold, 26, random);
    this.spark(x, y, PALETTE.red, 18, random);
    this.wave(x, y, radius, PALETTE.orange);
    this.shake = Math.max(this.shake, Math.min(22, radius * 0.12));
  }

  step(dt) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy += 420 * dt;
      s.vx *= 0.97;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i];
      wave.life -= dt;
      if (wave.life <= 0) this.waves.splice(i, 1);
    }
    this.shake *= Math.pow(0.02, dt);
    if (this.shake < 0.05) this.shake = 0;
  }
}

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.groups = new Map();
    this.tick = 0;
    this.resize();
  }

  resize() {
    this.canvas.width = CONFIG.worldWidth;
    this.canvas.height = CONFIG.worldHeight;
    this.ctx.lineCap = 'round';
    this.buildCaches();
  }

  // Static layers are rasterised once, then blitted: no per-frame gradients or grid path.
  buildCaches() {
    const width = CONFIG.worldWidth;
    const height = CONFIG.worldHeight;
    this.bgCache = document.createElement('canvas');
    this.bgCache.width = width;
    this.bgCache.height = height;
    this.drawBackground(this.bgCache.getContext('2d', { alpha: false }), width, height);
    this.vignetteCache = document.createElement('canvas');
    this.vignetteCache.width = width;
    this.vignetteCache.height = height;
    this.drawVignette(this.vignetteCache.getContext('2d'), width, height);
  }

  draw(alpha) {
    const ctx = this.ctx;
    const game = this.game;
    const width = CONFIG.worldWidth;
    const height = CONFIG.worldHeight;
    this.tick++;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bgCache, 0, 0);
    const shake = game.effects.shake;
    const sx = shake ? Math.sin(this.tick * 2.7) * shake : 0;
    const sy = shake ? Math.cos(this.tick * 3.1) * shake : 0;
    ctx.save();
    ctx.translate(sx, sy);
    this.drawFields(ctx);
    this.drawTrails(ctx);
    this.drawParticles(ctx);
    this.drawJoints(ctx);
    this.drawBodies(ctx);
    this.drawEffects(ctx);
    // Labels are a final pass so particles can never paint over them.
    this.drawFieldLabels(ctx);
    this.drawGoalMarker(ctx);
    ctx.restore();
    ctx.drawImage(this.vignetteCache, 0, 0);
    if (game.paused) this.drawPaused(ctx, width, height);
  }

  drawBackground(ctx, width, height) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, PALETTE.bgDeep);
    gradient.addColorStop(0.55, PALETTE.bgMid);
    gradient.addColorStop(1, '#0a1120');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    const centerGlow = ctx.createRadialGradient(640, 430, 40, 640, 430, 520);
    centerGlow.addColorStop(0, 'rgba(70,170,210,0.16)');
    centerGlow.addColorStop(1, 'rgba(70,170,210,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 40) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = 0; y <= height; y += 40) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(67,232,255,0.07)';
    ctx.fillRect(0, height - 3, width, 3);
  }

  drawFields(ctx) {
    const fields = this.game.fields.fields;
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      const info = FIELD_INFO[field.kind];
      const radius = field.radius;
      const glowRadius = radius * 0.92;
      const glow = ctx.createRadialGradient(field.x, field.y, 0, field.x, field.y, glowRadius);
      glow.addColorStop(0, this.withAlpha(info.color, 0.2 + field.pulse * 0.14));
      glow.addColorStop(0.6, this.withAlpha(info.color, 0.08));
      glow.addColorStop(1, this.withAlpha(info.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(field.x, field.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(field.x, field.y);
      ctx.rotate(field.phase);
      ctx.strokeStyle = this.withAlpha(info.color, 0.62 + field.pulse * 0.34);
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const arrowCount = field.kind === 'vortex' ? 8 : 6;
      for (let a = 0; a < arrowCount; a++) {
        const angle = (a / arrowCount) * Math.PI * 2;
        const ar = radius * 0.56;
        const x = Math.cos(angle) * ar;
        const y = Math.sin(angle) * ar;
        const direction = field.kind === 'repel' ? -1 : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + (field.kind === 'vortex' ? Math.PI * 0.5 : (direction > 0 ? Math.PI : 0)));
        ctx.fillStyle = this.withAlpha(info.color, 0.92);
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-4, 5);
        ctx.lineTo(-4, -5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = this.withAlpha(info.color, 0.95);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(field.x, field.y, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = info.color;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.glyph, field.x, field.y + 0.5);
    }
  }

  drawFieldLabels(ctx) {
    const fields = this.game.fields.fields;
    const boxWidth = 112;
    const boxHeight = 38;
    const width = CONFIG.worldWidth;
    const height = CONFIG.worldHeight;
    const boxes = [];
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      boxes.push({
        info: FIELD_INFO[field.kind],
        strength: field.strength,
        cx: Math.max(boxWidth * 0.5 + 6, Math.min(width - boxWidth * 0.5 - 6, field.x)),
        cy: Math.max(24, Math.min(height - 24, field.y - field.radius - 10))
      });
    }
    boxes.sort((a, b) => a.cy - b.cy);
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      for (let j = 0; j < i; j++) {
        const previous = boxes[j];
        if (Math.abs(box.cx - previous.cx) >= boxWidth + 4) continue;
        if (Math.abs(box.cy - previous.cy) >= boxHeight + 4) continue;
        box.cy = Math.max(24, Math.min(height - 24, previous.cy + boxHeight + 4));
      }
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      const boxX = box.cx - boxWidth * 0.5;
      const boxY = box.cy - boxHeight * 0.5;
      ctx.fillStyle = 'rgba(6,11,22,0.94)';
      ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
      ctx.strokeStyle = this.withAlpha(box.info.color, 0.92);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);
      ctx.fillStyle = box.info.color;
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.fillText(box.info.label + ' ' + box.info.glyph, box.cx, box.cy - 8);
      ctx.fillStyle = PALETTE.white;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillText('STR ' + Math.round(box.strength), box.cx, box.cy + 10);
    }
    ctx.restore();
  }

  drawTrails(ctx) {
    const bodies = this.game.physics.bodies;
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (body.trail.length < 2) continue;
      ctx.strokeStyle = this.withAlpha(body.color, 0.24);
      ctx.lineWidth = Math.max(2, Math.min(body.w, body.r * 2) * 0.22);
      ctx.beginPath();
      for (let j = 0; j < body.trail.length; j++) {
        const point = body.trail[j];
        if (j === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    }
  }

  drawParticles(ctx) {
    const groups = this.groups;
    groups.clear();
    const particles = this.game.particles;
    for (let i = 0; i < particles.active.length; i++) {
      const p = particles.pool[particles.active[i]];
      if (!p.alive) continue;
      const material = MATERIALS[p.type];
      let group = groups.get(material.color);
      if (!group) {
        group = { color: material.color, points: [], glow: material.glow > 0 };
        groups.set(material.color, group);
      }
      group.points.push(p);
    }
    const size = particles.size + 2;
    groups.forEach((group) => {
      ctx.fillStyle = group.color;
      for (let i = 0; i < group.points.length; i++) {
        const p = group.points[i];
        ctx.fillRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
      }
      if (group.glow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28;
        for (let i = 0; i < group.points.length; i += 3) {
          const p = group.points[i];
          ctx.fillRect(p.x - 5.5, p.y - 5.5, 11, 11);
        }
        ctx.restore();
      }
    });
  }

  drawJoints(ctx) {
    const joints = this.game.joints.joints;
    for (let i = 0; i < joints.length; i++) {
      const joint = joints[i];
      const pa = worldPoint(joint.a, joint.la);
      const pb = worldPoint(joint.b, joint.lb);
      ctx.strokeStyle = joint.color;
      ctx.fillStyle = joint.color;
      ctx.lineWidth = joint.width;
      ctx.globalAlpha = 0.86;
      if (joint.type === 'spring') {
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        const coils = 9;
        for (let c = 1; c < coils; c++) {
          const t = c / coils;
          const offset = c % 2 ? 6 : -6;
          ctx.lineTo(pa.x + dx * t + nx * offset, pa.y + dy * t + ny * offset);
        }
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      } else {
        ctx.setLineDash(joint.type === 'rope' ? [7, 4] : []);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, joint.type === 'hinge' ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pb.x, pb.y, joint.type === 'hinge' ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawBodies(ctx) {
    const bodies = this.game.physics.bodies;
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.angle);
      const gradient = ctx.createLinearGradient(-body.r, -body.r, body.r, body.r);
      gradient.addColorStop(0, body.color);
      gradient.addColorStop(1, body.shade);
      ctx.fillStyle = gradient;
      ctx.strokeStyle = this.withAlpha(body.color, 0.85);
      ctx.lineWidth = 1.5;
      if (body.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, body.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (body.kind === 'wheel') {
          ctx.strokeStyle = this.withAlpha(body.shade, 0.9);
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let s = 0; s < 4; s++) {
            const angle = s * Math.PI * 0.25;
            ctx.moveTo(-Math.cos(angle) * body.r * 0.8, -Math.sin(angle) * body.r * 0.8);
            ctx.lineTo(Math.cos(angle) * body.r * 0.8, Math.sin(angle) * body.r * 0.8);
          }
          ctx.stroke();
          ctx.fillStyle = body.color;
          ctx.beginPath();
          ctx.arc(0, 0, body.r * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const w = body.w;
        const h = body.h;
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (body.shape === 'circle') {
        const hy = -body.r * 0.55;
        const halfWidth = Math.sqrt(Math.max(0, body.r * body.r - hy * hy)) * 0.85;
        ctx.moveTo(-halfWidth, hy);
        ctx.lineTo(halfWidth, hy);
      } else {
        ctx.moveTo(-body.w * 0.5 + 3, -body.h * 0.5 + 2);
        ctx.lineTo(body.w * 0.5 - 3, -body.h * 0.5 + 2);
      }
      ctx.stroke();
      if (body.stress > 0.12) {
        ctx.strokeStyle = this.withAlpha(PALETTE.red, Math.min(0.9, body.stress));
        ctx.lineWidth = 1.2;
        const span = body.shape === 'circle' ? body.r : Math.min(body.w, body.h) * 0.42;
        ctx.beginPath();
        ctx.moveTo(-span * 0.6, -span * 0.3);
        ctx.lineTo(-span * 0.1, span * 0.15);
        ctx.lineTo(span * 0.35, -span * 0.2);
        if (body.stress > 0.55) {
          ctx.moveTo(span * 0.1, span * 0.4);
          ctx.lineTo(span * 0.5, -span * 0.05);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawEffects(ctx) {
    const effects = this.game.effects;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < effects.waves.length; i++) {
      const wave = effects.waves[i];
      const t = 1 - wave.life / wave.maxLife;
      ctx.strokeStyle = this.withAlpha(wave.color, (1 - t) * 0.8);
      ctx.lineWidth = 3 + (1 - t) * 4;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, 8 + wave.radius * t, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < effects.sparks.length; i++) {
      const spark = effects.sparks[i];
      ctx.fillStyle = this.withAlpha(spark.color, Math.min(1, spark.life / spark.maxLife + 0.15));
      ctx.fillRect(spark.x, spark.y, spark.size, spark.size);
    }
    ctx.restore();
  }

  drawGoalMarker(ctx) {
    if (this.game.goal !== 'launch') return;
    const x = 1140;
    const y = 210;
    const pulse = 1 + Math.sin(this.tick * 0.06) * 0.08;
    ctx.save();
    ctx.strokeStyle = this.withAlpha(PALETTE.cyan, 0.72);
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(x, y, 46 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET', x, y - 58);
    ctx.restore();
  }

  drawVignette(ctx, width, height) {
    const gradient = ctx.createRadialGradient(width * 0.5, height * 0.45, height * 0.25, width * 0.5, height * 0.5, height * 0.85);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(2,5,12,0.62)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  drawPaused(ctx, width, height) {
    ctx.fillStyle = 'rgba(6,10,20,0.35)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '800 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', width * 0.5, height * 0.5);
  }

  withAlpha(color, alpha) {
    if (color.startsWith('#') && color.length === 7) {
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha.toFixed(3) + ')';
    }
    return color;
  }
}
