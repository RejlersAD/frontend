/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownTrayIcon, ArrowPathIcon, ArrowRightIcon, BanknotesIcon, ChevronDownIcon, ClockIcon, CubeIcon, CurrencyDollarIcon, DocumentTextIcon, EllipsisVerticalIcon, ExclamationTriangleIcon, InformationCircleIcon, LockClosedIcon, PlusIcon, UserGroupIcon, XMarkIcon } from '@heroicons/react/24/outline';
import apiClient from '../../services/api.service';
import DashboardActions from './DashboardActions';
import DashboardQuickLook from './DashboardQuickLook';
import PurchaseOrderAnalysis from './PurchaseOrderAnalysis';
import PurchaseOrderOverview from './PurchaseOrderOverview';
import { ICV_BANDS, RECORD_KINDS, clearFocus, dayLabel, defaultView, hasFocus, icvLabel, monthLabel, readView, registerLink, toggleFocus, viewParams, writeView } from './procurementDashboardModel';
import './ProcurementDashboard.css';

const EMPTY = { generated_at: null, scope: {}, terminology: {}, metrics: { counts: {}, cycle_time: {} }, actions: [], supplier_spend: [], purchasing_flow: {}, recent_decisions: [], supplier_watch: [], data_quality: { limitations: [] } };
const number = (value) => new Intl.NumberFormat('en-GB').format(Number(value || 0));
const percent = (value) => value == null ? '—' : `${number(value)}%`;
const formatDate = (value, includeTime = false) => value && !Number.isNaN(new Date(value).getTime()) ? new Intl.DateTimeFormat('en-GB', includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(value)) : '—';
const requestProblem = (error) => {
  const status = error.response?.status;
  if (!error.response) return 'Cannot load procurement data. Check your connection and try again.';
  if (status === 401) return 'Your session has expired. Sign in again to view procurement data.';
  if (status === 403) return 'Your account does not have access to this procurement report.';
  return typeof error.response?.data?.detail === 'string' ? error.response.data.detail : 'Procurement data is temporarily unavailable. Please try again.';
};

const AUTO_REFRESH_MS = 60000;

function Panel({ title, subtitle, action, children, className = '', summary }) {
  return <section className={`proc-overview-panel ${className}`} aria-label={title}><div className="proc-overview-panel-header"><div><div className="proc-overview-panel-title"><h2>{title}</h2>{summary}</div>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}
function TextLink({ to, children }) { return <Link className="proc-overview-text-link" to={to}>{children}<ArrowRightIcon aria-hidden="true" /></Link>; }
function TableButton({ to, children, label }) { return <Link className="proc-overview-table-button" to={to} aria-label={label}>{children}</Link>; }
function EmptyState({ children }) { return <p className="proc-overview-empty">{children}</p>; }

