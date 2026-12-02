/**
 * Crisp 8-bit / 16-bit Pixel Art Sprite & Tile Baking Engine.
 * Pre-renders indexed pixel matrices onto offscreen canvases with imageSmoothingEnabled = false.
 */

import { TILE_SIZE } from './physics.js';

function createOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas: c, ctx };
}

function bakeMatrix(rows, palette, scale = 2, trimTransparentBottom = false) {
  let h = rows.length;
  if (trimTransparentBottom) {
    while (h > 0 && /^[. ]*$/.test(rows[h - 1])) {
      h--;
    }
  }
  const w = rows[0].length;
  const { canvas, ctx } = createOffscreen(w * scale, h * scale);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const key = row[x];
      if (key === '.' || key === ' ') continue;
      const color = palette[key];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

// --- PLAYER PIXEL MATRICES (14x16 base -> 28x32 small, 14x22 big -> 28x44 big) ---
const PLAYER_SMALL_IDLE = [
  '....RRRROO....',
  '...RRYYYYRR...',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '..RRRBBBBRRR..',
  '..WRRBBBBBRRW.',
  '..WWBBBBBBBWW.',
  '....BB..BB....',
  '...BBB..BBB...',
  '..NNNN..NNNN..',
  '..NNN....NNN..',
  '..............',
];

const PLAYER_SMALL_WALK1 = [
  '....RRRROO....',
  '...RRYYYYRR...',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '..WRRBBBBBRR..',
  '..WWBBBBBBBW..',
  '....BBBBBBB...',
  '...BBB...BB...',
  '..NNN....NNN..',
  '..NN......NNN.',
  '..............',
  '..............',
];

const PLAYER_SMALL_WALK2 = [
  '....RRRROO....',
  '...RRYYYYRR...',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '..RRRBBBBBRRW.',
  '...WBBBBBBWW..',
  '....BBBBBB....',
  '....BB..BBB...',
  '...NNN...NNN..',
  '..........NN..',
  '..............',
  '..............',
];

const PLAYER_SMALL_JUMP = [
  '..........WW..',
  '....RRRROOWW..',
  '...RRRRRRRRR..',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '..WRRBRRBRR...',
  '..WWBBBBBBBR..',
  '....BBBBBBB...',
  '...BBB..BBB...',
  '..NNN....NNN..',
  '..............',
  '..............',
  '..............',
];

const PLAYER_SMALL_HURT = [
  '....RRRROO....',
  '...RRYYYYRR...',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '..WRRBRRBRRW..',
  '..WWBBBBBBWW..',
  '....BBBBBB....',
  '...BBB..BBB...',
  '..NNN....NNN..',
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
];

const PLAYER_SMALL_VICTORY = [
  '..WW......WW..',
  '..WW.RROO.WW..',
  '...RRYYYYRR...',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '...BBBBBBBB...',
  '....BBBBBB....',
  '....BB..BB....',
  '...BBB..BBB...',
  '..NNN....NNN..',
  '..............',
  '..............',
];

const PLAYER_BIG_IDLE = [
  '....RRRROO....',
  '...RRRRRRRRR..',
  '...RRRROORRR..',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '..RRRBBBBRRR..',
  '..RRRBBBBBRRR.',
  '..WWBBBBBBBWW.',
  '..WWBYBBBYBWW.',
  '....BBBBBBB...',
  '....BBB.BBB...',
  '...BBBB.BBBB..',
  '...BBB...BBB..',
  '...NNN...NNN..',
  '..NNNN...NNNN.',
  '..............',
];

const PLAYER_BIG_WALK1 = [
  '....RRRROO....',
  '...RRRRRRRRR..',
  '...RRRROORRR..',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '..WRRBRRBRRR..',
  '..WWBBBBBBBWW.',
  '....BYBBBYB...',
  '....BBBBBBB...',
  '...BBB..BBBB..',
  '..NNN....NNN..',
  '..NN......NNN.',
  '..............',
  '..............',
  '..............',
  '..............',
];

const PLAYER_BIG_WALK2 = [
  '....RRRROO....',
  '...RRRRRRRRR..',
  '...RRRROORRR..',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '...RRYYYYRR...',
  '..RRRBRRBRRWW.',
  '...WBBBBBBWW..',
  '....BYBBBYB...',
  '....BBBBBBB...',
  '....BBB..BBB..',
  '...NNN....NNN.',
  '..........NN..',
  '..............',
  '..............',
  '..............',
  '..............',
];

const PLAYER_BIG_JUMP = [
  '..........WW..',
  '....RRRROOWW..',
  '...RRRRRRRRR..',
  '...HHHSSKSS...',
  '..HSHSSSKSSS..',
  '..HSHHSSSKSS..',
  '..HHSSSSSSK...',
  '....SSSSSSS...',
  '..WRRBRRBRR...',
  '..WWBBBBBBBR..',
  '....BYBBBYB...',
  '....BBBBBBB...',
  '...BBB...BBB..',
  '..NNN.....NNN.',
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
];

const PLAYER_PALETTES = {
  normal: {
    R: '#287f78',
    O: '#15534e',
    B: '#b86443',
    Y: '#ffd166',
    S: '#f5c99d',
    H: '#9c4a34',
    K: '#202a33',
    W: '#fff0c2',
    N: '#3e3a58',
  },
  fire: {
    R: '#fff9db',
    O: '#ffd43b',
    B: '#e03131',
    Y: '#ffd43b',
    S: '#ffc9a3',
    H: '#5c3317',
    K: '#1b1106',
    W: '#ffffff',
    N: '#8a230b',
  },
  starA: {
    R: '#ffd43b',
    O: '#f76707',
    B: '#20c997',
    Y: '#ffffff',
    S: '#fff3bf',
    H: '#862e9c',
    K: '#1b1106',
    W: '#ffffff',
    N: '#e64980',
  },
  starB: {
    R: '#3bc9db',
    O: '#1c7ed6',
    B: '#f06595',
    Y: '#ffd43b',
    S: '#ffe8cc',
    H: '#1b1106',
    K: '#1b1106',
    W: '#ffffff',
    N: '#ffd43b',
  },
};

// --- ENEMY PIXEL MATRICES ---
const MUSHROOM_WALK1 = [
  '....T.KKKK.T....',
  '...KKMMMMMMKK...',
  '..KMMMMMMMMMMK..',
  '.KMMWWMMMMWWMMK.',
  '.KMMWKMMMMKWMMK.',
  'KMMMWKMMMMKWMMMK',
  'KMMMMMMMMMMMMMMK',
  '.KKKKKKKKKKKKKK.',
  '...KSSSSSSSSK...',
  '..KSSSSSSSSSSK..',
  '..KSSSSSSSSSSK..',
  '...KKKSSSSKKK...',
  '..KNNK....KNNK..',
  '.KNNNNK...KNNK..',
  '.KKKKKK...KKKK..',
  '................',
];

const MUSHROOM_WALK2 = [
  '....T.KKKK.T....',
  '...KKMMMMMMKK...',
  '..KMMMMMMMMMMK..',
  '.KMMWWMMMMWWMMK.',
  '.KMMWKMMMMKWMMK.',
  'KMMMWKMMMMKWMMMK',
  'KMMMMMMMMMMMMMMK',
  '.KKKKKKKKKKKKKK.',
  '...KSSSSSSSSK...',
  '..KSSSSSSSSSSK..',
  '..KSSSSSSSSSSK..',
  '...KKKSSSSKKK...',
  '..KNNK....KNNK..',
  '..KNNK...KNNNNK.',
  '..KKKK...KKKKKK.',
  '................',
];

const MUSHROOM_SQUASH = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '....KKKKKKKK....',
  '..KKMMMMMMMMKK..',
  '.KMMKWMMMMWKMMK.',
  'KMMMMMMMMMMMMMMK',
  '.KKKKKKKKKKKKKK.',
  '..KNNKSSSSKNNK..',
  '.KKKKKKKKKKKKKK.',
  '................',
  '................',
];

