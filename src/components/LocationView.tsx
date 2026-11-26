import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { ArrowUpRight, Loader2, MapPin, Navigation, Search, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EntityAnalysis } from '../lib/types';
import { formatCurrency, formatOriginLabel } from './ErrorBoundary';

const MAPS_BROWSER_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface LocationViewProps {
  entities: EntityAnalysis[];
  onLocationEntitiesLoaded: (newLocations: EntityAnalysis[]) => void;
  onSelectEntity: (entity: EntityAnalysis) => void;
  onSaveToShortlist: (entity: EntityAnalysis) => void;
}

const LOCATION_CATEGORIES = ['All', 'Cafes', 'Restaurants', 'Hotels', 'Hospitals', 'Local Business'];

export function LocationView({
  entities,
  onLocationEntitiesLoaded,
  onSelectEntity,
  onSaveToShortlist,
}: LocationViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [placeType, setPlaceType] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [minTrust, setMinTrust] = useState<number>(0);
  const [maxBudget, setMaxBudget] = useState<number>(15000);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(25);
  const [selectedLocId, setSelectedLocId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  const locationEntities = useMemo(() => {
    return entities.filter((e) => {
      if (e.category !== 'Locations' || !e.locationData) return false;
      if (catFilter !== 'All' && !e.subcategory.toLowerCase().includes(catFilter.toLowerCase().slice(0, 4))) {
        return false;
      }
      if (minTrust > 0 && (e.trustAdjustedRating ?? 0) < minTrust) return false;
      if (e.priceValue.priceAmount !== null && e.priceValue.priceAmount > maxBudget) return false;
      if (e.locationData.distanceKm !== undefined && e.locationData.distanceKm > maxDistanceKm) return false;
      return true;
    });
  }, [entities, catFilter, minTrust, maxBudget, maxDistanceKm]);

  const activeLocation = useMemo(
    () =>
      locationEntities.find((l) => l.id === selectedLocId) ||
      locationEntities[0] ||
      null,
    [locationEntities, selectedLocId]
  );

  const mapCenter = useMemo(() => {
    if (activeLocation?.locationData) {
      return { lat: activeLocation.locationData.lat, lng: activeLocation.locationData.lng };
    }
    if (userCoords) return userCoords;
    return { lat: 12.9516, lng: 77.6346 };
  }, [activeLocation, userCoords]);

  function requestGeolocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setError(null);
      },
      () => {
        setError('Location permission declined. You can still search any city or neighborhood by name.');
      }
    );
  }

  async function handleLivePlacesSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setError('Enter a business name, cuisine, hotel, hospital, or neighborhood (e.g., "specialty coffee in Indiranagar").');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/places/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textQuery: q,
          includedType: placeType !== 'all' ? placeType : undefined,
          lat: userCoords?.lat,
          lng: userCoords?.lng,
        }),
      });
      const data = await res.json();
      if (res.status === 429 || data.code === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        throw new Error(data.error || 'Google Maps Platform quota reached.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Google Places search unavailable.');
      }
      const list = Array.isArray(data.entities) ? (data.entities as EntityAnalysis[]) : [];
      if (list.length === 0) {
        setError('No places returned for that query. Try a broader neighborhood or category.');
      } else {
        onLocationEntitiesLoaded(list);
        setSelectedLocId(list[0].id);
        setCatFilter('All');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch live location data.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Universal Location &amp; Business Intelligence
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Evaluate restaurants, cafes, hotels, clinics, and local services across hygiene feedback, staff consistency, waiting time, and price transparency.
          </p>
        </div>

        <button
          type="button"
          onClick={requestGeolocation}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>{userCoords ? 'Location Bias Active' : 'Use My Location'}</span>
        </button>
      </div>

      {/* Mandatory Safety vs Customer Opinion Distinction Notice */}
      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <p>
          <strong>Customer Opinions vs Verified Safety:</strong> Location indicators reflect subjective customer review feedback only. TRUSTMETER AI never classifies a venue, hotel, or hospital as medically or physically unsafe solely from unverified reviews — always confirm official regulatory or accreditation records.
        </p>
      </div>

      {/* Live Google Places Search & Filters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <form onSubmit={handleLivePlacesSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <label htmlFor="places-search-input" className="sr-only">
              Search live places via Google Places API
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="places-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search live Google Places (e.g. Boutique hotels in Mumbai, Italian restaurants in Austin)..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            aria-label="Google Places category type"
            value={placeType}
            onChange={(e) => setPlaceType(e.target.value)}
            className="px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
          >
            <option value="all">All Place Types</option>
            <option value="restaurant">Restaurants</option>
            <option value="cafe">Cafes</option>
            <option value="lodging">Hotels &amp; Resorts</option>
            <option value="hospital">Hospitals &amp; Clinics</option>
            <option value="shopping_mall">Shopping Centres</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
            <span>{loading ? 'Searching Places...' : 'Search Live Places'}</span>
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <label htmlFor="loc-cat" className="block text-slate-500 mb-1">
              Category Filter
            </label>
            <select
              id="loc-cat"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              {LOCATION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="loc-trust" className="block text-slate-500 mb-1">
              Min Trust Score: <span className="font-mono font-semibold">{minTrust.toFixed(1)}</span>
            </label>
            <input
              id="loc-trust"
              type="range"
              min={0}
              max={4.5}
              step={0.5}
              value={minTrust}
              onChange={(e) => setMinTrust(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <label htmlFor="loc-budget" className="block text-slate-500 mb-1">
              Max Budget: <span className="font-mono font-semibold">{formatCurrency(maxBudget, 'INR')}</span>
            </label>
            <input
              id="loc-budget"
              type="range"
              min={500}
              max={15000}
              step={500}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <label htmlFor="loc-dist" className="block text-slate-500 mb-1">
              Max Distance: <span className="font-mono font-semibold">{maxDistanceKm} km</span>
            </label>
            <input
              id="loc-dist"
              type="range"
              min={2}
              max={25}
              step={1}
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        {error ? (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : null}
      </section>

      {/* Split Map + Location Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map Panel */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="w-full h-[420px]">
            {MAPS_BROWSER_KEY ? (
              <APIProvider apiKey={MAPS_BROWSER_KEY} language="en" region="IN">
                <GoogleMap
                  defaultCenter={mapCenter}
                  center={mapCenter}
                  defaultZoom={12}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  gestureHandling="greedy"
                  style={{ width: '100%', height: '100%' }}
                >
                  {locationEntities.map((loc) =>
                    loc.locationData ? (
                      <AdvancedMarker
                        key={loc.id}
                        position={{ lat: loc.locationData.lat, lng: loc.locationData.lng }}
                        title={loc.name}
                        onClick={() => setSelectedLocId(loc.id)}
                      >
                        <Pin
                          background={activeLocation?.id === loc.id ? '#2563EB' : '#0F172A'}
                          borderColor="#FFFFFF"
                          glyphColor="#FFFFFF"
                        />
                      </AdvancedMarker>
                    ) : null
                  )}
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 space-y-2">
                <MapPin className="w-8 h-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Interactive Map Canvas Ready for Browser Maps Key
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Coordinate markers and full location trust metrics remain inspectable below. Ensure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> is available to render interactive tiles.
                </p>
              </div>
            )}
          </div>

          {/* Active Location Detailed Dimension Breakdown */}
          {activeLocation?.locationData ? (
            <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeLocation.subcategory} · {formatOriginLabel(activeLocation.dataOrigin)} ·{' '}
                    {activeLocation.locationData.address}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeLocation.name}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {activeLocation.locationData.googleMapsUri ? (
                    <a
                      href={activeLocation.locationData.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400"
                    >
                      <span>Google Maps</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onSelectEntity(activeLocation)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                  >
                    Full Audit
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  { label: 'Service Quality', val: activeLocation.locationData.serviceQuality },
                  { label: 'Hygiene Feedback', val: activeLocation.locationData.hygieneFeedback },
                  { label: 'Staff Behaviour', val: activeLocation.locationData.staffBehaviour },
                  { label: 'Waiting Time', val: activeLocation.locationData.waitingTimeScore },
                  { label: 'Facilities', val: activeLocation.locationData.facilitiesScore },
                  { label: 'Convenience', val: activeLocation.locationData.locationConvenience },
                  { label: 'Price Transparency', val: activeLocation.locationData.priceTransparency },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <p className="text-[11px] text-slate-500">{metric.label}</p>
                    <p className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {metric.val}/100
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeLocation.locationData.opinionDisclaimer}
              </p>
            </div>
          ) : null}
        </div>

        {/* Location List */}
        <div className="lg:col-span-5 space-y-3">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {locationEntities.length} matching location{locationEntities.length === 1 ? '' : 's'}
          </p>
          {locationEntities.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-sm text-slate-500">
              No locations match the current filter sliders. Adjust filters or run a live Places search.
            </div>
          ) : (
            locationEntities.map((loc) => {
              const selected = activeLocation?.id === loc.id;
              return (
                <article
                  key={loc.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-500'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedLocId(loc.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {loc.subcategory} · {loc.locationData?.city}
                        {loc.locationData?.distanceKm !== undefined
                          ? ` · ${loc.locationData.distanceKm} km`
                          : ''}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {loc.name}
                      </h3>
                    </button>
                    <div className="text-right font-mono tabular-nums text-xs shrink-0">
                      <p className="font-bold text-blue-600 dark:text-blue-400">
                        {loc.trustAdjustedRating !== null
                          ? `${loc.trustAdjustedRating.toFixed(2)} Trust`
                          : 'Low Sample'}
                      </p>
                      <p className="text-slate-500">{loc.publicRating.toFixed(2)} Public</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2">
                    {loc.description}
                  </p>

                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-slate-500">
                      {formatCurrency(loc.priceValue.priceAmount, loc.priceValue.currency)} · {loc.confidenceLevel} conf
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSaveToShortlist(loc)}
                        className="text-slate-600 dark:text-slate-300 hover:underline font-medium"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectEntity(loc)}
                        className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
