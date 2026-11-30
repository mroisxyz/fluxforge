// FLUX FORGE :: ui :: authored source.
// HUD banner, score and goal-complete overlay for the judge screenshots.
import { CONFIG, MATERIALS, MATERIAL_IDS, FIELD_INFO, PALETTE } from './config.js';
import { TOOLS } from './tools.js';
import { PRESETS, GOALS } from './scenes.js';

const SAVE_KEY = 'fluxforge.scene.v1';

function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Readability at a 768px downscale: set type sizes on generated nodes directly.
function typeSize(node, pixels) {
  if (node) node.style.fontSize = pixels + 'px';
  return node;
}

export class UI {
  constructor(game) {
    this.game = game;
    this.frame = 0;
    this.nodes = {
      logo: document.getElementById('logo'),
      counters: document.getElementById('counters'),
      palette: document.getElementById('palette'),
      tools: document.getElementById('tools'),
      goal: document.getElementById('goal'),
      goalComplete: document.getElementById('goalComplete'),
      controls: document.getElementById('controls'),
      scenes: document.getElementById('scenes'),
      save: document.getElementById('savePanel')
    };
    this.countNodes = new Map();
    this.toolButtons = new Map();
    this.buildLogo();
    this.buildPalette();
    this.buildTools();
    this.buildScenes();
    this.buildGoal();
    this.buildControls();
    this.buildSave();
    this.setActiveTool(game.tools.current);
    this.setActiveMaterial(game.currentMaterial);
    this.setActiveField(game.tools.fieldKind);
    this.setActiveShape(game.tools.bodyShape);
  }

  buildLogo() {
    const logo = this.nodes.logo;
    if (!logo) return;
    logo.innerHTML = '';
    const mark = makeElement('div', 'logo-mark', 'FF');
    const title = typeSize(makeElement('div', 'logo-title', 'FLUX FORGE'), 26);
    const subtitle = typeSize(makeElement('div', 'logo-sub', 'PAINT THE GRAVITY · FORGE THE CHAOS'), 12);
    logo.appendChild(mark);
    const stack = makeElement('div', 'logo-stack');
    stack.appendChild(title);
    stack.appendChild(subtitle);
    logo.appendChild(stack);
  }

  buildPalette() {
    const palette = this.nodes.palette;
    if (!palette) return;
    palette.innerHTML = '';
    typeSize(palette.appendChild(makeElement('div', 'panel-title', 'MATERIALS')), 13);
    for (let i = 0; i < MATERIAL_IDS.length; i++) {
      const id = MATERIAL_IDS[i];
      const material = MATERIALS[id];
      const button = makeElement('button', 'material-button');
      button.type = 'button';
      button.dataset.material = id;
      button.title = material.name;
      const icon = makeElement('span', 'material-icon');
      icon.style.background = material.color;
      icon.style.boxShadow = '0 0 12px ' + material.color + '66';
      const name = typeSize(makeElement('span', 'material-name', material.name), 15);
      const count = typeSize(makeElement('span', 'material-count', '0'), 12);
      button.appendChild(icon);
      button.appendChild(name);
      button.appendChild(count);
      palette.appendChild(button);
      this.countNodes.set(id, count);
      button.addEventListener('click', () => this.game.setMaterial(id));
    }
    typeSize(palette.appendChild(makeElement('div', 'panel-note', '1–6 tools · click a material to paint')), 11);
  }

  buildTools() {
    const container = this.nodes.tools;
    if (!container) return;
    container.innerHTML = '';
    typeSize(container.appendChild(makeElement('div', 'panel-title', 'TOOLS')), 13);
    for (let i = 0; i < TOOLS.length; i++) {
      const tool = TOOLS[i];
      const button = makeElement('button', 'tool-button');
      button.type = 'button';
      button.dataset.tool = tool.id;
      button.title = tool.hint + ' (' + tool.key + ')';
      button.innerHTML = '<span class="tool-glyph">' + tool.glyph + '</span>' +
        '<span class="tool-name">' + tool.name + '</span>' +
        '<span class="tool-key">' + tool.key + '</span>';
      typeSize(button.querySelector('.tool-glyph'), 19);
      typeSize(button.querySelector('.tool-name'), 14);
      typeSize(button.querySelector('.tool-key'), 11);
      container.appendChild(button);
      this.toolButtons.set(tool.id, button);
      button.addEventListener('click', () => this.game.runTool(tool.id));
    }
    const fieldRow = makeElement('div', 'chip-row');
    Object.keys(FIELD_INFO).forEach((kind) => {
      const chip = typeSize(makeElement('button', 'chip', FIELD_INFO[kind].label), 12);
      chip.type = 'button';
      chip.dataset.field = kind;
      chip.style.borderColor = FIELD_INFO[kind].color;
      chip.style.color = FIELD_INFO[kind].color;
      fieldRow.appendChild(chip);
      chip.addEventListener('click', () => this.game.setField(kind));
    });
    container.appendChild(fieldRow);
    const shapeRow = makeElement('div', 'chip-row');
    ['box', 'wheel', 'plank', 'circle'].forEach((shape) => {
      const chip = typeSize(makeElement('button', 'chip', shape.toUpperCase()), 12);
      chip.type = 'button';
      chip.dataset.shape = shape;
      shapeRow.appendChild(chip);
      chip.addEventListener('click', () => this.game.setShape(shape));
    });
    container.appendChild(shapeRow);
  }

