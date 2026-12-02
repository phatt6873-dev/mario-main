/**
 * Core Game Loop, World Renderer, Combat Resolution, Hazards, Parallax & Fireworks.
 */

import { TILE_SIZE, VIEWPORT_WIDTH, VIEWPORT_HEIGHT, PHYSICS, clampDeltaTime } from './physics.js';
import { aabbIntersects, isStompCollision } from './collision.js';
import { Camera } from './camera.js';
import { SpriteBank } from './sprites.js';
import { createLevel } from './level.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { CoinEntity, PowerUpEntity, Fireball, ParticlePool, FloatingTextPool } from './item.js';
import { loadSaveData, saveGameData, recordLevelCompletion, resetSaveData } from './storage.js';

const MAX_LIVES = 5;

export class Game {
  constructor({ canvas, input, audio, ui }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('This browser does not support the Canvas 2D API.');
    }
    this.ctx.imageSmoothingEnabled = false;

    this.input = input;
    this.audio = audio;
    this.ui = ui;

    this.sprites = new SpriteBank();
    this.camera = new Camera(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    this.particles = new ParticlePool(220);
    this.popups = new FloatingTextPool(32);
    this.fireballs = Array.from({ length: 16 }, () => new Fireball());

    this.saveData = loadSaveData();
    this.audio.applySettings(this.saveData.settings);

    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'victory' | 'defeat'
    this.currentWorldId = 1;
    this.level = null;
    this.grid = [];
    this.blocks = new Map();
    this.revealedHidden = new Set();
    this.coinsList = [];
    this.powerUps = [];
    this.enemies = [];
    this.movingPlatforms = [];
    this.boss = null;
    this.player = null;

    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.timeLeft = 300;
    this.elapsedTime = 0;
    this.globalTime = 0;
    this.hitstopTimer = 0;
    this.deathDelayTimer = 0;
    this.fireworkTimer = 0;

    this._rafId = null;
    this._lastTimestamp = 0;
  }

