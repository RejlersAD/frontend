/** Salary advances: record one with its monthly recovery, and see what is still owed. */
import { useCallback, useEffect, useState } from 'react'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { formatCurrency } from '../../../../config/payrollEngine.config'
import { payrollError } from '../../../../utils/payrollError'

const FIELD = 'mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm'
const monthAfter = (offset) => {
  const day = new Date(new Date().getFullYear(), new Date().getMonth() + offset, 1)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}`
}
// The same reference is sent again if a save is repeated, so an advance is never created twice.
const newReference = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('')
const emptyForm = () => ({ reference: newReference(), employee_no: '', amount: '', months: '3', paid_in: monthAfter(0), recover_from: monthAfter(1) })

export default function SalaryAdvancesPanel() {
  const [data, setData] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [inPayroll, setInPayroll] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const load = useCallback(async () => {
    try { setData(await payrollEngineService.listSalaryAdvances()) } catch (e) { setError(payrollError(e)) }
  }, [])
  useEffect(() => { load() }, [load])

  const set = (name) => (e) => { setSaved(false); setForm({ ...form, [name]: e.target.value }) }
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await payrollEngineService.createSalaryAdvance({ ...form, paid_in: inPayroll ? form.paid_in : '' })
      setForm(emptyForm())
      setSaved(true)
      await load()
    } catch (err) { setError(payrollError(err)) } finally { setBusy(false) }
  }

  const person = data?.people.find((p) => p.employee_no === form.employee_no)
  const each = Number(form.amount) / Number(form.months)
  const tooMuch = person && each > Number(person.salary) * Number(data.max_share)

  return (
    <>
      <p className="mt-3 max-w-4xl text-sm text-slate-600">
        Pay an advance with payroll, or record one already paid, and recover it in equal monthly deductions. Every amount waits in Adjustments until its payroll month.
      </p>
      {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {saved && <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Advance saved. The payment and recoveries are in Adjustments.</p>}
      {!data && !error && <p className="py-8 text-center text-sm text-slate-500">Loading…</p>}

      {data?.can_send && (
        <form onSubmit={submit} className="mt-4 grid gap-3 border-b border-slate-200 pb-4 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-sm text-slate-700 lg:col-span-2">Employee
            <select required className={FIELD} value={form.employee_no} onChange={set('employee_no')}>
              <option value="">Select</option>
              {data.people.map((p) => <option key={p.employee_no} value={p.employee_no}>{p.employee_name} ({p.employee_no})</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-700">Amount (AED)
            <input required type="number" min="1" step="0.01" className={FIELD} value={form.amount} onChange={set('amount')} />
          </label>
          <label className="text-sm text-slate-700">Recover over (months)
            <input required type="number" min="1" max={data.max_months} step="1" className={FIELD} value={form.months} onChange={set('months')} />
          </label>
          <label className="text-sm text-slate-700">Paid in payroll month
            <input type="month" required={inPayroll} disabled={!inPayroll} className={`${FIELD} disabled:bg-slate-100`} value={inPayroll ? form.paid_in : ''} onChange={set('paid_in')} />
          </label>
          <label className="text-sm text-slate-700">First recovery
            <input type="month" required className={FIELD} value={form.recover_from} onChange={set('recover_from')} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 lg:col-span-2">
            <input type="checkbox" checked={!inPayroll} onChange={(e) => setInPayroll(!e.target.checked)} />
            Already paid outside payroll
          </label>
          <p className={`text-sm lg:col-span-3 ${tooMuch ? 'text-rose-700' : 'text-slate-600'}`}>
            {each > 0 && Number.isFinite(each) && `About ${formatCurrency(each)} a month.`}
            {tooMuch && ' This is more than half of the monthly salary. Use more months.'}
          </p>
          <button type="submit" disabled={busy || Boolean(tooMuch)} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {busy ? 'Saving…' : 'Save advance'}
          </button>
        </form>
      )}

      {data && data.advances.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No salary advances yet.</p>}
      {data?.advances.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-2 py-2">Employee</th>
                <th className="px-2 py-2">Paid</th>
                <th className="px-2 py-2">Last recovery</th>
                <th className="px-2 py-2 text-right">Advance</th>
                <th className="px-2 py-2 text-right">Recovered</th>
                <th className="px-2 py-2 text-right">Still owed</th>
              </tr>
            </thead>
            <tbody>
              {data.advances.map((line) => (
                <tr key={`${line.employee_no}-${line.reference}`} className="border-b border-slate-100 align-top">
                  <td className="px-2 py-2">
                    <span className="font-medium text-slate-800">{line.employee_name}</span>
                    <span className="block text-xs text-slate-500">{line.employee_no}</span>
                    {line.notes.map((note) => <span key={note} className="block text-xs text-amber-700">{note}</span>)}
                  </td>
                  <td className="px-2 py-2">{line.paid_in || 'Outside payroll'}</td>
                  <td className="px-2 py-2">{line.last_recovery || '—'}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(Number(line.amount))}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(Number(line.recovered))}</td>
                  <td className="px-2 py-2 text-right font-medium tabular-nums">{formatCurrency(Number(line.remaining))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