const THORN_TURTLE_WALK1 = [
  '...T.KKKK.......',
  '...KGGGGK.......',
  '..KGGWWGGK......',
  '..KGGWKGGK......',
  '...KGGGGGK......',
  '....KGGGK.KKKK..',
  '...KSSSSKKGGGGK.',
  '..KSSSSKGGGGGGGK',
  '..KSSSKGGLGGLGGK',
  '...KKKGGGGGGGGGK',
  '...KGGGGGGGGGGK.',
  '...KYTYTYYYYTYK.',
  '....KYYK...KYYK.',
  '...KNNK....KNNK.',
  '..KKKK.....KKKK.',
  '................',
];

const THORN_TURTLE_WALK2 = [
  '...T.KKKK.......',
  '...KGGGGK.......',
  '..KGGWWGGK......',
  '..KGGWKGGK......',
  '...KGGGGGK......',
  '....KGGGK.KKKK..',
  '...KSSSSKKGGGGK.',
  '..KSSSSKGGGGGGGK',
  '..KSSSKGGLGGLGGK',
  '...KKKGGGGGGGGGK',
  '...KGGGGGGGGGGK.',
  '...KYTYTYYYYTYK.',
  '...KYYK...KYYK..',
  '..KNNK.....KNNK.',
  '..KKKK.....KKKK.',
  '................',
];

