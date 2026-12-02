import { WORLD_METADATA } from './level.js';
import { initLeaderboard } from './leaderboard.js';

const WORLD_PRESENTATION = [
  {
    id: 1,
    title: 'Đồng cỏ xanh',
    category: 'ĐỒNG CỎ',
    description: 'Băng qua đồi xanh, ống nước và những kẻ địch đầu tiên.',
    difficulty: 'easy',
    difficultyLabel: 'Dễ',
    boss: false,
  },
  {
    id: 2,
    title: 'Rừng nấm',
    category: 'RỪNG NẤM',
    description: 'Nhảy qua những tán nấm và sinh vật bay trong rừng.',
    difficulty: 'medium',
    difficultyLabel: 'Trung bình',
    boss: false,
  },
  {
    id: 3,
    title: 'Hang động tinh thể',
    category: 'HANG ĐỘNG',
    description: 'Tìm đường qua tinh thể, bẫy gai và thang máy bí ẩn.',
    difficulty: 'medium',
    difficultyLabel: 'Trung bình',
    boss: false,
  },
  {
    id: 4,
    title: 'Lâu đài dung nham',
    category: 'DUNG NHAM',
    description: 'Vượt cầu nóng chảy và đối đầu Magma Warden.',
    difficulty: 'hard',
    difficultyLabel: 'Khó',
    boss: true,
  },
  {
    id: 5,
    title: 'Pháo đài cuối cùng',
    category: 'ẢI CUỐI',
    description: 'Chinh phục pháo đài hoàng gia và Emperor Rex.',
    difficulty: 'hard',
    difficultyLabel: 'Khó',
    boss: true,
  },
];

const ITEMS = [
  { sprite: 'mushroom_big', name: 'Nấm sức mạnh', description: 'Giúp Pip lớn hơn và chịu thêm một đòn.' },
  { sprite: 'mushroom_speed', name: 'Nấm tốc độ', description: 'Tăng tốc di chuyển trong thời gian ngắn.' },
  { sprite: 'fire_flower', name: 'Hoa lửa', description: 'Mở khóa khả năng bắn cầu lửa.' },
  { sprite: 'star', name: 'Ngôi sao', description: 'Tạm thời giúp Pip bất khả chiến bại.' },
];

const CHARACTERS = [
  { type: 'player', sprite: 'small_normal_idle', name: 'Pip', description: 'Nhân vật người chơi' },
  { type: 'enemy', sprite: 'mushroom_1', name: 'Nấm Cáu', description: 'Kẻ địch nấm gai' },
  { type: 'enemy', sprite: 'thorn_turtle_1', name: 'Rùa Gai', description: 'Kẻ địch mai gai' },
  { type: 'enemy', sprite: 'flyer_1', name: 'Sinh vật bay', description: 'Đối thủ trên không' },
  { type: 'enemy', sprite: 'boss', name: 'Trùm cuối', description: 'Kẻ canh giữ pháo đài' },
];

const GAME_CONTROLS = [
  { id: 'move', label: 'DI CHUYỂN', keys: ['A', 'D'], alternatives: ['←', '→'] },
  { id: 'jump', label: 'NHẢY', keys: ['SPACE'], alternatives: ['W', '↑'] },
  { id: 'run', label: 'CHẠY', keys: ['SHIFT'], alternatives: [] },
  { id: 'fire', label: 'BẮN', keys: ['X'], alternatives: ['J'] },
];

const GUIDE_STEPS = [
  {
    title: 'Di chuyển',
    description: 'Dùng A/D hoặc các phím mũi tên. Điện thoại có nút cảm ứng khi bắt đầu màn.',
    controls: ['move'],
    sprite: ['player', 'small_normal_walk1'],
  },
  {
    title: 'Nhảy và chạy',
    description: 'Nhấn Space để nhảy; giữ lâu hơn để nhảy cao. Giữ Shift khi di chuyển để chạy nhanh.',
    controls: ['jump', 'run'],
    sprite: ['player', 'small_normal_jump'],
  },
  {
    title: 'Đánh kẻ địch',
    description: 'Nhảy lên đầu để dẫm kẻ địch. Khi có Hoa lửa, nhấn X để bắn cầu lửa.',
    controls: ['jump', 'fire'],
    sprite: ['enemies', 'mushroom_1'],
  },
  {
    title: 'Thu thập',
    description: 'Nhặt xu và vật phẩm trong màn. Mỗi xu cộng 100 điểm; đủ 100 xu nhận thêm một mạng.',
    controls: ['move', 'jump'],
    sprite: ['items', 'coin_1'],
  },
  {
    title: 'Hoàn thành màn',
    description: 'Đến cờ cuối màn; ở màn có trùm, hạ trùm trước rồi chạm cờ để mở thế giới kế tiếp.',
    controls: ['move'],
    sprite: ['enemies', 'boss'],
  },
];

function createTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  element.className = className;
  element.textContent = text;
  return element;
}

function imagePath(worldId) {
  return `./img/worlds/world${worldId}.webp`;
}

function createSpriteImage(sprite, alt, className) {
  if (!sprite) return null;
  const image = document.createElement('img');
  image.className = className;
  image.alt = alt;
  image.width = sprite.width;
  image.height = sprite.height;
  image.src = sprite.toDataURL('image/png');
  return image;
}

export function initHomepage({ onPlay, sprites } = {}) {
  const worldGrid = document.getElementById('home-world-grid');
  const filterButtons = Array.from(document.querySelectorAll('[data-world-filter]'));
  const filterStatus = document.getElementById('world-filter-status');
  const filterEmptyState = document.getElementById('world-empty-state');
  const itemsGrid = document.getElementById('home-items-grid');
  const charactersGrid = document.getElementById('home-characters-grid');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeFilter = 'all';
  let serverWorldRecords = new Map();
  let leaderboard;

  function getWorld(worldId) {
    return WORLD_PRESENTATION.find((world) => world.id === worldId);
  }

  function createWorldCard(world, metadata, saveData) {
    const unlocked = world.id <= saveData.unlockedWorlds;
    const bestScore = saveData.worldBestScores?.[world.id] || 0;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'home-world-card home-reveal';
    card.style.setProperty('--world-color', metadata.swatch);
    card.style.setProperty('--card-delay', `${(world.id - 1) * 70}ms`);
    card.dataset.worldId = String(world.id);
    card.dataset.difficulty = world.difficulty;
    card.dataset.hasBoss = String(world.boss);
    card.setAttribute('aria-disabled', String(!unlocked));
    card.setAttribute(
      'aria-label',
      unlocked
        ? `Chơi thế giới ${metadata.code}: ${world.title}, độ khó ${world.difficultyLabel}${world.boss ? ', có trùm cuối' : ''}`
        : `Thế giới ${metadata.code}: ${world.title}, đang khóa. Hoàn thành thế giới trước để mở.`,
    );

    const art = document.createElement('span');
    art.className = `home-world-art world-art-${world.id}`;
    art.setAttribute('aria-hidden', 'true');

    const image = document.createElement('img');
    image.className = 'home-world-image';
    image.alt = `Bản đồ ${world.title}, thế giới ${metadata.code}`;
    image.width = 1280;
    image.height = 720;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.addEventListener('load', () => {
      art.classList.add('has-gameplay-image');
    }, { once: true });
    image.src = imagePath(world.id);

    const artCode = createTextElement('span', 'home-world-art-code', metadata.code);
    const artIndex = createTextElement('span', 'home-world-art-index', String(world.id).padStart(2, '0'));
    art.append(image, artCode, artIndex);

    const body = document.createElement('span');
    body.className = 'home-world-body';
    const category = createTextElement('span', 'home-world-category', world.category);
    const title = createTextElement('span', 'home-world-title', world.title);
    const description = createTextElement('span', 'home-world-description', world.description);
    const badges = document.createElement('span');
    badges.className = 'home-world-badges';
    badges.append(
      createTextElement('span', 'home-world-difficulty', `Độ khó: ${world.difficultyLabel}`),
      createTextElement('span', 'home-world-boss', world.boss ? 'Có trùm' : 'Không có trùm'),
    );
    const record = createTextElement(
      'span',
      'home-world-record',
      serverWorldRecords.has(world.id)
        ? `Kỷ lục: ${serverWorldRecords.get(world.id).profiles?.display_name || 'Người chơi'} · ${String(serverWorldRecords.get(world.id).score).padStart(6, '0')}`
        : bestScore ? `Kỷ lục cá nhân: ${String(bestScore).padStart(6, '0')}` : 'Chưa có kỷ lục',
    );
    const action = createTextElement(
      'span',
      unlocked ? 'home-world-action' : 'home-world-action is-locked',
      unlocked ? 'VÀO THẾ GIỚI ↗' : 'ĐANG KHÓA · HOÀN THÀNH MÀN TRƯỚC',
    );
    body.append(category, title, description, badges, record, action);
    card.append(art, body);
    return card;
  }

  function renderWorlds(saveData) {
    if (!worldGrid) return;
    worldGrid.replaceChildren();
    for (const metadata of WORLD_METADATA) {
      const world = getWorld(metadata.id);
      if (world) worldGrid.appendChild(createWorldCard(world, metadata, saveData));
    }
    applyFilter(activeFilter);
  }

  function applyFilter(filter, focusFilter = false) {
    if (!worldGrid) return;
    const activeElement = document.activeElement;
    const focusedCard = activeElement?.closest?.('.home-world-card');
    const cards = Array.from(worldGrid.querySelectorAll('.home-world-card'));
    const visibleCards = cards.filter((card) => {
      const matches =
        filter === 'all' ||
        (filter === 'boss' ? card.dataset.hasBoss === 'true' : card.dataset.difficulty === filter);
      card.hidden = !matches;
      if (!matches && card.dataset.revealObserved) {
        revealObserver?.unobserve(card);
        delete card.dataset.revealObserved;
      }
      return matches;
    });

    filterButtons.forEach((button) => {
      const selected = button.dataset.worldFilter === filter;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
      if (selected && focusFilter) button.focus();
    });

    if (filterStatus) {
      const label = filter === 'all'
        ? 'thế giới'
        : filter === 'boss'
          ? 'thế giới có trùm'
          : `thế giới mức ${filterButtons.find((button) => button.dataset.worldFilter === filter)?.textContent.toLowerCase() || filter}`;
      filterStatus.textContent = `Đang hiển thị ${visibleCards.length}/${cards.length} ${label}.`;
    }
    if (filterEmptyState) filterEmptyState.hidden = visibleCards.length > 0;

    if (focusedCard?.hidden) {
      filterButtons.find((button) => button.dataset.worldFilter === filter)?.focus();
    }

    if (!reduceMotion.matches) observeReveals();
  }

  function renderItems() {
    if (!itemsGrid || !sprites) return;
    itemsGrid.replaceChildren();
    for (const item of ITEMS) {
      const card = document.createElement('article');
      card.className = 'home-item-card home-reveal';
      const image = createSpriteImage(sprites.items[item.sprite], item.name, 'home-pixel-sprite');
      const icon = document.createElement('span');
      icon.className = 'home-item-icon';
      if (image) icon.appendChild(image);
      else icon.setAttribute('aria-hidden', 'true');
      card.append(icon, createTextElement('h3', 'home-item-title', item.name));
      card.appendChild(createTextElement('p', 'home-item-description', item.description));
      itemsGrid.appendChild(card);
    }
  }

  function renderCharacters() {
    if (!charactersGrid || !sprites) return;
    charactersGrid.replaceChildren();
    for (const character of CHARACTERS) {
      const card = document.createElement('article');
      card.className = 'home-character-card home-reveal';
      const spriteSet = character.type === 'player' ? sprites.player : sprites.enemies;
      const image = createSpriteImage(spriteSet[character.sprite], character.description, 'home-pixel-sprite');
      const visual = document.createElement('span');
      visual.className = 'home-character-visual';
      if (image) visual.appendChild(image);
      else visual.setAttribute('aria-hidden', 'true');
      card.append(visual, createTextElement('h3', 'home-character-name', character.name));
      card.appendChild(createTextElement('p', 'home-character-description', character.description));
      charactersGrid.appendChild(card);
    }
  }

  function renderControlHints() {
    const hint = document.querySelector('.menu-control-hint');
    if (!hint) return;
    hint.replaceChildren(...GAME_CONTROLS.map((control) => {
      const group = document.createElement('span');
      group.appendChild(createTextElement('span', '', control.label));
      for (const key of control.keys) {
        group.appendChild(createTextElement('kbd', '', key));
      }
      return group;
    }));
  }

  function renderGuide() {
    const guide = document.getElementById('home-guide-steps');
    if (!guide) return;
    guide.replaceChildren(...GUIDE_STEPS.map((step) => {
      const item = document.createElement('li');
      item.className = 'home-guide-step';
      const [spriteGroup, spriteName] = step.sprite;
      const sprite = createSpriteImage(sprites?.[spriteGroup]?.[spriteName], '', 'home-pixel-sprite');
      const visual = document.createElement('span');
      visual.className = 'home-guide-visual';
      visual.setAttribute('aria-hidden', 'true');
      if (sprite) visual.appendChild(sprite);

      const controls = document.createElement('span');
      controls.className = 'home-guide-keycaps';
      const keys = [...new Set(step.controls.flatMap((id) => {
        const control = GAME_CONTROLS.find((item) => item.id === id);
        return control ? [...control.keys, ...control.alternatives] : [];
      }))];
      for (const key of keys) controls.appendChild(createTextElement('kbd', '', key));

      item.append(
        visual,
        controls,
        createTextElement('h3', 'home-guide-step-title', step.title),
        createTextElement('p', 'home-guide-step-description', step.description),
      );
      return item;
    }));
  }

  function bindGuideMotionToggle() {
    const guide = document.getElementById('home-guide-steps');
    const toggle = document.querySelector('.home-guide-motion-toggle');
    if (!guide || !toggle) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const setMotionEnabled = (enabled) => {
      guide.dataset.motionPaused = String(!enabled);
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.hidden = reducedMotion.matches;
    };

    setMotionEnabled(!reducedMotion.matches);
    toggle.addEventListener('click', () => {
      setMotionEnabled(toggle.getAttribute('aria-pressed') !== 'true');
    });
    reducedMotion.addEventListener('change', (event) => {
      setMotionEnabled(!event.matches);
    });
  }

  function animateCounter(element, target, formatter) {
    if (!element) return;
    const start = Number(element.textContent.split('/')[0].replace(/[^\d]/g, '')) || 0;
    if (reduceMotion.matches || start === target) {
      element.textContent = formatter(target);
      return;
    }

    const startTime = performance.now();
    const duration = 650;
    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - progress) ** 3;
      element.textContent = formatter(Math.round(start + (target - start) * eased));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function refresh(saveData) {
    if (!saveData) return;
    renderWorlds(saveData);
    animateCounter(document.getElementById('home-record-score'), saveData.bestScore, (value) => String(value).padStart(6, '0'));
    animateCounter(document.getElementById('home-record-coins'), saveData.totalCoins, String);
    animateCounter(
      document.getElementById('home-record-worlds'),
      saveData.unlockedWorlds,
      (value) => `${value}/${WORLD_METADATA.length}`,
    );
    leaderboard?.refreshGuestStats(saveData);
    const announcement = document.getElementById('home-stats-announcement');
    if (announcement) {
      announcement.textContent =
        `Kỷ lục ${String(saveData.bestScore).padStart(6, '0')} điểm, ${saveData.totalCoins} xu, ` +
        `đã mở khóa ${saveData.unlockedWorlds} trên ${WORLD_METADATA.length} thế giới.`;
    }
  }

  function observeReveals() {
    if (!('IntersectionObserver' in window) || reduceMotion.matches) return;
    if (!document.body.classList.contains('has-scroll-reveal')) {
      document.body.classList.add('has-scroll-reveal');
    }
    document.querySelectorAll('.home-reveal:not(.is-visible)').forEach((element) => {
      if (element.dataset.revealObserved) return;
      element.dataset.revealObserved = 'true';
      revealObserver.observe(element);
    });
  }

  const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
        delete entry.target.dataset.revealObserved;
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.08 })
    : null;

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => applyFilter(button.dataset.worldFilter, true));
  });

  worldGrid?.addEventListener('click', (event) => {
    const card = event.target.closest('.home-world-card');
    if (!card || card.getAttribute('aria-disabled') === 'true') return;
    const worldId = Number(card.dataset.worldId);
    if (worldId) onPlay?.(worldId);
  });

  document.querySelector('.home-cta-button')?.addEventListener('click', () => onPlay?.(1));

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('page-is-hidden', document.hidden);
  });
  reduceMotion.addEventListener?.('change', (event) => {
    if (event.matches) document.body.classList.remove('has-scroll-reveal');
    else observeReveals();
  });

  renderItems();
  renderCharacters();
  renderControlHints();
  renderGuide();
  bindGuideMotionToggle();
  leaderboard = initLeaderboard({
    onWorldRecords: (records) => {
      serverWorldRecords = records;
      worldGrid?.querySelectorAll('.home-world-card').forEach((card) => {
        const record = records.get(Number(card.dataset.worldId));
        const recordElement = card.querySelector('.home-world-record');
        if (recordElement) {
          recordElement.textContent = record
            ? `Kỷ lục: ${record.profiles?.display_name || 'Người chơi'} · ${String(record.score).padStart(6, '0')}`
            : 'Chưa có kỷ lục';
        }
      });
    },
  });
  observeReveals();

  return { refresh };
}
