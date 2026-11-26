import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Bookmark,
  Check,
  GitCompareArrows,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildHistoricalTrends } from '../lib/trustEngine';
import type {
  CredibilityClass,
  EntityAnalysis,
  HistoryRange,
} from '../lib/types';
import { EntityThumbnail, formatCurrency, formatOriginLabel } from './ErrorBoundary';

type ResultTab =
  | 'overview'
  | 'trust'
  | 'reviews'
  | 'sentiment'
  | 'history'
  | 'price'
  | 'platforms'
  | 'alternatives'
  | 'sources';

const TABS: Array<{ id: ResultTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'trust', label: 'Trust Analysis' },
  { id: 'reviews', label: 'Review Intelligence' },
  { id: 'sentiment', label: 'Sentiment Analysis' },
  { id: 'history', label: 'Historical Trends' },
  { id: 'price', label: 'Price & Value' },
  { id: 'platforms', label: 'Platform Comparison' },
  { id: 'alternatives', label: 'Alternatives' },
  { id: 'sources', label: 'Sources & Evidence' },
];

interface ResultViewProps {
  entity: EntityAnalysis;
  allEntities: EntityAnalysis[];
  isCompared: boolean;
  isFollowed: boolean;
  onBack: () => void;
  onToggleCompare: (entity: EntityAnalysis) => void;
  onSaveToShortlist: (entity: EntityAnalysis) => void;
  onToggleFollow: (entity: EntityAnalysis) => void;
  onSelectEntity: (entity: EntityAnalysis) => void;
  onOpenCompare: () => void;
}

