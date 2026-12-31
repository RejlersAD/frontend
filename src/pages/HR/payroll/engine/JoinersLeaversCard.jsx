/**
 * People who join or leave around this payroll month, with the amount for days not employed.
 * Dates come from Onboarding and Offboarding. Nothing changes a payslip until HR adds it here.
 */
import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { formatCurrency } from '../../../../config/payrollEngine.config'
import { payrollError } from '../../../../utils/payrollError'

const OPEN = 'bg-amber-50 text-amber-800'
const DONE = 'bg-emerald-50 text-emerald-700'
const STATE = {
  unsent: ['Still on full pay', OPEN],
  waiting: ['Waiting for a rebuild', OPEN],
  check: ['Check', OPEN],
  not_on_payroll: ['Not on payroll', OPEN],
  not_on_draft: ['Not on this draft', OPEN],
  done: ['On payslip', DONE],
  by_hand: ['Entered by hand', DONE],
  left_out: ['Cancelled before', 'bg-slate-100 text-slate-600'],
}
const HELP = {
  not_on_payroll: 'Enter their salary in Onboarding or Employees, then rebuild this draft.',
  not_on_draft: 'Added to payroll after this draft was built.',
  waiting: 'The amount is in Adjustments but not on the payslip yet.',
}
const MISSED = 'missed-pay'
const idOf = (row) => `${row.kind}:${row.employee_no}`  // one person can have both kinds
const canAdd = (row) => ['unsent', 'waiting', 'left_out', 'not_on_draft'].includes(row.state) && !row.problem

export default function JoinersLeaversCard({ runId, version, onChanged }) {
  const [data, setData] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const show = useCallback((next) => {
    setData(next)
    setSelected(new Set(next.can_send && !next.blocked_reason
      ? next.rows.filter((row) => (row.state === 'unsent' && row.preselect) || row.state === 'waiting' || row.state === 'not_on_draft').map(idOf) : []))
  }, [])

  useEffect(() => {
    let current = true
    setError('')
    payrollEngineService.getJoinersLeavers(runId)
      .then((next) => { if (current) show(next) })
      .catch((e) => { if (current && e?.response?.status !== 403) setError(payrollError(e)) })
    return () => { current = false }
  }, [runId, version, show])

  const toggle = (id) => setSelected((previous) => {
    const next = new Set(previous)
    if (!next.delete(id)) next.add(id)
    return next
  })

  const add = async () => {
    setBusy(true); setError('')
    try {
      const chosen = data.rows.filter((row) => selected.has(idOf(row)) && row.state !== 'not_on_draft')
      show(await payrollEngineService.addJoinersLeavers(runId, {
        employee_nos: chosen.filter((row) => row.kind !== MISSED).map((row) => row.employee_no),
        missed_pay_nos: chosen.filter((row) => row.kind === MISSED).map((row) => row.employee_no),
        rebuild: true,
      }))
      onChanged()
    } catch (e) { setError(payrollError(e)) } finally { setBusy(false) }
  }

  if (!error && !data?.rows.length) return null
  const editable = Boolean(data?.can_send) && !data.blocked_reason
  const selectable = (data?.rows || []).some(canAdd)

  return (
    <section aria-label="Joiners and leavers" className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">Joiners and leavers</h3>
        {data && <p className={`text-xs ${data.open ? 'font-semibold text-amber-800' : 'text-slate-500'}`}>
          {data.open ? `${data.open} to check before approval` : 'Nothing left to check'}
        </p>}
      </div>
      {error && <p role="alert" className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {data?.can_send && data.blocked_reason && selectable && (
        <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{data.blocked_reason} Enter the amount on the payslip instead.</p>
      )}
      {data?.rows.length > 0 && (
        <ul className="mt-2 max-h-96 divide-y divide-slate-100 overflow-y-auto">
          {data.rows.map((row) => {
            const [label, tone] = STATE[row.state] || STATE.check
            const amount = Number(row.amount)
            return (
              <li key={idOf(row)} className="flex flex-wrap items-start gap-3 py-2.5">
                {editable && <input type="checkbox" className="mt-1" aria-label={`Select ${row.employee_name}`} checked={selected.has(idOf(row))}
                  disabled={busy || !canAdd(row)} onChange={() => toggle(idOf(row))} />}
                <div className="min-w-0 flex-1 basis-60 text-sm">
                  <p className="font-medium text-slate-800">{row.employee_name} <span className="font-normal text-slate-500">#{row.employee_no}</span></p>
                  <p className="text-slate-600">{row.reason}</p>
                  {row.calculation && <p className="text-xs text-slate-500">{row.calculation}</p>}
                  {[HELP[row.state], ...row.notes].filter(Boolean).map((note) => <p key={note} className="text-xs text-amber-700">{note}</p>)}
                </div>
                {amount > 0 && <p className="text-sm font-medium tabular-nums text-slate-800">{row.kind === MISSED ? '+' : '−'}{formatCurrency(amount)}</p>}
                <span className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${tone}`}>{row.problem || label}</span>
              </li>
            )
          })}
        </ul>
      )}
      {editable && selectable && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
          <span className="text-xs text-slate-500">The amounts are added and this draft is rebuilt.</span>
          <button type="button" onClick={add} disabled={busy || selected.size === 0}
            className="rounded-md bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">
            {busy ? 'Adding…' : `Add ${selected.size} to payslips`}
          </button>
        </div>
      )}
    </section>
  )
}

JoinersLeaversCard.propTypes = {
  runId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  version: PropTypes.string,
  onChanged: PropTypes.func.isRequired,
}
