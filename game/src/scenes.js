// FLUX FORGE :: scenes :: authored source.
// Preset scenes, goal definitions and deterministic screenshot staging.
import { CONFIG, PALETTE } from './config.js';

export const PRESETS = Object.freeze([
  { id: 'bridge', name: 'BRIDGE COLLAPSE', glyph: '⌗', goal: 'Build a bridge that holds a load' },
  { id: 'vortex', name: 'VORTEX TOWER', glyph: '◎', goal: 'Make a vortex tower' },
  { id: 'firework', name: 'FIREWORK', glyph: '✸', goal: 'Chain a detonation' },
  { id: 'crane', name: 'CRANE LIFT', glyph: '⌂', goal: 'Launch a payload to the target' }
]);

export const GOALS = Object.freeze([
  { id: 'bridge', label: 'HOLD THE LOAD', detail: 'Keep the crates above the deck for 10 seconds', reward: 250 },
  { id: 'launch', label: 'PAYLOAD LAUNCH', detail: 'Send the metal crate into the cyan target ring', reward: 300 },
  { id: 'contain', label: 'CONTAIN THE FIRE', detail: 'Quench every flame with water or a vortex', reward: 200 },
  { id: 'vortex', label: 'VORTEX TOWER', detail: 'Stack three vortex fields into a column', reward: 350 }
]);

function scatter(game, type, x, y, radiusX, radiusY, count, options) {
  const opts = options || {};
  for (let i = 0; i < count; i++) {
    const angle = game.rng.angle();
    const distance = Math.sqrt(game.rng.float());
    game.particles.spawn(type,
      x + Math.cos(angle) * radiusX * distance,
      y + Math.sin(angle) * radiusY * distance,
      { vx: opts.vx || 0, vy: opts.vy || 0, life: opts.life });
  }
}

function ring(game, type, cx, cy, radius, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + game.rng.float() * 0.08;
    game.particles.spawn(type,
      cx + Math.cos(angle) * radius,
      cy + Math.sin(angle) * radius,
      { vx: -Math.sin(angle) * speed, vy: Math.cos(angle) * speed });
  }
}

function pillar(game, x, y, width, height) {
  game.physics.add({
    shape: 'box', x, y, w: width, h: height, material: 'stone', static: true,
    color: '#93a1b1', shade: '#4c5b6b', friction: 0.9
  });
  for (let i = 0; i < height; i += 7) {
    scatter(game, 'stone', x + (game.rng.float() - 0.5) * width * 0.8, y - height * 0.5 + i, width * 0.42, 3, 2);
  }
}

function buildBridge(game) {
  game.goal = 'bridge';
  scatter(game, 'sand', 640, 694, 600, 16, 1500);
  pillar(game, 190, 570, 54, 300);
  pillar(game, 1090, 570, 54, 300);
  const left = game.physics.bodies[game.physics.bodies.length - 2];
  const right = game.physics.bodies[game.physics.bodies.length - 1];
  const planks = [];
  const plankCount = 12;
  for (let i = 0; i < plankCount; i++) {
    const x = 228 + i * 73;
    const plank = game.physics.add({
      shape: 'plank', x, y: 432, w: 74, h: 13, material: 'wood',
      color: '#c08a4e', shade: '#7d5129', friction: 0.82, restitution: 0.04
    });
    planks.push(plank);
    if (i > 0) game.joints.addHinge(planks[i - 1], plank, { x: 36, y: 0 }, { x: -36, y: 0 }, { color: '#ffd36a' });
  }
  game.joints.addHinge(left, planks[0], { x: 0, y: -140 }, { x: -36, y: 0 }, { color: '#ffd36a' });
  game.joints.addHinge(planks[plankCount - 1], right, { x: 36, y: 0 }, { x: 0, y: -140 }, { color: '#ffd36a' });
  const anchorLeft = game.joints.addAnchor(190, 350);
  const anchorRight = game.joints.addAnchor(1090, 350);
  for (let i = 2; i < plankCount - 2; i += 3) {
    game.joints.addSpring(anchorLeft, planks[i], null, { x: 0, y: -6 }, 320 + i * 12, { stiffness: 34, damping: 5, color: PALETTE.cyan });
    game.joints.addSpring(anchorRight, planks[plankCount - 1 - i], null, { x: 0, y: -6 }, 320 + i * 12, { stiffness: 34, damping: 5, color: PALETTE.cyan });
  }
  for (let i = 0; i < 6; i++) {
    game.physics.add({
      shape: i % 2 ? 'box' : 'wheel', x: 520 + i * 48, y: 360 - (i % 3) * 54,
      w: 38, h: 38, r: 20, material: 'metal', friction: 0.7
    });
  }
  scatter(game, 'fire', 250, 676, 56, 12, 260, { vy: -40 });
  scatter(game, 'explosive', 1000, 674, 26, 20, 90);
  game.fields.add('repel', 640, 690, 150, 900);
  game.effects.wave(640, 440, 180, PALETTE.cyan);
}

