/**
 * Persistent save data & settings manager using localStorage.
 * Safe in non-browser environments (unit tests) via in-memory fallback.
 */

const STORAGE_KEY = 'super_pip_pixel_kingdom_v1';

export const DEFAULT_SAVE_DATA = {
  unlockedWorlds: 1,
  bestScore: 0,
  totalCoins: 0,
  worldBestScores: {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  },
  tutorialSeen: false,
  settings: {
    musicOn: true,
    sfxOn: true,
    musicVolume: 0.65,
    sfxVolume: 0.8,
    touchMode: 'auto', // 'auto' | 'on' | 'off'
  },
};

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_SAVE_DATA));
}

function getStorageSafe(storageObj) {
  if (storageObj) return storageObj;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSaveData(storageObj) {
  const store = getStorageSafe(storageObj);
  const base = cloneDefaults();
  if (!store) return base;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const parsedWorldScores =
      parsed.worldBestScores && typeof parsed.worldBestScores === 'object'
        ? parsed.worldBestScores
        : {};
    const sanitizedWorldScores = {};
    for (let worldId = 1; worldId <= 5; worldId++) {
      sanitizedWorldScores[worldId] = Math.max(
        0,
        Number(parsedWorldScores[worldId]) || 0,
      );
    }
    const parsedSettings =
      parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
    const touchMode = ['auto', 'on', 'off'].includes(parsedSettings.touchMode)
      ? parsedSettings.touchMode
      : base.settings.touchMode;
    return {
      unlockedWorlds: Math.max(1, Math.min(5, Number(parsed.unlockedWorlds) || 1)),
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      totalCoins: Math.max(0, Number(parsed.totalCoins) || 0),
      worldBestScores: sanitizedWorldScores,
      tutorialSeen: Boolean(parsed.tutorialSeen),
      settings: {
        ...base.settings,
        musicOn: parsedSettings.musicOn !== false,
        sfxOn: parsedSettings.sfxOn !== false,
        musicVolume: Math.max(
          0,
          Math.min(1, Number.isFinite(Number(parsedSettings.musicVolume))
            ? Number(parsedSettings.musicVolume)
            : base.settings.musicVolume),
        ),
        sfxVolume: Math.max(
          0,
          Math.min(1, Number.isFinite(Number(parsedSettings.sfxVolume))
            ? Number(parsedSettings.sfxVolume)
            : base.settings.sfxVolume),
        ),
        touchMode,
      },
    };
  } catch {
    return base;
  }
}

export function saveGameData(data, storageObj) {
  const store = getStorageSafe(storageObj);
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function recordLevelCompletion(data, worldIndex, score, coinsEarned) {
  const next = {
    ...data,
    worldBestScores: { ...data.worldBestScores },
    settings: { ...data.settings },
  };
  next.bestScore = Math.max(next.bestScore, Math.round(score));
  next.worldBestScores[worldIndex] = Math.max(
    next.worldBestScores[worldIndex] || 0,
    Math.round(score),
  );
  next.totalCoins = Math.max(0, next.totalCoins + Math.max(0, Math.round(coinsEarned)));
  if (worldIndex >= next.unlockedWorlds && worldIndex < 5) {
    next.unlockedWorlds = worldIndex + 1;
  }
  return next;
}

export function resetSaveData(storageObj) {
  const fresh = cloneDefaults();
  saveGameData(fresh, storageObj);
  return fresh;
}
