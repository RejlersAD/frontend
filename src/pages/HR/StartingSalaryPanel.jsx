/**
 * Starting salary on an onboarding case. Shown only to people who can open Payroll (the backend
 * answers 403 to everyone else, and then nothing is shown). Saved on the record Payroll reads.
 */
import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import * as Icons from '@heroicons/react/24/outline'
import payrollEngineService from '../../services/payrollEngine.service'
import { payrollError } from '../../utils/payrollError'
import { emptySalary, formatMoney, monthLabel, SALARY_FIELDS, salaryErrors, salaryTotal } from './startingSalary'
import './StartingSalaryPanel.css'

export default function StartingSalaryPanel({ userId, joiningDate }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    setError('')
    payrollEngineService.getStartingSalary(userId)
      .then((next) => { if (current) setData(next) })
      .catch((e) => { if (current && ![403, 404].includes(e?.response?.status)) setError(payrollError(e)) })
    return () => { current = false }
  }, [userId, joiningDate, attempt])

  if (!data && !error) return null
  const saved = Number(data?.total) > 0
  const edit = () => {
    setErrors({}); setError('')
    setForm({ ...emptySalary, ...(saved ? data.salary : {}), payment_mode: data.payment_mode })
  }
  const save = async (event) => {
    event.preventDefault()
    const found = salaryErrors(form)
    if (!Object.keys(found).length && !(salaryTotal(form) > 0)) found.basic = 'Enter the basic salary'
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true); setError('')
    try {
      setData(await payrollEngineService.saveStartingSalary(userId, form))
      setForm(null)
    } catch (e) { setError(payrollError(e)) } finally { setSaving(false) }
  }

  const pay = data?.first_pay
  const notes = data && saved && data.on_payroll && pay?.month ? [
    `First paid in the ${monthLabel(pay.month)} payroll.`,
    pay.missed.length > 0 && `${pay.missed.map(monthLabel).join(' and ')} is already approved. The days missed are proposed under Joiners and leavers on the next payroll.`,
    ...data.notes,
  ].filter(Boolean) : []

  return (
    <section className="onboarding-case-panel starting-salary" aria-labelledby="starting-salary-title">
      <h2 id="starting-salary-title"><Icons.BanknotesIcon aria-hidden="true" />Starting salary</h2>
      {error && <p className="onboarding-case-message is-error" role="alert">{error}
        {!data && <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>}</p>}
      {data && form ? (
        <form onSubmit={save} noValidate>
          {SALARY_FIELDS.map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`starting-salary-${key}`}>{label} ({data.currency})</label>
              <input id={`starting-salary-${key}`} inputMode="decimal" autoComplete="off" value={form[key]} disabled={saving}
                aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `starting-salary-${key}-error` : undefined}
                onChange={(event) => { setForm({ ...form, [key]: event.target.value }); setErrors({ ...errors, [key]: undefined }) }} />
              {errors[key] && <p className="starting-salary-error" id={`starting-salary-${key}-error`}>{errors[key]}</p>}
            </div>
          ))}
          <div>
            <label htmlFor="starting-salary-mode">Payment method</label>
            <select id="starting-salary-mode" value={form.payment_mode} disabled={saving}
              onChange={(event) => setForm({ ...form, payment_mode: event.target.value })}>
              {data.payment_modes.map((mode) => <option key={mode.code} value={mode.code}>{mode.label}</option>)}
            </select>
          </div>
          <p className="starting-salary-total"><span>Monthly total</span><strong>{formatMoney(salaryTotal(form), data.currency)}</strong></p>
          <footer>
            <button type="button" className="onboarding-case-button" disabled={saving} onClick={() => { setForm(null); setError('') }}>Cancel</button>
            <button type="submit" className="onboarding-case-button is-primary" disabled={saving}>{saving ? 'Saving…' : 'Save salary'}</button>
          </footer>
        </form>
      ) : data && <>
        {saved ? (
          <dl>
            {SALARY_FIELDS.filter(([key]) => Number(data.salary[key]) > 0).map(([key, label]) => (
              <div key={key}><dt>{label}</dt><dd>{formatMoney(data.salary[key], data.currency)}</dd></div>))}
            <div className="starting-salary-total"><dt>Monthly total</dt><dd>{formatMoney(data.total, data.currency)}</dd></div>
          </dl>
        ) : data.needed && <p className="starting-salary-missing">No salary is entered yet, so this person will not be paid.</p>}
        {saved && !data.on_payroll && data.needed && <p className="starting-salary-missing">This person is not on payroll. Save the salary to add them.</p>}
        {notes.map((note) => <p key={note} className="onboarding-case-muted">{note}</p>)}
        {data.locked_reason && <p className="onboarding-case-muted">{data.locked_reason}</p>}
        {data.can_edit && <button type="button" className="onboarding-case-button" onClick={edit}>
          <Icons.PencilSquareIcon aria-hidden="true" />{saved ? 'Change salary' : 'Enter salary'}</button>}
      </>}
    </section>
  )
}

StartingSalaryPanel.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  joiningDate: PropTypes.string,
}
