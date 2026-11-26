import { analyzeDatasetToEntity } from './trustEngine';
import type { EntityAnalysis, RawReview } from './types';

const IMG_SMARTPHONE = '/src/assets/images/entity_smartphone_pro_1795714932108.jpg';
const IMG_LAPTOP = '/src/assets/images/entity_laptop_air_1795714933600.jpg';
const IMG_AUDIO = '/src/assets/images/entity_earbuds_anc_1795714934702.jpg';
const IMG_CAFE = '/src/assets/images/entity_cafe_roastery_1795714932720.jpg';
const IMG_HOTEL = '/src/assets/images/entity_boutique_hotel_1795714935324.jpg';

function buildNordicPulsePhone(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'np-1', platform: 'Amazon', rating: 5, date: '2026-04-12', verifiedPurchase: true, authorName: 'Rohan M.', text: 'After 3 weeks of daily work calls and navigation, the battery consistently ends the day at 35%. Daylight camera color accuracy is reliable, though low-light video has mild grain.' },
    { id: 'np-2', platform: 'Amazon', rating: 4, date: '2026-05-04', verifiedPurchase: true, authorName: 'Sneha K.', text: 'Solid build quality and crisp 120Hz OLED display. Charging takes around 50 minutes without excessive heating. Downside is the pre-installed utility folder, easy to uninstall.' },
    { id: 'np-3', platform: 'Flipkart', rating: 4, date: '2026-05-22', verifiedPurchase: true, authorName: 'Arjun V.', text: 'Used for 6 weeks now. Battery life is genuinely impressive (8.5 hours screen-on time). Camera focus is fast outdoors; indoor shutter speed slows slightly.' },
    { id: 'np-4', platform: 'Flipkart', rating: 5, date: '2026-06-11', verifiedPurchase: true, authorName: 'Meera D.', text: 'Switched from a pricier flagship and appreciated the clean software and dependable warranty support when I needed a replacement charging cable.' },
    { id: 'np-5', platform: 'Amazon', rating: 4, date: '2026-06-29', verifiedPurchase: true, authorName: 'Karthik P.', text: 'Sturdy matte frame resists scratches even without a heavy case. However, the mono bottom speaker is only average for movies.' },
    { id: 'np-6', platform: 'Flipkart', rating: 4, date: '2026-07-15', verifiedPurchase: true, authorName: 'Divya R.', text: 'Reliable battery backup and smooth multitasking across 2 months of heavy office usage. No thermal throttling during 45-minute video calls.' },
    { id: 'np-7', platform: 'Amazon', rating: 3, date: '2026-08-03', verifiedPurchase: true, authorName: 'Vikram S.', text: 'Good battery and clean screen, although the ultrawide camera drops sharpness at dusk and delivery packaging arrived slightly dented.' },
    { id: 'np-8', platform: 'Flipkart', rating: 5, date: '2026-08-21', verifiedPurchase: true, authorName: 'Ananya B.', text: 'Best balanced phone under 25k for durability and battery endurance. Dropped it twice on tile with the included bumper and zero cracks.' },
    { id: 'np-9', platform: 'Amazon', rating: 4, date: '2026-09-09', verifiedPurchase: true, authorName: 'Nikhil G.', text: 'Consistent performance after 4 months. Security patches arrive monthly. Charging brick included in the box adds genuine value.' },
    { id: 'np-10', platform: 'Flipkart', rating: 4, date: '2026-09-27', verifiedPurchase: true, authorName: 'Priya T.', text: 'Smooth UI with zero random freezes. Battery easily lasts 1.5 days on moderate usage. Front camera softens skin slightly in portrait mode.' },
    { id: 'np-11', platform: 'Amazon', rating: 5, date: '2026-10-08', verifiedPurchase: true, authorName: 'Siddharth N.', text: 'Measured 9 hours of mixed Wi-Fi and 5G usage after the October update. Build feels sturdy and value for money is strong.' },
    { id: 'np-12', platform: 'Flipkart', rating: 4, date: '2026-10-19', verifiedPurchase: true, authorName: 'Ishita L.', text: 'Very dependable everyday phone. Fingerprint scanner is quick, though wireless charging is absent at this price.' },
    { id: 'np-13', platform: 'Amazon', rating: 2, date: '2026-10-28', verifiedPurchase: true, authorName: 'Gaurav H.', text: 'Ultrawide camera focus struggled indoors and customer support took 3 days to clarify my invoice query.' },
    { id: 'np-14', platform: 'Flipkart', rating: 5, date: '2026-11-02', verifiedPurchase: true, authorName: 'Tanvi W.', text: 'Six months in and battery health still feels unchanged. Reliable call reception and clear display in direct sunlight.' },
    { id: 'np-15', platform: 'Amazon', rating: 5, date: '2026-11-05', authorName: 'PromoUser99', text: 'Best product ever! 100% recommend! Must buy without hesitation, worth every single penny!!!' },
    { id: 'np-16', platform: 'Flipkart', rating: 4, date: '2026-11-11', verifiedPurchase: true, authorName: 'Deepak C.', text: 'Solid durability and cool thermal management during long GPS drives. Camera is dependable in daylight.' },
    { id: 'np-17', platform: 'Amazon', rating: 4, date: '2026-11-16', verifiedPurchase: true, authorName: 'Neha J.', text: 'Good battery and clean interface. Speakers could be richer, however the overall reliability beats flashier rivals.' },
    { id: 'np-18', platform: 'Flipkart', rating: 5, date: '2026-11-21', verifiedPurchase: true, authorName: 'Pranav A.', text: 'Smooth performance after 2 weeks of heavy travel; dual-SIM 5G battery drain is much lower than my previous handset.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'nord-edge-5g',
    name: 'NordicPulse Edge 5G (256GB)',
    brandOrArea: 'NordicPulse',
    category: 'Products',
    subcategory: 'Smartphones',
    description: 'Mid-range 5G smartphone focused on two-day battery endurance, matte aluminum frame durability, and clean software updates.',
    imageUrl: IMG_SMARTPHONE,
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 22999,
    currency: 'INR',
    sourceRetailer: 'Amazon & Flipkart Reference',
    categoryMedianPrice: 24000,
    reportedPublicRating: 4.35,
    reviews,
  });

  base.relatedAlternativeIds = ['veloce-x9-ultra', 'quietcore-anc-4'];
  base.priceValue.comparisonTag = 'Best overall trust';
  return base;
}

