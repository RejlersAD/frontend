import PropTypes from "prop-types";
import { AlertTriangle, Cpu } from "lucide-react";
import { presentGeneration } from "./standardProposalPresentation";
import "./SalesProposalGeneration.css";

/**
 * How a proposal version was generated, as a compact card: model, calls, tokens, cost and status
 * of the AI calls its build actually made, any failure to act on, and the breakdown on demand.
 */
export default function SalesProposalGeneration({ content }) {
  const generation = presentGeneration(content);
  if (!generation) return null;
  const details = generation.rows.length > 0 || generation.notes.length > 0 || generation.sections.length > 0;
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
      {details && (
        <details className="sgd-details">
          <summary>Details</summary>
          <dl className="sgd-facts">
            <dt>Mode</dt>
            <dd>{generation.mode}</dd>
            <dt>Writer</dt>
            <dd>{generation.writer}</dd>
            {generation.calls && (
              <>
                <dt>Calls</dt>
                <dd>{generation.calls}</dd>
              </>
            )}
          </dl>
          {generation.rows.length > 0 && (
            <table className="sgd-table">
              <caption className="sgd-sr">AI provider calls made for this version</caption>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Calls</th>
                  <th scope="col">In</th>
                  <th scope="col">Out</th>
                  <th scope="col">Cost</th>
                </tr>
              </thead>
              <tbody>
                {generation.rows.map((row) => (
                  <tr key={`${row.provider}-${row.model}`}>
                    <td title={row.provider}>{row.model}</td>
                    <td>{row.requests}</td>
                    <td>{row.input}</td>
                    <td>{row.output}</td>
                    <td>{row.cost}</td>
                  </tr>
                ))}
              </tbody>
              {generation.rows.length > 1 && (
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td>{generation.total.requests}</td>
                    <td>{generation.total.input}</td>
                    <td>{generation.total.output}</td>
                    <td>{generation.total.cost}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}
          {generation.sections.length > 0 && (
            <>
              <p className="sgd-label">Written without AI</p>
              <ul className="sgd-sections">
                {generation.sections.map((title) => (
                  <li key={title} title={title}>
                    {title}
                  </li>
                ))}
              </ul>
            </>
          )}
          {generation.notes.map((note) => (
            <p key={note} className="sgd-note">
              {note}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}

SalesProposalGeneration.propTypes = {
  /** The version's content; its build_meta records the generation. */
  content: PropTypes.object,
};
