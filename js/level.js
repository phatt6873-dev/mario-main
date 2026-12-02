/**
 * 5 Hand-Crafted Multi-Screen Worlds with Parallax Themes, Items, Enemies, Moving Platforms & Bosses.
 * Tile Legend:
 *  . = air        G = grass/surface   # = dirt/earth     B = breakable brick
 *  ? = coin ?     M = big mushroom ?  F = fire flower ?  V = speed mushroom ?
 *  * = star ?     1 = 1-up ?          I = hidden 1-up    S = stone block
 *  C = crystal    = = one-way bridge  P = pipe body      T = pipe top
 *  o = coin       L = lava pool       ^ = spikes         X = flagpole / goal
 */

import { TILE_SIZE } from './physics.js';

const ROWS = 17;

function buildEmptyGrid(cols) {
  return Array.from({ length: ROWS }, () => Array(cols).fill('.'));
}

function fillRect(grid, c0, r0, w, h, ch) {
  for (let r = r0; r < r0 + h; r++) {
    if (r < 0 || r >= ROWS) continue;
    for (let c = c0; c < c0 + w; c++) {
      if (c < 0 || c >= grid[0].length) continue;
      grid[r][c] = ch;
    }
  }
}

function addGround(grid, c0, c1, topRow = 15, topCh = 'G', bodyCh = '#') {
  for (let c = c0; c <= c1; c++) {
    if (c < 0 || c >= grid[0].length) continue;
    grid[topRow][c] = topCh;
    for (let r = topRow + 1; r < ROWS; r++) {
      grid[r][c] = bodyCh;
    }
  }
}

function addPipe(grid, col, height = 2, groundRow = 15) {
  const topRow = groundRow - height;
  if (topRow < 0) return;
  grid[topRow][col] = 'T';
  for (let r = topRow + 1; r < groundRow; r++) {
    grid[r][col] = 'P';
  }
}

function addStairs(grid, startCol, height, dir = 1, groundRow = 15, ch = 'S') {
  for (let step = 0; step < height; step++) {
    const col = startCol + step * dir;
    const h = step + 1;
    fillRect(grid, col, groundRow - h, 1, h, ch);
  }
}

function addCoinArc(grid, startCol, peakRow, count) {
  for (let i = 0; i < count; i++) {
    const offset = Math.round(Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 1.5);
    const r = peakRow + (1 - offset);
    if (r >= 1 && r < ROWS - 2 && startCol + i < grid[0].length) {
      grid[r][startCol + i] = 'o';
    }
  }
}

function addLava(grid, c0, c1, row = 16) {
  for (let c = c0; c <= c1; c++) {
    if (c >= 0 && c < grid[0].length) {
      grid[row][c] = 'L';
    }
  }
}

function finalizeLevel(raw) {
  const cols = raw.cols;
  const gridStrings = raw.grid.map((row) => row.join(''));
  const coins = [];
  const blocks = new Map();
  let goalCol = cols - 10;

  // Replace item-bearing '?' variants into standard '?' with reward metadata
  const parsedGrid = gridStrings.map((line, r) => {
    let out = '';
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === 'o') {
        coins.push({ x: c * TILE_SIZE + 6, y: r * TILE_SIZE + 6 });
        out += '.';
      } else if (ch === '?' || ch === 'M' || ch === 'F' || ch === 'V' || ch === '*' || ch === '1') {
        const rewardMap = {
          '?': 'coin',
          M: 'mushroom_big',
          F: 'fire_flower',
          V: 'mushroom_speed',
          '*': 'star',
          '1': 'one_up',
        };
        blocks.set(`${c},${r}`, { reward: rewardMap[ch], used: false, bumpOffset: 0 });
        out += '?';
      } else if (ch === 'I') {
        blocks.set(`${c},${r}`, { reward: 'one_up', used: false, bumpOffset: 0, hidden: true });
        out += 'I';
      } else if (ch === 'X') {
        goalCol = c;
        out += '.';
      } else {
        out += ch;
      }
    }
    return out;
  });

  return {
    id: raw.id,
    code: raw.code,
    name: raw.name,
    theme: raw.theme,
    music: raw.music,
    timeLimit: raw.timeLimit,
    cols,
    rows: ROWS,
    width: cols * TILE_SIZE,
    height: ROWS * TILE_SIZE,
    spawn: { x: 3 * TILE_SIZE, y: 15 * TILE_SIZE - 30 },
    goalX: goalCol * TILE_SIZE,
    goalRow: raw.goalRow ?? 15,
    grid: parsedGrid,
    initialCoins: coins,
    initialBlocks: blocks,
    enemies: raw.enemies,
    movingPlatforms: raw.movingPlatforms || [],
    fireJets: raw.fireJets || [],
    boss: raw.boss || null,
    skyTop: raw.skyTop,
    skyBottom: raw.skyBottom,
  };
}

