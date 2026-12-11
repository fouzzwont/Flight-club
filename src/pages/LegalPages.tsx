import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { GeraldMascot } from '../components/GeraldMascot';
import { ReadAloudButton } from '../components/ReadAloudButton';

interface LegalPageProps {
  onBack: () => void;
}

export const TermsPage: React.FC<LegalPageProps> = ({ onBack }) => {
  const sections = [
    {
      heading: '1. What Flight Club does',
      body: 'Flight Club helps you organize flight details, track meal or hotel receipts, understand passenger rules, and draft polite letters to airlines.',
    },
    {
      heading: '2. Estimates only, not legal advice',
      body: 'All money estimates, flight suggestions, and letters are helpful guides only. Rules change and every airline decides claims based on official records. Always double-check details before sending a letter or leaving the airport.',
    },
    {
      heading: '3. Your account',
      body: 'You are responsible for keeping your password private. You may use Flight Club as a guest on your device, or create an account to save your trips across devices.',
    },
    {
      heading: '4. Independent service',
      body: 'Flight Club is not part of any airline, airport, or government agency.',
    },
  ];

  const readText = `Terms of Use. ${sections.map((s) => `${s.heading}. ${s.body}`).join(' ')}`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Go back</span>
      </button>

      <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <GeraldMascot size="sm" mood="gentle" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
                Terms of Use
              </h1>
              <p className="text-sm text-[var(--fc-muted)] mt-1">
                Written in plain, everyday language.
              </p>
            </div>
          </div>
          <ReadAloudButton speechId="legal-terms" text={readText} />
        </div>

        <div className="space-y-5 divide-y divide-[var(--fc-border)]">
          {sections.map((sec) => (
            <section key={sec.heading} className="pt-4 first:pt-0 space-y-1.5">
              <h2 className="text-lg font-bold text-[var(--fc-text)]">
                {sec.heading}
              </h2>
              <p className="text-base text-[var(--fc-muted)] leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PrivacyPage: React.FC<LegalPageProps> = ({ onBack }) => {
  const sections = [
    {
      heading: '1. Information we save',
      body: 'When you sign in, we save your name, email address, settings, flights, receipts, letters, and help questions so you can see them on your phone or computer.',
    },
    {
      heading: '2. Guest mode stays on your device',
      body: 'If you tap "Try as a guest", your trips and receipts stay in your browser on this device only. Nothing is saved to an online account unless you sign in and choose to keep them.',
    },
    {
      heading: '3. Who can see your data',
      body: 'Your saved trips and receipts are private to your account. We do not sell your personal details or share them with advertisers.',
    },
    {
      heading: '4. Deleting your account',
      body: 'You can delete your account and all saved trips, receipts, and letters anytime in Settings using "Delete my account and data".',
    },
  ];

  const readText = `Privacy Policy. ${sections.map((s) => `${s.heading}. ${s.body}`).join(' ')}`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--fc-muted)] hover:text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Go back</span>
      </button>

      <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <GeraldMascot size="sm" mood="gentle" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
                Privacy Policy
              </h1>
              <p className="text-sm text-[var(--fc-muted)] mt-1">
                Written in plain, everyday language.
              </p>
            </div>
          </div>
          <ReadAloudButton speechId="legal-privacy" text={readText} />
        </div>

        <div className="space-y-5 divide-y divide-[var(--fc-border)]">
          {sections.map((sec) => (
            <section key={sec.heading} className="pt-4 first:pt-0 space-y-1.5">
              <h2 className="text-lg font-bold text-[var(--fc-text)]">
                {sec.heading}
              </h2>
              <p className="text-base text-[var(--fc-muted)] leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
