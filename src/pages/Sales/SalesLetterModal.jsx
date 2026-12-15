import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import PropTypes from "prop-types";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import salesService from "../../services/sales.service";
import SalesLetterPreview from "./SalesLetterPreview";
import SalesLetterEditor from "./SalesLetterEditor";
import "./SalesLetterModal.css";

const LETTER_TYPE_LABELS = {
  eoi: "Expression of Interest",
  regret_expertise: "Regret - Area of Expertise",
  regret_manpower: "Regret - Manpower Availability",
};

const LETTER_TYPE_ICONS = {
  eoi: FileText,
  regret_expertise: XCircle,
  regret_manpower: AlertCircle,
};

const LETTER_TYPE_DESCRIPTIONS = {
  eoi: "Confirm interest in participating. Use after a Go or Conditional Go decision.",
  regret_expertise:
    "Decline due to opportunity falling outside core expertise/specialization.",
  regret_manpower:
    "Decline due to resource constraints despite alignment with expertise.",
};

const LETTER_TYPE_BADGE_CLASSES = {
  eoi: "sl-letter-badge--eoi",
  regret_expertise: "sl-letter-badge--regret",
  regret_manpower: "sl-letter-badge--regret",
};

function extractApiError(err, fallback) {
  const data = err?.response?.data;
  if (!data) return fallback;
  if (typeof data?.detail === "string") return data.detail;
  if (Array.isArray(data?.non_field_errors) && data.non_field_errors[0]) {
    return data.non_field_errors[0];
  }
  if (typeof data === "object") {
    const [firstKey] = Object.keys(data);
    const firstValue = firstKey ? data[firstKey] : null;
    if (Array.isArray(firstValue) && firstValue[0]) return `${firstKey}: ${firstValue[0]}`;
    if (typeof firstValue === "string") return `${firstKey}: ${firstValue}`;
  }
  return fallback;
}

