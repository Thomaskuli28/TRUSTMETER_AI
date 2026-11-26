import type { User } from 'firebase/auth';
import {
  Bell,
  Bookmark,
  Check,
  History,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  EntityAnalysis,
  EntityCategory,
  FollowedEntityDoc,
  IntegrationStatus,
  MonitoringAlertDoc,
  SavedAnalysisDoc,
  ShortlistDoc,
} from '../lib/types';
import { formatCurrency, formatOriginLabel } from './ErrorBoundary';

type WorkspaceTab = 'shortlists' | 'monitoring' | 'history' | 'integrations';

interface WorkspaceViewProps {
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  shortlists: ShortlistDoc[];
  followed: FollowedEntityDoc[];
  alerts: MonitoringAlertDoc[];
  savedAnalyses: SavedAnalysisDoc[];
  allEntities: EntityAnalysis[];
  onCreateShortlist: (name: string, category: EntityCategory | 'Mixed', notes: string) => void;
  onUpdateShortlistNotes: (shortlistId: string, notes: string) => void;
  onRemoveShortlistItem: (shortlistId: string, entityId: string) => void;
  onDeleteShortlist: (shortlistId: string) => void;
  onUnfollow: (followId: string) => void;
  onRunMonitoringCheck: () => void;
  onMarkAlertRead: (alertId: string) => void;
  onDeleteSavedAnalysis: (analysisId: string) => void;
  onSelectEntityById: (entityId: string) => void;
}

