import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { analyzeLocalSignals, evaluateCallTriage } from './src/lib/scamRules.ts';
import { PRACTICE_SCENARIOS } from './src/lib/scenarios.ts';
import type { CallTriageInput, CommunityReport, ScamCategory, ScamStage } from './src/lib/types.ts';
import { analyzeWithGemini, GeminiUnavailableError } from './src/server/geminiAnalyzer.ts';
import { createReport, listReports, upvoteReport } from './src/server/reportsStore.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const VALID_CHANNELS = new Set<CommunityReport['channel']>([
  'Phone Call',
  'WhatsApp',
  'SMS',
  'Video Call',
  'Website / Ad',
  'Email',
]);

const VALID_STAGES = new Set<ScamStage>(['approach', 'hook', 'both', 'none']);

const VALID_CATEGORIES = new Set<ScamCategory>([
  'Digital Arrest',
  'Fake Police / CBI',
  'KYC & Bank Scam',
  'TRAI / SIM Block',
  'Courier & Parcel',
  'Job & Investment',
  'Cloned Relative Voice',
  'Fake Website / APK',
  'Urgency & Pressure',
  'Likely Legitimate',
]);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'fraud-shield',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const body = (req.body ?? {}) as {
      text?: unknown;
      url?: unknown;
      phoneOrUpi?: unknown;
      mediaBase64?: unknown;
      mediaMimeType?: unknown;
    };

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    const phoneOrUpi = typeof body.phoneOrUpi === 'string' ? body.phoneOrUpi.trim() : '';
    const mediaBase64 = typeof body.mediaBase64 === 'string' ? body.mediaBase64.trim() : '';
    const mediaMimeType = typeof body.mediaMimeType === 'string' ? body.mediaMimeType.trim() : '';

    if (!text && !url && !phoneOrUpi && !mediaBase64) {
      res.status(400).json({
        error: 'Please enter a message, link, phone/UPI ID, or attach a screenshot or voice clip to check.',
        code: 'EMPTY_INPUT',
      });
      return;
    }

    const localSignals = analyzeLocalSignals({ text, url, phoneOrUpi });

    try {
      const result = await analyzeWithGemini({
        text,
        url,
        phoneOrUpi,
        mediaBase64: mediaBase64 || undefined,
        mediaMimeType: mediaMimeType || undefined,
        localSignals,
      });
      res.json(result);
    } catch (err: unknown) {
      if (err instanceof GeminiUnavailableError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          localSignals,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Unexpected server error while analyzing input.';
      res.status(500).json({
        error: message,
        code: 'INTERNAL_ERROR',
        localSignals,
      });
    }
  });

  app.post('/api/triage', (req, res) => {
    const body = (req.body ?? {}) as Partial<CallTriageInput>;
    if (!body.callerClaim) {
      res.status(400).json({ error: 'Please select who the caller claims to be.' });
      return;
    }

    const result = evaluateCallTriage({
      callerClaim: body.callerClaim,
      pressureTactics: Array.isArray(body.pressureTactics) ? body.pressureTactics : [],
      askedFor: Array.isArray(body.askedFor) ? body.askedFor : [],
    });
    res.json(result);
  });

  app.get('/api/reports', async (req, res) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const stage = typeof req.query.stage === 'string' ? req.query.stage : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const reports = await listReports({ category, stage, q });
      res.json({ reports });
    } catch {
      res.status(500).json({ error: 'Unable to load community scam reports.' });
    }
  });

  app.post('/api/reports', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
    const hookUsed = typeof body.hookUsed === 'string' ? body.hookUsed.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : 'India';
    const category = String(body.category ?? '') as ScamCategory;
    const channel = String(body.channel ?? '') as CommunityReport['channel'];
    const stage = String(body.stage ?? 'both') as ScamStage;

    if (summary.length < 12) {
      res.status(400).json({ error: 'Please provide a short description (at least 12 characters) of what happened.' });
      return;
    }
    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({ error: 'Please pick a valid scam category.' });
      return;
    }
    if (!VALID_CHANNELS.has(channel)) {
      res.status(400).json({ error: 'Please pick a valid contact channel.' });
      return;
    }

    const created = await createReport({
      category,
      channel,
      stage: VALID_STAGES.has(stage) ? stage : 'both',
      city: city || 'India',
      summary,
      hookUsed: hookUsed || 'Urgency and pressure tactics used to demand immediate action.',
    });
    res.status(201).json({ report: created });
  });

  app.post('/api/reports/:id/upvote', async (req, res) => {
    const id = req.params.id;
    const updated = await upvoteReport(id);
    if (!updated) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    res.json({ report: updated });
  });

  app.get('/api/scenarios', (_req, res) => {
    res.json({ scenarios: PRACTICE_SCENARIOS });
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fraud Shield server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Fraud Shield server:', err);
  process.exit(1);
});
