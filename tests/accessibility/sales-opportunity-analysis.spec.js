import { test, expect } from "@playwright/test";

// Synthetic tenders of different types. No client, project or tender text is real.
const DEAL = "7d0c2f4e-1111-4a5b-9c3d-000000000001";
const fact = (value, page = "Page 4") => ({
  value, finding: value, source_file: "02. SOW.pdf", source_page: page,
});
const engineeringEvaluation = (recommendation = "CONDITIONAL_GO") => ({
  evaluation_version: "tender_evaluation_v3_client_questions",
  opportunity_summary: {
    project_name: "Flare System Replacement Project",
    client_name: "Example Petrochemical Company",
    client_reference: "T-2026-0417",
    location: "Industrial City, Example Country",
    contract_type: "Lump sum services",
    submission_date: "2026-12-30",
    project_facts: {
      scope: [fact("The Contractor shall perform FEED for the flare system replacement.")],
      deliverables: [fact("The Contractor shall submit P&ID drawings and hydraulic calculations.")],
      disciplines: [fact("Process, piping and instrumentation engineering")],
      technologies: [fact("The Consultant shall use a 3D plant design tool for the model.")],
      locations: [fact("The facility is located in Industrial City.")],
      key_risks: [fact("Tie-ins must be completed during the planned shutdown window.")],
      timeline: [fact("FEED shall be completed within 16 weeks of award.")],
      submission_details: [fact("Submission deadline: 30 December 2026", "Page 1")],
    },
  },
  source_inventory: [
    { name: "01. ITT.pdf", purpose: "ITT", status: "ready" },
    { name: "02. SOW.pdf", purpose: "Scope of Work", status: "ready" },
    { name: "03. Drawings list.pdf", purpose: "Drawings", status: "partial" },
  ],
  critical_clarifications: [
    { field: "source_quantity_conflict", question: "Please confirm the quantity stated as eight (12) in the source.",
      evidence: [{ source_file: "02. SOW.pdf", source_page: "Page 9", source_text: "eight (12) tie-ins" }] },
    ...["payment_terms", "commercial_model", "clarification_deadline", "contract_type", "client",
      "project_name", "key_risks", "submission_details"].map((field) => ({
      field, question: `Please confirm the ${field.replaceAll("_", " ")}.`, evidence: [],
    })),
  ],
  decision: { recommendation, decision_rationale: "The cited tender scope supports a conditional pursuit review." },
  capability_evidence: {
    status: "ready", note: "Evidence found means a person must confirm it. Unknown means no approved evidence was found, not that Rejlers lacks the capability.",
    counts: { requirements: 2, evidence_found: 1, unknown: 1 }, library: { documents: 2, not_read: [], unreadable: [] },
    requirements: [
      { requirement: "The Contractor shall perform FEED for the flare system replacement.", kind: "scope",
        source_file: "02. SOW.pdf", source_page: "Page 4", status: "evidence_found",
        evidence: { document_id: "doc-1", title: "Example service portfolio", version: 3,
          category: "Company capability statement", page: "Page 6",
          quote: "Example Engineering delivers FEED for flare and relief systems." } },
      { requirement: "The Contractor shall submit P&ID drawings and hydraulic calculations.", kind: "deliverables",
        source_file: "02. SOW.pdf", source_page: "Page 4", status: "unknown", evidence: null },
    ],
  },
});
const registered = (requirement, status, name, delivery, partner = "") => ({
  requirement, kind: "scope", source_file: "02. SOW.pdf", source_page: "Page 5", status, evidence: null,
  capability: { id: name, name, terms: [], delivery, partner_name: partner, basis: "Approved service line statement.",
    source_document: null, approved_by: "Sales Manager", approved_at: "2026-12-20T08:00:00Z", valid_until: null },
});
// Approved register entries classify requirements; the evaluation's recommendation stays as it is.
function registerEvaluation() {
  const evaluation = engineeringEvaluation("CONDITIONAL_GO");
  evaluation.capability_evidence = {
    status: "ready", note: "Only an explicit approved register entry is a gap.",
    counts: { requirements: 5, verified: 1, verified_partner: 1, subcontract_needed: 1, capability_gap: 1,
      evidence_found: 0, unknown: 1 },
    library: { documents: 0, not_read: [], unreadable: [], register_entries: 4 },
    requirements: [
      registered("Acoustic leak detection survey of the gas plant.", "verified", "Acoustic leak detection", "in_house"),
      registered("HAZOP workshop facilitation for the new unit.", "verified_partner", "HAZOP", "partner", "Example Partner Co"),
      registered("Topographic survey of the plot boundary.", "subcontract_needed", "Topographic survey", "subcontract_only", "Example Survey Co"),
      registered("Marine piling design for the jetty extension.", "capability_gap", "Marine piling design", "not_offered"),
      { requirement: "Drone inspection of the flare stack.", kind: "scope", source_file: "02. SOW.pdf",
        source_page: "Page 6", status: "unknown", evidence: null },
    ],
  };
  return evaluation;
}
// Phase C: tender disciplines against HR and commercial terms against approved criteria.
const cited = (value, page, text) => ({ value, source_file: "01. ITT.pdf", source_page: page, source_text: text });
const criterion = (label, version, limit) => ({ id: label, label, version, approved_by: "Finance Lead",
  approved_at: "2026-12-20T08:00:00Z", ...(limit ? { limit_text: limit } : {}) });
