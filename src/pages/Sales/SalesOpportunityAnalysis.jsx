import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  HelpCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import salesService from "../../services/sales.service";
import { validateAnalysis, analysisProgress } from "./salesOpportunityAnalysis";
import {
  buildAnalysisContent,
  decisionSteps,
  linkedProposal,
} from "./salesAnalysisContent";
import { assessmentCitations } from "./salesAnalysisCitations";
import { noGoBrief } from "./salesDecisionBrief";
import SalesOpportunityFilePreview from "./SalesOpportunityFilePreview";
import "./SalesOpportunityAnalysis.css";

const TABS = [
  "Assessment",
  "Opportunity Summary",
  "Clarifications",
  "Correspondence",
];
const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
const values = (rows) =>
  asList(rows)
    .map((row) => (typeof row === "string" ? row : row?.value || row?.finding))
    .filter(Boolean);
const isMissing = (value) =>
  !value ||
  /^(unknown|not provided|not available|further client clarification required)$/i.test(
    String(value).trim(),
  );
const decisionLabel = (value) =>
  ({
    go: "GO",
    bid: "GO",
    no_go: "NO-GO",
    no_bid: "NO-GO",
    conditional_go: "CONDITIONAL GO",
    conditional_bid: "CONDITIONAL GO",
    insufficient_evidence: "INSUFFICIENT EVIDENCE",
  })[String(value || "").toLowerCase()] || "INSUFFICIENT EVIDENCE";

