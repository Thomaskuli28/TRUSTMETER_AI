import { ArrowUpRight, Loader2, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChatMessage, EntityAnalysis } from '../lib/types';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  entities: EntityAnalysis[];
  activeEntity: EntityAnalysis | null;
}

const SUGGESTED_PROMPTS = [
  'Find me the most trustworthy smartphone under ₹25,000 from loaded evidence.',
  'Is Veloce X9 Ultra 5G’s 4.68 rating trustworthy?',
  'Compare the loaded smartphones and tell me which has fewer durability complaints.',
  'Which loaded Bengaluru cafe or hotel has the most reliable customer feedback?',
];

export function AssistantDrawer({
  open,
  onClose,
  entities,
  activeEntity,
}: AssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ask me to evaluate whether a headline rating is trustworthy, compare loaded products or locations, or shortlist options within your budget. Every answer relies strictly on retrieved workspace evidence and live web grounding — never invented reviews.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const contextEntities = entities.slice(0, 10).map((e) => ({
        name: e.name,
        category: e.category,
        publicRating: e.publicRating,
        trustAdjustedRating: e.trustAdjustedRating,
        confidenceLevel: e.confidenceLevel,
        priceAmount: e.priceValue.priceAmount,
        currency: e.priceValue.currency,
        topComplaints: e.hiddenComplaints.slice(0, 3).map((c) => `${c.topic} (${c.frequencyBand})`),
      }));

      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          contextEntities,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Decision Assistant request failed.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toISOString(),
          groundingSources: data.groundingSources,
          limitationsNote: data.limitationsNote,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Decision Assistant.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="AI Decision Assistant"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Decision Assistant
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grounded in {entities.length} analysed entities
              {activeEntity ? ` · Focused on ${activeEntity.name}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Decision Assistant"
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {msg.content}
              </div>

              {msg.groundingSources && msg.groundingSources.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium">Sources:</span>
                  {msg.groundingSources.map((src, i) => (
                    <a
                      key={`${src.uri}-${i}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span className="truncate max-w-[160px]">{src.title || src.uri}</span>
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              ) : null}

              {msg.limitationsNote ? (
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 max-w-[90%]">
                  {msg.limitationsNote}
                </p>
              ) : null}
            </div>
          ))}

          {loading ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>Evaluating workspace evidence and live web grounding...</span>
            </div>
          ) : null}

          {error ? (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          ) : null}

          {messages.length <= 1 ? (
            <div className="pt-2 space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Try asking:
              </p>
              <div className="space-y-2">
                {SUGGESTED_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendPrompt(q)}
                    className="w-full text-left text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50"
        >
          <div className="flex items-center gap-2">
            <label htmlFor="assistant-query" className="sr-only">
              Ask TRUSTMETER AI Decision Assistant
            </label>
            <input
              id="assistant-query"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about ratings, durability, or shortlist options..."
              className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to AI Decision Assistant"
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