function createWorld1() {
  const cols = 145;
  const g = buildEmptyGrid(cols);
  addGround(g, 0, 34);
  addGround(g, 38, 66);
  addGround(g, 70, 108);
  addGround(g, 111, cols - 1);

  // Opening ? & brick showcase (safe opening 0..10)
  g[11][13] = '?';
  fillRect(g, 17, 11, 5, 1, 'B');
  g[11][18] = 'M';
  g[11][20] = '?';
  g[7][19] = '?';
  addCoinArc(g, 17, 9, 5);

  // Pipes
  addPipe(g, 26, 2);
  addPipe(g, 33, 3);
  addPipe(g, 46, 3);
  addPipe(g, 58, 2);

  // Mid-section bricks & Fire Flower
  fillRect(g, 41, 11, 3, 1, 'B');
  g[11][42] = 'F';
  fillRect(g, 49, 8, 5, 1, 'B');
  addCoinArc(g, 49, 6, 5);

  // Elevated plateau & Speed Mushroom
  fillRect(g, 62, 11, 4, 1, 'B');
  g[11][64] = 'V';
  addCoinArc(g, 66, 9, 4);

  // Starman alcove & pipe gauntlet
  fillRect(g, 76, 11, 5, 1, 'B');
  g[11][78] = '*';
  g[7][78] = 'I';
  addPipe(g, 88, 2);
  addPipe(g, 95, 3);
  fillRect(g, 99, 10, 4, 1, '=');
  addCoinArc(g, 99, 8, 4);

  // Final stairs to Flagpole
  addStairs(g, 118, 5, 1);
  g[14][130] = 'X';

  return finalizeLevel({
    id: 1,
    code: '1-1',
    name: 'GREEN HILLS',
    theme: 'hills',
    music: 'overworld',
    timeLimit: 300,
    cols,
    grid: g,
    skyTop: '#1c7ed6',
    skyBottom: '#74c0fc',
    enemies: [
      { type: 'mushroom', col: 19, row: 14 },
      { type: 'mushroom', col: 29, row: 14 },
      { type: 'thorn_turtle', col: 42, row: 14 },
      { type: 'mushroom', col: 52, row: 7 },
      { type: 'mushroom', col: 63, row: 14 },
      { type: 'thorn_turtle', col: 82, row: 14 },
      { type: 'mushroom', col: 91, row: 14 },
      { type: 'mushroom', col: 103, row: 14 },
      { type: 'thorn_turtle', col: 114, row: 14 },
    ],
  });
}

