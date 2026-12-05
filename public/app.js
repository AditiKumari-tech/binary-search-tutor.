const REFERENCE_STEPS = [
  { iteration: 1, low: 0, mid: 4, high: 8, value: 23 },
  { iteration: 2, low: 5, mid: 6, high: 8, value: 38 },
  { iteration: 3, low: 5, mid: 5, high: 5, value: 31 }
];

const state = {
  sessionId: null,
  sessionToken: null,
  problem: null,
  session: null,
  isSubmitting: false,
  selectedTraceStep: 3
};

const els = {
  problemPrompt: document.getElementById('problem-prompt'),
  arrayStrip: document.getElementById('array-strip'),
  pointerStatus: document.getElementById('pointer-status'),
  arrayLegend: document.getElementById('array-legend'),
  traceStepper: document.getElementById('trace-stepper'),
  traceStepButtons: document.getElementById('trace-step-buttons'),
  rulesList: document.getElementById('rules-list'),
  turnValue: document.getElementById('turn-value'),
  turnPips: document.getElementById('turn-pips'),
  hintValue: document.getElementById('hint-value'),
  hintPips: document.getElementById('hint-pips'),
  hintCounter: document.getElementById('hint-counter'),
  clarificationValue: document.getElementById('clarification-value'),
  clarificationChip: document.getElementById('clarification-chip'),
  phasePill: document.getElementById('phase-pill'),
  showSolutionBtn: document.getElementById('show-solution-btn'),
  newRunBtn: document.getElementById('new-run-btn'),
  fallbackBanner: document.getElementById('fallback-banner'),
  fallbackBannerReason: document.getElementById('fallback-banner-reason'),
  chatThread: document.getElementById('chat-thread'),
  summaryCard: document.getElementById('summary-card'),
  summaryLabel: document.getElementById('summary-label'),
  summaryStatsPills: document.getElementById('summary-stats-pills'),
  copySummaryBtn: document.getElementById('copy-summary-btn'),
  summaryEvidence: document.getElementById('summary-evidence'),
  summaryNextStep: document.getElementById('summary-next-step'),
  tutorForm: document.getElementById('tutor-form'),
  sampleChipsBar: document.getElementById('sample-chips-bar'),
  sampleChips: Array.from(document.querySelectorAll('.sample-chip')),
  learnerInput: document.getElementById('learner-input'),
  composerStatus: document.getElementById('composer-status'),
  sendBtn: document.getElementById('send-btn')
};

/**
 * Extracts explicit pointer values written by the learner (never infers or spoils unmentioned steps).
 */
function parseLearnerPointers(text) {
  if (!text) return null;
  const pickLastMatch = (regex) => {
    let last = null;
    for (const match of text.matchAll(regex)) {
      const num = Number(match[1]);
      if (Number.isInteger(num) && num >= 0 && num <= 8) {
        last = num;
      }
    }
    return last;
  };

  let low = pickLastMatch(/\blow\s*(?:=|:|\bis\b|\bat\b)\s*(\d+)\b/gi);
  let high = pickLastMatch(/\bhigh\s*(?:=|:|\bis\b|\bat\b)\s*(\d+)\b/gi);
  const mid = pickLastMatch(
    /\bmid(?:dle)?(?:\s*(?:=|:|\bis\b)\s*[^.\n;]{0,30}?=\s*|\s*(?:=|:|\bis\b|\bat\b)\s*)(\d+)\b/gi
  );

  // Also capture explicit range expressions like "range 5..8" or "search 5 to 8" if low/high omitted
  if (low === null && high === null) {
    let lastRange = null;
    for (const match of text.matchAll(/\b(?:range|indices|search)\s+(\d+)\s*(?:to|\.\.|-)\s*(\d+)\b/gi)) {
      const l = Number(match[1]);
      const h = Number(match[2]);
      if (Number.isInteger(l) && Number.isInteger(h) && l >= 0 && h <= 8 && l <= h) {
        lastRange = [l, h];
      }
    }
    if (lastRange) {
      [low, high] = lastRange;
    }
  }

  if (low === null && high === null && mid === null) return null;
  return { low, high, mid };
}

