import { useCallback, useEffect, useRef, useState } from 'react'
import { talentAcquisitionService as service } from '../../services/talentAcquisition.service'

const EMPTY = { data: null, denied: false, error: false }

// Each source fails on its own, so one unavailable list never hides the other or the onboarding cases.
function useSource(request, refreshKey) {
  const [state, setState] = useState(EMPTY)
  const latest = useRef(0)
  const load = useCallback(() => {
    const call = ++latest.current
    const update = change => { if (call === latest.current) setState(change) }
    return request()
      .then(data => update({ data, denied: false, error: false }))
      .catch(failure => {
        // These lists hold personal data: without Human Resources access nothing from them is shown.
        const denied = [401, 403].includes(failure?.response?.status)
        update(previous => (denied ? { data: null, denied, error: false } : { ...previous, error: true }))
      })
  }, [request])
  useEffect(() => { load() }, [load, refreshKey])
  useEffect(() => () => { latest.current += 1 }, [])
  return { ...state, load }
}

/** People chosen in Talent Acquisition and submitted pre-onboarding forms, for Employee workflows. */
export default function useEmployeeJourney(refreshKey) {
  const hires = useSource(service.hiringProgress, refreshKey)
  const forms = useSource(service.preOnboardingForms, refreshKey)
  return { hires, forms }
}
