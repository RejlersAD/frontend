/** UAE pay: one tab per option that the server has switched on. */
import { useState } from 'react'
import PropTypes from 'prop-types'
import { MONTH_NAMES } from '../../../../config/payrollEngine.config'
import PayOptionsPanel from './PayOptionsPanel'
import SalaryAdvancesPanel from './SalaryAdvancesPanel'
import CompanyCostsPanel from './CompanyCostsPanel'
import EmiratisationPanel from './EmiratisationPanel'
import WorkFromHomePanel from './WorkFromHomePanel'

const OWN_SCREENS = { 'salary-advance': SalaryAdvancesPanel, 'company-costs': CompanyCostsPanel, emiratisation: EmiratisationPanel, 'work-from-home': WorkFromHomePanel }
const NO_MONTH = ['salary-advance', 'work-from-home'] // screens with their own dates
const FIELD = 'rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm'
const now = new Date()

export default function UaePayPanel({ options, onOpenRun }) {
  const [option, setOption] = useState(options[0].key)
  const [period, setPeriod] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 })
  const Screen = OWN_SCREENS[option] || PayOptionsPanel

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="UAE pay option">
          {options.map(({ key, title }) => (
            <button key={key} type="button" aria-pressed={key === option} onClick={() => setOption(key)}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium ${key === option
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-transparent text-slate-600 hover:bg-slate-50'}`}>
              {title}
            </button>
          ))}
        </div>
        {!NO_MONTH.includes(option) && (
          <div className="flex gap-2">
            <select aria-label="Month" className={FIELD} value={period.month}
              onChange={(e) => setPeriod({ ...period, month: Number(e.target.value) })}>
              {MONTH_NAMES.map((name, i) => name && <option key={name} value={i}>{name}</option>)}
            </select>
            <select aria-label="Year" className={FIELD} value={period.year}
              onChange={(e) => setPeriod({ ...period, year: Number(e.target.value) })}>
              {[-1, 0, 1].map((d) => now.getFullYear() + d).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        )}
      </div>
      {/* A new option or month starts with a clean screen */}
      <Screen key={`${option}-${period.year}-${period.month}`} option={option} period={period} onOpenRun={onOpenRun} />
    </section>
  )
}

UaePayPanel.propTypes = {
  options: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string.isRequired, title: PropTypes.string.isRequired })).isRequired,
  onOpenRun: PropTypes.func.isRequired,
}
