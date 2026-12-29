// Presentation of the server's order analysis. Every figure is calculated by the
// backend; this file only orders and labels what was returned.
export const ORDER_SORTS = [['cycle_days', 'Longest cycle time'], ['value', 'Highest value'], ['saving', 'Highest saving'], ['icv_percent', 'Highest ICV score'], ['po_date', 'Newest first']]

/** Largest first; orders without that figure always go last. */
export function sortOrders(rows, key) {
  const read = row => row[key] == null ? null : key === 'po_date' ? Date.parse(row[key]) : Number(row[key])
  return [...rows].sort((a, b) => {
    const left = read(a), right = read(b)
    if (left == null || right == null) return (left == null) - (right == null) || a.record.localeCompare(b.record)
    return right - left || a.record.localeCompare(b.record)
  })
}

export const GRAINS = [['day', 'Daily'], ['month', 'Monthly'], ['year', 'Yearly']]
const months = report => report.spend_trend?.months || []
const days = report => report.issued_periods?.days || []
const years = report => report.issued_periods?.years || []

/** Month whose days are drawn: the chosen one, else the latest with an order. */
export const chartMonth = (report, view) => (view.day || view.month || days(report).at(-1)?.day || report.issued_periods?.current?.day || new Date().toLocaleDateString('en-CA')).slice(0, 7)

/** Chart rows for one grain. Days without an order are filled in with zero. */
export function overviewRows(report, grain, view) {
  const label = (date, options) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', options)
  if (grain === 'year') return years(report).map(row => ({ ...row, grain, key: row.year, label: row.year, fullLabel: row.year }))
  if (grain === 'month') return months(report).map(row => ({ ...row, grain, key: row.month, label: label(`${row.month}-01`, { month: 'short' }), fullLabel: label(`${row.month}-01`, { month: 'long', year: 'numeric' }) }))
  const month = chartMonth(report, view), [year, index] = month.split('-').map(Number)
  const known = new Map(days(report).map(row => [row.day, row]))
  let total = days(report).filter(row => row.day < `${month}-01`).at(-1)?.cumulative_amount
  if (total === undefined) total = '0'
  return Array.from({ length: new Date(year, index, 0).getDate() }, (_, offset) => {
    const key = `${month}-${String(offset + 1).padStart(2, '0')}`, row = known.get(key) || { amount: '0', order_count: 0, cumulative_amount: total }
    total = row.cumulative_amount
    return { ...row, grain, key, label: String(offset + 1), fullLabel: label(key, { day: 'numeric', month: 'long', year: 'numeric' }) }
  })
}

/** Projects of one grain, narrowed to the chosen ones, and every project that can be chosen. */
export const projectKey = row => row.project_id || 'none'
export function projectRows(report, grain, chosen) {
  const periods = report.issued_periods?.projects || {}, all = report.order_analysis?.projects || []
  const rows = (grain ? periods[grain] : all) || []
  const options = new Map([...all, ...Object.values(periods).flat()].map(row => [projectKey(row), { key: projectKey(row), label: row.project, name: row.name }]))
  // A choice that has left the figures is ignored, so the list can never be stuck on nothing.
  const active = chosen.filter(key => options.has(key))
  return {
    rows: active.length ? rows.filter(row => active.includes(projectKey(row))) : rows, total: rows.length, active,
    options: [...options.values()].sort((a, b) => (a.key === 'none') - (b.key === 'none') || a.label.localeCompare(b.label, 'en', { numeric: true })),
  }
}

/** Issued POs in the server's current day, month or year, with the view that lists exactly them. */
export function issuedIn(report, grain, view) {
  const { day = '', month = '', year = '' } = report.issued_periods?.current || {}
  if (grain === 'day') return { key: day, count: days(report).find(row => row.day === day)?.order_count || 0, view: { ...view, day, month: '' } }
  if (grain === 'month') return { key: month, count: months(report).find(row => row.month === month)?.order_count || 0, view: { ...view, day: '', month } }
  return { key: year, count: years(report).find(row => row.year === year)?.order_count || 0, view: { ...view, day: '', month: '', period_start: `${year}-01-01`, period_end: `${year}-12-31` } }
}
