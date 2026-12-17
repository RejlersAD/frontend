/** HR sets the UAE skill level of each job, one person or one job title at a time. */
import { useState } from 'react'
import PropTypes from 'prop-types'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { payrollError } from '../../../../utils/payrollError'

// Read from the employee's profile: Documents, or the Career Profile when there is no file
const CERTIFICATE = {
  verified: ['Verified', 'text-emerald-700'],
  waiting: ['Waiting for HR check', 'text-amber-700'],
  listed: ['Named in profile, no file', 'text-slate-600'],
}

export default function SkillLevels({ people, levels, onSaved }) {
  const [changes, setChanges] = useState({})
  const [sameTitle, setSameTitle] = useState(true)
  const [onlyMissing, setOnlyMissing] = useState(people.some((p) => p.skill_level === null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const change = (person, value) => {
    const level = value ? Number(value) : null
    const group = sameTitle && person.job_title ? people.filter((p) => p.job_title === person.job_title) : [person]
    const next = { ...changes }
    group.forEach((p) => {
      if (p.skill_level === level) delete next[p.employee_no]
      // Choosing for a whole title fills gaps; it does not replace a level saved for someone else.
      else if (p === person || p.skill_level === null) next[p.employee_no] = level
    })
    setChanges(next)
  }
  const save = async () => {
    setBusy(true)
    setError('')
    try { await payrollEngineService.saveSkillLevels(changes); onSaved() } catch (e) { setError(payrollError(e)); setBusy(false) }
  }

  const count = Object.keys(changes).length
  const rows = people.filter((p) => !onlyMissing || p.skill_level === null)
    .sort((a, b) => a.job_title.localeCompare(b.job_title) || a.employee_name.localeCompare(b.employee_name))

  return (
    <div className="mt-4 rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={sameTitle} onChange={(e) => setSameTitle(e.target.checked)} />Also fill in the same job title
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />Show only missing
        </label>
        <button type="button" onClick={save} disabled={busy || count === 0}
          className="ml-auto rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
          {busy ? 'Saving…' : `Save ${count} ${count === 1 ? 'change' : 'changes'}`}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {rows.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Everyone has a skill level.</p>}
      {rows.length > 0 && (
        <div className="mt-3 max-h-96 overflow-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="sticky top-0 bg-white text-xs text-slate-500">
              <tr><th className="px-2 py-2">Job title</th><th className="px-2 py-2">Employee</th><th className="px-2 py-2">Certificate</th><th className="px-2 py-2">Skill level</th></tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const changed = p.employee_no in changes
                const [certificate, tone] = CERTIFICATE[p.certificate] || ['None', 'text-slate-500']
                return (
                  <tr key={p.employee_no} className="border-t border-slate-100">
                    <td className="px-2 py-2">{p.job_title || <span className="text-amber-700">No job title</span>}</td>
                    <td className="px-2 py-2">{p.employee_name} <span className="text-xs text-slate-500">{p.employee_no}</span></td>
                    <td className={`px-2 py-2 ${tone}`}>{certificate}</td>
                    <td className="px-2 py-2">
                      <select aria-label={`Skill level for ${p.employee_name}`} disabled={busy} onChange={(e) => change(p, e.target.value)}
                        value={(changed ? changes[p.employee_no] : p.skill_level) ?? ''}
                        className={`w-full max-w-xs rounded-md border px-2 py-1 text-sm ${changed ? 'border-indigo-400 bg-indigo-50' : 'border-slate-300 bg-white'}`}>
                        <option value="">Not set</option>
                        {levels.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

SkillLevels.propTypes = {
  people: PropTypes.arrayOf(PropTypes.object).isRequired,
  levels: PropTypes.arrayOf(PropTypes.object).isRequired,
  onSaved: PropTypes.func.isRequired,
}