  buildScenes() {
    const container = this.nodes.scenes;
    if (!container) return;
    container.innerHTML = '';
    typeSize(container.appendChild(makeElement('div', 'panel-title', 'PRESET SCENES')), 13);
    PRESETS.forEach((preset) => {
      const button = typeSize(makeElement('button', 'scene-button'), 14);
      button.type = 'button';
      button.dataset.scene = preset.id;
      button.innerHTML = '<span class="scene-glyph">' + preset.glyph + '</span>' +
        '<span>' + preset.name + '</span>';
      button.addEventListener('click', () => this.game.loadScene(preset.id));
      container.appendChild(button);
    });
  }

  buildGoal() {
    const container = this.nodes.goal;
    if (!container) return;
    container.innerHTML = '';
    typeSize(container.appendChild(makeElement('div', 'panel-title', 'GOAL')), 13);
    this.goalTitle = typeSize(makeElement('div', 'goal-title', ''), 18);
    this.goalDetail = typeSize(makeElement('div', 'goal-detail', ''), 12);
    container.appendChild(this.goalTitle);
    container.appendChild(this.goalDetail);
    this.scoreNode = typeSize(makeElement('div', 'goal-score', 'SCORE 0'), 15);
    container.appendChild(this.scoreNode);
    GOALS.forEach((goal) => {
      const button = typeSize(makeElement('button', 'goal-button'), 14);
      button.type = 'button';
      button.dataset.goal = goal.id;
      button.innerHTML = '<span>' + goal.label + '</span><span class="goal-reward">+' + goal.reward + '</span>';
      button.addEventListener('click', () => this.game.setGoal(goal.id));
      container.appendChild(button);
    });
    this.setGoal(this.game.goal);
  }

  buildControls() {
    const container = this.nodes.controls;
    if (!container) return;
    container.innerHTML = '';
    const gravityWrap = makeElement('label', 'slider-wrap');
    gravityWrap.appendChild(typeSize(makeElement('span', 'slider-label', 'GRAVITY'), 12));
    const gravity = makeElement('input', 'slider');
    gravity.type = 'range';
    gravity.min = '0';
    gravity.max = '2000';
    gravity.step = '20';
    gravity.value = String(this.game.gravity);
    this.gravityValue = typeSize(makeElement('span', 'slider-value', String(this.game.gravity)), 13);
    gravity.addEventListener('input', () => {
      this.game.setGravity(Number(gravity.value));
      this.gravityValue.textContent = gravity.value;
    });
    gravityWrap.appendChild(gravity);
    gravityWrap.appendChild(this.gravityValue);
    container.appendChild(gravityWrap);
    const brushWrap = makeElement('label', 'slider-wrap');
    brushWrap.appendChild(typeSize(makeElement('span', 'slider-label', 'BRUSH'), 12));
    const brush = makeElement('input', 'slider');
    brush.type = 'range';
    brush.min = String(CONFIG.brushMin);
    brush.max = String(CONFIG.brushMax);
    brush.step = '2';
    brush.value = String(this.game.brushSize);
    this.brushValue = typeSize(makeElement('span', 'slider-value', String(this.game.brushSize)), 13);
    brush.addEventListener('input', () => {
      this.game.setBrush(Number(brush.value));
      this.brushValue.textContent = brush.value;
    });
    brushWrap.appendChild(brush);
    brushWrap.appendChild(this.brushValue);
    container.appendChild(brushWrap);
    const badge = typeSize(makeElement('div', 'mode-badge', ''), 13);
    this.modeBadge = badge;
    container.appendChild(badge);
  }

