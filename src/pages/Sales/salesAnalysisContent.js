import { analysisDueDateTime } from "./salesAnalysisDeadline.js";

const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
const values = (rows) =>
  asList(rows)
    .map((row) => (typeof row === "string" ? row : row?.value || row?.finding))
    .filter(Boolean);
const present = (value) =>
  value &&
  !/^(unknown|not provided|not available|further client clarification required)$/i.test(
    String(value).trim(),
  );
const distinct = (items) => [...new Set(items.filter(Boolean))];
// A quoted fact often ends in its own full stop; never print "..".
export const endSentence = (text) => String(text).replace(/([.!?…])\.+$/, "$1");
const CLARIFICATION_TITLES = {
  source_quantity_conflict: "Conflicting quantity in source",
  key_risks: "Project constraints",
  submission_details: "Submission details",
  clarification_deadline: "Clarification deadline",
};
const clarificationTitle = (field) => {
  if (!field) return "Bid requirement";
  const words = CLARIFICATION_TITLES[field] || String(field).replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// A proposal belongs to this opportunity only through its explicit deal link.
// Cancelled or withdrawn proposals are skipped; the newest by creation time,
// then by version, wins, whatever order the list arrived in.
const CLOSED_PROPOSALS = new Set(["cancelled", "withdrawn"]);
const createdTime = (quote) => {
  const time = Date.parse(quote?.created_at || "");
  return Number.isNaN(time) ? -Infinity : time;
};
export function linkedProposal(record) {
  const dealId = String(record?.id ?? "");
  if (!dealId) return null;
  return (
    asList(record.quotes)
      .filter(
        (quote) =>
          quote?.id &&
          String(quote.deal ?? "") === dealId &&
          !CLOSED_PROPOSALS.has(String(quote.status || "").toLowerCase()),
      )
      .sort(
        (left, right) =>
          createdTime(right) - createdTime(left) ||
          (Number(right.version) || 0) - (Number(left.version) || 0),
      )[0] || null
  );
}

// Company evidence per tender requirement (server: capability_evidence). A found passage still
// needs a person to confirm it; "unknown" never means Rejlers lacks the capability.
// Register statuses come from an approved Capability Register entry; only "capability_gap" is a gap.
export const CAPABILITY_STATUS = {
  verified: { label: "Verified", tone: "ok" },
  verified_partner: { label: "Verified · with partner", tone: "ok" },
  subcontract_needed: { label: "Subcontracting needed", tone: "warn" },
  capability_gap: { label: "Capability gap", tone: "gap" },
  evidence_found: { label: "Evidence found · to confirm", tone: "found" },
  unknown: { label: "Unknown", tone: "unknown" },
};

const capabilitySource = (row) => {
  const entry = row.capability;
  if (entry) {
    const basis = entry.source_document
      ? `${entry.source_document.title} v${entry.source_document.version}`
      : entry.basis;
    return [`Capability Register: ${entry.name}`, entry.partner_name, basis,
      entry.approved_by && `approved by ${entry.approved_by}`].filter(Boolean).join(" · ");
  }
  return row.evidence
    ? `${row.evidence.title} v${row.evidence.version} (${row.evidence.category}) · ${row.evidence.page}`
    : "";
};

export function capabilityContent(evaluation) {
  const data = evaluation?.capability_evidence;
  if (!data || !Array.isArray(data.requirements) || !data.requirements.length) return null;
  const counts = data.counts || {};
  const library = data.library || {};
  const registered = (counts.verified || 0) + (counts.verified_partner || 0) +
    (counts.subcontract_needed || 0) + (counts.capability_gap || 0);
  const summary =
    data.status === "no_library"
      ? "No approved capability entries or documents are in the Company Evidence Library yet, so every requirement is unknown."
      : registered
        ? `Capability Register covers ${registered} of ${counts.requirements || 0} tender requirements: ${counts.verified || 0} verified, ${counts.verified_partner || 0} with a partner, ${counts.subcontract_needed || 0} needing subcontracting, ${counts.capability_gap || 0} ${counts.capability_gap === 1 ? "gap" : "gaps"}; company evidence found for ${counts.evidence_found || 0} more (to be confirmed by a person); ${counts.unknown || 0} unknown.`
        : `Company evidence found for ${counts.evidence_found || 0} of ${counts.requirements || 0} tender requirements (to be confirmed by a person); ${counts.unknown || 0} unknown.`;
  const pending = [...asList(library.not_read), ...asList(library.unreadable)];
  const named = (status) => distinct(data.requirements.filter((row) => row.status === status)
    .map((row) => row.capability?.partner_name
      ? `${row.capability.name} (${row.capability.partner_name})`
      : row.capability?.name));
  const gaps = named("capability_gap");
  const subcontract = named("subcontract_needed");
  return {
    summary,
    note: data.note || "",
    libraryNote: pending.length
      ? `Not yet read: ${pending.join(", ")}. Refresh the briefing to continue.`
      : "",
    // Shown as concerns for the Sales Manager; the recommendation is not changed by them.
    concerns: distinct([
      gaps.length && `Capability gap in the approved register: ${gaps.join(", ")}`,
      subcontract.length && `Subcontracting needed: ${subcontract.join(", ")}`,
    ]),
    rows: data.requirements.map((row) => {
      const status = CAPABILITY_STATUS[row.status] ? row.status : "unknown";
      return {
        requirement: row.requirement,
        tender: [row.source_file, row.source_page].filter(Boolean).join(" · "),
        status,
        label: CAPABILITY_STATUS[status].label,
        tone: CAPABILITY_STATUS[status].tone,
        found: status !== "unknown",
        evidence: capabilitySource(row),
        quote: row.evidence?.quote || "",
      };
    }),
  };
}

// Tender disciplines against HR's discipline list (server: resource_evidence). Exact headcounts
// arrive only for authorized HR users; employing people never establishes their availability.
export function resourceContent(evaluation) {
  const data = evaluation?.resource_evidence;
  if (!data || !Array.isArray(data.requirements)) return null;
  const hr = Boolean(data.can_view_headcount);
  const rows = data.requirements.map((row) => {
    const matched = asList(row.disciplines);
    const represented = row.status === "represented" && matched.length > 0;
    const employees = matched.reduce((total, item) => total + (Number(item.employees) || 0), 0);
    return {
      requirement: row.requirement,
      tender: [row.source_file, row.source_page].filter(Boolean).join(" · "),
      tone: represented ? "ok" : "unknown",
      label: !represented ? "Unknown"
        : hr ? `Discipline represented (${employees} ${employees === 1 ? "employee" : "employees"})` : "Capability indicated",
      detail: !represented ? "No reliable discipline match in HR."
        : hr ? matched.map((item) => `${item.name}: ${item.employees}`).join(" · ")
          : `Matching discipline exists in HR: ${matched.map((item) => item.name).join(", ")}.`,
    };
  });
  const represented = rows.filter((row) => row.tone === "ok").length;
  return {
    rows,
    summary: rows.length
      ? `${represented} of ${rows.length} tender disciplines match a discipline recorded in HR; availability unknown.`
      : "The tender does not list required disciplines; availability unknown.",
    availability: `Availability unknown: ${data.availability?.reason || "Planning workload cannot be verified."}`,
    note: data.note || "",
  };
}

// Tender commercial terms against approved criteria (server: commercial_evidence). Limits arrive
// only for Commercial Criteria users; an outside term is a concern, never an automatic NO-GO.
export const COMMERCIAL_STATUS = {
  within: { label: "Within criteria", tone: "ok" },
  outside: { label: "Outside criteria", tone: "gap" },
  unknown: { label: "Unknown", tone: "unknown" },
};

export function commercialContent(evaluation) {
  const data = evaluation?.commercial_evidence;
  if (!data || !Array.isArray(data.terms) || !data.terms.length) return null;
  const rows = data.terms.map((term) => {
    const status = COMMERCIAL_STATUS[term.status] ? term.status : "unknown";
    const criterion = term.criterion;
    return {
      term: term.term,
      label: term.label,
      status,
      statusLabel: COMMERCIAL_STATUS[status].label,
      tone: COMMERCIAL_STATUS[status].tone,
      reason: term.reason || "",
      criterion: criterion
        ? [`${criterion.label} v${criterion.version}`, criterion.approved_by && `approved by ${criterion.approved_by}`]
          .filter(Boolean).join(" · ")
        : "No approved criterion",
      limit: criterion?.limit_text ? `Approved limit: ${criterion.limit_text}` : "",
      tender: asList(term.tender).map((row) => ({
        value: row.value,
        source: [row.source_file, row.source_page].filter(Boolean).join(" · "),
        quote: row.source_text || "",
      })),
    };
  });
  const count = (status) => rows.filter((row) => row.status === status).length;
  return {
    rows,
    summary: `Commercial terms against approved criteria: ${count("within")} within, ${count("outside")} outside, ${count("unknown")} unknown.`,
    note: data.note || "",
    concerns: data.terms.filter((term) => term.status === "outside").map((term) =>
      `Commercial term outside approved criteria for Sales Manager review: ${term.label}${asList(term.outside_values).length ? ` (tender: ${term.outside_values.join(", ")})` : ""}`),
  };
}

export function buildAnalysisContent(record, evaluation) {
  const summary = evaluation.opportunity_summary || {};
  const facts = summary.project_facts || {};
  const source = Object.values(facts).flatMap(values).join(" ");
  const lower = source.toLowerCase();
  const has = (pattern) => pattern.test(lower);
  const client = present(summary.client_name)
    ? summary.client_name
    : record.client_name || "Client to confirm";
  const clientDetail = present(summary.client_name) && present(record.client_name) &&
    summary.client_name !== record.client_name
    ? `${client} (Saved CRM client differs from tender: ${record.client_name}; verify identity)`
    : client;
  const project = present(summary.project_name)
    ? summary.project_name
    : record.deal_name || "Opportunity title to confirm";
  const clip = (value, max) =>
    value.length > max ? `${value.slice(0, max).trimEnd()}…` : value;
  // Scope, locations and systems come only from the tender's extracted facts.
  const workstreams =
    distinct(values(facts.scope).slice(0, 3).map((item) => clip(item, 180))).join("; ") ||
    "Scope requires tender review";
  // Same rule as the server summary: labelled values, or short stated lines.
  const locations = distinct(
    asList(facts.locations)
      .map((row) => (typeof row === "string" ? { value: row } : row))
      .filter((row) => row.matched_rule === "section_or_label" ||
        String(row.value || row.finding || "").length <= 60)
      .map((row) => row.value || row.finding),
  ).slice(0, 4);
  const milestones = distinct(
    values(facts.timeline).flatMap((text) =>
      [
        ...text.matchAll(
          /\b(?:Q[1-4]\s+20\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2}|20\d{2}-\d{2}-\d{2})\b/gi,
        ),
      ].map((match) => match[0]),
    ),
  ).slice(0, 4);
  const commercialModel = present(
    evaluation.commercial_attractiveness?.contract_model,
  )
    ? evaluation.commercial_attractiveness.contract_model
    : values(facts.commercial_model)[0];
  const paymentTerms = values(facts.payment_terms)[0];
  const commercialFramework = distinct([
    commercialModel,
    has(/\bfixed[ -]?price\b/) && "Fixed Price allocation referenced in tender",
    has(/\b(?:t\s*&\s*m|time and materials|rate card)\b/) &&
      "T&M rate card referenced in tender",
    paymentTerms,
  ]);
  const tenderReference = distinct(
    [summary.client_reference, summary.rfq_reference].filter(present),
  ).join("; ");
  const locationDetail = present(summary.location)
    ? summary.location
    : locations.join("; ");
  const contractType = present(summary.contract_type)
    ? summary.contract_type
    : values(facts.contract_type)[0];
  const fte = source.match(/\b\d+\s*(?:FTE|full.time equivalents?)\b/i)?.[0];
  const inventory = asList(evaluation.source_inventory);
  const fact = (key) => values(facts[key])[0] || "";
  const short = (value) => clip(value, 165);
  // Close a tender fragment with one full stop, never ",." or "..".
  const close = (value) => `${String(value).replace(/[\s.!?,;:]+$/, "")}.`;
  const capability = capabilityContent(evaluation);
  const resources = resourceContent(evaluation);
  const commercial = commercialContent(evaluation);
  const capabilityCue = asList(evaluation.rejlers_review?.dimensions)
    .find((row) => row.key === "engineering_capability")?.items
    ?.flatMap((row) => asList(row.evidence))[0];

  const summaryRows = [
    ["Opportunity / Title", project],
    ["VF / Quote Code", record.deal_code || "Not assigned"],
    ["Tender Reference", tenderReference || "Reference to confirm"],
    ["Client", clientDetail],
    ["Location", locationDetail || "Location to confirm"],
    ["Primary Scope Workstreams", workstreams],
    [
      "Key Milestones & Schedule",
      distinct([
        "Submission due: " + analysisDueDateTime(record, summary),
        present(summary.submission_date) && present(record.submission_due_date) &&
          summary.submission_date !== record.submission_due_date &&
          `Saved CRM deadline: ${record.submission_due_date}; review whether these are the same milestone (${facts.submission_details?.[0]?.source_file || "tender"}, ${facts.submission_details?.[0]?.source_page || "location unavailable"}).`,
        ...milestones,
      ]).join("; ") || "Schedule requires confirmation",
    ],
    ["Contract Type", contractType || "Contract type to confirm"],
    [
      "Commercial Framework",
      commercialFramework.join("; ") || "Commercial terms require review",
    ],
    // A list, so each source file reads on its own line.
    ["Available Source Files", inventory.length ? inventory.map((item) =>
      `${item.name} (${item.purpose && item.purpose !== "Purpose to verify" ? `likely ${item.purpose} by filename` : "purpose to verify"}${item.status !== "ready" ? `; ${item.status || "unread"}` : ""})`
    ) : "No source inventory available"],
  ];
  const detailedSections = [
    {
      title: "Scope vs. Capabilities",
      bullets: distinct([
        close("Tender scope: " + workstreams),
        fact("technologies") && `Tender systems and technologies: ${short(fact("technologies"))}.`,
        capabilityCue && `Tender requirement for capability review: ${short(capabilityCue.text || "")} (${capabilityCue.source_file || "source"}, ${capabilityCue.source_page || "location unavailable"}).`,
        capability
          ? capability.summary
          : "Confirm Rejlers delivery fit against the approved capability and partner roster.",
      ]),
    },
    {
      title: "Strategic Fit",
      bullets: distinct([
        present(summary.client_name) && `Tender client: ${client}.`,
        locations[0] && `Delivery geography: ${short(locations[0])}.`,
        "Compare the client, market and service scope with approved sales priorities.",
      ]),
    },
    {
      title: "Resource Requirements",
      bullets: distinct([
        locations.length &&
          `Delivery locations stated in the tender: ${short(locations.join("; "))}.`,
        fact("disciplines") && `Disciplines required: ${short(fact("disciplines"))}.`,
        fte && "The tender references " + fte + " of core-team capacity.",
        resources?.summary,
        "Validate named FTE commitments, partner availability, and rules for overlapping assignments.",
      ]),
    },
    {
      title: "Execution & Schedule Risk",
      bullets: distinct([
        fact("key_risks") && `Tender risk: ${short(fact("key_risks"))}.`,
        has(/\b(?:shutdown|freeze|downtime)\b/) &&
          "Align delivery milestones with the shutdown, freeze or downtime windows stated in the tender.",
        "Agree the dependency plan before final bid commitment.",
      ]),
    },
    {
      title: "Commercial Attractiveness",
      bullets: distinct([
        fact("commercial_model") && `Tender commercial model: ${short(fact("commercial_model"))}.`,
        fact("payment_terms") && `Payment terms: ${short(fact("payment_terms"))}.`,
        commercial?.summary,
        "Profitability and bid effort require an approved estimate and commercial review.",
      ]),
    },
    {
      title: "Schedule Feasibility",
      bullets: distinct([
        present(summary.submission_date) && `Tender submission date: ${summary.submission_date}.`,
        fact("timeline") && close(`Delivery timing: ${short(fact("timeline"))}`),
        "Confirm the submission window and delivery capacity before committing.",
      ]),
    },
  ];
  const clarificationRows = [];
  for (const item of asList(evaluation.critical_clarifications)) {
    const question = typeof item === "string" ? item : item?.question;
    if (!question) continue;
    if (
      clarificationRows.some(
        (row) => row.request.toLowerCase() === question.toLowerCase(),
      )
    )
      continue;
    clarificationRows.push({ title: clarificationTitle(item?.field), request: question,
      evidence: asList(item?.evidence) });
  }
  const coverageRows = asList(evaluation.evidence_coverage);
  const coverage = (coverageRows.length ? coverageRows : [
    { title: "Operational integrations", evidence: asList(facts.technologies)
      .filter((row) => /integrat/i.test(row.value || row.finding || "")) },
    { title: "Data migration and governance", evidence: asList(facts.scope)
      .filter((row) => /data migration|data governance/i.test(row.value || row.finding || "")) },
  ]).map((group) => ({
    ...group,
    evidence: asList(group.evidence).map((item) => ({ ...item,
      sourceId: item.source_id || item.sourceId })),
  }));
  const drivers = distinct([
    fact("scope") && `Client scope: ${short(fact("scope"))}`,
    fact("deliverables") && `Required output: ${short(fact("deliverables"))}`,
    fact("submission_details") && `Submission requirement: ${short(fact("submission_details"))}`,
  ]).slice(0, 3);
  return {
    client,
    project,
    capability,
    resources,
    commercial,
    summaryRows,
    detailedSections: detailedSections.map((section) => ({
      ...section,
      bullets: section.bullets.map(endSentence),
    })),
    coverage,
    drivers: drivers.length ? drivers : ["No tender decision drivers established from readable sources."],
    concerns: distinct([
      ...(capability?.concerns || []),
      ...(commercial?.concerns || []),
      fact("key_risks") && `Tender risk: ${short(fact("key_risks"))}`,
      inventory.some((item) => item.status !== "ready") && "Some source files were not fully read; check source coverage.",
      "Internal capability and qualification compliance unconfirmed; capacity and commercial return require confirmation.",
    ]).slice(0, 3 + (capability?.concerns?.length || 0) + (commercial?.concerns?.length || 0)),
    // Every clarification the server returns is shown; none are dropped here.
    clarificationRows,
  };
}
