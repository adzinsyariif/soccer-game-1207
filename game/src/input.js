// Harbour Lights Cup — keyboard and mouse input.
// One clear job: turn raw events into one tidy state the match loop reads.
// Keys: WASD / arrows to move, Shift to sprint, Space (hold to charge) to shoot,
// X to pass, Tab / Q to switch player, P or Esc to pause, M to mute, Enter to start.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.shootHeld = false;
    this.shootPressed = false; // edge-triggered, consumed by the match loop
    this.passPressed = false; // edge-triggered, consumed by the match loop
    this.switchPressed = false;
    this.pointer = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
    this.onKeyAction = null; // (action) => void — menu keys handled by the match loop
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'Space') e.preventDefault();
        return;
      }
      this.keys.add(e.code);
      if (e.code === 'Space') {
        this.shootHeld = true;
        this.shootPressed = true;
        e.preventDefault();
      }
      if (e.code === 'KeyX') this.passPressed = true;
      if (e.code === 'Tab' || e.code === 'KeyQ') {
        this.switchPressed = true;
        e.preventDefault();
      }
      if (this.onKeyAction) {
        if (e.code === 'Enter') this.onKeyAction('confirm');
        if (e.code === 'KeyP' || e.code === 'Escape') this.onKeyAction('pause');
        if (e.code === 'KeyM') this.onKeyAction('mute');
        if (e.code === 'KeyR') this.onKeyAction('restart');
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.shootHeld = false;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.shootHeld = false;
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = this._toGame(e);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      const p = this._toGame(e);
      this.pointer.down = true;
      this.pointer.x = p.x;
      this.pointer.y = p.y;
    });
    this.canvas.addEventListener('pointerup', (e) => {
      const p = this._toGame(e);
      this.pointer.down = false;
      this.pointer.clicked = true;
      this.pointer.clickX = p.x;
      this.pointer.clickY = p.y;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Canvas CSS pixels -> game coordinates (the canvas is scaled to fit). */
  _toGame(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  /** Recomputed every frame from the held keys. */
  update() {
    const k = this.keys;
    const left = k.has('KeyA') || k.has('ArrowLeft');
    const right = k.has('KeyD') || k.has('ArrowRight');
    const up = k.has('KeyW') || k.has('ArrowUp');
    const down = k.has('KeyS') || k.has('ArrowDown');
    this.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    this.moveY = (down ? 1 : 0) - (up ? 1 : 0);
    if (this.moveX !== 0 && this.moveY !== 0) {
      this.moveX *= Math.SQRT1_2;
      this.moveY *= Math.SQRT1_2;
    }
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
  }

  /** Called by the match loop after it has read the edge-triggered flags. */
  consumeEdges() {
    this.shootPressed = false;
    this.passPressed = false;
    this.switchPressed = false;
    this.pointer.clicked = false;
  }
}
