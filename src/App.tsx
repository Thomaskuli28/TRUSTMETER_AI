import type { User } from 'firebase/auth';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AssistantDrawer } from './components/AssistantDrawer';
import { CompareView } from './components/CompareView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActivePage } from './components/Header';
import { HomeView } from './components/HomeView';
import { LocationView } from './components/LocationView';
import { ResultView } from './components/ResultView';
import { ShortlistView } from './components/ShortlistView';
import { WorkspaceView } from './components/WorkspaceView';
import { BENCHMARK_ENTITIES } from './lib/benchmarkEntities';
import {
  deleteAnalysisFromFirestore,
  deleteFollowedFromFirestore,
  deleteShortlistFromFirestore,
  isFirebaseConfigured,
  loadUserWorkspaceFromFirestore,
  markAlertReadInFirestore,
  sanitizeId,
  saveAlertToFirestore,
  saveAnalysisHistoryToFirestore,
  saveFollowedToFirestore,
  saveShortlistToFirestore,
  signInWithGoogle,
  signOutUser,
  subscribeToAuth,
} from './lib/firebase';
import type {
  EntityAnalysis,
  EntityCategory,
  FollowedEntityDoc,
  MonitoringAlertDoc,
  SavedAnalysisDoc,
  ShortlistDoc,
  ShortlistItemSummary,
} from './lib/types';

const DEFAULT_GUEST_SHORTLISTS: ShortlistDoc[] = [
  {
    id: 'sl-smartphones',
    ownerId: 'guest',
    name: 'My Next Smartphone',
    category: 'Products',
    notes: 'Priority: 2-day battery endurance, clean UI, and low overheating reports under ₹25,000.',
    items: [
      {
        entityId: BENCHMARK_ENTITIES[0].id,
        name: BENCHMARK_ENTITIES[0].name,
        category: BENCHMARK_ENTITIES[0].category,
        subcategory: BENCHMARK_ENTITIES[0].subcategory,
        publicRating: BENCHMARK_ENTITIES[0].publicRating,
        trustAdjustedRating: BENCHMARK_ENTITIES[0].trustAdjustedRating,
        confidenceLevel: BENCHMARK_ENTITIES[0].confidenceLevel,
        priceAmount: BENCHMARK_ENTITIES[0].priceValue.priceAmount,
        currency: BENCHMARK_ENTITIES[0].priceValue.currency,
        addedAt: '2026-11-24',
      },
    ],
    createdAt: '2026-11-24T08:00:00Z',
    updatedAt: '2026-11-24T08:00:00Z',
  },
  {
    id: 'sl-restaurants',
    ownerId: 'guest',
    name: 'Restaurants to Visit',
    category: 'Locations',
    notes: 'Looking for verified cleanliness feedback and transparent menu pricing in Bengaluru.',
    items: [
      {
        entityId: BENCHMARK_ENTITIES[4].id,
        name: BENCHMARK_ENTITIES[4].name,
        category: BENCHMARK_ENTITIES[4].category,
        subcategory: BENCHMARK_ENTITIES[4].subcategory,
        publicRating: BENCHMARK_ENTITIES[4].publicRating,
        trustAdjustedRating: BENCHMARK_ENTITIES[4].trustAdjustedRating,
        confidenceLevel: BENCHMARK_ENTITIES[4].confidenceLevel,
        priceAmount: BENCHMARK_ENTITIES[4].priceValue.priceAmount,
        currency: BENCHMARK_ENTITIES[4].priceValue.currency,
        addedAt: '2026-11-24',
      },
    ],
    createdAt: '2026-11-24T08:05:00Z',
    updatedAt: '2026-11-24T08:05:00Z',
  },
];

