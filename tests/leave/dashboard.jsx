import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter } from 'react-router-dom'
import '../../src/index.css'

// ?screen=ess renders the employee's own page; otherwise the HR leave page.
const ess = new URLSearchParams(window.location.search).get('screen') === 'ess'
const Page = React.lazy(() => (ess ? import('../../src/pages/HR/EmployeeSelfService') : import('../../src/pages/HR/Payroll')))
const user = { id: 'user-1', first_name: 'Test', last_name: 'Employee', is_staff: !ess, is_superuser: false }
const store = configureStore({
  reducer: {
    auth: (state = { isAuthenticated: true, user: { employee_id: 'E1', user } }) => state,
    rbac: (state = { currentUser: { roles: [{ code: ess ? 'employee' : 'hr_manager' }] } }) => state,
  },
})
createRoot(document.getElementById('root')).render(
  <Provider store={store}><MemoryRouter initialEntries={[ess ? '/hr/ess?tab=leave' : '/hr/leave']}>
    <React.Suspense fallback="Loading page"><Page module="leave" /></React.Suspense>
  </MemoryRouter></Provider>,
)