export function ResultView({
  entity,
  allEntities,
  isCompared,
  isFollowed,
  onBack,
  onToggleCompare,
  onSaveToShortlist,
  onToggleFollow,
  onSelectEntity,
  onOpenCompare,
}: ResultViewProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const [credibilityFilter, setCredibilityFilter] = useState<'All' | CredibilityClass>('All');
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [reviewSearch, setReviewSearch] = useState('');
  const [reviewPage, setReviewPage] = useState(1);
  const [historyRange, setHistoryRange] = useState<HistoryRange>('all');
  const [confirmedPlatformMatch, setConfirmedPlatformMatch] = useState(true);

  const pageSize = 8;

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return entity.reviews.filter((r) => {
      if (credibilityFilter !== 'All' && r.credibilityClass !== credibilityFilter) return false;
      if (platformFilter !== 'All' && r.platform !== platformFilter) return false;
      if (q && !r.text.toLowerCase().includes(q) && !(r.authorName || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [entity.reviews, credibilityFilter, platformFilter, reviewSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / pageSize));
  const pagedReviews = filteredReviews.slice((reviewPage - 1) * pageSize, reviewPage * pageSize);

  const historicalView = useMemo(
    () => buildHistoricalTrends(entity.reviews, historyRange),
    [entity.reviews, historyRange]
  );

  const alternatives = useMemo(() => {
    const explicit = allEntities.filter((e) => entity.relatedAlternativeIds.includes(e.id));
    const sameCat = allEntities.filter(
      (e) =>
        e.id !== entity.id &&
        !entity.relatedAlternativeIds.includes(e.id) &&
        (e.subcategory === entity.subcategory || e.category === entity.category)
    );
    return [...explicit, ...sameCat].slice(0, 4);
  }, [allEntities, entity]);

  const credibilityChartData = [
    { name: 'Credible', count: entity.credibleCount },
    { name: 'Unverified', count: entity.unverifiedCount },
    { name: 'Suspicious', count: entity.suspiciousCount },
    { name: 'Insufficient Info', count: entity.insufficientInfoCount },
  ];

  const starDistData = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of entity.reviews) {
      const s = Math.min(5, Math.max(1, Math.round(r.normalizedRating))) as 1 | 2 | 3 | 4 | 5;
      counts[s]++;
    }
    return ([5, 4, 3, 2, 1] as const).map((star) => ({
      star: `${star}★`,
      reviews: counts[star],
    }));
  }, [entity.reviews]);

  const platformChartData = entity.platforms.map((p) => ({
    platform: p.platform,
    Public: p.publicRating,
    TrustAdjusted: p.trustAdjustedRating ?? p.publicRating,
  }));

  const priceComparisonData = useMemo(() => {
    const peers = allEntities
      .filter((e) => e.category === entity.category && e.priceValue.priceAmount !== null)
      .slice(0, 5);
    if (!peers.some((p) => p.id === entity.id) && entity.priceValue.priceAmount !== null) {
      peers.unshift(entity);
    }
    return peers.map((p) => ({
      name: p.name.length > 18 ? `${p.name.slice(0, 17)}…` : p.name,
      ValueScore: p.priceValue.valueForMoneyScore ?? 0,
      TrustScore: Math.round(((p.trustAdjustedRating ?? 0) / 5) * 100),
    }));
  }, [allEntities, entity]);

  const ratingDelta =
    entity.trustAdjustedRating !== null
      ? Math.round((entity.trustAdjustedRating - entity.publicRating) * 100) / 100
      : null;

  return (
    <div className="py-8 space-y-8">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Search</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSaveToShortlist(entity)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Save to Shortlist</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleCompare(entity)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              isCompared
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>{isCompared ? 'In Comparison' : 'Compare'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFollow(entity)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              isFollowed
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {isFollowed ? <Check className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
            <span>{isFollowed ? 'Following Alerts' : 'Follow Entity'}</span>
          </button>
        </div>
      </div>

      {/* Entity Hero Summary Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3">
            <EntityThumbnail
              src={entity.imageUrl}
              alt={entity.name}
              category={entity.category}
              className="w-full h-44 rounded-xl"
            />
          </div>

          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {entity.category} · {entity.subcategory} · {entity.brandOrArea} ·{' '}
              {formatOriginLabel(entity.dataOrigin)} · Retrieved {entity.retrievalDate}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
              {entity.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {entity.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1 font-mono tabular-nums">
              <span>Price: {formatCurrency(entity.priceValue.priceAmount, entity.priceValue.currency)}</span>
              <span>·</span>
              <span>Sources: {entity.independentSourceCount}</span>
              <span>·</span>
              <span>Reviews Analysed: {entity.totalReviewsAnalysed}</span>
            </div>
          </div>

          {/* Highlighted Dual Rating Readout */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-4 p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Public Rating</p>
              <p className="mt-1 font-mono tabular-nums text-3xl font-bold text-slate-800 dark:text-slate-200">
                {entity.publicRating.toFixed(2)}
                <span className="text-sm font-normal text-slate-400">/5</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Original displayed stars
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Trust-Adjusted
              </p>
              <p
                className={`mt-1 font-mono tabular-nums text-3xl font-extrabold ${
                  entity.trustAdjustedRating === null
                    ? 'text-amber-600 dark:text-amber-400'
                    : ratingDelta !== null && ratingDelta <= -0.35
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {entity.trustAdjustedRating !== null
                  ? entity.trustAdjustedRating.toFixed(2)
                  : 'N/A'}
                {entity.trustAdjustedRating !== null ? (
                  <span className="text-sm font-normal text-slate-400">/5</span>
                ) : null}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {entity.confidenceLevel} confidence · Statistical estimate
              </p>
            </div>

            <div className="col-span-2 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">Authenticity Estimate</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {entity.authenticityEstimatePct}%
              </span>
            </div>
          </div>
        </div>

        {/* Insufficient Data Mandatory Banner */}
        {entity.insufficientDataMessage ? (
          <div
            role="alert"
            className="mt-5 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {entity.insufficientDataMessage}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Only {entity.totalReviewsAnalysed} review(s) were available. Upload a broader CSV/Excel dataset or add cross-platform URLs before relying on a trust estimate.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
            <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>
              <strong>Evidence Notice:</strong> Trust-adjusted ratings are AI-assisted statistical estimates based on available evidence, not verified ground truth or legal proof that individual reviews are fake.
            </span>
          </div>
        )}
      </section>

      {/* 9-Tab Navigation Bar */}
      <div
        role="tablist"
        aria-label="Entity analysis sections"
        className="flex items-center justify-between gap-0.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-px"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 lg:px-3 py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                active
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' ? (
        <div className="space-y-8">
          {/* Quantitative Metric Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {[
              { label: 'Relatively Credible', value: `${entity.credibleCount}`, sub: `${Math.round((entity.credibleCount / Math.max(1, entity.totalReviewsAnalysed)) * 100)}% of sample` },
              { label: 'Potentially Suspicious', value: `${entity.suspiciousCount}`, sub: `${Math.round((entity.suspiciousCount / Math.max(1, entity.totalReviewsAnalysed)) * 100)}% caution` },
              { label: 'Unverified', value: `${entity.unverifiedCount}`, sub: 'Moderate weight' },
              { label: 'Insufficient Info', value: `${entity.insufficientInfoCount}`, sub: 'Brief comments' },
              { label: 'Confidence Level', value: entity.confidenceLevel, sub: `${entity.independentSourceCount} source(s)` },
              {
                label: 'Value for Money',
                value: entity.priceValue.valueForMoneyScore !== null ? `${entity.priceValue.valueForMoneyScore}/100` : 'N/A',
                sub: formatCurrency(entity.priceValue.priceAmount, entity.priceValue.currency),
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-1 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                  {kpi.value}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Evidence Assessment Summary
                </h2>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {entity.executiveSummary}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Why the Trust-Adjusted Rating Shifted
                </h3>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
                  {entity.scoreDeltaReasons.map((reason, i) => (
                    <li key={i}>{reason}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                    Verified Customer Strengths
                  </h3>
                  {entity.pros.length === 0 ? (
                    <p className="text-xs text-slate-500">No strong positive theme extracted yet.</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {entity.pros.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400 mb-2">
                    Recurring Pain Points
                  </h3>
                  {entity.cons.length === 0 ? (
                    <p className="text-xs text-slate-500">No recurring negative theme extracted.</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {entity.cons.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Hidden Complaints
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('sentiment')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Inspect all
                </button>
              </div>
              {entity.hiddenComplaints.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No repeated hidden complaints detected in the analysed sample.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {entity.hiddenComplaints.slice(0, 4).map((hc) => (
                    <div key={hc.id} className="py-3 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {hc.topic}
                        </p>
                        <span
                          className={`text-xs font-medium font-mono tabular-nums ${
                            hc.frequencyBand === 'Frequently reported'
                              ? 'text-rose-600 dark:text-rose-400'
                              : hc.frequencyBand === 'Occasionally reported'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {hc.frequencyBand}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{hc.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: TRUST ANALYSIS */}
      {activeTab === 'trust' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Credibility Classification Distribution
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={credibilityChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Reviews" fill="#2563EB" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Star Rating Skew Distribution
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={starDistData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="star" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="reviews" name="Reviews" fill="#334155" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Suspicious Signals Detected
              </h3>
              {entity.suspiciousSignalsDetected.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>No strong coordinated manipulation or burst anomalies detected in this sample.</span>
                </div>
              ) : (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {entity.suspiciousSignalsDetected.map((sig, i) => (
                    <li key={i}>{sig}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Transparent Calculation Methodology
              </h3>
              <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                {entity.methodologySteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: REVIEW INTELLIGENCE */}
      {activeTab === 'reviews' ? (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  'All',
                  'Relatively credible',
                  'Potentially suspicious',
                  'Unverified',
                  'Insufficient information',
                ] as const
              ).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setCredibilityFilter(cls);
                    setReviewPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    credibilityFilter === cls
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <select
                aria-label="Filter reviews by platform"
                value={platformFilter}
                onChange={(e) => {
                  setPlatformFilter(e.target.value);
                  setReviewPage(1);
                }}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="All">All Platforms</option>
                {entity.platforms.map((p) => (
                  <option key={p.platform} value={p.platform}>
                    {p.platform}
                  </option>
                ))}
              </select>

              <input
                type="search"
                aria-label="Search within analysed reviews"
                value={reviewSearch}
                onChange={(e) => {
                  setReviewSearch(e.target.value);
                  setReviewPage(1);
                }}
                placeholder="Search review text..."
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {pagedReviews.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No reviews match the active filter criteria.
              </p>
            ) : (
              pagedReviews.map((rev) => (
                <article key={rev.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {rev.normalizedRating.toFixed(1)}★
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {rev.platform}
                      </span>
                      {rev.authorName ? (
                        <>
                          <span aria-hidden="true">·</span>
                          {rev.authorUri ? (
                            <a
                              href={rev.authorUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              {rev.authorName}
                            </a>
                          ) : (
                            <span>{rev.authorName}</span>
                          )}
                        </>
                      ) : null}
                      {rev.date ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{rev.date}</span>
                        </>
                      ) : null}
                      {rev.verifiedPurchase ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            Source-verified
                          </span>
                        </>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          rev.credibilityClass === 'Relatively credible'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : rev.credibilityClass === 'Potentially suspicious'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {rev.credibilityClass}
                      </span>
                      <span className="text-slate-400">
                        Weight: {rev.credibilityWeight.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    &ldquo;{rev.text}&rdquo;
                  </p>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <strong>Classification rationale:</strong> {rev.explanation}
                  </p>
                </article>
              ))
            )}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>
                Showing {(reviewPage - 1) * pageSize + 1}–
                {Math.min(reviewPage * pageSize, filteredReviews.length)} of {filteredReviews.length} reviews
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={reviewPage <= 1}
                  onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums">
                  {reviewPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={reviewPage >= totalPages}
                  onClick={() => setReviewPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 4: SENTIMENT ANALYSIS & HIDDEN COMPLAINT DETECTOR */}
      {activeTab === 'sentiment' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Positive Sentiment</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {entity.sentiment.positivePct}%
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Negative Sentiment</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400">
                {entity.sentiment.negativePct}%
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Neutral / Mixed</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-700 dark:text-slate-200">
                {entity.sentiment.neutralPct}%
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Durability Index</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-600 dark:text-blue-400">
                {entity.sentiment.durabilityScore}/100
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Hidden Complaint Detector
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Separates frequently repeated problems from occasional or isolated issues masked by overall star averages.
              </p>
            </div>

            {entity.hiddenComplaints.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No repeated complaint patterns surfaced in this dataset.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {entity.hiddenComplaints.map((hc) => (
                  <div key={hc.id} className="py-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {hc.topic}
                      </h3>
                      <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            hc.frequencyBand === 'Frequently reported'
                              ? 'text-rose-600 dark:text-rose-400'
                              : hc.frequencyBand === 'Occasionally reported'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {hc.frequencyBand}
                        </span>
                        <span className="text-slate-400">
                          {hc.reportCount} mention(s) · {hc.sharePct}% of reviews
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{hc.summary}</p>
                    {hc.supportingQuotes.length > 0 ? (
                      <div className="space-y-2 pl-4 border-l border-slate-200 dark:border-slate-800">
                        {hc.supportingQuotes.map((q, i) => (
                          <div key={i} className="text-xs text-slate-600 dark:text-slate-400">
                            <p className="italic">&ldquo;{q.text}&rdquo;</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {q.platform}
                              {q.date ? ` · ${q.date}` : ''}
                              {q.sourceUrl ? (
                                <>
                                  {' · '}
                                  <a
                                    href={q.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    Source link
                                  </a>
                                </>
                              ) : null}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: 'Positive Themes', items: entity.sentiment.positives, tone: 'text-emerald-700 dark:text-emerald-400' },
              { title: 'Negative Themes', items: entity.sentiment.negatives, tone: 'text-rose-700 dark:text-rose-400' },
              { title: 'Neutral / Mixed Feedback', items: entity.sentiment.neutrals, tone: 'text-slate-700 dark:text-slate-300' },
            ].map((col) => (
              <div
                key={col.title}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <h3 className={`text-sm font-bold ${col.tone}`}>{col.title}</h3>
                {col.items.length === 0 ? (
                  <p className="text-xs text-slate-500">None prominently reported.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {col.items.map((item) => (
                      <li key={item.label} className="text-xs space-y-0.5">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.label}{' '}
                          <span className="font-mono tabular-nums text-slate-400">
                            ({item.mentions})
                          </span>
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">{item.detail}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 5: HISTORICAL TRENDS */}
      {activeTab === 'history' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Review Age &amp; Historical Trend Intelligence
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Tracks rating stability, emerging complaints, and suspicious spikes across dated review periods.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: '30d', label: '30d' },
                  { id: '90d', label: '90d' },
                  { id: '6m', label: '6m' },
                  { id: '12m', label: '12m' },
                  { id: 'all', label: 'All History' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setHistoryRange(r.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    historyRange === r.id
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {!historicalView.hasDatedHistory || historicalView.buckets.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No dated historical reviews available for this time window.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                TRUSTMETER AI only calculates historical trend lines when dated review timestamps are present. Try switching to &quot;All History&quot; or uploading a dated CSV dataset.
              </p>
            </div>
          ) : (
            <>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historicalView.buckets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis domain={[1, 5]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="avgPublicRating"
                      name="Public Avg"
                      stroke="#64748B"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="avgTrustRating"
                      name="Credibility-Weighted Avg"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Period</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Reviews</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Public Avg</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Weighted Avg</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Suspicious Share</th>
                      <th className="py-2.5 pl-4 font-semibold">Emerging Complaint</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {historicalView.buckets.map((b) => (
                      <tr key={b.period}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                          {b.label}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {b.reviewCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {b.avgPublicRating.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                          {b.avgTrustRating.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {b.suspiciousSharePct}%
                        </td>
                        <td className="py-2.5 pl-4 text-slate-600 dark:text-slate-400">
                          {b.emergingIssue || 'None prominent'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* TAB 6: PRICE & VALUE */}
      {activeTab === 'price' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Retrieved Price</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(entity.priceValue.priceAmount, entity.priceValue.currency)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {entity.priceValue.priceRetrievedAt
                  ? `Retrieved ${entity.priceValue.priceRetrievedAt}`
                  : 'Price date unavailable'}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Value for Money Score</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-600 dark:text-blue-400">
                {entity.priceValue.valueForMoneyScore !== null
                  ? `${entity.priceValue.valueForMoneyScore}/100`
                  : 'N/A'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {entity.priceValue.comparisonTag || 'Trust & durability weighted'}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Durability Score</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {entity.sentiment.durabilityScore}/100
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Long-term reliability cue</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Experience Consistency</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {entity.priceValue.consistencyScore}/100
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Cross-platform alignment</p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Price-to-Trust Assessment
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {entity.priceValue.valueVerdict} {entity.sentiment.durabilityFeedback}
            </p>
            {priceComparisonData.length > 0 ? (
              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priceComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="TrustScore" name="Trust Score (0-100)" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="ValueScore" name="Value for Money (0-100)" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* TAB 7: PLATFORM COMPARISON */}
      {activeTab === 'platforms' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Cross-Platform Verification Dashboard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Each platform is evaluated independently with its own reliability weight and sample size before generating a combined estimate.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={confirmedPlatformMatch}
                onChange={(e) => setConfirmedPlatformMatch(e.target.checked)}
              />
              <span>Confirm matched platforms represent the same entity</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {entity.platforms.map((plat) => (
              <div
                key={plat.platform}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {plat.platform}
                  </h3>
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    Rel. weight {plat.reliabilityWeight.toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <p className="text-[11px] text-slate-500">Displayed</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-slate-800 dark:text-slate-200">
                      {plat.publicRating.toFixed(2)}/5
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Platform Trust Est.</p>
                    <p className="font-mono tabular-nums text-xl font-bold text-blue-600 dark:text-blue-400">
                      {plat.trustAdjustedRating !== null
                        ? `${plat.trustAdjustedRating.toFixed(2)}/5`
                        : 'Low N'}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {plat.discrepancyNote}
                </p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {plat.sampleSize} analysed · Retrieved {plat.retrievalDate}
                </p>
              </div>
            ))}
          </div>

          {platformChartData.length > 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                Displayed Rating vs Platform Trust Estimate
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={platformChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="platform" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Public" fill="#64748B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="TrustAdjusted" name="Trust-Adjusted" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 8: ALTERNATIVES */}
      {activeTab === 'alternatives' ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Ranked Alternatives in {entity.category}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Compare trust-adjusted scores, durability, and price side-by-side before deciding.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCompare}
              className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
            >
              Open Comparison Matrix
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {alternatives.map((alt) => (
              <div
                key={alt.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {alt.subcategory} · {alt.confidenceLevel} confidence ·{' '}
                    {formatCurrency(alt.priceValue.priceAmount, alt.priceValue.currency)}
                  </p>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {alt.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{alt.description}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="font-mono tabular-nums text-xs">
                    <span className="text-slate-500">Public {alt.publicRating.toFixed(2)}</span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">→</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      Trust {alt.trustAdjustedRating !== null ? alt.trustAdjustedRating.toFixed(2) : 'N/A'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleCompare(alt)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectEntity(alt)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 9: SOURCES & EVIDENCE */}
      {activeTab === 'sources' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Source Attribution &amp; Data Coverage Audit
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Source Platform</th>
                    <th className="py-2.5 px-4 font-semibold">Origin Type</th>
                    <th className="py-2.5 px-4 font-semibold">Retrieval Date</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Reviews</th>
                    <th className="py-2.5 px-4 font-semibold">Status &amp; Coverage</th>
                    <th className="py-2.5 pl-4 font-semibold">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {entity.evidenceSources.map((src, i) => (
                    <tr key={`${src.platform}-${i}`}>
                      <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                        {src.platform}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {formatOriginLabel(src.dataOrigin)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {src.retrievalDate}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {src.available ? src.reviewCount : '—'}
                      </td>
                      <td className="py-3 px-4">
                        {src.available ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            Available · {src.dataCoverage}
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400">
                            Unavailable · {src.unavailableReason || 'Access restricted'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-4">
                        {src.sourceUrl ? (
                          <a
                            href={src.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <span>Open</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">Dataset / Local</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Limitations &amp; Ethical Safeguards
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 list-disc pl-5">
              {entity.limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
