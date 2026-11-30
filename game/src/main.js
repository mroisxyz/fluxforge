// FLUX FORGE :: main :: authored source.
// Fixed-step game loop, goal awards and four distinct shot stages.
import { CONFIG, MATERIALS, FIELD_INFO } from './config.js';
import { RNG, hashString } from './rng.js';
import { ParticleWorld } from './particles.js';
import { PhysicsWorld } from './physics.js';
import { JointWorld } from './joints.js';
import { FieldWorld } from './fields.js';
import { ToolController } from './tools.js';
import { Effects, Renderer } from './render.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { buildScene, stageShot, PRESETS, GOALS } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam ? (Number(seedParam) >>> 0) || hashString(seedParam) : 1;
const shot = params.get('shot');
const canvas = document.getElementById('game');

const rng = new RNG(seed);
const effects = new Effects(rng);
const particles = new ParticleWorld(CONFIG.worldWidth, CONFIG.worldHeight, rng);
const physics = new PhysicsWorld();
const joints = new JointWorld();
const fields = new FieldWorld(rng);

const game = {
  seed, rng, effects, particles, physics, joints, fields,
  width: CONFIG.worldWidth, height: CONFIG.worldHeight,
  gravity: CONFIG.gravity, brushSize: CONFIG.brushDefault,
  currentMaterial: 'sand', paused: false, slow: false,
  score: 0, goal: 'vortex', scene: 'auto', stagedShot: null,
  chainBudget: 12, goalAwarded: {}, holdTimer: 0, goalCompleteFrames: 0,
  tools: null, renderer: null, ui: null, input: null,

  setTool(id) {
    this.tools.setTool(id);
    this.ui.setActiveTool(id);
  },

  runTool(id) {
    if (id.indexOf('field:') === 0) {
      this.setField(id.slice(6));
      return;
    }
    if (id === 'pause') this.togglePause();
    else if (id === 'slow') this.toggleSlow();
    else if (id === 'reset') this.reset();
    else if (id === 'undo') this.undo();
    else this.setTool(id);
  },

  setMaterial(id) {
    if (!MATERIALS[id]) return;
    this.currentMaterial = id;
    this.tools.setTool('brush');
    this.ui.setActiveMaterial(id);
    this.ui.setActiveTool('brush');
  },

  setField(kind) {
    if (!FIELD_INFO[kind]) return;
    this.tools.setField(kind);
    this.ui.setActiveField(kind);
    this.ui.setActiveTool('field');
  },

  setShape(shape) {
    this.tools.setBodyShape(shape);
    this.ui.setActiveShape(shape);
    this.ui.setActiveTool('body');
  },

  setGravity(value) {
    this.physics.gravity = value;
    this.gravity = value;
  },

  setBrush(value) {
    this.brushSize = Math.max(CONFIG.brushMin, Math.min(CONFIG.brushMax, value));
  },

  setGoal(id) {
    if (!GOALS.some((goal) => goal.id === id)) return;
    this.goal = id;
    this.ui.setGoal(id);
  },

  togglePause() {
    this.paused = !this.paused;
    this.ui.setPaused(this.paused);
  },

  toggleSlow() {
    this.slow = !this.slow;
    this.ui.setSlow(this.slow);
  },

  undo() {
    if (this.tools.undo()) this.ui.flash('UNDO');
  },

  reset() {
    const target = this.scene && this.scene !== 'auto' ? this.scene : 'auto';
    buildScene(target, this);
    this.ui.setGoal(this.goal);
    this.ui.flash('RESET');
  },

  loadScene(id) {
    buildScene(id, this);
    this.ui.setGoal(this.goal);
    const preset = PRESETS.find((item) => item.id === id);
    this.ui.flash(preset ? preset.name : 'SCENE READY');
  },

  restoreState(payload) {
    this.physics.gravity = payload.gravity || CONFIG.gravity;
    this.gravity = this.physics.gravity;
    this.physics.restore(payload.bodies || []);
    this.joints.restore(payload.joints || [], this.physics);
    this.fields.restore(payload.fields || []);
    this.particles.restore(payload.particles || []);
    this.goal = payload.goal || 'vortex';
    this.ui.setGoal(this.goal);
    this.tools.undoStack.length = 0;
    this.effects.clear();
  },

  spawnBody(shape, material, x, y) {
    const common = { shape, material, x, y, friction: 0.68, restitution: 0.16 };
    if (shape === 'wheel' || shape === 'circle') {
      return this.physics.add(Object.assign(common, { r: 21, w: 42, h: 42, restitution: 0.3 }));
    }
    if (shape === 'plank') {
      return this.physics.add(Object.assign(common, { w: 94, h: 13 }));
    }
    return this.physics.add(Object.assign(common, { w: 38, h: 38 }));
  },

  detonate(x, y, radius, power) {
    this.effects.explode(x, y, radius, this.rng);
    this.physics.explode(x, y, radius * 1.35, power);
    const list = this.particles.active;
    for (let i = 0; i < list.length; i++) {
      const p = this.particles.pool[list[i]];
      if (!p.alive) continue;
      const distance = Math.hypot(p.x - x, p.y - y);
      if (distance > radius) continue;
      if (p.type === 'explosive') {
        p.type = 'fire';
        p.life = 0.6;
        p.maxLife = 0.6;
        p.glow = 1;
      } else if (distance < radius * 0.55 && this.rng.chance(0.55)) {
        this.particles.kill(p.id);
      }
    }
    this.particles.compact();
    this.chainBudget = Math.max(this.chainBudget, 9);
    this.chainExplode(x, y, radius * 1.25, this.rng);
    this.score += 15;
  },

  chainExplode(x, y, radius, random) {
    if (this.chainBudget <= 0) return;
    this.chainBudget--;
    let converted = 0;
    const list = this.particles.active;
    for (let i = 0; i < list.length; i++) {
      const p = this.particles.pool[list[i]];
      if (!p.alive || p.type !== 'explosive') continue;
      if (Math.hypot(p.x - x, p.y - y) > radius) continue;
      p.type = 'fire';
      p.life = 0.5 + random.float() * 0.5;
      p.maxLife = p.life;
      p.glow = 1;
      converted++;
      if (converted >= 3) break;
    }
    if (converted > 0) {
      this.effects.explode(x, y, radius * 0.7, random);
      this.score += 20;
    }
  },

  addScore(amount) {
    this.score += amount;
  }
};

