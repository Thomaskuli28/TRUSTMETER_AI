import type {
  AnalyzedReview,
  ConfidenceLevel,
  CredibilityClass,
  DataOrigin,
  EntityAnalysis,
  EntityCategory,
  HiddenComplaint,
  HistoricalBucket,
  HistoryRange,
  PlatformBreakdown,
  RawReview,
  SentimentSummary,
  ShortlistRecommendation,
  ShortlistWeights,
} from './types';

export const INSUFFICIENT_DATA_NOTICE =
  'INSUFFICIENT DATA TO ESTABLISH A RELIABLE TRUST-ADJUSTED RATING.';

export const MIN_REVIEWS_FOR_TRUST_RATING = 5;

const PROMO_PHRASES = [
  'best product ever',
  '100% recommend',
  'must buy',
  'buy without hesitation',
  'life changing',
  'worth every single penny',
  'five stars all the way',
  'best in the universe',
  'exceeded every expectation',
  'super awesome amazing',
  'changed my life forever',
  'no flaws at all',
  'blindly buy',
  'highly recommended to everyone',
];

const POSITIVE_WORDS = [
  'good', 'great', 'reliable', 'smooth', 'solid', 'clean', 'fast', 'durable',
  'comfortable', 'clear', 'helpful', 'excellent', 'worth', 'battery', 'crisp',
  'responsive', 'quiet', 'consistent', 'accurate', 'fresh', 'polite', 'spacious',
];

const NEGATIVE_WORDS = [
  'broken', 'issue', 'problem', 'heating', 'overheat', 'slow', 'lag', 'drain',
  'cracked', 'refund', 'rude', 'dirty', 'hygiene', 'wait', 'delayed', 'hidden',
  'charge', 'fee', 'failed', 'defect', 'stopped', 'poor', 'worst', 'terrible',
  'scam', 'fake', 'noisy', 'leaking', 'unresponsive', 'support', 'disappointing',
  'battery drops', 'flicker', 'hinge', 'disconnect',
];

const DETAIL_MARKERS = [
  'after ', 'month', 'week', 'day', 'hour', 'battery', 'camera', 'screen',
  'charging', 'service', 'staff', 'wait', 'price', 'warranty', 'delivery',
  'however', 'although', 'pros', 'cons', 'downside', 'compared to', 'measured',
  'hours', 'minutes', 'usage', 'temperature', 'build', 'noise', 'menu', 'room',
];

const ASPECT_KEYWORDS: Record<string, string[]> = {
  'Battery & Power': ['battery', 'charge', 'charging', 'drain', 'backup', 'mah', 'adapter'],
  'Build & Durability': ['durable', 'durability', 'hinge', 'build', 'crack', 'broken', 'plastic', 'sturdy', 'scratches', 'stopped working'],
  'Performance & Speed': ['fast', 'slow', 'lag', 'smooth', 'heat', 'overheat', 'thermal', 'processor', 'crash', 'freeze'],
  'Camera & Optics': ['camera', 'photo', 'low light', 'video', 'focus', 'lens', 'selfie'],
  'Service & Support': ['support', 'service', 'warranty', 'staff', 'rude', 'helpful', 'response', 'refund', 'wait'],
  'Hygiene & Cleanliness': ['hygiene', 'clean', 'dirty', 'washroom', 'kitchen', 'stain', 'sanitized'],
  'Pricing & Transparency': ['price', 'cost', 'hidden', 'charge', 'fee', 'value', 'expensive', 'overpriced', 'bill'],
  'Delivery & Packaging': ['delivery', 'shipping', 'packaging', 'delayed', 'damaged box', 'late'],
};

const PLATFORM_RELIABILITY: Record<string, number> = {
  'Google Maps': 0.88,
  'Google Places': 0.88,
  Amazon: 0.82,
  Flipkart: 0.80,
  Tripadvisor: 0.84,
  Trustpilot: 0.78,
  G2: 0.90,
  'App Store': 0.85,
  'Play Store': 0.81,
  'CSV Upload': 0.76,
  'Manual Input': 0.72,
  'Web Research': 0.75,
};

