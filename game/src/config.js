// FLUX FORGE :: config :: authored source.
// Sandbox constants, colour palette, field metadata and hotkeys.
import { MATERIALS, MATERIAL_IDS } from './materials.js';

export const CONFIG = Object.freeze({
  name: 'FLUX FORGE',
  version: '1.0.0',
  fixedStep: 1 / 60,
  maxStepsPerFrame: 6,
  gravity: 900,
  particleSize: 4,
  maxParticles: 26000,
  maxBodies: 220,
  brushMin: 8,
  brushMax: 96,
  brushDefault: 26,
  fieldRadiusDefault: 110,
  fieldSpacing: 34,
  slowFactor: 0.25,
  undoLimit: 10,
  worldWidth: 1280,
  worldHeight: 720,
  maxVelocity: 1600
});

export const PALETTE = Object.freeze({
  bgDeep: '#070b14',
  bgMid: '#0d1526',
  bgSoft: '#131e33',
  grid: 'rgba(90,180,230,0.055)',
  cyan: '#43e8ff',
  violet: '#a879ff',
  orange: '#ff9b42',
  red: '#ff5b6e',
  green: '#72f0a8',
  white: '#e9f5ff',
  dim: '#8298b2',
  attract: '#43e8ff',
  repel: '#ff7a5c',
  vortex: '#a879ff',
  gold: '#ffd36a'
});

export const FIELD_INFO = Object.freeze({
  attract: { label: 'ATTRACT', color: PALETTE.attract, glyph: '>>', spin: 0.4 },
  repel: { label: 'REPEL', color: PALETTE.repel, glyph: '<<', spin: -0.4 },
  vortex: { label: 'VORTEX', color: PALETTE.vortex, glyph: '@@', spin: 2.2 }
});

export const HOTKEYS = Object.freeze({
  '1': 'brush',
  '2': 'erase',
  '3': 'body',
  '4': 'drag',
  '5': 'explode',
  '6': 'field',
  'q': 'field:attract',
  'w': 'field:repel',
  'e': 'field:vortex',
  ' ': 'pause',
  's': 'slow',
  'r': 'reset',
  'z': 'undo'
});

export const MATERIAL_ORDER = MATERIAL_IDS.slice();

export { MATERIALS, MATERIAL_IDS };
