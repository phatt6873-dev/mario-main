/**
 * UI & Modal Manager for Menus, Level Select, Settings, HUD, Pause, Victory, Game Over, and Touch Controls.
 */

import { WORLD_METADATA } from './level.js';

function createHeartSvg(filled) {
  const fill = filled ? '#e03131' : 'none';
  const hi = filled ? '#ff8787' : 'none';
  return `
    <svg class="hud-heart-svg" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 2h4v1h2V2h4v1h2v5h-1v2h-2v2h-2v2H6v-2H4v-2H2V8H1V3h2V2z" fill="${fill}" stroke="#1b1106" stroke-width="1.5"/>
      ${filled ? `<rect x="3" y="4" width="2" height="2" fill="${hi}"/>` : ''}
    </svg>
  `;
}

export class UIManager {
  constructor(callbacks) {
    this.cb = callbacks;
    this.els = {
      hud: document.getElementById('game-hud'),
      hudScore: document.getElementById('hud-score'),
      hudCoins: document.getElementById('hud-coins'),
      hudLives: document.getElementById('hud-lives-icons'),
      hudWorld: document.getElementById('hud-world'),
      hudTime: document.getElementById('hud-time'),
      hudPower: document.getElementById('hud-power-text'),
      hudBuff: document.getElementById('hud-buff-badge'),
      hudBuffText: document.getElementById('hud-buff-text'),
      hudBuffTimer: document.getElementById('hud-buff-timer'),
      btnMute: document.getElementById('btn-hud-mute'),
      iconSoundOn: document.getElementById('icon-sound-on'),
      iconSoundOff: document.getElementById('icon-sound-off'),
      btnPause: document.getElementById('btn-hud-pause'),

      bossHud: document.getElementById('boss-hud'),
      bossName: document.getElementById('boss-name'),
      bossFill: document.getElementById('boss-bar-fill'),
      bossGhost: document.getElementById('boss-bar-ghost'),
      bossHpText: document.getElementById('boss-hp-text'),

      screenMenu: document.getElementById('screen-menu'),
      menuBestScore: document.getElementById('menu-best-score'),
      menuTotalCoins: document.getElementById('menu-total-coins'),
      menuWorldsUnlocked: document.getElementById('menu-worlds-unlocked'),

      modalLevels: document.getElementById('modal-levels'),
      levelGrid: document.getElementById('level-grid'),
      modalSettings: document.getElementById('modal-settings'),
      modalAbout: document.getElementById('modal-about'),
      modalPause: document.getElementById('modal-pause'),
      pauseWorldInfo: document.getElementById('pause-world-info'),

      modalVictory: document.getElementById('modal-victory'),
      victoryWorldName: document.getElementById('victory-world-name'),
      winScore: document.getElementById('win-score'),
      winCoins: document.getElementById('win-coins'),
      winTime: document.getElementById('win-time'),
      winBest: document.getElementById('win-best'),
      btnNextLevel: document.getElementById('btn-next-level'),

      modalGameOver: document.getElementById('modal-gameover'),
      gameoverHearts: document.getElementById('gameover-hearts'),
      loseScore: document.getElementById('lose-score'),
      loseWorld: document.getElementById('lose-world'),

      settingMusicToggle: document.getElementById('setting-music-toggle'),
      settingMusicVol: document.getElementById('setting-music-vol'),
      settingSfxToggle: document.getElementById('setting-sfx-toggle'),
      settingSfxVol: document.getElementById('setting-sfx-vol'),
      settingTouchMode: document.getElementById('setting-touch-mode'),
      btnResetSave: document.getElementById('btn-reset-save'),

      touchControls: document.getElementById('touch-controls'),
      curtain: document.getElementById('transition-curtain'),
      canvas: document.getElementById('game-canvas'),
    };

    this._lastHud = {};
    this._settingsSource = 'menu';
    this._modalReturnFocus = new Map();
    this._bindEvents();
  }