function buildVelocePhone(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'vx-1', platform: 'Amazon', rating: 5, date: '2026-10-14', authorName: 'DealHunter01', text: 'Best product ever! 100% recommend! Must buy without hesitation, changed my life forever!!!' },
    { id: 'vx-2', platform: 'Flipkart', rating: 5, date: '2026-10-14', authorName: 'FastBuyer88', text: 'Best product ever! 100% recommend! Must buy without hesitation, changed my life forever!!!' },
    { id: 'vx-3', platform: 'Amazon', rating: 5, date: '2026-10-14', authorName: 'StarReview22', text: 'Worth every single penny five stars all the way! Super awesome amazing, blindly buy!!!' },
    { id: 'vx-4', platform: 'Amazon', rating: 5, date: '2026-10-15', authorName: 'TopShopper7', text: 'Exceeded every expectation! No flaws at all! Best in the universe, 100% recommend!!!' },
    { id: 'vx-5', platform: 'Flipkart', rating: 5, date: '2026-10-15', authorName: 'QuickFan44', text: 'Worth every single penny five stars all the way! Super awesome amazing, blindly buy!!!' },
    { id: 'vx-6', platform: 'Amazon', rating: 5, date: '2026-10-15', authorName: 'LuckyStar9', text: 'Best product ever! Highly recommended to everyone! Buy without hesitation!!!' },
    { id: 'vx-7', platform: 'Amazon', rating: 2, date: '2026-06-18', verifiedPurchase: true, authorName: 'Manish T.', text: 'After 4 weeks of usage the phone starts overheating during normal camera recording and battery drops 30% in two hours.' },
    { id: 'vx-8', platform: 'Flipkart', rating: 2, date: '2026-07-10', verifiedPurchase: true, authorName: 'Kavita P.', text: 'Overheating issue while charging and screen flicker appeared in month two. Service center had no spare display in stock.' },
    { id: 'vx-9', platform: 'Amazon', rating: 1, date: '2026-08-19', verifiedPurchase: true, authorName: 'Harsh B.', text: 'Charging port stopped working after 7 weeks. Durability feels poor and warranty support was slow and unresponsive.' },
    { id: 'vx-10', platform: 'Flipkart', rating: 3, date: '2026-09-04', verifiedPurchase: true, authorName: 'Sonal M.', text: 'Fast display and bright colors, however battery drain and back-panel heating during 5G calls are frustrating.' },
    { id: 'vx-11', platform: 'Amazon', rating: 2, date: '2026-09-25', verifiedPurchase: true, authorName: 'Ritesh K.', text: 'Camera oversaturates photos and phone gets uncomfortably warm after 20 minutes of navigation. Laggy UI after update.' },
    { id: 'vx-12', platform: 'Flipkart', rating: 4, date: '2026-10-02', verifiedPurchase: true, authorName: 'Aarti S.', text: 'Good screen brightness and sleek weight for light browsing, although battery barely finishes one full workday.' },
    { id: 'vx-13', platform: 'Amazon', rating: 1, date: '2026-10-29', verifiedPurchase: true, authorName: 'Varun D.', text: 'Overheating problem persists even after factory reset; hidden bloatware ads pop up on the lock screen.' },
    { id: 'vx-14', platform: 'Flipkart', rating: 2, date: '2026-11-08', verifiedPurchase: true, authorName: 'Pooja N.', text: 'Battery drain worsened after 3 months and customer support refused replacement despite heating defect.' },
    { id: 'vx-15', platform: 'Amazon', rating: 3, date: '2026-11-18', verifiedPurchase: true, authorName: 'Kunal R.', text: 'Nice specs on paper, however durability and thermal management fall short of the 4.7 headline rating.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'veloce-x9-ultra',
    name: 'Veloce X9 Ultra 5G',
    brandOrArea: 'Veloce Mobile',
    category: 'Products',
    subcategory: 'Smartphones',
    description: 'Heavily promoted budget flagship displaying a high headline star average alongside concentrated promotional bursts and recurring thermal complaints.',
    imageUrl: IMG_SMARTPHONE,
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 21499,
    currency: 'INR',
    sourceRetailer: 'Amazon & Flipkart Reference',
    categoryMedianPrice: 24000,
    reportedPublicRating: 4.68,
    reviews,
  });

  base.relatedAlternativeIds = ['nord-edge-5g'];
  return base;
}