export function WorkspaceView({
  user,
  authLoading,
  onSignIn,
  onSignOut,
  shortlists,
  followed,
  alerts,
  savedAnalyses,
  onCreateShortlist,
  onUpdateShortlistNotes,
  onRemoveShortlistItem,
  onDeleteShortlist,
  onUnfollow,
  onRunMonitoringCheck,
  onMarkAlertRead,
  onDeleteSavedAnalysis,
  onSelectEntityById,
}: WorkspaceViewProps) {
  const [tab, setTab] = useState<WorkspaceTab>('shortlists');
  const [newListName, setNewListName] = useState('');
  const [newListCategory, setNewListCategory] = useState<EntityCategory | 'Mixed'>('Products');
  const [newListNotes, setNewListNotes] = useState('');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesText, setEditingNotesText] = useState('');

  // Read-only integration status state
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [schedulerNotice, setSchedulerNotice] = useState<string>('');
  const [loadingIntegrations, setLoadingIntegrations] = useState(false);

  async function fetchIntegrations() {
    setLoadingIntegrations(true);
    try {
      const res = await fetch('/api/integrations/status');
      const data = await res.json();
      if (Array.isArray(data.integrations)) {
        setIntegrations(data.integrations);
      }
      if (typeof data.schedulerNotice === 'string') {
        setSchedulerNotice(data.schedulerNotice);
      }
    } catch {
      setIntegrations([]);
    } finally {
      setLoadingIntegrations(false);
    }
  }

  useEffect(() => {
    void fetchIntegrations();
  }, []);

  function handleCreateList(e: React.FormEvent) {
    e.preventDefault();
    if (!newListName.trim()) return;
    onCreateShortlist(newListName.trim(), newListCategory, newListNotes.trim());
    setNewListName('');
    setNewListNotes('');
  }

  return (
    <div className="py-8 space-y-8">
      {/* Header & Account Sync Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Personal Decision Memory &amp; Integrations
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {user
              ? `Signed in as ${user.displayName || user.email} · Synced privately to your Firestore workspace`
              : 'Guest session active · Sign in with Google to persist shortlists, notes, alerts, and history across devices'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{authLoading ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="Workspace sections"
        className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800"
      >
        {(
          [
            { id: 'shortlists', label: `Saved Shortlists (${shortlists.length})`, icon: Bookmark },
            { id: 'monitoring', label: `Followed & Alerts (${alerts.filter((a) => !a.read).length})`, icon: Bell },
            { id: 'history', label: `Analysis History (${savedAnalyses.length})`, icon: History },
            { id: 'integrations', label: 'API & Data Sources', icon: Server },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SAVED SHORTLISTS */}
      {tab === 'shortlists' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateList}
            className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Create Named Shortlist
            </h2>
            <div>
              <label htmlFor="new-list-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                List Name
              </label>
              <input
                id="new-list-name"
                type="text"
                maxLength={100}
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="e.g. My Next Smartphone, Hotels for Vacation"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="new-list-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Category
              </label>
              <select
                id="new-list-cat"
                value={newListCategory}
                onChange={(e) => setNewListCategory(e.target.value as EntityCategory | 'Mixed')}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="Products">Products</option>
                <option value="Locations">Locations</option>
                <option value="Digital Services">Digital Services</option>
                <option value="Mixed">Mixed</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-list-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Personal Decision Notes
              </label>
              <textarea
                id="new-list-notes"
                rows={2}
                maxLength={2000}
                value={newListNotes}
                onChange={(e) => setNewListNotes(e.target.value)}
                placeholder="Target budget, deal-breakers, warranty notes..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={!newListName.trim()}
              className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create Shortlist</span>
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {shortlists.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
                No saved shortlists yet. Create one on the left or click &quot;Save to Shortlist&quot; on any entity analysis.
              </div>
            ) : (
              shortlists.map((list) => (
                <article
                  key={list.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {list.category} · {list.items.length} saved option{list.items.length === 1 ? '' : 's'}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {list.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete shortlist ${list.name}`}
                      onClick={() => onDeleteShortlist(list.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Personal Notes */}
                  <div className="space-y-1.5">
                    {editingNotesId === list.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editingNotesText}
                          onChange={(e) => setEditingNotesText(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateShortlistNotes(list.id, editingNotesText);
                              setEditingNotesId(null);
                            }}
                            className="px-3 py-1 text-xs font-semibold bg-blue-600 text-white rounded-md"
                          >
                            Save Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNotesId(null)}
                            className="px-3 py-1 text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <p>{list.notes || 'No personal notes added yet.'}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNotesId(list.id);
                            setEditingNotesText(list.notes);
                          }}
                          className="text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                        >
                          Edit notes
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Items */}
                  {list.items.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      No options added to this list yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                      {list.items.map((item) => (
                        <div
                          key={item.entityId}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectEntityById(item.entityId)}
                            className="text-left hover:text-blue-600 dark:hover:text-blue-400"
                          >
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              Public {item.publicRating.toFixed(2)} · Trust{' '}
                              {item.trustAdjustedRating !== null
                                ? item.trustAdjustedRating.toFixed(2)
                                : 'N/A'}{' '}
                              · {item.confidenceLevel} · {formatCurrency(item.priceAmount, item.currency)}
                            </p>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name} from ${list.name}`}
                            onClick={() => onRemoveShortlistItem(list.id, item.entityId)}
                            className="text-xs text-slate-400 hover:text-rose-600"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: FOLLOWED ENTITIES & SMART ALERTS */}
      {tab === 'monitoring' ? (
        <div className="space-y-6">
          <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <p className="max-w-2xl">
              <strong>Monitoring Disclosure:</strong>{' '}
              {schedulerNotice ||
                'Continuous background polling is not simulated. Run an on-demand monitoring check against available data whenever you want to audit followed entities for trust-score shifts, negative spikes, or price deltas.'}
            </p>
            <button
              type="button"
              onClick={onRunMonitoringCheck}
              disabled={followed.length === 0}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Run On-Demand Check</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Followed Entities ({followed.length})
              </h2>
              {followed.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Follow any product, location, or service from its Result Page to track trust-score drops and price changes.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {followed.map((f) => (
                    <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectEntityById(f.entityId)}
                        className="text-left"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {f.entityName}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          Baseline Trust {f.baselineTrustRating.toFixed(2)} · Public{' '}
                          {f.baselinePublicRating.toFixed(2)} ·{' '}
                          {formatCurrency(f.baselinePrice, f.currency)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnfollow(f.id)}
                        className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        Unfollow
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                In-App Monitoring Alerts ({alerts.length})
              </h2>
              {alerts.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No alerts recorded yet. Follow an entity and run a check to log baseline drift or suspicious-spike advisories.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {alerts.map((al) => (
                    <div key={al.id} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {al.entityName} ·{' '}
                          <span
                            className={
                              al.severity === 'high'
                                ? 'text-rose-600 dark:text-rose-400'
                                : al.severity === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500'
                            }
                          >
                            {al.severity.toUpperCase()}
                          </span>
                        </span>
                        {!al.read ? (
                          <button
                            type="button"
                            onClick={() => onMarkAlertRead(al.id)}
                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <Check className="w-3 h-3" />
                            <span>Mark read</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">Read</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{al.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: ANALYSIS HISTORY */}
      {tab === 'history' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {savedAnalyses.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Your decision history will record every entity you analyse or upload so you can revisit or delete records anytime.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Entity</th>
                    <th className="py-3 px-4 font-semibold">Source</th>
                    <th className="py-3 px-4 font-semibold text-right">Public</th>
                    <th className="py-3 px-4 font-semibold text-right">Trust Est.</th>
                    <th className="py-3 px-4 font-semibold">Confidence</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {savedAnalyses.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectEntityById(rec.entityId)}
                          className="font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {rec.entityName}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {formatOriginLabel(rec.sourceType)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {rec.publicRating.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                        {rec.trustAdjustedRating > 0 ? rec.trustAdjustedRating.toFixed(2) : 'N/A'}
                      </td>
                      <td className="py-3 px-4">{rec.confidenceLevel}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          aria-label={`Delete saved analysis for ${rec.entityName}`}
                          onClick={() => onDeleteSavedAnalysis(rec.id)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 4: READ-ONLY API & ENVIRONMENT CONFIGURATION DIAGNOSTICS (NO SECRET INPUTS!) */}
      {tab === 'integrations' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Data Connectors &amp; Environment Configuration Status
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All secrets stay strictly server-side in environment configuration (Settings &gt; Secrets). Missing connectors degrade gracefully to CSV/Excel upload and manual entry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchIntegrations()}
              disabled={loadingIntegrations}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingIntegrations ? 'animate-spin' : ''}`} />
              <span>Refresh Status</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Connector / Service</th>
                    <th className="py-3 px-4 font-semibold">Environment Variable</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Last Retrieval</th>
                    <th className="py-3 px-4 font-semibold">Data Availability &amp; Guidance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {integrations.map((intg) => (
                    <tr key={intg.id}>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white align-top">
                        {intg.name}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 align-top">
                        {intg.requiredEnvVar}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            intg.configured
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {intg.connectionStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-500 align-top whitespace-nowrap">
                        {intg.lastSuccessfulRetrieval
                          ? intg.lastSuccessfulRetrieval.slice(0, 16).replace('T', ' ')
                          : 'No retrieval yet'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 align-top space-y-1">
                        <p>{intg.dataAvailability}</p>
                        <p className="text-[11px] text-slate-500">{intg.setupGuidance}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
