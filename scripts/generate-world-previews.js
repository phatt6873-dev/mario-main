import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { chromium } from '@playwright/test';

const origin = process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:3000';
const outputDirectory = path.resolve('public', 'img', 'worlds');
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  const previews = await page.evaluate(async () => {
    const [{ createLevel }, { SpriteBank }, { TILE_SIZE, VIEWPORT_WIDTH, VIEWPORT_HEIGHT }] =
      await Promise.all([
        import('/js/level.js'),
        import('/js/sprites.js'),
        import('/js/physics.js'),
      ]);
    const bank = new SpriteBank();
    const themeColors = {
      hills: ['#1c7ed6', '#74c0fc', '#2b8a3e', '#40c057'],
      forest: ['#0b7285', '#66d9e8', '#087f5b', '#12b886'],
      cave: ['#141b2d', '#364fc7', '#26334a', '#536d9e'],
      lava: ['#2b1d24', '#8f2d21', '#4b1f26', '#a3422e'],
      castle: ['#24172e', '#673c7b', '#40264c', '#9c4dcc'],
    };

    return Array.from({ length: 5 }, (_, index) => {
      const level = createLevel(index + 1);
      const canvas = document.createElement('canvas');
      canvas.width = VIEWPORT_WIDTH;
      canvas.height = VIEWPORT_HEIGHT;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const [skyTop, skyBottom, distant, near] = themeColors[level.theme];
      const gradient = ctx.createLinearGradient(0, 0, 0, VIEWPORT_HEIGHT);
      gradient.addColorStop(0, skyTop);
      gradient.addColorStop(1, skyBottom);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

      for (let cloud = 0; cloud < 5; cloud++) {
        const x = cloud * 226 + 34;
        const y = 52 + (cloud % 2) * 55;
        ctx.fillStyle = 'rgba(255,255,255,.82)';
        ctx.fillRect(x, y, 56, 12);
        ctx.fillRect(x + 12, y - 10, 28, 12);
      }

      if (level.theme === 'hills' || level.theme === 'forest') {
        for (let hill = 0; hill < 5; hill++) {
          ctx.fillStyle = distant;
          ctx.fillRect(hill * 230 - 30, 390, 180, 90);
          ctx.fillStyle = near;
          ctx.fillRect(hill * 230 + 14, 414, 120, 66);
        }
      } else {
        for (let rock = 0; rock < 8; rock++) {
          const x = rock * 132;
          ctx.fillStyle = level.theme === 'cave' ? '#1e293b' : '#26191f';
          ctx.fillRect(x, 0, 50, 42 + (rock % 3) * 16);
          ctx.fillRect(x + 62, 420 - (rock % 2) * 30, 48, 120);
        }
      }

      const cameraX = level.boss
        ? Math.max(0, Math.min(level.width - VIEWPORT_WIDTH, level.boss.col * TILE_SIZE - 480))
        : 0;
      const firstColumn = Math.floor(cameraX / TILE_SIZE);
      const lastColumn = Math.min(level.cols, firstColumn + Math.ceil(VIEWPORT_WIDTH / TILE_SIZE) + 1);

      for (let row = 0; row < level.rows; row++) {
        for (let column = firstColumn; column < lastColumn; column++) {
          const tile = level.grid[row][column];
          if (tile === '.' || tile === 'I') continue;
          const x = column * TILE_SIZE - cameraX;
          const y = row * TILE_SIZE;
          if (tile === 'L') {
            ctx.fillStyle = '#d9480f';
            ctx.fillRect(x, y + 4, TILE_SIZE, TILE_SIZE - 4);
            ctx.fillStyle = '#ffd43b';
            ctx.fillRect(x + 4, y + 5, 10, 3);
            ctx.fillRect(x + 20, y + 7, 8, 2);
            continue;
          }
          const sprite = ['G', '#', 'B', 'S', '='].includes(tile)
            ? bank.tiles[`${level.theme}_${tile}`]
            : tile === '?'
              ? bank.tiles['?']
              : bank.tiles[tile];
          if (sprite) ctx.drawImage(sprite, x, y);
        }
      }

      for (const coin of level.initialCoins) {
        const x = coin.x - cameraX;
        if (x < -TILE_SIZE || x > VIEWPORT_WIDTH) continue;
        ctx.drawImage(bank.items.coin_1, x, coin.y, 20, 20);
      }

      for (const enemy of level.enemies) {
        const x = enemy.col * TILE_SIZE - cameraX;
        if (x < -TILE_SIZE || x > VIEWPORT_WIDTH) continue;
        const enemySprite = enemy.type === 'mushroom'
          ? bank.enemies.mushroom_1
          : enemy.type === 'thorn_turtle'
            ? bank.enemies.thorn_turtle_1
            : enemy.type === 'guard'
              ? bank.enemies.guard_1
              : bank.enemies.flyer_1;
        ctx.drawImage(enemySprite, x, enemy.row * TILE_SIZE, enemySprite.width, enemySprite.height);
      }

      if (level.boss) {
        const x = level.boss.col * TILE_SIZE - cameraX;
        if (x > -96 && x < VIEWPORT_WIDTH) {
          ctx.drawImage(bank.enemies.boss, x, level.boss.row * TILE_SIZE - 36, 72, 72);
        }
      } else {
        const player = bank.player.small_normal_idle;
        ctx.drawImage(player, Math.max(40, 220 - cameraX), 15 * TILE_SIZE - player.height, player.width, player.height);
      }

      ctx.fillStyle = 'rgba(14, 10, 18, .56)';
      ctx.fillRect(18, 18, 160, 38);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 18, 160, 38);
      ctx.fillStyle = '#fff9db';
      ctx.font = 'bold 19px monospace';
      ctx.fillText(`${level.code}  ·  ${level.name}`, 30, 43);

      return {
        id: level.id,
        data: canvas.toDataURL('image/png').split(',')[1],
      };
    });
  });

  await mkdir(outputDirectory, { recursive: true });
  for (const preview of previews) {
    const png = Buffer.from(preview.data, 'base64');
    await sharp(png)
      .resize(1280, 720, { fit: 'cover', kernel: 'nearest' })
      .webp({ quality: 86, effort: 5 })
      .toFile(path.join(outputDirectory, `world${preview.id}.webp`));
  }
  console.log(`Generated ${previews.length} 1280x720 map previews in ${outputDirectory}.`);
} finally {
  await browser.close();
}
