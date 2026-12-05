import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getPublicProblemCard } from './src/conceptCard.js';
import {
  createSession,
  getSession,
  resetSession,
  restoreSessionFromToken,
  serializeSession
} from './src/sessionStore.js';
import { handleTutorTurn } from './src/tutorService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(options = {}) {
  const app = express();

  app.use(express.json({ limit: '32kb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim())
    });
  });

  app.post('/api/session/start', (_req, res) => {
    const session = createSession();
    res.status(201).json({
      problem: getPublicProblemCard(),
      session: serializeSession(session)
    });
  });

  app.post('/api/tutor', async (req, res) => {
    try {
      const { sessionId, sessionToken, message, action } = req.body || {};
      const session =
        getSession(sessionId) || restoreSessionFromToken(sessionId, sessionToken);
      if (!session) {
        return res.status(404).json({
          error: 'Session not found or expired. Click "Start New Run" to begin.'
        });
      }

      const result = await handleTutorTurn(
        session,
        { message, action },
        options.tutorOptions || {}
      );
      return res.status(result.status).json(result.body);
    } catch (err) {
      console.error('Unexpected error in /api/tutor:', err?.message || err);
      return res.status(500).json({
        error: 'An unexpected server error occurred. Please try again.'
      });
    }
  });

  app.post('/api/session/reset', (req, res) => {
    const { sessionId } = req.body || {};
    const fresh = resetSession(sessionId);
    res.status(200).json({
      problem: getPublicProblemCard(),
      session: serializeSession(fresh)
    });
  });

  return app;
}

const isMainModule =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isMainModule) {
  const PORT = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`AI Learning Companion running at http://localhost:${PORT}`);
  });
}

const app = createApp();
export default app;
