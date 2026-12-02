import { access, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import ffmpegStatic from 'ffmpeg-static';
import sharp from 'sharp';
import { chromium } from '@playwright/test';

const origin = process.env.GAME_ORIGIN || 'http://127.0.0.1:3000';
const outputDirectory = path.resolve('public', 'media', 'gameplay');
const temporaryDirectory = path.resolve('test-results', 'gameplay-recordings');
const maxVideoBytes = 1_500_000;
const recordingDurationMs = 10_000;
const storageKey = 'super_pip_pixel_kingdom_v1';
const saveData = {
  unlockedWorlds: 5,
  bestScore: 0,
  totalCoins: 0,
  worldBestScores: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  tutorialSeen: false,
  settings: {
    musicOn: false,
    sfxOn: false,
    musicVolume: 0,
    sfxVolume: 0,
    touchMode: 'off',
  },
};

async function findPlaywrightFfmpeg() {
  const roots = [
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'ms-playwright')
      : path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright'),
  ];
  for (const root of roots) {
    let entries;
    try {
      entries = await readdir(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.startsWith('ffmpeg-')) continue;
      const candidate = path.join(root, entry.name, 'ffmpeg-win64.exe');
      try {
        await access(candidate);
        return candidate;
      } catch {
        continue;
      }
    }
  }
  return null;
}

function compressVideo(ffmpegPath, inputPath, outputPath, quality) {
  const result = spawnSync(ffmpegPath, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', inputPath,
    '-an',
    '-c:v', 'libvpx-vp9',
    '-b:v', quality === 'balanced' ? '700k' : '450k',
    '-crf', quality === 'balanced' ? '38' : '44',
    '-deadline', 'realtime',
    '-cpu-used', '6',
    '-pix_fmt', 'yuv420p',
    outputPath,
  ], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Playwright ffmpeg failed: ${result.stderr || result.stdout}`);
  }
}

await mkdir(outputDirectory, { recursive: true });
await rm(temporaryDirectory, { recursive: true, force: true });
await mkdir(temporaryDirectory, { recursive: true });

const browser = await chromium.launch();
const ffmpegPath = ffmpegStatic || await findPlaywrightFfmpeg();

try {
  for (let worldId = 1; worldId <= 5; worldId++) {
    const rawDirectory = path.join(temporaryDirectory, `world${worldId}`);
    await mkdir(rawDirectory, { recursive: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: rawDirectory, size: { width: 1280, height: 720 } },
    });
    await context.addInitScript(({ key, value }) => {
      if (location.origin !== 'null') localStorage.setItem(key, JSON.stringify(value));
    }, { key: storageKey, value: saveData });

    const page = await context.newPage();
    const video = page.video();
    const posterPath = path.join(outputDirectory, `world${worldId}.webp`);
    const posterPngPath = path.join(temporaryDirectory, `world${worldId}.png`);

    try {
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      await page.locator('#btn-levels').click();
      await page.locator('#level-grid .level-card').nth(worldId - 1).click();
      await page.waitForFunction(
        (id) => document.body.dataset.state === 'playing'
          && document.querySelector('#hud-world')?.textContent === `${id}-1`,
        worldId,
        { timeout: 10_000 },
      );
      await page.waitForTimeout(600);
      await page.screenshot({ path: posterPngPath, animations: 'disabled' });
      await sharp(posterPngPath).webp({ quality: 84 }).toFile(posterPath);

      const keyboard = page.keyboard;
      await keyboard.down('D');
      const startedAt = Date.now();
      let actionIndex = 0;
      while (Date.now() - startedAt < recordingDurationMs) {
        await keyboard.press('Space');
        if (actionIndex % 2 === 0) await keyboard.press('X');
        actionIndex++;
        await page.waitForTimeout(650);
      }
      await keyboard.up('D');
      await page.waitForTimeout(300);
    } finally {
      await context.close();
    }

    if (!video) throw new Error(`No video recorder was created for world ${worldId}.`);
    const rawVideoPath = await video.path();
    const rawSize = (await stat(rawVideoPath)).size;
    const videoPath = path.join(outputDirectory, `world${worldId}.webm`);
    if (rawSize <= maxVideoBytes) {
      await writeFile(videoPath, await readFile(rawVideoPath));
    } else {
      if (!ffmpegPath) {
        throw new Error(`world${worldId}.webm is ${rawSize} bytes and no Playwright ffmpeg encoder was found.`);
      }
      compressVideo(ffmpegPath, rawVideoPath, videoPath, 'balanced');
      if ((await stat(videoPath)).size > maxVideoBytes) {
        compressVideo(ffmpegPath, rawVideoPath, videoPath, 'small');
      }
    }

    const finalSize = (await stat(videoPath)).size;
    if (finalSize > maxVideoBytes) {
      throw new Error(`world${worldId}.webm is ${finalSize} bytes; the 1.5 MB limit was not met.`);
    }
    if ((await stat(posterPath)).size === 0) {
      throw new Error(`world${worldId}.webp poster is empty.`);
    }
    console.log(`Recorded world ${worldId}: ${finalSize} bytes.`);
  }
} finally {
  await browser.close();
  await rm(temporaryDirectory, { recursive: true, force: true });
}
