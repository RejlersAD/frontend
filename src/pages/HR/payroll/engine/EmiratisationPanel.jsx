/** Share of UAE nationals on payroll and in skilled jobs: company, business units and the last six months. */
import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { payrollError } from '../../../../utils/payrollError'
import SkillLevels from './SkillLevels'

const ALL = [['total', 'People'], ['nationals', 'UAE nationals'], ['percent', 'Share']]
const SKILLED = [['skilled', 'Skilled people'], ['skilled_nationals', 'Skilled UAE nationals'], ['skilled_percent', 'Skilled share']]

function CountTable({ title, rows, columns }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs text-slate-500">
          <tr>
            <th className="px-2 py-2">{title}</th>
            {columns.map(([key, label]) => <th key={key} className="px-2 py-2 text-right">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-slate-100 tabular-nums">
              <td className="px-2 py-2">{row.name}</td>
              {columns.map(([key]) => (
                <td key={key} className="px-2 py-2 text-right">{row[key]}{key.endsWith('percent') && '%'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

CountTable.propTypes = {
  title: PropTypes.string.isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  columns: PropTypes.arrayOf(PropTypes.array).isRequired,
}

export default function EmiratisationPanel({ period }) {
  const [report, setReport] = useState(null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (isCurrent = () => true) => {
    try {
      const data = await payrollEngineService.getPayOption('emiratisation', period)
      if (isCurrent()) setReport(data)
    } catch (e) { if (isCurrent()) setError(payrollError(e)) }
  }, [period])
  useEffect(() => {
    let current = true
    load(() => current)
    return () => { current = false }
  }, [load])

  if (error) return <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
  if (!report) return <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
  const { company } = report
  return (
    <>
      <p className="mt-3 max-w-4xl text-sm text-slate-600">{report.explanation}</p>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-slate-800">
            {company.skilled_nationals} of {company.skilled} skilled people are UAE nationals ({company.skilled_percent}%)
          </p>
          <p className="text-sm text-slate-600">All jobs: {company.nationals} of {company.total} ({company.percent}%)</p>
          {company.no_level > 0 && <p className="text-sm text-amber-700">{company.no_level} people have no skill level, so the skilled figure is not complete.</p>}
          {company.skilled_unverified > 0 && <p className="text-sm text-amber-700">{company.skilled_unverified} skilled people have no verified certificate. They can add it in My Profile, under Documents.</p>}
          {company.unknown > 0 && <p className="text-sm text-amber-700">{company.unknown} people have no nationality group.</p>}
        </div>
        {report.can_edit && (
          <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Set skill levels</button>
        )}
      </div>
      {/* A saved list starts again from the new levels */}
      {editing && (
        <SkillLevels key={report.people.map((p) => p.skill_level).join()} people={report.people} levels={report.levels} onSaved={() => load()} />
      )}
      <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <CountTable title="Business unit" rows={report.units} columns={[...ALL, ...SKILLED]} />
        <CountTable title="Month, all jobs" rows={report.trend.map((row) => ({ ...row, name: row.month }))} columns={ALL} />
      </div>
    </>
  )
}

EmiratisationPanel.propTypes = { period: PropTypes.shape({ year: PropTypes.number, month: PropTypes.number }).isRequired }
