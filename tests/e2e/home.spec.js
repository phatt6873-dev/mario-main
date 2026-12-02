import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

test('homepage loads without browser or network errors and has no horizontal overflow', async ({ page }) => {
  const consoleErrors = [];
  const failedRequests = [];
  const badResponses = [];

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('requestfailed', (request) => {
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') {
      failedRequests.push(`${request.method()} ${request.url()}`);
    }
  });
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
  });

  await page.goto('/');
  await page.locator('#home-world-grid .home-world-card').first().waitFor();
  await expect(page).toHaveTitle(/Super Pip/);
  await expect.poll(() =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);

  const screenshotDirectory = path.resolve('test-results', 'screenshots');
  await mkdir(screenshotDirectory, { recursive: true });
  await page.screenshot({
    path: path.join(screenshotDirectory, `${test.info().project.name}.png`),
    fullPage: true,
  });

  expect(consoleErrors, 'browser console errors').toEqual([]);
  expect(failedRequests, 'failed network requests').toEqual([]);
  expect(badResponses, 'HTTP errors').toEqual([]);
});

test('internal navigation and the play menu work', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero-gameplay-image')).toHaveAttribute('src', './media/gameplay/world1.webp');
  await expect.poll(() =>
    page.locator('.hero-gameplay-image').evaluate((image) => image.complete && image.naturalWidth === 1280),
  ).toBe(true);
  await expect(page.locator('.title-mascot-sheet')).toHaveAttribute('src', './assets/images/player/pip-walk-cycle.svg');
  await expect(page.locator('[data-hero-action], .hero-demo-controls, .hero-demo-button')).toHaveCount(0);
  await page.getByRole('link', { name: 'Thế giới', exact: true }).click();
  await expect(page).toHaveURL(/#the-gioi$/);
  await page.locator('#btn-howto').click();
  await expect(page).toHaveURL(/#cach-choi$/);
  await expect(page.locator('#home-guide-steps > li')).toHaveCount(5);
  const motionToggle = page.locator('.home-guide-motion-toggle');
  await expect(motionToggle).toHaveAttribute('aria-pressed', 'true');
  await motionToggle.click();
  await expect(motionToggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.home-character-name')).toHaveText([
    'Pip', 'Nấm Cáu', 'Rùa Gai', 'Sinh vật bay', 'Trùm cuối',
  ]);
  await expect(page.locator('section[aria-labelledby="characters-heading"] .home-eyebrow')).toHaveCount(0);
  await page.locator('#btn-play').click();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'playing');
});

test('homepage interaction states and mobile profile layout stay clear', async ({ page }) => {
  await page.goto('/');

  const keycap = page.locator('.menu-control-hint kbd').first();
  await page.locator('.menu-control-hint').scrollIntoViewIfNeeded();
  await keycap.hover();
  await expect(keycap).toHaveCSS('background-color', 'rgb(255, 212, 59)');

  const playButton = page.locator('#btn-play');
  await playButton.hover();
  await expect(playButton).toHaveCSS('background-image', /rgb\(255, 240, 166\)/);
  await page.mouse.down();
  await expect(playButton).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 3)');
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(page.locator('body')).toHaveAttribute('data-state', 'title');

  const worldCard = page.locator('#home-world-grid .home-world-card').first();
  await worldCard.scrollIntoViewIfNeeded();
  await worldCard.hover();
  await expect(worldCard).toHaveCSS('border-color', 'rgb(255, 212, 59)');
  await page.mouse.down();
  await expect(worldCard).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 2)');
  await page.mouse.move(0, 0);
  await page.mouse.up();

  await page.setViewportSize({ width: 320, height: 740 });
  const profileLayoutFits = await page.evaluate(() => {
    const profile = document.querySelector('.home-profile-card');
    const footer = document.querySelector('.home-footer');
    const logo = document.querySelector('.title-lockup');
    const gameplay = document.querySelector('.hero-gameplay');
    return document.documentElement.scrollWidth <= document.documentElement.clientWidth
      && logo.scrollWidth <= logo.clientWidth
      && gameplay.scrollWidth <= gameplay.clientWidth
      && profile.scrollWidth <= profile.clientWidth
      && [...profile.querySelectorAll('.home-profile-details dd')].every((value) =>
        value.scrollWidth <= value.clientWidth)
      && footer.scrollWidth <= footer.clientWidth;
  });
  expect(profileLayoutFits).toBe(true);

  const profileFont = await page.locator('.home-profile-card').evaluate((element) =>
    getComputedStyle(element).fontFamily);
  expect(profileFont).toContain('Be Vietnam Pro');
});

