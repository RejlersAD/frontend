import { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftIcon, ArrowPathIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon,
  ClockIcon, ExclamationTriangleIcon, FunnelIcon, InboxIcon, LockClosedIcon, MagnifyingGlassIcon,
  PaperAirplaneIcon, PaperClipIcon, SparklesIcon, UserPlusIcon, XMarkIcon,
} from '@heroicons/react/24/outline'
import { hrHelpDeskService as service } from '../../services/hrHelpDesk.service'
import {
  EMPTY_HELP_DESK_FILTERS, HELP_DESK_PRIORITIES, HELP_DESK_STATUSES, HELP_DESK_VIEWS, HR_TOPICS,
  activeFilterCount, conversationOf, dueText, helpDeskQuery, isCompleted, statusLabel, statusTone,
} from '../../config/hrHelpDesk.config'
import { HelpDeskDenied, HelpDeskTabs } from './HRHelpDeskParts'
import './HRHelpDesk.css'

const REFRESH_MS = 60000
const TILES = [
  ['overdue', 'Overdue', 'Past the response time', ExclamationTriangleIcon],
  ['new', 'New', 'No HR reply yet', SparklesIcon], ['unassigned', 'Unassigned', 'Needs an owner', UserPlusIcon],
  ['waiting', 'Waiting on employee', 'Their turn to reply', ClockIcon],
]
const SORTS = [['due', 'Due soonest'], ['newest', 'Newest first'], ['priority', 'Highest priority']]
// Matches the CSS breakpoint where the list and the open enquiry become separate screens.
const oneScreen = () => window.matchMedia('(max-width: 1050px)').matches
const errorText = (error, fallback) => error?.response?.status === 403
  ? 'Only HR Help Desk staff can open HR enquiries.'
  : error?.response?.data?.detail || fallback
const when = value => value ? new Date(value).toLocaleString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

const Badge = ({ tone, children }) => <span className={`hd-badge hd-${tone}`}>{children}</span>
Badge.propTypes = { tone: PropTypes.string.isRequired, children: PropTypes.node }

/** Quietly repeat a load while the page is open and visible. */
function useSilentRefresh(load) {
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) load(true) }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])
}

