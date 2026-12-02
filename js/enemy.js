/**
 * 5 Distinct Enemy Archetypes + Boss AI with Telegraphs, Shells, and KO Transitions.
 */

import { TILE_SIZE, applyGravityAndClamp } from './physics.js';
import { resolveTileCollisionsX, resolveTileCollisionsY, getTileAt, isTileSolid } from './collision.js';
import { drawSpriteFlipped } from './sprites.js';

export class Enemy {
  constructor({ type, x, y, bossConfig = null }) {
    this.type = type; // 'mushroom' | 'thorn_turtle' | 'flyer' | 'guard' | 'boss'
    this.x = x;
    this.y = y;
    this.spawnY = y;

    if (type === 'boss') {
      this.w = 54;
      this.h = 54;
      this.hp = bossConfig?.hp ?? 6;
      this.maxHp = this.hp;
      this.name = bossConfig?.name ?? 'BOSS';
      this.arenaMinX = bossConfig?.arenaMinX ?? x - 300;
      this.arenaMaxX = bossConfig?.arenaMaxX ?? x + 300;
      this.vx = -95;
    } else if (type === 'guard') {
      this.w = 28;
      this.h = 30;
      this.hp = 2;
      this.maxHp = 2;
      this.vx = -65;
    } else if (type === 'thorn_turtle') {
      this.w = 28;
      this.h = 32;
      this.hp = 1;
      this.vx = -65;
    } else if (type === 'flyer') {
      this.w = 30;
      this.h = 24;
      this.hp = 1;
      this.vx = -75;
    } else {
      this.w = 28;
      this.h = 28;
      this.hp = 1;
      this.vx = -62;
    }

    this.vy = 0;
    this.facing = -1;
    this.alive = true;
    this.koTimer = 0;
    this.squashed = false;
    this.shellState = 'walk'; // 'walk' | 'shell_idle' | 'shell_slide'
    this.hitFlash = 0;
    this.invulnTimer = 0;

    // Guard charge telegraph state
    this.guardState = 'patrol'; // 'patrol' | 'windup' | 'charge'
    this.stateTimer = 0;

    // Boss state machine
    this.bossState = 'patrol'; // 'patrol' | 'windup' | 'leap' | 'recover'
    this.bossCooldown = 1.6;
    this.bossActionKind = 'fire';

    this.animTimer = Math.random() * 10;
    this.homeX = x;
  }

  update(dt, player, grid, revealedSet, spawnBossFireball) {
    this.animTimer += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (!this.alive) {
      this.koTimer -= dt;
      if (!this.squashed) {
        this.vy = applyGravityAndClamp(this.vy, dt);
        this.x += this.vx * dt;
        this.y += this.vy * dt;
      }
      return;
    }

    if (this.type === 'flyer') {
      this._updateFlyer(dt);
      return;
    }

    if (this.type === 'boss') {
      this._updateBoss(dt, player, grid, revealedSet, spawnBossFireball);
      return;
    }

    if (this.type === 'guard') {
      this._updateGuard(dt, player, grid, revealedSet);
      return;
    }

    // Grounded patrol (mushroom & thorn_turtle)
    this.vy = applyGravityAndClamp(this.vy, dt);
    this.x += this.vx * dt;
    const wall = resolveTileCollisionsX(this, grid, revealedSet);
    if (wall.left) {
      this.vx = Math.abs(this.vx || 65);
      this.facing = 1;
    } else if (wall.right) {
      this.vx = -Math.abs(this.vx || 65);
      this.facing = -1;
    }

    const prevY = this.y;
    this.y += this.vy * dt;
    const resY = resolveTileCollisionsY(this, prevY, grid, revealedSet, []);

    // Turn at platform edges if not sliding shell
    if (resY.grounded && this.shellState !== 'shell_slide') {
      const probeCol = this.vx > 0
        ? Math.floor((this.x + this.w + 2) / TILE_SIZE)
        : Math.floor((this.x - 2) / TILE_SIZE);
      const footRow = Math.floor((this.y + this.h + 4) / TILE_SIZE);
      const ahead = getTileAt(grid, probeCol, footRow);
      if (!isTileSolid(ahead, revealedSet, probeCol, footRow) && ahead !== '=') {
        this.vx = -this.vx;
        this.facing = Math.sign(this.vx) || -1;
      }
    }

    if (this.y > grid.length * TILE_SIZE + 80) {
      this.alive = false;
      this.koTimer = 0;
    }
  }

