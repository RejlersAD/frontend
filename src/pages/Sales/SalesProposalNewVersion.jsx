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
import { reviewSections } from "./standardProposalPresentation";

const POLL_MS = 4000;
// What to do about each kind of gap (DEC-TP-001). Codes come from the build and the pre-generation check.
const SUGGESTION = {
  REQUIREMENT:
    "Rewrite the section that should answer it, with the requirement as the note.",
  OPEN_POINT:
    "Get this from the bid team, then rewrite the section with the answer as the note.",
  TB_AMENDMENT_UNRESOLVED:
    "Confirm which requirement the bulletin changes and rewrite the affected section with it.",
  EVIDENCE_REQUIRED:
    "Enclose the company evidence for this section (Write tab › Evidence), then generate again.",
  SECTION_NO_SOURCE:
    "Add the tender document (SOW/TOR) that covers this section to the selection, then generate again.",
  META_MISSING:
    "Select the Request for Tender document so its reference is found, then generate again.",
  PLANNING_NOT_CONNECTED:
    "Connect the Planning project so the work schedule uses its duration and dates.",
  REQUIREMENT_NOT_ADDRESSED:
    "See the requirements listed above; rewrite the sections that should answer them.",
  CLIENT_NAME_MISMATCH:
    "Correct the client record if the tender name is the right one.",
  SECTION_NOT_DRAFTED:
    "Generate a new version; the writing service did not answer for this part.",
};
const REWRITABLE = new Set([
  "REQUIREMENT",
  "OPEN_POINT",
  "TB_AMENDMENT_UNRESOLVED",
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
  for (const row of content?.compliance_matrix || []) {
    if (row.compliance_status === "Addressed") continue;
    const requirement = requirements[row.requirement_id] || {};
    items.push({
      id: `req-${row.requirement_id}`,
      code: "REQUIREMENT",
      group: "Tender requirements not addressed",
      text: requirement.requirement_text || row.requirement_id,
      source: [row.authority || requirement.authority, requirement.source_file]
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
          const message = `Proposal version ${next.result_version} is ready. The new PDF is now shown.`;
          setNotice(message);
          onUpdated(message);
          check();
        } else if (
          next.status === "failed" &&
          next.error_code !== "ai_provider_unavailable"
        ) {
          setError(
            "The new version could not be generated. The current version is unchanged; try again.",
          );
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
    setNotice("Refreshing the tender documents… this can take a few minutes.");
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
      setNotice("");
      const { name, action } = retry;
      setBusy("");
      await start(name, action);
    } catch (failure) {
      setNotice("");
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
  const aiUnavailable =
    job?.status === "failed" && job?.error_code === "ai_provider_unavailable";
  const rewrite = (item) => {
    const key = targets[item.id] || item.section || sections[0]?.key;
    const prefix =
      item.code === "REQUIREMENT"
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

  return (
    <div className="spe-panel">
      <div className="snv-intro">
        <h2>New version</h2>
        <p className="spe-muted">Your current version {current.version}</p>
        <div className="ssr-actions">
          <button
            type="button"
            className="spr-button spr-button-primary"
            disabled={locked}
            onClick={generate}
          >
            <Sparkles size={15} aria-hidden="true" />
            {busy === "generate" ? "Starting…" : "Generate new version"}
          </button>
          <button
            type="button"
            className="spr-button"
            disabled={locked}
            onClick={generateWithoutAi}
            title="Approved company text and quoted tender clauses only; every part needs editing before submission"
          >
            {busy === "generate-no-ai" ? "Starting…" : "Generate without AI"}
          </button>
        </div>
      </div>
      {retry && !locked && (
        <div className="ssr-actions">
          <button
            type="button"
            className="spr-button spr-button-primary"
            onClick={refreshAndRetry}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Refresh documents and retry
          </button>
        </div>
      )}
      {busy === "refresh" && (
        <p className="spe-progress" role="status">
          <Loader2 size={15} className="ssp-spin" aria-hidden="true" />
          Refreshing the tender documents, then generating… this can take a few
          minutes.
        </p>
      )}
      {aiUnavailable && (
        <p className="spr-inline-error" role="alert">
          The AI writing service is unavailable. You can generate without AI:
          the proposal is assembled from approved company text and quoted tender
          clauses, and every part is marked for editing.
        </p>
      )}
      {running && (
        <p className="spe-progress" role="status">
          <Loader2 size={15} className="ssp-spin" aria-hidden="true" />
          {job?.section_key
            ? "Rewriting the section"
            : "Generating the new version"}
          … this takes a few minutes. You can keep reviewing.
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

      <div className="snv-head">
        <h3 className="ssr-label">Missing content and suggestions</h3>
        <button
          type="button"
          className="spr-button"
          disabled={checking || locked}
          onClick={check}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {checking ? "Checking…" : "Check again"}
        </button>
      </div>
      {planError && <p className="spe-muted">{planError}</p>}
      {!items.length && !checking && (
        <p className="spe-muted">Nothing missing.</p>
      )}
      {Object.entries(groups).map(([group, rows]) => (
        <section key={group} className="snv-group" aria-label={group}>
          <h4>
            {group} <span className="spr-comment-count">{rows.length}</span>
          </h4>
          <ul>
            {rows.slice(0, 30).map((item) => (
              <li key={item.id} className="snv-item">
                <p>
                  <AlertTriangle size={13} aria-hidden="true" />
                  {item.text}
                </p>
                {item.source && (
                  <small className="spe-muted">{item.source}</small>
                )}
                <p className="snv-suggestion">
                  <strong>Suggestion:</strong> {SUGGESTION[item.code]}
                </p>
                {REWRITABLE.has(item.code) && sections.length > 0 && (
                  <div className="snv-rewrite">
                    <label className="sr-only" htmlFor={`snv-${item.id}`}>
                      Section to rewrite
                    </label>
                    <select
                      id={`snv-${item.id}`}
                      value={
                        targets[item.id] || item.section || sections[0].key
                      }
                      disabled={locked}
                      onChange={(event) =>
                        setTargets((previous) => ({
                          ...previous,
                          [item.id]: event.target.value,
                        }))
                      }
                    >
                      {sections.map((section) => (
                        <option key={section.key} value={section.key}>
                          {section.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="spr-button"
                      disabled={locked}
                      onClick={() => rewrite(item)}
                    >
                      {busy === `rewrite-${item.id}`
                        ? "Starting…"
                        : "Rewrite with this"}
                    </button>
                  </div>
                )}
              </li>
            ))}
            {rows.length > 30 && (
              <li className="spe-muted">
                …and {rows.length - 30} more in the review summary.
              </li>
            )}
          </ul>
        </section>
      ))}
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
