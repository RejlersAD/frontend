import test from "node:test";
import assert from "node:assert/strict";
import { buildAnalysisContent, capabilityContent, clipWords, commercialContent, decisionScorecard, decisionSteps,
  linkedProposal, resourceContent } from "../src/pages/Sales/salesAnalysisContent.js";
import { deadlineCheck } from "../src/pages/Sales/salesAnalysisDeadline.js";

const TODAY = new Date(2026, 11, 23);
const statusOf = (cards) => Object.fromEntries(cards.map((card) => [card.key, card.status]));

test("deadline check counts days left and flags a tender date that differs from the record", () => {
  const same = deadlineCheck({ submission_due_date: "2026-12-30" }, { submission_date: "2026-12-30" }, TODAY);
  assert.equal(same.daysLeft, 7);
  assert.equal(same.daysText, "7 days left");
  assert.equal(same.conflict, false);
  const conflict = deadlineCheck({ submission_due_date: "2026-12-30" }, { submission_date: "2026-09-08" }, TODAY);
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.tenderLabel, "8 Sep 2026");
  assert.equal(conflict.savedLabel, "30 Dec 2026");
  assert.match(conflict.daysText, /^passed \d+ days ago$/);
  assert.equal(deadlineCheck({}, {}, TODAY).date, "");
});

test("long tender text is cut at a word boundary, never mid-word", () => {
  const text = "The scope of this consultancy framework is as follows. 6.1 PACKAGE A – HSEIA AND ASSOCIATED STUDIES A2 Concept HSE Studies such as Coarse QRA";
  const short = clipWords(text, 60);
  assert.ok(short.endsWith("…"));
  assert.ok(text.startsWith(short.slice(0, -1)));
  assert.match(text.slice(short.length - 1), /^[\s.,;:–-]/);
  assert.equal(clipWords("Short line.", 60), "Short line.");
});

