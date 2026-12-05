# The AI Learning Companion — Teach, Don’t Tell

A Socratic computer science learning companion built from scratch in Node.js + Express that coaches learners through tracing **Binary Search** without giving away the answer prematurely.

---

## 1. Purpose

Many AI tools immediately hand students the final answer, bypassing productive struggle. **The AI Learning Companion — Teach, Don’t Tell** flips that pattern:
- Keeps learners actively reasoning through a single, verified **Binary Search Concept Card**.
- Enforces strict pedagogical limits (turn caps, hint budgets, one neutral clarifying question, and prompt-injection resilience) in **backend application state** rather than relying solely on prompt instructions.
- Evaluates understanding transparently using evidence-based labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) instead of arbitrary percentages.
- Stores **zero personal student data** and never exposes API keys to the browser.

---

## 2. Tech Stack

- **Backend:** Node.js + Express (`server.js`)
- **Primary AI:** Google Gemini API (`@google/genai` SDK, `gemini-4-hydrogen` via `ai.interactions.create` with structured JSON output and `store: false`)
- **Fallback Engine:** Deterministic, Concept-Card-grounded rule-based evaluator (`src/fallbackEvaluator.js`), activated **only** when the Gemini provider fails, times out, hits quota/service limits, or `GEMINI_API_KEY` is unconfigured — and always clearly labelled in the UI.
- **Frontend:** Vanilla HTML, CSS, and ES-module JavaScript (`public/index.html`, `public/styles.css`, `public/app.js`)
- **Testing:** Built-in Node.js test runner (`node --test`)

---

## 3. Setup & Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and add your server-side Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-4-hydrogen
   PORT=3000
   ```
   > `GEMINI_API_KEY` is read strictly from `process.env` on the server and is never sent to or embedded in frontend assets.

3. **Start the server:**
   ```bash
   npm start
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Run automated tests:**
   ```bash
   npm test
   ```

---

## 4. API Endpoints

- `POST /api/session/start` — Creates a fresh ephemeral in-memory session (`turnCount: 0`, `hintCount: 0`, `usedClarification: false`) and returns the public Concept Card problem.
- `POST /api/tutor` — Submits a learner response (`{ sessionId, message, action }`) through the backend state machine and returns the updated session snapshot, tutor source (`gemini` | `fallback` | `system`), and summary when completed.
- `POST /api/session/reset` — Completely resets `turnCount`, `hintCount`, `usedClarification`, conversation history, worked solution, and summary state for a new run.

---

## 5. AI Integration & Prompt Structure

The Gemini integration in `src/tutorService.js`:
1. **Structured JSON Output:** Uses `response_format` (`mime_type: "application/json"`) with a turn-aware JSON Schema requiring `classification`, `missingOrIncorrectFocus`, `tutorMessage`, `evidenceSummary`, and `nextStepRecommendation`.
2. **Grounding in Concept Card:** Injects the authoritative Binary Search Concept Card into `system_instruction`:
   - Array: `[3, 8, 12, 17, 23, 31, 38, 42, 56]` (0-based), Target: `31`
   - Rules: `low = 0`, `high = 8`, `mid = Math.floor((low + high) / 2)`, bound updates, `O(log n)` time, `O(1)` iterative space.
   - Reference Trace: `mid = 4 (23) -> low = 5`, `mid = 6 (38) -> high = 5`, `mid = 5 (31)` found at index `5` (`3` middle elements inspected).
3. **Turn-Aware Schema & Guardrails:**
   - `missing_info` (neutral clarification) is only permitted in the schema on Turn 1 when `!usedClarification`.
   - Backend verification guards ensure partial answers (e.g., `"index 5"`) are never mistakenly passed as accurate, clarifying questions never leak unmentioned trace numbers, and progressive hints never repeat or reveal the full solution.
4. **Stateless AI Calls:** Sets `store: false` on `interactions.create` and keeps all session state strictly ephemeral in memory.

---

## 6. Interaction Flow & Enforced State Rules

- **Turn Limit (`turnCount` max `3`):** Every submission—including empty, off-topic, prompt-injection, or `"Show Solution"` requests—counts as a turn. No turns are permitted after Turn 3 or once completed.
- **Turn 1:**
  - Accurate full trace → End-of-run summary (`Demonstrated Understanding`, `0` hints).
  - Essential info omitted without clear errors & `!usedClarification` → `1` neutral clarifying question (`usedClarification = true`, capping total hints at `1`).
  - Incorrect or partial trace → Hint 1 (`hintCount = 1`).
- **Turn 2:**
  - Accurate full trace → End-of-run summary (`Demonstrated Understanding` if `0` hints, `Developing` if `1` hint).
  - Incorrect or partial trace → Next allowed hint (`hintCount` becomes `1` if clarification was used on Turn 1, or `2` otherwise).
- **Turn 3:**
  - Accurate full trace → End-of-run summary (`Demonstrated Understanding` or `Developing`).
  - Otherwise → Reveal full worked solution + concise explanation + end-of-run summary (`Getting Started`) and lock the run.
- **Special Cases:**
  - `"Show Solution"` button or explicit request (`"Show me the answer"`) immediately reveals the worked solution + `"Getting Started"` summary and counts as a turn.
  - Empty, off-topic, or prompt-injection messages trigger a brief polite redirect, increment `turnCount`, never increment `hintCount`, and never override rules.

---

## 7. Limitations

- **Single Concept Card Scope:** Currently anchored to the `[3, 8, 12, 17, 23, 31, 38, 42, 56]` / target `31` Binary Search Concept Card; supporting additional algorithms or dynamic arrays would require parameterizing Concept Card definitions per session.
- **Ephemeral In-Memory Sessions:** Session state lives in Node.js process memory with a 2-hour TTL (by design to avoid storing student data); restarting the server clears active runs.
- **Rule-Based Fallback:** When the Gemini API is unavailable, the deterministic evaluator handles common trace patterns and misconceptions accurately, though it is less flexible with unconventional natural-language phrasing than the primary Gemini model.
