import { useEffect, useState, type FormEvent } from 'react';
import { ThumbsUp, Plus, Search, X, Loader2 } from 'lucide-react';
import type { CommunityReport, ScamCategory, ScamStage } from '../lib/types.ts';

const FILTER_CATEGORIES: ('All' | ScamCategory)[] = [
  'All',
  'Digital Arrest',
  'TRAI / SIM Block',
  'KYC & Bank Scam',
  'Cloned Relative Voice',
  'Courier & Parcel',
  'Job & Investment',
  'Fake Website / APK',
];

const REPORT_CATEGORIES: ScamCategory[] = [
  'Digital Arrest',
  'Fake Police / CBI',
  'TRAI / SIM Block',
  'KYC & Bank Scam',
  'Courier & Parcel',
  'Job & Investment',
  'Cloned Relative Voice',
  'Fake Website / APK',
  'Urgency & Pressure',
];

const REPORT_CHANNELS: CommunityReport['channel'][] = [
  'Phone Call',
  'WhatsApp',
  'SMS',
  'Video Call',
  'Website / Ad',
  'Email',
];

interface ScamRadarProps {
  initialDraft?: {
    category: ScamCategory;
    stage: ScamStage;
    summary: string;
    hookUsed: string;
  } | null;
  onClearDraft?: () => void;
}