const THORN_TURTLE_SHELL = [
  '................',
  '................',
  '....KKKKKKKK....',
  '..KKGGGGGGGGKK..',
  '.KGGGGLGGGLGGGK.',
  'KGGGGGGGGGGGGGGK',
  'KGGGLGGGGGGGLGGK',
  'KGGGGGGGGGGGGGGK',
  'KYYYYYYYYYYYYYYK',
  '.KYYYYYYYYYYYYK.',
  '..KKKKKKKKKKKK..',
  '................',
];

const FLYER_1 = [
  'WW............WW',
  'WWW..........WWW',
  '.WWWK..KK..KWWW.',
  '..WWKPPPPPPKWW..',
  '...KPPPPPPPPK...',
  '..KPPWWPPWWPPK..',
  '..KPPWKPPKWPPK..',
  '..KPPPPPPPPPPK..',
  '...KPPWPPWPPK...',
  '....KKKKKKKK....',
  '.....KK..KK.....',
  '................',
];

const FLYER_2 = [
  '................',
  '.......KK.......',
  '....KPPPPPPK....',
  '...KPPPPPPPPK...',
  '..KPPWWPPWWPPK..',
  '.WKPPWKPPKWPPKW.',
  'WWWKPPPPPPPPKWWW',
  'WW..KPPWPPWPPKWW',
  '.....KKKKKKKK...',
  '.....KK..KK.....',
  '................',
  '................',
];

const GUARD_1 = [
  '..YY........YY..',
  '..YY.KKKKKK.YY..',
  '...KKAAAAAAKK...',
  '..KAAAAAAAAAAK..',
  '..KARRAAAAARRAK.',
  '..KAAAAAAAAAAK..',
  '..KAAYYYYYYAAK..',
  '...KKKKKKKKKK...',
  '..KAAAYYYYAAAK..',
  '.KAAAAYYYYAAAAK.',
  '.KAA.AAAAAA.AAK.',
  '.KK..AA..AA..KK.',
  '....AAA..AAA....',
  '...KKKK..KKKK...',
];

