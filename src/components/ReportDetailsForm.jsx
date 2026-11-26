import { useCallback, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  MapPin,
  Maximize2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import ImagePreviewModal from './ui/ImagePreviewModal';
import LocationPickerMap from './map/LocationPickerMap';
import LocationPickerModal from './map/LocationPickerModal';

const URGENCY_OPTIONS = ['Auto', 'Low', 'Medium', 'High / Safety Hazard'];

export default function ReportDetailsForm({
  previewUrl,
  fileName,
  fileSizeLabel,
  details,
  onChangeDetails,
  onChangePhoto,
  onRemovePhoto,
  onSubmit,
  errorMessage,
}) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);

  const handleFieldChange = (field, value) => {
    onChangeDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleGeoChange = useCallback(
    (nextGeo) => {
      onChangeDetails((prev) => ({
        ...prev,
        geo: nextGeo,
        location: nextGeo?.formattedAddress || prev.location,
        city: nextGeo?.city ? nextGeo.city : prev.city,
      }));
    },
    [onChangeDetails]
  );

  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <>
      <div className="cp-details-shell cp-anim-stage">
        {/* Left: Reserved-Ratio Photo Evidence Card */}
        <aside className="cp-surface cp-media-card">
          <div className="cp-media-frame">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Selected street issue"
                className="cp-media-img"
              />
            )}
            <button
              type="button"
              className="cp-media-zoom-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label="Inspect full photo"
            >
              <Maximize2 size={12} strokeWidth={2} />
              <span>Inspect</span>
            </button>
          </div>

          <div className="cp-media-meta">
            <span className="cp-media-name" title={fileName}>
              {fileName}
            </span>
            {fileSizeLabel && (
              <span className="cp-media-size cp-tabular">{fileSizeLabel}</span>
            )}
          </div>

          <div className="cp-media-actions">
            <button
              type="button"
              className="cp-btn cp-btn-secondary cp-btn-sm"
              onClick={onChangePhoto}
            >
              <RefreshCw size={13} strokeWidth={2} />
              <span>Replace</span>
            </button>
            <button
              type="button"
              className="cp-btn cp-btn-ghost cp-btn-sm"
              onClick={onRemovePhoto}
            >
              <Trash2 size={13} strokeWidth={2} />
              <span>Remove</span>
            </button>
          </div>
        </aside>

        {/* Right: Structured Context & Geospatial Location Form */}
        <form className="cp-surface cp-details-form" onSubmit={handleFormSubmit}>
          <div className="cp-form-header">
            <div className="cp-form-kicker">Step 2 of 4 · Location &amp; Context</div>
            <h2 className="cp-form-title">Pinpoint where this issue occurred</h2>
            <p className="cp-form-subtitle">
              Search an address, tap or drag the pin on the map, or use GPS if you
              are standing at the scene.
            </p>
          </div>

          {errorMessage && (
            <div className="cp-alert cp-alert-error" role="alert">
              <AlertCircle size={16} strokeWidth={2} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Interactive Location Picker */}
          <div className="cp-field cp-field-full" style={{ marginBottom: 18 }}>
            <LocationPickerMap
              geo={details.geo}
              onChangeGeo={handleGeoChange}
              onExpand={() => setMapModalOpen(true)}
              height={260}
            />
          </div>

          <div className="cp-form-grid">
            <div className="cp-field cp-field-full">
              <label htmlFor="cp-location" className="cp-label">
                Address or landmark note{' '}
                <span className="cp-optional">(auto-filled from pin, editable)</span>
              </label>
              <div className="cp-input-icon-wrap">
                <MapPin size={15} strokeWidth={1.9} />
                <input
                  id="cp-location"
                  type="text"
                  className="cp-input cp-input-has-icon"
                  placeholder="e.g. 4th Ave & Pine St, outside north entrance"
                  value={details.location}
                  onChange={(e) => handleFieldChange('location', e.target.value)}
                />
              </div>
            </div>

            <div className="cp-field">
              <label htmlFor="cp-city" className="cp-label">
                City / Municipality <span className="cp-optional">(optional)</span>
              </label>
              <input
                id="cp-city"
                type="text"
                className="cp-input"
                placeholder="e.g. Seattle, WA"
                value={details.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
              />
            </div>

            <div className="cp-field">
              <span className="cp-label">Urgency level</span>
              <div className="cp-segmented" role="group" aria-label="Urgency level">
                {URGENCY_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={details.urgencyHint === opt}
                    className={`cp-seg-btn ${
                      details.urgencyHint === opt ? 'is-active' : ''
                    }`}
                    onClick={() => handleFieldChange('urgencyHint', opt)}
                    title={opt}
                  >
                    {opt === 'High / Safety Hazard' ? 'Safety' : opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="cp-field cp-field-full">
              <label htmlFor="cp-description" className="cp-label">
                What should the authority know?{' '}
                <span className="cp-optional">(optional)</span>
              </label>
              <textarea
                id="cp-description"
                rows={3}
                className="cp-textarea"
                placeholder="e.g. Deep pothole collecting rainwater right at the bike lane and pedestrian crossing..."
                value={details.description}
                onChange={(e) => handleFieldChange('description', e.target.value)}
              />
            </div>

            <div className="cp-field">
              <label htmlFor="cp-reporter-name" className="cp-label">
                Your name <span className="cp-optional">(optional)</span>
              </label>
              <input
                id="cp-reporter-name"
                type="text"
                className="cp-input"
                placeholder="Concerned Resident"
                value={details.reporterName}
                onChange={(e) => handleFieldChange('reporterName', e.target.value)}
              />
            </div>

            <div className="cp-field">
              <label htmlFor="cp-reporter-email" className="cp-label">
                Your email for sign-off <span className="cp-optional">(optional)</span>
              </label>
              <input
                id="cp-reporter-email"
                type="email"
                className="cp-input"
                placeholder="you@example.com"
                value={details.reporterEmail}
                onChange={(e) => handleFieldChange('reporterEmail', e.target.value)}
              />
            </div>
          </div>

          <div className="cp-form-footer">
            <span className="cp-form-note">
              You will review and approve the draft before anything is queued.
            </span>
            <button type="submit" className="cp-btn cp-btn-primary cp-btn-lg">
              <span>Prepare Complaint Draft</span>
              <ArrowRight size={15} strokeWidth={2} />
            </button>
          </div>
        </form>
      </div>

      <ImagePreviewModal
        open={lightboxOpen}
        src={previewUrl}
        title={fileName}
        onClose={() => setLightboxOpen(false)}
      />

      <LocationPickerModal
        open={mapModalOpen}
        initialGeo={details.geo}
        onSave={(nextGeo) => {
          handleGeoChange(nextGeo);
          setMapModalOpen(false);
        }}
        onClose={() => setMapModalOpen(false)}
      />
    </>
  );
}
