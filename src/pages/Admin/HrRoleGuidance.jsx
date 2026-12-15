import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'

/** What the HR role opens, how someone approves without it, and which holders HR does not know as HR. */
export default function HrRoleGuidance({ holders }) {
  const count = category => (holders || []).filter(row => row.category === category).length
  const outside = count('not_hr'), check = count('check')
  return <section className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-slate-800" aria-labelledby="hr-role-guidance">
    <h3 id="hr-role-guidance" className="font-semibold text-slate-900">This role is for HR staff only</h3>
    <p>It opens all employee records, salaries, payslips, leave, attendance and onboarding for the whole company.</p>
    <p><strong>To let someone approve requests, do not add them here.</strong> Make them the reporting manager on the employee record, or the project manager on the project. Requests then reach them on the <Link className="underline" to="/approvals">Approvals page</Link>, and they see only what is waiting for their decision.</p>
    {holders && (outside + check > 0
      ? <p role="status">{outside} {outside === 1 ? 'person' : 'people'} with this role {outside === 1 ? 'is' : 'are'} not recorded as HR staff{check ? `, and ${check} more should be checked` : ''}. They keep their assigned approvals if you remove this role.</p>
      : <p role="status">Everyone with this role is recorded as HR staff or is a Super Administrator.</p>)}
  </section>
}
HrRoleGuidance.propTypes = { holders: PropTypes.array }

export function HolderMark({ holder }) {
  if (!holder || !['not_hr', 'check'].includes(holder.category)) return null
  const notes = [holder.reason,
    holder.probation_drafts > 0 && `${holder.probation_drafts} open probation review(s) need this role: finish them first.`].filter(Boolean)
  return <small style={{ color: '#92400e', fontWeight: 600 }} title={notes.join(' ')}>
    {holder.category_label}{holder.probation_drafts > 0 ? ' · has an open probation review' : ''}
  </small>
}
HolderMark.propTypes = { holder: PropTypes.object }
