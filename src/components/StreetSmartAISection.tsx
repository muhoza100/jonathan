import React, { useEffect, useRef, useState } from 'react';
import { auth } from '../firebase';
import { addAiMessage, clearAiMessages, sanitizeHttpUrl } from '../services/db';
import { AiMessage, AiSource } from '../types';
import { ModalConfig } from './DialogModal';
import { Icon } from './Icons';

const STARTER_PROMPTS = [
  "What are today's top front-page stories across major newspapers?",
  'Summarize how major newspapers covered the 1969 Apollo 11 moon landing.',
  'Give me a street-smart briefing on global markets and tech news today.',
  'What happened on this date in past newspaper archives?',
];

function renderFormattedInline(text: string): React.ReactNode {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return <strong key={i}>{seg.slice(2, -2)}</strong>;
    }
    return seg;
  });
}

function renderStructuredMessage(text: string): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="ai-rich">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="ai-gap" />;
        if (line.startsWith('☀️ ') && idx === 0) {
          return (
            <div key={idx} className="ai-brief-title">
              {line}
            </div>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <div key={idx} className="ai-subhead">
              {renderFormattedInline(line.slice(4))}
            </div>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <div key={idx} className="ai-head">
              {renderFormattedInline(line.slice(3))}
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
          return (
            <div key={idx} className="ai-bullet">
              <span aria-hidden="true">•</span>
              <span>{renderFormattedInline(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderFormattedInline(line)}</p>;
      })}
    </div>
  );
}

