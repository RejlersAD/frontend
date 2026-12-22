// Presentation rules for the standard technical proposal (DEC-TP-001).
// Turns engine output into proposal-management language: no finding codes, file paths,
// hashes, source keys or analysis structures reach the proposal user.

const FACT_LABELS = {
  client: "Client",
  rft_number: "Tender (RFT) number",
  rft_title: "Tender title",
  quote_ref: "Our reference",
  revision: "Revision",
  submission_date: "Submission date",
  validity_days: "Offer validity",
  signatory: "Signatory",
};

const FACT_ORDER = [
  "client",
  "rft_number",
  "rft_title",
  "quote_ref",
  "revision",
  "submission_date",
  "validity_days",
  "signatory",
];

const FOLDER_LABELS = {
  proposal: "Proposal",
  internal: "Internal",
  tender: "Tender",
  correspondence: "Correspondence",
  submitted: "Submitted",
  award: "Award",
};

export const fileName = (value) =>
  String(value || "")
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .pop() || "";

// Replace slash-separated paths in free text by their last segment. A path starts with a
// space-free segment followed by "/"; later folder names may contain spaces.
export const plainText = (value) =>
  String(value || "")
    .replace(/(^|[\s(])[^\s/()]+\/(?:[^/\n()]*\/)*/g, "$1")
    .replace(/`([^`]+)`/g, "$1");

const factLabel = (key) =>
  FACT_LABELS[key] || String(key || "").replace(/_/g, " ");

const FINDINGS = {
  META_MISSING: (message) => {
    const field = (/`([^`]+)`/.exec(message) || [])[1];
    return {
      title: `${factLabel(field)} not found`,
      detail:
        "Add it to the cover page, covering letter or qualification statement.",
    };
  },
  SECTION_NO_SOURCE: (message) => ({
    title: `${(/section (.+?) has no source/i.exec(message) || [])[1] || "A required section"} has no tender source`,
    detail: "Select the tender documents that cover it and generate again.",
  }),
  SECTION_NOT_DRAFTED: (message) => ({
    title: `${message.split(":")[0]} could not be written`,
    detail:
      `${message.split(":").slice(1).join(":").trim()}. Rewrite the section or generate again.`.replace(
        /^\. /,
        "",
      ),
  }),
  UNSUPPORTED_STATEMENT_REMOVED: (message) => ({
    title: message,
    detail:
      "Statements without a tender source are never included in the proposal.",
  }),
  OPEN_POINT: (message) => ({
    title: message.split(": ").slice(1).join(": ") || message,
    detail: `Raised while writing ${message.split(": ")[0]}.`,
  }),
  EVIDENCE_REQUIRED: (message) => ({
    title: `${message.split(":")[0]} needs company evidence`,
    detail: `${(/\(([^)]+)\)/.exec(message) || [])[1] || "Company documents"} – supplied by the Rejlers Evidence Library.`,
  }),
  REQUIREMENT_NOT_ADDRESSED: (message) => ({
    title: message.split(";")[0],
    detail: "Check them in the internal compliance matrix.",
  }),
  REVIEW_NOT_ATTACHED: () => ({
    title: "The PDF was not attached to the review canvas",
    detail: "Attach it from Review & comments.",
  }),
  COMPONENT_NO_SOURCE: (message) => ({
    title: `Document missing in ${(/^(.+?):/.exec(message) || [])[1] || "a section"}`,
    detail: "The section is generated without it.",
  }),
  LEGACY_REFERENCE: (message) => {
    const ref = (/(Q-\d{6})/.exec(message) || [])[1] || "another bid";
    const file = fileName((/ in (.+?) \(/.exec(message) || [])[1]);
    return {
      title: `${file || "A document"} refers to ${ref}`,
      detail: /hidden/i.test(message)
        ? "The reference is hidden in the document. Remove it before submission."
        : "Update the document so it refers to this bid only.",
    };
  },
  FOREIGN_BID_ARTIFACT: (message) => {
    const ref =
      (/belongs to (Q-\d{6})/.exec(message) || [])[1] || "another bid";
    const file = fileName((/^(.+?) belongs to/.exec(message) || [])[1]);
    return {
      title: `${file} belongs to ${ref}`,
      detail: /ASSEMBLED/.test(message)
        ? "It is included in this proposal. Replace it with this bid’s version."
        : "It is not included in this proposal.",
    };
  },
  UNSUPPORTED_FORMAT: (message) => ({
    title: `${fileName((/rendered: (.+?)(?: \(|$)/.exec(message) || [])[1]) || "A file"} cannot be included`,
    detail: /renderable twin/.test(message)
      ? "A PDF copy of the same document is used instead."
      : "Provide it as PDF or Word.",
  }),
  DUPLICATE_FILE: (message) => ({
    title: `${fileName((/^(.+?) duplicates/.exec(message) || [])[1])} is a duplicate`,
    detail: "Only one copy is used.",
  }),
  VARIANT_FILE: (message) => ({
    title: `${fileName((/^(.+?) looks like/.exec(message) || [])[1])} looks like a draft or markup copy`,
    detail: "It is not included.",
  }),
  EXPECTED_INPUT_EMPTY: (message) => ({
    title: `${(/^(.+?) folder is empty/.exec(message) || [])[1] || "An expected input"} is empty`,
    detail: "Check whether it is needed for this bid.",
  }),
  UNCLASSIFIED: (message) => ({
    title: `${fileName((/^(.+?) matched no/.exec(message) || [])[1])} is not assigned to a section`,
    detail:
      "It is not included. Rename or move it into the right proposal folder.",
  }),
  FACT_CONFLICT: (message) => ({
    title: `Another reference also appears (${(/(Q-\d{6})/.exec(message) || [])[1] || "unknown"})`,
    detail: "The most frequent reference is used. Check the documents.",
  }),
  RENDER_FAILED: (message) => ({
    title: `${fileName(message.split(":")[0])} could not be converted`,
    detail: "Open and re-save the document, then generate again.",
  }),
  MERGE_FAILED: (message) => ({
    title: `${fileName(message.split(":")[0])} could not be added to the Word master`,
    detail: "It is included in the PDF only.",
  }),
  FRONTMATTER_LAYOUT: () => ({
    title: "Table of contents or divider pages need checking",
    detail: "Review the first pages of the preview.",
  }),
  EMBEDDED_OBJECT_DROPPED: (message) => ({
    title: `${fileName(message.split(":")[0])} contains an object that is not editable in Word`,
    detail: "It is still shown in the PDF.",
  }),
  MASTER_RENDER_FAILED: () => ({
    title: "Word master preview unavailable",
    detail: "The Word file was still created.",
  }),
  AI_PROVIDER_BILLING: () => ({ title: AI_BILLING_ERROR, detail: AI_BILLING_ACTION }),
};