function createWorld2() {
  const cols = 155;
  const g = buildEmptyGrid(cols);
  addGround(g, 0, 26);
  addGround(g, 30, 56);
  addGround(g, 61, 95);
  addGround(g, 100, 126);
  addGround(g, 130, cols - 1);

  // Giant mushroom canopy platforms (=)
  fillRect(g, 14, 11, 5, 1, '=');
  g[7][16] = 'M';
  addCoinArc(g, 14, 9, 5);

  fillRect(g, 21, 8, 5, 1, '=');
  addCoinArc(g, 21, 6, 5);

  // Gap crossings with elevated canopies
  fillRect(g, 26, 12, 4, 1, '=');
  fillRect(g, 33, 11, 4, 1, 'B');
  g[11][35] = 'V';
  fillRect(g, 40, 8, 6, 1, '=');
  g[8][42] = 'F';
  addCoinArc(g, 40, 6, 6);

  // Secret upper canopy skyway
  fillRect(g, 51, 11, 5, 1, '=');
  fillRect(g, 57, 8, 6, 1, '=');
  fillRect(g, 65, 5, 8, 1, '=');
  addCoinArc(g, 66, 3, 6);
  g[5][70] = '*';

  // Forest ground bricks + pipes
  addPipe(g, 48, 2);
  addPipe(g, 76, 3);
  fillRect(g, 82, 11, 5, 1, 'B');
  g[11][84] = '?';
  g[7][84] = '1';

  fillRect(g, 95, 12, 5, 1, '=');
  fillRect(g, 106, 10, 6, 1, '=');
  addCoinArc(g, 106, 8, 6);
  fillRect(g, 118, 11, 4, 1, 'B');
  g[11][120] = 'F';

  addStairs(g, 135, 5, 1);
  g[14][146] = 'X';

  return finalizeLevel({
    id: 2,
    code: '2-1',
    name: 'MUSHROOM FOREST',
    theme: 'forest',
    music: 'overworld',
    timeLimit: 320,
    cols,
    grid: g,
    skyTop: '#0b7285',
    skyBottom: '#66d9e8',
    enemies: [
      { type: 'mushroom', col: 16, row: 14 },
      { type: 'flyer', col: 28, row: 9 },
      { type: 'thorn_turtle', col: 37, row: 14 },
      { type: 'flyer', col: 58, row: 11 },
      { type: 'mushroom', col: 68, row: 14 },
      { type: 'thorn_turtle', col: 80, row: 14 },
      { type: 'flyer', col: 97, row: 9 },
      { type: 'mushroom', col: 109, row: 14 },
      { type: 'flyer', col: 128, row: 10 },
      { type: 'thorn_turtle', col: 132, row: 14 },
    ],
  });
}

