import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Mail,
  Sparkles,
} from 'lucide-react';
import ImagePreviewModal from './ui/ImagePreviewModal';
import LocationPreviewMap from './map/LocationPreviewMap';
import LocationPickerModal from './map/LocationPickerModal';

function getSeverityBadgeClass(severity) {
  const key = String(severity || '').toLowerCase();
  if (key === 'critical' || key === 'high') return 'cp-pill-danger';
  if (key === 'medium') return 'cp-pill-warning';
  return 'cp-pill-success';
}

export default function ReportReviewCard({
  previewUrl,
  analysis,
  details,
  emailSubject,
  emailBody,
  onChangeSubject,
  onChangeBody,
  onUpdateLocation,
  onEditDetails,
  onConfirmJob,
}) {
  const [copied, setCopied] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const handleCopyEmail = async () => {
    const fullEmail = `To: ${analysis.department.name} <${analysis.department.suggestedEmail}>\nSubject: ${emailSubject}\n\n${emailBody}`;
    try {
      await navigator.clipboard.writeText(fullEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const wordCount = emailBody.trim() ? emailBody.trim().split(/\s+/).length : 0;

  return (
    <>
      <div className="cp-review-shell">
        {!analysis.isCivicIssue && (
          <div className="cp-alert cp-alert-warning cp-stagger-1" role="status">
            <AlertTriangle size={17} strokeWidth={2} />
            <span>
              AI analysis noted this photo may not depict a standard street or public
              infrastructure issue. Review the details below or edit your photo before
              proceeding.
            </span>
          </div>
        )}

        {/* Top Summary Strip */}
        <div className="cp-surface cp-review-summary-bar cp-stagger-1">
          <div className="cp-review-summary-left">
            <button
              type="button"
              className="cp-review-thumb-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label="Inspect uploaded issue photo"
            >
              {previewUrl && (
                <img src={previewUrl} alt={analysis.issueTitle} />
              )}
            </button>

            <div className="cp-review-issue-meta">
              <h2 className="cp-review-issue-title">{analysis.issueTitle}</h2>
              <div className="cp-review-badges">
                <span className="cp-pill cp-pill-accent">
                  {analysis.categoryLabel}
                </span>
                <span
                  className={`cp-pill ${getSeverityBadgeClass(analysis.severity)}`}
                >
                  {analysis.severity} Priority
                </span>
              </div>
            </div>
          </div>

          <div className="cp-review-model-meta cp-tabular">
            <Sparkles size={13} strokeWidth={2} style={{ color: 'var(--cp-accent)' }} />
            <span>{analysis.modelUsed}</span>
            <span>·</span>
            <strong>{analysis.confidencePercent}% match</strong>
          </div>
        </div>

        {/* Two-Column Triage + Document Workspace */}
        <div className="cp-review-grid">
          {/* Left: Authority Routing, Location Preview & Visual Findings */}
          <aside className="cp-surface cp-triage-panel cp-stagger-2">
            <div className="cp-authority-block">
              <div className="cp-panel-section-label">
                <Building2 size={14} strokeWidth={2} />
                <span>Recommended Authority</span>
              </div>

              <h3 className="cp-authority-name">{analysis.department.name}</h3>
              <p className="cp-authority-division">{analysis.department.division}</p>

              <div className="cp-kv-list">
                <div className="cp-kv-row">
                  <span className="cp-kv-key">Suggested Email</span>
                  <span className="cp-kv-val cp-mono" style={{ fontSize: '0.78rem' }}>
                    {analysis.department.suggestedEmail}
                  </span>
                </div>
                <div className="cp-kv-row">
                  <span className="cp-kv-key">Dispatch Channel</span>
                  <span className="cp-kv-val">
                    {analysis.department.escalationChannel}
                  </span>
                </div>
                {analysis.department.secondaryDepartment &&
                  analysis.department.secondaryDepartment !== 'None' && (
                    <div className="cp-kv-row">
                      <span className="cp-kv-key">Coordinating Unit</span>
                      <span className="cp-kv-val">
                        {analysis.department.secondaryDepartment}
                      </span>
                    </div>
                  )}
              </div>

              <p className="cp-routing-reason">{analysis.department.routingReason}</p>
            </div>

            {/* Compact Incident Location Preview */}
            <LocationPreviewMap
              geo={details?.geo}
              locationText={details?.location}
              onEditLocation={() => setLocationModalOpen(true)}
              compact
            />

            {analysis.visualFindings?.length > 0 && (
              <div>
                <div className="cp-panel-section-label">
                  <Eye size={14} strokeWidth={2} />
                  <span>Visual Observations</span>
                </div>
                <ul className="cp-findings-list">
                  {analysis.visualFindings.map((finding, idx) => (
                    <li key={idx} className="cp-findings-item">
                      {finding}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          {/* Right: Document-Like Complaint Editor */}
          <div className="cp-surface cp-doc-panel cp-stagger-2">
            <div className="cp-doc-toolbar">
              <div className="cp-doc-toolbar-title">
                <Mail size={15} strokeWidth={2} />
                <span>Complaint Draft</span>
              </div>

              <div className="cp-doc-toolbar-right">
                <span className="cp-doc-wordcount cp-tabular">
                  {wordCount} words
                </span>
                <button
                  type="button"
                  className="cp-btn cp-btn-secondary cp-btn-sm"
                  onClick={handleCopyEmail}
                >
                  {copied ? (
                    <Check size={13} strokeWidth={2.2} />
                  ) : (
                    <Copy size={13} strokeWidth={2} />
                  )}
                  <span>{copied ? 'Copied' : 'Copy Email'}</span>
                </button>
              </div>
            </div>

            <div className="cp-doc-envelope">
              <div className="cp-doc-meta-row">
                <span className="cp-doc-field-label">To</span>
                <span className="cp-doc-recipient">
                  {analysis.department.name} &lt;{analysis.department.suggestedEmail}&gt;
                </span>
              </div>

              <div className="cp-doc-meta-row">
                <label htmlFor="cp-email-subject" className="cp-doc-field-label">
                  Subject
                </label>
                <input
                  id="cp-email-subject"
                  type="text"
                  className="cp-doc-subject-input"
                  value={emailSubject}
                  onChange={(e) => onChangeSubject(e.target.value)}
                />
              </div>
            </div>

            <div className="cp-doc-body-wrap">
              <label htmlFor="cp-email-body" className="cp-sr-only">
                Complaint email body
              </label>
              <textarea
                id="cp-email-body"
                rows={11}
                className="cp-doc-textarea"
                value={emailBody}
                onChange={(e) => onChangeBody(e.target.value)}
              />
            </div>

            <div className="cp-doc-footer">
              Edit the subject or letter text above before approving.
            </div>
          </div>
        </div>

        {/* Final Review & Approval Handoff Bar */}
        <div className="cp-surface cp-handoff-bar cp-stagger-3">
          <div className="cp-handoff-note">
            <strong>Final review required</strong>
            <span>
              Nothing is sent externally until you confirm and start the job.
            </span>
          </div>

          <div className="cp-handoff-actions">
            <button
              type="button"
              className="cp-btn cp-btn-secondary"
              onClick={onEditDetails}
            >
              <ArrowLeft size={15} strokeWidth={2} />
              <span>Edit Info &amp; Re-analyze</span>
            </button>

            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-lg"
              onClick={onConfirmJob}
            >
              <CheckCircle2 size={16} strokeWidth={2} />
              <span>OK, Start Job</span>
            </button>
          </div>
        </div>
      </div>

      <ImagePreviewModal
        open={lightboxOpen}
        src={previewUrl}
        title={analysis.issueTitle}
        onClose={() => setLightboxOpen(false)}
      />

      <LocationPickerModal
        open={locationModalOpen}
        initialGeo={details?.geo}
        onSave={(nextGeo) => {
          onUpdateLocation?.(nextGeo);
          setLocationModalOpen(false);
        }}
        onClose={() => setLocationModalOpen(false)}
      />
    </>
  );
}
