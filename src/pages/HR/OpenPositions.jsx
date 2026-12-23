import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { CheckIcon, ChevronRightIcon, LinkIcon, MagnifyingGlassIcon, PencilIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { talentAcquisitionService as service } from "../../services/talentAcquisition.service";
import { StatusSelect } from "./CandidateStatus";
import { canDeleteOpening } from "./TalentDeleteDialog";
import { HEALTH, REASONS, STAGE_GROUPS, dayText, longDate, plural, positionProgress, sortPositions, suggestPeople } from "./openPositionsData";
import Modal from "./TalentDialog";
import "./JoiningWatch.css";
import "./OpenPositions.css";

const failureText = (error) => {
  const data = error?.response?.data;
  const first = data && typeof data === "object" ? data.detail || Object.values(data)[0] : "";
  return (Array.isArray(first) ? first.join(" ") : first) || "This could not be saved. Please try again.";
};
const BLANK = { title: "", department: "", positions: 1, hiring_manager: "", location: "", target_join_date: "" };

function PositionDialog({ job, departments, onClose, onSaved }) {
  const [form, setForm] = useState(job ? { ...Object.fromEntries(Object.keys(BLANK).map((key) => [key, job[key] ?? BLANK[key]])) } : BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const approved = Boolean(job?.requisition);
  const field = (key, label, props = {}, note) => (
    <label>{label}<input maxLength={200} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} {...props} />{note && <small>{note}</small>}</label>
  );
  const save = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    const { title, positions, ...details } = form;
    const data = { ...details, target_join_date: form.target_join_date || null };
    if (!approved) data.positions = Number(positions);
    if (!job) Object.assign(data, { title: title.trim(), is_open: true });
    try { onSaved(await service.saveOpening(data, job?.id)); }
    catch (failure) { setError(failureText(failure)); setBusy(false); }
  };
  return (
    <Modal title={job ? "Edit position" : "Add position"} onClose={() => !busy && onClose()}>
      <form onSubmit={save}>
        {!job && <p className="ta-status-hint op-dialog-hint">Use this for a position that needs no man power request. Approved requests appear here by themselves.</p>}
        <div className="ta-form-grid">
          {field("title", "Job title *", { required: true, disabled: Boolean(job) }, job && "Candidates are matched by title, so it stays the same.")}
          {field("department", "Department *", { required: true, list: "op-departments" })}
          {field("positions", "Number of people", { type: "number", min: 1, max: 500, required: true, disabled: approved }, approved && "Approved in the man power request.")}
          {field("target_join_date", "Target join date", { type: "date" })}
          {field("hiring_manager", "Hiring manager")}
          {field("location", "Location")}
        </div>
        <datalist id="op-departments">{departments.map((name) => <option key={name} value={name} />)}</datalist>
        {error && <p role="alert" className="ta-error">{error}</p>}
        <div className="ta-modal-footer"><button type="button" className="ta-button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="ta-button ta-primary" disabled={busy}>{busy ? "Saving…" : job ? "Save changes" : "Add position"}</button></div>
      </form>
    </Modal>
  );
}
PositionDialog.propTypes = { job: PropTypes.object, departments: PropTypes.array.isRequired, onClose: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired };

function LinkDialog({ job, onClose }) {
  const [link, setLink] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true); setError("");
    try { setLink(await service.createPublicLink({ kind: "cv", opening: job.id })); }
    catch (failure) { setError(failureText(failure)); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.link); setCopied(true); }
    catch { setError("Select the link and copy it."); }
  };
  return (
    <Modal title="Application link" onClose={onClose}>
      <div className="ta-invitation-link-dialog op-link">
        <p>This link is for <strong>one candidate</strong> applying for <strong>{job.title}</strong>. It closes once they submit their form, or after 3 days. Create a new link for each person.</p>
        {!link ? <button className="ta-button ta-primary" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create link"}</button> : <>
          <label>Link<input readOnly value={link.link} onFocus={(event) => event.target.select()} /></label>
          <button className="ta-button ta-primary" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
          <button className="ta-link-button" disabled={busy} onClick={() => { setCopied(false); create(); }}>Create another link</button></>}
        {error && <p role="alert" className="ta-error">{error}</p>}
      </div>
    </Modal>
  );
}
LinkDialog.propTypes = { job: PropTypes.object.isRequired, onClose: PropTypes.func.isRequired };

