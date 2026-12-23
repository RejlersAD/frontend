import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { CheckIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { talentAcquisitionService as service } from "../../services/talentAcquisition.service";
import { StatusBadge } from "./CandidateStatus";
import Modal from "./TalentDialog";
import "./JoiningWatch.css";

const LEVELS = {
  high: "High risk", medium: "Medium risk", low: "Low risk", joined: "Joined", closed: "Closed",
};
const longDate = (value) =>
  value ? new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Not set";
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const joinsText = (row) => {
  if (row.level === "closed") return row.status;
  if (row.days_to_join === null) return "Joining date not set";
  if (row.level === "joined") return `Joined ${longDate(row.joining_date)}`;
  if (row.days_to_join === 0) return "Joins today";
  return row.days_to_join > 0 ? `Joins in ${plural(row.days_to_join, "day")}` : `Due ${plural(-row.days_to_join, "day")} ago`;
};
const failureText = (error) => {
  const detail = error?.response?.data?.detail;
  return (Array.isArray(detail) ? detail.join(" ") : detail) || "This could not be saved. Please try again.";
};
const lateText = (days) => (days === null ? "Set a joining date to see the delay." : days ? `About ${plural(days, "day")} late` : "No delay expected");

function PlanDialog({ row, busy, error, onClose, onSave }) {
  const [plan, setPlan] = useState({ ...row.plan, joining_date: row.joining_date || "", backup: row.plan.backup || "" });
  const set = (key) => (event) => setPlan((previous) => ({ ...previous, [key]: event.target.value }));
  const groups = [[true, "Same position"], [false, "Same department"]];
  return (
    <Modal title="Joining plan" onClose={() => !busy && onClose()}>
      <form onSubmit={(event) => { event.preventDefault(); onSave(plan); }}>
        <p className="jw-dialog-person">{row.name} · {row.position || "Position not set"}</p>
        <div className="ta-form-grid">
          <label>Agreed joining date
            <input type="date" value={plan.joining_date} disabled={row.date_from_employee} onChange={set("joining_date")} />
            {row.date_from_employee && <small>Taken from the employee record.</small>}
          </label>
          <label>Backup candidate
            <select value={plan.backup} onChange={set("backup")}>
              <option value="">None</option>
              {groups.map(([same, label]) => {
                const people = row.suggestions.filter((person) => person.same_position === same);
                return people.length > 0 && <optgroup key={label} label={label}>{people.map((person) => <option key={person.id} value={person.id}>{person.name} ({person.status}{same ? "" : `, ${person.position}`})</option>)}</optgroup>;
              })}
            </select>
            {!row.suggestions.length && <small>No other candidate fits this position or department yet.</small>}
          </label>
          <label>Days for the backup to start
            <input type="number" min="1" max="365" required value={plan.backup_days} onChange={set("backup_days")} />
          </label>
          <label>Days for a new search
            <input type="number" min="1" max="365" required value={plan.search_days} onChange={set("search_days")} />
          </label>
          <label className="ta-form-wide jw-check">
            <input type="checkbox" checked={plan.resignation_confirmed} onChange={(event) => setPlan((previous) => ({ ...previous, resignation_confirmed: event.target.checked }))} />
            <span>Resignation from their current employer is confirmed, or not needed</span>
          </label>
        </div>
        {error && <p role="alert" className="ta-error">{error}</p>}
        <div className="ta-modal-footer">
          <button type="button" className="ta-button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="ta-button ta-primary" disabled={busy}>{busy ? "Saving…" : "Save plan"}</button>
        </div>
      </form>
    </Modal>
  );
}
PlanDialog.propTypes = { row: PropTypes.object.isRequired, busy: PropTypes.bool, error: PropTypes.string, onClose: PropTypes.func.isRequired, onSave: PropTypes.func.isRequired };

function WithdrawalDialog({ row, reasons, busy, error, onClose, onSave }) {
  const joined = row.level === "joined";
  const [form, setForm] = useState({ outcome: joined ? "left_early" : row.arrival_due ? "did_not_join" : "withdrew", reason: "", close_account: false });
  return (
    <Modal title="Will not continue" onClose={() => !busy && onClose()}>
      <form onSubmit={(event) => { event.preventDefault(); onSave(form); }}>
        <p className="jw-dialog-person">{row.name} · {row.position || "Position not set"}</p>
        <div className="ta-form-grid">
          <label>What happened?
            <select value={form.outcome} onChange={(event) => setForm({ ...form, outcome: event.target.value })}>
              {joined ? <option value="left_early">Left soon after joining</option> : <><option value="withdrew">Withdrew before joining</option><option value="did_not_join">Did not arrive</option></>}
            </select>
          </label>
          <label>Reason *
            <select required value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })}>
              <option value="">Choose a reason</option>
              {reasons.map((reason) => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
            </select>
          </label>
          {row.date_from_employee && <label className="ta-form-wide jw-check">
            <input type="checkbox" checked={form.close_account} onChange={(event) => setForm({ ...form, close_account: event.target.checked })} />
            <span>Close their RADAI account now and start the normal exit process. This cannot be undone here.</span>
          </label>}
        </div>
        <p className="ta-status-hint">The position is reopened if it was closed{joined ? "" : ", onboarding stops"}, and the manager who requested the position is told, without the person&apos;s name or reason.</p>
        {error && <p role="alert" className="ta-error">{error}</p>}
        <div className="ta-modal-footer">
          <button type="button" className="ta-button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="ta-button ta-danger" disabled={busy}>{busy ? "Saving…" : "Confirm"}</button>
        </div>
      </form>
    </Modal>
  );
}
WithdrawalDialog.propTypes = { row: PropTypes.object.isRequired, reasons: PropTypes.array.isRequired, busy: PropTypes.bool, error: PropTypes.string, onClose: PropTypes.func.isRequired, onSave: PropTypes.func.isRequired };

