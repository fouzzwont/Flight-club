import React, { useState } from 'react';
import { Loader2, Plus, Sparkles, Type } from 'lucide-react';
import { AirportSelect } from '../components/AirportSelect';
import { GeraldMascot } from '../components/GeraldMascot';
import { findAirportByIata } from '../data/airports';
import { COPY } from '../lib/copy';
import { TextSizeOption, UserSettings } from '../types/flightClub';

interface OnboardingPageProps {
  initialName: string;
  initialSettings: UserSettings;
  onPreviewTextSize: (size: TextSizeOption) => void;
  onComplete: (
    patch: { displayName?: string; settings: UserSettings },
    nextAction: 'add_trip' | 'sample_trip' | 'skip'
  ) => Promise<void>;
}

const TEXT_SIZE_OPTIONS: Array<{
  value: TextSizeOption;
  label: string;
  samplePx: string;
}> = [
  { value: 'normal', label: 'Normal', samplePx: '18px' },
  { value: 'large', label: 'Large', samplePx: '20px' },
  { value: 'xlarge', label: 'Extra large', samplePx: '22px' },
];

export const OnboardingPage: React.FC<OnboardingPageProps> = ({
  initialName,
  initialSettings,
  onPreviewTextSize,
  onComplete,
}) => {
  const [name, setName] = useState(initialName || '');
  const [homeAirport, setHomeAirport] = useState(
    findAirportByIata(initialSettings.homeAirportIata) || findAirportByIata('LHR')!
  );
  const [textSize, setTextSize] = useState<TextSizeOption>(
    initialSettings.textSize || 'normal'
  );
  const [saving, setSaving] = useState(false);

  const handleFinish = async (
    nextAction: 'add_trip' | 'sample_trip' | 'skip'
  ) => {
    setSaving(true);
    try {
      await onComplete(
        {
          displayName: name.trim() || undefined,
          settings: {
            ...initialSettings,
            homeAirportIata: homeAirport.iata,
            textSize,
          },
        },
        nextAction
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <GeraldMascot size="md" mood="gentle" />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--fc-text)]">
                {COPY.auth.onboardingTitle}
              </h1>
              <p className="text-sm sm:text-base text-[var(--fc-muted)] mt-1">
                {COPY.auth.onboardingSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleFinish('skip')}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] text-sm font-semibold text-[var(--fc-text)] hover:bg-[var(--fc-surface-alt)] self-start shrink-0"
          >
            {COPY.auth.onboardingSkip}
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <label
              htmlFor="onboarding-name"
              className="block text-sm font-bold text-[var(--fc-text)] mb-1"
            >
              {COPY.auth.nameLabel}
            </label>
            <p className="text-xs text-[var(--fc-muted)] mb-1.5">
              {COPY.auth.nameHint}
            </p>
            <input
              id="onboarding-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mary Smith"
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-bg)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)]"
            />
          </div>

          <AirportSelect
            id="onboarding-home-airport"
            label={COPY.settings.homeAirportLabel}
            value={homeAirport}
            onChange={setHomeAirport}
          />

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--fc-text)]">
              <Type className="w-5 h-5 text-[var(--fc-primary)]" />
              <span>Preferred text size</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {TEXT_SIZE_OPTIONS.map((opt) => {
                const active = textSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setTextSize(opt.value);
                      onPreviewTextSize(opt.value);
                    }}
                    className={`min-h-[52px] px-4 py-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-[var(--fc-primary)] border-[var(--fc-primary)] text-[var(--fc-primary-fg)] font-bold'
                        : 'bg-[var(--fc-surface-alt)] border-[var(--fc-border)] text-[var(--fc-text)] font-semibold'
                    }`}
                  >
                    <div className="text-base">{opt.label}</div>
                    <div className="text-xs opacity-80">
                      {opt.samplePx} text
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--fc-border)] space-y-3">
          <p className="text-sm font-bold text-[var(--fc-text)]">
            How would you like to start?
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish('add_trip')}
              className="min-h-[52px] px-5 py-3 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-base font-bold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="w-5 h-5" aria-hidden="true" />
              )}
              <span>{COPY.auth.onboardingContinueAdd}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish('sample_trip')}
              className="min-h-[52px] px-5 py-3 bg-[var(--fc-surface-alt)] hover:opacity-90 border-2 border-[var(--fc-border)] text-[var(--fc-text)] text-base font-semibold rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Sparkles
                className="w-5 h-5 text-[var(--fc-primary)]"
                aria-hidden="true"
              />
              <span>{COPY.auth.onboardingContinueSample}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