const firstFact = (facts, key) => values(facts[key])[0] || "";
const TYPE_LABELS = {
  eoi: "EOI",
  eio: "EOI",
  rfq: "RFQ",
  tender: "Tender",
  budgetary: "Budgetary",
  technical: "Technical",
  commercial: "Commercial",
  techno_commercial: "Techno-commercial",
  direct_enquiry: "Direct enquiry",
  other: "Other",
};
const areaId = (title) =>
  `soa-area-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
// Scroll only the panel's own scroll area. scrollIntoView would also move containers with
// hidden overflow, shifting the whole app layout and leaving a blank strip.
const scrollWithinPanel = (element) => {
  if (!element) return;
  const scrollable = (node) =>
    /(auto|scroll)/.test(getComputedStyle(node).overflowY) &&
    node.scrollHeight > node.clientHeight;
  let parent = element.parentElement;
  while (parent && parent !== document.body && !scrollable(parent))
    parent = parent.parentElement;
  if (parent && parent !== document.body) {
    const top =
      element.getBoundingClientRect().top -
      parent.getBoundingClientRect().top +
      parent.scrollTop -
      8;
    parent.scrollTo({ top, behavior: "smooth" });
  } else if (
    !/hidden|clip/.test(getComputedStyle(document.body).overflowY) &&
    !/hidden|clip/.test(getComputedStyle(document.documentElement).overflowY)
  ) {
    window.scrollTo({
      top: element.getBoundingClientRect().top + window.scrollY - 8,
      behavior: "smooth",
    });
  }
};

export default function SalesOpportunityAnalysis({ record, onAction }) {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const navigate = useNavigate();
  const [tab, setTab] = useState(TABS[0]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [letters, setLetters] = useState([]);
  const [letterMessage, setLetterMessage] = useState("");
  const [previewSource, setPreviewSource] = useState(null);
  const [openAreas, setOpenAreas] = useState({});
  // A scorecard tile or a next step opens its detail section and scrolls to it.
  const openArea = (title) => {
    setTab("Assessment");
    setOpenAreas((current) => ({ ...current, [title]: true }));
    requestAnimationFrame(() =>
      scrollWithinPanel(document.getElementById(areaId(title))),
    );
  };

  useEffect(() => {
    let cancelled = false;
    let timer;
    const load = async () => {
      try {
        let response = validateAnalysis(
          await salesService.getOpportunityAnalysis(record.id),
          record.id,
        );
        if (response.status === "not_started" || response.stale) {
          response = validateAnalysis(
            await salesService.startOpportunityAnalysis(record.id, false),
            record.id,
          );
        }
        if (cancelled) return;
        setData(response);
        setLoadError("");
        // Poll only while the analysis runs; Refresh briefing checks again later.
        if (["queued", "running"].includes(response.status))
          timer = setTimeout(load, 8000);
      } catch {
        if (!cancelled) {
          setLoadError(
            "Analysis status could not be loaded. Retrying automatically; use Refresh briefing to retry now.",
          );
          timer = setTimeout(load, 30000);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [record.id, refreshKey]);

  const progress = analysisProgress(data?.counts);
  const evaluation = data?.result?.manager_review?.tender_evaluation || {};
  const hasEvaluation = Object.keys(evaluation).length > 0;
  const summary = evaluation.opportunity_summary || {};
  const facts = summary.project_facts || {};
  const sourceDocuments = evaluation.source_documents || {};
  const content = buildAnalysisContent(record, evaluation);
  const officialDecision =
    { bid: "GO", conditional_bid: "CONDITIONAL GO", no_bid: "NO-GO" }[
      record.bid_decision
    ] || "";
  // Without an evaluation yet, say so; "insufficient evidence" is a verdict.
  const pending =
    !hasEvaluation && (!data || ["queued", "running"].includes(data.status));
  const recommendation =
    officialDecision ||
    (hasEvaluation
      ? decisionLabel(evaluation.decision?.recommendation)
      : pending
        ? "ANALYSIS IN PROGRESS"
        : "INSUFFICIENT EVIDENCE");
  const client = isMissing(summary.client_name)
    ? record.client_name
    : summary.client_name;
  const opportunity = isMissing(summary.project_name)
    ? record.deal_name
    : summary.project_name;
  // After a Go, an existing linked proposal is always offered. Otherwise the
  // request type decides (backend request_routing): proposal, quotation, EOI
  // letter, information response or prequalification.
  const opportunityType = String(record.opportunity_type || "").toLowerCase();
  const proposalQuote = linkedProposal(record);
  const workflow = proposalQuote
    ? "proposal"
    : record.request_routing?.workflow ||
      (opportunityType && !["eoi", "eio"].includes(opportunityType) ? "proposal" : "eoi_letter");
  const proposalPath =
    ["GO", "CONDITIONAL GO"].includes(officialDecision) && ["proposal", "quotation"].includes(workflow);
  const openProposal = () =>
    navigate(
      proposalQuote
        ? `/sales/proposals?record=${encodeURIComponent(proposalQuote.id)}&tab=write`
        : "/sales/proposals",
    );
  const scope = firstFact(facts, "scope");
  const canDecide = ["lead", "qualified"].includes(record.stage);
  // Next steps come from what is actually open in this tender, not a fixed list.
  const steps = decisionSteps({
    evaluation,
    deadline: content.deadline,
    decision: officialDecision,
    proposalPath,
    proposalQuote,
    workflow,
    canDecide,
    decideLabel:
      record.stage === "lead" ? "Continue qualification" : "Record decision",
  });
  const inventory = asList(evaluation.source_inventory);
  const filesRead = inventory.filter((item) => item.status === "ready").length;
  const areaStatus = Object.fromEntries(
    asList(content.scorecard).map((area) => [area.section, area]),
  );

  useEffect(() => {
    if (tab !== "Correspondence" || !officialDecision) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await salesService.getLetters(record.id);
        if (!cancelled)
          setLetters(
            Array.isArray(response) ? response : asList(response?.results),
          );
      } catch {
        if (!cancelled) setLetters([]);
      }
    };
    load();
    const timer = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [tab, officialDecision, record.id, refreshKey]);
  const letterType = officialDecision === "NO-GO" ? "regret" : "eoi";
  const savedLetter = [...letters]
    .filter(
      (letter) =>
        letter.status !== "archived" &&
        (letterType === "regret"
          ? String(letter.letter_type || "").startsWith("regret")
          : letter.letter_type === "eoi"),
    )
    .sort((left, right) =>
      String(right.created_at || "").localeCompare(
        String(left.created_at || ""),
      ),
    )[0];

  const openDecision = () => {
    if (record.stage === "qualified") onAction?.("bid_decision");
    else if (record.stage === "lead") onAction?.("qualify");
  };

  const refreshAnalysis = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      // Reads only new or changed files; otherwise refreshes the decision.
      const response = validateAnalysis(
        await salesService.startOpportunityAnalysis(record.id, true),
        record.id,
      );
      setData(response);
      setLoadError("");
    } catch {
      setLoadError(
        "The analysis refresh could not be requested. Try again shortly.",
      );
    } finally {
      setRefreshing(false);
    }
    setRefreshKey((value) => value + 1);
  };
  const copyLetter = async () => {
    if (!savedLetter?.body || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(
        [savedLetter.subject, savedLetter.body].filter(Boolean).join("\n\n"),
      );
      setLetterMessage("Letter copied.");
    } catch {
      setLetterMessage("Copy could not be completed.");
    }
  };
  const downloadLetter = async () => {
    if (!savedLetter?.id) return;
    try {
      const { blob, filename } = await salesService.downloadLetterPdf(
        record.id,
        savedLetter.id,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        filename ||
        (record.deal_code || "opportunity") + "-" + letterType + ".pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setLetterMessage("Letter downloaded.");
    } catch {
      setLetterMessage("Download could not be completed.");
    }
  };

  const matchingRationale =
    hasEvaluation &&
    decisionLabel(evaluation.decision?.recommendation) === officialDecision
      ? evaluation.decision?.decision_rationale
      : "";
  const decisionJustification =
    record.bid_decision_reason ||
    matchingRationale ||
    (officialDecision === "NO-GO"
      ? "The recorded No-Go decision requires a reason that matches the selected regret template."
      : officialDecision === "CONDITIONAL GO"
        ? "Specialist capacity and commercial terms remain conditions of the recorded pursuit decision."
        : officialDecision === "GO"
          ? "The opportunity has a recorded Go decision."
          : "The advisory assessment supports an internal Go / No-Go decision before client correspondence.");
  const noGoRecommendation =
    officialDecision === "NO-GO"
      ? noGoBrief(record.bid_decision_reason, scope)
      : null;
  const correspondenceDescription = proposalPath
    ? "Continue in the technical proposal. An Expression of Interest can still be prepared with the approved Rejlers template."
    : officialDecision === "GO"
      ? "Prepare an Expression of Interest using the approved Rejlers template."
      : officialDecision === "CONDITIONAL GO"
        ? "Prepare an Expression of Interest after the pursuit conditions are reviewed."
        : officialDecision === "NO-GO"
          ? "Prepare a regret response using the approved reason-specific template."
          : "Record the Go / No-Go decision before preparing client correspondence.";

  // One plain reason line; tender text is shown separately and cut at a word boundary.
  const reason =
    pending && !officialDecision
      ? "The tender documents are being read. The recommendation appears here when the analysis completes."
      : officialDecision
        ? decisionJustification
        : !hasEvaluation
          ? "Review the tender and internal bid position before committing. Confirm the key scope and commercial requirements before recording a decision."
          : evaluation.decision?.decision_rationale ||
            "Review capability, resources, schedule and commercial terms before deciding.";
  const deadline = content.deadline;
  const runStep = (action) => {
    if (action.type === "tab") setTab(action.tab);
    else if (action.type === "section") openArea(action.section);
    else if (action.type === "refresh") refreshAnalysis();
    else if (action.type === "decision") openDecision();
    else if (action.type === "proposal") openProposal();
    else if (action.type === "letter") onAction?.("prepare_letter_eoi");
  };
  // The evidence table that belongs under each assessment area.
  const areaEvidence = {
    "Scope vs. Capabilities": "capability",
    "Resource Requirements": "resources",
    "Commercial Attractiveness": "commercial",
  };

  const tenderBasis = (keys) => {
    const citations = assessmentCitations(facts, sourceDocuments, keys);
    if (!citations.length) return null;
    return (
      <div className="soa-ref-citations">
        <span>Sources</span>
        {citations.map((citation, index) => {
          const canOpen =
            citation.page &&
            citation.fileId &&
            citation.folder &&
            /\.pdf$/i.test(citation.name) &&
            ["radai", "sharepoint"].includes(citation.provider);
          const sourceLabel = `${citation.name} · ${citation.location}`;
          const label = citation.page
            ? `Page ${citation.page}`
            : citation.location;
          return canOpen ? (
            <button
              type="button"
              key={`${sourceLabel}:${index}`}
              title={`Open ${sourceLabel}`}
              aria-label={`Open ${sourceLabel}`}
              onClick={() => setPreviewSource(citation)}
            >
              {label}
            </button>
          ) : (
            <span
              className="soa-ref-citation-text"
              key={`${sourceLabel}:${index}`}
              title={sourceLabel}
            >
              <span aria-hidden="true">{label}</span>
              <span className="sr-only">{sourceLabel}</span>
            </span>
          );
        })}
      </div>
    );
  };
  const sectionSources = {
    "Scope vs. Capabilities": [
      "scope",
      "technologies",
      "disciplines",
      "deliverables",
    ],
    "Strategic Fit": ["client", "project_name", "locations"],
    "Resource Requirements": ["disciplines", "locations", "timeline"],
    "Execution & Schedule Risk": ["key_risks", "timeline", "technologies"],
    "Commercial Attractiveness": [
      "commercial_model",
      "payment_terms",
      "contract_type",
    ],
    "Schedule Feasibility": ["timeline", "submission_details"],
  };

  // Evidence tables, each shown inside its assessment area.
  const evidenceBlocks = {
    capability: content.capability && (
      <section
        className="soa-ref-content soa-capability"
        aria-labelledby="soa-capability-title"
      >
        <h3 id="soa-capability-title">
          Company Evidence for Tender Requirements
        </h3>
        <p className="soa-capability-summary">{content.capability.summary}</p>
        <p className="soa-capability-note">{content.capability.note}</p>
        {content.capability.libraryNote && (
          <p className="soa-capability-note">
            {content.capability.libraryNote}
          </p>
        )}
        <div className="soa-summary-table-wrap">
          <table className="soa-summary-table">
            <thead>
              <tr>
                <th scope="col">Tender requirement</th>
                <th scope="col">Company evidence</th>
              </tr>
            </thead>
            <tbody>
              {content.capability.rows.map((row) => (
                <tr key={row.requirement}>
                  <th scope="row">
                    {row.requirement}
                    {row.tender && (
                      <small className="soa-capability-source">
                        {row.tender}
                      </small>
                    )}
                  </th>
                  <td>
                    <strong
                      className={`soa-capability-status soa-capability-${row.tone}`}
                    >
                      {row.label}
                    </strong>
                    {row.evidence && (
                      <small className="soa-capability-source">
                        {row.evidence}
                      </small>
                    )}
                    {row.quote && <q>{row.quote}</q>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    ),
    resources: content.resources && (
      <section
        className="soa-ref-content soa-capability"
        aria-labelledby="soa-resources-title"
      >
        <h3 id="soa-resources-title">Disciplines and Resource Availability</h3>
        <p className="soa-capability-summary">{content.resources.summary}</p>
        <p className="soa-capability-note">{content.resources.availability}</p>
        <p className="soa-capability-note">{content.resources.note}</p>
        {content.resources.rows.length > 0 && (
          <div className="soa-summary-table-wrap">
            <table className="soa-summary-table">
              <thead>
                <tr>
                  <th scope="col">Tender discipline</th>
                  <th scope="col">Discipline capability</th>
                </tr>
              </thead>
              <tbody>
                {content.resources.rows.map((row) => (
                  <tr key={row.requirement}>
                    <th scope="row">
                      {row.requirement}
                      {row.tender && (
                        <small className="soa-capability-source">
                          {row.tender}
                        </small>
                      )}
                    </th>
                    <td>
                      <strong
                        className={`soa-capability-status soa-capability-${row.tone}`}
                      >
                        {row.label}
                      </strong>
                      <small className="soa-capability-source">
                        {row.detail}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    ),
    commercial: content.commercial && (
      <section
        className="soa-ref-content soa-capability"
        aria-labelledby="soa-commercial-title"
      >
        <h3 id="soa-commercial-title">
          Commercial Terms Against Approved Criteria
        </h3>
        <p className="soa-capability-summary">{content.commercial.summary}</p>
        <p className="soa-capability-note">{content.commercial.note}</p>
        <div className="soa-summary-table-wrap">
          <table className="soa-summary-table">
            <thead>
              <tr>
                <th scope="col">Commercial term</th>
                <th scope="col">Assessment</th>
              </tr>
            </thead>
            <tbody>
              {content.commercial.rows.map((row) => (
                <tr key={row.term}>
                  <th scope="row">{row.label}</th>
                  <td>
                    <strong
                      className={`soa-capability-status soa-capability-${row.tone}`}
                    >
                      {row.statusLabel}
                    </strong>
                    <small className="soa-capability-source">
                      {row.reason}
                    </small>
                    <small className="soa-capability-source">
                      Criterion: {row.criterion}
                      {row.limit && ` · ${row.limit}`}
                    </small>
                    {row.tender.map((item) => (
                      <span
                        key={`${item.value}-${item.source}`}
                        className="soa-commercial-evidence"
                      >
                        <small className="soa-capability-source">
                          Tender: {item.value} · {item.source}
                        </small>
                        <q>{item.quote}</q>
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    ),
  };

  return (
    <section
      className="soa soa-Radai soa-reference"
      aria-label="Management opportunity briefing"
    >
      <header className="soa-ref-header">
        <span className="soa-ref-mark" aria-hidden="true">
          <Sparkles size={19} />
        </span>
        <div className="soa-ref-heading">
          <h2>Opportunity Analysis</h2>
          <p>
            {client || "Opportunity review"} ·{" "}
            {opportunity || "New opportunity"}
          </p>
        </div>
        <div className="soa-ref-tools">
          <button
            type="button"
            aria-label="Refresh briefing"
            title="Check for new files and refresh the recommendation"
            onClick={refreshAnalysis}
            disabled={refreshing}
            aria-busy={refreshing}
          >
            <RefreshCw
              size={15}
              className={refreshing ? "soa-spin" : undefined}
            />
          </button>
        </div>
      </header>
      <nav className="soa-ref-tabs" aria-label="Management briefing">
        {TABS.map((item) => (
          <button
            type="button"
            key={item}
            aria-current={tab === item ? "page" : undefined}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </nav>

      {loadError && <p role="alert">{loadError}</p>}
      {data && ["queued", "running"].includes(data.status) && (
        <section className="soa-ref-progress">
          <div className="soa-progress-header">
            <span className="soa-progress-label">
              {data.status === "queued"
                ? "Analysis queued"
                : "Analyzing documents"}
            </span>
            <span className="soa-progress-pct">{progress.percent}%</span>
          </div>
          <div className="soa-progress-track">
            <div
              className="soa-progress-fill"
              style={{
                width: `${progress.percent}%`,
              }}
            />
          </div>
          <p className="soa-progress-detail">
            {progress.total
              ? `${progress.processed} of ${progress.total} sources processed${progress.partial ? `; ${progress.partial} partial` : ""}${progress.failed ? `; ${progress.failed} unreadable` : ""}`
              : "Waiting for source inventory..."}
            {data.status === "queued" &&
              " Waiting for the background worker. If this persists, use Refresh briefing to request dispatch again."}
          </p>
          <button
            type="button"
            className="soa-progress-refresh"
            aria-label="Refresh analysis status"
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            <RefreshCw size={14} className="soa-spin" />
          </button>
        </section>
      )}
      {tab === "Assessment" && (
        <div className="soa-ref-assessment">
          <section
            className={
              "soa-ref-recommendation soa-ref-" +
              recommendation.toLowerCase().replaceAll(" ", "_")
            }
            aria-labelledby="soa-recommendation"
          >
            <p>
              {officialDecision
                ? "Recorded bid decision"
                : "Advisory recommendation"}
            </p>
            <h3 id="soa-recommendation">{recommendation}</h3>
            <p className="soa-decision-reason">
              {reason}
              {data?.source_gaps?.length > 0 && (
                <>
                  {" "}
                  Source review is incomplete for {data.source_gaps.length}{" "}
                  file(s); see the source inventory.
                </>
              )}
            </p>
            {hasEvaluation && (
              <dl className="soa-decision-facts">
                <div>
                  <dt>Submission</dt>
                  <dd>
                    {deadline.label
                      ? `${deadline.label} · ${deadline.daysText}`
                      : "Not established"}
                  </dd>
                </div>
                <div>
                  <dt>Client</dt>
                  <dd>{client || "To confirm"}</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>
                    {TYPE_LABELS[opportunityType] ||
                      (opportunityType
                        ? opportunityType.replaceAll("_", " ")
                        : "Not recorded")}
                  </dd>
                </div>
                <div>
                  <dt>Files read</dt>
                  <dd>
                    {inventory.length
                      ? `${filesRead} of ${inventory.length}`
                      : "Not listed"}
                  </dd>
                </div>
              </dl>
            )}
            {deadline.conflict && (
              <p className="soa-decision-warning" role="note">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>
                  Tender says {deadline.tenderLabel}, record says{" "}
                  {deadline.savedLabel}. Confirm the submission deadline.
                </span>
              </p>
            )}
            {content.ask && (
              <div className="soa-decision-ask">
                <span>What the client wants</span>
                <p>{content.ask.short}</p>
                {content.ask.full !== content.ask.short && (
                  <details>
                    <summary>Show tender text</summary>
                    <p>{content.ask.full}</p>
                  </details>
                )}
              </div>
            )}
            {tenderBasis(["submission_details", "scope", "deliverables"])}
          </section>
          {hasEvaluation && (
            <section
              className="soa-scorecard"
              aria-labelledby="soa-scorecard-title"
            >
              <h4 id="soa-scorecard-title">Decision scorecard</h4>
              <ul>
                {content.scorecard.map((area) => (
                  <li key={area.key}>
                    <button
                      type="button"
                      className={`soa-scorecard-tile soa-scorecard-${area.tone}`}
                      onClick={() => openArea(area.section)}
                      aria-controls={areaId(area.section)}
                    >
                      <span className="soa-scorecard-title">{area.title}</span>
                      <strong
                        className={`soa-capability-status soa-capability-${area.tone}`}
                      >
                        {area.label}
                      </strong>
                      <small>{area.reason}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="soa-ref-next" aria-labelledby="soa-next-title">
            <h4 id="soa-next-title">Next steps to decide</h4>
            <ol>
              {steps.map((step, index) => (
                <li
                  key={step.key}
                  className={step.done ? "soa-step-done" : undefined}
                >
                  <span className="soa-ref-step-icon" aria-hidden="true">
                    {step.done ? <Check size={13} /> : index + 1}
                  </span>
                  <span className="soa-step-text">
                    <strong>{step.label}</strong>
                    {step.detail && <small>{step.detail}</small>}
                  </span>
                  {step.action && (
                    <button
                      type="button"
                      onClick={() => runStep(step.action)}
                      disabled={step.action.type === "refresh" && refreshing}
                    >
                      {step.action.label}
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </section>
          <div className="soa-ref-driver-grid">
            <section className="soa-ref-driver-card soa-ref-positive">
              <h4>Decision Drivers · Evidence</h4>
              <ul>
                {asList(content.drivers).map((item) => (
                  <li key={item}>
                    <Check size={13} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {tenderBasis(["scope", "deliverables", "submission_details"])}
            </section>
            <section className="soa-ref-driver-card soa-ref-concerns">
              <h4>Key Concerns</h4>
              <ul>
                {asList(content.concerns).map((item) => (
                  <li key={item}>
                    <HelpCircle size={13} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {tenderBasis(["key_risks", "timeline"])}
            </section>
          </div>
          <section className="soa-ref-content soa-ref-detail">
            <h3>Comprehensive Assessment</h3>
            {content.detailedSections.map((section) => {
              const status = hasEvaluation ? areaStatus[section.title] : null;
              const evidence = evidenceBlocks[areaEvidence[section.title]];
              return (
                <details
                  key={section.title}
                  id={areaId(section.title)}
                  className="soa-area"
                  open={Boolean(openAreas[section.title])}
                  onToggle={(event) => {
                    const open = event.currentTarget.open;
                    setOpenAreas((current) =>
                      Boolean(current[section.title]) === open
                        ? current
                        : { ...current, [section.title]: open },
                    );
                  }}
                >
                  <summary>
                    <h4>{section.title}</h4>
                    {status && (
                      <strong
                        className={`soa-capability-status soa-capability-${status.tone}`}
                      >
                        {status.label}
                      </strong>
                    )}
                  </summary>
                  <ul>
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                  {tenderBasis(sectionSources[section.title] || [])}
                  {evidence}
                </details>
              );
            })}
          </section>
        </div>
      )}

      {tab === "Opportunity Summary" && (
        <section className="soa-ref-content">
          <p className="soa-ref-kicker">Project information</p>
          <h3>Opportunity Summary</h3>
          <div className="soa-summary-table-wrap">
            <table className="soa-summary-table">
              <thead>
                <tr>
                  <th scope="col">Property</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {content.summaryRows.map(([property, detail]) => (
                  <tr key={property}>
                    <th scope="row">{property}</th>
                    <td>
                      {Array.isArray(detail) ? (
                        <ul>
                          {detail.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      ) : (
                        detail
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {tab === "Clarifications" && (
        <section className="soa-ref-content">
          <p className="soa-ref-kicker">Before bid submission</p>
          <h3>Critical Clarifications</h3>
          {content.clarificationRows.length ? (
            <ol className="soa-ref-questions">
              {content.clarificationRows.map((item) => (
                <li key={item.title + item.request}>
                  <strong>{item.title}:</strong>
                  <div>
                    <em>Clarification Request:</em> {item.request}
                  </div>
                  {item.evidence?.map((source, index) => (
                    <small
                      key={`${source.source_file}:${source.source_page}:${index}`}
                    >
                      {source.source_file} · {source.source_page}:{" "}
                      {source.source_text || source.excerpt}
                    </small>
                  ))}
                </li>
              ))}
            </ol>
          ) : (
            <p>No material client clarification is currently identified.</p>
          )}
        </section>
      )}
      {tab === "Correspondence" && (
        <section className="soa-ref-content soa-correspondence">
          <p className="soa-ref-kicker">
            {noGoRecommendation
              ? "Final recommendation"
              : "Decision correspondence"}
          </p>
          <h3>{officialDecision || "Decision required"}</h3>
          {noGoRecommendation ? (
            <div className="soa-no-go-brief">
              <p>{noGoRecommendation.rationale}</p>
              {noGoRecommendation.tenderContext && (
                <p>{noGoRecommendation.tenderContext}</p>
              )}
              <p>
                <strong>Recommendation:</strong> {noGoRecommendation.nextAction}
              </p>
            </div>
          ) : (
            <>
              <p className="soa-correspondence-description">
                {correspondenceDescription}
              </p>
              <div className="soa-correspondence-justification">
                <span>Justification</span>
                <p>{decisionJustification}</p>
              </div>
            </>
          )}
          <div className="soa-ref-letter-actions">
            {["bid", "conditional_bid"].includes(record.bid_decision) && (
              <button
                type="button"
                onClick={() => onAction?.("prepare_letter_eoi")}
              >
                Prepare EOI
              </button>
            )}
            {proposalPath && (
              <button type="button" onClick={openProposal}>
                {proposalQuote ? "Open proposal" : "Open proposals"}
              </button>
            )}
            {record.bid_decision === "no_bid" && (
              <>
                <button
                  type="button"
                  onClick={() => onAction?.("prepare_letter_regret_expertise")}
                >
                  Regret · Expertise
                </button>
                <button
                  type="button"
                  onClick={() => onAction?.("prepare_letter_regret_manpower")}
                >
                  Regret · Resources
                </button>
              </>
            )}
            {!officialDecision && (
              <button type="button" onClick={openDecision}>
                {record.stage === "lead"
                  ? "Continue qualification"
                  : "Record decision"}
              </button>
            )}
            {savedLetter && (
              <button
                type="button"
                onClick={() =>
                  onAction?.("prepare_letter_" + savedLetter.letter_type)
                }
              >
                Preview saved letter
              </button>
            )}
            {savedLetter && (
              <button type="button" onClick={copyLetter}>
                Copy letter
              </button>
            )}
            {savedLetter && (
              <button type="button" onClick={downloadLetter}>
                Download letter
              </button>
            )}
          </div>
          {letterMessage && <p role="status">{letterMessage}</p>}
        </section>
      )}
      {previewSource && (
        <SalesOpportunityFilePreview
          key={`${record.id}:${previewSource.fileId}:${previewSource.page}`}
          recordId={String(record.id)}
          folderKey={previewSource.folder}
          storage={previewSource.provider}
          file={{ id: previewSource.fileId, name: previewSource.name }}
          initialPage={previewSource.page}
          onClose={() => setPreviewSource(null)}
        />
      )}
    </section>
  );
}

SalesOpportunityAnalysis.propTypes = {
  record: PropTypes.object.isRequired,
  onAction: PropTypes.func,
};