function phaseCEvaluation({ hr, limits, terms, disciplines }) {
  const evaluation = engineeringEvaluation("CONDITIONAL_GO");
  evaluation.resource_evidence = {
    can_view_headcount: hr, note: "A matching discipline does not establish availability for this project.",
    availability: { status: "unknown", reason: "Planning workload cannot be verified: Planning resources are not linked to employees." },
    requirements: disciplines.map(([requirement, matched]) => ({
      requirement, source_file: "02. SOW.pdf", source_page: "Page 3", status: matched.length ? "represented" : "unknown",
      disciplines: matched.map(([name, employees]) => (hr ? { name, employees } : { name })),
    })),
  };
  evaluation.commercial_evidence = { can_view_limits: limits, note: "An outside term is a concern for Sales Manager review, not an automatic NO-GO.",
    terms: terms.map(([term, label, status, reason, tender, outside, ref]) => ({
      term, label, status, reason, tender, outside_values: outside, criterion: ref })) };
  return evaluation;
}
const SERVICES_RFQ = phaseCEvaluation({ hr: false, limits: false,
  disciplines: [["Process and instrumentation engineering", [["Process", 4], ["I&C", 3]]], ["Marine geotechnical specialists", []]],
  terms: [
    ["contract_type", "Contract type", "within", "Tender contract type T&M is an approved contract type.",
      [cited("T&M", "Page 2", "Pricing model: T&M rate card.")], [], criterion("Accepted contract types", 1)],
    ["payment_period", "Payment terms", "outside", "Tender states 90 days, above the approved maximum.",
      [cited("90 days", "Page 4", "Payment shall be made within ninety (90) days of receipt of invoice.")], ["90 days"],
      criterion("Maximum payment period (days)", 2)],
    ["delay_penalty_cap", "Delay penalties", "unknown", "The tender does not state a cap on delay penalties.", [], [],
      criterion("Maximum delay-penalty cap (%)", 1)],
    ["retention", "Retention", "unknown", "No approved commercial criterion for retention yet.",
      [cited("5%", "Page 5", "A retention of 5% shall be withheld.")], [], null],
  ] });
