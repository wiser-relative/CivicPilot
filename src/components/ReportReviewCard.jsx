import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileCheck2,
  Mail,
  Maximize2,
  Pencil,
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

/**
 * Splits a plain-text letter into structured blocks (paragraphs & bullet lists)
 * so the review screen reads like a clean, typeset document instead of a wall of text.
 */
function parseLetterBlocks(text) {
  const normalized = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const rawBlocks = normalized.split(/\n\s*\n/);
  return rawBlocks.map((block, index) => {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0);

    const isList =
      lines.length > 0 && lines.every((l) => /^([-*•]|\d+\.)\s+/.test(l.trim()));

    if (isList) {
      return {
        id: `list-${index}`,
        type: 'list',
        items: lines.map((l) => l.trim().replace(/^([-*•]|\d+\.)\s+/, '')),
      };
    }

    return {
      id: `para-${index}`,
      type: 'paragraph',
      lines,
    };
  });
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
  const [isEditingBody, setIsEditingBody] = useState(false);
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
  const letterBlocks = useMemo(() => parseLetterBlocks(emailBody), [emailBody]);

  return (
    <>
      <div className="cp-review-shell">
        {!analysis.isCivicIssue && (
          <div className="cp-alert cp-alert-warning cp-stagger-1" role="status">
            <AlertTriangle size={17} strokeWidth={2} />
            <span>
              Photo review noted this image may not depict a standard street or public
              infrastructure issue. Review the details below or update your photo before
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
              {previewUrl && <img src={previewUrl} alt={analysis.issueTitle} />}
              <span className="cp-review-thumb-zoom" aria-hidden="true">
                <Maximize2 size={11} strokeWidth={2.2} />
              </span>
            </button>

            <div className="cp-review-issue-meta">
              <h2 className="cp-review-issue-title">{analysis.issueTitle}</h2>
              <div className="cp-review-badges">
                <span className="cp-pill cp-pill-accent">{analysis.categoryLabel}</span>
                <span className={`cp-pill ${getSeverityBadgeClass(analysis.severity)}`}>
                  {analysis.severity} Priority
                </span>
              </div>
            </div>
          </div>

          <div className="cp-review-status-chip">
            <FileCheck2 size={14} strokeWidth={2} />
            <span>Draft Ready for Review</span>
          </div>
        </div>

        {/* Two-Column Triage Summary + Readable Document Workspace */}
        <div className="cp-review-grid">
          {/* Left: Structured Authority Card, Location Preview & Scannable Observations */}
          <aside className="cp-triage-column cp-stagger-2">
            <section className="cp-surface cp-triage-card">
              <div className="cp-panel-section-label">
                <Building2 size={14} strokeWidth={2} />
                <span>Recommended Authority</span>
              </div>

              <h3 className="cp-authority-name">{analysis.department.name}</h3>
              <p className="cp-authority-division">{analysis.department.division}</p>

              <div className="cp-kv-list">
                <div className="cp-kv-row">
                  <span className="cp-kv-key">Recipient Email</span>
                  <span className="cp-kv-val cp-mono" style={{ fontSize: '0.78rem' }}>
                    {analysis.department.suggestedEmail}
                  </span>
                </div>
                <div className="cp-kv-row">
                  <span className="cp-kv-key">Dispatch Channel</span>
                  <span className="cp-kv-val">{analysis.department.escalationChannel}</span>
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

              {analysis.department.routingReason && (
                <div className="cp-routing-callout">
                  <span className="cp-routing-callout-label">Why this desk</span>
                  <p className="cp-routing-reason">{analysis.department.routingReason}</p>
                </div>
              )}
            </section>

            <section className="cp-surface cp-triage-card cp-triage-card-flush">
              <LocationPreviewMap
                geo={details?.geo}
                locationText={details?.location}
                onEditLocation={() => setLocationModalOpen(true)}
                compact
              />
            </section>

            {analysis.visualFindings?.length > 0 && (
              <section className="cp-surface cp-triage-card">
                <div className="cp-panel-section-label">
                  <Eye size={14} strokeWidth={2} />
                  <span>Key Visual Observations</span>
                </div>
                <ul className="cp-findings-list">
                  {analysis.visualFindings.map((finding, idx) => (
                    <li key={idx} className="cp-findings-item">
                      <span className="cp-finding-index cp-tabular">
                        0{idx + 1}
                      </span>
                      <span>{finding}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>

          {/* Right: Clean Typeset Complaint Letter with Preview / Edit Toggle */}
          <div className="cp-surface cp-doc-panel cp-stagger-2">
            <div className="cp-doc-toolbar">
              <div className="cp-doc-toolbar-title">
                <Mail size={15} strokeWidth={2} />
                <span>Complaint Letter</span>
              </div>

              <div className="cp-doc-toolbar-right">
                <span className="cp-doc-wordcount cp-tabular">{wordCount} words</span>

                <button
                  type="button"
                  className={`cp-btn cp-btn-sm ${
                    isEditingBody ? 'cp-btn-ink' : 'cp-btn-secondary'
                  }`}
                  onClick={() => setIsEditingBody((prev) => !prev)}
                >
                  {isEditingBody ? (
                    <>
                      <Eye size={13} strokeWidth={2} />
                      <span>Preview Letter</span>
                    </>
                  ) : (
                    <>
                      <Pencil size={13} strokeWidth={2} />
                      <span>Edit Letter</span>
                    </>
                  )}
                </button>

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
                  <span>{copied ? 'Copied' : 'Copy'}</span>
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
              {isEditingBody ? (
                <>
                  <label htmlFor="cp-email-body" className="cp-sr-only">
                    Complaint email body
                  </label>
                  <textarea
                    id="cp-email-body"
                    rows={13}
                    className="cp-doc-textarea"
                    value={emailBody}
                    onChange={(e) => onChangeBody(e.target.value)}
                  />
                </>
              ) : (
                <article
                  className="cp-letter-sheet"
                  aria-label="Formatted complaint letter preview"
                >
                  {letterBlocks.length === 0 ? (
                    <p className="cp-letter-empty">
                      No letter text yet. Click Edit Letter to write your complaint.
                    </p>
                  ) : (
                    letterBlocks.map((block, idx) => {
                      if (block.type === 'list') {
                        return (
                          <ul key={block.id} className="cp-letter-list">
                            {block.items.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        );
                      }

                      const isClosing =
                        idx === letterBlocks.length - 1 && block.lines.length >= 2;

                      return (
                        <p
                          key={block.id}
                          className={`cp-letter-para ${isClosing ? 'is-signoff' : ''}`}
                        >
                          {block.lines.map((line, lineIdx) => (
                            <span key={lineIdx}>
                              {line}
                              {lineIdx < block.lines.length - 1 && <br />}
                            </span>
                          ))}
                        </p>
                      );
                    })
                  )}
                </article>
              )}
            </div>

            <div className="cp-doc-footer">
              <span>
                {isEditingBody
                  ? 'Editing draft directly — click Preview Letter to view formatted layout.'
                  : 'Click the subject line or Edit Letter anytime to customize before confirming.'}
              </span>
            </div>
          </div>
        </div>

        {/* Final Review & Approval Handoff Bar */}
        <div className="cp-surface cp-handoff-bar cp-stagger-3">
          <div className="cp-handoff-note">
            <strong>Final review required</strong>
            <span>Nothing is sent externally until you confirm and start the job.</span>
          </div>

          <div className="cp-handoff-actions">
            <button
              type="button"
              className="cp-btn cp-btn-secondary"
              onClick={onEditDetails}
            >
              <ArrowLeft size={15} strokeWidth={2} />
              <span>Edit Details</span>
            </button>

            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-lg"
              onClick={onConfirmJob}
            >
              <CheckCircle2 size={16} strokeWidth={2} />
              <span>Confirm &amp; Start Job</span>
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