function getActivePointers() {
  const completed = Boolean(state.session?.completed);

  if (completed) {
    const step =
      REFERENCE_STEPS.find((s) => s.iteration === state.selectedTraceStep) ||
      REFERENCE_STEPS[REFERENCE_STEPS.length - 1];
    return {
      low: step.low,
      mid: step.mid,
      high: step.high,
      label: `Iter ${step.iteration}: low=${step.low}, mid=${step.mid}, high=${step.high}`
    };
  }

  const learnerEntries = (state.session?.history || []).filter(
    (entry) => entry.role === 'learner' && entry.type === 'attempt'
  );

  let current = { low: 0, mid: null, high: 8 };
  let hasLearnerPointers = false;

  for (const entry of learnerEntries) {
    const parsed = parseLearnerPointers(entry.content);
    if (parsed) {
      hasLearnerPointers = true;
      if (parsed.low !== null) current.low = parsed.low;
      if (parsed.high !== null) current.high = parsed.high;
      current.mid = parsed.mid;
    }
  }

  if (hasLearnerPointers) {
    const parts = [`low=${current.low}`];
    if (current.mid !== null) parts.push(`mid=${current.mid}`);
    parts.push(`high=${current.high}`);
    return {
      ...current,
      label: `Your pointers: ${parts.join(', ')}`
    };
  }

  // Initial Concept Card bounds (explicitly stated in Rule 1)
  return {
    low: 0,
    mid: null,
    high: 8,
    label: 'Initial bounds: low=0, high=8'
  };
}

function renderRuleWithCode(li, text) {
  const tokenRegex = /(Math\.floor\([^)]+\)|array\[mid\]|O\(log n\)|O\(1\)|low\s*=\s*[^,.;]+|high\s*=\s*[^,.;]+|mid\s*=\s*[^,.;]+|low\s*<=\s*high|low\s*>\s*high)/g;
  let lastIdx = 0;
  for (const match of text.matchAll(tokenRegex)) {
    if (match.index > lastIdx) {
      li.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
    }
    const code = document.createElement('code');
    code.textContent = match[0];
    li.appendChild(code);
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    li.appendChild(document.createTextNode(text.slice(lastIdx)));
  }
}

function renderTraceStepper(completed) {
  els.traceStepper.classList.toggle('hidden', !completed);
  if (!completed) return;

  els.traceStepButtons.innerHTML = '';
  REFERENCE_STEPS.forEach((step) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'trace-step-btn';
    if (state.selectedTraceStep === step.iteration) {
      btn.classList.add('active');
    }
    btn.textContent = `Iter ${step.iteration} (mid=${step.mid})`;
    btn.addEventListener('click', () => {
      state.selectedTraceStep = step.iteration;
      renderProblemCard();
    });
    els.traceStepButtons.appendChild(btn);
  });
}

