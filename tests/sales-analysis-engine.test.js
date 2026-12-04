import test from "node:test";
import assert from "node:assert/strict";
import { buildEngineView, hasEngineFindings } from "../src/pages/Sales/salesAnalysisEngine.js";

const REF = { source_id: 7, name: "Instructions.pdf", location: "Page 4", chunk_id: 3, excerpt: "due by 29.11.2026" };
const DOCUMENTS = { 7: { name: "Instructions.pdf", file_id: "f-7", folder: "tender", provider: "radai" } };
const ENGINE = {
  fields: {
    submission_deadline: { status: "agreed", rule_id: "field.all_candidates_agree",
      selected: { date: "2026-11-29", time: "22:00", zone: "Asia/Dubai" },
      values: [{ date: "2026-11-29", time: "22:00" }], candidates: [{ source: REF }], candidates_total: 3 },
    site_visit: { status: "conflict", rule_id: "field.candidates_differ", selected: null,
      values: [{ date: "2026-11-01", time: "" }, { date: "2026-11-03", time: "10:00" }],
      candidates: [{ source: REF }, { source: REF }], candidates_total: 2 },
  },
  scorecard: {
    recommendation: "insufficient_evidence", recommendation_rule: "recommendation.inputs_missing", weighted_total: null,
    dimensions: [{ key: "engineering_capability", title: "Engineering capability match", weight: 30, score: null,
      status: "inputs_unknown", rule_id: "score.share_of_required_disciplines",
      workings: [{ name: "Piping", value: "unknown", sources: [REF], sources_total: 4 }],
      missing_inputs: ["Confirm capability: Piping"] }],
    missing_inputs: ["Confirm capability: Piping", "Approved Go / No-Go thresholds"],
  },
  next_steps: [
    { kind: "clarification", rule_id: "next.field_values_differ", text: "Ask the client.", sources: [REF], sources_total: 2 },
    { kind: "review", rule_id: "next.review_clause_category", text: "Review liability.", sources: [REF], sources_total: 1 },
    { kind: "internal", rule_id: "next.confirm_internal_input", text: "Approved Go / No-Go thresholds", sources: [] },
  ],
};

test("engine findings are detected only when the scorecard is present", () => {
  assert.equal(hasEngineFindings({ engine: ENGINE }), true);
  assert.equal(hasEngineFindings({ sections: {} }), false);
  assert.equal(hasEngineFindings(undefined), false);
});

test("fields show the agreed value or every differing value, each with sources", () => {
  const view = buildEngineView({}, ENGINE, DOCUMENTS);
  assert.deepEqual(view.fields.map((field) => field.key), ["submission_deadline", "site_visit"]);
  assert.equal(view.fields[0].value, "2026-11-29 22:00 Asia/Dubai");
  assert.equal(view.fields[1].value, "2026-11-01 · 2026-11-03 10:00");
  const citation = view.fields[0].citations[0];
  assert.deepEqual([citation.page, citation.fileId, citation.folder, citation.provider], [4, "f-7", "tender", "radai"]);
  assert.equal(view.fields[0].sourcesTotal, 3);
});

test("next steps keep their rule and sources; clarifications are separate", () => {
  const view = buildEngineView({}, ENGINE, DOCUMENTS);
  assert.deepEqual(view.clarifications.map((step) => step.ruleId), ["next.field_values_differ"]);
  assert.deepEqual(view.nextSteps.map((step) => step.kind), ["review", "internal"]);
  assert.equal(view.nextSteps[1].citations.length, 0);
  assert.equal(view.nextSteps[1].ruleId, "next.confirm_internal_input");
});

test("scorecard workings and unknown inputs are shown, never a score", () => {
  const view = buildEngineView({}, ENGINE, DOCUMENTS);
  assert.equal(view.recommendation, "INSUFFICIENT EVIDENCE");
  assert.equal(view.weightedTotal, null);
  assert.equal(view.dimensions[0].score, null);
  assert.equal(view.dimensions[0].status, "Inputs unknown");
  assert.deepEqual(view.dimensions[0].workings[0].citations.map((item) => item.name), ["Instructions.pdf"]);
  assert.equal(view.missing.length, 2);
});

test("a recorded decision that differs from the engine raises a warning", () => {
  assert.equal(buildEngineView({}, ENGINE).warning, "");
  const recorded = buildEngineView({ bid_decision: "bid" }, ENGINE);
  assert.equal(recorded.recorded, "GO");
  assert.equal(recorded.differs, true);
  assert.match(recorded.warning, /2 input\(s\) are not confirmed/);
  const agreed = buildEngineView({ bid_decision: "no_bid" },
    { ...ENGINE, scorecard: { ...ENGINE.scorecard, recommendation: "no_go", weighted_total: 31 } });
  assert.equal(agreed.differs, false);
});
