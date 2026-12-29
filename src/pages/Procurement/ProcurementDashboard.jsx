/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownTrayIcon, ArrowPathIcon, ArrowRightIcon, BanknotesIcon, ChevronDownIcon, ClockIcon, CubeIcon, CurrencyDollarIcon, DocumentTextIcon, EllipsisVerticalIcon, ExclamationTriangleIcon, InformationCircleIcon, LockClosedIcon, PlusIcon, UserGroupIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import apiClient from '../../services/api.service';
import DashboardActions from './DashboardActions';
import DashboardQuickLook from './DashboardQuickLook';
import PurchaseOrderAnalysis from './PurchaseOrderAnalysis';
import { RECORD_KINDS, clearFocus, defaultView, hasFocus, monthLabel, readView, registerLink, toggleFocus, viewParams, writeView } from './procurementDashboardModel';
import './ProcurementDashboard.css';

const EMPTY = { generated_at: null, scope: {}, terminology: {}, metrics: { counts: {}, cycle_time: {} }, actions: [], supplier_spend: [], purchasing_flow: {}, recent_decisions: [], supplier_watch: [], data_quality: { limitations: [] } };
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
  const flow = report.purchasing_flow || {};
  const commitment = report.metrics?.po_commitment_aed, readiness = report.supplier_readiness;
  const supplierGroup = report.supplier_spend_aed || report.supplier_spend?.find((group) => group.currency === 'AED');
  const suppliers = supplierGroup?.conversion_complete === false || supplierGroup?.missing_currencies?.length ? [] : supplierGroup?.suppliers || [];
  const maxSpend = Math.max(...suppliers.map((row) => Number(row.amount)), 0);
  const ready = Boolean(report.generated_at) && !error, display = (value) => ready ? value : '—';
  const selectedYear = applied.period_start?.endsWith('-01-01') && applied.period_end === `${applied.period_start.slice(0, 4)}-12-31` ? applied.period_start.slice(0, 4) : !applied.period_start && !applied.period_end ? 'all' : 'custom';
  const years = [...new Set([new Date().getFullYear(), Number(report.as_of_date?.slice(0, 4)) || new Date().getFullYear(), ...(selectedYear !== 'all' && selectedYear !== 'custom' ? [Number(selectedYear)] : [])])].flatMap((year) => [year, year - 1, year - 2]);
  const changeYear = (year) => { if (year === 'custom') { setFilters(applied); setScopeOpen(true); return; } setView({ ...applied, month: '', period_start: year === 'all' ? '' : `${year}-01-01`, period_end: year === 'all' ? '' : `${year}-12-31` }); };
  // The Project list also shows a wider choice that was made under More filters.
  const projectValue = applied.scope === 'project' ? applied.project : applied.scope === 'portfolio' ? '' : applied.scope;
  const changeProject = (value) => setView({ ...applied, scope: value ? 'project' : 'portfolio', project: value, department: '' });
  const thisYear = new Date().getFullYear();
  const access = report.access || {};
  const focus = (key) => (value) => setView(toggleFocus(applied, key, value));
  // A number opens its records only for people who may open that register.
  const opener = (set, title) => ready && access[RECORD_KINDS[set]] ? () => setQuick({ set, title }) : undefined;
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
    <header className="proc-overview-heading"><div><p className="proc-overview-eyebrow">RADAI / Rejlers Abu Dhabi</p><h1>Procurement Intelligence</h1><p>Management overview</p></div><div className="proc-overview-toolbar" ref={menusRef}>
      <span className="proc-overview-updated" role="status"><ClockIcon aria-hidden="true" />{loading ? 'Updating report…' : report.generated_at ? `Updated ${formatDate(report.generated_at, true)}` : 'Awaiting report'}</span>
      <button type="button" className="proc-overview-button" aria-haspopup="dialog" aria-controls="proc-action-dialog" disabled={!ready} onClick={() => actionsDialog.current.showModal()}>
        <ExclamationTriangleIcon aria-hidden="true" />Needs action
        {ready && <b className="proc-action-count">{number(report.action_counts?.all ?? report.actions?.length)}</b>}
      </button>
      <label className="proc-overview-filter">Period<select value={selectedYear} onChange={(event) => changeYear(event.target.value)}>{[...new Set(years)].sort((a, b) => b - a).map((year) => <option key={year} value={year}>{year === thisYear ? 'Year to date' : `FY ${year}`}</option>)}<option value="all">All time</option><option value="custom">Custom period</option></select></label>
      <label className="proc-overview-filter">Project<select value={projectValue} onChange={(event) => changeProject(event.target.value)}><option value="">All projects</option>{applied.scope === 'my_projects' && <option value="my_projects" disabled>My projects</option>}{applied.scope === 'department' && <option value="department" disabled>{applied.department || 'My department'}</option>}{applied.scope === 'project' && !projects.some((project) => String(project.id) === String(applied.project)) && <option value={applied.project}>Selected project</option>}{projects.map((project) => <option key={project.id} value={project.id}>{project.code} — {project.name}</option>)}</select></label>
      <div className="proc-overview-scope" ref={scopeRef}><button type="button" ref={scopeButtonRef} className="proc-overview-button" onClick={() => { setFilters(applied); setScopeOpen(!scopeOpen); }} aria-expanded={scopeOpen} aria-controls="procurement-reporting-scope">More filters<ChevronDownIcon aria-hidden="true" /></button>
        {scopeOpen && <form id="procurement-reporting-scope" className="proc-overview-scope-form" aria-label="Dashboard reporting scope" onSubmit={(event) => { event.preventDefault(); setView({ ...filters, month: '' }); setScopeOpen(false); scopeButtonRef.current?.focus(); }}><div className="proc-overview-scope-title"><h2>Reporting scope</h2><button type="button" className="proc-overview-icon-button" aria-label="Close reporting scope" onClick={() => { setScopeOpen(false); scopeButtonRef.current?.focus(); }}><XMarkIcon /></button></div><p>Choose the portfolio and period for this report.</p><div className="proc-overview-scope-fields"><label>Scope<select value={filters.scope} onChange={(event) => setFilters({ ...filters, scope: event.target.value, project: '', department: '' })}><option value="portfolio">Authorised portfolio</option><option value="my_projects">My projects</option><option value="project">One project</option><option value="department">Department</option></select></label>
          {filters.scope === 'project' && <label>Enterprise project<select required value={filters.project} onChange={(event) => setFilters({ ...filters, project: event.target.value })}><option value="">Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.code} — {project.name}</option>)}</select></label>}
          {filters.scope === 'department' && <label>Department<input value={filters.department} placeholder="My department" onChange={(event) => setFilters({ ...filters, department: event.target.value })} /></label>}
          <label>From<input type="date" value={filters.period_start} max={filters.period_end || undefined} onChange={(event) => setFilters({ ...filters, period_start: event.target.value })} /></label><label>To<input type="date" value={filters.period_end} min={filters.period_start || undefined} onChange={(event) => setFilters({ ...filters, period_end: event.target.value })} /></label></div><div className="proc-overview-form-actions"><button type="button" className="proc-overview-button" onClick={() => { setScopeOpen(false); scopeButtonRef.current?.focus(); }}>Cancel</button><button type="submit" className="proc-overview-button proc-overview-primary">Apply scope</button></div></form>}
      </div>
      <details className="proc-overview-menu"><summary className="proc-overview-button"><ArrowDownTrayIcon aria-hidden="true" />Export<ChevronDownIcon aria-hidden="true" /></summary><div className="proc-overview-menu-content"><button type="button" disabled={!ready || loading} onClick={() => exportReport('json')}>Full report (JSON)</button><button type="button" disabled={!ready || loading || !report.spend_trend} onClick={() => exportReport('csv')}>Monthly spend (CSV)</button></div></details>
      <details className="proc-overview-menu"><summary className="proc-overview-button proc-overview-more" aria-label="More procurement actions"><EllipsisVerticalIcon /></summary><div className="proc-overview-menu-content"><button type="button" disabled={loading} onClick={() => { setRefreshKey((key) => key + 1); closeMenus(); }}><ArrowPathIcon />Refresh report</button><button type="button" onClick={() => { showControls(); closeMenus(); }}><InformationCircleIcon />Reporting controls</button><Link to="/procurement/projects/reconciliation">Resolve project links</Link></div></details>
      <Link to="/procurement/requisitions/new" className="proc-overview-button proc-overview-primary proc-overview-new"><PlusIcon aria-hidden="true" />New requisition</Link>
    </div></header>

    {error && <div className="proc-overview-error" role="alert"><ExclamationTriangleIcon aria-hidden="true" /><span>{error}</span><button type="button" className="proc-overview-button" onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div>}
    {hasFocus(applied) && <div className="proc-overview-focus" role="group" aria-label="Dashboard filters"><span>Filtered by</span>{chips.map(([key, label, value]) => <button key={key} type="button" aria-label={`Remove ${label} filter: ${value}`} onClick={() => setView({ ...applied, [key]: '' })}>{label}: <strong>{value}</strong><XMarkIcon aria-hidden="true" /></button>)}<button type="button" className="proc-overview-text-link" onClick={() => setView(clearFocus(applied))}>Clear filters</button>{applied.po_status && <small>Requisition figures are not affected by PO status.</small>}</div>}
    <div className="proc-overview-content" aria-busy={loading}>
      <PurchaseOrderAnalysis report={report} ready={ready} loading={loading} onOpenOrders={opener('issued_orders', 'Issued purchase orders')} onProject={changeProject} />

      <div className="proc-overview-grid proc-overview-chart-grid"><Panel title="Spend overview" subtitle={`${mode === 'cumulative' ? 'Cumulative' : 'Committed'} spend by month (AED thousands)`} className="proc-overview-spend-panel" action={<div className="proc-overview-spend-actions"><strong>{display(money(commitment?.amount, true))}</strong><div className="proc-overview-segmented" aria-label="Spend chart view">{['monthly', 'cumulative'].map((view) => <button key={view} type="button" aria-pressed={mode === view} onClick={() => setMode(view)}>{view === 'monthly' ? 'Monthly' : 'Cumulative'}</button>)}</div></div>}>
        {loading && !ready ? <EmptyState>Loading committed spend…</EmptyState> : <SpendChart trend={report.spend_trend} mode={mode} month={applied.month} onMonth={focus('month')} />}<div className="proc-overview-chart-footer"><label className="proc-overview-month">Month<select aria-label="Filter by month" value={applied.month} disabled={!ready} onChange={(event) => setView({ ...applied, month: event.target.value })}><option value="">All months</option>{monthOptions.map((month) => <option key={month} value={month}>{monthLabel(month, 'short')}</option>)}</select></label>{access.orders && <TextLink to={registerLink('issued_orders', applied)}>Open in register</TextLink>}</div></Panel>
        <Panel title="Spend by supplier" subtitle="Top suppliers by committed spend (AED)" action={access.suppliers && <TextLink to="/procurement/vendors">View suppliers</TextLink>} className="proc-overview-suppliers-panel"><ol className="proc-overview-supplier-bars">{suppliers.map((supplier, index) => <li key={supplier.supplier_id || supplier.supplier}><button type="button" disabled={!supplier.supplier_id} aria-pressed={applied.supplier === supplier.supplier_id} className={applied.supplier && applied.supplier !== supplier.supplier_id ? 'is-dimmed' : ''} onClick={() => focus('supplier')(supplier.supplier_id)}><span>{index + 1}.</span><span className="proc-overview-supplier-name" title={supplier.supplier}>{supplier.supplier}</span><span className="proc-overview-bar-track"><span style={{ width: `${maxSpend ? Math.max(1, Number(supplier.amount) / maxSpend * 100) : 0}%` }} /></span><strong>{money(supplier.amount)}</strong><span>{percent(supplier.percent)}</span></button></li>)}</ol>{!suppliers.length && <EmptyState>{loading ? 'Loading supplier spend…' : supplierGroup?.missing_currencies?.length ? 'Supplier spend unavailable until missing FX rates are configured.' : 'No supplier commitments in this scope.'}</EmptyState>}<div className="proc-overview-info-strip"><InformationCircleIcon aria-hidden="true" />Values are shown in AED. FX conversion uses approved Finance rates.</div></Panel></div>

      <Panel title="Supplier Status" summary={readiness && <span className="proc-overview-readiness-summary">{readiness.complete} of {readiness.total} suppliers complete · <strong>{percent(readiness.complete_percent)}</strong></span>} action={opener('suppliers') && <button type="button" className="proc-overview-text-link" onClick={opener('suppliers', 'Suppliers in this report')}>View all suppliers<ArrowRightIcon aria-hidden="true" /></button>} className="proc-overview-readiness-panel"><div className="proc-overview-table-scroll" tabIndex={0} role="region" aria-label="Supplier status exceptions"><table className="proc-overview-table" data-table-typography="preserve"><caption className="proc-overview-sr-only">Suppliers with compliance or required-data exceptions</caption><thead><tr>{['Supplier', 'Missing requirements', 'Severity', 'Action'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{report.supplier_watch.slice(0, 3).map((row) => <tr key={row.id}><th scope="row" title={row.supplier}>{row.supplier}</th><td title={row.issue}>{row.issue}{row.issue_count > 1 ? ` +${row.issue_count - 1}` : ''}</td><td><span className={`proc-overview-badge proc-overview-badge-${row.severity === 'high' ? 'red' : row.severity === 'low' ? 'green' : 'amber'}`}>{row.severity}</span></td><td>{access.suppliers && <TableButton to={row.href} label={`Review ${row.supplier}`}>Review</TableButton>}</td></tr>)}</tbody></table>{!report.supplier_watch.length && <EmptyState>{loading ? 'Loading supplier status…' : 'No supplier master-data exceptions.'}</EmptyState>}</div></Panel>

      <section className="proc-overview-controls-strip" aria-label="Procurement controls"><h2>Procurement controls</h2><div><BanknotesIcon aria-hidden="true" /><span>Reporting currency<strong>AED</strong></span></div><div><CurrencyDollarIcon aria-hidden="true" /><span>FX conversion<strong>{display(commitment?.conversion_complete ? 'Applied' : 'Incomplete')}</strong><small>Approved Finance rates</small></span></div><div><DocumentTextIcon aria-hidden="true" /><span>PO acknowledgement<strong>{display(percent(flow.acknowledgement_percent))}</strong></span></div><div><CubeIcon aria-hidden="true" /><span>Receipt coverage<strong>{display(percent(flow.receipt_coverage_percent))}</strong><small>{ready && flow.issued_purchase_orders != null ? `${flow.orders_with_accepted_receipts || 0} of ${flow.issued_purchase_orders} issued POs` : 'Accepted receipts'}</small></span></div><div><UserGroupIcon aria-hidden="true" /><span>Supplier master completeness<strong>{display(percent(readiness?.master_data_complete_percent))}</strong><small>{readiness ? `${readiness.master_data_complete} of ${readiness.total} suppliers complete` : 'Status data unavailable'}</small></span></div><button type="button" onClick={showControls} className="proc-overview-text-link">View procurement controls<ArrowRightIcon aria-hidden="true" /></button></section>
      <details ref={controlsRef} className="proc-overview-controls-details"><summary>Metric definitions and reporting controls</summary><div className="proc-overview-controls-body"><section><h2>Reporting controls</h2><p>Enterprise project linking: <strong>{percent(report.data_quality?.canonical_project_link_percent)}</strong> · Definition {report.definition_version || '—'}</p><p>{flow.cohort_description || 'Requisitions and purchase orders are selected by their own document dates; stage counts can represent different cohorts.'}</p><p>{flow.receipt_cohort_description}</p><ul>{report.data_quality?.limitations?.map((item) => <li key={item}>{item}</li>)}</ul><div className="proc-overview-snapshot-actions"><button type="button" onClick={createSnapshot} disabled={!ready || loading || snapshotBusy} className="proc-overview-button"><LockClosedIcon aria-hidden="true" />{snapshotBusy ? 'Locking snapshot…' : 'Lock snapshot'}</button><TextLink to="/procurement/projects/reconciliation">Resolve project links</TextLink></div><p role="status">{snapshotStatus}</p></section><section><h2>Controlled definitions</h2><dl>{Object.entries(report.terminology).map(([term, definition]) => <div key={term}><dt>{term.replaceAll('_', ' ')}</dt><dd>{definition}</dd></div>)}</dl></section></div></details>
    </div>
    <dialog id="proc-action-dialog" ref={actionsDialog} className="proc-action-dialog" aria-labelledby="proc-action-title"
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="proc-action-body">
        <header><h2 id="proc-action-title">Needs action</h2>
          <button type="button" className="proc-overview-icon-button" aria-label="Close needs action" onClick={() => actionsDialog.current.close()}><XMarkIcon aria-hidden="true" /></button>
        </header>
      <DashboardActions actions={ready ? report.actions || [] : []} counts={report.action_counts} loading={loading} />
      </div>
    </dialog>
    {quick && <DashboardQuickLook set={quick.set} title={quick.title} view={applied} onClose={() => setQuick(null)} />}
  </div>;
}