  init({ autostart = false } = {}) {
    this.loadWorld(1, { resetRunStats: true });
    this.ui.syncSettingsUI(this.saveData.settings);

    if (autostart) {
      this.startGame(1, false);
    } else {
      this.state = 'title';
      this.ui.setStateView('title', this.saveData);
    }

    this._lastTimestamp = performance.now();
    const tick = (now) => {
      const rawDt = (now - this._lastTimestamp) / 1000;
      this._lastTimestamp = now;
      this.update(clampDeltaTime(rawDt));
      this.render();
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  loadWorld(worldId, { resetRunStats = false, preservePower = false } = {}) {
    this.currentWorldId = Number(worldId) || 1;
    this.level = createLevel(this.currentWorldId);
    this.grid = this.level.grid.map((row) => row.split(''));
    this.blocks = new Map();
    for (const [k, v] of this.level.initialBlocks.entries()) {
      this.blocks.set(k, { ...v });
    }
    this.revealedHidden.clear();

    this.coinsList = this.level.initialCoins.map((c) => new CoinEntity(c.x, c.y, false));
    this.powerUps = [];
    this.particles.clear();
    this.popups.clear();
    this.fireballs.forEach((f) => (f.active = false));

    this.movingPlatforms = this.level.movingPlatforms.map((p) => ({ ...p, dx: 0, dy: 0 }));

    this.enemies = this.level.enemies.map(
      (e) => new Enemy({ type: e.type, x: e.col * TILE_SIZE, y: e.row * TILE_SIZE }),
    );
    if (this.level.boss) {
      this.boss = new Enemy({
        type: 'boss',
        x: this.level.boss.col * TILE_SIZE,
        y: this.level.boss.row * TILE_SIZE,
        bossConfig: this.level.boss,
      });
      this.enemies.push(this.boss);
    } else {
      this.boss = null;
    }

    const prevPower = preservePower && this.player ? this.player.power : 'small';
    this.player = new Player(this.level.spawn.x, this.level.spawn.y);
    if (prevPower !== 'small') {
      this.player.setPower(prevPower);
    }

    if (resetRunStats) {
      this.score = 0;
      this.coins = 0;
      this.lives = 3;
    }

    this.timeLeft = this.level.timeLimit;
    this.elapsedTime = 0;
    this.hitstopTimer = 0;
    this.deathDelayTimer = 0;
    this.camera.configure(this.level.width, this.level.height);
    this.camera.snapTo(this.player.x, this.player.y);

    this.ui.updateBossHud(null);
    this._syncHud();
  }

  startGame(worldId = 1, fromGesture = true) {
    this.audio.unlock(fromGesture);
    this.input.clearAll();
    this.ui.flashTransition(() => {
      this.loadWorld(worldId, { resetRunStats: true });
      this.state = 'playing';
      this.ui.setStateView('playing', this.saveData);
      this.audio.playMusic(this.level.music);
      this._syncHud();
    });
  }

  restartCurrentLevel() {
    this.audio.unlock();
    this.input.clearAll();
    this.ui.flashTransition(() => {
      const keepLives = this.state === 'defeat' ? 3 : this.lives;
      this.loadWorld(this.currentWorldId, { resetRunStats: this.state === 'defeat' });
      if (this.state !== 'defeat') this.lives = keepLives;
      this.state = 'playing';
      this.ui.setStateView('playing', this.saveData);
      this.audio.playMusic(this.level.music);
      this._syncHud();
    });
  }

  nextLevel() {
    const nextId = this.currentWorldId >= 5 ? 1 : this.currentWorldId + 1;
    const preservePower = this.currentWorldId < 5;
    this.audio.unlock();
    this.input.clearAll();
    this.ui.flashTransition(() => {
      this.loadWorld(nextId, {
        resetRunStats: nextId === 1,
        preservePower,
      });
      this.state = 'playing';
      this.ui.setStateView('playing', this.saveData);
      this.audio.playMusic(this.level.music);
      this._syncHud();
    });
  }

  returnToMainMenu() {
    this.input.clearAll();
    this.ui.flashTransition(() => {
      this.loadWorld(1, { resetRunStats: true });
      this.state = 'title';
      this.ui.setStateView('title', this.saveData);
      this.audio.playMusic('menu');
    });
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.pauseMusic(true);
      this.ui.setStateView('paused', this.saveData);
      this.input.clearAll();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.audio.pauseMusic(false);
      this.ui.setStateView('playing', this.saveData);
      this.input.clearAll();
    }
  }

  toggleMute() {
    this.audio.unlock();
    const currentlyMuted = !this.saveData.settings.musicOn && !this.saveData.settings.sfxOn;
    this.updateSettings({
      musicOn: currentlyMuted,
      sfxOn: currentlyMuted,
    });
  }

  updateSettings(patch) {
    this.saveData.settings = {
      ...this.saveData.settings,
      ...patch,
    };
    saveGameData(this.saveData);
    this.audio.applySettings(this.saveData.settings);
    this.ui.syncSettingsUI(this.saveData.settings);
  }

  resetProgress() {
    this.saveData = resetSaveData();
    this.audio.applySettings(this.saveData.settings);
    this.ui.refreshMenuStats(this.saveData);
    this.audio.playSfx('click');
  }

  _spawnFireball(x, y, vx, vy = -120, isEnemy = false) {
    const slot = this.fireballs.find((f) => !f.active);
    if (!slot) return;
    slot.spawn(x, y, vx, vy, isEnemy);
    if (!isEnemy) this.audio.playSfx('fireball');
  }

  update(dt) {
    this.globalTime += dt;

    // Global keyboard shortcuts
    if (this.state === 'title') {
      if (this.input.consumeEdge('confirm')) {
        const modalOpen = !document.querySelector('.modal-backdrop:not(.hidden)');
        if (modalOpen) {
          this.startGame(1);
        }
      }
      this.input.endFrame();
      this._updateTitlePreview(dt);
      return;
    }

    if (this.input.consumeEdge('pause')) {
      if (this.state === 'playing' || this.state === 'paused') {
        this.togglePause();
      }
    }

    if (this.state === 'defeat' && this.input.consumeEdge('retry')) {
      this.restartCurrentLevel();
    }

    if (this.state === 'paused') {
      this.input.endFrame();
      return;
    }

    if (this.state === 'victory') {
      this.particles.update(dt);
      this.popups.update(dt);
      this.player.update(dt, this.input, this.level, this.grid, this.revealedHidden, this.movingPlatforms, {});
      this.fireworkTimer -= dt;
      if (this.fireworkTimer <= 0) {
        this.fireworkTimer = 0.45;
        const colors = ['#ffd43b', '#ff6b6b', '#4dabf7', '#69db7c', '#e599f7'];
        const col = colors[Math.floor(Math.random() * colors.length)];
        this.particles.burst(
          this.camera.x + 140 + Math.random() * (VIEWPORT_WIDTH - 280),
          90 + Math.random() * 180,
          20,
          col,
          190,
          240,
        );
      }
      this.input.endFrame();
      return;
    }

    if (this.state === 'defeat') {
      this.particles.update(dt);
      this.input.endFrame();
      return;
    }

    // Active Playing State
    this.particles.update(dt);
    this.popups.update(dt);
    this.camera.update(this.player.x, this.player.y, this.player.facing, dt);

    // Block bump spring animation
    for (const block of this.blocks.values()) {
      if (block.bumpOffset < 0) {
        block.bumpOffset = Math.min(0, block.bumpOffset + 80 * dt);
      }
    }

    // Sim-level hitstop freeze while particles continue animating.
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.input.endFrame();
      return;
    }

    // Handle player death tumble before respawn / game over
    if (!this.player.alive) {
      this.player.update(dt, this.input, this.level, this.grid, this.revealedHidden, this.movingPlatforms, {});
      this.deathDelayTimer -= dt;
      if (this.deathDelayTimer <= 0) {
        if (this.lives > 0) {
          this.loadWorld(this.currentWorldId, { resetRunStats: false, preservePower: false });
          this._syncHud();
        } else {
          this.state = 'defeat';
          this.audio.stopMusic();
          this.audio.playSfx('gameover');
          this.ui.showGameOver({
            score: this.score,
            worldCode: this.level.code,
            maxLives: MAX_LIVES,
          });
        }
      }
      this.input.endFrame();
      return;
    }

    // Countdown timer
    this.elapsedTime += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this._killPlayer();
      this.input.endFrame();
      return;
    }

