/**
 * AABB collision detection and tilemap resolution helpers.
 */

import { TILE_SIZE, PHYSICS } from './physics.js';

export const SOLID_TILES = new Set([
  '#', // Ground dirt
  'G', // Grass top
  'B', // Brick
  '?', // Question block
  'U', // Used block
  'P', // Pipe body
  'T', // Pipe top
  'S', // Stone / Castle block
  'C', // Crystal stone
  'H', // Hidden block (once revealed)
]);

export const ONE_WAY_TILES = new Set([
  '=', // Bridge / mushroom cap one-way platform
]);

export function aabbIntersects(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function isStompCollision(player, prevBottom, enemy) {
  if (player.vy < 0) return false;
  const enemyTop = enemy.y;
  const stompMargin = Math.max(12, enemy.h * 0.45);
  return prevBottom <= enemyTop + stompMargin;
}

export function getTileAt(grid, col, row) {
  if (row < 0 || row >= grid.length) return '.';
  const line = grid[row];
  if (col < 0 || col >= line.length) return '#'; // Solid world side walls
  return line[col];
}

export function isTileSolid(ch, revealedSet, col, row) {
  if (SOLID_TILES.has(ch)) return true;
  if (ch === 'I' && revealedSet && revealedSet.has(`${col},${row}`)) return true;
  return false;
}

/**
 * Resolve horizontal AABB collisions against solid tiles.
 */
export function resolveTileCollisionsX(entity, grid, revealedSet = null) {
  const hitWall = { left: false, right: false };
  const startRow = Math.max(0, Math.floor((entity.y + 2) / TILE_SIZE));
  const endRow = Math.min(grid.length - 1, Math.floor((entity.y + entity.h - 2) / TILE_SIZE));

  if (entity.vx > 0) {
    const rightCol = Math.floor((entity.x + entity.w) / TILE_SIZE);
    for (let r = startRow; r <= endRow; r++) {
      const ch = getTileAt(grid, rightCol, r);
      if (isTileSolid(ch, revealedSet, rightCol, r)) {
        entity.x = rightCol * TILE_SIZE - entity.w;
        entity.vx = 0;
        hitWall.right = true;
        break;
      }
    }
  } else if (entity.vx < 0) {
    const leftCol = Math.floor(entity.x / TILE_SIZE);
    for (let r = startRow; r <= endRow; r++) {
      const ch = getTileAt(grid, leftCol, r);
      if (isTileSolid(ch, revealedSet, leftCol, r)) {
        entity.x = (leftCol + 1) * TILE_SIZE;
        entity.vx = 0;
        hitWall.left = true;
        break;
      }
    }
  }
  return hitWall;
}

/**
 * Resolve vertical AABB collisions against solid tiles and one-way platforms.
 * Returns any bumped block coordinates { col, row, tile } when hitting from below.
 */
export function resolveTileCollisionsY(entity, prevY, grid, revealedSet = null, movingPlatforms = []) {
  const result = {
    grounded: false,
    bumpedBlock: null,
    ridingPlatform: null,
  };

  const startCol = Math.max(0, Math.floor((entity.x + 3) / TILE_SIZE));
  const endCol = Math.floor((entity.x + entity.w - 3) / TILE_SIZE);

  if (entity.vy >= 0) {
    const bottomRow = Math.floor((entity.y + entity.h) / TILE_SIZE);
    const prevBottom = prevY + entity.h;
    for (let c = startCol; c <= endCol; c++) {
      const ch = getTileAt(grid, c, bottomRow);
      if (isTileSolid(ch, revealedSet, c, bottomRow)) {
        entity.y = bottomRow * TILE_SIZE - entity.h;
        entity.vy = 0;
        result.grounded = true;
        break;
      }
      if (ONE_WAY_TILES.has(ch)) {
        const platTop = bottomRow * TILE_SIZE;
        if (prevBottom <= platTop + 8) {
          entity.y = platTop - entity.h;
          entity.vy = 0;
          result.grounded = true;
          break;
        }
      }
    }

    // Moving platforms check
    if (!result.grounded && movingPlatforms.length > 0) {
      for (const plat of movingPlatforms) {
        const horizOverlap = entity.x + entity.w - 3 > plat.x && entity.x + 3 < plat.x + plat.w;
        if (
          horizOverlap &&
          prevBottom <= plat.y + 10 &&
          entity.y + entity.h >= plat.y
        ) {
          entity.y = plat.y - entity.h;
          entity.vy = 0;
          result.grounded = true;
          result.ridingPlatform = plat;
          break;
        }
      }
    }
  } else if (entity.vy < 0) {
    const topRow = Math.floor(entity.y / TILE_SIZE);
    // Check center-most column first for accurate block bumping
    const centerCol = Math.floor((entity.x + entity.w * 0.5) / TILE_SIZE);
    const orderedCols = [centerCol];
    for (let c = startCol; c <= endCol; c++) {
      if (c !== centerCol) orderedCols.push(c);
    }

    for (const c of orderedCols) {
      const ch = getTileAt(grid, c, topRow);
      // Hidden invisible bonus blocks ('I') trigger when bumped from below
      if (ch === 'I' && (!revealedSet || !revealedSet.has(`${c},${topRow}`))) {
        entity.y = (topRow + 1) * TILE_SIZE;
        entity.vy = PHYSICS.BLOCK_BUMP_VELOCITY;
        result.bumpedBlock = { col: c, row: topRow, tile: ch };
        break;
      }
      if (isTileSolid(ch, revealedSet, c, topRow)) {
        entity.y = (topRow + 1) * TILE_SIZE;
        entity.vy = PHYSICS.BLOCK_BUMP_VELOCITY;
        result.bumpedBlock = { col: c, row: topRow, tile: ch };
        break;
      }
    }
  }

  return result;
}
