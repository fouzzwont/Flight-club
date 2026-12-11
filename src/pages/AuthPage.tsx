import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { GeraldMascot } from '../components/GeraldMascot';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { COPY } from '../lib/copy';

interface AuthPageProps {
  initialMode?: 'signin' | 'signup';
  onBack: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onCreateAccount: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onForgotPassword: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  onTryGuest: () => Promise<void> | void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'signin',
  onBack,
  onGoogleSignIn,
  onEmailSignIn,
  onCreateAccount,
  onForgotPassword,
  onOpenTerms,
  onOpenPrivacy,
  onTryGuest,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    terms?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    setFieldErrors({});
    setFormError(null);
  };

  const handleGoogleClick = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : COPY.errors.generic
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const validateFields = (): boolean => {
    const errors: typeof fieldErrors = {};
    const trimmedEmail = email.trim();

    if (mode === 'signup' && !name.trim()) {
      errors.name = 'Please enter your name.';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (mode === 'signup') {
      if (password.length < 8) {
        errors.password = 'Use at least 8 characters for your password.';
      }
      if (!acceptedTerms) {
        errors.terms = COPY.auth.termsRequiredError;
      }
    } else if (!password) {
      errors.password = 'Please enter your password.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validateFields()) return;

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await onEmailSignIn(email.trim(), password);
      } else {
        await onCreateAccount({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : COPY.errors.generic
      );
    } finally {
      setSubmitting(false);
    }
  };

  const passwordReady = password.length >= 8;

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:bg-[var(--fc-surface-alt)]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Welcome</span>
      </button>

      <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-8 shadow-md space-y-6">
        {/* Header with Gerald */}
        <div className="flex items-start gap-4">
          <GeraldMascot size="sm" mood="gentle" />
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
              {mode === 'signin'
                ? 'Sign in to Flight Club'
                : 'Create your Flight Club account'}
            </h1>
            <p className="text-sm sm:text-base text-[var(--fc-muted)]">
              {mode === 'signin'
                ? 'Open your saved trips, letters, and receipts on any device.'
                : 'Save your flights, receipts, and airline letters safely in one account.'}
            </p>
          </div>
        </div>

        {/* Mode Switch Tabs */}
        <div
          role="tablist"
          aria-label="Account options"
          className="grid grid-cols-2 gap-2 p-1.5 bg-[var(--fc-surface-alt)] rounded-xl border border-[var(--fc-border)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`min-h-[48px] px-4 py-2 rounded-lg text-base font-bold transition-colors ${
              mode === 'signin'
                ? 'bg-[var(--fc-surface)] text-[var(--fc-text)] shadow-sm'
                : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
            }`}
          >
            {COPY.auth.signInTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`min-h-[48px] px-4 py-2 rounded-lg text-base font-bold transition-colors ${
              mode === 'signup'
                ? 'bg-[var(--fc-surface)] text-[var(--fc-text)] shadow-sm'
                : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
            }`}
          >
            {COPY.auth.createAccountTab}
          </button>
        </div>

        {/* Primary Google Button */}
        <div className="space-y-4">
          <GoogleSignInButton
            onClick={handleGoogleClick}
            loading={googleLoading}
            disabled={submitting}
            className="sm:w-full"
          />

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--fc-border)]" />
            <span className="flex-shrink mx-4 text-sm font-medium text-[var(--fc-muted)]">
              or use your email
            </span>
            <div className="flex-grow border-t border-[var(--fc-border)]" />
          </div>
        </div>

        {/* Plain-Language Error Box */}
        {formError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-[var(--fc-danger)] text-sm sm:text-base font-medium leading-relaxed"
          >
            {formError}
          </div>
        )}

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-sm font-bold text-[var(--fc-text)] mb-1"
              >
                {COPY.auth.nameLabel}
              </label>
              <p className="text-xs text-[var(--fc-muted)] mb-1.5">
                {COPY.auth.nameHint}
              </p>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mary Smith"
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-bg)] border-2 border-[var(--fc-border)] focus:border-[var(--fc-primary)] rounded-xl text-base text-[var(--fc-text)] outline-none"
              />
              {fieldErrors.name && (
                <p className="mt-1.5 text-sm font-semibold text-[var(--fc-danger)]">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-sm font-bold text-[var(--fc-text)] mb-1"
            >
              {COPY.auth.emailLabel}
            </label>
            <p className="text-xs text-[var(--fc-muted)] mb-1.5">
              {COPY.auth.emailHint}
            </p>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="mary.smith@example.com"
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-bg)] border-2 border-[var(--fc-border)] focus:border-[var(--fc-primary)] rounded-xl text-base text-[var(--fc-text)] outline-none"
            />
            {fieldErrors.email && (
              <p className="mt-1.5 text-sm font-semibold text-[var(--fc-danger)]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="auth-password"
                className="block text-sm font-bold text-[var(--fc-text)]"
              >
                {COPY.auth.passwordLabel}
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="min-h-[48px] px-3 -mr-2 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fc-primary)] hover:bg-[var(--fc-surface-alt)]"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                    <span>{COPY.auth.hidePassword}</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>{COPY.auth.showPassword}</span>
                  </>
                )}
              </button>
            </div>

            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={
                mode === 'signin' ? 'current-password' : 'new-password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === 'signup' ? 'At least 8 characters' : 'Enter password'
              }
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-bg)] border-2 border-[var(--fc-border)] focus:border-[var(--fc-primary)] rounded-xl text-base text-[var(--fc-text)] outline-none"
            />

            {mode === 'signup' && (
              <p
                className={`mt-1.5 text-xs font-medium flex items-center gap-1.5 ${
                  password.length === 0
                    ? 'text-[var(--fc-muted)]'
                    : passwordReady
                      ? 'text-[var(--fc-success)]'
                      : 'text-[var(--fc-warning)]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {password.length === 0
                    ? COPY.auth.passwordHint
                    : passwordReady
                      ? 'Password length looks good (8 or more characters).'
                      : `${COPY.auth.passwordHint} (${password.length}/8 typed so far).`}
                </span>
              </p>
            )}

            {fieldErrors.password && (
              <p className="mt-1.5 text-sm font-semibold text-[var(--fc-danger)]">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {mode === 'signin' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onForgotPassword}
                className="min-h-[48px] px-3 -mr-2 rounded-xl text-sm font-bold text-[var(--fc-primary)] hover:underline"
              >
                {COPY.auth.forgotPasswordLink}
              </button>
            </div>
          )}

          {mode === 'signup' && (
            <div className="space-y-1.5 pt-1">
              <label className="flex items-start gap-3 min-h-[48px] p-2 -mx-2 rounded-xl hover:bg-[var(--fc-surface-alt)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-1 w-6 h-6 rounded border-[var(--fc-border)] accent-[var(--fc-primary)] shrink-0"
                />
                <span className="text-sm sm:text-base text-[var(--fc-text)] leading-relaxed">
                  {COPY.auth.termsLabelPrefix}{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenTerms();
                    }}
                    className="font-bold text-[var(--fc-primary)] underline"
                  >
                    {COPY.auth.termsLink}
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenPrivacy();
                    }}
                    className="font-bold text-[var(--fc-primary)] underline"
                  >
                    {COPY.auth.privacyLink}
                  </button>
                  .
                </span>
              </label>
              {fieldErrors.terms && (
                <p className="text-sm font-semibold text-[var(--fc-danger)]">
                  {fieldErrors.terms}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="w-full min-h-[52px] px-6 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
          >
            {submitting && (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? COPY.auth.signingIn
                : mode === 'signin'
                  ? COPY.auth.signInTab
                  : COPY.auth.createAccountTab}
            </span>
          </button>
        </form>

        {/* Guest Option */}
        <div className="pt-4 border-t border-[var(--fc-border)] text-center space-y-2">
          <p className="text-sm text-[var(--fc-muted)]">
            Want to look around first? As a guest, your trips will not be saved permanently.
          </p>
          <button
            type="button"
            disabled={submitting || googleLoading}
            onClick={() => void onTryGuest()}
            className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 bg-[var(--fc-surface-alt)] hover:opacity-90 border border-[var(--fc-border)] text-[var(--fc-text)] text-base font-semibold rounded-xl transition-opacity disabled:opacity-60"
          >
            {COPY.auth.welcomeGuest}
          </button>
        </div>
      </div>
    </div>
  );
};
