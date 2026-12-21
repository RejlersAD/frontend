/**
 * UAE pay options: joiners and leavers, end of service, final leave, sick leave, social insurance.
 * The server lists people and amounts; HR picks who to send. Sent items wait in
 * Adjustments and change pay only when a payroll run is created or rebuilt.
 */
import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { useNavigate } from 'react-router-dom'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { formatCurrency, MONTH_NAMES, payrollAdjustmentsLink } from '../../../../config/payrollEngine.config'
import { payrollError } from '../../../../utils/payrollError'

const STATUS = {
  ready: ['Ready to send', 'bg-emerald-50 text-emerald-700'],
  sent: ['Sent', 'bg-blue-50 text-blue-700'],
  applied: ['On payslip', 'bg-blue-50 text-blue-700'],
  other_month: ['Already sent', 'bg-blue-50 text-blue-700'],
  cancelled: ['Cancelled before', 'bg-slate-100 text-slate-600'],
  remove: ['Remove item', 'bg-amber-50 text-amber-700'],
}
const SELECTABLE = new Set(['ready', 'sent', 'cancelled'])
const FIELD = 'rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm'
const NOTICE = 'mt-3 rounded-md px-3 py-2 text-sm'
const NO_INPUTS = { rate: '', salary_limit: '' }

const canSelect = (line) => SELECTABLE.has(line.status) && !line.problem
const filled = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => String(value).trim() !== ''))

