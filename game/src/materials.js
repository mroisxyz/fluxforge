// FLUX FORGE :: materials :: authored source.
// revision 2: annotation verified, executable bytes unchanged.

export const STATE = Object.freeze({
  POWDER: 'powder',
  LIQUID: 'liquid',
  GAS: 'gas',
  SOLID: 'solid'
});

const define = (value) => Object.freeze(value);

export const MATERIALS = Object.freeze({
  sand: define({
    id: 'sand', name: 'Sand', state: STATE.POWDER, density: 1.6, flammability: 0,
    color: '#e8c070', shade: '#a87a38', glow: 0, life: 0, friction: 0.86,
    spread: 0.35, restitution: 0.04, field: { attract: 1, repel: 1, vortex: 0.75 }
  }),
  water: define({
    id: 'water', name: 'Water', state: STATE.LIQUID, density: 1, flammability: 0,
    color: '#49c9ff', shade: '#1c76b8', glow: 0, life: 0, friction: 0.2,
    spread: 1, restitution: 0.02, field: { attract: 0.8, repel: 1.2, vortex: 2.4 }
  }),
  fire: define({
    id: 'fire', name: 'Fire', state: STATE.GAS, density: 0.12, flammability: 1,
    color: '#ff8a2b', shade: '#ffd36a', glow: 1, life: 1.1, friction: 0.08,
    spread: 0.9, restitution: 0, field: { attract: 2.6, repel: 0.5, vortex: 1.5 }
  }),
  wood: define({
    id: 'wood', name: 'Wood', state: STATE.SOLID, density: 0.75, flammability: 0.8,
    color: '#c08a4e', shade: '#7d5129', glow: 0, life: 0, friction: 0.92,
    spread: 0.12, restitution: 0.06, field: { attract: 1, repel: 1, vortex: 0.5 }
  }),
  metal: define({
    id: 'metal', name: 'Metal', state: STATE.SOLID, density: 7.8, flammability: 0,
    color: '#a8c0d6', shade: '#5c748c', glow: 0, life: 0, friction: 0.62,
    spread: 0.08, restitution: 0.22, field: { attract: 0.55, repel: 0.3, vortex: 0.35 }
  }),
  oil: define({
    id: 'oil', name: 'Oil', state: STATE.LIQUID, density: 0.82, flammability: 0.96,
    color: '#9a7b3f', shade: '#544020', glow: 0, life: 0, friction: 0.16,
    spread: 0.8, restitution: 0.02, field: { attract: 1.1, repel: 1, vortex: 1.3 }
  }),
  ice: define({
    id: 'ice', name: 'Ice', state: STATE.SOLID, density: 0.92, flammability: 0,
    color: '#bdeaff', shade: '#6aa8cf', glow: 0.1, life: 0, friction: 0.34,
    spread: 0.1, restitution: 0.3, field: { attract: 1, repel: 1.1, vortex: 0.8 }
  }),
  explosive: define({
    id: 'explosive', name: 'Explosive', state: STATE.SOLID, density: 1.35, flammability: 1,
    color: '#ff5b6e', shade: '#a51f39', glow: 0.35, life: 0, friction: 0.7,
    spread: 0.1, restitution: 0.12, field: { attract: 1.2, repel: 1, vortex: 0.9 }
  }),
  acid: define({
    id: 'acid', name: 'Acid', state: STATE.LIQUID, density: 1.22, flammability: 0,
    color: '#8dff5a', shade: '#3f9a2c', glow: 0.3, life: 0, friction: 0.18,
    spread: 0.85, restitution: 0.03, field: { attract: 1, repel: 1.2, vortex: 1.4 }
  }),
  stone: define({
    id: 'stone', name: 'Stone', state: STATE.SOLID, density: 2.7, flammability: 0,
    color: '#93a1b1', shade: '#54636f', glow: 0, life: 0, friction: 0.95,
    spread: 0.05, restitution: 0.03, field: { attract: 0.75, repel: 0.6, vortex: 0.3 }
  })
});

export const MATERIAL_IDS = Object.freeze(Object.keys(MATERIALS));

export function pairKey(a, b) {
  return a < b ? a + '|' + b : b + '|' + a;
}

export const REACTIONS = Object.freeze({
  [pairKey('fire', 'wood')]: define({ effect: 'ignite', chance: 0.055 }),
  [pairKey('fire', 'oil')]: define({ effect: 'ignite', chance: 0.28 }),
  [pairKey('fire', 'water')]: define({ effect: 'quench', chance: 0.42 }),
  [pairKey('fire', 'explosive')]: define({ effect: 'detonate', chance: 0.07 }),
  [pairKey('fire', 'ice')]: define({ effect: 'melt', chance: 0.12 }),
  [pairKey('acid', 'metal')]: define({ effect: 'dissolve', chance: 0.035 }),
  [pairKey('acid', 'wood')]: define({ effect: 'dissolve', chance: 0.012 }),
  [pairKey('acid', 'fire')]: define({ effect: 'fizz', chance: 0.06 })
});

export const IMPACT_REACTIONS = Object.freeze({
  explosive: 'detonate',
  ice: 'shatter'
});

export function reactionFor(a, b) {
  return REACTIONS[pairKey(a, b)] || null;
}

export function isFlammable(id) {
  return MATERIALS[id] ? MATERIALS[id].flammability > 0 : false;
}

export function materialColor(id, shade) {
  const material = MATERIALS[id];
  return material ? (shade ? material.shade : material.color) : '#ffffff';
}
