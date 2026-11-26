import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INSUFFICIENT_DATA_NOTICE,
  analyzeDatasetToEntity,
  analyzeTimingClusters,
  buildHistoricalTrends,
  computeValueForMoneyScore,
  detectDuplicatesAndSimilarity,
  evaluateReviewAuthenticity,
  normalizeRating,
  parseCsvReviews,
  rankShortlistCandidates,
} from './trustEngine';
import type { RawReview, ShortlistWeights } from './types';

test('normalizeRating maps 5-star, 10-point, and 100-point scales accurately to 1-5', () => {
  assert.equal(normalizeRating(4.5, 5), 4.5);
  assert.equal(normalizeRating(8.4, 10), 4.2);
  assert.equal(normalizeRating(90, 100), 4.5);
  assert.equal(normalizeRating(0, 5), 1);
  assert.equal(normalizeRating(6, 5), 5);
});

test('short genuine reviews are NOT falsely labeled suspicious (Section 5 fairness rule)', () => {
  const shortReview: RawReview = {
    id: 'r-short',
    platform: 'Amazon',
    rating: 2,
    text: 'Battery drains fast.',
    date: '2026-09-12',
  };
  const analyzed = evaluateReviewAuthenticity(shortReview, {
    duplicateIds: new Set(),
    crossPlatformDuplicateIds: new Set(),
    burstReviewIds: new Set(),
  });
  assert.equal(analyzed.credibilityClass, 'Insufficient information');
  assert.notEqual(analyzed.credibilityClass, 'Potentially suspicious');
});

test('promotional boilerplate + duplicate cluster + rating mismatch triggers Potentially suspicious', () => {
  const reviews: RawReview[] = [
    {
      id: 'dup-1',
      platform: 'Amazon',
      rating: 5,
      text: 'Best product ever! 100% recommend! Must buy without hesitation, changed my life forever!!!',
      date: '2026-10-01',
    },
    {
      id: 'dup-2',
      platform: 'Flipkart',
      rating: 5,
      text: 'Best product ever! 100% recommend! Must buy without hesitation, changed my life forever!!!',
      date: '2026-10-01',
    },
  ];
  const dups = detectDuplicatesAndSimilarity(reviews);
  assert.equal(dups.duplicateIds.has('dup-1'), true);
  assert.equal(dups.crossPlatformDuplicateIds.has('dup-2'), true);

  const analyzed = evaluateReviewAuthenticity(reviews[0], {
    duplicateIds: dups.duplicateIds,
    crossPlatformDuplicateIds: dups.crossPlatformDuplicateIds,
    burstReviewIds: new Set(),
  });
  assert.equal(analyzed.credibilityClass, 'Potentially suspicious');
  assert.ok(analyzed.credibilityWeight < 0.5);
});

test('timing burst detector flags anomalous 48-hour five-star clusters across a multi-month timeline', () => {
  const reviews: RawReview[] = [
    { id: 't1', platform: 'Amazon', rating: 3, text: 'Decent build after two months of daily commuting.', date: '2026-06-05' },
    { id: 't2', platform: 'Amazon', rating: 4, text: 'Good screen brightness although charging gets slightly warm.', date: '2026-07-14' },
    { id: 't3', platform: 'Amazon', rating: 2, text: 'Camera focus struggles indoors after update.', date: '2026-08-20' },
    { id: 't4', platform: 'Amazon', rating: 4, text: 'Reliable battery backup for 9 hours of screen time.', date: '2026-09-10' },
    { id: 'b1', platform: 'Amazon', rating: 5, text: 'Best product ever must buy!', date: '2026-10-12' },
    { id: 'b2', platform: 'Amazon', rating: 5, text: 'Amazing 100% recommend!', date: '2026-10-12' },
    { id: 'b3', platform: 'Amazon', rating: 5, text: 'Worth every single penny five stars!', date: '2026-10-13' },
    { id: 'b4', platform: 'Amazon', rating: 5, text: 'Super awesome amazing product!', date: '2026-10-13' },
  ];
  const burst = analyzeTimingClusters(reviews);
  assert.equal(burst.hasBurstAnomaly, true);
  assert.equal(burst.burstReviewIds.has('b1'), true);
  assert.equal(burst.burstReviewIds.has('t1'), false);
});