export default function PayOptionsPanel({ option, period, onOpenRun }) {
  const navigate = useNavigate()
  const [inputs, setInputs] = useState(NO_INPUTS)
  const [query, setQuery] = useState({})           // inputs the list was calculated with
  const [dailySalaries, setDailySalaries] = useState({})
  const [proposal, setProposal] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const load = useCallback(async (isCurrent = () => true) => {
    setProposal(null)
    setSelected(new Set())
    setError('')
    try {
      const data = await payrollEngineService.getPayOption(option, { ...period, ...query })
      if (!isCurrent()) return
      setProposal(data)
      if (data.can_send && !data.blocked_reason) {
        setSelected(new Set(data.lines.filter((line) => line.preselect).map((line) => line.employee_no)))
      }
    } catch (e) { if (isCurrent()) setError(payrollError(e)) }
  }, [option, period, query])

  useEffect(() => {
    let current = true
    setResult(null)
    setDailySalaries({})
    load(() => current)
    return () => { current = false }
  }, [load])

  const toggle = (id) => setSelected((previous) => {
    const next = new Set(previous)
    if (!next.delete(id)) next.add(id)
    return next
  })
  const amountOf = (line) => {
    const typed = dailySalaries[line.employee_no]
    return Number(line.units && typed ? Number(line.units) * Number(typed) : line.amount) || 0
  }

  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await payrollEngineService.sendPayOption(option, {
        ...period, ...query, employee_nos: [...selected], daily_salaries: filled(dailySalaries),
      })
      await load()
      setDailySalaries({})
      setResult(data)
    } catch (e) { setError(payrollError(e)) } finally { setBusy(false) }
  }

  const lines = proposal?.lines || []
  const total = lines.filter((line) => selected.has(line.employee_no)).reduce((sum, line) => sum + amountOf(line), 0)
  const locked = !proposal || !proposal.can_send || Boolean(proposal.blocked_reason)
  const monthLabel = `${MONTH_NAMES[period.month]} ${period.year}`

  return (
    <>
      {proposal && <p className="mt-3 max-w-4xl text-sm text-slate-600">{proposal.explanation}</p>}
      {proposal?.inputs.includes('rate') && (
        <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQuery(filled(inputs)) }}>
          <label className="text-sm text-slate-700">Employee rate (%)
            <input type="number" min="0.01" max="30" step="0.01" required className={`${FIELD} mt-1 block w-32`} value={inputs.rate}
              onChange={(e) => setInputs({ ...inputs, rate: e.target.value })} />
          </label>
          <label className="text-sm text-slate-700">Highest salary counted (optional)
            <input type="number" min="1" step="0.01" className={`${FIELD} mt-1 block w-44`} value={inputs.salary_limit}
              onChange={(e) => setInputs({ ...inputs, salary_limit: e.target.value })} />
          </label>
          <button type="submit" disabled={busy} className="rounded-md border border-indigo-300 px-3 py-1.5 text-sm font-semibold text-indigo-700 disabled:opacity-40">Calculate</button>
        </form>
      )}

      {error && <p role="alert" className={`${NOTICE} bg-rose-50 text-rose-700`}>{error}</p>}
      {proposal?.blocked_reason && <p className={`${NOTICE} bg-amber-50 text-amber-800`}>{proposal.blocked_reason}</p>}
      {proposal && !proposal.can_send && (
        <p className={`${NOTICE} bg-amber-50 text-amber-800`}>You can review this list, but your role cannot send items to payroll.</p>
      )}
      {result && (
        <div role="status" className={`${NOTICE} bg-emerald-50 text-emerald-800`}>
          {result.created} added and {result.updated} updated in Adjustments for {monthLabel}.
          {result.skipped.length > 0 && ` Not sent: ${result.skipped.join(', ')}.`}
          {result.draft_run_id && ' This month already has a draft. Rebuild it to include these items.'}
          <button type="button" className="ml-2 font-semibold underline" onClick={() => navigate(payrollAdjustmentsLink(period))}>
            Open Adjustments
          </button>
          {result.draft_run_id && (
            <button type="button" className="ml-2 font-semibold underline" onClick={() => onOpenRun(result.draft_run_id)}>Open draft</button>
          )}
        </div>
      )}

      {!proposal && !error && <p className="py-8 text-center text-sm text-slate-500">Loading…</p>}
      {proposal && lines.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">Nobody to review for {monthLabel}.</p>
      )}
      {lines.length > 0 && (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="w-10 px-2 py-2"><span className="sr-only">Select</span></th>
                  <th className="px-2 py-2">Employee</th>
                  <th className="px-2 py-2">Why</th>
                  <th className="px-2 py-2">Calculation</th>
                  <th className="px-2 py-2 text-right">{proposal.kind === 'earning' ? 'Payment' : 'Deduction'}</th>
                  <th className="px-2 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const [label, tone] = line.status !== 'remove' && line.problem && !line.sent_amount
                    ? [line.problem, 'bg-amber-50 text-amber-700']
                    : STATUS[line.status] || ['Check', 'bg-amber-50 text-amber-700']
                  const amount = amountOf(line)
                  return (
                    <tr key={line.employee_no} className="border-b border-slate-100 align-top">
                      <td className="px-2 py-2">
                        <input type="checkbox" aria-label={`Select ${line.employee_name}`} checked={selected.has(line.employee_no)}
                          disabled={busy || locked || !canSelect(line)} onChange={() => toggle(line.employee_no)} />
                      </td>
                      <td className="px-2 py-2">
                        <span className="font-medium text-slate-800">{line.employee_name}</span>
                        <span className="block text-xs text-slate-500">{line.employee_no}</span>
                      </td>
                      <td className="px-2 py-2">
                        {line.reason}
                        {line.notes.map((note) => <span key={note} className="block text-xs text-amber-700">{note}</span>)}
                      </td>
                      <td className="px-2 py-2 text-slate-600">
                        {line.calculation || '—'}
                        {proposal.daily_salary && canSelect(line) && !locked && (
                          <label className="mt-1 flex items-center gap-2 text-xs">Other daily salary
                            <input type="number" min="0.01" step="0.01" placeholder={line.rate} disabled={busy}
                              className="w-28 rounded-md border border-slate-300 px-2 py-1 text-xs"
                              value={dailySalaries[line.employee_no] || ''}
                              onChange={(e) => setDailySalaries({ ...dailySalaries, [line.employee_no]: e.target.value })} />
                          </label>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right font-medium tabular-nums">{amount ? formatCurrency(amount) : '—'}</td>
                      <td className="px-2 py-2">
                        <span className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${tone}`}>{label}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            <span className="text-sm text-slate-600">{selected.size} selected · {formatCurrency(total)}</span>
            <button type="button" onClick={send} disabled={busy || locked || selected.size === 0}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
              {busy ? 'Sending…' : 'Send to Adjustments'}
            </button>
          </div>
        </>
      )}
    </>
  )
}

PayOptionsPanel.propTypes = {
  option: PropTypes.string.isRequired,
  period: PropTypes.shape({ year: PropTypes.number, month: PropTypes.number }).isRequired,
  onOpenRun: PropTypes.func.isRequired,
}
