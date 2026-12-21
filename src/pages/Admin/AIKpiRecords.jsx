import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { X } from 'lucide-react';
import analyticsService from '../../services/analyticsService';
import { amount, day, dubaiToday, hoursOf, monthLabel } from './aiKpiFormat';

const PAGE = 10;
const KINDS = {
  active: { title: 'Monthly active users', states: [['', 'All staff'], ['yes', 'Active'], ['no', 'Not active']], search: 'Name or department', columns: ['Staff member', 'Department', 'Last active'],
    note: 'Only the last active day is shown. Pages visited are not.' },
  trained: { title: 'RADAI training', states: [['no', 'Still to train'], ['yes', 'Trained'], ['', 'All staff']], search: 'Name or department', columns: ['Staff member', 'Department', 'Completed'] },
  released: { title: 'Released hours', states: [['', 'Confirmed'], ['estimated', 'Estimated, not counted'], ['pending', 'Waiting for approval']], search: 'Task or reference', columns: ['Task', 'Before and after', 'Saved'],
    note: 'The time after AI includes checking and rework. A task that took longer with AI reduces the total.' },
  worked: { title: 'Delivery hours worked', search: 'Name', columns: ['Staff member', 'Worked', 'Invoiced'], note: 'From the ValueFrame monthly report.' },
  cost: { title: 'Approved project hours', search: 'Name or reference', columns: ['Staff member', 'Date and hours', 'Cost rate'] },
};
const problem = err => {
  const data = err?.response?.data;
  const first = value => Array.isArray(value) ? first(value[0]) : value && typeof value === 'object' ? first(Object.values(value)[0]) : value;
  return String(first(data?.detail ?? data) || 'This could not be completed. Try again.');
};

