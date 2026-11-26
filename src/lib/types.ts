export type EntityCategory = 'Products' | 'Locations' | 'Digital Services';

export type CredibilityClass =
  | 'Relatively credible'
  | 'Potentially suspicious'
  | 'Unverified'
  | 'Insufficient information';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low' | 'Insufficient';

export type DataOrigin =
  | 'live_web'
  | 'google_places'
  | 'csv_upload'
  | 'manual_input'
  | 'url_analysis'
  | 'benchmark';

export type HistoryRange = '30d' | '90d' | '6m' | '12m' | 'all';

export interface RawReview {
  id: string;
  platform: string;
  rating: number;
  scaleMax?: number;
  text: string;
  date?: string; // ISO YYYY-MM-DD when available
  authorName?: string;
  authorUri?: string;
  verifiedPurchase?: boolean;
  sourceUrl?: string;
  helpfulVotes?: number;
}

export interface AnalyzedReview extends RawReview {
  normalizedRating: number; // 1.0 - 5.0
  credibilityClass: CredibilityClass;
  credibilityWeight: number; // 0.15 - 1.0
  sentiment: 'positive' | 'negative' | 'neutral' | 'mixed';
  sentimentScore: number; // -1 to +1
  signals: string[];
  explanation: string;
  detectedAspects: string[];
  isDuplicateCluster?: boolean;
  isBurstWindow?: boolean;
}

export interface PlatformBreakdown {
  platform: string;
  publicRating: number;
  trustAdjustedRating: number | null;
  sampleSize: number;
  reliabilityWeight: number; // 0.5 - 1.0
  dataOrigin: DataOrigin;
  retrievalDate: string;
  sourceUrl?: string;
  discrepancyNote: string;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface HiddenComplaint {
  id: string;
  topic: string;
  frequencyBand: 'Frequently reported' | 'Occasionally reported' | 'Isolated';
  reportCount: number;
  sharePct: number;
  impactArea: string;
  summary: string;
  supportingQuotes: Array<{
    text: string;
    platform: string;
    date?: string;
    sourceUrl?: string;
  }>;
}

export interface SentimentSummary {
  positivePct: number;
  negativePct: number;
  neutralPct: number;
  positives: Array<{ label: string; mentions: number; detail: string }>;
  negatives: Array<{ label: string; mentions: number; detail: string }>;
  neutrals: Array<{ label: string; mentions: number; detail: string }>;
  durabilityFeedback: string;
  durabilityScore: number; // 0 - 100
}

export interface HistoricalBucket {
  period: string; // e.g. '2026-06'
  label: string;  // e.g. 'Jun 2026'
  reviewCount: number;
  avgPublicRating: number;
  avgTrustRating: number;
  positiveSharePct: number;
  suspiciousSharePct: number;
  emergingIssue?: string;
}

export interface PriceValueProfile {
  priceAmount: number | null;
  currency: string; // 'INR' | 'USD' | 'EUR'
  priceRetrievedAt: string | null;
  sourceRetailer: string;
  categoryMedianPrice?: number;
  valueForMoneyScore: number | null; // 0 - 100
  consistencyScore: number; // 0 - 100
  valueVerdict: string;
  comparisonTag?:
    | 'Best overall trust'
    | 'Best value for money'
    | 'Most reliable feedback'
    | 'Best within budget'
    | 'Most consistent customer experience';
}

export interface LocationIntelligenceData {
  placeId?: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  googleMapsUri?: string;
  distanceKm?: number;
  serviceQuality: number; // 0-100
  hygieneFeedback: number; // 0-100
  staffBehaviour: number; // 0-100
  waitingTimeScore: number; // 0-100
  facilitiesScore: number; // 0-100
  locationConvenience: number; // 0-100
  priceTransparency: number; // 0-100
  opinionDisclaimer: string;
}

export interface EvidenceRecord {
  platform: string;
  sourceUrl?: string;
  retrievalDate: string;
  reviewCount: number;
  dataOrigin: DataOrigin;
  dataCoverage: string;
  available: boolean;
  unavailableReason?: string;
}

export interface EntityAnalysis {
  id: string;
  name: string;
  brandOrArea: string;
  category: EntityCategory;
  subcategory: string;
  imageUrl?: string;
  description: string;
  dataOrigin: DataOrigin;
  retrievalDate: string;

