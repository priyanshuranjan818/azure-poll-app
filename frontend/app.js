/* ══════════════════════════════════════════════════════
   PollForge — Frontend Logic
   ══════════════════════════════════════════════════════ */

const API_BASE = "/api";

// ── State ──────────────────────────────────────────────
let currentPollId = null;
let currentPollData = null;
let liveResultsInterval = null;

// ── DOM References ─────────────────────────────────────
const createCard   = document.getElementById("create-card");
const voteCard     = document.getElementById("vote-card");
const resultsCard  = document.getElementById("results-card");
const loading      = document.getElementById("loading");
const createForm   = document.getElementById("create-form");
const optionsList  = document.getElementById("options-list");
const addOptionBtn = document.getElementById("add-option-btn");
const questionInput = document.getElementById("poll-question");
const questionChars = document.getElementById("question-chars");

// ══════════════════════════════════════════════════════
// INITIALIZE
// ══════════════════════════════════════════════════════
document.addEventListener("DOMContentLoaded", () => {
  // Check if URL has a pollId (someone clicked a share link)
  const params = new URLSearchParams(window.location.search);
  const pollId  = params.get("poll");
  const view    = params.get("view"); // "results" for creator to watch live

  if (pollId && view === "results") {
    // Creator's live results page
    loadPollAndShowResults(pollId);
  } else if (pollId) {
    // Voter's page
    loadPoll(pollId);
  } else {
    showView("create");
  }

  // Character counter
  questionInput.addEventListener("input", () => {
    const len = questionInput.value.length;
    questionChars.textContent = `${len} / 200`;
    questionChars.style.color = len > 180 ? "var(--danger)" : "";
  });

  // Form submit → create poll
  createForm.addEventListener("submit", handleCreatePoll);

  // Add option button
  addOptionBtn.addEventListener("click", addOptionField);
});

// ══════════════════════════════════════════════════════
// VIEW SWITCHING
// ══════════════════════════════════════════════════════
function showView(view) {
  // Stop any live polling from previous view
  if (liveResultsInterval && view !== "results") {
    clearInterval(liveResultsInterval);
    liveResultsInterval = null;
  }

  createCard.style.display  = view === "create"  ? "block" : "none";
  voteCard.style.display    = view === "vote"    ? "block" : "none";
  resultsCard.style.display = view === "results" ? "block" : "none";

  // Re-trigger fade-up animation on the visible card
  const map = { create: createCard, vote: voteCard, results: resultsCard };
  const card = map[view];
  if (card) {
    card.style.animation = "none";
    void card.offsetHeight; // force reflow
    card.style.animation  = "";
  }
}

function showCreateView() {
  currentPollId   = null;
  currentPollData = null;
  // Reset form
  questionInput.value = "";
  questionChars.textContent = "0 / 200";
  optionsList.innerHTML = "";
  addOptionField();
  addOptionField();
  // Clean URL
  window.history.pushState({}, "", window.location.pathname);
  showView("create");
}

// ══════════════════════════════════════════════════════
// DYNAMIC OPTION FIELDS
// ══════════════════════════════════════════════════════
function addOptionField() {
  const count = optionsList.querySelectorAll(".option-input-row").length;
  if (count >= 10) { showToast("Maximum 10 options allowed"); return; }

  const row = document.createElement("div");
  row.className = "option-input-row";
  row.dataset.index = count;

  const num = document.createElement("span");
  num.className = "option-number";
  num.textContent = count + 1;

  const input = document.createElement("input");
  input.type        = "text";
  input.className   = "option-input";
  input.placeholder = `Option ${count + 1}`;
  input.maxLength   = 100;
  if (count < 2) input.required = true;

  row.appendChild(num);
  row.appendChild(input);

  // Remove button (only for 3rd option and beyond)
  if (count >= 2) {
    const removeBtn = document.createElement("button");
    removeBtn.type      = "button";
    removeBtn.className = "btn-remove-option";
    removeBtn.innerHTML = "×";
    removeBtn.setAttribute("aria-label", "Remove option");
    removeBtn.onclick = () => {
      row.style.opacity = "0";
      row.style.transform = "translateX(-10px)";
      row.style.transition = "all 0.2s ease";
      setTimeout(() => { row.remove(); renumberOptions(); }, 200);
    };
    row.appendChild(removeBtn);
  }

  optionsList.appendChild(row);
  input.focus();
}

function renumberOptions() {
  const rows = optionsList.querySelectorAll(".option-input-row");
  rows.forEach((row, i) => {
    row.querySelector(".option-number").textContent = i + 1;
    const inp = row.querySelector(".option-input");
    inp.placeholder = `Option ${i + 1}`;
    if (i < 2) inp.required = true;
    row.dataset.index = i;

    // Remove button: show only for rows > index 1
    const existingRemove = row.querySelector(".btn-remove-option");
    if (i < 2 && existingRemove) existingRemove.remove();
  });
}