const ENGINEERING_HR = phaseCEvaluation({ hr: true, limits: true,
  disciplines: [["Process and instrumentation engineering", [["Process", 4], ["I&C", 3]]]],
  terms: [
    ["contract_type", "Contract type", "within", "Tender contract type lump sum is an approved contract type.",
      [cited("lump sum", "Page 2", "The Work will be executed on a lump sum basis.")], [], criterion("Accepted contract types", 1, "Lump sum, T&M")],
    ["payment_period", "Payment terms", "within", "Tender states 60 days, within the approved maximum.",
      [cited("60 days", "Page 4", "Payment within sixty (60) days of invoice.")], [], criterion("Maximum payment period (days)", 2, "60 days")],
    ["delay_penalty_cap", "Delay penalties", "within", "Tender states 10%, within the approved maximum.",
      [cited("10%", "Page 6", "Liquidated damages up to a maximum of 10% of the Contract Price.")], [], criterion("Maximum delay-penalty cap (%)", 1, "10%")],
    ["retention", "Retention", "within", "Tender states 5%, within the approved maximum.",
      [cited("5%", "Page 5", "A retention of 5% shall be withheld.")], [], criterion("Maximum retention (%)", 1, "10%")],
  ] });
const SUPPLY_SILENT = phaseCEvaluation({ hr: false, limits: false, disciplines: [],
  terms: ["contract_type", "payment_period", "delay_penalty_cap", "retention"].map((term) =>
    [term, term.replaceAll("_", " "), "unknown", "The tender does not state it.", [], [], null]) });

const quote = (id, extra) => ({ id, deal: DEAL, quote_number: id.toUpperCase(), status: "draft", version: 1, ...extra });

const SCENARIOS = {
  engineeringWithProposal: {
    record: { id: DEAL, deal_code: "Q-900001", deal_name: "Flare replacement", client_name: "Example Petrochemical Company",
      opportunity_type: "tender", stage: "proposal", bid_decision: "bid",
      quotes: [
        quote("p-old", { created_at: "2026-11-02T08:00:00Z" }),
        quote("p-cancelled", { status: "cancelled", created_at: "2026-12-21T08:00:00Z" }),
        quote("p-other-deal", { deal: "another-deal", created_at: "2026-12-22T08:00:00Z" }),
        quote("p-v1", { created_at: "2026-12-10T08:00:00Z" }),
        quote("p-v2", { version: 2, status: "internal_review", created_at: "2026-12-10T08:00:00Z" }),
      ] },
    analysis: { status: "ready", evaluation: engineeringEvaluation() },
  },
  rfqWithoutProposal: {
    record: { id: DEAL, deal_code: "Q-900002", deal_name: "Pump package RFQ", client_name: "Example Utilities",
      opportunity_type: "rfq", stage: "proposal", bid_decision: "conditional_bid", quotes: [] },
    analysis: { status: "ready", evaluation: engineeringEvaluation() },
  },
  eoi: {
    record: { id: DEAL, deal_code: "Q-900003", deal_name: "Framework EOI", client_name: "Example Energy",
      opportunity_type: "eoi", stage: "proposal", bid_decision: "bid", quotes: [] },
    analysis: { status: "ready", evaluation: engineeringEvaluation() },
  },
  noGo: {
    record: { id: DEAL, deal_code: "Q-900004", deal_name: "Marine survey", client_name: "Example Ports",
      opportunity_type: "tender", stage: "no_bid", bid_decision: "no_bid",
      bid_decision_reason: "The required specialist marine survey capacity is not available in the period.", quotes: [] },
    analysis: { status: "ready", evaluation: engineeringEvaluation() },
  },
  running: {
    record: { id: DEAL, deal_code: "Q-900005", deal_name: "Substation upgrade", client_name: "Example Grid",
      opportunity_type: "technical", stage: "qualified", bid_decision: "", quotes: [] },
    analysis: { status: "running", counts: { total: 4, ready: 1 } },
  },
  registerStatuses: {
    record: { id: DEAL, deal_code: "Q-900007", deal_name: "Leak survey", client_name: "Example Gas",
      opportunity_type: "tender", stage: "qualified", bid_decision: "", quotes: [] },
    analysis: { status: "ready", evaluation: registerEvaluation() },
  },
  servicesRfqSalesManager: {
    record: { id: DEAL, deal_code: "Q-900008", deal_name: "Instrument services RFQ", client_name: "Example Utilities",
      opportunity_type: "rfq", stage: "qualified", bid_decision: "", quotes: [] },
    analysis: { status: "ready", evaluation: SERVICES_RFQ },
  },
  engineeringHrAndCommercial: {
    record: { id: DEAL, deal_code: "Q-900009", deal_name: "Flare FEED", client_name: "Example Petrochemical Company",
      opportunity_type: "tender", stage: "qualified", bid_decision: "", quotes: [] },
    analysis: { status: "ready", evaluation: ENGINEERING_HR },
  },
  supplySilent: {
    record: { id: DEAL, deal_code: "Q-900010", deal_name: "Valve supply", client_name: "Example Water",
      opportunity_type: "rfq", stage: "qualified", bid_decision: "", quotes: [] },
    analysis: { status: "ready", evaluation: SUPPLY_SILENT },
  },
  deadlineConflict: {
    record: { id: DEAL, deal_code: "Q-900011", deal_name: "Flare FEED", client_name: "Example Petrochemical Company",
      opportunity_type: "tender", stage: "qualified", bid_decision: "", submission_due_date: "2027-01-20", quotes: [] },
    analysis: { status: "ready", evaluation: { ...registerEvaluation(), opportunity_summary: {
      ...engineeringEvaluation().opportunity_summary,
      project_facts: { ...engineeringEvaluation().opportunity_summary.project_facts,
        scope: [fact("The Contractor shall perform front-end engineering design for the replacement of the existing flare system, including hydraulic studies, tie-in philosophy, HAZOP participation and the full set of P&ID updates for all affected units.")] },
    } } },
  },
  insufficientEvidence: {
    record: { id: DEAL, deal_code: "Q-900006", deal_name: "Unclear request", client_name: "Example Water",
      opportunity_type: "direct_enquiry", stage: "qualified", bid_decision: "", quotes: [] },
    analysis: { status: "ready", evaluation: engineeringEvaluation("INSUFFICIENT_EVIDENCE") },
  },
};