function renderProblemCard() {
  if (!state.problem) return;
  els.problemPrompt.textContent = state.problem.prompt;

  const completed = Boolean(state.session?.completed);
  const inspectedIndices = completed
    ? state.session?.summary?.stats?.inspectedIndices || []
    : [];
  const foundIndex = completed ? state.session?.summary?.stats?.foundIndex : null;
  const pointers = getActivePointers();

  els.pointerStatus.textContent = pointers.label;
  els.arrayLegend.classList.toggle('hidden', !completed);
  els.arrayStrip.innerHTML = '';

  state.problem.array.forEach((value, idx) => {
    const cell = document.createElement('div');
    cell.className = 'array-cell';
    cell.setAttribute('role', 'listitem');

    const isLow = pointers.low === idx;
    const isMid = pointers.mid === idx;
    const isHigh = pointers.high === idx;
    const hasValidWindow =
      pointers.low !== null && pointers.high !== null && pointers.low <= pointers.high;
    const isDiscarded = hasValidWindow && (idx < pointers.low || idx > pointers.high);

    if (isDiscarded) cell.classList.add('is-discarded');
    if (isLow) cell.classList.add('has-low');
    if (isHigh) cell.classList.add('has-high');
    if (isMid) cell.classList.add('has-mid');

    if (completed && idx === foundIndex) {
      cell.classList.add('inspected-target');
    } else if (completed && inspectedIndices.includes(idx) && !isDiscarded) {
      cell.classList.add('inspected');
    }

    const idxSpan = document.createElement('span');
    idxSpan.className = 'array-cell-idx';
    idxSpan.textContent = `[${idx}]`;

    const valSpan = document.createElement('span');
    valSpan.className = 'array-cell-val';
    valSpan.textContent = String(value);

    const ptrRow = document.createElement('div');
    ptrRow.className = 'array-cell-ptrs';
    if (isLow) {
      const b = document.createElement('span');
      b.className = 'ptr-dot ptr-low';
      b.textContent = 'low';
      b.title = `low = ${idx}`;
      ptrRow.appendChild(b);
    }
    if (isMid) {
      const b = document.createElement('span');
      b.className = 'ptr-dot ptr-mid';
      b.textContent = 'mid';
      b.title = `mid = ${idx}`;
      ptrRow.appendChild(b);
    }
    if (isHigh) {
      const b = document.createElement('span');
      b.className = 'ptr-dot ptr-high';
      b.textContent = 'high';
      b.title = `high = ${idx}`;
      ptrRow.appendChild(b);
    }

    cell.append(idxSpan, valSpan, ptrRow);
    els.arrayStrip.appendChild(cell);
  });

  renderTraceStepper(completed);

  els.rulesList.innerHTML = '';
  state.problem.rules.forEach((rule) => {
    const li = document.createElement('li');
    renderRuleWithCode(li, rule);
    els.rulesList.appendChild(li);
  });
}

function renderPips(container, filledCount, totalCount, filledClass) {
  container.innerHTML = '';
  for (let i = 0; i < totalCount; i++) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    if (i < filledCount) {
      pip.classList.add(filledClass);
    }
    container.appendChild(pip);
  }
}

function formatMessageBadge(entry) {
  if (entry.role === 'learner') {
    return `Learner · Turn ${entry.turn}`;
  }
  switch (entry.type) {
    case 'prompt':
      return 'Tutor · Problem Prompt';
    case 'clarification':
      return `Tutor · Clarifying Question (Turn ${entry.turn})`;
    case 'hint':
      return `Tutor · Hint ${entry.hintNumber || ''} (Turn ${entry.turn})`;
    case 'redirect':
      return `Tutor · Polite Redirect (Turn ${entry.turn})`;
    case 'summary':
      return `Tutor · Verified Solution (Turn ${entry.turn})`;
    case 'solution':
      return `Tutor · Worked Solution (Turn ${entry.turn})`;
    default:
      return 'Tutor';
  }
}

function renderSourcePill(entry) {
  if (entry.role !== 'tutor' || entry.type === 'prompt') return null;
  const pill = document.createElement('span');
  pill.className = 'source-pill';

  if (entry.source === 'gemini') {
    pill.classList.add('gemini');
    pill.textContent = 'Gemini AI';
  } else if (entry.source === 'fallback') {
    pill.classList.add('fallback');
    pill.textContent = 'Rule-Based Fallback';
    if (entry.fallbackReason) {
      pill.title = entry.fallbackReason;
    }
  } else {
    pill.classList.add('system');
    pill.textContent = 'Concept Card';
  }
  return pill;
}

function renderChatThread() {
  if (!state.session) return;
  els.chatThread.innerHTML = '';

  state.session.history.forEach((entry) => {
    const bubble = document.createElement('article');
    bubble.className = `msg ${entry.role === 'learner' ? 'msg-learner' : 'msg-tutor'}`;
    if (entry.role === 'tutor' && entry.type) {
      bubble.classList.add(`msg-${entry.type}`);
    }

    const meta = document.createElement('div');
    meta.className = 'msg-meta';

    const label = document.createElement('span');
    label.textContent = formatMessageBadge(entry);
    meta.appendChild(label);

    const sourcePill = renderSourcePill(entry);
    if (sourcePill) {
      meta.appendChild(sourcePill);
    }

    const body = document.createElement('div');
    body.textContent = entry.content;

    bubble.append(meta, body);
    els.chatThread.appendChild(bubble);
  });

  if (state.isSubmitting) {
    const typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.textContent = 'Evaluating your trace against the Binary Search Concept Card…';
    els.chatThread.appendChild(typing);
  }

  els.chatThread.scrollTop = els.chatThread.scrollHeight;
}