function ApproverDialog({ request, onClose, onSaved }) {
  const [people, setPeople] = useState(null);
  const [query, setQuery] = useState("");
  const [approver, setApprover] = useState(null);
  const [reason, setReason] = useState(`${request.approver} no longer works here`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { service.approverChoices(request.id).then((rows) => { setPeople(rows); setApprover(rows.find((row) => row.suggested) || null); }).catch((failure) => { setPeople([]); setError(failureText(failure)); }); }, [request.id]);
  const text = query.trim().toLowerCase();
  const matches = (people || []).filter((row) => (text ? `${row.name} ${row.title} ${row.department}`.toLowerCase().includes(text) : row.suggested || row.id === approver?.id));
  const save = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    try { onSaved(await service.setApprover(request.id, { approver: approver.id, reason: reason.trim() })); }
    catch (failure) { setError(failureText(failure)); setBusy(false); }
  };
  return (
    <Modal title="Choose a new approver" onClose={() => !busy && onClose()}>
      <form onSubmit={save} className="op-approver">
        <p>{request.approver} was the {request.waiting_on} for <strong>{request.title}</strong> ({request.reference}). The person you choose gets this approval and decides it themselves.</p>
        <label>Find a person<input type="search" value={query} placeholder="Name, job title or department" onChange={(event) => setQuery(event.target.value)} /></label>
        <div role="radiogroup" aria-label="New approver">
          {!people ? <p role="status">Loading…</p> : matches.slice(0, 8).map((row) => <label key={row.id}><input type="radio" name="approver" checked={approver?.id === row.id} onChange={() => setApprover(row)} />
            <span><strong>{row.name}</strong><small>{[row.title, row.department, row.suggested && "Current manager of the requester"].filter(Boolean).join(" · ")}</small></span></label>)}
          {people && !matches.length && !error && <p>{text ? "Nobody matches. You cannot choose yourself or the person who made the request." : "Type a name to find someone."}</p>}
          {matches.length > 8 && <p>Showing 8 of {matches.length}. Type more to narrow the list.</p>}
        </div>
        <label>Reason *<input required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /><small>The requester and approvers can see this.</small></label>
        {error && <p role="alert" className="ta-error">{error}</p>}
        <div className="ta-modal-footer"><button type="button" className="ta-button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="ta-button ta-primary" disabled={busy || !approver || !reason.trim()}>{busy ? "Saving…" : approver ? `Give to ${approver.name}` : "Choose a person"}</button></div>
      </form>
    </Modal>
  );
}
ApproverDialog.propTypes = { request: PropTypes.object.isRequired, onClose: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired };

function RequestDetails({ request }) {
  return (
    <details className="op-request">
      <summary>Man power request {request.reference}</summary>
      <dl>
        <div><dt>Requested by</dt><dd>{request.requested_by || "Unknown"}, {longDate(request.requested_at)}</dd></div>
        <div><dt>Fully approved</dt><dd>{longDate(request.approved_at)}</dd></div>
        {request.proposed_salary && <div><dt>Proposed salary</dt><dd>{request.proposed_salary}</dd></div>}
        {request.reason && <div><dt>Reason</dt><dd>{[REASONS[request.reason] || request.reason, request.reason_detail].filter(Boolean).join(": ")}</dd></div>}
        {request.named_candidate && <div><dt>Named candidate</dt><dd>{request.named_candidate}</dd></div>}
        {request.justification && <div><dt>Justification</dt><dd className="ta-notes">{request.justification}</dd></div>}
      </dl>
      <ol className="ta-approval-trail">{request.approvals.map((stage, index) => (
        <li key={`${stage.label}-${index}`} className={`ta-approval-${stage.status}`}><strong>{stage.label}</strong>
          <span>{stage.approver || "No approver"} · {{ approved: "Approved", rejected: "Not approved" }[stage.status] || "Pending"}{stage.decided_at ? ` · ${longDate(stage.decided_at)}` : ""}</span>
          {(stage.changes || []).map((change) => <small key={change.at}>Moved from {change.from_name} to {change.to_name} by {change.by_name}, {longDate(change.at)}: {change.reason}</small>)}
          {stage.comment && <small>“{stage.comment}”</small>}</li>))}</ol>
      <a className="ta-link-button" href={`/requisition-approvals/${request.id}`}>Open the full request</a>
    </details>
  );
}
RequestDetails.propTypes = { request: PropTypes.object.isRequired };