async function openAnalysis(page, name) {
  const scenario = structuredClone(SCENARIOS[name]);
  const state = { analysis: scenario.analysis, gets: 0, posts: 0, pageErrors: [] };
  page.on("pageerror", (error) => state.pageErrors.push(error.message));
  await page.clock.install({ time: new Date("2026-12-23T06:00:00Z") });
  await page.addInitScript((record) => {
    localStorage.setItem("radai_access_token", "synthetic-analysis-user");
    window.__ANALYSIS_RECORD__ = record;
  }, scenario.record);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) return route.abort();
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    if (url.pathname.endsWith(`/deals/${DEAL}/analysis/`)) {
      if (request.method() === "GET") state.gets += 1;
      else state.posts += 1;
      const { status, counts = {}, evaluation } = state.analysis;
      return route.fulfill({ json: {
        opportunity_id: DEAL, status, counts, stale: false, source_gaps: [],
        result: evaluation ? { manager_review: { tender_evaluation: evaluation } } : {},
      } });
    }
    if (url.pathname.endsWith(`/deals/${DEAL}/letters/`)) return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { detail: "Not part of this synthetic test." } });
  });
  await page.goto("/tests/fixtures/sales-opportunity-analysis.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Opportunity Analysis" })).toBeVisible({ timeout: 30000 });
  return state;
}

const tab = (page, name) => page.getByRole("navigation", { name: "Management briefing" })
  .getByRole("button", { name, exact: true });
const nextAction = (page) => page.locator(".soa-ref-next");
// Evidence tables sit inside their assessment area; a scorecard tile opens it.
const openArea = (page, tile) => page.getByRole("region", { name: "Decision scorecard" })
  .getByRole("button", { name: new RegExp(`^${tile}`) }).click();
const shoot = (page, testInfo, label) =>
  page.screenshot({ path: testInfo.outputPath(`${label}.png`), fullPage: true });

