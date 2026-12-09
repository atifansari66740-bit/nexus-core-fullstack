import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, eyebrow, title, maxWidth = 'max-w-lg', children }) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        className={`w-full ${maxWidth} rounded-2xl bg-nexus-panel border border-nexus-border p-6 shadow-2xl max-h-[88vh] overflow-y-auto`}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-nexus-border">
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[10px] font-bold tracking-[2px] text-nexus-accent uppercase">
                {eyebrow}
              </div>
            )}
            <h3 className="font-display font-bold text-base sm:text-lg text-nexus-text mt-1">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-nexus-raised border border-nexus-border text-nexus-text hover:text-nexus-accent flex items-center justify-center transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}
