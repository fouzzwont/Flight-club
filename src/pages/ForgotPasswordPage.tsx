import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { GeraldMascot } from '../components/GeraldMascot';
import { COPY } from '../lib/copy';

interface ForgotPasswordPageProps {
  onBackToSignIn: () => void;
  onSendResetEmail: (email: string) => Promise<void>;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  onBackToSignIn,
  onSendResetEmail,
}) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSendResetEmail(trimmed);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : COPY.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <button
        type="button"
        onClick={onBackToSignIn}
        className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Sign in</span>
      </button>

      <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex items-start gap-4">
          <GeraldMascot size="sm" mood="gentle" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
              {COPY.auth.forgotPasswordTitle}
            </h1>
            <p className="text-sm sm:text-base text-[var(--fc-muted)] mt-1">
              {COPY.auth.forgotPasswordSubtitle}
            </p>
          </div>
        </div>

        {sent ? (
          <div className="space-y-5">
            <div
              role="status"
              className="p-4 rounded-xl bg-[var(--fc-success-bg)] border border-[var(--fc-success-border)] flex items-start gap-3 text-[var(--fc-success)]"
            >
              <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-base font-bold">Email sent</p>
                <p className="text-sm sm:text-base leading-relaxed">
                  {COPY.auth.forgotPasswordSuccess}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToSignIn}
              className="w-full min-h-[52px] px-6 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl"
            >
              Back to Sign in
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-[var(--fc-danger)] text-sm font-medium"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="reset-email"
                className="block text-sm font-bold text-[var(--fc-text)] mb-1"
              >
                {COPY.auth.emailLabel}
              </label>
              <p className="text-xs text-[var(--fc-muted)] mb-1.5">
                {COPY.auth.emailHint}
              </p>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="mary.smith@example.com"
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-surface-alt)] border-2 border-[var(--fc-border)] focus:border-[var(--fc-primary)] rounded-xl text-base text-[var(--fc-text)] outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] px-6 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Mail className="w-5 h-5" aria-hidden="true" />
              )}
              <span>
                {submitting ? 'Sending link...' : COPY.auth.forgotPasswordSubmit}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