function TrustMeterShell() {
  const [darkMode, setDarkMode] = useState(false);
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [entities, setEntities] = useState<EntityAnalysis[]>(BENCHMARK_ENTITIES);
  const [activeEntity, setActiveEntity] = useState<EntityAnalysis>(BENCHMARK_ENTITIES[0]);
  const [recentIds, setRecentIds] = useState<string[]>([
    BENCHMARK_ENTITIES[0].id,
    BENCHMARK_ENTITIES[1].id,
    BENCHMARK_ENTITIES[4].id,
  ]);
  const [compareIds, setCompareIds] = useState<string[]>([
    BENCHMARK_ENTITIES[0].id,
    BENCHMARK_ENTITIES[1].id,
    BENCHMARK_ENTITIES[2].id,
  ]);

  // Personalization & Firebase state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [shortlists, setShortlists] = useState<ShortlistDoc[]>(DEFAULT_GUEST_SHORTLISTS);
  const [followed, setFollowed] = useState<FollowedEntityDoc[]>([
    {
      id: 'fl-veloce',
      ownerId: 'guest',
      entityId: BENCHMARK_ENTITIES[1].id,
      entityName: BENCHMARK_ENTITIES[1].name,
      category: BENCHMARK_ENTITIES[1].subcategory,
      baselineTrustRating: BENCHMARK_ENTITIES[1].trustAdjustedRating ?? 3.1,
      baselinePublicRating: BENCHMARK_ENTITIES[1].publicRating,
      baselinePrice: BENCHMARK_ENTITIES[1].priceValue.priceAmount ?? 21499,
      currency: 'INR',
      alertThresholdDrop: 0.25,
      createdAt: '2026-11-24T08:10:00Z',
      updatedAt: '2026-11-24T08:10:00Z',
    },
  ]);
  const [alerts, setAlerts] = useState<MonitoringAlertDoc[]>([
    {
      id: 'al-initial-1',
      ownerId: 'guest',
      entityId: BENCHMARK_ENTITIES[1].id,
      entityName: BENCHMARK_ENTITIES[1].name,
      alertType: 'negative_spike',
      severity: 'high',
      message:
        '48-hour 5-star promotional burst detected alongside recurring overheating & battery drain reports in verified purchases.',
      read: false,
      createdAt: '2026-11-24T08:15:00Z',
    },
  ]);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysisDoc[]>(
    BENCHMARK_ENTITIES.slice(0, 3).map((e) => ({
      id: `an-${e.id}`,
      ownerId: 'guest',
      entityId: e.id,
      entityName: e.name,
      category: e.category,
      sourceType: e.dataOrigin,
      publicRating: e.publicRating,
      trustAdjustedRating: e.trustAdjustedRating ?? 0,
      confidenceLevel: e.confidenceLevel,
      totalReviews: e.totalReviewsAnalysed,
      priceAmount: e.priceValue.priceAmount ?? 0,
      currency: e.priceValue.currency,
      summary: e.executiveSummary.slice(0, 220),
      createdAt: '2026-11-24T08:00:00Z',
    }))
  );

  // Modals / Drawers / Quota Banner
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [saveModalEntity, setSaveModalEntity] = useState<EntityAnalysis | null>(null);
  const [selectedShortlistId, setSelectedShortlistId] = useState<string>(DEFAULT_GUEST_SHORTLISTS[0].id);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Ensure every navigation change opens cleanly at the top of the viewport
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activePage, activeEntity.id]);

  // Listen for Case A Google Maps Demo Key quota exceeded events
  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Subscribe to Firebase Auth & hydrate Firestore workspace when authenticated
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsub = subscribeToAuth(async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const remote = await loadUserWorkspaceFromFirestore(firebaseUser.uid);
          if (remote.shortlists.length > 0) setShortlists(remote.shortlists);
          if (remote.followed.length > 0) setFollowed(remote.followed);
          if (remote.alerts.length > 0) setAlerts(remote.alerts);
          if (remote.analyses.length > 0) setSavedAnalyses(remote.analyses);
        } catch (err) {
          console.error('Failed to sync workspace from Firestore:', err);
        }
      }
    });
    return unsub;
  }, []);

  function notify(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  async function handleSignIn() {
    setAuthLoading(true);
    try {
      const signedUser = await signInWithGoogle();
      notify(`Signed in as ${signedUser.displayName || signedUser.email}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Sign-In could not complete.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOutUser();
    notify('Signed out of cloud workspace.');
  }

  function recordAnalysisHistory(entity: EntityAnalysis) {
    setRecentIds((prev) => [entity.id, ...prev.filter((id) => id !== entity.id)].slice(0, 8));
    const docRecord: SavedAnalysisDoc = {
      id: sanitizeId(`an-${entity.id}-${Date.now().toString(36)}`),
      ownerId: user?.uid || 'guest',
      entityId: entity.id,
      entityName: entity.name,
      category: entity.category,
      sourceType: entity.dataOrigin,
      publicRating: entity.publicRating,
      trustAdjustedRating: entity.trustAdjustedRating ?? 0,
      confidenceLevel: entity.confidenceLevel,
      totalReviews: entity.totalReviewsAnalysed,
      priceAmount: entity.priceValue.priceAmount ?? 0,
      currency: entity.priceValue.currency,
      summary: entity.executiveSummary.slice(0, 400),
      createdAt: new Date().toISOString(),
    };
    setSavedAnalyses((prev) => [docRecord, ...prev.filter((a) => a.entityId !== entity.id)].slice(0, 20));
    if (user) {
      void saveAnalysisHistoryToFirestore(user.uid, docRecord).catch(console.error);
    }
  }

  function handleSelectEntity(entity: EntityAnalysis) {
    setActiveEntity(entity);
    setActivePage('result');
    setRecentIds((prev) => [entity.id, ...prev.filter((id) => id !== entity.id)].slice(0, 8));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAnalysisCreated(newEntity: EntityAnalysis) {
    setEntities((prev) => [newEntity, ...prev.filter((e) => e.id !== newEntity.id)]);
    setActiveEntity(newEntity);
    recordAnalysisHistory(newEntity);
    setActivePage('result');
    notify(`Completed evidence audit for ${newEntity.name}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleToggleCompare(entity: EntityAnalysis) {
    setCompareIds((prev) => {
      if (prev.includes(entity.id)) {
        notify(`Removed ${entity.name} from comparison.`);
        return prev.filter((id) => id !== entity.id);
      }
      if (prev.length >= 5) {
        notify('Comparison supports up to 5 entities simultaneously. Remove one first.');
        return prev;
      }
      notify(`Added ${entity.name} to comparison.`);
      return [...prev, entity.id];
    });
  }

  function handleCreateShortlist(name: string, category: EntityCategory | 'Mixed', notes: string) {
    const now = new Date().toISOString();
    const newDoc: ShortlistDoc = {
      id: sanitizeId(`sl-${Date.now().toString(36)}`),
      ownerId: user?.uid || 'guest',
      name,
      category,
      notes,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    setShortlists((prev) => [newDoc, ...prev]);
    setSelectedShortlistId(newDoc.id);
    if (user) {
      void saveShortlistToFirestore(user.uid, newDoc, true).catch(console.error);
    }
    notify(`Created shortlist "${name}".`);
  }

  function handleAddEntityToShortlist(shortlistId: string, entity: EntityAnalysis) {
    const summary: ShortlistItemSummary = {
      entityId: entity.id,
      name: entity.name,
      category: entity.category,
      subcategory: entity.subcategory,
      publicRating: entity.publicRating,
      trustAdjustedRating: entity.trustAdjustedRating,
      confidenceLevel: entity.confidenceLevel,
      priceAmount: entity.priceValue.priceAmount,
      currency: entity.priceValue.currency,
      addedAt: new Date().toISOString().slice(0, 10),
    };

    let updatedDoc: ShortlistDoc | null = null;
    setShortlists((prev) =>
      prev.map((sl) => {
        if (sl.id !== shortlistId) return sl;
        if (sl.items.some((i) => i.entityId === entity.id)) {
          updatedDoc = sl;
          return sl;
        }
        updatedDoc = {
          ...sl,
          items: [summary, ...sl.items].slice(0, 25),
          updatedAt: new Date().toISOString(),
        };
        return updatedDoc;
      })
    );
    if (user && updatedDoc) {
      void saveShortlistToFirestore(user.uid, updatedDoc, false).catch(console.error);
    }
    setSaveModalEntity(null);
    notify(`Saved ${entity.name} to shortlist.`);
  }

  function handleUpdateShortlistNotes(shortlistId: string, notes: string) {
    let updatedDoc: ShortlistDoc | null = null;
    setShortlists((prev) =>
      prev.map((sl) => {
        if (sl.id !== shortlistId) return sl;
        updatedDoc = { ...sl, notes, updatedAt: new Date().toISOString() };
        return updatedDoc;
      })
    );
    if (user && updatedDoc) {
      void saveShortlistToFirestore(user.uid, updatedDoc, false).catch(console.error);
    }
    notify('Updated shortlist notes.');
  }

  function handleRemoveShortlistItem(shortlistId: string, entityId: string) {
    let updatedDoc: ShortlistDoc | null = null;
    setShortlists((prev) =>
      prev.map((sl) => {
        if (sl.id !== shortlistId) return sl;
        updatedDoc = {
          ...sl,
          items: sl.items.filter((i) => i.entityId !== entityId),
          updatedAt: new Date().toISOString(),
        };
        return updatedDoc;
      })
    );
    if (user && updatedDoc) {
      void saveShortlistToFirestore(user.uid, updatedDoc, false).catch(console.error);
    }
  }

  function handleDeleteShortlist(shortlistId: string) {
    setShortlists((prev) => prev.filter((sl) => sl.id !== shortlistId));
    if (user) {
      void deleteShortlistFromFirestore(user.uid, shortlistId).catch(console.error);
    }
    notify('Deleted shortlist.');
  }

  function handleToggleFollow(entity: EntityAnalysis) {
    const existing = followed.find((f) => f.entityId === entity.id);
    if (existing) {
      setFollowed((prev) => prev.filter((f) => f.id !== existing.id));
      if (user) void deleteFollowedFromFirestore(user.uid, existing.id).catch(console.error);
      notify(`Stopped following ${entity.name}.`);
      return;
    }

    const now = new Date().toISOString();
    const newFollow: FollowedEntityDoc = {
      id: sanitizeId(`fl-${entity.id}`),
      ownerId: user?.uid || 'guest',
      entityId: entity.id,
      entityName: entity.name,
      category: entity.subcategory,
      baselineTrustRating: entity.trustAdjustedRating ?? entity.publicRating,
      baselinePublicRating: entity.publicRating,
      baselinePrice: entity.priceValue.priceAmount ?? 0,
      currency: entity.priceValue.currency,
      alertThresholdDrop: 0.25,
      createdAt: now,
      updatedAt: now,
    };
    setFollowed((prev) => [newFollow, ...prev]);
    if (user) void saveFollowedToFirestore(user.uid, newFollow).catch(console.error);
    notify(`Following ${entity.name} for trust-score and price alerts.`);
  }

  function handleRunMonitoringCheck() {
    const newAlerts: MonitoringAlertDoc[] = [];
    for (const f of followed) {
      const current = entities.find((e) => e.id === f.entityId);
      if (!current) continue;
      const gap = current.publicRating - (current.trustAdjustedRating ?? current.publicRating);
      if (gap >= 0.4 || current.suspiciousCount >= 3) {
        newAlerts.push({
          id: sanitizeId(`al-${f.entityId}-${Date.now().toString(36)}`),
          ownerId: user?.uid || 'guest',
          entityId: f.entityId,
          entityName: f.entityName,
          alertType: 'trust_drop',
          severity: gap >= 0.6 ? 'high' : 'medium',
          message: `On-demand check: ${f.entityName} shows a ${gap.toFixed(
            2
          )}-star gap between public rating (${current.publicRating.toFixed(2)}) and trust-adjusted estimate (${(
            current.trustAdjustedRating ?? 0
          ).toFixed(2)}), with ${current.suspiciousCount} suspicious review(s).`,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (newAlerts.length === 0) {
      notify('On-demand check complete: all followed entities remain stable.');
      return;
    }

    setAlerts((prev) => [...newAlerts, ...prev]);
    if (user) {
      for (const al of newAlerts) {
        void saveAlertToFirestore(user.uid, al).catch(console.error);
      }
    }
    notify(`Generated ${newAlerts.length} monitoring alert(s).`);
  }

  function handleMarkAlertRead(alertId: string) {
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, read: true } : a)));
    if (user) void markAlertReadInFirestore(user.uid, alertId).catch(console.error);
  }

  function handleDeleteSavedAnalysis(analysisId: string) {
    setSavedAnalyses((prev) => prev.filter((a) => a.id !== analysisId));
    if (user) void deleteAnalysisFromFirestore(user.uid, analysisId).catch(console.error);
  }

  const recentEntities = recentIds
    .map((id) => entities.find((e) => e.id === id))
    .filter((e): e is EntityAnalysis => Boolean(e));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Required Case A Demo Key Quota Exceeded Top Banner */}
      {gmpQuotaExceeded ? (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      ) : null}

      <Header
        activePage={activePage}
        onNavigate={setActivePage}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onOpenAssistant={() => setAssistantOpen(true)}
        unreadAlertsCount={alerts.filter((a) => !a.read).length}
        compareCount={compareIds.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6">
        {activePage === 'home' ? (
          <HomeView
            entities={entities}
            recentAnalyses={recentEntities}
            shortlists={shortlists}
            onSelectEntity={handleSelectEntity}
            onAnalysisCreated={handleAnalysisCreated}
            onOpenShortlistEngine={() => setActivePage('shortlist')}
            onOpenLocations={() => setActivePage('locations')}
            onOpenWorkspace={() => setActivePage('workspace')}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
        ) : null}

        {activePage === 'result' ? (
          <ResultView
            entity={activeEntity}
            allEntities={entities}
            isCompared={compareIds.includes(activeEntity.id)}
            isFollowed={followed.some((f) => f.entityId === activeEntity.id)}
            onBack={() => setActivePage('home')}
            onToggleCompare={handleToggleCompare}
            onSaveToShortlist={(e) => {
              setSaveModalEntity(e);
              if (shortlists[0]) setSelectedShortlistId(shortlists[0].id);
            }}
            onToggleFollow={handleToggleFollow}
            onSelectEntity={handleSelectEntity}
            onOpenCompare={() => setActivePage('compare')}
          />
        ) : null}

        {activePage === 'shortlist' ? (
          <ShortlistView
            entities={entities}
            onSelectEntity={handleSelectEntity}
            onSaveToShortlist={(e) => {
              setSaveModalEntity(e);
              if (shortlists[0]) setSelectedShortlistId(shortlists[0].id);
            }}
            onToggleCompare={handleToggleCompare}
          />
        ) : null}

        {activePage === 'compare' ? (
          <CompareView
            allEntities={entities}
            selectedIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onSelectEntity={handleSelectEntity}
          />
        ) : null}

        {activePage === 'locations' ? (
          <LocationView
            entities={entities}
            onLocationEntitiesLoaded={(newLocs) => {
              setEntities((prev) => {
                const existingIds = new Set(prev.map((e) => e.id));
                const fresh = newLocs.filter((l) => !existingIds.has(l.id));
                return [...fresh, ...prev];
              });
              notify(`Loaded ${newLocs.length} live location(s) from Google Places.`);
            }}
            onSelectEntity={handleSelectEntity}
            onSaveToShortlist={(e) => {
              setSaveModalEntity(e);
              if (shortlists[0]) setSelectedShortlistId(shortlists[0].id);
            }}
          />
        ) : null}

        {activePage === 'workspace' ? (
          <WorkspaceView
            user={user}
            authLoading={authLoading}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            shortlists={shortlists}
            followed={followed}
            alerts={alerts}
            savedAnalyses={savedAnalyses}
            allEntities={entities}
            onCreateShortlist={handleCreateShortlist}
            onUpdateShortlistNotes={handleUpdateShortlistNotes}
            onRemoveShortlistItem={handleRemoveShortlistItem}
            onDeleteShortlist={handleDeleteShortlist}
            onUnfollow={(id) => {
              setFollowed((prev) => prev.filter((f) => f.id !== id));
              if (user) void deleteFollowedFromFirestore(user.uid, id).catch(console.error);
            }}
            onRunMonitoringCheck={handleRunMonitoringCheck}
            onMarkAlertRead={handleMarkAlertRead}
            onDeleteSavedAnalysis={handleDeleteSavedAnalysis}
            onSelectEntityById={(id) => {
              const found = entities.find((e) => e.id === id);
              if (found) handleSelectEntity(found);
              else notify('Full review payload for that older record is not loaded in this session.');
            }}
          />
        ) : null}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>
            TRUSTMETER AI · Don&apos;t Trust the Stars. Trust the Evidence. · Trust-adjusted ratings are statistical estimates, not legal determinations.
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActivePage('workspace')}
              className="hover:text-slate-900 dark:hover:text-white hover:underline"
            >
              API &amp; Sources Status
            </button>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white hover:underline"
            >
              AI Decision Assistant
            </button>
          </div>
        </div>
      </footer>

      {/* Save to Shortlist Modal */}
      {saveModalEntity ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Save entity to shortlist"
        >
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Save to Shortlist
              </h2>
              <button
                type="button"
                aria-label="Close save modal"
                onClick={() => setSaveModalEntity(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Choose a shortlist for <strong className="text-slate-900 dark:text-white">{saveModalEntity.name}</strong>:
            </p>
            {shortlists.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  handleCreateShortlist('My Saved Decisions', 'Mixed', '');
                }}
                className="w-full py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg"
              >
                Create Default Shortlist First
              </button>
            ) : (
              <>
                <select
                  aria-label="Choose shortlist"
                  value={selectedShortlistId}
                  onChange={(e) => setSelectedShortlistId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  {shortlists.map((sl) => (
                    <option key={sl.id} value={sl.id}>
                      {sl.name} ({sl.items.length} saved)
                    </option>
                  ))}
                </select>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSaveModalEntity(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddEntityToShortlist(selectedShortlistId, saveModalEntity)}
                    className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                  >
                    Save Option
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* AI Decision Assistant Drawer */}
      <AssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        entities={entities}
        activeEntity={activePage === 'result' ? activeEntity : null}
      />

      {/* Non-intrusive Action Feedback Toast */}
      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TrustMeterShell />
    </ErrorBoundary>
  );
}
