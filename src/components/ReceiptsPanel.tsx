import React, { useState } from 'react';
import { Camera, Plus, Receipt as ReceiptIcon, Trash2 } from 'lucide-react';
import { COPY } from '../lib/copy';
import { formatPlainDate } from '../lib/dateFormat';
import { compressImageToDataUrl } from '../lib/pdfExport';
import { ReceiptInputSchema } from '../lib/schemas';
import { Receipt, ReceiptCategory } from '../types/flightClub';
import { ConfirmDialog } from './ConfirmDialog';
import { GeraldMascot } from './GeraldMascot';

interface ReceiptsPanelProps {
  receipts: Receipt[];
  defaultCurrency: string;
  onAddReceipt: (receipt: Receipt) => void;
  onDeleteReceipt: (receiptId: string) => void;
}

const CATEGORIES: ReceiptCategory[] = [
  'Meals',
  'Hotel',
  'Transport',
  'Toiletries',
  'Communications',
  'Other',
];

const CATEGORY_LABELS: Record<ReceiptCategory, string> = {
  Meals: 'Food and drinks',
  Hotel: 'Hotel room',
  Transport: 'Taxi, train, or bus',
  Toiletries: 'Soap, toothbrush, or personal items',
  Communications: 'Phone calls or Wi-Fi',
  Other: 'Other items',
};

