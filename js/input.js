/**
 * Unified keyboard and multi-touch input controller with edge-triggered actions.
 */

export class InputManager {
  constructor() {
    this.held = {
      left: false,
      right: false,
      jump: false,
      run: false,
      fire: false,
    };
    this.justPressed = {
      jump: false,
      fire: false,
      pause: false,
      retry: false,
      confirm: false,
    };
    this._touchCounts = {
      left: 0,
      right: 0,
      jump: 0,
      run: 0,
      fire: 0,
    };
    this._keyState = new Set();
    this._bound = false;
  }

  bind() {
    if (this._bound || typeof window === 'undefined') return;
    this._bound = true;

    window.addEventListener('keydown', (e) => this._onKeyDown(e), { passive: false });
    window.addEventListener('keyup', (e) => this._onKeyUp(e));
    window.addEventListener('blur', () => this.clearAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearAll();
    });
  }

  bindTouchButton(el, actionName) {
    if (!el) return;
    const activePointers = new Set();

    const press = (e) => {
      e.preventDefault();
      if (activePointers.has(e.pointerId)) return;
      activePointers.add(e.pointerId);
      el.classList.add('pressed');
      if (this._touchCounts[actionName] === 0) {
        if (actionName === 'jump') this.justPressed.jump = true;
        if (actionName === 'fire') this.justPressed.fire = true;
      }
      this._touchCounts[actionName]++;
      this._recomputeHeld();
    };

    const release = (e) => {
      e.preventDefault();
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) el.classList.remove('pressed');
      this._touchCounts[actionName] = Math.max(0, this._touchCounts[actionName] - 1);
      this._recomputeHeld();
    };

    el.addEventListener('pointerdown', press, { passive: false });
    el.addEventListener('pointerup', release, { passive: false });
    el.addEventListener('pointercancel', release, { passive: false });
    el.addEventListener('pointerleave', release, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _onKeyDown(e) {
    const code = e.code;
    const activeElement = document.activeElement;
    const interactiveFocus =
      activeElement?.matches?.('button, a[href], input, textarea, select, [role="button"], [role="link"], [contenteditable="true"]') ||
      activeElement?.isContentEditable;

    if (interactiveFocus && code !== 'Escape' && code !== 'KeyP') return;

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
      !interactiveFocus
    ) {
      e.preventDefault();
    }

    const wasHeld = this._keyState.has(code);
    this._keyState.add(code);

    if (!wasHeld) {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        this.justPressed.jump = true;
      }
      if (code === 'KeyX' || code === 'KeyJ') {
        this.justPressed.fire = true;
      }
      if (code === 'Escape' || code === 'KeyP') {
        this.justPressed.pause = true;
      }
      if (code === 'KeyR') {
        this.justPressed.retry = true;
      }
      if (code === 'Enter' || code === 'Space') {
        this.justPressed.confirm = true;
      }
    }

    this._recomputeHeld();
  }

  _onKeyUp(e) {
    this._keyState.delete(e.code);
    this._recomputeHeld();
  }

  _recomputeHeld() {
    const k = this._keyState;
    this.held.left = k.has('KeyA') || k.has('ArrowLeft') || this._touchCounts.left > 0;
    this.held.right = k.has('KeyD') || k.has('ArrowRight') || this._touchCounts.right > 0;
    this.held.jump = k.has('Space') || k.has('KeyW') || k.has('ArrowUp') || this._touchCounts.jump > 0;
    this.held.run = k.has('ShiftLeft') || k.has('ShiftRight') || this._touchCounts.run > 0;
    this.held.fire = k.has('KeyX') || k.has('KeyJ') || this._touchCounts.fire > 0;
  }

  consumeEdge(name) {
    const val = this.justPressed[name];
    this.justPressed[name] = false;
    return val;
  }

  endFrame() {
    this.justPressed.jump = false;
    this.justPressed.fire = false;
    this.justPressed.pause = false;
    this.justPressed.retry = false;
    this.justPressed.confirm = false;
  }

  clearAll() {
    this._keyState.clear();
    for (const key of Object.keys(this._touchCounts)) {
      this._touchCounts[key] = 0;
    }
    this._recomputeHeld();
    this.endFrame();
  }
}