// ══════════════════════════════════════════════════════
// CREATE POLL
// ══════════════════════════════════════════════════════
async function handleCreatePoll(e) {
  e.preventDefault();

  const question = questionInput.value.trim();
  const inputs   = optionsList.querySelectorAll(".option-input");
  const options  = Array.from(inputs)
    .map(inp => inp.value.trim())
    .filter(v => v.length > 0);

  if (!question)          { showToast("Please enter a question ✏️"); return; }
  if (options.length < 2) { showToast("Add at least 2 options"); return; }

  const uniqueOptions = new Set(options.map(o => o.toLowerCase()));
  if (uniqueOptions.size !== options.length) {
    showToast("Remove duplicate options");
    return;
  }

  setLoading(true, "Creating your poll…");

  try {
    const res  = await fetch(`${API_BASE}/createPoll`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ question, options }),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Failed to create poll");

    currentPollId   = data.pollId;
    currentPollData = data;

    // Update URL to the creator's results view
    const url = new URL(window.location);
    url.searchParams.set("poll", data.pollId);
    url.searchParams.set("view", "results");
    window.history.pushState({}, "", url);

    // Show the creator the live results page immediately
    await renderResultsView(true /* isCreator */);
    showToast("Poll created! Share the voter link below 🎉");

  } catch (err) {
    showToast(err.message || "Could not create poll — try again");
  } finally {
    setLoading(false);
  }
}

// ══════════════════════════════════════════════════════
// LOAD POLL (voter arriving via share link)
// ══════════════════════════════════════════════════════
async function loadPoll(pollId) {
  setLoading(true, "Loading poll…");

  try {
    const res  = await fetch(`${API_BASE}/getPoll?pollId=${encodeURIComponent(pollId)}`);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Poll not found");

    currentPollId   = pollId;
    currentPollData = data;

    // Update URL cleanly
    const url = new URL(window.location);
    url.searchParams.set("poll", pollId);
    url.searchParams.delete("view");
    window.history.replaceState({}, "", url);

    renderVoteView(data);

  } catch (err) {
    showToast("Poll not found — it may have expired");
    showView("create");
  } finally {
    setLoading(false);
  }
}

// Load poll and go straight to creator live results
async function loadPollAndShowResults(pollId) {
  setLoading(true, "Loading results…");

  try {
    const res  = await fetch(`${API_BASE}/getPoll?pollId=${encodeURIComponent(pollId)}`);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Poll not found");

    currentPollId   = pollId;
    currentPollData = data;
    await renderResultsView(true);

  } catch (err) {
    showToast("Poll not found");
    showView("create");
  } finally {
    setLoading(false);
  }
}

// ══════════════════════════════════════════════════════
// VOTE VIEW (voter UI)
// ══════════════════════════════════════════════════════
function renderVoteView(pollData) {
  document.getElementById("poll-question-display").textContent = pollData.question;

  const container = document.getElementById("vote-options");
  container.innerHTML = "";

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  pollData.options.forEach((option, i) => {
    const btn = document.createElement("button");
    btn.className  = "option-btn";
    btn.id         = `vote-btn-${i}`;
    btn.innerHTML  = `
      <span class="option-num">${alphabet[i]}</span>
      <span class="option-label">${escapeHtml(option)}</span>
    `;
    btn.onclick = () => submitVote(option, btn);
    container.appendChild(btn);
  });

  showView("vote");
}

// ══════════════════════════════════════════════════════
// SUBMIT VOTE
// ══════════════════════════════════════════════════════
async function submitVote(option, btnElement) {
  // Immediately disable all buttons
  const allBtns = document.querySelectorAll("#vote-options .option-btn");
  allBtns.forEach(b => {
    b.disabled = true;
    b.style.opacity = "0.45";
    b.style.cursor = "not-allowed";
  });
  btnElement.classList.add("voted");
  btnElement.style.opacity = "1";

  try {
    const res = await fetch(`${API_BASE}/submitVote`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ pollId: currentPollId, option }),
    });

    if (!res.ok) throw new Error("Submit failed");

    // Brief pause so user sees their selection highlighted
    await delay(500);
    await renderResultsView(false /* isCreator = false, voter */);

  } catch (err) {
    showToast("Could not submit vote — please try again");
    // Re-enable buttons
    allBtns.forEach(b => {
      b.disabled = false;
      b.style.opacity = "";
      b.style.cursor = "";
      b.classList.remove("voted");
    });
  }
}

// ══════════════════════════════════════════════════════
// RESULTS VIEW
// ══════════════════════════════════════════════════════
async function renderResultsView(isCreator) {
  try {
    const res   = await fetch(`${API_BASE}/getResults?pollId=${encodeURIComponent(currentPollId)}`);
    const votes = await res.json();

    document.getElementById("results-question").textContent = currentPollData.question;

    // Build chart
    buildChart(votes);

    // Swap footer content based on role
    buildResultsFooter(isCreator);

    showView("results");

    // If creator → poll for live updates every 5 seconds
    if (isCreator) {
      startLivePolling();
    }

  } catch (err) {
    showToast("Could not load results");
  }
}

