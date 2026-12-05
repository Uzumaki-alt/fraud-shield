import { useState } from 'react';
import { PhoneOff, ShieldAlert, Volume2, Copy, Check, AlertTriangle } from 'lucide-react';
import type {
  AskedForItem,
  CallTriageResult,
  CallerClaim,
  PressureTactic,
} from '../lib/types.ts';

const CALLER_OPTIONS: { id: CallerClaim; label: string; sub: string }[] = [
  { id: 'police_cbi', label: 'Police, CBI, ED, or Court', sub: 'Claims Aadhaar/bank is in a crime or arrest warrant' },
  { id: 'trai_telecom', label: 'TRAI or Telecom Dept', sub: 'Says your SIM/mobile number will be blocked' },
  { id: 'courier_customs', label: 'FedEx, DHL, or Customs', sub: 'Claims an illegal parcel was sent in your name' },
  { id: 'bank_rbi', label: 'Bank Staff or RBI', sub: 'Says KYC expired or account will freeze tonight' },
  { id: 'relative_friend', label: 'Relative or Friend', sub: 'Unknown number sounding like family in an emergency' },
  { id: 'employer_recruiter', label: 'Employer or Job Recruiter', sub: 'Telegram task, job fee, or guaranteed investment' },
];

const TACTIC_OPTIONS: { id: PressureTactic; label: string }[] = [
  { id: 'stay_on_call_secret', label: 'Telling me to stay on video/call and not tell family' },
  { id: 'arrest_warrant', label: 'Threatening arrest, FIR, or police visit' },
  { id: 'deadline_2_hours', label: 'Giving a strict 1–2 hour deadline to act' },
  { id: 'medical_accident', label: 'Claiming an urgent accident or hospital emergency' },
  { id: 'guaranteed_profit', label: 'Promising quick daily cash or guaranteed returns' },
];

const ASK_OPTIONS: { id: AskedForItem; label: string }[] = [
  { id: 'transfer_money_upi', label: 'Transfer money, UPI, or "RBI verification deposit"' },
  { id: 'share_otp_pin', label: 'Share an OTP, UPI PIN, or card CVV' },
  { id: 'install_screen_share', label: 'Install AnyDesk, TeamViewer, or an APK file' },
  { id: 'video_call_aadhaar', label: 'Stay on WhatsApp/Skype video or show Aadhaar' },
  { id: 'click_kyc_link', label: 'Click a link to update KYC or pay a fine' },
];

