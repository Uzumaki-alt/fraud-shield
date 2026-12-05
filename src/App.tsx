import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth } from './lib/firebase.ts';
import { recordUserLoginOnce } from './lib/loginTracker.ts';
import { Header, type AppTab } from './components/Header.tsx';
import { ScamAnalyzer } from './components/ScamAnalyzer.tsx';
import { LiveCallHelp } from './components/LiveCallHelp.tsx';
import { ScamRadar } from './components/ScamRadar.tsx';
import { PracticeLab } from './components/PracticeLab.tsx';
import { EmergencyModal } from './components/EmergencyModal.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { LodgeComplaint } from './components/LodgeComplaint.tsx';
import { AdminConsole } from './components/AdminConsole.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import type { ScamCategory, ScamStage } from './lib/types.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('check');
  const [radarView, setRadarView] = useState<'feed' | 'practice'>('feed');
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [radarDraft, setRadarDraft] = useState<{
    category: ScamCategory;
    stage: ScamStage;
    summary: string;
    hookUsed: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void recordUserLoginOnce(user).catch((err) => {
      console.error('Failed to record user login session:', err);
    });
  }, [authReady, user]);

  const handleReportToRadar = (draft: {
    category: ScamCategory;
    stage: ScamStage;
    summary: string;
    hookUsed: string;
  }) => {
    setRadarDraft(draft);
    setRadarView('feed');
    setActiveTab('radar');
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8F9FB] pb-20 text-[#0B1324] md:pb-12">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenEmergency={() => setEmergencyOpen(true)}
        />

        <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10">
          {activeTab === 'check' && (
            <div className="space-y-8">
              {/* Editorial Hero + Two-Stage Scam Cycle Summary */}
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-7">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#B45309]">
                    Before any money or data moves
                  </p>
                  <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0B1324] text-balance sm:text-4xl">
                    Spot the scam and break the hook in seconds.
                  </h1>
                  <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
                    Built for parents, students, and anyone feeling pressured on a call or message. Paste what they sent, upload a screenshot or voice clip, and get a calm plain-English check right away.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-bold text-[#B45309]">01. The Approach</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Fake police, CBI, TRAI, bank KYC, courier parcels, or job offers reach out first.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-bold text-[#B45309]">02. The Hook</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      AI voices, fake arrest threats, secrecy, and 2-hour deadlines force you to rush.
                    </p>
                  </div>
                </div>
              </section>

              <ScamAnalyzer
                onReportToRadar={handleReportToRadar}
                onOpenCallHelp={() => setActiveTab('call-help')}
                onOpenComplaint={() => setActiveTab('complaint')}
              />
            </div>
          )}

          {activeTab === 'call-help' && <LiveCallHelp />}

          {activeTab === 'radar' && (
            <div className="space-y-6">
              <div
                role="tablist"
                aria-label="Scam Radar and Practice Lab"
                className="inline-flex rounded-lg border border-slate-200 bg-white p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={radarView === 'feed'}
                  onClick={() => setRadarView('feed')}
                  className={`min-h-[40px] rounded-md px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    radarView === 'feed'
                      ? 'bg-[#0B1324] text-white font-semibold'
                      : 'text-slate-600 hover:text-[#0B1324]'
                  }`}
                >
                  Community Radar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={radarView === 'practice'}
                  onClick={() => setRadarView('practice')}
                  className={`min-h-[40px] rounded-md px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    radarView === 'practice'
                      ? 'bg-[#0B1324] text-white font-semibold'
                      : 'text-slate-600 hover:text-[#0B1324]'
                  }`}
                >
                  Practice Lab
                </button>
              </div>

              {radarView === 'feed' ? (
                <ScamRadar
                  initialDraft={radarDraft}
                  onClearDraft={() => setRadarDraft(null)}
                />
              ) : (
                <PracticeLab />
              )}
            </div>
          )}

          {activeTab === 'complaint' && (
            !authReady ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Checking sign-in session...</span>
              </div>
            ) : !user ? (
              <LoginPage />
            ) : (
              <LodgeComplaint user={user} authReady={authReady} />
            )
          )}

          {activeTab === 'admin' && (
            <AdminConsole user={user} authReady={authReady} />
          )}
        </main>

        <footer className="mx-auto mt-14 max-w-6xl border-t border-slate-200 px-4 pt-6 text-xs text-slate-500 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Fraud Shield · Helping families spot AI-powered scams before any money or data is lost.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                className="font-semibold text-[#0B1324] hover:underline"
              >
                Police: 112 / 100 · Cyber Helpline: 1930
              </button>
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#0B1324] hover:underline"
              >
                cybercrime.gov.in
              </a>
              <a
                href="https://sancharsaathi.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#0B1324] hover:underline"
              >
                Chakshu Portal
              </a>
            </div>
          </div>
        </footer>

        <EmergencyModal isOpen={emergencyOpen} onClose={() => setEmergencyOpen(false)} />
      </div>
    </ErrorBoundary>
  );
}
