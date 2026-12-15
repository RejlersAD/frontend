import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import apiClient from '../../services/api.service'
import { readSelection } from './procurementDashboardModel'

const IDLE = { key: '', data: null, error: '' }

/** Limits a register to the exact records behind the Dashboard number that opened it. */
export function useDashboardSelection(kind) {
  const { pathname, search } = useLocation(), navigate = useNavigate()
  const key = useMemo(() => {
    const selection = readSelection(search, kind)
    return selection ? JSON.stringify(selection) : ''
  }, [search, kind])
  const [result, setResult] = useState(IDLE)
  useEffect(() => {
    if (!key) { setResult(IDLE); return undefined }
    const controller = new AbortController()
    apiClient.get('/procurement/governance/records/', { params: JSON.parse(key), signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        if (!Array.isArray(data?.ids)) throw new Error('Invalid dashboard list')
        setResult({ key, data, error: '' })
      })
      .catch(problem => { if (!controller.signal.aborted) setResult({ key, data: null, error: problem.response?.data?.detail || 'The Dashboard selection could not be loaded.' }) })
    return () => controller.abort()
  }, [key])
  const current = result.key === key ? result : IDLE
  const ids = useMemo(() => current.data ? new Set(current.data.ids.map(String)) : null, [current.data])
  return {
    active: Boolean(key), loading: Boolean(key) && !current.data && !current.error,
    error: current.error, data: current.data, ids, clear: () => navigate(pathname),
  }
}