const BOSS_FRAME = [
  '..YY..........YY..',
  '..YYY.KKKKKK.YYY..',
  '...KKGGGGGGGGKK...',
  '..KGGGGGGGGGGGGK..',
  '.KGGWWGGGGGGWWGGK.',
  '.KGGWRGGGGGGWRGGK.',
  '.KGGGGGGGGGGGGGGK.',
  '.KGGKKKKKKKKKKGGK.',
  '..KGGWWGGGGWWGGK..',
  '..KKKKKKKKKKKKKK..',
  '.KGGGGYYGGYYGGGGK.',
  'KGGGYYYYYYYYYYGGGK',
  'KGGYYYYYYYYYYYYGGK',
  'KGGYYKKKKKKKKYYGGK',
  '.KKYY........YYKK.',
  '..KKK........KKK..',
  '.KNNNK......KNNNK.',
  '.KKKKK......KKKKK.',
];

// --- ITEM MATRICES (16x16) ---
const COIN_FRAMES = [
  [
    '....KKKKKK....',
    '...KYYYYYYK...',
    '..KYYWWWWYYK..',
    '..KYWYYYYOYK..',
    '..KYWYOOYOYK..',
    '..KYWYOOYOYK..',
    '..KYWYOOYOYK..',
    '..KYWYOOYOYK..',
    '..KYWYYYYOYK..',
    '..KYYOOOOYYK..',
    '...KYYYYYYK...',
    '....KKKKKK....',
  ],
  [
    '.....KKKK.....',
    '....KYYYYK....',
    '...KYWWWWYK...',
    '...KYWYYOYK...',
    '...KYWYOOYK...',
    '...KYWYOOYK...',
    '...KYWYOOYK...',
    '...KYWYOOYK...',
    '...KYWYYOYK...',
    '...KYYOOOYK...',
    '....KYYYYK....',
    '.....KKKK.....',
  ],
  [
    '......KK......',
    '.....KYYK.....',
    '.....KWWK.....',
    '.....KYYK.....',
    '.....KYOK.....',
    '.....KYOK.....',
    '.....KYOK.....',
    '.....KYOK.....',
    '.....KYYK.....',
    '.....KOOK.....',
    '.....KYYK.....',
    '......KK......',
  ],
];

const MUSHROOM_MATRIX = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRWWWWWWRRK..',
  '.KRWWWWRRWWWWRK.',
  '.KRWWWRRRRWWWRK.',
  'KRRRRRRRRRRRRRRK',
  'KRRWWWRRRRWWWRRK',
  'KRRRRRRRRRRRRRRK',
  '.KKKKKKKKKKKKKK.',
  '...KSSSSSSSSK...',
  '...KSSKSSKSSK...',
  '...KSSSSSSSSK...',
  '...KSSSSSSSSK...',
  '....KKKKKKKK....',
];

const FLOWER_MATRIX = [
  '....KKKKKKKK....',
  '..KKOOOOOOOOOK..',
  '.KOOYYYYYYYYOOK.',
  '.KOYWWWWWWWWYOK.',
  '.KOOYYYYYYYYOOK.',
  '..KKOOOOOOOOOK..',
  '....KKKKKKKK....',
  '.......KK.......',
  '..KK..KGGK..KK..',
  '.KGGKKGGGGKKGGK.',
  '.KGGGGGGGGGGGGK.',
  '..KKGGGGGGGGKK..',
  '....KKKKKKKK....',
];

const STAR_MATRIX = [
  '.......KK.......',
  '......KYYK......',
  '.....KYYYYK.....',
  '.KKKKYYYYYYKKKK.',
  'KYYYYYYYYYYYYYYK',
  '.KYYYYWKYYWKYYK.',
  '..KYYYWKYYWKYYK.',
  '...KYYYYYYYYYK..',
  '..KYYYYYYYYYYYK.',
  '.KYYYYYKKYYYYYYK',
  '.KYYYKK..KKYYYK.',
  '..KKK......KKK..',
];

export class SpriteBank {
  constructor() {
    this.player = {};
    this.enemies = {};
    this.items = {};
    this.tiles = {};
    this._initPlayer();
    this._initEnemies();
    this._initItems();
    this._initTiles();
  }

