import { useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Upload,
  Volume2,
  Square,
  Copy,
  Check,
  Send,
  Trash2,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { QUICK_SAMPLES } from '../lib/scenarios.ts';
import type { AnalysisResult, LocalSignalSummary, ScamCategory, ScamStage } from '../lib/types.ts';

type InputMode = 'message' | 'media' | 'link';

interface ScamAnalyzerProps {
  onReportToRadar: (draft: {
    category: ScamCategory;
    stage: ScamStage;
    summary: string;
    hookUsed: string;
  }) => void;
  onOpenCallHelp: () => void;
  onOpenComplaint?: () => void;
}

export function ScamAnalyzer({ onReportToRadar, onOpenCallHelp, onOpenComplaint }: ScamAnalyzerProps) {
  const [mode, setMode] = useState<InputMode>('message');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [phoneOrUpi, setPhoneOrUpi] = useState('');
  const [mediaFile, setMediaFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
    previewUrl?: string;
    kind: 'image' | 'audio';
  } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackLocal, setFallbackLocal] = useState<LocalSignalSummary | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadSample = (sampleId: string) => {
    const sample = QUICK_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    setMode(sample.mode === 'url' ? 'link' : 'message');
    setText(sample.text ?? '');
    setUrl(sample.url ?? '');
    setPhoneOrUpi(sample.phoneOrUpi ?? '');
    setMediaFile(null);
    setErrorMessage(null);
    setFallbackLocal(null);
    setResult(null);
  };

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('File is larger than 10 MB. Please choose a smaller screenshot or shorter audio clip.');
      return;
    }

    const isImage = file.type.startsWith('image/');
    const isAudio = file.type.startsWith('audio/');
    if (!isImage && !isAudio) {
      setErrorMessage('Please upload a screenshot (PNG, JPG, WebP) or an audio recording (MP3, WAV, M4A, OGG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setMediaFile({
        name: file.name,
        mimeType: file.type,
        base64,
        previewUrl: isImage ? dataUrl : undefined,
        kind: isImage ? 'image' : 'audio',
      });
      setErrorMessage(null);
    };
    reader.readAsDataURL(file);
  };

  const handleClear = () => {
    setText('');
    setUrl('');
    setPhoneOrUpi('');
    setMediaFile(null);
    setResult(null);
    setErrorMessage(null);
    setFallbackLocal(null);
    stopSpeaking();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const handleSpeakVerdict = () => {
    if (!result || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    window.speechSynthesis.cancel();
    const spokenText = `${result.headline}. ${result.plainEnglishVerdict} Next steps: ${result.whatToDoNow.join('. ')}`;
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = 'en-IN';
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopy = async (field: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard fallback not needed
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    stopSpeaking();
    setErrorMessage(null);
    setFallbackLocal(null);

    if (!text.trim() && !url.trim() && !phoneOrUpi.trim() && !mediaFile) {
      setErrorMessage('Paste a message, enter a link or phone/UPI ID, or attach a screenshot or audio recording first.');
      return;
    }

    setIsLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim() || undefined,
          url: url.trim() || undefined,
          phoneOrUpi: phoneOrUpi.trim() || undefined,
          mediaBase64: mediaFile?.base64,
          mediaMimeType: mediaFile?.mimeType,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error ?? 'Could not complete AI verification.');
        if (data.localSignals) {
          setFallbackLocal(data.localSignals as LocalSignalSummary);
        }
        return;
      }

      setResult(data as AnalysisResult);
    } catch {
      setErrorMessage('Network error connecting to Fraud Shield server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const riskStyles = (level: 'high' | 'caution' | 'safe') => {
    if (level === 'high') {
      return {
        banner: 'border-red-200 bg-red-50 text-red-950',
        label: 'HIGH RISK — LIKELY SCAM',
        scoreText: 'text-[#DC2626]',
        Icon: ShieldAlert,
      };
    }
    if (level === 'caution') {
      return {
        banner: 'border-amber-200 bg-amber-50 text-amber-950',
        label: 'CAUTION — VERIFY BEFORE ACTING',
        scoreText: 'text-[#B45309]',
        Icon: AlertTriangle,
      };
    }
    return {
      banner: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      label: 'LOW RISK — APPEARS SAFE',
      scoreText: 'text-[#15803D]',
      Icon: ShieldCheck,
    };
  };

  return (
    <div className="space-y-8">
      {/* Main Analyzer Form Card */}
      <section aria-labelledby="analyzer-heading" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="analyzer-heading" className="text-xl font-bold text-[#0B1324]">
              Check a suspicious call, message, link, or voice note
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Works for WhatsApp texts, SMS links, Digital Arrest video calls, job offers, and cloned-voice clips.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCallHelp}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            On a call right now?
          </button>
        </div>

        {/* Mode Segmented Tabs */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div role="tablist" aria-label="Check input type" className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'message'}
              onClick={() => setMode('message')}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'message'
                  ? 'bg-white text-[#0B1324] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-[#0B1324]'
              }`}
            >
              Message or Call Script
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'media'}
              onClick={() => setMode('media')}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'media'
                  ? 'bg-white text-[#0B1324] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-[#0B1324]'
              }`}
            >
              Screenshot or Voice Clip
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'link'}
              onClick={() => setMode('link')}
              className={`min-h-[40px] rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'link'
                  ? 'bg-white text-[#0B1324] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-[#0B1324]'
              }`}
            >
              Link, Phone or UPI
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-500">Try a real example:</span>
            {QUICK_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample.id)}
                className="min-h-[36px] rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-[#0B1324] transition-colors hover:border-[#D97706] hover:bg-amber-50/50 whitespace-nowrap shrink-0"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {(mode === 'message' || mode === 'media') && (
            <div>
              <label htmlFor="scam-text-input" className="block text-sm font-semibold text-[#0B1324]">
                {mode === 'media'
                  ? 'Optional context (what did they say or send?)'
                  : 'Paste the SMS, WhatsApp message, or write what the caller is saying'}
              </label>
              <textarea
                id="scam-text-input"
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Example: Caller says he is from CBI / Mumbai Police and my Aadhaar is linked to a FedEx parcel..."
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-[#D97706]/20"
              />
            </div>
          )}

          {mode === 'media' && (
            <div>
              <label htmlFor="scam-media-upload" className="block text-sm font-semibold text-[#0B1324]">
                Upload a screenshot (WhatsApp, SMS, fake police warrant) or voice clip
              </label>
              <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5">
                <input
                  ref={fileInputRef}
                  id="scam-media-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/mp3,audio/wav,audio/webm,audio/ogg,audio/mp4,audio/m4a"
                  onChange={handleFileSelect}
                  className="sr-only"
                />
                {!mediaFile ? (
                  <div className="flex flex-col items-center justify-center gap-3 text-center sm:flex-row sm:text-left">
                    <Upload className="h-6 w-6 text-slate-500 shrink-0" aria-hidden="true" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-[#0B1324]">
                        Choose a screenshot or audio recording from your phone or computer
                      </p>
                      <p className="text-xs text-slate-500">
                        Supports PNG, JPG, WebP, MP3, WAV, M4A, OGG up to 10 MB.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      Select File
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      {mediaFile.previewUrl && (
                        <img
                          src={mediaFile.previewUrl}
                          alt="Uploaded suspicious screenshot preview"
                          referrerPolicy="no-referrer"
                          className="h-16 w-16 rounded-md border border-slate-200 object-cover"
                        />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-[#0B1324]">{mediaFile.name}</p>
                        <p className="text-xs text-slate-500">
                          {mediaFile.kind === 'image' ? 'Image screenshot ready' : 'Audio recording ready'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scam-url-input" className="block text-sm font-semibold text-[#0B1324]">
                Suspicious website or link {mode !== 'link' && <span className="font-normal text-slate-500">(optional)</span>}
              </label>
              <input
                id="scam-url-input"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example-kyc-update.top"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-[#D97706]/20"
              />
            </div>

            <div>
              <label htmlFor="scam-phone-upi-input" className="block text-sm font-semibold text-[#0B1324]">
                Caller phone number or UPI ID {mode !== 'link' && <span className="font-normal text-slate-500">(optional)</span>}
              </label>
              <input
                id="scam-phone-upi-input"
                type="text"
                value={phoneOrUpi}
                onChange={(e) => setPhoneOrUpi(e.target.value)}
                placeholder="+855... or supporthelp@okaxis"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-[#D97706]/20"
              />
            </div>
          </div>

          {errorMessage && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <p className="font-semibold">Verification notice</p>
              <p className="mt-1">{errorMessage}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[44px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0B1324]"
            >
              Clear fields
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#0B1324] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Checking for scam patterns...</span>
                </>
              ) : (
                <span>Check for Scam Now</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Deterministic Fallback View (only when AI call failed but local rules found signals) */}
      {!result && fallbackLocal && (
        <section aria-label="Local pattern check results" className="rounded-xl border border-amber-200 bg-amber-50/70 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#B45309]">
                Instant Pattern Check (AI verification unavailable)
              </p>
              <h3 className="mt-1 text-lg font-bold text-[#0B1324]">
                Baseline Risk: {fallbackLocal.baselineRisk.toUpperCase()} ({fallbackLocal.baselineScore}/100)
              </h3>
            </div>
          </div>
          {fallbackLocal.signals.length > 0 ? (
            <ul className="mt-4 space-y-2.5 text-sm text-slate-800">
              {fallbackLocal.signals.map((s) => (
                <li key={s.id} className="rounded-lg border border-amber-200/80 bg-white p-3.5">
                  <p className="font-semibold text-[#0B1324]">
                    {s.title} <span className="font-normal text-slate-500">· {s.stage === 'approach' ? 'The Approach' : 'The Hook'}</span>
                  </p>
                  <p className="mt-1 text-slate-600">{s.explanation}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-700">
              No obvious keyword patterns matched locally, but please verify independently before sharing OTPs or sending money.
            </p>
          )}
        </section>
      )}

      {/* Full AI + Rules Verdict Panel */}
      {result && (
        <section
          aria-live="polite"
          aria-label="Scam check verdict"
          data-testid="analysis-result-panel"
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-8"
        >
          {(() => {
            const style = riskStyles(result.riskLevel);
            const StatusIcon = style.Icon;
            return (
              <div className={`rounded-lg border p-5 ${style.banner}`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <StatusIcon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span>{style.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{result.scamCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Risk {result.riskScore}/100</span>
                      </div>
                      <h3 className="mt-1.5 text-xl font-bold leading-snug text-balance">
                        {result.headline}
                      </h3>
                      <p className="mt-2 text-base leading-relaxed opacity-90">
                        {result.plainEnglishVerdict}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSpeakVerdict}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-current/20 bg-white/80 px-4 py-2 text-sm font-semibold text-[#0B1324] transition-colors hover:bg-white whitespace-nowrap shrink-0"
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="h-4 w-4" aria-hidden="true" />
                        <span>Stop Reading</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>Read Aloud</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Stage Breakdown: The Approach vs The Hook */}
          <div className="grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-slate-500">01. The Approach (How they reached you)</p>
              <p className="mt-1 text-sm leading-relaxed text-[#0B1324]">{result.approachSummary}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">02. The Hook (How they build panic or trust)</p>
              <p className="mt-1 text-sm leading-relaxed text-[#0B1324]">{result.hookSummary}</p>
            </div>
          </div>

          {/* What to do in the next 60 seconds */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h4 className="text-base font-bold text-[#0B1324]">What to do in the next 60 seconds</h4>
              <ol className="mt-3 space-y-2.5">
                {result.whatToDoNow.map((step, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm leading-relaxed text-slate-800">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-[#0B1324] tabular-nums">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              {result.redFlags.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-base font-bold text-[#0B1324]">Specific warning signs spotted</h4>
                  <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {result.redFlags.map((flag, i) => (
                      <li key={i} className="p-3.5">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#0B1324]">
                          <span>{flag.title}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-xs font-medium text-slate-500">
                            {flag.stage === 'approach' ? 'The Approach' : 'The Hook'}
                          </span>
                        </div>
                        {flag.evidence && (
                          <p className="mt-1 font-mono text-xs text-slate-600">Signal: “{flag.evidence}”</p>
                        )}
                        <p className="mt-1 text-sm text-slate-700">{flag.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Ready-to-use Safe Reply & Family Alert */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#0B1324]">Say or reply this safely</h4>
                  <button
                    type="button"
                    onClick={() => handleCopy('reply', result.safeReplyScript)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0B1324] hover:bg-slate-100"
                  >
                    {copiedField === 'reply' ? (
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
                <p className="mt-2 text-sm italic leading-relaxed text-slate-800">
                  {result.safeReplyScript}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#0B1324]">Send to a family member</h4>
                  <button
                    type="button"
                    onClick={() => handleCopy('family', result.familyAlertText)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0B1324] hover:bg-slate-100"
                  >
                    {copiedField === 'family' ? (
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
                <p className="mt-2 text-sm leading-relaxed text-slate-800">
                  {result.familyAlertText}
                </p>
              </div>

              {result.riskLevel !== 'safe' && (
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <h4 className="text-sm font-bold text-[#0B1324]">Warn others nearby</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Share this scam pattern anonymously on the Community Radar so parents and students spot it faster.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onReportToRadar({
                          category: result.scamCategory,
                          stage: result.stageDetected === 'none' ? 'both' : result.stageDetected,
                          summary: text.trim() || result.plainEnglishVerdict,
                          hookUsed: result.hookSummary,
                        })
                      }
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0B1324] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Report to Scam Radar</span>
                    </button>
                    {onOpenComplaint && (
                      <button
                        type="button"
                        onClick={onOpenComplaint}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B1324] hover:bg-slate-50"
                      >
                        <span>Lodge Complaint</span>
                      </button>
                    )}
                    <a
                      href="https://cybercrime.gov.in/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B1324] hover:bg-slate-50"
                    >
                      <span>cybercrime.gov.in</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
