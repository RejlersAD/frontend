import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Area, Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { amount, day, monthLabel, shiftMonth } from './aiKpiFormat';

const AHEAD = 6;
const MONTH_MS = 30.4375 * 86400000;
const round = value => Math.round(value * 10) / 10;

// One shape for the three KPIs. `size` is what 100% means in the planner's unit.
function viewOf(data, key) {
  const { active_users: active, released_hours: released, trained, forecast } = data;
  if (key === 'released') return { name: 'Delivery hours released', kpi: released, outlook: forecast.released, size: 100, goal: released.target, now: forecast.released.start, unit: 'percentage points', step: 0.1, max: released.target, start: forecast.released.needed_per_month };
  const kpi = key === 'active' ? active : trained;
  const goal = key === 'active' ? kpi.target_count : kpi.denominator;
  return { name: key === 'active' ? 'Monthly active users' : 'Staff trained', kpi, outlook: forecast[key], size: kpi.denominator, goal, now: kpi.state === 'recorded' ? kpi.numerator : null, unit: 'more staff', step: 1, max: Math.max(goal, 1), start: forecast[key].needed_people };
}

function Tip({ active, payload }) {
  const row = active && payload?.[0]?.payload;
  if (!row) return null;
  return <div className="kt-tip"><strong>{monthLabel(row.month)}</strong>{row.actual != null && <span>Recorded: {row.actual}%</span>}{row.future && row.forecast != null && <span>Forecast: {row.forecast}% (range {row.range[0]}% to {row.range[1]}%)</span>}{row.future && row.plan != null && <span>Your plan: {row.plan}%</span>}</div>;
}
Tip.propTypes = { active: PropTypes.bool, payload: PropTypes.array };