test('insufficient data threshold enforces mandatory message when fewer than 5 reviews exist', () => {
  const entity = analyzeDatasetToEntity({
    id: 'tiny-1',
    name: 'Niche Espresso Grinder',
    brandOrArea: 'TestCo',
    category: 'Products',
    subcategory: 'Home Appliances',
    description: 'Compact burr grinder',
    dataOrigin: 'manual_input',
    reviews: [
      { id: '1', platform: 'Manual Input', rating: 5, text: 'Grinds evenly after 2 weeks of morning espresso.' },
      { id: '2', platform: 'Manual Input', rating: 4, text: 'Quiet motor, slight static retention on fine settings.' },
    ],
  });
  assert.equal(entity.trustAdjustedRating, null);
  assert.equal(entity.confidenceLevel, 'Insufficient');
  assert.equal(entity.insufficientDataMessage, INSUFFICIENT_DATA_NOTICE);
});

test('parseCsvReviews parses quoted commas, multi-scale ratings, and dates cleanly', () => {
  const csv = [
    'platform,rating,date,verified,review',
    'Amazon,4.5,2026-08-15,true,"Solid battery life after 3 months, though camera is average."',
    'Flipkart,8,2026-09-02,false,"Good build quality and smooth screen."',
  ].join('\n');

  const parsed = parseCsvReviews(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].platform, 'Amazon');
  assert.equal(parsed[0].verifiedPurchase, true);
  assert.equal(parsed[1].scaleMax, 10);
  assert.equal(normalizeRating(parsed[1].rating, parsed[1].scaleMax), 4);
});

test('historical trends filter accurately by date window and value-for-money avoids rewarding low-trust cheap items', () => {
  const cheapLowTrust = computeValueForMoneyScore({
    trustAdjustedRating: 2.7,
    priceAmount: 8000,
    categoryMedianPrice: 20000,
    durabilityScore: 38,
    frequentComplaintCount: 3,
  });
  const fairlyPricedHighTrust = computeValueForMoneyScore({
    trustAdjustedRating: 4.4,
    priceAmount: 19500,
    categoryMedianPrice: 20000,
    durabilityScore: 86,
    frequentComplaintCount: 0,
  });
  assert.ok((fairlyPricedHighTrust.score ?? 0) > (cheapLowTrust.score ?? 0) + 25);

  const entity = analyzeDatasetToEntity({
    id: 'hist-1',
    name: 'Test Phone',
    brandOrArea: 'BrandX',
    category: 'Products',
    subcategory: 'Smartphones',
    description: 'Midrange smartphone',
    dataOrigin: 'csv_upload',
    reviews: [
      { id: '1', platform: 'Amazon', rating: 5, date: '2025-08-01', text: 'Great battery backup after 3 weeks of heavy usage.' },
      { id: '2', platform: 'Amazon', rating: 4, date: '2026-02-15', text: 'Smooth display and fast charging, camera is decent.' },
      { id: '3', platform: 'Flipkart', rating: 4, date: '2026-07-10', text: 'Reliable daily performance, no overheating.' },
      { id: '4', platform: 'Flipkart', rating: 3, date: '2026-10-20', text: 'Battery drains slightly faster after recent software update.' },
      { id: '5', platform: 'Amazon', rating: 4, date: '2026-11-12', text: 'Good durability and crisp screen after 1 month.' },
    ],
  });
  const last90 = buildHistoricalTrends(entity.reviews, '90d', new Date('2026-11-26'));
  assert.equal(last90.hasDatedHistory, true);
  assert.equal(last90.buckets.length, 2); // Oct 2026 & Nov 2026
});