/** People who accepted an offer: who may drop out, why, who could step in, and what to do when it happens. */
export default function JoiningWatch({ canUpdate, onOpenCandidate, onChanged }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(() => service.joiningWatch()
    .then((result) => {
      setData(result); setFailed(false);
      setSelectedId((previous) => (result.rows.some((row) => row.id === previous) ? previous : result.rows[0]?.id ?? null));
    })
    .catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);
  const act = async (work, message) => {
    setBusy(true); setError(""); setNotice("");
    try {
      await work();
      setDialog(null);
      await load();
      setNotice(message);
      onChanged?.();
    } catch (failure) { setError(failureText(failure)); }
    finally { setBusy(false); }
  };
  if (failed && !data) return <div role="alert" className="ta-error">Joining watch could not be loaded. <button className="ta-button" onClick={load}>Try again</button></div>;
  if (!data) return <p className="jw-empty" role="status">Loading…</p>;

  const rows = data.rows;
  const live = rows.filter((row) => !["joined", "closed"].includes(row.level));
  const row = rows.find((item) => item.id === selectedId);
  const counts = [
    ["Waiting to join", live.length], ["High risk", live.filter((item) => item.level === "high").length],
    ["Need a check-in", live.filter((item) => item.check_in_due).length], ["Confirm arrival", live.filter((item) => item.arrival_due).length],
    ["No backup named", live.filter((item) => !item.backup).length],
  ];
  const open = (kind) => { setError(""); setNotice(""); setDialog(kind); };
  return (
    <div className="jw">
      <section className="jw-counts" aria-label="Joining summary">{counts.map(([label, count]) => <div key={label}><span>{label}</span> <strong>{count}</strong></div>)}</section>
      {notice && <div role="status" className="ta-notice">{notice}</div>}
      {error && !dialog && <div role="alert" className="ta-error">{error}</div>}
      {!rows.length ? <p className="jw-empty">Nobody is waiting to join. People appear here once their status is Offer Accepted.</p> : <div className="jw-grid">
        <section aria-label="People to watch" className="jw-list">{rows.map((item) => (
          <button key={item.id} aria-pressed={item.id === selectedId} aria-label={`${item.name}, ${LEVELS[item.level]}`} onClick={() => { setSelectedId(item.id); setError(""); setNotice(""); }}>
            <span><strong>{item.name}</strong><small>{item.position || "Position not set"} · {joinsText(item)}</small></span>
            <span className={`jw-level jw-${item.level}`}>{LEVELS[item.level]}</span><ChevronRightIcon />
          </button>))}</section>
        {row && <section className="jw-card" aria-label={`Joining details: ${row.name}`}>
          <header><div><h2>{row.name}</h2><p>{row.position || "Position not set"} · {row.reference}</p></div><StatusBadge status={row.status} /></header>
          {row.level === "closed" ? <>
            <h3>What was done</h3>
            <ul className="jw-done">
              <li><CheckIcon />{row.status} on {longDate(row.outcome.date)}: {row.outcome.reason}</li>
              {row.outcome.position_result && <li><CheckIcon />{row.outcome.position_result}</li>}
              {row.outcome.onboarding_stopped && <li><CheckIcon />Onboarding was stopped</li>}
              {row.outcome.account_closed && <li><CheckIcon />The RADAI account was closed and the exit process started</li>}
            </ul>
            {row.outcome.account_open && <p className="jw-warning">Their RADAI account was left open when this was recorded. Close it from the employee directory if they will not return.</p>}
            <h3>Next step</h3>
            <p>{row.backup ? `Contact the backup: ${row.backup.name} (${row.backup.status}). ${lateText(row.forecast.with_backup)}.` : `No backup is available. Start a new search. ${lateText(row.forecast.new_search)}.`}</p>
            <div className="jw-actions">{row.backup && <button className="ta-button ta-primary" onClick={() => onOpenCandidate(row.backup.id)}>Open {row.backup.name}</button>}
              {canUpdate && row.outcome.can_undo && <button className="ta-button" disabled={busy} onClick={() => act(() => service.undoWithdrawal(row.id), `${row.name} is back on the list.`)}>Undo</button>}</div>
          </> : <>
            {row.level === "joined" ? <><h3>Joined {longDate(row.joining_date)}</h3><p>People stay here for 90 days after joining, so an early departure can be recorded.</p></> : <>
              <h3>Why {LEVELS[row.level].toLowerCase()}</h3>
              {row.reasons.length ? <ul className="jw-reasons">{row.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul> : <p>Everything is confirmed.</p>}
            </>}
            <dl><div><dt>Joining date</dt><dd>{longDate(row.joining_date)}</dd></div>
              <div><dt>Backup candidate</dt><dd>{row.backup ? <button className="ta-link-button" onClick={() => onOpenCandidate(row.backup.id)}>{row.backup.name}</button> : row.backup_lost ? "No longer available, choose another" : "None named"}</dd></div>
              <div><dt>If they drop out today</dt><dd>{row.backup && <>With backup: {lateText(row.forecast.with_backup).toLowerCase()}<br /></>}New search: {lateText(row.forecast.new_search).toLowerCase()}<small>Based on the days in the joining plan{row.forecast.deadline ? ` and the ${longDate(row.forecast.deadline)} deadline` : ""}.</small></dd></div>
              {row.level !== "joined" && <div><dt>Last check-in</dt><dd>{row.last_check_in ? `${row.last_answer}, ${longDate(row.last_check_in)}` : "None recorded"}</dd></div>}</dl>
            {canUpdate && <>
              {row.level !== "joined" && <>
                {row.arrival_due && <><h3>Did they arrive?</h3><div className="jw-actions">{row.date_from_employee
                  ? <button className="ta-button ta-primary" disabled={busy} onClick={() => act(() => service.changeStatus(row.id, { status: "Joined", from: row.status }), `${row.name} has joined.`)}>Yes, they arrived</button>
                  : <p>Convert them to an employee first, then confirm their arrival here.</p>}</div></>}
                <h3>Record today&apos;s check-in</h3>
                <div className="jw-actions">{[["confirmed", "Confirmed"], ["unsure", "Unsure"], ["no_reply", "No reply"]].map(([answer, label]) => <button key={answer} className="ta-button" disabled={busy} onClick={() => act(() => service.checkIn(row.id, answer), `Check-in saved for ${row.name}: ${label}.`)}>{label}</button>)}</div>
              </>}
              <div className="jw-actions jw-foot">{row.level !== "joined" && <button className="ta-button ta-primary" disabled={busy} onClick={() => open("plan")}>Edit joining plan</button>}
                <button className="ta-button jw-danger" disabled={busy} onClick={() => open("withdrawal")}>{row.level === "joined" ? "Left soon after joining" : "Withdrew or did not join"}</button></div>
            </>}
          </>}
        </section>}
      </div>}
      {data.withdrawal_reasons.length > 0 && <p className="jw-why"><strong>Why people dropped out in the last 12 months:</strong> {data.withdrawal_reasons.map((item) => `${item.reason} (${item.count})`).join(", ")}</p>}
      {dialog === "plan" && row && <PlanDialog row={row} busy={busy} error={error} onClose={() => { setDialog(null); setError(""); }} onSave={(plan) => act(() => service.saveJoiningPlan(row.id, plan), `Joining plan saved for ${row.name}.`)} />}
      {dialog === "withdrawal" && row && <WithdrawalDialog row={row} reasons={data.choices.reasons} busy={busy} error={error} onClose={() => { setDialog(null); setError(""); }} onSave={(form) => act(() => service.withdraw(row.id, form), `${row.name} was recorded as not continuing.`)} />}
    </div>
  );
}
JoiningWatch.propTypes = { canUpdate: PropTypes.bool, onOpenCandidate: PropTypes.func.isRequired, onChanged: PropTypes.func };
