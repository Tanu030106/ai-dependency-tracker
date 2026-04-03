// ── Config ───────────────────────────────────
const API_BASE = 'http://localhost:5000/api';

// ── User Identity ────────────────────────────
function getUserId() {
  let id = localStorage.getItem('tf_user_id');
  if (!id) {
    id = 'guest_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('tf_user_id', id);
  }
  return id;
}
const USER_ID = getUserId();

// ── Storage ──────────────────────────────────
const Storage = {
  KEYS: { USER: 'tf_user', HISTORY: 'tf_history', THEME: 'tf_theme' },
  defaultUser() {
    return { totalQuestions: 0, selfSolvedCount: 0, totalHintsUsed: 0, totalThinkTime: 0, skippedThinking: 0 };
  },
  getUser() {
    try { const d = localStorage.getItem(this.KEYS.USER); return d ? JSON.parse(d) : this.defaultUser(); }
    catch (e) { return this.defaultUser(); }
  },
  saveUser(data) {
    try { localStorage.setItem(this.KEYS.USER, JSON.stringify(data)); } catch (e) {}
  },
  getHistory() {
    try { const d = localStorage.getItem(this.KEYS.HISTORY); return d ? JSON.parse(d) : []; }
    catch (e) { return []; }
  },
  addHistory(entry) {
    try {
      const h = this.getHistory();
      entry.timestamp = new Date().toISOString();
      h.unshift(entry);
      if (h.length > 50) h.pop();
      localStorage.setItem(this.KEYS.HISTORY, JSON.stringify(h));
    } catch (e) {}
  },
  clearAll() {
    try {
      localStorage.removeItem(this.KEYS.USER);
      localStorage.removeItem(this.KEYS.HISTORY);
    } catch (e) {}
  }
};

// ── API Helpers ──────────────────────────────
async function apiPost(endpoint, body) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: USER_ID, ...body })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error(`API error [${endpoint}]:`, e);
    return null;
  }
}

async function apiGet(endpoint) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error(`API error [${endpoint}]:`, e);
    return null;
  }
}

// ── UI Helpers ───────────────────────────────
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

function switchScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const screen = document.getElementById(screenId);
  if (screen) screen.classList.add('active');
}

function setLoading(isLoading) {
  const btn = document.getElementById('submit-query');
  btn.disabled = isLoading;
  btn.textContent = isLoading ? 'Thinking…' : 'Ask Question →';
}

// ── Theme Toggle ─────────────────────────────
const themeToggle = document.getElementById('theme-toggle');
themeToggle.addEventListener('click', () => {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem(Storage.KEYS.THEME, next);
  document.getElementById('theme-icon').textContent = next === 'dark' ? '🌙' : '☀️';
});
(function loadTheme() {
  const saved = localStorage.getItem(Storage.KEYS.THEME);
  if (saved) {
    document.documentElement.setAttribute('data-theme', saved);
    document.getElementById('theme-icon').textContent = saved === 'dark' ? '🌙' : '☀️';
  }
})();

// ── Screen Navigation ────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.screen;
    switchScreen(target);
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (target === 'screen-dashboard') updateDashboard();
  });
});

// FIX: back-to-input button was missing a handler
document.getElementById('back-to-input')?.addEventListener('click', () => {
  switchScreen('screen-input');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.nav-btn[data-screen="screen-input"]')?.classList.add('active');
});

// ── Example Chips ────────────────────────────
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.getElementById('user-query').value = chip.dataset.query;
  });
});

// ── Main Question Flow ───────────────────────
let currentQuestion = '';
let thinkingStartTime = null;
let hints = [];
let hintIndex = 0;
let aiAnswer = '';
let currentDifficulty = '';
let dependencyScore = 100;

