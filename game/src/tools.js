// FLUX FORGE :: tools :: authored source.
// Painting, spawning, erasing and undo snapshots for user tools.
import { CONFIG, MATERIALS, FIELD_INFO } from './config.js';

export const TOOLS = Object.freeze([
  { id: 'brush', name: 'PAINT', key: '1', glyph: '✎', hint: 'Paint material' },
  { id: 'erase', name: 'ERASE', key: '2', glyph: '⌫', hint: 'Erase anything' },
  { id: 'body', name: 'SPAWN', key: '3', glyph: '▭', hint: 'Spawn rigid body' },
  { id: 'drag', name: 'DRAG', key: '4', glyph: '✥', hint: 'Drag and throw' },
  { id: 'explode', name: 'BLAST', key: '5', glyph: '✸', hint: 'Detonate blast' },
  { id: 'field', name: 'FIELD', key: '6', glyph: '◉', hint: 'Paint gravity field' },
  { id: 'pause', name: 'PAUSE', key: 'SPACE', glyph: 'Ⅱ', hint: 'Freeze simulation' },
  { id: 'slow', name: 'SLOW', key: 'S', glyph: '◐', hint: 'Quarter speed' },
  { id: 'reset', name: 'RESET', key: 'R', glyph: '↺', hint: 'Reload demo' },
  { id: 'undo', name: 'UNDO', key: 'Z', glyph: '↶', hint: 'Undo last action' }
]);

export class ToolController {
  constructor(game) {
    this.game = game;
    this.current = 'brush';
    this.fieldKind = 'attract';
    this.bodyShape = 'box';
    this.strokes = [];
    this.drag = null;
    this.lastPoint = null;
    this.undoStack = [];
  }

  setTool(tool) {
    if (!tool) return;
    this.current = tool;
    this.end();
  }

  setField(kind) {
    if (!FIELD_INFO[kind]) return;
    this.fieldKind = kind;
    this.current = 'field';
  }

  setBodyShape(shape) {
    this.bodyShape = shape;
    this.current = 'body';
  }

  takeSnapshot() {
    const game = this.game;
    const particles = game.particles.snapshot();
    const stride = Math.max(1, Math.ceil(particles.length / 12000));
    if (stride > 1) particles = particles.filter((_, index) => index % stride === 0);
    this.undoStack.push({
      particles,
      bodies: game.physics.snapshot(),
      joints: game.joints.snapshot(game.physics),
      fields: game.fields.snapshot(),
      score: game.score
    });
    if (this.undoStack.length > CONFIG.undoLimit) this.undoStack.shift();
  }

  undo() {
    const snapshot = this.undoStack.pop();
    if (!snapshot) return false;
    const game = this.game;
    game.physics.restore(snapshot.bodies);
    game.joints.restore(snapshot.joints, game.physics);
    game.fields.restore(snapshot.fields);
    game.particles.restore(snapshot.particles);
    game.score = snapshot.score;
    game.effects.clear();
    return true;
  }

  begin(x, y) {
    const game = this.game;
    this.takeSnapshot();
    this.lastPoint = { x, y };
    const tool = this.current;
    if (tool === 'brush') {
      game.particles.paint(game.currentMaterial, x, y, game.brushSize, 1);
      this.strokes.push({ tool, x, y });
    } else if (tool === 'erase') {
      this.eraseAt(x, y, game.brushSize);
    } else if (tool === 'body') {
      game.spawnBody(this.bodyShape, game.currentMaterial, x, y);
    } else if (tool === 'drag') {
      const body = game.physics.pick(x, y, 26);
      if (body) {
        this.drag = { body, x, y, vx: 0, vy: 0 };
        game.effects.spark(x, y, '#43e8ff', 6, game.rng);
      }
    } else if (tool === 'explode') {
      game.detonate(x, y, 105, 1250);
    } else if (tool === 'field') {
      game.fields.paint(this.fieldKind, x, y, Math.max(60, game.brushSize * 3));
      game.effects.wave(x, y, Math.max(60, game.brushSize * 3), FIELD_INFO[this.fieldKind].color);
    }
  }

  move(x, y) {
    const game = this.game;
    const previous = this.lastPoint;
    if (!previous) {
      this.lastPoint = { x, y };
      return;
    }
    const distance = Math.hypot(x - previous.x, y - previous.y);
    const tool = this.current;
    if (tool === 'brush') {
      const spacing = Math.max(4, game.brushSize * 0.28);
      const steps = Math.min(30, Math.floor(distance / spacing));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        game.particles.paint(game.currentMaterial, previous.x + (x - previous.x) * t, previous.y + (y - previous.y) * t, game.brushSize, 0.55);
      }
      if (steps > 0) this.lastPoint = { x: previous.x + (x - previous.x) * (steps / steps), y: previous.y + (y - previous.y) };
    } else if (tool === 'erase') {
      const steps = Math.min(30, Math.floor(distance / 10));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        this.eraseAt(previous.x + (x - previous.x) * t, previous.y + (y - previous.y) * t, game.brushSize);
      }
      this.lastPoint = { x, y };
    } else if (tool === 'field') {
      const steps = Math.min(20, Math.floor(distance / (CONFIG.fieldSpacing * 0.5)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        game.fields.paint(this.fieldKind, previous.x + (x - previous.x) * t, previous.y + (y - previous.y) * t, Math.max(60, game.brushSize * 3));
      }
      this.lastPoint = { x, y };
    } else if (this.drag) {
      this.drag.vx = x - this.drag.x;
      this.drag.vy = y - this.drag.y;
      this.drag.x = x;
      this.drag.y = y;
    }
  }

  end() {
    if (this.drag) {
      this.drag.body.vx = Math.max(-900, Math.min(900, this.drag.vx * 26));
      this.drag.body.vy = Math.max(-900, Math.min(900, this.drag.vy * 26));
      this.drag = null;
    }
    this.game.fields.endStroke();
    this.lastPoint = null;
    this.strokes.length = 0;
  }

  step(dt) {
    if (!this.drag) return;
    const body = this.drag.body;
    const dx = this.drag.x - body.x;
    const dy = this.drag.y - body.y;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    body.applyForce(dx * 120 * body.mass, dy * 120 * body.mass, body.x, body.y);
    body.vx *= 0.86;
    body.vy *= 0.86;
  }

  eraseAt(x, y, radius) {
    const game = this.game;
    const list = game.particles.active;
    for (let i = 0; i < list.length; i++) {
      const p = game.particles.pool[list[i]];
      if (p.alive && Math.hypot(p.x - x, p.y - y) <= radius) game.particles.kill(p.id);
    }
    game.particles.compact();
    for (let i = game.physics.bodies.length - 1; i >= 0; i--) {
      const body = game.physics.bodies[i];
      if (body.static) continue;
      if (Math.hypot(body.x - x, body.y - y) <= radius + body.r) game.physics.remove(body);
    }
    game.fields.removeAt(x, y, radius);
    game.effects.spark(x, y, '#8298b2', 5, game.rng);
  }

  activeLabel() {
    if (this.current === 'field') return FIELD_INFO[this.fieldKind].label;
    if (this.current === 'brush') return MATERIALS[this.game.currentMaterial].name.toUpperCase();
    return TOOLS.find((tool) => tool.id === this.current).name;
  }
}
