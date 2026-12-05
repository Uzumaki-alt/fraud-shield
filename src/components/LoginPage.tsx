import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from 'firebase/auth';
import { Lock, Phone, ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import { normalizePhoneNumber } from '../lib/complaintValidation.ts';

type LoginMethod = 'google' | 'phone';

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'US / Canada (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
];

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const message = err instanceof Error ? err.message : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups for this site and try again.';
    case 'auth/operation-not-allowed':
      return 'Phone number sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Phone). Enable Phone there, or sign in with Google right now.';
    case 'auth/invalid-phone-number':
      return 'That phone number format looks invalid. Enter your 10-digit mobile number or full +country code.';
    case 'auth/missing-phone-number':
      return 'Please enter your phone number first.';
    case 'auth/invalid-verification-code':
      return 'The 6-digit OTP code did not match. Please check your SMS and try again.';
    case 'auth/code-expired':
      return 'That OTP expired. Request a new OTP code to continue.';
    case 'auth/too-many-requests':
      return 'Too many OTP attempts right now. Please wait a few minutes or sign in with Google.';
    case 'auth/captcha-check-failed':
      return 'Security verification check failed. Please refresh and try again.';
    case 'auth/unauthorized-domain':
      return 'This preview domain is not yet authorized in Firebase Console → Authentication → Settings → Authorized domains.';
    default:
      return message || 'Sign-in could not be completed. Please try again.';
  }
}

export function LoginPage() {
  const [method, setMethod] = useState<LoginMethod>('google');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [sentToPhone, setSentToPhone] = useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  const clearRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsGoogleLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const normalized = normalizePhoneNumber(phoneInput, countryCode);
    if (!normalized.valid) {
      setErrorMsg(normalized.error ?? 'Please enter a valid mobile number.');
      return;
    }

    setIsPhoneLoading(true);
    try {
      clearRecaptcha();
      if (!recaptchaContainerRef.current) {
        throw new Error('Verification container is not ready. Please try again.');
      }

      const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;

      const result = await signInWithPhoneNumber(auth, normalized.e164, verifier);
      setConfirmationResult(result);
      setSentToPhone(normalized.e164);
      setInfoMsg(`We sent a 6-digit SMS verification code to ${normalized.e164}.`);
    } catch (err) {
      clearRecaptcha();
      setErrorMsg(formatAuthError(err));
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCode = otpInput.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMsg('Please enter the 6-digit OTP sent to your phone.');
      return;
    }
    if (!confirmationResult) {
      setErrorMsg('Session expired. Please request a new OTP.');
      return;
    }

    setIsPhoneLoading(true);
    try {
      await confirmationResult.confirm(cleanCode);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleResetPhoneStep = () => {
    setConfirmationResult(null);
    setSentToPhone(null);
    setOtpInput('');
    setErrorMsg(null);
    setInfoMsg(null);
    clearRecaptcha();
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        {/* Left Context Panel */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#0B1324] p-6 text-white sm:p-8 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#F59E0B]">
              Complaint Portal Sign-In
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white text-balance sm:text-3xl">
              Sign in to lodge and track your scam complaint.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Logging in protects your personal contact details, creates a private complaint record with a reference ID, and lets you update or review your case anytime.
            </p>
          </div>

          <ul className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span>Your complaints are private and accessible only from your signed-in account.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span>Sign in securely with Google or a verified mobile number OTP.</span>
            </li>
          </ul>
        </section>

        {/* Right Sign-In Card */}
        <section
          aria-labelledby="login-card-title"
          className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7"
        >
          <h2 id="login-card-title" className="text-xl font-bold text-[#0B1324]">
            Choose how you want to sign in
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Select Google account sign-in or verify with your mobile phone number.
          </p>

          {/* Method Switcher */}
          <div role="tablist" aria-label="Sign-in method" className="mt-5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={method === 'google'}
              onClick={() => {
                setMethod('google');
                setErrorMsg(null);
              }}
              className={`min-h-[44px] rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:px-3 sm:text-sm ${
                method === 'google'
                  ? 'bg-white text-[#0B1324] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1324]'
              }`}
            >
              Google Account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={method === 'phone'}
              onClick={() => {
                setMethod('phone');
                setErrorMsg(null);
              }}
              className={`min-h-[44px] rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:px-3 sm:text-sm ${
                method === 'phone'
                  ? 'bg-white text-[#0B1324] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1324]'
              }`}
            >
              Phone OTP
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
              {infoMsg}
            </div>
          )}

          {method === 'google' ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                Sign in with one tap using your Google account. We only use your name and email to attach your verified contact handle to your complaint.
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isGoogleLoading}
                className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B1324] transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>
            </div>
          ) : !confirmationResult ? (
            <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="login-country-code" className="block text-xs font-semibold text-[#0B1324]">
                    Country Code
                  </label>
                  <select
                    id="login-country-code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="login-phone-number" className="block text-xs font-semibold text-[#0B1324]">
                    Mobile Phone Number
                  </label>
                  <input
                    id="login-phone-number"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="98765 43210"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-base text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-[#D97706]/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isPhoneLoading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B1324] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
              >
                {isPhoneLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Sending verification OTP...</span>
                  </>
                ) : (
                  <>
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>Send Verification OTP</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-otp-code" className="block text-sm font-semibold text-[#0B1324]">
                  Enter 6-digit OTP sent to <span className="font-mono">{sentToPhone}</span>
                </label>
                <input
                  id="login-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="mt-1.5 min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-4 py-2 font-mono text-lg tracking-widest text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-[#D97706]/20"
                />
              </div>

              <button
                type="submit"
                disabled={isPhoneLoading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B1324] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
              >
                {isPhoneLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Verifying OTP...</span>
                  </>
                ) : (
                  <span>Verify &amp; Sign In</span>
                )}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleResetPhoneStep}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1324]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Change phone number</span>
                </button>
              </div>
            </form>
          )}

          {/* Dedicated reCAPTCHA mount node for Firebase Phone Auth */}
          <div id="recaptcha-container" ref={recaptchaContainerRef} />
        </section>
      </div>
    </div>
  );
}