// The AI provider refused because its account has no credit (provider_billing).
export const AI_BILLING_ERROR = "Error: AI provider account has insufficient credit.";
export const AI_BILLING_ACTION = "Action: Contact your administrator to add credits, then retry generation.";
export const AI_BILLING_MESSAGE = `${AI_BILLING_ERROR} ${AI_BILLING_ACTION}`;
export const billingIncomplete = (content) =>
  content?.build_meta?.ai_incomplete?.reason === "provider_billing";

const count = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString("en-US");
const usd = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "";
  return `$${amount.toFixed(amount > 0 && amount < 0.01 ? 4 : 2)}`;
};
const compact = (value) => {
  const number = Number(value) || 0;
  if (number < 1000) return String(number);
  return `${(number / 1000).toFixed(number < 10000 ? 1 : 0).replace(/\.0$/, "")}k`;
};

// How a version was generated, as its build recorded it, in one line: model, calls, tokens and
// estimated cost of the AI calls actually made (never usage that did not happen), a status, and
// `alert`, a failure the user must act on (such as no AI credit).
export function presentGeneration(content) {
  const meta = content?.build_meta;
  if (!meta) return null;
  const usage = meta.ai_usage;
  const sections = meta.ai_writer?.no_ai_sections || [];
  const result = { alert: null };
  if (meta.author_mode !== "ai")
    return { ...result, status: "Without AI", tone: "neutral", metrics: "No AI provider calls" };
  if (!usage)
    return { ...result, status: "Not recorded", tone: "neutral", metrics: "AI usage was not recorded for this version" };
  if (!usage.requests) {
    Object.assign(result, { status: "Not called", tone: "warn", metrics: "No request reached the AI provider" });
  } else {
    const partial = Boolean(usage.failed || sections.length);
    const tokens = (usage.input_tokens || 0) + (usage.output_tokens || 0);
    const models = [...new Set((usage.models || []).map((row) => row.model).filter(Boolean))];
    Object.assign(result, {
      status: partial ? "Partial" : "Completed",
      tone: partial ? "warn" : "ok",
      metrics: [models.join(", "), `${count(usage.requests)} call${usage.requests === 1 ? "" : "s"}`,
        `${compact(tokens)} tokens`, usd(usage.cost_usd)].filter(Boolean).join(" · "),
    });
  }
  const without = sections.length
    ? ` ${sections.length} section${sections.length === 1 ? " was" : "s were"} written without AI.`
    : "";
  if (/provider_billing/.test(meta.ai_writer?.stopped || "")) result.alert = `AI credit exhausted. Add credits, then retry generation.${without}`;
  else if (meta.ai_writer?.stopped) result.alert = `The AI writer stopped early.${without}`;
  else if (!usage.requests) result.alert = `No AI provider call was made.${without}`;
  else if (sections.length) result.alert = without.trim();
  return result;
}
// A section the writing service failed to draft ("<label>: could not be drafted (<error_code>)").
// The user cannot fix it by editing documents; retrying generation is the remedy.
const SYSTEM_FAILURE = /^(.+?):\s*could not be drafted \(([^)]*)\)/i;
export function systemFailure(finding) {
  if (finding?.code !== "SECTION_NOT_DRAFTED") return null;
  const match = SYSTEM_FAILURE.exec(String(finding.message || ""));
  return match ? { section: plainText(match[1]), code: match[2] } : null;
}