function createWorld3() {
  const cols = 165;
  const g = buildEmptyGrid(cols);
  // Broken ceiling shelves and stalactites leave open space above the route.
  fillRect(g, 0, 0, 8, 2, 'C');
  fillRect(g, 12, 0, 7, 2, 'S');
  fillRect(g, 13, 2, 5, 1, 'S');
  fillRect(g, 15, 3, 2, 1, 'S');
  fillRect(g, 24, 0, 8, 2, 'C');
  fillRect(g, 39, 0, 8, 2, 'S');
  fillRect(g, 40, 2, 6, 1, 'S');
  fillRect(g, 42, 3, 2, 1, 'S');
  fillRect(g, 54, 0, 10, 2, 'C');
  fillRect(g, 70, 0, 7, 2, 'S');
  fillRect(g, 71, 2, 5, 1, 'S');
  fillRect(g, 73, 3, 2, 1, 'S');
  fillRect(g, 84, 0, 9, 2, 'C');
  fillRect(g, 101, 0, 8, 2, 'S');
  fillRect(g, 102, 2, 6, 1, 'S');
  fillRect(g, 104, 3, 2, 1, 'S');
  fillRect(g, 117, 0, 9, 2, 'C');
  fillRect(g, 134, 0, 8, 2, 'S');
  fillRect(g, 135, 2, 6, 1, 'S');
  fillRect(g, 137, 3, 2, 1, 'S');
  fillRect(g, 150, 0, 8, 2, 'C');
  fillRect(g, 161, 0, 4, 2, 'C');
  fillRect(g, 5, 2, 2, 2, 'C');
  fillRect(g, 28, 2, 2, 2, 'C');
  fillRect(g, 57, 2, 3, 3, 'C');
  fillRect(g, 87, 2, 2, 3, 'C');
  fillRect(g, 120, 2, 2, 3, 'C');
  fillRect(g, 153, 2, 3, 3, 'C');

  // Short floor sections are connected by low bridges or moving lifts.
  addGround(g, 0, 23, 15, 'C', 'S');
  addGround(g, 29, 53, 15, 'C', 'S');
  addGround(g, 59, 83, 15, 'C', 'S');
  addGround(g, 88, 112, 15, 'C', 'S');
  addGround(g, 118, 142, 15, 'C', 'S');
  addGround(g, 147, cols - 1, 15, 'C', 'S');
  fillRect(g, 24, 15, 5, 1, '=');
  fillRect(g, 84, 15, 4, 1, '=');
  fillRect(g, 143, 15, 4, 1, '=');

  // Crystal ledges and rewards sit close enough to reach from the cave floor.
  fillRect(g, 10, 11, 4, 1, 'S');
  g[11][11] = 'M';
  g[11][12] = '?';
  fillRect(g, 15, 12, 7, 1, '=');
  fillRect(g, 17, 14, 3, 1, '^');
  addCoinArc(g, 16, 10, 5);

  fillRect(g, 37, 11, 5, 1, 'C');
  g[11][39] = 'F';
  fillRect(g, 43, 14, 3, 1, '^');
  fillRect(g, 42, 12, 5, 1, '=');
  addCoinArc(g, 37, 9, 5);

  addCoinArc(g, 52, 10, 6);
  fillRect(g, 70, 11, 4, 1, 'C');
  g[11][71] = 'V';
  addCoinArc(g, 69, 9, 5);

  fillRect(g, 94, 11, 6, 1, 'S');
  g[11][96] = '*';
  fillRect(g, 98, 14, 3, 1, '^');
  fillRect(g, 96, 12, 6, 1, '=');
  addCoinArc(g, 92, 9, 5);

  fillRect(g, 124, 11, 5, 1, 'C');
  g[11][126] = '1';
  addCoinArc(g, 130, 9, 5);

  addStairs(g, 150, 3, 1, 15, 'S');
  g[14][159] = 'X';

  return finalizeLevel({
    id: 3,
    code: '3-1',
    name: 'UNDERGROUND CAVE',
    theme: 'cave',
    music: 'cave',
    timeLimit: 340,
    cols,
    grid: g,
    skyTop: '#0f172a',
    skyBottom: '#1e293b',
    movingPlatforms: [
      { x: 54 * TILE_SIZE, y: 15 * TILE_SIZE, w: 96, h: 16, minX: 53 * TILE_SIZE, maxX: 60 * TILE_SIZE, vx: 70, vy: 0 },
      { x: 113 * TILE_SIZE, y: 15 * TILE_SIZE, w: 96, h: 16, minX: 112 * TILE_SIZE, maxX: 119 * TILE_SIZE, vx: 80, vy: 0 },
    ],
    enemies: [
      { type: 'mushroom', col: 13, row: 14 },
      { type: 'guard', col: 34, row: 14 },
      { type: 'flyer', col: 48, row: 9 },
      { type: 'guard', col: 68, row: 14 },
      { type: 'flyer', col: 91, row: 10 },
      { type: 'thorn_turtle', col: 128, row: 14 },
      { type: 'guard', col: 154, row: 14 },
      { type: 'flyer', col: 137, row: 9 },
    ],
  });
}

