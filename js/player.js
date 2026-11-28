/**
 * Player entity with 9 animation states, squash-and-stretch, coyote/buffer jump, and power forms.
 */

import {
  TILE_SIZE,
  PHYSICS,
  stepHorizontalVelocity,
  applyGravityAndClamp,
  applyVariableJumpCut,
} from './physics.js';
import { resolveTileCollisionsX, resolveTileCollisionsY } from './collision.js';
import { drawSpriteFlipped } from './sprites.js';

export class Player {
  constructor(x, y) {
    this.w = 24;
    this.h = 30;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;

    this.power = 'small'; // 'small' | 'big' | 'fire'
    this.speedBoostTimer = 0;
    this.starTimer = 0;
    this.invulnTimer = 0;
    this.fireCooldown = 0;

    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpCutApplied = false;
    this.landTimer = 0;
    this.hurtTimer = 0;
    this.alive = true;
    this.victory = false;

    this.state = 'idle'; // idle | walk | run | jump | fall | land | hurt | death | victory
    this.walkCycle = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.prevBottom = y + this.h;
  }

  setPower(newPower) {
    const wasBig = this.power !== 'small';
    const willBeBig = newPower !== 'small';
    this.power = newPower;
    if (!wasBig && willBeBig) {
      this.y -= 12;
      this.h = 42;
      this.scaleX = 1.2;
      this.scaleY = 0.85;
    } else if (wasBig && !willBeBig) {
      this.y += 12;
      this.h = 30;
    }
  }

  update(dt, input, levelData, revealedSet, movingPlatforms, callbacks) {
    this.prevBottom = this.y + this.h;

    // Dampen squash-and-stretch smoothly
    const damp = 1 - Math.exp(-16 * dt);
    this.scaleX += (1 - this.scaleX) * damp;
    this.scaleY += (1 - this.scaleY) * damp;

    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    if (this.starTimer > 0) this.starTimer = Math.max(0, this.starTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);

    if (!this.alive) {
      this.state = 'death';
      this.vy = applyGravityAndClamp(this.vy, dt);
      this.y += this.vy * dt;
      return;
    }

    if (this.victory) {
      this.state = 'victory';
      this.vx = 0;
      this.vy = applyGravityAndClamp(this.vy, dt);
      const prevY = this.y;
      this.y += this.vy * dt;
      resolveTileCollisionsY(this, prevY, levelData.grid, revealedSet, movingPlatforms);
      return;
    }

    // Jump buffering & Coyote time
    if (input.consumeEdge('jump')) {
      this.jumpBufferTimer = PHYSICS.JUMP_BUFFER_TIME;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.grounded) {
      this.coyoteTimer = PHYSICS.COYOTE_TIME;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const moveDir = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
    if (moveDir !== 0) {
      this.facing = moveDir;
    }

    const prevVx = this.vx;
    this.vx = stepHorizontalVelocity({
      vx: this.vx,
      moveDir,
      isRunning: input.held.run,
      isGrounded: this.grounded,
      speedBoostTimer: this.speedBoostTimer,
      dt,
    });

    // Skid dust when turning quickly on ground
    if (
      this.grounded &&
      moveDir !== 0 &&
      Math.sign(prevVx) !== 0 &&
      Math.sign(prevVx) !== moveDir &&
      Math.abs(prevVx) > 120
    ) {
      callbacks.onSkid?.(this.x + this.w * 0.5, this.y + this.h);
    }

    // Execute Jump if buffered and coyote available
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      const runBonus = Math.abs(this.vx) > 240 ? PHYSICS.RUN_JUMP_BONUS : 0;
      this.vy = PHYSICS.JUMP_VELOCITY + runBonus;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpCutApplied = false;
      this.scaleX = 0.82;
      this.scaleY = 1.22;
      callbacks.onJump?.(this.x + this.w * 0.5, this.y + this.h);
    }

    // Variable jump height cut
    if (!input.held.jump && this.vy < -120 && !this.jumpCutApplied) {
      this.vy = applyVariableJumpCut(this.vy, false);
      this.jumpCutApplied = true;
    }
    this.vy = applyGravityAndClamp(this.vy, dt);

    // Fireball shoot
    if (input.consumeEdge('fire') && this.power === 'fire' && this.fireCooldown <= 0) {
      this.fireCooldown = 0.28;
      callbacks.onFire?.(
        this.x + (this.facing > 0 ? this.w + 2 : -14),
        this.y + this.h * 0.42,
        this.facing * 430,
      );
    }

    // Horizontal movement & AABB resolution
    this.x += this.vx * dt;
    if (this.x < 0) {
      this.x = 0;
      this.vx = 0;
    } else if (this.x + this.w > levelData.width) {
      this.x = levelData.width - this.w;
      this.vx = 0;
    }
    resolveTileCollisionsX(this, levelData.grid, revealedSet);

    // Vertical movement & AABB resolution
    const wasGrounded = this.grounded;
    const prevY = this.y;
    this.y += this.vy * dt;
    const resY = resolveTileCollisionsY(this, prevY, levelData.grid, revealedSet, movingPlatforms);
    this.grounded = resY.grounded;

    // Carry with moving platform
    if (resY.ridingPlatform) {
      this.x += resY.ridingPlatform.dx;
      resolveTileCollisionsX(this, levelData.grid, revealedSet);
    }

    if (!wasGrounded && this.grounded) {
      this.landTimer = 0.1;
      this.scaleX = 1.22;
      this.scaleY = 0.78;
      callbacks.onLand?.(this.x + this.w * 0.5, this.y + this.h);
    }

    if (resY.bumpedBlock) {
      callbacks.onBumpBlock?.(resY.bumpedBlock.col, resY.bumpedBlock.row, resY.bumpedBlock.tile);
    }

    // Walk cycle synced to distance traveled
    if (this.grounded && Math.abs(this.vx) > 12) {
      this.walkCycle += Math.abs(this.vx) * dt * 0.045;
    }

    // Update animation state machine
    if (this.hurtTimer > 0) {
      this.state = 'hurt';
    } else if (!this.grounded) {
      this.state = this.vy < 0 ? 'jump' : 'fall';
    } else if (this.landTimer > 0 && Math.abs(this.vx) < 40) {
      this.state = 'land';
    } else if (Math.abs(this.vx) > 240) {
      this.state = 'run';
    } else if (Math.abs(this.vx) > 14) {
      this.state = 'walk';
    } else {
      this.state = 'idle';
    }
  }

