import React, { useState } from 'react';
import { Building2, Globe, Package, ShieldAlert } from 'lucide-react';
import type { EntityCategory } from '../lib/types';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('TRUSTMETER AI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F19] p-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Application state interrupted
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function EntityThumbnail({
  src,
  alt,
  category,
  className = 'w-full h-40',
}: {
  src?: string;
  alt: string;
  category: EntityCategory;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <div className={`overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const Icon =
    category === 'Locations' ? Building2 : category === 'Digital Services' ? Globe : Package;

  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400 ${className}`}
      aria-label={alt}
    >
      <Icon className="w-7 h-7 opacity-70" />
      <span className="text-xs font-medium px-3 text-center truncate max-w-full">
        {category}
      </span>
    </div>
  );
}

export function formatCurrency(amount: number | null | undefined, currency = 'INR'): string {
  if (amount === null || amount === undefined || amount <= 0) return 'Not listed';
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: currency === 'INR' || currency === 'USD' || currency === 'EUR' ? currency : 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatOriginLabel(origin: string): string {
  switch (origin) {
    case 'live_web':
      return 'Live Web Grounding';
    case 'google_places':
      return 'Live Google Places';
    case 'csv_upload':
      return 'Uploaded Dataset';
    case 'manual_input':
      return 'Manual Entry';
    case 'url_analysis':
      return 'Public URL Inspection';
    case 'benchmark':
    default:
      return 'Reference Benchmark';
  }
}
