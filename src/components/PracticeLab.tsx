import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, ArrowRight, RotateCcw } from 'lucide-react';
import { PRACTICE_SCENARIOS } from '../lib/scenarios.ts';
import type { PracticeScenario } from '../lib/types.ts';

export function PracticeLab() {
  const [scenarios, setScenarios] = useState<PracticeScenario[]>(PRACTICE_SCENARIOS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch('/api/scenarios')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.scenarios) && data.scenarios.length > 0) {
          setScenarios(data.scenarios as PracticeScenario[]);
        }
      })
      .catch(() => {
        // Keep bundled scenarios
      });
  }, []);

  const current = scenarios[currentIndex];
  const selectedOption = current?.options.find((o) => o.id === selectedOptionId);
  const answeredCount = Object.keys(completedIds).length;
  const isFinished = answeredCount === scenarios.length && selectedOptionId !== null && currentIndex === scenarios.length - 1;

  const handleSelectOption = (optionId: string, isCorrect: boolean) => {
    if (selectedOptionId !== null) return;
    setSelectedOptionId(optionId);
    if (!completedIds[current.id]) {
      setCompletedIds((prev) => ({ ...prev, [current.id]: isCorrect }));
      if (isCorrect) {
        setScore((s) => s + 1);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < scenarios.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOptionId(null);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setScore(0);
    setCompletedIds({});
  };

  if (!current) return null;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1324]">Spot-the-Scam Practice Lab</h2>
            <p className="mt-1 text-sm text-slate-600">
              Practice recognizing real Indian scam scripts with your parents or family in under 2 minutes.
            </p>
          </div>
          <div className="flex items-center gap-4 text-sm font-semibold text-[#0B1324]">
            <span className="font-mono tabular-nums">
              Scenario {currentIndex + 1} / {scenarios.length}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-[#15803D]">
              Score {score} / {scenarios.length}
            </span>
          </div>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {current.channel} · {current.persona}
            </p>
            <h3 className="mt-1 text-xl font-bold text-[#0B1324]">{current.title}</h3>
          </div>

          <blockquote className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-base leading-relaxed text-[#0B1324]">
            {current.promptContent}
          </blockquote>

          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-[#0B1324]">What is the safest next step?</p>
            {current.options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const showOutcome = selectedOptionId !== null;
              let cardClass = 'border-slate-200 bg-white text-[#0B1324] hover:border-slate-400';

              if (showOutcome) {
                if (opt.isCorrect) {
                  cardClass = 'border-emerald-300 bg-emerald-50 text-emerald-950 font-semibold';
                } else if (isSelected && !opt.isCorrect) {
                  cardClass = 'border-red-300 bg-red-50 text-red-950';
                } else {
                  cardClass = 'border-slate-200 bg-slate-50 text-slate-500';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={selectedOptionId !== null}
                  onClick={() => handleSelectOption(opt.id, opt.isCorrect)}
                  className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${cardClass}`}
                >
                  <span>{opt.label}</span>
                  {showOutcome && opt.isCorrect && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
                  )}
                  {showOutcome && isSelected && !opt.isCorrect && (
                    <XCircle className="h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div
              aria-live="polite"
              className={`rounded-lg border p-5 ${
                selectedOption.isCorrect
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/70 text-amber-950'
              }`}
            >
              <p className="text-sm font-bold">
                {selectedOption.isCorrect ? 'Well spotted!' : 'Watch closely — here is why:'}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed">{current.correctReason}</p>
              <p className="mt-2 text-xs font-semibold text-slate-700">
                Pattern takeaway: {current.takeaway}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                {!isFinished ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B1324] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]"
                  >
                    <span>Next Scenario</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-sm font-bold text-[#0B1324]">
                      Practice Complete — Final Score: {score}/{scenarios.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0B1324] hover:bg-slate-50"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Practice Again</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