export function ScamRadar({ initialDraft, onClearDraft }: ScamRadarProps) {
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<'All' | ScamCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [upvotedIds, setUpvotedIds] = useState<Record<string, boolean>>({});

  const [showForm, setShowForm] = useState(Boolean(initialDraft));
  const [category, setCategory] = useState<ScamCategory>(initialDraft?.category ?? 'Digital Arrest');
  const [channel, setChannel] = useState<CommunityReport['channel']>('Phone Call');
  const [stage, setStage] = useState<ScamStage>(initialDraft?.stage ?? 'both');
  const [city, setCity] = useState('');
  const [summary, setSummary] = useState(initialDraft?.summary ?? '');
  const [hookUsed, setHookUsed] = useState(initialDraft?.hookUsed ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialDraft) {
      setShowForm(true);
      setCategory(initialDraft.category === 'Likely Legitimate' ? 'Urgency & Pressure' : initialDraft.category);
      setStage(initialDraft.stage === 'none' ? 'both' : initialDraft.stage);
      setSummary(initialDraft.summary);
      setHookUsed(initialDraft.hookUsed);
    }
  }, [initialDraft]);

  const fetchReports = async (cat: string, q: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (cat && cat !== 'All') params.set('category', cat);
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/reports?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error ?? 'Could not load community reports.');
        return;
      }
      setReports(Array.isArray(data.reports) ? data.reports : []);
    } catch {
      setLoadError('Unable to reach Fraud Shield server to load reports.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports(selectedCategory, searchQuery);
  }, [selectedCategory, searchQuery]);

  const handleUpvote = async (id: string) => {
    if (upvotedIds[id]) return;
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}/upvote`, {
        method: 'POST',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.report) {
        setReports((prev) => prev.map((r) => (r.id === id ? (data.report as CommunityReport) : r)));
        setUpvotedIds((prev) => ({ ...prev, [id]: true }));
      }
    } catch {
      // Ignore network hiccup
    }
  };

  const handleCreateReport = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (summary.trim().length < 12) {
      setFormError('Please enter at least 12 characters describing how the scammer approached you.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          channel,
          stage,
          city: city.trim() || 'India',
          summary: summary.trim(),
          hookUsed: hookUsed.trim() || 'Urgency and secrecy pressure.',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? 'Could not save report.');
        return;
      }

      if (data.report) {
        setReports((prev) => [data.report as CommunityReport, ...prev]);
      }
      setShowForm(false);
      setCity('');
      setSummary('');
      setHookUsed('');
      onClearDraft?.();
    } catch {
      setFormError('Network error while saving your report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  const formatStage = (s: ScamStage) => {
    if (s === 'approach') return 'Stage 1: Approach';
    if (s === 'hook') return 'Stage 2: Hook';
    if (s === 'both') return 'Approach + Hook';
    return 'General Alert';
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1324]">Community Scam Radar</h2>
            <p className="mt-1 text-sm text-slate-600">
              Active scam scripts reported across India. Phone numbers are masked automatically before publishing.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B1324] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] whitespace-nowrap shrink-0"
          >
            {showForm ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Report a Scam</span>
              </>
            )}
          </button>
        </div>

        {/* Inline Report Form */}
        {showForm && (
          <form
            onSubmit={handleCreateReport}
            className="mt-6 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-5"
          >
            <h3 className="text-base font-bold text-[#0B1324]">Share an active scam pattern anonymously</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="report-category" className="block text-xs font-semibold text-[#0B1324]">
                  Scam Category
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ScamCategory)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-channel" className="block text-xs font-semibold text-[#0B1324]">
                  Contact Channel
                </label>
                <select
                  id="report-channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as CommunityReport['channel'])}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                >
                  {REPORT_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-stage" className="block text-xs font-semibold text-[#0B1324]">
                  Scam Stage
                </label>
                <select
                  id="report-stage"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ScamStage)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                >
                  <option value="both">Both Approach + Hook</option>
                  <option value="approach">Stage 1: The Approach</option>
                  <option value="hook">Stage 2: The Hook</option>
                </select>
              </div>

              <div>
                <label htmlFor="report-city" className="block text-xs font-semibold text-[#0B1324]">
                  City or State
                </label>
                <input
                  id="report-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Bengaluru"
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0B1324]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="report-summary" className="block text-xs font-semibold text-[#0B1324]">
                What happened? (Do not include your own bank or Aadhaar numbers)
              </label>
              <textarea
                id="report-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe the call, SMS, or message they used to approach you..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1324]"
              />
            </div>

            <div>
              <label htmlFor="report-hook" className="block text-xs font-semibold text-[#0B1324]">
                How did they try to pressure or hook you?
              </label>
              <input
                id="report-hook"
                type="text"
                value={hookUsed}
                onChange={(e) => setHookUsed(e.target.value)}
                placeholder="Example: Threatened arrest within 2 hours and told me not to call family"
                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1324]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-sm font-medium text-[#DC2626]">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  onClearDraft?.();
                }}
                className="min-h-[42px] rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[42px] rounded-lg bg-[#0B1324] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
              >
                {isSubmitting ? 'Publishing...' : 'Publish Alert'}
              </button>
            </div>
          </form>
        )}

        {/* Search + Filter Controls */}
        <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter reports by category">
            {FILTER_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  aria-pressed={active}
                  className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0B1324] text-white font-semibold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <label htmlFor="radar-search" className="sr-only">
              Search scam reports
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="radar-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search city, keyword..."
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-[#0B1324] placeholder:text-slate-400 focus:border-[#D97706] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Reports Feed */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading community scam alerts...</span>
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          {loadError}
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#0B1324]">No matching scam alerts found</p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search filter or report a new scam attempt to warn others.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {reports.map((report) => {
            const hasUpvoted = Boolean(upvotedIds[report.id]);
            return (
              <article key={report.id} className="p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <h3 className="text-base font-bold text-[#0B1324]">{report.category}</h3>
                    {/* Unboxed typographic metadata with bullet separators */}
                    <p className="text-xs font-medium text-slate-500">
                      <span>{report.channel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{report.city}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatStage(report.stage)}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{formatDate(report.createdAt)}</span>
                      {report.verifiedPattern && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#B45309]">Known Wave</span>
                        </>
                      )}
                    </p>
                    <p className="text-sm leading-relaxed text-slate-800">{report.summary}</p>
                    <p className="text-sm text-slate-600">
                      <span className="font-semibold text-[#0B1324]">Hook used:</span> {report.hookUsed}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpvote(report.id)}
                    disabled={hasUpvoted}
                    aria-label={`Confirm you received ${report.category} scam in ${report.city}, current count ${report.seenCount}`}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      hasUpvoted
                        ? 'border-amber-300 bg-amber-50 text-[#B45309]'
                        : 'border-slate-300 bg-white text-[#0B1324] hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>I got this too</span>
                    <span className="font-mono tabular-nums">{report.seenCount}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