test('rankShortlistCandidates ranks by weighted trust & durability rather than highest public stars alone', () => {
  const highStarsSuspicious = analyzeDatasetToEntity({
    id: 'susp-phone',
    name: 'HypePhone X',
    brandOrArea: 'Hype',
    category: 'Products',
    subcategory: 'Smartphones',
    description: 'Budget smartphone',
    priceAmount: 19999,
    currency: 'INR',
    categoryMedianPrice: 22000,
    dataOrigin: 'benchmark',
    reviews: [
      { id: 's1', platform: 'Amazon', rating: 5, date: '2026-10-01', text: 'Best product ever! 100% recommend! Must buy without hesitation!!!' },
      { id: 's2', platform: 'Flipkart', rating: 5, date: '2026-10-01', text: 'Best product ever! 100% recommend! Must buy without hesitation!!!' },
      { id: 's3', platform: 'Amazon', rating: 5, date: '2026-10-02', text: 'Worth every single penny five stars all the way super awesome amazing!!!' },
      { id: 's4', platform: 'Amazon', rating: 5, date: '2026-10-02', text: 'Changed my life forever buy without hesitation best in the universe!!!' },
      { id: 's5', platform: 'Amazon', rating: 1, date: '2026-10-20', verifiedPurchase: true, text: 'Screen cracked and battery overheating problem after 3 weeks, terrible support and broken charging port.' },
      { id: 's6', platform: 'Flipkart', rating: 2, date: '2026-11-01', verifiedPurchase: true, text: 'Overheating issue during calls and slow laggy UI after 1 month of usage, durability feels poor.' },
    ],
  });

  const honestReliable = analyzeDatasetToEntity({
    id: 'solid-phone',
    name: 'SteadyPhone 5G',
    brandOrArea: 'Steady',
    category: 'Products',
    subcategory: 'Smartphones',
    description: 'Reliable battery and durable camera smartphone',
    priceAmount: 21999,
    currency: 'INR',
    categoryMedianPrice: 22000,
    dataOrigin: 'benchmark',
    reviews: [
      { id: 'h1', platform: 'Amazon', rating: 4.5, date: '2026-07-10', verifiedPurchase: true, text: 'Consistent two-day battery life after 2 months; camera is crisp in daylight although low-light video is modest.' },
      { id: 'h2', platform: 'Flipkart', rating: 4.5, date: '2026-08-18', verifiedPurchase: true, text: 'Sturdy build quality and smooth performance after 6 weeks of heavy work usage; charging stays cool.' },
      { id: 'h3', platform: 'Amazon', rating: 4.0, date: '2026-09-12', verifiedPurchase: true, text: 'Reliable camera and durable frame; speakers could be louder however value for money is very good.' },
      { id: 'h4', platform: 'Flipkart', rating: 4.5, date: '2026-10-05', verifiedPurchase: true, text: 'Zero heating or lag after 3 months, battery still delivers 8 hours screen-on time consistently.' },
      { id: 'h5', platform: 'Amazon', rating: 4.5, date: '2026-11-04', verifiedPurchase: true, text: 'Clean software and dependable customer service; solid everyday durability.' },
      { id: 'h6', platform: 'Flipkart', rating: 4.0, date: '2026-11-15', verifiedPurchase: true, text: 'Good battery and accurate colors on camera; slight weight trade-off for the large cell.' },
    ],
  });

  const weights: ShortlistWeights = {
    trustAdjustedRating: 30,
    confidenceLevel: 15,
    valueForMoney: 15,
    durability: 20,
    customerSatisfaction: 10,
    userPreferences: 5,
    recentFeedback: 5,
  };

  const ranked = rankShortlistCandidates([highStarsSuspicious, honestReliable], weights, {
    queryText: 'reliable battery durable camera smartphone',
    maxBudget: 25000,
    limit: 3,
  });

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].entity.id, 'solid-phone');
  assert.ok(ranked[0].whyShortlist.includes('SteadyPhone 5G'));
});
