import PropTypes from "prop-types";
import { AlertTriangle, ArrowRight, HelpCircle } from "lucide-react";

// Analysis engine findings: every row shows its sources (or the rule that raised it).

function SourceLinks({ citations, total, ruleId, onOpen }) {
  if (!citations.length && !ruleId) return null;
  return (
    <div className="soa-ref-citations">
      <span>{citations.length ? "Sources" : "Rule"}</span>
      {citations.map((citation, index) => {
        const canOpen =
          citation.page &&
          citation.fileId &&
          citation.folder &&
          /\.pdf$/i.test(citation.name) &&
          ["radai", "sharepoint"].includes(citation.provider);
        const label = `${citation.name} · ${citation.location}`;
        return canOpen ? (
          <button
            type="button"
            key={`${label}:${index}`}
            title={citation.excerpt ? `${label}: ${citation.excerpt}` : `Open ${label}`}
            aria-label={`Open ${label}`}
            onClick={() => onOpen(citation)}
          >
            {label}
          </button>
        ) : (
          <span className="soa-ref-citation-text" key={`${label}:${index}`} title={citation.excerpt || label}>
            {label}
          </span>
        );
      })}
      {total > citations.length && (
        <span className="soa-ref-citation-text">+{total - citations.length} more</span>
      )}
      {!citations.length && <code>{ruleId}</code>}
    </div>
  );
}

SourceLinks.propTypes = {
  citations: PropTypes.array.isRequired,
  total: PropTypes.number,
  ruleId: PropTypes.string,
  onOpen: PropTypes.func.isRequired,
};

function StepList({ steps, onOpen, icon: Icon }) {
  return (
    <ol>
      {steps.map((step, index) => (
        <li key={`${step.ruleId}:${index}`}>
          <span className="soa-ref-step-icon">
            <Icon size={13} aria-hidden="true" />
          </span>
          <div>
            <strong>{step.kindLabel}:</strong> {step.text}
            <SourceLinks citations={step.citations} total={step.sourcesTotal} ruleId={step.ruleId} onOpen={onOpen} />
          </div>
        </li>
      ))}
    </ol>
  );
}

StepList.propTypes = {
  steps: PropTypes.array.isRequired,
  onOpen: PropTypes.func.isRequired,
  icon: PropTypes.elementType.isRequired,
};

export function EngineAssessment({ view, onOpen, action }) {
  return (
    <div className="soa-ref-assessment soa-engine">
      <section
        className={"soa-ref-recommendation soa-ref-" + view.recommendation.toLowerCase().replaceAll(" ", "_")}
        aria-labelledby="soa-recommendation"
      >
        <p>Engine recommendation</p>
        <h3 id="soa-recommendation">{view.recommendation}</h3>
        <div>
          {view.weightedTotal !== null
            ? `Weighted score ${view.weightedTotal} / 100.`
            : `No weighted score: ${view.missing.length} input(s) are not confirmed.`}
        </div>
        <SourceLinks citations={[]} ruleId={view.recommendationRule} onOpen={onOpen} />
        <dl className="soa-engine-decisions">
          <dt>Recorded bid decision</dt>
          <dd>{view.recorded || "Not recorded"}</dd>
          <dt>Engine recommendation</dt>
          <dd>{view.recommendation}</dd>
        </dl>
        {view.warning && (
          <p className="soa-engine-warning" role="note">
            <AlertTriangle size={14} aria-hidden="true" /> {view.warning}
          </p>
        )}
      </section>
      <section className="soa-ref-next">
        <h4>Next Steps</h4>
        {view.nextSteps.length ? (
          <StepList steps={view.nextSteps} onOpen={onOpen} icon={ArrowRight} />
        ) : (
          <p>No next steps were raised by the engine rules.</p>
        )}
        {action}
      </section>
      <section className="soa-ref-content soa-ref-detail">
        <h3>Scorecard workings</h3>
        {view.dimensions.map((dimension) => (
          <div key={dimension.key}>
            <h4>
              {dimension.title} · weight {dimension.weight ?? "not set"} ·{" "}
              {dimension.score !== null && dimension.score !== undefined
                ? `${dimension.score} / 100`
                : dimension.status}
            </h4>
            {dimension.workings.length > 0 && (
              <ul>
                {dimension.workings.map((row) => (
                  <li key={row.name}>
                    {row.name}: <strong>{row.value}</strong> (capability profile)
                    <SourceLinks citations={row.citations} total={row.sourcesTotal} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            )}
            {dimension.missing.length > 0 && (
              <p className="soa-engine-missing">To confirm: {dimension.missing.join("; ")}</p>
            )}
            <SourceLinks citations={[]} ruleId={dimension.ruleId} onOpen={onOpen} />
          </div>
        ))}
      </section>
    </div>
  );
}

EngineAssessment.propTypes = {
  view: PropTypes.object.isRequired,
  onOpen: PropTypes.func.isRequired,
  action: PropTypes.node,
};

export function EngineFields({ view, onOpen }) {
  return (
    <section className="soa-ref-content">
      <p className="soa-ref-kicker">Found in the tender documents</p>
      <h3>Opportunity Summary</h3>
      {view.fields.length ? (
        <div className="soa-summary-table-wrap">
          <table className="soa-summary-table">
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Value</th>
                <th scope="col">Sources</th>
              </tr>
            </thead>
            <tbody>
              {view.fields.map((field) => (
                <tr key={field.key}>
                  <th scope="row">{field.label}</th>
                  <td>
                    {field.value}
                    {field.status === "conflict" && " (documents differ)"}
                  </td>
                  <td>
                    <SourceLinks citations={field.citations} total={field.sourcesTotal} ruleId={field.ruleId} onOpen={onOpen} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No dated fields were found in the tender documents.</p>
      )}
    </section>
  );
}

EngineFields.propTypes = {
  view: PropTypes.object.isRequired,
  onOpen: PropTypes.func.isRequired,
};

export function EngineClarifications({ view, onOpen }) {
  return (
    <section className="soa-ref-content">
      <p className="soa-ref-kicker">Before bid submission</p>
      <h3>Critical Clarifications</h3>
      {view.clarifications.length ? (
        <div className="soa-ref-next">
          <StepList steps={view.clarifications} onOpen={onOpen} icon={HelpCircle} />
        </div>
      ) : (
        <p>No client clarification was raised by the engine rules.</p>
      )}
    </section>
  );
}

EngineClarifications.propTypes = {
  view: PropTypes.object.isRequired,
  onOpen: PropTypes.func.isRequired,
};