  _initPlayer() {
    for (const [palName, pal] of Object.entries(PLAYER_PALETTES)) {
      this.player[`small_${palName}_idle`] = bakeMatrix(PLAYER_SMALL_IDLE, pal, 2, true);
      this.player[`small_${palName}_walk1`] = bakeMatrix(PLAYER_SMALL_WALK1, pal, 2, true);
      this.player[`small_${palName}_walk2`] = bakeMatrix(PLAYER_SMALL_WALK2, pal, 2, true);
      this.player[`small_${palName}_jump`] = bakeMatrix(PLAYER_SMALL_JUMP, pal, 2, true);
      this.player[`small_${palName}_hurt`] = bakeMatrix(PLAYER_SMALL_HURT, pal, 2, true);
      this.player[`small_${palName}_victory`] = bakeMatrix(PLAYER_SMALL_VICTORY, pal, 2, true);

      this.player[`big_${palName}_idle`] = bakeMatrix(PLAYER_BIG_IDLE, pal, 2, true);
      this.player[`big_${palName}_walk1`] = bakeMatrix(PLAYER_BIG_WALK1, pal, 2, true);
      this.player[`big_${palName}_walk2`] = bakeMatrix(PLAYER_BIG_WALK2, pal, 2, true);
      this.player[`big_${palName}_jump`] = bakeMatrix(PLAYER_BIG_JUMP, pal, 2, true);
    }
  }

  _initEnemies() {
    const mushroomPal = { K: '#102f3d', M: '#317e88', W: '#fff4d6', S: '#f2c99e', N: '#443d58', T: '#f2ca72' };
    this.enemies.mushroom_1 = bakeMatrix(MUSHROOM_WALK1, mushroomPal, 2);
    this.enemies.mushroom_2 = bakeMatrix(MUSHROOM_WALK2, mushroomPal, 2);
    this.enemies.mushroom_squash = bakeMatrix(MUSHROOM_SQUASH, mushroomPal, 2);

    const turtlePal = { K: '#102f3d', G: '#388e96', L: '#a5e8dc', W: '#fff4d6', S: '#f2c99e', Y: '#54486c', T: '#f2ca72', N: '#744a58' };
    this.enemies.thorn_turtle_1 = bakeMatrix(THORN_TURTLE_WALK1, turtlePal, 2);
    this.enemies.thorn_turtle_2 = bakeMatrix(THORN_TURTLE_WALK2, turtlePal, 2);
    this.enemies.thorn_turtle_shell = bakeMatrix(THORN_TURTLE_SHELL, turtlePal, 2);

    const flyerPal = { K: '#1b1106', P: '#9c36b5', W: '#ffffff' };
    this.enemies.flyer_1 = bakeMatrix(FLYER_1, flyerPal, 2);
    this.enemies.flyer_2 = bakeMatrix(FLYER_2, flyerPal, 2);

    const guardPal = { K: '#1b1106', A: '#6c757d', Y: '#ffd43b', R: '#ff4d4f' };
    this.enemies.guard_1 = bakeMatrix(GUARD_1, guardPal, 2);

    const bossPal = { K: '#1b1106', G: '#c92a2a', W: '#ffffff', R: '#ffd43b', Y: '#fab005', N: '#4a2511' };
    this.enemies.boss = bakeMatrix(BOSS_FRAME, bossPal, 3);
  }