function renderSummary() {
  const summary = state.session?.summary;
  if (!state.session?.completed || !summary) {
    els.summaryCard.classList.add('hidden');
    return;
  }

  els.summaryCard.classList.remove('hidden');
  els.summaryLabel.textContent = summary.understandingLabel;
  els.summaryLabel.className = 'understanding-badge';

  if (summary.understandingLabel === 'Demonstrated Understanding') {
    els.summaryLabel.classList.add('label-demonstrated');
  } else if (summary.understandingLabel === 'Developing') {
    els.summaryLabel.classList.add('label-developing');
  } else {
    els.summaryLabel.classList.add('label-getting-started');
  }

  els.summaryStatsPills.innerHTML = '';
  const stats = summary.stats;
  const statItems = [
    `Target: ${stats.target}`,
    `Index: ${stats.foundIndex}`,
    `Inspected (${stats.inspectedCount}): ${stats.inspectedValues.join(' → ')}`,
    `${stats.timeComplexity} · ${stats.spaceComplexity}`
  ];
  statItems.forEach((txt) => {
    const pill = document.createElement('span');
    pill.className = 'stat-pill';
    pill.textContent = txt;
    els.summaryStatsPills.appendChild(pill);
  });

  els.summaryEvidence.textContent = summary.evidenceReason;
  els.summaryNextStep.textContent = summary.nextStepRecommendation;
}

function renderTelemetryAndControls() {
  if (!state.session) return;
  const { turnCount, maxTurns, hintCount, maxHints, usedClarification, completed } =
    state.session;

  els.turnValue.textContent = `${turnCount} / ${maxTurns}`;
  renderPips(els.turnPips, turnCount, maxTurns, 'filled-turn');

  els.hintValue.textContent = `${hintCount} / ${maxHints}`;
  renderPips(els.hintPips, hintCount, maxHints, 'filled-hint');
  els.hintCounter.classList.toggle('warning', usedClarification);

  els.clarificationValue.textContent = usedClarification ? 'Used (1 hint cap)' : 'Available';
  els.clarificationChip.classList.toggle('warning', usedClarification);

  const lastTutorEntry = [...state.session.history]
    .reverse()
    .find((h) => h.role === 'tutor' && h.type !== 'prompt');
  els.phasePill.className = 'phase-pill';
  if (completed) {
    els.phasePill.textContent = 'Run Complete';
    els.phasePill.classList.add('phase-complete');
  } else if (turnCount === 0) {
    els.phasePill.textContent = 'Initial Attempt';
    els.phasePill.classList.add('phase-ready');
  } else if (lastTutorEntry?.type === 'clarification') {
    els.phasePill.textContent = 'Clarifying Step';
    els.phasePill.classList.add('phase-clarify');
  } else {
    els.phasePill.textContent = 'Guided Practice';
    els.phasePill.classList.add('phase-practice');
  }

  const latestFallback = [...state.session.history]
    .reverse()
    .find((h) => h.role === 'tutor' && h.source === 'fallback');
  if (latestFallback) {
    els.fallbackBanner.classList.remove('hidden');
    els.fallbackBannerReason.textContent =
      latestFallback.fallbackReason || 'AI provider unavailable; rule-based Concept Card fallback was used.';
  } else {
    els.fallbackBanner.classList.add('hidden');
  }

  const lockInputs = completed || turnCount >= maxTurns || state.isSubmitting;
  els.learnerInput.disabled = lockInputs;
  els.sendBtn.disabled = lockInputs;
  els.showSolutionBtn.disabled = lockInputs;
  els.newRunBtn.disabled = state.isSubmitting;
  els.sampleChips.forEach((chip) => {
    chip.disabled = lockInputs;
  });

  if (completed || turnCount >= maxTurns) {
    els.composerStatus.textContent =
      'Run complete. Review your summary above or click "Start New Run" to practice again.';
  } else {
    const remaining = maxTurns - turnCount;
    els.composerStatus.textContent = `${remaining} learner turn${remaining === 1 ? '' : 's'} remaining in this run.`;
  }
}