test("engineering tender with a proposal: all four tabs and the newest linked proposal", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "engineeringWithProposal");
  await expect(page.locator("#soa-recommendation")).toHaveText("GO");
  await expect(nextAction(page)).toContainText("Continue the technical proposal");
  await expect(page.locator(".soa-ref-detail")).toContainText("Process, piping and instrumentation");
  await expect(page.locator("body")).not.toContainText(/OneERP|SAP|IMOS|Abu Dhabi|Mumbai/);
  await expect(page.locator("body")).not.toContainText(/[a-z]\.\./);
  await openArea(page, "Scope vs capabilities");
  const capability = page.getByRole("region", { name: "Company Evidence for Tender Requirements" });
  await expect(capability).toContainText("Company evidence found for 1 of 2 tender requirements");
  await expect(capability).toContainText("not that Rejlers lacks the capability");
  const rows = capability.locator("tbody tr");
  await expect(rows.first()).toContainText("Evidence found · to confirm");
  await expect(rows.first()).toContainText("Example service portfolio v3 (Company capability statement) · Page 6");
  await expect(rows.nth(1)).toContainText("Unknown");
  await expect(capability).not.toContainText(/\bgap\b/i);
  await expect(page.locator(".soa-ref-detail")).toContainText("Company evidence found for 1 of 2");
  await shoot(page, testInfo, "engineering-assessment");

  await tab(page, "Opportunity Summary").click();
  const table = page.locator(".soa-summary-table");
  await expect(table.getByRole("row", { name: /Tender Reference/ })).toContainText("T-2026-0417");
  await expect(table.getByRole("row", { name: /^Location/ })).toContainText("Industrial City");
  await expect(table.getByRole("row", { name: /Contract Type/ })).toContainText("Lump sum services");
  await expect(table).not.toContainText("Subsidiaries");
  await expect(table.getByRole("row", { name: /Available Source Files/ }).getByRole("listitem")).toHaveCount(3);
  await shoot(page, testInfo, "engineering-summary");

  await tab(page, "Clarifications").click();
  const questions = page.locator(".soa-ref-questions > li");
  await expect(questions).toHaveCount(9);
  await expect(questions.first()).toContainText("Conflicting quantity in source");
  await expect(questions.first()).toContainText("02. SOW.pdf · Page 9");
  await expect(page.locator(".soa-ref-questions")).toContainText("Payment terms:");
  await expect(page.locator(".soa-ref-questions")).not.toContainText("Bid requirement");
  await shoot(page, testInfo, "engineering-clarifications");

  await tab(page, "Correspondence").click();
  const actions = page.locator(".soa-ref-letter-actions");
  await expect(actions.getByRole("button", { name: "Prepare EOI" })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Open proposal" })).toBeVisible();
  await expect(page.locator(".soa-correspondence-description")).toContainText("Continue in the technical proposal");
  await shoot(page, testInfo, "engineering-correspondence");

  // A finished analysis is not polled again.
  await page.clock.runFor(40000);
  expect(state.gets).toBe(1);
  expect(state.posts).toBe(0);

  await tab(page, "Assessment").click();
  await nextAction(page).getByRole("button", { name: "Open proposal" }).click();
  await expect(page.getByRole("status", { name: "Opened proposal route" }))
    .toHaveText("/sales/proposals?record=p-v2&tab=write");
  expect(state.pageErrors).toEqual([]);
});

test("RFQ without a proposal leads to the proposal register", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "rfqWithoutProposal");
  await expect(page.locator("#soa-recommendation")).toHaveText("CONDITIONAL GO");
  await expect(nextAction(page)).toContainText("Prepare the technical proposal");
  await shoot(page, testInfo, "rfq-assessment");
  await nextAction(page).getByRole("button", { name: "Open proposals" }).click();
  await expect(page.getByRole("status", { name: "Opened proposal route" })).toHaveText("/sales/proposals");
  expect(state.pageErrors).toEqual([]);
});

test("EOI keeps the EOI letter flow", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "eoi");
  await expect(nextAction(page)).toContainText("Prepare the EOI response");
  await nextAction(page).getByRole("button", { name: "Prepare EOI" }).click();
  expect(await page.evaluate(() => window.__analysisActions)).toEqual(["prepare_letter_eoi"]);
  await tab(page, "Correspondence").click();
  await expect(page.locator(".soa-ref-letter-actions").getByRole("button", { name: /Open proposal/ })).toHaveCount(0);
  await shoot(page, testInfo, "eoi-correspondence");
  expect(state.pageErrors).toEqual([]);
});