/** Every position with how far it is, who is in the running, and a button for the next step. */
export default function OpenPositions({ jobs, candidates, loaded, selectedId, onSelect, canCreate, canUpdate, canDelete, movingId, onChooseStatus, readyToHire, onConvert, onOpenCandidate, onAddCandidate, onAskDelete, onJobSaved, onCandidateSaved, onRefresh }) {
  const [show, setShow] = useState("open");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState(null);
  const [requests, setRequests] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  // Approvals happen on another page, so refresh when HR comes back to this one.
  const [changing, setChanging] = useState(null);
  const load = () => service.pendingRequests().then((rows) => setRequests(Array.isArray(rows) ? rows : [])).catch(() => setRequests((now) => (Array.isArray(now) ? now : "failed")));
  useEffect(() => {
    const back = () => { load(); onRefresh(); };
    load();
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!loaded) return <p className="jw-empty" role="status">Loading…</p>;

  const all = sortPositions(jobs.map((job) => ({ ...job, progress: positionProgress(job) })));
  const urgent = (job) => ["overdue", "risk", "filled"].includes(job.progress.health);
  const groups = { open: all.filter((job) => job.is_open), attention: all.filter(urgent), closed: all.filter((job) => !job.is_open) };
  const text = query.trim().toLowerCase();
  const rows = groups[show].filter((job) => `${job.title} ${job.department} ${job.requisition_reference || ""} ${job.hiring_manager || ""}`.toLowerCase().includes(text));
  const job = all.find((item) => item.id === selectedId) || rows[0];
  const pending = Array.isArray(requests) ? requests : [];
  const waiting = groups.open.reduce((sum, item) => sum + item.progress.remaining, 0);
  const tiles = [["Open positions", groups.open.length, "open"], ["People still needed", waiting, "open"], ["Late or at risk", groups.open.filter((item) => ["overdue", "risk"].includes(item.progress.health)).length, "attention"], ["Ready to close", groups.open.filter((item) => item.progress.health === "filled").length, "attention"]];
  const choose = (id) => { setError(""); setNotice(null); onSelect(id); };
  const view = (name) => { setShow(name); choose(null); };
  const act = async (work, done) => {
    setBusy(true); setError(""); setNotice(null);
    try { setNotice(done(await work())); }
    catch (failure) { setError(failureText(failure)); }
    finally { setBusy(false); }
  };
  const toggle = () => act(async () => { const saved = await service.saveOpening({ is_open: !job.is_open }, job.id); onSelect(saved.id); onJobSaved(saved); return saved; },
    (saved) => ({ text: `${saved.title} was ${saved.is_open ? "reopened" : "closed"}.` }));
  const movePerson = (person, target, undo) => act(async () => onCandidateSaved(await service.saveCandidate(target, person.id)),
    () => ({ text: undo ? `${person.name} was moved to ${target.position}.` : `${person.name} was moved back to ${target.position}.`, undo: undo && (() => movePerson(person, undo)) }));
  const progress = job?.progress;
  const people = job ? (job.candidates || []).map((person) => candidates.find((item) => item.id === person.id) || person) : [];
  const suggestions = job?.is_open && progress.remaining ? suggestPeople(job, candidates) : [];
  const nextButton = job && { close: canUpdate && ["Close position", toggle], link: canCreate && ["Create application link", () => setDialog("link")], candidate: ["Open candidate", () => onOpenCandidate(progress.next_candidate)] }[progress.next_action];

  return (
    <div className="jw op">
      <section className="jw-counts" aria-label="Positions summary">
        {tiles.map(([label, count, target]) => <button type="button" key={label} onClick={() => view(target)}><span>{label}</span> <strong>{count}</strong></button>)}
        <a href="#op-waiting"><span>Waiting for approval</span> <strong>{Array.isArray(requests) ? pending.length : requests ? "Unavailable" : "…"}</strong></a>
      </section>
      <div className="op-bar">
        <div className="op-segments" role="group" aria-label="Show positions">{[["open", "Open"], ["attention", "Needs attention"], ["closed", "Closed"]].map(([id, label]) => <button type="button" key={id} aria-pressed={show === id} onClick={() => view(id)}>{label} ({groups[id].length})</button>)}</div>
        <label className="ta-search"><MagnifyingGlassIcon aria-hidden="true" /><input type="search" aria-label="Search positions" placeholder="Search positions..." value={query} onChange={(event) => { setQuery(event.target.value); onSelect(null); }} /></label>
        {canCreate && <button type="button" className="ta-button" onClick={() => setDialog("add")}><PlusIcon />Add position</button>}
      </div>
      {notice && <div role="status" className="ta-notice">{notice.text}{notice.undo && <> <button type="button" className="ta-link-button" onClick={notice.undo}>Undo</button></>}</div>}
      {error && <div role="alert" className="ta-error">{error}</div>}
      <div className="jw-grid">
        <div>
          <section aria-label="Positions" className="jw-list">{rows.map((item) => (
            <button key={item.id} aria-pressed={item.id === job?.id} aria-label={`${item.title}, ${HEALTH[item.progress.health]}`} onClick={() => choose(item.id)}>
              <span><strong>{item.title}</strong><small>{item.department || "Department not set"} · {item.progress.filled} of {item.progress.needed} filled{item.is_open ? ` · ${dayText(item.progress)}` : ""}</small>
                {item.is_open && <small className="op-next">{item.progress.next_step}</small>}</span>
              <span className={`jw-level op-${item.progress.health}`}>{HEALTH[item.progress.health]}</span><ChevronRightIcon /></button>))}
            {!rows.length && <p className="jw-empty">{text ? "No position matches your search." : show === "open" ? "No open positions. Approved man power requests appear here by themselves." : show === "attention" ? "Nothing needs attention." : "No closed positions."}</p>}
          </section>
          <section id="op-waiting" aria-label="Waiting for approval" className="op-waiting"><h3>Waiting for approval{Array.isArray(requests) && ` (${pending.length})`}</h3>
            {requests === "failed" ? <p>The requests could not be loaded.</p> : !requests ? <p>Loading…</p> : pending.length ? pending.map((request) => <div key={request.id} className="op-wait"><a href={`/requisition-approvals/${request.id}`}><strong>{request.title}</strong>
              <small>{[request.reference, request.department || "Department not set", plural(Number(request.positions) || 1, "place"), `requested by ${request.requested_by || "Unknown"}`].join(" · ")}</small>
              <small className="op-step">{request.steps ? `Step ${request.step} of ${request.steps}: waiting for ${request.waiting_on}${request.approver ? ` (${request.approver})` : ", no approver assigned yet"}` : "No approval steps were set up for this request"}{request.waiting_days > 0 && ` for ${plural(request.waiting_days, "day")}`}</small>
              {request.approver_left && <small className="op-stuck">{request.approver} no longer has an active account, so this step cannot move until it is given to someone else.</small>}
              {request.can_approve && <span className="jw-level op-filled">You can approve this</span>}</a>
              {request.can_change_approver && <button type="button" className="ta-button" aria-label={`Choose a new approver for ${request.title}`} onClick={() => setChanging(request)}>Choose a new approver</button>}</div>)
              : <p>No man power requests are waiting. To request staff, use <a href="/my-enquiries">My requests</a>.</p>}</section>
        </div>
        {job && <section className="jw-card" aria-label={`Position: ${job.title}`}>
          <header><div><h2>{job.title}</h2><p>{[job.department || "Department not set", job.location, job.requisition_reference || "Added by HR"].filter(Boolean).join(" · ")}</p></div><span className={`jw-level op-${progress.health}`}>{HEALTH[progress.health]}</span></header>
          {job.is_open && progress.next_step && <div className="op-next-step" role="note"><div><strong>Next step</strong><span>{progress.next_step}</span>{progress.reason && <small>{progress.reason}</small>}</div>{nextButton && <button type="button" className="ta-button ta-primary" disabled={busy} onClick={nextButton[1]}>{nextButton[0]}</button>}</div>}
          <div className="op-filled"><span>{progress.filled} of {plural(progress.needed, "place")} filled</span><progress max={progress.needed} value={Math.min(progress.filled, progress.needed)} aria-label="Places filled" /></div>
          <ol className="op-stages">{STAGE_GROUPS.map(([id, label]) => <li key={id} className={progress.stages[id] ? "" : "is-empty"}><strong>{progress.stages[id]}</strong><span>{label}</span></li>)}</ol>
          <dl><div><dt>Target join date</dt><dd>{longDate(job.target_join_date)}{job.is_open && progress.days_left !== null && <small>{dayText(progress)}</small>}</dd></div>
            <div><dt>Hiring manager</dt><dd>{job.hiring_manager || "Not set"}</dd></div>
            <div><dt>Opened</dt><dd>{longDate(job.created_at)}{job.is_open && <small>{plural(progress.days_open, "day")} ago</small>}</dd></div></dl>
          {progress.same_title && <p className="jw-warning">Another open position has the same title, so both show the same candidates.</p>}
          <h3>Candidates ({people.length})</h3>
          {people.length ? <ul className="op-people">{people.map((person) => <li key={person.id}>
            <button type="button" className="ta-link-button" onClick={() => onOpenCandidate(person.id)}>{person.name}</button>
            <span><StatusSelect candidate={person} canUpdate={canUpdate} busy={movingId === person.id} onChoose={(option) => onChooseStatus(person, option)} />
              {readyToHire(person) && <button type="button" className="ta-button" aria-label={`Convert ${person.name}`} onClick={() => onConvert(person)}>Convert</button>}</span></li>)}</ul> : <p>No candidates yet.</p>}
          {suggestions.length > 0 && <><h3>Could also fit</h3><p className="op-hint">Active candidates from the same department or with matching skills. Moving someone changes the position they applied for.</p>
            <ul className="op-people">{suggestions.map(({ person, why }) => <li key={person.id}><span className="op-who"><button type="button" className="ta-link-button" onClick={() => onOpenCandidate(person.id)}>{person.name}</button><small>{person.position} · {person.status} · {why}</small></span>
              {canUpdate && <button type="button" className="ta-button" disabled={busy} aria-label={`Move ${person.name} to this position`} onClick={() => movePerson(person, { position: job.title, department: job.department || person.department }, { position: person.position, department: person.department })}>Move here</button>}</li>)}</ul></>}
          {job.request_details && <RequestDetails request={job.request_details} />}
          <div className="jw-actions jw-foot">
            {job.is_open && canCreate && <><button type="button" className="ta-button" onClick={() => onAddCandidate(job)}><PlusIcon />Add candidate</button>
              {progress.next_action !== "link" && <button type="button" className="ta-button" onClick={() => setDialog("link")}><LinkIcon />Application link</button>}</>}
            {canUpdate && <><button type="button" className="ta-button" onClick={() => setDialog("edit")}><PencilIcon />Edit details</button>
              {(progress.next_action !== "close" || !job.is_open) && <button type="button" className="ta-button" disabled={busy} onClick={toggle}><CheckIcon />{job.is_open ? "Close position" : "Reopen position"}</button>}</>}
            {canDelete && canDeleteOpening(job) && <button type="button" className="ta-button jw-danger" onClick={() => onAskDelete(job)}><TrashIcon />Delete</button>}
          </div>
        </section>}
      </div>
      {["add", "edit"].includes(dialog) && <PositionDialog job={dialog === "edit" ? job : undefined} departments={[...new Set([...jobs, ...candidates].map((item) => item.department).filter(Boolean))].sort()} onClose={() => setDialog(null)}
        onSaved={(saved) => { setDialog(null); setError(""); if (saved.is_open) setShow("open"); setQuery(""); onSelect(saved.id); onJobSaved(saved); setNotice({ text: `${saved.title} was saved.` }); }} />}
      {changing && <ApproverDialog request={changing} onClose={() => setChanging(null)} onSaved={({ approver }) => { setNotice({ text: `${changing.title} (${changing.reference}) is now with ${approver} for approval.` }); setError(""); setChanging(null); load(); }} />}
      {dialog === "link" && job && <LinkDialog job={job} onClose={() => setDialog(null)} />}
    </div>
  );
}
OpenPositions.propTypes = {
  jobs: PropTypes.array.isRequired, candidates: PropTypes.array.isRequired, loaded: PropTypes.bool, selectedId: PropTypes.number, onSelect: PropTypes.func.isRequired,
  canCreate: PropTypes.bool, canUpdate: PropTypes.bool, canDelete: PropTypes.bool, movingId: PropTypes.number, onChooseStatus: PropTypes.func.isRequired,
  readyToHire: PropTypes.func.isRequired, onConvert: PropTypes.func.isRequired, onOpenCandidate: PropTypes.func.isRequired, onAddCandidate: PropTypes.func.isRequired,
  onAskDelete: PropTypes.func.isRequired, onJobSaved: PropTypes.func.isRequired, onCandidateSaved: PropTypes.func.isRequired, onRefresh: PropTypes.func.isRequired,
};
