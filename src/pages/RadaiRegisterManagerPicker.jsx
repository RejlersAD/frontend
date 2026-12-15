import { useId, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { X } from 'lucide-react'
import { getAIRegisterManagers } from '../services/radaiIntelligence.service'

// The register's Project Manager, chosen from active RADAI users whose position allows it (the server applies the same
// rule). It names the person only; access comes from the project team. Names typed in earlier stay until replaced.
export default function RadaiRegisterManagerPicker({ projectId, info, editable, busy, muted, onChoose }) {
  const id = useId()
  const input = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [people, setPeople] = useState(null)
  const [positions, setPositions] = useState([])
  const [error, setError] = useState('')

  const saved = info.typed_project_manager || ''
  const person = info.project_manager_user
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = (people || []).filter(item => {
    const text = `${item.name} ${item.email} ${item.position} ${item.department}`.toLowerCase()
    return words.every(word => text.includes(word))
  })

  const load = () => {
    setError('')
    getAIRegisterManagers(projectId)
      .then(result => { setPeople(result.results); setPositions(result.positions || []) })
      .catch(err => { setPeople(null); setError(err?.response?.data?.detail || 'The list of people could not be loaded.') })
  }
  const show = () => { if (open) return; setQuery(''); setActive(0); setOpen(true); load() }
  const close = () => { setOpen(false); setQuery('') }
  const choose = item => { close(); if (item.user_id !== person?.user_id) onChoose(item.user_id) }
  const move = step => {
    if (!matches.length) return
    const next = (active + step + matches.length) % matches.length
    setActive(next)
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }
  const onKeyDown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (open) move(event.key === 'ArrowDown' ? 1 : -1)
      else show()
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      if (matches[active]) choose(matches[active])
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); close()
    }
  }

  const note = saved && !person
    ? 'Not matched to an active RADAI user who can be chosen here. The name is kept until you replace it.'
    : person?.position || ''
  if (!editable) {
    return <span className="flex items-center gap-2"><span className={`whitespace-nowrap ${muted}`}>Project Manager</span><strong>{saved || '—'}</strong></span>
  }
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    <label htmlFor={id} className={`whitespace-nowrap ${muted}`}>Project Manager</label>
    <div className="relative w-64 max-w-full" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close() }}>
      <input ref={input} id={id} role="combobox" autoComplete="off" className="rd-input w-full !py-1 !pr-8" disabled={busy}
        aria-autocomplete="list" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && matches[active] ? `${id}-${active}` : undefined} aria-describedby={`${id}-note`}
        value={open ? query : saved} placeholder={saved && open ? saved : 'Search RADAI users'}
        onFocus={show} onClick={show} onKeyDown={onKeyDown}
        onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true) }} />
      {saved && !open && <button type="button" disabled={busy} aria-label="Clear Project Manager" title="Clear"
        className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 ${muted}`} onClick={() => onChoose(null)}><X size={14} /></button>}
      {open && <div className="absolute left-0 top-full z-30 mt-1 w-80 max-w-[85vw] rounded-lg border border-[var(--rd-border-soft)] bg-[var(--rd-surface)] p-1 shadow-lg">
        <ul id={`${id}-list`} role="listbox" aria-label="People who can be Project Manager" className="max-h-64 overflow-auto">
          {matches.map((item, index) => <li key={item.user_id} id={`${id}-${index}`} role="option" aria-selected={item.user_id === person?.user_id}
            className={`cursor-pointer rounded-md px-2 py-1.5 ${index === active ? 'bg-[var(--rd-surface-subtle)]' : ''}`}
            onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => { choose(item); input.current?.blur() }}>
            <div className="truncate font-medium">{item.name}</div>
            <div className={`truncate text-xs ${muted}`}>{[item.position, item.email].filter(Boolean).join(' · ')}</div>
          </li>)}
        </ul>
        {error ? <p className="px-2 py-1.5 text-xs text-[var(--rd-danger)]" role="alert">{error} <button type="button" className="underline" onClick={load}>Try again</button></p>
          : (!people || !matches.length) && <p className={`px-2 py-1.5 text-xs ${muted}`} role="status">{!people ? 'Loading people…'
            : people.length ? 'No one in the list matches.' : `No active RADAI user has the position ${positions.join(' or ')}.`}</p>}
      </div>}
    </div>
    <span id={`${id}-note`} className={`max-w-md text-xs ${saved && !person ? 'text-amber-700 dark:text-amber-300' : muted}`}>{note}</span>
  </div>
}

RadaiRegisterManagerPicker.propTypes = {
  projectId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  info: PropTypes.object.isRequired,
  editable: PropTypes.bool,
  busy: PropTypes.bool,
  muted: PropTypes.string,
  onChoose: PropTypes.func.isRequired,
}