    // Update moving platforms
    this._updateMovingPlatforms(dt);

    // Update player
    this.player.update(dt, this.input, this.level, this.grid, this.revealedHidden, this.movingPlatforms, {
      onJump: (x, y) => {
        this.audio.playSfx('jump');
        this.particles.burst(x, y, 5, '#fff9db', 75, 240);
      },
      onLand: (x, y) => {
        this.particles.burst(x, y, 4, '#d8c7b8', 65, 220);
      },
      onSkid: (x, y) => {
        this.particles.spawn(x, y - 2, -this.player.facing * 45, -25, 4, '#fff9db', 0.28, 120);
      },
      onFire: (x, y, vx) => {
        this._spawnFireball(x, y, vx, -110, false);
      },
      onBumpBlock: (col, row, tile) => this._handleBlockBump(col, row, tile),
    });

    // Rainbow sparkle trail during Starman
    if (this.player.starTimer > 0 && Math.random() < 0.45) {
      const colors = ['#ffd43b', '#ff6b6b', '#3bc9db', '#69db7c'];
      this.particles.spawn(
        this.player.x + Math.random() * this.player.w,
        this.player.y + Math.random() * this.player.h,
        (Math.random() - 0.5) * 40,
        -30,
        4,
        colors[Math.floor(Math.random() * colors.length)],
        0.35,
        80,
      );
    }

    // Update coins & check collection
    for (const coin of this.coinsList) {
      if (coin.collected) continue;
      coin.update(dt);
      if (!coin.fromBlock && aabbIntersects(this.player, coin)) {
        coin.collected = true;
        this._collectCoin(coin.x + 10, coin.y);
      }
    }

    // Update power-ups & check collection
    for (const item of this.powerUps) {
      if (item.collected) continue;
      item.update(dt, this.grid, this.revealedHidden);
      if (item.emergeTimer <= 0 && aabbIntersects(this.player, item)) {
        item.collected = true;
        this._collectPowerUp(item);
      }
    }

