import PropTypes from "prop-types";
import { AlertTriangle, Cpu } from "lucide-react";
import { presentGeneration } from "./standardProposalPresentation";
import "./SalesProposalGeneration.css";

/**
 * How a proposal version was generated. The card appears only when there is something to act on
 * (AI stopped, credit exhausted, no call made, sections written without AI); otherwise the
 * toolbar shows the small GenerationTag instead.
 */
export default function SalesProposalGeneration({ content }) {
  const generation = presentGeneration(content);
  if (!generation?.alert) return null;
  return (
    <section className="sgd" aria-label="AI usage">
      <div className="sgd-head">
        <Cpu size={15} aria-hidden="true" />
        <strong>AI usage</strong>
        <span className={`sgd-tag sgd-tag-${generation.tone}`}>{generation.status}</span>
      </div>
      <p className="sgd-metrics">{generation.metrics}</p>
      <p className="sgd-alert" role="status">
        <AlertTriangle size={14} aria-hidden="true" />
        <span>{generation.alert}</span>
      </p>
    </section>
  );
}

SalesProposalGeneration.propTypes = {
  /** The version's content; its build_meta records the generation. */
  content: PropTypes.object,
};

/** One-word generation status for the toolbar; the details are in its tooltip. */
export function GenerationTag({ content }) {
  const generation = presentGeneration(content);
  if (!generation || generation.alert) return null;
  const label = generation.status === "Without AI" ? "Without AI" : `AI: ${generation.status}`;
  return (
    <span
      className={`sgd-tag sgd-tag-${generation.tone} sgd-tag-inline`}
      title={generation.metrics}
    >
      {label}
      <span className="ssp-sr-only">. {generation.metrics}</span>
    </span>
  );
}

GenerationTag.propTypes = { content: PropTypes.object };
