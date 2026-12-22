import PropTypes from "prop-types";
import { Cpu } from "lucide-react";
import { presentGeneration } from "./standardProposalPresentation";
import "./SalesProposalGeneration.css";

/**
 * How a proposal version was generated: the writing mode, the writer and, only when the AI
 * provider was actually called, the provider, model, calls, tokens and estimated cost.
 */
export default function SalesProposalGeneration({ content, version, open = false }) {
  const generation = presentGeneration(content);
  if (!generation) return null;
  return (
    <details className="sgd" open={open || undefined}>
      <summary>
        <Cpu size={15} aria-hidden="true" />
        <span>
          AI usage{version ? ` (v${version})` : ""}: <strong>{generation.summary}</strong>
        </span>
        {generation.status && (
          <span className={`sgd-tag${generation.tone === "warn" ? " sgd-tag-warn" : ""}`}>{generation.status}</span>
        )}
      </summary>
      <dl className="sgd-facts">
        <dt>Mode</dt>
        <dd>{generation.mode}</dd>
        <dt>Writer</dt>
        <dd>{generation.writer}</dd>
      </dl>
      {generation.rows.length > 0 && (
        <table className="sgd-table">
          <caption>AI provider calls made for this version</caption>
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">Model</th>
              <th scope="col">Calls</th>
              <th scope="col">Input tokens</th>
              <th scope="col">Output tokens</th>
              <th scope="col">Est. cost</th>
            </tr>
          </thead>
          <tbody>
            {generation.rows.map((row) => (
              <tr key={`${row.provider}-${row.model}`}>
                <td>{row.provider}</td>
                <td>{row.model}</td>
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
                <th scope="row" colSpan={2}>
                  Total
                </th>
                <td>{generation.total.requests}</td>
                <td>{generation.total.input}</td>
                <td>{generation.total.output}</td>
                <td>{generation.total.cost}</td>
              </tr>
            </tfoot>
          )}
        </table>
      )}
      {generation.notes.map((note) => (
        <p key={note} className="sgd-note">
          {note}
        </p>
      ))}
    </details>
  );
}

SalesProposalGeneration.propTypes = {
  /** The version's content; its build_meta records the generation. */
  content: PropTypes.object,
  version: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  open: PropTypes.bool,
};
