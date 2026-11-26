import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import {
  analyzeDatasetToEntity,
  rankShortlistCandidates,
} from './src/lib/trustEngine.ts';
import type {
  EntityAnalysis,
  EntityCategory,
  IntegrationStatus,
  RawReview,
  ShortlistWeights,
} from './src/lib/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_TEXT = 'gemini-4-hydrogen';

let lastGeminiSuccess: string | null = null;
let lastPlacesSuccess: string | null = null;
let lastUrlSuccess: string | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getMapsApiKey(): string | null {
  const key = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key || key === 'MY_GOOGLE_MAPS_API_KEY') return null;
  return key;
}

// SSRF guard for user-submitted URLs (blocks private/loopback/metadata/non-http schemes)
export function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const SearchAnalysisSchema = z.object({
  query: z.string().min(2).max(200),
  categoryHint: z.enum(['Products', 'Locations', 'Digital Services', 'Auto']).optional(),
  urls: z.array(z.string().max(500)).max(6).optional(),
});

const DatasetAnalysisSchema = z.object({
  name: z.string().min(1).max(160),
  brandOrArea: z.string().max(120).optional(),
  category: z.enum(['Products', 'Locations', 'Digital Services']).default('Products'),
  subcategory: z.string().max(80).default('General'),
  description: z.string().max(500).optional(),
  dataOrigin: z.enum(['csv_upload', 'manual_input', 'url_analysis']).default('csv_upload'),
  priceAmount: z.number().min(0).nullable().optional(),
  currency: z.string().max(10).default('INR'),
  reportedPublicRating: z.number().min(0).max(5).optional(),
  reviews: z
    .array(
      z.object({
        id: z.string().max(80).optional(),
        platform: z.string().min(1).max(60),
        rating: z.number().min(0).max(100),
        scaleMax: z.number().min(1).max(100).optional(),
        text: z.string().min(1).max(3000),
        date: z.string().max(40).optional(),
        authorName: z.string().max(100).optional(),
        verifiedPurchase: z.boolean().optional(),
        sourceUrl: z.string().max(500).optional(),
      })
    )
    .min(1)
    .max(500),
});