test("scorecard: each tender type gets status only from evidence it has", () => {
  const deadline = (date) => deadlineCheck({}, { submission_date: date }, TODAY);
  // Engineering tender: register gap, outside payment term, close deadline, risks and an unread file.
  const engineering = statusOf(decisionScorecard({
    opportunity_summary: { project_facts: { key_risks: [{ value: "Shutdown window" }] } },
    source_inventory: [{ status: "ready" }, { status: "partial" }],
    capability_evidence: { counts: { requirements: 3, verified: 1, capability_gap: 1, unknown: 1 } },
    resource_evidence: { requirements: [{ status: "represented" }, { status: "unknown" }] },
    commercial_evidence: { terms: [{ status: "outside", criterion: {} }, { status: "within", criterion: {} }] },
  }, deadline("2026-12-27")));
  assert.deepEqual(engineering, { scope: "concern", strategic: "supports", resources: "unknown",
    risk: "concern", commercial: "concern", schedule: "concern" });
  // Services RFQ: verified scope, all disciplines in HR, terms within, enough time.
  const services = statusOf(decisionScorecard({
    opportunity_summary: { project_facts: {} }, source_inventory: [{ status: "ready" }],
    capability_evidence: { counts: { requirements: 2, verified: 2 } },
    resource_evidence: { requirements: [{ status: "represented" }] },
    commercial_evidence: { terms: [{ status: "within", criterion: {} }, { status: "unknown", criterion: null }] },
  }, deadline("2027-01-31")));
  assert.deepEqual(services, { scope: "supports", strategic: "supports", resources: "supports",
    risk: "unknown", commercial: "supports", schedule: "supports" });
  // Supply tender with nothing checked: everything stays unknown, never a concern.
  const supply = decisionScorecard({ opportunity_summary: { project_facts: {} } }, deadline(""));
  assert.ok(supply.every((card) => card.status === "unknown"));
  assert.match(supply.find((card) => card.key === "strategic").reason, /Sales Manager's view/);
});

test("next steps follow what is open, and a recorded decision changes the path", () => {
  const evaluation = {
    source_inventory: [{ status: "ready" }, { status: "partial" }],
    critical_clarifications: [{ question: "A?" }, { question: "B?" }],
    capability_evidence: { counts: { requirements: 2, unknown: 2 } },
    resource_evidence: { requirements: [{ status: "unknown" }] },
    commercial_evidence: { terms: [{ status: "unknown" }] },
  };
  const conflict = deadlineCheck({ submission_due_date: "2026-12-30" }, { submission_date: "2026-12-29" }, TODAY);
  const open = decisionSteps({ evaluation, deadline: conflict, decision: "", canDecide: true });
  assert.deepEqual(open.map((step) => step.key), ["deadline", "clarify", "sources", "capability", "resources", "commercial", "decision"]);
  assert.equal(open[1].label, "Send 2 clarifications to the client");
  assert.equal(open.at(-1).action.type, "decision");
  const locked = decisionSteps({ evaluation: {}, deadline: conflict, decision: "", canDecide: false });
  assert.equal(locked.at(-1).action, null);
  const eoi = decisionSteps({ evaluation: {}, deadline: {}, decision: "GO", proposalPath: false });
  assert.deepEqual(eoi.slice(-2).map((step) => [step.key, step.done]), [["decision", true], ["eoi", false]]);
  const proposal = decisionSteps({ evaluation: {}, deadline: {}, decision: "GO", proposalPath: true, proposalQuote: { id: "q" } });
  assert.equal(proposal.at(-1).label, "Continue the technical proposal");
  const regret = decisionSteps({ evaluation, deadline: conflict, decision: "NO-GO" });
  assert.deepEqual(regret.map((step) => step.key), ["decision", "regret", "close"]);
});

test("the next step after a Go follows the client request type", () => {
  const after = (workflow, extra = {}) =>
    decisionSteps({ evaluation: {}, deadline: {}, decision: "GO", workflow, ...extra }).at(-1);
  assert.equal(after("quotation", { proposalPath: true }).label, "Prepare the quotation");
  assert.equal(after("information_response").label, "Prepare the information response");
  assert.equal(after("information_response").action, undefined);
  assert.equal(after("prequalification").label, "Complete the prequalification questionnaire");
  assert.equal(after("unconfirmed").key, "request_type");
  assert.equal(after("proposal", { proposalPath: true }).label, "Prepare the technical proposal");
  assert.equal(after("eoi_letter").key, "eoi");
  // A proposal already started is always continued.
  assert.equal(after("quotation", { proposalPath: true, proposalQuote: { id: "q" } }).label,
    "Continue the technical proposal");
});

test("drivers need positive evidence; concerns name the deadline conflict", () => {
  const none = buildAnalysisContent({}, { opportunity_summary: { project_facts: {} } }, { today: TODAY });
  assert.match(none.drivers[0], /^No positive evidence yet/);
  const built = buildAnalysisContent({ submission_due_date: "2026-12-30" }, {
    opportunity_summary: { submission_date: "2026-09-08", project_facts: {} },
    capability_evidence: { counts: { requirements: 2, verified: 1, unknown: 1 }, requirements: [] },
    commercial_evidence: { terms: [{ term: "retention", label: "Retention", status: "within", criterion: {} }] },
  }, { today: TODAY });
  assert.deepEqual(built.drivers, ["1 tender requirement verified in the Capability Register",
    "Within approved commercial criteria: Retention"]);
  assert.equal(built.concerns[0], "Submission dates differ: tender 8 Sep 2026, record 30 Dec 2026");
});

const disciplines = (hr) => ({ resource_evidence: {
  can_view_headcount: hr, note: "Employing people does not establish availability.",
  availability: { status: "unknown", reason: "Planning workload cannot be verified: Planning resources are not linked to employees." },
  requirements: [
    { requirement: "Process and piping engineering", source_file: "SOW.pdf", source_page: "Page 3", status: "represented",
      disciplines: hr ? [{ name: "Process", employees: 2 }, { name: "Piping", employees: 1 }] : [{ name: "Process" }, { name: "Piping" }] },
    { requirement: "Marine geotechnical specialists", source_file: "SOW.pdf", source_page: "Page 3", status: "unknown", disciplines: [] },
  ] } });

test("HR users see discipline headcounts; other users see only an indication; availability stays unknown", () => {
  const hr = resourceContent(disciplines(true));
  assert.equal(hr.rows[0].label, "Discipline represented (3 employees)");
  assert.equal(hr.rows[0].detail, "Process: 2 · Piping: 1");
  assert.equal(hr.rows[1].label, "Unknown");
  const sales = resourceContent(disciplines(false));
  assert.equal(sales.rows[0].label, "Capability indicated");
  assert.equal(sales.rows[0].detail, "Matching discipline exists in HR: Process, Piping.");
  assert.doesNotMatch(JSON.stringify(sales), /employees\)/);
  assert.match(sales.availability, /^Availability unknown: Planning workload cannot be verified/);
  assert.match(sales.summary, /1 of 2 tender disciplines .*availability unknown/);
});

