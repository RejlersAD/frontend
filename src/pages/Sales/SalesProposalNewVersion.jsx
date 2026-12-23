import { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import salesService from "../../services/sales.service";
import SalesProposalGeneration from "./SalesProposalGeneration";
import SalesRftStructureCorrection from "./SalesRftStructureCorrection";
import { AI_BILLING_MESSAGE, reviewSections } from "./standardProposalPresentation";

const POLL_MS = 4000;
// AI-service failures shown with their own message below, not the generic error.
const AI_JOB_ERRORS = new Set(["ai_provider_unavailable", "ai_provider_billing"]);
// What to do about each kind of gap (DEC-TP-001). Codes come from the build and the pre-generation check.
const SUGGESTION = {
  RFT_STRUCTURE_UNRESOLVED: "Confirm the governing RFT and review the structure before generating.",
  REQUIREMENT: "Check the source and existing proposal in Section review. An unmatched requirement is not proof of missing content.",
  CONFIRMED_GAP: "A reviewer confirmed that the technical response is missing. Edit the returned section or request a rewrite.",
  SOURCE_REVIEW: "Check the source references in the tender intelligence audit. These candidates are not confirmed obligations.",
  OPEN_POINT: "Get this from the bid team, then rewrite the section with the answer as the note.",
  TB_AMENDMENT_UNRESOLVED: "Confirm which requirement the bulletin changes before deciding whether any text is missing.",
  EVIDENCE_REQUIRED: "Enclose the company evidence for this section (Write tab › Evidence), then generate again.",
  SECTION_NO_SOURCE: "Add the SOW/TOR for this section, then generate.",
  META_MISSING: "Select the RFT document, then generate.",
  PLANNING_NOT_CONNECTED: "Connect the Planning project.",
  REQUIREMENT_NOT_ADDRESSED: "Verify the source and existing section text before making changes.",
  TENDER_SOURCE_COVERAGE_INCOMPLETE: "Resolve the document extraction issues before submission.",
  DELIVERABLE_REGISTER_REVIEW: "Check the recovered outputs against the package's discipline lists.",
  DELIVERABLE_REGISTER_UNRESOLVED: "Confirm the package deliverables against the cited scope documents.",
  HISTORICAL_EVIDENCE_APPROVAL_REQUIRED: "Replace documents from another bid with this bid's versions before publication.",
  HISTORICAL_SCHEDULE_BASELINE_UNRESOLVED: "Reconcile the historic programme with the governing completion period and current dates.",
  RFT_APPLICABILITY_DECLARATION_REQUIRED: "Record the bidder's authorized declaration and supporting evidence.",
  CLIENT_NAME_MISMATCH: "Correct the client record if needed.",
  SECTION_NOT_DRAFTED: "Generate again.",
};
const PAGE_SIZE = 5;
const fileName = (path) => String(path || "").split(/[\\/]/).pop();
const REWRITABLE = new Set([
  "CONFIRMED_GAP",
  "OPEN_POINT",
]);
const first = (value) => (Array.isArray(value) ? value[0] : value);
// The server's own message, whatever field it is under (sources, analysis, detail, …).
const errorText = (failure, fallback) => {
  const data = failure?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  const message = Object.values(data)
    .map(first)
    .find((value) => typeof value === "string" && value);
  return message || fallback;
};
// The tender documents or their analysis changed since the selection was saved (e.g. after a
// folder update stored new file versions): refreshing and re-confirming the selection fixes it.
const documentsChanged = (failure) => {
  const data = failure?.response?.data || {};
  return Boolean(
    data.analysis ||
    (data.sources &&
      /changed|no longer current/i.test(String(first(data.sources)))),
  );
};
const ANALYSIS_POLL_MS = 5000;
const ANALYSIS_TIMEOUT_MS = 15 * 60 * 1000;

/** Gaps of the current version and of the next generation, each with a suggestion. */
export function missingContent(content, plan) {
  const items = [];
  const requirements = Object.fromEntries(
    (content?.requirement_matrix || []).map((row) => [row.id, row]),
  );
  const hasIntelligence = content?.requirement_coverage?.schema === 'tender_intelligence_v1';
  if (content?.requirement_coverage?.source_review) {
    items.push({
      id: "source-review",
      code: "SOURCE_REVIEW",
      severity: "check",
      group: "Source text requiring interpretation",
      text: `${content.requirement_coverage.source_review} candidates need review outside the requirement matrix.`,
      source: content.requirement_normalization?.artifact,
    });
  }
  for (const row of content?.compliance_matrix || []) {
    if (hasIntelligence ? row.release_resolved || !row.release_required : row.compliance_status === "Addressed") continue;
    const requirement = requirements[row.requirement_id] || {};
    const gap = row.disposition === "confirmed_gap" && row.review?.section_key;
    items.push({
      id: `req-${row.requirement_id}`,
      code: gap ? "CONFIRMED_GAP" : "REQUIREMENT",
      severity: gap ? "blocker" : "check",
      group: row.review_group || (row.response_status === "needs_checking"
        ? "Needs checking: no matching response found"
        : hasIntelligence ? "Tender requirements awaiting resolution" : "Tender requirements not addressed"),
      response: row.response_excerpt,
      possible: row.possible_coverage,
      note: gap ? row.review_note : "",
      text: requirement.requirement_text || row.requirement_id,
      section: gap || (hasIntelligence ? row.sections?.[0] || row.suggested_sections?.[0] : ""),
      source: [row.authority || requirement.authority, fileName(requirement.source_file),
        requirement.source_location || (requirement.page ? `Page ${requirement.page}` : ""),
        requirement.clause_location && `Clause ${requirement.clause_location}`]
        .filter(Boolean)
        .join(" · "),
    });
  }
  const findings = [
    ...(content?.build_findings || []),
    ...(plan?.findings || []),
  ];
  const seen = new Set();
  for (const finding of findings) {
    if (
      finding.severity === "INFO" ||
      !SUGGESTION[finding.code] ||
      finding.code === "REQUIREMENT"
    )
      continue;
    const key = `${finding.code}|${finding.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `f-${items.length}`,
      code: finding.code,
      severity: finding.severity === "ERROR" ? "blocker" : "check",
      section: finding.section || "",
      group:
        finding.code === "OPEN_POINT"
          ? "Information the writer could not find"
          : finding.code === "TB_AMENDMENT_UNRESOLVED"
            ? "Tender bulletin changes to confirm"
            : "Before the next version",
      text: finding.message,
      source: "",
    });
  }
  return items;
}

/**
 * "New version" panel of the review canvas: what is missing from the proposal, with a suggestion
 * for each gap, a targeted section rewrite, and full regeneration of the Technical Proposal.
 */
export default function SalesProposalNewVersion({
  proposalId,
  dealId = "",
  workspace,
  onUpdated,
}) {
  const current = workspace?.current;
  const sections = useMemo(
    () =>
      reviewSections(current?.content).filter(
        (item) => item.kind === "authored",
      ),
    [current],
  );
  const [plan, setPlan] = useState(null);
  const [planError, setPlanError] = useState("");
  const [checking, setChecking] = useState(false);
  const [targets, setTargets] = useState({});
  const [busy, setBusy] = useState("");
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [shown, setShown] = useState({}); // items listed per group
  const running = Boolean(job && ["queued", "running"].includes(job.status));
  const items = useMemo(
    () => missingContent(current?.content, plan),
    [current, plan],
  );
  const groups = useMemo(
    () =>
      items.reduce(
        (all, item) => ({
          ...all,
          [item.group]: [...(all[item.group] || []), item],
        }),
        {},
      ),
    [items],
  );

  const check = useCallback(async () => {
    setChecking(true);
    setPlanError("");
    try {
      setPlan(await salesService.getStandardProposalPlan(proposalId));
    } catch (failure) {
      setPlan(null);
      setPlanError(
        errorText(
          failure,
          "The pre-generation check could not run. Choose the tender documents in the Write tab first.",
        ),
      );
    } finally {
      setChecking(false);
    }
  }, [proposalId]);
  useEffect(() => {
    check();
  }, [check]);

  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(async () => {
      try {
        const next = (
          await salesService.getStandardProposalJob(proposalId, job.id)
        ).job;
        setJob(next);
        if (next.status === "succeeded") {
          const message =
            next.error_code === "ai_provider_billing"
              ? `Proposal version ${next.result_version} was saved incomplete. ${AI_BILLING_MESSAGE}`
              : `Proposal version ${next.result_version} is ready. The new PDF is now shown.`;
          setNotice(message);
          onUpdated(message);
          check();
        } else if (
          next.status === "failed" &&
          !AI_JOB_ERRORS.has(next.error_code)
        ) {
          setError(next.summary?.message ||
            "The new version could not be generated. The current version is unchanged; try again.");
        }
      } catch {
        setJob((previous) => ({ ...previous })); // keep polling after a transient failure
      }
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [running, job, proposalId, onUpdated, check]);

  const [retry, setRetry] = useState(null); // { name, action } to run again after a refresh
  const start = async (name, action) => {
    setBusy(name);
    setError("");
    setNotice("");
    setRetry(null);
    try {
      setJob((await action()).job);
    } catch (failure) {
      setError(
        errorText(failure, "The generation could not be started. Try again."),
      );
      if (dealId && documentsChanged(failure)) setRetry({ name, action });
    } finally {
      setBusy("");
    }
  };
  // Refresh the document analysis, re-confirm the saved tender selection, then start again.
  const refreshAndRetry = async () => {
    if (!retry) return;
    setBusy("refresh");
    setError("");
    try {
      await salesService.startOpportunityAnalysis(dealId);
      const deadline = Date.now() + ANALYSIS_TIMEOUT_MS;
      for (;;) {
        await new Promise((resolve) => setTimeout(resolve, ANALYSIS_POLL_MS));
        const analysis = await salesService.getOpportunityAnalysis(dealId);
        const counts = analysis?.counts || {};
        const pending = analysis?.stale
          ? counts.total || 1
          : counts.queued || 0;
        if (!pending && analysis?.status !== "running") break;
        if (Date.now() > deadline) throw new Error("timeout");
      }
      const selection = await salesService.getProposalSourceSelection(dealId);
      if (!selection?.source_keys?.length) throw new Error("no-selection");
      await salesService.saveProposalSourceSelection(
        dealId,
        selection.source_keys,
      );
      const { name, action } = retry;
      setBusy("");
      await start(name, action);
    } catch (failure) {
      setError(
        failure?.message === "no-selection"
          ? "No tender documents are selected. Choose them in the Write tab, then generate again."
          : errorText(
              failure,
              "The tender documents could not be refreshed. Try again, or refresh the analysis on the opportunity.",
            ),
      );
      setBusy("");
    }
  };
  const generate = () =>
    start("generate", () =>
      salesService.generateTechnicalProposalWorkspace(proposalId),
    );
  // No AI: approved company text and quoted tender clauses only; every part is flagged for editing.
  const generateWithoutAi = () =>
    start("generate-no-ai", () =>
      salesService.generateTechnicalProposalWorkspace(proposalId, {
        author: "deterministic",
      }),
    );
  const generateWithStructure = (rftCorrection) =>
    start("generate-no-ai", () =>
      salesService.generateTechnicalProposalWorkspace(proposalId, {
        author: "deterministic",
        rft_correction: rftCorrection,
      }),
    );
  // Signature and company stamp switch (default OFF): ON places only the signature and stamp
  // stored in RADAI; OFF leaves the same spaces empty. Later versions keep the setting.
  const signingOn = current?.signing_place === true;
  const switched = current?.signing_switched;
  // RADAI_PROPOSAL_RULES §14 result of this version: always labelled "For Review".
  const rulesCheck = current?.content?.rules_check;
  const toggleSigning = () =>
    start("signing", () =>
      salesService.setTechnicalProposalSigning(proposalId, {
        expected_version: current.version,
        reason: `Signature and stamp placement ${signingOn ? "OFF" : "ON"}`,
        place: !signingOn,
      }),
    );
  const aiUnavailable =
    job?.status === "failed" && job?.error_code === "ai_provider_unavailable";
  const aiBilling =
    job?.status === "failed" && job?.error_code === "ai_provider_billing";
  const rewrite = (item) => {
    const key = item.code === "CONFIRMED_GAP" ? item.section : targets[item.id] || item.section || sections[0]?.key;
    const prefix =
      item.code === "CONFIRMED_GAP"
        ? "Address this tender requirement"
        : "Address this missing item";
    return start(`rewrite-${item.id}`, () =>
      salesService.regenerateTechnicalProposalSection(proposalId, key, {
        expected_version: current.version,
        reason: `${prefix}: ${item.text}`.slice(0, 500),
      }),
    );
  };

  if (!current)
    return (
      <p className="spe-muted spe-pad">
        The Technical Proposal has not been generated yet.
      </p>
    );
  const locked = Boolean(busy) || running;
  const signingHelp =
    (signingOn
      ? "The signature and company stamp stored in RADAI are placed; a missing one is flagged, never substituted."
      : " ") +
    (switched?.by
      ? ` Switched ${signingOn ? "ON" : "OFF"} by ${switched.by}${
          switched.at ? ` on ${new Date(switched.at).toLocaleString()}` : ""
        }.`
      : "");
  const blockers = items.filter((item) => item.severity === "blocker").length;
  // Blockers first: groups by their number of blockers, and blockers first within each group.
  const rank = (item) => (item.severity === "blocker" ? 0 : 1);
  const blockersIn = (rows) => rows.filter((item) => item.severity === "blocker").length;
  const orderedGroups = Object.entries(groups)
    .map(([group, rows]) => [group, [...rows].sort((a, b) => rank(a) - rank(b))])
    .sort(([, a], [, b]) => blockersIn(b) - blockersIn(a));
  const coverageData = current.content?.requirement_coverage;
  const coverage =
    coverageData?.schema === "tender_intelligence_v1"
      ? coverageData.needs_checking !== undefined
        ? `${coverageData.answered} draft matches · ${coverageData.substantively_addressed} verified${
            coverageData.confirmed_gaps !== undefined ? ` · ${coverageData.confirmed_gaps} confirmed gaps` : ""
          }`
        : `${coverageData.mapped_requirements} mapped · ${coverageData.substantively_addressed} verified`
      : "";

  return (
    <div className="spe-panel snv-panel">
      <section className="snv-card" aria-labelledby="snv-title">
        <div className="snv-title">
          <h2 id="snv-title">New version</h2>
          <span className="snv-version">v{current.version}</span>
          {rulesCheck && <span className="snv-rules-label">{rulesCheck.label || "For Review"}</span>}
        </div>
        <div className="snv-actions">
          <button
            type="button"
            className="spr-button spr-button-primary"
            disabled={locked}
            onClick={generate}
          >
            <Sparkles size={15} aria-hidden="true" />
            {busy === "generate" ? "Starting…" : "Generate with AI"}
          </button>
          <button
            type="button"
            className="spr-button"
            disabled={locked}
            onClick={generateWithoutAi}
            title="Approved company text and tender clauses only"
          >
            {busy === "generate-no-ai" ? "Starting…" : "Without AI"}
          </button>
        </div>
        {retry && !locked && (
          <button type="button" className="spr-button" onClick={refreshAndRetry}>
            <RefreshCw size={15} aria-hidden="true" />
            Refresh documents and retry
          </button>
        )}
        {busy === "refresh" && (
          <p className="spe-progress" role="status">
            <Loader2 size={15} className="ssp-spin" aria-hidden="true" />
            Refreshing documents, then generating…
          </p>
        )}
        {running && (
          <p className="spe-progress" role="status">
            <Loader2 size={15} className="ssp-spin" aria-hidden="true" />
            {job?.section_key ? "Rewriting the section…" : "Generating…"} You can keep reviewing.
          </p>
        )}
        {aiUnavailable && (
          <p className="spr-inline-error" role="alert">
            AI is unavailable. Use “Without AI”.
          </p>
        )}
        {aiBilling && (
          <p className="spr-inline-error" role="alert">
            {AI_BILLING_MESSAGE} The current version is unchanged.
          </p>
        )}
        {error && (
          <p className="spr-inline-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="spr-inline-success" role="status">
            <CheckCircle2 size={14} aria-hidden="true" /> {notice}
          </p>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={signingOn}
          aria-describedby="snv-signing-help"
          className={`snv-switch${signingOn ? " is-on" : ""}`}
          disabled={locked}
          onClick={toggleSigning}
          title={signingHelp}
        >
          <span className="snv-switch-track" aria-hidden="true">
            <span className="snv-switch-thumb" />
          </span>
          Signature and stamp {busy === "signing" ? "…" : signingOn ? "ON" : "OFF"}
        </button>
        <span id="snv-signing-help" className="snv-sr">
          {signingHelp}
        </span>
      </section>

      <SalesProposalGeneration content={current.content} />

      <section className={`snv-issues${blockers ? " snv-issues-blocked" : items.length ? " snv-issues-warn" : ""}`} aria-labelledby="snv-readiness-title">
        <div className="snv-issues-head">
          {checking ? (
            <Loader2 size={16} className="ssp-spin" aria-hidden="true" />
          ) : items.length ? (
            <AlertTriangle size={16} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={16} aria-hidden="true" />
          )}
          <h3 id="snv-readiness-title">{checking ? "Checking…" : items.length ? "Issues" : "No issues"}</h3>
          {!checking && items.length > 0 && <span className="snv-count">{items.length}</span>}
          {!checking && blockers > 0 && <span className="snv-count snv-count-blocker">{blockers} blocker{blockers === 1 ? "" : "s"}</span>}
          <button
            type="button"
            className="snv-icon-button"
            disabled={checking || locked}
            onClick={check}
            aria-label="Check again"
            title="Check again"
          >
            <RefreshCw size={14} className={checking ? "ssp-spin" : undefined} aria-hidden="true" />
          </button>
        </div>
        {coverage && <p className="snv-issues-meta" title="A draft text match is not confirmation of compliance.">{coverage}</p>}
      </section>
      {planError && <p className="spe-muted">{planError}</p>}
      {plan?.structure_sources?.length > 0 && (
        <SalesRftStructureCorrection key={plan.snapshot} check={plan}
          disabled={locked || checking} onGenerate={generateWithStructure} />
      )}
      {orderedGroups.length > 0 && <div className="snv-groups">{orderedGroups.map(([group, rows]) => {
        const limit = shown[group] || PAGE_SIZE;
        const groupBlockers = blockersIn(rows);
        const codes = new Set(rows.map((item) => item.code));
        const hint = codes.size === 1 ? SUGGESTION[rows[0].code] : "";
        return (
        <details
          key={group}
          className="snv-group"
          role="region"
          aria-label={group}
          open={rows.length <= 3 || undefined}
        >
          <summary>
            <span>{group}</span>
            {groupBlockers > 0 && <span className="snv-count snv-count-blocker" title="Blockers">{groupBlockers}</span>}
            <span className="snv-count">{rows.length}</span>
          </summary>
          {hint && <p className="snv-hint">{hint}</p>}
          <ul>
            {rows.slice(0, limit).map((item) => (
              <li key={item.id} className="snv-item">
                <details className="snv-item-detail">
                  <summary>
                    <span className={`snv-text snv-text-${item.severity}`} title={item.text}><AlertTriangle size={13} aria-label={item.severity === "blocker" ? "Blocker" : "Check"} /><span>{item.text}</span></span>
                    {item.source && <small className="snv-source" title={item.source}>{item.source}</small>}
                  </summary>
                  <div className="snv-item-body">
                    {item.response && <p>Draft match: {item.response}</p>}
                    {item.possible && <p>Possible coverage in {item.possible.section}: {item.possible.excerpt}</p>}
                    {item.note && <p>Reviewer: {item.note}</p>}
                    {!hint && <small className="snv-hint">{SUGGESTION[item.code]}</small>}
                    {REWRITABLE.has(item.code) && sections.length > 0 && (
                      <div className="snv-rewrite">
                        <label htmlFor={`snv-${item.id}`}>Section to rewrite</label>
                        <select
                          id={`snv-${item.id}`}
                          value={item.code === "CONFIRMED_GAP" ? item.section : targets[item.id] || item.section || sections[0].key}
                          disabled={locked || item.code === "CONFIRMED_GAP"}
                          onChange={(event) => setTargets((previous) => ({ ...previous, [item.id]: event.target.value }))}
                        >
                          {sections.map((section) => <option key={section.key} value={section.key}>{section.title}</option>)}
                        </select>
                        <button type="button" className="spr-button" disabled={locked} onClick={() => rewrite(item)}>
                          {busy === `rewrite-${item.id}` ? "Starting…" : "Rewrite section"}
                        </button>
                      </div>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {rows.length > limit && (
            <button
              type="button"
              className="snv-more"
              onClick={() =>
                setShown((previous) => ({
                  ...previous,
                  [group]: limit + PAGE_SIZE,
                }))
              }
            >
              Show more ({rows.length - limit})
            </button>
          )}
        </details>
        );
      })}</div>}
    </div>
  );
}

SalesProposalNewVersion.propTypes = {
  proposalId: PropTypes.string.isRequired,
  /** The opportunity: lets the panel refresh the tender documents when they changed. */
  dealId: PropTypes.string,
  workspace: PropTypes.shape({ current: PropTypes.object }),
  onUpdated: PropTypes.func.isRequired,
};