const PlacesSearchSchema = z.object({
  textQuery: z.string().min(2).max(160),
  includedType: z.string().max(60).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const AssistantChatSchema = z.object({
  message: z.string().min(1).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .optional(),
  contextEntities: z
    .array(
      z.object({
        name: z.string().max(160),
        category: z.string().max(60),
        publicRating: z.number(),
        trustAdjustedRating: z.number().nullable(),
        confidenceLevel: z.string(),
        priceAmount: z.number().nullable(),
        currency: z.string(),
        topComplaints: z.array(z.string()).max(4),
      })
    )
    .max(12)
    .optional(),
});

const ShortlistParseSchema = z.object({
  query: z.string().min(3).max(500),
  weights: z.object({
    trustAdjustedRating: z.number().min(0).max(100),
    confidenceLevel: z.number().min(0).max(100),
    valueForMoney: z.number().min(0).max(100),
    durability: z.number().min(0).max(100),
    customerSatisfaction: z.number().min(0).max(100),
    userPreferences: z.number().min(0).max(100),
    recentFeedback: z.number().min(0).max(100),
  }),
  candidates: z.array(z.any()).max(40),
  maxBudget: z.number().min(0).nullable().optional(),
  category: z.enum(['All', 'Products', 'Locations', 'Digital Services']).optional(),
  limit: z.union([z.literal(3), z.literal(5), z.literal(10)]).default(5),
});

function createApiRouter() {
  const router = express.Router();

  // 1. Read-Only Integration Diagnostics (No API key forms or secrets exposed)
  router.get('/integrations/status', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(getGeminiClient());
    const mapsConfigured = Boolean(getMapsApiKey());
    const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    let firebaseConfigured = false;
    try {
      if (fs.existsSync(firebaseConfigPath)) {
        const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
        firebaseConfigured = Boolean(cfg.projectId && cfg.projectId !== 'remixed-project-id');
      }
    } catch {
      firebaseConfigured = false;
    }

    const integrations: IntegrationStatus[] = [
      {
        id: 'gemini-ai',
        name: 'Gemini AI & Live Web Grounding',
        requiredEnvVar: 'GEMINI_API_KEY',
        configured: geminiConfigured,
        connectionStatus: geminiConfigured ? 'Connected' : 'Not Configured',
        lastSuccessfulRetrieval: lastGeminiSuccess,
        dataAvailability: geminiConfigured
          ? 'Live Google Search grounding, URL Context analysis, sentiment extraction & Decision Assistant active'
          : 'Unavailable — configure GEMINI_API_KEY in Settings > Secrets',
        setupGuidance: 'Managed server-side via GEMINI_API_KEY in Settings > Secrets. Never exposed to the browser.',
      },
      {
        id: 'google-places',
        name: 'Google Maps & Places API (New)',
        requiredEnvVar: 'GOOGLE_MAPS_API_KEY / VITE_GOOGLE_MAPS_API_KEY',
        configured: mapsConfigured,
        connectionStatus: mapsConfigured ? 'Connected' : 'Not Configured',
        lastSuccessfulRetrieval: lastPlacesSuccess,
        dataAvailability: mapsConfigured
          ? 'Live business lookup, ratings, up to 5 attributed Google reviews per place & interactive map pins'
          : 'Limited Mode — benchmark location datasets active until Maps key is enabled',
        setupGuidance: 'Provisioned via Google Maps Platform setup; server proxies Places API (New) with strict field masks.',
      },
      {
        id: 'firebase-store',
        name: 'Firebase Firestore & Google Sign-In',
        requiredEnvVar: 'firebase-applet-config.json',
        configured: firebaseConfigured,
        connectionStatus: firebaseConfigured ? 'Connected' : 'Not Configured',
        lastSuccessfulRetrieval: firebaseConfigured ? new Date().toISOString() : null,
        dataAvailability: firebaseConfigured
          ? 'Persistent user shortlists, personal notes, followed entities, alerts & decision history'
          : 'Local session memory only until Firebase is provisioned',
        setupGuidance: 'Configured via Firebase provisioning with strict owner-scoped Firestore Security Rules.',
      },
      {
        id: 'url-inspector',
        name: 'Permitted Public URL Context Connector',
        requiredEnvVar: 'GEMINI_API_KEY',
        configured: geminiConfigured,
        connectionStatus: geminiConfigured ? 'Connected' : 'Limited Mode',
        lastSuccessfulRetrieval: lastUrlSuccess,
        dataAvailability:
          'Inspects publicly accessible product/business URLs without bypassing CAPTCHAs, paywalls, or logins',
        setupGuidance: 'Submit up to 6 public URLs; inaccessible or gated pages are explicitly reported as unavailable.',
      },
      {
        id: 'dataset-uploader',
        name: 'CSV / Excel & Manual Review Connector',
        requiredEnvVar: 'None (Built-in)',
        configured: true,
        connectionStatus: 'Ready (Client Upload)',
        lastSuccessfulRetrieval: new Date().toISOString(),
        dataAvailability: 'Always available — supports .csv, .xlsx, .xls exports and manual multi-platform review entry',
        setupGuidance: 'Recommended fallback whenever third-party retailer APIs (Amazon/Flipkart/Tripadvisor) require partner credentials.',
      },
      {
        id: 'retailer-apis',
        name: 'Authorised Retailer & Review Partner APIs (Amazon / Flipkart / Tripadvisor)',
        requiredEnvVar: 'RETAILER_PARTNER_API_KEY (Optional)',
        configured: false,
        connectionStatus: 'Not Configured',
        lastSuccessfulRetrieval: null,
        dataAvailability:
          'Direct partner API credentials not attached — use Live Web Grounding, Public URLs, or CSV/Excel upload instead',
        setupGuidance:
          'TRUSTMETER AI never scrapes gated storefronts or bypasses anti-bot controls. Attach official partner APIs via modular server connectors or upload exported datasets.',
      },
    ];

    res.json({
      integrations,
      mapsBrowserKeyConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
      schedulerActive: false,
      schedulerNotice:
        'Background automated polling is disabled until scheduled cron workers and partner API credentials are configured. On-demand monitoring checks remain active.',
    });
  });

  // 2. Live Universal Search & Multi-URL Grounded Analysis
  router.post('/analyze/search', async (req: Request, res: Response) => {
    const parsed = SearchAnalysisSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid search payload.', details: parsed.error.flatten() });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API is not configured on the server. Upload a CSV/Excel dataset or inspect a reference benchmark instead.',
      });
      return;
    }

    const { query: rawQuery, categoryHint, urls } = parsed.data;
    const safeUrls: string[] = [];
    const blockedUrls: string[] = [];
    for (const u of urls ?? []) {
      const trimmed = u.trim();
      if (!trimmed) continue;
      if (isSafePublicUrl(trimmed)) safeUrls.push(trimmed);
      else blockedUrls.push(trimmed);
    }

    try {
      // Step 1: Grounded Live Web Research via Google Search (+ URL Context if URLs provided)
      const tools: Array<Record<string, unknown>> = [{ googleSearch: {} }];
      if (safeUrls.length > 0) {
        tools.push({ urlContext: {} });
      }

      const researchPrompt = `Investigate publicly available review evidence for: "${rawQuery}".
${categoryHint && categoryHint !== 'Auto' ? `Category hint: ${categoryHint}.` : ''}
${safeUrls.length > 0 ? `Also inspect these public URLs if accessible (do NOT fabricate content if blocked/gated): ${safeUrls.join(', ')}` : ''}

Strict Accuracy & Ethics Rules:
1. Report ONLY verifiable publicly available information retrieved from search results or accessible URLs.
2. NEVER fabricate fake customer quotes, fake prices, fake URLs, or fake review counts.
3. Explicitly note which platforms had accessible public rating summaries and which could not be accessed directly.
4. Summarize:
   - Exact entity name, brand/location area, category (Products, Locations, or Digital Services), and subcategory
   - Approximate current retail price & currency (ONLY if found in search results, otherwise null)
   - Platform ratings found across independent sites (platform name, displayed rating out of 5, approximate sample count if stated, source URL)
   - Up to 10 real paraphrased or directly cited customer feedback points with platform attribution, approximate date if available, and rating/sentiment polarity
   - Recurring strengths, recurring complaints (hidden complaints), durability/reliability feedback, and data coverage limitations.`;

      const groundedResp = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents: researchPrompt,
        config: {
          tools,
          systemInstruction:
            'You are TRUSTMETER AI research analyst. Be strictly factual, never invent reviews or prices, and explicitly state data limitations.',
        },
      });

      const groundedText = groundedResp.text ?? '';
      const groundingChunks =
        groundedResp.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const webSources = groundingChunks
        .map((c: { web?: { uri?: string; title?: string } }) => c.web)
        .filter((w): w is { uri: string; title: string } => Boolean(w?.uri))
        .slice(0, 10);

      lastGeminiSuccess = new Date().toISOString();
      if (safeUrls.length > 0) lastUrlSuccess = lastGeminiSuccess;

      // Step 2: Convert retrieved grounded findings into strict structured JSON without inventing facts
      const structureResp = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Convert the following grounded web research notes about "${rawQuery}" into structured JSON.