function buildAeroSlateLaptop(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'as-1', platform: 'Amazon', rating: 5, date: '2026-05-14', verifiedPurchase: true, authorName: 'Aditi R.', text: 'Used for 4 months of React and Docker builds. Crisp OLED screen, silent fans under moderate load, and 11 hours real battery life.' },
    { id: 'as-2', platform: 'Flipkart', rating: 4, date: '2026-06-08', verifiedPurchase: true, authorName: 'Sameer K.', text: 'Very sturdy aluminum chassis and comfortable keyboard travel. Only downside is limited USB-A ports requiring a dongle.' },
    { id: 'as-3', platform: 'Amazon', rating: 4, date: '2026-07-02', verifiedPurchase: true, authorName: 'Tanmay G.', text: 'Reliable performance for video editing and coding. Speakers are clear, though the glossy screen reflects overhead office lights.' },
    { id: 'as-4', platform: 'G2', rating: 5, date: '2026-07-24', verifiedPurchase: true, authorName: 'Elena M.', text: 'Deployed 12 units across our engineering team. Zero hardware failures over 5 months and consistent battery health.' },
    { id: 'as-5', platform: 'Flipkart', rating: 3, date: '2026-08-15', verifiedPurchase: true, authorName: 'Nitin V.', text: 'Great speed and portability, however the hinge developed a slight creak after 3 months of travel.' },
    { id: 'as-6', platform: 'Amazon', rating: 5, date: '2026-09-01', verifiedPurchase: true, authorName: 'Shruti P.', text: 'Light weight makes commuting effortless. Fast USB-C charging tops up 60% in 35 minutes.' },
    { id: 'as-7', platform: 'G2', rating: 4, date: '2026-09-19', verifiedPurchase: true, authorName: 'Marcus H.', text: 'Strong build quality and responsive trackpad. Customer warranty turnaround took 5 business days when a charger failed.' },
    { id: 'as-8', platform: 'Flipkart', rating: 4, date: '2026-10-06', verifiedPurchase: true, authorName: 'Raghav S.', text: 'Smooth multitasking with 16GB RAM; thermal fan noise ramps up only during long 4K exports.' },
    { id: 'as-9', platform: 'Amazon', rating: 5, date: '2026-10-22', verifiedPurchase: true, authorName: 'Nandini B.', text: 'Color-accurate OLED display is fantastic for Figma design work. Durable metal lid resists flex.' },
    { id: 'as-10', platform: 'Flipkart', rating: 2, date: '2026-11-03', verifiedPurchase: true, authorName: 'Abhishek J.', text: 'Right hinge loosened slightly and delivery took 4 days longer than promised.' },
    { id: 'as-11', platform: 'Amazon', rating: 4, date: '2026-11-14', verifiedPurchase: true, authorName: 'Kiran L.', text: 'Consistent battery endurance and quiet keyboard; slightly pricey compared to plastic laptops but durability justifies the cost.' },
    { id: 'as-12', platform: 'G2', rating: 5, date: '2026-11-20', verifiedPurchase: true, authorName: 'Claire D.', text: 'Dependable travel workstation after 6 months of weekly flights; reliable sleep-wake behavior.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'aero-slate-14',
    name: 'AeroSlate 14 Pro OLED',
    brandOrArea: 'AeroSlate',
    category: 'Products',
    subcategory: 'Laptops',
    description: '14-inch anodized aluminum ultrabook with 2.8K OLED panel, 16GB RAM, and long-cycle battery targeted at developers and designers.',
    imageUrl: IMG_LAPTOP,
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 74990,
    currency: 'INR',
    sourceRetailer: 'Amazon, Flipkart & G2 Reference',
    categoryMedianPrice: 79000,
    reportedPublicRating: 4.38,
    reviews,
  });
  base.priceValue.comparisonTag = 'Most consistent customer experience';
  return base;
}