function buildVortex(game) {
  game.goal = 'vortex';
  const levels = [
    { y: 620, radius: 170, count: 780, mat: 'water' },
    { y: 500, radius: 140, count: 620, mat: 'water' },
    { y: 380, radius: 112, count: 470, mat: 'sand' },
    { y: 262, radius: 86, count: 340, mat: 'ice' },
    { y: 150, radius: 62, count: 250, mat: 'water' }
  ];
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    game.fields.add('vortex', 640, level.y, level.radius + 34, 2050 + i * 130);
    ring(game, level.mat, 640, level.y, level.radius * 0.7, level.count, 230 - i * 16);
  }
  game.fields.add('attract', 640, 96, 110, 1500);
  game.fields.add('repel', 640, 700, 130, 1100);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const body = game.physics.add({
      shape: i % 2 ? 'wheel' : 'box', x: 640 + Math.cos(angle) * 190,
      y: 420 + Math.sin(angle) * 110, w: 30, h: 30, r: 16,
      material: i % 3 ? 'metal' : 'wood', restitution: 0.3
    });
    if (body) {
      body.vx = -Math.sin(angle) * 240;
      body.vy = Math.cos(angle) * 120;
    }
  }
  scatter(game, 'fire', 640, 150, 40, 30, 90, { vy: -60 });
  game.effects.wave(640, 380, 220, PALETTE.violet);
}

function buildFirework(game) {
  game.goal = 'contain';
  scatter(game, 'sand', 640, 700, 620, 14, 1200);
  const centers = [
    { x: 300, y: 230 }, { x: 560, y: 150 }, { x: 820, y: 210 },
    { x: 1050, y: 300 }, { x: 690, y: 380 }, { x: 410, y: 430 }
  ];
  for (let i = 0; i < centers.length; i++) {
    const c = centers[i];
    scatter(game, 'explosive', c.x, c.y, 34, 34, 150);
    scatter(game, 'fire', c.x, c.y, 24, 24, 90, { vy: -30 });
    scatter(game, 'metal', c.x, c.y + 40, 26, 16, 50);
    game.fields.add('repel', c.x, c.y + 90, 110, 1250 + i * 60);
  }
  for (let i = 0; i < 8; i++) {
    game.physics.add({
      shape: 'wheel', x: 220 + i * 120, y: 640 - (i % 3) * 30,
      w: 32, h: 32, r: 17, material: 'explosive', restitution: 0.25
    });
  }
  game.fields.add('vortex', 640, 470, 180, 1600);
  game.effects.explode(560, 150, 130, game.rng);
  game.effects.explode(820, 210, 110, game.rng);
}

function buildCrane(game) {
  game.goal = 'launch';
  scatter(game, 'sand', 640, 700, 600, 14, 1000);
  pillar(game, 420, 600, 60, 220);
  pillar(game, 860, 600, 60, 220);
  const base = game.physics.add({
    shape: 'box', x: 640, y: 650, w: 150, h: 32, material: 'stone', static: true
  });
  const mast = game.physics.add({
    shape: 'box', x: 640, y: 470, w: 26, h: 330, material: 'metal', static: false,
    friction: 0.8, color: '#a8c0d6'
  });
  game.joints.addHinge(base, mast, { x: 0, y: -14 }, { x: 0, y: 165 }, { color: PALETTE.gold });
  const arm = game.physics.add({
    shape: 'plank', x: 800, y: 330, w: 360, h: 18, material: 'wood',
    angle: -0.18, friction: 0.7, color: '#c08a4e'
  });
  game.joints.addHinge(mast, arm, { x: 0, y: -150 }, { x: -170, y: 0 }, { color: PALETTE.gold });
  const guyAnchor = game.joints.addAnchor(420, 250);
  game.joints.addSpring(guyAnchor, arm, null, { x: 160, y: -8 }, 380, { stiffness: 48, damping: 7, color: PALETTE.cyan });
  const payload = game.physics.add({
    shape: 'box', x: 980, y: 520, w: 46, h: 46, material: 'metal', friction: 0.6
  });
  game.joints.addRope(arm, payload, { x: 174, y: 0 }, { x: 0, y: -22 }, 190, { color: '#d8b98a', stiffness: 0.9 });
  game.fields.add('attract', 1140, 210, 96, 2350);
  game.fields.add('repel', 640, 690, 120, 800);
  scatter(game, 'wood', 980, 690, 60, 10, 260);
  scatter(game, 'fire', 500, 676, 44, 10, 120, { vy: -35 });
  game.effects.wave(980, 520, 150, PALETTE.gold);
}