  _initItems() {
    const coinPal = { K: '#102f3d', Y: '#65d9c4', W: '#d9fff4', O: '#277f83' };
    this.items.coin_0 = bakeMatrix(COIN_FRAMES[0], coinPal, 2);
    this.items.coin_1 = bakeMatrix(COIN_FRAMES[1], coinPal, 2);
    this.items.coin_2 = bakeMatrix(COIN_FRAMES[2], coinPal, 2);
    this.items.coin_3 = bakeMatrix(COIN_FRAMES[1], coinPal, 2);

    this.items.mushroom_big = bakeMatrix(MUSHROOM_MATRIX, {
      K: '#1b1106', R: '#e03131', W: '#fff9db', S: '#ffe8cc',
    }, 2);
    this.items.mushroom_speed = bakeMatrix(MUSHROOM_MATRIX, {
      K: '#1b1106', R: '#15aabf', W: '#e3fafc', S: '#ffe8cc',
    }, 2);
    this.items.one_up = bakeMatrix(MUSHROOM_MATRIX, {
      K: '#1b1106', R: '#2b8a3e', W: '#ebfbee', S: '#ffe8cc',
    }, 2);
    this.items.fire_flower = bakeMatrix(FLOWER_MATRIX, {
      K: '#1b1106', O: '#f76707', Y: '#ffd43b', W: '#ffffff', G: '#2f9e44',
    }, 2);
    this.items.star = bakeMatrix(STAR_MATRIX, {
      K: '#1b1106', Y: '#ffd43b', W: '#ffffff',
    }, 2);
  }

  _initTiles() {
    const themes = {
      hills: { grass: '#37b24d', grassHi: '#69db7c', grassDk: '#2b8a3e', dirt: '#8d5524', dirtDk: '#653714', dirtHi: '#b0723b', brick: '#c94a29', brickHi: '#f0714d', stone: '#68737d' },
      forest: { grass: '#20c997', grassHi: '#63e6be', grassDk: '#0ca678', dirt: '#5c4033', dirtDk: '#3d281f', dirtHi: '#7d5a47', brick: '#b35c2e', brickHi: '#d97b43', stone: '#5b6b63' },
      cave: { grass: '#5c7cfa', grassHi: '#91a7ff', grassDk: '#3b5bdb', dirt: '#2e3440', dirtDk: '#1e222a', dirtHi: '#434c5e', brick: '#4c566a', brickHi: '#6a7691', stone: '#3b4252' },
      lava: { grass: '#495057', grassHi: '#868e96', grassDk: '#212529', dirt: '#2b2124', dirtDk: '#1a1214', dirtHi: '#4a373b', brick: '#6e2c26', brickHi: '#9c4138', stone: '#3a3539' },
      castle: { grass: '#862e9c', grassHi: '#be4bdb', grassDk: '#5f3dc4', dirt: '#241e29', dirtDk: '#16111a', dirtHi: '#3b3042', brick: '#5c2635', brickHi: '#85384d', stone: '#342c3a' },
    };

    for (const [themeName, pal] of Object.entries(themes)) {
      this.tiles[`${themeName}_G`] = this._bakeGrassTile(pal);
      this.tiles[`${themeName}_#`] = this._bakeDirtTile(pal);
      this.tiles[`${themeName}_B`] = this._bakeBrickTile(pal);
      this.tiles[`${themeName}_S`] = this._bakeStoneTile(pal);
      this.tiles[`${themeName}_=`] = this._bakeBridgeTile(themeName, pal);
    }

    this.tiles['?'] = this._bakeQuestionTile(false);
    this.tiles['?_dim'] = this._bakeQuestionTile(true);
    this.tiles['U'] = this._bakeUsedTile();
    this.tiles['P'] = this._bakePipeBody();
    this.tiles['T'] = this._bakePipeTop();
    this.tiles['C'] = this._bakeCrystalTile();
    this.tiles['^'] = this._bakeSpikeTile();
  }