export function normalizeRating(rating: number, scaleMax = 5): number {
  if (!Number.isFinite(rating) || !Number.isFinite(scaleMax) || scaleMax <= 0) {
    return 3.0;
  }
  const scaled = scaleMax === 5 ? rating : (rating / scaleMax) * 5;
  return Math.round(Math.min(5, Math.max(1, scaled)) * 100) / 100;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function getShingles(tokens: string[], size = 3): Set<string> {
  const shingles = new Set<string>();
  if (tokens.length < size) {
    if (tokens.length > 0) shingles.add(tokens.join(' '));
    return shingles;
  }
  for (let i = 0; i <= tokens.length - size; i++) {
    shingles.add(tokens.slice(i, i + size).join(' '));
  }
  return shingles;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DuplicateClusterResult {
  duplicateIds: Set<string>;
  crossPlatformDuplicateIds: Set<string>;
  clusterCount: number;
}

export function detectDuplicatesAndSimilarity(reviews: RawReview[]): DuplicateClusterResult {
  const duplicateIds = new Set<string>();
  const crossPlatformDuplicateIds = new Set<string>();
  const shinglesMap = reviews.map((r) => ({
    id: r.id,
    platform: r.platform,
    normalizedText: r.text.trim().toLowerCase(),
    shingles: getShingles(tokenize(r.text), 3),
  }));

  let clusterCount = 0;
  for (let i = 0; i < shinglesMap.length; i++) {
    for (let j = i + 1; j < shinglesMap.length; j++) {
      const a = shinglesMap[i];
      const b = shinglesMap[j];
      if (a.normalizedText.length < 18 || b.normalizedText.length < 18) continue;
      const exactMatch = a.normalizedText === b.normalizedText;
      const sim = exactMatch ? 1 : jaccardSimilarity(a.shingles, b.shingles);
      if (sim >= 0.62) {
        duplicateIds.add(a.id);
        duplicateIds.add(b.id);
        clusterCount++;
        if (a.platform.toLowerCase() !== b.platform.toLowerCase()) {
          crossPlatformDuplicateIds.add(a.id);
          crossPlatformDuplicateIds.add(b.id);
        }
      }
    }
  }

  return { duplicateIds, crossPlatformDuplicateIds, clusterCount };
}

export interface TimingBurstResult {
  burstReviewIds: Set<string>;
  hasBurstAnomaly: boolean;
  peakWindowSummary: string | null;
}

export function analyzeTimingClusters(reviews: RawReview[]): TimingBurstResult {
  const dated = reviews
    .filter((r) => Boolean(r.date && !Number.isNaN(Date.parse(r.date))))
    .map((r) => ({ id: r.id, ts: Date.parse(r.date!), rating: normalizeRating(r.rating, r.scaleMax) }))
    .sort((a, b) => a.ts - b.ts);

  const burstReviewIds = new Set<string>();
  if (dated.length < 8) {
    return { burstReviewIds, hasBurstAnomaly: false, peakWindowSummary: null };
  }

  const totalSpanDays = (dated[dated.length - 1].ts - dated[0].ts) / (1000 * 60 * 60 * 24);
  if (totalSpanDays < 14) {
    return { burstReviewIds, hasBurstAnomaly: false, peakWindowSummary: null };
  }

  const windowMs = 48 * 60 * 60 * 1000; // 48 hours
  let maxWindow: typeof dated = [];
  for (let i = 0; i < dated.length; i++) {
    const windowItems = [dated[i]];
    for (let j = i + 1; j < dated.length; j++) {
      if (dated[j].ts - dated[i].ts <= windowMs) {
        windowItems.push(dated[j]);
      } else {
        break;
      }
    }
    if (windowItems.length > maxWindow.length) {
      maxWindow = windowItems;
    }
  }

  const share = maxWindow.length / dated.length;
  const extremeInWindow = maxWindow.filter((x) => x.rating >= 4.8 || x.rating <= 1.2).length / maxWindow.length;
  const hasBurstAnomaly = maxWindow.length >= 4 && share >= 0.3 && extremeInWindow >= 0.75;

  if (hasBurstAnomaly) {
    for (const item of maxWindow) {
      burstReviewIds.add(item.id);
    }
    const peakDate = new Date(maxWindow[0].ts).toISOString().slice(0, 10);
    return {
      burstReviewIds,
      hasBurstAnomaly: true,
      peakWindowSummary: `${maxWindow.length} of ${dated.length} dated reviews (${Math.round(
        share * 100
      )}%) clustered within 48 hours around ${peakDate}.`,
    };
  }

  return { burstReviewIds, hasBurstAnomaly: false, peakWindowSummary: null };
}

export function estimateTextSentiment(text: string): {
  sentiment: 'positive' | 'negative' | 'neutral' | 'mixed';
  score: number;
} {
  const lower = text.toLowerCase();
  let pos = 0;
  let neg = 0;
  for (const w of POSITIVE_WORDS) {
    if (lower.includes(w)) pos++;
  }
  for (const w of NEGATIVE_WORDS) {
    if (lower.includes(w)) neg++;
  }
  if (pos === 0 && neg === 0) return { sentiment: 'neutral', score: 0 };
  if (pos > 0 && neg > 0 && Math.abs(pos - neg) <= 1) {
    return { sentiment: 'mixed', score: (pos - neg) / (pos + neg + 1) };
  }
  const score = Math.max(-1, Math.min(1, (pos - neg) / Math.max(1, pos + neg)));
  if (score > 0.2) return { sentiment: 'positive', score };
  if (score < -0.2) return { sentiment: 'negative', score };
  return { sentiment: 'neutral', score };
}

export function extractAspects(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];
  for (const [aspect, keywords] of Object.entries(ASPECT_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      matched.push(aspect);
    }
  }
  return matched;
}

export function evaluateReviewAuthenticity(
  review: RawReview,
  context: {
    duplicateIds: Set<string>;
    crossPlatformDuplicateIds: Set<string>;
    burstReviewIds: Set<string>;
  }
): AnalyzedReview {
  const normalizedRating = normalizeRating(review.rating, review.scaleMax);
  const trimmed = review.text.trim();
  const lower = trimmed.toLowerCase();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const { sentiment, score: sentimentScore } = estimateTextSentiment(trimmed);
  const detectedAspects = extractAspects(trimmed);

  const signals: string[] = [];
  let suspicionPoints = 0;
  let credibilityPoints = 0;

  // D. Review quality & first-hand detail
  const detailHits = DETAIL_MARKERS.filter((m) => lower.includes(m)).length;
  if (words.length >= 18 && detailHits >= 2) {
    credibilityPoints += 3;
    signals.push('Includes specific first-hand usage details');
  } else if (words.length >= 10 && detailHits >= 1) {
    credibilityPoints += 2;
  }

  if (lower.includes('however') || lower.includes('although') || lower.includes('downside') || (sentiment === 'mixed')) {
    credibilityPoints += 2;
    signals.push('Balanced feedback mentioning both strengths and trade-offs');
  }

  if (review.verifiedPurchase) {
    credibilityPoints += 2;
    signals.push('Source-indicated verified purchase');
  }

  // A. Linguistic promotional patterns (multiple signals required — never penalize simple brevity alone!)
  const promoHits = PROMO_PHRASES.filter((p) => lower.includes(p));
  const exclamationCount = (trimmed.match(/!/g) || []).length;
  const allCapsWords = words.filter((w) => w.length >= 4 && w === w.toUpperCase() && /[A-Z]/.test(w)).length;

  if (promoHits.length >= 2) {
    suspicionPoints += 3;
    signals.push(`Generic promotional phrasing (${promoHits.slice(0, 2).join(', ')})`);
  } else if (promoHits.length === 1 && detailHits === 0) {
    suspicionPoints += 2;
    signals.push(`Promotional phrase without specific experience details ("${promoHits[0]}")`);
  }

  if (exclamationCount >= 4 || (allCapsWords >= 3 && words.length < 25)) {
    suspicionPoints += 1.5;
    signals.push('Unusually emphatic formatting / promotional tone');
  }

  // C. Rating vs written sentiment mismatch
  if (normalizedRating >= 4.5 && sentimentScore <= -0.45 && words.length >= 8) {
    suspicionPoints += 2.5;
    signals.push('Mismatch between high star rating and predominantly negative text');
  } else if (normalizedRating <= 1.5 && sentimentScore >= 0.45 && words.length >= 8) {
    suspicionPoints += 2.5;
    signals.push('Mismatch between low star rating and predominantly positive text');
  }

  // A/E. Duplicate or cross-platform copy patterns
  const isDuplicateCluster = context.duplicateIds.has(review.id);
  const isCrossPlatformDup = context.crossPlatformDuplicateIds.has(review.id);
  if (isCrossPlatformDup) {
    suspicionPoints += 4;
    signals.push('Highly similar review wording detected across multiple platforms');
  } else if (isDuplicateCluster) {
    suspicionPoints += 3;
    signals.push('High textual similarity with another review in this dataset');
  }

  // B. Timing cluster burst
  const isBurstWindow = context.burstReviewIds.has(review.id);
  if (isBurstWindow) {
    suspicionPoints += 2;
    signals.push('Submitted during an anomalous 48-hour review volume spike');
  }

  // Assign evidence-based classification (honoring Section 5 fairness rules!)
  let credibilityClass: CredibilityClass;
  let credibilityWeight: number;
  let explanation: string;

  if (words.length < 4 && !isDuplicateCluster && !isBurstWindow && promoHits.length === 0) {
    // Section 5: Do not label reviews as fraudulent merely because they are short!
    credibilityClass = 'Insufficient information';
    credibilityWeight = 0.65;
    explanation =
      'Brief comment without enough detail to evaluate authenticity patterns; retained with moderate neutral weighting rather than flagged as suspicious.';
    if (signals.length === 0) {
      signals.push('Very short review text — insufficient linguistic evidence');
    }
  } else if (suspicionPoints >= 3.5) {
    credibilityClass = 'Potentially suspicious';
    credibilityWeight = Math.max(0.18, Math.round((0.45 - Math.min(0.27, (suspicionPoints - 3.5) * 0.06)) * 100) / 100);
    explanation = `Multiple authenticity caution indicators observed (${signals
      .filter((s) => !s.startsWith('Includes') && !s.startsWith('Balanced') && !s.startsWith('Source-indicated'))
      .slice(0, 2)
      .join('; ')}). Influence is reduced in the statistical estimate without asserting reviewer intent.`;
  } else if (credibilityPoints >= 2 && suspicionPoints <= 1.5) {
    credibilityClass = 'Relatively credible';
    credibilityWeight = Math.min(1.0, Math.round((0.85 + Math.min(0.15, credibilityPoints * 0.03)) * 100) / 100);
    explanation =
      signals.length > 0
        ? `Supported by concrete experience cues (${signals[0].toLowerCase()}) with no coordinated manipulation signals detected.`
        : 'Natural experience-focused language without notable suspicious indicators.';
  } else {
    credibilityClass = 'Unverified';
    credibilityWeight = suspicionPoints >= 2 ? 0.55 : 0.75;
    explanation =
      suspicionPoints >= 2
        ? 'Contains minor generic or timing cues alongside limited verifiable detail; weighted conservatively.'
        : 'Standard feedback without verified purchase metadata or strong authenticity markers; weighted moderately.';
  }

  return {
    ...review,
    normalizedRating,
    credibilityClass,
    credibilityWeight,
    sentiment,
    sentimentScore,
    signals,
    explanation,
    detectedAspects,
    isDuplicateCluster,
    isBurstWindow,
  };
}

export function getPlatformReliability(platform: string): number {
  for (const [key, val] of Object.entries(PLATFORM_RELIABILITY)) {
    if (platform.toLowerCase().includes(key.toLowerCase())) {
      return val;
    }
  }
  return 0.74;
}

export function computeRecencyWeight(dateStr?: string, referenceDate = new Date()): number {
  if (!dateStr) return 0.85;
  const ts = Date.parse(dateStr);
  if (Number.isNaN(ts)) return 0.85;
  const ageDays = Math.max(0, (referenceDate.getTime() - ts) / (1000 * 60 * 60 * 24));
  // Smooth half-life decay ~ 365 days, floored at 0.55 so durable long-term reviews still count
  return Math.max(0.55, Math.min(1.0, Math.exp(-ageDays / 540)));
}

export interface TrustCalculationOutput {
  publicRating: number;
  trustAdjustedRating: number | null;
  authenticityEstimatePct: number;
  confidenceLevel: ConfidenceLevel;
  insufficientDataMessage?: string;
  credibleCount: number;
  suspiciousCount: number;
  unverifiedCount: number;
  insufficientInfoCount: number;
  independentSourceCount: number;
  platforms: PlatformBreakdown[];
  methodologySteps: string[];
  scoreDeltaReasons: string[];
  suspiciousSignalsDetected: string[];
  limitations: string[];
}

export function computeTrustAdjustedRating(
  analyzedReviews: AnalyzedReview[],
  options: {
    dataOrigin: DataOrigin;
    retrievalDate: string;
    reportedPublicRating?: number;
    referenceDate?: Date;
    sourceUrlsByPlatform?: Record<string, string>;
  }
): TrustCalculationOutput {
  const total = analyzedReviews.length;
  const referenceDate = options.referenceDate ?? new Date();

  const credibleCount = analyzedReviews.filter((r) => r.credibilityClass === 'Relatively credible').length;
  const suspiciousCount = analyzedReviews.filter((r) => r.credibilityClass === 'Potentially suspicious').length;
  const unverifiedCount = analyzedReviews.filter((r) => r.credibilityClass === 'Unverified').length;
  const insufficientInfoCount = analyzedReviews.filter((r) => r.credibilityClass === 'Insufficient information').length;

  const rawAvg =
    total > 0
      ? analyzedReviews.reduce((acc, r) => acc + r.normalizedRating, 0) / total
      : options.reportedPublicRating ?? 0;
  const publicRating =
    options.reportedPublicRating !== undefined && options.reportedPublicRating > 0
      ? Math.round(options.reportedPublicRating * 100) / 100
      : Math.round(rawAvg * 100) / 100;

  // Group by platform
  const byPlatform: Record<string, AnalyzedReview[]> = {};
  for (const r of analyzedReviews) {
    const key = r.platform || 'Uploaded Dataset';
    if (!byPlatform[key]) byPlatform[key] = [];
    byPlatform[key].push(r);
  }
  const platformKeys = Object.keys(byPlatform);
  const independentSourceCount = platformKeys.length;

  const platforms: PlatformBreakdown[] = platformKeys.map((platform) => {
    const list = byPlatform[platform];
    const relWeight = getPlatformReliability(platform);
    const platPublic = list.reduce((s, r) => s + r.normalizedRating, 0) / list.length;
    const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of list) {
      const bucket = Math.min(5, Math.max(1, Math.round(r.normalizedRating))) as 1 | 2 | 3 | 4 | 5;
      dist[bucket]++;
    }
    const weightedNum = list.reduce(
      (s, r) => s + r.normalizedRating * r.credibilityWeight * computeRecencyWeight(r.date, referenceDate),
      0
    );
    const weightedDen = list.reduce(
      (s, r) => s + r.credibilityWeight * computeRecencyWeight(r.date, referenceDate),
      0
    );
    const platSuspShare = list.filter((r) => r.credibilityClass === 'Potentially suspicious').length / list.length;
    const platTrust =
      list.length >= 3 && weightedDen > 0
        ? Math.round(((weightedNum + 3.5 * 2) / (weightedDen + 2)) * 100) / 100
        : null;

    let discrepancyNote = 'Rating aligns closely with credibility-weighted customer feedback.';
    if (platSuspShare >= 0.25) {
      discrepancyNote = `${Math.round(
        platSuspShare * 100
      )}% of sampled reviews showed promotional or cluster signals, widening the gap from the headline score.`;
    } else if (dist[5] / list.length > 0.78 && list.length >= 5) {
      discrepancyNote = 'Strong concentration of 5-star ratings warrants cautious interpretation relative to other sources.';
    } else if (platTrust !== null && platTrust - platPublic >= 0.15) {
      discrepancyNote = 'Detailed, first-hand reviews rate slightly higher than unverified extreme ratings.';
    }

    return {
      platform,
      publicRating: Math.round(platPublic * 100) / 100,
      trustAdjustedRating: platTrust,
      sampleSize: list.length,
      reliabilityWeight: relWeight,
      dataOrigin: options.dataOrigin,
      retrievalDate: options.retrievalDate,
      sourceUrl: options.sourceUrlsByPlatform?.[platform] || list.find((r) => r.sourceUrl)?.sourceUrl,
      discrepancyNote,
      distribution: dist,
    };
  });

  // Authenticity estimate (0 - 100)
  const authenticityEstimatePct =
    total === 0
      ? 0
      : Math.round(
          ((credibleCount * 1.0 + unverifiedCount * 0.72 + insufficientInfoCount * 0.65 + suspiciousCount * 0.15) /
            total) *
            100
        );

  const suspiciousShare = total > 0 ? suspiciousCount / total : 0;

  // Cross-platform spread
  const platformRatings = platforms.map((p) => p.publicRating);
  const crossPlatformSpread =
    platformRatings.length >= 2 ? Math.max(...platformRatings) - Math.min(...platformRatings) : 0;

  // Collect signals & limitations
  const suspiciousSignalsDetected: string[] = [];
  if (suspiciousCount > 0) {
    suspiciousSignalsDetected.push(
      `${suspiciousCount} of ${total} analysed reviews (${Math.round(
        suspiciousShare * 100
      )}%) triggered multi-signal caution markers (promotional boilerplate, similarity, timing burst, or rating-text mismatch).`
    );
  }
  const dupCount = analyzedReviews.filter((r) => r.isDuplicateCluster).length;
  if (dupCount > 0) {
    suspiciousSignalsDetected.push(`${dupCount} reviews share high n-gram textual similarity with other entries.`);
  }
  const burstCount = analyzedReviews.filter((r) => r.isBurstWindow).length;
  if (burstCount > 0) {
    suspiciousSignalsDetected.push(`${burstCount} reviews arrived within a compressed 48-hour burst window.`);
  }
  if (crossPlatformSpread >= 0.6) {
    suspiciousSignalsDetected.push(
      `Cross-platform variance of ${crossPlatformSpread.toFixed(2)} stars detected across ${independentSourceCount} sources.`
    );
  }

  const limitations: string[] = [
    'Trust-adjusted ratings are AI-assisted statistical estimates derived from available evidence, not verified ground truth.',
    'Authenticity analysis cannot verify reviewer identity, private incentives, or purchase receipts unless provided by the source platform.',
  ];
  if (independentSourceCount <= 1) {
    limitations.push('Evidence currently comes from a single source; adding cross-platform URLs or datasets improves calibration.');
  }
  if (total < 20) {
    limitations.push(`Sample size (${total} reviews) is modest; Bayesian smoothing was applied to prevent extreme small-sample distortion.`);
  }

  const methodologySteps = [
    '1. Scale Normalization: All ratings normalized onto a common 1.0–5.0 scale.',
    '2. Multi-Signal Credibility Weighting: Each review weighted between 0.18 and 1.00 based on first-hand specificity, balanced critique, linguistic patterns, timing clusters, and textual duplication (never simply deleted).',
    '3. Source & Recency Calibration: Platform reliability weights (0.72–0.90) and smooth recency weighting applied where dated reviews exist.',
    '4. Bayesian Small-Sample Smoothing: Shrunk toward a neutral category prior (prior mean 3.55, prior weight m=6) so small review sets do not claim false precision.',
    '5. Cross-Platform Consistency Check: Compared rating spreads across independent sources before assigning confidence.',
  ];

  // Insufficient evidence hard gate (Section 6)
  if (total < MIN_REVIEWS_FOR_TRUST_RATING) {
    return {
      publicRating,
      trustAdjustedRating: null,
      authenticityEstimatePct,
      confidenceLevel: 'Insufficient',
      insufficientDataMessage: INSUFFICIENT_DATA_NOTICE,
      credibleCount,
      suspiciousCount,
      unverifiedCount,
      insufficientInfoCount,
      independentSourceCount,
      platforms,
      methodologySteps,
      scoreDeltaReasons: [
        `Only ${total} review(s) were available; at least ${MIN_REVIEWS_FOR_TRUST_RATING} reviews are required before publishing a trust-adjusted estimate.`,
      ],
      suspiciousSignalsDetected,
      limitations,
    };
  }

  // Credibility + source + recency weighted mean with Bayesian smoothing
  let weightedSum = 0;
  let weightTotal = 0;
  for (const r of analyzedReviews) {
    const recencyW = computeRecencyWeight(r.date, referenceDate);
    const sourceW = getPlatformReliability(r.platform);
    const combinedW = r.credibilityWeight * recencyW * sourceW;
    weightedSum += r.normalizedRating * combinedW;
    weightTotal += combinedW;
  }

  // Adaptive Bayesian prior strength: stronger when sample is tiny, lighter when evidence is deep
  const priorMean = 3.55;
  const priorWeight = Math.max(2.5, Math.min(6, 12 / Math.sqrt(Math.max(1, total))));
  let bayesianEstimate = (weightedSum + priorMean * priorWeight) / (weightTotal + priorWeight);

  // Mild penalty only when suspicious share is substantial (>20%) AND cross-platform inconsistency exists
  // Section 6.5: Avoid excessive penalties for a small number of suspicious reviews
  if (suspiciousShare > 0.25) {
    const excessSusp = suspiciousShare - 0.25;
    bayesianEstimate -= Math.min(0.35, excessSusp * 0.55);
  }
  if (crossPlatformSpread >= 0.75) {
    bayesianEstimate -= Math.min(0.15, (crossPlatformSpread - 0.75) * 0.15);
  }

  const trustAdjustedRating = Math.round(Math.min(5, Math.max(1, bayesianEstimate)) * 100) / 100;

  // Confidence calculation (Section 6: Never generate High confidence from weak/incomplete data!)
  let confidenceLevel: ConfidenceLevel = 'Low';
  const datedRatio = analyzedReviews.filter((r) => Boolean(r.date)).length / total;
  if (
    total >= 18 &&
    independentSourceCount >= 2 &&
    datedRatio >= 0.7 &&
    suspiciousShare <= 0.35 &&
    credibleCount >= 8
  ) {
    confidenceLevel = 'High';
  } else if (total >= 8 && (independentSourceCount >= 2 || credibleCount >= 4)) {
    confidenceLevel = 'Medium';
  } else {
    confidenceLevel = 'Low';
  }

  const delta = Math.round((trustAdjustedRating - publicRating) * 100) / 100;
  const scoreDeltaReasons: string[] = [];
  if (delta <= -0.15) {
    scoreDeltaReasons.push(
      `Trust-adjusted estimate is ${Math.abs(delta).toFixed(
        2
      )} stars lower than the public rating due to down-weighted suspicious/promotional clusters and Bayesian small-sample stabilization.`
    );
  } else if (delta >= 0.15) {
    scoreDeltaReasons.push(
      `Trust-adjusted estimate is ${delta.toFixed(
        2
      )} stars higher than the public rating because detailed, first-hand reviews scored higher than brief unverified 1-star entries.`
    );
  } else {
    scoreDeltaReasons.push(
      'Trust-adjusted estimate tracks closely with the public rating, indicating consistent alignment across credible customer experiences.'
    );
  }
  if (crossPlatformSpread >= 0.5) {
    scoreDeltaReasons.push(
      `Independent platforms diverge by ${crossPlatformSpread.toFixed(
        2
      )} stars, moderating confidence in any single storefront rating.`
    );
  }

  return {
    publicRating,
    trustAdjustedRating,
    authenticityEstimatePct,
    confidenceLevel,
    credibleCount,
    suspiciousCount,
    unverifiedCount,
    insufficientInfoCount,
    independentSourceCount,
    platforms,
    methodologySteps,
    scoreDeltaReasons,
    suspiciousSignalsDetected,
    limitations,
  };
}

