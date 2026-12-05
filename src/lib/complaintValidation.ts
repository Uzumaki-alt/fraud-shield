import type { CommunityReport, ScamCategory } from './types.ts';

export const COMPLAINT_CATEGORIES: Exclude<ScamCategory, 'Likely Legitimate'>[] = [
  'Digital Arrest',
  'Fake Police / CBI',
  'KYC & Bank Scam',
  'TRAI / SIM Block',
  'Courier & Parcel',
  'Job & Investment',
  'Cloned Relative Voice',
  'Fake Website / APK',
  'Urgency & Pressure',
];

export const COMPLAINT_CHANNELS: CommunityReport['channel'][] = [
  'Phone Call',
  'WhatsApp',
  'SMS',
  'Video Call',
  'Website / Ad',
  'Email',
];

export interface ComplaintFormDraft {
  reporterName: string;
  contactHandle: string;
  scamCategory: Exclude<ScamCategory, 'Likely Legitimate'>;
  channel: CommunityReport['channel'];
  incidentCity: string;
  scammerIdentifier: string;
  amountLostInr: number;
  description: string;
}

export function normalizePhoneNumber(rawInput: string, defaultCountryCode = '+91'): {
  valid: boolean;
  e164: string;
  error?: string;
} {
  const cleaned = rawInput.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) {
    return { valid: false, e164: '', error: 'Please enter your mobile number.' };
  }

  let candidate = cleaned;
  if (!candidate.startsWith('+')) {
    const digitsOnly = candidate.replace(/^0+/, '');
    if (!/^\d{10}$/.test(digitsOnly)) {
      return {
        valid: false,
        e164: '',
        error: 'Enter a valid 10-digit mobile number or include your country code (e.g. +919876543210).',
      };
    }
    candidate = `${defaultCountryCode}${digitsOnly}`;
  }

  if (!/^\+[1-9]\d{7,14}$/.test(candidate)) {
    return {
      valid: false,
      e164: '',
      error: 'Phone number format must be a valid international number like +919876543210.',
    };
  }

  return { valid: true, e164: candidate };
}

export function validateComplaintDraft(draft: ComplaintFormDraft): {
  valid: boolean;
  errors: string[];
  sanitized: ComplaintFormDraft;
} {
  const errors: string[] = [];

  const reporterName = draft.reporterName.trim().slice(0, 80);
  const contactHandle = draft.contactHandle.trim().slice(0, 120);
  const incidentCity = draft.incidentCity.trim().slice(0, 60);
  const scammerIdentifier = draft.scammerIdentifier.trim().slice(0, 160);
  const description = draft.description.trim().slice(0, 1500);
  const amountLostInr = Number.isFinite(draft.amountLostInr)
    ? Math.max(0, Math.min(1000000000, Math.round(draft.amountLostInr)))
    : -1;

  if (reporterName.length < 2) {
    errors.push('Full name must be at least 2 characters.');
  }
  if (contactHandle.length < 3) {
    errors.push('A valid verified email or phone number is required.');
  }
  if (!COMPLAINT_CATEGORIES.includes(draft.scamCategory)) {
    errors.push('Please select a valid scam category.');
  }
  if (!COMPLAINT_CHANNELS.includes(draft.channel)) {
    errors.push('Please select how the scammer contacted you.');
  }
  if (incidentCity.length < 2) {
    errors.push('Please enter your city or state (at least 2 characters).');
  }
  if (amountLostInr < 0) {
    errors.push('Amount lost cannot be negative (enter 0 if no money was lost).');
  }
  if (description.length < 15) {
    errors.push('Please describe what happened in at least 15 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      reporterName,
      contactHandle,
      scamCategory: draft.scamCategory,
      channel: draft.channel,
      incidentCity,
      scammerIdentifier,
      amountLostInr: Math.max(0, amountLostInr),
      description,
    },
  };
}

export function buildComplaintId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `cmp-${Date.now()}-${rand}`;
}