  draw(ctx, sprites, time) {
    // Blink during invulnerability frames
    if (this.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 && this.alive) {
      return;
    }

    const sizePrefix = this.power === 'small' ? 'small' : 'big';
    let palette = this.power === 'fire' ? 'fire' : 'normal';
    if (this.starTimer > 0) {
      palette = Math.floor(time * 16) % 2 === 0 ? 'starA' : 'starB';
    }

    let pose = 'idle';
    if (!this.alive) {
      pose = 'hurt';
    } else if (this.state === 'victory') {
      pose = sizePrefix === 'small' ? 'victory' : 'jump';
    } else if (this.state === 'hurt') {
      pose = sizePrefix === 'small' ? 'hurt' : 'idle';
    } else if (this.state === 'jump' || this.state === 'fall') {
      pose = 'jump';
    } else if (this.state === 'walk' || this.state === 'run') {
      pose = Math.floor(this.walkCycle) % 2 === 0 ? 'walk1' : 'walk2';
    }

    const key = `${sizePrefix}_${palette}_${pose}`;
    const img = sprites.player[key] || sprites.player[`${sizePrefix}_normal_idle`];
    const drawW = img.width;
    const drawH = img.height;

    const footX = this.x + this.w * 0.5;
    const footY = this.y + this.h;

    ctx.save();
    ctx.translate(Math.round(footX), Math.round(footY));
    ctx.scale(this.scaleX, this.scaleY);
    drawSpriteFlipped(ctx, img, -drawW * 0.5, -drawH, drawW, drawH, this.facing > 0);
    ctx.restore();
  }
}
