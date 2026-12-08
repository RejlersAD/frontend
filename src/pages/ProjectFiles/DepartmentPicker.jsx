import PropTypes from 'prop-types'
import { PROJECT_FILES_TEXT as TEXT, SOURCE_DRAWINGS_DEPARTMENT } from '../../config/projectFiles.config'

const title = name => name.replace(/^[\d.]+\s*/, '')

/** Departments named in a project's own words: "Piping stress review" -> ['5.3 Piping']. A suggestion only. */
export function suggestDepartments(text, departments) {
  const words = new Set((text || '').toLocaleLowerCase().split(/[^\p{L}]+/u))
  return departments.filter(row => words.has(title(row.name).toLocaleLowerCase().split(/[^\p{L}]+/u)[0])).map(row => row.name)
}

/** Which departments (disciplines) get folders. `value` is a list of names from the Project Setup Standard. */
export default function DepartmentPicker({ departments, value, onChange, commonFolders = null, suggestion = [], disabled = false }) {
  const all = departments.map(row => row.name)
  const pick = names => onChange(all.filter(name => names.includes(name)))
  const every = value.length === all.length
  const total = commonFolders === null ? null : commonFolders + departments.filter(row => value.includes(row.name)).reduce((sum, row) => sum + row.folders, 0)
  const suggested = suggestion.length > 0 && suggestion.length < all.length && suggestion.join() !== value.join()
  return <fieldset className="pf-departments" disabled={disabled}>
    <legend>{TEXT.departmentsTitle}</legend>
    <div className="pf-departments-quick">
      <button type="button" className="pf-link" disabled={every} onClick={() => pick(all)}>Select all</button>
      <button type="button" className="pf-link" disabled={!value.length} onClick={() => pick([])}>Clear</button>
      {suggested && <button type="button" className="pf-chip" title="Suggested from the project's name" onClick={() => pick(suggestion)}>Only {suggestion.map(title).join(', ')}</button>}
      <span className="pf-muted" role="status">{every ? 'All departments' : `${value.length} of ${all.length}`}{total === null ? '' : ` · ${total} folders`}</span>
    </div>
    <div className="pf-departments-grid">
      {departments.map(row => <label key={row.name} className={value.includes(row.name) ? 'pf-active' : ''}>
        <input type="checkbox" checked={value.includes(row.name)} onChange={event => pick(event.target.checked ? [...value, row.name] : value.filter(name => name !== row.name))} />
        <span>{row.name}{row.files > 0 && <small>{row.files} file{row.files === 1 ? '' : 's'}</small>}</span>
      </label>)}
    </div>
    {!value.length ? <p className="pf-error">Choose at least one department.</p>
      : all.some(name => title(name) === SOURCE_DRAWINGS_DEPARTMENT) && !value.some(name => title(name) === SOURCE_DRAWINGS_DEPARTMENT) && <p className="pf-muted pf-small">{TEXT.departmentsNoProcess}</p>}
  </fieldset>
}

DepartmentPicker.propTypes = {
  departments: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string.isRequired, folders: PropTypes.number, files: PropTypes.number })).isRequired,
  value: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
  commonFolders: PropTypes.number,
  suggestion: PropTypes.arrayOf(PropTypes.string),
  disabled: PropTypes.bool,
}
