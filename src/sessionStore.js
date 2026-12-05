import crypto from 'node:crypto';

export const MAX_TURNS = 3;
export const MAX_HINTS_DEFAULT = 2;
export const MAX_HINTS_AFTER_CLARIFICATION = 1;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours ephemeral in-memory TTL

/**
 * Ephemeral in-memory session store with HMAC-signed stateless fallback tokens
 * for serverless environments (e.g., Vercel).
 * Stores NO personal student data (no names, emails, IPs, or persistent DB records).
 */
const sessions = new Map();

function getHmacKey() {
  const material =
    (process.env.SESSION_SECRET || '').trim() ||
    (process.env.GEMINI_API_KEY || '').trim() ||
    'binary-tutor-ephemeral-hmac-key-v1';
  return crypto.createHash('sha256').update(material).digest();
}

function signSessionToken(session) {
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function restoreSessionFromToken(sessionId, token) {
  if (!sessionId || typeof sessionId !== 'string' || !token || typeof token !== 'string') {
    return null;
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getHmacKey())
      .update(payload)
      .digest('base64url');
    const actualBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      actualBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(actualBuf, expectedBuf)
    ) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || parsed.id !== sessionId) return null;
    if (typeof parsed.updatedAt !== 'number' || Date.now() - parsed.updatedAt > SESSION_TTL_MS) {
      return null;
    }

    parsed.updatedAt = Date.now();
    sessions.set(sessionId, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function createInitialSession(sessionId) {
  return {
    id: sessionId,
    turnCount: 0,
    hintCount: 0,
    usedClarification: false,
    completed: false,
    outcome: null, // 'solved' | 'solution_revealed' | 'max_turns_reached'
    summary: null,
    workedSolution: null,
    previousHints: [],
    history: [
      {
        role: 'tutor',
        type: 'prompt',
        turn: 0,
        source: 'system',
        content:
          'Welcome! Let’s trace binary search together on [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 31. Walk me through how you start (low and high), each mid check and comparison, how your bounds update, and the final index.'
      }
    ],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.updatedAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}

export function createSession() {
  pruneExpiredSessions();
  const id = crypto.randomUUID();
  const session = createInitialSession(id);
  sessions.set(id, session);
  return session;
}

export function getSession(sessionId) {
  if (!sessionId || typeof sessionId !== 'string') return null;
  const session = sessions.get(sessionId);
  if (!session) return null;
  session.updatedAt = Date.now();
  return session;
}

export function resetSession(sessionId) {
  pruneExpiredSessions();
  const id = sessionId && typeof sessionId === 'string' ? sessionId : crypto.randomUUID();
  const fresh = createInitialSession(id);
  sessions.set(id, fresh);
  return fresh;
}

export function getMaxHintsForSession(session) {
  return session.usedClarification ? MAX_HINTS_AFTER_CLARIFICATION : MAX_HINTS_DEFAULT;
}

/**
 * Returns a safe, frontend-ready snapshot of the session (no secrets, no internal prompt details).
 */
export function serializeSession(session) {
  const maxHints = getMaxHintsForSession(session);
  return {
    sessionId: session.id,
    sessionToken: signSessionToken(session),
    turnCount: session.turnCount,
    maxTurns: MAX_TURNS,
    hintCount: session.hintCount,
    maxHints,
    usedClarification: session.usedClarification,
    completed: session.completed,
    outcome: session.outcome,
    summary: session.summary,
    workedSolution: session.workedSolution,
    history: session.history.map((item) => ({ ...item }))
  };
}
