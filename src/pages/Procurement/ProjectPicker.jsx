import { useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { ChevronDownIcon } from '@heroicons/react/24/outline'

const SEARCH_FROM = 8

/** Chooses which projects, suppliers or services a section lists. Nothing chosen means all of them. */
export default function ProjectPicker({ noun, plural, options, chosen, onChange }) {
  const [open, setOpen] = useState(false), [search, setSearch] = useState('')
  const root = useRef(null), trigger = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false) }
    const escape = event => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() } }
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  const text = search.trim().toLowerCase()
  const shown = options.filter(option => !text || `${option.label} ${option.name || ''}`.toLowerCase().includes(text))
  const toggle = key => onChange(chosen.includes(key) ? chosen.filter(item => item !== key) : [...chosen, key])
  const summary = !chosen.length ? `All ${plural}` : chosen.length === 1 ? options.find(option => option.key === chosen[0])?.label || `1 ${noun}` : `${chosen.length} ${plural}`

  return <div className="proc-picker" ref={root}>
    <button type="button" ref={trigger} className="proc-picker-trigger" aria-expanded={open} aria-label={`Showing: ${summary}`} onClick={() => { setSearch(''); setOpen(value => !value) }}><span>{summary}</span><ChevronDownIcon aria-hidden="true" /></button>
    {open && <div className="proc-picker-panel" role="group" aria-label={`Choose ${plural}`}>
      {options.length >= SEARCH_FROM && <input type="search" aria-label={`Search ${plural}`} placeholder={`Search ${plural}`} value={search} onChange={event => setSearch(event.target.value)} />}
      <ul>{shown.map(option => <li key={option.key}><label title={option.name || undefined}><input type="checkbox" checked={chosen.includes(option.key)} onChange={() => toggle(option.key)} /><span>{option.label}{option.name && option.name !== option.label && <small>{option.name}</small>}</span></label></li>)}</ul>
      {!shown.length && <p>{options.length ? `No ${noun} matches.` : `No ${noun} has an issued PO here.`}</p>}
      <button type="button" className="proc-overview-text-link" disabled={!chosen.length} onClick={() => onChange([])}>Show all {plural}</button>
    </div>}
  </div>
}
ProjectPicker.propTypes = { noun: PropTypes.string.isRequired, plural: PropTypes.string.isRequired, options: PropTypes.array.isRequired, chosen: PropTypes.array.isRequired, onChange: PropTypes.func.isRequired }