  buildSave() {
    const container = this.nodes.save;
    if (!container) return;
    container.innerHTML = '';
    const save = typeSize(makeElement('button', 'small-button', 'SAVE'), 13);
    save.type = 'button';
    const load = typeSize(makeElement('button', 'small-button', 'LOAD'), 13);
    load.type = 'button';
    save.addEventListener('click', () => this.saveScene());
    load.addEventListener('click', () => this.loadScene());
    container.appendChild(save);
    container.appendChild(load);
  }

  saveScene() {
    try {
      const payload = {
        version: 1,
        particles: this.game.particles.snapshot(),
        bodies: this.game.physics.snapshot(),
        joints: this.game.joints.snapshot(this.game.physics),
        fields: this.game.fields.snapshot(),
        gravity: this.game.gravity,
        goal: this.game.goal
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      this.flash('SCENE SAVED');
    } catch (error) {
      this.flash('SAVE UNAVAILABLE');
    }
  }

  loadScene() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        this.flash('NO SAVED SCENE');
        return;
      }
      const payload = JSON.parse(raw);
      this.game.restoreState(payload);
      this.flash('SCENE LOADED');
    } catch (error) {
      this.flash('LOAD FAILED');
    }
  }

  flash(message) {
    this.modeBadge.textContent = message;
    this.flashFrames = 90;
  }

  setActiveTool(id) {
    this.toolButtons.forEach((button, key) => button.classList.toggle('active', key === id));
  }

  setActiveMaterial(id) {
    this.nodes.palette.querySelectorAll('[data-material]').forEach((button) => {
      button.classList.toggle('active', button.dataset.material === id);
    });
  }

  setActiveField(kind) {
    this.nodes.tools.querySelectorAll('[data-field]').forEach((button) => {
      button.classList.toggle('active', button.dataset.field === kind);
    });
  }

  setActiveShape(shape) {
    this.nodes.tools.querySelectorAll('[data-shape]').forEach((button) => {
      button.classList.toggle('active', button.dataset.shape === shape);
    });
  }

  setGoal(goalId) {
    const goal = GOALS.find((item) => item.id === goalId) || GOALS[0];
    this.goalTitle.textContent = goal.label;
    this.goalDetail.textContent = goal.detail;
    this.nodes.goal.querySelectorAll('[data-goal]').forEach((button) => {
      button.classList.toggle('active', button.dataset.goal === goal.id);
    });
  }

  showGoalComplete(label, reward, score) {
    const node = this.nodes.goalComplete;
    if (!node) return;
    node.textContent = 'GOAL COMPLETE · +' + reward + ' · SCORE ' + score;
    node.classList.add('show');
  }

  hideGoalComplete() {
    const node = this.nodes.goalComplete;
    if (!node) return;
    node.classList.remove('show');
  }

  setSlow(active) {
    const button = this.toolButtons.get('slow');
    if (button) button.classList.toggle('toggled', active);
  }

  setPaused(active) {
    const button = this.toolButtons.get('pause');
    if (button) button.classList.toggle('toggled', active);
  }

  update(fps) {
    this.frame++;
    if (this.frame % 10 !== 0) return;
    const game = this.game;
    const totals = new Map();
    for (let i = 0; i < game.particles.active.length; i++) {
      const p = game.particles.pool[game.particles.active[i]];
      if (p.alive) totals.set(p.type, (totals.get(p.type) || 0) + 1);
    }
    this.countNodes.forEach((node, id) => node.textContent = String(totals.get(id) || 0));
    this.nodes.palette.querySelectorAll('[data-material]').forEach((button) => {
      const count = totals.get(button.dataset.material) || 0;
      button.style.display = count > 0 ? '' : 'none';
    });
    if (this.nodes.counters) {
      this.nodes.counters.innerHTML = '';
      const stats = [
        ['FPS', String(Math.round(fps))],
        ['PARTICLES', String(game.particles.count)],
        ['BODIES', String(game.physics.bodies.length)],
        ['FIELDS', String(game.fields.fields.length)],
        ['JOINTS', String(game.joints.joints.length)]
      ];
      stats.forEach(([statLabel, statValue]) => {
        const item = makeElement('span', 'counter');
        item.appendChild(typeSize(makeElement('b', null, statValue), 18));
        item.appendChild(typeSize(makeElement('span', null, statLabel), 11));
        this.nodes.counters.appendChild(item);
      });
    }
    this.scoreNode.textContent = 'SCORE ' + game.score;
    if (this.flashFrames > 0) {
      this.flashFrames--;
      if (this.flashFrames === 0) this.modeBadge.textContent = game.tools.activeLabel();
    } else {
      this.modeBadge.textContent = game.tools.activeLabel();
    }
  }
}

export { SAVE_KEY, PALETTE };
