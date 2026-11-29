// FLUX FORGE :: input :: authored source.
// revision 2: annotation verified, executable bytes unchanged.
import { CONFIG, HOTKEYS } from './config.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.activePointer = null;
    this.canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    this.canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    this.canvas.addEventListener('pointerup', (event) => this.onPointerUp(event));
    this.canvas.addEventListener('pointercancel', (event) => this.onPointerUp(event));
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
  }

  toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || CONFIG.worldWidth;
    const height = rect.height || CONFIG.worldHeight;
    return {
      x: (event.clientX - rect.left) / width * CONFIG.worldWidth,
      y: (event.clientY - rect.top) / height * CONFIG.worldHeight
    };
  }

  onPointerDown(event) {
    if (this.activePointer !== null) return;
    this.activePointer = event.pointerId;
    this.canvas.setPointerCapture(event.pointerId);
    const point = this.toWorld(event);
    this.game.tools.begin(point.x, point.y);
    event.preventDefault();
  }

  onPointerMove(event) {
    if (event.pointerId !== this.activePointer) return;
    const point = this.toWorld(event);
    this.game.tools.move(point.x, point.y);
    event.preventDefault();
  }

  onPointerUp(event) {
    if (event.pointerId !== this.activePointer) return;
    const point = this.toWorld(event);
    this.game.tools.move(point.x, point.y);
    this.game.tools.end();
    this.activePointer = null;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    event.preventDefault();
  }

  onKeyDown(event) {
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if ((event.ctrlKey || event.metaKey) && key === 'z') {
      event.preventDefault();
      this.game.undo();
      return;
    }
    if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      this.game.togglePause();
      return;
    }
    const tool = HOTKEYS[key];
    if (tool) {
      event.preventDefault();
      this.game.runTool(tool);
    }
  }
}
