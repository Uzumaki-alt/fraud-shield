import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildComplaintId,
  normalizePhoneNumber,
  validateComplaintDraft,
} from './complaintValidation.ts';

test('normalizes 10-digit Indian phone numbers to +91 E.164', () => {
  const res = normalizePhoneNumber('98765 43210');
  assert.equal(res.valid, true);
  assert.equal(res.e164, '+919876543210');

  const withZero = normalizePhoneNumber('09876543210');
  assert.equal(withZero.valid, true);
  assert.equal(withZero.e164, '+919876543210');
});

test('accepts explicit international E.164 numbers and rejects short numbers', () => {
  const intl = normalizePhoneNumber('+1 415 555 2671');
  assert.equal(intl.valid, true);
  assert.equal(intl.e164, '+14155552671');

  const bad = normalizePhoneNumber('12345');
  assert.equal(bad.valid, false);
  assert.ok(bad.error);
});

test('validates complaint drafts strictly against blueprint boundaries', () => {
  const ok = validateComplaintDraft({
    reporterName: 'Asha Rao',
    contactHandle: '+919876543210',
    scamCategory: 'Digital Arrest',
    channel: 'Video Call',
    incidentCity: 'Bengaluru',
    scammerIdentifier: '+855 9281 4410',
    amountLostInr: 0,
    description: 'Received a fake CBI Skype call claiming my Aadhaar was linked to a parcel.',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.errors.length, 0);

  const invalid = validateComplaintDraft({
    reporterName: 'A',
    contactHandle: 'x',
    scamCategory: 'Digital Arrest',
    channel: 'Phone Call',
    incidentCity: '',
    scammerIdentifier: '',
    amountLostInr: -100,
    description: 'too short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 4);
});

test('buildComplaintId matches Firestore ID regex ^[a-zA-Z0-9_-]+$', () => {
  const id = buildComplaintId();
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.ok(id.length <= 128);
});
