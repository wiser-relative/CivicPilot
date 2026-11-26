import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  FileText,
  Layers,
  MapPin,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { analyzeCivicIssue } from '../services/geminiService';
import { obfuscatePublicCoords } from '../services/mapConfig';
import ReportDetailsForm from './ReportDetailsForm';
import ReportReviewCard from './ReportReviewCard';
import AnalyzingView from './ui/AnalyzingView';
import LocationPreviewMap from './map/LocationPreviewMap';

const INITIAL_DETAILS = {
  location: '',
  city: '',
  description: '',
  urgencyHint: 'Auto',
  reporterName: '',
  reporterEmail: '',
  geo: null,
};

const WORKFLOW_STEPS = [
  { id: 'upload', num: '01', label: 'Photo' },
  { id: 'details', num: '02', label: 'Location & Context' },
  { id: 'review', num: '03', label: 'Review & Draft' },
  { id: 'started', num: '04', label: 'Queued' },
];

function formatFileSize(bytes) {
  if (!bytes || typeof bytes !== 'number') return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function HeroSection({ uploadInputRef, onJobStarted }) {
  const internalInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const inputRef = uploadInputRef || internalInputRef;

  const [stage, setStage] = useState('upload'); // 'upload' | 'details' | 'analyzing' | 'review' | 'started'
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [details, setDetails] = useState(INITIAL_DETAILS);
  const [analysis, setAnalysis] = useState(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [jobRecord, setJobRecord] = useState(null);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });
  }, [stage]);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please upload an image file (JPG, PNG, or WebP).');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setUploadError('');
    setErrorMessage('');
    setAnalysis(null);
    setStage('details');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setDetails(INITIAL_DETAILS);
    setAnalysis(null);
    setEmailSubject('');
    setEmailBody('');
    setErrorMessage('');
    setUploadError('');
    setJobRecord(null);
    setStage('upload');
    if (inputRef.current) inputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    setErrorMessage('');
    setStage('analyzing');

    try {
      const result = await analyzeCivicIssue({
        file: selectedFile,
        details,
      });
      setAnalysis(result);
      setEmailSubject(result.email.subject);
      setEmailBody(result.email.body);
      setStage('review');
    } catch (err) {
      setErrorMessage(
        err?.message || 'Unable to analyze the image right now. Please try again.'
      );
      setStage('details');
    }
  };

  const handleUpdateLocationFromReview = (nextGeo) => {
    const prevAddr = details.geo?.formattedAddress || details.location;
    const nextAddr = nextGeo?.formattedAddress || prevAddr;

    setDetails((prev) => ({
      ...prev,
      geo: nextGeo,
      location: nextAddr,
      city: nextGeo?.city || prev.city,
    }));

    // Keep complaint subject & body in sync if the previous address was referenced
    if (prevAddr && nextAddr && prevAddr !== nextAddr) {
      setEmailSubject((prevSubj) =>
        prevSubj.includes(prevAddr) ? prevSubj.replaceAll(prevAddr, nextAddr) : prevSubj
      );
      setEmailBody((prevBody) =>
        prevBody.includes(prevAddr)
          ? prevBody.replaceAll(prevAddr, nextAddr)
          : `${prevBody}\n\nUpdated incident location: ${nextAddr}`
      );
    } else if (nextAddr && !emailBody.includes(nextAddr)) {
      setEmailBody((prevBody) => `${prevBody}\n\nIncident location: ${nextAddr}`);
    }
  };

  const handleConfirmJob = () => {
    const jobId = `CP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const publicCoords = details.geo
      ? obfuscatePublicCoords(details.geo.lat, details.geo.lng)
      : null;

    const createdJob = {
      id: jobId,
      title: analysis.issueTitle,
      category: analysis.category === 'other' ? 'roads' : analysis.category,
      categoryLabel: analysis.categoryLabel,
      location:
        details.geo?.shortAddress ||
        details.location.trim() ||
        'Community-submitted location',
      locality: details.city?.trim() || details.geo?.city || '',
      lat: publicCoords?.lat ?? null,
      lng: publicCoords?.lng ?? null,
      departmentName: analysis.department.name,
      departmentEmail: analysis.department.suggestedEmail,
      severity: analysis.severity,
      emailSubject,
    };
    setJobRecord(createdJob);
    setStage('started');

    if (onJobStarted) {
      onJobStarted(createdJob);
    }
  };

  const activeStepIndex =
    stage === 'upload'
      ? 0
      : stage === 'details' || stage === 'analyzing'
        ? 1
        : stage === 'review'
          ? 2
          : 3;

  return (
    <section id="home" className="cp-hero">
      <div className="cp-container">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="cp-sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="cp-sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        {stage === 'upload' ? (
          <div className="cp-hero-entry">
            {/* Left: Crisp Entry Question & Primary Action */}
            <div className="cp-hero-copy cp-stagger-1">
              <div className="cp-eyebrow">
                <span className="cp-eyebrow-dot" aria-hidden="true" />
                <span>Municipal issue reporting</span>
              </div>

              <h1 className="cp-hero-headline">
                Something wrong in your neighbourhood?
              </h1>

              <p className="cp-hero-lead">
                Show us the problem. We&apos;ll help get it to the right people.
              </p>

              <div className="cp-hero-cta-row">
                <button
                  type="button"
                  className="cp-btn cp-btn-primary cp-btn-lg"
                  onClick={() => inputRef.current?.click()}
                >
                  <Upload size={16} strokeWidth={2} />
                  <span>Upload a Photo</span>
                </button>

                <Link to="/map" className="cp-btn cp-btn-secondary cp-btn-lg">
                  <MapPin size={15} strokeWidth={2} />
                  <span>Community Map</span>
                </Link>
              </div>
            </div>

            <div className="cp-hero-trust cp-stagger-3">
              <div className="cp-trust-item">
                <span className="cp-trust-label">
                  <Building2 size={14} strokeWidth={2} />
                  <span>Right division</span>
                </span>
                <span className="cp-trust-desc">
                  Matches the responsible municipal department.
                </span>
              </div>

              <div className="cp-trust-item">
                <span className="cp-trust-label">
                  <FileText size={14} strokeWidth={2} />
                  <span>Clear complaint</span>
                </span>
                <span className="cp-trust-desc">
                  Drafts a readable letter you can edit freely.
                </span>
              </div>

              <div className="cp-trust-item">
                <span className="cp-trust-label">
                  <Layers size={14} strokeWidth={2} />
                  <span>Less noise</span>
                </span>
                <span className="cp-trust-desc">
                  Clusters duplicate reports on the local map.
                </span>
              </div>
            </div>

            {/* Right: Tactile Photo Upload Surface */}
            <div
              className={`cp-upload-panel cp-stagger-2 ${isDragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <div className="cp-upload-header">
                <span className="cp-upload-title">Start a report</span>
                <span className="cp-upload-badge">JPG, PNG, WebP</span>
              </div>

              {uploadError && (
                <div className="cp-alert cp-alert-error" role="alert">
                  <AlertCircle size={15} strokeWidth={2} />
                  <span>{uploadError}</span>
                </div>
              )}

              <div
                className="cp-dropzone"
                role="button"
                tabIndex={0}
                aria-label="Upload or drop a photo of a neighbourhood issue"
                onClick={() => inputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    inputRef.current?.click();
                  }
                }}
              >
                <div className="cp-dropzone-icon">
                  <Camera size={22} strokeWidth={1.75} />
                </div>

                <p className="cp-dropzone-heading">
                  Drop a street photo here, or <span>browse</span>
                </p>
                <p className="cp-dropzone-sub">
                  Broken roads, streetlight outages, overflowing bins, water leaks, or park hazards.
                </p>

                <div
                  className="cp-dropzone-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="cp-dropzone-chip"
                    onClick={() => inputRef.current?.click()}
                  >
                    <Upload size={12} strokeWidth={2} />
                    <span>Choose file</span>
                  </button>
                  <button
                    type="button"
                    className="cp-dropzone-chip"
                    onClick={() => cameraInputRef.current?.click()}
                  >
                    <Camera size={12} strokeWidth={2} />
                    <span>Use camera</span>
                  </button>
                </div>
              </div>

              <div className="cp-upload-footer">
                <div className="cp-upload-step-hint">
                  <span className="cp-upload-step-num">01</span>
                  <span className="cp-upload-step-text">Inspect photo</span>
                </div>
                <div className="cp-upload-step-hint">
                  <span className="cp-upload-step-num">02</span>
                  <span className="cp-upload-step-text">Pin location</span>
                </div>
                <div className="cp-upload-step-hint">
                  <span className="cp-upload-step-num">03</span>
                  <span className="cp-upload-step-text">Review &amp; approve</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Guided Multi-Step Reporting Workspace */
          <div className="cp-workspace">
            <nav className="cp-stepper" aria-label="Report progress">
              {WORKFLOW_STEPS.map((step, idx) => (
                <div
                  key={step.id}
                  aria-current={idx === activeStepIndex ? 'step' : undefined}
                  className={`cp-stepper-step ${
                    idx === activeStepIndex
                      ? 'is-current'
                      : idx < activeStepIndex
                        ? 'is-done'
                        : ''
                  }`}
                >
                  <span className="cp-stepper-num">{step.num}</span>
                  <span>{step.label}</span>
                </div>
              ))}
            </nav>

            {stage === 'details' && (
              <ReportDetailsForm
                previewUrl={previewUrl}
                fileName={selectedFile?.name || 'Uploaded image'}
                fileSizeLabel={formatFileSize(selectedFile?.size)}
                details={details}
                onChangeDetails={setDetails}
                onChangePhoto={() => inputRef.current?.click()}
                onRemovePhoto={handleReset}
                onSubmit={handleAnalyze}
                errorMessage={errorMessage}
              />
            )}

            {stage === 'analyzing' && (
              <AnalyzingView
                previewUrl={previewUrl}
                fileName={selectedFile?.name}
              />
            )}

            {stage === 'review' && analysis && (
              <ReportReviewCard
                previewUrl={previewUrl}
                analysis={analysis}
                details={details}
                emailSubject={emailSubject}
                emailBody={emailBody}
                onChangeSubject={setEmailSubject}
                onChangeBody={setEmailBody}
                onUpdateLocation={handleUpdateLocationFromReview}
                onEditDetails={() => setStage('details')}
                onConfirmJob={handleConfirmJob}
              />
            )}

            {stage === 'started' && jobRecord && (
              <div className="cp-surface cp-success-card cp-anim-stage" role="status">
                <div className="cp-success-icon">
                  <CheckCircle2 size={22} strokeWidth={2} />
                </div>
                <span className="cp-job-id cp-tabular">{jobRecord.id}</span>
                <h2 className="cp-success-title">Report queued for dispatch</h2>
                <p className="cp-success-desc">
                  <strong>{jobRecord.title}</strong> is prepared for{' '}
                  <strong>{jobRecord.departmentName}</strong> ({jobRecord.departmentEmail}).
                  No external email was sent.
                </p>

                {details.geo && (
                  <div style={{ width: '100%', marginBottom: 16, textAlign: 'left' }}>
                    <LocationPreviewMap
                      geo={details.geo}
                      locationText={details.location}
                      compact
                    />
                  </div>
                )}

                <div className="cp-success-checklist">
                  <div className="cp-success-check-row">
                    <CheckCircle2 size={15} strokeWidth={2} />
                    <span>
                      Photo inspection &amp; issue summary complete
                    </span>
                  </div>
                  <div className="cp-success-check-row">
                    <CheckCircle2 size={15} strokeWidth={2} />
                    <span>Department routing &amp; complaint draft confirmed</span>
                  </div>
                  <div className="cp-success-check-row">
                    <CheckCircle2 size={15} strokeWidth={2} />
                    <span>
                      Added to your live Community Map session (generalized block coordinates)
                    </span>
                  </div>
                </div>

                <div className="cp-success-actions">
                  <Link to="/map" className="cp-btn cp-btn-primary">
                    <span>View on Community Map</span>
                    <ArrowRight size={15} strokeWidth={2} />
                  </Link>
                  <button
                    type="button"
                    className="cp-btn cp-btn-secondary"
                    onClick={handleReset}
                  >
                    <RotateCcw size={14} strokeWidth={2} />
                    <span>Report Another Issue</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
