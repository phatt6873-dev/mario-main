import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TILE_SIZE,
  PHYSICS,
  clampDeltaTime,
  stepHorizontalVelocity,
  applyGravityAndClamp,
  applyVariableJumpCut,
} from '../js/physics.js';
import {
  aabbIntersects,
  isStompCollision,
  resolveTileCollisionsX,
  resolveTileCollisionsY,
} from '../js/collision.js';
import { createLevel, WORLD_METADATA } from '../js/level.js';
import {
  DEFAULT_SAVE_DATA,
  loadSaveData,
  saveGameData,
  recordLevelCompletion,
  resetSaveData,
} from '../js/storage.js';
import { Camera } from '../js/camera.js';
import { Player } from '../js/player.js';

test('clampDeltaTime caps large frame spikes to 0.05s and rejects negatives', () => {
  assert.equal(clampDeltaTime(0.016), 0.016);
  assert.equal(clampDeltaTime(1.5), 0.05);
  assert.equal(clampDeltaTime(-0.2), 0);
  assert.equal(clampDeltaTime(Number.NaN), 0);
});

test('horizontal acceleration, speed boost, and friction behave deterministically', () => {
  const vx1 = stepHorizontalVelocity({
    vx: 0,
    moveDir: 1,
    isRunning: false,
    isGrounded: true,
    dt: 0.05,
  });
  assert.ok(vx1 > 0 && vx1 <= PHYSICS.WALK_MAX_SPEED);

  const vxBoosted = stepHorizontalVelocity({
    vx: 300,
    moveDir: 1,
    isRunning: true,
    isGrounded: true,
    speedBoostTimer: 5,
    dt: 0.2,
  });
  assert.ok(vxBoosted > PHYSICS.RUN_MAX_SPEED);

  const vxStopped = stepHorizontalVelocity({
    vx: 20,
    moveDir: 0,
    isRunning: false,
    isGrounded: true,
    dt: 0.05,
  });
  assert.equal(vxStopped, 0);
});

test('gravity clamps at MAX_FALL_SPEED and variable jump cut shortens upward arc', () => {
  const vyMax = applyGravityAndClamp(PHYSICS.MAX_FALL_SPEED, 0.05);
  assert.equal(vyMax, PHYSICS.MAX_FALL_SPEED);

  const vyCut = applyVariableJumpCut(-400, false);
  assert.equal(vyCut, -400 * PHYSICS.VARIABLE_JUMP_CUT);

  const fullJumpHeight = (PHYSICS.JUMP_VELOCITY * PHYSICS.JUMP_VELOCITY) /
    (2 * PHYSICS.GRAVITY);
  assert.ok(fullJumpHeight >= 5 * TILE_SIZE, 'full jump should reach at least five tiles');
});

test('AABB collision & stomp detection separate top stomps from side hits', () => {
  const player = { x: 100, y: 100, w: 24, h: 30, vy: 220 };
  const enemy = { x: 104, y: 120, w: 28, h: 28 };
  assert.equal(aabbIntersects(player, enemy), true);
  assert.equal(isStompCollision(player, 118, enemy), true);
  assert.equal(isStompCollision({ ...player, vy: -50 }, 118, enemy), false);
  assert.equal(isStompCollision(player, 145, enemy), false);
});

test('tilemap X and Y collision prevents wall penetration and detects block bumps from below', () => {
  const grid = [
    '..........',
    '..........',
    '..B?......',
    '..........',
    'GGGGGGGGGG',
  ];

  // Test landing on ground row 4 (y = 128)
  const falling = { x: 32, y: 105, w: 24, h: 30, vx: 0, vy: 200 };
  const resY = resolveTileCollisionsY(falling, 95, grid);
  assert.equal(resY.grounded, true);
  assert.equal(falling.y, 4 * TILE_SIZE - 30);

  // Test bumping ? block at col 3, row 2 (y = 64..96) from below
  const jumping = { x: 3 * TILE_SIZE + 2, y: 92, w: 24, h: 30, vx: 0, vy: -300 };
  const bumpRes = resolveTileCollisionsY(jumping, 102, grid);
  assert.deepEqual(bumpRes.bumpedBlock, { col: 3, row: 2, tile: '?' });
  assert.equal(jumping.y, 3 * TILE_SIZE);
  assert.equal(jumping.vy, PHYSICS.BLOCK_BUMP_VELOCITY);

  const breakGrid = ['.....', '..B..', '.....', '.....', 'GGGGG'];
  const breaker = { x: 2 * TILE_SIZE + 4, y: 50, w: 24, h: 30, vx: 0, vy: -200 };
  const breakRes = resolveTileCollisionsY(breaker, 60, breakGrid);
  assert.deepEqual(breakRes.bumpedBlock, { col: 2, row: 1, tile: 'B' });
  breakGrid[1] = '.....';

  let landed = false;
  for (let frame = 0; frame < 30 && !landed; frame++) {
    const prevY = breaker.y;
    breaker.vy = applyGravityAndClamp(breaker.vy, 1 / 60);
    breaker.y += breaker.vy / 60;
    landed = resolveTileCollisionsY(breaker, prevY, breakGrid).grounded;
  }
  assert.equal(landed, true);
  assert.equal(breaker.y, 4 * TILE_SIZE - breaker.h);

  // Test wall pushout on X
  const wallGrid = ['....', '.S..', '....'];
  const runner = { x: 12, y: 32, w: 24, h: 30, vx: 120 };
  const hit = resolveTileCollisionsX(runner, wallGrid);
  assert.equal(hit.right, true);
  assert.equal(runner.x, TILE_SIZE - 24);
});

