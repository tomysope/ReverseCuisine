import { useToast } from "@/store/useToast";
import styles from "./Toaster.module.css";

export function Toaster() {
  const { toast, dismiss } = useToast();
  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className={styles.toast}>
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                dismiss();
              }}
            >
              Annuler
            </button>
          )}
        </div>
      )}
    </div>
  );
}