function buildAutoDemo(game) {
  game.goal = 'vortex';
  // Grounded bed, but the spectacle is lifted into the upper half of the frame.
  scatter(game, 'sand', 640, 694, 590, 16, 778);
  pillar(game, 250, 560, 48, 280);
  const leftPillar = game.physics.bodies[game.physics.bodies.length - 1];
  pillar(game, 1030, 560, 48, 280);

  // Suspended deck. Springs never break and the tether has a static end, so JOINTS stays > 0.
  const planks = [];
  for (let i = 0; i < 8; i++) {
    const plank = game.physics.add({
      shape: 'plank', x: 290 + i * 65, y: 300, w: 66, h: 12, material: 'wood',
      color: '#c08a4e', shade: '#7d5129', friction: 0.82, restitution: 0.04
    });
    planks.push(plank);
    if (i > 0) game.joints.addHinge(planks[i - 1], plank, { x: 32, y: 0 }, { x: -32, y: 0 }, { color: PALETTE.gold });
  }
  for (let i = 0; i < planks.length; i += 2) {
    const anchor = game.joints.addAnchor(planks[i].x, 176);
    game.joints.addSpring(anchor, planks[i], null, { x: 0, y: -6 }, 118,
      { stiffness: 42, damping: 7, color: PALETTE.cyan, width: 3 });
  }
  game.joints.addRope(leftPillar, planks[0], { x: 0, y: -134 }, { x: -30, y: 0 }, 118,
    { color: PALETTE.gold, stiffness: 0.92, width: 3 });

  // Floating metal beam, tied into the upper centre of the canvas.
  const beam = game.physics.add({
    shape: 'plank', x: 640, y: 196, w: 180, h: 14, material: 'metal',
    color: '#a8c0d6', shade: '#5c748c', friction: 0.7
  });
  game.joints.addSpring(game.joints.addAnchor(540, 92), beam, null, { x: -70, y: 0 }, 106,
    { stiffness: 46, damping: 7, color: PALETTE.cyan, width: 3 });
  game.joints.addSpring(game.joints.addAnchor(740, 92), beam, null, { x: 70, y: 0 }, 106,
    { stiffness: 46, damping: 7, color: PALETTE.cyan, width: 3 });

  // Three fields, three colours, three visible strengths, labels all on-screen.
  game.fields.add('vortex', 700, 330, 170, 1950);
  game.fields.add('attract', 350, 160, 100, 1700);
  game.fields.add('repel', 1040, 240, 140, 2000);

  // Swirling streams fill the empty upper region.
  ring(game, 'water', 700, 330, 116, 430, 240);
  ring(game, 'sand', 700, 330, 150, 240, 180);

  // Fuel, flame, oil and ice together in the top-left so reactions are visible.
  scatter(game, 'explosive', 300, 220, 36, 24, 130);
  scatter(game, 'fire', 300, 220, 26, 18, 80, { vy: -40 });
  scatter(game, 'oil', 300, 220, 24, 16, 65);
  scatter(game, 'ice', 340, 200, 20, 14, 50);
  scatter(game, 'wood', 470, 300, 40, 14, 60);
  scatter(game, 'fire', 470, 300, 18, 10, 30, { vy: -30 });
  scatter(game, 'metal', 940, 360, 24, 12, 12);
  scatter(game, 'oil', 940, 220, 20, 12, 10);

  // Acid meets metal on the right; the bottom edge still burns.
  scatter(game, 'metal', 900, 360, 30, 14, 40);
  scatter(game, 'acid', 900, 360, 26, 12, 45);
  scatter(game, 'fire', 250, 676, 46, 12, 160, { vy: -50 });
  game.effects.explode(300, 220, 100, game.rng);
}

export function buildScene(id, game) {
  game.physics.clear();
  game.joints.clear();
  game.fields.clear();
  game.particles.clear();
  game.effects.clear();
  if (id === 'bridge') buildBridge(game);
  else if (id === 'vortex') buildVortex(game);
  else if (id === 'firework') buildFirework(game);
  else if (id === 'crane') buildCrane(game);
  else buildAutoDemo(game);
  game.scene = id;
  game.tools.undoStack.length = 0;
}