export default function HRHelpDesk() {
  const { id } = useParams()
  const navigate = useNavigate()
  const auth = useSelector(state => state.auth?.user)
  const userId = auth?.user?.id ?? auth?.id
  const [summary, setSummary] = useState(null)
  const [list, setList] = useState({ count: 0, page_size: 20, results: [] })
  const [view, setView] = useState('action')
  const [filters, setFilters] = useState(EMPTY_HELP_DESK_FILTERS)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [denied, setDenied] = useState(false)
  const [notice, setNotice] = useState('')
  const request = useRef(0)
  const rows = useRef(null)
  const lastOpened = useRef(null)
  const drafts = useRef({})

  const load = useCallback(async (silent = false) => {
    const current = ++request.current
    if (!silent) setLoading(true)
    try {
      const [nextSummary, nextList] = await Promise.all([service.summary(), service.list(helpDeskQuery(view, filters, page))])
      if (current !== request.current) return
      setSummary(nextSummary); setList(nextList); setError('')
    } catch (failure) {
      if (current !== request.current) return
      if (failure?.response?.status === 403) setDenied(true)
      else if (!silent) setError(errorText(failure, 'The HR enquiries could not be loaded. Please retry.'))
    } finally { if (current === request.current) setLoading(false) }
  }, [view, filters, page])
  useEffect(() => { load() }, [load])
  useSilentRefresh(load)
  useEffect(() => {
    if (search === filters.search) return undefined
    const timer = setTimeout(() => { setFilters(current => ({ ...current, search })); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [search, filters.search])

  // On one-screen widths, coming back lands on the row that was opened.
  useEffect(() => {
    if (id) { lastOpened.current = id; return }
    if (!lastOpened.current || !oneScreen()) return
    const row = rows.current?.querySelector(`[data-id="${lastOpened.current}"]`)
    row?.focus({ preventScroll: true }); row?.scrollIntoView({ block: 'center' })
  }, [id])
  const moveInList = event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
    const buttons = [...rows.current.querySelectorAll('.hd-row')]
    const next = buttons[buttons.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (next) { event.preventDefault(); next.focus() }
  }

  const choose = next => { setView(next); setPage(1) }
  const filter = key => event => { const { value } = event.target; setFilters(current => ({ ...current, [key]: value })); setPage(1) }
  const clear = () => { setSearch(''); setFilters(EMPTY_HELP_DESK_FILTERS); setPage(1) }
  const onChanged = useCallback(() => load(true), [load])
  const onPassed = result => {
    setNotice(`${result.reference} was passed to ${result.department}. It is no longer in the HR Help Desk.`)
    navigate('/hr/help-desk'); load(true)
  }

  if (denied) return <HelpDeskDenied />

  const counts = summary?.counts
  const used = activeFilterCount(filters)
  const pages = Math.max(1, Math.ceil(list.count / (list.page_size || 20)))
  const viewLabel = HELP_DESK_VIEWS.find(([key]) => key === view)[1]
  return (
    <div className={`hr-help-desk${id ? ' hd-has-selection' : ''}`} data-table-typography="preserve" aria-busy={loading}>
      <header className="hd-heading">
        <div><h1>HR Help Desk</h1><p><LockClosedIcon />Confidential: only HR staff, Super Administrators and the person who asked can read these</p></div>
        <div className="hd-heading-actions"><HelpDeskTabs current="requests" />
          <button type="button" className="hd-button" onClick={() => load()} disabled={loading}><ArrowPathIcon />Refresh</button></div>
      </header>
      {error && <div role="alert" className="hd-message hd-error">{error}<button type="button" className="hd-button" onClick={() => load()}>Retry</button></div>}
      {notice && <div role="status" className="hd-message hd-success">{notice}<button type="button" className="hd-icon" aria-label="Dismiss" onClick={() => setNotice('')}><XMarkIcon /></button></div>}
      <section className="hd-tiles" aria-label="HR enquiry summary">
        {TILES.map(([key, label, note, Icon]) => <button type="button" key={key} aria-pressed={view === key}
          className={`hd-tile${key === 'overdue' && counts?.overdue ? ' hd-tile-alert' : ''}`} onClick={() => choose(view === key ? 'action' : key)}>
          <span className="hd-tile-icon"><Icon /></span>
          <span><span className="hd-tile-label">{label}</span><strong>{counts ? counts[key] : '—'}</strong><small>{note}</small></span></button>)}
      </section>
      <div className="hd-workspace">
        <section className="hd-panel hd-list" aria-label="HR enquiries">
          <div className="hd-toolbar">
            <label className="hd-search"><MagnifyingGlassIcon aria-hidden="true" /><input type="search" aria-label="Search HR enquiries"
              placeholder="Search" title="Search by name, subject, message or ENQ number" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <select aria-label="Queue" value={view} onChange={event => choose(event.target.value)}>
              {HELP_DESK_VIEWS.map(([key, label]) => <option key={key} value={key}>{label}{counts ? ` (${counts[key]})` : ''}</option>)}</select>
            <button type="button" className="hd-button" aria-expanded={showFilters} onClick={() => setShowFilters(value => !value)}>
              <FunnelIcon />Filters{used ? ` (${used})` : ''}</button>
          </div>
          {showFilters && <div className="hd-filters">
            <Select label="Topic" value={filters.topic} onChange={filter('topic')} empty="All topics" options={[...HR_TOPICS, ['manpower', 'Man Power Request'], ['unspecified', 'Not specified']]} />
            <Select label="Status" value={filters.status} onChange={filter('status')} empty="All statuses" options={Object.entries(HELP_DESK_STATUSES).map(([key, [label]]) => [key, label])} />
            <Select label="Priority" value={filters.urgency} onChange={filter('urgency')} empty="All priorities" options={Object.entries(HELP_DESK_PRIORITIES)} />
            <Select label="Assigned to" value={filters.assigned_to} onChange={filter('assigned_to')} empty="Anyone"
              options={[['me', 'Me'], ['unassigned', 'Nobody'], ...(summary?.team || []).map(person => [String(person.id), person.name])]} />
            <Select label="Deadline" value={filters.overdue} onChange={filter('overdue')} empty="Any" options={[['1', 'Overdue only']]} />
            <Select label="Sort by" value={filters.sort || (view === 'action' ? 'due' : 'newest')} onChange={filter('sort')} options={SORTS} />
          </div>}
          <div className="hd-list-status"><span role="status">{loading && !list.results.length ? 'Loading…' : `${viewLabel} · ${list.count} ${list.count === 1 ? 'enquiry' : 'enquiries'}`}</span>
            {(used > 0 || filters.sort) && <button type="button" className="hd-link" onClick={clear}>Clear filters</button>}</div>
          <ul className="hd-rows" ref={rows} onKeyDown={moveInList}>
            {loading && !list.results.length && [1, 2, 3].map(key => <li key={key} className="hd-skeleton" aria-hidden="true"><i /><i /><i /></li>)}
            {list.results.map(row => <li key={row.id}><button type="button" data-id={row.id} aria-current={String(row.id) === id || undefined}
              className={`hd-row${row.is_overdue ? ' hd-row-late' : ''}`} onClick={() => navigate(`/hr/help-desk/${row.id}`)}>
              <span className="hd-row-top"><strong>{row.subject}</strong><Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge></span>
              <span className="hd-row-who">{row.name} · {row.hr_topic_label}</span>
              <span className="hd-row-meta"><span>{row.reference}</span>
                {['urgent', 'high'].includes(row.urgency) && <span className="hd-priority">{HELP_DESK_PRIORITIES[row.urgency]}</span>}
                <span className={row.is_overdue ? 'hd-late' : ''}>{dueText(row)}</span>
                <span>{row.assigned_to?.name || 'Unassigned'}</span>
                {row.attachment_count > 0 && <span><PaperClipIcon aria-label="Attachments" />{row.attachment_count}</span>}</span>
            </button></li>)}
          </ul>
          {!loading && !error && !list.results.length && <div className="hd-empty">{used || view !== 'action' ? <InboxIcon /> : <CheckCircleIcon />}
            <strong>{used ? 'No enquiries match these filters' : view === 'action' ? 'All caught up' : 'Nothing here'}</strong>
            <p>{used ? 'Change or clear the filters.' : view !== 'action' ? 'No HR enquiries are in this queue.' : counts?.open
              ? 'Every open enquiry is waiting for the employee.' : 'New HR enquiries raised in My Enquiries appear here.'}</p>
            {!used && view === 'action' && counts?.open > 0 && <button type="button" className="hd-link" onClick={() => choose('open')}>Show all open</button>}</div>}
          {pages > 1 && <nav className="hd-pagination" aria-label="Pages">
            <button type="button" className="hd-icon" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeftIcon /></button>
            Page {page} of {pages}
            <button type="button" className="hd-icon" aria-label="Next page" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}><ChevronRightIcon /></button></nav>}
        </section>
        <section className="hd-panel hd-detail" aria-label="Enquiry details">
          {id ? <EnquiryPanel key={id} id={id} drafts={drafts.current} summary={summary} userId={userId} onChanged={onChanged} onPassed={onPassed} />
            : <div className="hd-empty"><InboxIcon /><strong>Select an enquiry</strong><p>The conversation and actions open here.</p></div>}
        </section>
      </div>
    </div>
  )
}

function Select({ label, value, onChange, options, empty, disabled = false }) {
  return <label className="hd-field"><span>{label}</span><select value={value} onChange={onChange} disabled={disabled}>
    {empty !== undefined && <option value="">{empty}</option>}
    {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
}
Select.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.string, onChange: PropTypes.func.isRequired,
  options: PropTypes.array.isRequired, empty: PropTypes.string, disabled: PropTypes.bool }

function EnquiryPanel({ id, drafts, summary, userId, onChanged, onPassed }) {
  const navigate = useNavigate()
  const [enquiry, setEnquiry] = useState(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState(drafts[id]?.reply || '')
  const [internal, setInternal] = useState(drafts[id]?.internal || false)
  const [dialog, setDialog] = useState('')
  const version = useRef(0)
  const panel = useRef(null)
  const conversation = useRef(null)
  const messageCount = enquiry?.messages?.length
  // Keep an unsent reply when HR looks at another enquiry and comes back.
  useEffect(() => { drafts[id] = { reply, internal } }, [drafts, id, reply, internal])
  useEffect(() => { if (oneScreen()) { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'start' }) } }, [])

  const load = useCallback((silent = false) => {
    const current = ++version.current
    if (!silent) setError('')
    service.get(id).then(result => { if (current === version.current) setEnquiry(result) }).catch(failure => {
      if (current !== version.current) return
      const status = failure?.response?.status
      if (silent && status !== 404 && status !== 403) return
      setError(status === 404 ? 'This enquiry is no longer in the HR Help Desk. It may have been passed to another team.'
        : errorText(failure, 'This enquiry could not be loaded.'))
    })
  }, [id])
  useEffect(() => { load(); return () => { version.current += 1 } }, [load])
  useSilentRefresh(load)

  // Show the latest message when the conversation scrolls on its own (desktop).
  useEffect(() => { if (conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight }, [messageCount])

  const run = async (action, fallback = 'The change was not saved. Please retry.') => {
    version.current += 1 // a refresh already on its way must not overwrite this change
    setBusy(true); setActionError('')
    try {
      const result = await action()
      if (result?.messages) { setEnquiry(result); onChanged() }
      return result || true
    } catch (failure) { setActionError(errorText(failure, fallback)); return null }
    finally { setBusy(false) }
  }
  const update = changes => run(() => service.update(id, changes))
  const send = async () => {
    if (await run(() => service.reply(id, reply.trim(), internal), 'The message was not sent. Please retry.')) { setReply(''); setInternal(false) }
  }
  const download = file => run(async () => {
    const url = URL.createObjectURL(await service.attachment(id, file.id))
    const link = document.createElement('a')
    link.href = url; link.download = file.name
    document.body.appendChild(link); link.click(); link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'The attachment could not be downloaded.')

  const back = <button type="button" className="hd-back" onClick={() => navigate('/hr/help-desk')}><ArrowLeftIcon />All enquiries</button>
  if (error) return <div className="hd-detail-body" ref={panel} tabIndex={-1}>{back}<div role="alert" className="hd-message hd-error">{error}<button type="button" className="hd-button" onClick={() => load()}>Retry</button></div></div>
  if (!enquiry) return <div className="hd-detail-body" ref={panel} tabIndex={-1}>{back}<span role="status" className="sr-only">Loading enquiry…</span><div className="hd-skeleton" aria-hidden="true"><i /><i /><i /><i /></div></div>

  const closed = isCompleted(enquiry.status)
  const manpower = Boolean(enquiry.is_manpower)
  // While a Man Power Request is in its approval chain, the chain decides who holds it.
  const inApproval = Boolean(enquiry.awaiting_approval)
  const confirming = enquiry.status === 'pending_confirmation'
  const messages = conversationOf(enquiry)
  const team = summary?.team || []
  const canTake = team.some(person => person.id === userId) && enquiry.assigned_to?.id !== userId
  const assignees = team.map(person => [String(person.id), person.name])
  if (enquiry.assigned_to && !team.some(person => person.id === enquiry.assigned_to.id)) assignees.push([String(enquiry.assigned_to.id), enquiry.assigned_to.name])
  // The workflow sets the other states itself, so they are shown here but cannot be picked.
  const statuses = [['in_progress', 'In progress'], ['waiting_user', 'Waiting for employee'], ['spam', 'Spam']]
  if (!statuses.some(([key]) => key === enquiry.status)) statuses.unshift([enquiry.status, statusLabel(enquiry.status)])
  const employee = enquiry.employee
  const about = employee ? [employee.job_title, employee.department, employee.employee_id && `ID ${employee.employee_id}`].filter(Boolean) : []
  return <><div className="hd-detail-body" ref={panel} tabIndex={-1}>
    {back}
    <header className="hd-detail-heading">
      <div className="hd-detail-top"><div className="hd-row-meta"><span>{enquiry.reference}</span><Badge tone={statusTone(enquiry.status)}>{statusLabel(enquiry.status)}</Badge>
        <span className={enquiry.is_overdue ? 'hd-late' : ''}>{dueText(enquiry)}</span></div>
      {!closed && <div className="hd-detail-actions">
        {manpower && <button type="button" className="hd-button" onClick={() => navigate(`/requisition-approvals/${enquiry.id}`)}>Open approval</button>}
        {!manpower && <button type="button" className="hd-button" disabled={busy || confirming} onClick={() => setDialog('pass')}>Pass to another team</button>}
        <button type="button" className="hd-button hd-resolve" disabled={busy || confirming || inApproval} title={inApproval ? 'Available once the request is approved or rejected' : undefined} onClick={() => setDialog('resolve')}>Resolve</button></div>}</div>
      <h2>{enquiry.subject}</h2>
      <p className="hd-contact"><span><strong>{enquiry.name}</strong>{about.length > 0 && ` · ${about.join(' · ')}`}</span><a href={`mailto:${enquiry.email}`}>{enquiry.email}</a>{enquiry.phone && <a href={`tel:${enquiry.phone}`}>{enquiry.phone}</a>}</p>
    </header>
    {actionError && !dialog && <div role="alert" className="hd-message hd-error">{actionError}</div>}
    {manpower && <div className="hd-message hd-info"><ClockIcon /><span>{inApproval
      ? 'Man Power Request in its approval chain. The approver decides it on the approval page; HR follows it up here once it is decided.'
      : enquiry.approval_status === 'rejected'
        ? 'Man Power Request rejected. Follow it up with the employee and resolve it here.'
        : closed && enquiry.talent_opening
          ? `Man Power Request approved and moved to Talent Acquisition as "${enquiry.talent_opening.title}".`
          : 'Man Power Request approved. Move it to Talent Acquisition to start recruiting; this completes it here and tells the employee.'}</span>
      {enquiry.approval_status !== 'rejected' && (closed && enquiry.talent_opening
        ? <button type="button" className="hd-button" onClick={() => navigate(`/hr/talent-acquisition?opening=${enquiry.talent_opening.id}`)}>View in Talent Acquisition</button>
        : !closed && <button type="button" className="hd-button hd-resolve" disabled={busy || !enquiry.can_move_to_talent}
          title={enquiry.can_move_to_talent ? undefined : 'Available once every approver has approved the request'}
          onClick={async () => {
            const result = await run(() => service.moveToTalent(id), 'The request could not be moved to Talent Acquisition. Please retry.')
            if (result?.opening_id) { onChanged(); navigate(`/hr/talent-acquisition?opening=${result.opening_id}`) }
          }}>Move to Talent Acquisition</button>)}</div>}
    {manpower && enquiry.requisition && <dl className="hd-requisition">{[['Department / Division', enquiry.requisition.req_department], ['Position', enquiry.requisition.job_title],
      ['No. of positions', enquiry.requisition.num_positions], ['Hiring manager', enquiry.requisition.hiring_manager], ['Target joining', enquiry.requisition.target_join_date],
      ['Proposed package', enquiry.requisition.proposed_salary], ['Selected candidate', enquiry.requisition.candidate]]
      .filter(([, value]) => value).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>}
    <div className="hd-controls">
      <div><Select label="Assigned to" value={String(enquiry.assigned_to?.id || '')} empty="Unassigned" options={assignees}
        disabled={busy || closed || inApproval} onChange={event => update({ assigned_to: event.target.value ? Number(event.target.value) : null })} />
      {canTake && !closed && !inApproval && <button type="button" className="hd-link" disabled={busy} onClick={() => update({ assigned_to: userId })}>Assign to me</button>}</div>
      <Select label="Status" value={enquiry.status} options={statuses} disabled={busy || inApproval || (closed && enquiry.status !== 'spam')} onChange={event => update({ status: event.target.value })} />
      <Select label="Priority" value={enquiry.urgency} options={Object.entries(HELP_DESK_PRIORITIES)} disabled={busy || closed} onChange={event => update({ urgency: event.target.value })} />
      {manpower
        ? <Select label="Topic" value="manpower" options={[['manpower', 'Man Power Request']]} disabled onChange={() => {}} />
        : <Select label="Topic" value={enquiry.hr_topic || ''} empty={enquiry.hr_topic ? undefined : 'Not specified'} options={HR_TOPICS} disabled={busy || closed} onChange={event => event.target.value && update({ topic: event.target.value })} />}
    </div>
    {confirming && <div className="hd-message hd-info"><ClockIcon /><span>{enquiry.name} has been asked to confirm: “{enquiry.resolution_summary}”</span></div>}
    {closed && enquiry.resolution_summary && <div className="hd-message hd-success"><CheckCircleIcon /><span>{enquiry.resolution_summary}
      {enquiry.feedback && ` · Rated ${enquiry.feedback.rating}/5${enquiry.feedback.comment ? `: ${enquiry.feedback.comment}` : ''}`}</span></div>}
    <section className="hd-conversation" aria-label="Conversation" ref={conversation} tabIndex={0}>
      <div className="hd-background">
    {enquiry.other_enquiries?.length > 0 && <details className="hd-more"><summary>Other HR enquiries from {enquiry.name} ({enquiry.other_enquiries.length})</summary>
      <ul>{enquiry.other_enquiries.map(row => <li key={row.id}><button type="button" className="hd-link" onClick={() => navigate(`/hr/help-desk/${row.id}`)}>{row.reference} · {row.subject}</button><small>{statusLabel(row.status)}</small></li>)}</ul></details>}
    <details className="hd-more"><summary>History</summary><ul>{(enquiry.activities || []).map(activity => <li key={activity.id}>
      <span>{String(activity.action).replaceAll('_', ' ')}</span><small>{activity.actor?.name || 'RADAI'} · {when(activity.created_at)}</small></li>)}</ul></details>
      </div>
      <Message message={{ body: enquiry.message, sender_type: 'requester', created_at: enquiry.created_at }} name={enquiry.name} />
      {enquiry.attachments?.length > 0 && <div className="hd-attachments">{enquiry.attachments.map(file => <button type="button" key={file.id} disabled={busy} title={`Download ${file.name}`} onClick={() => download(file)}>
        <PaperClipIcon /><span>{file.name}</span></button>)}</div>}
      {messages.map(message => <Message key={message.id} message={message} name={message.author?.name || (message.sender_type === 'requester' ? enquiry.name : 'RADAI')} />)}
    </section>
  </div>
    {!closed && <form className={`hd-composer${internal ? ' hd-composer-note' : ''}`} onSubmit={event => { event.preventDefault(); send() }}>
      <div className="hd-composer-tabs" role="group" aria-label="Message type">
        <button type="button" aria-pressed={!internal} onClick={() => setInternal(false)}>Reply to employee</button>
        <button type="button" aria-pressed={internal} onClick={() => setInternal(true)}>Internal HR note</button></div>
      <div className="hd-composer-row"><textarea rows="2" aria-keyshortcuts="Control+Enter" aria-label={internal ? 'Internal HR note text' : 'Reply text'} value={reply} onChange={event => setReply(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !busy && reply.trim()) { event.preventDefault(); send() } }}
        disabled={confirming && !internal}
        placeholder={internal ? 'Only HR sees this note.' : confirming ? 'Waiting for the employee to confirm.' : `Write to ${enquiry.name}…`} />
        <button type="submit" className="hd-button hd-primary" title="Ctrl + Enter" disabled={busy || !reply.trim() || (confirming && !internal)}><PaperAirplaneIcon />{internal ? 'Save note' : 'Send reply'}</button></div>
    </form>}
    {dialog === 'resolve' && <ActionDialog title="Resolve enquiry" action="Ask employee to confirm" label="What was done?" busy={busy} error={actionError} onClose={() => { setDialog(''); setActionError('') }}
      hint={`${enquiry.name} sees this and either confirms it or reopens the enquiry.`}
      onSubmit={async text => { if (await run(() => service.resolve(id, text))) setDialog('') }} />}
    {dialog === 'pass' && <ActionDialog title="Pass to another team" action="Pass on" label="Why does it belong there?" busy={busy} error={actionError} onClose={() => { setDialog(''); setActionError('') }}
      teams={summary?.transfer_teams || []}
      hint="That team will see the request, its attachments and the replies to the employee. Internal HR notes stay with HR. The enquiry then leaves the HR Help Desk."
      onSubmit={async (text, chosen) => { const result = await run(() => service.pass(id, chosen, text)); if (result) onPassed(result) }} />}
  </>
}
EnquiryPanel.propTypes = { id: PropTypes.string.isRequired, drafts: PropTypes.object.isRequired, summary: PropTypes.object, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChanged: PropTypes.func.isRequired, onPassed: PropTypes.func.isRequired }

function Message({ message, name }) {
  const kind = message.is_internal ? 'note' : message.sender_type === 'requester' ? 'employee' : 'hr'
  return <article className={`hd-bubble hd-bubble-${kind}`}><header><strong>{name}</strong>{message.is_internal && <span>Internal HR note</span>}<time>{when(message.created_at)}</time></header><p>{message.body}</p></article>
}
Message.propTypes = { message: PropTypes.object.isRequired, name: PropTypes.string }

function ActionDialog({ title, label, hint, action, teams, busy, error, onClose, onSubmit }) {
  const ref = useRef(null)
  const [text, setText] = useState('')
  const [team, setTeam] = useState('')
  useEffect(() => { ref.current.showModal() }, [])
  return <dialog ref={ref} className="hd-dialog" aria-labelledby="hd-dialog-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <form onSubmit={event => { event.preventDefault(); onSubmit(text.trim(), team) }}>
      <header><h2 id="hd-dialog-title">{title}</h2><button type="button" className="hd-icon" aria-label="Close dialog" onClick={onClose}><XMarkIcon /></button></header>
      <p>{hint}</p>
      {teams && <label className="hd-field"><span>Team</span><select required value={team} onChange={event => setTeam(event.target.value)}><option value="">Choose a team</option>
        {teams.map(({ value, label: name }) => <option key={value} value={value}>{name}</option>)}</select></label>}
      <label className="hd-field"><span>{label}</span><textarea required rows="4" value={text} onChange={event => setText(event.target.value)} /></label>
      {error && <div role="alert" className="hd-message hd-error">{error}</div>}
      <footer><button type="button" className="hd-button" onClick={onClose}>Cancel</button>
        <button type="submit" className="hd-button hd-primary" disabled={busy || !text.trim() || Boolean(teams && !team)}>{action}</button></footer>
    </form></dialog>
}
ActionDialog.propTypes = { title: PropTypes.string.isRequired, label: PropTypes.string.isRequired, hint: PropTypes.string, action: PropTypes.string.isRequired,
  teams: PropTypes.array, busy: PropTypes.bool, error: PropTypes.string, onClose: PropTypes.func.isRequired, onSubmit: PropTypes.func.isRequired }
