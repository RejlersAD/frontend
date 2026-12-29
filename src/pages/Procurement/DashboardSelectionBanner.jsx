import PropTypes from 'prop-types'
import { dayLabel, icvLabel, monthLabel } from './procurementDashboardModel'
import './DashboardSelectionBanner.css'

/** Says why a register opened from the Dashboard is limited, and lifts the limit. */
export default function DashboardSelectionBanner({ selection }) {
  if (!selection.active || selection.loading) return null
  const { data, error, clear } = selection
  const details = data ? [dayLabel(data.focus?.day) || monthLabel(data.focus?.month), data.focus?.icv && `ICV score ${icvLabel(data.focus.icv)}`, data.focus?.supplier_name].filter(Boolean).join(' · ') : ''
  return <div className="dashboard-selection" role={error ? 'alert' : 'status'}>
    <span>{error ? <><strong>Showing all records.</strong> {error}</> : <><strong>From the Dashboard: {data.label}</strong> ({data.count}){details && ` · ${details}`}</>}</span>
    <button type="button" onClick={clear}>{error ? 'Dismiss' : 'Show all records'}</button>
  </div>
}
DashboardSelectionBanner.propTypes = { selection: PropTypes.object.isRequired }
