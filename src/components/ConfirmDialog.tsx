import { Modal } from "./Modal";

interface ConfirmDialogProps {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const BUTTON_CLASS =
  "rounded border border-black/20 px-3 py-1 text-sm outline-none transition-colors hover:bg-neutral-100 dark:border-white/20 dark:hover:bg-neutral-800";

export function ConfirmDialog({ message, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal onClose={onCancel}>
      <div className="flex flex-col gap-4">
        <p>{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={BUTTON_CLASS}>
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded border border-red-700 bg-red-700 px-3 py-1 text-sm text-white outline-none transition-colors hover:bg-red-800"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
