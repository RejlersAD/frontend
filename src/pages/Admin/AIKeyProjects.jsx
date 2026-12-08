import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AlertTriangle, CheckCircle2, Loader2, Search, X } from 'lucide-react'
import * as Budget from '../../services/aiBudget.service'

const PROVIDERS = { anthropic: 'Anthropic Claude', openai: 'OpenAI', gemini: 'Google Gemini' }
const ACTIVE = new Set(['planning', 'active', 'in_progress', 'on_hold'])
// Quick filters: what an administrator usually needs when deciding which projects a key should serve.
const FILTERS = [
  ['all', 'All'], ['selected', 'Selected'], ['active', 'Active projects'], ['budget', 'With a budget'],
  ['pressure', 'Near limit / used up'], ['other', 'On another key'], ['used', 'Used AI this month'],
]
const ago = value => {
  if (!value) return 'never'
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

/** Administrators: use a provider key for every project, or only for chosen projects (with decision support). */
export default function AIKeyProjects({ credential, assigned, onSaved, onClose }) {
  const ref = useRef(null)
  const [data, setData] = useState(null)
  const [chosen, setChosen] = useState(() => new Set(assigned.map(row => row.id)))
  const [mode, setMode] = useState(assigned.length ? 'some' : 'all')
  const [search, setSearch] = useState(''), [filter, setFilter] = useState(assigned.length ? 'selected' : 'all'), [client, setClient] = useState('')
  const [reason, setReason] = useState(''), [confirmMove, setConfirmMove] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')

  useEffect(() => {
    const node = ref.current, opener = document.activeElement
    node.showModal()
    return () => { node.close(); if (opener?.isConnected) opener.focus() }
  }, [])
  useEffect(() => { Budget.getKeyCandidates(credential.id).then(setData).catch(reason2 => setError(Budget.budgetError(reason2))) }, [credential.id])

  const projects = useMemo(() => data?.projects || [], [data])
  const clients = useMemo(() => [...new Set(projects.map(row => row.client).filter(Boolean))].sort(), [projects])
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return projects.filter(row => (!needle || `${row.code} ${row.name} ${row.client} ${(row.ai_projects || []).join(' ')}`.toLowerCase().includes(needle))
      && (!client || row.client === client)
      && (filter === 'all' || (filter === 'selected' && chosen.has(row.id)) || (filter === 'active' && ACTIVE.has(row.status))
        || (filter === 'budget' && row.budget_state !== 'no_budget') || (filter === 'pressure' && ['warning', 'exhausted'].includes(row.budget_state))
        || (filter === 'other' && row.other_key) || (filter === 'used' && row.ai_calls_month > 0)))
  }, [projects, search, client, filter, chosen])
  const picked = projects.filter(row => chosen.has(row.id))
  const moving = mode === 'some' ? picked.filter(row => row.other_key) : []
  const leaving = projects.filter(row => row.assigned && (mode === 'all' || !chosen.has(row.id)))
  const toggle = id => setChosen(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const selectShown = on => setChosen(previous => { const next = new Set(previous); shown.forEach(row => (on ? next.add(row.id) : next.delete(row.id))); return next })

  const submit = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      onSaved(await Budget.setDedicatedKey(credential.id, mode === 'all' ? [] : [...chosen], reason.trim(), moving.length > 0 && confirmMove))
    } catch (reason2) { setError(Budget.budgetError(reason2)); setBusy(false) }
  }
  const key = data?.credential
  const canSave = !busy && reason.trim().length >= 5 && (mode === 'all' || chosen.size > 0) && !(moving.length && !confirmMove) && !(mode === 'some' && key?.is_platform)

  return <dialog ref={ref} className="aik-dialog aib-dialog aib-wide" aria-label={`Projects for ${credential.label}`} onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <header><h2>Which projects use “{credential.label}”?</h2><button type="button" className="aik-icon" aria-label="Close" disabled={busy} onClick={onClose}><X size={20} /></button></header>
    <form onSubmit={submit}>
      {key && <div className="aib-keyfacts">
        <span><strong>{PROVIDERS[key.provider] || key.provider}</strong></span>
        <span className={`aik-badge ${key.enabled ? 'aik-ready' : ''}`}>{key.enabled ? 'Enabled' : 'Disabled'}</span>
        {key.is_platform && <span className="aik-badge aib-key-scope">Platform default</span>}
        <span className="aib-muted">Last test: {key.last_test_status || 'not tested'}{key.last_tested_at ? ` · ${ago(key.last_tested_at)}` : ''}</span>
      </div>}
      <p>A key restricted to projects is used only for their AI work (e.g. a client-funded key); other projects keep the platform key. A project can have one project key per provider. The list shows your RADAI Intelligence projects that have a project number.</p>
      {key?.is_platform && <div className="aik-message aik-warning" role="note"><AlertTriangle size={16} /><div>
        <strong>&ldquo;{credential.label}&rdquo; is the platform default for {PROVIDERS[key.provider] || key.provider}</strong>, so every project uses it. It can only serve selected projects once another {PROVIDERS[key.provider] || key.provider} key is the default; otherwise all other projects would lose {PROVIDERS[key.provider] || key.provider}.
        <ol className="aib-steps"><li>Add API key: add a second {PROVIDERS[key.provider] || key.provider} key (for example the company key).</li><li>In the {PROVIDERS[key.provider] || key.provider} card, open Provider settings and select the new key.</li><li>Come back here and choose Only selected projects.</li></ol>
      </div></div>}
      {error && <p role="alert" className="aik-message aik-warning">{error}</p>}
      <fieldset disabled={busy}>
        <div className="aib-modes">
          <label className="aik-check"><input type="radio" name="aik-scope" checked={mode === 'all'} onChange={() => setMode('all')} /> All projects (platform key)</label>
          <label className="aik-check" title={key?.is_platform ? 'Not available for the platform default key: make another key the default first.' : undefined}><input type="radio" name="aik-scope" checked={mode === 'some'} onChange={() => setMode('some')} disabled={!key || key.is_platform} aria-describedby={key?.is_platform ? 'aik-scope-locked' : undefined} /> Only selected projects</label>
        </div>
        {!key && !error && <small className="aib-locked"><Loader2 size={12} className="aik-spin" /> Checking this key…</small>}
        {key?.is_platform && <small id="aik-scope-locked" className="aib-locked">Locked: this key is the platform default (see above).</small>}
        {mode === 'some' && <>
          <div className="aib-pick-tools">
            <label className="aib-search"><Search size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search number, name or client" aria-label="Search projects" /></label>
            {clients.length > 0 && <select value={client} onChange={e => setClient(e.target.value)} aria-label="Client"><option value="">All clients</option>{clients.map(name => <option key={name} value={name}>{name}</option>)}</select>}
          </div>
          <div className="aib-chips" role="group" aria-label="Show">{FILTERS.map(([value, text]) => <button key={value} type="button" className={filter === value ? 'aib-chip-on' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{text}</button>)}</div>
          <div className="aib-pick-head"><span>{shown.length} shown · {chosen.size} selected</span><span><button type="button" onClick={() => selectShown(true)}>Select all shown</button> · <button type="button" onClick={() => selectShown(false)}>Clear shown</button></span></div>
          {!data && !error ? <p className="aib-muted"><Loader2 size={14} className="aik-spin" /> Loading projects…</p> : <div className="aib-pick aib-pick-rich" role="group" aria-label="Projects">{shown.map(row => {
            const [budgetLabel, tone] = Budget.BUDGET_STATES[row.budget_state] || [row.budget_state, '']
            return <label key={row.id} className={`aib-project ${chosen.has(row.id) ? 'aib-project-on' : ''}`}>
              <input type="checkbox" checked={chosen.has(row.id)} onChange={() => toggle(row.id)} />
              <span className="aib-project-main"><strong>{row.code}</strong> {row.name}<small>{[row.ai_projects?.length ? row.ai_projects.join(', ') : 'Not in RADAI Intelligence', row.client, row.status?.replace('_', ' ')].filter(Boolean).join(' · ')}</small></span>
              <span className="aib-project-facts">
                <span className={`aik-badge ${tone}`}>{budgetLabel}{row.remaining_usd !== null && row.budget_state !== 'no_budget' ? ` · ${Budget.usd(row.remaining_usd)} left` : ''}</span>
                <small>{row.ai_calls_month ? `${row.ai_calls_month} AI calls · ${Budget.usd(row.spent_month_usd)} this month` : `Last AI use ${ago(row.last_ai_use)}`}</small>
                {row.other_key && <small className="aib-warn-text">On “{row.other_key.label}”</small>}
              </span>
            </label>
          })}{!shown.length && <p className="aib-muted">{projects.length ? 'No projects match.' : 'No RADAI Intelligence project is linked to a project number yet.'}</p>}</div>}
        </>}
        <div className="aib-impact" aria-live="polite">
          <CheckCircle2 size={15} />
          <span>{mode === 'all'
            ? `This key becomes available to all projects through the platform settings${leaving.length ? `; ${leaving.length} project${leaving.length === 1 ? '' : 's'} stop using it as their project key` : ''}.`
            : `${chosen.size} project${chosen.size === 1 ? '' : 's'} will use this key for ${PROVIDERS[key?.provider] || 'this provider'}${moving.length ? `, ${moving.length} moving from another key` : ''}${leaving.length ? `; ${leaving.length} go back to the platform key` : ''}.`}</span>
        </div>
        {moving.length > 0 && <label className="aik-check aib-confirm"><input type="checkbox" checked={confirmMove} onChange={e => setConfirmMove(e.target.checked)} /> Move {moving.map(row => row.code).join(', ')} from their current key to this one</label>}
        <label>Reason (required, kept in the audit log)<input required minLength={5} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Client ADNOC funds AI for these projects" /></label>
      </fieldset>
      <footer><button type="button" className="aik-button" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="aik-button aik-primary" disabled={!canSave}>{busy && <Loader2 size={16} className="aik-spin" />}Save</button></footer>
    </form>
  </dialog>
}

AIKeyProjects.propTypes = {
  credential: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, label: PropTypes.string }).isRequired,
  assigned: PropTypes.arrayOf(PropTypes.object).isRequired,
  onSaved: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired,
}
