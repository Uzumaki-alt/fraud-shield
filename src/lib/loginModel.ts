export const PRIMARY_ADMIN_EMAIL = 'vinith.nvini1985@gmail.com';

export type LoginAuthMethod = 'google' | 'phone';

export interface UserAccountDraft {
  uid: string;
  displayName: string;
  authMethod: LoginAuthMethod;
  email?: string;
  phoneNumber?: string;
}

export interface LoginEventDraft {
  uid: string;
  displayName: string;
  authMethod: LoginAuthMethod;
  contactHandle: string;
  userAgent?: string;
}

export interface AdminEntryInput {
  uid: string;
  email: string;
  label: string;
}

export interface ExportableUserAccount {
  uid: string;
  displayName: string;
  authMethod: LoginAuthMethod;
  email?: string;
  phoneNumber?: string;
  loginCount: number;
  firstLoginIso?: string;
  lastLoginIso?: string;
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidFirestoreId(id: string): boolean {
  return VALID_DOC_ID_RE.test(id.trim());
}

export function isBootstrappedAdmin(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  return Boolean(
    emailVerified &&
      email &&
      email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
  );
}

export function detectAuthMethod(
  email?: string | null,
  phoneNumber?: string | null,
  providerIds: (string | null | undefined)[] = []
): LoginAuthMethod {
  if (providerIds.includes('phone')) return 'phone';
  if (phoneNumber && !email) return 'phone';
  return 'google';
}

export function buildLoginEventId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `evt_${Date.now()}_${rand}`;
}

export function buildUserAccountDraft(input: {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  providerIds?: (string | null | undefined)[];
}): UserAccountDraft {
  const authMethod = detectAuthMethod(
    input.email,
    input.phoneNumber,
    input.providerIds ?? []
  );
  const rawName = (input.displayName ?? '').trim();
  const fallbackName =
    authMethod === 'phone' ? 'Verified Mobile User' : 'Google Account User';
  const displayName = (rawName || fallbackName).slice(0, 80);

  const cleanEmail = (input.email ?? '').trim().slice(0, 120);
  const cleanPhone = (input.phoneNumber ?? '').trim().slice(0, 32);

  return {
    uid: input.uid.trim().slice(0, 128),
    displayName,
    authMethod,
    ...(cleanEmail ? { email: cleanEmail } : {}),
    ...(cleanPhone ? { phoneNumber: cleanPhone } : {}),
  };
}

export function buildLoginEventDraft(input: {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  providerIds?: (string | null | undefined)[];
  userAgent?: string | null;
}): LoginEventDraft {
  const account = buildUserAccountDraft(input);
  const rawHandle = (account.email || account.phoneNumber || account.uid).trim();
  const contactHandle = rawHandle.slice(0, 120);
  const cleanAgent = (input.userAgent ?? '').trim().slice(0, 240);

  return {
    uid: account.uid,
    displayName: account.displayName,
    authMethod: account.authMethod,
    contactHandle: contactHandle.length >= 3 ? contactHandle : `${account.uid}_user`,
    ...(cleanAgent ? { userAgent: cleanAgent } : {}),
  };
}

export function validateAdminEntryDraft(input: AdminEntryInput): {
  valid: boolean;
  errors: string[];
  sanitized: { uid: string; email: string; label: string };
} {
  const uid = input.uid.trim();
  const email = input.email.trim().toLowerCase().slice(0, 120);
  const label = input.label.trim().slice(0, 80);
  const errors: string[] = [];

  if (!isValidFirestoreId(uid)) {
    errors.push(
      'Firebase User UID is required and may only contain letters, numbers, hyphens, or underscores.'
    );
  }
  if (email.length < 5 || !email.includes('@') || !email.includes('.')) {
    errors.push('Enter a valid admin email address (at least 5 characters).');
  }
  if (label.length < 2) {
    errors.push('Enter an admin role or display label (at least 2 characters).');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { uid, email, label },
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const raw = value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatUsersCsv(accounts: ExportableUserAccount[]): string {
  const headers = [
    'UID',
    'Display Name',
    'Auth Method',
    'Email',
    'Phone Number',
    'Login Count',
    'First Login',
    'Last Login',
  ];
  const rows = accounts.map((acc) =>
    [
      escapeCsvCell(acc.uid),
      escapeCsvCell(acc.displayName),
      escapeCsvCell(acc.authMethod),
      escapeCsvCell(acc.email ?? ''),
      escapeCsvCell(acc.phoneNumber ?? ''),
      escapeCsvCell(acc.loginCount),
      escapeCsvCell(acc.firstLoginIso ?? ''),
      escapeCsvCell(acc.lastLoginIso ?? ''),
    ].join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