    // Update fireballs & check hits
    for (const fb of this.fireballs) {
      if (!fb.active) continue;
      fb.update(dt, this.grid, this.revealedHidden, this.particles);
      if (!fb.active) continue;

      if (fb.isEnemy) {
        if (aabbIntersects(fb, this.player)) {
          fb.active = false;
          this.particles.burst(fb.x + 7, fb.y + 7, 8, '#ff6b35');
          this._hurtPlayer();
        }
      } else {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          if (aabbIntersects(fb, enemy)) {
            fb.active = false;
            this.particles.burst(fb.x + 7, fb.y + 7, 10, '#ffd43b');
            this._damageEnemy(enemy, 1, Math.sign(fb.vx) || 1);
            break;
          }
        }
      }
    }

    // Update enemies & resolve player/shell collisions
    for (const enemy of this.enemies) {
      enemy.update(
        dt,
        this.player,
        this.grid,
        this.revealedHidden,
        (bx, by, bvx, bvy) => this._spawnFireball(bx, by, bvx, bvy, true),
      );

      if (!enemy.alive) continue;

      // The thorn-turtle shell knocks out other enemies while sliding.
      if (enemy.type === 'thorn_turtle' && enemy.shellState === 'shell_slide') {
        for (const other of this.enemies) {
          if (other === enemy || !other.alive || other.type === 'boss') continue;
          if (aabbIntersects(enemy, other)) {
            this._damageEnemy(other, 2, Math.sign(enemy.vx) || 1);
          }
        }
      }

      if (aabbIntersects(this.player, enemy)) {
        this._handlePlayerEnemyCollision(enemy);
      }
    }

    // Check hazardous tiles (Spikes '^', Lava 'L', falling off bottom)
    if (this._checkHazards()) {
      this._hurtPlayer(true);
    }

    // Show Boss HUD when player approaches boss arena
    if (this.boss && this.boss.alive && this.player.x > this.boss.arenaMinX - 240) {
      this.ui.updateBossHud(this.boss);
    } else {
      this.ui.updateBossHud(null);
    }

    // Check Goal Flagpole (locked if boss is still alive)
    const bossBlocking = this.boss && this.boss.alive;
    if (!bossBlocking && this.player.x + this.player.w >= this.level.goalX) {
      this._triggerVictory();
    }

    this._syncHud();
    this.input.endFrame();
  }

  _updateTitlePreview(dt) {
    // Keep hero Pip clearly visible on the left grass while clouds & coins animate
    this.coinsList.forEach((c) => c.update(dt));
    for (const enemy of this.enemies) {
      if (enemy.type === 'mushroom' || enemy.type === 'thorn_turtle') {
        enemy.update(dt, this.player, this.grid, this.revealedHidden, null);
      }
    }
    this.camera.x = 0;
  }

  _updateMovingPlatforms(dt) {
    for (const plat of this.movingPlatforms) {
      const prevX = plat.x;
      const prevY = plat.y;
      if (plat.vx) {
        plat.x += plat.vx * dt;
        if (plat.x <= plat.minX) {
          plat.x = plat.minX;
          plat.vx = Math.abs(plat.vx);
        } else if (plat.x + plat.w >= plat.maxX) {
          plat.x = plat.maxX - plat.w;
          plat.vx = -Math.abs(plat.vx);
        }
      }
      if (plat.vy) {
        plat.y += plat.vy * dt;
        if (plat.y <= plat.minY) {
          plat.y = plat.minY;
          plat.vy = Math.abs(plat.vy);
        } else if (plat.y >= plat.maxY) {
          plat.y = plat.maxY;
          plat.vy = -Math.abs(plat.vy);
        }
      }
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;
    }
  }

  _handleBlockBump(col, row, tile) {
    const key = `${col},${row}`;
    const bx = col * TILE_SIZE;
    const by = row * TILE_SIZE;

    // Bump enemies standing right on top of the bumped block
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.type === 'boss') continue;
      if (
        enemy.x + enemy.w > bx &&
        enemy.x < bx + TILE_SIZE &&
        Math.abs(enemy.y + enemy.h - by) < 10
      ) {
        this._damageEnemy(enemy, 2, this.player.facing);
      }
    }

    if (tile === '?' || tile === 'I') {
      const block = this.blocks.get(key);
      if (!block || block.used) {
        this.audio.playSfx('bump');
        return;
      }
      block.used = true;
      block.bumpOffset = -10;
      this.grid[row][col] = 'U';
      if (tile === 'I') this.revealedHidden.add(key);

      if (block.reward === 'coin') {
        this.coinsList.push(new CoinEntity(bx + 6, by - 20, true));
        this._collectCoin(bx + 16, by - 12);
      } else {
        let spawnType = block.reward;
        if (spawnType === 'fire_flower' && this.player.power === 'small') {
          spawnType = 'mushroom_big';
        }
        this.powerUps.push(new PowerUpEntity(bx + 2, by - 8, spawnType));
        this.audio.playSfx('powerup_spawn');
      }
    } else if (tile === 'B') {
      if (this.player.power !== 'small') {
        this.grid[row][col] = '.';
        this.particles.brickShatter(bx, by);
        this.audio.playSfx('break');
        this.score += 50;
      } else {
        this.audio.playSfx('bump');
      }
    } else {
      this.audio.playSfx('bump');
    }
  }

  _collectCoin(x, y) {
    this.coins += 1;
    this.score += 100;
    this.audio.playSfx('coin');
    this.particles.burst(x, y, 7, '#ffd43b', 120, 260);
    this.popups.spawn(x, y - 6, '+100', '#ffd43b');
    if (this.coins >= 100) {
      this.coins -= 100;
      if (this.lives < MAX_LIVES) this.lives += 1;
      this.popups.spawn(x, y - 24, '1-UP!', '#69db7c');
      this.audio.playSfx('powerup');
    }
  }

  _collectPowerUp(item) {
    this.audio.playSfx('powerup');
    const cx = item.x + item.w * 0.5;
    const cy = item.y;
    if (item.type === 'mushroom_big') {
      if (this.player.power === 'small') this.player.setPower('big');
      this.score += 500;
      this.popups.spawn(cx, cy, 'SUPER!', '#ff8787');
      this.particles.burst(cx, cy, 12, '#ff8787');
    } else if (item.type === 'mushroom_speed') {
      this.player.speedBoostTimer = 8.0;
      this.score += 500;
      this.popups.spawn(cx, cy, 'SPEED UP!', '#3bc9db');
      this.particles.burst(cx, cy, 12, '#3bc9db');
    } else if (item.type === 'fire_flower') {
      this.player.setPower('fire');
      this.score += 750;
      this.popups.spawn(cx, cy, 'FIRE POWER!', '#ffa94d');
      this.particles.burst(cx, cy, 14, '#ffa94d');
    } else if (item.type === 'star') {
      this.player.starTimer = 9.0;
      this.score += 1000;
      this.popups.spawn(cx, cy, 'INVINCIBLE!', '#ffd43b');
      this.particles.burst(cx, cy, 16, '#ffd43b');
    } else if (item.type === 'one_up') {
      this.lives = Math.min(MAX_LIVES, this.lives + 1);
      this.score += 1000;
      this.popups.spawn(cx, cy, '1-UP!', '#69db7c');
      this.particles.burst(cx, cy, 14, '#69db7c');
    }
  }

  _handlePlayerEnemyCollision(enemy) {
    if (this.player.starTimer > 0) {
      this._damageEnemy(enemy, enemy.type === 'boss' ? 2 : 99, this.player.facing);
      return;
    }

    // Kick an idle thorn-turtle shell.
    if (enemy.type === 'thorn_turtle' && enemy.shellState === 'shell_idle') {
      const kickDir = this.player.x + this.player.w * 0.5 < enemy.x + enemy.w * 0.5 ? 1 : -1;
      enemy.shellState = 'shell_slide';
      enemy.vx = kickDir * 330;
      enemy.x += kickDir * 8;
      this.audio.playSfx('kick');
      this.score += 150;
      return;
    }

    if (isStompCollision(this.player, this.player.prevBottom, enemy)) {
      this.player.y = enemy.y - this.player.h;
      this.player.vy = this.input.held.jump ? PHYSICS.STOMP_HIGH_BOUNCE_VELOCITY : PHYSICS.STOMP_BOUNCE_VELOCITY;
      this.player.scaleX = 1.2;
      this.player.scaleY = 0.8;

      if (enemy.type === 'thorn_turtle' && enemy.shellState === 'walk') {
        enemy.shellState = 'shell_idle';
        enemy.vx = 0;
        enemy.h = 22;
        enemy.y += 10;
        this.audio.playSfx('stomp');
        this.score += 100;
        this.popups.spawn(enemy.x + 14, enemy.y, '+100');
      } else {
        this._damageEnemy(enemy, 1, this.player.facing);
      }
      return;
    }

    this._hurtPlayer();
  }

  _damageEnemy(enemy, dmg, hitDir) {
    if (enemy.type === 'boss' && enemy.invulnTimer > 0) return;

    enemy.hp -= dmg;
    enemy.hitFlash = 0.14;
    if (enemy.type === 'boss') {
      enemy.invulnTimer = 0.45;
      this.hitstopTimer = 0.055;
      this.audio.playSfx('boss_hit');
    } else {
      this.hitstopTimer = 0.035;
      this.audio.playSfx('stomp');
    }

    if (enemy.hp <= 0) {
      if (enemy.type === 'mushroom') {
        enemy.squash();
      } else {
        enemy.knockOut(hitDir);
      }
      const pts = enemy.type === 'boss' ? 2500 : enemy.type === 'guard' ? 400 : 200;
      this.score += pts;
      this.particles.burst(
        enemy.x + enemy.w * 0.5,
        enemy.y + enemy.h * 0.5,
        enemy.type === 'boss' ? 28 : 10,
        enemy.type === 'boss' ? '#ff6b35' : '#fff9db',
        enemy.type === 'boss' ? 240 : 140,
      );
      this.popups.spawn(enemy.x + enemy.w * 0.5, enemy.y, `+${pts}`, '#ffd43b');
    } else {
      this.particles.burst(enemy.x + enemy.w * 0.5, enemy.y + enemy.h * 0.5, 8, '#ffa94d');
    }
  }

  _checkHazards() {
    if (this.player.y > this.level.height + 24) return true;

    const p = this.player;
    const c0 = Math.max(0, Math.floor((p.x + 4) / TILE_SIZE));
    const c1 = Math.min(this.level.cols - 1, Math.floor((p.x + p.w - 4) / TILE_SIZE));
    const r0 = Math.max(0, Math.floor((p.y + 4) / TILE_SIZE));
    const r1 = Math.min(this.level.rows - 1, Math.floor((p.y + p.h - 2) / TILE_SIZE));

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const ch = this.grid[r][c];
        if (ch === 'L') return true;
        if (ch === '^' && p.y + p.h > r * TILE_SIZE + 12) return true;
      }
    }

    // Active Fire Jets
    for (const jet of this.level.fireJets) {
      const phase = (this.elapsedTime + jet.offset) % jet.period;
      if (phase >= jet.period * 0.55 && phase <= jet.period * 0.85) {
        const jBox = {
          x: jet.col * TILE_SIZE + 6,
          y: 10 * TILE_SIZE,
          w: 20,
          h: 6 * TILE_SIZE,
        };
        if (aabbIntersects(p, jBox)) return true;
      }
    }

    return false;
  }

  _hurtPlayer(instantFallOrLava = false) {
    if (!this.player.alive) return;
    if (this.player.y > this.level.height + 10) {
      this._killPlayer();
      return;
    }
    if (this.player.invulnTimer > 0 || this.player.starTimer > 0) {
      if (instantFallOrLava && this._isInLavaOrPit()) {
        this._killPlayer();
      }
      return;
    }

    if (instantFallOrLava && this._isInLavaOrPit()) {
      this._killPlayer();
      return;
    }

    if (this.player.power !== 'small') {
      this.player.setPower('small');
      this.player.invulnTimer = 1.6;
      this.player.hurtTimer = 0.28;
      this.player.vy = -260;
      this.hitstopTimer = 0.05;
      this.audio.playSfx('hurt');
      this.particles.burst(this.player.x + 12, this.player.y + 15, 10, '#ff8787');
      return;
    }

    this._killPlayer();
  }

  _isInLavaOrPit() {
    if (this.player.y > this.level.height) return true;
    const c = Math.floor((this.player.x + this.player.w * 0.5) / TILE_SIZE);
    const r = Math.floor((this.player.y + this.player.h - 2) / TILE_SIZE);
    return this.grid[r]?.[c] === 'L';
  }

  _killPlayer() {
    if (!this.player.alive) return;
    this.player.alive = false;
    this.player.vy = -520;
    this.player.vx = 0;
    this.lives = Math.max(0, this.lives - 1);
    this.deathDelayTimer = 1.2;
    this.audio.playSfx('hurt');
    this.particles.burst(this.player.x + 12, this.player.y + 15, 16, '#ff6b6b');
    this._syncHud();
  }

  _triggerVictory() {
    if (this.state === 'victory') return;
    this.state = 'victory';
    this.player.victory = true;
    this.player.vx = 0;
    const timeBonus = Math.max(0, Math.round(this.timeLeft) * 10);
    this.score += 1000 + timeBonus;

    this.saveData = recordLevelCompletion(this.saveData, this.currentWorldId, this.score, this.coins);
    saveGameData(this.saveData);
    window.dispatchEvent(new CustomEvent('pip:score', {
      detail: {
        world: this.currentWorldId,
        score: this.score,
        coins: this.coins,
        timeMs: Math.round(this.elapsedTime * 1000),
      },
    }));

    this.audio.stopMusic();
    this.audio.playSfx('win');
    this.fireworkTimer = 0.1;

    this.ui.showVictory({
      worldId: this.currentWorldId,
      worldCode: this.level.code,
      worldName: this.level.name,
      score: this.score,
      coins: this.coins,
      clearTime: this.elapsedTime,
      bestScore: this.saveData.bestScore,
    });
    this._syncHud();
  }

  _syncHud() {
    this.ui.updateHud({
      score: this.score,
      coins: this.coins,
      lives: this.lives,
      maxLives: MAX_LIVES,
      worldCode: this.level.code,
      worldName: this.level.name,
      timeLeft: this.timeLeft,
      power: this.player.power,
      starTimer: this.player.starTimer,
      speedTimer: this.player.speedBoostTimer,
    });
  }

  // --- RENDERING PIPELINE ---
  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const camX = Math.round(this.camera.x);
    const camY = Math.round(this.camera.y);

    // 1. Sky Gradient & Multi-layer Parallax Backdrop
    this._renderBackground(ctx, camX);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 2. Tilemap & Hazards
    this._renderTiles(ctx, camX);
    this._renderFireJets(ctx);
    this._renderMovingPlatforms(ctx);
    this._renderGoalAndCastle(ctx);

    // 3. Collectibles, Power-ups, Enemies, Player, Fireballs, Particles
    for (const c of this.coinsList) c.draw(ctx, this.sprites, this.globalTime);
    for (const item of this.powerUps) item.draw(ctx, this.sprites, this.globalTime);
    for (const enemy of this.enemies) enemy.draw(ctx, this.sprites);

    this.player.draw(ctx, this.sprites, this.globalTime);

    for (const fb of this.fireballs) fb.draw(ctx, this.globalTime);
    this.particles.draw(ctx);
    this.popups.draw(ctx);

    ctx.restore();
  }

  _renderBackground(ctx, camX) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEWPORT_HEIGHT);
    grad.addColorStop(0, this.level.skyTop);
    grad.addColorStop(1, this.level.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

    const theme = this.level.theme;

    if (theme === 'hills' || theme === 'forest') {
      // Drifting pixel clouds (parallax 0.2)
      const cloudScroll = camX * 0.2 + this.globalTime * 12;
      for (let i = 0; i < 9; i++) {
        const cx = ((i * 260 - cloudScroll) % (VIEWPORT_WIDTH + 280) + (VIEWPORT_WIDTH + 280)) % (VIEWPORT_WIDTH + 280) - 140;
        const cy = 54 + (i % 3) * 44;
        this._drawPixelCloud(ctx, cx, cy);
      }

      // Distant hills / canopy mounds (parallax 0.35)
      const hillColor = theme === 'hills' ? '#2b8a3e' : '#087f5b';
      const hillHi = theme === 'hills' ? '#40c057' : '#12b886';
      for (let i = -1; i < 7; i++) {
        const hx = i * 240 - ((camX * 0.35) % 240);
        ctx.fillStyle = hillColor;
        ctx.beginPath();
        ctx.arc(hx + 120, VIEWPORT_HEIGHT - 30, 120, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = hillHi;
        ctx.beginPath();
        ctx.arc(hx + 120, VIEWPORT_HEIGHT - 30, 108, Math.PI, Math.PI * 1.65);
        ctx.fill();
      }

      // Near trees, bushes / giant mushrooms (parallax 0.55)
      for (let i = -1; i < 8; i++) {
        const tx = i * 240 - ((camX * 0.55) % 240);
        if (theme === 'hills') {
          this._drawPixelTree(ctx, tx + 24, VIEWPORT_HEIGHT - 64);
          this._drawPixelBush(ctx, tx + 135, VIEWPORT_HEIGHT - 64);
        } else {
          this._drawGiantBgMushroom(ctx, tx + 40, VIEWPORT_HEIGHT - 64);
        }
      }
    } else if (theme === 'cave') {
      // Staggered rock shelves and crystal clusters create depth without striping the scene.
      for (let i = -1; i < 7; i++) {
        const sx = i * 220 - ((camX * 0.35) % 220);
        const variation = (i + 3) % 3;
        const ceilingDepth = 38 + variation * 18;
        const floorHeight = 82 + variation * 24;

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx + 24, 0, 54, ceilingDepth);
        ctx.fillRect(sx + 34, ceilingDepth - 8, 34, 18);
        ctx.fillRect(sx + 142, VIEWPORT_HEIGHT - floorHeight, 46, floorHeight);
        ctx.fillRect(sx + 132, VIEWPORT_HEIGHT - 48, 62, 48);

        const crystalX = sx + 96;
        const crystalY = 96 + variation * 42;
        ctx.fillStyle = '#364fc7';
        ctx.fillRect(crystalX + 4, crystalY, 12, 34);
        ctx.fillRect(crystalX, crystalY + 10, 20, 14);
        ctx.fillStyle = '#748ffc';
        ctx.fillRect(crystalX + 7, crystalY + 4, 4, 20);
      }
    } else {
      // Lava / Final Castle arches & flickering wall torches
      for (let i = -1; i < 7; i++) {
        const ax = i * 220 - ((camX * 0.4) % 220);
        ctx.fillStyle = theme === 'lava' ? '#3a1414' : '#25132e';
        ctx.fillRect(ax + 30, 70, 34, VIEWPORT_HEIGHT - 70);
        // Flickering torch
        const tx = ax + 115;
        const ty = 190;
        ctx.fillStyle = '#4a3527';
        ctx.fillRect(tx, ty, 8, 22);
        const flicker = Math.sin(this.globalTime * 18 + i) * 3;
        ctx.fillStyle = 'rgba(255, 146, 43, 0.22)';
        ctx.beginPath();
        ctx.arc(tx + 4, ty - 4, 24 + flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f76707';
        ctx.fillRect(tx - 2, ty - 10, 12, 12);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(tx + 1, ty - 12 - flicker * 0.4, 6, 8);
      }
    }
  }

  _drawPixelCloud(ctx, x, y) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.fillStyle = '#d0ebff';
    ctx.fillRect(rx + 8, ry + 18, 76, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rx + 12, ry + 10, 68, 20);
    ctx.fillRect(rx + 24, ry, 36, 16);
    ctx.fillRect(rx, ry + 16, 92, 12);
  }

  _drawPixelTree(ctx, x, groundY) {
    const rx = Math.round(x);
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(rx + 16, groundY - 46, 14, 46);
    ctx.fillStyle = '#1b6b2b';
    ctx.fillRect(rx, groundY - 82, 46, 42);
    ctx.fillStyle = '#2f9e44';
    ctx.fillRect(rx + 4, groundY - 88, 38, 34);
    ctx.fillStyle = '#69db7c';
    ctx.fillRect(rx + 10, groundY - 84, 18, 10);
  }

  _drawPixelBush(ctx, x, groundY) {
    const rx = Math.round(x);
    ctx.fillStyle = '#1b6b2b';
    ctx.fillRect(rx, groundY - 22, 52, 22);
    ctx.fillRect(rx + 10, groundY - 34, 32, 14);
    ctx.fillStyle = '#40c057';
    ctx.fillRect(rx + 4, groundY - 20, 44, 14);
    ctx.fillRect(rx + 14, groundY - 30, 24, 12);
    ctx.fillStyle = '#8ce99a';
    ctx.fillRect(rx + 18, groundY - 28, 10, 5);
  }

  _drawGiantBgMushroom(ctx, x, groundY) {
    const rx = Math.round(x);
    ctx.fillStyle = '#e9d8a6';
    ctx.fillRect(rx + 18, groundY - 66, 18, 66);
    ctx.fillStyle = '#ae2012';
    ctx.fillRect(rx, groundY - 90, 54, 28);
    ctx.fillStyle = '#fff9db';
    ctx.fillRect(rx + 8, groundY - 84, 10, 10);
    ctx.fillRect(rx + 32, groundY - 80, 12, 10);
  }

  _renderTiles(ctx, camX) {
    const theme = this.level.theme;
    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const endCol = Math.min(this.level.cols - 1, Math.ceil((camX + VIEWPORT_WIDTH) / TILE_SIZE) + 1);
    const qDim = Math.sin(this.globalTime * 5) < 0;

    for (let r = 0; r < this.level.rows; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const ch = this.grid[r][c];
        if (ch === '.' || ch === 'I') continue;

        const px = c * TILE_SIZE;
        let py = r * TILE_SIZE;

        if (ch === 'L') {
          this._drawLavaTile(ctx, px, py, c);
          continue;
        }

        const blockMeta = this.blocks.get(`${c},${r}`);
        if (blockMeta && blockMeta.bumpOffset) {
          py += Math.round(blockMeta.bumpOffset);
        }

        let tileImg = null;
        if (ch === 'G' || ch === '#' || ch === 'B' || ch === 'S' || ch === '=') {
          tileImg = this.sprites.tiles[`${theme}_${ch}`];
        } else if (ch === '?') {
          tileImg = this.sprites.tiles[qDim ? '?_dim' : '?'];
        } else {
          tileImg = this.sprites.tiles[ch];
        }

        if (tileImg) {
          ctx.drawImage(tileImg, px, py);
        }
      }
    }
  }

  _drawLavaTile(ctx, px, py, col) {
    const wave = Math.round(Math.sin(this.globalTime * 5 + col * 0.9) * 3);
    ctx.fillStyle = '#d9480f';
    ctx.fillRect(px, py + 4 + wave, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#ff922b';
    ctx.fillRect(px, py + 4 + wave, TILE_SIZE, 6);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(px + 4, py + 5 + wave, 10, 3);
    ctx.fillRect(px + 20, py + 6 + wave, 8, 2);
  }

  _renderFireJets(ctx) {
    for (const jet of this.level.fireJets) {
      const phase = (this.elapsedTime + jet.offset) % jet.period;
      const x = jet.col * TILE_SIZE;
      // Telegraph glow before eruption
      if (phase >= jet.period * 0.35 && phase < jet.period * 0.55) {
        ctx.fillStyle = 'rgba(255, 212, 59, 0.7)';
        ctx.fillRect(x + 4, 15 * TILE_SIZE - 8, 24, 8);
      } else if (phase >= jet.period * 0.55 && phase <= jet.period * 0.85) {
        const flicker = Math.sin(this.globalTime * 30) * 4;
        ctx.fillStyle = '#e03131';
        ctx.fillRect(x + 6, 10 * TILE_SIZE, 20, 6 * TILE_SIZE);
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(x + 10 + flicker * 0.25, 10 * TILE_SIZE + 4, 12, 6 * TILE_SIZE - 8);
      }
    }
  }

  _renderMovingPlatforms(ctx) {
    for (const plat of this.movingPlatforms) {
      const px = Math.round(plat.x);
      const py = Math.round(plat.y);
      ctx.fillStyle = '#1b1106';
      ctx.fillRect(px, py, plat.w, plat.h);
      ctx.fillStyle = '#f08c00';
      ctx.fillRect(px + 2, py + 2, plat.w - 4, plat.h - 4);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(px + 2, py + 2, plat.w - 4, 3);
    }
  }

  _renderGoalAndCastle(ctx) {
    const gx = this.level.goalX;
    const groundY = this.level.goalRow * TILE_SIZE;
    const bossBlocking = this.boss && this.boss.alive;

    // Flagpole
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(gx + 12, groundY - 220, 8, 220);
    ctx.fillStyle = '#f1f3f5';
    ctx.fillRect(gx + 14, groundY - 218, 4, 216);

    // Finial orb
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.arc(gx + 16, groundY - 224, 9, 0, Math.PI * 2);
    ctx.fill();

    // Flag banner
    const wave = Math.sin(this.globalTime * 6) * 2;
    ctx.fillStyle = bossBlocking ? '#868e96' : '#e03131';
    ctx.fillRect(gx + 18, groundY - 208, 36, 22 + wave * 0.4);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(gx + 26, groundY - 202, 10, 10);

    // Castle beside flagpole
    const cx = gx + 76;
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(cx, groundY - 128, 128, 128);
    ctx.fillStyle = '#868e96';
    ctx.fillRect(cx + 3, groundY - 125, 122, 125);
    // Battlements
    for (let bx = 0; bx < 128; bx += 26) {
      ctx.fillStyle = '#495057';
      ctx.fillRect(cx + bx + 2, groundY - 142, 16, 16);
    }
    // Castle Gate Door
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(cx + 42, groundY - 68, 44, 68);
    ctx.fillStyle = bossBlocking ? '#e03131' : '#2b180e';
    ctx.fillRect(cx + 46, groundY - 64, 36, 64);

    if (bossBlocking) {
      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 10px "Press Start 2P", monospace';
      ctx.fillText('DEFEAT BOSS', gx - 20, groundY - 242);
    }
  }
}