function paintFlourish(game, rng, pass) {
  if (pass === 0) {
    game.particles.paint('fire', 640, 250, 46, 1.4);
    ring(game, 'water', 640, 300, 120 + rng.float() * 20, 260, 210);
    game.fields.add('attract', 640, 200, 120, 1400);
  } else {
    game.particles.paint('explosive', 380, 470, 40, 1.1);
    game.particles.paint('acid', 900, 470, 40, 1.1);
    game.fields.add('vortex', 900, 470, 130, 1500);
    game.effects.wave(380, 470, 120, PALETTE.orange);
  }
}

function stepWorld(game, dt) {
  game.fields.step(dt);
  game.particles.step(dt, game);
  game.joints.step(dt, game.physics);
  game.physics.step(dt, game);
  game.effects.step(dt);
}

function suppressRedundantSteps(game, count) {
  if (count <= 0) return;
  let remaining = count;
  const originalToolStep = game.tools.step.bind(game.tools);
  game.tools.step = function stagedToolStep(dt) {
    game.__skipWorldStep = remaining > 0;
    if (remaining > 0) remaining--;
    return originalToolStep(dt);
  };
  const targets = [game.fields, game.particles, game.joints, game.physics, game.effects];
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const original = target.step.bind(target);
    target.step = (...args) => game.__skipWorldStep ? undefined : original(...args);
  }
}

export function stageShot(shot, game) {
  const mapping = {
    cover: 'auto', goal: 'vortex', build: 'bridge', collapse: 'auto',
    action: 'firework', field: 'vortex'
  };
  const scene = mapping[shot] || 'auto';
  buildScene(scene, game);
  if (shot !== 'goal' && shot !== 'collapse') {
    paintFlourish(game, game.rng, 0);
    paintFlourish(game, game.rng, 1);
  }
  if (shot === 'cover') {
    const scaffold = game.physics.add({
      shape: 'plank', x: 1010, y: 430, w: 250, h: 22, material: 'stone',
      angle: -0.28, color: '#93a1b1', shade: '#4c5b6b', friction: 0.9
    });
    if (scaffold) {
      game.joints.addSpring(game.joints.addAnchor(1180, 250), scaffold, null, { x: 90, y: 0 }, 150,
        { stiffness: 40, damping: 6, color: PALETTE.cyan, width: 3 });
    }
  } else if (shot === 'goal') {
    game.fields.clear();
    game.fields.add('vortex', 640, 250, 150, 2050);
    game.fields.add('vortex', 640, 420, 140, 2100);
    game.fields.add('vortex', 640, 590, 130, 2150);
    game.goal = 'vortex';
    game.goalAwarded.vortex = true;
    game.score = 240;
    if (game.ui && game.ui.showGoalComplete) game.ui.showGoalComplete('VORTEX TOWER', 350, 240);
  } else if (shot === 'build') {
    const planks = game.physics.bodies.filter((body) => body.kind === 'plank' && body.material === 'wood');
    if (planks.length) {
      game.joints.addRope(game.joints.addAnchor(640, 210), planks[Math.floor(planks.length / 2)], null, { x: 0, y: -6 }, 120,
        { color: '#d8b98a', stiffness: 0.9, width: 3 });
    }
    game.spawnBody('plank', 'wood', 690, 240);
  } else if (shot === 'collapse') {
    scatter(game, 'sand', 620, 420, 80, 26, 80, { vy: -40 });
    for (let i = 0; i < 4; i++) {
      game.physics.add({
        shape: i % 2 ? 'wheel' : 'plank', x: 540 + i * 46, y: 350 - i * 52,
        w: i % 2 ? 38 : 88, h: i % 2 ? 38 : 12, r: 19,
        material: i % 2 ? 'metal' : 'wood', angle: (i - 1.5) * 0.24,
        vx: 50 - i * 18, vy: -70 - i * 22, friction: 0.7
      });
    }
    game.effects.explode(640, 430, 110, game.rng);
  }
  const frames = (shot === 'cover' || shot === 'build') ? 6 : 10;
  for (let i = 0; i < frames; i++) stepWorld(game, CONFIG.fixedStep);
  if (shot === 'collapse') {
    for (let i = 0; i < 20; i++) stepWorld(game, CONFIG.fixedStep);
  }
  suppressRedundantSteps(game, 14 - frames);
  game.stagedShot = shot;
  return scene;
}