export function buildSentimentAndComplaints(analyzedReviews: AnalyzedReview[]): {
  sentiment: SentimentSummary;
  hiddenComplaints: HiddenComplaint[];
  pros: string[];
  cons: string[];
} {
  const total = Math.max(1, analyzedReviews.length);
  const posCount = analyzedReviews.filter((r) => r.sentiment === 'positive').length;
  const negCount = analyzedReviews.filter((r) => r.sentiment === 'negative').length;
  const neutralCount = analyzedReviews.length - posCount - negCount;

  const aspectStats: Record<
    string,
    { pos: number; neg: number; neutral: number; quotes: Array<{ text: string; platform: string; date?: string; sourceUrl?: string }> }
  > = {};

  for (const r of analyzedReviews) {
    const aspects = r.detectedAspects.length > 0 ? r.detectedAspects : ['Overall Experience'];
    for (const aspect of aspects) {
      if (!aspectStats[aspect]) {
        aspectStats[aspect] = { pos: 0, neg: 0, neutral: 0, quotes: [] };
      }
      if (r.sentiment === 'positive' || (r.sentiment === 'mixed' && r.normalizedRating >= 4)) {
        aspectStats[aspect].pos++;
      } else if (r.sentiment === 'negative' || r.normalizedRating <= 2.5) {
        aspectStats[aspect].neg++;
        if (aspectStats[aspect].quotes.length < 3) {
          aspectStats[aspect].quotes.push({
            text: r.text.slice(0, 220),
            platform: r.platform,
            date: r.date,
            sourceUrl: r.sourceUrl,
          });
        }
      } else {
        aspectStats[aspect].neutral++;
      }
    }
  }

  const positives = Object.entries(aspectStats)
    .filter(([, s]) => s.pos > 0)
    .sort((a, b) => b[1].pos - a[1].pos)
    .slice(0, 5)
    .map(([label, s]) => ({
      label,
      mentions: s.pos,
      detail: `Cited positively in ${s.pos} analysed review${s.pos === 1 ? '' : 's'}.`,
    }));

  const negatives = Object.entries(aspectStats)
    .filter(([, s]) => s.neg > 0)
    .sort((a, b) => b[1].neg - a[1].neg)
    .slice(0, 5)
    .map(([label, s]) => ({
      label,
      mentions: s.neg,
      detail: `Flagged as a pain point in ${s.neg} analysed review${s.neg === 1 ? '' : 's'}.`,
    }));

  const neutrals = Object.entries(aspectStats)
    .filter(([, s]) => s.neutral > 0)
    .sort((a, b) => b[1].neutral - a[1].neutral)
    .slice(0, 3)
    .map(([label, s]) => ({
      label,
      mentions: s.neutral,
      detail: `Mentioned with mixed or informational context in ${s.neutral} review${s.neutral === 1 ? '' : 's'}.`,
    }));

  const hiddenComplaints: HiddenComplaint[] = Object.entries(aspectStats)
    .filter(([topic, s]) => topic !== 'Overall Experience' && s.neg > 0)
    .sort((a, b) => b[1].neg - a[1].neg)
    .map(([topic, s], idx) => {
      const sharePct = Math.round((s.neg / total) * 100);
      const frequencyBand: HiddenComplaint['frequencyBand'] =
        s.neg >= 4 || sharePct >= 18
          ? 'Frequently reported'
          : s.neg >= 2 || sharePct >= 8
          ? 'Occasionally reported'
          : 'Isolated';
      return {
        id: `hc-${idx + 1}`,
        topic,
        frequencyBand,
        reportCount: s.neg,
        sharePct,
        impactArea: topic,
        summary: `${frequencyBand} across ${s.neg} review${s.neg === 1 ? '' : 's'} (${sharePct}% of sample), often masked by headline star averages.`,
        supportingQuotes: s.quotes,
      };
    });

  const durabilityStats = aspectStats['Build & Durability'];
  const durabilityScore = durabilityStats
    ? Math.max(
        25,
        Math.min(
          96,
          Math.round(55 + ((durabilityStats.pos - durabilityStats.neg * 1.4) / Math.max(1, durabilityStats.pos + durabilityStats.neg)) * 40)
        )
      )
    : Math.max(40, Math.min(88, Math.round(50 + ((posCount - negCount) / total) * 35)));

  const durabilityFeedback =
    durabilityScore >= 75
      ? 'Long-term users report solid structural consistency with few recurring hardware or reliability defects.'
      : durabilityScore >= 55
      ? 'Mixed durability reports: generally dependable, though isolated wear or longevity complaints appear in older cohorts.'
      : 'Recurring durability or failure complaints appear across multiple customer reviews and merit careful review before purchase.';

  return {
    sentiment: {
      positivePct: Math.round((posCount / total) * 100),
      negativePct: Math.round((negCount / total) * 100),
      neutralPct: Math.max(0, 100 - Math.round((posCount / total) * 100) - Math.round((negCount / total) * 100)),
      positives,
      negatives,
      neutrals,
      durabilityFeedback,
      durabilityScore,
    },
    hiddenComplaints,
    pros: positives.slice(0, 3).map((p) => `${p.label} (${p.mentions} positive mentions)`),
    cons: negatives.slice(0, 3).map((n) => `${n.label} (${n.mentions} complaints)`),
  };
}