function createWorld4() {
  const cols = 172;
  const g = buildEmptyGrid(cols);
  fillRect(g, 0, 0, cols, 2, 'S');

  addGround(g, 0, 22, 15, 'S', 'S');
  addLava(g, 23, 35);
  addGround(g, 36, 62, 15, 'S', 'S');
  addLava(g, 63, 76);
  addGround(g, 77, 108, 15, 'S', 'S');
  addLava(g, 109, 122);
  // Boss arena floor (cols 123..162)
  addGround(g, 123, cols - 1, 15, 'S', 'S');

  // Opening power-ups
  fillRect(g, 13, 11, 4, 1, 'B');
  g[11][14] = 'M';
  g[11][16] = 'F';

  // Lava bridge 1
  fillRect(g, 24, 12, 10, 1, '=');
  addCoinArc(g, 26, 10, 6);

  // Fortress obstacles
  fillRect(g, 42, 11, 5, 1, 'S');
  g[11][44] = 'V';
  fillRect(g, 51, 14, 3, 1, '^');
  fillRect(g, 50, 10, 5, 1, '=');

  // Lava bridge 2 + moving platform
  fillRect(g, 64, 12, 4, 1, '=');
  // Moving platform covers 69..75

  // Castle hallway
  fillRect(g, 83, 11, 6, 1, 'B');
  g[11][85] = 'F';
  g[11][87] = '?';
  fillRect(g, 95, 9, 5, 1, '=');
  addCoinArc(g, 95, 7, 5);

  // Boss Arena boundaries & platforms
  fillRect(g, 124, 10, 3, 1, '=');
  fillRect(g, 149, 10, 3, 1, '=');
  g[11][125] = 'F';

  g[14][161] = 'X';

  return finalizeLevel({
    id: 4,
    code: '4-1',
    name: 'LAVA CASTLE',
    theme: 'lava',
    music: 'castle',
    timeLimit: 360,
    cols,
    grid: g,
    skyTop: '#240b0b',
    skyBottom: '#6e1d14',
    movingPlatforms: [
      { x: 70 * TILE_SIZE, y: 12 * TILE_SIZE, w: 96, h: 16, minX: 69 * TILE_SIZE, maxX: 74 * TILE_SIZE, vx: 80, vy: 0 },
      { x: 112 * TILE_SIZE, y: 12 * TILE_SIZE, w: 96, h: 16, minX: 110 * TILE_SIZE, maxX: 119 * TILE_SIZE, vx: 105, vy: 0 },
    ],
    fireJets: [
      { col: 29, period: 2.8, offset: 0 },
      { col: 66, period: 2.6, offset: 1.2 },
      { col: 115, period: 2.5, offset: 0.6 },
    ],
    enemies: [
      { type: 'guard', col: 18, row: 14 },
      { type: 'flyer', col: 30, row: 9 },
      { type: 'guard', col: 45, row: 14 },
      { type: 'thorn_turtle', col: 58, row: 14 },
      { type: 'guard', col: 88, row: 14 },
      { type: 'flyer', col: 98, row: 8 },
      { type: 'guard', col: 104, row: 14 },
    ],
    boss: {
      name: 'MAGMA WARDEN',
      col: 144,
      row: 12,
      hp: 6,
      arenaMinX: 124 * TILE_SIZE,
      arenaMaxX: 155 * TILE_SIZE,
    },
  });
}

