import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import LocationPickerMap from './LocationPickerMap';

function LocationPickerModalContent({ initialGeo, onSave, onClose }) {
  const [draftGeo, setDraftGeo] = useState(initialGeo || null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="cp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Adjust incident location"
      onClick={onClose}
    >
      <div
        className="cp-modal-dialog cp-loc-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cp-modal-head">
          <span>Pin exact incident location</span>
          <button
            type="button"
            className="cp-icon-close-btn"
            onClick={onClose}
            aria-label="Close location picker"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        <div className="cp-loc-modal-body">
          <LocationPickerMap
            geo={draftGeo}
            onChangeGeo={setDraftGeo}
            height={380}
            showExpand={false}
          />
        </div>

        <div className="cp-loc-modal-footer">
          <button type="button" className="cp-btn cp-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cp-btn cp-btn-primary"
            disabled={!draftGeo}
            onClick={() => {
              if (!draftGeo) return;
              onSave({ ...draftGeo, confirmed: true });
            }}
          >
            <Check size={15} strokeWidth={2} />
            <span>Apply Location</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function LocationPickerModal({
  open,
  initialGeo,
  onSave,
  onClose,
}) {
  if (!open || typeof document === 'undefined') return null;

  return (
    <LocationPickerModalContent
      initialGeo={initialGeo}
      onSave={onSave}
      onClose={onClose}
    />
  );
}