function buildQuietCoreAudio(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'qc-1', platform: 'Amazon', rating: 5, date: '2026-06-12', verifiedPurchase: true, authorName: 'Devika S.', text: 'Active noise cancellation cuts cabin hum cleanly on 6-hour flights. Battery lasts over 32 hours per charge.' },
    { id: 'qc-2', platform: 'Flipkart', rating: 4, date: '2026-07-05', verifiedPurchase: true, authorName: 'Aakash M.', text: 'Comfortable clamping force for 4-hour work sessions. Multipoint Bluetooth switching works smoothly between laptop and phone.' },
    { id: 'qc-3', platform: 'Amazon', rating: 4, date: '2026-08-09', verifiedPurchase: true, authorName: 'Zoya H.', text: 'Balanced sound signature without muddy bass. Microphone pickup is clear indoors although windy streets introduce noise.' },
    { id: 'qc-4', platform: 'Flipkart', rating: 3, date: '2026-09-14', verifiedPurchase: true, authorName: 'Harish N.', text: 'Great ANC and battery backup, however the faux-leather earpads started peeling after 9 months in humid weather.' },
    { id: 'qc-5', platform: 'Amazon', rating: 5, date: '2026-10-01', verifiedPurchase: true, authorName: 'Ritu A.', text: 'Solid hinge folding mechanism and compact carry case. Value for money beats headphones twice the price.' },
    { id: 'qc-6', platform: 'Flipkart', rating: 4, date: '2026-10-18', verifiedPurchase: true, authorName: 'Vivek P.', text: 'Reliable connection with zero random drops over 3 months of daily commuting.' },
    { id: 'qc-7', platform: 'Amazon', rating: 2, date: '2026-11-02', verifiedPurchase: true, authorName: 'Sandeep R.', text: 'Earpad cushion stitching split early and replacement pads were overpriced on the official store.' },
    { id: 'qc-8', platform: 'Flipkart', rating: 5, date: '2026-11-15', verifiedPurchase: true, authorName: 'Mitali K.', text: 'Quiet, comfortable, and fast USB-C top-up gives 5 hours in 10 minutes. Very happy with overall durability.' },
    { id: 'qc-9', platform: 'Amazon', rating: 4, date: '2026-11-22', verifiedPurchase: true, authorName: 'Naman T.', text: 'Accurate neutral audio and strong battery endurance; transparency mode sounds slightly artificial.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'quietcore-anc-4',
    name: 'QuietCore Studio ANC-4',
    brandOrArea: 'QuietCore Audio',
    category: 'Products',
    subcategory: 'Electronics',
    description: 'Over-ear wireless ANC headphones with 35-hour battery endurance, dual-device multipoint, and foldable aluminum headband.',
    imageUrl: IMG_AUDIO,
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 14990,
    currency: 'INR',
    sourceRetailer: 'Amazon & Flipkart Reference',
    categoryMedianPrice: 18500,
    reportedPublicRating: 4.28,
    reviews,
  });
  base.priceValue.comparisonTag = 'Best value for money';
  return base;
}

