// The Dashboard view lives in the page address, so refresh, Back and shared links
// all reopen the same figures. Only differences from the default view are written.
export const FOCUS_KEYS = ['month', 'day', 'icv', 'supplier', 'po_status']
const VIEW_KEYS = ['scope', 'project', 'department', 'period_start', 'period_end', ...FOCUS_KEYS]

export const defaultView = (year = new Date().getFullYear()) => ({
  scope: 'portfolio', project: '', department: '', period_start: `${year}-01-01`, period_end: `${year}-12-31`, month: '', day: '', icv: '', supplier: '', po_status: '',
})

export function readView(search, year) {
  const params = new URLSearchParams(search), view = defaultView(year)
  if (params.get('period') === 'all') {
    view.period_start = ''
    view.period_end = ''
  } else if (params.has('period_start') || params.has('period_end')) {
    // A custom period may leave one end open, so either date replaces both defaults.
    view.period_start = params.get('period_start') || ''
    view.period_end = params.get('period_end') || ''
  }
  for (const key of VIEW_KEYS) if (!key.startsWith('period_') && params.get(key)) view[key] = params.get(key)
  return view
}

export function writeView(view, year) {
  const base = defaultView(year), params = new URLSearchParams()
  for (const key of ['scope', 'project', 'department', ...FOCUS_KEYS]) if (view[key] && view[key] !== base[key]) params.set(key, view[key])
  if (!view.period_start && !view.period_end) params.set('period', 'all')
  else if (view.period_start !== base.period_start || view.period_end !== base.period_end) {
    if (view.period_start) params.set('period_start', view.period_start)
    if (view.period_end) params.set('period_end', view.period_end)
  }
  return params
}

/** Query sent to the server: every chosen value, nothing empty. */
export const viewParams = view => Object.fromEntries(VIEW_KEYS.filter(key => view[key]).map(key => [key, view[key]]))
export const hasFocus = view => FOCUS_KEYS.some(key => view[key])
export const clearFocus = view => ({ ...view, ...Object.fromEntries(FOCUS_KEYS.map(key => [key, ''])) })
export const toggleFocus = (view, key, value) => ({ ...view, [key]: String(view[key]) === String(value) ? '' : String(value) })

const REGISTERS = { requisitions: '/procurement/requisitions', orders: '/procurement/orders', suppliers: '/procurement/vendors' }
export const RECORD_KINDS = {
  requisitions: 'requisitions', approved_requisitions: 'requisitions', pending_approvals: 'requisitions',
  purchase_orders: 'orders', draft_orders: 'orders', issued_orders: 'orders', acknowledged_orders: 'orders', received_orders: 'orders',
  completed_orders: 'orders', measurable_orders: 'orders', overdue_orders: 'orders', pending_inspections: 'receipts',
  supplier_watch: 'suppliers', suppliers: 'suppliers',
}

/** Register address that opens exactly the documents one dashboard number counted. */
export function registerLink(set, view) {
  const base = REGISTERS[RECORD_KINDS[set]]
  return base ? `${base}?${new URLSearchParams({ dashboard: set, ...viewParams(view) })}` : null
}

/** The dashboard list a register was opened with, or null for a normal visit. */
export function readSelection(search, kind) {
  const params = new URLSearchParams(search), set = params.get('dashboard')
  if (!set || RECORD_KINDS[set] !== kind) return null
  return { set, ...Object.fromEntries(VIEW_KEYS.filter(key => params.get(key)).map(key => [key, params.get(key)])) }
}

export const monthLabel = (month, style = 'long') => /^\d{4}-\d{2}$/.test(month || '')
  ? new Date(`${month}-01T12:00:00`).toLocaleDateString('en-GB', { month: style, year: 'numeric' }) : month || ''
export const dayLabel = day => /^\d{4}-\d{2}-\d{2}$/.test(day || '')
  ? new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : day || ''

// The same ranges as ICV_BANDS on the server.
export const ICV_BANDS = [['75-100', '75% or more'], ['50-75', '50% up to 75%'], ['25-50', '25% up to 50%'], ['0-25', 'Below 25%'], ['none', 'No score']]
export const icvLabel = band => ICV_BANDS.find(([key]) => key === band)?.[1] || band || ''

export const ACTION_TABS = [['all', 'All'], ['mine', 'Mine'], ['overdue', 'Overdue'], ['approvals', 'Approvals'], ['drafts', 'Draft POs'], ['deliveries', 'Deliveries'], ['invoices', 'Invoices']]
const ACTIONS = {
  pr_approval: 'Approve requisition', awaiting_approval: 'Waiting for approval', overdue_requisition: 'Approval overdue', po_approval: 'Approve purchase order',
  overdue_delivery: 'Delivery overdue', supplier_acknowledgement: 'Get supplier acknowledgement', draft_purchase_order: 'Complete draft PO',
  pending_inspection: 'Inspect delivery', invoice_match_exception: 'Fix invoice mismatch',
}
export const actionLabel = type => ACTIONS[type] || String(type || '').replaceAll('_', ' ')
export function actionAge(row) {
  const days = Number(row.age_days || 0), count = `${days} day${days === 1 ? '' : 's'}`
  if (row.overdue) return `${count} overdue`
  if (row.due_date) return `Due ${new Date(`${row.due_date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
  return row.age_days == null ? 'No due date' : `${count} old`
}
