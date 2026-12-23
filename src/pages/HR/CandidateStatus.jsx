import { useState } from "react";
import PropTypes from "prop-types";
import Modal from "./TalentDialog";
import { ALL_STATUSES, ENDED, statusTone } from "./candidateStatusData";

export function StatusBadge({ status }) {
  return <span className={`ta-badge ta-${statusTone(status)}`}>{status}</span>;
}
StatusBadge.propTypes = { status: PropTypes.string.isRequired };

/**
 * The candidate's status as a coloured list HR can change on the spot. The server says which
 * statuses make sense next and why the others do not; without that answer it is a plain badge.
 */
export function StatusSelect({ candidate, canUpdate, busy, onChoose }) {
  const options = candidate.status_options;
  if (!canUpdate || !options?.some((option) => option.allowed && option.value !== candidate.status))
    return <StatusBadge status={candidate.status} />;
  return (
    <select
      className={`ta-badge ta-status-select ta-${statusTone(candidate.status)}`}
      aria-label={`Status of ${candidate.name}`}
      value={candidate.status}
      disabled={busy}
      onChange={(event) => onChoose(options.find((option) => option.value === event.target.value))}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} disabled={!option.allowed}>
          {option.value}{option.allowed ? "" : ` (${option.hint})`}
        </option>
      ))}
    </select>
  );
}
StatusSelect.propTypes = {
  candidate: PropTypes.object.isRequired,
  canUpdate: PropTypes.bool,
  busy: PropTypes.bool,
  onChoose: PropTypes.func.isRequired,
};

/** Asks for the one thing worth writing down with a move: who approved it, or the reason. */
export function StatusNoteDialog({ candidate, option, busy, error, onCancel, onConfirm }) {
  const [note, setNote] = useState("");
  return (
    <Modal title={`Move to ${option.value}`} onClose={() => !busy && onCancel()}>
      <form onSubmit={(event) => { event.preventDefault(); onConfirm(note.trim()); }}>
        <p className="ta-status-move">
          {candidate.name}: <StatusBadge status={candidate.status} /> <span aria-hidden="true">→</span> <StatusBadge status={option.value} />
        </p>
        <div className="ta-form-grid">
          <label className="ta-form-wide">
            {option.note.label}{option.note.required ? " *" : " (optional)"}
            <input required={option.note.required} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
        </div>
        <p className="ta-status-hint">This is kept in the candidate&apos;s activities timeline.</p>
        {error && <p role="alert" className="ta-error">{error}</p>}
        <div className="ta-modal-footer">
          <button type="button" className="ta-button" disabled={busy} onClick={onCancel}>Cancel</button>
          <button className="ta-button ta-primary" disabled={busy || (option.note.required && !note.trim())}>{busy ? "Saving…" : `Move to ${option.value}`}</button>
        </div>
      </form>
    </Modal>
  );
}
StatusNoteDialog.propTypes = {
  candidate: PropTypes.object.isRequired,
  option: PropTypes.object.isRequired,
  busy: PropTypes.bool,
  error: PropTypes.string,
  onCancel: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
};

/** Every step in order with its count; press one to show only those candidates. */
export function PipelineTiles({ candidates, loaded, disabled, active, onSelect }) {
  return ALL_STATUSES.filter((status) => !ENDED.includes(status) || candidates.some((candidate) => candidate.status === status)).map((status) => {
    const count = candidates.filter((candidate) => candidate.status === status).length;
    return (
      <button
        key={status}
        className={`ta-stage ta-stage-${statusTone(status)}${active === status ? " ta-metric-active" : ""}${loaded && !count ? " ta-stage-empty" : ""}`}
        disabled={disabled}
        aria-pressed={active === status}
        title={active === status ? "Show all candidates" : `Show only ${status} candidates`}
        onClick={() => onSelect(active === status ? "" : status)}
      >
        <span className="ta-metric-label">{status}</span>{" "}
        <strong>{loaded ? count : "—"}</strong>
      </button>
    );
  });
}
