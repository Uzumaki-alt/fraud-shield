import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeLocalSignals,
  analyzeUrlStructure,
  evaluateCallTriage,
  maskSensitiveDigits,
} from './scamRules.ts';

test('detects Digital Arrest script as high risk with both approach and hook stages', () => {
  const result = analyzeLocalSignals({
    text: 'This is Inspector Vikram from Mumbai Crime Branch CBI. A FedEx parcel has illegal drugs. You are under Digital Arrest. Stay on video call and do not tell anyone. Transfer to RBI verification account within 2 hours.',
    phoneOrUpi: '+855 9281 4410',
  });

  assert.equal(result.baselineRisk, 'high');
  assert.ok(result.baselineScore >= 70);
  assert.equal(result.stageDetected, 'both');
  assert.ok(result.detectedCategories.includes('Digital Arrest'));
  assert.ok(result.detectedCategories.includes('Fake Police / CBI'));
});

test('flags spoofed bank KYC URL and .apk links without false positives on official sbi.co.in', () => {
  const fakeUrl = analyzeUrlStructure('http://hdfc-kyc-update-alert.top/verify');
  assert.equal(fakeUrl.isOfficial, false);
  assert.ok(fakeUrl.weight >= 50);
  assert.ok(fakeUrl.findings.some((f) => f.includes('HDFC')));

  const apkUrl = analyzeUrlStructure('https://example.xyz/SupportQuick.apk');
  assert.ok(apkUrl.weight >= 60);
  assert.ok(apkUrl.findings.some((f) => f.includes('APK')));

  const safeUrl = analyzeUrlStructure('https://www.sbi.co.in');
  assert.equal(safeUrl.isOfficial, true);
  assert.equal(safeUrl.weight, 0);
  assert.equal(safeUrl.findings.length, 0);
});

test('marks legitimate informational bank SMS as safe', () => {
  const result = analyzeLocalSignals({
    text: 'INR 1,240.00 spent on your SBI Card ending 4812 at BigBasket. Visit https://www.sbi.co.in. Never share your OTP.',
    url: 'https://www.sbi.co.in',
  });

  assert.equal(result.baselineRisk, 'safe');
  assert.equal(result.baselineScore, 0);
  assert.equal(result.stageDetected, 'none');
});

test('evaluateCallTriage immediately flags police/CBI secrecy calls as high risk', () => {
  const triage = evaluateCallTriage({
    callerClaim: 'police_cbi',
    pressureTactics: ['stay_on_call_secret', 'arrest_warrant'],
    askedFor: ['video_call_aadhaar'],
  });

  assert.equal(triage.riskLevel, 'high');
  assert.ok(triage.headline.toLowerCase().includes('digital arrest'));
  assert.ok(triage.immediateSteps.length >= 3);
  assert.ok(triage.reportChannel.includes('1930'));
});

test('evaluateCallTriage gives caution guidance when no red flags yet', () => {
  const triage = evaluateCallTriage({
    callerClaim: 'unknown_other',
    pressureTactics: ['none'],
    askedFor: ['nothing_yet'],
  });

  assert.equal(triage.riskLevel, 'caution');
});

test('maskSensitiveDigits redacts middle digits of 10-digit numbers', () => {
  const masked = maskSensitiveDigits('Called from 9876543210 about KYC');
  assert.equal(masked, 'Called from 98XXXXXX10 about KYC');
});