export default function AIKpiRecords({ view, department, activeDays, onClose, onChanged }) {
  const kind = KINDS[view.kind];
  const dialog = useRef(null);
  const [state, setState] = useState(view.state);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [chosen, setChosen] = useState({});
  const [form, setForm] = useState({ completed_on: dubaiToday(), evidence: '' });
  const [voiding, setVoiding] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { const node = dialog.current; if (!node.open) node.showModal(); return () => node.close(); }, []);
  useEffect(() => {
    if (typed.trim() === search) return undefined;
    const timer = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [typed, search]);
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    setData(null); setError('');
    const params = { kind: view.kind, state, month: view.month, department, search, page, page_size: PAGE };
    analyticsService.getAIKpiRecords(Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '')), { signal: controller.signal })
      .then(value => { if (active) setData(value); }).catch(err => { if (active) setError(problem(err)); });
    return () => { active = false; controller.abort(); };
  }, [view, state, department, search, page, revision]);

  const pages = data ? Math.max(1, Math.ceil(data.count / PAGE)) : 1;
  const ids = Object.keys(chosen);
  const selecting = view.kind === 'trained' && state === 'no';
  const save = async (work, done) => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); setMessage(done); setChosen({}); setVoiding(null); setReason(''); setPage(1); setRevision(v => v + 1); onChanged(); }
    catch (err) { setError(problem(err)); } finally { setBusy(false); }
  };
  const record = event => { event.preventDefault(); save(() => analyticsService.recordRadaiTraining({ employees: ids, ...form, evidence: form.evidence.trim() }), `Training recorded for ${ids.length} ${ids.length === 1 ? 'person' : 'people'}.`); };
  const remove = event => { event.preventDefault(); save(() => analyticsService.voidRadaiTraining({ id: voiding.training.id, reason: reason.trim() }), `Completion removed for ${voiding.name}.`); };
  const cells = row => ({
    active: () => [<strong key="n">{row.name}</strong>, row.department, row.last_active ? <>{day(row.last_active)}{!row.active && <small>More than {activeDays} days ago</small>}</> : 'Not recorded'],
    trained: () => [selecting ? <label key="n" className="kt-pick"><input type="checkbox" checked={!!chosen[row.id]} onChange={e => setChosen(old => { const next = { ...old }; if (e.target.checked) next[row.id] = row.name; else delete next[row.id]; return next; })} /><strong>{row.name}</strong></label> : <strong key="n">{row.name}</strong>, row.department,
      row.training ? <>{day(row.training.completed_on)}<small>{row.training.evidence}. Recorded by {row.training.recorded_by}.</small><button type="button" onClick={() => { setVoiding(row); setReason(''); setError(''); }}>Remove</button></> : 'Not recorded'],
    released: () => [<React.Fragment key="n"><a href={row.evidence_url} target="_blank" rel="noopener noreferrer"><strong>{row.title}</strong></a><small>{row.module}, submitted {day(row.submitted_on)}{row.approved_by && `, approved by ${row.approved_by}`}</small></React.Fragment>, `${hoursOf(row.before_minutes)} to ${hoursOf(row.after_minutes)}`, hoursOf(row.saved_minutes)],
    worked: () => [<strong key="n">{row.name}</strong>, `${amount(row.worked)} h`, `${amount(row.invoiced)} h`],
    cost: () => [<strong key="n">{row.name}</strong>, `${day(row.work_date)}, ${amount(row.hours)} h`, `${row.currency} ${amount(row.rate)}`],
  })[view.kind]();

  return <dialog ref={dialog} className="kt-dialog" aria-labelledby="kt-records-title" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <header><div><h2 id="kt-records-title">{kind.title}</h2><p className="kt-note" role="status">{data ? `${amount(data.count)} ${data.count === 1 ? 'record' : 'records'}${view.month ? `, ${monthLabel(view.month)}` : ''}${data.total_hours != null ? `, ${amount(data.total_hours)} hours` : ''}` : error ? 'Not loaded' : 'Loading…'}</p></div><button type="button" className="kt-close" onClick={onClose} disabled={busy} aria-label="Close records"><X /></button></header>
    <div className="kt-filters">{kind.states && <select aria-label="Show records" value={state} onChange={e => { setState(e.target.value); setPage(1); setVoiding(null); setMessage(''); }}>{kind.states.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}<input type="search" aria-label="Search records" placeholder={kind.search} value={typed} maxLength={120} onChange={e => setTyped(e.target.value)} /></div>
    {message && <p className="kt-done" role="status">{message}</p>}
    {error && <p className="kt-error" role="alert">{error} {!data && <button type="button" onClick={() => setRevision(v => v + 1)}>Retry</button>}</p>}
    {data && <div className="kt-table"><table><thead><tr>{kind.columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{data.results.map(row => <tr key={row.id}>{cells(row).map((cell, i) => <td key={kind.columns[i]} data-label={kind.columns[i]}>{cell}</td>)}</tr>)}</tbody></table>
      {!data.results.length && <p className="kt-none">{search ? 'No records match this search.' : 'There are no records here.'}</p>}</div>}
    {data && pages > 1 && <nav className="kt-pages" aria-label="Record pages"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></nav>}
    {kind.note && <p className="kt-note kt-foot">{kind.note}</p>}
    {voiding && <form className="kt-form" onSubmit={remove}><h3>Remove the completion for {voiding.name}</h3><p className="kt-note">They will count as not trained. The original entry stays in the history.</p><label>Reason<input required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><div><button type="submit" className="kt-primary" disabled={busy || reason.trim().length < 5}>Remove completion</button><button type="button" disabled={busy} onClick={() => setVoiding(null)}>Cancel</button></div></form>}
    {selecting && !voiding && <form className="kt-form" onSubmit={record}><h3>{ids.length ? `Record training for ${ids.length} selected` : 'Select people to record their training'}</h3><label>Completion date<input type="date" required max={dubaiToday()} min="2020-01-01" value={form.completed_on} onChange={e => setForm({ ...form, completed_on: e.target.value })} /></label><label>Evidence<input required minLength={5} maxLength={500} placeholder="For example: attendance sheet, 10 December session" value={form.evidence} onChange={e => setForm({ ...form, evidence: e.target.value })} /></label><div><button type="submit" className="kt-primary" disabled={busy || !ids.length || ids.length > 50 || form.evidence.trim().length < 5 || !form.completed_on}>{busy ? 'Recording…' : 'Record training'}</button>{ids.length > 50 && <span className="kt-note">Select up to 50 people at a time.</span>}</div></form>}
  </dialog>;
}
AIKpiRecords.propTypes = { view: PropTypes.object.isRequired, department: PropTypes.string.isRequired, activeDays: PropTypes.number.isRequired, onClose: PropTypes.func.isRequired, onChanged: PropTypes.func.isRequired };