test("commercial terms cite criterion and tender, show limits only when sent, and outside terms are concerns", () => {
  const term = (name, label, status, extra = {}) => ({ term: name, label, status, reason: `${label} reason.`,
    tender: [{ value: "90 days", source_file: "ITT.pdf", source_page: "Page 4", source_text: "Payment within 90 days of invoice." }],
    outside_values: status === "outside" ? ["90 days"] : [], criterion: null, ...extra });
  const evaluation = (limits) => ({ decision: { recommendation: "CONDITIONAL_GO" }, opportunity_summary: { project_facts: {} },
    commercial_evidence: { can_view_limits: limits, note: "Not an automatic NO-GO.", terms: [
      term("contract_type", "Contract type", "within", { criterion: { label: "Accepted contract types", version: 1, approved_by: "Finance Lead",
        ...(limits ? { limit_text: "Lump sum" } : {}) } }),
      term("payment_period", "Payment terms", "outside", { criterion: { label: "Maximum payment period (days)", version: 2,
        approved_by: "Finance Lead", ...(limits ? { limit_text: "60 days" } : {}) } }),
      term("delay_penalty_cap", "Delay penalties", "unknown", { tender: [] }),
      term("retention", "Retention", "unknown", { tender: [] }),
    ] } });
  const sales = commercialContent(evaluation(false));
  assert.deepEqual(sales.rows.map((row) => row.statusLabel), ["Within criteria", "Outside criteria", "Unknown", "Unknown"]);
  assert.equal(sales.rows[1].criterion, "Maximum payment period (days) v2 · approved by Finance Lead");
  assert.equal(sales.rows[1].limit, "");
  assert.equal(sales.rows[1].tender[0].source, "ITT.pdf · Page 4");
  assert.equal(sales.rows[2].criterion, "No approved criterion");
  assert.match(sales.summary, /1 within, 1 outside, 2 unknown/);
  assert.equal(commercialContent(evaluation(true)).rows[1].limit, "Approved limit: 60 days");
  const built = buildAnalysisContent({}, evaluation(false));
  assert.equal(built.concerns[0], "Commercial term outside approved criteria for Sales Manager review: Payment terms (tender: 90 days)");
  assert.match(built.detailedSections.find((section) => section.title === "Commercial Attractiveness").bullets.join(" "),
    /1 within, 1 outside/);
  assert.equal(commercialContent({}), null);
});