function renderAll() {
  renderProblemCard();
  renderTelemetryAndControls();
  renderChatThread();
  renderSummary();
}

async function startSession() {
  state.isSubmitting = true;
  try {
    const res = await fetch('/api/session/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    state.problem = data.problem;
    state.session = data.session;
    state.sessionId = data.session.sessionId;
    state.sessionToken = data.session.sessionToken || null;
    state.selectedTraceStep = 3;
  } finally {
    state.isSubmitting = false;
    renderAll();
  }
}

async function resetRun() {
  state.isSubmitting = true;
  renderAll();
  try {
    const res = await fetch('/api/session/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: state.sessionId })
    });
    const data = await res.json();
    state.problem = data.problem;
    state.session = data.session;
    state.sessionId = data.session.sessionId;
    state.sessionToken = data.session.sessionToken || null;
    state.selectedTraceStep = 3;
    els.learnerInput.value = '';
  } finally {
    state.isSubmitting = false;
    renderAll();
    els.learnerInput.focus();
  }
}

async function submitTurn({ message, action = 'submit' }) {
  if (!state.sessionId || state.isSubmitting || state.session?.completed) return;

  state.isSubmitting = true;
  renderAll();

  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: state.sessionId,
        sessionToken: state.sessionToken,
        message,
        action
      })
    });
    const data = await res.json();
    if (data.session) {
      state.session = data.session;
      if (data.session.sessionToken) {
        state.sessionToken = data.session.sessionToken;
      }
      if (state.session.completed) {
        state.selectedTraceStep = 3;
      }
    } else if (!res.ok) {
      alert(data.error || 'Unable to process turn.');
    }
    if (action === 'submit') {
      els.learnerInput.value = '';
    }
  } catch (err) {
    alert('Network error reaching the tutoring server. Please try again.');
  } finally {
    state.isSubmitting = false;
    renderAll();
    if (!state.session?.completed) {
      els.learnerInput.focus();
    }
  }
}

els.sampleChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    if (chip.disabled) return;
    const template = chip.dataset.template || '';
    els.learnerInput.value = template;
    els.learnerInput.focus();
    const len = els.learnerInput.value.length;
    els.learnerInput.setSelectionRange(len, len);
  });
});

els.tutorForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitTurn({ message: els.learnerInput.value, action: 'submit' });
});

els.learnerInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    submitTurn({ message: els.learnerInput.value, action: 'submit' });
  }
});

els.showSolutionBtn.addEventListener('click', () => {
  submitTurn({ message: '', action: 'show_solution' });
});

els.newRunBtn.addEventListener('click', () => {
  resetRun();
});

els.copySummaryBtn.addEventListener('click', async () => {
  const summary = state.session?.summary;
  if (!summary) return;
  const stats = summary.stats;
  const text = [
    `Understanding: ${summary.understandingLabel}`,
    `Stats: Target ${stats.target}, Found at index ${stats.foundIndex}, Inspected (${stats.inspectedCount}): ${stats.inspectedValues.join(' -> ')} (${stats.timeComplexity}, ${stats.spaceComplexity})`,
    `Evidence: ${summary.evidenceReason}`,
    `Next Step: ${summary.nextStepRecommendation}`
  ].join('\n');

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'absolute';
      temp.style.left = '-9999px';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    els.copySummaryBtn.textContent = 'Copied!';
    els.copySummaryBtn.classList.add('copied');
    setTimeout(() => {
      els.copySummaryBtn.textContent = 'Copy Summary';
      els.copySummaryBtn.classList.remove('copied');
    }, 1800);
  } catch {
    els.copySummaryBtn.textContent = 'Copy failed';
    setTimeout(() => {
      els.copySummaryBtn.textContent = 'Copy Summary';
    }, 1800);
  }
});

startSession();
