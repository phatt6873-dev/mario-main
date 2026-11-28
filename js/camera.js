/**
 * Smooth side-scrolling camera with boundary clamping.
 */

export class Camera {
  constructor(viewportWidth, viewportHeight) {
    this.vw = viewportWidth;
    this.vh = viewportHeight;
    this.x = 0;
    this.y = 0;
    this.levelWidth = viewportWidth;
    this.levelHeight = viewportHeight;
  }

  configure(levelWidth, levelHeight) {
    this.levelWidth = Math.max(this.vw, levelWidth);
    this.levelHeight = Math.max(this.vh, levelHeight);
    this.x = 0;
    this.y = Math.max(0, this.levelHeight - this.vh);
  }

  snapTo(targetX, targetY) {
    const desiredX = targetX - this.vw * 0.38;
    const desiredY = targetY - this.vh * 0.55;
    this.x = this._clampX(desiredX);
    this.y = this._clampY(desiredY);
  }

  update(targetX, targetY, facing, dt) {
    const lookAhead = facing * 64;
    const desiredX = targetX + lookAhead - this.vw * 0.38;
    const desiredY = targetY - this.vh * 0.58;

    const lerpX = 1 - Math.exp(-8.5 * dt);
    const lerpY = 1 - Math.exp(-6.5 * dt);

    this.x = this._clampX(this.x + (desiredX - this.x) * lerpX);
    this.y = this._clampY(this.y + (desiredY - this.y) * lerpY);
  }

  _clampX(x) {
    return Math.max(0, Math.min(x, this.levelWidth - this.vw));
  }

  _clampY(y) {
    return Math.max(0, Math.min(y, this.levelHeight - this.vh));
  }
}