  _bakeGrassTile(pal) {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = pal.dirt;
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    // Dirt texture stones
    ctx.fillStyle = pal.dirtDk;
    ctx.fillRect(4, 16, 6, 4);
    ctx.fillRect(20, 22, 8, 5);
    ctx.fillRect(10, 26, 5, 4);
    ctx.fillStyle = pal.dirtHi;
    ctx.fillRect(14, 15, 5, 3);
    ctx.fillRect(3, 24, 4, 3);
    // Grass cap
    ctx.fillStyle = pal.grass;
    ctx.fillRect(0, 0, TILE_SIZE, 10);
    ctx.fillStyle = pal.grassHi;
    ctx.fillRect(0, 0, TILE_SIZE, 3);
    ctx.fillStyle = pal.grassDk;
    ctx.fillRect(0, 9, TILE_SIZE, 3);
    // Overhang blades
    for (let x = 2; x < TILE_SIZE; x += 6) {
      ctx.fillStyle = pal.grass;
      ctx.fillRect(x, 10, 3, 4);
    }
    return canvas;
  }

  _bakeDirtTile(pal) {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = pal.dirt;
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = pal.dirtDk;
    ctx.fillRect(2, 4, 8, 6);
    ctx.fillRect(18, 8, 10, 6);
    ctx.fillRect(8, 20, 10, 7);
    ctx.fillRect(22, 23, 7, 5);
    ctx.fillStyle = pal.dirtHi;
    ctx.fillRect(12, 3, 5, 3);
    ctx.fillRect(3, 15, 6, 3);
    ctx.fillRect(17, 17, 6, 3);
    return canvas;
  }

  _bakeBrickTile(pal) {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    const drawBrick = (x, y, w, h) => {
      ctx.fillStyle = pal.brick;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = pal.brickHi;
      ctx.fillRect(x, y, w, 2);
      ctx.fillRect(x, y, 2, h);
    };
    drawBrick(1, 1, 14, 13);
    drawBrick(17, 1, 14, 13);
    drawBrick(1, 16, 6, 14);
    drawBrick(9, 16, 14, 14);
    drawBrick(25, 16, 6, 14);
    return canvas;
  }

