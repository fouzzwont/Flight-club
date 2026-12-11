import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles } from 'lucide-react';
import { COPY } from '../lib/copy';
import { toUserErrorMessage } from '../lib/errors';
import { simplifyReplyApi, streamGeraldChatApi } from '../services/aiService';
import {
  Bout,
  ChatMessage,
  CompensationAssessment,
} from '../types/flightClub';
import { GeraldMascot } from './GeraldMascot';
import { ReadAloudButton } from './ReadAloudButton';

interface GeraldChatPanelProps {
  bout: Bout;
  assessment: CompensationAssessment;
  messages: ChatMessage[];
  onUpdateMessages: (messages: ChatMessage[]) => void;
}

export const GeraldChatPanel: React.FC<GeraldChatPanelProps> = ({
  bout,
  assessment,
  messages,
  onUpdateMessages,
}) => {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [simplifyingId, setSimplifyingId] = useState<string | null>(null);
  const [showSimpleMap, setShowSimpleMap] = useState<Record<string, boolean>>(
    {}
  );
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const modelMsgId = `msg-${Date.now()}-m`;
    const initialModelMsg: ChatMessage = {
      id: modelMsgId,
      role: 'model',
      text: '',
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    onUpdateMessages([...nextHistory, initialModelMsg]);
    setInput('');
    setIsStreaming(true);

    let accumulated = '';
    try {
      await streamGeraldChatApi({
        message: trimmed,
        history: messages,
        bout,
        assessment,
        receipts: bout.receipts,
        onChunk: (chunk) => {
          accumulated += chunk;
          onUpdateMessages([
            ...nextHistory,
            { ...initialModelMsg, text: accumulated },
          ]);
        },
      });
    } catch (err) {
      setError(toUserErrorMessage(err));
      onUpdateMessages(nextHistory);
    } finally {
      setIsStreaming(false);
    }
  };

  const handleExplainSimpler = async (msg: ChatMessage) => {
    if (!msg.text || simplifyingId) return;

    // If we already simplified this reply, toggle between simple and full wording
    if (msg.simpleText) {
      setShowSimpleMap((prev) => ({
        ...prev,
        [msg.id]: !(prev[msg.id] ?? true),
      }));
      return;
    }

    setError(null);
    setSimplifyingId(msg.id);
    try {
      const simplified = await simplifyReplyApi(msg.text);
      onUpdateMessages(
        messages.map((m) =>
          m.id === msg.id ? { ...m, simpleText: simplified } : m
        )
      );
      setShowSimpleMap((prev) => ({ ...prev, [msg.id]: true }));
    } catch (err) {
      setError(toUserErrorMessage(err));
    } finally {
      setSimplifyingId(null);
    }
  };

  return (
    <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl flex flex-col h-[600px] lg:h-[680px] overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--fc-border)] flex items-center gap-3.5 bg-[var(--fc-surface-alt)]">
        <GeraldMascot size="sm" mood={isStreaming ? 'onHold' : 'weary'} />
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-[var(--fc-text)] leading-none">
            {COPY.helpChat.title}
          </h3>
          <p className="text-sm text-[var(--fc-muted)] truncate mt-1">
            {COPY.helpChat.subtitle}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[var(--fc-surface)]"
      >
        {messages.length === 0 && (
          <div className="p-4 rounded-xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] text-base text-[var(--fc-text)] leading-relaxed">
            {COPY.helpChat.emptyGreeting}
          </div>
        )}

        {messages.map((m) => {
          const showingSimple =
            Boolean(m.simpleText) && (showSimpleMap[m.id] ?? true);
          const displayBody = showingSimple ? m.simpleText! : m.text;
          const isCompletedModel =
            m.role === 'model' && Boolean(m.text) && !isStreaming;

          return (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)] font-semibold'
                    : 'bg-[var(--fc-surface-alt)] text-[var(--fc-text)] border border-[var(--fc-border)]'
                }`}
              >
                {showingSimple && (
                  <div className="text-xs font-bold text-[var(--fc-success)] mb-1.5">
                    Simpler words
                  </div>
                )}
                {displayBody ||
                  (isStreaming && m.role === 'model'
                    ? 'Please wait. Checking your flight details...'
                    : '')}
              </div>

              {isCompletedModel && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={simplifyingId === m.id}
                    onClick={() => handleExplainSimpler(m)}
                    className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {simplifyingId === m.id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Making it simpler...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles
                          className="w-4 h-4 text-[var(--fc-primary)]"
                          aria-hidden="true"
                        />
                        <span>
                          {m.simpleText
                            ? showingSimple
                              ? 'Show full answer'
                              : COPY.helpChat.explainSimplerButton
                            : COPY.helpChat.explainSimplerButton}
                        </span>
                      </>
                    )}
                  </button>

                  <ReadAloudButton
                    speechId={`chat-${m.id}`}
                    text={displayBody}
                    label={COPY.helpChat.readAloudButton}
                    stopLabel={COPY.helpChat.stopReadingButton}
                  />
                </div>
              )}
            </div>
          );
        })}

        {error && (
          <div className="p-3.5 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-sm text-[var(--fc-danger)]">
            {error}
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-3 border-t border-[var(--fc-border)] flex items-center gap-2 overflow-x-auto bg-[var(--fc-surface-alt)]">
        {COPY.helpChat.quickPrompts.map((qp) => (
          <button
            key={qp}
            type="button"
            disabled={isStreaming}
            onClick={() => sendMessage(qp)}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-tint-bg)] disabled:opacity-50 text-[var(--fc-text)] border border-[var(--fc-border)] text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3.5 border-t border-[var(--fc-border)] flex items-center gap-2.5 bg-[var(--fc-surface-alt)]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={COPY.helpChat.placeholder}
          disabled={isStreaming}
          aria-label="Type your question"
          className="flex-1 min-h-[48px] px-4 py-2.5 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)] placeholder:text-[var(--fc-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--fc-primary)]"
        />
        <button
          type="submit"
          disabled={isStreaming || !input.trim()}
          className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-40 text-[var(--fc-primary-fg)] rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 transition-colors shrink-0"
        >
          {isStreaming ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{COPY.helpChat.sendButton}</span>
        </button>
      </form>
    </div>
  );
};

