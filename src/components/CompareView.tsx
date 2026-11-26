import { CheckCircle2, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EntityAnalysis } from '../lib/types';
import { formatCurrency } from './ErrorBoundary';

interface CompareViewProps {
  allEntities: EntityAnalysis[];
  selectedIds: string[];
  onToggleCompare: (entity: EntityAnalysis) => void;
  onSelectEntity: (entity: EntityAnalysis) => void;
}

type ParamKey =
  | 'publicRating'
  | 'trustAdjustedRating'
  | 'confidenceLevel'
  | 'reviewCount'
  | 'price'
  | 'valueForMoney'
  | 'positiveSentiment'
  | 'negativeSentiment'
  | 'commonComplaints'
  | 'durabilityFeedback';

const ALL_PARAMS: Array<{ key: ParamKey; label: string }> = [
  { key: 'publicRating', label: 'Public Rating' },
  { key: 'trustAdjustedRating', label: 'Trust-Adjusted Rating' },
  { key: 'confidenceLevel', label: 'Confidence Level' },
  { key: 'reviewCount', label: 'Review Count' },
  { key: 'price', label: 'Price' },
  { key: 'valueForMoney', label: 'Value for Money' },
  { key: 'positiveSentiment', label: 'Positive Sentiment' },
  { key: 'negativeSentiment', label: 'Negative Sentiment' },
  { key: 'commonComplaints', label: 'Common Complaints' },
  { key: 'durabilityFeedback', label: 'Durability Feedback' },
];