// ERROR → must fix before submission, WARN → check, provider failure → system.
// INFO is internal and never shown.
export function presentFinding(finding) {
  if (!finding || finding.severity === "INFO") return null;
  const failure = systemFailure(finding);
  if (failure)
    return {
      tone: "system",
      title: `${failure.section} was not drafted`,
      detail:
        failure.code === "provider_billing"
          ? AI_BILLING_MESSAGE
          : "The writing service did not respond. Retry generation.",
      code: failure.code,
      section: failure.section,
    };
  const build = FINDINGS[finding.code];
  const text = build
    ? build(String(finding.message || ""))
    : { title: plainText(finding.message), detail: "" };
  return {
    tone: finding.severity === "ERROR" ? "blocker" : "check",
    title: plainText(text.title),
    detail: text.detail,
    code: finding.code || "",
  };
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Reference codes (requirement and record IDs) mean nothing to a reviewer and are left out.
const TECHNICAL_ID = /\s*\((?:[A-Z]{1,6}-)+[A-Z0-9]{6,}\)|\b(?:[A-Z]{1,6}-)+[0-9A-F]{8,}\b/g;

/**
 * A section's findings as short bullets: the section's own name and reference codes are left
 * out, "Raised while writing <this section>" is dropped, and repeated findings are shown once
 * with their count. Blockers come first; every finding is kept.
 */
export function findingBullets(section) {
  const name = String(section?.title || "").replace(/^[\d.]+[a-z]?\.?\s+/i, "").trim();
  const prefix = name ? new RegExp(`^(?:[\\d.]+[a-z]?\\.?\\s+)?${escapeRegExp(name)}\\s*:\\s*`, "i") : null;
  const tidy = (text) => {
    let out = String(text || "").replace(TECHNICAL_ID, "");
    if (prefix) out = out.replace(prefix, "");
    out = out.replace(/\s+/g, " ").replace(/\s+([,;:]|\.(?!\.))/g, "$1").trim();
    return out.charAt(0).toUpperCase() + out.slice(1);
  };
  const bullets = new Map();
  const add = (kind, item) => {
    const text = tidy(item?.title);
    if (!text) return;
    const detail = /^Raised while writing /i.test(item?.detail || "") ? "" : tidy(item?.detail);
    const key = `${kind}|${text.toLowerCase()}`;
    const found = bullets.get(key);
    if (found) {
      found.count += 1;
      found.full.push(item?.title);
      if (detail && !found.details.includes(detail)) found.details.push(detail);
    } else bullets.set(key, { kind, text, count: 1, details: detail ? [detail] : [], code: item?.code || "", full: [item?.title] });
  };
  (section?.blockers || []).forEach((item) => add("blocker", item));
  (section?.checks || []).forEach((item) => add("check", item));
  return [...bullets.values()];
}
// What resolves each kind of finding: Write (text or fields in the proposal), Upload (a document)
// or Review (a person checks and approves). Labels are short; the full finding stays in Details.
const ISSUE_ACTIONS = {
  METHOD_NOT_APPROVED: ["Review", () => "Engineering methodology needs approval"],
  METHOD_MISSING: ["Write", () => "Methodology missing"],
  WORK_TYPE_UNCONFIRMED: ["Confirm", () => "Type of work to confirm"],
  INTERNAL_FILE_NAME_PRINTED: ["Write", () => "Internal file name printed"],
  TENDER_WORDING_PASTED: ["Write", () => "Pasted tender wording to rewrite"],
  CLIENT_NAME_INCONSISTENT: ["Review", () => "Client name differs from the tender"],
  BID_INPUT_REQUIRED: ["Write", () => "Open fields to complete"],
  CLIENT_FORM_OPEN_FIELDS: ["Write", () => "Client form fields to complete"],
  PROPOSAL_DEFINITIONS_INCOMPLETE: ["Write", () => "Definitions incomplete"],
  REQUIREMENT_NOT_ADDRESSED: ["Write", () => "Tender requirement not answered"],
  AI_ANSWER_MISSING: ["Write", (text) => `${(/^(\d+) of \d+/.exec(text) || [])[1] || "A"} tender requirement(s) without an answer`],
  REQUIREMENT_NEEDS_CHECKING: ["Review", () => "Tender requirement to check"],
  COMPLIANCE_TO_CONFIRM: ["Review", () => "Compliance to confirm"],
  TECHNICAL_CONFLICT: ["Review", () => "Conflicting technical statements"],
  EDITORIAL_REVIEW_REQUIRED: ["Review", () => "Wording to review"],
  QUANTITY_ROWS_UNVERIFIED: ["Review", () => "Quantities to verify"],
  AI_FALLBACK_NO_AI: ["Review", () => "Written without AI"],
  EVIDENCE_REQUIRED: ["Upload", () => "Company evidence required"],
  PROJECT_EVIDENCE_REQUIRED: ["Upload", () => "Project evidence required"],
  HISTORICAL_EVIDENCE_APPROVAL_REQUIRED: ["Upload", () => "Replace a document from another bid"],
};
// Documents a writer's open point asks for are uploaded, not typed.
const DOCUMENT_ASK = /\b(letter|certificate|copy|document|attach|upload|licen[cs]e|registration|signed|stamp)\b/i;
const shortIssue = (text) => {
  let out = String(text || "").split(/;|\s\(|\s[–—]\s/)[0].replace(/\.$/, "").trim();
  out = out.replace(/^Insert (?:the |a |an )?/i, "Missing ")
    .replace(/^(.+?) (?:is|are) (?:a )?mandatory(?: tender)? requirements?$/i, "$1 required")
    .replace(/^Provide (?:the |a |an )?/i, "Missing ");
  return out.charAt(0).toUpperCase() + out.slice(1);
};

/**
 * A section's issues as compact rows of issue + action (Write, Upload or Review). Repeated
 * issues become one row with a count; blockers come first. `canUpload` says whether this
 * section accepts uploaded documents; otherwise a document request is written as a note.
 */
export function issueRows(section, { canUpload = false } = {}) {
  const rows = new Map();
  for (const bullet of findingBullets(section)) {
    const known = ISSUE_ACTIONS[bullet.code];
    let action = known ? known[0] : "Review";
    let label = known ? known[1](bullet.text) : shortIssue(bullet.text);
    if (bullet.code === "OPEN_POINT") action = DOCUMENT_ASK.test(bullet.text) ? "Upload" : "Write";
    if (action === "Upload" && !canUpload) action = "Write";
    const key = `${action}|${label.toLowerCase()}`;
    const found = rows.get(key);
    if (found) {
      found.count += bullet.count;
      found.findings.push(bullet);
      if (bullet.kind === "blocker") found.kind = "blocker";
    } else rows.set(key, { kind: bullet.kind, label, action, count: bullet.count, findings: [bullet] });
  }
  return [...rows.values()].sort((a, b) => (a.kind === "blocker" ? 0 : 1) - (b.kind === "blocker" ? 0 : 1));
}
export function presentFindings(findings) {
  const shown = (findings || []).map(presentFinding).filter(Boolean);
  const seen = new Set();
  const unique = shown.filter((item) => {
    const key = `${item.tone}|${item.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    blockers: unique.filter((item) => item.tone === "blocker"),
    checks: unique.filter((item) => item.tone === "check"),
    system: unique.filter((item) => item.tone === "system"),
  };
}

export function presentFacts(facts) {
  return FACT_ORDER.filter((key) => facts?.[key]?.value).map((key) => ({
    key,
    label: FACT_LABELS[key],
    value:
      key === "validity_days"
        ? `${facts[key].value} days`
        : key === "revision"
          ? `Rev ${facts[key].value}`
          : String(facts[key].value),
    source:
      fileName(facts[key].source) === "build parameter"
        ? "Opportunity record"
        : fileName(facts[key].source),
  }));
}

export const folderLabel = (key) => FOLDER_LABELS[key] || "Other";

const KIND_LABELS = {
  authored: "Written from the tender",
  evidence: "Company evidence needed",
  not_applicable: "Standard statement",
  cover: "From the template",
  letter: "From the template",
  compliance: "Generated from tender requirements",
};

export const kindLabel = (kind) => KIND_LABELS[kind] || "Generated";

// Coverage of one section from the document check (plan) or a saved proposal section.
export function sectionCoverage(entry) {
  if (!Array.isArray(entry?.components)) {
    const documents = (
      Array.isArray(entry?.documents) ? entry.documents : []
    ).map((name) => ({
      name: fileName(name),
      pages: null,
    }));
    const state =
      entry?.kind === "authored"
        ? documents.length
          ? "complete"
          : "missing"
        : entry?.kind === "evidence"
          ? "evidence"
          : "standard";
    return { documents, state, label: kindLabel(entry?.kind) };
  }
  const components = entry?.components || [];
  const files = components.flatMap((component) => component.files || []);
  const missing = components.filter(
    (component) => !(component.files || []).length,
  ).length;
  return {
    documents: files.map((file) => ({
      name: file.name || fileName(file.rel),
      pages: file.binder_pages || null,
    })),
    state: !components.length
      ? "none"
      : missing === 0
        ? "complete"
        : files.length
          ? "partial"
          : "missing",
    label: kindLabel(entry?.kind),
  };
}

// Sections of a saved proposal version, in review language.
export function reviewSections(content) {
  const registry = content?.evidence_registry || {};
  const sections = Array.isArray(content?.sections) ? content.sections : [];
  return sections.map((section) => {
    const paragraphs = Array.isArray(section?.paragraphs)
      ? section.paragraphs
      : [];
    const cited = [
      ...new Set(
        paragraphs.flatMap((item) =>
          Array.isArray(item?.evidence_ids) ? item.evidence_ids : [],
        ),
      ),
    ];
    const sourceCounts = {};
    for (const id of cited) {
      const entry = registry[id];
      if (!entry) continue;
      const name =
        entry.kind === "standard"
          ? "Rejlers standard methodology"
          : fileName(entry.source);
      if (name) sourceCounts[name] = (sourceCounts[name] || 0) + 1;
    }
    for (const paragraph of paragraphs) {
      const name = fileName(paragraph?.citation);
      if (name) sourceCounts[name] = (sourceCounts[name] || 0) + 1;
    }
    const authored = paragraphs.filter((item) => item?.kind !== "generated");
    const issues = presentFindings(section.findings);
    const pages =
      Array.isArray(section?.pages) && section.pages.length
        ? section.pages
        : null;
    return {
      key: section.key,
      title: section.title,
      parent: section.parent || null,
      depth: section.depth || 1,
      rft: section.rft || null,
      kind: section.kind || "authored",
      kindLabel: kindLabel(section.kind || "authored"),
      attachments: Array.isArray(section.attachments)
        ? section.attachments
        : [],
      approved: Boolean(section.approved),
      required: Boolean(section.required),
      sources: Object.entries(sourceCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([name]) => name),
      preview: authored
        .slice(0, 2)
        .map((item) => String(item?.text || "").slice(0, 420))
        .filter(Boolean),
      paragraphs: authored.length,
      blockers: issues.blockers,
      checks: issues.checks,
      system: issues.system,
      pages,
      firstPage:
        pages?.[0] ||
        paragraphs.find((item) => item?.binder_pages)?.binder_pages?.[0] ||
        null,
    };
  });
}

const JOB_STATES = {
  queued: { label: "Waiting to start", busy: true },
  running: { label: "Building the proposal", busy: true },
  succeeded: { label: "Proposal generated", busy: false },
  failed: { label: "Generation failed", busy: false },
};

const JOB_PROGRESS = {
  dispatching: 3,
  dispatch_retry: 3,
  queued_for_worker: 5,
  read_sources: 12,
  classify_sources: 20,
  submission_order: 27,
  catalogue_requirements: 35,
  resolve_facts: 43,
  tables_forms: 48,
  analysis_complete: 52,
  prepare_build: 58,
  reuse_analysis: 62,
  write_sections: 70,
  render_documents: 88,
};

const JOB_ERRORS = {
  authority_changed: "Your access to this proposal changed during generation.",
  selection_changed:
    "The selected documents changed during generation. Check the documents and generate again.",
  invalid_selection:
    "The selected documents are no longer available. Check the documents and generate again.",
  build_failed:
    "The proposal could not be built. Try again; if it fails again, contact support.",
  attempts_exhausted:
    "The proposal could not be built after several attempts. Contact support.",
  analysis_stage_timeout:
    "Tender analysis exceeded the allowed time in one stage. Review the selected source files and retry generation.",
  ai_provider_unavailable:
    "The AI service rejected every request, so no new version was saved and the current proposal is unchanged. An administrator should check the AI credential and credit (Admin › AI providers), then generate again, or generate without AI.",
  ai_provider_billing: `${AI_BILLING_MESSAGE} No new version was saved; the current proposal is unchanged.`,
  // Retrying gives the same result: the structure must be confirmed by a reviewer.
  rft_structure_unresolved:
    "Generating again gives the same result. Follow the instruction above; where the structure cannot be read, open Check documents and use “Correct the RFT structure” to confirm the sections as the RFT lists them.",
};

export function presentJob(job) {
  if (!job) return null;
  // Saved, but the AI provider ran out of credit part-way: some sections are still to be drafted.
  const incomplete = job.status === "succeeded" && job.error_code === "ai_provider_billing";
  const state = incomplete
    ? { label: "Proposal generated incomplete", busy: false }
    : JOB_STATES[job.status] || JOB_STATES.queued;
  return {
    ...state,
    status: job.status,
    error:
      job.status === "failed"
        ? JOB_ERRORS[job.error_code] || JOB_ERRORS.build_failed
        : "",
    incomplete: incomplete ? AI_BILLING_MESSAGE : "",
    retrying: job.status === "running" && job.attempts > 1,
    stage: job.summary?.stage || null,
    percent:
      job.status === "succeeded"
        ? 100
        : job.status === "failed"
          ? 0
          : JOB_PROGRESS[job.summary?.stage] || (job.status === "queued" ? 2 : 8),
    message: job.summary?.message || "",
    section: job.section_key || null,
    version: job.result_version || null,
  };
}

// Progress of the technical document. Labels deliberately avoid the proposal stage names
// (Draft, In review, Approved, Submitted) so the two are never confused.
export function proposalStatus(content, job) {
  const running = job && (job.status === "queued" || job.status === "running");
  if (running)
    return {
      key: "generating",
      label: "Generating",
      approved: 0,
      total: 0,
      blockers: 0,
      system: 0,
    };
  if (!content) {
    const failed = job?.status === "failed" && !job.section_key;
    return {
      key: failed ? "failed" : "empty",
      label: failed ? "Generation failed" : "Not generated",
      approved: 0,
      total: 0,
      blockers: 0,
      system: 0,
    };
  }
  const sections = reviewSections(content);
  const approved = sections.filter((item) => item.approved).length;
  const found = presentFindings(content.build_findings);
  const system = new Set([
    ...found.system.map((item) => item.title),
    ...sections.flatMap((section) => section.system.map((item) => item.title)),
  ]).size;
  const blockers = found.blockers.length;
  const billing = billingIncomplete(content);
  const base = { approved, total: sections.length, blockers, system, billing };
  if (system || billing) return { ...base, key: "failed", label: "Draft incomplete" };
  if (content.publication_validation?.ready)
    return { ...base, key: "ready", label: "All sections approved" };
  if (blockers) return { ...base, key: "attention", label: "Issues to fix" };
  return { ...base, key: "review", label: "Sections to review" };
}

export const pageLabel = (pages) =>
  pages
    ? pages[0] === pages[1]
      ? `p. ${pages[0]}`
      : `pp. ${pages[0]}–${pages[1]}`
    : "";