export default function AIKpiForecast({ data }) {
  const [key, setKey] = useState('active');
  const [type, setType] = useState('line');
  const [gains, setGains] = useState({});
  const view = viewOf(data, key);
  const { kpi, outlook, size, goal, unit, step } = view;
  const now = view.now ?? 0;
  const gap = Math.max(goal - now, 0);
  const suggested = Math.min(view.max, Math.max(step, view.start || Math.ceil(gap / AHEAD / step) * step));
  const gain = gains[key] ?? round(Math.ceil(round(suggested) / step) * step);
  const percent = value => size ? round(Math.min(value / size * 100, 100)) : 0;
  // The plan runs from today, so part of the current month still counts.
  const today = new Date(data.generated_at).getTime();
  const reachDay = new Date(today + gap / gain * MONTH_MS).toISOString().slice(0, 10);
  const onTime = reachDay <= data.forecast.target_date;
  const planned = month => percent(now + gain * Math.max(Date.parse(`${shiftMonth(month, 1)}-01T00:00:00Z`) - today, 0) / MONTH_MS);
  const byMonth = Object.fromEntries(outlook.months.map(row => [row.month, row]));
  const past = kpi.trend.filter(row => row.month <= outlook.start_month);
  const rows = [
    ...past.map(row => ({ month: row.month, actual: row.value, ...(row.month === outlook.start_month ? { plan: percent(now), forecast: outlook.months.length ? outlook.start : null, range: outlook.months.length ? [outlook.start, outlook.start] : null } : {}) })),
    ...Array.from({ length: AHEAD }, (_, i) => { const month = shiftMonth(outlook.start_month, i + 1); const next = byMonth[month]; return { month, future: true, actual: null, forecast: next?.value ?? null, range: next ? [next.low, next.high] : null, plan: planned(month) }; }),
  ];
  const top = Math.min(100, Math.ceil(Math.max(kpi.target, ...rows.flatMap(row => [row.actual || 0, row.plan || 0, row.range?.[1] || 0])) * 1.15 / 5) * 5);
  const last = outlook.months.at(-1);
  const change = outlook.monthly_change;
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';

  return <section className="kt-panel" aria-labelledby="kt-forecast"><header className="kt-panel-head"><div><h3 id="kt-forecast">Trend and forecast</h3><p className="kt-note">See where each KPI is heading and test a plan to reach the target.</p></div>
    <select aria-label="Chart type" value={type} onChange={e => setType(e.target.value)}><option value="line">Line chart</option><option value="bar">Bar chart</option></select></header>
    <div className="kt-tabs" role="group" aria-label="KPI to show">{[['active', 'Active users'], ['released', 'Hours released'], ['trained', 'Staff trained']].map(([value, label]) => <button key={value} type="button" aria-pressed={key === value} onClick={() => setKey(value)}>{label}</button>)}</div>
    <div className="kt-forecast"><div className="kt-chart"><div role="img" aria-label={`${view.name}: recorded months, forecast and plan against a ${kpi.target}% target. The values are in the table below.`}>
      <ResponsiveContainer width="100%" height={300}><ComposedChart data={rows} margin={{ top: 20, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--kt-track)" />
        <XAxis dataKey="month" tickFormatter={value => monthLabel(value, 'short').split(' ')[0]} tick={{ fill: 'var(--ad-body)', fontSize: 12 }} axisLine={{ stroke: 'var(--ad-border)' }} tickLine={false} minTickGap={4} />
        <YAxis domain={[0, top]} allowDecimals={top < 10} tickFormatter={value => `${value}%`} tick={{ fill: 'var(--ad-body)', fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip content={<Tip />} cursor={{ stroke: 'var(--ad-border)', fill: 'transparent' }} />
        <Area dataKey="range" stroke="none" fill="var(--kt-bar)" fillOpacity={0.14} isAnimationActive={false} activeDot={false} />
        <ReferenceLine y={kpi.target} stroke="var(--ad-ink)" strokeDasharray="4 4" label={{ value: `Target ${kpi.target}%`, position: 'insideTopLeft', dy: -18, fill: 'var(--ad-body)', fontSize: 12 }} />
        {type === 'bar' ? <Bar dataKey="actual" fill="var(--kt-bar)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} /> : <Line dataKey="actual" stroke="var(--kt-bar)" strokeWidth={2} dot={{ r: 4, fill: 'var(--kt-bar)', strokeWidth: 0 }} isAnimationActive={false} />}
        <Line dataKey="forecast" stroke="var(--kt-bar)" strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
        <Line dataKey="plan" stroke="var(--kt-plan)" strokeWidth={2} dot={{ r: 3, fill: 'var(--kt-plan)', strokeWidth: 0 }} isAnimationActive={false} />
      </ComposedChart></ResponsiveContainer></div>
      <ul className="kt-legend"><li><i data-mark="actual" />Recorded</li>{last && <li><i data-mark="forecast" />Forecast and range</li>}<li><i data-mark="plan" />Your plan</li></ul>
      <details><summary>Chart values</summary><div className="kt-values"><table><thead><tr><th>Month</th><th>Recorded</th><th>Forecast</th><th>Range</th><th>Your plan</th></tr></thead><tbody>{rows.map(row => <tr key={row.month}><td>{monthLabel(row.month, 'short')}</td><td>{row.future ? '' : row.actual == null ? 'Not recorded' : `${row.actual}%`}</td><td>{row.future && row.forecast != null ? `${row.forecast}%` : ''}</td><td>{row.future && row.range ? `${row.range[0]}% to ${row.range[1]}%` : ''}</td><td>{row.future ? `${row.plan}%` : ''}</td></tr>)}</tbody></table></div></details></div>
      <div className="kt-outlook"><div><h4>Forecast</h4>{last ? <><strong>{outlook.reach_month ? outlook.reach_month <= outlook.start_month ? 'Target reached' : `Target in ${monthLabel(outlook.reach_month)}` : 'Target not reached'}</strong><p className="kt-note">If recent months repeat, this will be about {last.value}% in {monthLabel(last.month)}, between {last.low}% and {last.high}%. It has gone {direction}{change ? ` about ${amount(Math.abs(change))} points a month` : ''}.</p><p className="kt-note">Based on the average change over {outlook.months_used} complete months{key === 'released' ? '' : ', using today’s staff number'}. The range repeats the weakest and strongest change.{change < 0 ? ' A fall is continued as a share of the current value.' : ''} It is a guide, not a promise.</p></> : <><strong>Not enough records</strong><p className="kt-note">A forecast needs {outlook.months_needed} complete months in a row. {outlook.months_used} {outlook.months_used === 1 ? 'is' : 'are'} recorded. You can still test a plan.</p></>}</div>
        <div><h4>Your plan</h4><label>{key === 'released' ? `Increase each month: ${amount(gain)} percentage points` : `Each month: ${amount(gain)} more staff`}<input type="range" aria-label={`${view.name}, ${unit} a month`} min={step} max={view.max} step={step} value={gain} disabled={!gap} onChange={e => setGains({ ...gains, [key]: Number(e.target.value) })} /></label>
          <strong>{gap ? `Target in ${monthLabel(reachDay.slice(0, 7))}` : 'Target reached'}</strong>{gap > 0 && <p className="kt-note">{onTime ? `In time for ${day(data.forecast.target_date)}.` : `Later than ${day(data.forecast.target_date)}. Increase the monthly number.`}{view.now == null && ' The plan starts from zero because nothing is recorded yet.'}{key !== 'trained' && ' This date is the training deadline, used here as a common goal.'}</p>}</div></div></div>
  </section>;
}
AIKpiForecast.propTypes = { data: PropTypes.object.isRequired };
