import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, MessageCircle, Send } from 'lucide-react';
import type {
  AirQualityBundle,
  AskMessage,
  HouseholdProfile,
  IndoorConfig,
} from '../types/saans';
import { computeHouseholdExposure } from '../engine/exposure';
import { evaluateAllRecommendations } from '../engine/recommendations';
import { askSaansAssistant } from '../services/aiClient';

interface AskSaansProps {
  profile: HouseholdProfile;
  airData: AirQualityBundle;
  twinConfig: IndoorConfig;
  demoMode: boolean;
}

const STARTER_QUESTIONS = [
  'When is the safest time for kids to play outside today?',
  'Should we open windows this afternoon?',
  'What helps most with cooking smoke?',
];

export function AskSaans({ profile, airData, twinConfig, demoMode }: AskSaansProps) {
  const exposure = computeHouseholdExposure(profile, airData.hourly, { indoorConfig: twinConfig });
  const recommendations = evaluateAllRecommendations(profile, airData.hourly, twinConfig);

  const [messages, setMessages] = useState<AskMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi! I'm grounded in ${airData.location.name}'s current forecast (${airData.current.pm25} µg/m³ PM2.5) and your ${profile.members.length}-member household budget. Ask me about timing outings, indoor air hacks, or cleaner commutes.`,
      sourceLabel: 'Grounded context ready',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = threadRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  async function submitQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    const userMsg: AskMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    const res = await askSaansAssistant(
      trimmed,
      nextHistory,
      profile,
      airData,
      exposure,
      recommendations,
      demoMode
    );

    const assistantMsg: AskMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: res.answer,
      sourceLabel:
        res.source === 'gemini'
          ? `Gemini (${res.model ?? 'live'})`
          : 'Grounded engine fallback',
    };
    setMessages((prev) => [...prev, assistantMsg]);
    setLoading(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(input);
  }

  return (
    <section
      aria-labelledby="ask-saans-heading"
      className="card border-ink/10 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-sky-500" aria-hidden="true" />
          <h2 id="ask-saans-heading" className="text-base font-bold text-ink">
            Ask Saans
          </h2>
        </div>
        <span className="font-mono text-[11px] font-medium text-ink/70">
          Grounded in live state &amp; engine numbers
        </span>
      </div>

      {/* Not medical advice warning */}
      <div
        role="note"
        className="flex items-start gap-2 rounded-xl border border-terracotta/40 border-l-4 border-l-terracotta bg-lime-100 px-3.5 py-2.5 text-xs text-ink"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" />
        <p>
          <strong>Not medical advice:</strong> Saans shares educational air-quality guidance only.
          If anyone has wheezing, cough, chest tightness, or breathing symptoms, please consult a
          doctor.
        </p>
      </div>

      {/* Starter questions */}
      <div className="flex flex-wrap gap-2">
        {STARTER_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void submitQuestion(q)}
            disabled={loading}
            className="rounded-full border border-ink/25 bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-sky-100/60 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat thread */}
      <div
        ref={threadRef}
        aria-live="polite"
        className="max-h-72 space-y-3 overflow-y-auto rounded-xl border border-ink/10 bg-page p-3.5"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-ink text-white'
                  : 'border border-ink/10 bg-surface text-ink shadow-sm'
              }`}
            >
              <p>{msg.text}</p>
              {msg.sourceLabel && (
                <p
                  className={`mt-1 font-mono text-[10px] font-medium ${
                    msg.role === 'user' ? 'text-sky-100' : 'text-ink/65'
                  }`}
                >
                  {msg.sourceLabel}
                </p>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-ink/10 bg-surface px-3.5 py-2 text-xs text-ink/75">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" aria-hidden="true" />
            Thinking with grounded data...
          </div>
        )}
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor="ask-saans-input" className="sr-only">
          Ask Saans a question
        </label>
        <input
          id="ask-saans-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about outdoor timing, purifiers, masks, or cooking..."
          className="flex-1 rounded-full border border-ink/25 bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink/50 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send question"
          className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-5 py-2.5 text-sm font-semibold text-on-lime transition hover:brightness-95 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </section>
  );
}
