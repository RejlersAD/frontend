/** Work From Home: who is paid basic salary only, from when and until when. The saved salary stays as it is. */
import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { radaiConfirm } from '../../../../services/radaiDialog'
import { formatCurrency } from '../../../../config/payrollEngine.config'
import { payrollError } from '../../../../utils/payrollError'

const FIELD = 'mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm'
const LINK = 'text-sm font-semibold text-indigo-700 underline disabled:opacity-40'
const STATE = {
  active: ['Basic only now', 'bg-emerald-50 text-emerald-700'],
  scheduled: ['Starts later', 'bg-blue-50 text-blue-700'],
  ended: ['Ended', 'bg-slate-100 text-slate-600'],
}
const pad = (n) => String(n).padStart(2, '0')
const firstOfMonth = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01` }
const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
// The same reference is sent again if a save is repeated, so a person is never added twice.
const newReference = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => pad(b.toString(16))).join('')
const emptyForm = () => ({ reference: newReference(), employee_id: '', start_date: firstOfMonth(), end_date: '', note: '' })

export default function WorkFromHomePanel({ onOpenRun }) {
  const [data, setData] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [ending, setEnding] = useState(null) // { id, end_date }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  const load = useCallback(async () => {
    try { setData(await payrollEngineService.listWorkFromHome()) } catch (e) { setError(payrollError(e)) }
  }, [])
  useEffect(() => { load() }, [load])

  const set = (name) => (e) => { setSaved(''); setForm({ ...form, [name]: e.target.value }) }
  const save = async (request, message) => {
    setBusy(true)
    setError('')
    setSaved('')
    try {
      setData(await request())
      setSaved(message)
      return true
    } catch (e) { setError(payrollError(e)); return false } finally { setBusy(false) }
  }

  const submit = async (e) => {
    e.preventDefault()
    const name = person.employee_name
    if (await save(() => payrollEngineService.addWorkFromHome(form), `${name} is on Work From Home from ${day(form.start_date)}.`)) setForm(emptyForm())
  }
  const submitEnd = async (e) => {
    e.preventDefault()
    if (await save(() => payrollEngineService.changeWorkFromHome(ending.id, { action: 'end', end_date: ending.end_date }),
      `Allowances are paid again after ${day(ending.end_date)}.`)) setEnding(null)
  }
  const remove = async (line) => {
    if (!(await radaiConfirm(`Remove Work From Home for ${line.employee_name}? Use this only for a mistake. Their allowances are paid for all these dates.`))) return
    await save(() => payrollEngineService.changeWorkFromHome(line.id, { action: 'remove' }), 'Entry removed.')
  }

  const person = data?.people.find((p) => p.employee_id === form.employee_id)

  return (
    <>
      <p className="mt-3 max-w-4xl text-sm text-slate-600">
        People listed here are paid basic salary only. Housing, transport and home leave allowances stop on the start date and return after the last day, and a part month is split by working days. The saved salary does not change. Overtime, bonuses and deductions are paid or taken as usual.
      </p>
      {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {saved && <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{saved}</p>}
      {data?.drafts_to_rebuild.map((draft) => (
        <p key={draft.run_id} className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          The {draft.month} draft payroll does not match this list yet. Rebuild it before approval.
          <button type="button" className="ml-2 font-semibold underline" onClick={() => onOpenRun(draft.run_id)}>Open draft</button>
        </p>
      ))}
      {!data && !error && <p className="py-8 text-center text-sm text-slate-500">Loading…</p>}

      {data?.can_edit && (
        <form onSubmit={submit} className="mt-4 grid items-end gap-3 border-b border-slate-200 pb-4 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-sm text-slate-700 lg:col-span-2">Employee
            <select required className={FIELD} value={form.employee_id} onChange={set('employee_id')}>
              <option value="">Select</option>
              {data.people.map((p) => <option key={p.employee_id} value={p.employee_id}>{p.employee_name} ({p.employee_no})</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-700">Start date
            <input type="date" required className={FIELD} value={form.start_date} onChange={set('start_date')} />
          </label>
          <label className="text-sm text-slate-700">Last day (optional)
            <input type="date" min={form.start_date} className={FIELD} value={form.end_date} onChange={set('end_date')} />
          </label>
          <label className="text-sm text-slate-700">Note (optional)
            <input type="text" maxLength={500} className={FIELD} value={form.note} onChange={set('note')} />
          </label>
          <button type="submit" disabled={busy} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {busy ? 'Saving…' : 'Add'}
          </button>
          {person && (
            <p className="text-sm text-slate-600 sm:col-span-2 lg:col-span-6">
              {Number(person.allowances) > 0
                ? <>A full month pays <b>{formatCurrency(Number(person.basic))}</b> basic salary. {formatCurrency(Number(person.allowances))} in allowances is not paid.</>
                : 'This person has no allowances saved, so their pay stays the same.'}
            </p>
          )}
        </form>
      )}
      {data && !data.can_edit && <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">You can see this list, but only HR can change it.</p>}

      {data && data.periods.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nobody is on Work From Home yet.</p>}
      {data?.periods.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-2 py-2">Employee</th>
                <th className="px-2 py-2">From</th>
                <th className="px-2 py-2">Last day</th>
                <th className="px-2 py-2 text-right">Basic salary</th>
                <th className="px-2 py-2 text-right">Allowances not paid</th>
                <th className="px-2 py-2">Status</th>
                {data.can_edit && <th className="px-2 py-2"><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {data.periods.map((line) => (
                <tr key={line.id} className="border-b border-slate-100 align-top">
                  <td className="px-2 py-2">
                    <span className="font-medium text-slate-800">{line.employee_name}</span>
                    <span className="block text-xs text-slate-500">{line.employee_no}{line.created_by && ` · added by ${line.created_by}`}</span>
                    {line.note && <span className="block text-xs text-slate-600">{line.note}</span>}
                    {!line.on_payroll && <span className="block text-xs text-amber-700">No longer on payroll</span>}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2">{day(line.start_date)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{line.end_date ? day(line.end_date) : 'Until further notice'}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(Number(line.basic))}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatCurrency(Number(line.allowances))}</td>
                  <td className="px-2 py-2">
                    <span className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${STATE[line.state][1]}`}>{STATE[line.state][0]}</span>
                  </td>
                  {data.can_edit && (
                    <td className="px-2 py-2 text-right">
                      {ending?.id === line.id ? (
                        <form onSubmit={submitEnd} className="flex items-center justify-end gap-2">
                          <input type="date" required aria-label={`Last day for ${line.employee_name}`} min={line.start_date} max={line.end_date || undefined}
                            className="rounded-md border border-slate-300 px-2 py-1 text-sm" value={ending.end_date}
                            onChange={(e) => setEnding({ ...ending, end_date: e.target.value })} />
                          <button type="submit" disabled={busy} className={LINK}>Save</button>
                          <button type="button" disabled={busy} className={LINK} onClick={() => setEnding(null)}>Cancel</button>
                        </form>
                      ) : line.state !== 'ended' && (
                        <span className="flex justify-end gap-3 whitespace-nowrap">
                          <button type="button" disabled={busy} className={LINK} onClick={() => setEnding({ id: line.id, end_date: line.end_date || '' })}>Set last day</button>
                          <button type="button" disabled={busy} className={LINK} onClick={() => remove(line)}>Remove</button>
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

WorkFromHomePanel.propTypes = { onOpenRun: PropTypes.func.isRequired }
