import React, { useState } from 'react';
import { Copy, Mail, MessageSquare, Phone, UserCheck } from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatAirportLocalTime, formatPlainDate } from '../lib/dateFormat';
import { Bout, UserSettings } from '../types/flightClub';

interface EmergencyContactCardProps {
  bout: Bout;
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  onToast: (msg: string) => void;
}

export const EmergencyContactCard: React.FC<EmergencyContactCardProps> = ({
  bout,
  settings,
  onUpdateSettings,
  onToast,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(settings.emergencyContactName || '');
  const [phone, setPhone] = useState(settings.emergencyContactPhone || '');
  const [email, setEmail] = useState(settings.emergencyContactEmail || '');

  const hasSavedContact = Boolean(
    settings.emergencyContactName ||
      settings.emergencyContactPhone ||
      settings.emergencyContactEmail
  );

  const statusPlain = COPY.statusLabels[bout.status];
  const tripSummary = [
    `Flight update for ${bout.passengerName || 'me'}:`,
    `${bout.airline} ${bout.flightNumber} on ${formatPlainDate(bout.date)}`,
    `From ${bout.origin.city} (${bout.origin.iata}) to ${bout.destination.city} (${bout.destination.iata})`,
    `Status: ${statusPlain}`,
    `Updated departure: ${formatAirportLocalTime(
      bout.newDeparture || bout.scheduledDeparture,
      bout.origin
    )}`,
    bout.bookingReference ? `Booking code: ${bout.bookingReference}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      emergencyContactName: name.trim(),
      emergencyContactPhone: phone.trim(),
      emergencyContactEmail: email.trim(),
    });
    setEditing(false);
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(tripSummary);
      onToast('Your trip update has been copied so you can paste it anywhere.');
    } catch {
      onToast('Could not copy automatically. Please select the text manually.');
    }
  };

  return (
    <section
      aria-label="Call or message someone"
      className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--fc-tint-bg)] border border-[var(--fc-tint-border)] text-[var(--fc-primary)] flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--fc-text)]">
              {COPY.settings.contactTitle}
            </h3>
            <p className="text-sm text-[var(--fc-muted)]">
              {hasSavedContact
                ? `Saved person: ${settings.emergencyContactName || 'Family or friend'}`
                : 'Send your flight status to a family member or friend in one tap.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setName(settings.emergencyContactName || '');
            setPhone(settings.emergencyContactPhone || '');
            setEmail(settings.emergencyContactEmail || '');
            setEditing((v) => !v);
          }}
          className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] text-sm font-semibold transition-colors"
        >
          {editing ? 'Close' : hasSavedContact ? 'Edit contact' : 'Add family contact'}
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold text-[var(--fc-muted)] mb-1"
              >
                Person's name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="For example, Sarah"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
              />
            </div>
            <div>
              <label
                htmlFor="contact-phone"
                className="block text-xs font-semibold text-[var(--fc-muted)] mb-1"
              >
                Phone number
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 234 5678"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
              />
            </div>
            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs font-semibold text-[var(--fc-muted)] mb-1"
              >
                Email address
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="family@example.com"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] text-sm font-bold transition-colors"
            >
              Save contact
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2.5">
        {settings.emergencyContactPhone && (
          <a
            href={`tel:${encodeURIComponent(settings.emergencyContactPhone)}`}
            className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-success-bg)] border border-[var(--fc-success-border)] text-[var(--fc-success)] text-sm font-semibold inline-flex items-center gap-2 transition-colors hover:opacity-90"
          >
            <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Call {settings.emergencyContactName || 'contact'}</span>
          </a>
        )}

        <a
          href={
            settings.emergencyContactPhone
              ? `sms:${encodeURIComponent(settings.emergencyContactPhone)}?body=${encodeURIComponent(tripSummary)}`
              : `sms:?body=${encodeURIComponent(tripSummary)}`
          }
          className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Send text message</span>
        </a>

        <a
          href={`mailto:${encodeURIComponent(
            settings.emergencyContactEmail || ''
          )}?subject=${encodeURIComponent(
            `Flight update: ${bout.airline} ${bout.flightNumber}`
          )}&body=${encodeURIComponent(tripSummary)}`}
          className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Send email update</span>
        </a>

        <button
          type="button"
          onClick={handleCopySummary}
          className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] text-[var(--fc-text)] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Copy trip summary</span>
        </button>
      </div>
    </section>
  );
};
