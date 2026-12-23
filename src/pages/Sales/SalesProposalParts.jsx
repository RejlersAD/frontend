import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
  Loader2,
  Plus,
} from "lucide-react";
import salesService from "../../services/sales.service";
import {
  proposalReviewError,
  proposalReviewProjection,
} from "./salesProposalReview";
import {
  proposalApproved,
  proposalDate,
  proposalDeadline,
  proposalDeal,
  proposalOwner,
} from "./salesProposalRegister";
import { deadlineInfo } from "./salesOpportunityRegister";
import { opportunityMoney } from "./salesOpportunityRegistration";

export const STAGES = ["Draft", "In review", "Approved", "Submitted"];
export const proposalStage = (record) =>
  [
    "submitted",
    "sent",
    "viewed",
    "clarification",
    "negotiation",
    "won",
    "accepted",
  ].includes(record?.status)
    ? 3
    : proposalApproved(record)
      ? 2
      : ["internal_review", "approval"].includes(record?.status)
        ? 1
        : 0;
export const proposalPreviewUrl = (record) =>
  `/sales/proposals/${encodeURIComponent(record.id)}/preview`;
export const proposalDealId = (record) =>
  record?.deal || proposalDeal(record).id || "";
export const proposalFolderUrl = (record) => {
  const id = proposalDealId(record);
  return id
    ? `/sales/opportunities?record=${encodeURIComponent(id)}&workspace=1&folder=proposal`
    : "";
};

