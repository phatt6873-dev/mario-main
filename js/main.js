/**
 * Application bootstrap wiring Input, Audio, UI, Storage, and Game loop.
 */

import { AudioEngine } from './audio.js';
import { InputManager } from './input.js';
import { UIManager } from './ui.js';
import { Game } from './game.js';
import { initHomepage } from './homepage.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;

  const audio = new AudioEngine();
  const input = new InputManager();
  input.bind();

  // Bind mobile multi-touch buttons
  input.bindTouchButton(document.getElementById('touch-left'), 'left');
  input.bindTouchButton(document.getElementById('touch-right'), 'right');
  input.bindTouchButton(document.getElementById('touch-jump'), 'jump');
  input.bindTouchButton(document.getElementById('touch-run'), 'run');
  input.bindTouchButton(document.getElementById('touch-fire'), 'fire');

  let game = null;
  let homepage = null;

  const ui = new UIManager({
    onPlay: (worldId) => game?.startGame(worldId),
    onHomepageRefresh: (saveData) => homepage?.refresh(saveData),
    onNextLevel: () => game?.nextLevel(),
    onRestartLevel: () => game?.restartCurrentLevel(),
    onMainMenu: () => game?.returnToMainMenu(),
    onTogglePause: () => game?.togglePause(),
    onToggleMute: () => game?.toggleMute(),
    onSettingChange: (patch) => game?.updateSettings(patch),
    onResetSave: () => game?.resetProgress(),
    onClickSfx: () => {
      audio.unlock();
      audio.playSfx('click');
    },
  });

  game = new Game({ canvas, input, audio, ui });
  homepage = initHomepage({
    onPlay: (worldId) => game?.startGame(worldId),
    sprites: game.sprites,
  });

  // Unlock Web Audio & start menu music on first user gesture
  const unlockOnce = () => {
    audio.unlock();
    if (game.state === 'title') {
      audio.playMusic('menu');
    }
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true });
  window.addEventListener('keydown', unlockOnce, { once: true });

  // Global M shortcut for quick mute
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') {
      game.toggleMute();
    }
  });

  // Update responsive touch overlay on resize
  window.addEventListener('resize', () => {
    ui.updateTouchVisibility(game.saveData.settings.touchMode);
  });

  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';
  game.init({ autostart });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