function buildChart(votes) {
  const chart = document.getElementById("chart");
  chart.innerHTML = "";

  const total = Object.values(votes).reduce((a, b) => a + b, 0);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  currentPollData.options.forEach((option, i) => {
    const count = votes[option] || 0;
    const pct   = total > 0 ? Math.round((count / total) * 100) : 0;

    const row = document.createElement("div");
    row.className = "bar-row";
    row.style.animationDelay = `${i * 0.07}s`;

    row.innerHTML = `
      <div class="bar-label">
        <span class="bar-option-name">
          <span class="bar-letter">${alphabet[i]}</span>
          ${escapeHtml(option)}
        </span>
        <span class="bar-stats">
          <span class="bar-count">${count}</span>
          <span class="bar-pct">${pct}%</span>
        </span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width:0%"></div>
      </div>
    `;

    chart.appendChild(row);

    // Animate bar after paint
    requestAnimationFrame(() => {
      setTimeout(() => {
        row.querySelector(".bar-fill").style.width = `${pct}%`;
      }, 80 + i * 60);
    });
  });

  // Total votes
  const totalEl = document.createElement("div");
  totalEl.className = "results-total";
  totalEl.innerHTML = `
    <span class="total-icon">🗳️</span>
    <strong>${total}</strong> total vote${total !== 1 ? "s" : ""}
  `;
  chart.appendChild(totalEl);
}

function buildResultsFooter(isCreator) {
  const footer = document.getElementById("results-footer");
  const subEl  = document.getElementById("results-subtitle");

  if (isCreator) {
    subEl.textContent = "Your poll is live! Share the voter link below.";

    // Build share URL for voters (no ?view=results)
    const voterUrl = new URL(window.location);
    voterUrl.searchParams.set("poll", currentPollId);
    voterUrl.searchParams.delete("view");

    footer.innerHTML = `
      <div class="share-section" style="margin-top:0; padding-top:0; border-top:none;">
        <p class="share-label">🔗 Voter link — share this!</p>
        <div class="share-link-box">
          <input type="text" id="share-url" readonly value="${escapeHtml(voterUrl.toString())}" />
          <button type="button" class="btn-copy" id="copy-btn" onclick="copyLink()">
            <span id="copy-text">Copy</span>
          </button>
        </div>
      </div>
      <div class="results-action-row">
        <span class="live-indicator">
          <span class="badge-dot pulse" style="background:var(--accent-3)"></span>
          Auto-refreshing every 5s
        </span>
        <button class="btn-secondary" onclick="showCreateView()">
          <span>+</span> New Poll
        </button>
      </div>
    `;
  } else {
    // Voter post-vote footer
    subEl.textContent = "Your vote has been counted! 🎉";

    footer.innerHTML = `
      <div class="results-action-row results-action-center">
        <p class="voted-message">Thanks for participating!</p>
      </div>
    `;
  }
}

// ══════════════════════════════════════════════════════
// LIVE POLLING (creator auto-refresh)
// ══════════════════════════════════════════════════════
function startLivePolling() {
  if (liveResultsInterval) clearInterval(liveResultsInterval);

  liveResultsInterval = setInterval(async () => {
    try {
      const res   = await fetch(`${API_BASE}/getResults?pollId=${encodeURIComponent(currentPollId)}`);
      const votes = await res.json();
      buildChart(votes);
    } catch (_) {
      // Silent fail — don't alert on polling errors
    }
  }, 5000);
}

// ══════════════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════════════
function backToVote() {
  if (currentPollData) renderVoteView(currentPollData);
}

// ══════════════════════════════════════════════════════
// COPY LINK
// ══════════════════════════════════════════════════════
function copyLink() {
  const input = document.getElementById("share-url");
  if (!input) return;

  const text    = input.value;
  const btn     = document.getElementById("copy-btn");
  const copyTxt = document.getElementById("copy-text");

  navigator.clipboard.writeText(text).then(() => {
    btn.classList.add("copied");
    copyTxt.textContent = "Copied ✓";
    setTimeout(() => {
      btn.classList.remove("copied");
      copyTxt.textContent = "Copy";
    }, 2500);
  }).catch(() => {
    // Fallback for older browsers / HTTP
    input.select();
    document.execCommand("copy");
    showToast("Link copied!");
  });
}

// ══════════════════════════════════════════════════════
// LOADING STATE
// ══════════════════════════════════════════════════════
function setLoading(visible, message = "Loading…") {
  loading.style.display = visible ? "flex" : "none";
  const p = loading.querySelector("p");
  if (p) p.textContent = message;
}

// ══════════════════════════════════════════════════════
// TOAST NOTIFICATIONS
// ══════════════════════════════════════════════════════
function showToast(message) {
  // Remove any existing toast
  document.querySelectorAll(".toast").forEach(t => t.remove());

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

// ══════════════════════════════════════════════════════
// UTILITIES
// ══════════════════════════════════════════════════════
function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
