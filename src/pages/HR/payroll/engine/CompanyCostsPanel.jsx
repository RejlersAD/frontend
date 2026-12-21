/** Monthly company cost per person, with amounts to set aside. Read-only; payslips never change. */
import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import payrollEngineService, { downloadBlob } from '../../../../services/payrollEngine.service'
import { formatCurrency } from '../../../../config/payrollEngine.config'
import { payrollError } from '../../../../utils/payrollError'
import CompanyCostItems from './CompanyCostItems'

export default function CompanyCostsPanel({ period }) {
  const [rate, setRate] = useState('')
  const [query, setQuery] = useState({})
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [showItems, setShowItems] = useState(false)

  useEffect(() => {
    let current = true
    setReport(null)
    setError('')
    payrollEngineService.getPayOption('company-costs', { ...period, ...query })
      .then((data) => { if (current) setReport(data) })
      .catch((e) => { if (current) setError(payrollError(e)) })
    return () => { current = false }
  }, [period, query])

  const download = async () => {
    try {
      const blob = await payrollEngineService.downloadCompanyCosts({ ...period, ...query })
      downloadBlob(blob, `company_costs_${period.year}-${String(period.month).padStart(2, '0')}.csv`)
    } catch (e) { setError(payrollError(e)) }
  }

  return (
    <>
      {report && <p className="mt-3 max-w-4xl text-sm text-slate-600">{report.explanation}</p>}
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQuery(rate ? { rate } : {}) }}>
        <label className="text-sm text-slate-700">Company insurance rate for UAE nationals (%)
          <input type="number" min="0.01" max="30" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)}
            className="mt-1 block w-32 rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
        </label>
        <button type="submit" className="rounded-md border border-indigo-300 px-3 py-1.5 text-sm font-semibold text-indigo-700">Calculate</button>
        <button type="button" onClick={download} disabled={!report?.lines.length}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 disabled:opacity-40">Download for accounting</button>
        <button type="button" aria-expanded={showItems} onClick={() => setShowItems(!showItems)}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700">Medical, visa and permit costs</button>
      </form>
      {showItems && <CompanyCostItems onChanged={() => setQuery((previous) => ({ ...previous }))} />}
      {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {!report && !error && <p className="py-8 text-center text-sm text-slate-500">Loading…</p>}
      {report && report.lines.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nobody on payroll this month.</p>}
      {report?.lines.length > 0 && (
        <div className="mt-4 max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="sticky top-0 bg-white text-xs text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="px-2 py-2">Employee</th>
                {report.columns.map(({ key, label }) => <th key={key} className="px-2 py-2 text-right">{label}</th>)}
              </tr>
              <tr className="border-b border-slate-200 bg-slate-50 text-sm text-slate-800">
                <th className="px-2 py-2">Total, {report.lines.length} people</th>
                {report.columns.map(({ key }) => <th key={key} className="px-2 py-2 text-right tabular-nums">{formatCurrency(Number(report.totals[key]))}</th>)}
              </tr>
            </thead>
            <tbody>
              {report.lines.map((line) => (
                <tr key={line.employee_no} className="border-b border-slate-100 align-top">
                  <td className="px-2 py-2">
                    <span className="font-medium text-slate-800">{line.employee_name}</span>
                    <span className="block text-xs text-slate-500">{line.employee_no}</span>
                    {line.notes.map((note) => <span key={note} className="block text-xs text-amber-700">{note}</span>)}
                  </td>
                  {report.columns.map(({ key }) => (
                    <td key={key} className={`px-2 py-2 text-right tabular-nums ${key === 'total' ? 'font-medium' : ''}`}>{formatCurrency(Number(line[key]))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

CompanyCostsPanel.propTypes = { period: PropTypes.shape({ year: PropTypes.number, month: PropTypes.number }).isRequired }
