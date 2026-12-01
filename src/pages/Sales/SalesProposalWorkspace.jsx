import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  MoreHorizontal,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import SalesProposalDocumentDialog from "./SalesProposalDocumentDialog";
import SalesProposalPreparation from "./SalesProposalPreparation";
import SalesTechnicalProposalBuilder from "./SalesTechnicalProposalBuilder";
import { proposalNextAction } from "./proposalNextAction";
import useTechnicalProposalStatus from "./useTechnicalProposalStatus";
import {
  NextActionButton,
  NextActionCard,
  ProposalDocuments,
  ProposalFacts,
  ProposalStageTracker,
  proposalDealId,
  proposalPreviewUrl,
  useProposalDocuments,
} from "./SalesProposalParts";
import {
  proposalApproved,
  proposalBucket,
  proposalChecklist,
  proposalClient,
  proposalCode,
  proposalDate,
  proposalRevision,
  proposalStatus,
  proposalSubmitted,
  proposalTitle,
} from "./salesProposalRegister";
import { reviewDate } from "./salesProposalReview";
import "./SalesProposalPreview.css";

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

export function ProposalStatus({ record }) {
  return (
    <span
      className={`spg-status spg-status-${proposalBucket(record)}`}
      title={`Proposal status: ${String(record.status || "").replace(/_/g, " ")}`}
    >
      {proposalStatus(record)}
    </span>
  );
}
ProposalStatus.propTypes = { record: PropTypes.object.isRequired };

export function proposalTabKey(event, values, current, select) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index = values.indexOf(current);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? values.length - 1
        : (index + (event.key === "ArrowRight" ? 1 : -1) + values.length) %
          values.length;
  select(values[next]);
  event.currentTarget.parentElement
    .querySelectorAll('[role="tab"]')
    [next]?.focus();
}

export function ProposalIdentity({ record, as: Heading = "h2" }) {
  const dealId = proposalDealId(record);
  return (
    <div className="spg-identity">
      <div>
        {dealId ? (
          <Link
            to={`/sales/opportunities?record=${encodeURIComponent(dealId)}`}
            title="Open the opportunity"
          >
            {proposalCode(record)}
            <ExternalLink size={13} />
          </Link>
        ) : (
          <strong>{proposalCode(record)}</strong>
        )}
        <span className="spg-revision">{proposalRevision(record)}</span>
      </div>
      <Heading title={proposalTitle(record)}>{proposalTitle(record)}</Heading>
      <p>{proposalClient(record)}</p>
    </div>
  );
}
ProposalIdentity.propTypes = {
  record: PropTypes.object.isRequired,
  as: PropTypes.string,
};

export function ProposalPanelState({
  loading,
  error,
  onRetry,
  empty = "Select a proposal",
  hint = "Select a row to see its stage, next step and documents.",
}) {
  return (
    <div className="spg-panel-state">
      {loading ? (
        <RefreshCw className="spg-spin" size={28} />
      ) : error ? (
        <AlertCircle size={28} />
      ) : (
        <FileText size={28} />
      )}
      <h2>
        {loading ? "Loading proposal…" : error ? "Proposal unavailable" : empty}
      </h2>
      <p>
        {error ||
          (loading
            ? "Loading the selected proposal and its current details."
            : hint)}
      </p>
      {error && (
        <button type="button" className="spg-button" onClick={onRetry}>
          Retry proposal
        </button>
      )}
    </div>
  );
}
ProposalPanelState.propTypes = {
  loading: PropTypes.bool,
  error: PropTypes.string,
  onRetry: PropTypes.func,
  empty: PropTypes.string,
  hint: PropTypes.string,
};

const TABS = [
  ["overview", "Overview"],
  ["write", "Write"],
  ["review", "Review"],
  ["submit", "Submit"],
];
const TAB_KEYS = TABS.map(([key]) => key);
const formatTimestamp = (value) => (value ? reviewDate(value) : "Not recorded");

// Side drawer for secondary tasks. Content stays mounted while hidden so unsaved input survives.
function Drawer({ title, open, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    ref.current?.querySelector("button")?.focus();
    const escape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      previous?.focus?.();
    };
  }, [open, onClose]);
  return (
    <div
      className="spg-drawer-layer"
      hidden={!open}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="spg-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
      >
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="spg-icon-button"
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <div className="spg-drawer-body">{children}</div>
      </aside>
    </div>
  );
}
Drawer.propTypes = {
  title: PropTypes.string.isRequired,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};