function createWorld5() {
  const cols = 186;
  const g = buildEmptyGrid(cols);
  fillRect(g, 0, 0, cols, 2, 'S');

  addGround(g, 0, 20, 15, 'S', 'S');
  addLava(g, 21, 36);
  addGround(g, 37, 62, 15, 'S', 'S');
  addLava(g, 63, 78);
  addGround(g, 79, 108, 15, 'S', 'S');
  addLava(g, 109, 128);
  addGround(g, 129, cols - 1, 15, 'S', 'S');

  // Opening arsenal
  fillRect(g, 11, 11, 5, 1, 'B');
  g[11][12] = 'M';
  g[11][14] = 'F';

  // Bridge + moving lift over first lava
  fillRect(g, 22, 12, 4, 1, '=');
  addCoinArc(g, 22, 10, 4);

  // Mid-castle spire gauntlet
  fillRect(g, 42, 14, 3, 1, '^');
  fillRect(g, 41, 10, 5, 1, '=');
  g[7][43] = 'V';
  fillRect(g, 50, 11, 4, 1, 'B');
  g[11][52] = '*';

  // Double moving platforms over wide lava
  fillRect(g, 83, 11, 4, 1, 'S');
  g[11][85] = 'F';
  fillRect(g, 91, 14, 4, 1, '^');
  fillRect(g, 90, 9, 6, 1, '=');
  addCoinArc(g, 90, 7, 6);
  fillRect(g, 100, 11, 4, 1, 'B');
  g[11][102] = '1';

  // Final Boss Throne Arena (cols 132..172)
  fillRect(g, 134, 10, 4, 1, '=');
  fillRect(g, 146, 8, 4, 1, '=');
  fillRect(g, 159, 10, 4, 1, '=');
  g[11][136] = 'F';
  g[11][160] = 'M';

  g[14][176] = 'X';

  return finalizeLevel({
    id: 5,
    code: '5-1',
    name: 'FINAL CASTLE',
    theme: 'castle',
    music: 'castle',
    timeLimit: 400,
    cols,
    grid: g,
    skyTop: '#160a1e',
    skyBottom: '#4a154b',
    movingPlatforms: [
      { x: 28 * TILE_SIZE, y: 12 * TILE_SIZE, w: 88, h: 16, minX: 27 * TILE_SIZE, maxX: 33 * TILE_SIZE, vx: 95, vy: 0 },
      { x: 65 * TILE_SIZE, y: 12 * TILE_SIZE, w: 88, h: 16, minX: 64 * TILE_SIZE, maxX: 70 * TILE_SIZE, vx: 105, vy: 0 },
      { x: 73 * TILE_SIZE, y: 10 * TILE_SIZE, w: 80, h: 16, minY: 9 * TILE_SIZE, maxY: 13 * TILE_SIZE, vx: 0, vy: 75 },
      { x: 112 * TILE_SIZE, y: 12 * TILE_SIZE, w: 96, h: 16, minX: 110 * TILE_SIZE, maxX: 124 * TILE_SIZE, vx: 125, vy: 0 },
    ],
    fireJets: [
      { col: 25, period: 2.4, offset: 0 },
      { col: 71, period: 2.3, offset: 0.9 },
      { col: 118, period: 2.2, offset: 1.4 },
    ],
    enemies: [
      { type: 'guard', col: 16, row: 14 },
      { type: 'flyer', col: 32, row: 8 },
      { type: 'guard', col: 47, row: 14 },
      { type: 'thorn_turtle', col: 56, row: 14 },
      { type: 'flyer', col: 70, row: 8 },
      { type: 'guard', col: 86, row: 14 },
      { type: 'flyer', col: 98, row: 8 },
      { type: 'guard', col: 105, row: 14 },
    ],
    boss: {
      name: 'EMPEROR REX',
      col: 152,
      row: 12,
      hp: 10,
      arenaMinX: 132 * TILE_SIZE,
      arenaMaxX: 168 * TILE_SIZE,
    },
  });
}

export const WORLD_METADATA = [
  { id: 1, code: '1-1', name: 'GREEN HILLS', swatch: '#37b24d', desc: 'Lush meadows, pipes & classic foes' },
  { id: 2, code: '2-1', name: 'MUSHROOM FOREST', swatch: '#20c997', desc: 'Canopy platforms & winged creatures' },
  { id: 3, code: '3-1', name: 'UNDERGROUND CAVE', swatch: '#5c7cfa', desc: 'Crystal caverns, spikes & moving lifts' },
  { id: 4, code: '4-1', name: 'LAVA CASTLE', swatch: '#f76707', desc: 'Molten bridges & the Magma Warden' },
  { id: 5, code: '5-1', name: 'FINAL CASTLE', swatch: '#ae3ec9', desc: 'Royal fortress & Emperor Rex showdown' },
];

export function createLevel(worldId) {
  switch (Number(worldId)) {
    case 1: return createWorld1();
    case 2: return createWorld2();
    case 3: return createWorld3();
    case 4: return createWorld4();
    case 5: return createWorld5();
    default: return createWorld1();
  }
}
