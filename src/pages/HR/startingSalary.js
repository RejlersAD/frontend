// Shared by the Add employee form and the onboarding case. The backend owns the rules and the access.
export const SALARY_FIELDS = [
  ['basic', 'Basic salary'],
  ['housing', 'Housing allowance'],
  ['transport', 'Transport allowance'],
  ['home_leave', 'Home leave allowance'],
]
export const emptySalary = { basic: '', housing: '', transport: '', home_leave: '', payment_mode: '' }

const amount = (value) => Number(String(value || '').replace(/,/g, ''))
export const salaryTotal = (salary) => SALARY_FIELDS.reduce((sum, [key]) => sum + (amount(salary[key]) || 0), 0)
export const hasSalary = (salary) => SALARY_FIELDS.some(([key]) => String(salary[key] || '').trim())
export const formatMoney = (value, currency = 'AED') =>
  `${currency} ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const monthLabel = (value) =>
  new Date(`${value}-15T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

/** {field: message}; an empty salary is allowed, because it can be entered later. */
export function salaryErrors(salary) {
  if (!hasSalary(salary)) return {}
  const errors = {}
  SALARY_FIELDS.forEach(([key]) => {
    const text = String(salary[key] || '').replace(/,/g, '').trim()
    if (text && !/^\d{1,7}(\.\d{1,2})?$/.test(text)) errors[key] = 'Enter a valid amount with at most 2 decimals'
  })
  if (!errors.basic && !(amount(salary.basic) > 0)) errors.basic = 'Enter the basic salary'
  return errors
}