export function StreetSmartAISection({
  uid,
  messages,
  onModal,
}: {
  uid: string;
  messages: AiMessage[];
  onModal: (cfg: ModalConfig) => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [showOptionsBar, setShowOptionsBar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState(
    'Searching current newspapers, web sources, and archives…'
  );
  const [error, setError] = useState('');
  const threadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages.length, loading]);

  async function requestStreetSmart(options: {
    mode: 'chat' | 'briefing';
    userDisplayPrompt: string;
    apiPrompt: string;
  }) {
    if (loading || !uid) return;

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setError('Please sign in first to ask Street Smart AI.');
      return;
    }

    const candidateUrls = urlInput
      .split(/[\s,]+/)
      .map((u) => sanitizeHttpUrl(u))
      .filter(Boolean)
      .slice(0, 5);

    const localDate = new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';

    setError('');
    setLoadingLabel(
      options.mode === 'briefing'
        ? "Pulling today's weather, events, and front-page headlines…"
        : 'Searching current newspapers, web sources, and archives…'
    );
    setLoading(true);

    try {
      const idToken = await currentUser.getIdToken();
      await addAiMessage(uid, 'user', options.userDisplayPrompt);

      const history =
        options.mode === 'chat'
          ? messages.slice(-12).map((m) => ({
              role: m.role,
              text: m.text,
            }))
          : [];

      const resp = await fetch('/api/ai/street-smart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mode: options.mode,
          prompt: options.apiPrompt,
          location: locationInput.trim(),
          localDate,
          timeZone,
          history,
          urls: candidateUrls,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        text?: string;
        sources?: AiSource[];
        queries?: string[];
        error?: string;
      };

      if (!resp.ok || !data.text) {
        throw new Error(data.error || `Request failed (${resp.status}).`);
      }

      await addAiMessage(
        uid,
        'assistant',
        data.text,
        Array.isArray(data.sources) ? data.sources : [],
        Array.isArray(data.queries) ? data.queries : []
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach Street Smart AI.');
    } finally {
      setLoading(false);
    }
  }

  async function askStreetSmart(overridePrompt?: string) {
    const queryText = (overridePrompt ?? prompt).trim();
    if (!queryText) return;
    if (!overridePrompt) setPrompt('');
    await requestStreetSmart({
      mode: 'chat',
      userDisplayPrompt: queryText,
      apiPrompt: queryText,
    });
  }

  async function handleMorningBriefing() {
    const localDate = new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const cityNote = locationInput.trim() ? ` (${locationInput.trim()})` : '';
    await requestStreetSmart({
      mode: 'briefing',
      userDisplayPrompt: `☀️ Daily Morning Briefing — ${localDate}${cityNote}`,
      apiPrompt: `Daily Morning Briefing for ${localDate}`,
    });
  }

  return (
    <section className="app" id="appAI">
      <div className="sh">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Icon name="ai" size={20} />
          <div style={{ minWidth: 0 }}>
            <h2>Street Smart AI</h2>
            <div className="sub">Live news, newspapers &amp; historical archive intel</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ai-brief-btn"
            id="aiBriefingBtn"
            onClick={handleMorningBriefing}
            disabled={loading}
          >
            ☀️ Daily Morning Briefing
          </button>
          <button
            type="button"
            onClick={() => setShowOptionsBar((s) => !s)}
            title="Set city for weather or focus specific newspaper URLs"
          >
            {showOptionsBar ? 'Hide Options' : '+ City / URL'}
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onModal({
                  kind: 'confirm',
                  title: 'Clear Street Smart AI',
                  message: 'Clear your saved Street Smart AI research thread?',
                  confirmLabel: 'Clear',
                  onConfirm: () => clearAiMessages(uid),
                })
              }
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="ai-err" role="alert">
          {error}
        </div>
      )}

      <div className="ai-thread" ref={threadRef}>
        {messages.length === 0 ? (
          <div className="ai-empty">
            <Icon name="ai" size={38} />
            <h3>Ask anything — today or the archives</h3>
            <p>
              Street Smart AI searches live news, newspaper editions, public records, and
              past historical sources, returning direct answers with verified links.
            </p>
            <button
              type="button"
              className="send"
              style={{ padding: '10px 20px' }}
              onClick={handleMorningBriefing}
              disabled={loading}
            >
              ☀️ Generate Daily Morning Briefing
            </button>
            <div className="ai-starters">
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className="ai-starter"
                  onClick={() => askStreetSmart(sp)}
                  disabled={loading}
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`ai-msg ${m.role}`}>
              {m.role === 'assistant' ? renderStructuredMessage(m.text) : <div>{m.text}</div>}
              {m.role === 'assistant' && m.queries && m.queries.length > 0 && (
                <div className="ai-queries">
                  {m.queries.map((q, idx) => (
                    <span key={`${m.id}_q_${idx}`} className="ai-q">
                      🔍 {q}
                    </span>
                  ))}
                </div>
              )}
              {m.role === 'assistant' && m.sources && m.sources.length > 0 && (
                <div className="ai-sources">
                  <div className="ai-sources-lbl">Sources</div>
                  <div className="ai-src-list">
                    {m.sources.map((s, idx) => {
                      const safeHref = sanitizeHttpUrl(s.uri);
                      if (!safeHref) return null;
                      return (
                        <a
                          key={`${m.id}_s_${idx}`}
                          className="ai-src"
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={safeHref}
                        >
                          📰 {s.title || safeHref}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="meta">
                <span>{new Date(m.ts).toTimeString().slice(0, 5)}</span>
              </div>
            </div>
          ))
        )}

        {loading && <div className="ai-msg assistant">{loadingLabel}</div>}
      </div>

      {showOptionsBar && (
        <div className="ai-url-bar">
          <input
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            placeholder="City or region for briefing weather/events (optional)"
            aria-label="City or region"
            maxLength={120}
            style={{ maxWidth: 260 }}
          />
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Optional: focus newspaper or article URLs"
            aria-label="Focus article URLs"
          />
        </div>
      )}

      <form
        className="comp"
        onSubmit={(e) => {
          e.preventDefault();
          askStreetSmart();
        }}
      >
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask about today's headlines, past newspapers, dates, or facts…"
          aria-label="Ask Street Smart AI"
          disabled={loading}
          maxLength={2000}
        />
        <button className="send" type="submit" disabled={loading || !prompt.trim()}>
          {loading ? 'Searching…' : 'Ask'}
        </button>
      </form>
    </section>
  );
}