test('difficulty and boss filters show only matching worlds', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('#home-world-grid .home-world-card');
  const cases = [
    { filter: 'all', ids: ['1', '2', '3', '4', '5'] },
    { filter: 'easy', ids: ['1'] },
    { filter: 'medium', ids: ['2', '3'] },
    { filter: 'hard', ids: ['4', '5'] },
    { filter: 'boss', ids: ['4', '5'] },
  ];

  for (const { filter, ids } of cases) {
    const button = page.locator(`[data-world-filter="${filter}"]`);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(cards).toHaveCount(5);
    await expect(page.locator('#home-world-grid .home-world-card:visible')).toHaveCount(ids.length);
    await expect(page.locator('#world-filter-status')).toContainText(`${ids.length}/5`);
    await expect.poll(() =>
      page.locator('#home-world-grid .home-world-card:visible').evaluateAll((visible) =>
        visible.map((card) => card.dataset.worldId),
      ),
    ).toEqual(ids);
  }
});

test('gameplay recordings load and reduced motion uses the poster', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const video = page.locator('#gameplay-video');
  const poster = page.locator('#gameplay-poster');
  await expect(video).toBeHidden();
  await expect(poster).toBeVisible();
  await expect(video).not.toHaveAttribute('src', /world\d+\.webm/);
  await expect(poster).toHaveAttribute('src', './media/gameplay/world1.webp');
  await expect(page.locator('#gameplay-toggle-pause')).toBeHidden();
  await page.locator('[data-gallery-next]').click();
  await expect(poster).toHaveAttribute('alt', 'Pip đang khám phá Rừng nấm');
  await expect(poster).toHaveAttribute('src', './media/gameplay/world2.webp');
});

test('gameplay video loads only when its section enters the viewport and pause works', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('#gameplay-preview');
  const video = page.locator('#gameplay-video');
  const pauseButton = page.locator('#gameplay-toggle-pause');

  await expect(video).not.toHaveAttribute('src', /world\d+\.webm/);
  await section.scrollIntoViewIfNeeded();
  await expect(video).toHaveAttribute('src', './media/gameplay/world1.webm');
  await page.waitForFunction(() => document.getElementById('gameplay-video')?.readyState >= 1, null, {
    timeout: 15_000,
  });
  await pauseButton.click();
  await expect(pauseButton).toHaveText('Tiếp tục video');
  await pauseButton.click();
  await expect(pauseButton).toHaveText('Tạm dừng video');
});

test('unconfigured account form explains Supabase setup and keeps guest mode available', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#leaderboard-demo')).toContainText('Chế độ thử');
  await expect(page.locator('#home-records-body tr')).toHaveCount(3);
  await page.locator('#account-open').click();
  await expect(page.locator('#account-dialog')).toBeVisible();
  await expect(page.locator('#account-message')).toContainText('thiếu Supabase URL');
  await expect(page.locator('#account-submit')).toBeDisabled();
  await expect(page.locator('#account-display-name')).toBeHidden();
  await page.locator('#account-email').fill('pip@example.com');
  await page.locator('#account-password').fill('Pixel123!');
  await expect(page.locator('#account-password')).toHaveAttribute('autocomplete', 'current-password');
  await page.locator('#account-form').evaluate((form) => form.requestSubmit());
  await expect(page.locator('#account-message')).toContainText('thiếu Supabase URL');
  await page.locator('[data-account-mode="signup"]').click();
  await expect(page.locator('#account-display-name')).toBeVisible();
  await expect(page.locator('#account-display-name')).toHaveAttribute('required', '');
  await expect(page.locator('#account-password')).toHaveAttribute('autocomplete', 'new-password');
  expect(await page.locator('#account-dialog').evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
  await page.locator('#account-display-name').fill('Người chơi');
  await page.locator('#account-form').evaluate((form) => form.requestSubmit());
  await expect(page.locator('#account-message')).toContainText('thiếu Supabase URL');
  await expect(page.locator('#account-dialog')).toBeVisible();
  await page.locator('#account-guest').click();
  await expect(page.locator('#account-dialog')).toBeHidden();
});
