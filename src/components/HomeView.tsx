import {
  ArrowRight,
  FileSpreadsheet,
  Globe,
  Link2,
  Loader2,
  PenLine,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { SAMPLE_CSV_TEMPLATE } from '../lib/benchmarkEntities';
import { parseCsvReviews } from '../lib/trustEngine';
import type {
  EntityAnalysis,
  EntityCategory,
  RawReview,
  ShortlistDoc,
} from '../lib/types';
import { EntityThumbnail, formatCurrency, formatOriginLabel } from './ErrorBoundary';

type InputMode = 'search' | 'url' | 'upload' | 'manual';

interface HomeViewProps {
  entities: EntityAnalysis[];
  recentAnalyses: EntityAnalysis[];
  shortlists: ShortlistDoc[];
  onSelectEntity: (entity: EntityAnalysis) => void;
  onAnalysisCreated: (entity: EntityAnalysis) => void;
  onOpenShortlistEngine: (category?: EntityCategory) => void;
  onOpenLocations: () => void;
  onOpenWorkspace: () => void;
  onOpenAssistant: () => void;
}

const CATEGORY_SHORTCUTS: Array<{
  label: string;
  category: EntityCategory;
  subcategory: string;
  examples: string;
}> = [
  { label: 'Smartphones', category: 'Products', subcategory: 'Smartphones', examples: 'Battery, camera & thermal durability' },
  { label: 'Laptops', category: 'Products', subcategory: 'Laptops', examples: 'Hinges, displays & long-term wear' },
  { label: 'Audio & Electronics', category: 'Products', subcategory: 'Electronics', examples: 'ANC, pairing & cushion longevity' },
  { label: 'Cafes & Restaurants', category: 'Locations', subcategory: 'Cafes', examples: 'Hygiene, wait time & menu clarity' },
  { label: 'Hotels & Resorts', category: 'Locations', subcategory: 'Hotels', examples: 'Hidden fees, rooms & check-in' },
  { label: 'Hospitals & Clinics', category: 'Locations', subcategory: 'Hospitals', examples: 'Admin clarity, wait time & billing' },
  { label: 'Software & SaaS', category: 'Digital Services', subcategory: 'Software', examples: 'Uptime, support & billing terms' },
];

export function HomeView({
  entities,
  recentAnalyses,
  shortlists,
  onSelectEntity,
  onAnalysisCreated,
  onOpenShortlistEngine,
  onOpenLocations,
  onOpenWorkspace,
  onOpenAssistant,
}: HomeViewProps) {
  const [mode, setMode] = useState<InputMode>('search');
  const [queryText, setQueryText] = useState('');
  const [categoryHint, setCategoryHint] = useState<'Auto' | EntityCategory>('Auto');
  const [showAutocomplete, setShowAutocomplete] = useState(false);

  // URL mode state
  const [urlEntityName, setUrlEntityName] = useState('');
  const [urlInputs, setUrlInputs] = useState<string[]>(['', '']);

  // Upload mode state
  const [uploadEntityName, setUploadEntityName] = useState('');
  const [uploadCategory, setUploadCategory] = useState<EntityCategory>('Products');
  const [uploadPrice, setUploadPrice] = useState('');
  const [uploadedReviews, setUploadedReviews] = useState<RawReview[]>([]);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  // Manual mode state
  const [manualName, setManualName] = useState('');
  const [manualCategory, setManualCategory] = useState<EntityCategory>('Products');
  const [manualPrice, setManualPrice] = useState('');
  const [manualRows, setManualRows] = useState<
    Array<{ platform: string; rating: number; date: string; verified: boolean; text: string }>
  >([
    { platform: 'Amazon', rating: 5, date: '2026-10-12', verified: true, text: '' },
    { platform: 'Flipkart', rating: 4, date: '2026-11-01', verified: true, text: '' },
  ]);

  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const autocompleteMatches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (q.length < 1) return entities.slice(0, 5);
    return entities
      .filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.subcategory.toLowerCase().includes(q) ||
          e.brandOrArea.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [entities, queryText]);

  const displayedTrending = useMemo(() => {
    if (selectedCategoryFilter === 'All') return entities;
    return entities.filter(
      (e) =>
        e.category === selectedCategoryFilter ||
        e.subcategory.toLowerCase() === selectedCategoryFilter.toLowerCase()
    );
  }, [entities, selectedCategoryFilter]);

  async function handleLiveSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = queryText.trim();
    if (!trimmed) {
      setError('Enter a product, restaurant, hotel, app, or service name to analyse.');
      return;
    }

    // If exact match with an already loaded benchmark/entity, let user open immediately OR run live web research
    const exactMatch = entities.find((item) => item.name.toLowerCase() === trimmed.toLowerCase());
    if (exactMatch) {
      onSelectEntity(exactMatch);
      return;
    }

    setLoading(true);
    setError(null);
    setShowAutocomplete(false);
    try {
      const res = await fetch('/api/analyze/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, categoryHint }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Live web analysis failed.');
      onAnalysisCreated(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete live web search.');
    } finally {
      setLoading(false);
    }
  }

  async function handleUrlAnalysis(e: React.FormEvent) {
    e.preventDefault();
    const validUrls = urlInputs.map((u) => u.trim()).filter(Boolean);
    if (!urlEntityName.trim() || validUrls.length === 0) {
      setError('Provide an entity name and at least one public product or review page URL.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/analyze/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: urlEntityName.trim(),
          categoryHint,
          urls: validUrls,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Public URL inspection failed.');
      onAnalysisCreated(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect submitted URLs.');
    } finally {
      setLoading(false);
    }
  }

  async function handleFileSelect(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      let reviews: RawReview[] = [];
      if (ext === 'csv' || ext === 'txt') {
        const text = await file.text();
        reviews = parseCsvReviews(text, 'CSV Upload');
      } else if (ext === 'xlsx') {
        const rows = await readSheet(file);
        const csvText = rows
          .map((row) =>
            row
              .map((cell) => {
                if (cell === null || cell === undefined) return '';
                const str =
                  cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell);
                return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
              })
              .join(',')
          )
          .join('\n');
        reviews = parseCsvReviews(csvText, 'Excel Upload');
      } else {
        throw new Error('Unsupported file type. Upload a .csv or .xlsx review dataset.');
      }

      if (reviews.length === 0) {
        throw new Error('No review rows found. Include columns such as platform, rating, date, and review.');
      }
      setUploadedReviews(reviews);
      setUploadedFileName(file.name);
      if (!uploadEntityName.trim()) {
        setUploadEntityName(file.name.replace(/\.(csv|xlsx|xls|txt)$/i, '').replace(/[_-]+/g, ' '));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse uploaded file.');
    }
  }

  function loadSampleCsvDataset() {
    const parsed = parseCsvReviews(SAMPLE_CSV_TEMPLATE, 'CSV Upload');
    setUploadedReviews(parsed);
    setUploadedFileName('sample_multiplatform_smartphone_reviews.csv');
    setUploadEntityName('ApexWave S7 5G (Uploaded CSV Audit)');
    setUploadCategory('Products');
    setUploadPrice('23499');
    setError(null);
  }

  async function submitDataset(
    name: string,
    category: EntityCategory,
    priceRaw: string,
    reviews: RawReview[],
    dataOrigin: 'csv_upload' | 'manual_input'
  ) {
    if (!name.trim()) {
      setError('Enter a name for the product, business, or service being evaluated.');
      return;
    }
    if (reviews.length === 0) {
      setError('Add at least one review before running authenticity analysis.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const numericPrice = priceRaw.trim() ? Number(priceRaw.replace(/[^0-9.]/g, '')) : null;
      const res = await fetch('/api/analyze/dataset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category,
          subcategory: category === 'Locations' ? 'Local Business' : category === 'Digital Services' ? 'Software' : 'Consumer Goods',
          dataOrigin,
          priceAmount: numericPrice && numericPrice > 0 ? numericPrice : null,
          currency: 'INR',
          reviews,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Dataset analysis failed.');
      onAnalysisCreated(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyse dataset.');
    } finally {
      setLoading(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validReviews: RawReview[] = manualRows
      .filter((r) => r.text.trim().length > 0)
      .map((r, i) => ({
        id: `man-${i + 1}`,
        platform: r.platform || 'Manual Input',
        rating: r.rating,
        date: r.date || undefined,
        verifiedPurchase: r.verified,
        text: r.text.trim(),
      }));

    if (validReviews.length === 0) {
      setError('Write at least one review comment to evaluate.');
      return;
    }
    await submitDataset(manualName, manualCategory, manualPrice, validReviews, 'manual_input');
  }

  return (
    <div className="space-y-16 pb-16">
      {/* Hero & Universal Search Workbench */}
      <section className="pt-12 sm:pt-16">
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <p className="text-xs font-semibold tracking-wider text-blue-600 dark:text-blue-400">
            DON&apos;T TRUST THE STARS. TRUST THE EVIDENCE.
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            ARE THOSE 5 STARS REALLY TRUSTWORTHY?
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Discover the truth behind online ratings. Analyse reviews, uncover suspicious patterns
            and shortlist what is actually worth trusting.
          </p>
        </div>

        {/* Universal Input Card (Single Elevation) */}
        <div className="max-w-4xl mx-auto mt-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7">
          {/* Interactive Mode Switcher */}
          <div
            role="tablist"
            aria-label="Analysis input method"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl mb-6"
          >
            {(
              [
                { id: 'search', label: 'Entity Search', icon: Search },
                { id: 'url', label: 'Multi-URL Check', icon: Link2 },
                { id: 'upload', label: 'CSV / Excel Upload', icon: FileSpreadsheet },
                { id: 'manual', label: 'Manual Reviews', icon: PenLine },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMode(tab.id);
                    setError(null);
                  }}
                  className={`flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* MODE 1: Entity Search */}
          {mode === 'search' ? (
            <form onSubmit={handleLiveSearch} className="space-y-4">
              <div className="relative flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <label htmlFor="universal-search-input" className="sr-only">
                    Search any product, restaurant, hotel, hospital, app, or service
                  </label>
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="universal-search-input"
                    type="text"
                    value={queryText}
                    onFocus={() => setShowAutocomplete(true)}
                    onBlur={() => setTimeout(() => setShowAutocomplete(false), 180)}
                    onChange={(e) => {
                      setQueryText(e.target.value);
                      setShowAutocomplete(true);
                    }}
                    placeholder="Search smartphone, laptop, restaurant, hotel, clinic, or app..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />

                  {showAutocomplete && autocompleteMatches.length > 0 ? (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden">
                      <div className="px-3.5 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                        Instant Evidence Benchmarks (or press Analyse for live web grounding)
                      </div>
                      {autocompleteMatches.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseDown={() => onSelectEntity(item)}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-900 flex items-center justify-between gap-4 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {item.category} · {item.subcategory} · {item.brandOrArea}
                            </p>
                          </div>
                          <div className="text-right font-mono tabular-nums text-xs shrink-0">
                            <span className="text-slate-400">{item.publicRating.toFixed(1)}★</span>
                            <span className="mx-1.5 text-slate-300 dark:text-slate-700">→</span>
                            <span className="font-semibold text-blue-600 dark:text-blue-400">
                              {item.trustAdjustedRating !== null
                                ? `${item.trustAdjustedRating.toFixed(2)}`
                                : 'N/A'}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <label htmlFor="category-hint-select" className="sr-only">
                  Entity Category
                </label>
                <select
                  id="category-hint-select"
                  value={categoryHint}
                  onChange={(e) => setCategoryHint(e.target.value as 'Auto' | EntityCategory)}
                  className="px-3.5 py-3 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Auto">Auto-Detect</option>
                  <option value="Products">Products</option>
                  <option value="Locations">Locations</option>
                  <option value="Digital Services">Digital Services</option>
                </select>

                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>{loading ? 'Analysing...' : 'Analyse Evidence'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Runs live Gemini web grounding for new queries, or opens an audited benchmark instantly. Trust-adjusted scores are statistical estimates, never absolute proof of authenticity.
              </p>
            </form>
          ) : null}

          {/* MODE 2: Multi-URL Inspection */}
          {mode === 'url' ? (
            <form onSubmit={handleUrlAnalysis} className="space-y-4">
              <div>
                <label htmlFor="url-entity-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Product or Business Name (for cross-platform entity matching)
                </label>
                <input
                  id="url-entity-name"
                  type="text"
                  value={urlEntityName}
                  onChange={(e) => setUrlEntityName(e.target.value)}
                  placeholder="e.g. Sony WH-1000XM5 or Blue Tokai Coffee Roasters"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Public Product or Review URLs (up to 6 sources; paywalled or CAPTCHA-gated pages are marked unavailable)
                </span>
                {urlInputs.map((u, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="url"
                      aria-label={`Public source URL ${idx + 1}`}
                      value={u}
                      onChange={(e) => {
                        const copy = [...urlInputs];
                        copy[idx] = e.target.value;
                        setUrlInputs(copy);
                      }}
                      placeholder={`https://platform-${idx + 1}.com/product-or-place`}
                      className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    {urlInputs.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remove URL ${idx + 1}`}
                        onClick={() => setUrlInputs(urlInputs.filter((_, i) => i !== idx))}
                        className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {urlInputs.length < 6 ? (
                  <button
                    type="button"
                    onClick={() => setUrlInputs([...urlInputs, ''])}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add another platform URL
                  </button>
                ) : <span />}
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                  <span>{loading ? 'Inspecting URLs...' : 'Run Cross-Platform Inspection'}</span>
                </button>
              </div>
            </form>
          ) : null}

          {/* MODE 3: CSV / Excel Dataset Upload */}
          {mode === 'upload' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label htmlFor="upload-entity-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Entity Name
                  </label>
                  <input
                    id="upload-entity-name"
                    type="text"
                    value={uploadEntityName}
                    onChange={(e) => setUploadEntityName(e.target.value)}
                    placeholder="e.g. ApexWave S7 5G"
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="upload-category" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    id="upload-category"
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as EntityCategory)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Products">Products</option>
                    <option value="Locations">Locations</option>
                    <option value="Digital Services">Digital Services</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="upload-price" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Price in INR (Optional)
                  </label>
                  <input
                    id="upload-price"
                    type="number"
                    min="0"
                    value={uploadPrice}
                    onChange={(e) => setUploadPrice(e.target.value)}
                    placeholder="23499"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="space-y-1 text-center sm:text-left">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {uploadedFileName
                      ? `${uploadedFileName} (${uploadedReviews.length} reviews ready)`
                      : 'Upload .csv, .xlsx, or .xls review dataset'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Expected columns: platform, rating, date, verified, author, review
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="cursor-pointer px-4 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose File</span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls,.txt"
                      className="sr-only"
                      onChange={(e) => void handleFileSelect(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={loadSampleCsvDataset}
                    className="px-3.5 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                  >
                    Load Sample Multi-Platform CSV
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={loading || uploadedReviews.length === 0}
                  onClick={() =>
                    void submitDataset(
                      uploadEntityName,
                      uploadCategory,
                      uploadPrice,
                      uploadedReviews,
                      'csv_upload'
                    )
                  }
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  <span>{loading ? 'Running Trust Engine...' : 'Run Authenticity Analysis'}</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* MODE 4: Manual Review Input */}
          {mode === 'manual' ? (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="manual-entity-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Entity Name
                  </label>
                  <input
                    id="manual-entity-name"
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="e.g. Harbor Bistro or AeroPods"
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="manual-category" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    id="manual-category"
                    value={manualCategory}
                    onChange={(e) => setManualCategory(e.target.value as EntityCategory)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="Products">Products</option>
                    <option value="Locations">Locations</option>
                    <option value="Digital Services">Digital Services</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="manual-price" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Price in INR (Optional)
                  </label>
                  <input
                    id="manual-price"
                    type="number"
                    min="0"
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    placeholder="1999"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {manualRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Review ${idx + 1} platform`}
                        value={row.platform}
                        onChange={(e) => {
                          const next = [...manualRows];
                          next[idx] = { ...next[idx], platform: e.target.value };
                          setManualRows(next);
                        }}
                        placeholder="Platform"
                        className="w-32 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                      />
                      <select
                        aria-label={`Review ${idx + 1} star rating`}
                        value={row.rating}
                        onChange={(e) => {
                          const next = [...manualRows];
                          next[idx] = { ...next[idx], rating: Number(e.target.value) };
                          setManualRows(next);
                        }}
                        className="px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                      >
                        {[5, 4, 3, 2, 1].map((s) => (
                          <option key={s} value={s}>
                            {s} Stars
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        aria-label={`Review ${idx + 1} date`}
                        value={row.date}
                        onChange={(e) => {
                          const next = [...manualRows];
                          next[idx] = { ...next[idx], date: e.target.value };
                          setManualRows(next);
                        }}
                        className="px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                        <input
                          type="checkbox"
                          checked={row.verified}
                          onChange={(e) => {
                            const next = [...manualRows];
                            next[idx] = { ...next[idx], verified: e.target.checked };
                            setManualRows(next);
                          }}
                        />
                        Verified
                      </label>
                      {manualRows.length > 1 ? (
                        <button
                          type="button"
                          aria-label={`Delete manual review ${idx + 1}`}
                          onClick={() => setManualRows(manualRows.filter((_, i) => i !== idx))}
                          className="ml-auto text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <textarea
                      rows={2}
                      aria-label={`Review ${idx + 1} text`}
                      value={row.text}
                      onChange={(e) => {
                        const next = [...manualRows];
                        next[idx] = { ...next[idx], text: e.target.value };
                        setManualRows(next);
                      }}
                      placeholder="Paste or type a real customer review..."
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setManualRows([
                      ...manualRows,
                      { platform: 'Google Maps', rating: 4, date: '2026-11-15', verified: false, text: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add another review row
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center gap-2"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenLine className="w-4 h-4" />}
                  <span>{loading ? 'Analysing...' : 'Analyse Manual Reviews'}</span>
                </button>
              </div>
            </form>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="mt-4 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          ) : null}
        </div>

        {/* Category Shortcuts */}
        <div className="max-w-7xl mx-auto mt-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Explore by Category
            </h2>
            <div className="flex items-center gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={() => onOpenShortlistEngine()}
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open Smart Shortlister
              </button>
              <button
                type="button"
                onClick={onOpenLocations}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:underline"
              >
                Location Map Intelligence
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {CATEGORY_SHORTCUTS.map((cat) => {
              const isSelected = selectedCategoryFilter === cat.subcategory;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() =>
                    setSelectedCategoryFilter((prev) =>
                      prev === cat.subcategory ? 'All' : cat.subcategory
                    )
                  }
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {cat.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {cat.examples}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Trending & Audited Entities */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Audited Reference Benchmarks &amp; Live Analyses
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Every card separates the displayed Public Rating from the evidence-weighted Trust-Adjusted estimate.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            {(['All', 'Products', 'Locations', 'Digital Services'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedCategoryFilter === cat
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayedTrending.map((entity) => {
            const delta =
              entity.trustAdjustedRating !== null
                ? entity.trustAdjustedRating - entity.publicRating
                : null;
            return (
              <article
                key={entity.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <EntityThumbnail
                  src={entity.imageUrl}
                  alt={entity.name}
                  category={entity.category}
                  className="w-full h-36"
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {entity.subcategory} · {formatOriginLabel(entity.dataOrigin)}
                    </p>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {entity.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {entity.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Public Rating</p>
                        <p className="font-mono tabular-nums text-lg font-semibold text-slate-700 dark:text-slate-300">
                          {entity.publicRating.toFixed(2)}
                          <span className="text-xs font-normal text-slate-400"> / 5</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Trust-Adjusted</p>
                        <p
                          className={`font-mono tabular-nums text-lg font-bold ${
                            entity.trustAdjustedRating === null
                              ? 'text-slate-500'
                              : delta !== null && delta <= -0.35
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {entity.trustAdjustedRating !== null
                            ? entity.trustAdjustedRating.toFixed(2)
                            : 'N/A'}
                          {entity.trustAdjustedRating !== null ? (
                            <span className="text-xs font-normal text-slate-400"> / 5</span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>{entity.confidenceLevel} conf · {entity.totalReviewsAnalysed} rev</span>
                      <span>{formatCurrency(entity.priceValue.priceAmount, entity.priceValue.currency)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectEntity(entity)}
                      className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Inspect Evidence</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recently Analysed + Saved Shortlists Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Recently Analysed
            </h2>
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              View full history
            </button>
          </div>
          {recentAnalyses.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              Entities you inspect, search via live web grounding, or upload via CSV/Excel appear here automatically.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentAnalyses.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectEntity(item)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.category} · {formatOriginLabel(item.dataOrigin)} · {item.retrievalDate}
                    </p>
                  </div>
                  <div className="font-mono tabular-nums text-xs text-right shrink-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.trustAdjustedRating !== null
                        ? `${item.trustAdjustedRating.toFixed(2)} Trust`
                        : 'Insufficient Data'}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {item.publicRating.toFixed(2)} Public
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Saved Shortlists Preview
            </h2>
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Manage shortlists
            </button>
          </div>
          {shortlists.length === 0 ? (
            <div className="py-4 space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Save trusted options into custom decision lists like &quot;My Next Smartphone&quot; or &quot;Restaurants to Visit&quot;.
              </p>
              <button
                type="button"
                onClick={() => onOpenShortlistEngine()}
                className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
              >
                Build a Smart Shortlist
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {shortlists.slice(0, 4).map((list) => (
                <button
                  key={list.id}
                  type="button"
                  onClick={onOpenWorkspace}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {list.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {list.category} · {list.items.length} saved option{list.items.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How TrustMeter Works (3-Step Mechanism-to-Outcome) */}
      <section className="border-t border-slate-200 dark:border-slate-800 pt-12 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              How TRUSTMETER AI Evaluates Evidence
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Transparent statistical weighting — never deleting reviews silently or claiming unproven fraud.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAssistant}
            className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
          >
            <span>Ask the AI Decision Assistant</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              num: '01.',
              title: 'Multi-Platform Evidence Collection',
              body: 'Normalizes ratings across permitted sources, live web grounding, Google Places, and uploaded CSV/Excel datasets — recording retrieval dates and reporting unavailable sources honestly.',
            },
            {
              num: '02.',
              title: '5-Signal Authenticity & Bayesian Scoring',
              body: 'Inspects linguistic boilerplate, 48-hour burst spikes, cross-platform duplicates, rating-text mismatches, and first-hand specificity, applying credibility weights and Bayesian small-sample smoothing.',
            },
            {
              num: '03.',
              title: 'Hidden Complaints & Smart Shortlisting',
              body: 'Separates frequent durability or billing defects from isolated complaints, computes price-to-trust value, and ranks top options with auditable "Why Shortlist This?" explanations.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2.5"
            >
              <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                {step.num}
              </p>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {step.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