function buildRoastCraftCafe(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'rc-1', platform: 'Google Maps', rating: 5, date: '2026-06-20', authorName: 'Aarav N.', text: 'Visited twice this month. Espresso extraction is consistently clean, open kitchen looks spotless, and staff explained single-origin beans politely.' },
    { id: 'rc-2', platform: 'Tripadvisor', rating: 4, date: '2026-07-11', authorName: 'Sarah W.', text: 'Bright airy seating and transparent menu pricing with no surprise service fees. Weekend brunch wait reached 25 minutes around 11am.' },
    { id: 'rc-3', platform: 'Google Maps', rating: 5, date: '2026-08-03', authorName: 'Rhea C.', text: 'Fresh sourdough toast and reliable Wi-Fi for weekday mornings. Restrooms and prep counters were notably clean.' },
    { id: 'rc-4', platform: 'Tripadvisor', rating: 4, date: '2026-08-29', authorName: 'Prakash M.', text: 'Polite staff and great pour-over coffee, although parking on 12th Main can take 10 minutes on Saturday.' },
    { id: 'rc-5', platform: 'Google Maps', rating: 5, date: '2026-09-18', authorName: 'Maya L.', text: 'Consistent quality over 6 months of visits. Waitstaff remembers allergies and checks temperatures carefully.' },
    { id: 'rc-6', platform: 'Google Maps', rating: 3, date: '2026-10-05', authorName: 'Karan V.', text: 'Coffee is solid and hygiene is good, however Sunday morning waiting time stretched to 35 minutes for a table.' },
    { id: 'rc-7', platform: 'Tripadvisor', rating: 5, date: '2026-10-21', authorName: 'David K.', text: 'Calm architectural space, accurate menu descriptions, and reasonable prices for specialty roastery quality.' },
    { id: 'rc-8', platform: 'Google Maps', rating: 4, date: '2026-11-04', authorName: 'Shreya D.', text: 'Fresh ingredients and friendly baristas; indoor acoustics get a bit lively during peak noon rush.' },
    { id: 'rc-9', platform: 'Google Maps', rating: 5, date: '2026-11-17', authorName: 'Rohan P.', text: 'Best neighborhood roastery for reliable hygiene, crisp cold brew, and attentive staff.' },
    { id: 'rc-10', platform: 'Tripadvisor', rating: 4, date: '2026-11-21', authorName: 'Anjali S.', text: 'Great food quality and clean open counter; wish they took advance table reservations on weekends.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'roast-craft-indiranagar',
    name: 'RoastCraft Roastery & Kitchen',
    brandOrArea: 'Indiranagar, Bengaluru',
    category: 'Locations',
    subcategory: 'Cafes',
    description: 'Specialty coffee roastery and sunlit all-day bistro evaluated across hygiene, staff consistency, menu price transparency, and peak wait times.',
    imageUrl: IMG_CAFE,
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 1200,
    currency: 'INR',
    sourceRetailer: 'Google Maps & Tripadvisor Reference',
    categoryMedianPrice: 1400,
    reportedPublicRating: 4.5,
    reviews,
  });

  base.locationData = {
    address: '100 Feet Road, 12th Main, Indiranagar, Bengaluru 560038',
    city: 'Bengaluru',
    lat: 12.9718,
    lng: 77.6412,
    distanceKm: 1.8,
    serviceQuality: 88,
    hygieneFeedback: 93,
    staffBehaviour: 91,
    waitingTimeScore: 68,
    facilitiesScore: 86,
    locationConvenience: 82,
    priceTransparency: 92,
    opinionDisclaimer:
      'Location scores summarize publicly submitted customer opinions only and do not constitute official health, hygiene, or safety inspections.',
  };
  base.priceValue.comparisonTag = 'Most reliable feedback';
  base.relatedAlternativeIds = ['veranda-courtyard-hotel', 'meridian-care-hospital'];
  return base;
}

