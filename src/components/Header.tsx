import { Menu, MessageSquare, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';

export type ActivePage =
  | 'home'
  | 'result'
  | 'shortlist'
  | 'compare'
  | 'locations'
  | 'workspace';

interface HeaderProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenAssistant: () => void;
  unreadAlertsCount: number;
  compareCount: number;
}

const NAV_ITEMS: Array<{ id: ActivePage; label: string }> = [
  { id: 'home', label: 'Search' },
  { id: 'shortlist', label: 'Shortlist' },
  { id: 'compare', label: 'Compare' },
  { id: 'locations', label: 'Locations' },
  { id: 'workspace', label: 'Workspace' },
];

export function Header({
  activePage,
  onNavigate,
  darkMode,
  onToggleDark,
  onOpenAssistant,
  unreadAlertsCount,
  compareCount,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0B0F19]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            setMobileOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded"
        >
          TRUSTMETER AI
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activePage === item.id || (item.id === 'home' && activePage === 'result');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded ${
                  isActive
                    ? 'text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {item.id === 'compare' && compareCount > 0 ? (
                  <span className="ml-1.5 font-mono tabular-nums text-xs text-blue-600 dark:text-blue-400">
                    ({compareCount})
                  </span>
                ) : null}
                {item.id === 'workspace' && unreadAlertsCount > 0 ? (
                  <span className="ml-1.5 font-mono tabular-nums text-xs text-rose-600 dark:text-rose-400">
                    ({unreadAlertsCount})
                  </span>
                ) : null}
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[21px] h-0.5 bg-blue-600 dark:bg-blue-500"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action + Theme Utility */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19] px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activePage === item.id || (item.id === 'home' && activePage === 'result');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
                {item.id === 'compare' && compareCount > 0 ? ` (${compareCount})` : ''}
                {item.id === 'workspace' && unreadAlertsCount > 0
                  ? ` (${unreadAlertsCount} unread)`
                  : ''}
              </button>
            );
          })}
        </nav>
      ) : null}
    </header>
  );
}
