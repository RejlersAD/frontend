import { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { CheckCircle2, FileText, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import salesService from "../../services/sales.service";
import {
  changedFields,
  emptyDecision,
  errorMessage,
  formFromDraft,
  statusLine,
} from "./salesKickOff.js";
import "./SalesOpportunityKickOff.css";

const formatDate = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Dubai",
      }).format(date);
};
const formatDateTime = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Dubai",
      }).format(date);
};
const source = (fact) =>
  [fact.source_file, fact.source_page].filter(Boolean).join(", ");

function Facts({ item }) {
  if (item.facts?.length) {
    return (
      <ul className="sok-facts">
        {item.facts.map((fact, index) => (
          <li key={`${item.key}-${index}`}>
            {fact.text}
            {source(fact) && <span className="sok-source"> ({source(fact)})</span>}
          </li>
        ))}
      </ul>
    );
  }
  return item.empty_note ? <p className="sok-empty">{item.empty_note}</p> : null;
}

Facts.propTypes = { item: PropTypes.object.isRequired };

function ApprovedView({ row, categories, titles }) {
  const label = Object.fromEntries(categories.map((item) => [item.key, item.label]));
  return (
    <>
      <section className="sor-detail-section" aria-label="Meeting details">
        <h3 className="sor-detail-section-heading">Meeting</h3>
        <p className="sok-line">
          {formatDateTime(row.meeting_at) || "Date not recorded"}
          {row.location ? ` · ${row.location}` : ""}
        </p>
        <ul className="sok-facts">
          {row.attendees.map((person, index) => (
            <li key={`${person.name}-${index}`}>
              {person.name}
              {person.role ? ` · ${person.role}` : ""}
            </li>
          ))}
        </ul>
      </section>
      <section className="sor-detail-section" aria-label="Agenda">
        <h3 className="sor-detail-section-heading">Agenda</h3>
        {row.agenda.map((item, index) => (
          <div className="sok-item" key={item.key}>
            <h4>
              {index + 1}. {item.title}
            </h4>
            <Facts item={item} />
            {item.notes && <p className="sok-notes">{item.notes}</p>}
          </div>
        ))}
      </section>
      <section className="sor-detail-section" aria-label="Decisions">
        <h3 className="sor-detail-section-heading">Decisions</h3>
        {row.decisions.length ? (
          <ol className="sok-decisions">
            {row.decisions.map((decision) => (
              <li key={decision.id}>
                <strong>{label[decision.category] || decision.category}</strong>
                {decision.agenda_key && titles[decision.agenda_key] ? (
                  <span className="sok-source"> · {titles[decision.agenda_key]}</span>
                ) : null}
                <p>{decision.text}</p>
                {(decision.reference || decision.justification) && (
                  <p className="sok-source">
                    {[decision.reference && `Ref: ${decision.reference}`, decision.justification]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="sor-detail-muted">No decisions were recorded.</p>
        )}
      </section>
    </>
  );
}

ApprovedView.propTypes = {
  row: PropTypes.object.isRequired,
  categories: PropTypes.array.isRequired,
  titles: PropTypes.object.isRequired,
};

export default function SalesOpportunityKickOff({ record }) {
  const dealId = record?.id;
  const [state, setState] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const accept = useCallback((data) => {
    setState(data);
    setForm(data?.draft ? formFromDraft(data.draft) : null);
  }, []);

  useEffect(() => {
    if (!dealId) return undefined;
    const controller = new AbortController();
    setState(null);
    setError("");
    salesService
      .getKickOff(dealId, controller.signal)
      .then(accept)
      .catch((reason) => {
        if (!controller.signal.aborted) setError(errorMessage(reason, "The kick-off meeting could not be loaded."));
      });
    return () => controller.abort();
  }, [dealId, accept]);

  const draft = state?.draft;
  const approved = state?.approved;
  const categories = state?.categories || [];
  const titles = useMemo(
    () => Object.fromEntries(((draft || approved)?.agenda || []).map((item) => [item.key, item.title])),
    [draft, approved],
  );
  const changes = useMemo(() => (draft && form ? changedFields(draft, form) : {}), [draft, form]);
  const dirty = Object.keys(changes).length > 0;
  const qualification = (key) => categories.find((item) => item.key === key)?.qualification;

  const run = async (name, action) => {
    setBusy(name);
    setError("");
    try {
      accept(await action());
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy("");
    }
  };
  const save = () => run("save", () =>
    salesService.updateKickOff(dealId, draft.id, { row_version: draft.row_version, ...changes }));
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const setRow = (field, index, key, value) =>
    setForm((current) => ({
      ...current,
      [field]: current[field].map((row, at) => (at === index ? { ...row, [key]: value } : row)),
    }));
  const removeRow = (field, index) =>
    setForm((current) => ({ ...current, [field]: current[field].filter((_, at) => at !== index) }));
  const openMinutes = async (file) => {
    setBusy("minutes");
    setError("");
    try {
      const { blob, filename } = await salesService.downloadOpportunityWorkspaceFile(
        dealId, file.folder, file.file_id);
      const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename || file.name || "KOM-Minutes.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (reason) {
      setError(errorMessage(reason, "The minutes could not be opened."));
    } finally {
      setBusy("");
    }
  };

  if (error && !state) return <p className="sok-error" role="alert">{error}</p>;
  if (!state) return <p className="sor-detail-muted">Loading kick-off meeting…</p>;
  if (!state.go_decision) {
    return <p className="sor-detail-muted">The kick-off meeting is available after the Go decision.</p>;
  }
  const current = draft || approved;

  return (
    <div className="sok">
      <div className="sok-status">
        <span>{current ? statusLine(current, formatDate) : "No kick-off meeting yet"}</span>
        <div className="sok-actions">
          {!draft && state.can_edit && (
            <button type="button" className="sor-detail-secondary" disabled={Boolean(busy)}
              onClick={() => run("start", () => salesService.startKickOff(dealId))}>
              <Plus aria-hidden="true" />
              {approved ? "Start new revision" : "Build agenda"}
            </button>
          )}
          {!draft && approved?.minutes_file && (
            <button type="button" className="sor-detail-secondary" disabled={Boolean(busy)}
              onClick={() => openMinutes(approved.minutes_file)}>
              <FileText aria-hidden="true" />
              Minutes PDF
            </button>
          )}
        </div>
      </div>
      {error && <p className="sok-error" role="alert">{error}</p>}
      {!current && (
        <p className="sor-detail-muted">
          The agenda is built from this opportunity&apos;s tender analysis. Approved decisions are used by the next
          Technical Proposal build.
        </p>
      )}
      {!draft && approved && <ApprovedView row={approved} categories={categories} titles={titles} />}

      {draft && form && (
        <>
          {draft.agenda_outdated && (
            <p className="sok-warning">
              The tender analysis or proposal scope changed after this agenda was built.
            </p>
          )}
          <section className="sor-detail-section" aria-label="Meeting details">
            <h3 className="sor-detail-section-heading">Meeting</h3>
            <div className="sok-grid">
              <label>
                <span>Date and time</span>
                <input type="datetime-local" value={form.meeting_at} disabled={!state.can_edit}
                  onChange={(event) => setField("meeting_at", event.target.value)} />
              </label>
              <label>
                <span>Location</span>
                <input type="text" maxLength={200} value={form.location} disabled={!state.can_edit}
                  onChange={(event) => setField("location", event.target.value)} />
              </label>
            </div>
            <h4 className="sok-subheading">Attendees</h4>
            {form.attendees.map((person, index) => (
              <div className="sok-row" key={`attendee-${index}`}>
                <input type="text" aria-label={`Attendee ${index + 1} name`} placeholder="Name" maxLength={120}
                  value={person.name} disabled={!state.can_edit}
                  onChange={(event) => setRow("attendees", index, "name", event.target.value)} />
                <input type="text" aria-label={`Attendee ${index + 1} role`} placeholder="Role" maxLength={120}
                  value={person.role} disabled={!state.can_edit}
                  onChange={(event) => setRow("attendees", index, "role", event.target.value)} />
                {state.can_edit && (
                  <button type="button" className="sok-icon" aria-label={`Remove attendee ${index + 1}`}
                    onClick={() => removeRow("attendees", index)}>
                    <Trash2 aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
            {state.can_edit && (
              <button type="button" className="sok-link"
                onClick={() => setField("attendees", [...form.attendees, { name: "", role: "" }])}>
                <Plus aria-hidden="true" /> Add attendee
              </button>
            )}
          </section>

          <section className="sor-detail-section" aria-label="Agenda">
            <div className="sok-heading-row">
              <h3 className="sor-detail-section-heading">Agenda</h3>
              {state.can_edit && (
                <button type="button" className="sok-link" disabled={Boolean(busy) || dirty}
                  title={dirty ? "Save your changes first" : undefined}
                  onClick={() => run("refresh", () =>
                    salesService.refreshKickOffAgenda(dealId, draft.id, draft.row_version))}>
                  <RefreshCw aria-hidden="true" /> Refresh agenda
                </button>
              )}
            </div>
            {draft.agenda.map((item, index) => (
              <div className="sok-item" key={item.key}>
                <h4>
                  {index + 1}. {item.title}
                </h4>
                <Facts item={item} />
                <textarea aria-label={`Discussion notes: ${item.title}`} rows={2} maxLength={4000}
                  placeholder="Discussion notes" value={form.notes[item.key] || ""} disabled={!state.can_edit}
                  onChange={(event) => setField("notes", { ...form.notes, [item.key]: event.target.value })} />
              </div>
            ))}
          </section>

          <section className="sor-detail-section" aria-label="Decisions">
            <h3 className="sor-detail-section-heading">Decisions</h3>
            <p className="sok-hint">
              Approved decisions, except &quot;Other&quot;, are used by the next proposal build. Qualifications go into
              the Qualification Statement.
            </p>
            {form.decisions.map((decision, index) => (
              <div className="sok-decision" key={decision.id || `new-${index}`}>
                <div className="sok-row">
                  <select aria-label={`Decision ${index + 1} category`} value={decision.category}
                    disabled={!state.can_edit}
                    onChange={(event) => setRow("decisions", index, "category", event.target.value)}>
                    <option value="">Category…</option>
                    {categories.map((item) => (
                      <option key={item.key} value={item.key}>{item.label}</option>
                    ))}
                  </select>
                  <select aria-label={`Decision ${index + 1} agenda item`} value={decision.agenda_key}
                    disabled={!state.can_edit}
                    onChange={(event) => setRow("decisions", index, "agenda_key", event.target.value)}>
                    <option value="">Agenda item…</option>
                    {draft.agenda.map((item) => (
                      <option key={item.key} value={item.key}>{item.title}</option>
                    ))}
                  </select>
                  {state.can_edit && (
                    <button type="button" className="sok-icon" aria-label={`Remove decision ${index + 1}`}
                      onClick={() => removeRow("decisions", index)}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  )}
                </div>
                <textarea aria-label={`Decision ${index + 1}`} rows={2} maxLength={700} placeholder="Decision"
                  value={decision.text} disabled={!state.can_edit}
                  onChange={(event) => setRow("decisions", index, "text", event.target.value)} />
                {qualification(decision.category) && (
                  <div className="sok-grid">
                    <input type="text" aria-label={`Decision ${index + 1} tender reference`} maxLength={200}
                      placeholder="Tender reference (clause, package)" value={decision.reference}
                      disabled={!state.can_edit}
                      onChange={(event) => setRow("decisions", index, "reference", event.target.value)} />
                    <input type="text" aria-label={`Decision ${index + 1} justification`} maxLength={250}
                      placeholder="Justification" value={decision.justification} disabled={!state.can_edit}
                      onChange={(event) => setRow("decisions", index, "justification", event.target.value)} />
                  </div>
                )}
              </div>
            ))}
            {state.can_edit && (
              <button type="button" className="sok-link"
                onClick={() => setField("decisions", [...form.decisions, emptyDecision()])}>
                <Plus aria-hidden="true" /> Add decision
              </button>
            )}
          </section>

          {(state.can_edit || state.can_approve) && (
            <div className="sok-footer">
              {state.can_edit && (
                <button type="button" className="sor-detail-secondary" disabled={!dirty || Boolean(busy)}
                  onClick={save}>
                  <Save aria-hidden="true" />
                  {busy === "save" ? "Saving…" : "Save"}
                </button>
              )}
              {state.can_approve && (
                <button type="button" className="sor-detail-primary" disabled={dirty || Boolean(busy)}
                  title={dirty ? "Save your changes first" : undefined}
                  onClick={() => run("approve", () =>
                    salesService.approveKickOff(dealId, draft.id, draft.row_version))}>
                  <CheckCircle2 aria-hidden="true" />
                  {busy === "approve" ? "Issuing minutes…" : "Approve and issue minutes"}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {state.history.length > 0 && (
        <section className="sor-detail-section" aria-label="Earlier revisions">
          <h3 className="sor-detail-section-heading">Revisions</h3>
          <ul className="sok-facts">
            {state.history.map((row) => (
              <li key={row.id}>
                Rev {row.revision} · {row.status === "approved" ? "Approved" : "Superseded"}
                {row.approved_at ? ` · ${formatDate(row.approved_at)}` : ""}
                {row.minutes_file && (
                  <button type="button" className="sok-link" disabled={Boolean(busy)}
                    onClick={() => openMinutes(row.minutes_file)}>
                    <FileText aria-hidden="true" /> Minutes
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

SalesOpportunityKickOff.propTypes = {
  record: PropTypes.shape({ id: PropTypes.string }).isRequired,
};