export default function ProcurementDashboard() {
  const [report, setReport] = useState(EMPTY), [projects, setProjects] = useState([]);
  const location = useLocation(), navigate = useNavigate();
  const applied = useMemo(() => readView(location.search), [location.search]);
  const setView = (next) => { if (JSON.stringify(next) !== JSON.stringify(applied)) navigate({ search: writeView(next).toString() }); };
  const [filters, setFilters] = useState(() => defaultView()), [quick, setQuick] = useState(null);
  const actionsDialog = useRef(null);
  const [stale, setStale] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [grain, setGrain] = useState('month'), [issuedBy, setIssuedBy] = useState(''), [snapshotStatus, setSnapshotStatus] = useState(''), [snapshotBusy, setSnapshotBusy] = useState(false), [refreshKey, setRefreshKey] = useState(0);
  const scopeRef = useRef(null), scopeButtonRef = useRef(null), controlsRef = useRef(null), menusRef = useRef(null);
  useEffect(() => { const controller = new AbortController(); apiClient.get('/projects/', { params: { page_size: 250, ordering: 'code' }, signal: controller.signal }).then(({ data }) => setProjects(Array.isArray(data) ? data : data.results || [])).catch(() => {}); return () => controller.abort(); }, []);
  useEffect(() => {
    const controller = new AbortController(); let busy = false, checkedAt = 0;
    // The last figures stay on screen, dimmed, until the new ones arrive. A background update never
    // dims the page, and never replaces good figures with an error unless access has ended.
    const load = (background) => {
      if (busy) return;
      busy = true;
      // Background updates must not count as user activity for the session idle timeout.
      apiClient.get('/procurement/governance/dashboard/', { params: viewParams(applied), signal: controller.signal, ...(background && { suppressErrorToast: true, headers: { 'X-RADAI-Background': '1' } }) })
        .then(({ data }) => { if (!controller.signal.aborted) { setReport(data); setError(''); setStale(false); } })
        .catch((requestError) => {
          if (controller.signal.aborted) return;
          if (background && ![401, 403].includes(requestError.response?.status)) { setStale(true); return; }
          setError(requestProblem(requestError)); setReport(EMPTY);
        })
        .finally(() => { busy = false; checkedAt = Date.now(); if (!background && !controller.signal.aborted) setLoading(false); });
    };
    const update = () => { if (document.visibilityState === 'visible') load(true); };
    const updateOnReturn = () => { if (Date.now() - checkedAt >= AUTO_REFRESH_MS / 2) update(); };
    setLoading(true); setError(''); load(false);
    const timer = setInterval(update, AUTO_REFRESH_MS);
    window.addEventListener('focus', updateOnReturn); document.addEventListener('visibilitychange', updateOnReturn);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener('focus', updateOnReturn); document.removeEventListener('visibilitychange', updateOnReturn); };
  }, [applied, refreshKey]);
  useEffect(() => {
    const closeOnOutside = (event) => { if (!scopeRef.current?.contains(event.target)) setScopeOpen(false); menusRef.current?.querySelectorAll('details[open]').forEach((menu) => { if (!menu.contains(event.target)) menu.open = false; }); };
    const closeOnEscape = (event) => { if (event.key === 'Escape') { if (scopeOpen) { setScopeOpen(false); scopeButtonRef.current?.focus(); } menusRef.current?.querySelectorAll('details[open]').forEach((menu) => { menu.open = false; menu.querySelector('summary')?.focus(); }); } };
    document.addEventListener('pointerdown', closeOnOutside); document.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('pointerdown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape); };
  }, [scopeOpen]);
  const flow = report.purchasing_flow || {};
  const commitment = report.metrics?.po_commitment_aed, readiness = report.supplier_readiness;
  const ready = Boolean(report.generated_at) && !error, display = (value) => ready ? value : '—';
  const selectedYear = applied.period_start?.endsWith('-01-01') && applied.period_end === `${applied.period_start.slice(0, 4)}-12-31` ? applied.period_start.slice(0, 4) : !applied.period_start && !applied.period_end ? 'all' : 'custom';
  const years = [...new Set([new Date().getFullYear(), Number(report.as_of_date?.slice(0, 4)) || new Date().getFullYear(), ...(selectedYear !== 'all' && selectedYear !== 'custom' ? [Number(selectedYear)] : [])])].flatMap((year) => [year, year - 1, year - 2]);
  const changeYear = (year) => { if (year === 'custom') { setFilters(applied); setScopeOpen(true); return; } setView({ ...applied, month: '', day: '', period_start: year === 'all' ? '' : `${year}-01-01`, period_end: year === 'all' ? '' : `${year}-12-31` }); };
  // The Project list also shows a wider choice that was made under More filters.
  const projectValue = applied.scope === 'project' ? applied.project : applied.scope === 'portfolio' ? '' : applied.scope;
  const changeProject = (value) => setView({ ...applied, scope: value ? 'project' : 'portfolio', project: value, department: '' });
  const thisYear = new Date().getFullYear();
  const access = report.access || {};
  const updated = new Date(report.generated_at || 0);
  const updatedAt = updated.toDateString() === new Date().toDateString() ? updated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : formatDate(report.generated_at, true);
  // Choosing the same bar again clears it. A day stays inside its month; a new month drops the day.
  const changeMonth = (month, exact) => setView({ ...(exact ? { ...applied, month } : toggleFocus(applied, 'month', month)), day: '' });
  const changeDay = (day, exact) => setView({ ...(exact ? { ...applied, day } : toggleFocus(applied, 'day', day)), month: day.startsWith(applied.month) || !day ? applied.month : '' });
  const changeIssuedBy = (value) => { setIssuedBy(value); if (value) setGrain(value); };
  // A number opens its records only for people who may open that register.
  const opener = (set, title) => ready && access[RECORD_KINDS[set]] ? (view) => setQuick({ set, title, view }) : undefined;
  const supplierName = report.focus?.supplier === applied.supplier ? report.focus?.supplier_name : '';
  const statusName = report.purchase_order_status?.statuses.find((row) => row.status === applied.po_status)?.label;
  const chips = [['month', 'Month', monthLabel(applied.month)], ['day', 'Day', dayLabel(applied.day)], ['icv', 'ICV score', icvLabel(applied.icv)], ['supplier', 'Supplier', supplierName || 'Selected supplier'], ['po_status', 'PO status', statusName || applied.po_status]].filter(([key]) => applied[key]);
  const showControls = () => { if (controlsRef.current) { controlsRef.current.open = true; controlsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); controlsRef.current.querySelector('summary')?.focus({ preventScroll: true }); } };
  const closeMenus = () => menusRef.current?.querySelectorAll('details[open]').forEach((menu) => { menu.open = false; });
  const exportReport = (format) => {
    const rows = [['Month', 'Currency', 'PO value', 'Running total', 'Purchase orders'], ...(report.spend_trend?.months || []).map((row) => [row.month, 'AED', row.amount ?? '', row.cumulative_amount ?? '', row.order_count])];
    const content = format === 'csv' ? rows.map((row) => row.join(',')).join('\r\n') : JSON.stringify(report, null, 2);
    const url = URL.createObjectURL(new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `procurement-${report.as_of_date || 'report'}.${format}`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); closeMenus();
  };
  const createSnapshot = async () => { setSnapshotBusy(true); setSnapshotStatus('Creating reporting snapshot…'); try { const { data } = await apiClient.post('/procurement/governance/snapshots/', viewParams(applied)); setSnapshotStatus(`Snapshot ${data.id.slice(0, 8)} locked · checksum ${data.checksum.slice(0, 10)}`); } catch (requestError) { setSnapshotStatus(`Snapshot could not be created. ${requestProblem(requestError)}`); } finally { setSnapshotBusy(false); } };

  return <div className="procurement-overview proc-overview-workspace">
    <header className="proc-overview-heading"><div><p className="proc-overview-eyebrow">RADAI / Rejlers Abu Dhabi</p><h1>Procurement Intelligence</h1><p>Management overview</p></div><div className="proc-overview-toolbar" ref={menusRef}>
      <button type="button" className="proc-overview-button" aria-haspopup="dialog" aria-controls="proc-action-dialog" disabled={!ready} onClick={() => actionsDialog.current.showModal()}>
        <ExclamationTriangleIcon aria-hidden="true" />Needs action
        {ready && <b className="proc-action-count">{number(report.action_counts?.all ?? report.actions?.length)}</b>}
      </button>
      <details className="proc-overview-menu"><summary className="proc-overview-button"><ArrowDownTrayIcon aria-hidden="true" />Export<ChevronDownIcon aria-hidden="true" /></summary><div className="proc-overview-menu-content"><button type="button" disabled={!ready || loading} onClick={() => exportReport('json')}>Full report (JSON)</button><button type="button" disabled={!ready || loading || !report.spend_trend} onClick={() => exportReport('csv')}>Monthly PO value (CSV)</button></div></details>
      <details className="proc-overview-menu"><summary className="proc-overview-button proc-overview-more" aria-label="More procurement actions"><EllipsisVerticalIcon /></summary><div className="proc-overview-menu-content"><button type="button" disabled={loading} onClick={() => { setRefreshKey((key) => key + 1); closeMenus(); }}><ArrowPathIcon />Refresh report</button><button type="button" onClick={() => { showControls(); closeMenus(); }}><InformationCircleIcon />Reporting controls</button><Link to="/procurement/projects/reconciliation">Resolve project links</Link></div></details>
      <Link to="/procurement/requisitions/new" className="proc-overview-button proc-overview-primary proc-overview-new"><PlusIcon aria-hidden="true" />New requisition</Link>
    </div></header>
    <div className="proc-overview-filters" role="group" aria-label="Report filters">
      <label className="proc-overview-filter">Period<select value={selectedYear} onChange={(event) => changeYear(event.target.value)}>{[...new Set(years)].sort((a, b) => b - a).map((year) => <option key={year} value={year}>{year === thisYear ? 'Year to date' : `FY ${year}`}</option>)}<option value="all">All time</option><option value="custom">Custom period</option></select></label>
      <label className="proc-overview-filter">Project<select value={projectValue} onChange={(event) => changeProject(event.target.value)}><option value="">All projects</option>{applied.scope === 'my_projects' && <option value="my_projects" disabled>My projects</option>}{applied.scope === 'department' && <option value="department" disabled>{applied.department || 'My department'}</option>}{applied.scope === 'project' && !projects.some((project) => String(project.id) === String(applied.project)) && <option value={applied.project}>Selected project</option>}{projects.map((project) => <option key={project.id} value={project.id}>{project.code} — {project.name}</option>)}</select></label>
      <label className="proc-overview-filter">ICV score<select value={applied.icv} onChange={(event) => setView({ ...applied, icv: event.target.value })}><option value="">All scores</option>{ICV_BANDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <div className="proc-overview-scope" ref={scopeRef}><button type="button" ref={scopeButtonRef} className="proc-overview-button" onClick={() => { setFilters(applied); setScopeOpen(!scopeOpen); }} aria-expanded={scopeOpen} aria-controls="procurement-reporting-scope">More filters<ChevronDownIcon aria-hidden="true" /></button>
        {scopeOpen && <form id="procurement-reporting-scope" className="proc-overview-scope-form" aria-label="Dashboard reporting scope" onSubmit={(event) => { event.preventDefault(); setView({ ...filters, month: '', day: '' }); setScopeOpen(false); scopeButtonRef.current?.focus(); }}><div className="proc-overview-scope-title"><h2>Reporting scope</h2><button type="button" className="proc-overview-icon-button" aria-label="Close reporting scope" onClick={() => { setScopeOpen(false); scopeButtonRef.current?.focus(); }}><XMarkIcon /></button></div><p>Choose the portfolio and period for this report.</p><div className="proc-overview-scope-fields"><label>Scope<select value={filters.scope} onChange={(event) => setFilters({ ...filters, scope: event.target.value, project: '', department: '' })}><option value="portfolio">Authorised portfolio</option><option value="my_projects">My projects</option><option value="project">One project</option><option value="department">Department</option></select></label>
          {filters.scope === 'project' && <label>Enterprise project<select required value={filters.project} onChange={(event) => setFilters({ ...filters, project: event.target.value })}><option value="">Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.code} — {project.name}</option>)}</select></label>}
          {filters.scope === 'department' && <label>Department<input value={filters.department} placeholder="My department" onChange={(event) => setFilters({ ...filters, department: event.target.value })} /></label>}
          <label>From<input type="date" value={filters.period_start} max={filters.period_end || undefined} onChange={(event) => setFilters({ ...filters, period_start: event.target.value })} /></label><label>To<input type="date" value={filters.period_end} min={filters.period_start || undefined} onChange={(event) => setFilters({ ...filters, period_end: event.target.value })} /></label></div><div className="proc-overview-form-actions"><button type="button" className="proc-overview-button" onClick={() => { setScopeOpen(false); scopeButtonRef.current?.focus(); }}>Cancel</button><button type="submit" className="proc-overview-button proc-overview-primary">Apply scope</button></div></form>}
      </div>
      <span className={`proc-overview-updated${stale ? ' is-stale' : ''}`} title={`Figures update every minute while this page is open. Last update: ${formatDate(report.generated_at, true)}`}><ClockIcon aria-hidden="true" />{loading ? 'Updating report…' : !report.generated_at ? 'Awaiting report' : `${stale ? 'Could not update. Showing' : 'Updated'} ${updatedAt}`}</span>
      <span className="proc-overview-sr-only" role="status">{loading ? 'Updating report…' : ''}</span>
    </div>

    {error && <div className="proc-overview-error" role="alert"><ExclamationTriangleIcon aria-hidden="true" /><span>{error}</span><button type="button" className="proc-overview-button" onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div>}
    {hasFocus(applied) && <div className="proc-overview-focus" role="group" aria-label="Dashboard filters"><span>Filtered by</span>{chips.map(([key, label, value]) => <button key={key} type="button" aria-label={`${label}: ${value}. Remove filter`} onClick={() => setView({ ...applied, [key]: '' })}>{label}: <strong>{value}</strong><XMarkIcon aria-hidden="true" /></button>)}<button type="button" className="proc-overview-text-link" onClick={() => setView(clearFocus(applied))}>Clear filters</button>{applied.po_status && <small>Requisition figures are not affected by PO status.</small>}</div>}
    <div className="proc-overview-content" aria-busy={loading}>
      <PurchaseOrderAnalysis report={report} view={applied} issuedBy={issuedBy} onIssuedBy={changeIssuedBy} ready={ready} loading={loading} onOpenOrders={opener('issued_orders', 'Issued purchase orders')} onProject={changeProject}
        overview={<PurchaseOrderOverview report={report} view={applied} year={selectedYear} ready={ready} loading={loading} grain={grain} onGrain={setGrain} onDay={changeDay} onMonth={changeMonth} onYear={changeYear}
        footerLink={access.orders && <TextLink to={registerLink('issued_orders', applied)}>Open in register</TextLink>} />} />

      <div className="proc-layout-row">
      <Panel title="Supplier Status" summary={readiness && <span className="proc-overview-readiness-summary">{readiness.complete} of {readiness.total} suppliers complete · <strong>{percent(readiness.complete_percent)}</strong></span>} action={opener('suppliers') && <button type="button" className="proc-overview-text-link" onClick={() => opener('suppliers', 'Suppliers in this report')()}>View all suppliers<ArrowRightIcon aria-hidden="true" /></button>} className="proc-overview-readiness-panel"><div className="proc-overview-table-scroll" tabIndex={0} role="region" aria-label="Supplier status exceptions"><table className="proc-overview-table" data-table-typography="preserve"><caption className="proc-overview-sr-only">Suppliers with compliance or required-data exceptions</caption><thead><tr>{['Supplier', 'Missing requirements', 'Severity', 'Action'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{report.supplier_watch.slice(0, 6).map((row) => <tr key={row.id}><th scope="row" title={row.supplier}>{row.supplier}</th><td title={row.issue}>{row.issue}{row.issue_count > 1 ? ` +${row.issue_count - 1}` : ''}</td><td><span className={`proc-overview-badge proc-overview-badge-${row.severity === 'high' ? 'red' : row.severity === 'low' ? 'green' : 'amber'}`}>{row.severity}</span></td><td>{access.suppliers && <TableButton to={row.href} label={`Review ${row.supplier}`}>Review</TableButton>}</td></tr>)}</tbody></table>{!report.supplier_watch.length && <EmptyState>{loading ? 'Loading supplier status…' : 'No supplier master-data exceptions.'}</EmptyState>}</div></Panel>

      <section className="proc-overview-controls-strip" aria-label="Procurement controls"><header><h2>Procurement controls</h2><button type="button" onClick={showControls} className="proc-overview-text-link" aria-label="View details of procurement controls">View details<ArrowRightIcon aria-hidden="true" /></button></header><div><BanknotesIcon aria-hidden="true" /><span>Reporting currency<strong>AED</strong></span></div><div><CurrencyDollarIcon aria-hidden="true" /><span>FX conversion<strong>{display(commitment?.conversion_complete ? 'Applied' : 'Incomplete')}</strong><small>Approved Finance rates</small></span></div><div><DocumentTextIcon aria-hidden="true" /><span>PO acknowledgement<strong>{display(percent(flow.acknowledgement_percent))}</strong></span></div><div><CubeIcon aria-hidden="true" /><span>Receipt coverage<strong>{display(percent(flow.receipt_coverage_percent))}</strong><small>{ready && flow.issued_purchase_orders != null ? `${flow.orders_with_accepted_receipts || 0} of ${flow.issued_purchase_orders} issued POs` : 'Accepted receipts'}</small></span></div><div><UserGroupIcon aria-hidden="true" /><span>Supplier master completeness<strong>{display(percent(readiness?.master_data_complete_percent))}</strong><small>{readiness ? `${readiness.master_data_complete} of ${readiness.total} suppliers complete` : 'Status data unavailable'}</small></span></div></section>
      </div>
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
    {quick && <DashboardQuickLook set={quick.set} title={quick.title} view={quick.view || applied} onClose={() => setQuick(null)} />}
  </div>;
}
