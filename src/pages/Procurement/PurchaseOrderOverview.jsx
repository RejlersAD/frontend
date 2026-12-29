import { useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { GRAINS, chartMonth, overviewRows } from './purchaseOrderAnalysisModel'
import { dayLabel, monthLabel } from './procurementDashboardModel'

const MEASURES = [['amount', 'PO value'], ['order_count', 'Number of POs'], ['cumulative_amount', 'Running total']]
const number = value => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(Number(value || 0))
const aed = (value, notation) => value == null ? 'Unavailable' : `AED ${new Intl.NumberFormat('en-GB', { notation, maximumFractionDigits: notation ? 1 : 0 }).format(Number(value))}`
const orders = value => `${number(value)} PO${Number(value) === 1 ? '' : 's'}`

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return <div className="proc-overview-chart-tooltip"><strong>{row.fullLabel}</strong><span>{aed(row.amount)}</span><small>{orders(row.order_count)}</small><small>Click to filter by this {row.grain}</small></div>
}
ChartTooltip.propTypes = { active: PropTypes.bool, payload: PropTypes.array }

/** How many issued POs met the PR-to-PO target; the line on the bar marks the target. */
function Compliance({ analysis }) {
  const { percent = null, target_percent: target = 90, target_days: days = 10, within_target: within, measured_orders: measured } = analysis?.compliance || {}
  const state = percent == null ? '' : percent >= target ? 'is-met' : 'is-late'
  return <section className={`proc-compliance ${state}`} aria-label="PR to PO compliance">
    <div><h3>PR <span aria-hidden="true">→</span><span className="proc-overview-sr-only">to</span> PO compliance</h3><p>Target: ≥{target}% issued within {days} working days</p></div>
    <strong>{percent == null ? '—' : `${percent}%`}</strong>
    <div className="proc-compliance-meter">
      <span className="proc-kpi-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, percent || 0))}%` }} /></span>
      <i style={{ left: `${target}%` }} aria-hidden="true" />
      <p>{measured ? <><b>{percent >= target ? 'Target met' : 'Below target'}</b> · {number(within)} of {orders(measured)} within target</> : analysis?.order_count ? 'No PO has both an approval and an issue date yet.' : 'No issued POs to measure in this view.'}</p>
    </div>
  </section>
}
Compliance.propTypes = { analysis: PropTypes.object }

