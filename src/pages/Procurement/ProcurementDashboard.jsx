/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownTrayIcon, ArrowPathIcon, ArrowRightIcon, BanknotesIcon, CheckCircleIcon, ChevronDownIcon, CircleStackIcon, ClockIcon, CubeIcon, CurrencyDollarIcon, DocumentTextIcon, EllipsisVerticalIcon, ExclamationTriangleIcon, InformationCircleIcon, LockClosedIcon, PlusIcon, ShoppingCartIcon, TruckIcon, UserGroupIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import apiClient from '../../services/api.service';
import DashboardActions from './DashboardActions';
import DashboardQuickLook from './DashboardQuickLook';
import { RECORD_KINDS, clearFocus, defaultView, hasFocus, monthLabel, readView, registerLink, toggleFocus, viewParams, writeView } from './procurementDashboardModel';
import './ProcurementDashboard.css';

const EMPTY = { generated_at: null, scope: {}, terminology: {}, metrics: { counts: {}, cycle_time: {} }, actions: [], supplier_spend: [], purchasing_flow: {}, recent_decisions: [], supplier_watch: [], data_quality: { limitations: [] } };
const STATUS_COLORS = { draft: '#2494ff', sent: '#97d0ff', acknowledged: '#ffca5f', in_progress: '#74b4c3', partially_received: '#ccd9e9', completed: '#526d91', cancelled: '#c19cb5' };
const number = (value) => new Intl.NumberFormat('en-GB').format(Number(value || 0));
const money = (value, compact = false) => value == null ? 'Unavailable' : `AED ${new Intl.NumberFormat('en-GB', { notation: compact ? 'compact' : 'standard', maximumFractionDigits: compact ? 1 : 0 }).format(Number(value))}`;
const percent = (value) => value == null ? '—' : `${number(value)}%`;
const formatDate = (value, includeTime = false) => value && !Number.isNaN(new Date(value).getTime()) ? new Intl.DateTimeFormat('en-GB', includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(value)) : '—';
const requestProblem = (error) => {
  const status = error.response?.status;
  if (!error.response) return 'Cannot load procurement data. Check your connection and try again.';
  if (status === 401) return 'Your session has expired. Sign in again to view procurement data.';
  if (status === 403) return 'Your account does not have access to this procurement report.';
  return typeof error.response?.data?.detail === 'string' ? error.response.data.detail : 'Procurement data is temporarily unavailable. Please try again.';
};

function Panel({ title, subtitle, action, children, className = '', summary }) {
  return <section className={`proc-overview-panel ${className}`} aria-label={title}><div className="proc-overview-panel-header"><div><div className="proc-overview-panel-title"><h2>{title}</h2>{summary}</div>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}
function TextLink({ to, children }) { return <Link className="proc-overview-text-link" to={to}>{children}<ArrowRightIcon aria-hidden="true" /></Link>; }
function TableButton({ to, children, label }) { return <Link className="proc-overview-table-button" to={to} aria-label={label}>{children}</Link>; }
function Signal({ label, value, context, icon: Icon, tone = 'blue', detail, children, info, onOpen }) {
  return <article className="proc-overview-signal"><span className={`proc-overview-signal-icon proc-overview-tone-${tone}`}><Icon aria-hidden="true" /></span><div className="proc-overview-signal-copy"><div className="proc-overview-signal-label">{label}<span role="img" title={info} tabIndex={0} aria-label={info}><InformationCircleIcon aria-hidden="true" /></span></div>{onOpen ? <button type="button" className="proc-overview-signal-value" onClick={onOpen} aria-label={`${label}: ${value}. Show records`}>{value}</button> : <strong>{value}</strong>}<p>{context}</p>{detail && <small>{detail}</small>}</div>{children}</article>;
}
function EmptyState({ children }) { return <p className="proc-overview-empty">{children}</p>; }
function SpendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return <div className="proc-overview-chart-tooltip"><strong>{row.fullLabel}</strong><span>{money(row.displayAmount)}</span><small>{number(row.order_count)} purchase orders in month</small><small>Click to filter by this month</small></div>;
}

