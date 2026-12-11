import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { GeraldMascot } from '../components/GeraldMascot';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { HowItWorksGuide } from '../components/HowItWorksGuide';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { ReadAloudButton } from '../components/ReadAloudButton';
import { COPY } from '../lib/copy';
import {
  FC_EASE,
  getStaggerContainerVariants,
  getStaggerItemVariants,
} from '../lib/motion';
import { LanguageCode } from '../types/flightClub';

interface LandingPageProps {
  splashDone: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  hasExistingBouts: boolean;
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
  onTryGuest: () => Promise<void>;
  onJoinClub: () => void;
  onLoadSampleDisaster: () => Promise<void> | void;
  language?: LanguageCode;
  onChangeLanguage?: (lang: LanguageCode) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  splashDone,
  isAuthenticated,
  isGuest,
  hasExistingBouts,
  onGoogleSignIn,
  onEmailSignIn,
  onCreateAccount,
  onForgotPassword,
  onOpenTerms,
  onOpenPrivacy,
  onTryGuest,
  onJoinClub,
  onLoadSampleDisaster,
  language = 'en',
  onChangeLanguage,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const [googleLoading, setGoogleLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Inline Sign in / Sign up with email toggle
  const [emailPanelOpen, setEmailPanelOpen] = useState(false);
  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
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
  const [submittingEmail, setSubmittingEmail] = useState(false);

  const tipsReadAloud = `${COPY.landing.tipsTitle}. ${COPY.rules.join(' ')}`;
  const welcomeReadAloud = `${COPY.landing.headline} ${COPY.landing.subhead} ${COPY.landing.howItWorksSteps
    .map((s) => `${s.num}: ${s.title}. ${s.detail}`)
    .join(' ')}`;

  const handleGoogle = async () => {
    setAuthError(null);
    setGoogleLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : COPY.errors.generic);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGuest = async () => {
    setAuthError(null);
    setGuestLoading(true);
    try {
      await onTryGuest();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : COPY.errors.generic);
    } finally {
      setGuestLoading(false);
    }
  };

  const validateEmailForm = (): boolean => {
    const errors: typeof fieldErrors = {};
    const trimmedEmail = email.trim();

    if (emailMode === 'signup' && !name.trim()) {
      errors.name = 'Please enter your name.';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (emailMode === 'signup') {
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

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!validateEmailForm()) return;

    setSubmittingEmail(true);
    try {
      if (emailMode === 'signin') {
        await onEmailSignIn(email.trim(), password);
      } else {
        await onCreateAccount({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : COPY.errors.generic);
    } finally {
      setSubmittingEmail(false);
    }
  };

  const canEnterDirectly = isAuthenticated || isGuest;
  const anyBusy = googleLoading || guestLoading || submittingEmail;
  const passwordReady = password.length >= 8;

  // Three Welcome options animate in one after another (100ms apart) right after splash transitions
  const welcomeOptionsContainer = getStaggerContainerVariants(
    reducedMotion,
    0.1,
    0.12
  );
  const welcomeOptionItem = getStaggerItemVariants(reducedMotion, 18);
  const cardGridVariants = getStaggerContainerVariants(
    reducedMotion,
    0.06,
    0.08
  );
  const cardItemVariants = getStaggerItemVariants(reducedMotion, 12);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-[var(--fc-primary)] tracking-wide">
              {COPY.landing.eyebrow}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {onChangeLanguage && (
                <LanguageSwitcher
                  compact
                  value={language}
                  onChange={onChangeLanguage}
                />
              )}
              <ReadAloudButton
                speechId="welcome-overview"
                text={welcomeReadAloud}
              />
            </div>
          </div>

          <h1
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--fc-text)] leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            {COPY.landing.headline}
          </h1>
          <p className="text-base sm:text-lg text-[var(--fc-muted)] leading-relaxed max-w-2xl">
            {COPY.landing.subhead}
          </p>

          {authError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-[var(--fc-danger)] text-sm sm:text-base font-medium leading-relaxed"
            >
              {authError}
            </div>
          )}