test('player collision uses the mutable grid after a brick is broken', () => {
  const player = new Player(2 * TILE_SIZE + 4, 2);
  const input = {
    held: { right: false, left: false, run: false, jump: false },
    consumeEdge: () => false,
  };
  const originalGrid = ['.....', '..B..', '.....', 'GGGGG'];
  const mutableGrid = ['.....', '.....', '.....', 'GGGGG'];

  player.update(1 / 60, input, { width: 5 * TILE_SIZE, grid: originalGrid }, mutableGrid, null, [], {});

  assert.equal(player.grounded, false);
  assert.ok(player.y > 2);
  assert.equal(originalGrid[1][2], 'B');
});

test('all 5 worlds load cleanly with safe spawn, goal, enemies, and boss on worlds 4 & 5', () => {
  assert.equal(WORLD_METADATA.length, 5);
  for (let id = 1; id <= 5; id++) {
    const lvl = createLevel(id);
    assert.equal(lvl.id, id);
    assert.ok(lvl.cols >= 140, `World ${id} should be multi-screen wide`);
    assert.ok(lvl.goalX > lvl.spawn.x + 2000);
    assert.ok(lvl.enemies.length >= 7);
    assert.ok(lvl.initialCoins.length >= 10);
    if (id >= 4) {
      assert.ok(lvl.boss !== null, `World ${id} must have a boss`);
    }
  }
});

test('world 3 cave has a broken ceiling and no floor gap wider than five tiles', () => {
  const level = createLevel(3);
  assert.ok(level.grid[0].includes('.'));

  let gap = 0;
  let widestGap = 0;
  for (const tile of level.grid[15]) {
    if (tile === '.') {
      gap++;
      widestGap = Math.max(widestGap, gap);
    } else {
      gap = 0;
    }
  }
  assert.ok(widestGap <= 5, `Cave floor gap is too wide: ${widestGap} tiles`);
});

test('camera clamps strictly within level boundaries', () => {
  const cam = new Camera(960, 540);
  cam.configure(3200, 544);
  cam.snapTo(-500, -100);
  assert.equal(cam.x, 0);
  assert.equal(cam.y, 0);
  cam.snapTo(9999, 9999);
  assert.equal(cam.x, 3200 - 960);
  assert.equal(cam.y, 544 - 540);
});

test('storage saves, loads, unlocks worlds, and resets cleanly', () => {
  const mem = new Map<string, string>();
  const mockStore = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
  };

  let data = loadSaveData(mockStore);
  assert.equal(data.unlockedWorlds, 1);
  assert.equal(data.bestScore, 0);

  data = recordLevelCompletion(data, 1, 4500, 18);
  saveGameData(data, mockStore);

  const reloaded = loadSaveData(mockStore);
  assert.equal(reloaded.unlockedWorlds, 2);
  assert.equal(reloaded.bestScore, 4500);
  assert.equal(reloaded.totalCoins, 18);
  assert.equal(reloaded.worldBestScores[1], 4500);

  const reset = resetSaveData(mockStore);
  assert.deepEqual(reset, DEFAULT_SAVE_DATA);
});

test('storage sanitizes malformed saved values and settings', () => {
  const mem = new Map<string, string>();
  mem.set(
    'super_pip_pixel_kingdom_v1',
    JSON.stringify({
      unlockedWorlds: 99,
      bestScore: -100,
      totalCoins: 'not-a-number',
      worldBestScores: { 1: -20, 2: '350', 5: null },
      settings: {
        musicOn: false,
        sfxOn: 'invalid',
        musicVolume: 5,
        sfxVolume: -2,
        touchMode: 'unknown',
      },
    }),
  );
  const data = loadSaveData({
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: () => {},
  });

  assert.equal(data.unlockedWorlds, 5);
  assert.equal(data.bestScore, 0);
  assert.equal(data.totalCoins, 0);
  assert.equal(data.worldBestScores[1], 0);
  assert.equal(data.worldBestScores[2], 350);
  assert.equal(data.worldBestScores[5], 0);
  assert.equal(data.settings.musicOn, false);
  assert.equal(data.settings.sfxOn, true);
  assert.equal(data.settings.musicVolume, 1);
  assert.equal(data.settings.sfxVolume, 0);
  assert.equal(data.settings.touchMode, 'auto');
});