const submitBtn = document.getElementById('submit-query');
submitBtn.addEventListener('click', async () => {
  const query = document.getElementById('user-query').value.trim();
  if (!query) return showToast('Please type a question!');

  setLoading(true);

  const data = await apiPost('/query', { question: query, time_taken: 0 });

  setLoading(false);

  if (!data) {
    showToast('Could not reach the server. Check that Flask is running.');
    return;
  }

  hints = data.hints || [];
  aiAnswer = data.answer || 'No answer available.';
  currentDifficulty = data.difficulty || '';
  dependencyScore = data.dependency_score ?? 100;
  hintIndex = 0;

  if (data.warning) {
    showToast('⚠️ High AI dependency detected — try solving this one yourself!');
  }

  const user = Storage.getUser();
  user.totalQuestions++;
  Storage.saveUser(user);

  currentQuestion = query;
  thinkingStartTime = Date.now();

  startThinking(query, data.force_thinking);
});

// ── Thinking Screen ───────────────────────────
function startThinking(query, forceThinking = false) {
  document.getElementById('display-question').textContent = query;
  document.getElementById('hint-question').textContent = query;
  document.getElementById('answer-question').textContent = query;
  document.getElementById('final-answer').textContent = '';
  document.getElementById('hints-container').innerHTML = '';
  document.getElementById('hints-used').textContent = '0';
  document.getElementById('hints-total').textContent = hints.length || 3;

  switchScreen('screen-think');

  const thinkSeconds = forceThinking ? 30 : 15;
  startTimer(thinkSeconds, () => {
    const elapsed = Math.round((Date.now() - thinkingStartTime) / 1000);
    recordThinkTime(elapsed);
    switchScreen('screen-hint');
    showHint();
  });
}

// Skip thinking
document.getElementById('skip-thinking')?.addEventListener('click', () => {
  clearInterval(timerInterval);
  const elapsed = Math.round((Date.now() - thinkingStartTime) / 1000);
  recordThinkTime(elapsed);

  const user = Storage.getUser();
  user.skippedThinking++;
  Storage.saveUser(user);

  switchScreen('screen-hint');
  showHint();
});

// FIX: "I solved it!" button on thinking screen was missing a handler
document.getElementById('i-solved-it')?.addEventListener('click', () => {
  clearInterval(timerInterval);
  const elapsed = Math.round((Date.now() - thinkingStartTime) / 1000);
  recordThinkTime(elapsed);

  const user = Storage.getUser();
  user.selfSolvedCount++;
  Storage.saveUser(user);

  document.getElementById('time-spent').textContent = elapsed + 's';
  document.getElementById('summary-hints').textContent = hintIndex;
  document.getElementById('self-solved').textContent = 'Yes ✅';
  document.getElementById('final-answer').textContent = aiAnswer;

  Storage.addHistory({
    question: currentQuestion,
    difficulty: currentDifficulty,
    selfSolved: true,
    hintsUsed: hintIndex
  });

  apiPost('/self-solved', {});
  switchScreen('screen-answer');
});

function recordThinkTime(seconds) {
  const user = Storage.getUser();
  user.totalThinkTime = (user.totalThinkTime || 0) + seconds;
  Storage.saveUser(user);
}

// ── Timer ─────────────────────────────────────
let timerInterval;
function startTimer(seconds, callback) {
  clearInterval(timerInterval);
  let remaining = seconds;
  const display = document.getElementById('timer-display');
  const circle = document.getElementById('timer-circle');
  const circumference = 2 * Math.PI * 48;
  circle.style.strokeDasharray = circumference;
  circle.style.strokeDashoffset = 0;

  timerInterval = setInterval(() => {
    display.textContent = remaining;
    circle.style.strokeDashoffset = circumference * (1 - remaining / seconds);
    remaining--;
    if (remaining < 0) {
      clearInterval(timerInterval);
      callback();
    }
  }, 1000);
}

// ── Hint System ───────────────────────────────
async function showHint() {
  if (hintIndex < hints.length) {
    const container = document.getElementById('hints-container');
    const div = document.createElement('div');
    div.className = 'hint-item';
    div.innerHTML = `<div class="hint-num">Hint ${hintIndex + 1}</div><div class="hint-text">${hints[hintIndex]}</div>`;
    container.appendChild(div);

    document.getElementById('hints-used').textContent = hintIndex + 1;
    hintIndex++;

    await apiPost('/hint-used', {});

    const user = Storage.getUser();
    user.totalHintsUsed = (user.totalHintsUsed || 0) + 1;
    Storage.saveUser(user);
  } else {
    showToast('No more hints available!');
  }
}