function formatDate(dateString) {
  if (!dateString) return "Not provided";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function bidLabel(value) {
  const labels = {
    pending: "Pending",
    bid: "Go",
    conditional_bid: "Conditional Go",
    no_bid: "No-Go",
  };
  return labels[value] || "No decision";
}

export default function SalesLetterModal({
  deal,
  onClose,
  onLetterGenerated,
  onError,
  initialLetterType = null,
  open = false,
}) {
  const [step, setStep] = useState("select"); // select, preview, edit, sent
  const [selectedType, setSelectedType] = useState(initialLetterType);
  const [generatedLetter, setGeneratedLetter] = useState(null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [pdfError, setPdfError] = useState(null);
  // Bumped after every regenerate so the preview iframe reloads the PDF.
  const [previewEpoch, setPreviewEpoch] = useState(0);
  const [letterContext, setLetterContext] = useState(null);
  const [letterDetails, setLetterDetails] = useState({});
  const [contextLoading, setContextLoading] = useState(false);
  const preparing = useRef(false);

  useEffect(() => {
    if (initialLetterType && step === "select") {
      setSelectedType(initialLetterType);
    }
  }, [initialLetterType, step]);

  // The modal stays mounted while closed, so reset the wizard each time it
  // opens — otherwise reopening shows a stale preview step (or an invisible
  // error state) instead of the letter-type select step.
  useEffect(() => {
    if (!open) return;
    setStep("select");
    setSelectedType(initialLetterType);
    setGeneratedLetter(null);
    setLoading(false);
    setRegenerating(false);
    setError("");
    setPdfError(null);
    setPreviewFullscreen(false);
    setPreviewEpoch(0);
    setLetterContext(null);
    setLetterDetails({});
    setContextLoading(false);
    // Only the open transition matters; state setters are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !deal || !selectedType) return;
    let cancelled = false;
    setContextLoading(true);
    const checkExisting = async () => {
      try {
        let letters = [];
        try {
          const response = await salesService.getLetters(deal.id);
          letters = Array.isArray(response) ? response : Array.isArray(response?.results) ? response.results : [];
        } catch {
          // Letter context can still be prepared if the optional draft list is unavailable.
        }
        const existing = letters.find((letter) => letter.letter_type === selectedType && letter.status !== "archived");
        if (existing && !cancelled) {
          setGeneratedLetter(existing);
          setStep("preview");
          return;
        }
        const context = await salesService.getLetterPreparationContext(deal.id);
        if (!cancelled) {
          setLetterContext(context);
          setLetterDetails(context.letterhead || {});
        }
      } catch (err) {
        if (!cancelled) setError(extractApiError(err, "Could not check the saved letter fields. Retry or close and reopen the letter."));
      } finally {
        if (!cancelled) setContextLoading(false);
      }
    };
    checkExisting();
    return () => {
      cancelled = true;
    };
  }, [open, deal, selectedType]);

  // The preview PDF is fetched with the Authorization header and shown from a
  // local object URL, so no access token is ever placed in a URL.
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pdfUrlLoading, setPdfUrlLoading] = useState(false);
  useEffect(() => {
    setPdfUrl(null);
    if (!open || !deal || !generatedLetter?.pdf_preview_url) return undefined;
    const controller = new AbortController();
    let objectUrl = "";
    setPdfUrlLoading(true);
    salesService
      .fetchLetterPreviewObjectUrl(generatedLetter, previewEpoch, controller.signal)
      .then((url) => {
        objectUrl = url;
        if (controller.signal.aborted) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        setPdfUrl(url || null);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setPdfError(extractApiError(err, "Unable to load PDF preview. You can still download the document."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPdfUrlLoading(false);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, deal, generatedLetter, previewEpoch]);
  const previewError = pdfError || (generatedLetter && !pdfUrlLoading && !pdfUrl && !generatedLetter.pdf_preview_url
    ? "PDF preview URL is missing. Please regenerate the letter."
    : null);

  const availableTypes = useMemo(() => {
    if (!deal) return [];
    const bidDecision = deal.bid_decision;
    if (bidDecision === "bid" || bidDecision === "conditional_bid") {
      return ["eoi"];
    }
    if (bidDecision === "no_bid") {
      return ["regret_expertise", "regret_manpower"];
    }
    return [];
  }, [deal]);

  const handleGenerate = useCallback(async () => {
    if (!selectedType || preparing.current) return;
    preparing.current = true;
    setLoading(true);
    setError("");
    setPdfError(null);
    try {
      const letter = await salesService.prepareLetter(
        deal.id,
        selectedType,
        { letterhead: letterDetails },
      );
      setGeneratedLetter(letter);
      setStep("preview");
      onLetterGenerated?.(letter);
    } catch (err) {
      setGeneratedLetter(null);
      setStep("select");
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.letter_type?.[0] ||
        "Failed to generate letter";
      setError(msg);
      onError?.(msg);
    } finally {
      preparing.current = false;
      setLoading(false);
    }
  }, [deal, selectedType, letterDetails, onLetterGenerated, onError]);

  // The drawer action the user clicked already determines the letter type
  // (e.g. "Prepare Regret Letter (Expertise)"), so skip the select step and
  // generate that letter directly instead of offering both regret variants.
  useEffect(() => {
    if (!open || step !== "select") return;
    if (!selectedType || generatedLetter || loading || error || !letterContext || letterContext.missing_fields?.length) return;
    if (!availableTypes.includes(selectedType)) return;
    handleGenerate();
  }, [
    open,
    step,
    selectedType,
    generatedLetter,
    loading,
    error,
    availableTypes,
    letterContext,
    handleGenerate,
  ]);

  const handleDownloadPdf = useCallback(async () => {
    if (!generatedLetter) return;
    try {
      const { blob, filename } = await salesService.downloadLetterPdf(
        deal.id,
        generatedLetter.id,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        filename ||
        `${deal.deal_code}-${LETTER_TYPE_LABELS[selectedType].toLowerCase().replace(/\s+/g, "-")}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PDF download failed:", err);
      // Fallback to text download
      const content = `${generatedLetter.subject}\n\n${generatedLetter.body}`;
      const blob = new Blob([content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${deal.deal_code}-${LETTER_TYPE_LABELS[selectedType].toLowerCase().replace(/\s+/g, "-")}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }
  }, [deal, generatedLetter, selectedType]);

  const handleDownloadDocx = useCallback(async () => {
    if (!generatedLetter) return;
    try {
      const { blob, filename } = await salesService.downloadLetterDocx(
        deal.id,
        generatedLetter.id,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        filename || `${deal.deal_code}-${generatedLetter.letter_type}.docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("DOCX download failed:", err);
      const msg = err.response?.data?.detail || "Failed to download DOCX";
      setError(msg);
      onError?.(msg);
    }
  }, [deal, generatedLetter, onError]);

  const handleEdit = useCallback(() => {
    setStep("edit");
  }, []);

  const handleCancelEdit = useCallback(() => {
    setStep("preview");
    setError("");
    setPdfError(null);
  }, []);

  const bumpPreview = useCallback(() => {
    setPreviewEpoch((previous) => Math.max(Date.now(), previous + 1));
    setPdfError(null);
  }, []);

  const refreshLetter = useCallback(async (letterId) => {
    const response = await salesService.getLetters(deal.id);
    const letters = Array.isArray(response) ? response : response?.results;
    if (!Array.isArray(letters)) {
      throw new Error("Unable to read the updated letter list.");
    }
    const refreshed = letters.find((letter) => letter.id === letterId);
    if (!refreshed) {
      throw new Error("Updated letter was not found. Please reopen the opportunity.");
    }
    if (!refreshed.pdf_preview_url) {
      throw new Error("The backend did not provide a PDF preview URL.");
    }
    setGeneratedLetter(refreshed);
    bumpPreview();
    return refreshed;
  }, [deal, bumpPreview]);

  const handleRefreshPreview = useCallback(async () => {
    if (!generatedLetter) return;
    try {
      await refreshLetter(generatedLetter.id);
      setError("");
    } catch (err) {
      const msg = extractApiError(err, err.message || "Failed to refresh PDF preview");
      setPdfError(msg);
      onError?.(msg);
    }
  }, [generatedLetter, refreshLetter, onError]);

  const handleSaveEdit = useCallback(async (updatedData) => {
    if (!generatedLetter) return;
    setRegenerating(true);
    setPdfError(null);
    setError("");
    let saved = false;
    try {
      await salesService.regenerateLetterPdf(
        deal.id,
        generatedLetter.id,
        updatedData
      );
      saved = true;
      const refreshed = await refreshLetter(generatedLetter.id);
      onLetterGenerated?.(refreshed);
      return refreshed;
    } catch (err) {
      const msg = extractApiError(
        err,
        err.message && saved
          ? err.message
          : saved
            ? "Changes saved, but the updated letter could not be loaded."
            : "Failed to save changes",
      );
      setError(msg);
      setPdfError(msg);
      onError?.(msg);
      return null;
    } finally {
      setRegenerating(false);
    }
  }, [deal, generatedLetter, onError, onLetterGenerated, refreshLetter]);

  const handleRegeneratePdf = useCallback(async () => {
    if (!generatedLetter) return;
    setRegenerating(true);
    setPdfError(null);
    let regenerated = false;
    try {
      await salesService.regenerateLetterPdf(deal.id, generatedLetter.id, {
        custom_data: generatedLetter.custom_data,
      });
      regenerated = true;
      const refreshed = await refreshLetter(generatedLetter.id);
      onLetterGenerated?.(refreshed);
    } catch (err) {
      const msg = extractApiError(
        err,
        err.message && regenerated
          ? err.message
          : regenerated
            ? "PDF regenerated, but the updated letter could not be loaded."
            : "Failed to regenerate PDF",
      );
      setPdfError(msg);
      onError?.(msg);
    } finally {
      setRegenerating(false);
    }
  }, [deal, generatedLetter, onError, onLetterGenerated, refreshLetter]);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  if (!open) return null;

  const renderSelectStep = () => (
    <div className="sl-modal-step">
      <h3>Select Letter Type</h3>
      <p className="sl-modal-hint">
        Based on the Go/No-Go decision ({bidLabel(deal?.bid_decision)}), the
        following letter types are available:
      </p>
      <div className="sl-letter-options">
        {availableTypes.map((type) => {
          const Icon = LETTER_TYPE_ICONS[type];
          return (
            <button
              key={type}
              type="button"
              className={`sl-letter-option ${LETTER_TYPE_BADGE_CLASSES[type]} ${
                selectedType === type ? "sl-selected" : ""
              }`}
              onClick={() => setSelectedType(type)}
            >
              <div className="sl-letter-option-header">
                <Icon className="sl-letter-icon" size={24} />
                <span className="sl-letter-label">
                  {LETTER_TYPE_LABELS[type]}
                </span>
                <span className="sl-letter-badge">
                  {LETTER_TYPE_LABELS[type]}
                </span>
              </div>
              <p className="sl-letter-desc">{LETTER_TYPE_DESCRIPTIONS[type]}</p>
            </button>
          );
        })}
      </div>
      {contextLoading && <p className="sl-hint" role="status">Checking the tender and saved opportunity for letter details…</p>}
      {letterContext?.missing_fields?.length > 0 && (
        <section className="sl-letter-missing-fields" aria-label="Missing project-specific letter details">
          <h4>Complete missing project details</h4>
          <p>These details were not found in the tender or saved opportunity. Review the response date and enter any missing client details; the company template wording will remain unchanged.</p>
          <p><strong>VF/Q number:</strong> {letterContext.deal_code}</p>
          {letterContext.missing_fields.includes("recipient_name") && <label>
            Client contact name <span aria-hidden="true">*</span>
            <input value={letterDetails.recipient_name || ""} onChange={(event) => setLetterDetails((current) => ({ ...current, recipient_name: event.target.value }))} autoComplete="name" />
          </label>}
          {letterContext.missing_fields.includes("recipient_email") && <label>
            Client contact email
            <input type="email" value={letterDetails.recipient_email || ""} onChange={(event) => setLetterDetails((current) => ({ ...current, recipient_email: event.target.value }))} autoComplete="email" />
          </label>}
          {letterContext.missing_fields.includes("recipient_address") && <>
            {(letterContext.notices || []).map((notice) => <p key={notice} className="sl-letter-notice" role="note">{notice}</p>)}
            <label>
              Client address <span aria-hidden="true">*</span>
              <input value={letterDetails.recipient_address || ""} onChange={(event) => setLetterDetails((current) => ({ ...current, recipient_address: event.target.value }))} autoComplete="street-address" />
            </label>
          </>}
          {letterContext.missing_fields.includes("your_ref") && <label>
            Client reference
            <input value={letterDetails.your_ref || ""} onChange={(event) => setLetterDetails((current) => ({ ...current, your_ref: event.target.value }))} />
          </label>}
          {letterContext.missing_fields.includes("confidential_date") && <label>
            Response date <span aria-hidden="true">*</span>
            <input value={letterDetails.confidential_date || ""} onChange={(event) => setLetterDetails((current) => ({ ...current, confidential_date: event.target.value }))} />
          </label>}
        </section>
      )}
      {availableTypes.length === 0 && (
        <div className="sl-no-options">
          <AlertCircle size={24} />
          <p>No letter types available for the current Go decision.</p>
          <p className="sl-hint">
            Complete the Go/No-Go decision to unlock letter preparation.
          </p>
        </div>
      )}
      <div className="sl-modal-actions">
        <button
          type="button"
          className="sl-btn sl-btn--secondary"
          onClick={handleClose}
        >
          <X size={16} /> Cancel
        </button>
        <button
          type="button"
          className="sl-btn sl-btn--primary"
          onClick={handleGenerate}
          disabled={!selectedType || loading || contextLoading || !letterContext || (letterContext.missing_fields?.includes("recipient_name") && !letterDetails.recipient_name?.trim()) || (letterContext.missing_fields?.includes("recipient_address") && !letterDetails.recipient_address?.trim()) || (letterContext.missing_fields?.includes("confidential_date") && !letterDetails.confidential_date?.trim())}
        >
          {loading ? (
            <>
              <Loader2 className="sl-spin" size={16} /> Generating...
            </>
          ) : (
            <>
              <FileText size={16} /> Generate Letter
            </>
          )}
        </button>
      </div>
    </div>
  );

  const renderPreviewStep = () => {
    if (!generatedLetter) return null;

    return (
      <SalesLetterPreview
        letter={generatedLetter}
        pdfUrl={pdfUrl}
        onDownload={handleDownloadPdf}
        onDownloadDocx={handleDownloadDocx}
        onFullscreenToggle={setPreviewFullscreen}
        onRegenerate={handleRegeneratePdf}
        onEdit={handleEdit}
        fullscreen={previewFullscreen}
        loading={loading || pdfUrlLoading}
        regenerating={regenerating}
        error={previewError}
        previewKey={previewEpoch}
      />
    );
  };

  const renderEditStep = () => (
    <SalesLetterEditor
      key={`${generatedLetter?.id}-${generatedLetter?.custom_data?.letterhead?.rev ?? 0}`}
      letter={generatedLetter}
      pdfUrl={pdfUrl}
      previewLoading={pdfUrlLoading}
      previewError={previewError}
      onRefreshPreview={handleRefreshPreview}
      onPreviewError={setPdfError}
      onSave={handleSaveEdit}
      onCancel={handleCancelEdit}
      saving={regenerating}
      previewKey={previewEpoch}
    />
  );

  const renderSentStep = () => (
    <div className="sl-modal-step sl-sent-step">
      <CheckCircle2 className="sl-success-icon" size={48} />
      <h3>Letter Sent</h3>
      <div className="sl-sent-details">
        <p>
          <strong>Type:</strong> {LETTER_TYPE_LABELS[selectedType]}
        </p>
        <p>
          <strong>Sent to:</strong> {generatedLetter?.sent_to}
        </p>
        <p>
          <strong>Sent at:</strong>{" "}
          {generatedLetter?.sent_at
            ? formatDate(generatedLetter.sent_at)
            : "Just now"}
        </p>
      </div>
      <div className="sl-modal-actions">
        <button
          type="button"
          className="sl-btn sl-btn--secondary"
          onClick={handleClose}
        >
          <CheckCircle2 size={16} /> Done
        </button>
      </div>
    </div>
  );

  if (error && step !== "preview" && step !== "edit") {
    return (
      <div className="sl-modal-overlay" onClick={handleClose}>
        <div className="sl-modal" onClick={(e) => e.stopPropagation()}>
          <header className="sl-modal-header">
            <h2>Prepare Letter</h2>
            <button
              type="button"
              className="sl-modal-close"
              onClick={handleClose}
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </header>
          <main className="sl-modal-body">
            <div className="sl-modal-error">
              <AlertCircle size={32} />
              <p>{error}</p>
              <button
                type="button"
                className="sl-btn sl-btn--primary"
                onClick={() => {
                  setError("");
                  setStep("select");
                }}
              >
                Try Again
              </button>
              <button
                type="button"
                className="sl-btn sl-btn--secondary"
                onClick={handleClose}
              >
                Cancel
              </button>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="sl-modal-overlay" onClick={handleClose}>
      <div
        className={`sl-modal ${step === "preview" || step === "edit" ? "sl-modal--wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sl-modal-header">
          <h2>Prepare Letter</h2>
          <button
            type="button"
            className="sl-modal-close"
            onClick={handleClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>
        <main
          className={`sl-modal-body ${
            step === "preview" || step === "edit" ? "sl-modal-body--fill" : ""
          }`}
        >
          {step === "select" && renderSelectStep()}
          {step === "preview" && generatedLetter && renderPreviewStep()}
          {step === "edit" && generatedLetter && renderEditStep()}
          {step === "sent" && renderSentStep()}
        </main>
      </div>
    </div>
  );
}

SalesLetterModal.propTypes = {
  deal: PropTypes.shape({
    id: PropTypes.string.isRequired,
    deal_code: PropTypes.string,
    deal_name: PropTypes.string,
    bid_decision: PropTypes.string,
  }),
  onClose: PropTypes.func.isRequired,
  onLetterGenerated: PropTypes.func,
  onError: PropTypes.func,
  initialLetterType: PropTypes.oneOf([
    "eoi",
    "regret_expertise",
    "regret_manpower",
  ]),
  open: PropTypes.bool,
};