function Workspace({
  record,
  actions,
  onAction,
  onEdit,
  locked,
  onOpenFullRecord,
  onRefresh,
  onPrepared,
}) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = TAB_KEYS.includes(params.get("tab"))
    ? params.get("tab")
    : "overview";
  const setTab = useCallback(
    (value) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("tab", value);
          next.delete("focus");
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  // The builder mounts the first time Write opens; until then a light status fetch drives the
  // stage, the next step and the facts. Once mounted, the builder's own state takes over.
  const [builderState, setBuilderState] = useState(null); // { builder, status, facts, starting }
  const [builderMounted, setBuilderMounted] = useState(tab === "write");
  useEffect(() => {
    if (tab === "write") setBuilderMounted(true);
  }, [tab]);
  const light = useTechnicalProposalStatus(String(record.id), {
    enabled: !builderMounted,
  });
  const technical = builderState || light;
  const [command, setCommand] = useState(null);
  const [planningOpen, setPlanningOpen] = useState(false);
  const [planningMounted, setPlanningMounted] = useState(false);
  useEffect(() => {
    if (planningOpen) setPlanningMounted(true);
  }, [planningOpen]);
  const [documentDialog, setDocumentDialog] = useState(false);
  const commandId = useRef(0);
  const docs = useProposalDocuments(record);
  const dealId = String(proposalDealId(record) || "");
  const next = proposalNextAction({
    record,
    actions,
    technical: technical?.status || null,
  });
  const send = useCallback(
    (name, focus) => setCommand({ id: ++commandId.current, name, focus }),
    [],
  );

  // A deep link such as ?tab=write&focus=next-unapproved becomes one builder command.
  const focus = params.get("focus");
  useEffect(() => {
    if (!focus || tab !== "write") return;
    send(focus === "sources" ? "sources" : "focus", focus);
    setParams(
      (previous) => {
        const nextParams = new URLSearchParams(previous);
        nextParams.delete("focus");
        return nextParams;
      },
      { replace: true },
    );
  }, [focus, tab, send, setParams]);

  const run = (action) => {
    const target = action.target;
    if (target.startsWith("action:")) return onAction(target.slice(7));
    if (target.startsWith("tab:")) return setTab(target.slice(4));
    if (target === "generate" && !builderMounted) return light.generate();
    // Section review happens next to the PDF: open Preview & comment on the Section review tab.
    if (target.startsWith("section:"))
      return navigate(
        `${proposalPreviewUrl(record)}?panel=sections&focus=${encodeURIComponent(target.slice(8))}`,
      );
    setTab("write");
    if (target === "generate") send("generate");
    else if (target === "choose-sources") send("sources");
    else if (target.startsWith("section:")) send("focus", target.slice(8));
  };
  const approveAction = actions.find(
    (action) => action.id === "approve_proposal",
  );
  const submitAction = proposalApproved(record)
    ? actions.find((action) => action.id === "submit_proposal")
    : null;
  const checklist = proposalChecklist(record);
  const approvalHistory = Array.isArray(record.approval_history)
    ? record.approval_history
    : [];
  const openComments = docs.review?.counts?.open || 0;
  const writeIssues = technical?.status
    ? technical.status.blockers + technical.status.system
    : 0;
  const closePlanning = useCallback(() => setPlanningOpen(false), []);

  return (
    <>
      <header className="spg-full-header">
        <div className="spg-full-top">
          <ProposalIdentity record={record} />
          <span className="spg-full-spacer" />
          <ProposalMenu
            label="More proposal actions"
            icon={MoreHorizontal}
            className="spg-icon-menu"
          >
            <button type="button" onClick={onEdit} disabled={locked}>
              Edit details
            </button>
            {dealId && (
              <button type="button" onClick={() => setPlanningOpen(true)}>
                Planning sources
              </button>
            )}
            <button type="button" onClick={onOpenFullRecord}>
              Full record
            </button>
            <button
              type="button"
              onClick={() => {
                onRefresh();
                docs.reload();
                if (!builderMounted) light.reload();
              }}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </ProposalMenu>
          {/* On Overview the next-step card carries the action, so the header does not repeat it. */}
          {tab !== "overview" && (
            <NextActionButton
              next={next}
              running={Boolean(technical?.starting)}
              onRun={run}
            />
          )}
        </div>
        <ProposalStageTracker record={record} technical={technical?.status} />
        <div
          className="spg-workspace-tabs"
          role="tablist"
          aria-label="Proposal sections"
        >
          {TABS.map(([key, name]) => (
            <button
              key={key}
              id={`spg-tab-${key}`}
              type="button"
              role="tab"
              aria-controls={`spg-panel-${key}`}
              aria-selected={tab === key}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => setTab(key)}
              onKeyDown={(event) =>
                proposalTabKey(event, TAB_KEYS, tab, setTab)
              }
            >
              {name}
              {key === "write" && writeIssues > 0 && (
                <span
                  className="spg-tab-count"
                  aria-label={`${writeIssues} issues`}
                >
                  {writeIssues}
                </span>
              )}
              {key === "review" && openComments > 0 && (
                <span
                  className="spg-tab-count spg-tab-count-info"
                  aria-label={`${openComments} open comments`}
                >
                  {openComments}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <div
        className={`spg-full-content ${tab === "write" ? "spg-full-content-write" : ""}`}
        id={`spg-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`spg-tab-${tab}`}
      >
        {tab === "overview" && (
          <div className="spg-overview">
            {!builderMounted && light.loading && !light.status ? (
              <p className="spg-muted" role="status">
                Checking the next step…
              </p>
            ) : (
              <NextActionCard
                next={next}
                running={Boolean(technical?.starting)}
                error={builderMounted ? "" : light.error}
                onRun={run}
              />
            )}
            <section>
              <div className="spg-section-heading">
                <h3>Proposal details</h3>
              </div>
              <ProposalFacts record={record} facts={technical?.facts || []} />
            </section>
            <ProposalDocuments
              record={record}
              docs={docs}
              mode="full"
              onAddRevision={() => setDocumentDialog(true)}
            />
            {dealId && (
              <section className="spg-optional">
                <div>
                  <h3>
                    Planning sources <small>Optional</small>
                  </h3>

                </div>
                <button
                  type="button"
                  className="spg-button"
                  onClick={() => setPlanningOpen(true)}
                >
                  Open planning sources
                </button>
              </section>
            )}
          </div>
        )}

        {/* Once opened, the builder stays mounted so unsaved review notes survive tab switches. */}
        <div hidden={tab !== "write"} className="spg-write">
          {builderMounted && (
            <SalesTechnicalProposalBuilder
              quoteId={String(record.id)}
              dealId={dealId}
              onPrepared={onPrepared}
              onStateChange={setBuilderState}
              command={command}
            />
          )}
        </div>

        {tab === "review" && (
          <div className="spg-overview">
            <section className="spg-checklist">
              <div className="spg-section-heading">
                <h3>Approval checklist</h3>
              </div>
              {checklist.map((item) => (
                <div
                  key={item.label}
                  className={`spg-checklist-row ${item.complete ? "spg-check-complete" : ""}`}
                >
                  <span>{item.label}</span>
                  <span>
                    {item.complete ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <Clock size={18} />
                    )}
                    {item.complete ? "Recorded" : "Not complete"}
                  </span>
                </div>
              ))}
            </section>
            {technical?.status?.total > 0 && (
              <section className="spg-checklist">
                <div className="spg-section-heading">
                  <h3>Technical sections</h3>
                  <button
                    type="button"
                    onClick={() => run({ target: "section:next-unapproved" })}
                  >
                    Open sections
                  </button>
                </div>
                <div
                  className={`spg-checklist-row ${technical.status.approved === technical.status.total ? "spg-check-complete" : ""}`}
                >
                  <span>
                    {technical.status.approved} of {technical.status.total}{" "}
                    sections approved
                  </span>
                  <span>
                    {technical.status.approved === technical.status.total ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <Clock size={18} />
                    )}
                    {technical.status.approved === technical.status.total
                      ? "Complete"
                      : "In progress"}
                  </span>
                </div>
              </section>
            )}
            <section>
              <div className="spg-section-heading">
                <h3>Review comments</h3>
                <Link to={proposalPreviewUrl(record)}>
                  Preview &amp; comment
                </Link>
              </div>
              <p className="spg-muted">
                {docs.reviewDocument
                  ? openComments
                    ? `${openComments} open ${openComments === 1 ? "comment" : "comments"} on ${docs.reviewDocument.name}.`
                    : "No open comments."
                  : "No review PDF is selected yet."}{" "}
                Comments are internal feedback and do not grant approval.
              </p>
            </section>
            <section className="spg-approval-summary">
              <ShieldCheck size={25} />
              <div>
                <h3>Proposal approval</h3>
                <p>
                  {proposalApproved(record)
                    ? `Approved ${formatTimestamp(record.approved_at)}.`
                    : " "}
                </p>
              </div>
              {approveAction && !proposalApproved(record) && (
                <button
                  type="button"
                  className="spg-button spg-primary"
                  onClick={() => onAction(approveAction.id)}
                >
                  Approve proposal
                </button>
              )}
            </section>
            {approvalHistory.length ? (
              <ol className="spg-approval-history">
                {approvalHistory.map((entry, index) => (
                  <li key={`${entry.at || ""}-${index}`}>
                    <CheckCircle2 size={18} />
                    <div>
                      <strong>
                        {String(entry.decision || "Decision recorded").replace(
                          /_/g,
                          " ",
                        )}
                      </strong>
                      <span>{formatTimestamp(entry.at)}</span>
                      {entry.actor && <span>{entry.actor}</span>}
                      {entry.comment && <p>{entry.comment}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="spg-empty-note">No approval history is recorded.</p>
            )}
          </div>
        )}

        {tab === "submit" && (
          <div className="spg-overview">
            <section>
              <div className="spg-section-heading">
                <h3>What will be sent</h3>
              </div>
              {docs.reviewDocument ? (
                <div className="spg-doc-row">
                  <span className="spg-file-icon spg-file-pdf">PDF</span>
                  <span className="spg-doc-name">
                    <strong>{docs.reviewDocument.name}</strong>
                    <small>
                      PDF v
                      {String(docs.reviewDocument.revision).padStart(2, "0")}
                    </small>
                  </span>
                  <span className="spg-doc-actions">
                    <Link
                      className="spg-button"
                      to={proposalPreviewUrl(record)}
                    >
                      <FileText size={15} />
                      Preview
                    </Link>
                  </span>
                </div>
              ) : (
                <p className="spg-empty-note">
                  No review PDF is selected. Add one on the Overview tab.
                </p>
              )}
            </section>
            <section>
              <h3>Client submission</h3>
              <dl className="spg-facts">
                <div>
                  <dt>Recipient</dt>
                  <dd>{record.submission_recipient || "Not recorded"}</dd>
                </div>
                <div>
                  <dt>Sent</dt>
                  <dd>{formatTimestamp(record.sent_date)}</dd>
                </div>
                <div>
                  <dt>Valid until</dt>
                  <dd>{proposalDate(record.valid_until)}</dd>
                </div>
                <div>
                  <dt>Sent version</dt>
                  <dd>
                    {record.submitted_version_hash
                      ? "Snapshot recorded"
                      : "Not recorded"}
                  </dd>
                </div>
              </dl>
              {record.submission_evidence && (
                <div className="spg-evidence">
                  <h3>Submission evidence</h3>
                  <p>{record.submission_evidence}</p>
                </div>
              )}
            </section>
            {proposalSubmitted(record) ? (
              <div className="spg-success">
                <CheckCircle2 size={18} />
                This proposal has a recorded client submission.
              </div>
            ) : !proposalApproved(record) ? (
              <div className="spg-notice">
                <AlertCircle size={18} />
                Approve the proposal first. Submission becomes available after
                approval.
              </div>
            ) : null}
            {submitAction && (
              <button
                type="button"
                className="spg-button spg-primary spg-align-start"
                onClick={() => onAction(submitAction.id)}
              >
                Submit to client
              </button>
            )}
          </div>
        )}
      </div>

      {planningMounted && (
        <Drawer
          title="Planning sources"
          open={planningOpen}
          onClose={closePlanning}
        >
          <SalesProposalPreparation
            quoteId={String(record.id)}
            dealId={dealId}
            onPrepared={onPrepared}
          />
        </Drawer>
      )}
      <SalesProposalDocumentDialog
        key={record.id}
        open={documentDialog}
        quote={docs.review?.quote}
        currentDocument={docs.reviewDocument}
        canBind={docs.review?.capabilities.can_bind === true}
        onClose={() => setDocumentDialog(false)}
        onBound={() => {
          setDocumentDialog(false);
          docs.reload();
        }}
        onRefresh={docs.reload}
      />
    </>
  );
}
Workspace.propTypes = {
  record: PropTypes.object.isRequired,
  actions: PropTypes.array.isRequired,
  onAction: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  locked: PropTypes.bool.isRequired,
  onOpenFullRecord: PropTypes.func.isRequired,
  onRefresh: PropTypes.func.isRequired,
  onPrepared: PropTypes.func.isRequired,
};

export default function SalesProposalWorkspace({
  record,
  loading,
  error,
  onRetry,
  ...props
}) {
  return (
    <aside
      className="spg-workspace"
      aria-label="Selected proposal"
      aria-busy={loading}
    >
      {loading || error || !record?.status ? (
        <ProposalPanelState
          loading={loading || (!error && Boolean(record))}
          error={error}
          onRetry={onRetry}
        />
      ) : (
        <Workspace key={record.id} record={record} {...props} />
      )}
    </aside>
  );
}
SalesProposalWorkspace.propTypes = {
  record: PropTypes.object,
  loading: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onRetry: PropTypes.func.isRequired,
};