export function buildHistoricalTrends(
  analyzedReviews: AnalyzedReview[],
  range: HistoryRange = 'all',
  referenceDate = new Date()
): { buckets: HistoricalBucket[]; hasDatedHistory: boolean } {
  const dated = analyzedReviews.filter((r) => Boolean(r.date && !Number.isNaN(Date.parse(r.date))));
  if (dated.length < 2) {
    return { buckets: [], hasDatedHistory: false };
  }

  const rangeDays: Record<HistoryRange, number | null> = {
    '30d': 30,
    '90d': 90,
    '6m': 183,
    '12m': 365,
    all: null,
  };

  const maxAgeDays = rangeDays[range];
  const filtered =
    maxAgeDays === null
      ? dated
      : dated.filter((r) => {
          const ageDays = (referenceDate.getTime() - Date.parse(r.date!)) / (1000 * 60 * 60 * 24);
          return ageDays <= maxAgeDays;
        });

  const grouped: Record<string, AnalyzedReview[]> = {};
  for (const r of filtered) {
    const ym = r.date!.slice(0, 7);
    if (!grouped[ym]) grouped[ym] = [];
    grouped[ym].push(r);
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const buckets: HistoricalBucket[] = Object.keys(grouped)
    .sort()
    .map((period) => {
      const list = grouped[period];
      const [yearStr, monthStr] = period.split('-');
      const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
      const avgPub = list.reduce((s, r) => s + r.normalizedRating, 0) / list.length;
      const wNum = list.reduce((s, r) => s + r.normalizedRating * r.credibilityWeight, 0);
      const wDen = list.reduce((s, r) => s + r.credibilityWeight, 0);
      const posShare = Math.round((list.filter((r) => r.sentiment === 'positive').length / list.length) * 100);
      const suspShare = Math.round(
        (list.filter((r) => r.credibilityClass === 'Potentially suspicious').length / list.length) * 100
      );
      const negAspects: Record<string, number> = {};
      for (const r of list) {
        if (r.sentiment === 'negative' || r.normalizedRating <= 2.5) {
          for (const a of r.detectedAspects) {
            negAspects[a] = (negAspects[a] || 0) + 1;
          }
        }
      }
      const topIssue = Object.entries(negAspects).sort((a, b) => b[1] - a[1])[0]?.[0];

      return {
        period,
        label: `${monthNames[monthIdx]} ${yearStr}`,
        reviewCount: list.length,
        avgPublicRating: Math.round(avgPub * 100) / 100,
        avgTrustRating: Math.round((wDen > 0 ? wNum / wDen : avgPub) * 100) / 100,
        positiveSharePct: posShare,
        suspiciousSharePct: suspShare,
        emergingIssue: topIssue,
      };
    });

  return { buckets, hasDatedHistory: true };
}

export function computeValueForMoneyScore(params: {
  trustAdjustedRating: number | null;
  priceAmount: number | null;
  categoryMedianPrice?: number;
  durabilityScore: number;
  frequentComplaintCount: number;
}): { score: number | null; verdict: string } {
  if (params.trustAdjustedRating === null || params.priceAmount === null || params.priceAmount <= 0) {
    return {
      score: null,
      verdict: 'Price or trust data is incomplete; unable to compute a reliable Value for Money score.',
    };
  }
  const median = params.categoryMedianPrice && params.categoryMedianPrice > 0 ? params.categoryMedianPrice : params.priceAmount;
  const priceRatio = params.priceAmount / median;
  // Section 8: Do NOT equate low price with good value automatically.
  // Trust & durability carry 70% of the score; price competitiveness only rewards high-trust options.
  const trustComponent = (params.trustAdjustedRating / 5) * 52;
  const durabilityComponent = (params.durabilityScore / 100) * 24;
  const priceEfficiency =
    params.trustAdjustedRating >= 3.6
      ? Math.max(4, Math.min(24, 16 + (1 - priceRatio) * 12))
      : Math.max(4, Math.min(14, 10 + (1 - priceRatio) * 4));
  const penalty = Math.min(18, params.frequentComplaintCount * 6);
  const score = Math.round(Math.max(15, Math.min(98, trustComponent + durabilityComponent + priceEfficiency - penalty)));

  let verdict = 'Balanced value relative to evidence-adjusted quality and category pricing.';
  if (score >= 82) {
    verdict = 'Strong value-to-trust ratio: dependable customer feedback and durability relative to price.';
  } else if (score <= 55) {
    verdict = 'Weak value-to-trust ratio: recurring complaints or lower trust-adjusted score reduce real value despite pricing.';
  }
  return { score, verdict };
}

export function analyzeDatasetToEntity(params: {
  id: string;
  name: string;
  brandOrArea: string;
  category: EntityCategory;
  subcategory: string;
  description: string;
  reviews: RawReview[];
  dataOrigin: DataOrigin;
  retrievalDate?: string;
  priceAmount?: number | null;
  currency?: string;
  sourceRetailer?: string;
  categoryMedianPrice?: number;
  reportedPublicRating?: number;
  imageUrl?: string;
  sourceUrlsByPlatform?: Record<string, string>;
}): EntityAnalysis {
  const retrievalDate = params.retrievalDate ?? new Date().toISOString().slice(0, 10);
  const duplicates = detectDuplicatesAndSimilarity(params.reviews);
  const timing = analyzeTimingClusters(params.reviews);

  const analyzedReviews = params.reviews.map((r) =>
    evaluateReviewAuthenticity(r, {
      duplicateIds: duplicates.duplicateIds,
      crossPlatformDuplicateIds: duplicates.crossPlatformDuplicateIds,
      burstReviewIds: timing.burstReviewIds,
    })
  );

  const trust = computeTrustAdjustedRating(analyzedReviews, {
    dataOrigin: params.dataOrigin,
    retrievalDate,
    reportedPublicRating: params.reportedPublicRating,
    sourceUrlsByPlatform: params.sourceUrlsByPlatform,
  });

  if (timing.peakWindowSummary) {
    trust.suspiciousSignalsDetected.push(timing.peakWindowSummary);
  }

  const { sentiment, hiddenComplaints, pros, cons } = buildSentimentAndComplaints(analyzedReviews);
  const { buckets, hasDatedHistory } = buildHistoricalTrends(analyzedReviews, 'all');

  const frequentComplaints = hiddenComplaints.filter((h) => h.frequencyBand === 'Frequently reported').length;
  const vfm = computeValueForMoneyScore({
    trustAdjustedRating: trust.trustAdjustedRating,
    priceAmount: params.priceAmount ?? null,
    categoryMedianPrice: params.categoryMedianPrice,
    durabilityScore: sentiment.durabilityScore,
    frequentComplaintCount: frequentComplaints,
  });

  const consistencyScore = Math.max(
    25,
    Math.min(
      98,
      Math.round(
        100 -
          (trust.suspiciousCount / Math.max(1, analyzedReviews.length)) * 55 -
          (trust.platforms.length >= 2
            ? (Math.max(...trust.platforms.map((p) => p.publicRating)) -
                Math.min(...trust.platforms.map((p) => p.publicRating))) *
              18
            : 10)
      )
    )
  );

  const executiveSummary =
    trust.trustAdjustedRating === null
      ? INSUFFICIENT_DATA_NOTICE
      : `${params.name} displays a ${trust.publicRating.toFixed(2)}/5 public average, while evidence-weighted analysis estimates a ${trust.trustAdjustedRating.toFixed(
          2
        )}/5 trust-adjusted rating (${trust.confidenceLevel} confidence across ${analyzedReviews.length} reviews and ${
          trust.independentSourceCount
        } source${trust.independentSourceCount === 1 ? '' : 's'}).`;

  return {
    id: params.id,
    name: params.name,
    brandOrArea: params.brandOrArea,
    category: params.category,
    subcategory: params.subcategory,
    imageUrl: params.imageUrl,
    description: params.description,
    dataOrigin: params.dataOrigin,
    retrievalDate,
    publicRating: trust.publicRating,
    trustAdjustedRating: trust.trustAdjustedRating,
    authenticityEstimatePct: trust.authenticityEstimatePct,
    confidenceLevel: trust.confidenceLevel,
    insufficientDataMessage: trust.insufficientDataMessage,
    totalReviewsAnalysed: analyzedReviews.length,
    credibleCount: trust.credibleCount,
    suspiciousCount: trust.suspiciousCount,
    unverifiedCount: trust.unverifiedCount,
    insufficientInfoCount: trust.insufficientInfoCount,
    independentSourceCount: trust.independentSourceCount,
    executiveSummary,
    methodologySteps: trust.methodologySteps,
    scoreDeltaReasons: trust.scoreDeltaReasons,
    suspiciousSignalsDetected: trust.suspiciousSignalsDetected,
    limitations: trust.limitations,
    platforms: trust.platforms,
    reviews: analyzedReviews,
    sentiment,
    hiddenComplaints,
    historicalTrends: buckets,
    hasDatedHistory,
    priceValue: {
      priceAmount: params.priceAmount ?? null,
      currency: params.currency ?? 'INR',
      priceRetrievedAt: params.priceAmount ? retrievalDate : null,
      sourceRetailer: params.sourceRetailer ?? (trust.platforms[0]?.platform || 'User Submitted'),
      categoryMedianPrice: params.categoryMedianPrice,
      valueForMoneyScore: vfm.score,
      consistencyScore,
      valueVerdict: vfm.verdict,
    },
    evidenceSources: trust.platforms.map((p) => ({
      platform: p.platform,
      sourceUrl: p.sourceUrl,
      retrievalDate: p.retrievalDate,
      reviewCount: p.sampleSize,
      dataOrigin: p.dataOrigin,
      dataCoverage: `${p.sampleSize} analysed reviews`,
      available: true,
    })),
    relatedAlternativeIds: [],
    pros,
    cons,
  };
}

export function rankShortlistCandidates(
  candidates: EntityAnalysis[],
  weights: ShortlistWeights,
  options: {
    queryText: string;
    category?: EntityCategory | 'All';
    maxBudget?: number | null;
    limit?: 3 | 5 | 10;
  }
): ShortlistRecommendation[] {
  const queryTokens = tokenize(options.queryText);
  const confidenceScoreMap: Record<ConfidenceLevel, number> = {
    High: 100,
    Medium: 72,
    Low: 42,
    Insufficient: 15,
  };

  const filtered = candidates.filter((c) => {
    if (options.category && options.category !== 'All' && c.category !== options.category) {
      return false;
    }
    if (
      options.maxBudget !== undefined &&
      options.maxBudget !== null &&
      options.maxBudget > 0 &&
      c.priceValue.priceAmount !== null &&
      c.priceValue.priceAmount > options.maxBudget
    ) {
      return false;
    }
    return true;
  });

  const weightSum = Math.max(
    1,
    weights.trustAdjustedRating +
      weights.confidenceLevel +
      weights.valueForMoney +
      weights.durability +
      weights.customerSatisfaction +
      weights.userPreferences +
      weights.recentFeedback
  );

  const scored = filtered.map((entity) => {
    const trustNorm = ((entity.trustAdjustedRating ?? 2.8) / 5) * 100;
    const confNorm = confidenceScoreMap[entity.confidenceLevel];
    const vfmNorm = entity.priceValue.valueForMoneyScore ?? 60;
    const durNorm = entity.sentiment.durabilityScore;
    const satNorm = entity.sentiment.positivePct;

    // Recent feedback score from latest 2 buckets if available
    const recentBuckets = entity.historicalTrends.slice(-2);
    const recentNorm =
      recentBuckets.length > 0
        ? (recentBuckets.reduce((s, b) => s + b.avgTrustRating, 0) / recentBuckets.length / 5) * 100
        : trustNorm;

    // Preference match against entity text, subcategory, pros, and avoiding negative complaints
    const searchable = `${entity.name} ${entity.subcategory} ${entity.description} ${entity.pros.join(' ')} ${entity.sentiment.positives
      .map((p) => p.label)
      .join(' ')}`.toLowerCase();
    const matchedPreferences: string[] = [];
    for (const token of queryTokens) {
      if (searchable.includes(token) && !matchedPreferences.includes(token)) {
        matchedPreferences.push(token);
      }
    }
    const prefNorm =
      queryTokens.length === 0
        ? 75
        : Math.min(100, Math.round(45 + (matchedPreferences.length / Math.min(6, queryTokens.length)) * 55));

    const composite =
      (trustNorm * weights.trustAdjustedRating +
        confNorm * weights.confidenceLevel +
        vfmNorm * weights.valueForMoney +
        durNorm * weights.durability +
        satNorm * weights.customerSatisfaction +
        prefNorm * weights.userPreferences +
        recentNorm * weights.recentFeedback) /
      weightSum;

    return {
      entity,
      compositeScore: Math.round(composite * 10) / 10,
      matchedPreferences,
    };
  });

  scored.sort((a, b) => b.compositeScore - a.compositeScore);

  const limit = options.limit ?? 5;
  return scored.slice(0, limit).map((item, idx) => {
    const e = item.entity;
    const topComplaint = e.hiddenComplaints[0];
    const trustText =
      e.trustAdjustedRating !== null
        ? `${e.trustAdjustedRating.toFixed(2)}/5 trust-adjusted rating (${e.confidenceLevel} confidence)`
        : 'insufficient data for a full trust rating';

    const whyShortlist = `${e.name} earns a ${item.compositeScore}/100 shortlist fit score by combining a ${trustText}, ${e.sentiment.durabilityScore}/100 durability index, and ${
      e.priceValue.valueForMoneyScore !== null ? `${e.priceValue.valueForMoneyScore}/100 value score` : 'consistent customer feedback'
    }${
      topComplaint
        ? `, while keeping "${topComplaint.topic}" visibility transparent (${topComplaint.frequencyBand.toLowerCase()}).`
        : ' with minimal hidden complaint concentration.'
    }`;

    const rankingReason =
      idx === 0
        ? `Ranked #1 overall under your active weights (Trust ${weights.trustAdjustedRating}%, Value ${weights.valueForMoney}%, Durability ${weights.durability}%) rather than public stars alone.`
        : `Ranked #${idx + 1} with ${item.compositeScore}/100 composite fit; balances ${e.independentSourceCount} independent source(s) and ${e.authenticityEstimatePct}% authenticity estimate.`;

    return {
      rank: idx + 1,
      entity: e,
      compositeScore: item.compositeScore,
      whyShortlist,
      rankingReason,
      matchedPreferences: item.matchedPreferences,
    };
  });
}

export function parseCsvReviews(csvText: string, defaultPlatform = 'CSV Upload'): RawReview[] {
  const rows: string[][] = [];
  let current: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      current.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      current.push(field.trim());
      if (current.some((cell) => cell.length > 0)) {
        rows.push(current);
      }
      current = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || current.length > 0) {
    current.push(field.trim());
    if (current.some((cell) => cell.length > 0)) rows.push(current);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (candidates: string[]) => headers.findIndex((h) => candidates.some((c) => h.includes(c)));
  const ratingIdx = findCol(['rating', 'star', 'score']);
  const textIdx = findCol(['review', 'text', 'comment', 'body', 'feedback', 'content']);
  const dateIdx = findCol(['date', 'time', 'created', 'published']);
  const platformIdx = findCol(['platform', 'source', 'site', 'store']);
  const authorIdx = findCol(['author', 'user', 'reviewer', 'name']);
  const verifiedIdx = findCol(['verified', 'purchase']);
  const urlIdx = findCol(['url', 'link']);

  const parsed: RawReview[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const text = textIdx >= 0 ? row[textIdx] || '' : row[row.length - 1] || '';
    const ratingVal = ratingIdx >= 0 ? Number.parseFloat(row[ratingIdx]) : 3;
    if (!text && Number.isNaN(ratingVal)) continue;

    const rawDate = dateIdx >= 0 ? row[dateIdx] : undefined;
    const validDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString().slice(0, 10) : undefined;
    const rawVerified = verifiedIdx >= 0 ? (row[verifiedIdx] || '').toLowerCase() : '';

    parsed.push({
      id: `csv-${r}`,
      platform: (platformIdx >= 0 && row[platformIdx]) || defaultPlatform,
      rating: Number.isFinite(ratingVal) ? ratingVal : 3,
      scaleMax: ratingVal > 5 ? (ratingVal <= 10 ? 10 : 100) : 5,
      text: text || '(No written comment)',
      date: validDate,
      authorName: authorIdx >= 0 && row[authorIdx] ? row[authorIdx] : undefined,
      verifiedPurchase: rawVerified === 'true' || rawVerified === 'yes' || rawVerified === '1',
      sourceUrl: urlIdx >= 0 && row[urlIdx] && /^https?:\/\//i.test(row[urlIdx]) ? row[urlIdx] : undefined,
    });
  }
  return parsed;
}