  _bindEvents() {
    document.getElementById('btn-play')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onPlay?.(1);
    });
    document.getElementById('btn-levels')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.openModal('modal-levels');
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this._settingsSource = 'menu';
      this.openModal('modal-settings');
    });
    document.getElementById('btn-about')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this.openModal('modal-about');
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onClickSfx?.();
        const id = btn.getAttribute('data-close-modal');
        this.closeModal(id);
        this._restoreSettingsSource(id);
      });
    });

    document.addEventListener('keydown', (event) => {
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      const modal = openModals[openModals.length - 1];
      if (!modal) return;

      if (
        event.key === 'Escape' &&
        ['modal-levels', 'modal-settings', 'modal-about'].includes(modal.id)
      ) {
        event.preventDefault();
        event.stopPropagation();
        this.closeModal(modal.id);
        this._restoreSettingsSource(modal.id);
        return;
      }

      if (event.key === 'Escape' && modal.id === 'modal-pause') {
        event.preventDefault();
        event.stopPropagation();
        this.cb.onTogglePause?.();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = this._getFocusableElements(modal);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!modal.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    this.els.btnMute?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onToggleMute?.();
    });
    this.els.btnPause?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onTogglePause?.();
    });

    document.getElementById('btn-resume')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onTogglePause?.();
    });
    document.getElementById('btn-pause-restart')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onRestartLevel?.();
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      this.cb.onClickSfx?.();
      this._settingsSource = 'pause';
      this.els.modalPause.classList.add('hidden');
      this.openModal('modal-settings');
    });
    document.getElementById('btn-pause-menu')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onMainMenu?.();
    });

    this.els.btnNextLevel?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onNextLevel?.();
    });
    document.getElementById('btn-win-menu')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onMainMenu?.();
    });

    document.getElementById('btn-try-again')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onRestartLevel?.();
    });
    document.getElementById('btn-lose-menu')?.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.cb.onMainMenu?.();
    });

    // Settings controls
    this.els.settingMusicToggle?.addEventListener('click', () => {
      const next = this.els.settingMusicToggle.getAttribute('aria-pressed') !== 'true';
      this.cb.onSettingChange?.({ musicOn: next });
    });
    this.els.settingMusicVol?.addEventListener('input', (e) => {
      this.cb.onSettingChange?.({ musicVolume: Number(e.target.value) / 100 });
    });
    this.els.settingSfxToggle?.addEventListener('click', () => {
      const next = this.els.settingSfxToggle.getAttribute('aria-pressed') !== 'true';
      this.cb.onSettingChange?.({ sfxOn: next });
    });
    this.els.settingSfxVol?.addEventListener('input', (e) => {
      this.cb.onSettingChange?.({ sfxVolume: Number(e.target.value) / 100 });
    });
    this.els.settingTouchMode?.addEventListener('change', (e) => {
      this.cb.onSettingChange?.({ touchMode: e.target.value });
    });
    this.els.btnResetSave?.addEventListener('click', () => {
      this.cb.onResetSave?.();
    });
  }

  flashTransition(callback) {
    this.els.curtain.classList.add('active');
    setTimeout(() => {
      callback?.();
      setTimeout(() => {
        this.els.curtain.classList.remove('active');
      }, 80);
    }, 150);
  }

  openModal(id) {
    const modal = document.getElementById(id);
    if (!modal || !modal.classList.contains('hidden')) return;
    this._modalReturnFocus.set(id, document.activeElement);
    modal.classList.remove('hidden');
    this._getFocusableElements(modal)[0]?.focus();
  }

  closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('hidden');
    const returnFocus = this._modalReturnFocus.get(id);
    this._modalReturnFocus.delete(id);
    if (returnFocus?.isConnected && !returnFocus.closest('.hidden')) returnFocus.focus();
  }

  _restoreSettingsSource(id) {
    if (id === 'modal-settings' && this._settingsSource === 'pause') {
      this.els.modalPause.classList.remove('hidden');
      document.getElementById('btn-pause-settings')?.focus();
    }
  }

  _getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => !element.closest('.hidden'));
  }

  closeAllModals() {
    [
      'modal-levels',
      'modal-settings',
      'modal-about',
      'modal-pause',
      'modal-victory',
      'modal-gameover',
    ].forEach((id) => document.getElementById(id)?.classList.add('hidden'));
    this._modalReturnFocus.clear();
  }

  setStateView(state, saveData) {
    const previousState = document.body.dataset.state;
    document.body.dataset.state = state;
    this.closeAllModals();

    if (state === 'title') {
      this.els.screenMenu.classList.remove('hidden');
      this.els.hud.classList.add('hidden');
      this.els.bossHud.classList.add('hidden');
      this.els.touchControls.classList.add('hidden');
      this.refreshMenuStats(saveData);
      if (previousState !== 'title') document.getElementById('btn-play')?.focus();
    } else if (state === 'playing') {
      this.els.screenMenu.classList.add('hidden');
      this.els.hud.classList.remove('hidden');
      this.updateTouchVisibility(saveData.settings.touchMode);
      this.els.canvas.focus();
    } else if (state === 'paused') {
      this.els.screenMenu.classList.add('hidden');
      this.els.hud.classList.remove('hidden');
      this.openModal('modal-pause');
    } else if (state === 'gameover') {
      this.els.screenMenu.classList.add('hidden');
      this.els.bossHud.classList.add('hidden');
      this.els.touchControls.classList.add('hidden');
    }
  }

  refreshMenuStats(saveData) {
    this.els.menuBestScore.textContent = String(saveData.bestScore).padStart(6, '0');
    this.els.menuTotalCoins.textContent = String(saveData.totalCoins);
    this.els.menuWorldsUnlocked.textContent = `${saveData.unlockedWorlds}/${WORLD_METADATA.length}`;
    this.renderLevelSelect(saveData);
    this.cb.onHomepageRefresh?.(saveData);
    this.syncSettingsUI(saveData.settings);
  }

  renderLevelSelect(saveData) {
    this.els.levelGrid.innerHTML = '';
    for (const w of WORLD_METADATA) {
      const best = saveData.worldBestScores[w.id] || 0;
      const unlocked = w.id <= saveData.unlockedWorlds;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card';
      btn.classList.toggle('is-locked', !unlocked);
      btn.setAttribute('aria-disabled', String(!unlocked));
      btn.setAttribute(
        'aria-label',
        unlocked
          ? `Chọn màn ${w.code}: ${w.name}, điểm cao ${String(best).padStart(6, '0')}`
          : `Màn ${w.code}: ${w.name}, đang khóa. Hoàn thành màn trước để mở.`,
      );
      btn.innerHTML = `
        <span class="level-card-swatch" style="background:${w.swatch}"></span>
        <span class="level-card-world">WORLD ${w.code}</span>
        <span class="level-card-title">${w.name}</span>
        <span class="level-card-meta">${unlocked ? `Best: ${String(best).padStart(6, '0')}` : 'LOCKED · Hoàn thành màn trước'}</span>
      `;
      btn.addEventListener('click', () => {
        if (!unlocked) return;
        btn.blur();
        this.closeModal('modal-levels');
        this.cb.onPlay?.(w.id);
      });
      this.els.levelGrid.appendChild(btn);
    }
  }

  syncSettingsUI(settings) {
    this.els.settingMusicToggle.setAttribute('aria-pressed', String(settings.musicOn));
    this.els.settingMusicToggle.textContent = settings.musicOn ? 'ON' : 'OFF';
    this.els.settingMusicVol.value = String(Math.round(settings.musicVolume * 100));

    this.els.settingSfxToggle.setAttribute('aria-pressed', String(settings.sfxOn));
    this.els.settingSfxToggle.textContent = settings.sfxOn ? 'ON' : 'OFF';
    this.els.settingSfxVol.value = String(Math.round(settings.sfxVolume * 100));

    this.els.settingTouchMode.value = settings.touchMode || 'auto';

    const muted = !settings.musicOn && !settings.sfxOn;
    this.els.iconSoundOn.classList.toggle('hidden', muted);
    this.els.iconSoundOff.classList.toggle('hidden', !muted);
    this.updateTouchVisibility(settings.touchMode);
  }

  updateTouchVisibility(touchMode) {
    if (document.body.dataset.state !== 'playing') {
      this.els.touchControls.classList.add('hidden');
      return;
    }
    const isTouchDevice =
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 900 ||
      'ontouchstart' in window;
    const show = touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);
    this.els.touchControls.classList.toggle('hidden', !show);
  }

  updateHud({ score, coins, lives, maxLives, worldCode, worldName, timeLeft, power, starTimer, speedTimer }) {
    const scoreStr = String(Math.round(score)).padStart(6, '0');
    if (this._lastHud.score !== scoreStr) {
      this._lastHud.score = scoreStr;
      this.els.hudScore.textContent = scoreStr;
      document.body.dataset.score = String(Math.round(score));
    }

    const coinStr = String(coins).padStart(2, '0');
    if (this._lastHud.coins !== coinStr) {
      this._lastHud.coins = coinStr;
      this.els.hudCoins.textContent = coinStr;
      document.body.dataset.coins = String(coins);
    }

    if (this._lastHud.lives !== lives) {
      this._lastHud.lives = lives;
      document.body.dataset.lives = String(lives);
      let html = '';
      for (let i = 0; i < maxLives; i++) {
        html += createHeartSvg(i < lives);
      }
      this.els.hudLives.innerHTML = html;
    }

    if (this._lastHud.worldCode !== worldCode) {
      this._lastHud.worldCode = worldCode;
      this.els.hudWorld.textContent = worldCode;
      this.els.pauseWorldInfo.textContent = `WORLD ${worldCode} · ${worldName}`;
      document.body.dataset.world = worldCode;
    }

    const timeInt = Math.max(0, Math.ceil(timeLeft));
    if (this._lastHud.time !== timeInt) {
      this._lastHud.time = timeInt;
      this.els.hudTime.textContent = String(timeInt);
    }

    const powerLabel = power === 'fire' ? 'FIRE' : power === 'big' ? 'SUPER' : 'SMALL';
    if (this._lastHud.power !== powerLabel) {
      this._lastHud.power = powerLabel;
      this.els.hudPower.textContent = powerLabel;
      document.body.dataset.power = power;
    }

    if (starTimer > 0) {
      this.els.hudBuff.classList.remove('hidden');
      this.els.hudBuffText.textContent = 'STAR';
      this.els.hudBuffTimer.textContent = `${Math.ceil(starTimer)}s`;
    } else if (speedTimer > 0) {
      this.els.hudBuff.classList.remove('hidden');
      this.els.hudBuffText.textContent = 'SPEED';
      this.els.hudBuffTimer.textContent = `${Math.ceil(speedTimer)}s`;
    } else {
      this.els.hudBuff.classList.add('hidden');
    }
  }

  updateBossHud(boss) {
    if (!boss || !boss.alive) {
      this.els.bossHud.classList.add('hidden');
      return;
    }
    this.els.bossHud.classList.remove('hidden');
    this.els.bossName.textContent = boss.name;
    const ratio = Math.max(0, boss.hp / boss.maxHp);
    this.els.bossFill.style.transform = `scaleX(${ratio})`;
    this.els.bossGhost.style.transform = `scaleX(${ratio})`;
    this.els.bossHpText.textContent = `${boss.hp}/${boss.maxHp}`;
  }

  showVictory({ worldId, worldCode, worldName, score, coins, clearTime, bestScore }) {
    this.setStateView('gameover');
    this.els.victoryWorldName.textContent =
      worldId === 5 ? 'ALL WORLDS CONQUERED!' : `WORLD ${worldCode} · ${worldName} CLEAR`;
    this.els.winScore.textContent = String(Math.round(score)).padStart(6, '0');
    this.els.winCoins.textContent = String(coins).padStart(2, '0');
    this.els.winTime.textContent = `${Math.round(clearTime)}s`;
    this.els.winBest.textContent = String(Math.round(bestScore)).padStart(6, '0');
    this.els.btnNextLevel.textContent = worldId >= 5 ? 'PLAY AGAIN' : 'NEXT LEVEL';
    this.openModal('modal-victory');
  }

  showGameOver({ score, worldCode, maxLives }) {
    this.setStateView('gameover');
    let heartsHtml = '';
    for (let i = 0; i < maxLives; i++) {
      heartsHtml += createHeartSvg(false);
    }
    this.els.gameoverHearts.innerHTML = heartsHtml;
    this.els.loseScore.textContent = String(Math.round(score)).padStart(6, '0');
    this.els.loseWorld.textContent = worldCode;
    this.openModal('modal-gameover');
  }
}
