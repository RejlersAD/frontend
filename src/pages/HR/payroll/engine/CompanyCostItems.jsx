/** Add and remove medical, visa and work permit costs. They only feed the company costs report. */
import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { formatCurrency } from '../../../../config/payrollEngine.config'
import { payrollError } from '../../../../utils/payrollError'

const FIELD = 'mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm'
const EVERYONE = '*'
const year = new Date().getFullYear()
const EMPTY = { employee_no: '', type: 'medical', amount: '', start_date: `${year}-01-01`, end_date: `${year}-12-31` }

export default function CompanyCostItems({ onChanged }) {
  const [data, setData] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [confirming, setConfirming] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try { setData(await payrollEngineService.listCompanyCostItems()) } catch (e) { setError(payrollError(e)) }
  }, [])
  useEffect(() => { load() }, [load])

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value })
  const run = async (action) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      setMessage(await action())
      await load()
      onChanged()
    } catch (e) { setError(payrollError(e)) } finally { setBusy(false); setConfirming(null) }
  }
  const submit = (e) => {
    e.preventDefault()
    const everyone = form.employee_no === EVERYONE
    run(async () => {
      const result = await payrollEngineService.addCompanyCost({ ...form, everyone, employee_no: everyone ? '' : form.employee_no })
      setForm({ ...form, employee_no: '', amount: '' })
      return `Added for ${result.created} ${result.created === 1 ? 'person' : 'people'}.`
        + (result.skipped ? ` ${result.skipped} already had this cost for these dates.` : '')
    })
  }

  return (
    <div className="mt-4 rounded-lg border border-slate-200 p-4">
      <p className="text-sm text-slate-600">Enter the full amount and the dates it covers. RADAI spreads it over those days. Payslips do not change.</p>
      {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {message && <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
      {!data && !error && <p className="py-4 text-center text-sm text-slate-500">Loading…</p>}
      {data?.can_edit && (
        <form onSubmit={submit} className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <label className="text-sm text-slate-700 lg:col-span-2">Employee
            <select required className={FIELD} value={form.employee_no} onChange={set('employee_no')}>
              <option value="">Select</option>
              <option value={EVERYONE}>Everyone on payroll ({data.people.length})</option>
              {data.people.map((p) => <option key={p.employee_no} value={p.employee_no}>{p.employee_name} ({p.employee_no})</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-700">Cost
            <select className={FIELD} value={form.type} onChange={set('type')}>
              {data.types.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-700">{form.employee_no === EVERYONE ? 'Amount each (AED)' : 'Amount (AED)'}
            <input required type="number" min="0.01" step="0.01" className={FIELD} value={form.amount} onChange={set('amount')} />
          </label>
          <label className="text-sm text-slate-700">From
            <input required type="date" className={FIELD} value={form.start_date} onChange={set('start_date')} />
          </label>
          <label className="text-sm text-slate-700">To
            <input required type="date" min={form.start_date} className={FIELD} value={form.end_date} onChange={set('end_date')} />
          </label>
          <button type="submit" disabled={busy} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Add cost</button>
        </form>
      )}
      {data && data.costs.length === 0 && <p className="py-4 text-center text-sm text-slate-500">No costs entered yet.</p>}
      {data?.costs.length > 0 && (
        <div className="mt-4 max-h-72 overflow-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="sticky top-0 bg-white text-xs text-slate-500">
              <tr>
                <th className="px-2 py-2">Employee</th>
                <th className="px-2 py-2">Cost</th>
                <th className="px-2 py-2">Covers</th>
                <th className="px-2 py-2 text-right">Amount</th>
                <th className="px-2 py-2"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {data.costs.map((cost) => (
                <tr key={cost.id} className="border-t border-slate-100">
                  <td className="px-2 py-2">{cost.employee_name} <span className="text-xs text-slate-500">{cost.employee_no}</span></td>
                  <td className="px-2 py-2">{cost.type}</td>
                  <td className="px-2 py-2">{cost.start_date} to {cost.end_date}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(Number(cost.amount))}</td>
                  <td className="px-2 py-2 text-right">
                    {data.can_edit && (confirming === cost.id ? (
                      <>
                        <button type="button" disabled={busy} className="font-semibold text-rose-700"
                          onClick={() => run(async () => { await payrollEngineService.removeCompanyCost(cost.id); return 'Cost removed.' })}>Yes, remove</button>
                        <button type="button" disabled={busy} className="ml-3 text-slate-600" onClick={() => setConfirming(null)}>Keep</button>
                      </>
                    ) : (
                      <button type="button" disabled={busy} className="text-slate-600 hover:text-rose-700" onClick={() => setConfirming(cost.id)}
                        aria-label={`Remove ${cost.type} cost for ${cost.employee_name}`}>Remove</button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

CompanyCostItems.propTypes = { onChanged: PropTypes.func.isRequired }