function SpendChart({ trend, mode, month, onMonth }) {
  const rows = useMemo(() => (trend?.months || []).map((row) => {
    const date = new Date(`${row.month}-01T12:00:00`);
    const amount = mode === 'cumulative' ? row.cumulative_amount : row.amount;
    return { ...row, label: date.toLocaleDateString('en-GB', { month: 'short' }), fullLabel: date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), displayAmount: amount, value: amount == null ? null : Number(amount) / 1000 };
  }), [trend, mode]);
  if (!trend) return <EmptyState>Monthly spend data is not available yet.</EmptyState>;
  if (!trend.conversion_complete) return <EmptyState>Spend chart unavailable: an approved FX rate is missing for {trend.missing_currencies?.join(', ')}.</EmptyState>;
  if (!rows.some((row) => Number(row.amount))) return <EmptyState>No committed spend in this reporting period.</EmptyState>;
  return <div className="proc-overview-chart" role="img" aria-label={`${mode === 'cumulative' ? 'Cumulative' : 'Monthly'} committed spend in AED. ${rows.map((row) => `${row.fullLabel}: ${money(row.displayAmount)}`).join('; ')}`}>
    <ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 22, right: 12, bottom: 0, left: -14 }} barCategoryGap="22%" accessibilityLayer className="proc-overview-clickable-chart" onClick={(state) => { const row = state?.activeTooltipIndex == null ? null : rows[Number(state.activeTooltipIndex)]; if (row) onMonth(row.month); }}>
      <defs><linearGradient id="proc-overview-spend-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#409fff" /><stop offset="100%" stopColor="#0784f5" /></linearGradient></defs>
      <CartesianGrid stroke="#e7eef7" vertical={false} />
      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#32517c' }} axisLine={{ stroke: '#c7d7e9' }} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
      <YAxis tick={{ fontSize: 10, fill: '#32517c' }} tickLine={false} axisLine={{ stroke: '#c7d7e9' }} tickFormatter={(value) => number(value)} />
      <Tooltip content={<SpendTooltip />} cursor={{ fill: '#eef6ff' }} />
      <Bar dataKey="value" fill="url(#proc-overview-spend-gradient)" maxBarSize={46} radius={[1, 1, 0, 0]} isAnimationActive={false}>
        {rows.map((row, index) => <Cell key={row.month} fillOpacity={month ? row.month === month ? 1 : 0.28 : index === rows.length - 1 ? 0.62 : 1} />)}
        {rows.length <= 12 && <LabelList dataKey="value" position="top" fill="#10254e" fontSize={10} fontWeight={600} formatter={(value) => value ? new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(value) : ''} />}
      </Bar>
    </BarChart></ResponsiveContainer>
  </div>;
}

function FlowStage({ label, value, onOpen, children }) {
  return onOpen ? <button type="button" className="proc-overview-flow-chevron" onClick={onOpen} aria-label={`${label}: ${value ?? 'not available'}. Show records`}>{children}</button> : <div className="proc-overview-flow-chevron">{children}</div>;
}

function PurchasingFlow({ flow, onOpen }) {
  const stages = [
    { label: 'Requisitions', value: flow.requisitions, icon: DocumentTextIcon, detail: 'in reporting period', set: 'requisitions' },
    { label: 'Approved', value: flow.approved_requisitions, icon: CheckCircleIcon, tone: 'green', percent: flow.approval_percent, detail: 'of requisitions', set: 'approved_requisitions' },
    { label: 'Purchase orders', value: flow.purchase_orders, icon: ShoppingCartIcon, detail: 'in reporting period', set: 'purchase_orders' },
    { label: 'Supplier acknowledged', value: flow.supplier_acknowledged_orders, icon: UserGroupIcon, tone: 'amber', percent: flow.acknowledgement_percent, detail: 'of POs issued', set: 'acknowledged_orders' },
    { label: 'Orders received', value: flow.orders_with_accepted_receipts, icon: CubeIcon, tone: 'amber', percent: flow.receipt_coverage_percent, detail: 'of POs issued', set: 'received_orders' },
  ];
  return <div className="proc-overview-flow">{stages.map(({ label, value, icon: Icon, tone = 'blue', percent: stagePercent, detail, set }) => <div className={`proc-overview-flow-step proc-overview-flow-${tone}`} key={label}><FlowStage label={label} value={value} onOpen={onOpen(set)}><span className="proc-overview-flow-label"><span className={`proc-overview-flow-icon proc-overview-tone-${tone}`}><Icon aria-hidden="true" /></span><span>{label}</span></span><strong>{value == null ? '—' : number(value)}</strong></FlowStage><div className="proc-overview-flow-caption">{stagePercent != null && <strong>{percent(stagePercent)}</strong>}<span>{detail}</span></div></div>)}</div>;
}