test("No-Go shows the regret path", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "noGo");
  await expect(page.locator("#soa-recommendation")).toHaveText("NO-GO");
  await expect(nextAction(page)).toContainText("Prepare the regret letter");
  await tab(page, "Correspondence").click();
  const actions = page.locator(".soa-ref-letter-actions");
  await expect(actions.getByRole("button", { name: "Regret · Expertise" })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Regret · Resources" })).toBeVisible();
  await expect(actions.getByRole("button", { name: /Open proposal/ })).toHaveCount(0);
  await shoot(page, testInfo, "no-go-correspondence");
  expect(state.pageErrors).toEqual([]);
});

test("a running analysis polls until it finishes, then stops", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "running");
  await expect(page.locator("#soa-recommendation")).toHaveText("ANALYSIS IN PROGRESS");
  await expect(page.locator(".soa-ref-progress")).toContainText("1 of 4 sources processed");
  await shoot(page, testInfo, "running-assessment");
  state.analysis = { status: "ready", evaluation: engineeringEvaluation() };
  await page.clock.runFor(8500);
  await expect(page.locator("#soa-recommendation")).toHaveText("CONDITIONAL GO");
  await expect(page.locator(".soa-ref-progress")).toHaveCount(0);
  const afterReady = state.gets;
  await page.clock.runFor(40000);
  expect(state.gets).toBe(afterReady);
  expect(state.pageErrors).toEqual([]);
});

test("register statuses are labelled, gaps are concerns and the recommendation is unchanged", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "registerStatuses");
  await expect(page.locator("#soa-recommendation")).toHaveText("CONDITIONAL GO");
  await openArea(page, "Scope vs capabilities");
  const capability = page.getByRole("region", { name: "Company Evidence for Tender Requirements" });
  await expect(capability).toContainText("Capability Register covers 4 of 5 tender requirements");
  const labels = capability.locator("tbody tr .soa-capability-status");
  await expect(labels).toHaveText(["Verified", "Verified · with partner", "Subcontracting needed", "Capability gap", "Unknown"]);
  await expect(capability.locator("tbody tr").nth(1))
    .toContainText("Capability Register: HAZOP · Example Partner Co · Approved service line statement. · approved by Sales Manager");
  const concerns = page.locator(".soa-ref-concerns li");
  await expect(concerns.nth(0)).toHaveText("Capability gap in the approved register: Marine piling design");
  await expect(concerns.nth(1)).toHaveText("Subcontracting needed: Topographic survey (Example Survey Co)");
  await shoot(page, testInfo, "register-assessment");
  expect(state.posts).toBe(0);
  expect(state.pageErrors).toEqual([]);
});

const resourcesRegion = (page) => page.getByRole("region", { name: "Disciplines and Resource Availability" });
const commercialRegion = (page) => page.getByRole("region", { name: "Commercial Terms Against Approved Criteria" });

test("services RFQ for a Sales Manager: outside term is a concern, no limits and no headcounts", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "servicesRfqSalesManager");
  await expect(page.locator("#soa-recommendation")).toHaveText("CONDITIONAL GO");
  await openArea(page, "Resources");
  await openArea(page, "Commercial");
  const resources = resourcesRegion(page);
  await expect(resources).toContainText("Availability unknown: Planning workload cannot be verified");
  await expect(resources.locator("tbody tr").first()).toContainText("Capability indicated");
  await expect(resources.locator("tbody tr").first()).toContainText("Matching discipline exists in HR: Process, I&C.");
  await expect(resources.locator("tbody tr").nth(1)).toContainText("Unknown");
  await expect(resources).not.toContainText(/employees\)/);
  const commercial = commercialRegion(page);
  await expect(commercial.locator(".soa-capability-status"))
    .toHaveText(["Within criteria", "Outside criteria", "Unknown", "Unknown"]);
  const payment = commercial.locator("tbody tr").nth(1);
  await expect(payment).toContainText("Criterion: Maximum payment period (days) v2 · approved by Finance Lead");
  await expect(payment).toContainText("Tender: 90 days · 01. ITT.pdf · Page 4");
  await expect(commercial).not.toContainText("Approved limit");
  await expect(commercial.locator("tbody tr").nth(3)).toContainText("Criterion: No approved criterion");
  await expect(page.locator(".soa-ref-concerns li").first())
    .toHaveText("Commercial term outside approved criteria for Sales Manager review: Payment terms (tender: 90 days)");
  await shoot(page, testInfo, "services-rfq-sales-manager");
  expect(state.posts).toBe(0);
  expect(state.pageErrors).toEqual([]);
});

