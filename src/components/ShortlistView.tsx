import { Bookmark, GitCompareArrows, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { rankShortlistCandidates } from '../lib/trustEngine';
import type { EntityAnalysis, EntityCategory, ShortlistWeights } from '../lib/types';
import { EntityThumbnail, formatCurrency, formatOriginLabel } from './ErrorBoundary';

const DEFAULT_WEIGHTS: ShortlistWeights = {
  trustAdjustedRating: 30,
  confidenceLevel: 15,
  valueForMoney: 15,
  durability: 15,
  customerSatisfaction: 10,
  userPreferences: 10,
  recentFeedback: 5,
};

interface ShortlistViewProps {
  entities: EntityAnalysis[];
  initialCategory?: EntityCategory | 'All';
  onSelectEntity: (entity: EntityAnalysis) => void;
  onSaveToShortlist: (entity: EntityAnalysis) => void;
  onToggleCompare: (entity: EntityAnalysis) => void;
}

const PRESET_QUERIES = [
  {
    label: 'Smartphone under ₹25,000',
    query: 'I need a smartphone under ₹25,000, with a good battery, a reliable camera and fewer long-term durability complaints.',
    category: 'Products' as const,
    budget: '25000',
  },
  {
    label: 'Reliable Bengaluru Cafe or Hotel',
    query: 'Find clean, reliable cafes or hotels with transparent pricing and polite staff under ₹10,000.',
    category: 'Locations' as const,
    budget: '10000',
  },
  {
    label: 'Developer Laptop / Audio Setup',
    query: 'Durable work laptop or noise-cancelling headphones with strong battery life and consistent reviews.',
    category: 'Products' as const,
    budget: '80000',
  },
];

export function ShortlistView({
  entities,
  initialCategory = 'All',
  onSelectEntity,
  onSaveToShortlist,
  onToggleCompare,
}: ShortlistViewProps) {
  const [requirement, setRequirement] = useState(PRESET_QUERIES[0].query);
  const [category, setCategory] = useState<'All' | EntityCategory>(initialCategory);
  const [maxBudget, setMaxBudget] = useState<string>('25000');
  const [limit, setLimit] = useState<3 | 5 | 10>(5);
  const [weights, setWeights] = useState<ShortlistWeights>(DEFAULT_WEIGHTS);
  const [showSliders, setShowSliders] = useState(true);

  const parsedBudget = useMemo(() => {
    if (maxBudget.trim()) {
      const n = Number(maxBudget.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(n) && n > 0) return n;
    }
    const match = requirement.match(/(?:under|below|max|budget)\s*(?:₹|rs\.?|inr|\$)?\s*([\d,]+)/i);
    if (match) {
      const n = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(n) && n > 0) return n;
    }
    return null;
  }, [maxBudget, requirement]);

  const recommendations = useMemo(
    () =>
      rankShortlistCandidates(entities, weights, {
        queryText: requirement,
        category,
        maxBudget: parsedBudget,
        limit,
      }),
    [entities, weights, requirement, category, parsedBudget, limit]
  );

  const weightEntries: Array<{ key: keyof ShortlistWeights; label: string }> = [
    { key: 'trustAdjustedRating', label: 'Trust-Adjusted Rating' },
    { key: 'confidenceLevel', label: 'Confidence Level' },
    { key: 'valueForMoney', label: 'Value for Money' },
    { key: 'durability', label: 'Durability' },
    { key: 'customerSatisfaction', label: 'Customer Satisfaction' },
    { key: 'userPreferences', label: 'Preference Match' },
    { key: 'recentFeedback', label: 'Recent Feedback' },
  ];

  return (
    <div className="py-8 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          Universal Smart Shortlisting Engine
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Describe what you need and tune your decision weights. Options are ranked by trust-adjusted evidence, durability, and value — never solely by highest headline stars.
        </p>
      </div>

      {/* Requirement & Weighting Workbench */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="space-y-3">
          <label htmlFor="shortlist-requirements" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Describe your requirements
          </label>
          <textarea
            id="shortlist-requirements"
            rows={2}
            value={requirement}
            onChange={(e) => setRequirement(e.target.value)}
            placeholder="e.g. I need a smartphone under ₹25,000, with a good battery, a reliable camera and fewer long-term durability complaints."
            className="w-full px-4 py-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Quick briefs:</span>
            {PRESET_QUERIES.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setRequirement(p.query);
                  setCategory(p.category);
                  setMaxBudget(p.budget);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label htmlFor="sl-category" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Category
            </label>
            <select
              id="sl-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as 'All' | EntityCategory)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              <option value="All">All Categories</option>
              <option value="Products">Products</option>
              <option value="Locations">Locations</option>
              <option value="Digital Services">Digital Services</option>
            </select>
          </div>

          <div>
            <label htmlFor="sl-budget" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Max Budget (INR)
            </label>
            <input
              id="sl-budget"
              type="number"
              min="0"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              placeholder="No limit"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Shortlist Size
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {([3, 5, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setLimit(n)}
                  className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
                    limit === n
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Top {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSliders((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showSliders ? 'Hide Weights' : 'Tune Weights'}</span>
            </button>
            <button
              type="button"
              onClick={() => setWeights(DEFAULT_WEIGHTS)}
              aria-label="Reset shortlisting weights to default"
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {showSliders ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            {weightEntries.map((item) => (
              <div key={item.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor={`weight-${item.key}`} className="text-slate-700 dark:text-slate-300 font-medium">
                    {item.label}
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                    {weights[item.key]}%
                  </span>
                </div>
                <input
                  id={`weight-${item.key}`}
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={weights[item.key]}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                  }
                  className="w-full accent-blue-600"
                />
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Ranked Shortlist Results */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Ranked Shortlist ({recommendations.length} option{recommendations.length === 1 ? '' : 's'})
          </h2>
          {parsedBudget ? (
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Active budget cap: {formatCurrency(parsedBudget, 'INR')}
            </span>
          ) : null}
        </div>

        {recommendations.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              No analysed entities match your current budget and category filter.
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Clear or raise the budget filter, switch to &quot;All Categories&quot;, or analyse a new product via Search / CSV Upload.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setMaxBudget('');
              }}
              className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg"
            >
              Show All Analysed Options
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {recommendations.map((rec) => {
              const e = rec.entity;
              return (
                <article
                  key={e.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-3">
                      <EntityThumbnail
                        src={e.imageUrl}
                        alt={e.name}
                        category={e.category}
                        className="w-full h-40 rounded-xl"
                      />
                    </div>

                    <div className="lg:col-span-6 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400">
                          Rank #{rec.rank}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{e.subcategory}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatOriginLabel(e.dataOrigin)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{e.confidenceLevel} confidence</span>
                      </div>

                      <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        {e.name}
                      </h3>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                        <p className="text-[11px] font-bold tracking-wide text-blue-700 dark:text-blue-400 inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>WHY SHOULD YOU SHORTLIST THIS?</span>
                        </p>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {rec.whyShortlist}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                          {rec.rankingReason}
                        </p>
                      </div>
                    </div>

                    <div className="lg:col-span-3 space-y-3">
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5 font-mono tabular-nums text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Shortlist Fit</span>
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            {rec.compositeScore}/100
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Public Rating</span>
                          <span className="text-slate-800 dark:text-slate-200">
                            {e.publicRating.toFixed(2)}/5
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Trust-Adjusted</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {e.trustAdjustedRating !== null
                              ? `${e.trustAdjustedRating.toFixed(2)}/5`
                              : 'N/A'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Price</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {formatCurrency(e.priceValue.priceAmount, e.priceValue.currency)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectEntity(e)}
                          className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                        >
                          Open Full Evidence Report
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onSaveToShortlist(e)}
                            className="py-2 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleCompare(e)}
                            className="py-2 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <GitCompareArrows className="w-3.5 h-3.5" />
                            <span>Compare</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                        Advantages
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        {e.pros.length > 0 ? e.pros.join(' · ') : 'Consistent verified feedback'}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-rose-700 dark:text-rose-400 mb-1">
                        Disadvantages &amp; Main Complaints
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        {e.hiddenComplaints.length > 0
                          ? e.hiddenComplaints
                              .slice(0, 2)
                              .map((c) => `${c.topic} (${c.frequencyBand})`)
                              .join(' · ')
                          : 'No frequent complaints flagged'}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Source Coverage
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        {e.platforms.map((p) => `${p.platform} (${p.sampleSize})`).join(', ')} · Retrieved{' '}
                        {e.retrievalDate}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
