import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter } from 'react-router-dom'
import '../../src/index.css'

// ?screen=ess renders the employee's own page; otherwise the HR leave page.
// ?encashment=1 renders the encashment screen that is hidden on the real page. ?view= is passed on as on the real page.
const query = new URLSearchParams(window.location.search)
const ess = query.get('screen') === 'ess'
const encashment = query.get('encashment') === '1'
const Page = React.lazy(() => (ess ? import('../../src/pages/HR/EmployeeSelfService') : encashment ? import('../../src/pages/HR/payroll/LeaveDashboard') : import('../../src/pages/HR/Payroll')))
const user = { id: 'user-1', first_name: 'Test', last_name: 'Employee', is_staff: !ess, is_superuser: false }
const store = configureStore({
  reducer: {
    auth: (state = { isAuthenticated: true, user: { employee_id: 'E1', user } }) => state,
    rbac: (state = { currentUser: { roles: [{ code: ess ? 'employee' : 'hr_manager' }] } }) => state,
  },
})
createRoot(document.getElementById('root')).render(
  <Provider store={store}><MemoryRouter initialEntries={[ess ? '/hr/ess?tab=leave' : `/hr/leave${query.get('view') ? `?view=${query.get('view')}` : ''}`]}>
    <React.Suspense fallback="Loading page"><Page {...(encashment ? { showEncashment: true } : { module: 'leave' })} /></React.Suspense>
  </MemoryRouter></Provider>,
)
