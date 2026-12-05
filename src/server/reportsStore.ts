import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { CommunityReport, ScamCategory, ScamStage } from '../lib/types.ts';
import { maskSensitiveDigits } from '../lib/scamRules.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const REPORTS_FILE = path.resolve(DATA_DIR, 'reports.json');

const SEED_REPORTS: CommunityReport[] = [
  {
    id: 'rep-seed-1',
    category: 'Digital Arrest',
    stage: 'both',
    channel: 'Video Call',
    city: 'Bengaluru',
    summary:
      'Caller claimed to be from Mumbai Crime Branch after an automated FedEx parcel alert, switched to WhatsApp video in police uniform, and demanded the victim stay on camera without informing family.',
    hookUsed: 'Threatened arrest warrant within 2 hours unless ₹1,80,000 was moved to an "RBI safe custody account".',
    seenCount: 48,
    createdAt: '2026-12-04T09:15:00.000Z',
    verifiedPattern: true,
  },
  {
    id: 'rep-seed-2',
    category: 'TRAI / SIM Block',
    stage: 'approach',
    channel: 'Phone Call',
    city: 'Mumbai',
    summary:
      'IVR recording warned that mobile SIM would be permanently blocked within 2 hours due to illegal advertisements linked to Aadhaar and asked to press 9.',
    hookUsed: 'Transferred to fake "Delhi Cyber Cell" officer asking for Aadhaar photo on WhatsApp.',
    seenCount: 63,
    createdAt: '2026-12-04T08:30:00.000Z',
    verifiedPattern: true,
  },
  {
    id: 'rep-seed-3',
    category: 'KYC & Bank Scam',
    stage: 'both',
    channel: 'SMS',
    city: 'Pune',
    summary:
      'SMS claimed HDFC NetBanking and PAN KYC expired tonight and linked to a lookalike .top website asking for debit card PIN and OTP.',
    hookUsed: 'Artificial deadline ("account frozen in 2 hours") paired with lookalike domain hdfc-kyc-update-alert.top.',
    seenCount: 37,
    createdAt: '2026-12-03T18:45:00.000Z',
    verifiedPattern: true,
  },
  {
    id: 'rep-seed-4',
    category: 'Cloned Relative Voice',
    stage: 'hook',
    channel: 'Phone Call',
    city: 'Hyderabad',
    summary:
      'Unknown number played a 10-second voice clone sounding like a nephew saying his phone broke after an accident and asking for ₹22,000 to a clinic staff UPI.',
    hookUsed: 'Created medical panic and begged not to call his old number or inform his parents.',
    seenCount: 29,
    createdAt: '2026-12-03T15:20:00.000Z',
    verifiedPattern: true,
  },
  {
    id: 'rep-seed-5',
    category: 'Job & Investment',
    stage: 'both',
    channel: 'WhatsApp',
    city: 'Delhi NCR',
    summary:
      'Part-time job offer paying ₹150 per Google Maps hotel review, then moved to Telegram VIP group demanding a ₹10,000 prepaid deposit to unlock higher payouts.',
    hookUsed: 'Built trust with two tiny payouts first, then locked "withdrawals" behind escalating deposits.',
    seenCount: 41,
    createdAt: '2026-12-02T14:10:00.000Z',
    verifiedPattern: true,
  },
  {
    id: 'rep-seed-6',
    category: 'Fake Website / APK',
    stage: 'hook',
    channel: 'WhatsApp',
    city: 'Chennai',
    summary:
      'Message warned electricity connection would be cut at 9:30 PM unless consumer installed a "BESCOM_Update.apk" file sent over WhatsApp.',
    hookUsed: 'APK file requests SMS permission to intercept bank OTPs silently.',
    seenCount: 24,
    createdAt: '2026-12-02T11:05:00.000Z',
    verifiedPattern: true,
  },
];

let writeLock: Promise<void> = Promise.resolve();

async function ensureStoreFile(): Promise<CommunityReport[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(REPORTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as CommunityReport[];
    }
  } catch {
    // Initialize with seed data
  }
  await fs.writeFile(REPORTS_FILE, JSON.stringify(SEED_REPORTS, null, 2), 'utf-8');
  return [...SEED_REPORTS];
}

function enqueueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeLock.then(fn, fn);
  writeLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function listReports(filters?: {
  category?: string;
  stage?: string;
  q?: string;
}): Promise<CommunityReport[]> {
  const all = await ensureStoreFile();
  const qLower = (filters?.q ?? '').trim().toLowerCase();

  return all.filter((item) => {
    if (filters?.category && filters.category !== 'All' && item.category !== filters.category) {
      return false;
    }
    if (filters?.stage && filters.stage !== 'all' && item.stage !== filters.stage) {
      return false;
    }
    if (qLower) {
      const hay = `${item.category} ${item.city} ${item.channel} ${item.summary} ${item.hookUsed}`.toLowerCase();
      if (!hay.includes(qLower)) {
        return false;
      }
    }
    return true;
  });
}

export async function createReport(input: {
  category: ScamCategory;
  stage: ScamStage;
  channel: CommunityReport['channel'];
  city: string;
  summary: string;
  hookUsed: string;
}): Promise<CommunityReport> {
  return enqueueWrite(async () => {
    const current = await ensureStoreFile();
    const newReport: CommunityReport = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      category: input.category,
      stage: input.stage,
      channel: input.channel,
      city: input.city.trim().slice(0, 60) || 'India',
      summary: maskSensitiveDigits(input.summary.trim()).slice(0, 500),
      hookUsed: maskSensitiveDigits(input.hookUsed.trim()).slice(0, 260),
      seenCount: 1,
      createdAt: new Date().toISOString(),
      verifiedPattern: false,
    };
    const updated = [newReport, ...current].slice(0, 200);
    await fs.writeFile(REPORTS_FILE, JSON.stringify(updated, null, 2), 'utf-8');
    return newReport;
  });
}

export async function upvoteReport(id: string): Promise<CommunityReport | null> {
  return enqueueWrite(async () => {
    const current = await ensureStoreFile();
    const idx = current.findIndex((r) => r.id === id);
    if (idx === -1) {
      return null;
    }
    const updatedItem: CommunityReport = {
      ...current[idx],
      seenCount: current[idx].seenCount + 1,
    };
    current[idx] = updatedItem;
    await fs.writeFile(REPORTS_FILE, JSON.stringify(current, null, 2), 'utf-8');
    return updatedItem;
  });
}
