/**
 * Core platformer physics constants and pure motion helpers.
 */

export const TILE_SIZE = 32;
export const VIEWPORT_WIDTH = 960;
export const VIEWPORT_HEIGHT = 540;

export const PHYSICS = {
  GRAVITY: 1750,
  FALL_GRAVITY_MULTIPLIER: 1.25,
  MAX_FALL_SPEED: 760,
  WALK_MAX_SPEED: 225,
  RUN_MAX_SPEED: 345,
  SPEED_BOOST_MULTIPLIER: 1.32,
  GROUND_ACCEL: 1550,
  GROUND_DECEL: 1650,
  SKID_DECEL: 2450,
  AIR_ACCEL: 1150,
  AIR_DECEL: 420,
  JUMP_VELOCITY: -760,
  RUN_JUMP_BONUS: -45,
  VARIABLE_JUMP_CUT: 0.48,
  COYOTE_TIME: 0.14,
  JUMP_BUFFER_TIME: 0.12,
  STOMP_BOUNCE_VELOCITY: -440,
  STOMP_HIGH_BOUNCE_VELOCITY: -580,
  BLOCK_BUMP_VELOCITY: 180,
};

export function clampDeltaTime(rawDt) {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function stepHorizontalVelocity({
  vx,
  moveDir,
  isRunning,
  isGrounded,
  speedBoostTimer = 0,
  dt,
}) {
  const boost = speedBoostTimer > 0 ? PHYSICS.SPEED_BOOST_MULTIPLIER : 1;
  const maxSpeed = (isRunning ? PHYSICS.RUN_MAX_SPEED : PHYSICS.WALK_MAX_SPEED) * boost;

  if (moveDir !== 0) {
    const turning = vx !== 0 && Math.sign(vx) !== moveDir;
    const accel = isGrounded
      ? turning
        ? PHYSICS.SKID_DECEL
        : PHYSICS.GROUND_ACCEL
      : PHYSICS.AIR_ACCEL;
    const nextVx = vx + moveDir * accel * boost * dt;
    if (moveDir > 0) return Math.min(nextVx, maxSpeed);
    return Math.max(nextVx, -maxSpeed);
  }

  const decel = isGrounded ? PHYSICS.GROUND_DECEL : PHYSICS.AIR_DECEL;
  if (Math.abs(vx) <= decel * dt) return 0;
  return vx - Math.sign(vx) * decel * dt;
}

export function applyGravityAndClamp(vy, dt) {
  const g = vy > 0 ? PHYSICS.GRAVITY * PHYSICS.FALL_GRAVITY_MULTIPLIER : PHYSICS.GRAVITY;
  return Math.min(vy + g * dt, PHYSICS.MAX_FALL_SPEED);
}

export function applyVariableJumpCut(vy, jumpHeld) {
  if (!jumpHeld && vy < -120) {
    return vy * PHYSICS.VARIABLE_JUMP_CUT;
  }
  return vy;
}