game.tools = new ToolController(game);
game.renderer = new Renderer(canvas, game);
game.ui = new UI(game);
game.input = new Input(game, canvas);

function announceGoal(goal) {
  game.ui.showGoalComplete(goal.label, goal.reward, game.score);
  game.goalCompleteFrames = 150;
}

function checkGoals(dt) {
  if (game.goalAwarded[game.goal]) return;
  if (game.goal === 'launch') {
    for (let i = 0; i < physics.bodies.length; i++) {
      const body = physics.bodies[i];
      if (body.material !== 'metal' || body.static) continue;
      if (Math.hypot(body.x - 1140, body.y - 210) < 62) {
        game.goalAwarded.launch = true;
        game.addScore(GOALS[1].reward);
        game.effects.wave(1140, 210, 160, '#43e8ff');
        announceGoal(GOALS[1]);
      }
    }
  } else if (game.goal === 'bridge') {
    let loadHeld = false;
    for (let i = 0; i < physics.bodies.length; i++) {
      const body = physics.bodies[i];
      if (body.material !== 'metal' || body.static) continue;
      if (body.y < 400 && Math.abs(body.vx) + Math.abs(body.vy) < 30) loadHeld = true;
    }
    game.holdTimer = loadHeld ? game.holdTimer + dt : 0;
    if (game.holdTimer > 8) {
      game.goalAwarded.bridge = true;
      game.addScore(GOALS[0].reward);
      game.effects.wave(640, 430, 220, '#ffd36a');
      announceGoal(GOALS[0]);
    }
  } else if (game.goal === 'contain') {
    let fireCount = 0;
    const list = particles.active;
    for (let i = 0; i < list.length; i++) {
      if (particles.pool[list[i]].type === 'fire') fireCount++;
    }
    if (fireCount === 0 && game.scene === 'firework') {
      game.goalAwarded.contain = true;
      game.addScore(GOALS[2].reward);
      announceGoal(GOALS[2]);
    }
  } else if (game.goal === 'vortex') {
    const vortices = fields.fields.filter((field) => field.kind === 'vortex');
    if (vortices.length >= 3) {
      game.goalAwarded.vortex = true;
      game.addScore(GOALS[3].reward);
      game.effects.wave(640, 380, 200, '#a879ff');
      announceGoal(GOALS[3]);
    }
  }
}

function stepGame(dt) {
  game.tools.step(dt);
  game.fields.step(dt);
  particles.step(dt, game);
  joints.step(dt, physics);
  physics.step(dt, game);
  effects.step(dt);
  if (game.chainBudget < 12) game.chainBudget += dt * 1.5;
  checkGoals(dt);
  if (game.goalCompleteFrames > 0) {
    game.goalCompleteFrames--;
    if (game.goalCompleteFrames === 0) game.ui.hideGoalComplete();
  }
}

if (shot) {
  stageShot(shot, game);
  for (let i = 0; i < 14; i++) stepGame(CONFIG.fixedStep);
  game.ui.setGoal(game.goal);
} else {
  buildScene('auto', game);
}

let lastTime = 0;
let accumulator = 0;
let fpsFrames = 0;
let fpsElapsed = 0;
let measuredFps = 60;

function frame(timestamp) {
  if (!lastTime) lastTime = timestamp;
  let frameTime = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  if (!Number.isFinite(frameTime) || frameTime < 0) frameTime = 0;
  if (frameTime > 0.25) frameTime = 0.25;
  fpsFrames++;
  fpsElapsed += frameTime;
  if (fpsElapsed >= 0.5) {
    measuredFps = fpsFrames / fpsElapsed;
    fpsFrames = 0;
    fpsElapsed = 0;
  }
  if (!game.paused) {
    accumulator += frameTime * (game.slow ? CONFIG.slowFactor : 1);
    let steps = 0;
    while (accumulator >= CONFIG.fixedStep && steps < CONFIG.maxStepsPerFrame) {
      stepGame(CONFIG.fixedStep);
      accumulator -= CONFIG.fixedStep;
      steps++;
    }
    if (steps === CONFIG.maxStepsPerFrame) accumulator = 0;
  }
  game.renderer.draw(accumulator / CONFIG.fixedStep);
  game.ui.update(measuredFps);
  if (shot && window.__shotReady !== true) window.__shotReady = true;
  window.requestAnimationFrame(frame);
}

window.__FLUXFORGE__ = game;
window.requestAnimationFrame(frame);
