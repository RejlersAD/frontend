import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { CircleDollarSign } from 'lucide-react'
import { BUDGET_STATES, getWorkspaceBudget, usd } from '../services/aiBudget.service'

/** AI budget of the enterprise project this RAD Intelligence project is linked to (what is left, and when AI pauses). */
export default function RadaiProjectBudget({ project, card, muted }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let live = true
    getWorkspaceBudget(project.id).then(result => { if (live) setData(result) }).catch(() => { if (live) setData(null) })
    return () => { live = false }
  }, [project.id, project.enterprise_project_id])
  if (!data?.linked || !data.visible || !data.has_budget) return null
  const [label] = BUDGET_STATES[data.state] || [data.state]
  const pct = Math.min(100, data.percent_used || 0)
  const tone = data.state === 'exhausted' ? 'bg-[var(--rd-danger)]' : data.state === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
  return <div className={`${card} lg:col-span-3`} aria-label="AI budget">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold"><CircleDollarSign size={16} />AI budget · {data.project_code}</div>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${data.state === 'exhausted' ? 'bg-[var(--rd-danger-soft)] text-[var(--rd-danger)]' : 'bg-[var(--rd-surface-subtle)]'}`}>{label}</span>
    </div>
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--rd-surface-subtle)]" role="img" aria-label={`${data.percent_used ?? 0}% of the AI budget used`}>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
    <p className={`mt-2 text-sm ${muted}`}>
      {data.remaining_usd !== null ? <><strong className="text-[var(--rd-text)]">{usd(data.remaining_usd)}</strong> left</> : 'No cap'}
      {data.monthly_usd !== null && <> · this month {usd(data.spent_month_usd)} of {usd(data.monthly_usd)}</>}
      {data.total_usd !== null && <> · total {usd(data.spent_total_usd)} of {usd(data.total_usd)}</>}
    </p>
    {data.state === 'exhausted' && <p className="mt-1 text-sm text-[var(--rd-danger)]">AI answers for this project are paused until an AI budget manager raises the budget.</p>}
  </div>
}

RadaiProjectBudget.propTypes = { project: PropTypes.object.isRequired, card: PropTypes.string, muted: PropTypes.string }