// Small dropdown built on <details>. Lives here so the workspace and the Write tab can share it
// without importing each other.
export function ProposalMenu({
  label,
  children,
  icon: Icon = ChevronDown,
  className = "",
}) {
  const ref = useRef(null);
  useEffect(() => {
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target))
        ref.current.open = false;
    };
    const escape = (event) => {
      if (event.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details className={`spg-menu ${className}`} ref={ref}>
      <summary aria-label={label} className="spg-button">
        <Icon size={18} />
        <span>{label}</span>
        {label === "Columns" && <ChevronDown size={12} />}
      </summary>
      <div
        className="spg-menu-content"
        onClick={(event) => {
          if (event.target.closest("button")) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
ProposalMenu.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node,
  icon: PropTypes.elementType,
  className: PropTypes.string,
};

// The one place proposal status is shown: the four lifecycle stages with technical progress under
// the current stage.
export function ProposalStageTracker({ record, technical, compact = false }) {
  const stage = proposalStage(record);
  const progress =
    stage === 0 && technical?.total
      ? `${technical.approved} of ${technical.total} sections approved`
      : stage === 0 && technical?.key === "generating"
        ? "Generating draft…"
        : "";
  return (
    <ol
      className={`spg-stages ${compact ? "spg-stages-compact" : ""}`}
      aria-label="Proposal stage"
    >
      {STAGES.map((name, index) => {
        const done = index < stage;
        const current = index === stage;
        const fill =
          current && index === 0 && technical?.total
            ? Math.max(
                6,
                Math.round((technical.approved / technical.total) * 100),
              )
            : current
              ? 18
              : done
                ? 100
                : 0;
        return (
          <li
            key={name}
            className={
              done ? "spg-stage-done" : current ? "spg-stage-current" : ""
            }
            aria-current={current ? "step" : undefined}
          >
            <span className="spg-stage-bar" aria-hidden="true">
              <span style={{ width: `${fill}%` }} />
            </span>
            <span className="spg-stage-label">
              {done && <Check size={12} aria-hidden="true" />}
              {name}
              {current && progress && <small> · {progress}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
ProposalStageTracker.propTypes = {
  record: PropTypes.object.isRequired,
  technical: PropTypes.object,
  compact: PropTypes.bool,
};

const toneIcon = {
  error: AlertCircle,
  warn: AlertCircle,
  busy: Loader2,
  done: CheckCircle2,
};

export function NextActionCard({ next, running = false, error = "", onRun }) {
  if (!next) return null;
  const Icon = toneIcon[next.tone] || FileText;
  return (
    <section
      className={`spg-next spg-next-${next.tone}`}
      aria-label="Next step"
    >
      <Icon
        size={20}
        aria-hidden="true"
        className={next.tone === "busy" ? "spg-spin" : ""}
      />
      <div role="status" aria-live="polite">
        <strong>{next.title}</strong>
        <p>{next.text}</p>
        {error && (
          <p className="spg-next-failure" role="alert">
            {error}
          </p>
        )}
      </div>
      {next.label && (
        <button
          type="button"
          className="spg-button spg-primary"
          disabled={running}
          onClick={() => onRun(next)}
        >
          {running ? "Starting…" : next.label}
        </button>
      )}
    </section>
  );
}
NextActionCard.propTypes = {
  next: PropTypes.object,
  running: PropTypes.bool,
  error: PropTypes.string,
  onRun: PropTypes.func.isRequired,
};

export function NextActionButton({ next, running = false, onRun }) {
  if (!next?.label) return null;
  return (
    <button
      type="button"
      className="spg-button spg-primary"
      disabled={running}
      onClick={() => onRun(next)}
      title={next.title}
    >
      {running ? "Starting…" : next.label}
    </button>
  );
}
NextActionButton.propTypes = {
  next: PropTypes.object,
  running: PropTypes.bool,
  onRun: PropTypes.func.isRequired,
};

export function ProposalDeadline({ record }) {
  const value = proposalDeadline(record);
  const info = deadlineInfo(value);
  return (
    <span
      className={`spg-deadline ${info.tone ? `spg-deadline-${info.tone}` : ""}`}
    >
      {proposalDate(value)}
      {info.label && <small>{info.label}</small>}
    </span>
  );
}
ProposalDeadline.propTypes = { record: PropTypes.object.isRequired };

export function ProposalFacts({ record, facts = [] }) {
  const service = (
    record.service_categories ||
    proposalDeal(record).service_categories ||
    []
  )
    .map((value) => String(value).replace(/_/g, " "))
    .join(", ");
  const rows = [
    ["Owner", proposalOwner(record)],
    [
      "Submission deadline",
      <ProposalDeadline key="deadline" record={record} />,
    ],
    ["Proposal value", opportunityMoney(record.total_amount, record.currency)],
    ["Service line", service || "Not provided"],
    ...facts
      .filter((fact) => !["client", "reference"].includes(fact.key))
      .map((fact) => [
        fact.label,
        <span key={fact.key} title={`From ${fact.source}`}>
          {fact.value}
        </span>,
      ]),
  ];
  return (
    <dl className="spg-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
ProposalFacts.propTypes = {
  record: PropTypes.object.isRequired,
  facts: PropTypes.array,
};

const pdfVersion = (document) =>
  `PDF v${String(document.revision).padStart(2, "0")}`;
// Folders open themselves in the proposal folder; files open the folder that holds them.
const itemUrl = (folderUrl, file) =>
  file.is_folder && folderUrl
    ? `${folderUrl}&subfolder=${encodeURIComponent(file.id)}`
    : folderUrl;
const fileKind = (name) =>
  /\.pdf$/i.test(name)
    ? "pdf"
    : /\.xlsx?$/i.test(name)
      ? "excel"
      : /\.docx?$/i.test(name)
        ? "word"
        : "file";
const validFiles = (files) =>
  Array.isArray(files) &&
  !files.some(
    (file) =>
      !String(file.id).startsWith("radai-") ||
      file.storage_provider !== "radai" ||
      typeof file.name !== "string",
  );

// Review PDF + opportunity attachments for one proposal (same requests and guards as before).
export function useProposalDocuments(record) {
  const [documents, setDocuments] = useState({
    files: [],
    next_cursor: null,
    error: "",
    loading: true,
  });
  const [review, setReview] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [reviewLoading, setReviewLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [actionError, setActionError] = useState("");
  const [downloading, setDownloading] = useState("");
  const alive = useRef(true);
  const generation = useRef(0);
  const dealId = proposalDealId(record);

  useEffect(() => {
    const requests = generation;
    alive.current = true;
    return () => {
      alive.current = false;
      ++requests.current;
    };
  }, []);
  useEffect(() => {
    const requests = generation;
    const request = ++generation.current;
    const controller = new AbortController();
    setReview(null);
    setReviewError("");
    setReviewLoading(true);
    setActionError("");
    setDownloading("");
    setDocuments({ files: [], next_cursor: null, error: "", loading: true });
    salesService
      .getProposalReview(record.id, {}, controller.signal)
      .then((data) => {
        if (request === generation.current)
          setReview(proposalReviewProjection(data, record.id));
      })
      .catch((error) => {
        if (request === generation.current)
          setReviewError(
            proposalReviewError(
              error,
              "Proposal review documents could not be loaded.",
            ),
          );
      })
      .finally(() => {
        if (request === generation.current) setReviewLoading(false);
      });
    if (dealId)
      salesService
        .getOpportunityWorkspaceFiles(dealId, "proposal", null, "radai")
        .then((data) => {
          if (request !== generation.current) return;
          if (!validFiles(data.files))
            throw new Error("Invalid document response.");
          setDocuments({ ...data, error: "", loading: false });
        })
        .catch((error) => {
          if (request === generation.current)
            setDocuments({
              files: [],
              next_cursor: null,
              error: proposalReviewError(
                error,
                "Opportunity attachments could not be loaded.",
              ),
              loading: false,
            });
        });
    else
      setDocuments({
        files: [],
        next_cursor: null,
        error: "The linked opportunity is unavailable.",
        loading: false,
      });
    return () => {
      controller.abort();
      ++requests.current;
    };
  }, [record.id, record.updated_at, dealId, refresh]);

  const loadMore = async () => {
    if (documents.loading || !documents.next_cursor) return;
    const request = generation.current;
    setDocuments((previous) => ({ ...previous, loading: true, error: "" }));
    try {
      const data = await salesService.getOpportunityWorkspaceFiles(
        dealId,
        "proposal",
        documents.next_cursor,
        "radai",
      );
      if (request !== generation.current) return;
      if (!validFiles(data.files)) throw new Error();
      setDocuments((previous) => ({
        ...data,
        files: [
          ...new Map(
            [...previous.files, ...data.files].map((file) => [file.id, file]),
          ).values(),
        ],
        loading: false,
        error: "",
      }));
    } catch (error) {
      if (request === generation.current)
        setDocuments((previous) => ({
          ...([403, 404].includes(error?.response?.status)
            ? { files: [], next_cursor: null }
            : previous),
          loading: false,
          error: proposalReviewError(
            error,
            "More attachments could not be loaded.",
          ),
        }));
    }
  };

  const reviewDocument = review?.selected_document;
  const downloadReview = async () => {
    if (
      !reviewDocument ||
      review?.capabilities.can_download !== true ||
      downloading
    )
      return;
    const request = generation.current;
    setDownloading(reviewDocument.id);
    setActionError("");
    try {
      const { blob, filename } = await salesService.getProposalReviewPdf(
        record.id,
        reviewDocument.id,
        true,
      );
      if (request !== generation.current || !alive.current) return;
      const url = URL.createObjectURL(blob),
        anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename || reviewDocument.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (request === generation.current) {
        setActionError(
          proposalReviewError(error, "The PDF could not be downloaded."),
        );
        if ([403, 404].includes(error?.response?.status)) {
          setReview(null);
          setRefresh((value) => value + 1);
        }
      }
    } finally {
      if (request === generation.current) setDownloading("");
    }
  };

  const boundIds = new Set(
    (review?.documents || []).map((document) => document.file_id),
  );
  const supporting = documents.files
    .filter((file) => !boundIds.has(file.id))
    .sort(
      (a, b) => Number(Boolean(b.is_folder)) - Number(Boolean(a.is_folder)),
    ); // folders first
  const reload = useCallback(() => setRefresh((value) => value + 1), []);
  return {
    documents,
    review,
    reviewDocument,
    reviewError,
    reviewLoading,
    supporting,
    actionError,
    downloading,
    loadMore,
    downloadReview,
    reload,
  };
}

// Documents list. `summary` shows the review PDF and folds attachments away; `full` adds actions.
export function ProposalDocuments({
  record,
  docs,
  mode = "summary",
  onAddRevision,
}) {
  const {
    documents,
    review,
    reviewDocument,
    reviewError,
    reviewLoading,
    supporting,
    actionError,
    downloading,
    loadMore,
    downloadReview,
    reload,
  } = docs;
  const folderUrl = proposalFolderUrl(record);
  const previewUrl = proposalPreviewUrl(record);
  const loading = reviewLoading || documents.loading;
  const open = review?.counts?.open || 0;
  return (
    <section className="spg-documents" aria-label="Proposal documents">
      <div className="spg-section-heading">
        <h3>Documents</h3>
        {folderUrl && (
          <Link to={folderUrl}>
            <FolderOpen size={15} />
            Proposal folder
          </Link>
        )}
      </div>
      {loading && (
        <p className="spg-muted" role="status">
          Loading documents…
        </p>
      )}
      {actionError && (
        <div className="spg-inline-error" role="alert">
          {actionError}
        </div>
      )}
      {reviewError && (
        <div className="spg-inline-error" role="alert">
          {reviewError}
          <button type="button" onClick={reload}>
            Retry
          </button>
        </div>
      )}
      {documents.error && (
        <div className="spg-inline-error" role="alert">
          {documents.error}
          <button type="button" onClick={reload}>
            Retry
          </button>
        </div>
      )}
      {reviewDocument ? (
        <div className="spg-doc-row">
          <span className="spg-file-icon spg-file-pdf">PDF</span>
          <span className="spg-doc-name">
            <strong title={reviewDocument.name}>{reviewDocument.name}</strong>
            <small>
              {pdfVersion(reviewDocument)} ·{" "}
              {open
                ? `${open} open ${open === 1 ? "comment" : "comments"}`
                : review?.counts?.all
                  ? "Comments resolved"
                  : "No comments"}
            </small>
          </span>
          <span className="spg-doc-actions">
            <Link className="spg-button" to={previewUrl}>
              Preview &amp; comment
            </Link>
            {mode === "full" && (
              <button
                type="button"
                className="spg-icon-button"
                aria-label={`Download ${reviewDocument.name}`}
                disabled={
                  !review?.capabilities.can_download || Boolean(downloading)
                }
                onClick={downloadReview}
              >
                <Download size={17} />
              </button>
            )}
          </span>
        </div>
      ) : (
        !loading &&
        !reviewError && (
          <p className="spg-empty-note">
            No review PDF is selected for this proposal yet.
          </p>
        )
      )}
      {mode === "full" && onAddRevision && (
        <button
          type="button"
          className="spg-button spg-doc-add"
          onClick={onAddRevision}
          disabled={review?.capabilities.can_bind !== true}
        >
          <Plus size={16} />
          {reviewDocument ? "Add PDF revision" : "Select PDF"}
        </button>
      )}
      {supporting.length > 0 && (
        <details className="spg-supporting">
          <summary>
            Supporting documents ({supporting.length}
            {documents.next_cursor ? "+" : ""})<ChevronDown size={15} />
          </summary>
          <ul>
            {supporting.map((file) => {
              const url = itemUrl(folderUrl, file);
              return (
                <li key={file.id}>
                  <span
                    className={`spg-file-icon spg-file-${file.is_folder ? "folder" : fileKind(file.name)}`}
                  >
                    {file.is_folder ? (
                      <Folder size={16} aria-label="Folder" />
                    ) : fileKind(file.name) === "word" ? (
                      "W"
                    ) : fileKind(file.name) === "excel" ? (
                      "X"
                    ) : fileKind(file.name) === "pdf" ? (
                      "PDF"
                    ) : (
                      <FileText size={16} />
                    )}
                  </span>
                  <Link
                    to={url}
                    title={
                      file.is_folder
                        ? `${file.name} · folder`
                        : `${file.name} · opportunity attachment`
                    }
                  >
                    {file.name}
                  </Link>
                  {!file.is_folder && file.version ? (
                    <small>v{file.version}</small>
                  ) : null}
                  {mode === "full" && (
                    <Link
                      className="spg-icon-button"
                      to={url}
                      aria-label={
                        file.is_folder
                          ? `Open folder ${file.name}`
                          : `Open ${file.name} in the proposal folder`
                      }
                    >
                      <ExternalLink size={15} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          {documents.next_cursor && (
            <button
              type="button"
              className="spg-text-button"
              disabled={documents.loading}
              onClick={loadMore}
            >
              Load more attachments
            </button>
          )}
        </details>
      )}
      {mode === "full" && review?.documents?.length > 1 && (
        <details className="spg-history">
          <summary>
            Earlier PDF revisions ({review.documents.length - 1})
          </summary>
          {review.documents.map((document) => (
            <div key={document.id}>
              <FileText size={16} />
              <span>
                {pdfVersion(document)} · {document.name}
              </span>
              <span>{document.is_current ? "Current" : "Earlier"}</span>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
ProposalDocuments.propTypes = {
  record: PropTypes.object.isRequired,
  docs: PropTypes.object.isRequired,
  mode: PropTypes.oneOf(["summary", "full"]),
  onAddRevision: PropTypes.func,
};