test("engineering tender for an HR and commercial-criteria user: headcounts and approved limits", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "engineeringHrAndCommercial");
  await openArea(page, "Resources");
  await openArea(page, "Commercial");
  await expect(resourcesRegion(page).locator("tbody tr").first()).toContainText("Discipline represented (7 employees)");
  await expect(resourcesRegion(page).locator("tbody tr").first()).toContainText("Process: 4 · I&C: 3");
  const commercial = commercialRegion(page);
  await expect(commercial.locator(".soa-capability-status")).toHaveText(Array(4).fill("Within criteria"));
  await expect(commercial.locator("tbody tr").nth(1)).toContainText("Approved limit: 60 days");
  await expect(page.locator(".soa-ref-concerns")).not.toContainText("Commercial term outside");
  await shoot(page, testInfo, "engineering-hr-commercial");
  expect(state.pageErrors).toEqual([]);
});

test("supply tender that states no disciplines or commercial terms stays unknown", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "supplySilent");
  await openArea(page, "Resources");
  await openArea(page, "Commercial");
  await expect(resourcesRegion(page)).toContainText("The tender does not list required disciplines; availability unknown.");
  await expect(commercialRegion(page).locator(".soa-capability-status")).toHaveText(Array(4).fill("Unknown"));
  await expect(page.locator("#soa-recommendation")).toHaveText("CONDITIONAL GO");
  await shoot(page, testInfo, "supply-silent");
  expect(state.pageErrors).toEqual([]);
});

test("decision view: deadline conflict, scorecard, next steps and short client ask", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "deadlineConflict");
  const top = page.getByRole("region", { name: "CONDITIONAL GO" });
  await expect(top).toContainText("The cited tender scope supports a conditional pursuit review.");
  await expect(top.getByRole("note")).toHaveText("Tender says 30 Dec 2026, record says 20 Jan 2027. Confirm the submission deadline.");
  await expect(top.locator(".soa-decision-facts")).toContainText("Files read2 of 3");
  // The client ask is cut at a word boundary, with the full tender text one click away.
  const ask = top.locator(".soa-decision-ask > p");
  await expect(ask).toHaveText(/…$/);
  const full = SCENARIOS.deadlineConflict.analysis.evaluation.opportunity_summary.project_facts.scope[0].value;
  const shown = (await ask.innerText()).slice(0, -1);
  expect(full.startsWith(shown)).toBe(true);
  expect(full.charAt(shown.length)).toMatch(/[\s,.;:]/);
  await top.getByText("Show tender text").click();
  await expect(top.locator(".soa-decision-ask details p")).toContainText("all affected units.");

  const tiles = page.getByRole("region", { name: "Decision scorecard" }).getByRole("button");
  await expect(tiles).toHaveCount(6);
  await expect(tiles.nth(0)).toContainText("Concern");
  await expect(tiles.nth(1)).toContainText("Supports");
  await expect(tiles.nth(5)).toContainText("Concern");
  await expect(tiles.nth(5)).toContainText("confirm the deadline");

  const steps = nextAction(page).locator("li");
  await expect(steps.first()).toContainText("Confirm the submission deadline");
  await expect(steps.nth(1)).toContainText("Send 9 clarifications to the client");
  await expect(steps.last()).toContainText("Record the GO/NO-GO decision");
  await nextAction(page).getByRole("button", { name: "See requirements" }).click();
  await expect(page.getByRole("region", { name: "Company Evidence for Tender Requirements" })).toBeVisible();
  await steps.nth(1).getByRole("button", { name: "View questions" }).click();
  await expect(page.locator(".soa-ref-questions > li")).toHaveCount(9);
  await tab(page, "Assessment").click();

  // Side-panel width: no horizontal overflow.
  await page.setViewportSize({ width: 560, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await shoot(page, testInfo, "decision-view-narrow");
  expect(state.posts).toBe(0);
  expect(state.pageErrors).toEqual([]);
});

