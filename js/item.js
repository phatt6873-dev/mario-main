/**
 * Collectible coins, power-up items, bouncing fireballs, and zero-GC pooled particles/popups.
 */

import { TILE_SIZE, applyGravityAndClamp } from './physics.js';
import { resolveTileCollisionsX, resolveTileCollisionsY } from './collision.js';

export class CoinEntity {
  constructor(x, y, fromBlock = false) {
    this.x = x;
    this.y = y;
    this.w = 20;
    this.h = 24;
    this.fromBlock = fromBlock;
    this.vy = fromBlock ? -340 : 0;
    this.life = fromBlock ? 0.55 : Infinity;
    this.collected = false;
    this.bobPhase = x * 0.04;
  }

  update(dt) {
    if (this.fromBlock) {
      this.vy += 1100 * dt;
      this.y += this.vy * dt;
      this.life -= dt;
      if (this.life <= 0) this.collected = true;
    } else {
      this.bobPhase += dt * 4.5;
    }
  }

  draw(ctx, sprites, time) {
    if (this.collected) return;
    const frame = Math.floor(time * 9 + this.x * 0.02) % 4;
    const img = sprites.items[`coin_${frame}`];
    const bob = this.fromBlock ? 0 : Math.sin(this.bobPhase) * 3;
    ctx.drawImage(img, Math.round(this.x - 4), Math.round(this.y + bob), 28, 24);
  }
}

export class PowerUpEntity {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.w = 28;
    this.h = 28;
    this.type = type; // 'mushroom_big' | 'mushroom_speed' | 'fire_flower' | 'star' | 'one_up'
    this.vx = type === 'fire_flower' ? 0 : type === 'star' ? 130 : 95;
    this.vy = -120;
    this.emergeTimer = 0.25;
    this.collected = false;
  }

  update(dt, grid, revealedSet) {
    if (this.collected) return;
    if (this.emergeTimer > 0) {
      this.emergeTimer -= dt;
      this.y -= 64 * dt;
      return;
    }

    if (this.type === 'fire_flower') return;

    this.vy = applyGravityAndClamp(this.vy, dt);
    this.x += this.vx * dt;
    const wall = resolveTileCollisionsX(this, grid, revealedSet);
    if (wall.left) this.vx = Math.abs(this.vx || 95);
    if (wall.right) this.vx = -Math.abs(this.vx || 95);

    const prevY = this.y;
    this.y += this.vy * dt;
    const resY = resolveTileCollisionsY(this, prevY, grid, revealedSet, []);
    if (resY.grounded && this.type === 'star') {
      this.vy = -380;
    }
    if (this.y > grid.length * TILE_SIZE + 64) {
      this.collected = true;
    }
  }

  draw(ctx, sprites, time) {
    if (this.collected) return;
    const img = sprites.items[this.type];
    if (!img) return;
    const bounce = this.type === 'fire_flower' ? Math.sin(time * 6) * 1.5 : 0;
    ctx.drawImage(img, Math.round(this.x), Math.round(this.y + bounce), this.w, this.h);
  }
}

export class Fireball {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.w = 14;
    this.h = 14;
    this.vx = 0;
    this.vy = 0;
    this.life = 0;
    this.isEnemy = false;
  }

  spawn(x, y, vx, vy, isEnemy = false) {
    this.active = true;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = isEnemy ? 3.2 : 1.9;
    this.isEnemy = isEnemy;
  }

  update(dt, grid, revealedSet, particles) {
    if (!this.active) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.active = false;
      return;
    }

    this.vy = Math.min(this.vy + 1150 * dt, 520);
    this.x += this.vx * dt;
    const wall = resolveTileCollisionsX(this, grid, revealedSet);
    if (wall.left || wall.right) {
      this.active = false;
      particles.burst(this.x + 7, this.y + 7, 6, this.isEnemy ? '#ff6b35' : '#ffd43b');
      return;
    }

    const prevY = this.y;
    this.y += this.vy * dt;
    const resY = resolveTileCollisionsY(this, prevY, grid, revealedSet, []);
    if (resY.grounded) {
      this.vy = -340;
    }
    if (this.y > grid.length * TILE_SIZE + 40) {
      this.active = false;
    }
  }

  draw(ctx, time) {
    if (!this.active) return;
    const pulse = Math.sin(time * 28) > 0;
    const cx = Math.round(this.x + 7);
    const cy = Math.round(this.y + 7);
    ctx.fillStyle = '#1b1106';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.isEnemy ? '#e03131' : '#f76707';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pulse ? '#fff9db' : '#ffd43b';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export class ParticlePool {
  constructor(capacity = 200) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#ffd43b',
      life: 0,
      maxLife: 0.4,
      gravity: 400,
    }));
    this.cursor = 0;
  }

  spawn(x, y, vx, vy, size, color, life = 0.45, gravity = 500) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.life = life;
    p.maxLife = life;
    p.gravity = gravity;
  }

  burst(x, y, count, color, speed = 150, gravity = 480) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.spawn(
        x,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd - 40,
        3 + Math.floor(Math.random() * 4),
        color,
        0.35 + Math.random() * 0.35,
        gravity,
      );
    }
  }

  brickShatter(x, y) {
    const shards = [
      [-110, -280],
      [110, -280],
      [-75, -180],
      [75, -180],
    ];
    for (const [vx, vy] of shards) {
      this.spawn(x + 12, y + 12, vx, vy, 8, '#c94a29', 0.75, 1100);
    }
  }

  update(dt) {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }
}

export class FloatingTextPool {
  constructor(capacity = 32) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      text: '',
      color: '#fff9db',
      life: 0,
    }));
    this.cursor = 0;
  }

  spawn(x, y, text, color = '#fff9db') {
    const item = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    item.active = true;
    item.x = x;
    item.y = y;
    item.text = text;
    item.color = color;
    item.life = 0.75;
  }

  update(dt) {
    for (let i = 0; i < this.pool.length; i++) {
      const item = this.pool[i];
      if (!item.active) continue;
      item.life -= dt;
      item.y -= 42 * dt;
      if (item.life <= 0) item.active = false;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.font = 'bold 12px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.pool.length; i++) {
      const item = this.pool[i];
      if (!item.active) continue;
      ctx.globalAlpha = Math.min(1, item.life * 2);
      ctx.fillStyle = '#1b1106';
      ctx.fillText(item.text, Math.round(item.x) + 2, Math.round(item.y) + 2);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, Math.round(item.x), Math.round(item.y));
    }
    ctx.restore();
  }

  clear() {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }
}
