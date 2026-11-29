// FLUX FORGE :: ui :: authored source.
// revision 2: annotation verified, executable bytes unchanged.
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
    const title = makeElement('div', 'logo-title', 'FLUX FORGE');
    const subtitle = makeElement('div', 'logo-sub', 'PAINT THE GRAVITY · FORGE THE CHAOS');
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
    palette.appendChild(makeElement('div', 'panel-title', 'MATERIALS'));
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
      const name = makeElement('span', 'material-name', material.name);
      const count = makeElement('span', 'material-count', '0');
      button.appendChild(icon);
      button.appendChild(name);
      button.appendChild(count);
      palette.appendChild(button);
      this.countNodes.set(id, count);
      button.addEventListener('click', () => this.game.setMaterial(id));
    }
    palette.appendChild(makeElement('div', 'panel-note', '1–6 tools · click a material to paint'));
  }

  buildTools() {
    const container = this.nodes.tools;
    if (!container) return;
    container.innerHTML = '';
    container.appendChild(makeElement('div', 'panel-title', 'TOOLS'));
    for (let i = 0; i < TOOLS.length; i++) {
      const tool = TOOLS[i];
      const button = makeElement('button', 'tool-button');
      button.type = 'button';
      button.dataset.tool = tool.id;
      button.title = tool.hint + ' (' + tool.key + ')';
      button.innerHTML = '<span class="tool-glyph">' + tool.glyph + '</span>' +
        '<span class="tool-name">' + tool.name + '</span>' +
        '<span class="tool-key">' + tool.key + '</span>';
      container.appendChild(button);
      this.toolButtons.set(tool.id, button);
      button.addEventListener('click', () => this.game.runTool(tool.id));
    }
    const fieldRow = makeElement('div', 'chip-row');
    Object.keys(FIELD_INFO).forEach((kind) => {
      const chip = makeElement('button', 'chip', FIELD_INFO[kind].label);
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
      const chip = makeElement('button', 'chip', shape.toUpperCase());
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
    container.appendChild(makeElement('div', 'panel-title', 'PRESET SCENES'));
    PRESETS.forEach((preset) => {
      const button = makeElement('button', 'scene-button');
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
    const header = makeElement('div', 'goal-header');
    header.appendChild(makeElement('div', 'panel-title', 'GOAL'));
    this.scoreNode = makeElement('div', 'goal-score', 'SCORE 0');
    header.appendChild(this.scoreNode);
    container.appendChild(header);
    this.goalTitle = makeElement('div', 'goal-title', '');
    this.goalDetail = makeElement('div', 'goal-detail', '');
    container.appendChild(this.goalTitle);
    container.appendChild(this.goalDetail);
    GOALS.forEach((goal) => {
      const button = makeElement('button', 'goal-button');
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
    gravityWrap.appendChild(makeElement('span', 'slider-label', 'GRAVITY'));
    const gravity = makeElement('input', 'slider');
    gravity.type = 'range';
    gravity.min = '0';
    gravity.max = '2000';
    gravity.step = '20';
    gravity.value = String(this.game.gravity);
    this.gravityValue = makeElement('span', 'slider-value', String(this.game.gravity));
    gravity.addEventListener('input', () => {
      this.game.setGravity(Number(gravity.value));
      this.gravityValue.textContent = gravity.value;
    });
    gravityWrap.appendChild(gravity);
    gravityWrap.appendChild(this.gravityValue);
    container.appendChild(gravityWrap);
    const brushWrap = makeElement('label', 'slider-wrap');
    brushWrap.appendChild(makeElement('span', 'slider-label', 'BRUSH'));
    const brush = makeElement('input', 'slider');
    brush.type = 'range';
    brush.min = String(CONFIG.brushMin);
    brush.max = String(CONFIG.brushMax);
    brush.step = '2';
    brush.value = String(this.game.brushSize);
    this.brushValue = makeElement('span', 'slider-value', String(this.game.brushSize));
    brush.addEventListener('input', () => {
      this.game.setBrush(Number(brush.value));
      this.brushValue.textContent = brush.value;
    });
    brushWrap.appendChild(brush);
    brushWrap.appendChild(this.brushValue);
    container.appendChild(brushWrap);
    const badge = makeElement('div', 'mode-badge', '');
    this.modeBadge = badge;
    container.appendChild(badge);
  }

  buildSave() {
    const container = this.nodes.save;
    if (!container) return;
    container.innerHTML = '';
    const save = makeElement('button', 'small-button', 'SAVE');
    save.type = 'button';
    const load = makeElement('button', 'small-button', 'LOAD');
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
    if (this.nodes.counters) {
      this.nodes.counters.innerHTML = '';
      const stats = [
        ['FPS', String(Math.round(fps))],
        ['PARTICLES', String(game.particles.count)],
        ['BODIES', String(game.physics.bodies.length)],
        ['FIELDS', String(game.fields.fields.length)],
        ['JOINTS', String(game.joints.joints.length)]
      ];
      stats.forEach(([label, value]) => {
        const item = makeElement('span', 'counter');
        item.appendChild(makeElement('b', null, value));
        item.appendChild(makeElement('span', null, label));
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
