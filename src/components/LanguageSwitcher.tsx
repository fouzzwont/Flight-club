import React from 'react';
import { Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import { LanguageCode } from '../types/flightClub';

interface LanguageSwitcherProps {
  value: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  compact?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-2">
        <Globe className="w-4 h-4 text-[var(--fc-primary)] shrink-0" aria-hidden="true" />
        <label htmlFor="fc-compact-lang" className="sr-only">
          Choose app language
        </label>
        <select
          id="fc-compact-lang"
          value={value}
          onChange={(e) => onChange(e.target.value as LanguageCode)}
          className="min-h-[48px] px-3 py-1.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] text-sm font-semibold text-[var(--fc-text)]"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.nativeLabel}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      role="group"
      aria-label="App language"
    >
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = value === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.code)}
            className="min-h-[52px] px-4 py-2.5 rounded-xl border text-left transition-colors"
            style={
              active
                ? {
                    backgroundColor: 'var(--fc-primary)',
                    borderColor: 'var(--fc-primary)',
                    color: 'var(--fc-primary-fg)',
                    fontWeight: 700,
                  }
                : {
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                    color: 'var(--fc-text)',
                    fontWeight: 600,
                  }
            }
          >
            <div className="text-base">{opt.nativeLabel}</div>
            <div className="text-xs opacity-85">{opt.englishLabel}</div>
          </button>
        );
      })}
    </div>
  );
};
