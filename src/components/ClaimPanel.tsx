import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Mail,
} from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatPlainDate } from '../lib/dateFormat';
import { toUserErrorMessage } from '../lib/errors';
import { exportClaimPdf } from '../lib/pdfExport';
import { generateClaimLetterApi } from '../services/aiService';
import {
  Bout,
  ClaimRecord,
  ClaimStatus,
  CompensationAssessment,
} from '../types/flightClub';
import { ReadAloudButton } from './ReadAloudButton';
import { ClaimStatusText } from './StatusIndicator';

interface ClaimPanelProps {
  bout: Bout;
  assessment: CompensationAssessment;
  onUpdateClaim: (claim: ClaimRecord, toastMessage?: string) => void;
  onNotifyToast: (msg: string) => void;
}

const CLAIM_STATUSES: ClaimStatus[] = [
  'Draft',
  'Sent',
  'Awaiting response',
  'Paid',
  'Rejected',
];

export const ClaimPanel: React.FC<ClaimPanelProps> = ({
  bout,
  assessment,
  onUpdateClaim,
  onNotifyToast,
}) => {
  const [isDrafting, setIsDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [newNote, setNewNote] = useState('');

  const { claim } = bout;

  const receiptsSummary = bout.receipts.reduce<Record<string, number>>(
    (acc, r) => {
      acc[r.currency] = (acc[r.currency] || 0) + r.amount;
      return acc;
    },
    {}
  );

  const handleDraftLetter = async () => {
    setIsDrafting(true);
    setError(null);
    try {
      const result = await generateClaimLetterApi({
        bout,
        assessment,
        receipts: bout.receipts,
      });
      onUpdateClaim(
        {
          ...claim,
          letterSubject: result.subject,
          letterBody: result.body,
        },
        'Your letter to the airline is ready. Please check your name and booking code before sending.'
      );
    } catch (err) {
      setError(toUserErrorMessage(err));
    } finally {
      setIsDrafting(false);
    }
  };

  const handleCopy = async () => {
    const fullText = `Subject: ${claim.letterSubject}\n\n${claim.letterBody}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      onNotifyToast(COPY.claim.copiedToast);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotifyToast(COPY.errors.generic);
    }
  };

  const handleMailto = () => {
    const subject = encodeURIComponent(
      claim.letterSubject ||
        `Request for flight ${bout.flightNumber} on ${formatPlainDate(bout.date)}`
    );
    const body = encodeURIComponent(claim.letterBody || '');
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const handleDownloadPdf = () => {
    exportClaimPdf(
      bout,
      assessment,
      claim.letterSubject ||
        `Letter to Airline - ${bout.flightNumber} (${formatPlainDate(bout.date)})`,
      claim.letterBody
    );
    onNotifyToast('Your letter PDF has been saved.');
  };

  const handleStatusChange = (nextStatus: ClaimStatus) => {
    const today = new Date().toISOString().slice(0, 10);
    const nextDeadline =
      nextStatus === 'Sent' && !claim.followUpDeadline
        ? new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
        : claim.followUpDeadline;

    onUpdateClaim(
      {
        ...claim,
        status: nextStatus,
        submittedDate:
          nextStatus === 'Sent' && !claim.submittedDate
            ? today
            : claim.submittedDate,
        followUpDeadline: nextDeadline,
        history: [
          {
            date: today,
            status: nextStatus,
            note: `Status changed to: ${COPY.claim.statusLabels[nextStatus]}.`,
          },
          ...claim.history,
        ],
      },
      COPY.claim.statusMessages[nextStatus]
    );
  };

  const handleAddHistoryNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    onUpdateClaim({
      ...claim,
      history: [
        {
          date: today,
          status: claim.status,
          note: newNote.trim(),
        },
        ...claim.history,
      ],
    });
    setNewNote('');
  };

  const daysUntilFollowUp = claim.followUpDeadline
    ? Math.ceil(
        (new Date(claim.followUpDeadline).getTime() - Date.now()) / 86400000
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Status & Tracking */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-[var(--fc-text)]">
              {COPY.claim.title}
            </h2>
            <p className="text-sm text-[var(--fc-text)]">
              {COPY.claim.subtitle}
            </p>
            <p className="text-sm text-[var(--fc-muted)]">
              {COPY.claim.plainExplain}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-[var(--fc-muted)] shrink-0">
            <span>Status:</span>
            <ClaimStatusText status={claim.status} />
          </div>
        </div>

        {/* Status Selector */}
        <div className="space-y-2.5">
          <div className="text-sm font-semibold text-[var(--fc-text)]">
            Where are you in the process?
          </div>
          <div className="flex flex-wrap gap-2">
            {CLAIM_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => handleStatusChange(status)}
                className={`min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  claim.status === status
                    ? 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)] border-[var(--fc-primary)]'
                    : 'bg-[var(--fc-surface-alt)] text-[var(--fc-text)] border-[var(--fc-border)] hover:border-[var(--fc-primary)]'
                }`}
              >
                {COPY.claim.statusLabels[status]}
              </button>
            ))}
          </div>
          <p className="text-sm text-[var(--fc-muted)] pt-1">
            {COPY.claim.statusMessages[claim.status]}
          </p>
        </div>

        {/* Dates & Totals Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--fc-border)]">
          <div>
            <label
              htmlFor="claim-submitted-date"
              className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
            >
              Date sent
            </label>
            <input
              id="claim-submitted-date"
              type="date"
              value={claim.submittedDate}
              onChange={(e) =>
                onUpdateClaim({ ...claim, submittedDate: e.target.value })
              }
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
            />
          </div>
          <div>
            <label
              htmlFor="claim-followup-date"
              className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
            >
              Date to check back
            </label>
            <input
              id="claim-followup-date"
              type="date"
              value={claim.followUpDeadline}
              onChange={(e) =>
                onUpdateClaim({ ...claim, followUpDeadline: e.target.value })
              }
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
            />
            {daysUntilFollowUp !== null && (
              <p
                className={`text-xs mt-1 font-semibold ${
                  daysUntilFollowUp <= 0
                    ? 'text-[var(--fc-danger)]'
                    : 'text-[var(--fc-muted)]'
                }`}
              >
                {daysUntilFollowUp <= 0
                  ? 'Time to check back with the airline.'
                  : `${daysUntilFollowUp} days until your reminder to check back.`}
              </p>
            )}
          </div>
          <div className="bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl p-3.5 flex flex-col justify-center">
            <div className="text-xs font-medium text-[var(--fc-muted)]">
              Estimated amount + receipts
            </div>
            <div className="text-base font-bold text-[var(--fc-success)] mt-0.5">
              {assessment.amount > 0
                ? `${assessment.currency} ${assessment.amount}`
                : 'Refund or receipts'}
              {Object.entries(receiptsSummary).map(([cur, amt]) => (
                <span
                  key={cur}
                  className="block text-sm font-semibold text-[var(--fc-muted)]"
                >
                  + {cur} {amt.toFixed(2)} in saved receipts
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="claim-notes"
            className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
          >
            Your notes and confirmation numbers
          </label>
          <textarea
            id="claim-notes"
            rows={2}
            value={claim.notes}
            onChange={(e) => onUpdateClaim({ ...claim, notes: e.target.value })}
            placeholder="Write down the airline reference number, or the name and note from desk staff..."
            className="w-full px-3.5 py-2.5 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)] placeholder:text-[var(--fc-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--fc-primary)]"
          />
        </div>
      </section>

      {/* Letter to the airline */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText
              className="w-5 h-5 text-[var(--fc-primary)]"
              aria-hidden="true"
            />
            <h3 className="text-xl font-bold text-[var(--fc-text)]">
              Your letter to the airline
            </h3>
          </div>

          <button
            type="button"
            disabled={isDrafting}
            onClick={handleDraftLetter}
            className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {isDrafting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Writing your letter...</span>
              </>
            ) : (
              <span>
                {claim.letterBody
                  ? COPY.claim.redraftButton
                  : COPY.claim.draftButton}
              </span>
            )}
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-sm text-[var(--fc-danger)]">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label
              htmlFor="claim-subject"
              className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
            >
              Email subject line
            </label>
            <input
              id="claim-subject"
              type="text"
              value={claim.letterSubject}
              onChange={(e) =>
                onUpdateClaim({ ...claim, letterSubject: e.target.value })
              }
              placeholder="Tap 'Write a letter to the airline' or type a subject line..."
              className="w-full min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)] placeholder:text-[var(--fc-muted)]"
            />
          </div>

          <div>
            <label
              htmlFor="claim-body"
              className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
            >
              Letter text (you can edit any word)
            </label>
            <textarea
              id="claim-body"
              rows={13}
              value={claim.letterBody}
              onChange={(e) =>
                onUpdateClaim({ ...claim, letterBody: e.target.value })
              }
              placeholder="We will write a polite, clear letter using your flight details, travel rules, and saved receipts."
              className="w-full px-4 py-3 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-base text-[var(--fc-text)] placeholder:text-[var(--fc-muted)] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--fc-primary)]"
            />
          </div>
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[var(--fc-border)]">
          <button
            type="button"
            disabled={!claim.letterBody}
            onClick={handleCopy}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] disabled:opacity-40 text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold inline-flex items-center gap-2"
          >
            {copied ? (
              <Check
                className="w-4 h-4 text-[var(--fc-success)]"
                aria-hidden="true"
              />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : COPY.claim.copyButton}</span>
          </button>

          <button
            type="button"
            disabled={!claim.letterBody}
            onClick={handleMailto}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface)] hover:bg-[var(--fc-surface-alt)] disabled:opacity-40 text-[var(--fc-text)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold inline-flex items-center gap-2"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>{COPY.claim.emailButton}</span>
          </button>

          <button
            type="button"
            disabled={!claim.letterBody}
            onClick={handleDownloadPdf}
            className="min-h-[48px] px-4 py-2 bg-[var(--fc-primary)] hover:opacity-90 disabled:opacity-40 text-[var(--fc-primary-fg)] rounded-xl text-sm font-bold inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{COPY.claim.pdfButton}</span>
          </button>

          {claim.letterBody && (
            <ReadAloudButton
              speechId={`claim-letter-${bout.id}`}
              text={`${claim.letterSubject}. ${claim.letterBody}`}
            />
          )}
        </div>

        <p className="text-xs text-[var(--fc-muted)]">
          {assessment.disclaimer}
        </p>
      </section>

      {/* Activity Log */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 space-y-4 shadow-sm">
        <h3 className="text-base font-bold text-[var(--fc-text)]">
          History of your request
        </h3>
        <form onSubmit={handleAddHistoryNote} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Add a note, like when you called the airline or got a reply..."
            className="flex-1 min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)] placeholder:text-[var(--fc-muted)]"
          />
          <button
            type="submit"
            className="min-h-[48px] px-5 py-2 bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] border border-[var(--fc-border)] text-[var(--fc-text)] text-sm font-semibold rounded-xl whitespace-nowrap shrink-0"
          >
            Save note
          </button>
        </form>

        {claim.history.length > 0 && (
          <ul className="divide-y divide-[var(--fc-border)] text-sm">
            {claim.history.map((h, i) => (
              <li
                key={i}
                className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
              >
                <span className="text-[var(--fc-text)]">
                  {h.note}
                </span>
                <span className="text-xs text-[var(--fc-muted)] shrink-0">
                  {formatPlainDate(h.date)} · {COPY.claim.statusLabels[h.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

