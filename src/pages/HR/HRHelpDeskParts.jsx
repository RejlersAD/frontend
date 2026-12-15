import PropTypes from 'prop-types'
import { Link, useNavigate } from 'react-router-dom'
import { LockClosedIcon } from '@heroicons/react/24/outline'

/** Switch between the two Help Desk pages. */
export function HelpDeskTabs({ current }) {
  return <nav className="hd-tabs" aria-label="HR Help Desk">
    <Link to="/hr/help-desk" aria-current={current === 'requests' ? 'page' : undefined}>Requests</Link>
    <Link to="/hr/help-desk/report" aria-current={current === 'report' ? 'page' : undefined}>Report</Link></nav>
}
HelpDeskTabs.propTypes = { current: PropTypes.oneOf(['requests', 'report']).isRequired }

export function HelpDeskDenied() {
  const navigate = useNavigate()
  return <div className="hr-help-desk"><div className="hd-denied" role="alert"><LockClosedIcon />
    <h1>HR Help Desk is for HR staff only</h1>
    <p>HR enquiries are confidential. To ask HR something, raise a request in My Enquiries and choose Human Resources (HR).</p>
    <button type="button" className="hd-button hd-primary" onClick={() => navigate('/my-enquiries')}>Open My Enquiries</button></div></div>
}
