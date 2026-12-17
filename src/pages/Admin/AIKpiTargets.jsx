import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Download, RefreshCw } from 'lucide-react';
import analyticsService from '../../services/analyticsService';
import AIKpiAssistant from './AIKpiAssistant';
import AIKpiForecast from './AIKpiForecast';
import AIKpiRecords from './AIKpiRecords';
import { amount, day, kpiStatus, monthLabel, updatedAt } from './aiKpiFormat';
import { downloadKpiReport } from './aiKpiReport';
import './AIKpiTargets.css';

const REFRESH_MS = 60000;
const people = n => `${amount(n)} staff`;

function Trend({ rows, target, name }) {
  const max = Math.max(target, ...rows.map(r => r.value || 0)) * 1.12;
  const base = 94;
  const y = value => base - Math.max(value, 0) / max * 72;
  const label = row => `${monthLabel(row.month)}${row.partial ? ' (to date)' : ''}: ${row.value == null ? 'not recorded' : `${row.value}%`}`;
  return <div className="kt-trend"><h4>Last six months</h4>
    <svg viewBox="0 0 360 118" role="img" aria-label={`${name} by month. The values are in the table below.`}>
      <line className="kt-axis" x1="0" x2="360" y1={base} y2={base} />
      {rows.map((row, i) => { const height = base - y(row.value || 0); const r = Math.min(4, height); const x = i * 60 + 18; return <g key={row.month}><title>{label(row)}</title><rect className="kt-hit" x={i * 60} width="60" height="118" />
        {height > 0 && <path className="kt-mark" d={`M${x} ${base}v${-(height - r)}q0 ${-r} ${r} ${-r}h${24 - 2 * r}q${r} 0 ${r} ${r}v${height - r}z`} />}
        {row.value == null && <text x={x + 12} y={base - 6} textAnchor="middle">–</text>}
        <text x={x + 12} y="112" textAnchor="middle">{monthLabel(row.month, 'short').split(' ')[0]}</text></g>; })}
      <line className="kt-target-line" x1="0" x2="360" y1={y(target)} y2={y(target)} /><text x="0" y={y(target) - 5}>Target {target}%</text>
    </svg>
    <details><summary>Monthly values</summary><table><thead><tr><th>Month</th><th>Value</th></tr></thead><tbody>{rows.map(row => <tr key={row.month}><td>{monthLabel(row.month)}{row.partial ? ' (to date)' : ''}</td><td>{row.value == null ? 'Not recorded' : `${row.value}%`}</td></tr>)}</tbody></table></details>
  </div>;
}
Trend.propTypes = { rows: PropTypes.array.isRequired, target: PropTypes.number.isRequired, name: PropTypes.string.isRequired };

function Progress({ value, target, name }) {
  const scale = Math.max(target * (target === 100 ? 1 : 1.25), value || 0);
  return <div className="kt-track" role="img" aria-label={`${name}: ${value}% against a target of ${target}%`}><i style={{ width: `${Math.max(value || 0, 0) / scale * 100}%` }} /><b style={{ left: `calc(${target / scale * 100}% - 2px)` }}><span>Target {target}%</span></b></div>;
}
Progress.propTypes = { value: PropTypes.number, target: PropTypes.number.isRequired, name: PropTypes.string.isRequired };

const Facts = ({ items }) => <dl className="kt-facts">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
Facts.propTypes = { items: PropTypes.array.isRequired };

function Card({ name, status, tone, children, chart, notes, actions }) {
  return <section className="kt-card" aria-label={name}><header><h3>{name}</h3><span className="kt-chip" data-tone={tone}>{status}</span></header><div className="kt-top">{children}</div>{chart}<div className="kt-note kt-counts">{notes}</div><div className="kt-actions">{actions}</div></section>;
}
Card.propTypes = { name: PropTypes.string, status: PropTypes.string, tone: PropTypes.string, children: PropTypes.node, chart: PropTypes.node, notes: PropTypes.node, actions: PropTypes.node };