  // Core scores
  publicRating: number;
  trustAdjustedRating: number | null; // null when insufficient data
  authenticityEstimatePct: number; // 0 - 100
  confidenceLevel: ConfidenceLevel;
  insufficientDataMessage?: string;

  // Counts
  totalReviewsAnalysed: number;
  credibleCount: number;
  suspiciousCount: number;
  unverifiedCount: number;
  insufficientInfoCount: number;
  independentSourceCount: number;

  // Explainability
  executiveSummary: string;
  methodologySteps: string[];
  scoreDeltaReasons: string[];
  suspiciousSignalsDetected: string[];
  limitations: string[];

  // Deep modules
  platforms: PlatformBreakdown[];
  reviews: AnalyzedReview[];
  sentiment: SentimentSummary;
  hiddenComplaints: HiddenComplaint[];
  historicalTrends: HistoricalBucket[];
  hasDatedHistory: boolean;
  priceValue: PriceValueProfile;
  locationData?: LocationIntelligenceData;
  evidenceSources: EvidenceRecord[];
  relatedAlternativeIds: string[];
  pros: string[];
  cons: string[];
}

export interface ShortlistWeights {
  trustAdjustedRating: number; // 0 - 100
  confidenceLevel: number;
  valueForMoney: number;
  durability: number;
  customerSatisfaction: number;
  userPreferences: number;
  recentFeedback: number;
}

export interface ShortlistRecommendation {
  rank: number;
  entity: EntityAnalysis;
  compositeScore: number; // 0 - 100
  whyShortlist: string;
  rankingReason: string;
  matchedPreferences: string[];
}

export interface ShortlistItemSummary {
  entityId: string;
  name: string;
  category: EntityCategory;
  subcategory: string;
  publicRating: number;
  trustAdjustedRating: number | null;
  confidenceLevel: ConfidenceLevel;
  priceAmount: number | null;
  currency: string;
  addedAt: string;
  note?: string;
}

export interface ShortlistDoc {
  id: string;
  ownerId: string;
  name: string;
  category: EntityCategory | 'Mixed';
  notes: string;
  items: ShortlistItemSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface FollowedEntityDoc {
  id: string;
  ownerId: string;
  entityId: string;
  entityName: string;
  category: string;
  baselineTrustRating: number;
  baselinePublicRating: number;
  baselinePrice: number;
  currency: string;
  alertThresholdDrop: number;
  createdAt: string;
  updatedAt: string;
}

export interface MonitoringAlertDoc {
  id: string;
  ownerId: string;
  entityId: string;
  entityName: string;
  alertType:
    | 'trust_drop'
    | 'negative_spike'
    | 'new_complaint'
    | 'rating_shift'
    | 'price_change'
    | 'confidence_change';
  severity: 'high' | 'medium' | 'low';
  message: string;
  read: boolean;
  createdAt: string;
}

export interface SavedAnalysisDoc {
  id: string;
  ownerId: string;
  entityId: string;
  entityName: string;
  category: string;
  sourceType: DataOrigin;
  publicRating: number;
  trustAdjustedRating: number;
  confidenceLevel: ConfidenceLevel;
  totalReviews: number;
  priceAmount: number;
  currency: string;
  summary: string;
  createdAt: string;
}

export interface IntegrationStatus {
  id: string;
  name: string;
  requiredEnvVar: string;
  configured: boolean;
  connectionStatus: 'Connected' | 'Ready (Client Upload)' | 'Not Configured' | 'Limited Mode';
  lastSuccessfulRetrieval: string | null;
  dataAvailability: string;
  setupGuidance: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  groundingSources?: Array<{ title: string; uri: string }>;
  limitationsNote?: string;
}