function OrderStatus({ status, selected, onSelect }) {
  if (!status) return <EmptyState>Purchase order status data is not available yet.</EmptyState>;
  let offset = 0;
  return <div className="proc-overview-order-breakdown"><div className="proc-overview-donut" role="img" aria-label={`${number(status.total)} purchase orders. ${status.statuses.map((row) => `${row.label}: ${row.count}`).join('; ')}`}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="46" fill="none" stroke="#eef3f9" strokeWidth="20" />{status.statuses.map((row) => {
    const length = status.total ? row.count / status.total * 100 : 0;
    const segment = <circle key={row.status} cx="60" cy="60" r="46" fill="none" stroke={STATUS_COLORS[row.status] || '#94a3b8'} strokeWidth="20" pathLength="100" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" opacity={selected && selected !== row.status ? 0.25 : 1} style={{ cursor: 'pointer' }} onClick={() => row.count && onSelect(row.status)} />;
    offset += length;
    return segment;
  })}</svg><div><strong>{number(status.total)}</strong><span>POs</span></div></div><ul className="proc-overview-status-legend">{status.statuses.filter((row) => row.count || row.status === selected || !['in_progress', 'cancelled'].includes(row.status)).map((row) => <li key={row.status}><button type="button" aria-pressed={selected === row.status} disabled={!row.count && selected !== row.status} onClick={() => onSelect(row.status)}><span className="proc-overview-dot" style={{ background: STATUS_COLORS[row.status] || '#94a3b8' }} /><span>{row.label}</span><strong>{number(row.count)}</strong><span>{percent(row.percent)}</span></button></li>)}</ul></div>;
}