export function CompareView({
  allEntities,
  selectedIds,
  onToggleCompare,
  onSelectEntity,
}: CompareViewProps) {
  const [visibleParams, setVisibleParams] = useState<ParamKey[]>(ALL_PARAMS.map((p) => p.key));

  const comparedEntities = useMemo(() => {
    const selected = allEntities.filter((e) => selectedIds.includes(e.id));
    if (selected.length > 0) return selected.slice(0, 5);
    // Default helpful comparison of top 3 products when user hasn't picked yet
    return allEntities.slice(0, 3);
  }, [allEntities, selectedIds]);

  const availableToAdd = useMemo(
    () => allEntities.filter((e) => !comparedEntities.some((c) => c.id === e.id)),
    [allEntities, comparedEntities]
  );

  function getWinnerId(param: ParamKey): string | null {
    if (comparedEntities.length < 2) return null;
    const confRank: Record<string, number> = { High: 3, Medium: 2, Low: 1, Insufficient: 0 };

    let bestId: string | null = null;
    let bestVal = -Infinity;

    for (const e of comparedEntities) {
      let score: number | null = null;
      switch (param) {
        case 'publicRating':
          score = e.publicRating;
          break;
        case 'trustAdjustedRating':
          score = e.trustAdjustedRating ?? -1;
          break;
        case 'confidenceLevel':
          score = confRank[e.confidenceLevel] ?? 0;
          break;
        case 'reviewCount':
          score = e.totalReviewsAnalysed;
          break;
        case 'price':
          score = e.priceValue.priceAmount !== null ? -e.priceValue.priceAmount : null;
          break;
        case 'valueForMoney':
          score = e.priceValue.valueForMoneyScore ?? -1;
          break;
        case 'positiveSentiment':
          score = e.sentiment.positivePct;
          break;
        case 'negativeSentiment':
          score = -e.sentiment.negativePct;
          break;
        case 'durabilityFeedback':
          score = e.sentiment.durabilityScore;
          break;
        default:
          score = null;
      }
      if (score !== null && score > bestVal) {
        bestVal = score;
        bestId = e.id;
      }
    }
    return bestId;
  }

  const finalRecommendation = useMemo(() => {
    if (comparedEntities.length === 0) return null;
    const scored = comparedEntities.map((e) => {
      const trust = (e.trustAdjustedRating ?? 2.5) * 20;
      const vfm = e.priceValue.valueForMoneyScore ?? 55;
      const dur = e.sentiment.durabilityScore;
      const penalty = e.hiddenComplaints.filter((h) => h.frequencyBand === 'Frequently reported').length * 10;
      return { entity: e, score: Math.round(trust * 0.45 + vfm * 0.3 + dur * 0.25 - penalty) };
    });
    scored.sort((a, b) => b.score - a.score);
    const top = scored[0].entity;
    const runner = scored[1]?.entity;
    return {
      winner: top,
      text: `${top.name} stands out as the strongest overall evidence-backed choice (${
        top.trustAdjustedRating !== null ? `${top.trustAdjustedRating.toFixed(2)}/5 trust-adjusted` : 'pending deeper data'
      }, ${top.sentiment.durabilityScore}/100 durability, ${
        top.priceValue.valueForMoneyScore !== null ? `${top.priceValue.valueForMoneyScore}/100 value` : 'consistent feedback'
      })${
        runner
          ? `, ahead of ${runner.name} (${
              runner.trustAdjustedRating !== null ? `${runner.trustAdjustedRating.toFixed(2)}/5 trust-adjusted` : 'insufficient data'
            }) once suspicious review clusters and recurring complaints are weighted.`
          : '.'
      }`,
    };
  }, [comparedEntities]);

  function toggleParam(key: ParamKey) {
    setVisibleParams((prev) =>
      prev.includes(key) ? (prev.length > 2 ? prev.filter((k) => k !== key) : prev) : [...prev, key]
    );
  }

  return (
    <div className="py-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          Side-by-Side Evidence Comparison
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Compare up to five products, locations, or services simultaneously across trust-adjusted ratings, hidden complaints, durability, and price-to-trust value.
        </p>
      </div>

      {/* Entity Picker Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Comparing {comparedEntities.length} of 5 maximum slots
          </p>
          {comparedEntities.length < 5 && availableToAdd.length > 0 ? (
            <div className="flex items-center gap-2">
              <label htmlFor="add-compare-select" className="text-xs text-slate-500">
                Add entity:
              </label>
              <select
                id="add-compare-select"
                value=""
                onChange={(e) => {
                  const found = allEntities.find((item) => item.id === e.target.value);
                  if (found) onToggleCompare(found);
                }}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="" disabled>
                  Select an analysed entity...
                </option>
                {availableToAdd.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.subcategory})
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {comparedEntities.map((item) => (
            <div
              key={item.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <span>{item.name}</span>
              <button
                type="button"
                aria-label={`Remove ${item.name} from comparison`}
                onClick={() => onToggleCompare(item)}
                className="text-slate-400 hover:text-rose-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Criteria Customizer */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 mr-1">Visible criteria:</span>
          {ALL_PARAMS.map((param) => {
            const active = visibleParams.includes(param.key);
            return (
              <button
                key={param.key}
                type="button"
                onClick={() => toggleParam(param.key)}
                className={`px-2.5 py-1 rounded-md border transition-colors ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 font-medium'
                    : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {active ? '✓ ' : ''}
                {param.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Comparison Matrix Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <th className="py-4 px-5 text-xs font-semibold text-slate-500 dark:text-slate-400 min-w-[180px]">
                  Parameter
                </th>
                {comparedEntities.map((entity) => (
                  <th key={entity.id} className="py-4 px-5 min-w-[200px]">
                    <button
                      type="button"
                      onClick={() => onSelectEntity(entity)}
                      className="text-left group"
                    >
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        {entity.name}
                      </p>
                      <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        {entity.subcategory} · {entity.independentSourceCount} source(s)
                      </p>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ALL_PARAMS.filter((p) => visibleParams.includes(p.key)).map((param) => {
                const winnerId = getWinnerId(param.key);
                return (
                  <tr key={param.key}>
                    <td className="py-3.5 px-5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {param.label}
                    </td>
                    {comparedEntities.map((e) => {
                      const isBest = winnerId === e.id;
                      let cellContent: string;
                      switch (param.key) {
                        case 'publicRating':
                          cellContent = `${e.publicRating.toFixed(2)} / 5`;
                          break;
                        case 'trustAdjustedRating':
                          cellContent =
                            e.trustAdjustedRating !== null
                              ? `${e.trustAdjustedRating.toFixed(2)} / 5`
                              : 'Insufficient Data';
                          break;
                        case 'confidenceLevel':
                          cellContent = e.confidenceLevel;
                          break;
                        case 'reviewCount':
                          cellContent = `${e.totalReviewsAnalysed} (${e.credibleCount} credible)`;
                          break;
                        case 'price':
                          cellContent = formatCurrency(e.priceValue.priceAmount, e.priceValue.currency);
                          break;
                        case 'valueForMoney':
                          cellContent =
                            e.priceValue.valueForMoneyScore !== null
                              ? `${e.priceValue.valueForMoneyScore} / 100`
                              : 'N/A';
                          break;
                        case 'positiveSentiment':
                          cellContent = `${e.sentiment.positivePct}%`;
                          break;
                        case 'negativeSentiment':
                          cellContent = `${e.sentiment.negativePct}%`;
                          break;
                        case 'commonComplaints':
                          cellContent =
                            e.hiddenComplaints.length > 0
                              ? e.hiddenComplaints
                                  .slice(0, 2)
                                  .map((c) => `${c.topic} (${c.frequencyBand})`)
                                  .join('; ')
                              : 'None prominent';
                          break;
                        case 'durabilityFeedback':
                          cellContent = `${e.sentiment.durabilityScore}/100 — ${e.sentiment.durabilityFeedback}`;
                          break;
                      }

                      return (
                        <td
                          key={e.id}
                          className={`py-3.5 px-5 text-xs align-top ${
                            isBest
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/25 text-slate-900 dark:text-white font-semibold'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <div className="space-y-1">
                            <div
                              className={
                                param.key !== 'commonComplaints' && param.key !== 'durabilityFeedback'
                                  ? 'font-mono tabular-nums'
                                  : ''
                              }
                            >
                              {cellContent}
                            </div>
                            {isBest ? (
                              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Strongest in row</span>
                              </div>
                            ) : null}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Final Evidence Recommendation */}
      {finalRecommendation ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Evidence-Based Final Recommendation
            </h2>
            <button
              type="button"
              onClick={() => onSelectEntity(finalRecommendation.winner)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Inspect {finalRecommendation.winner.name}</span>
            </button>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {finalRecommendation.text}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Recommendation weighs trust-adjusted score, durability, value for money, and frequent hidden complaints. Always verify current pricing and warranty terms before purchasing.
          </p>
        </section>
      ) : null}
    </div>
  );
}