/** Issued purchase orders per day, month or year. Choosing a bar filters the page. */
export default function PurchaseOrderOverview({ report, view, year, ready, loading, grain, onGrain, onDay, onMonth, onYear, footerLink }) {
  const [measure, setMeasure] = useState('amount')
  const isCount = measure === 'order_count', analysis = ready ? report.order_analysis : null
  const rows = useMemo(() => overviewRows(report, grain, view).map(row => ({ ...row, value: row[measure] == null ? null : Number(row[measure]) / (isCount ? 1 : 1000) })), [report, grain, view, measure, isCount])
  const month = chartMonth(report, view)
  const selected = grain === 'day' ? view.day : grain === 'month' ? view.month || view.day.slice(0, 7) : /^\d{4}$/.test(year) ? year : ''
  const choose = grain === 'day' ? onDay : grain === 'month' ? onMonth : onYear
  const measureLabel = MEASURES.find(([key]) => key === measure)[1]
  const subtitle = `${measureLabel} by ${grain === 'day' ? `day, ${monthLabel(month)}` : grain}${isCount ? '' : ' (AED thousands)'}`
  const months = [...new Set([...(report.spend_trend?.months || []).map(row => row.month), ...(view.month ? [view.month] : [])])]
  const years = [...new Set([...(report.issued_periods?.years || []).map(row => row.year), ...(selected && grain === 'year' ? [selected] : [])])].sort()
  const missing = report.spend_trend?.missing_currencies || []
  const empty = !ready ? (loading ? 'Loading purchase orders…' : 'Purchase order figures are not available.')
    : !isCount && rows.some(row => row[measure] == null) ? `PO values unavailable: an approved FX rate is missing${missing.length ? ` for ${missing.join(', ')}` : ''}.`
      : !rows.some(row => row.order_count) ? `No purchase orders have been issued in ${grain === 'day' ? monthLabel(month) : 'this view'}.` : ''
  const icv = analysis?.icv
  // The date is applied only when it is complete, so typing a year does not reload the page at each digit.
  const pickDay = value => { if (!value || (value >= (view.period_start || '2000-01-01') && value <= (view.period_end || '2100-12-31'))) onDay(value, true) }

  return <section className="proc-overview-panel proc-overview-spend-panel" aria-label="PO Overview">
    <div className="proc-overview-panel-header">
      <div><div className="proc-overview-panel-title"><h2>PO Overview</h2></div><p>{subtitle}</p></div>
      <div className="proc-overview-spend-actions">
        <select aria-label="PO Overview figure" value={measure} onChange={event => setMeasure(event.target.value)}>{MEASURES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        <div className="proc-overview-segmented" role="group" aria-label="Show purchase orders by">{GRAINS.map(([key, label]) => <button key={key} type="button" aria-pressed={grain === key} onClick={() => onGrain(key)}>{label}</button>)}</div>
      </div>
    </div>
    <dl className="proc-overview-totals">
      <div><dt>PO value</dt><dd>{analysis ? aed(analysis.amount, 'compact') : '—'}</dd></div>
      <div><dt>POs issued</dt><dd>{analysis ? number(analysis.order_count) : '—'}</dd></div>
      <div><dt>Average ICV score</dt><dd>{icv?.average == null ? '—' : `${icv.average}%`}{icv && analysis.order_count > 0 && <small>{number(icv.scored_orders)} of {orders(analysis.order_count)} with a score</small>}</dd></div>
    </dl>
    {empty ? <p className="proc-overview-empty">{empty}</p> : <div className="proc-overview-chart" role="img" aria-label={`${subtitle}. ${rows.filter(row => row.order_count).map(row => `${row.fullLabel}: ${aed(row.amount)}, ${orders(row.order_count)}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 22, right: 0, bottom: 0, left: -14 }} barCategoryGap="22%" accessibilityLayer className="proc-overview-clickable-chart" onClick={state => { const row = state?.activeTooltipIndex == null ? null : rows[Number(state.activeTooltipIndex)]; if (row) choose(row.key) }}>
        <defs><linearGradient id="proc-overview-spend-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#409fff" /><stop offset="100%" stopColor="#0784f5" /></linearGradient></defs>
        <CartesianGrid stroke="#e7eef7" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#32517c' }} axisLine={{ stroke: '#c7d7e9' }} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
        <YAxis allowDecimals={!isCount} tick={{ fontSize: 10, fill: '#32517c' }} tickLine={false} axisLine={{ stroke: '#c7d7e9' }} tickFormatter={number} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: '#eef6ff' }} />
        <Bar dataKey="value" fill="url(#proc-overview-spend-gradient)" maxBarSize={46} radius={[1, 1, 0, 0]} isAnimationActive={false}>
          {rows.map(row => <Cell key={row.key} fillOpacity={!selected || row.key === selected ? 1 : 0.28} />)}
          {(rows.length <= 12 || isCount) && <LabelList dataKey="value" position="top" fill="#10254e" fontSize={10} fontWeight={600} formatter={value => value ? number(value) : ''} />}
        </Bar>
      </BarChart></ResponsiveContainer>
    </div>}
    <div className="proc-overview-chart-footer">
      <div className="proc-overview-pickers">
        {grain === 'year'
          ? <label className="proc-overview-month">Year<select aria-label="Filter by year" value={selected} disabled={!ready} onChange={event => onYear(event.target.value || 'all')}><option value="">All years</option>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
          : <label className="proc-overview-month">Month<select aria-label="Filter by month" value={view.month} disabled={!ready} onChange={event => onMonth(event.target.value, true)}><option value="">All months</option>{months.map(value => <option key={value} value={value}>{monthLabel(value, 'short')}</option>)}</select></label>}
        {grain === 'day' && <label className="proc-overview-month">Day<input key={view.day} type="date" aria-label="Filter by day" defaultValue={view.day} min={view.period_start || undefined} max={view.period_end || undefined} disabled={!ready} onChange={event => pickDay(event.target.value)} title={dayLabel(view.day) || undefined} /></label>}
      </div>
      {footerLink}
    </div>
    <Compliance analysis={analysis} />
  </section>
}
PurchaseOrderOverview.propTypes = {
  report: PropTypes.object.isRequired, view: PropTypes.object.isRequired, year: PropTypes.string.isRequired, ready: PropTypes.bool.isRequired, loading: PropTypes.bool,
  grain: PropTypes.oneOf(['day', 'month', 'year']).isRequired, onGrain: PropTypes.func.isRequired, onDay: PropTypes.func.isRequired, onMonth: PropTypes.func.isRequired, onYear: PropTypes.func.isRequired, footerLink: PropTypes.node,
}
