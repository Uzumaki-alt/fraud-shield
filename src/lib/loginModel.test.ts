import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLoginEventDraft,
  buildLoginEventId,
  buildUserAccountDraft,
  detectAuthMethod,
  formatUsersCsv,
  isBootstrappedAdmin,
  PRIMARY_ADMIN_EMAIL,
  validateAdminEntryDraft,
} from './loginModel.ts';

test('isBootstrappedAdmin allows verified primary admin email case-insensitively', () => {
  assert.equal(isBootstrappedAdmin(PRIMARY_ADMIN_EMAIL, true), true);
  assert.equal(isBootstrappedAdmin('VINITH.NVINI1985@GMAIL.COM', true), true);
  assert.equal(isBootstrappedAdmin(PRIMARY_ADMIN_EMAIL, false), false);
  assert.equal(isBootstrappedAdmin('other@example.com', true), false);
});

test('detectAuthMethod and buildUserAccountDraft support Google and Phone OTP', () => {
  assert.equal(detectAuthMethod(null, '+919876543210', ['phone']), 'phone');
  assert.equal(detectAuthMethod('user@gmail.com', null, ['google.com']), 'google');

  const phoneDraft = buildUserAccountDraft({
    uid: 'uid_phone_1',
    phoneNumber: '+919876543210',
    providerIds: ['phone'],
  });
  assert.equal(phoneDraft.authMethod, 'phone');
  assert.equal(phoneDraft.displayName, 'Verified Mobile User');
  assert.equal(phoneDraft.phoneNumber, '+919876543210');
  assert.equal('email' in phoneDraft, false);

  const googleDraft = buildUserAccountDraft({
    uid: 'uid_google_1',
    displayName: '  Asha Rao  ',
    email: 'asha@example.com',
    providerIds: ['google.com'],
  });
  assert.equal(googleDraft.authMethod, 'google');
  assert.equal(googleDraft.displayName, 'Asha Rao');
  assert.equal(googleDraft.email, 'asha@example.com');
});

test('buildLoginEventDraft produces bounded audit fields and valid doc IDs', () => {
  const id = buildLoginEventId();
  assert.match(id, /^[a-zA-Z0-9_-]{1,128}$/);

  const evt = buildLoginEventDraft({
    uid: 'uid_test_1',
    email: 'citizen@example.com',
    userAgent: 'A'.repeat(300),
  });
  assert.equal(evt.contactHandle, 'citizen@example.com');
  assert.equal(evt.userAgent?.length, 240);
});

test('validateAdminEntryDraft enforces valid UID, email, and label', () => {
  const bad = validateAdminEntryDraft({
    uid: 'bad/uid with spaces',
    email: 'invalid',
    label: 'A',
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 3);

  const good = validateAdminEntryDraft({
    uid: 'xYz123_abc-9',
    email: 'Responder@Example.com',
    label: 'Cyber Desk Officer',
  });
  assert.equal(good.valid, true);
  assert.equal(good.sanitized.email, 'responder@example.com');
});

test('formatUsersCsv safely escapes quotes and formula prefixes', () => {
  const csv = formatUsersCsv([
    {
      uid: 'u1',
      displayName: '=CMD()',
      authMethod: 'google',
      email: 'test@example.com',
      loginCount: 3,
    },
  ]);
  assert.match(csv, /"'=CMD\(\)"/);
  assert.match(csv, /"test@example\.com"/);
});
