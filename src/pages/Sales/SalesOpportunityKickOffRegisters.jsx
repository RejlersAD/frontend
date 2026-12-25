// Registers of the bid kick-off meeting: discipline breakdown, deliverables, compliance summary,
// clarification questions and bid actions. Editable in a draft, read-only for an approved revision.
import PropTypes from "prop-types";
import { Plus, Trash2 } from "lucide-react";
import { complianceTally, emptyAction, emptyQuestion } from "./salesKickOff.js";

const source = (row) => [row.source_file, row.source_page].filter(Boolean).join(", ");
const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function DisciplineRegister({ rows }) {
  if (!rows?.length) return null;
  return (
    <section className="sor-detail-section" aria-label="Discipline breakdown">
      <details className="sok-details">
        <summary>Discipline breakdown ({rows.length})</summary>
        <ul className="sok-facts">
          {rows.map((row) => (
            <li key={row.name}>
              <strong>{row.name}</strong>
              <span className="sok-source">
                {" "}
                · {[row.requirements && plural(row.requirements, "tender requirement"),
                  row.deliverables && plural(row.deliverables, "deliverable")].filter(Boolean).join(" · ") ||
                  "named in the tender scope"}
              </span>
              {(row.activities || []).slice(0, 2).map((activity, index) => (
                <p className="sok-source" key={`${row.name}-${index}`}>
                  {activity.text} ({source(activity)})
                </p>
              ))}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

DisciplineRegister.propTypes = { rows: PropTypes.array };

export function DeliverableRegister({ rows }) {
  if (!rows?.length) return null;
  return (
    <section className="sor-detail-section" aria-label="Deliverables register">
      <details className="sok-details">
        <summary>Deliverables register ({rows.length})</summary>
        <ol className="sok-facts">
          {rows.map((row) => (
            <li key={row.id}>
              {row.title}
              <span className="sok-source">
                {" "}
                ({[row.discipline, source(row)].filter(Boolean).join(" · ")})
              </span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

DeliverableRegister.propTypes = { rows: PropTypes.array };

export function ComplianceSummary({ requirements, compliance, statuses, editable, onChange }) {
  const items = requirements?.items || [];
  if (!items.length) return null;
  const labels = Object.fromEntries(statuses.map((row) => [row.key, row.label]));
  const tally = complianceTally(items, compliance);
  const shown = editable ? items : items.filter((row) => compliance?.[row.id]);
  const set = (id, key, value) => {
    const current = compliance?.[id] || { status: "open", note: "" };
    onChange({ ...compliance, [id]: { ...current, [key]: value } });
  };
  return (
    <section className="sor-detail-section" aria-label="Compliance summary">
      <details className="sok-details">
        <summary>
          Compliance summary ·{" "}
          {statuses.filter((row) => tally[row.key]).map((row) => `${row.label} ${tally[row.key]}`).join(" · ")}
        </summary>
        <p className="sok-hint">
          Key mandatory requirements of the tender ({items.length}
          {requirements.listed_of > items.length ? ` of ${requirements.listed_of}` : ""}). The bid team sets each
          status; nothing is confirmed automatically.
        </p>
        {shown.map((row, index) => (
          <div className="sok-register-row" key={row.id}>
            <p className="sok-line">
              {index + 1}. {row.text}
              <span className="sok-source"> ({[row.status_label, source(row)].filter(Boolean).join(" · ")})</span>
            </p>
            {editable ? (
              <div className="sok-grid">
                <select aria-label={`Compliance status of requirement ${index + 1}`}
                  value={compliance?.[row.id]?.status || "open"}
                  onChange={(event) => set(row.id, "status", event.target.value)}>
                  {statuses.map((status) => (
                    <option key={status.key} value={status.key}>{status.label}</option>
                  ))}
                </select>
                <input type="text" aria-label={`Compliance note of requirement ${index + 1}`} maxLength={300}
                  placeholder="Note" value={compliance?.[row.id]?.note || ""}
                  onChange={(event) => set(row.id, "note", event.target.value)} />
              </div>
            ) : (
              <p className="sok-source">
                {labels[compliance[row.id].status]}
                {compliance[row.id].note ? ` · ${compliance[row.id].note}` : ""}
              </p>
            )}
          </div>
        ))}
      </details>
    </section>
  );
}

ComplianceSummary.propTypes = {
  requirements: PropTypes.object,
  compliance: PropTypes.object,
  statuses: PropTypes.array.isRequired,
  editable: PropTypes.bool,
  onChange: PropTypes.func,
};

export function ClarificationList({ rows, editable, onChange }) {
  const shown = editable ? rows : rows.filter((row) => row.include !== false);
  if (!editable && !shown.length) return null;
  const update = (index, key, value) =>
    onChange(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)));
  return (
    <section className="sor-detail-section" aria-label="Clarification questions">
      <h3 className="sor-detail-section-heading">Clarification questions</h3>
      {editable && <p className="sok-hint">Tick the questions to send to the client.</p>}
      {shown.map((row, index) => (
        <div className="sok-register-row" key={row.id || `new-${index}`}>
          {editable ? (
            <div className="sok-question">
              <input type="checkbox" aria-label={`Send question ${index + 1}`} checked={row.include !== false}
                onChange={(event) => update(index, "include", event.target.checked)} />
              <textarea aria-label={`Question ${index + 1}`} rows={2} maxLength={500} value={row.question}
                onChange={(event) => update(index, "question", event.target.value)} />
              {row.origin === "team" ? (
                <button type="button" className="sok-icon" aria-label={`Remove question ${index + 1}`}
                  onClick={() => onChange(rows.filter((_, at) => at !== index))}>
                  <Trash2 aria-hidden="true" />
                </button>
              ) : <span />}
            </div>
          ) : (
            <p className="sok-line">{index + 1}. {row.question}</p>
          )}
          <p className="sok-source">{source(row) || "Bid team"}</p>
        </div>
      ))}
      {editable && (
        <button type="button" className="sok-link" onClick={() => onChange([...rows, emptyQuestion()])}>
          <Plus aria-hidden="true" /> Add question
        </button>
      )}
    </section>
  );
}

ClarificationList.propTypes = {
  rows: PropTypes.array.isRequired,
  editable: PropTypes.bool,
  onChange: PropTypes.func,
};

export function ActionList({ rows, statuses, titles, editable, onChange }) {
  if (!editable && !rows.length) return null;
  const update = (index, key, value) =>
    onChange(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)));
  return (
    <section className="sor-detail-section" aria-label="Bid preparation actions">
      <h3 className="sor-detail-section-heading">Bid preparation actions</h3>
      {editable && (
        <p className="sok-hint">Suggested from the tender; assign an owner and a due date to each.</p>
      )}
      {rows.map((row, index) => (
        <div className="sok-register-row" key={row.id || `new-${index}`}>
          {editable ? (
            <>
              <div className="sok-task-row">
                <input type="text" aria-label={`Action ${index + 1}`} maxLength={700} placeholder="Action"
                  value={row.task} onChange={(event) => update(index, "task", event.target.value)} />
                <button type="button" className="sok-icon" aria-label={`Remove action ${index + 1}`}
                  onClick={() => onChange(rows.filter((_, at) => at !== index))}>
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
              <div className="sok-action-fields">
                <input type="text" aria-label={`Action ${index + 1} owner`} maxLength={120} placeholder="Owner"
                  value={row.owner} onChange={(event) => update(index, "owner", event.target.value)} />
                <input type="date" aria-label={`Action ${index + 1} due date`} value={row.due}
                  onChange={(event) => update(index, "due", event.target.value)} />
                <select aria-label={`Action ${index + 1} status`} value={row.status}
                  onChange={(event) => update(index, "status", event.target.value)}>
                  {statuses.map((status) => (
                    <option key={status.key} value={status.key}>{status.label}</option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <p className="sok-line">
              {index + 1}. {row.task}
              <span className="sok-source">
                {" "}
                · {row.owner || "To assign"} · {row.due || "To agree"} · {row.status === "done" ? "Done" : "Open"}
              </span>
            </p>
          )}
          {row.agenda_key && titles[row.agenda_key] && <p className="sok-source">{titles[row.agenda_key]}</p>}
        </div>
      ))}
      {editable && (
        <button type="button" className="sok-link" onClick={() => onChange([...rows, emptyAction()])}>
          <Plus aria-hidden="true" /> Add action
        </button>
      )}
    </section>
  );
}

ActionList.propTypes = {
  rows: PropTypes.array.isRequired,
  statuses: PropTypes.array.isRequired,
  titles: PropTypes.object.isRequired,
  editable: PropTypes.bool,
  onChange: PropTypes.func,
};
