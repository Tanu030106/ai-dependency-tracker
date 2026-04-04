document.addEventListener("DOMContentLoaded", function () {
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
    return {
      totalQuestions: 0,
      selfSolvedCount: 0,
      totalHintsUsed: 0,
      totalThinkTime: 0,
      skippedThinking: 0
    };
  },

  getUser() {
    try {
      const d = localStorage.getItem(this.KEYS.USER);
      return d ? JSON.parse(d) : this.defaultUser();
    } catch {
      return this.defaultUser();
    }
  },

  saveUser(data) {
    localStorage.setItem(this.KEYS.USER, JSON.stringify(data));
  },

  getHistory() {
    try {
      const d = localStorage.getItem(this.KEYS.HISTORY);
      return d ? JSON.parse(d) : [];
    } catch {
      return [];
    }
  },

  addHistory(entry) {
    const h = this.getHistory();
    entry.timestamp = new Date().toISOString();
    h.unshift(entry);
    if (h.length > 50) h.pop();
    localStorage.setItem(this.KEYS.HISTORY, JSON.stringify(h));
  },

  clearAll() {
    localStorage.removeItem(this.KEYS.USER);
    localStorage.removeItem(this.KEYS.HISTORY);
  }
};


// ── API Helpers ──────────────────────────────
async function apiPost(endpoint, body) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        user_id: USER_ID,
        ...body
      })
    });

    if (!res.ok) throw new Error(res.status);
    return await res.json();

  } catch (e) {
    console.error("API error:", e);
    return null;
  }
}

async function apiGet(endpoint) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } catch (e) {
    console.error("API error:", e);
    return null;
  }
}


// ── UI Helpers ───────────────────────────────
function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = msg;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

function switchScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
}

function setLoading(isLoading) {
  const btn = document.getElementById("submit-query");
  if (!btn) return;

  btn.disabled = isLoading;
  btn.textContent = isLoading ? "Thinking..." : "Ask Question →";
}


// ── Theme Toggle ─────────────────────────────
const themeToggle = document.getElementById("theme-toggle");

if (themeToggle) {
  themeToggle.addEventListener("click", () => {

    const html = document.documentElement;
    const current = html.getAttribute("data-theme");

    const next = current === "dark" ? "light" : "dark";

    html.setAttribute("data-theme", next);
    localStorage.setItem(Storage.KEYS.THEME, next);

    const icon = document.getElementById("theme-icon");
    if (icon) icon.textContent = next === "dark" ? "🌙" : "☀️";

  });
}


// Load saved theme
(function loadTheme() {

  const saved = localStorage.getItem(Storage.KEYS.THEME);

  if (saved) {
    document.documentElement.setAttribute("data-theme", saved);

    const icon = document.getElementById("theme-icon");
    if (icon) icon.textContent = saved === "dark" ? "🌙" : "☀️";
  }

})();


// ── Screen Navigation ────────────────────────
document.querySelectorAll(".nav-btn").forEach(btn => {

  btn.addEventListener("click", () => {

    const target = btn.dataset.screen;

    switchScreen(target);

    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));

    btn.classList.add("active");

    if (target === "screen-dashboard") {
      updateDashboard();
    }

  });

});


// ── Example Chips ────────────────────────────
document.querySelectorAll(".chip").forEach(chip => {

  chip.addEventListener("click", () => {

    const input = document.getElementById("user-query");
    if (input) input.value = chip.dataset.query;

  });

});


// ── Question Flow ────────────────────────────
let hints = [];
let hintIndex = 0;
let aiAnswer = "";
let thinkingStartTime = null;
let currentQuestion = "";


const submitBtn = document.getElementById("submit-query");

if (submitBtn) {

  submitBtn.addEventListener("click", async () => {

    const queryInput = document.getElementById("user-query");
    const query = queryInput.value.trim();

    if (!query) {
      showToast("Please type a question!");
      return;
    }

    setLoading(true);

    const data = await apiPost("/query", {
      question: query,
      time_taken: 0
    });

    setLoading(false);

    if (!data) {
      showToast("Server not responding. Is Flask running?");
      return;
    }

    hints = data.hints || [];
    aiAnswer = data.answer || "No answer available";
    hintIndex = 0;

    currentQuestion = query;
    thinkingStartTime = Date.now();

    startThinking(query);

  });

}


// ── Thinking Screen ──────────────────────────
function startThinking(query) {

  const q1 = document.getElementById("display-question");
  const q2 = document.getElementById("hint-question");
  const q3 = document.getElementById("answer-question");

  if (q1) q1.textContent = query;
  if (q2) q2.textContent = query;
  if (q3) q3.textContent = query;

  switchScreen("screen-think");

  startTimer(15, () => {
    switchScreen("screen-hint");
    showHint();
  });

}


// ── Timer ────────────────────────────────────
let timerInterval;

function startTimer(seconds, callback) {

  clearInterval(timerInterval);

  let remaining = seconds;

  const display = document.getElementById("timer-display");

  timerInterval = setInterval(() => {

    if (display) display.textContent = remaining;

    remaining--;

    if (remaining < 0) {

      clearInterval(timerInterval);

      callback();

    }

  }, 1000);

}


// ── Hint System ──────────────────────────────
async function showHint() {

  if (hintIndex >= hints.length) {
    showToast("No more hints available");
    return;
  }

  const container = document.getElementById("hints-container");

  const div = document.createElement("div");

  div.className = "hint-item";

  div.innerHTML = `
  <div class="hint-num">Hint ${hintIndex + 1}</div>
  <div class="hint-text">${hints[hintIndex]}</div>
  `;

  container.appendChild(div);

  hintIndex++;

}


const hintBtn = document.getElementById("need-more-hint");

if (hintBtn) hintBtn.addEventListener("click", showHint);


// ── Answer Screen ────────────────────────────
const showAnswerBtn = document.getElementById("show-answer");

if (showAnswerBtn) {

  showAnswerBtn.addEventListener("click", () => {

    const answer = document.getElementById("final-answer");

    if (answer) answer.textContent = aiAnswer;

    switchScreen("screen-answer");

  });

}


const askAnother = document.getElementById("ask-another");

if (askAnother) {

  askAnother.addEventListener("click", () => {

    const input = document.getElementById("user-query");
    if (input) input.value = "";

    switchScreen("screen-input");

  });

}


// ── Dashboard ────────────────────────────────
async function updateDashboard() {

  const data = await apiGet(`/stats/${USER_ID}`);

  if (!data) return;

  const score = document.getElementById("main-score");

  if (score) score.textContent = data.score ?? "--";

}

updateDashboard();


// ── Reset ────────────────────────────────────
const resetBtn = document.getElementById("reset-data");

if (resetBtn) {

  resetBtn.addEventListener("click", () => {

    if (confirm("Reset all data?")) {

      Storage.clearAll();

      updateDashboard();

      switchScreen("screen-input");

    }

  });

}
});