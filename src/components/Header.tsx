import { ShieldAlert, PhoneCall, Search, Radio, FileText, ShieldCheck } from 'lucide-react';

export type AppTab = 'check' | 'call-help' | 'radar' | 'complaint' | 'admin';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenEmergency: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string }[] = [
  { id: 'check', label: 'Scam Check', mobileLabel: 'Check' },
  { id: 'call-help', label: 'Live Call Help', mobileLabel: 'Call' },
  { id: 'radar', label: 'Scam Radar', mobileLabel: 'Radar' },
  { id: 'complaint', label: 'Lodge Complaint', mobileLabel: 'Complaint' },
  { id: 'admin', label: 'Admin', mobileLabel: 'Admin' },
];

export function Header({ activeTab, onSelectTab, onOpenEmergency }: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('check')}
            className="flex items-center gap-2.5 text-left text-lg font-bold tracking-tight text-[#0B1324] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]"
          >
            <ShieldAlert className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
            <span>Fraud Shield</span>
          </button>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] ${
                    isActive
                      ? 'text-[#0B1324] font-semibold'
                      : 'text-slate-600 hover:text-[#0B1324]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-[#D97706]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenEmergency}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0 sm:px-4 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              <span>Emergency 112 / 1930</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb Navigation (<=15% viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const Icon =
              item.id === 'check'
                ? Search
                : item.id === 'call-help'
                ? PhoneCall
                : item.id === 'radar'
                ? Radio
                : item.id === 'complaint'
                ? FileText
                : ShieldCheck;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#B45309] font-semibold' : 'text-slate-600'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