function buildVerandaHotel(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'vh-1', platform: 'Google Maps', rating: 5, date: '2026-10-10', authorName: 'Guest901', text: 'Best product ever! 100% recommend! Exceeded every expectation, no flaws at all!!!' },
    { id: 'vh-2', platform: 'Tripadvisor', rating: 5, date: '2026-10-10', authorName: 'StayFan99', text: 'Best product ever! 100% recommend! Exceeded every expectation, no flaws at all!!!' },
    { id: 'vh-3', platform: 'Google Maps', rating: 5, date: '2026-10-11', authorName: 'TravelJoy5', text: 'Worth every single penny five stars all the way! Highly recommended to everyone!!!' },
    { id: 'vh-4', platform: 'Tripadvisor', rating: 5, date: '2026-10-11', authorName: 'HappyVisit3', text: 'Super awesome amazing hotel! Buy without hesitation, changed my life forever!!!' },
    { id: 'vh-5', platform: 'Google Maps', rating: 3, date: '2026-07-14', authorName: 'Nikhil B.', text: 'Courtyard architecture is lovely and rooms are clean, however check-in wait took 40 minutes and breakfast had hidden surcharge fees.' },
    { id: 'vh-6', platform: 'Tripadvisor', rating: 2, date: '2026-08-19', authorName: 'Rachel G.', text: 'Hidden resort fee added at checkout despite prepaid booking. Air conditioning was noisy at night and staff response was slow.' },
    { id: 'vh-7', platform: 'Google Maps', rating: 4, date: '2026-09-07', authorName: 'Suresh P.', text: 'Quiet location and spotless lobby; room service menu prices are steep compared to nearby cafes.' },
    { id: 'vh-8', platform: 'Tripadvisor', rating: 3, date: '2026-09-28', authorName: 'Claire B.', text: 'Pretty timber courtyard and comfortable bedding, although housekeeping missed a room refresh and front desk waiting time was long.' },
    { id: 'vh-9', platform: 'Google Maps', rating: 4, date: '2026-11-01', authorName: 'Vikram K.', text: 'Good facilities and clean pool area; verify whether taxes and breakfast are included to avoid billing surprises.' },
    { id: 'vh-10', platform: 'Tripadvisor', rating: 2, date: '2026-11-14', authorName: 'Meenakshi R.', text: 'Hidden charges for early check-in and slow Wi-Fi in courtyard wing rooms despite premium nightly rate.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'veranda-courtyard-hotel',
    name: 'The Veranda Courtyard Boutique Hotel',
    brandOrArea: 'Koramangala, Bengaluru',
    category: 'Locations',
    subcategory: 'Hotels',
    description: 'Design-forward boutique property with strong courtyard aesthetics, but cross-platform analysis reveals checkout fee complaints and promotional bursts.',
    imageUrl: IMG_HOTEL,
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 8400,
    currency: 'INR',
    sourceRetailer: 'Google Maps & Tripadvisor Reference',
    categoryMedianPrice: 7800,
    reportedPublicRating: 4.55,
    reviews,
  });

  base.locationData = {
    address: '80 Feet Road, 4th Block Koramangala, Bengaluru 560034',
    city: 'Bengaluru',
    lat: 12.9352,
    lng: 77.6245,
    distanceKm: 3.4,
    serviceQuality: 66,
    hygieneFeedback: 84,
    staffBehaviour: 70,
    waitingTimeScore: 54,
    facilitiesScore: 81,
    locationConvenience: 79,
    priceTransparency: 48,
    opinionDisclaimer:
      'Location scores summarize publicly submitted customer opinions only and do not constitute official hospitality grading or safety certifications.',
  };
  base.relatedAlternativeIds = ['roast-craft-indiranagar'];
  return base;
}

