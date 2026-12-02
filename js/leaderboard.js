import { SUPABASE_CONFIG } from '../config.js';

const DEMO_SCORES = [
  { displayName: 'Người chơi mẫu A', score: 18450, world: 5, timeMs: 132000 },
  { displayName: 'Người chơi mẫu B', score: 15200, world: 4, timeMs: 141000 },
  { displayName: 'Người chơi mẫu C', score: 12100, world: 3, timeMs: 126000 },
];
const FORBIDDEN_NAME_PARTS = ['địt', 'đụ', 'lồn', 'fuck', 'shit', 'bitch'];
const AUTH_SETUP_MESSAGE = 'Đăng nhập và đăng ký chưa khả dụng vì config.js đang thiếu Supabase URL và khóa anon public. Bạn vẫn có thể chơi khách; xem README, mục “Bật bảng xếp hạng Supabase” để cấu hình.';
const WORLD_NAMES = [
  'Đồng cỏ xanh',
  'Rừng nấm',
  'Hang động tinh thể',
  'Lâu đài dung nham',
  'Pháo đài cuối cùng',
];

function formatTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function getWeekStart() {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString();
}

function isValidName(name) {
  const normalized = name.trim().toLocaleLowerCase('vi');
  const length = [...name.trim()].length;
  return length >= 3
    && length <= 16
    && !FORBIDDEN_NAME_PARTS.some((part) => normalized.includes(part));
}