  _updateFlyer(dt) {
    this.x += this.vx * dt;
    if (Math.abs(this.x - this.homeX) > 130) {
      this.vx = -this.vx;
      this.x = this.homeX + Math.sign(this.x - this.homeX) * 130;
    }
    this.facing = Math.sign(this.vx) || -1;
    this.y = this.spawnY + Math.sin(this.animTimer * 3.1) * 34;
  }

  _updateGuard(dt, player, grid, revealedSet) {
    this.vy = applyGravityAndClamp(this.vy, dt);
    const dx = player.x - this.x;
    const dy = Math.abs(player.y - this.y);

    if (this.guardState === 'patrol') {
      if (Math.abs(dx) < 210 && dy < 72 && player.alive) {
        this.guardState = 'windup';
        this.stateTimer = 0.42;
        this.facing = Math.sign(dx) || -1;
        this.vx = 0;
      }
    } else if (this.guardState === 'windup') {
      this.stateTimer -= dt;
      this.vx = 0;
      if (this.stateTimer <= 0) {
        this.guardState = 'charge';
        this.stateTimer = 0.85;
        this.vx = this.facing * 205;
      }
    } else if (this.guardState === 'charge') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.guardState = 'patrol';
        this.vx = this.facing * 65;
      }
    }

    this.x += this.vx * dt;
    const wall = resolveTileCollisionsX(this, grid, revealedSet);
    if (wall.left || wall.right) {
      this.facing = wall.left ? 1 : -1;
      this.vx = this.facing * 65;
      this.guardState = 'patrol';
    }

    const prevY = this.y;
    this.y += this.vy * dt;
    const resY = resolveTileCollisionsY(this, prevY, grid, revealedSet, []);
    if (resY.grounded) {
      const probeCol = this.facing > 0
        ? Math.floor((this.x + this.w + 2) / TILE_SIZE)
        : Math.floor((this.x - 2) / TILE_SIZE);
      const footRow = Math.floor((this.y + this.h + 4) / TILE_SIZE);
      const ahead = getTileAt(grid, probeCol, footRow);
      if (!isTileSolid(ahead, revealedSet, probeCol, footRow) && ahead !== '=') {
        this.facing = -this.facing;
        this.vx = this.facing * 65;
        this.guardState = 'patrol';
      }
    }
  }

  _updateBoss(dt, player, grid, revealedSet, spawnBossFireball) {
    this.vy = applyGravityAndClamp(this.vy, dt);
    const enraged = this.hp <= Math.ceil(this.maxHp / 2);
    const speedMul = enraged ? 1.38 : 1;
    const dx = player.x - this.x;

    if (this.bossState === 'patrol') {
      if (Math.abs(this.vx) < 60) {
        this.vx = (Math.sign(dx) || -1) * 95 * speedMul;
      }
      this.facing = Math.sign(this.vx) || -1;
      this.bossCooldown -= dt;
      if (this.bossCooldown <= 0 && Math.abs(dx) < 520 && player.alive) {
        this.bossState = 'windup';
        this.stateTimer = 0.45;
        this.facing = Math.sign(dx) || -1;
        this.vx = 0;
        this.bossActionKind = Math.random() < 0.5 ? 'leap' : 'fire';
      }
    } else if (this.bossState === 'windup') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        if (this.bossActionKind === 'leap') {
          this.bossState = 'leap';
          this.vy = -560;
          this.vx = this.facing * 210 * speedMul;
        } else {
          if (spawnBossFireball) {
            spawnBossFireball(this.x + (this.facing > 0 ? this.w : -12), this.y + 18, this.facing * 260, -140);
            if (enraged) {
              spawnBossFireball(this.x + (this.facing > 0 ? this.w : -12), this.y + 12, this.facing * 320, -260);
            }
          }
          this.bossState = 'patrol';
          this.bossCooldown = enraged ? 1.15 : 1.75;
          this.vx = this.facing * 95 * speedMul;
        }
      }
    }

    this.x += this.vx * dt;
    if (this.x < this.arenaMinX) {
      this.x = this.arenaMinX;
      this.vx = Math.abs(this.vx || 95);
      this.facing = 1;
    } else if (this.x + this.w > this.arenaMaxX) {
      this.x = this.arenaMaxX - this.w;
      this.vx = -Math.abs(this.vx || 95);
      this.facing = -1;
    }
    resolveTileCollisionsX(this, grid, revealedSet);

    const prevY = this.y;
    this.y += this.vy * dt;
    const resY = resolveTileCollisionsY(this, prevY, grid, revealedSet, []);
    if (resY.grounded && this.bossState === 'leap') {
      this.bossState = 'patrol';
      this.bossCooldown = enraged ? 1.1 : 1.65;
      this.vx = this.facing * 95 * speedMul;
    }
  }

  squash() {
    this.alive = false;
    this.squashed = true;
    this.koTimer = 0.35;
    this.vx = 0;
  }

  knockOut(dir = 1) {
    this.alive = false;
    this.squashed = false;
    this.koTimer = 0.7;
    this.vx = dir * 130;
    this.vy = -290;
  }

  draw(ctx, sprites) {
    if (!this.alive && this.koTimer <= 0) return;

    ctx.save();
    if (!this.alive && !this.squashed) {
      ctx.globalAlpha = Math.max(0, this.koTimer / 0.7);
    }

    const frame = Math.floor(this.animTimer * 6) % 2 === 0 ? '1' : '2';

    if (this.type === 'mushroom') {
      const img = this.squashed ? sprites.enemies.mushroom_squash : sprites.enemies[`mushroom_${frame}`];
      ctx.drawImage(img, Math.round(this.x - 2), Math.round(this.y - 4), 32, 32);
    } else if (this.type === 'thorn_turtle') {
      if (this.shellState !== 'walk') {
        ctx.drawImage(sprites.enemies.thorn_turtle_shell, Math.round(this.x - 2), Math.round(this.y + 4), 32, 24);
      } else {
        drawSpriteFlipped(ctx, sprites.enemies[`thorn_turtle_${frame}`], this.x - 2, this.y, 32, 32, this.facing > 0);
      }
    } else if (this.type === 'flyer') {
      drawSpriteFlipped(ctx, sprites.enemies[`flyer_${frame}`], this.x - 1, this.y, 32, 24, this.facing > 0);
    } else if (this.type === 'guard') {
      if (this.hitFlash > 0) ctx.filter = 'brightness(2.2)';
      drawSpriteFlipped(ctx, sprites.enemies.guard_1, this.x - 2, this.y, 32, 30, this.facing > 0);
      ctx.filter = 'none';
      if (this.guardState === 'windup') {
        ctx.fillStyle = '#ffd43b';
        ctx.font = 'bold 14px "Press Start 2P", monospace';
        ctx.fillText('!', Math.round(this.x + 10), Math.round(this.y - 6));
      }
    } else if (this.type === 'boss') {
      if (this.hitFlash > 0) ctx.filter = 'brightness(2.5)';
      drawSpriteFlipped(ctx, sprites.enemies.boss, this.x, this.y, this.w, this.h, this.facing > 0);
      ctx.filter = 'none';
      if (this.bossState === 'windup') {
        ctx.fillStyle = '#ff6b35';
        ctx.font = 'bold 16px "Press Start 2P", monospace';
        ctx.fillText('!!', Math.round(this.x + 14), Math.round(this.y - 8));
      }
    }

    ctx.restore();
  }
}