function buildMeridianClinic(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'mc-1', platform: 'Google Maps', rating: 5, date: '2026-07-08', authorName: 'Lakshmi R.', text: 'Doctors take time to explain test reports clearly and diagnostic billing is itemized upfront with no hidden charges.' },
    { id: 'mc-2', platform: 'Google Maps', rating: 4, date: '2026-08-14', authorName: 'Pradeep K.', text: 'Clean reception and sanitary waiting rooms. Specialist appointments can run 20 minutes late in the evening slot.' },
    { id: 'mc-3', platform: 'Google Maps', rating: 5, date: '2026-09-09', authorName: 'Smita V.', text: 'Polite nursing staff, digital lab records sent the same afternoon, and wheelchair-accessible entrance.' },
    { id: 'mc-4', platform: 'Google Maps', rating: 3, date: '2026-10-02', authorName: 'Anil D.', text: 'Good consultation clarity, however pharmacy queue wait took 25 minutes on Monday morning.' },
    { id: 'mc-5', platform: 'Google Maps', rating: 4, date: '2026-10-27', authorName: 'Farah M.', text: 'Transparent consultation fee and clean facilities. Parking attendant was helpful.' },
    { id: 'mc-6', platform: 'Google Maps', rating: 5, date: '2026-11-16', authorName: 'Rajeshwari S.', text: 'Thorough follow-up scheduling and courteous front desk staff across three visits this quarter.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'meridian-care-hospital',
    name: 'Meridian Multi-Specialty Clinic',
    brandOrArea: 'HSR Layout, Bengaluru',
    category: 'Locations',
    subcategory: 'Hospitals',
    description: 'Outpatient multi-specialty medical clinic analyzed strictly for administrative service, waiting time, cleanliness feedback, and billing transparency.',
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 900,
    currency: 'INR',
    sourceRetailer: 'Google Maps Reference',
    categoryMedianPrice: 1000,
    reportedPublicRating: 4.35,
    reviews,
  });

  base.locationData = {
    address: '27th Main Road, Sector 1, HSR Layout, Bengaluru 560102',
    city: 'Bengaluru',
    lat: 12.9121,
    lng: 77.6446,
    distanceKm: 4.9,
    serviceQuality: 86,
    hygieneFeedback: 91,
    staffBehaviour: 89,
    waitingTimeScore: 67,
    facilitiesScore: 85,
    locationConvenience: 80,
    priceTransparency: 90,
    opinionDisclaimer:
      'IMPORTANT: Customer reviews reflect subjective service and waiting experiences only. Never draw medical quality or clinical safety conclusions solely from online reviews; verify accreditation with official health authorities.',
  };
  base.limitations.push(
    'Medical & Safety Safeguard: Review sentiment reflects administrative and service perceptions only, never clinical outcomes or medical safety.'
  );
  return base;
}