test("company evidence rows cite the document and keep unknown distinct from a gap", () => {
  const evaluation = { capability_evidence: { status: "partial", note: "Unknown is not a gap.",
    counts: { requirements: 2, evidence_found: 1, unknown: 1 },
    library: { not_read: ["Reference list"], unreadable: [] },
    requirements: [
      { requirement: "Acoustic leak detection survey.", source_file: "SOW.pdf", source_page: "Page 3",
        status: "evidence_found", evidence: { title: "Service portfolio", version: 2,
          category: "Company capability statement", page: "Page 4", quote: "We deliver acoustic surveys." } },
      { requirement: "Marine piling design.", source_file: "SOW.pdf", source_page: "Page 5", status: "unknown", evidence: null },
    ] }, opportunity_summary: { project_facts: {} } };
  const content = capabilityContent(evaluation);
  assert.match(content.summary, /found for 1 of 2 .*to be confirmed by a person.*1 unknown/);
  assert.equal(content.rows[0].evidence, "Service portfolio v2 (Company capability statement) · Page 4");
  assert.equal(content.rows[1].found, false);
  assert.match(content.libraryNote, /Reference list/);
  const built = buildAnalysisContent({}, evaluation);
  assert.match(built.detailedSections[0].bullets.join(" "), /found for 1 of 2/);
  assert.doesNotMatch(built.detailedSections[0].bullets.join(" "), /partner roster/);
  assert.equal(capabilityContent({}), null);
  assert.match(capabilityContent({ capability_evidence: { status: "no_library", requirements: [{ requirement: "x" }] } }).summary,
    /No approved capability entries or documents/);
});

test("register statuses get their own labels and gaps become concerns without a recommendation change", () => {
  const capability = (name, delivery, partner = "") => ({ name, delivery, partner_name: partner,
    basis: "Approved statement", source_document: null, approved_by: "Sales Manager" });
  const evaluation = { decision: { recommendation: "GO" }, capability_evidence: { status: "ready", note: "",
    counts: { requirements: 5, verified: 1, verified_partner: 1, subcontract_needed: 1, capability_gap: 1,
      evidence_found: 0, unknown: 1 },
    library: {}, requirements: [
      { requirement: "Acoustic leak detection survey.", status: "verified", capability: capability("Acoustic leak detection", "in_house") },
      { requirement: "HAZOP workshop.", status: "verified_partner", capability: capability("HAZOP", "partner", "Partner Co") },
      { requirement: "Topographic survey.", status: "subcontract_needed", capability: capability("Topographic survey", "subcontract_only", "Survey Co") },
      { requirement: "Marine piling design.", status: "capability_gap", capability: capability("Marine piling design", "not_offered") },
      { requirement: "Drone inspection.", status: "unknown", evidence: null },
    ] }, opportunity_summary: { project_facts: {} } };
  const content = capabilityContent(evaluation);
  assert.deepEqual(content.rows.map((row) => row.label), ["Verified", "Verified · with partner",
    "Subcontracting needed", "Capability gap", "Unknown"]);
  assert.match(content.rows[1].evidence, /Capability Register: HAZOP · Partner Co · Approved statement · approved by Sales Manager/);
  assert.match(content.summary, /Capability Register covers 4 of 5 .*1 gap;.*1 unknown/);
  const built = buildAnalysisContent({}, evaluation);
  assert.equal(built.concerns[0], "Capability gap in the approved register: Marine piling design");
  assert.equal(built.concerns[1], "Subcontracting needed: Topographic survey (Survey Co)");
  assert.equal(built.concerns.length, 3);
  assert.equal(evaluation.decision.recommendation, "GO");
});

test("linked proposal uses the deal link, skips closed ones and sorts by creation then version", () => {
  const quotes = [
    { id: "old", deal: "d1", status: "draft", version: 1, created_at: "2026-11-01T08:00:00Z" },
    { id: "other-deal", deal: "d2", status: "draft", version: 1, created_at: "2026-12-20T08:00:00Z" },
    { id: "cancelled", deal: "d1", status: "cancelled", version: 1, created_at: "2026-12-19T08:00:00Z" },
    { id: "v1", deal: "d1", status: "draft", version: 1, created_at: "2026-12-10T08:00:00Z" },
    { id: "v2", deal: "d1", status: "internal_review", version: 2, created_at: "2026-12-10T08:00:00Z" },
    { id: "no-date", deal: "d1", status: "draft", version: 9 },
  ];
  assert.equal(linkedProposal({ id: "d1", quotes })?.id, "v2");
  assert.equal(linkedProposal({ id: "d1", quotes: [...quotes].reverse() })?.id, "v2");
  assert.equal(linkedProposal({ id: "d3", quotes }), null);
  assert.equal(linkedProposal({ id: "d1", quotes: [quotes[2]] }), null);
  assert.equal(linkedProposal({ id: "d1" }), null);
});