export function initLeaderboard({ onWorldRecords } = {}) {
  const body = document.getElementById('home-records-body');
  const demoNotice = document.getElementById('leaderboard-demo');
  const ownRank = document.getElementById('leaderboard-own-rank');
  const accountName = document.getElementById('account-name');
  const openButton = document.getElementById('account-open');
  const logoutButton = document.getElementById('account-logout');
  const dialog = document.getElementById('account-dialog');
  const form = document.getElementById('account-form');
  const nameField = document.getElementById('account-name-field');
  const nameInput = document.getElementById('account-display-name');
  const emailInput = document.getElementById('account-email');
  const passwordInput = document.getElementById('account-password');
  const message = document.getElementById('account-message');
  const submitButton = document.getElementById('account-submit');
  const periodButtons = Array.from(document.querySelectorAll('[data-leaderboard-period]'));
  const worldSelect = document.getElementById('leaderboard-world');
  const caption = document.getElementById('leaderboard-caption');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const video = document.getElementById('gameplay-video');
  const poster = document.getElementById('gameplay-poster');
  const pauseButton = document.getElementById('gameplay-toggle-pause');
  const galleryCaption = document.getElementById('gameplay-caption');
  const galleryStatus = document.getElementById('gallery-status');
  const pagination = document.getElementById('gallery-pagination');
  let supabase;
  let session = null;
  let profile = null;
  let period = 'all';
  let activeWorld = 0;
  let activeSlide = 0;
  let videoVisible = false;
  let autoplayPaused = false;
  let rotationTimer;
  let refreshTimer;
  const authConfigured = Boolean(SUPABASE_CONFIG.url.trim() && SUPABASE_CONFIG.anonKey.trim());
  if (!authConfigured) submitButton.disabled = true;

  const setStatus = (text, isError = false) => {
    demoNotice.textContent = text;
    demoNotice.classList.toggle('is-error', isError);
  };

  function setAccountMessage(text, state = 'info') {
    message.textContent = text;
    message.classList.toggle('is-config-warning', state === 'warning');
    message.classList.toggle('is-error', state === 'error');
  }

  function renderRows(rows, demo = false) {
    body.replaceChildren();
    if (!rows.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'home-record-empty';
      cell.colSpan = 5;
      cell.textContent = 'Chưa có thành tích phù hợp.';
      row.appendChild(cell);
      body.appendChild(row);
      return;
    }

    rows.forEach((score, index) => {
      const row = document.createElement('tr');
      if (!demo && session?.user?.id === score.user_id) row.classList.add('is-current-player');
      const rank = document.createElement('th');
      rank.className = 'home-record-rank';
      rank.scope = 'row';
      rank.textContent = String(index + 1);
      const name = document.createElement('td');
      name.className = 'home-record-player';
      name.textContent = demo ? score.displayName : score.profiles?.display_name || 'Người chơi';
      const points = document.createElement('td');
      points.className = 'home-record-score';
      points.textContent = Number(score.score).toLocaleString('vi-VN');
      const world = document.createElement('td');
      world.className = 'home-record-world';
      world.textContent = WORLD_NAMES[Number(score.world) - 1] || '—';
      const time = document.createElement('td');
      time.textContent = formatTime(Number(score.time_ms ?? score.timeMs) || 0);
      row.append(rank, name, points, world, time);
      body.appendChild(row);
    });
  }

  function renderDemo() {
    const scores = DEMO_SCORES.filter((score) => !activeWorld || score.world === activeWorld);
    renderRows(scores, true);
    caption.textContent = `Dữ liệu minh họa — Top 10 thành tích ${period === 'week' ? 'tuần này' : 'mọi thời đại'}`;
    ownRank.hidden = true;
    setStatus('Chế độ thử: đây là dữ liệu minh họa, không phải điểm của người chơi thật. Cấu hình Supabase để bật bảng xếp hạng trực tuyến.');
  }

  function setAccount(currentProfile) {
    profile = currentProfile;
    accountName.textContent = currentProfile?.display_name || 'Đang chơi khách';
    openButton.hidden = Boolean(currentProfile);
    logoutButton.hidden = !currentProfile;
  }

  function refreshGuestStats(saveData) {
    if (session || !saveData) return;
    document.getElementById('home-record-score').textContent = String(saveData.bestScore).padStart(6, '0');
    document.getElementById('home-record-coins').textContent = String(saveData.totalCoins);
  }

  async function getClient() {
    if (!SUPABASE_CONFIG.url || !SUPABASE_CONFIG.anonKey) return null;
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm');
    return createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
  }

  async function applyLeaderboardFilters(query) {
    if (activeWorld) query = query.eq('world', activeWorld);
    if (period === 'week') query = query.gte('created_at', getWeekStart());
    return query;
  }

  async function loadWorldRecords() {
    const { data, error } = await supabase
      .from('scores')
      .select('world, score, profiles!scores_user_id_fkey(display_name)')
      .order('score', { ascending: false })
      .limit(1000);
    if (error) throw error;
    const records = new Map();
    data.forEach((score) => {
      if (!records.has(score.world)) records.set(score.world, score);
    });
    onWorldRecords?.(records);
  }

  async function loadOwnStats() {
    if (!session) return;
    const { data, error } = await supabase
      .from('scores')
      .select('score, coins')
      .eq('user_id', session.user.id);
    if (error) throw error;
    const best = Math.max(0, ...data.map((score) => score.score));
    const coins = data.reduce((total, score) => total + score.coins, 0);
    document.getElementById('home-record-score').textContent = String(best).padStart(6, '0');
    document.getElementById('home-record-coins').textContent = String(coins);
  }

  async function loadLeaderboard() {
    const periodLabel = period === 'week' ? 'tuần này' : 'mọi thời đại';
    caption.textContent = `Top 10 thành tích ${periodLabel}`;
    setStatus('Đang tải bảng xếp hạng…');
    let query = supabase
      .from('scores')
      .select('id, user_id, world, score, coins, time_ms, created_at, profiles!scores_user_id_fkey(display_name)')
      .order('score', { ascending: false })
      .order('time_ms', { ascending: true })
      .limit(10);
    query = await applyLeaderboardFilters(query);
    const { data, error } = await query;
    if (error) {
      setStatus(`Không thể tải bảng xếp hạng: ${error.message}`, true);
          return;
    }
    renderRows(data || []);
    setStatus('Bảng xếp hạng được làm mới tự động mỗi 45 giây.');

    if (session) {
      const ownRowVisible = data?.some((score) => score.user_id === session.user.id);
      if (ownRowVisible) {
        ownRank.hidden = true;
      } else {
        let mineQuery = supabase
          .from('scores')
          .select('score')
          .eq('user_id', session.user.id)
          .order('score', { ascending: false })
          .limit(1);
        mineQuery = await applyLeaderboardFilters(mineQuery);
        const { data: ownScores } = await mineQuery;
        if (ownScores?.length) {
          let rankQuery = supabase.from('scores').select('id', { count: 'exact', head: true })
            .gt('score', ownScores[0].score);
          rankQuery = await applyLeaderboardFilters(rankQuery);
          const { count } = await rankQuery;
          ownRank.textContent = `Hạng của bạn: ${(count || 0) + 1} · ${Number(ownScores[0].score).toLocaleString('vi-VN')} điểm`;
          ownRank.hidden = false;
        } else {
          ownRank.hidden = true;
        }
      }
      try {
        await loadOwnStats();
      } catch (error) {
        setStatus(`Không thể tải thành tích cá nhân: ${error.message}`, true);
      }
    }
  }

  async function loadProfile() {
    if (!session) {
      setAccount(null);
      return;
    }
    const { data, error } = await supabase.from('profiles')
      .select('display_name')
      .eq('id', session.user.id)
      .single();
    if (error) {
      setStatus(`Không thể tải hồ sơ: ${error.message}`, true);
      setAccount(null);
      return;
    }
    setAccount(data);
  }

  async function submitScore(detail) {
    if (!supabase) {
      setStatus('Bạn đang chơi khách. Cấu hình Supabase rồi đăng nhập để lưu điểm lên bảng xếp hạng.');
      return;
    }
    if (!session) {
      setStatus('Bạn đang chơi khách. Đăng nhập để lưu điểm này lên bảng xếp hạng.');
      return;
    }
    const world = Number(detail.world);
    const score = Math.round(Number(detail.score));
    const coins = Math.round(Number(detail.coins));
    const timeMs = Math.round(Number(detail.timeMs));
    if (!Number.isInteger(world) || world < 1 || world > 5
      || !Number.isInteger(score) || score < 0 || score > 1_000_000
      || !Number.isInteger(coins) || coins < 0 || coins > 10_000
      || !Number.isInteger(timeMs) || timeMs < 1 || timeMs > 3_600_000) {
      setStatus('Điểm gửi lên không hợp lệ; thành tích chưa được lưu.', true);
      return;
    }
    const { error } = await supabase.from('scores').insert({
      user_id: session.user.id,
      world,
      score,
      coins,
      time_ms: timeMs,
    });
    if (error) {
      setStatus(`Không lưu được điểm: ${error.message}`, true);
      return;
    }
    setStatus('Đã lưu điểm của bạn lên bảng xếp hạng.');
    await loadLeaderboard();
    await loadWorldRecords();
  }

  function setAccountMode(mode) {
    const signingUp = mode === 'signup';
    nameField.hidden = !signingUp;
    nameInput.required = signingUp;
    passwordInput.minLength = signingUp ? 8 : 0;
    passwordInput.autocomplete = signingUp ? 'new-password' : 'current-password';
    submitButton.textContent = signingUp ? 'Tạo tài khoản' : 'Đăng nhập';
    document.querySelectorAll('[data-account-mode]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.accountMode === mode);
      button.setAttribute('aria-pressed', String(button.dataset.accountMode === mode));
    });
    setAccountMessage(authConfigured ? '' : AUTH_SETUP_MESSAGE, authConfigured ? 'info' : 'warning');
  }

  setAccountMode('signin');

  openButton.addEventListener('click', () => {
    dialog.showModal();
    if (!authConfigured) setAccountMessage(AUTH_SETUP_MESSAGE, 'warning');
  });
  document.getElementById('account-close').addEventListener('click', () => dialog.close());
  document.getElementById('account-guest').addEventListener('click', () => dialog.close());
  document.querySelectorAll('[data-account-mode]').forEach((button) => {
    button.addEventListener('click', () => setAccountMode(button.dataset.accountMode));
  });
  periodButtons.forEach((button) => {
    button.addEventListener('click', async () => {
      period = button.dataset.leaderboardPeriod;
      periodButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('is-active', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
      if (supabase) await loadLeaderboard();
      else renderDemo();
    });
  });
  worldSelect.addEventListener('change', async () => {
    activeWorld = Number(worldSelect.value) || 0;
    if (supabase) await loadLeaderboard();
    else renderDemo();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!supabase) {
      setAccountMessage(
        authConfigured
          ? 'Dịch vụ tài khoản chưa sẵn sàng. Kiểm tra cấu hình Supabase và kết nối mạng rồi thử lại.'
          : AUTH_SETUP_MESSAGE,
        authConfigured ? 'error' : 'warning',
      );
      return;
    }
    const mode = document.querySelector('[data-account-mode].is-active')?.dataset.accountMode;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    submitButton.disabled = true;
    setAccountMessage('Đang xử lý…');
    try {
      if (mode === 'signup') {
        const displayName = nameInput.value.trim();
        if (!isValidName(displayName)) {
          setAccountMessage('Tên cần dài 3–16 ký tự và không chứa từ ngữ bị cấm.', 'error');
          nameInput.setAttribute('aria-invalid', 'true');
          nameInput.focus();
          return;
        }
        nameInput.removeAttribute('aria-invalid');
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName } },
        });
        if (error) throw error;
        if (!data.session) {
          setAccountMessage('Kiểm tra email để xác nhận tài khoản, sau đó đăng nhập.');
        } else {
          dialog.close();
          await loadProfile();
          await loadLeaderboard();
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        dialog.close();
        await loadProfile();
        await loadLeaderboard();
      }
    } catch (error) {
      setAccountMessage(error.message || 'Không thể xác thực tài khoản.', 'error');
    } finally {
      submitButton.disabled = !authConfigured;
    }
  });
  logoutButton.addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setStatus(`Không thể đăng xuất: ${error.message}`, true);
      return;
    }
    session = null;
    setAccount(null);
    renderDemo();
  });

  function setSlide(index) {
    activeSlide = (index + WORLD_NAMES.length) % WORLD_NAMES.length;
    const worldNumber = activeSlide + 1;
    const title = WORLD_NAMES[activeSlide];
    const videoPath = `./media/gameplay/world${worldNumber}.webm`;
    const posterPath = `./media/gameplay/world${worldNumber}.webp`;
    poster.alt = `Pip đang khám phá ${title}`;
    galleryCaption.textContent = `${title} · Thế giới ${worldNumber}`;
    galleryStatus.textContent = `Video ${worldNumber}/5: ${title}`;
    pagination.querySelectorAll('[data-gallery-slide]').forEach((button, indexInList) => {
      button.setAttribute('aria-pressed', String(indexInList === activeSlide));
    });

    if (reduceMotion.matches) {
      poster.src = posterPath;
      poster.hidden = false;
      poster.classList.remove('is-covered');
      video.hidden = true;
      video.poster = posterPath;
    } else if (videoVisible) {
      poster.src = posterPath;
      poster.hidden = false;
      poster.classList.remove('is-covered');
      video.hidden = false;
      video.poster = posterPath;
      if (video.dataset.loadedSource !== videoPath) {
        video.dataset.loadedSource = videoPath;
        video.classList.add('is-loading');
        video.src = videoPath;
        video.load();
      } else if (video.readyState >= 2) {
        video.classList.remove('is-loading');
        poster.classList.add('is-covered');
      } else {
        video.classList.add('is-loading');
      }
      if (!document.hidden && !autoplayPaused) playVideo();
    }
  }

  function playVideo() {
    video.play().catch(() => {
      if (videoVisible && !document.hidden && !autoplayPaused) {
        galleryStatus.textContent = 'Trình duyệt không thể tự phát video; dùng các nút để chọn màn khác.';
      }
    });
  }

  function rotateSlides() {
    clearInterval(rotationTimer);
    if (videoVisible && !document.hidden && !reduceMotion.matches && !autoplayPaused) {
      rotationTimer = setInterval(() => setSlide(activeSlide + 1), 8000);
    }
  }

  pauseButton.addEventListener('click', () => {
    autoplayPaused = !autoplayPaused;
    pauseButton.textContent = autoplayPaused ? 'Tiếp tục video' : 'Tạm dừng video';
    if (autoplayPaused) {
      video.pause();
      clearInterval(rotationTimer);
      galleryStatus.textContent = 'Tự chạy video đã tạm dừng.';
      return;
    }

    galleryStatus.textContent = `Video ${activeSlide + 1}/5: ${WORLD_NAMES[activeSlide]}`;
    if (videoVisible && !document.hidden && !reduceMotion.matches) {
      setSlide(activeSlide);
      rotateSlides();
    }
  });

  document.querySelector('[data-gallery-prev]').addEventListener('click', () => setSlide(activeSlide - 1));
  document.querySelector('[data-gallery-next]').addEventListener('click', () => setSlide(activeSlide + 1));
  pagination.addEventListener('click', (event) => {
    const button = event.target.closest('[data-gallery-slide]');
    if (button) setSlide(Number(button.dataset.gallerySlide));
  });
  WORLD_NAMES.forEach((world, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-dot';
    button.dataset.gallerySlide = String(index);
    button.setAttribute('aria-label', `Hiển thị gameplay: ${world}`);
    button.setAttribute('aria-pressed', String(index === activeSlide));
    button.textContent = String(index + 1);
    pagination.appendChild(button);
  });

  function updateMotionPreference() {
    const posterOnly = reduceMotion.matches;
    video.hidden = true;
    poster.hidden = false;
    if (posterOnly) {
      video.pause();
      clearInterval(rotationTimer);
      pauseButton.hidden = true;
      poster.src = `./media/gameplay/world${activeSlide + 1}.webp`;
      poster.classList.remove('is-covered');
      video.poster = poster.src;
    } else {
      pauseButton.hidden = false;
      if (videoVisible) setSlide(activeSlide);
      rotateSlides();
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      videoVisible = entry.isIntersecting;
      if (videoVisible) {
        updateMotionPreference();
        if (!reduceMotion.matches && !document.hidden) setSlide(activeSlide);
        rotateSlides();
      } else {
        video.pause();
        clearInterval(rotationTimer);
      }
    }, { threshold: 0.25 });
    observer.observe(document.getElementById('gameplay-preview'));
  } else {
    videoVisible = true;
    updateMotionPreference();
    if (!reduceMotion.matches) setSlide(activeSlide);
    rotateSlides();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      video.pause();
      clearInterval(rotationTimer);
    } else {
      rotateSlides();
      if (videoVisible && !reduceMotion.matches && !autoplayPaused) setSlide(activeSlide);
    }
  });
  reduceMotion.addEventListener?.('change', updateMotionPreference);
  video.addEventListener('loadeddata', () => {
    if (!reduceMotion.matches) {
      video.hidden = false;
      video.classList.remove('is-loading');
      poster.classList.add('is-covered');
    }
  });
  video.addEventListener('error', () => {
    galleryStatus.textContent = 'Không tải được video gameplay.';
  });
  setSlide(activeSlide);
  updateMotionPreference();
  window.addEventListener('pip:score', (event) => {
    void submitScore(event.detail || {});
  });

  void (async () => {
    try {
      supabase = await getClient();
      if (!supabase) {
        renderDemo();
        return;
      }
      setStatus('Đang kết nối Supabase…');
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      session = data.session;
      await loadProfile();
      await Promise.all([loadLeaderboard(), loadWorldRecords()]);
      refreshTimer = setInterval(() => {
        if (!document.hidden) void loadLeaderboard();
      }, 45_000);
      supabase.auth.onAuthStateChange((_event, nextSession) => {
        session = nextSession;
        void loadProfile().then(() => loadLeaderboard());
      });
    } catch (error) {
      renderDemo();
      setStatus(`Không thể kết nối Supabase: ${error.message}`, true);
    }
  })();

  window.addEventListener('pagehide', () => {
    clearInterval(refreshTimer);
    clearInterval(rotationTimer);
  });

  return {
    refreshGuestStats,
  };
}
