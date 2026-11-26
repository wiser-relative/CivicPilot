import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function ImagePreviewModal({ open, src, title, onClose }) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || !src || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="cp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Photo preview'}
      onClick={onClose}
    >
      <div className="cp-modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cp-modal-head">
          <span>{title || 'Uploaded street photo'}</span>
          <button
            type="button"
            className="cp-icon-close-btn"
            onClick={onClose}
            aria-label="Close photo preview"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <div className="cp-modal-img-wrap">
          <img src={src} alt={title || 'Uploaded civic issue'} />
        </div>
      </div>
    </div>,
    document.body
  );
}