  _bakeStoneTile(pal) {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = pal.stone;
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(2, 2, 28, 3);
    ctx.fillRect(2, 2, 3, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(2, 27, 28, 3);
    ctx.fillRect(27, 2, 3, 28);
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(6, 6, 3, 3);
    ctx.fillRect(23, 6, 3, 3);
    ctx.fillRect(6, 23, 3, 3);
    ctx.fillRect(23, 23, 3, 3);
    return canvas;
  }

  _bakeBridgeTile(themeName, pal) {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    if (themeName === 'forest') {
      // Mushroom cap platform
      ctx.fillStyle = '#1b1106';
      ctx.fillRect(0, 0, TILE_SIZE, 16);
      ctx.fillStyle = '#e03131';
      ctx.fillRect(1, 2, 30, 12);
      ctx.fillStyle = '#fff9db';
      ctx.fillRect(4, 4, 6, 5);
      ctx.fillRect(20, 5, 7, 5);
      ctx.fillStyle = '#ff8787';
      ctx.fillRect(2, 2, 28, 2);
    } else {
      // Wooden / iron plank bridge
      ctx.fillStyle = '#1b1106';
      ctx.fillRect(0, 0, TILE_SIZE, 14);
      ctx.fillStyle = themeName === 'lava' || themeName === 'castle' ? pal.stone : '#b0723b';
      ctx.fillRect(1, 2, 13, 10);
      ctx.fillRect(18, 2, 13, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(1, 2, 13, 2);
      ctx.fillRect(18, 2, 13, 2);
    }
    return canvas;
  }

  _bakeQuestionTile(dim) {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#102f3d';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = dim ? '#227e91' : '#3cb9bc';
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillStyle = '#b7fff0';
    ctx.fillRect(2, 2, 28, 3);
    ctx.fillRect(2, 2, 3, 28);
    ctx.fillStyle = '#15534e';
    ctx.fillRect(2, 27, 28, 3);
    ctx.fillRect(27, 2, 3, 28);
    ctx.fillStyle = '#102f3d';
    ctx.fillRect(5, 5, 2, 2);
    ctx.fillRect(25, 5, 2, 2);
    ctx.fillRect(5, 25, 2, 2);
    ctx.fillRect(25, 25, 2, 2);
    ctx.fillStyle = '#15534e';
    ctx.fillRect(14, 6, 6, 4);
    ctx.fillRect(10, 10, 14, 4);
    ctx.fillRect(12, 14, 10, 5);
    ctx.fillRect(14, 19, 6, 5);
    ctx.fillRect(16, 24, 2, 2);
    ctx.fillStyle = '#d9fff4';
    ctx.fillRect(15, 7, 3, 2);
    ctx.fillRect(12, 11, 3, 2);
    ctx.fillRect(14, 15, 2, 5);
    return canvas;
  }

  _bakeUsedTile() {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#7c5c46';
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillStyle = '#9c785f';
    ctx.fillRect(2, 2, 28, 2);
    ctx.fillStyle = '#4a3527';
    ctx.fillRect(2, 28, 28, 2);
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(5, 5, 3, 3);
    ctx.fillRect(24, 5, 3, 3);
    ctx.fillRect(5, 24, 3, 3);
    ctx.fillRect(24, 24, 3, 3);
    return canvas;
  }

  _bakePipeBody() {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#102f3d';
    ctx.fillRect(2, 0, 28, TILE_SIZE);
    ctx.fillStyle = '#227e91';
    ctx.fillRect(4, 0, 24, TILE_SIZE);
    ctx.fillStyle = '#7be8dc';
    ctx.fillRect(7, 0, 5, TILE_SIZE);
    ctx.fillStyle = '#15534e';
    ctx.fillRect(22, 0, 5, TILE_SIZE);
    ctx.fillStyle = '#b7fff0';
    ctx.fillRect(14, 3, 2, 7);
    ctx.fillRect(14, 18, 2, 8);
    return canvas;
  }

  _bakePipeTop() {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#102f3d';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#227e91';
    ctx.fillRect(2, 6, 28, 24);
    ctx.fillRect(5, 2, 22, 5);
    ctx.fillStyle = '#7be8dc';
    ctx.fillRect(7, 3, 5, 24);
    ctx.fillStyle = '#15534e';
    ctx.fillRect(22, 7, 6, 22);
    ctx.fillStyle = '#102f3d';
    ctx.fillRect(0, 28, TILE_SIZE, 4);
    return canvas;
  }

  _bakeCrystalTile() {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#1b1106';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#364fc7';
    ctx.fillRect(2, 2, 28, 28);
    ctx.fillStyle = '#748ffc';
    ctx.fillRect(4, 4, 12, 12);
    ctx.fillStyle = '#bac8ff';
    ctx.fillRect(6, 6, 5, 5);
    ctx.fillStyle = '#2b3a8c';
    ctx.fillRect(16, 16, 12, 12);
    return canvas;
  }

  _bakeSpikeTile() {
    const { canvas, ctx } = createOffscreen(TILE_SIZE, TILE_SIZE);
    const drawSpike = (x) => {
      ctx.fillStyle = '#1b1106';
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 8, 8);
      ctx.lineTo(x + 16, 32);
      ctx.fill();
      ctx.fillStyle = '#dee2e6';
      ctx.beginPath();
      ctx.moveTo(x + 2, 30);
      ctx.lineTo(x + 8, 12);
      ctx.lineTo(x + 14, 30);
      ctx.fill();
      ctx.fillStyle = '#868e96';
      ctx.beginPath();
      ctx.moveTo(x + 8, 12);
      ctx.lineTo(x + 14, 30);
      ctx.lineTo(x + 8, 30);
      ctx.fill();
    };
    drawSpike(0);
    drawSpike(16);
    return canvas;
  }
}

export function drawSpriteFlipped(ctx, img, x, y, w, h, facingRight) {
  ctx.save();
  if (!facingRight) {
    ctx.translate(Math.round(x + w), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
  } else {
    ctx.drawImage(img, Math.round(x), Math.round(y), w, h);
  }
  ctx.restore();
}
