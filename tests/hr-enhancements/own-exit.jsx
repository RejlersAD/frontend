import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { InitiateExitModal } from '../../src/pages/HR/OnboardingOffboarding'
import '../../src/index.css'

// The exit form exactly as Career Profile > Leave Rejlers opens it.
function Harness() {
  const [done, setDone] = useState(false)
  return done ? <p>Exit submitted</p> : <InitiateExitModal initialEmployeeId={42} lockEmployee onClose={() => {}} onSuccess={() => setDone(true)} />
}
createRoot(document.getElementById('root')).render(<Harness />)