export const ReceiptsPanel: React.FC<ReceiptsPanelProps> = ({
  receipts,
  defaultCurrency,
  onAddReceipt,
  onDeleteReceipt,
}) => {
  const [category, setCategory] = useState<ReceiptCategory>('Meals');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency || 'USD');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );
  const [isCompressing, setIsCompressing] = useState(false);
  const [error, setError] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Receipt | null>(null);

  const totalsByCurrency = receipts.reduce<Record<string, number>>((acc, r) => {
    acc[r.currency] = (acc[r.currency] || 0) + r.amount;
    return acc;
  }, {});

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    setError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
    } catch {
      setError('We could not open that photo. Please try another one.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = ReceiptInputSchema.safeParse({
      category,
      description,
      amount: Number(amount),
      currency,
      date,
      photoDataUrl,
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message || 'Please check the receipt details.'
      );
      return;
    }

    setError('');
    onAddReceipt({
      id: `rcpt-${Date.now()}`,
      ...parsed.data,
      amount: Math.round(parsed.data.amount * 100) / 100,
    });
    setDescription('');
    setAmount('');
    setPhotoDataUrl(undefined);
  };

  return (
    <div className="space-y-6">
      {/* Running Total & Guidance */}
      <section className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1 max-w-xl">
          <h2 className="text-2xl font-bold text-[var(--fc-text)]">
            {COPY.receipts.title}
          </h2>
          <p className="text-sm text-[var(--fc-muted)] leading-relaxed">
            {COPY.receipts.note}
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-sm font-semibold text-[var(--fc-muted)]">
            Total saved receipts
          </div>
          {Object.keys(totalsByCurrency).length === 0 ? (
            <div className="text-2xl font-bold text-[var(--fc-success)]">
              {defaultCurrency} 0.00
            </div>
          ) : (
            Object.entries(totalsByCurrency).map(([cur, total]) => (
              <div
                key={cur}
                className="text-2xl font-bold text-[var(--fc-success)]"
              >
                {cur} {total.toFixed(2)}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Add Receipt Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <h3 className="text-lg font-bold text-[var(--fc-text)]">
          {COPY.receipts.addTitle}
        </h3>

        {error && (
          <div className="p-3.5 rounded-xl bg-[var(--fc-danger-bg)] border border-[var(--fc-danger-border)] text-sm text-[var(--fc-danger)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
          <div>
            <label
              htmlFor="receipt-category"
              className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
            >
              Type of expense
            </label>
            <select
              id="receipt-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReceiptCategory)}
              className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="receipt-description"
              className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
            >
              What you bought
            </label>
            <input
              id="receipt-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="For example, lunch at airport cafe or taxi to hotel"
              className="w-full min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)] placeholder:text-[var(--fc-muted)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label
                htmlFor="receipt-amount"
                className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
              >
                Cost
              </label>
              <input
                id="receipt-amount"
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="18.50"
                className="w-full min-h-[48px] px-3 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
              />
            </div>
            <div>
              <label
                htmlFor="receipt-currency"
                className="block text-sm font-semibold text-[var(--fc-text)] mb-1"
              >
                Currency
              </label>
              <select
                id="receipt-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full min-h-[48px] px-2 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
              >
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
                <option value="INR">INR</option>
                <option value="CAD">CAD</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              aria-label="Date on receipt"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[48px] px-3.5 py-2 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-sm text-[var(--fc-text)]"
            />

            <label className="min-h-[48px] px-4 py-2 bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] border border-[var(--fc-border)] rounded-xl text-sm font-semibold text-[var(--fc-text)] inline-flex items-center gap-2 cursor-pointer">
              <Camera
                className="w-4 h-4 text-[var(--fc-primary)]"
                aria-hidden="true"
              />
              <span>
                {isCompressing
                  ? 'Saving photo...'
                  : photoDataUrl
                    ? 'Change receipt photo'
                    : 'Add receipt photo (optional)'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>

            {photoDataUrl && (
              <button
                type="button"
                onClick={() => setPhotoDataUrl(undefined)}
                className="min-h-[48px] px-3 text-sm font-semibold text-[var(--fc-danger)] underline"
              >
                Remove photo
              </button>
            )}
          </div>

          <button
            type="submit"
            className="min-h-[48px] px-5 py-2.5 bg-[var(--fc-primary)] hover:opacity-90 text-[var(--fc-primary-fg)] rounded-xl text-base font-bold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Save receipt</span>
          </button>
        </div>
      </form>

      {/* Receipt List */}
      {receipts.length === 0 ? (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-8 flex flex-col sm:flex-row items-center gap-4 shadow-sm">
          <GeraldMascot size="sm" mood="weary" />
          <p className="text-base text-[var(--fc-muted)]">
            {COPY.receipts.empty}
          </p>
        </div>
      ) : (
        <div className="bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl divide-y divide-[var(--fc-border)] shadow-sm">
          {receipts.map((r) => (
            <div
              key={r.id}
              className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {r.photoDataUrl ? (
                  <button
                    type="button"
                    onClick={() => setPreviewImage(r.photoDataUrl!)}
                    className="min-h-[48px] px-2.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] inline-flex items-center gap-2 shrink-0 text-xs font-semibold text-[var(--fc-text)]"
                  >
                    <img
                      src={r.photoDataUrl}
                      alt={r.description}
                      className="w-8 h-8 rounded object-cover"
                    />
                    <span>View photo</span>
                  </button>
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[var(--fc-surface-alt)] flex items-center justify-center text-[var(--fc-muted)] shrink-0">
                    <ReceiptIcon className="w-5 h-5" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="text-base font-bold text-[var(--fc-text)] truncate">
                    {r.description}
                  </div>
                  <div className="text-sm text-[var(--fc-muted)]">
                    {CATEGORY_LABELS[r.category]} · {formatPlainDate(r.date)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-base font-bold text-[var(--fc-text)]">
                  {r.currency} {r.amount.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingDelete(r)}
                  className="min-h-[48px] px-3.5 py-2 inline-flex items-center gap-1.5 rounded-xl border border-[var(--fc-danger-border)] bg-[var(--fc-danger-bg)] text-sm font-semibold text-[var(--fc-danger)] hover:opacity-90"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirm delete receipt modal */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={COPY.receipts.confirmDeleteTitle}
        body={
          pendingDelete
            ? `${COPY.receipts.confirmDeleteBody} (${pendingDelete.description})`
            : COPY.receipts.confirmDeleteBody
        }
        confirmLabel={COPY.receipts.confirmDeleteYes}
        cancelLabel={COPY.receipts.confirmDeleteNo}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteReceipt(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />

      {/* Photo Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Receipt photo preview"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-lg w-full bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--fc-border)] flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--fc-text)]">
                Receipt photo
              </span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[var(--fc-surface-alt)] hover:bg-[var(--fc-tint-bg)] text-[var(--fc-text)] text-sm font-semibold border border-[var(--fc-border)]"
              >
                Close
              </button>
            </div>
            <img
              src={previewImage}
              alt="Receipt photo"
              className="w-full max-h-[75vh] object-contain bg-[var(--fc-surface-alt)]"
            />
          </div>
        </div>
      )}
    </div>
  );
};

