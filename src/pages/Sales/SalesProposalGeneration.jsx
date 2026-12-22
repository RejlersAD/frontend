import PropTypes from "prop-types";
import { AlertTriangle, Cpu } from "lucide-react";
import { presentGeneration } from "./standardProposalPresentation";
import "./SalesProposalGeneration.css";

/**
 * How a proposal version was generated, as a compact card: model, calls, tokens, cost and status
 * of the AI calls its build actually made, and any failure to act on.
 */
export default function SalesProposalGeneration({ content }) {
  const generation = presentGeneration(content);
  if (!generation) return null;
  return (
    <section className="sgd" aria-label="AI usage">
      <div className="sgd-head">
        <Cpu size={15} aria-hidden="true" />
        <strong>AI usage</strong>
        <span className={`sgd-tag sgd-tag-${generation.tone}`}>{generation.status}</span>
      </div>
      <p className="sgd-metrics">{generation.metrics}</p>
      {generation.alert && (
        <p className="sgd-alert" role="status">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>{generation.alert}</span>
        </p>
      )}
    </section>
  );
}

SalesProposalGeneration.propTypes = {
  /** The version's content; its build_meta records the generation. */
  content: PropTypes.object,
};