test("opening an area scrolls only the side panel, never the page layout", async ({ page }) => {
  const state = await openAnalysis(page, "deadlineConflict");
  // Same shape as the app: the page never scrolls; the detail panel scrolls on its own.
  await page.addStyleTag({ content: `
    html, body { height: 100%; overflow: hidden; margin: 0; }
    #root { height: 100%; overflow: hidden; }
    #root::after { content: ""; display: block; height: 400px; }
    main { margin: 0 !important; height: 100%; overflow-y: auto; width: 560px; }` });
  const panel = page.locator("main");
  await expect.poll(() => panel.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  await page.getByRole("region", { name: "Decision scorecard" })
    .getByRole("button", { name: /^Schedule/ }).click();
  await expect(page.locator("#soa-area-schedule-feasibility")).toHaveAttribute("open", "");
  await expect.poll(() => panel.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  const shifted = await page.evaluate(() => [window.scrollY, document.documentElement.scrollTop,
    document.body.scrollTop, document.getElementById("root").scrollTop]);
  expect(shifted).toEqual([0, 0, 0, 0]);
  expect(state.pageErrors).toEqual([]);
});

test("hidden citation text never makes the page taller than the window", async ({ page }) => {
  const evaluation = engineeringEvaluation();
  // Email citations have no PDF page, so they render with hidden (sr-only) full labels.
  for (const key of ["scope", "deliverables", "submission_details", "key_risks", "timeline"])
    evaluation.opportunity_summary.project_facts[key] = evaluation.opportunity_summary.project_facts[key]
      .map((row) => ({ ...row, source_file: "Invitation.eml", source_page: "Email body" }));
  SCENARIOS.emailCitations = { record: SCENARIOS.registerStatuses.record, analysis: { status: "ready", evaluation } };
  const state = await openAnalysis(page, "emailCitations");
  // The app shell: a fixed-height page whose panel scrolls on its own (not positioned).
  await page.addStyleTag({ content: `
    html, body { margin: 0; }
    #root { height: 100vh; overflow: hidden; display: flex; }
    main { margin: 0 !important; height: 100%; overflow-y: auto; width: 560px; }` });
  await expect(page.locator(".soa-ref-citation-text").first()).toBeAttached();
  for (const title of ["Scope vs capabilities", "Execution risk", "Schedule"])
    await page.getByRole("region", { name: "Decision scorecard" }).getByRole("button", { name: new RegExp(`^${title}`) }).click();
  const [scrollHeight, viewport] = await page.evaluate(() => [document.documentElement.scrollHeight, window.innerHeight]);
  expect(scrollHeight).toBeLessThanOrEqual(viewport);
  expect(state.pageErrors).toEqual([]);
});

test("insufficient evidence asks for the governed decision", async ({ page }, testInfo) => {
  const state = await openAnalysis(page, "insufficientEvidence");
  await expect(page.locator("#soa-recommendation")).toHaveText("INSUFFICIENT EVIDENCE");
  await nextAction(page).getByRole("button", { name: "Record decision" }).click();
  expect(await page.evaluate(() => window.__analysisActions)).toEqual(["bid_decision"]);
  await tab(page, "Correspondence").click();
  await expect(page.getByRole("heading", { name: "Decision required" })).toBeVisible();
  await shoot(page, testInfo, "insufficient-correspondence");
  expect(state.pageErrors).toEqual([]);
});