export function LiveCallHelp() {
  const [callerClaim, setCallerClaim] = useState<CallerClaim>('police_cbi');
  const [pressureTactics, setPressureTactics] = useState<PressureTactic[]>(['stay_on_call_secret']);
  const [askedFor, setAskedFor] = useState<AskedForItem[]>([]);
  const [triageResult, setTriageResult] = useState<CallTriageResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const toggleTactic = (id: PressureTactic) => {
    setPressureTactics((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAsk = (id: AskedForItem) => {
    setAskedFor((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleEvaluate = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callerClaim,
          pressureTactics: pressureTactics.length > 0 ? pressureTactics : ['none'],
          askedFor: askedFor.length > 0 ? askedFor : ['nothing_yet'],
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setTriageResult(data as CallTriageResult);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyScript = async () => {
    if (!triageResult) return;
    try {
      await navigator.clipboard.writeText(triageResult.sayThisOutLoud);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleReadOutLoud = () => {
    if (!triageResult || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      `${triageResult.headline}. ${triageResult.truthCheck}`
    );
    u.lang = 'en-IN';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="border-b border-slate-100 pb-5">
          <h2 className="text-2xl font-bold text-[#0B1324] text-balance">
            Live Call Help: Take a breath and tap what is happening
          </h2>
          <p className="mt-1.5 text-base text-slate-600">
            Scammers try to keep you scared and rushed so you cannot think. Answer three quick questions to see what to do right now.
          </p>
        </div>

        <div className="mt-6 space-y-7">
          {/* Step 1 */}
          <div>
            <h3 className="text-base font-bold text-[#0B1324]">
              1. Who does the caller claim to be?
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CALLER_OPTIONS.map((option) => {
                const selected = callerClaim === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setCallerClaim(option.id)}
                    aria-pressed={selected}
                    className={`min-h-[64px] rounded-lg border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-[#0B1324] bg-[#0B1324] text-white'
                        : 'border-slate-200 bg-white text-[#0B1324] hover:border-slate-400'
                    }`}
                  >
                    <p className="text-sm font-semibold">{option.label}</p>
                    <p className={`mt-1 text-xs ${selected ? 'text-slate-200' : 'text-slate-600'}`}>
                      {option.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2 */}
          <div>
            <h3 className="text-base font-bold text-[#0B1324]">
              2. Are they using any of these pressure tactics?
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {TACTIC_OPTIONS.map((option) => {
                const checked = pressureTactics.includes(option.id);
                return (
                  <label
                    key={option.id}
                    className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-4 py-2.5 text-sm transition-colors ${
                      checked
                        ? 'border-[#D97706] bg-amber-50/70 font-medium text-[#0B1324]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTactic(option.id)}
                      className="h-4 w-4 rounded border-slate-300 accent-[#0B1324]"
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Step 3 */}
          <div>
            <h3 className="text-base font-bold text-[#0B1324]">
              3. What are they asking you to do right now?
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ASK_OPTIONS.map((option) => {
                const checked = askedFor.includes(option.id);
                return (
                  <label
                    key={option.id}
                    className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-4 py-2.5 text-sm transition-colors ${
                      checked
                        ? 'border-[#DC2626] bg-red-50/70 font-medium text-[#0B1324]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAsk(option.id)}
                      className="h-4 w-4 rounded border-slate-300 accent-[#DC2626]"
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={isLoading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B1324] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#1E293B] sm:w-auto"
            >
              <ShieldAlert className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
              <span>{isLoading ? 'Checking situation...' : 'Get Immediate Answer'}</span>
            </button>
          </div>
        </div>
      </section>

      {triageResult && (
        <section
          aria-live="polite"
          data-testid="triage-result-panel"
          className={`rounded-xl border p-6 sm:p-8 ${
            triageResult.riskLevel === 'high'
              ? 'border-red-300 bg-red-50 text-red-950'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              {triageResult.riskLevel === 'high' ? (
                <PhoneOff className="mt-1 h-7 w-7 shrink-0 text-[#DC2626]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-1 h-7 w-7 shrink-0 text-[#B45309]" aria-hidden="true" />
              )}
              <div>
                <p className="text-xs font-bold uppercase tracking-wide">
                  {triageResult.riskLevel === 'high'
                    ? 'HIGH RISK — DISCONNECT NOW'
                    : 'CAUTION — VERIFY INDEPENDENTLY'}
                </p>
                <h3 className="mt-1 text-2xl font-bold text-balance">{triageResult.headline}</h3>
                <p className="mt-2.5 text-base leading-relaxed">{triageResult.truthCheck}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReadOutLoud}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-current/20 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Read Aloud</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-black/10 bg-white p-5 text-[#0B1324]">
              <h4 className="text-sm font-bold">What to do right now</h4>
              <ol className="mt-3 space-y-2.5">
                {triageResult.immediateSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-xs font-bold tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-black/10 bg-white p-5 text-[#0B1324]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold">Say this out loud before hanging up</h4>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2.5 text-base font-medium leading-relaxed text-[#0B1324]">
                  {triageResult.sayThisOutLoud}
                </p>
              </div>

              <div className="rounded-lg border border-black/10 bg-white p-4 text-sm text-slate-700">
                <p>
                  <strong className="text-[#0B1324]">Official Emergency Contacts:</strong> {triageResult.reportChannel}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href="tel:112"
                    className="inline-flex min-h-[38px] items-center rounded-md bg-[#0B1324] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                  >
                    Call Police: 112
                  </a>
                  <a
                    href="tel:100"
                    className="inline-flex min-h-[38px] items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1324] hover:bg-slate-50"
                  >
                    Control Room: 100
                  </a>
                  <a
                    href="tel:1930"
                    className="inline-flex min-h-[38px] items-center rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    Cyber Fraud: 1930
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
