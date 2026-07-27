type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md border border-zinc-200 bg-white p-6 shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <h3
          id="confirm-dialog-title"
          className="font-[family-name:var(--font-orbitron)] text-lg font-bold tracking-wider"
        >
          {title}
        </h3>
        <p className="mt-3 break-all text-sm text-zinc-600 dark:text-zinc-400">
          {message}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="font-[family-name:var(--font-orbitron)] border border-zinc-300 px-4 py-2 text-xs font-bold tracking-wider transition-colors hover:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:hover:border-zinc-100"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="font-[family-name:var(--font-orbitron)] border border-red-600 px-4 py-2 text-xs font-bold tracking-wider text-red-600 transition-colors hover:bg-red-600 hover:text-white disabled:opacity-60 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-400 dark:hover:text-black"
          >
            {loading ? "Removing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