test("management content uses tender facts and leaves unsupported specialist claims out", () => {
  const result = buildAnalysisContent(
    { deal_code: "Q-102126", deal_name: "ERP Transformation", client_name: "ADNOC L&S" },
    { opportunity_summary: {
      project_name: "ADNOC L&S ERP Transformation", client_name: "ADNOC L&S",
      submission_date: "2026-11-27",
      project_facts: {
        scope: [{ value: "OneERP implementation and GBS operating model across ADNOC L&S subsidiaries" }],
        technologies: [{ value: "SAP S/4HANA upgrade; IMOS and AMOS integrations" }],
        timeline: [{ value: "Design through Q4 2026 and rollout in Q1 2027" }],
        commercial_model: [{ value: "T&M" }],
        payment_terms: [{ value: "Milestone payments" }],
      },
    }, commercial_attractiveness: { contract_model: "T&M" } },
  );
  assert.equal(result.summaryRows[1][1], "Q-102126");
  assert.match(result.summaryRows.find(([label]) => label === "Primary Scope Workstreams")[1], /ERP implementation/);
  assert.match(result.summaryRows.find(([label]) => label === "Commercial Framework")[1], /T&M/);
  assert.equal(result.clarificationRows.length, 0);
  assert.ok(result.detailedSections.some((section) => section.title === "Resource Requirements"));
  assert.doesNotMatch(JSON.stringify(result), /Tricentis Tosca/);
});

test("saved CRM values remain distinct from tender facts and uncovered topics are visible", () => {
  const result = buildAnalysisContent(
    { deal_code: "Q-1", client_name: "RADAI Test Client", submission_due_date: "2026-11-19" },
    { opportunity_summary: { client_name: "ADNOC Logistics & Services", submission_date: "2026-07-06",
      project_facts: { technologies: [{ value: "IMOS integrates with SAP", source_file: "SOW.pdf", source_page: "Page 9" }],
        submission_details: [{ value: "6 July 2026", source_file: "Invitation.eml", source_page: "Email body" }] } } },
  );
  assert.match(result.summaryRows.find(([label]) => label === "Client")[1], /differs from tender/);
  assert.match(result.summaryRows.find(([label]) => label === "Key Milestones & Schedule")[1], /review whether/);
  assert.match(result.summaryRows.find(([label]) => label === "Key Milestones & Schedule")[1], /Invitation\.eml, Email body/);
  assert.equal(result.coverage.find((group) => group.title === "Operational integrations").evidence.length, 1);
  assert.equal(result.coverage.find((group) => group.title === "Data migration and governance").evidence.length, 0);
});

test("tooling is mentioned only when the source contains it", () => {
  const result = buildAnalysisContent({ deal_code: "Q-1" }, {
    opportunity_summary: { project_facts: { technologies: [{ value: "Tricentis Tosca test automation" }] } },
  });
  assert.match(result.detailedSections[0].bullets.join(" "), /Tricentis Tosca/);
});

test("server source coverage retains its page identity", () => {
  const result = buildAnalysisContent({ deal_code: "Q-1" }, {
    evidence_coverage: [{ title: "IMOS voyage accounting", mentions: 2, evidence: [
      { text: "IMOS sends invoices to SAP", source_file: "SOW.pdf", source_page: "Page 18", source_id: "sow-1" },
    ] }],
    opportunity_summary: { project_facts: {} },
  });
  assert.equal(result.coverage.length, 1);
  assert.equal(result.coverage[0].mentions, 2);
  assert.equal(result.coverage[0].evidence[0].sourceId, "sow-1");
});

