import { useEffect, useId, useState } from 'react'
import PropTypes from 'prop-types'
import salesService from '../../../services/sales.service'

// Create Project → optional "Start from opportunity": Sales opportunities from the proposal stage onward
// that have no project yet. Same look as SharedRecordTargetSelector.
const title = item => [item.code, item.label].filter(Boolean).join(' · ')
const failure = error => error?.response?.status === 403
  ? 'You need Sales opportunity access to start from an opportunity.'
  : 'Opportunities could not be loaded.'

export default function OpportunitySourceSelector({ value, onChange, disabled = false }) {
  const id = useId()
  const [search, setSearch] = useState(''), [term, setTerm] = useState(''), [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [data, setData] = useState(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(''); setData(null)
    salesService.getProjectCandidates(term, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setData(result) })
      .catch(problem => { if (!controller.signal.aborted) setError(failure(problem)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [term, revision])
  const results = data?.results || []
  const options = value && !results.some(item => item.id === value.id) ? [value, ...results] : results
  const pending = loading || search.trim() !== term
  return <fieldset className="shared-target" style={{ margin: 0 }} disabled={disabled}>
    <legend>Start from opportunity (optional)</legend>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
      <div>
        <label htmlFor={`${id}-search`}>Search opportunities</label>
        <input id={`${id}-search`} type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, code or client" />
      </div>
      <div>
        <label htmlFor={`${id}-choice`}>Opportunity</label>
        <select id={`${id}-choice`} value={value?.id ?? ''} disabled={disabled || pending || Boolean(error)} onChange={event => onChange(options.find(item => item.id === event.target.value) || null)}>
          <option value="">No opportunity: enter the project by hand</option>
          {options.map(item => <option key={item.id} value={item.id}>{title(item)}</option>)}
        </select>
      </div>
    </div>
    {value ? <p role="status">Linked to {value.code} · {value.stage_label} (pre-award). Empty fields are filled from it; the client follows the opportunity.</p>
      : pending ? <p role="status">Loading opportunities…</p>
        : error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setRevision(current => current + 1)}>Retry</button></div>
          : <p>{data?.has_more ? 'More matches available. Narrow your search.' : results.length ? 'Opportunities from the proposal stage onward without a project.' : 'No open opportunity without a project.'}</p>}
  </fieldset>
}

OpportunitySourceSelector.propTypes = {
  value: PropTypes.object, onChange: PropTypes.func.isRequired, disabled: PropTypes.bool,
}