function buildLedgerFlowSaas(): EntityAnalysis {
  const reviews: RawReview[] = [
    { id: 'lf-1', platform: 'G2', rating: 5, date: '2026-06-15', verifiedPurchase: true, authorName: 'Priya V. (Ops Lead)', text: 'Automated monthly invoice reconciliation cut our finance close time from 4 days to 6 hours. Reliable uptime across 8 months.' },
    { id: 'lf-2', platform: 'Trustpilot', rating: 4, date: '2026-07-22', verifiedPurchase: true, authorName: 'Jordan T.', text: 'Clean dashboard and accurate CSV exports. Onboarding support responded within 2 hours.' },
    { id: 'lf-3', platform: 'G2', rating: 4, date: '2026-08-18', verifiedPurchase: true, authorName: 'Karan S.', text: 'Solid API webhooks and dependable permissions model, although custom report builder has a learning curve.' },
    { id: 'lf-4', platform: 'Trustpilot', rating: 2, date: '2026-09-12', verifiedPurchase: true, authorName: 'Hannah L.', text: 'Product works well, however annual subscription auto-renewal required emailing support 30 days ahead — felt like hidden cancellation friction.' },
    { id: 'lf-5', platform: 'G2', rating: 5, date: '2026-10-04', verifiedPurchase: true, authorName: 'Rakesh M.', text: 'Fast sync with accounting ledgers and transparent tier limits for teams under 15 seats.' },
    { id: 'lf-6', platform: 'Trustpilot', rating: 2, date: '2026-10-25', verifiedPurchase: true, authorName: 'Ben C.', text: 'Hidden charge when adding extra API seats mid-cycle without a clear confirmation prompt; refund took 10 days.' },
    { id: 'lf-7', platform: 'G2', rating: 4, date: '2026-11-10', verifiedPurchase: true, authorName: 'Nadia P.', text: 'Very consistent software reliability and thoughtful keyboard shortcuts; billing portal needs clearer renewal reminders.' },
    { id: 'lf-8', platform: 'App Store', rating: 4, date: '2026-11-19', verifiedPurchase: true, authorName: 'Owen K.', text: 'Mobile companion app approves expenses swiftly without crashes; dark mode readability is crisp.' },
  ];

  const base = analyzeDatasetToEntity({
    id: 'ledgerflow-cloud',
    name: 'LedgerFlow Cloud Workspace',
    brandOrArea: 'LedgerFlow Inc.',
    category: 'Digital Services',
    subcategory: 'Software',
    description: 'Cloud financial operations & invoicing platform evaluated across G2, Trustpilot, and App Store for uptime, usability, and billing transparency.',
    dataOrigin: 'benchmark',
    retrievalDate: '2026-11-24',
    priceAmount: 1499,
    currency: 'INR',
    sourceRetailer: 'G2, Trustpilot & App Store Reference',
    categoryMedianPrice: 1800,
    reportedPublicRating: 4.15,
    reviews,
  });
  base.priceValue.comparisonTag = 'Best within budget';
  return base;
}

export const BENCHMARK_ENTITIES: EntityAnalysis[] = [
  buildNordicPulsePhone(),
  buildVelocePhone(),
  buildAeroSlateLaptop(),
  buildQuietCoreAudio(),
  buildRoastCraftCafe(),
  buildVerandaHotel(),
  buildMeridianClinic(),
  buildLedgerFlowSaas(),
];

export const SAMPLE_CSV_TEMPLATE = `platform,rating,date,verified,author,review
Amazon,5,2026-08-10,true,Rohan M.,"Consistent 2-day battery backup after 3 months of daily office calls. Camera colors are accurate in daylight, though low-light video has mild grain."
Flipkart,4,2026-09-02,true,Ananya B.,"Sturdy matte build quality and smooth 120Hz screen. No overheating during charging, however speakers are average."
Amazon,5,2026-10-12,false,PromoUser1,"Best product ever! 100% recommend! Must buy without hesitation, changed my life forever!!!"
Flipkart,5,2026-10-12,false,PromoUser2,"Best product ever! 100% recommend! Must buy without hesitation, changed my life forever!!!"
Amazon,5,2026-10-13,false,PromoUser3,"Worth every single penny five stars all the way! Super awesome amazing, blindly buy!!!"
Amazon,5,2026-10-13,false,PromoUser4,"Exceeded every expectation! No flaws at all! Best in the universe, 100% recommend!!!"
Flipkart,2,2026-10-25,true,Vikram S.,"Battery drains noticeably faster after the latest update and customer support took 4 days to reply."
Amazon,4,2026-11-05,true,Meera D.,"Reliable daily performance and clean software without ads. Charging cable feels durable after 2 months."
Flipkart,3,2026-11-14,true,Karthik P.,"Good display and decent value for money, although ultrawide camera struggles indoors."
Amazon,4,2026-11-20,true,Neha J.,"Solid build and predictable battery endurance; slight weight trade-off for the larger cell."`;
