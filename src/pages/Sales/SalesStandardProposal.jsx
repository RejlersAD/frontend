import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Cpu,
  Download,
  Eye,
  FileText,
  Loader2,
  PencilLine,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import salesService from "../../services/sales.service";
import { includeEvidence } from "./proposalEvidenceInclude";
import SalesProposalEvidence from "./SalesProposalEvidence";
import SalesProposalFields from "./SalesProposalFields";
import SalesProposalFolderSource from "./SalesProposalFolderSource";
import SalesRftStructureCorrection from "./SalesRftStructureCorrection";
import { scanProgress, scanStage } from "./backgroundProgressPresentation";
import {
  AI_BILLING_ACTION,
  AI_BILLING_ERROR,
  folderLabel,
  pageLabel,
  presentFacts,
  presentFindings,
  presentGeneration,
  presentJob,
  proposalStatus,
  reviewSections,
  sectionCoverage,
} from "./standardProposalPresentation";
import "./SalesStandardProposal.css";

const POLL_MS = 4000;
// Document scan progress with time left; `ref` keeps the first reading of the current stage.
// Reading the files blocks the document list; analysing their text does not (generation can
// start once the text is extracted).
function trackScan(analysis, ref) {
  const stage = scanStage(analysis);
  if (!stage) {
    ref.current = null;
    return null;
  }
  if (ref.current?.key !== stage.key || stage.done < ref.current.done)
    ref.current = { key: stage.key, done: stage.done, at: Date.now() };
  return { ...scanProgress(analysis, Date.now(), ref.current), blocking: stage.key === "files" };
}

function ScanMeter({ scan }) {
  return (
    <div className="ssp-alert" role="status">
      <p>Scanning tender documents. {scan.label}</p>
      <div
        className="ssp-meter"
        role="progressbar"
        aria-label="Document scan progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={scan.indeterminate ? undefined : scan.value}
      >
        <span style={{ width: `${scan.indeterminate ? 0 : scan.value}%` }} />
      </div>
    </div>
  );
}
ScanMeter.propTypes = {
  scan: PropTypes.shape({ label: PropTypes.string, value: PropTypes.number, indeterminate: PropTypes.bool }).isRequired,
};
const UNUSABLE = { failed: "Can't be read", partial: "Partly read" };
// Mirrors the server limit on one saved document selection (save_source_selection).
const MAX_SELECTED_SOURCES = 2000;

const errorText = (error, fallback) => {
  const data = error?.response?.data;
  const first = (value) => (Array.isArray(value) ? value[0] : value);
  return (
    first(data?.detail) ||
    first(data?.sources) ||
    first(data?.source_keys) ||
    first(data?.analysis) ||
    first(data?.expected_version) ||
    first(data?.builder) ||
    fallback
  );
};

const FOLDER_STATUS = [
  ["updated", "to update"],
  ["retained", "unchanged"],
  ["not_applicable", "not applicable"],
  ["stale_twin", "PDF to regenerate"],
  ["not_editable", "not editable"],
];