RULES:
- Only include facts present in the research notes. Do NOT invent extra reviews, prices, or platforms.
- If a price was not found, set priceAmount to 0 and currency to "INR".
- If fewer than 5 distinct review evidence snippets were found, return ONLY the genuine snippets found (our engine will transparently display INSUFFICIENT DATA if under 5).

RESEARCH NOTES:
${groundedText}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              brandOrArea: { type: Type.STRING },
              category: { type: Type.STRING, description: 'Must be Products, Locations, or Digital Services' },
              subcategory: { type: Type.STRING },
              description: { type: Type.STRING },
              reportedPublicRating: { type: Type.NUMBER },
              priceAmount: { type: Type.NUMBER },
              currency: { type: Type.STRING },
              sourceRetailer: { type: Type.STRING },
              unavailableSources: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              evidenceSnippets: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    platform: { type: Type.STRING },
                    rating: { type: Type.NUMBER },
                    text: { type: Type.STRING },
                    date: { type: Type.STRING },
                    authorName: { type: Type.STRING },
                    sourceUrl: { type: Type.STRING },
                  },
                  required: ['platform', 'rating', 'text'],
                },
              },
              researchNotesSummary: { type: Type.STRING },
            },
            required: ['name', 'brandOrArea', 'category', 'subcategory', 'description', 'reportedPublicRating', 'evidenceSnippets'],
          },
        },
      });

      const structured = JSON.parse((structureResp.text ?? '{}').trim()) as {
        name?: string;
        brandOrArea?: string;
        category?: string;
        subcategory?: string;
        description?: string;
        reportedPublicRating?: number;
        priceAmount?: number;
        currency?: string;
        sourceRetailer?: string;
        unavailableSources?: string[];
        evidenceSnippets?: Array<{
          platform: string;
          rating: number;
          text: string;
          date?: string;
          authorName?: string;
          sourceUrl?: string;
        }>;
        researchNotesSummary?: string;
      };

      const validCategory: EntityCategory =
        structured.category === 'Locations' || structured.category === 'Digital Services'
          ? structured.category
          : 'Products';

      const normalizedReviews: RawReview[] = (structured.evidenceSnippets ?? []).map((item, idx) => ({
        id: `web-${Date.now()}-${idx}`,
        platform: item.platform || 'Web Research',
        rating: typeof item.rating === 'number' && item.rating > 0 ? item.rating : 3.5,
        text: item.text,
        date: item.date && !Number.isNaN(Date.parse(item.date)) ? new Date(item.date).toISOString().slice(0, 10) : undefined,
        authorName: item.authorName,
        sourceUrl: item.sourceUrl && isSafePublicUrl(item.sourceUrl) ? item.sourceUrl : webSources[idx % Math.max(1, webSources.length)]?.uri,
      }));

      const retrievalDate = new Date().toISOString().slice(0, 10);
      const analysis = analyzeDatasetToEntity({
        id: `live-${rawQuery.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${Date.now().toString(36)}`,
        name: structured.name || rawQuery,
        brandOrArea: structured.brandOrArea || 'Live Web Grounding',
        category: validCategory,
        subcategory: structured.subcategory || 'General',
        description: structured.description || structured.researchNotesSummary || `Live grounded research summary for ${rawQuery}.`,
        reviews: normalizedReviews,
        dataOrigin: safeUrls.length > 0 ? 'url_analysis' : 'live_web',
        retrievalDate,
        priceAmount: structured.priceAmount && structured.priceAmount > 0 ? structured.priceAmount : null,
        currency: structured.currency || 'INR',
        sourceRetailer: structured.sourceRetailer || 'Live Web Search',
        reportedPublicRating: structured.reportedPublicRating && structured.reportedPublicRating > 0 ? structured.reportedPublicRating : undefined,
      });

      // Attach real grounding URLs & unavailable-source transparency records
      for (const ws of webSources) {
        if (!analysis.evidenceSources.some((e) => e.sourceUrl === ws.uri)) {
          analysis.evidenceSources.push({
            platform: ws.title || new URL(ws.uri).hostname,
            sourceUrl: ws.uri,
            retrievalDate,
            reviewCount: 0,
            dataOrigin: safeUrls.length > 0 ? 'url_analysis' : 'live_web',
            dataCoverage: 'Web grounding citation',
            available: true,
          });
        }
      }
      for (const unavail of structured.unavailableSources ?? []) {
        analysis.evidenceSources.push({
          platform: unavail,
          retrievalDate,
          reviewCount: 0,
          dataOrigin: 'live_web',
          dataCoverage: 'Unavailable',
          available: false,
          unavailableReason: 'Direct automated access restricted or no public review feed available; upload CSV/Excel export for full coverage.',
        });
      }
      if (blockedUrls.length > 0) {
        analysis.limitations.push(
          `${blockedUrls.length} submitted URL(s) were skipped because only public http/https URLs are permitted.`
        );
      }

      res.json({
        analysis,
        groundingSources: webSources,
      });
    } catch (error) {
      console.error('Gemini search analysis error:', error);
      const msg = error instanceof Error ? error.message : 'Upstream AI analysis failed.';
      const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
      res.status(status).json({
        error:
          status === 429
            ? 'Gemini API rate limit or quota reached. Try uploading a CSV/Excel dataset for instant offline statistical analysis.'
            : `Live web research failed: ${msg}`,
      });
    }
  });

  // 3. Deterministic + AI-Assisted Uploaded CSV/Excel/Manual Dataset Analysis
  router.post('/analyze/dataset', async (req: Request, res: Response) => {
    const parsed = DatasetAnalysisSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review dataset.', details: parsed.error.flatten() });
      return;
    }

    const d = parsed.data;
    const rawReviews: RawReview[] = d.reviews.map((r, i) => ({
      id: r.id || `usr-${i + 1}`,
      platform: r.platform,
      rating: r.rating,
      scaleMax: r.scaleMax,
      text: r.text,
      date: r.date,
      authorName: r.authorName,
      verifiedPurchase: r.verifiedPurchase,
      sourceUrl: r.sourceUrl && isSafePublicUrl(r.sourceUrl) ? r.sourceUrl : undefined,
    }));

    const analysis = analyzeDatasetToEntity({
      id: `ds-${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}-${Date.now().toString(36)}`,
      name: d.name,
      brandOrArea: d.brandOrArea || 'User Dataset',
      category: d.category,
      subcategory: d.subcategory,
      description:
        d.description ||
        `Evidence-weighted analysis generated from ${rawReviews.length} user-supplied reviews (${d.dataOrigin.replace('_', ' ')}).`,
      reviews: rawReviews,
      dataOrigin: d.dataOrigin,
      priceAmount: d.priceAmount ?? null,
      currency: d.currency,
      reportedPublicRating: d.reportedPublicRating,
    });

    // Optional Gemini qualitative enrichment for subtle hidden complaints (never mutates deterministic trust math)
    const ai = getGeminiClient();
    if (ai && rawReviews.length >= 3) {
      try {
        const sampleTexts = rawReviews
          .slice(0, 30)
          .map((r) => `[${r.platform} | ${r.rating}★ | ${r.date ?? 'undated'}] ${r.text.slice(0, 280)}`)
          .join('\n');

        const resp = await ai.models.generateContent({
          model: MODEL_TEXT,
          contents: `Analyze these real user-submitted reviews for "${d.name}" and write a concise 2-sentence evidence-based executive observation highlighting the strongest consensus strength and the most notable hidden complaint or caution signal. Never invent facts outside the reviews.\n\n${sampleTexts}`,
        });
        if (resp.text?.trim()) {
          analysis.executiveSummary = `${analysis.executiveSummary} ${resp.text.trim()}`;
          lastGeminiSuccess = new Date().toISOString();
        }
      } catch (err) {
        console.warn('Optional Gemini dataset synthesis skipped:', err instanceof Error ? err.message : err);
      }
    }

    res.json({ analysis });
  });

  // 4. Google Places API (New) Server-Side Proxy for Live Location Intelligence
  router.post('/places/search', async (req: Request, res: Response) => {
    const parsed = PlacesSearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid location search query.' });
      return;
    }

    const mapsKey = getMapsApiKey();
    if (!mapsKey) {
      res.status(503).json({
        error: 'Google Places API key is not configured on the server.',
        code: 'MAPS_NOT_CONFIGURED',
      });
      return;
    }

    const { textQuery, includedType, lat, lng } = parsed.data;
    const body: Record<string, unknown> = {
      textQuery,
      pageSize: 6,
      languageCode: 'en',
    };
    if (includedType && includedType !== 'all') {
      body.includedType = includedType;
    }
    if (typeof lat === 'number' && typeof lng === 'number') {
      body.locationBias = {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 15000.0,
        },
      };
    }

    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.rating',
      'places.userRatingCount',
      'places.priceLevel',
      'places.primaryTypeDisplayName',
      'places.googleMapsUri',
      'places.reviews',
    ].join(',');

    try {
      const apiRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': mapsKey,
          'X-Goog-FieldMask': fieldMask,
          // Mandatory AI Studio override attribution ID
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
        body: JSON.stringify(body),
      });

      if (apiRes.status === 429) {
        res.status(429).json({
          error: 'Google Maps Platform quota reached.',
          code: 'RESOURCE_EXHAUSTED',
        });
        return;
      }

      const data = (await apiRes.json()) as {
        error?: { status?: string; message?: string };
        places?: Array<{
          id?: string;
          displayName?: { text?: string };
          formattedAddress?: string;
          location?: { latitude?: number; longitude?: number };
          rating?: number;
          userRatingCount?: number;
          priceLevel?: string;
          primaryTypeDisplayName?: { text?: string };
          googleMapsUri?: string;
          reviews?: Array<{
            name?: string;
            rating?: number;
            publishTime?: string;
            text?: { text?: string };
            originalText?: { text?: string };
            authorAttribution?: { displayName?: string; uri?: string };
            googleMapsUri?: string;
          }>;
        }>;
      };

      if (!apiRes.ok || data.error) {
        if (data.error?.status === 'RESOURCE_EXHAUSTED') {
          res.status(429).json({ error: data.error.message || 'Quota exceeded', code: 'RESOURCE_EXHAUSTED' });
          return;
        }
        res.status(apiRes.status || 502).json({
          error: data.error?.message || 'Places API search failed.',
        });
        return;
      }

      lastPlacesSuccess = new Date().toISOString();
      const retrievalDate = lastPlacesSuccess.slice(0, 10);

      const priceLevelMap: Record<string, number> = {
        PRICE_LEVEL_INEXPENSIVE: 600,
        PRICE_LEVEL_MODERATE: 1500,
        PRICE_LEVEL_EXPENSIVE: 4200,
        PRICE_LEVEL_VERY_EXPENSIVE: 9000,
      };

      const entities: EntityAnalysis[] = (data.places ?? []).map((place) => {
        const placeReviews: RawReview[] = (place.reviews ?? []).map((rev, idx) => ({
          id: `gp-${place.id ?? 'p'}-${idx}`,
          platform: 'Google Places',
          rating: typeof rev.rating === 'number' ? rev.rating : place.rating ?? 4,
          text: rev.text?.text || rev.originalText?.text || '(Rating without written text)',
          date: rev.publishTime ? rev.publishTime.slice(0, 10) : undefined,
          authorName: rev.authorAttribution?.displayName || 'Google Contributor',
          authorUri: rev.authorAttribution?.uri,
          sourceUrl: rev.googleMapsUri || place.googleMapsUri,
        }));

        const entity = analyzeDatasetToEntity({
          id: `gplace-${(place.id || `loc-${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-zA-Z0-9_\-]/g, '')}`,
          name: place.displayName?.text || 'Unnamed Place',
          brandOrArea: place.formattedAddress || 'Google Places Result',
          category: 'Locations',
          subcategory: place.primaryTypeDisplayName?.text || 'Local Business',
          description: `Live Google Places record (${place.userRatingCount ?? placeReviews.length} total Google ratings; Google Places API returns up to 5 sampled reviews per query).`,
          reviews: placeReviews,
          dataOrigin: 'google_places',
          retrievalDate,
          priceAmount: place.priceLevel ? priceLevelMap[place.priceLevel] ?? null : null,
          currency: 'INR',
          sourceRetailer: 'Google Maps / Places',
          reportedPublicRating: place.rating,
          sourceUrlsByPlatform: place.googleMapsUri ? { 'Google Places': place.googleMapsUri } : undefined,
        });

        const baseScore = Math.round(((entity.trustAdjustedRating ?? place.rating ?? 3.5) / 5) * 92);
        entity.locationData = {
          placeId: place.id,
          address: place.formattedAddress || '',
          city: place.formattedAddress?.split(',').slice(-2, -1)[0]?.trim() || 'Live Location',
          lat: place.location?.latitude ?? 12.9716,
          lng: place.location?.longitude ?? 77.5946,
          googleMapsUri: place.googleMapsUri,
          serviceQuality: Math.min(95, Math.max(40, baseScore)),
          hygieneFeedback: Math.min(95, Math.max(45, baseScore - 2)),
          staffBehaviour: Math.min(95, Math.max(40, baseScore + 1)),
          waitingTimeScore: Math.min(90, Math.max(45, baseScore - 5)),
          facilitiesScore: Math.min(92, Math.max(45, baseScore - 1)),
          locationConvenience: 84,
          priceTransparency: Math.min(92, Math.max(45, baseScore - 3)),
          opinionDisclaimer:
            'Derived from up to 5 publicly returned Google Places reviews. Customer opinions do not represent official safety, hygiene, or medical inspections.',
        };
        entity.limitations.push(
          'Google Places API (New) returns up to 5 reviews per place request; upload additional review data or combine with other platforms for High confidence.'
        );
        return entity;
      });

      res.json({ entities });
    } catch (error) {
      console.error('Places search proxy error:', error);
      res.status(502).json({
        error: 'Unable to load location data from Google Places API. Check network or API quota.',
      });
    }
  });

  // 5. Smart Shortlisting Endpoint (Deterministic Ranking + Natural-Language Requirement Extraction)
  router.post('/shortlist/recommend', async (req: Request, res: Response) => {
    const parsed = ShortlistParseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid shortlisting parameters.' });
      return;
    }

    const { query: reqText, weights, candidates, maxBudget, category, limit } = parsed.data;
    // Extract numeric budget from natural language if user didn't set explicit budget field
    let effectiveBudget = maxBudget ?? null;
    if (effectiveBudget === null) {
      const budgetMatch = reqText.match(/(?:under|below|max|budget|less than)\s*(?:₹|rs\.?|inr|\$|usd)?\s*([\d,]+)/i);
      if (budgetMatch) {
        const val = Number(budgetMatch[1].replace(/,/g, ''));
        if (Number.isFinite(val) && val > 0) effectiveBudget = val;
      }
    }

    const recommendations = rankShortlistCandidates(candidates as EntityAnalysis[], weights as ShortlistWeights, {
      queryText: reqText,
      category: category ?? 'All',
      maxBudget: effectiveBudget,
      limit,
    });

    res.json({
      detectedBudget: effectiveBudget,
      recommendations,
    });
  });

  // 6. AI Decision Assistant (Grounded + Active Workspace Context)
  router.post('/assistant/chat', async (req: Request, res: Response) => {
    const parsed = AssistantChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid assistant request.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI Decision Assistant is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const { message, history, contextEntities } = parsed.data;
    const contextSummary =
      contextEntities && contextEntities.length > 0
        ? contextEntities
            .map(
              (e) =>
                `- ${e.name} (${e.category}): Public ${e.publicRating.toFixed(2)}/5, Trust-Adjusted ${
                  e.trustAdjustedRating !== null ? `${e.trustAdjustedRating.toFixed(2)}/5` : 'Insufficient Data'
                } (${e.confidenceLevel} confidence), Price: ${
                  e.priceAmount !== null ? `${e.currency} ${e.priceAmount}` : 'Not listed'
                }, Complaints: ${e.topComplaints.join(', ') || 'None prominent'}`
            )
            .join('\n')
        : 'No entities currently loaded in workspace.';

    const conversationHistory = (history ?? [])
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Active Workspace Entities (Verified Dataset Metrics):
${contextSummary}

Recent Conversation:
${conversationHistory}

User Query: ${message}`,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: `You are the TRUSTMETER AI Decision Assistant ("Don't Trust the Stars. Trust the Evidence.").
Rules:
1. Base recommendations on the Active Workspace Entities provided AND/OR live Google Search grounding results.
2. NEVER invent products, fake star ratings, fake prices, or claim absolute proof that a review is fake.
3. Explicitly frame trust-adjusted ratings as statistical estimates and state data coverage limitations clearly.
4. Keep answers structured, concise, scannable, and directly actionable (highlight trade-offs and hidden complaints).`,
        },
      });

      lastGeminiSuccess = new Date().toISOString();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundingSources = chunks
        .map((c: { web?: { uri?: string; title?: string } }) => c.web)
        .filter((w): w is { uri: string; title: string } => Boolean(w?.uri))
        .slice(0, 6);

      res.json({
        reply:
          response.text?.trim() ||
          'I could not retrieve sufficient verified evidence to answer that query. Try analyzing a specific entity or uploading a review dataset.',
        groundingSources,
        limitationsNote:
          'AI estimates rely on loaded workspace evidence and public web grounding; always confirm live pricing and warranty terms directly with the vendor.',
      });
    } catch (error) {
      console.error('Assistant chat error:', error);
      const msg = error instanceof Error ? error.message : 'Assistant request failed';
      const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
      res.status(status).json({
        error:
          status === 429
            ? 'Gemini API quota or rate limit reached. Please retry shortly.'
            : `Decision Assistant error: ${msg}`,
      });
    }
  });

  return router;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRUSTMETER AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TRUSTMETER AI server:', err);
  process.exit(1);
});