export default function ProcurementDashboard() {
  const [report, setReport] = useState(EMPTY), [projects, setProjects] = useState([]);
  const location = useLocation(), navigate = useNavigate();
  const applied = useMemo(() => readView(location.search), [location.search]);
  const setView = (next) => { if (JSON.stringify(next) !== JSON.stringify(applied)) navigate({ search: writeView(next).toString() }); };
  const [filters, setFilters] = useState(() => defaultView()), [quick, setQuick] = useState(null);
  const actionsDialog = useRef(null);
  const shownScope = useRef('');
  const [scopeOpen, setScopeOpen] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [mode, setMode] = useState('monthly'), [snapshotStatus, setSnapshotStatus] = useState(''), [snapshotBusy, setSnapshotBusy] = useState(false), [refreshKey, setRefreshKey] = useState(0);
  const scopeRef = useRef(null), scopeButtonRef = useRef(null), controlsRef = useRef(null), menusRef = useRef(null);
  useEffect(() => { const controller = new AbortController(); apiClient.get('/projects/', { params: { page_size: 250, ordering: 'code' }, signal: controller.signal }).then(({ data }) => setProjects(Array.isArray(data) ? data : data.results || [])).catch(() => {}); return () => controller.abort(); }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    // Choosing a month, supplier or status keeps the page in place; a new scope starts clean.
    const scopeKey = JSON.stringify([viewParams(clearFocus(applied)), refreshKey]);
    if (shownScope.current !== scopeKey) { shownScope.current = scopeKey; setReport(EMPTY); }
    apiClient.get('/procurement/governance/dashboard/', { params: viewParams(applied), signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setReport(data); })
      .catch((requestError) => { if (!controller.signal.aborted) { setError(requestProblem(requestError)); setReport(EMPTY); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, refreshKey]);
  useEffect(() => {
    const closeOnOutside = (event) => { if (!scopeRef.current?.contains(event.target)) setScopeOpen(false); menusRef.current?.querySelectorAll('details[open]').forEach((menu) => { if (!menu.contains(event.target)) menu.open = false; }); };
    const closeOnEscape = (event) => { if (event.key === 'Escape') { if (scopeOpen) { setScopeOpen(false); scopeButtonRef.current?.focus(); } menusRef.current?.querySelectorAll('details[open]').forEach((menu) => { menu.open = false; menu.querySelector('summary')?.focus(); }); } };
    document.addEventListener('pointerdown', closeOnOutside); document.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('pointerdown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape); };
  }, [scopeOpen]);
  const counts = report.metrics?.counts || {}, cycle = report.metrics?.cycle_time || {}, flow = report.purchasing_flow || {};
  const commitment = report.metrics?.po_commitment_aed, readiness = report.supplier_readiness;
  const supplierGroup = report.supplier_spend_aed || report.supplier_spend?.find((group) => group.currency === 'AED');
  const suppliers = supplierGroup?.conversion_complete === false || supplierGroup?.missing_currencies?.length ? [] : supplierGroup?.suppliers || [];
  const maxSpend = Math.max(...suppliers.map((row) => Number(row.amount)), 0);
  const ready = Boolean(report.generated_at) && !error, display = (value) => ready ? value : '—';
  const scopeText = applied.scope === 'project' ? projects.find((item) => String(item.id) === String(applied.project))?.code || 'Selected project' : applied.scope === 'department' ? applied.department || 'My department' : applied.scope === 'my_projects' ? 'My projects' : 'Current portfolio';
  const selectedYear = applied.period_start?.endsWith('-01-01') && applied.period_end === `${applied.period_start.slice(0, 4)}-12-31` ? applied.period_start.slice(0, 4) : !applied.period_start && !applied.period_end ? 'all' : 'custom';
  const years = [...new Set([new Date().getFullYear(), Number(report.as_of_date?.slice(0, 4)) || new Date().getFullYear(), ...(selectedYear !== 'all' && selectedYear !== 'custom' ? [Number(selectedYear)] : [])])].flatMap((year) => [year, year - 1, year - 2]);
  const changeYear = (year) => { if (year === 'custom') { setFilters(applied); setScopeOpen(true); return; } setView({ ...applied, month: '', period_start: year === 'all' ? '' : `${year}-01-01`, period_end: year === 'all' ? '' : `${year}-12-31` }); };
  const access = report.access || {};
  const focus = (key) => (value) => setView(toggleFocus(applied, key, value));
  // A number opens its records only for people who may open that register.
  const opener = (set, title) => ready && access[RECORD_KINDS[set]] ? () => setQuick({ set, title }) : undefined;
  const flowOpener = (set) => opener(set, { requisitions: 'Requisitions', approved_requisitions: 'Approved requisitions', purchase_orders: 'Purchase orders', acknowledged_orders: 'Orders acknowledged by the supplier', received_orders: 'Orders with an accepted receipt' }[set]);
  const supplierName = report.focus?.supplier === applied.supplier ? report.focus?.supplier_name : suppliers.find((row) => row.supplier_id === applied.supplier)?.supplier;
  const statusName = report.purchase_order_status?.statuses.find((row) => row.status === applied.po_status)?.label;
  const chips = [['month', 'Month', monthLabel(applied.month)], ['supplier', 'Supplier', supplierName || 'Selected supplier'], ['po_status', 'PO status', statusName || applied.po_status]].filter(([key]) => applied[key]);
  const monthOptions = [...new Set([...(report.spend_trend?.months || []).map((row) => row.month), ...(applied.month ? [applied.month] : [])])];
  const showControls = () => { if (controlsRef.current) { controlsRef.current.open = true; controlsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); controlsRef.current.querySelector('summary')?.focus({ preventScroll: true }); } };
  const closeMenus = () => menusRef.current?.querySelectorAll('details[open]').forEach((menu) => { menu.open = false; });
  const exportReport = (format) => {
    const rows = [['Month', 'Currency', 'Committed spend', 'Cumulative spend', 'Purchase orders'], ...(report.spend_trend?.months || []).map((row) => [row.month, 'AED', row.amount ?? '', row.cumulative_amount ?? '', row.order_count])];
    const content = format === 'csv' ? rows.map((row) => row.join(',')).join('\r\n') : JSON.stringify(report, null, 2);
    const url = URL.createObjectURL(new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `procurement-${report.as_of_date || 'report'}.${format}`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); closeMenus();
  };
  const createSnapshot = async () => { setSnapshotBusy(true); setSnapshotStatus('Creating reporting snapshot…'); try { const { data } = await apiClient.post('/procurement/governance/snapshots/', viewParams(applied)); setSnapshotStatus(`Snapshot ${data.id.slice(0, 8)} locked · checksum ${data.checksum.slice(0, 10)}`); } catch (requestError) { setSnapshotStatus(`Snapshot could not be created. ${requestProblem(requestError)}`); } finally { setSnapshotBusy(false); } };

  return <div className="procurement-overview proc-overview-workspace">
    <header className="proc-overview-heading"><div><h1>Procurement</h1><p>Monitor spend, purchasing activity and supplier readiness</p></div><div className="proc-overview-toolbar" ref={menusRef}>
      <span className="proc-overview-updated" role="status"><ClockIcon aria-hidden="true" />{loading ? 'Updating report…' : report.generated_at ? `Updated ${formatDate(report.generated_at, true)}` : 'Awaiting report'}</span>
      <button type="button" className="proc-overview-button" aria-haspopup="dialog" aria-controls="proc-action-dialog" disabled={!ready} onClick={() => actionsDialog.current.showModal()}>
        <ExclamationTriangleIcon aria-hidden="true" />Needs action
        {ready && <b className="proc-action-count">{number(report.action_counts?.all ?? report.actions?.length)}</b>}
      </button>
      <div className="proc-overview-scope" ref={scopeRef}><button type="button" ref={scopeButtonRef} className="proc-overview-button" onClick={() => { setFilters(applied); setScopeOpen(!scopeOpen); }} aria-expanded={scopeOpen} aria-controls="procurement-reporting-scope">{scopeText}<ChevronDownIcon aria-hidden="true" /></button>
        {scopeOpen && <form id="procurement-reporting-scope" className="proc-overview-scope-form" aria-label="Dashboard reporting scope" onSubmit={(event) => { event.preventDefault(); setView({ ...filters, month: '' }); setScopeOpen(false); scopeButtonRef.current?.focus(); }}><div className="proc-overview-scope-title"><h2>Reporting scope</h2><button type="button" className="proc-overview-icon-button" aria-label="Close reporting scope" onClick={() => { setScopeOpen(false); scopeButtonRef.current?.focus(); }}><XMarkIcon /></button></div><p>Choose the portfolio and period for this report.</p><div className="proc-overview-scope-fields"><label>Scope<select value={filters.scope} onChange={(event) => setFilters({ ...filters, scope: event.target.value, project: '', department: '' })}><option value="portfolio">Authorised portfolio</option><option value="my_projects">My projects</option><option value="project">One project</option><option value="department">Department</option></select></label>
          {filters.scope === 'project' && <label>Enterprise project<select required value={filters.project} onChange={(event) => setFilters({ ...filters, project: event.target.value })}><option value="">Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.code} — {project.name}</option>)}</select></label>}
          {filters.scope === 'department' && <label>Department<input value={filters.department} placeholder="My department" onChange={(event) => setFilters({ ...filters, department: event.target.value })} /></label>}
          <label>From<input type="date" value={filters.period_start} max={filters.period_end || undefined} onChange={(event) => setFilters({ ...filters, period_start: event.target.value })} /></label><label>To<input type="date" value={filters.period_end} min={filters.period_start || undefined} onChange={(event) => setFilters({ ...filters, period_end: event.target.value })} /></label></div><div className="proc-overview-form-actions"><button type="button" className="proc-overview-button" onClick={() => { setScopeOpen(false); scopeButtonRef.current?.focus(); }}>Cancel</button><button type="submit" className="proc-overview-button proc-overview-primary">Apply scope</button></div></form>}
      </div>
      <details className="proc-overview-menu proc-overview-currency"><summary className="proc-overview-button" aria-label="Reporting currency: AED">AED<ChevronDownIcon aria-hidden="true" /></summary><div className="proc-overview-menu-content"><strong>Reporting currency: AED</strong><p>Amounts use the controlled Finance FX rates. Original currencies remain available in the exported report.</p></div></details>
      <label className="proc-overview-year"><span className="proc-overview-sr-only">Reporting period</span><select aria-label="Reporting period" value={selectedYear} onChange={(event) => changeYear(event.target.value)}>{[...new Set(years)].sort((a, b) => b - a).map((year) => <option key={year} value={year}>FY {year}</option>)}<option value="all">All time</option><option value="custom">Custom period</option></select><ChevronDownIcon aria-hidden="true" /></label>
      <details className="proc-overview-menu"><summary className="proc-overview-button"><ArrowDownTrayIcon aria-hidden="true" />Export<ChevronDownIcon aria-hidden="true" /></summary><div className="proc-overview-menu-content"><button type="button" disabled={!ready || loading} onClick={() => exportReport('json')}>Full report (JSON)</button><button type="button" disabled={!ready || loading || !report.spend_trend} onClick={() => exportReport('csv')}>Monthly spend (CSV)</button></div></details>
      <details className="proc-overview-menu"><summary className="proc-overview-button proc-overview-more" aria-label="More procurement actions"><EllipsisVerticalIcon /></summary><div className="proc-overview-menu-content"><button type="button" disabled={loading} onClick={() => { setRefreshKey((key) => key + 1); closeMenus(); }}><ArrowPathIcon />Refresh report</button><button type="button" onClick={() => { showControls(); closeMenus(); }}><InformationCircleIcon />Reporting controls</button><Link to="/procurement/projects/reconciliation">Resolve project links</Link></div></details>
      <Link to="/procurement/requisitions/new" className="proc-overview-button proc-overview-primary proc-overview-new"><PlusIcon aria-hidden="true" />New requisition</Link>
    </div></header>

    {error && <div className="proc-overview-error" role="alert"><ExclamationTriangleIcon aria-hidden="true" /><span>{error}</span><button type="button" className="proc-overview-button" onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div>}
    {hasFocus(applied) && <div className="proc-overview-focus" role="group" aria-label="Dashboard filters"><span>Filtered by</span>{chips.map(([key, label, value]) => <button key={key} type="button" aria-label={`Remove ${label} filter: ${value}`} onClick={() => setView({ ...applied, [key]: '' })}>{label}: <strong>{value}</strong><XMarkIcon aria-hidden="true" /></button>)}<button type="button" className="proc-overview-text-link" onClick={() => setView(clearFocus(applied))}>Clear filters</button>{applied.po_status && <small>Requisition figures are not affected by PO status.</small>}</div>}
    <div className="proc-overview-content" aria-busy={loading}>
      <section className="proc-overview-signals" aria-label="Key procurement signals">
        <Signal label="Committed spend" value={display(money(commitment?.amount))} context={ready ? `${number(flow.issued_purchase_orders ?? counts.purchase_orders)} purchase orders` : 'Awaiting procurement data'} detail={ready ? commitment?.conversion_complete ? 'Approved FX conversion applied' : 'FX conversion incomplete' : null} icon={CircleStackIcon} onOpen={opener('issued_orders', 'Purchase orders in committed spend')} info="Issued purchase order commitments, converted to AED. Draft and cancelled orders are excluded."><div className="proc-overview-sparkline" aria-hidden="true">{(report.spend_trend?.months || []).slice(-7).map((row) => <span key={row.month} style={{ height: `${Math.max(5, Number(row.amount || 0) / Math.max(1, ...(report.spend_trend?.months || []).map((month) => Number(month.amount || 0))) * 36)}px` }} />)}</div></Signal>
        <Signal label="Pending decisions" value={display(number(counts.pending_approvals))} context={ready ? counts.pending_approvals ? 'Approvals awaiting a decision' : 'No approvals waiting' : 'Awaiting procurement data'} icon={CheckCircleIcon} tone={counts.pending_approvals ? 'amber' : 'green'} onOpen={opener('pending_approvals', 'Requisitions awaiting a decision')} info="Submitted and in-review requisitions in the selected scope." />
        <Signal label="Draft purchase orders" value={display(number(counts.draft_purchase_orders))} context={ready ? counts.draft_purchase_orders ? 'Ready for review' : 'No drafts awaiting completion' : 'Awaiting procurement data'} icon={DocumentTextIcon} tone="amber" onOpen={opener('draft_orders', 'Draft purchase orders')} info="Purchase orders in draft status, excluded from committed spend." />
        <Signal label="Delivery visibility" value={display(`${number(cycle.on_time_delivery_population)} of ${number(cycle.completed_order_population)} measurable`)} context={ready ? cycle.on_time_delivery_population ? `${percent(cycle.on_time_delivery_percent)} delivered on time` : cycle.completed_order_population ? 'Receipt dates incomplete' : 'No completed orders yet' : 'Awaiting procurement data'} icon={TruckIcon} tone="slate" onOpen={opener('completed_orders', 'Completed purchase orders')} info="Completed purchase orders with both expected and actual delivery dates recorded." />
      </section>


      <div className="proc-overview-grid proc-overview-chart-grid"><Panel title="Spend overview" subtitle={`${mode === 'cumulative' ? 'Cumulative' : 'Committed'} spend by month (AED thousands)`} className="proc-overview-spend-panel" action={<div className="proc-overview-spend-actions"><strong>{display(money(commitment?.amount, true))}</strong><div className="proc-overview-segmented" aria-label="Spend chart view">{['monthly', 'cumulative'].map((view) => <button key={view} type="button" aria-pressed={mode === view} onClick={() => setMode(view)}>{view === 'monthly' ? 'Monthly' : 'Cumulative'}</button>)}</div></div>}>
        {loading && !ready ? <EmptyState>Loading committed spend…</EmptyState> : <SpendChart trend={report.spend_trend} mode={mode} month={applied.month} onMonth={focus('month')} />}<div className="proc-overview-chart-footer"><label className="proc-overview-month">Month<select aria-label="Filter by month" value={applied.month} disabled={!ready} onChange={(event) => setView({ ...applied, month: event.target.value })}><option value="">All months</option>{monthOptions.map((month) => <option key={month} value={month}>{monthLabel(month, 'short')}</option>)}</select></label>{access.orders && <TextLink to={registerLink('issued_orders', applied)}>Open in register</TextLink>}</div></Panel>
        <Panel title="Purchasing flow" subtitle="Documents in the selected reporting period." action={access.requisitions && <TextLink to={registerLink('requisitions', applied)}>Open in register</TextLink>} className="proc-overview-flow-panel"><PurchasingFlow flow={ready ? flow : {}} onOpen={flowOpener} /><p className="proc-overview-flow-note"><InformationCircleIcon aria-hidden="true" />Receipt coverage counts issued POs with an accepted receipt.</p></Panel></div>

      <div className="proc-overview-grid proc-overview-middle-grid"><Panel title="Spend by supplier" subtitle="Top suppliers by committed spend (AED)" action={access.suppliers && <TextLink to="/procurement/vendors">View suppliers</TextLink>} className="proc-overview-suppliers-panel"><ol className="proc-overview-supplier-bars">{suppliers.map((supplier, index) => <li key={supplier.supplier_id || supplier.supplier}><button type="button" disabled={!supplier.supplier_id} aria-pressed={applied.supplier === supplier.supplier_id} className={applied.supplier && applied.supplier !== supplier.supplier_id ? 'is-dimmed' : ''} onClick={() => focus('supplier')(supplier.supplier_id)}><span>{index + 1}.</span><span className="proc-overview-supplier-name" title={supplier.supplier}>{supplier.supplier}</span><span className="proc-overview-bar-track"><span style={{ width: `${maxSpend ? Math.max(1, Number(supplier.amount) / maxSpend * 100) : 0}%` }} /></span><strong>{money(supplier.amount)}</strong><span>{percent(supplier.percent)}</span></button></li>)}</ol>{!suppliers.length && <EmptyState>{loading ? 'Loading supplier spend…' : supplierGroup?.missing_currencies?.length ? 'Supplier spend unavailable until missing FX rates are configured.' : 'No supplier commitments in this scope.'}</EmptyState>}<div className="proc-overview-info-strip"><InformationCircleIcon aria-hidden="true" />Values are shown in AED. FX conversion uses approved Finance rates.</div></Panel>
        <Panel title="Purchase order status" className="proc-overview-status-panel"><div className="proc-overview-status-content"><OrderStatus status={ready ? report.purchase_order_status : null} selected={applied.po_status} onSelect={focus('po_status')} /><div className="proc-overview-order-actions"><div><span className="proc-overview-action-icon proc-overview-tone-amber"><DocumentTextIcon aria-hidden="true" /></span><p>{display(number(counts.draft_purchase_orders))} drafts awaiting completion</p>{opener('draft_orders') && <button type="button" className="proc-overview-table-button" onClick={opener('draft_orders', 'Draft purchase orders')}>Review drafts</button>}</div><div><span className="proc-overview-action-icon proc-overview-tone-amber"><UserGroupIcon aria-hidden="true" /></span><p>{display(number(flow.issued_purchase_orders))} issued purchase order{flow.issued_purchase_orders === 1 ? '' : 's'}</p>{opener('issued_orders') && <button type="button" className="proc-overview-table-button" onClick={opener('issued_orders', 'Issued purchase orders')}>Review orders</button>}</div></div></div></Panel></div>

      <div className="proc-overview-grid proc-overview-table-grid"><Panel title="Recent purchasing decisions" action={<TextLink to="/approvals">View all</TextLink>} className="proc-overview-decisions-panel"><div className="proc-overview-table-scroll" tabIndex={0} role="region" aria-label="Recent procurement approvals"><table className="proc-overview-table" data-table-typography="preserve"><caption className="proc-overview-sr-only">Recent procurement approvals</caption><thead><tr>{['Reference', 'Type', 'Description', 'Supplier', 'Owner', 'Decision date', 'Status', 'Action'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{report.recent_decisions.slice(0, 4).map((row) => <tr key={`${row.type}-${row.record}`}><th scope="row" title={row.record}>{row.record}</th><td title={row.type === 'PO approved' ? 'Purchase order' : row.type === 'PR approved' ? 'Recommendation' : row.type}>{row.type === 'PO approved' ? 'Purchase order' : row.type === 'PR approved' ? 'Recommendation' : row.type}</td><td title={row.title}>{row.title}</td><td title={row.supplier}>{row.supplier || '—'}</td><td title={row.owner}>{row.owner || '—'}</td><td>{formatDate(row.decided_at)}</td><td><span className="proc-overview-badge proc-overview-badge-green">Approved</span></td><td>{(row.type === 'PO approved' ? access.orders : access.requisitions) && <TableButton to={row.href} label={`Open ${row.record}`}>Open</TableButton>}</td></tr>)}</tbody></table>{!report.recent_decisions.length && <EmptyState>{loading ? 'Loading purchasing decisions…' : 'No recorded approvals in this scope.'}</EmptyState>}</div></Panel>
        <Panel title="Supplier readiness" summary={readiness && <span className="proc-overview-readiness-summary">{readiness.complete} of {readiness.total} suppliers complete · <strong>{percent(readiness.complete_percent)}</strong></span>} action={opener('suppliers') && <button type="button" className="proc-overview-text-link" onClick={opener('suppliers', 'Suppliers in this report')}>View all suppliers<ArrowRightIcon aria-hidden="true" /></button>} className="proc-overview-readiness-panel"><div className="proc-overview-table-scroll" tabIndex={0} role="region" aria-label="Supplier readiness exceptions"><table className="proc-overview-table" data-table-typography="preserve"><caption className="proc-overview-sr-only">Suppliers with compliance or required-data exceptions</caption><thead><tr>{['Supplier', 'Missing requirements', 'Severity', 'Action'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{report.supplier_watch.slice(0, 3).map((row) => <tr key={row.id}><th scope="row" title={row.supplier}>{row.supplier}</th><td title={row.issue}>{row.issue}{row.issue_count > 1 ? ` +${row.issue_count - 1}` : ''}</td><td><span className={`proc-overview-badge proc-overview-badge-${row.severity === 'high' ? 'red' : row.severity === 'low' ? 'green' : 'amber'}`}>{row.severity}</span></td><td>{access.suppliers && <TableButton to={row.href} label={`Review ${row.supplier}`}>Review</TableButton>}</td></tr>)}</tbody></table>{!report.supplier_watch.length && <EmptyState>{loading ? 'Loading supplier readiness…' : 'No supplier master-data exceptions.'}</EmptyState>}</div></Panel></div>

      <section className="proc-overview-controls-strip" aria-label="Procurement controls"><h2>Procurement controls</h2><div><BanknotesIcon aria-hidden="true" /><span>Reporting currency<strong>AED</strong></span></div><div><CurrencyDollarIcon aria-hidden="true" /><span>FX conversion<strong>{display(commitment?.conversion_complete ? 'Applied' : 'Incomplete')}</strong><small>Approved Finance rates</small></span></div><div><DocumentTextIcon aria-hidden="true" /><span>PO acknowledgement<strong>{display(percent(flow.acknowledgement_percent))}</strong></span></div><div><CubeIcon aria-hidden="true" /><span>Receipt coverage<strong>{display(percent(flow.receipt_coverage_percent))}</strong><small>{ready && flow.issued_purchase_orders != null ? `${flow.orders_with_accepted_receipts || 0} of ${flow.issued_purchase_orders} issued POs` : 'Accepted receipts'}</small></span></div><div><UserGroupIcon aria-hidden="true" /><span>Supplier master completeness<strong>{display(percent(readiness?.master_data_complete_percent))}</strong><small>{readiness ? `${readiness.master_data_complete} of ${readiness.total} suppliers complete` : 'Readiness data unavailable'}</small></span></div><button type="button" onClick={showControls} className="proc-overview-text-link">View procurement controls<ArrowRightIcon aria-hidden="true" /></button></section>
      <details ref={controlsRef} className="proc-overview-controls-details"><summary>Metric definitions and reporting controls</summary><div className="proc-overview-controls-body"><section><h2>Reporting controls</h2><p>Enterprise project linking: <strong>{percent(report.data_quality?.canonical_project_link_percent)}</strong> · Definition {report.definition_version || '—'}</p><p>{flow.cohort_description || 'Requisitions and purchase orders are selected by their own document dates; stage counts can represent different cohorts.'}</p><p>{flow.receipt_cohort_description}</p><ul>{report.data_quality?.limitations?.map((item) => <li key={item}>{item}</li>)}</ul><div className="proc-overview-snapshot-actions"><button type="button" onClick={createSnapshot} disabled={!ready || loading || snapshotBusy} className="proc-overview-button"><LockClosedIcon aria-hidden="true" />{snapshotBusy ? 'Locking snapshot…' : 'Lock snapshot'}</button><TextLink to="/procurement/projects/reconciliation">Resolve project links</TextLink></div><p role="status">{snapshotStatus}</p></section><section><h2>Controlled definitions</h2><dl>{Object.entries(report.terminology).map(([term, definition]) => <div key={term}><dt>{term.replaceAll('_', ' ')}</dt><dd>{definition}</dd></div>)}</dl></section></div></details>
    </div>
    <dialog id="proc-action-dialog" ref={actionsDialog} className="proc-action-dialog" aria-labelledby="proc-action-title"
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="proc-action-body">
        <header><h2 id="proc-action-title">Needs action</h2>
          <button type="button" className="proc-overview-icon-button" aria-label="Close needs action" onClick={() => actionsDialog.current.close()}><XMarkIcon aria-hidden="true" /></button>
        </header>
      <section className={`proc-overview-attention ${ready && !counts.supplier_watch ? 'proc-overview-attention-clear' : ''}`} aria-label="Action required"><span className="proc-overview-attention-icon">{ready && !counts.supplier_watch ? <CheckCircleIcon aria-hidden="true" /> : <ExclamationTriangleIcon aria-hidden="true" />}</span><div><h2>{!ready ? 'Checking supplier readiness' : counts.supplier_watch ? `${number(counts.supplier_watch)} supplier record${counts.supplier_watch === 1 ? '' : 's'} need${counts.supplier_watch === 1 ? 's' : ''} attention` : 'Supplier records are up to date'}</h2><p>{ready && !counts.supplier_watch ? 'No required-data or compliance issues in this scope.' : 'Tax information, contact details or compliance records require review.'}</p></div>{ready && counts.supplier_watch > 0 && opener('supplier_watch') && <button type="button" className="proc-overview-button proc-overview-primary" onClick={opener('supplier_watch', 'Supplier records needing attention')}>Review suppliers</button>}</section>
      <DashboardActions actions={ready ? report.actions || [] : []} counts={report.action_counts} loading={loading} />
      </div>
    </dialog>
    {quick && <DashboardQuickLook set={quick.set} title={quick.title} view={applied} onClose={() => setQuick(null)} />}
  </div>;
}
