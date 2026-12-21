import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Coins, ShieldCheck, AlertTriangle, RefreshCw, Download, Search, ChevronLeft, ChevronRight, Info, Server, CheckCircle2, FileCheck2, CalendarDays } from 'lucide-react';
import analyticsService from '../../services/analyticsService';
import './AIAdoptionDashboard.css';
import AIOutcomes from './AIOutcomes';
import AIWorkflowMeasurements from './AIWorkflowMeasurements';
import AIKpiTargets from './AIKpiTargets';
import MonthlyChampion from './MonthlyChampion';
import AIContributionRegister, { groupContributions } from './AIContributionRegister';
import AILiveActivity from './AILiveActivity';
import AIAdoptionKnowledgeBase from './AIAdoptionKnowledgeBase';
import './AIAdoptionVisualLanguage.css';

const TABS = [['overview', 'Overview'], ['measurements', 'Workflow measurements'], ['monthly', 'AI Champion']];
// Opened from a button on another tab, so they are not in the menu.
const LINKED_VIEWS = ['outcomes', 'costs'];
const OWN_DATA_VIEWS = ['monthly', 'outcomes', 'measurements'];
const PERIODS = [[1, 'Last 24 hours'], [7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']];
const number = value => value == null ? 'Not reported' : new Intl.NumberFormat().format(value);
const money = value => value == null ? 'Not reported' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(value);
const percent = value => value == null ? 'Not reported' : `${number(value)}%`;
const title = value => String(value || 'Unspecified').replaceAll('_', ' ').replaceAll('-', ' ');
const timestamp = value => value ? `${new Date(value).toLocaleString('en-GB', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' })} UTC` : 'Not recorded';
const periodName = (year, month) => new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
function Pager({ page, setPage, count, size = 10 }) {
  const pages = Math.max(1, Math.ceil(count / size));
  return <div className="ad-pagination"><span>{count ? (page - 1) * size + 1 : 0}–{Math.min(page * size, count)} of {count}</span><div><button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft /></button><span>Page {page} of {pages}</span><button aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight /></button></div></div>;
}
Pager.propTypes = { page: PropTypes.number, setPage: PropTypes.func, count: PropTypes.number, size: PropTypes.number };

export default function AIAdoptionDashboard() {
  const [outcomeWorkflow, setOutcomeWorkflow] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = [...TABS.map(([key]) => key), ...LINKED_VIEWS].includes(requestedTab) ? requestedTab : 'overview';
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showFindings, setShowFindings] = useState(false);
  const [costView, setCostView] = useState('models');
  const [exportMessage, setExportMessage] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [modelFilter, setModelFilter] = useState('all');
  const [reportingStatus, setReportingStatus] = useState('all');
  const [contributionExportRows, setContributionExportRows] = useState([]);
  const contributionView = tab === 'overview';
  const contributionRows = useMemo(() => groupContributions(data?.contributions?.results, moduleFilter, modelFilter, reportingStatus), [data, moduleFilter, modelFilter, reportingStatus]);
  const contributionModules = useMemo(() => [...new Set((data?.contributions?.results || []).map(r => r.application))].sort(), [data]);
  const contributionModels = useMemo(() => [...new Set((data?.contributions?.results || []).map(r => `${r.provider}/${r.model_name}`))].sort(), [data]);

  useEffect(() => {
    const controller = new AbortController(); let live = true;
    setBusy(true); setError('');
    analyticsService.getAIAdoptionDashboard(days, { signal: controller.signal }).then(result => {
      if (live) setData(result);
    }).catch(err => {
      if (live) { setData(null); setError(err?.response?.status === 403 ? 'You do not have permission to view this dashboard.' : 'Dashboard data could not be loaded. Retry to retrieve the latest report.'); }
    }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; controller.abort(); };
  }, [days, revision]);
  useEffect(() => { const timer = setInterval(() => { if (!document.hidden) setRevision(value => value + 1); }, 60000); return () => clearInterval(timer); }, []);
  useEffect(() => { setPage(1); }, [tab, search, costView, days]);
  useEffect(() => { setData(null); }, [days]);
  const chooseTab = next => { setSearchParams(previous => { const params = new URLSearchParams(previous); params.set('tab', next); return params; }); setSearch(''); setExportMessage(''); };
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.[costView] || []).filter(row => !q || [row.provider, row.model_name].some(value => String(value || '').toLowerCase().includes(q)));
  }, [data, costView, search]);
  const safePage = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)));
  const visible = rows.slice((safePage - 1) * 10, safePage * 10);
  const totals = data?.totals;
  const quality = data?.quality;

  const exportReport = () => {
    if (!data || busy) return;
    const headers = contributionView ? ['Contributor', 'Email', 'Module', 'AI requests', 'Successful requests', 'Verified outcomes', 'Reported cost USD', 'Eligibility', 'Last activity UTC'] : ['Provider', 'Model', 'Requests', 'Tokens', 'Recorded cost USD'];
    const exportRows = contributionView ? contributionExportRows : rows;
    const body = contributionView ? exportRows.map(row => [row.user?.name, row.user?.email, row.application, row.requests, row.successful, null, row.cost, 'Not evaluated', row.last_activity]) : rows.map(row => [row.provider, row.model_name || '', row.requests, row.tokens, row.recorded_cost_usd]);
    const cell = value => { const text = value == null ? 'Not reported' : String(value); return `"${(/^[=+@\-\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`; };
    const csv = [['Scope', data.scope], ['Period start', data.window.start], ['Period end', data.window.end], ['Basis', 'Recorded telemetry; not provider billing or verified business impact'], headers, ...body].map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = `radai-${contributionView ? 'adoption' : 'costs'}-${days}d.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage(`Exported ${exportRows.length} rows from the current filtered report.`);
  };

  const costTable = () => <section className="ad-panel"><div className="ad-panel-heading"><div><h2>Recorded AI costs</h2><p>Stored request costs, not reconciled provider invoices.</p></div><span className="ad-count">{rows.length}</span></div><div className="ad-filters"><label className="ad-search"><Search /><input aria-label="Search report" placeholder="Search providers or models..." value={search} onChange={e => setSearch(e.target.value)} /></label><select aria-label="Cost grouping" value={costView} onChange={e => setCostView(e.target.value)}><option value="models">By model</option><option value="providers">By provider</option></select><button className="ad-link" onClick={() => setSearch('')}>Clear filters</button></div>
    <div className="ad-table-scroll"><table><thead><tr>{['Provider / model', 'Requests', 'Tokens', 'Request success', 'Recorded cost', 'Pricing'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{visible.map((row, index) => <tr key={`${row.provider}-${row.model_name || index}`}><td><strong>{row.model_name || row.provider}</strong>{row.model_name && <small>{row.provider}</small>}</td><td>{number(row.requests)}</td><td>{number(row.tokens)}</td><td>{percent(row.success_rate)}</td><td>{money(row.recorded_cost_usd)}</td><td>{costView === 'models' ? <span className={`ad-chip ${row.pricing_configured ? 'ad-green' : 'ad-amber'}`}>{row.pricing_configured ? 'Configured' : 'Not configured'}</span> : 'See model breakdown'}</td></tr>)}</tbody></table></div>{!rows.length && <div className="ad-empty"><Search /><h3>No records in this view</h3><p>Try another period or clear the filters. Missing records do not prove zero use.</p></div>}<Pager page={safePage} setPage={setPage} count={rows.length} /></section>;

  return <div className="ai-adoption-workspace ad-reference-workspace"><header className="ad-header"><div><h1>AI Adoption &amp; Champions</h1><p>RADAI platform adoption, activity and reviewed outcomes. Page visits count; model providers are APIs within RADAI.</p></div><div className="ad-header-actions"><AIAdoptionKnowledgeBase tab={tab} onNavigate={chooseTab} /><button className="ad-primary" onClick={() => chooseTab('monthly')}>Review nominations</button>{!OWN_DATA_VIEWS.includes(tab) && <><button aria-label="Refresh" title="Refresh report" onClick={() => setRevision(v => v + 1)} disabled={busy}><RefreshCw className={busy ? 'ad-spin' : ''} /></button><button aria-label="Export report" title="Export report (CSV)" disabled={!data || busy} onClick={exportReport}><Download /></button></>}</div>
      {!OWN_DATA_VIEWS.includes(tab) && <div className="ad-header-filters"><label className="ad-period-control"><CalendarDays /><select aria-label="Reporting period" value={days} onChange={e => setDays(Number(e.target.value))}>{PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>{contributionView && <><select aria-label="Dashboard module" value={moduleFilter} onChange={e => setModuleFilter(e.target.value)}><option value="all">All modules</option>{contributionModules.map(m => <option key={m} value={m}>{title(m)}</option>)}</select><select aria-label="Dashboard model" value={modelFilter} onChange={e => setModelFilter(e.target.value)}><option value="all">All models</option>{contributionModels.map(m => <option key={m} value={m}>{m}</option>)}</select><select aria-label="Dashboard reporting status" value={reportingStatus} onChange={e => setReportingStatus(e.target.value)}><option value="all">All reporting status</option><option value="missing">Pricing missing</option><option value="configured">Pricing configured</option></select></>}</div>}</header>
    <nav className="ad-tabs" aria-label="AI dashboard sections">{TABS.map(([key, label]) => <button key={key} aria-current={tab === key || (key === 'measurements' && tab === 'outcomes') ? 'page' : undefined} onClick={() => chooseTab(key)}>{label}</button>)}</nav>
    <div className="ad-health-strip ad-report-meta"><span><ShieldCheck />Reporting coverage <strong>Not established</strong></span><span>{busy ? 'Retrieving report...' : error ? 'Update failed' : `Last successful update ${timestamp(data?.generated_at)}`}</span>{quality?.flags.length > 0 && <button className="ad-link" aria-expanded={showFindings} onClick={() => setShowFindings(v => !v)}><AlertTriangle />{showFindings ? 'Hide' : 'View'} {quality.flags.length} reporting {quality.flags.length === 1 ? 'finding' : 'findings'}</button>}</div>
    {showFindings && quality?.flags.length > 0 && <section className="ad-panel ad-findings" aria-label="Reporting findings">{quality.flags.map(flag => <div className="ad-quality-finding" key={flag.code}><AlertTriangle /><div><h3>{flag.title}</h3><p>{flag.detail}</p></div></div>)}</section>}
    {exportMessage && <p className="ad-export-message" role="status">{exportMessage}</p>}
    {error ? <section className="ad-error" role="alert"><AlertTriangle /><h2>Report unavailable</h2><p>{error}</p><button onClick={() => setRevision(v => v + 1)}>Retry</button></section> : busy && !data ? <section className="ad-empty ad-panel" role="status"><RefreshCw className="ad-spin" /><h2>Loading recorded activity</h2><p>Retrieving adoption, costs and recognition evidence.</p></section> : data && <>
      {tab === 'monthly' && <MonthlyChampion />}
      {tab === 'outcomes' && <button className="ad-back" onClick={() => chooseTab('measurements')}><ArrowLeft /> Back to KPI targets</button>}
      {tab === 'outcomes' && <AIOutcomes key={outcomeWorkflow?.id || 'manual'} initialWorkflow={outcomeWorkflow} />}
      {tab === 'measurements' && <AIKpiTargets onRecordHours={() => { setOutcomeWorkflow(null); chooseTab('outcomes'); }} />}
      {tab === 'measurements' && <AIWorkflowMeasurements onRecordOutcome={workflow => { setOutcomeWorkflow(workflow); chooseTab('outcomes'); }} />}
      {!OWN_DATA_VIEWS.includes(tab) && <div className="ad-kpis">{(tab === 'overview' ? [{label: 'RADAI users', value: number(data.radai?.users ?? totals.tracked_users), hint: 'Recorded activity, including page visits', icon: Server, tone: 'blue', target: 'measurements'}, {label: 'RADAI activities', value: number(data.radai?.activities ?? totals.events), hint: 'Engagement, not completed work', icon: CheckCircle2, tone: 'green', target: 'monthly'}, {label: 'Active RADAI modules', value: number(data.radai?.modules ?? data.applications?.length), hint: 'Modules with recorded activity', icon: FileCheck2, tone: 'indigo'}, {label: 'Provider API calls', value: number(totals.requests), hint: 'Internal RADAI integrations', icon: Coins, tone: 'amber'}] : [{ label: 'Provider API calls', value: number(totals.requests), hint: 'Recorded requests; not deduplicated', icon: Server, tone: 'blue' }, { label: 'Provider request success', value: percent(totals.success_rate), hint: 'Request success; not accepted outputs', icon: CheckCircle2, tone: 'green' }, { label: 'Verified outcomes', value: 'View evidence', hint: 'Reviewed evidence of time saved', icon: FileCheck2, tone: 'indigo', target: 'outcomes' }, { label: 'Reported cost', value: money(totals.recorded_cost_usd), hint: 'USD; not reconciled provider billing', icon: Coins, tone: 'amber', target: 'costs' }]).map(({ label, value, hint, icon: Icon, tone, target }) => { const Card = target ? 'button' : 'div'; return <Card className="ad-kpi" data-tone={tone} key={label} onClick={target ? () => chooseTab(target) : undefined}><span className="ad-kpi-icon"><Icon /></span><span><span className="ad-kpi-label">{label}</span><strong>{value}</strong><small>{hint}</small></span></Card>; })}</div>}
      {tab === 'overview' && <AILiveActivity />}
      {contributionView && <AIContributionRegister rows={contributionRows} modules={contributionModules} module={moduleFilter} setModule={setModuleFilter} model={modelFilter} resetModel={() => setModelFilter('all')} status={reportingStatus} setStatus={setReportingStatus} onRowsChange={setContributionExportRows} onMonthly={() => chooseTab('monthly')} truncated={(data.contributions?.count || 0) > (data.contributions?.limit || 2000)} />}
      {!contributionView && !OWN_DATA_VIEWS.includes(tab) && <>
      <div className="ad-content"><section className="ad-main">
        {tab === 'costs' && <><div className="ad-info"><Info />Missing pricing and telemetry can understate costs. These figures are not provider invoices.</div>{costTable()}</>}
      </section><aside className="ad-context" aria-label="Report details"><div className="ad-panel-heading"><h2>Report context</h2><Info /></div><dl className="ad-boundaries"><dt>Scope</dt><dd>{data.scope}</dd><dt>From</dt><dd>{timestamp(data.window.start)}</dd><dt>To</dt><dd>{timestamp(data.window.end)}</dd><dt>Daily aggregation</dt><dd>UTC</dd><dt>Refresh</dt><dd>Every 60 seconds while this page is visible</dd><dt>Scoring</dt><dd>Legacy engagement formula (v1)</dd></dl><div className="ad-context-note"><ShieldCheck /><p>This report uses recorded telemetry. Missing AI records do not prove zero use, and page views do not prove completed work.</p></div><h3 className="ad-context-title">Recognition status</h3><p className="ad-footnote">{data.recognition.latest_podium.length ? `Latest stored podium: ${periodName(data.recognition.latest_podium[0].year, data.recognition.latest_podium[0].month)}.` : 'No stored podium.'} Current-month candidates are shown separately.</p><p className="ad-footnote">Reviewed monthly awards are available in the AI Champion tab. Opening this dashboard does not publish or recompute awards.</p></aside></div></>}
    </>}
  </div>;
}