const change = trend => {
  const [before, now] = trend.slice(-2).map(r => r.value);
  if (before == null || now == null) return 'Not recorded';
  const points = Math.round((now - before) * 100) / 100;
  return `${points > 0 ? '+' : ''}${points} points`;
};
const Headline = ({ value, children }) => <p className="kt-big"><strong>{value}</strong> <span>{children}</span></p>;
Headline.propTypes = { value: PropTypes.string, children: PropTypes.node };

export default function AIKpiTargets({ onRecordHours }) {
  const [department, setDepartment] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [revision, setRevision] = useState(0);
  const [open, setOpen] = useState(null);
  const opener = useRef(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const loading = useRef(false);
  const refresh = useCallback(() => setRevision(v => v + 1), []);
  useEffect(() => { setData(null); }, [department]);
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    setBusy(true); loading.current = true;
    analyticsService.getAIKpis({ department }, { signal: controller.signal })
      .then(value => { if (active) { setData(value); setError(''); } })
      .catch(err => { if (active) setError(err?.response?.status === 403 ? 'You do not have access to these KPI figures.' : 'The KPI figures could not be refreshed.'); })
      .finally(() => { if (active) { setBusy(false); loading.current = false; } });
    return () => { active = false; controller.abort(); };
  }, [department, revision]);
  useEffect(() => {
    // Never restart a request that is still running: a slow answer would then be cancelled every minute and never arrive.
    const tick = () => { if (!document.hidden && !loading.current) refresh(); };
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [refresh]);
  const show = (event, kind, options = {}) => { opener.current = event.currentTarget; setOpen({ kind, state: '', month: '', ...options }); };
  const close = () => { setOpen(null); requestAnimationFrame(() => opener.current?.focus()); };

  const download = async () => {
    setSaving(true); setSaveError('');
    try { await downloadKpiReport(data); } catch { setSaveError('The report could not be created. Try again.'); } finally { setSaving(false); }
  };

  const active = data?.active_users; const hours = data?.released_hours; const trained = data?.trained;
  const efficiency = data?.engineering.efficiency; const cost = data?.engineering.cost_per_hour;
  const mismatch = hours && hours.delivery_staff > 0 && Math.abs(hours.headcount_fte - hours.fte_target) >= 1;

  return <section className="kt-kpis" aria-labelledby="kt-title">
    <div className="kt-head"><div><h2 id="kt-title">My KPI targets</h2><p className="kt-note" role="status">{data ? `Last updated ${updatedAt(data.generated_at)}, Dubai time. Refreshes every 60 seconds. ${data.scope}. Staff means people with an active RADAI account.` : error ? 'No figures loaded.' : 'Loading KPI figures…'}</p></div>
      <select aria-label="KPI department" value={department} onChange={e => setDepartment(e.target.value)}><option value="all">All departments</option><option value="delivery">Delivery</option></select>
      <button type="button" onClick={refresh} disabled={busy}><RefreshCw className={busy ? 'ad-spin' : ''} /> Refresh KPIs</button>
      <button type="button" onClick={download} disabled={!data || saving}><Download /> {saving ? 'Preparing…' : 'Download report'}</button></div>
    {saveError && <p className="kt-error" role="alert">{saveError}</p>}
    {error && <p className="kt-error" role="alert">{error} {data && 'The figures below are from the last update.'} <button type="button" onClick={refresh}>Retry</button></p>}
    {data && <><div className="kt-grid">
      <Card name="Monthly active users" status={kpiStatus.active(active)[0]} tone={kpiStatus.active(active)[1]}
        chart={active.state !== 'no_records' && <Trend rows={active.trend} target={active.target} name="Monthly active users" />}
        notes={<p>Staff who used RADAI while signed in at least once in the last {data.active_days} days, divided by all staff with an active account. Past months use today&apos;s staff list.</p>}
        actions={<><button type="button" onClick={e => show(e, 'active')}>View {people(active.denominator)}</button><button type="button" onClick={e => show(e, 'active', { state: 'yes' })}>{amount(active.numerator)} active</button></>}>
        {active.state === 'no_records' ? <div className="kt-empty"><strong>No sign-in activity has been recorded</strong><p>Figures appear as soon as staff use RADAI.</p></div> : <>
          <Headline value={`${active.value}%`}>{amount(active.numerator)} of {people(active.denominator)}</Headline><Progress value={active.value} target={active.target} name="Monthly active users" />
          <Facts items={[['Target', people(active.target_count)], ['Gap', people(active.gap_count)], ['Change', change(active.trend)]]} /></>}
      </Card>
      <Card name="Delivery hours released" status={kpiStatus.hours(hours)[0]} tone={kpiStatus.hours(hours)[1]}
        chart={hours.state !== 'no_records' && <Trend rows={hours.trend} target={hours.target} name="Delivery hours released" />}
        notes={<>{mismatch && <p>{hours.target}% of {amount(hours.delivery_staff)} Delivery staff equals {hours.headcount_fte} FTE, not {hours.fte_target}. The two targets need one agreed base.</p>}<p>Measured hours saved by AI in engineering tools and approved by a second person, by month submitted, divided by the hours Delivery staff worked that month. Always Delivery only.</p></>}
        actions={<>{hours.records > 0 && <button type="button" onClick={e => show(e, 'released', { month: hours.month })}>View {amount(hours.records)} confirmed</button>}{hours.estimated_records > 0 && <button type="button" onClick={e => show(e, 'released', { month: hours.estimate_month, state: 'estimated' })}>{amount(hours.estimated_records)} estimated</button>}{hours.pending_records > 0 && <button type="button" onClick={e => show(e, 'released', { state: 'pending' })}>{amount(hours.pending_records)} to approve</button>}<button type="button" onClick={onRecordHours}>Record time saved</button></>}>
        {hours.state === 'no_records' && <><Facts items={[['Current', 'Not recorded'], ['Target', `${hours.target}%`], ['FTE target', `${hours.fte_target} FTE`]]} /><div className="kt-empty"><strong>No time-saving evidence has been approved</strong><p>Record a task with its time before and after AI. Another administrator approves it, and only then does it count here.</p></div></>}
        {hours.state !== 'no_records' && <><Headline value={hours.value == null ? `${amount(hours.numerator)} h` : `${hours.value}%`}>{hours.value == null ? `confirmed in ${monthLabel(hours.month)}` : `${amount(hours.numerator)} of ${amount(hours.denominator)} hours, ${monthLabel(hours.month, 'short')}`}</Headline>
          {hours.value == null ? <div className="kt-empty"><strong>The percentage needs the hours worked</strong><p>Upload the ValueFrame report for {monthLabel(hours.month)} in HR Attendance.</p></div> : <><Progress value={hours.value} target={hours.target} name="Delivery hours released" /><Facts items={[['Target', `${amount(hours.target_hours)} h`], ['Gap', `${amount(hours.gap_hours)} h`], ['Hours worked', `${amount(hours.denominator)} h`]]} /></>}
          <Facts items={[['Confirmed capacity', `${hours.fte} FTE`], ['FTE target', `${hours.fte_target} FTE`], ['Estimated, not counted', `${amount(hours.estimated_hours)} h`]]} /></>}
      </Card>
      <Card name="Staff trained" status={kpiStatus.trained(trained)[0]} tone={kpiStatus.trained(trained)[1]}
        chart={trained.state !== 'no_records' && <Trend rows={trained.trend} target={trained.target} name="Staff trained" />}
        notes={<>{trained.needed_per_month > 0 && trained.state !== 'no_records' && <p>Needs about {amount(trained.needed_per_month)} more people a month to finish on time.</p>}<p>Staff with a recorded completion of the RADAI training, divided by all staff with an active account. People who leave drop out of both numbers.</p></>}
        actions={<>{trained.numerator > 0 && <button type="button" onClick={e => show(e, 'trained', { state: 'yes' })}>View {amount(trained.numerator)} trained</button>}{trained.gap_count > 0 && <button type="button" onClick={e => show(e, 'trained', { state: 'no' })}>{trained.numerator ? `${amount(trained.gap_count)} still to train` : 'Record training'}</button>}</>}>
        {trained.state === 'no_records' ? <><Facts items={[['Current', 'Not recorded'], ['Target', `${trained.target}%`], ['Deadline', day(trained.deadline)]]} /><div className="kt-empty"><strong>No training completions recorded</strong><p>Record who has finished the RADAI training. This card then shows who is left and the pace needed.</p></div></> : <>
          <Headline value={`${trained.value}%`}>{amount(trained.numerator)} of {people(trained.denominator)}</Headline><Progress value={trained.value} target={trained.target} name="Staff trained" />
          <Facts items={[['Target', people(trained.denominator)], ['Gap', people(trained.gap_count)], ['Deadline', day(trained.deadline)]]} /></>}
      </Card>
    </div>
    <AIKpiForecast data={data} />
    <AIKpiAssistant department={department} available={data.ai_available} />
    <section className="kt-panel" aria-labelledby="kt-engineering"><header><h3 id="kt-engineering">What released hours mean for Engineering</h3><p className="kt-note">A result appears only when RADAI holds the records behind it.</p></header>
      <div className="kt-chain">
        <div><h4>Capacity released</h4><strong>{hours.fte == null ? 'Not recorded' : `${hours.fte} FTE`}</strong><p className="kt-note">{hours.fte == null ? 'Needs approved time-saving evidence.' : `${amount(hours.numerator)} confirmed hours in ${monthLabel(hours.month)}, at ${hours.fte_hours} hours per person a month.`}</p></div>
        <div><h4>Engineering efficiency</h4><strong>{efficiency.value != null ? `${efficiency.value}%` : efficiency.state === 'restricted' ? 'Restricted' : 'Not recorded'}</strong><p className="kt-note">{efficiency.value != null ? `Invoiced hours divided by hours Delivery staff worked, ${monthLabel(efficiency.month)} (latest report). Shown for context, not as proof that AI caused it.` : efficiency.state === 'restricted' ? 'HR or payroll manager access is required.' : 'Needs a full-month ValueFrame report.'}</p>{efficiency.value != null && <button type="button" onClick={e => show(e, 'worked', { month: efficiency.month })}>View hours</button>}</div>
        <div><h4>Cost per hour</h4><strong>{cost.value?.length ? cost.value.map(v => `${v.currency} ${amount(v.per_hour)}`).join(', ') : cost.state === 'restricted' ? 'Restricted' : 'Not available'}</strong><p className="kt-note">{cost.value?.length ? `Approved project hours in ${monthLabel(cost.month)}, weighted by hours.` : cost.state === 'restricted' ? 'Super Administrator access is required.' : 'Needs approved project hours with cost rates. None are recorded, so nothing is estimated.'}</p>{cost.value?.length > 0 && <button type="button" onClick={e => show(e, 'cost', { month: cost.month })}>View {amount(cost.records)} entries</button>}</div>
        <div><h4>Hiring avoided</h4><strong>{hours.fte == null ? 'Not recorded' : `Up to ${Math.max(hours.fte, 0)} FTE`}</strong><p className="kt-note">{hours.fte == null ? 'Follows from confirmed released hours.' : 'Capacity equal to this many people. It is not proof that a hire was cancelled.'}</p></div>
      </div></section></>}
    {open && <AIKpiRecords view={open} department={department} activeDays={data?.active_days || 30} onClose={close} onChanged={refresh} />}
  </section>;
}
AIKpiTargets.propTypes = { onRecordHours: PropTypes.func.isRequired };
