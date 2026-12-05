import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalysisResult,
  LocalSignalSummary,
  RiskLevel,
  ScamCategory,
  ScamStage,
} from '../lib/types.ts';

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
]);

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

const VALID_RISKS = new Set<RiskLevel>(['high', 'caution', 'safe']);
const VALID_STAGES = new Set<ScamStage>(['approach', 'hook', 'both', 'none']);

export class GeminiUnavailableError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(message: string, code: string, statusCode: number) {
    super(message);
    this.name = 'GeminiUnavailableError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export async function analyzeWithGemini(params: {
  text?: string;
  url?: string;
  phoneOrUpi?: string;
  mediaBase64?: string;
  mediaMimeType?: string;
  localSignals: LocalSignalSummary;
}): Promise<AnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiUnavailableError(
      'AI analysis service key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      'MISSING_API_KEY',
      503
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (params.mediaBase64 && params.mediaMimeType) {
    const cleanMime = params.mediaMimeType.toLowerCase().trim();
    if (!ALLOWED_MEDIA_MIME_TYPES.has(cleanMime)) {
      throw new GeminiUnavailableError(
        `Unsupported media type "${cleanMime}". Please upload PNG/JPG/WebP screenshots or MP3/WAV/M4A/OGG audio.`,
        'UNSUPPORTED_MEDIA',
        400
      );
    }
    const cleanBase64 = params.mediaBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (estimatedBytes > 10 * 1024 * 1024) {
      throw new GeminiUnavailableError(
        'Uploaded media exceeds the 10 MB limit. Please upload a shorter clip or smaller screenshot.',
        'MEDIA_TOO_LARGE',
        400
      );
    }
    parts.push({
      inlineData: {
        mimeType: cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
        data: cleanBase64,
      },
    });
  }

  const userContextLines = [
    params.text ? `Message / Call Script / Description:\n"""\n${params.text.trim().slice(0, 4000)}\n"""` : '',
    params.url ? `Suspicious Link / Website:\n${params.url.trim().slice(0, 600)}` : '',
    params.phoneOrUpi ? `Caller Number / UPI ID:\n${params.phoneOrUpi.trim().slice(0, 200)}` : '',
    `Deterministic Local Signals Already Spotted (baselineScore=${params.localSignals.baselineScore}/100):`,
    params.localSignals.signals.length > 0
      ? params.localSignals.signals.map((s) => `- [${s.stage.toUpperCase()}] ${s.title}: ${s.explanation}`).join('\n')
      : '- None triggered by keyword rules; inspect tone, context, screenshot/audio carefully.',
  ]
    .filter(Boolean)
    .join('\n\n');

  parts.push({
    text: `Analyze the following user-submitted call, message, link, screenshot, or audio recording for scam indicators in an Indian consumer protection context.\n\n${userContextLines}`,
  });

  const systemInstruction = `You are Fraud Shield, a calm, authoritative consumer protection specialist helping everyday people in India (including elderly parents, first-time smartphone users, students, and job seekers) spot and stop scams BEFORE any money or data is lost.

Focus on the two-stage scam cycle:
1. "approach": How the fraudster reaches the victim (fake Police/CBI/ED/Customs, TRAI SIM disconnection, Bank KYC expiry, FedEx/DHL contraband parcel, Telegram/WhatsApp job/investment offer, fake website/APK, or cloned relative voice from a new number).
2. "hook": How they create panic or false trust (Digital Arrest video interrogation, "stay on the line and tell nobody", 2-hour arrest/block countdown, AnyDesk/TeamViewer screen sharing, OTP/PIN ask, RBI verification transfer, prepaid merchant deposit).

Guidance:
- Use crystal-clear, jargon-free English. Avoid alarming technical jargon; speak gently and decisively so a scared parent knows exactly what to do in the next 60 seconds.
- If media is an audio recording or voice note, listen carefully for scripted urgency, robotic cadence, unnatural pauses, "don't call my old number", or authoritative coercion.
- If media is a screenshot (WhatsApp, SMS, fake police notice, fake KYC site), read every visible text element, sender ID, domain, and badge/seal claims.
- Do not fabricate clues that are not present. If the input looks like a genuine informational alert with an official domain and zero pressure/ask, classify it as "safe" / "Likely Legitimate" while reminding them to verify inside their official app.
- Always select scamCategory from: "Digital Arrest", "Fake Police / CBI", "KYC & Bank Scam", "TRAI / SIM Block", "Courier & Parcel", "Job & Investment", "Cloned Relative Voice", "Fake Website / APK", "Urgency & Pressure", "Likely Legitimate".`;

  const callModel = async (modelName: string) => {
    return ai.models.generateContent({
      model: modelName,
      contents: { parts },
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: modelName === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: {
              type: Type.STRING,
              description: 'One of: high, caution, safe',
            },
            riskScore: {
              type: Type.INTEGER,
              description: 'Integer risk score from 0 (completely safe) to 100 (certain scam)',
            },
            scamCategory: {
              type: Type.STRING,
              description: 'Best matching scam category from the allowed list',
            },
            stageDetected: {
              type: Type.STRING,
              description: 'One of: approach, hook, both, none',
            },
            headline: {
              type: Type.STRING,
              description: 'Short 6-12 word headline summarizing the verdict calmly and clearly',
            },
            plainEnglishVerdict: {
              type: Type.STRING,
              description: '2-3 plain English sentences explaining whether this is a scam and why',
            },
            approachSummary: {
              type: Type.STRING,
              description: '1 sentence explaining how the contact initiated (or "No suspicious approach detected.")',
            },
            hookSummary: {
              type: Type.STRING,
              description: '1 sentence explaining the pressure/trust hook used (or "No manipulation hook detected.")',
            },
            redFlags: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  stage: { type: Type.STRING, description: 'approach or hook' },
                },
                required: ['title', 'evidence', 'explanation', 'stage'],
              },
            },
            whatToDoNow: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 concrete, immediate numbered action steps for the user right now',
            },
            safeReplyScript: {
              type: Type.STRING,
              description: 'Exact short sentence the user can say or reply before blocking/hanging up',
            },
            familyAlertText: {
              type: Type.STRING,
              description: 'Short ready-to-send WhatsApp message to warn or ask a trusted family member for help',
            },
          },
          required: [
            'riskLevel',
            'riskScore',
            'scamCategory',
            'stageDetected',
            'headline',
            'plainEnglishVerdict',
            'approachSummary',
            'hookSummary',
            'redFlags',
            'whatToDoNow',
            'safeReplyScript',
            'familyAlertText',
          ],
        },
      },
    });
  };

  const extractFriendlyError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : 'Unable to reach AI verification service.';
    if (raw.startsWith('{')) {
      try {
        const parsedErr = JSON.parse(raw) as { error?: { message?: string } };
        if (parsedErr.error?.message) {
          return parsedErr.error.message;
        }
      } catch {
        // Fallback to raw string
      }
    }
    return raw;
  };

  const isTransientError = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : '';
    return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(msg);
  };

  let response;
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown = null;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    try {
      response = await callModel(modelsToTry[attempt]);
      lastError = null;
      break;
    } catch (err: unknown) {
      lastError = err;
      if (!isTransientError(err) || attempt === modelsToTry.length - 1) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  if (!response || lastError) {
    throw new GeminiUnavailableError(extractFriendlyError(lastError), 'GEMINI_API_ERROR', 502);
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new GeminiUnavailableError('Gemini returned an empty response.', 'EMPTY_AI_RESPONSE', 502);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new GeminiUnavailableError('Gemini returned malformed JSON output.', 'INVALID_AI_JSON', 502);
  }

  const rawRisk = String(parsed.riskLevel ?? 'caution').toLowerCase() as RiskLevel;
  const riskLevel: RiskLevel = VALID_RISKS.has(rawRisk) ? rawRisk : params.localSignals.baselineRisk;

  const rawCategory = String(parsed.scamCategory ?? '') as ScamCategory;
  const scamCategory: ScamCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : params.localSignals.detectedCategories[0] ?? 'Urgency & Pressure';

  const rawStage = String(parsed.stageDetected ?? 'none').toLowerCase() as ScamStage;
  const stageDetected: ScamStage = VALID_STAGES.has(rawStage) ? rawStage : params.localSignals.stageDetected;

  const parsedScore = Number(parsed.riskScore);
  const clampedAiScore = Number.isFinite(parsedScore) ? Math.max(0, Math.min(100, Math.round(parsedScore))) : params.localSignals.baselineScore;
  // Ensure deterministic high-confidence rules cannot be underestimated
  const riskScore = Math.max(clampedAiScore, params.localSignals.baselineScore);

  const rawRedFlags = Array.isArray(parsed.redFlags) ? parsed.redFlags : [];
  const redFlags = rawRedFlags
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .slice(0, 6)
    .map((f) => ({
      title: String(f.title ?? 'Suspicious Signal'),
      evidence: String(f.evidence ?? ''),
      explanation: String(f.explanation ?? ''),
      stage: String(f.stage ?? 'hook').toLowerCase() === 'approach' ? ('approach' as const) : ('hook' as const),
    }));

  const rawActions = Array.isArray(parsed.whatToDoNow) ? parsed.whatToDoNow : [];
  const whatToDoNow = rawActions.map((a) => String(a)).filter(Boolean).slice(0, 5);

  return {
    riskLevel,
    riskScore,
    scamCategory,
    stageDetected,
    headline: String(parsed.headline ?? 'Verification Complete'),
    plainEnglishVerdict: String(parsed.plainEnglishVerdict ?? ''),
    approachSummary: String(parsed.approachSummary ?? ''),
    hookSummary: String(parsed.hookSummary ?? ''),
    redFlags,
    whatToDoNow:
      whatToDoNow.length > 0
        ? whatToDoNow
        : [
            'Do not send money, share OTPs, or install any remote-access app.',
            'Verify directly with your family member or bank on an official number.',
          ],
    safeReplyScript: String(
      parsed.safeReplyScript ??
        'I am disconnecting now and will verify directly through official channels.'
    ),
    familyAlertText: String(
      parsed.familyAlertText ??
        'Hi, someone just contacted me claiming an emergency/official notice. I paused before acting—please call me back to verify.'
    ),
    localSignals: params.localSignals,
    analysisSource: 'ai_and_rules',
  };
}