document.getElementById('need-more-hint').addEventListener('click', showHint);

// FIX: got-it handler — updates answer screen summary + tells backend
document.getElementById('got-it').addEventListener('click', async () => {
  const elapsed = Math.round((Date.now() - thinkingStartTime) / 1000);

  const user = Storage.getUser();
  user.selfSolvedCount++;
  Storage.saveUser(user);

  await apiPost('/self-solved', {});

  document.getElementById('time-spent').textContent = elapsed + 's';
  document.getElementById('summary-hints').textContent = hintIndex;
  document.getElementById('self-solved').textContent = 'Yes ✅';
  document.getElementById('final-answer').textContent = aiAnswer;

  Storage.addHistory({
    question: currentQuestion,
    difficulty: currentDifficulty,
    selfSolved: true,
    hintsUsed: hintIndex
  });

  switchScreen('screen-answer');
});

// FIX: show-answer handler — updates answer screen summary
document.getElementById('show-answer').addEventListener('click', () => {
  const elapsed = Math.round((Date.now() - thinkingStartTime) / 1000);

  document.getElementById('final-answer').textContent = aiAnswer;
  document.getElementById('time-spent').textContent = elapsed + 's';
  document.getElementById('summary-hints').textContent = hintIndex;
  document.getElementById('self-solved').textContent = 'No ❌';

  Storage.addHistory({
    question: currentQuestion,
    difficulty: currentDifficulty,
    selfSolved: false,
    hintsUsed: hintIndex
  });

  switchScreen('screen-answer');
});

// ── Answer Screen ─────────────────────────────
document.getElementById('ask-another').addEventListener('click', () => {
  document.getElementById('user-query').value = '';
  hintIndex = 0;
  hints = [];
  aiAnswer = '';
  switchScreen('screen-input');
});

// ── Dashboard / Stats ─────────────────────────
async function updateDashboard() {
  const data = await apiGet(`/stats/${USER_ID}`);

  if (data && data.stats) {
    const s = data.stats;

    // FIX: field names now match what backend actually returns
    document.getElementById('total-questions').textContent = s.total ?? 0;
    document.getElementById('self-solved-count').textContent = s.self_solved ?? 0;
    document.getElementById('avg-hints').textContent =
      Math.round((s.hints_used ?? 0) / Math.max(s.total ?? 1, 1));
    document.getElementById('avg-think-time').textContent = (s.avg_time ?? 0) + 's';

    // FIX: was looking for 'dependency-score', correct ID is 'main-score'
    const scoreEl = document.getElementById('main-score');
    if (scoreEl) {
      scoreEl.textContent = data.score ?? '—';
      scoreEl.style.color = data.score < 50 ? 'var(--color-warning)' : 'var(--color-success)';
    }

    // Update header score pill
    const headerScore = document.getElementById('header-score');
    if (headerScore) headerScore.textContent = data.score ?? '--';

    // Update dependency bar
    const depFill = document.getElementById('dependency-fill');
    if (depFill) depFill.style.width = (100 - (data.score ?? 100)) + '%';

    // Show warning if score is low
    const depWarning = document.getElementById('dependency-warning');
    if (depWarning) {
      if (data.score < 50) {
        depWarning.textContent = '⚠️ You are heavily relying on AI. Try solving more yourself!';
        depWarning.classList.remove('hidden');
      } else {
        depWarning.classList.add('hidden');
      }
    }

  } else {
    // Fallback to localStorage if backend is unreachable
    const user = Storage.getUser();
    document.getElementById('total-questions').textContent = user.totalQuestions;
    document.getElementById('self-solved-count').textContent = user.selfSolvedCount;
    document.getElementById('avg-hints').textContent =
      Math.round(user.totalHintsUsed / Math.max(user.totalQuestions, 1));
    document.getElementById('avg-think-time').textContent = user.totalThinkTime + 's';
  }
}
updateDashboard();

// ── Reset ─────────────────────────────────────
document.getElementById('reset-data').addEventListener('click', () => {
  if (confirm('Reset all data?')) {
    Storage.clearAll();
    updateDashboard();
    switchScreen('screen-input');
  }
});