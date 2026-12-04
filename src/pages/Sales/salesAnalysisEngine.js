import { engineCitation } from "./salesAnalysisCitations.js";

// Renders the analysis engine's findings (result.engine) only: every row carries the
// backend's source references or rule id. No sentence here is derived from tender text.

const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

export const FIELD_LABELS = {
  submission_deadline: "Submission deadline",
  clarification_deadline: "Clarification deadline",
  site_visit: "Site visit / pre-bid meeting",
  award_date: "Expected award",
  start_date: "Expected start",
};
const RECOMMENDATION_LABELS = {
  go: "GO",
  review: "REVIEW",
  no_go: "NO-GO",
  conditional_go: "CONDITIONAL GO",
  insufficient_evidence: "INSUFFICIENT EVIDENCE",
};
const RECORDED = { bid: "go", conditional_bid: "conditional_go", no_bid: "no_go" };
const STATUS_LABELS = {
  scored: "Scored",
  inputs_unknown: "Inputs unknown",
  no_requirements_found: "No requirements found in the tender documents",
};
const KIND_LABELS = {
  clarification: "Client clarification",
  review: "Commercial / legal review",
  internal: "Internal confirmation",
};

export const hasEngineFindings = (result) =>
  Boolean(result?.engine && typeof result.engine === "object" && result.engine.scorecard);

export const recommendationLabel = (value) =>
  RECOMMENDATION_LABELS[String(value || "").toLowerCase()] || RECOMMENDATION_LABELS.insufficient_evidence;

const cite = (refs, documents) => asList(refs).map((ref) => engineCitation(ref, documents));

const fieldValue = (field) => {
  if (field.status === "agreed" && field.selected) {
    return [field.selected.date, field.selected.time, field.selected.time && field.selected.zone]
      .filter(Boolean)
      .join(" ");
  }
  return asList(field.values)
    .map((value) => [value.date, value.time].filter(Boolean).join(" "))
    .join(" · ");
};

export function buildEngineView(record, engine, documents = {}) {
  const scorecard = engine?.scorecard || {};
  const engineRecommendation = String(scorecard.recommendation || "insufficient_evidence");
  const recorded = RECORDED[record?.bid_decision] || "";
  const missing = asList(scorecard.missing_inputs);
  const differs = Boolean(recorded) && recorded !== engineRecommendation;
  const fields = Object.entries(engine?.fields || {})
    .filter(([key]) => FIELD_LABELS[key])
    .map(([key, field]) => ({
      key,
      label: FIELD_LABELS[key],
      value: fieldValue(field),
      status: field.status,
      ruleId: field.rule_id,
      sourcesTotal: field.candidates_total ?? asList(field.candidates).length,
      citations: cite(asList(field.candidates).map((item) => item.source), documents),
    }))
    .sort((left, right) => Object.keys(FIELD_LABELS).indexOf(left.key) - Object.keys(FIELD_LABELS).indexOf(right.key));
  const dimensions = asList(scorecard.dimensions).map((dimension) => ({
    key: dimension.key,
    title: dimension.title,
    weight: dimension.weight,
    score: dimension.score,
    status: STATUS_LABELS[dimension.status] || dimension.status,
    ruleId: dimension.rule_id,
    workings: asList(dimension.workings).map((row) => ({
      name: row.name,
      value: row.value,
      sourcesTotal: row.sources_total ?? asList(row.sources).length,
      citations: cite(row.sources, documents),
    })),
    missing: asList(dimension.missing_inputs),
  }));
  const steps = asList(engine?.next_steps).map((step) => ({
    kind: step.kind,
    kindLabel: KIND_LABELS[step.kind] || step.kind,
    text: step.text,
    ruleId: step.rule_id,
    sourcesTotal: step.sources_total ?? asList(step.sources).length,
    citations: cite(step.sources, documents),
  }));
  return {
    recommendation: recommendationLabel(engineRecommendation),
    recommendationRule: scorecard.recommendation_rule || "",
    weightedTotal: scorecard.weighted_total ?? null,
    recorded: recorded ? recommendationLabel(recorded) : "",
    differs,
    warning: differs
      ? engineRecommendation === "insufficient_evidence"
        ? `The recorded decision was made while the engine has no recommendation: ${missing.length} input(s) are not confirmed.`
        : "The recorded decision differs from the engine recommendation; review the scorecard workings."
      : "",
    missing,
    fields,
    dimensions,
    nextSteps: steps.filter((step) => step.kind !== "clarification"),
    clarifications: steps.filter((step) => step.kind === "clarification"),
    roles: engine?.roles || {},
  };
}
