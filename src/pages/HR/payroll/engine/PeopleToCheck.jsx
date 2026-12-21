/**
 * People to check: where payroll and User Management disagree.
 * The server works the list out from current records each time, so it is refreshed when the
 * page opens, when the user returns to it, and every minute while it is visible.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import payrollEngineService from '../../../../services/payrollEngine.service'
import { radaiConfirm } from '../../../../services/radaiDialog'
import { payrollError } from '../../../../utils/payrollError'

const REFRESH_MS = 60000
const GROUPS = [
  { key: 'leaving', title: 'Leaving or disabled', help: 'On payroll, but leaving or without an active account. Pay continues until you stop it.' },
  { key: 'joining', title: 'Not on payroll', help: 'Active account, but not on payroll. Add them, or record why they are left out.' },
  { key: 'no_account', title: 'No account', help: 'On payroll without a RADAI account. Link the right account, or stop pay for a duplicate.' },
  { key: 'no_hr_record', title: 'No HR record', help: 'Active account without an HR record, so payroll cannot see them.' },
]
const SITUATION = {
  notice: 'On notice', exited: 'Marked as left', suspended: 'Suspended', disabled: 'Account disabled', deleted: 'Account deleted',
  no_account: 'No account', new: 'Not on payroll', no_hr_record: 'No HR record',
}
const day = (value) => new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const button = 'rounded-md border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40'

function Detail({ row }) {
  const { match } = row
  return (
    <div className="min-w-0 flex-1 basis-64">
      <p className="text-sm font-semibold text-slate-900">{row.full_name} <span className="font-normal text-slate-500">#{row.employee_no || 'no number'}</span></p>
      <p className="text-xs text-slate-500">{[row.designation, row.department].filter(Boolean).join(' · ') || 'No department'}</p>
      <p className="mt-0.5 text-xs text-slate-700">
        {SITUATION[row.situation]}
        {row.last_working_day && `. Last working day ${day(row.last_working_day)}`}
        {row.situation === 'new' && row.joining_date && `. Joined ${day(row.joining_date)}`}
      </p>
      {row.last_working_day && row.final_pay_open && <p className="text-xs text-amber-700">Pay for their final month is not approved yet.</p>}
      {match && (
        <p className={`text-xs ${match.on_payroll ? 'font-semibold text-rose-700' : 'text-amber-700'}`}>
          {match.on_payroll ? 'May be paid twice: ' : 'Similar name: '}{match.name} #{match.employee_no || 'no number'}
          {match.on_payroll ? ' is also on payroll.' : match.account === 'active' ? ' has an account.' : ' has a disabled account.'}
        </p>
      )}
    </div>
  )
}
Detail.propTypes = { row: PropTypes.object.isRequired }

export default function PeopleToCheck({ version, onAdd, onLink, onChanged }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState('')
  const [asking, setAsking] = useState(null) // { id, action }
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)

  const load = useCallback(async (background = false) => {
    const call = ++latest.current
    try {
      const next = await payrollEngineService.getRosterCheck({ background })
      if (call === latest.current) { setData(next); setError('') }
    } catch (e) {
      if (call !== latest.current) return
      if (e?.response?.status === 403) setHidden(true)
      else setError(payrollError(e))
    }
  }, [])

  useEffect(() => { load() }, [load, version])
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') load(true) }
    const timer = window.setInterval(refresh, REFRESH_MS)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      latest.current += 1
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load])

  const act = async (row, action, extra = {}) => {
    setBusy(true); setError('')
    try {
      await payrollEngineService.decideRosterCheck(row.id, { action, ...extra })
      setAsking(null); setReason('')
      if (action === 'stop') onChanged()
      await load()
    } catch (e) {
      const refusal = e?.response?.data
      if (action === 'stop' && refusal?.code === 'confirm' && !extra.confirm) {
        setBusy(false)
        if (await radaiConfirm(`${refusal.error}\n\nStop pay for ${row.full_name} anyway?`)) await act(row, 'stop', { confirm: true })
        return
      }
      await load()
      setError(payrollError(e))
    } finally { setBusy(false) }
  }

  const stop = async (row) => {
    if (await radaiConfirm(`Take ${row.full_name} off payroll? They will not be in the next payroll. Earlier payslips are kept.`)) act(row, 'stop')
  }

  if (hidden) return null
  if (!data) return error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null

  const total = GROUPS.reduce((sum, g) => sum + data.groups[g.key].length, 0)
  const group = GROUPS.find((g) => g.key === open)
  const rows = open === 'decided' ? data.decided : group ? data.groups[open] : []
  const can = data.can_decide

  return (
    <section aria-label="People to check" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">People to check: {total}</h3>
        <p className="text-xs text-slate-500">
          {data.aligned} of {data.on_payroll} people on payroll have an active account. Checked at {new Date(data.checked_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[...GROUPS, { key: 'decided', title: 'Already decided' }].map((g) => {
          const count = g.key === 'decided' ? data.decided.length : data.groups[g.key].length
          return (
            <button key={g.key} type="button" aria-expanded={open === g.key} disabled={!count && open !== g.key}
              onClick={() => { setOpen(open === g.key ? '' : g.key); setAsking(null) }}
              className={`rounded-lg border px-3 py-2 text-sm disabled:opacity-40 ${open === g.key ? 'border-indigo-300 bg-indigo-50 text-indigo-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
              {g.title} <strong>{count}</strong>
            </button>
          )
        })}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      {open && (
        <div className="mt-3 border-t border-slate-200 pt-3">
          {group && <p className="text-sm text-slate-600">{group.help}</p>}
          {!can && open !== 'no_hr_record' && <p className="mt-1 text-sm text-amber-700">Only payroll administrators can make these changes.</p>}
          <ul className="mt-2 max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 py-2.5 pr-2">
                <Detail row={row} />
                {open === 'decided' && <p className="basis-48 text-xs text-slate-600">{row.reason}</p>}
                {open === 'no_hr_record' && <Link to={`/admin/users/${row.id}`} className={`${button} border-slate-300 text-slate-700`}>Open account</Link>}
                {can && open !== 'no_hr_record' && asking?.id !== row.id && (
                  <div className="flex flex-wrap gap-2">
                    {open === 'decided' && <button type="button" disabled={busy} onClick={() => act(row, 'undo')} className={`${button} border-slate-300 text-slate-700`}>Check again</button>}
                    {open === 'joining' && <button type="button" disabled={busy} onClick={() => onAdd(row)} className={`${button} border-indigo-600 bg-indigo-600 text-white`}>Add to payroll</button>}
                    {open === 'joining' && <button type="button" disabled={busy} onClick={() => { setAsking({ id: row.id, action: 'leave_out' }); setReason('') }} className={`${button} border-slate-300 text-slate-700`}>Leave out</button>}
                    {open === 'no_account' && <button type="button" disabled={busy} onClick={() => onLink(row)} className={`${button} border-indigo-600 bg-indigo-600 text-white`}>Link account</button>}
                    {(open === 'leaving' || open === 'no_account') && <>
                      <button type="button" disabled={busy} onClick={() => { setAsking({ id: row.id, action: 'keep' }); setReason('') }} className={`${button} border-slate-300 text-slate-700`}>Keep paying</button>
                      <button type="button" disabled={busy} onClick={() => stop(row)} className={`${button} border-rose-300 text-rose-700`}>Stop pay</button>
                    </>}
                  </div>
                )}
                {asking?.id === row.id && (
                  <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); act(row, asking.action, { reason }) }}>
                    <input autoFocus required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason"
                      placeholder={asking.action === 'keep' ? 'Why keep paying?' : 'Why not on payroll?'} className="w-52 rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
                    <button type="submit" disabled={busy || !reason.trim()} className={`${button} border-indigo-600 bg-indigo-600 text-white`}>Save</button>
                    <button type="button" onClick={() => setAsking(null)} className={`${button} border-slate-300 text-slate-700`}>Cancel</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
PeopleToCheck.propTypes = {
  version: PropTypes.number.isRequired, onAdd: PropTypes.func.isRequired,
  onLink: PropTypes.func.isRequired, onChanged: PropTypes.func.isRequired,
}
