/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/24/outline'
import payrollService from '../../services/payroll.service'
import { leaveApiError } from '../../config/hrLeave.config'

// The server enforces this as well; here it only decides whether the button is shown.
export const canOpenLeaveYear = (user) =>
  Boolean(user?.is_superuser === true || user?.roles?.some?.((role) => role?.code === 'super_admin'))

const days = (value) => Number(value || 0).toFixed(2)
const STATUS = { change: 'Will be set', same: 'No change', kept: 'Kept (already set)' }
const MODE_TEXT = { carry: 'unused days carried forward', zero: 'started from zero' }

export default function LeaveYearDialog({ employee = null, onClose, onOpened }) {
  const [mode, setMode] = useState('carry')
  const [replace, setReplace] = useState(false)
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const latest = useRef(0)
  const closeButton = useRef(null)
  const code = employee?.employee_code

  const load = useCallback(() => {
    const ticket = ++latest.current
    setLoading(true); setError(''); setConfirming(false)
    payrollService.previewLeaveYear({ mode, replace, ...(code ? { employee_code: code } : {}) })
      .then((data) => { if (ticket === latest.current) setPlan(data) })
      .catch((e) => { if (ticket === latest.current) { setPlan(null); setError(leaveApiError(e, 'The preview could not be loaded.')) } })
      .finally(() => { if (ticket === latest.current) setLoading(false) })
  }, [mode, replace, code])

  useEffect(() => { load() }, [load])
  useEffect(() => { closeButton.current?.focus() }, [])
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !saving) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, saving])

  const open = async () => {
    setSaving(true); setError('')
    try {
      setDone(await payrollService.openLeaveYear({ year: plan.year, mode, replace, ...(code ? { employee_code: code } : {}) }))
      onOpened?.()
    } catch (e) {
      setError(leaveApiError(e, 'The new leave year could not be opened. Nothing was changed.'))
      setConfirming(false)
    } finally {
      setSaving(false)
    }
  }

  const year = plan?.year
  const term = search.trim().toLowerCase()
  const rows = (plan?.rows || []).filter((row) => !term || `${row.employee_name} ${row.employee_code}`.toLowerCase().includes(term))
  const blocked = loading || saving || !plan?.can_open || (!plan?.changes && Boolean(plan?.last_opening))

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
      <section className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="leave-year-title">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="leave-year-title" className="text-base font-semibold text-slate-900">New leave year{year ? ` ${year}` : ''}</h2>
            <p className="mt-0.5 text-sm text-slate-600">{employee ? employee.employee_name : 'All employees'}</p>
          </div>
          <button ref={closeButton} type="button" aria-label="Close" disabled={saving} onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100"><XMarkIcon className="h-5 w-5" /></button>
        </header>

        {done ? (
          <div className="space-y-4 p-5">
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              The {done.year} leave year is open. {done.changes} {done.changes === 1 ? 'balance was' : 'balances were'} updated, and {done.year - 1} was left unchanged.
            </p>
            <div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Done</button></div>
          </div>
        ) : (
          <>
            <div className="min-h-0 space-y-4 overflow-y-auto p-5">
              <p className="text-sm text-slate-600">Annual leave taken, earned and encashed start again for the new year. Other leave types are counted per calendar year, so they restart on 1 January by themselves.</p>
              <fieldset className="grid gap-2 sm:grid-cols-2" disabled={saving}>
                <legend className="mb-1 text-sm font-medium text-slate-800">Unused annual leave{year ? ` from ${year - 1}` : ''}</legend>
                {[
                  ['carry', 'Carry forward', `Up to ${plan?.limit ?? 10} days each. Days owed by an employee are carried in full.`],
                  ['zero', 'Start from zero', 'No days are carried, and days owed are cleared.'],
                ].map(([id, label, detail]) => (
                  <label key={id} className={`flex cursor-pointer gap-2 rounded-lg border p-3 text-sm ${mode === id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <input type="radio" name="leave-year-mode" checked={mode === id} onChange={() => setMode(id)} className="mt-0.5" />
                    <span><span className="block font-medium text-slate-900">{label}</span><span className="text-xs text-slate-600">{detail}</span></span>
                  </label>
                ))}
              </fieldset>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={replace} disabled={saving} onChange={(event) => setReplace(event.target.checked)} className="mt-0.5" />
                Also replace carry forward figures that were already set for this year
              </label>

              {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              {loading && <p role="status" className="py-6 text-center text-sm text-slate-500">Calculating the preview…</p>}
              {!loading && plan && (
                <>
                  {!plan.can_open && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Preview only. You can open this leave year from 1 January {year}, once the {year - 1} balances are final. The figures below may still change.</p>}
                  {plan.last_opening && <p className="text-sm text-slate-600">Last run on {new Date(plan.last_opening.at).toLocaleString()} by {plan.last_opening.by}: {MODE_TEXT[plan.last_opening.mode]}, {plan.last_opening.changed} changed.</p>}
                  <p className="text-sm text-slate-800">
                    <strong>{plan.changes}</strong> of {plan.employees} {plan.employees === 1 ? 'balance' : 'balances'} will change. <strong>{days(plan.opening_days)}</strong> days start the new year, and <strong>{days(plan.not_carried_days)}</strong> unused days are not carried.
                    {plan.kept > 0 && ` ${plan.kept} already set by HR will be kept.`}
                  </p>
                  {plan.left_out.length > 0 && (
                    <details className="rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
                      <summary className="cursor-pointer">{plan.left_out.length} people with a {year - 1} balance are left out because they have no active employee record</summary>
                      <p className="mt-2 text-xs text-slate-600">{plan.left_out.join(', ')}</p>
                    </details>
                  )}
                  {!employee && <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search employee" placeholder="Search employee" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />}
                  <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-600"><tr>
                        <th scope="col" className="px-3 py-2 font-semibold">Employee</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">{year - 1} balance</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Starts {year} with</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Not carried</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Result</th>
                      </tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((row) => (
                          <tr key={row.employee_code}>
                            <td className="px-3 py-2 text-slate-900">{row.employee_name}<span className="ml-2 text-xs text-slate-500">{row.employee_code}</span></td>
                            <td className="px-3 py-2 text-right tabular-nums">{days(row.closing)}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">{days(row.opening)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{days(row.not_carried)}</td>
                            <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-600">{STATUS[row.status]}</td>
                          </tr>
                        ))}
                        {!rows.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-500">No employees to show.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
              {confirming && <p className="mr-auto text-sm font-medium text-slate-800">Change {plan.changes} {plan.changes === 1 ? 'balance' : 'balances'} for {year}?</p>}
              <button type="button" disabled={saving} onClick={confirming ? () => setConfirming(false) : onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">{confirming ? 'Go back' : 'Cancel'}</button>
              <button type="button" disabled={blocked} onClick={confirming ? open : () => setConfirming(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                {saving ? 'Opening…' : confirming ? 'Yes, open it' : `Open ${year || 'leave year'}`}
              </button>
            </footer>
          </>
        )}
      </section>
    </div>,
    document.body,
  )
}
