import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  destructive = true,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              destructive
                ? 'bg-[var(--fc-danger-bg)] text-[var(--fc-danger)] border border-[var(--fc-danger-border)]'
                : 'bg-[var(--fc-warning-bg)] text-[var(--fc-warning)] border border-[var(--fc-warning-border)]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2
              id="confirm-dialog-title"
              className="text-lg font-bold text-[var(--fc-text)]"
            >
              {title}
            </h2>
            <p className="text-sm text-[var(--fc-muted)] leading-relaxed">
              {body}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[var(--fc-border)] bg-[var(--fc-surface-alt)] hover:opacity-90 text-[var(--fc-text)] text-sm font-semibold transition-opacity"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-bold transition-opacity hover:opacity-90 ${
              destructive
                ? 'bg-[var(--fc-danger)] text-white'
                : 'bg-[var(--fc-primary)] text-[var(--fc-primary-fg)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
