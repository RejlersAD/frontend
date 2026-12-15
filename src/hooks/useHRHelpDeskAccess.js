import { useEffect, useState } from 'react'
import { hrHelpDeskService } from '../services/hrHelpDesk.service'

/**
 * Should the HR Help Desk link be shown? Holding the HR module is not enough (managers hold it too),
 * so the server decides. This only hides a link: the API checks every Help Desk request again.
 */
export default function useHRHelpDeskAccess(hasHRModule, userId) {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => {
    setAllowed(false)
    if (!hasHRModule) return undefined
    let live = true
    hrHelpDeskService.access().then(value => { if (live) setAllowed(value) }).catch(() => {})
    return () => { live = false }
  }, [hasHRModule, userId])
  return allowed
}
