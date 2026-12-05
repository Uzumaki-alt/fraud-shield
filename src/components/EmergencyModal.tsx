import { useEffect, useState } from 'react';
import { X, PhoneCall, Copy, Check, ExternalLink, Shield } from 'lucide-react';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FAMILY_SOS_TEMPLATE =
  'URGENT: Someone contacted me asking for money / OTP / video verification. I am hanging up and pausing all transfers. Please call me right now to double-check before I do anything.';

export function EmergencyModal({ isOpen, onClose }: EmergencyModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopySos = async () => {
    try {
      await navigator.clipboard.writeText(FAMILY_SOS_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#DC2626]">
              India Police &amp; Cyber Fraud Helplines
            </p>
            <h2 id="emergency-modal-title" className="mt-1 text-xl font-bold text-[#0B1324]">
              Emergency Contacts &amp; Immediate Action
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close emergency modal"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-700">
          {/* Police Emergency Box */}
          <div className="rounded-lg border border-slate-200 bg-[#0B1324] p-4 text-white">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <div className="flex-1">
                <p className="font-bold">Police Emergency (All-India 112 / 100)</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Call real police immediately if someone threatens an arrest, impersonates CBI/police, or tries to intimidate you in person or on video.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href="tel:112"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#0B1324] hover:bg-[#D97706]"
                  >
                    <PhoneCall className="h-4 w-4" aria-hidden="true" />
                    <span>Dial 112 (Police)</span>
                  </a>
                  <a
                    href="tel:100"
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white hover:bg-white/20"
                  >
                    <PhoneCall className="h-4 w-4" aria-hidden="true" />
                    <span>Dial 100</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Cyber Fraud Helpline 1930 Box */}
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-950">
            <p className="font-bold">National Cyber Fraud Helpline (1930)</p>
            <p className="mt-1 leading-relaxed">
              Already sent money or shared an OTP? Dial <strong>1930</strong> immediately so the cyber cell can freeze the receiver’s bank account before the money is withdrawn.
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <a
                href="tel:1930"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C]"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Dial 1930 Now</span>
              </a>
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-sm font-semibold text-red-950 hover:bg-red-100/50"
              >
                <span>Report at cybercrime.gov.in</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Additional Support Helplines */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href="tel:14567"
              className="flex min-h-[48px] items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-left transition-colors hover:bg-slate-100"
            >
              <div>
                <p className="text-xs font-bold text-[#0B1324]">Senior Citizen Helpline</p>
                <p className="text-xs text-slate-600">Elder Line Support</p>
              </div>
              <span className="font-mono text-sm font-bold text-[#0B1324] tabular-nums whitespace-nowrap shrink-0">14567</span>
            </a>
            <a
              href="tel:1091"
              className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-left transition-colors hover:bg-slate-100"
            >
              <div>
                <p className="text-xs font-bold text-[#0B1324]">Women Police Helpline</p>
                <p className="text-xs text-slate-600">24x7 Assistance</p>
              </div>
              <span className="font-mono text-sm font-bold text-[#0B1324] tabular-nums whitespace-nowrap shrink-0">1091 / 181</span>
            </a>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0B1324]">Immediate 4-step safety checklist</h3>
            <ol className="mt-2.5 space-y-2">
              <li>1. Turn off mobile data / Wi-Fi briefly if you installed an unknown APK or AnyDesk.</li>
              <li>2. Call your bank’s official helpline to temporarily block UPI, debit cards, and NetBanking.</li>
              <li>3. Take screenshots of the UPI transaction ID, caller number, and WhatsApp chat.</li>
              <li>4. Report the suspicious phone number or WhatsApp message on Chakshu (sancharsaathi.gov.in).</li>
            </ol>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B1324]">Send Family SOS Message</h3>
              <button
                type="button"
                onClick={handleCopySos}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0B1324] hover:bg-slate-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Message</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">{FAMILY_SOS_TEMPLATE}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