test("source-backed clarification retains its exact citation", () => {
  const result = buildAnalysisContent({ deal_code: "Q-1" }, {
    critical_clarifications: [{ field: "source_quantity_conflict", question: "Please confirm eight (12).",
      evidence: [{ source_file: "SOW.pdf", source_page: "Page 27", source_text: "eight (12) weeks" }] }],
    opportunity_summary: { project_facts: {} },
  });
  assert.equal(result.clarificationRows[0].evidence[0].source_page, "Page 27");
  assert.equal(result.clarificationRows[0].title, "Conflicting quantity in source");
});

test("engineering tender gets no ERP or fixed-city wording and every clarification", () => {
  const critical_clarifications = Array.from({ length: 10 }, (_, index) => ({
    field: index ? `field_${index}` : "payment_terms", question: `Question ${index}?`,
  }));
  const result = buildAnalysisContent({ deal_code: "Q-2" }, {
    critical_clarifications,
    source_inventory: [{ name: "SOW.pdf", purpose: "Scope of Work", status: "ready" },
      { name: "Drawings.pdf", purpose: "Drawings", status: "partial" }],
    opportunity_summary: {
      client_reference: "T-123", location: "Mesaieed, Qatar", contract_type: "Call-off",
      project_facts: {
        scope: [{ value: "FEED for flare system replacement including infrastructure tie-ins" }],
        locations: [{ value: "Mesaieed, Qatar" }],
        disciplines: [{ value: "Process, piping and instrumentation engineering" }],
      },
    },
  });
  const row = (label) => result.summaryRows.find(([name]) => name === label)?.[1];
  const text = JSON.stringify(result);
  assert.doesNotMatch(text, /ERP|OneERP|SAP|GBS|Abu Dhabi|Dubai|London|Singapore|Mumbai/);
  assert.match(row("Primary Scope Workstreams"), /FEED for flare system/);
  assert.equal(row("Tender Reference"), "T-123");
  assert.equal(row("Location"), "Mesaieed, Qatar");
  assert.equal(row("Contract Type"), "Call-off");
  assert.equal(row("In-Scope Subsidiaries / Entities"), undefined);
  assert.equal(row("Available Source Files").length, 2);
  assert.match(row("Available Source Files")[1], /partial/);
  assert.equal(result.clarificationRows.length, 10);
  assert.equal(result.clarificationRows[0].title, "Payment terms");
  assert.match(result.detailedSections[2].bullets.join(" "), /Process, piping/);
});

test("long unlabelled location lines stay out of the summary; labelled ones stay", () => {
  const long = "Group Company A: Onshore oil & gas production, processing, storage and transportation.";
  const result = buildAnalysisContent({ deal_code: "Q-3" }, { opportunity_summary: { project_facts: {
    locations: [{ value: long, matched_rule: "content_pattern" },
      { value: "Industrial Area, Plot 7", matched_rule: "content_pattern" }],
  } } });
  const location = result.summaryRows.find(([name]) => name === "Location")[1];
  assert.equal(location, "Industrial Area, Plot 7");
  assert.doesNotMatch(JSON.stringify(result.detailedSections), /Group Company A/);
  const labelled = buildAnalysisContent({ deal_code: "Q-3" }, { opportunity_summary: { project_facts: {
    locations: [{ value: long, matched_rule: "section_or_label" }] } } });
  assert.equal(labelled.summaryRows.find(([name]) => name === "Location")[1], long);
});


test("Rejlers evidence enriches existing sections without implying internal capability", () => {
  const result = buildAnalysisContent({}, { rejlers_review: { dimensions: [{
    key: "engineering_capability", title: "Engineering capability match", items: [{ evidence: [{
      text: "Provide FEED services", source_file: "SOW.pdf", source_page: "Page 8",
    }] }],
  }] } });
  assert.equal(result.detailedSections.length, 6);
  assert.equal(result.summaryRows.length, 10);
  assert.match(result.detailedSections[0].bullets.join(" "), /Provide FEED services.*SOW.pdf, Page 8/);
  assert.match(result.concerns.join(" "), /capability and qualification compliance unconfirmed/);
  assert.doesNotMatch(JSON.stringify(result), /92%|Fully compliant|Strong position/);
});
