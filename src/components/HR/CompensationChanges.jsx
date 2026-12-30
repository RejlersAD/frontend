/** Increments, promotions and bonuses for one employee, and the full pay history. */
import { useCallback, useEffect, useRef, useState } from 'react'
import payrollEngineService from '../../services/payrollEngine.service'
import { formatCurrency } from '../../config/payrollEngine.config'
import { payrollError } from '../../utils/payrollError'

const FIELD = 'mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500'
const PRIMARY = 'rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50'
const SECONDARY = 'rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50'
const PARTS = [['basic', 'Basic salary'], ['housing', 'Housing allowance'], ['transport', 'Transport allowance'], ['home_leave', 'Home leave allowance']]
const TABS = [['increment', 'Salary increment'], ['promotion', 'Increment with promotion'], ['bonus', 'Bonus']]
const STATUS = {
  scheduled: ['Scheduled', 'bg-amber-50 text-amber-800'],
  applied: ['In effect', 'bg-emerald-50 text-emerald-800'],
  cancelled: ['Cancelled', 'bg-slate-100 text-slate-600'],
}

const pad = (n) => String(n).padStart(2, '0')
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const day = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const month = (value) => new Date(`${value}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const later = (a, b) => (a > b ? a : b)
// The same reference is sent again if a save is repeated, so a change is never recorded twice.
const newReference = () => {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const hex = [...b].map((x) => pad(x.toString(16))).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
const sum = (values) => PARTS.reduce((all, [key]) => all + (Number(values[key]) || 0), 0)
const percent = (from, to) => (from > 0 ? `${to >= from ? '+' : ''}${(((to - from) / from) * 100).toFixed(1)}%` : '')

const startForm = (kind, data) => ({
  reference: newReference(), kind, reason: '',
  effective_date: `${data.open_month}-01`, payroll_month: '', paid_outside: false,
  salary: Object.fromEntries(PARTS.map(([key]) => [key, data.current[key]])),
  designation: '', grade: data.current.grade,
  bonus_type: '', basis: 'amount', amount: '', times: '1', paid_on: today(),
})

function Notes({ items }) {
  return items?.length ? <ul className="mt-1 space-y-0.5 text-xs text-amber-800">{items.map((note) => <li key={note}>{note}.</li>)}</ul> : null
}

function Difference({ lines }) {
  return (
    <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
      {lines.map((line) => (
        <li key={line.month} className="px-3 py-2 text-sm">
          <div className="flex justify-between gap-4"><span className="text-slate-700">{month(line.month)} <span className="text-slate-500">({line.text})</span></span><span className="font-medium tabular-nums text-slate-900">{formatCurrency(line.amount)}</span></div>
          <Notes items={line.notes?.map((note) => note.replace(/\.$/, ''))} />
        </li>
      ))}
    </ul>
  )
}

function Review({ result, form }) {
  const bonus = result.kind === 'bonus'
  const due = Number(result.amount) > 0
  return (
    <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/50 p-4" data-testid="compensation-review">
      <h5 className="text-sm font-bold text-slate-900">Check before saving</h5>
      {bonus ? (
        <p className="text-sm text-slate-800">
          <b>{result.bonus_label}: {formatCurrency(result.amount)}</b>{form.basis === 'basic' && ` (${result.calculation[0].text})`}.{' '}
          {result.paid_outside ? `Kept in the history as paid on ${day(result.effective_date)}. Payroll does not pay it.` : `Paid with ${month(result.pay_month)} payroll.`}
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-800">
            Monthly total from {formatCurrency(result.previous_total)} to <b>{formatCurrency(result.new_total)}</b> ({percent(Number(result.previous_total), Number(result.new_total))}), effective {day(result.effective_date)}.
          </p>
          {result.kind === 'promotion' && (
            <p className="text-sm text-slate-800">Position: {result.previous.designation || 'none'} to <b>{result.new.designation || 'none'}</b>. Grade: {result.previous.grade || 'none'} to <b>{result.new.grade || 'none'}</b>.</p>
          )}
          <p className="text-sm text-slate-800">{month(result.payroll_from)} is the first payroll with the full new salary.</p>
          {due && (
            <div className="space-y-2">
              <p className="text-sm text-slate-800">
                Salary difference before that: <b>{formatCurrency(result.amount)}</b>. {result.paid_outside ? 'Recorded as already settled, so payroll does not pay it.' : `Paid with ${month(result.pay_month)} payroll.`}
              </p>
              <Difference lines={result.calculation} />
              <p className="text-xs text-slate-600">Overtime and leave encashment already paid in these months are not recalculated.</p>
            </div>
          )}
        </>
      )}
      <Notes items={result.notes?.map((note) => note.replace(/\.$/, ''))} />
    </div>
  )
}

function ChangeForm({ kind, data, employeeId, onSaved, onClose }) {
  const [form, setForm] = useState(() => startForm(kind, data))
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const bonus = kind === 'bonus'
  const change = (values) => { setResult(null); setError(''); setForm((old) => ({ ...old, ...values })) }
  const set = (name) => (e) => change({ [name]: e.target.value })
  const setPart = (name) => (e) => change({ salary: { ...form.salary, [name]: e.target.value } })
  const raiseAll = (e) => {
    const rate = Number(e.target.value)
    if (!e.target.value || !Number.isFinite(rate)) return change({ salary: startForm(kind, data).salary })
    change({ salary: Object.fromEntries(PARTS.map(([key]) => [key, (Math.round(Number(data.current[key]) * (100 + rate)) / 100).toFixed(2)])) })
  }

  const oldTotal = Number(data.current_total)
  const newTotal = sum(form.salary)
  const startMonth = form.effective_date.slice(0, 7)
  const firstPay = startMonth ? later(startMonth, data.open_month) : data.open_month
  const payMonth = form.payroll_month || (bonus ? data.open_month : firstPay)
  const backdated = !bonus && startMonth && startMonth < payMonth
  const partMonth = !bonus && startMonth === payMonth && form.effective_date.slice(8) !== '01'

  const body = () => ({
    reference: form.reference, kind, reason: form.reason,
    ...(bonus
      ? { bonus_type: form.bonus_type, basis: form.basis, amount: form.amount, times: form.times, paid_outside: form.paid_outside, ...(form.paid_outside ? { paid_on: form.paid_on } : { payroll_month: payMonth }) }
      : {
          effective_date: form.effective_date, payroll_month: payMonth, paid_outside: Boolean(form.paid_outside && (backdated || partMonth)),
          salary: Object.fromEntries(PARTS.map(([key]) => [key, form.salary[key] || '0'])),
          ...(kind === 'promotion' ? { designation: form.designation, grade: form.grade } : {}),
        }),
  })
  const run = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (result) onSaved(await payrollEngineService.saveCompensationChange(employeeId, body()))
      else setResult(await payrollEngineService.saveCompensationChange(employeeId, { ...body(), preview: true }))
    } catch (err) {
      setResult(null)
      setError(payrollError(err))
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={run} className="space-y-4 border-t border-slate-200 pt-4" aria-label={TABS.find(([key]) => key === kind)[1]}>
      {kind === 'promotion' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-slate-700">New position
            <input className={FIELD} maxLength={100} value={form.designation} onChange={set('designation')} placeholder={data.current.designation || 'Position'} />
          </label>
          <label className="text-sm text-slate-700">New grade
            <input className={FIELD} maxLength={128} list="compensation-grades" value={form.grade} onChange={set('grade')} />
            <datalist id="compensation-grades">{data.grades.map((grade) => <option key={grade} value={grade} />)}</datalist>
          </label>
        </div>
      )}

      {!bonus && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-700">Effective date
              <input required type="date" className={FIELD} value={form.effective_date} onChange={(e) => change({ effective_date: e.target.value, payroll_month: '' })} />
            </label>
            <label className="text-sm text-slate-700">Raise every part by % (optional)
              <input type="number" min="0" max={data.max_increase_pct} step="0.01" className={FIELD} onChange={raiseAll} />
            </label>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th className="px-3 py-2 font-semibold">Monthly ({data.currency})</th><th className="px-3 py-2 text-right font-semibold">Current</th><th className="w-40 px-3 py-2 text-right font-semibold">New</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {PARTS.map(([key, label]) => (
                  <tr key={key}>
                    <td className="px-3 py-1.5 text-slate-700">{label}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-600">{formatCurrency(data.current[key], { withSymbol: false })}</td>
                    <td className="px-3 py-1.5"><input aria-label={`New ${label.toLowerCase()}`} type="number" min="0" step="0.01" className={`${FIELD} mt-0 text-right tabular-nums`} value={form.salary[key]} onChange={setPart(key)} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 font-semibold text-slate-900"><tr><td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right tabular-nums">{formatCurrency(oldTotal, { withSymbol: false })}</td><td className="px-3 py-2 text-right tabular-nums">{formatCurrency(newTotal, { withSymbol: false })} <span className={newTotal < oldTotal ? 'text-rose-700' : 'text-emerald-700'}>{percent(oldTotal, newTotal)}</span></td></tr></tfoot>
            </table>
          </div>
        </>
      )}

      {bonus && (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm text-slate-700">Type
            <select required className={FIELD} value={form.bonus_type} onChange={set('bonus_type')}>
              <option value="">Select</option>
              {data.bonus_types.map((type) => <option key={type.code} value={type.code}>{type.label}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-700">Calculate as
            <select className={FIELD} value={form.basis} onChange={set('basis')}><option value="amount">Fixed amount</option><option value="basic">Number of basic salaries</option></select>
          </label>
          {form.basis === 'amount'
            ? <label className="text-sm text-slate-700">Amount ({data.currency})<input required type="number" min="0.01" step="0.01" className={FIELD} value={form.amount} onChange={set('amount')} /></label>
            : <label className="text-sm text-slate-700">Basic salaries<input required type="number" min="0.01" max="24" step="0.01" className={FIELD} value={form.times} onChange={set('times')} /></label>}
        </div>
      )}

      {(bonus || backdated || partMonth) && (
        <div className="space-y-3 rounded-lg bg-slate-50 p-3">
          {!bonus && <p className="text-sm text-slate-700">{backdated ? 'This increment is back-dated. The difference for the earlier months is paid together with one payroll.' : 'The effective date is inside the month. This month pays the current salary plus the difference for the remaining working days.'}</p>}
          <div className="flex flex-wrap items-end gap-4">
            {bonus && form.paid_outside
              ? <label className="text-sm text-slate-700">Paid on<input required type="date" max={today()} className={FIELD} value={form.paid_on} onChange={set('paid_on')} /></label>
              : (bonus || backdated) && !(form.paid_outside && !bonus) && <label className="text-sm text-slate-700">Pay with payroll of<input required type="month" min={bonus ? data.open_month : firstPay} className={FIELD} value={payMonth} onChange={set('payroll_month')} /></label>}
            <label className="flex items-center gap-2 py-1.5 text-sm text-slate-700">
              <input type="checkbox" checked={form.paid_outside} onChange={(e) => change({ paid_outside: e.target.checked })} />
              {bonus ? 'Already paid, keep as history only' : 'Difference is already settled, do not pay it'}
            </label>
          </div>
        </div>
      )}

      <label className="block text-sm text-slate-700">Reason
        <textarea required rows={2} maxLength={2000} className={FIELD} value={form.reason} onChange={(e) => { setError(''); setForm((old) => ({ ...old, reason: e.target.value })) }} placeholder="For example: yearly review, approval reference" />
      </label>

      {result && <Review result={result} form={form} />}
      {error && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={SECONDARY} onClick={onClose} disabled={busy}>Close</button>
        <button type="submit" className={PRIMARY} disabled={busy}>{busy ? 'Please wait…' : result ? 'Save' : 'Review'}</button>
      </div>
    </form>
  )
}

function paymentText(payment, bonus) {
  if (!payment) return ''
  const what = bonus ? 'Bonus' : 'Difference'
  const amount = formatCurrency(payment.amount)
  return {
    pending: () => `${what} ${amount} waits for ${month(payment.month)} payroll`,
    on_payslip: () => `${what} ${amount} is on the ${month(payment.month)} payslip, not released yet`,
    released: () => `${what} ${amount} paid with ${month(payment.month)} payroll`,
    applied: () => `${what} ${amount} added to ${month(payment.month)} payroll`,
    cancelled: () => `Payment of ${amount} was cancelled`,
    outside: () => (bonus ? `${amount} paid outside RADAI payroll` : `Difference ${amount} settled outside RADAI payroll`),
    missing: () => `${what} ${amount} was removed from Adjustments`,
  }[payment.state]?.() || ''
}

function HistoryItem({ record, canEdit, onCancelled }) {
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const bonus = record.kind === 'bonus'
  const [label, tone] = bonus && record.status === 'applied' ? ['Recorded', STATUS.applied[1]] : STATUS[record.status]
  const cancel = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { onCancelled(await payrollEngineService.cancelCompensationChange(record.id, reason)) } catch (err) { setError(payrollError(err)); setBusy(false) }
  }
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className={record.status === 'cancelled' ? 'text-slate-500' : 'text-slate-900'}>
          <p className="text-sm font-semibold">{bonus ? record.bonus_label : record.kind_label} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span></p>
          <p className="mt-0.5 text-sm tabular-nums">
            {bonus ? formatCurrency(record.amount) : <>{formatCurrency(record.previous_total)} to {formatCurrency(record.new_total)} ({percent(Number(record.previous_total), Number(record.new_total)) || 'new'})</>}
          </p>
        </div>
        <p className="text-sm text-slate-600">{bonus && !record.paid_outside ? month(record.effective_date.slice(0, 7)) : day(record.effective_date)}</p>
      </div>
      {!bonus && (record.previous.designation !== record.new.designation || record.previous.grade !== record.new.grade) && (
        <p className="mt-1 text-sm text-slate-700">{[['designation', 'Position'], ['grade', 'Grade']].filter(([key]) => record.previous[key] !== record.new[key]).map(([key, name]) => `${name}: ${record.previous[key] || 'none'} to ${record.new[key] || 'none'}`).join('. ')}</p>
      )}
      {record.payment && <p className="mt-1 text-sm text-slate-700">{paymentText(record.payment, bonus)}</p>}
      <p className="mt-1 text-xs text-slate-600">{record.reason.replace(/\.$/, '')}. {record.created_by ? `By ${record.created_by}, ` : ''}{day(record.created_at)}</p>
      {record.status === 'cancelled' && <p className="mt-1 text-xs text-slate-600">Cancelled{record.cancelled_by ? ` by ${record.cancelled_by}` : ''}: {record.cancel_reason}</p>}
      {!bonus && record.calculation.length > 0 && <details className="mt-2 text-xs text-slate-700"><summary className="cursor-pointer font-medium text-blue-700">Difference by month</summary><div className="mt-2"><Difference lines={record.calculation} /></div></details>}
      {canEdit && record.kind !== 'correction' && record.status !== 'cancelled' && !asking && (
        <button type="button" className="mt-2 text-xs font-semibold text-rose-700 hover:underline" onClick={() => setAsking(true)}>Cancel this entry</button>
      )}
      {asking && (
        <form onSubmit={cancel} className="mt-2 flex flex-wrap items-end gap-2">
          <label className="grow text-sm text-slate-700">Why is this cancelled?<input required autoFocus maxLength={2000} className={FIELD} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <button type="submit" disabled={busy} className="rounded-md bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">Cancel entry</button>
          <button type="button" disabled={busy} className={SECONDARY} onClick={() => { setAsking(false); setError('') }}>Keep</button>
          {error && <p role="alert" className="w-full rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        </form>
      )}
    </li>
  )
}

export default function CompensationChanges({ employeeId, onChanged }) {
  const [data, setData] = useState(null)
  const [kind, setKind] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const current = useRef(employeeId)
  current.current = employeeId

  const load = useCallback(async () => {
    try {
      const fresh = await payrollEngineService.getCompensation(employeeId)
      if (current.current === employeeId) setData(fresh)
    } catch (err) {
      if (current.current === employeeId) setError(err?.response?.status === 403 ? 'Pay history is available to HR, payroll and finance roles.' : payrollError(err))
    }
  }, [employeeId])
  useEffect(() => { setData(null); setKind(''); setError(''); setMessage(''); load() }, [load])

  const done = async (record, text) => {
    setKind('')
    setMessage(text)
    await load()
    onChanged?.(record)
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5" aria-label="Pay changes">
      <h4 className="text-sm font-bold text-slate-950">Pay changes</h4>
      {!data && !error && <p className="mt-3 text-sm text-slate-500">Loading…</p>}
      {error && <p className="mt-3 text-sm text-slate-600">{error}</p>}
      {data?.closed_reason && <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{data.closed_reason}</p>}
      {message && <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
      {data?.can_edit && (
        <div className="mt-3 flex flex-wrap gap-2">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={kind === key} onClick={() => { setMessage(''); setKind(kind === key ? '' : key) }}
              className={`rounded-md border px-3 py-2 text-sm font-semibold ${kind === key ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}>{label}</button>
          ))}
        </div>
      )}
      {data && kind && (
        <div className="mt-4">
          <ChangeForm key={kind} kind={kind} data={data} employeeId={employeeId} onClose={() => setKind('')}
            onSaved={(record) => done(record, record.kind === 'bonus' ? 'Bonus saved.' : record.status === 'scheduled' ? `Saved. The new salary starts on ${day(record.effective_date)}.` : 'Saved. The new salary is in effect.')} />
        </div>
      )}
      {data && (
        <div className="mt-5 border-t border-slate-200 pt-4">
          <h5 className="text-sm font-bold text-slate-900">History</h5>
          {data.records.length
            ? <ul className="divide-y divide-slate-100">{data.records.map((record) => <HistoryItem key={record.id} record={record} canEdit={data.can_edit} onCancelled={(saved) => done(saved, 'Entry cancelled. It stays in the history.')} />)}</ul>
            : <p className="mt-2 text-sm text-slate-600">No changes recorded yet. Changes made before this feature are not listed.</p>}
        </div>
      )}
    </section>
  )
}