/** Preview of the in-place folder update: what changes, and what must be done by hand. */
function FolderUpdatePanel({ preview, busy, onApply, onClose }) {
  const count = (status) => preview.files.filter((item) => item.status === status).length;
  const updated = count("updated");
  const issues = preview.findings.filter((item) => item.severity !== "INFO");
  return (
    <section className="ssp-system" aria-label="Technical Proposal folder update">
      <RefreshCw size={18} aria-hidden="true" />
      <div>
        <strong>Technical Proposal folder: {preview.folder}</strong>
        <p>
          {FOLDER_STATUS.map(([status, label]) => `${count(status)} ${label}`).join(" · ")}. Only the bid identification,
          the Deliverables Register and the unpriced Schedule of Fees change; formatting is kept and each file is
          stored as a new version.
        </p>
        {issues.length > 0 && (
          <ul>
            {issues.slice(0, 12).map((item, index) => (
              <li key={index}>
                <strong>{item.severity}</strong> {item.message}
              </li>
            ))}
            {issues.length > 12 && <li>…and {issues.length - 12} more in the review summary.</li>}
          </ul>
        )}
      </div>
      <div className="ssp-actions">
        <button type="button" className="spg-button spg-primary" disabled={Boolean(busy) || !updated} onClick={onApply}>
          {busy === "folder-apply" ? "Storing…" : `Store ${updated} updated file${updated === 1 ? "" : "s"}`}
        </button>
        <button type="button" className="spg-button" onClick={onClose} aria-label="Close the folder update">
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

FolderUpdatePanel.propTypes = {
  preview: PropTypes.shape({
    folder: PropTypes.string,
    files: PropTypes.arrayOf(PropTypes.shape({ status: PropTypes.string })).isRequired,
    findings: PropTypes.arrayOf(PropTypes.shape({ severity: PropTypes.string, message: PropTypes.string })).isRequired,
  }).isRequired,
  busy: PropTypes.string.isRequired,
  onApply: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "technical-proposal";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
};

function IssueList({ issues, empty }) {
  if (!issues.blockers.length && !issues.checks.length)
    return empty ? <p className="ssp-muted">{empty}</p> : null;
  return (
    <ul className="ssp-issues">
      {issues.blockers.map((item) => (
        <li key={`b-${item.title}`} className="ssp-issue ssp-issue-blocker">
          <ShieldAlert size={16} aria-hidden="true" />
          <span>
            <strong>{item.title}</strong>
            {item.detail && <small>{item.detail}</small>}
          </span>
          <span className="ssp-tag">Must fix</span>
        </li>
      ))}
      {issues.checks.map((item) => (
        <li key={`c-${item.title}`} className="ssp-issue ssp-issue-check">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            <strong>{item.title}</strong>
            {item.detail && <small>{item.detail}</small>}
          </span>
          <span className="ssp-tag">Check</span>
        </li>
      ))}
    </ul>
  );
}
IssueList.propTypes = {
  issues: PropTypes.object.isRequired,
  empty: PropTypes.string,
};

// How the shown version was generated: mode, writer and the AI calls its build actually made.
function GenerationDetails({ generation, version }) {
  return (
    <details className="ssp-issue-summary ssp-generation">
      <summary>
        <Cpu size={15} aria-hidden="true" />
        Generation (v{version}): <span className="ssp-generation-line">{generation.summary}</span>
        {generation.status && (
          <span className={`ssp-tag ${generation.tone === "warn" ? "ssp-tag-blocker" : ""}`}>{generation.status}</span>
        )}
      </summary>
      <dl className="ssp-generation-facts">
        <dt>Mode</dt>
        <dd>{generation.mode}</dd>
        <dt>Writer</dt>
        <dd>{generation.writer}</dd>
      </dl>
      {generation.rows.length > 0 && (
        <table className="ssp-generation-table">
          <caption>AI provider calls made for this version</caption>
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">Model</th>
              <th scope="col">Calls</th>
              <th scope="col">Input tokens</th>
              <th scope="col">Output tokens</th>
              <th scope="col">Estimated cost</th>
            </tr>
          </thead>
          <tbody>
            {generation.rows.map((row) => (
              <tr key={`${row.provider}-${row.model}`}>
                <td>{row.provider}</td>
                <td>{row.model}</td>
                <td>{row.requests}</td>
                <td>{row.input}</td>
                <td>{row.output}</td>
                <td>{row.cost}</td>
              </tr>
            ))}
          </tbody>
          {generation.rows.length > 1 && (
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  Total
                </th>
                <td>{generation.total.requests}</td>
                <td>{generation.total.input}</td>
                <td>{generation.total.output}</td>
                <td>{generation.total.cost}</td>
              </tr>
            </tfoot>
          )}
        </table>
      )}
      {generation.notes.map((note) => (
        <p key={note} className="ssp-generation-note">
          {note}
        </p>
      ))}
    </details>
  );
}
GenerationDetails.propTypes = {
  generation: PropTypes.object.isRequired,
  version: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

function Progress({ job, onWithoutAi = null, busy = false }) {
  const state = presentJob(job);
  if (!state) return null;
  return (
    <div
      className={`ssp-progress ssp-progress-${state.status}`}
      role="status"
      aria-live="polite"
    >
      {state.busy ? (
        <Loader2 size={18} className="ssp-spin" aria-hidden="true" />
      ) : state.status === "failed" ? (
        <ShieldAlert size={18} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={18} aria-hidden="true" />
      )}
      <span>
        <strong>
          {state.label}
          {state.section ? " (section rebuild)" : ""}
          {state.busy ? ` — ${state.percent}%` : ""}
        </strong>
        <small>
          {state.message && <span>{state.message} </span>}
          {state.busy
            ? `Current stage: ${state.stage || "starting"}${state.retrying ? ". Retrying after a temporary problem." : ". You can leave this page; generation continues."}`
            : state.error ||
              state.incomplete ||
              (state.version
                ? `Version ${state.version} is ready for review.`
                : "")}
        </small>
        {state.busy && (
          <span
            className="ssp-meter"
            role="progressbar"
            aria-label="Proposal generation progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.percent}
          >
            <span style={{ width: `${state.percent}%` }} />
          </span>
        )}
        {onWithoutAi && (
          <span className="ssp-actions">
            <button type="button" className="spg-button" disabled={busy} onClick={onWithoutAi}>
              Generate without AI
            </button>
          </span>
        )}
      </span>
    </div>
  );
}
Progress.propTypes = { job: PropTypes.object, onWithoutAi: PropTypes.func, busy: PropTypes.bool };

// Section state for the section list: failed (not drafted), blocked, approved or to review.
const sectionState = (section, failed) =>
  section.system.length || failed.some((label) => section.title.toLowerCase() === label || section.title.toLowerCase().startsWith(`${label} `) || label.startsWith(section.title.toLowerCase()))
    ? "failed"
    : section.blockers.length
      ? "blocked"
      : section.approved
        ? "approved"
        : "review";
const SECTION_STATE_LABEL = { failed: "Not drafted", blocked: "Issues to fix", approved: "Approved", review: "To review" };

export default function SalesStandardProposal({ quoteId, dealId, onPrepared, onStateChange, command }) {
  const [panel, setPanel] = useState(""); // "generate" while the generation panel is open
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState("");
  const [workspace, setWorkspace] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [documents, setDocuments] = useState(null);
  const [documentsError, setDocumentsError] = useState("");
  // Tender text must be scanned (document analysis) before the proposal can use it.
  const [needsScan, setNeedsScan] = useState(false);
  const [scan, setScan] = useState(null); // scan progress while scanning
  const scanBaseline = useRef(null); // first reading of the current scan stage
  const [selected, setSelected] = useState([]);
  const [savedSelection, setSavedSelection] = useState([]);
  const [check, setCheck] = useState(null);
  const [note, setNote] = useState("");
  const [previewPage, setPreviewPage] = useState(1);
  const [pdf, setPdf] = useState({
    url: "",
    version: null,
    loading: false,
    error: "",
  });
  const pdfUrl = useRef("");

  const current = workspace?.current?.content || null;
  const version = workspace?.current?.version || null;
  // Submission-order proposals record their open "[Insert …]" fields; they are filled and finalized here.
  const hasFields = Array.isArray(current?.build_meta?.open_fields);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const status = useMemo(() => proposalStatus(current, job), [current, job]);
  const sections = useMemo(() => reviewSections(current), [current]);
  // Sections that accept uploaded documents: evidence sections, and authored sections such as
  // 2.6 Specific HSE Requirements whose documents follow the drafted text.
  const evidenceKeys = useMemo(
    () => new Set(workspace?.current?.evidence_sections || []),
    [workspace],
  );
  // Sections whose uploaded document replaces the drafted text (a signed qualification statement).
  const replacingKeys = useMemo(
    () => new Set(workspace?.current?.evidence_replaces || []),
    [workspace],
  );
  const issues = useMemo(
    () => presentFindings(current?.build_findings),
    [current],
  );
  const facts = useMemo(
    () => presentFacts(current?.build_meta?.facts),
    [current],
  );
  const jobState = presentJob(job);
  const generating = Boolean(jobState?.busy);

  const load = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
      try {
        const [saved, latest] = await Promise.all([
          salesService.getTechnicalProposalWorkspace(quoteId, { signal }),
          salesService.getStandardProposalJob(quoteId, "latest", { signal }),
        ]);
        setWorkspace(saved);
        setJob(latest.job);
      } catch (failure) {
        if (!signal?.aborted)
          setError(
            errorText(
              failure,
              "The proposal could not be loaded. Refresh to try again.",
            ),
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [quoteId],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Follow a running generation until it finishes, then reload the proposal.
  useEffect(() => {
    if (!generating || !job?.id) return undefined;
    const timer = setTimeout(async () => {
      try {
        const next = (
          await salesService.getStandardProposalJob(quoteId, job.id)
        ).job;
        setJob(next);
        if (next.status === "succeeded") {
          setNotice(
            next.section_key
              ? "The section was rebuilt. Review it again."
              : "The proposal was generated. Review each section next.",
          );
          await load();
          await onPrepared?.(quoteId);
        }
      } catch {
        setJob((previous) => ({ ...previous })); // keep polling after a transient failure
      }
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [generating, job, quoteId, load, onPrepared]);

  const loadDocuments = useCallback(async () => {
    setDocumentsError("");
    setNeedsScan(false);
    try {
      const selection = await salesService.getProposalSourceSelection(dealId);
      // Tender packages often exceed one registry page (200); read them all.
      const sources = [];
      for (let offset = 0; offset !== null && offset !== undefined; ) {
        const page = await salesService.getProposalSourceRegistry(dealId, {
          page_size: 200,
          offset,
        });
        sources.push(...(page.sources || []));
        offset = page.next_offset;
      }
      const rows = sources.map((row) => ({
        key: row.key,
        name: row.name,
        folder: row.folder || "",
        // Generation needs fully read files; scanned PDFs and unsupported formats cannot be used.
        unusable: UNUSABLE[row.status] || "",
      }));
      const usable = new Set(rows.filter((row) => !row.unusable).map((row) => row.key));
      const chosen = (selection.source_keys?.length
        ? selection.source_keys
        : rows
            .filter((row) => ["tender", "correspondence"].includes(row.folder))
            .map((row) => row.key)
      ).filter((key) => usable.has(key));
      setDocuments(rows);
      setSelected(chosen);
      setSavedSelection(selection.source_keys || []);
      // A scan started after upload may still be reading files; show its progress.
      salesService
        .getOpportunityAnalysis(dealId)
        .then((analysis) => {
          const next = trackScan(analysis, scanBaseline);
          if (next) setScan(next);
        })
        .catch(() => {});
    } catch (failure) {
      setDocuments([]);
      setNeedsScan(Boolean(failure?.response?.data?.analysis));
      setDocumentsError(
        errorText(failure, "The tender documents could not be loaded."),
      );
    }
  }, [dealId]);

  const showGenerate = panel === "generate" || (!loading && !current);
  useEffect(() => {
    if (showGenerate && documents === null) loadDocuments();
  }, [showGenerate, documents, loadDocuments]);

  const scanDocuments = async () => {
    const started = await run("scan", () =>
      salesService.startOpportunityAnalysis(dealId),
    );
    if (started) {
      setNeedsScan(false);
      setDocumentsError("");
      setScan(trackScan(started, scanBaseline) || { label: "Preparing the document scan…", value: 0, indeterminate: true, blocking: true });
    }
  };

  // Follow the document scan; reload the document list once every file has been read.
  useEffect(() => {
    if (!scan) return undefined;
    const timer = setTimeout(async () => {
      try {
        const analysis = await salesService.getOpportunityAnalysis(dealId);
        const next = trackScan(analysis, scanBaseline);
        if (next) {
          if (scan.blocking && !next.blocking) setDocuments(null); // files read: list them
          setScan(next);
        } else if (["failed", "blocked"].includes(analysis?.status)) {
          setScan(null);
          setDocumentsError("Some documents could not be scanned. Scan again or check the files.");
          setNeedsScan(true);
        } else {
          setScan(null);
          if (scan.blocking) setDocuments(null); // reload the now-readable documents
        }
      } catch {
        setScan((previous) => (previous ? { ...previous } : previous)); // keep polling
      }
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [scan, dealId]);

  // Fetch the compiled binder once per revision when Preview opens.
  const pdfRequested = useRef(null);
  useEffect(() => {
    if (!previewOpen || !version || pdfRequested.current === version)
      return;
    pdfRequested.current = version;
    setPdf({ url: "", version, loading: true, error: "" });
    salesService
      .downloadTechnicalProposalWorkspace(quoteId, "pdf", version)
      .then((result) => {
        if (pdfRequested.current !== version) return; // a newer revision was requested meanwhile
        if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current);
        pdfUrl.current = URL.createObjectURL(result.blob);
        setPdf({ url: pdfUrl.current, version, loading: false, error: "" });
      })
      .catch((failure) => {
        if (pdfRequested.current !== version) return;
        pdfRequested.current = null; // allow a retry by reopening Preview
        setPdf({
          url: "",
          version,
          loading: false,
          error: errorText(failure, "The preview could not be loaded."),
        });
      });
  }, [previewOpen, version, quoteId]);
  useEffect(
    () => () => {
      if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current);
    },
    [],
  );

  const run = async (name, action, success) => {
    if (busy) return null;
    setBusy(name);
    setError("");
    setNotice("");
    try {
      const result = await action();
      if (success) setNotice(success);
      return result;
    } catch (failure) {
      setError(failure?.userMessage || errorText(failure, "The action could not be completed."));
      return null;
    } finally {
      setBusy("");
    }
  };

  const selectionChanged =
    selected.length !== savedSelection.length ||
    selected.some((key) => !savedSelection.includes(key));
  // The server accepts at most this many documents in one selection.
  const selectionTooLarge = selected.length > MAX_SELECTED_SOURCES;
  const selectionLimitText = `Select at most ${MAX_SELECTED_SOURCES} documents (${selected.length} selected). Clear folders that are not needed for the proposal.`;
  // The status banner sits at the top of the panel, out of view beside the long document
  // list, so the outcome is also toasted.
  const saveSelection = async () => {
    if (busy) return;
    if (selectionTooLarge) {
      toast.error(selectionLimitText);
      return;
    }
    let failure = null;
    await run(
      "selection",
      async () => {
        try {
          await salesService.saveProposalSourceSelection(dealId, selected);
        } catch (caught) {
          failure = caught;
          throw caught;
        }
        setSavedSelection(selected);
        setCheck(null);
      },
      "Document selection saved.",
    );
    if (failure)
      toast.error(
        errorText(failure, "The document selection could not be saved."),
      );
    else toast.success("Document selection saved.");
  };
  // Why the generate buttons are unavailable, shown beside them.
  const generateBlocked = !savedSelection.length
    ? "Select the tender documents and press Save selection first."
    : selectionChanged
      ? "The document selection has unsaved changes. Press Save selection to continue."
      : "";
  const runCheck = () =>
    run("check", async () =>
      setCheck(await salesService.getStandardProposalPlan(quoteId)),
    );
  const generate = () =>
    run("generate", async () => {
      const result =
        await salesService.generateTechnicalProposalWorkspace(quoteId);
      setJob(result.job);
    });
  // After the AI provider ran out of credit: re-draft only the incomplete sections; the other
  // sections keep their text and approvals.
  const retryIncomplete = () =>
    run("generate", async () => {
      const result = await salesService.generateTechnicalProposalWorkspace(quoteId, { retryIncomplete: true });
      setJob(result.job);
    });
  const retry = status.billing ? retryIncomplete : generate;
  // No AI: approved company text and quoted tender clauses only; every part is flagged for editing.
  const generateWithoutAi = () =>
    run("generate-no-ai", async () => {
      const result = await salesService.generateTechnicalProposalWorkspace(quoteId, { author: "deterministic" });
      setJob(result.job);
    });
  const generateWithStructure = (rftCorrection) =>
    run("generate", async () => {
      const result = await salesService.generateTechnicalProposalWorkspace(quoteId, {
        author: "deterministic",
        rft_correction: rftCorrection,
      });
      setJob(result.job);
    });
  const review = (section, approved) =>
    run(
      `review-${section.key}`,
      async () => {
        await salesService.reviewTechnicalProposalWorkspace(quoteId, {
          expected_version: version,
          section_key: section.key,
          approved,
          reason: note.trim(),
          ...(current.requirement_coverage?.schema !== 'tender_intelligence_v1'
            ? { compliance_matrix: current.compliance_matrix || [] } : {}),
        });
        await load();
      },
      approved
        ? `${section.title} approved.`
        : `${section.title} returned for changes.`,
    );
  const rebuild = (section, reason = note.trim(), evidenceOnly = false) =>
    run(
      `rebuild-${section.key}`,
      async () => {
        const result = await salesService.regenerateTechnicalProposalSection(
          quoteId,
          section.key,
          { expected_version: version, reason, ...(evidenceOnly && { evidence_only: true }) },
        );
        setJob(result.job);
        return result.job;
      },
      evidenceOnly ? `Adding documents to ${section.title}.` : `${section.title} is being rebuilt.`,
    );
  const download = (format) =>
    run(`download-${format}`, async () => {
      const result = await salesService.downloadTechnicalProposalWorkspace(
        quoteId,
        format,
        version,
      );
      saveBlob(result.blob, result.filename);
    });
  const openPreview = (page) => {
    setPreviewPage(page || 1);
    setPreviewOpen(true);
  };
  // Technical Proposal folder updated in place (DEC-TP-001): preview first, then store new versions.
  const [folderPreview, setFolderPreview] = useState(null);
  const folderRequest = useRef(null);
  const previewFolder = () =>
    run("folder-preview", async () => {
      folderRequest.current = crypto.randomUUID();
      setFolderPreview(await salesService.previewTechnicalProposalFolderUpdate(quoteId));
    });
  const applyFolder = () =>
    run("folder-apply", async () => {
      const result = await salesService.applyTechnicalProposalFolderUpdate(quoteId, folderRequest.current);
      setFolderPreview(null);
      setNotice(
        `${result.stored.length} file${result.stored.length === 1 ? "" : "s"} of the Technical Proposal folder ` +
          "stored as new versions; the previous versions remain in the document history.",
      );
    });
  const reviewSummary = () =>
    run("review-summary", async () => {
      const summary = await salesService.getTechnicalProposalReviewSummary(quoteId);
      saveBlob(
        new Blob([summary.markdown], { type: "text/markdown;charset=utf-8" }),
        `${summary.proposal.quote_ref} Technical Proposal Review and Compliance Summary.md`,
      );
    });

  const failedLabels = useMemo(
    () => (issues.system || []).map((item) => String(item.section || "").toLowerCase()).filter(Boolean),
    [issues],
  );
  const states = useMemo(
    () => Object.fromEntries(sections.map((item) => [item.key, sectionState(item, failedLabels)])),
    [sections, failedLabels],
  );
  const section =
    sections.find((item) => item.key === selectedKey) ||
    sections.find((item) => ["failed", "blocked"].includes(states[item.key])) ||
    sections.find((item) => !item.approved) ||
    sections[0] ||
    null;
  const sectionIndex = section ? sections.indexOf(section) : -1;

  // Report status to the workspace so its header, tabs and next step stay in sync.
  const starting = busy === "generate";
  useEffect(() => {
    onStateChange?.({ builder: "standard", status: loading ? null : status, facts, starting });
  }, [onStateChange, status, facts, starting, loading]);

  // Commands from the workspace header (next-action button or a deep link); each runs once.
  const handled = useRef(0);
  const generateRef = useRef(retry);
  generateRef.current = retry;
  useEffect(() => {
    if (!command || command.id === handled.current || loading) return;
    handled.current = command.id;
    if (command.name === "generate") {
      generateRef.current();
      return;
    }
    if (command.name === "sources") {
      setPanel("generate");
      return;
    }
    if (command.name === "focus") {
      const target =
        command.focus === "first-blocked"
          ? sections.find((item) => ["failed", "blocked"].includes(states[item.key]))
          : sections.find((item) => !item.approved);
      if (target) setSelectedKey(target.key);
    }
  }, [command, loading, sections, states]);

  const documentsByFolder = useMemo(() => {
    const groups = {};
    for (const row of documents || []) (groups[row.folder] ||= []).push(row);
    return Object.entries(groups).sort(([a], [b]) =>
      folderLabel(a).localeCompare(folderLabel(b)),
    );
  }, [documents]);
  const checkIssues = useMemo(() => presentFindings(check?.findings), [check]);
  const checkFacts = useMemo(() => presentFacts(check?.facts), [check]);
  const otherIssues = issues.blockers.length + issues.checks.length;
  const generation = useMemo(() => presentGeneration(current), [current]);

  return (
    <section
      className="ssp ssp-write"
      aria-label="Technical proposal"
      aria-busy={loading || Boolean(busy)}
    >
      {error && (
        <p className="ssp-alert ssp-alert-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="ssp-alert ssp-alert-ok" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="ssp-muted" role="status">
          Loading the proposal…
        </p>
      ) : (
        <>
          <div className="ssp-toolbar">
            <div className="ssp-toolbar-status">
              {status.total ? (
                <>
                  <div
                    className="ssp-meter"
                    role="progressbar"
                    aria-label="Sections approved"
                    aria-valuemin={0}
                    aria-valuemax={status.total}
                    aria-valuenow={status.approved}
                    aria-valuetext={`${status.approved} of ${status.total} sections approved`}
                  >
                    <span style={{ width: `${Math.round((status.approved / status.total) * 100)}%` }} />
                  </div>
                  <span>
                    <strong>
                      {status.approved} of {status.total} sections approved
                    </strong>
                    <small>
                      Document v{version}
                      {current?.title ? ` · ${current.title}` : ""}
                    </small>
                  </span>
                </>
              ) : (
                <span>
                  <strong>{generating ? "Generating the first draft" : "No draft yet"}</strong>
                  <small>Choose the tender documents, then generate.</small>
                </span>
              )}
            </div>
            {current && (
              <div className="ssp-actions">
                <button type="button" className="spg-button" disabled={Boolean(busy)} onClick={() => download("pdf")}>
                  <Download size={15} aria-hidden="true" />
                  {busy === "download-pdf" ? "Downloading…" : "PDF"}
                </button>
                <button
                  type="button"
                  className="spg-button"
                  disabled={Boolean(busy)}
                  onClick={() => download("docx")}
                  title="The Word file is produced on request"
                >
                  <Download size={15} aria-hidden="true" />
                  {busy === "download-docx" ? "Preparing…" : "Word"}
                </button>
                <button
                  type="button"
                  className={`spg-button ${previewOpen ? "spg-active" : ""}`}
                  aria-pressed={previewOpen}
                  onClick={() => (previewOpen ? setPreviewOpen(false) : openPreview(section?.firstPage || 1))}
                >
                  <Eye size={15} aria-hidden="true" />
                  Preview
                </button>
                <button
                  type="button"
                  className={`spg-button ${folderPreview ? "spg-active" : ""}`}
                  aria-expanded={Boolean(folderPreview)}
                  disabled={Boolean(busy)}
                  onClick={() => (folderPreview ? setFolderPreview(null) : previewFolder())}
                  title="Update the company Technical Proposal folder files for this bid"
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  {busy === "folder-preview" ? "Checking…" : "Proposal folder"}
                </button>
                {hasFields && (
                  <button
                    type="button"
                    className={`spg-button ${fieldsOpen ? "spg-active" : ""}`}
                    aria-expanded={fieldsOpen}
                    onClick={() => setFieldsOpen((open) => !open)}
                    title="Fill the open fields and finalize the proposal"
                  >
                    <PencilLine size={15} aria-hidden="true" />
                    Fields ({current.build_meta.open_fields.length})
                  </button>
                )}
                <button type="button" className="spg-button" disabled={Boolean(busy)} onClick={reviewSummary}>
                  <FileText size={15} aria-hidden="true" />
                  {busy === "review-summary" ? "Preparing…" : "Review summary"}
                </button>
                <button
                  type="button"
                  className={`spg-button ${panel === "generate" ? "spg-active" : ""}`}
                  aria-expanded={panel === "generate"}
                  disabled={generating}
                  onClick={() => setPanel(panel === "generate" ? "" : "generate")}
                >
                  <Sparkles size={15} aria-hidden="true" />
                  New version
                </button>
              </div>
            )}
          </div>

          {folderPreview && <FolderUpdatePanel preview={folderPreview} busy={busy} onApply={applyFolder} onClose={() => setFolderPreview(null)} />}

          {hasFields && fieldsOpen && (
            <SalesProposalFields
              quoteId={quoteId}
              version={version}
              disabled={generating || Boolean(busy)}
              onQueued={(queued) => {
                setJob(queued);
                setNotice("The proposal is being updated. Word, PDF and the section files follow.");
              }}
              onClose={() => setFieldsOpen(false)}
            />
          )}

          {(generating || (job?.status === "failed" && !status.system)) && (
            <Progress
              job={job}
              onWithoutAi={["ai_provider_unavailable", "ai_provider_billing"].includes(job?.error_code)
                && job?.status === "failed" ? generateWithoutAi : null}
              busy={Boolean(busy)}
            />
          )}

          {(status.system > 0 || status.billing) && !generating && (
            <div className="ssp-system" role="alert">
              <ShieldAlert size={18} aria-hidden="true" />
              <div>
                <strong>
                  {status.billing
                    ? AI_BILLING_ERROR
                    : `${status.system} section${status.system === 1 ? "" : "s"} could not be drafted`}
                </strong>
                <p>
                  {status.billing ? (
                    <>
                      {AI_BILLING_ACTION} Drafted sections and approvals are kept; only the incomplete
                      sections are drafted again.
                    </>
                  ) : (
                    <>
                      The writing service did not respond
                      {issues.system[0]?.code ? ` (${issues.system[0].code})` : ""}. This is not caused by your
                      documents. Retry generation to draft them again.
                    </>
                  )}
                </p>
              </div>
              <button type="button" className="spg-button spg-primary" disabled={Boolean(busy)} onClick={retry}>
                <RotateCcw size={15} aria-hidden="true" />
                {busy === "generate" ? "Starting…" : status.billing ? "Retry incomplete sections" : "Retry generation"}
              </button>
            </div>
          )}

          {generation && !generating && <GenerationDetails generation={generation} version={version} />}

          {otherIssues > 0 && (
            <details className="ssp-issue-summary">
              <summary>
                Document issues
                {issues.blockers.length > 0 && (
                  <span className="ssp-tag ssp-tag-blocker">{issues.blockers.length} to fix</span>
                )}
                {issues.checks.length > 0 && <span className="ssp-tag">{issues.checks.length} to check</span>}
              </summary>
              <IssueList issues={issues} />
            </details>
          )}

          {showGenerate && (
            <section className="ssp-generate" aria-label="Generate draft">
              <header>
                <h4>{current ? "Generate a new version" : "Generate the first draft"}</h4>
                {current && (
                  <button
                    type="button"
                    className="spg-icon-button"
                    aria-label="Close generation panel"
                    onClick={() => setPanel("")}
                  >
                    <X size={16} />
                  </button>
                )}
              </header>
              <div className="ssp-steps">
                <section className="ssp-card">
                  <h4>
                    <span className="ssp-step">1</span>Choose tender documents
                  </h4>

                  {documents === null ? (
                    <p className="ssp-muted" role="status">
                      Loading documents…
                    </p>
                  ) : scan?.blocking ? (
                    <ScanMeter scan={scan} />
                  ) : documentsError ? (
                    <div className="ssp-alert ssp-alert-warn">
                      <p>{documentsError}</p>
                      {needsScan && (
                        <button
                          type="button"
                          className="spg-button spg-primary"
                          disabled={Boolean(busy)}
                          onClick={scanDocuments}
                        >
                          {busy === "scan" ? "Starting scan…" : "Scan tender documents"}
                        </button>
                      )}
                    </div>
                  ) : !documents.length ? (
                    <p className="ssp-muted">
                      No documents are available yet. Upload them to the
                      opportunity first.
                    </p>
                  ) : (
                    <>
                    {scan && <ScanMeter scan={scan} />}
                    <div className="ssp-folders">
                      {documentsByFolder.map(([folder, rows]) => {
                        const keys = rows.filter((row) => !row.unusable).map((row) => row.key);
                        const all = keys.length > 0 && keys.every((key) => selected.includes(key));
                        return (
                          <fieldset
                            key={folder || "other"}
                            className="ssp-folder"
                            disabled={Boolean(busy) || generating}
                          >
                            <legend>
                              <label className="ssp-check">
                                <input
                                  type="checkbox"
                                  checked={all}
                                  onChange={(event) =>
                                    setSelected((values) =>
                                      event.target.checked
                                        ? [...new Set([...values, ...keys])]
                                        : values.filter(
                                            (key) => !keys.includes(key),
                                          ),
                                    )
                                  }
                                />
                                {folderLabel(folder)}{" "}
                                <small>({rows.length})</small>
                              </label>
                            </legend>
                            <ul>
                              {rows.map((row) => (
                                <li key={row.key}>
                                  <label className="ssp-check" title={row.unusable || undefined}>
                                    <input
                                      type="checkbox"
                                      disabled={Boolean(row.unusable)}
                                      checked={!row.unusable && selected.includes(row.key)}
                                      onChange={(event) =>
                                        setSelected((values) =>
                                          event.target.checked
                                            ? [...values, row.key]
                                            : values.filter(
                                                (key) => key !== row.key,
                                              ),
                                        )
                                      }
                                    />
                                    <FileText size={14} aria-hidden="true" />
                                    {row.name}
                                    {row.unusable && <small className="ssp-muted"> · {row.unusable}</small>}
                                  </label>
                                </li>
                              ))}
                            </ul>
                          </fieldset>
                        );
                      })}
                    </div>
                    </>
                  )}
                  <div className="ssp-actions">
                    <span className="ssp-muted">
                      {selected.length} selected
                    </span>
                    <button
                      type="button"
                      className="spg-button"
                      disabled={
                        Boolean(busy) ||
                        generating ||
                        !selected.length ||
                        !selectionChanged
                      }
                      onClick={saveSelection}
                    >
                      {busy === "selection"
                        ? "Saving…"
                        : selectionChanged
                          ? "Save selection"
                          : "Selection saved"}
                    </button>
                  </div>
                  {selectionTooLarge && (
                    <p className="ssp-alert ssp-alert-error" role="alert">
                      {selectionLimitText}
                    </p>
                  )}
                </section>
                <section className="ssp-card">
                  <h4>
                    <span className="ssp-step">2</span>Check documents
                  </h4>

                  <button
                    type="button"
                    className="spg-button"
                    disabled={
                      Boolean(busy) ||
                      generating ||
                      !savedSelection.length ||
                      selectionChanged
                    }
                    onClick={runCheck}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    {busy === "check"
                      ? "Checking…"
                      : check
                        ? "Check again"
                        : "Check documents"}
                  </button>
                  {check && (
                    <>
                      <ul className="ssp-coverage">
                        {check.plan.map((entry) => {
                            const coverage = sectionCoverage(entry);
                            return (
                              <li
                                key={entry.key}
                                className={`ssp-cover-${coverage.state}`}
                              >
                                {coverage.state === "complete" ? (
                                  <CheckCircle2 size={16} aria-hidden="true" />
                                ) : coverage.state === "missing" ||
                                  coverage.state === "evidence" ? (
                                  <ShieldAlert size={16} aria-hidden="true" />
                                ) : (
                                  <CircleDashed size={16} aria-hidden="true" />
                                )}
                                <span>
                                  <strong>{entry.label}</strong>
                                  {entry.rft && (
                                    <small>{entry.rft.location} · {entry.rft.source}
                                      {entry.rft.applicability && ` · ${entry.rft.applicability}`}
                                    </small>
                                  )}
                                  <small>
                                    {coverage.label}
                                    {coverage.documents.length
                                      ? ` · ${coverage.documents
                                          .map((item) => item.name)
                                          .join(", ")}`
                                      : coverage.state === "missing"
                                        ? " · no tender text found"
                                        : ""}
                                  </small>
                                </span>
                              </li>
                            );
                          })}
                      </ul>
                      {checkFacts.length > 0 && (
                        <dl className="ssp-facts ssp-facts-inline">
                          {checkFacts.map((fact) => (
                            <div key={fact.key}>
                              <dt>{fact.label}</dt>
                              <dd>{fact.value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      <IssueList
                        issues={checkIssues}
                        empty="No issues found."
                      />
                      {check.structure_sources?.length > 0 && (
                        <SalesRftStructureCorrection
                          key={check.snapshot}
                          check={check}
                          disabled={Boolean(busy || generating || generateBlocked)}
                          onGenerate={generateWithStructure}
                        />
                      )}
                    </>
                  )}
                </section>
                <section className="ssp-card" aria-label="Technical Proposal folder">
                  <h4>Technical Proposal folder</h4>
                  <SalesProposalFolderSource quoteId={quoteId} disabled={Boolean(busy) || generating} />
                </section>
                <section className="ssp-card">
                  <h4>
                    <span className="ssp-step">3</span>Generate proposal
                  </h4>
                  <button
                    type="button"
                    className="spg-button spg-primary"
                    disabled={
                      Boolean(busy) ||
                      generating ||
                      !savedSelection.length ||
                      selectionChanged
                    }
                    onClick={generate}
                  >
                    <Sparkles size={15} aria-hidden="true" />
                    {generating
                      ? "Generating…"
                      : current
                        ? "Generate new version"
                        : "Generate proposal"}
                  </button>{" "}
                  <button
                    type="button"
                    className="spg-button"
                    disabled={
                      Boolean(busy) ||
                      generating ||
                      !savedSelection.length ||
                      selectionChanged
                    }
                    onClick={generateWithoutAi}
                  >
                    {busy === "generate-no-ai" ? "Starting…" : "Generate without AI"}
                  </button>
                  {generateBlocked && !generating && (
                    <p className="ssp-muted" role="note">
                      {generateBlocked}
                    </p>
                  )}
                </section>
              </div>
            </section>
          )}

          {current && sections.length > 0 && (
            <div className={`ssp-workbench ${previewOpen ? "ssp-workbench-preview" : ""}`}>
              <nav className="ssp-secnav" aria-label="Proposal sections">
                <ol>
                  {sections.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        className={item.key === section?.key ? "ssp-secnav-active" : ""}
                        aria-current={item.key === section?.key ? "true" : undefined}
                        onClick={() => {
                          setSelectedKey(item.key);
                          if (previewOpen && item.firstPage) setPreviewPage(item.firstPage);
                        }}
                      >
                        <span className={`ssp-dot ssp-dot-${states[item.key]}`} aria-hidden="true" />
                        <span className="ssp-secnav-title" style={{ paddingInlineStart: (item.depth - 1) * 10 }}>
                          {item.title}
                        </span>
                        <span className="ssp-sr-only">{SECTION_STATE_LABEL[states[item.key]]}</span>
                      </button>
                    </li>
                  ))}
                </ol>
                <p className="ssp-legend" aria-hidden="true">
                  <span>
                    <span className="ssp-dot ssp-dot-failed" />
                    Not drafted
                  </span>
                  <span>
                    <span className="ssp-dot ssp-dot-blocked" />
                    Fix
                  </span>
                  <span>
                    <span className="ssp-dot ssp-dot-review" />
                    Review
                  </span>
                  <span>
                    <span className="ssp-dot ssp-dot-approved" />
                    Approved
                  </span>
                </p>
              </nav>

              {section && (
                <article className="ssp-section-detail" aria-label={section.title}>
                  <header>
                    <div>
                      <small>
                        Section {sectionIndex + 1} of {sections.length} · {section.kindLabel}
                      </small>
                      <h4>{section.title}</h4>
                    </div>
                    <span className={`ssp-tag ssp-state-${states[section.key]}`}>
                      {SECTION_STATE_LABEL[states[section.key]]}
                    </span>
                  </header>
                  {states[section.key] === "failed" && (
                    <p className="ssp-muted">Not drafted.</p>
                  )}
                  {section.preview.length > 0 && (
                    <div className="ssp-draft">
                      {section.preview.map((text, index) => (
                        <p key={index}>{text}</p>
                      ))}
                      {section.paragraphs > section.preview.length && (
                        <p className="ssp-muted">
                          {section.paragraphs - section.preview.length} more paragraph
                          {section.paragraphs - section.preview.length === 1 ? "" : "s"} in the PDF.
                        </p>
                      )}
                    </div>
                  )}
                  <h5>Based on</h5>
                  {section.sources.length ? (
                    <ul className="ssp-documents">
                      {section.sources.map((name) => (
                        <li key={name}>
                          <FileText size={14} aria-hidden="true" />
                          <span>{name}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="ssp-muted">
                      {section.kind === "authored" ? "No tender source was cited." : section.kindLabel + "."}
                    </p>
                  )}
                  {(section.kind === "evidence" || evidenceKeys.has(section.key)) && (
                    <SalesProposalEvidence
                      key={section.key}
                      quoteId={quoteId}
                      section={section}
                      replaces={replacingKeys.has(section.key)}
                      disabled={generating}
                      onInclude={async (item) => {
                        const ready = await run(`include-${item.key}`, () => includeEvidence(quoteId, dealId, item.key, setNotice));
                        return Boolean(ready && await rebuild(item, note.trim() || "Company evidence updated", true));
                      }}
                    />
                  )}
                  <IssueList issues={{ blockers: section.blockers, checks: section.checks }} />
                  <label className="ssp-note">
                    Review note{" "}

                    <textarea
                      rows={2}
                      maxLength={500}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="For example: checked against the tender scope, or: use months instead of weeks"
                      disabled={generating}
                    />
                  </label>
                  <div className="ssp-actions">
                    {section.approved ? (
                      <button
                        type="button"
                        className="spg-button"
                        disabled={Boolean(busy) || generating || !note.trim()}
                        onClick={() => review(section, false)}
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Return for changes
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="spg-button spg-primary"
                        disabled={Boolean(busy) || generating || !note.trim()}
                        onClick={() => review(section, true)}
                      >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        Approve section
                      </button>
                    )}
                    {section.kind === "authored" && (
                      <button
                        type="button"
                        className="spg-button"
                        disabled={Boolean(busy) || generating || !note.trim()}
                        onClick={() => rebuild(section)}
                      >
                        <RefreshCw size={15} aria-hidden="true" />
                        Rewrite section
                      </button>
                    )}
                    {section.firstPage && (
                      <button type="button" className="spg-button" onClick={() => openPreview(section.firstPage)}>
                        <Eye size={15} aria-hidden="true" />
                        View {pageLabel(section.pages)}
                      </button>
                    )}
                    <span className="ssp-spacer" />
                    <button
                      type="button"
                      className="spg-button"
                      disabled={sectionIndex <= 0}
                      onClick={() => setSelectedKey(sections[sectionIndex - 1].key)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="spg-button"
                      disabled={sectionIndex >= sections.length - 1}
                      onClick={() => setSelectedKey(sections[sectionIndex + 1].key)}
                    >
                      Next
                    </button>
                  </div>
                  {!note.trim() && <p className="ssp-hint">Add a review note to approve, return or rewrite.</p>}
                </article>
              )}

              {previewOpen && (
                <aside className="ssp-side" aria-label="PDF preview">
                  <header>
                    <strong>Preview · v{version}</strong>
                    <button
                      type="button"
                      className="spg-icon-button"
                      aria-label="Close preview"
                      onClick={() => setPreviewOpen(false)}
                    >
                      <X size={16} />
                    </button>
                  </header>
                  {pdf.loading && (
                    <p className="ssp-muted" role="status">
                      <Loader2 size={16} className="ssp-spin" aria-hidden="true" /> Loading the PDF…
                    </p>
                  )}
                  {pdf.error && (
                    <p className="ssp-alert ssp-alert-error" role="alert">
                      {pdf.error}
                    </p>
                  )}
                  {pdf.url && (
                    <iframe
                      key={previewPage}
                      title={`Proposal PDF, version ${version}`}
                      src={`${pdf.url}#page=${previewPage}`}
                    />
                  )}
                </aside>
              )}
            </div>
          )}

          {(workspace?.history || []).length > 0 && (
            <details className="ssp-history">
              <summary>Version history ({workspace.history.length})</summary>
              <ol className="ssp-revisions">
                {workspace.history.slice(0, 8).map((item) => (
                  <li key={item.id}>
                    <strong>v{item.version}</strong>
                    <span>{formatDate(item.created_at)}</span>
                    <span>{item.reason}</span>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      )}
    </section>
  );
}

SalesStandardProposal.propTypes = {
  quoteId: PropTypes.string.isRequired,
  dealId: PropTypes.string.isRequired,
  onPrepared: PropTypes.func,
  onStateChange: PropTypes.func,
  command: PropTypes.object,
};