          {canEnterDirectly ? (
            <motion.div
              className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2"
              initial={reducedMotion ? false : 'hidden'}
              animate={splashDone ? 'visible' : 'hidden'}
              variants={welcomeOptionsContainer}
            >
              <motion.button
                type="button"
                variants={welcomeOptionItem}
                onClick={onJoinClub}
                className="min-h-[52px] px-6 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-opacity whitespace-nowrap shrink-0 shadow-sm"
              >
                <span>
                  {hasExistingBouts
                    ? COPY.landing.ctaReturning
                    : COPY.landing.ctaPrimary}
                </span>
                <ArrowRight className="w-5 h-5" />
              </motion.button>
              <motion.button
                type="button"
                variants={welcomeOptionItem}
                onClick={() => void onLoadSampleDisaster()}
                className="min-h-[52px] px-5 py-3 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] border-2 border-[var(--fc-border)] text-base font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-5 h-5 text-[var(--fc-primary)]" />
                <span>{COPY.landing.ctaSecondary}</span>
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              className="space-y-3 pt-2 max-w-lg"
              initial={reducedMotion ? false : 'hidden'}
              animate={splashDone ? 'visible' : 'hidden'}
              variants={welcomeOptionsContainer}
            >
              {/* Option A: Continue with Google */}
              <motion.div variants={welcomeOptionItem}>
                <GoogleSignInButton
                  onClick={handleGoogle}
                  loading={googleLoading}
                  disabled={anyBusy && !googleLoading}
                  className="sm:w-full"
                />
              </motion.div>

              {/* Option B: Sign in / Sign up with email */}
              <motion.div variants={welcomeOptionItem} className="space-y-3">
                <button
                  type="button"
                  aria-expanded={emailPanelOpen}
                  onClick={() => {
                    setAuthError(null);
                    setFieldErrors({});
                    setEmailPanelOpen((prev) => !prev);
                  }}
                  disabled={anyBusy && !submittingEmail}
                  className="w-full min-h-[52px] px-5 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl inline-flex items-center justify-between gap-3 transition-opacity shadow-sm disabled:opacity-60"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Mail className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{COPY.auth.welcomeEmail}</span>
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                      emailPanelOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence initial={false}>
                  {emailPanelOpen && (
                    <motion.div
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: -10 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: -8 }
                      }
                      transition={{ duration: 0.25, ease: FC_EASE }}
                      className="bg-[var(--fc-surface)] border-2 border-[var(--fc-border)] rounded-2xl p-5 shadow-md space-y-4"
                    >
                      {/* Simple Sign in / Create account toggle */}
                      <div
                        role="tablist"
                        aria-label="Email account mode"
                        className="grid grid-cols-2 gap-2 p-1 bg-[var(--fc-surface-alt)] rounded-xl border border-[var(--fc-border)]"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={emailMode === 'signin'}
                          onClick={() => {
                            setEmailMode('signin');
                            setFieldErrors({});
                            setAuthError(null);
                          }}
                          className={`min-h-[48px] px-3 py-2 rounded-lg text-sm sm:text-base font-bold transition-colors ${
                            emailMode === 'signin'
                              ? 'bg-[var(--fc-surface)] text-[var(--fc-text)] shadow-sm'
                              : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                          }`}
                        >
                          {COPY.auth.signInTab}
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={emailMode === 'signup'}
                          onClick={() => {
                            setEmailMode('signup');
                            setFieldErrors({});
                            setAuthError(null);
                          }}
                          className={`min-h-[48px] px-3 py-2 rounded-lg text-sm sm:text-base font-bold transition-colors ${
                            emailMode === 'signup'
                              ? 'bg-[var(--fc-surface)] text-[var(--fc-text)] shadow-sm'
                              : 'text-[var(--fc-muted)] hover:text-[var(--fc-text)]'
                          }`}
                        >
                          {COPY.auth.createAccountTab}
                        </button>
                      </div>

                      <form
                        onSubmit={handleEmailSubmit}
                        className="space-y-4"
                        noValidate
                      >
                        {emailMode === 'signup' && (
                          <div>
                            <label
                              htmlFor="welcome-auth-name"
                              className="block text-sm font-bold text-[var(--fc-text)] mb-1"
                            >
                              {COPY.auth.nameLabel}
                            </label>
                            <input
                              id="welcome-auth-name"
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
                            htmlFor="welcome-auth-email"
                            className="block text-sm font-bold text-[var(--fc-text)] mb-1"
                          >
                            {COPY.auth.emailLabel}
                          </label>
                          <input
                            id="welcome-auth-email"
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
                              htmlFor="welcome-auth-password"
                              className="block text-sm font-bold text-[var(--fc-text)]"
                            >
                              {COPY.auth.passwordLabel}
                            </label>
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="min-h-[44px] px-2.5 -mr-2 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--fc-primary)] hover:bg-[var(--fc-surface-alt)]"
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
                            id="welcome-auth-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete={
                              emailMode === 'signin'
                                ? 'current-password'
                                : 'new-password'
                            }
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={
                              emailMode === 'signup'
                                ? 'At least 8 characters'
                                : 'Enter password'
                            }
                            className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-bg)] border-2 border-[var(--fc-border)] focus:border-[var(--fc-primary)] rounded-xl text-base text-[var(--fc-text)] outline-none"
                          />
                          {emailMode === 'signup' && (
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

                        {emailMode === 'signin' && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={onForgotPassword}
                              className="min-h-[44px] px-2 -mr-2 rounded-xl text-sm font-bold text-[var(--fc-primary)] hover:underline"
                            >
                              {COPY.auth.forgotPasswordLink}
                            </button>
                          </div>
                        )}

                        {emailMode === 'signup' && (
                          <div className="space-y-1.5">
                            <label className="flex items-start gap-3 min-h-[48px] p-2 -mx-2 rounded-xl hover:bg-[var(--fc-surface-alt)] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={acceptedTerms}
                                onChange={(e) =>
                                  setAcceptedTerms(e.target.checked)
                                }
                                className="mt-1 w-6 h-6 rounded border-[var(--fc-border)] accent-[var(--fc-primary)] shrink-0"
                              />
                              <span className="text-sm text-[var(--fc-text)] leading-relaxed">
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
                          disabled={anyBusy}
                          className="w-full min-h-[52px] px-6 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
                        >
                          {submittingEmail && (
                            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                          )}
                          <span>
                            {submittingEmail
                              ? COPY.auth.signingIn
                              : emailMode === 'signin'
                                ? COPY.auth.signInTab
                                : COPY.auth.createAccountTab}
                          </span>
                        </button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Option C: Continue as guest */}
              <motion.div variants={welcomeOptionItem} className="space-y-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleGuest()}
                  disabled={anyBusy}
                  className="w-full min-h-[52px] px-5 py-3 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] border-2 border-[var(--fc-border)] text-base font-bold rounded-xl inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
                >
                  {guestLoading ? (
                    <Loader2
                      className="w-5 h-5 animate-spin text-[var(--fc-primary)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <UserCheck
                      className="w-5 h-5 text-[var(--fc-primary)]"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {guestLoading
                      ? 'Opening guest session...'
                      : COPY.auth.welcomeGuest}
                  </span>
                </button>
                <p className="text-sm text-[var(--fc-muted)] leading-relaxed px-1">
                  Try sample trips right away. Please note: as a guest, your trips will not be saved permanently unless you create an account later.
                </p>
              </motion.div>
            </motion.div>
          )}
        </div>

        {/* Gentle Example Preview Card */}
        <motion.div
          className="lg:col-span-5"
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          animate={splashDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.36, delay: reducedMotion ? 0 : 0.2, ease: FC_EASE }}
        >
          <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-md">
            <div className="px-5 py-3.5 bg-[var(--fc-surface-alt)] border-b border-[var(--fc-border)] flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--fc-primary)]">
                {COPY.landing.sampleCardTitle}
              </span>
              <span className="text-xs font-medium text-[var(--fc-muted)]">
                Sample flight
              </span>
            </div>
            <div className="p-6 space-y-5">
              <div className="flex items-start gap-4">
                <GeraldMascot size="md" mood="gentle" />
                <div className="space-y-1.5">
                  <div className="text-base font-bold text-[var(--fc-text)]">
                    Gerald, your airport helper
                  </div>
                  <p className="text-sm sm:text-base text-[var(--fc-muted)] leading-relaxed">
                    {COPY.landing.geraldGreeting}
                  </p>
                </div>
              </div>

              <div className="ticket-divider pt-4 grid grid-cols-3 gap-4">
                <div>
                  <div className="text-xs font-medium text-[var(--fc-muted)]">
                    Sample flight
                  </div>
                  <div className="font-mono text-base font-bold text-[var(--fc-text)] mt-0.5 tabular-nums">
                    LHR → JFK
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[var(--fc-muted)]">
                    Flight status
                  </div>
                  <div className="text-sm font-bold text-[var(--fc-danger)] mt-0.5">
                    Canceled
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[var(--fc-muted)]">
                    Possible payout
                  </div>
                  <div className="font-mono text-base font-bold text-[var(--fc-success)] mt-0.5 tabular-nums">
                    £520
                  </div>
                </div>
              </div>

              <p className="text-xs text-[var(--fc-muted)] leading-relaxed">
                {COPY.gamePlan.owedPlainExplain}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 3-Step Illustrated Guide */}
      <HowItWorksGuide />

      {/* Helpful Things to Remember at the Airport */}
      <section className="border-t border-[var(--fc-border)] pt-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
              {COPY.landing.tipsTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--fc-muted)] mt-1">
              {COPY.landing.tipsSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ReadAloudButton speechId="landing-tips" text={tipsReadAloud} />
            <button
              type="button"
              onClick={() =>
                void (canEnterDirectly ? onLoadSampleDisaster() : handleGuest())
              }
              className="min-h-[48px] px-4 py-2 text-sm font-semibold text-[var(--fc-text)] bg-[var(--fc-surface)] border border-[var(--fc-border)] hover:bg-[var(--fc-surface-alt)] rounded-xl whitespace-nowrap shrink-0"
            >
              {COPY.landing.ctaSecondary}
            </button>
          </div>
        </div>

        <motion.div
          className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] grid grid-cols-1 md:grid-cols-2 md:divide-y-0 shadow-sm"
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
          variants={cardGridVariants}
        >
          {COPY.rules.map((rule, idx) => (
            <motion.div
              key={idx}
              variants={cardItemVariants}
              className={`p-5 flex items-baseline gap-4 ${
                idx >= 2 ? 'md:border-t md:border-[var(--fc-border)]' : ''
              } ${idx % 2 === 1 ? 'md:border-l md:border-[var(--fc-border)]' : ''}`}
            >
              <span className="font-mono text-sm font-bold text-[var(--fc-primary)] tabular-nums shrink-0">
                {idx + 1}.
              </span>
              <span className="text-base font-medium text-[var(--fc-text)] leading-relaxed">
                {rule}
              </span>
            </motion.div>
          ))}
        </motion.div>
      </section>
    </div>
  );
};
