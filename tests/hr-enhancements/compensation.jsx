import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import rbac from '../../src/store/slices/rbacSlice'
import HREmployees from '../../src/pages/HR/HREmployees'
import '../../src/index.css'
// The real employee page, opened on one made-up person's Compensation tab.
const user = { id: 'hr-1', is_superuser: false, roles: [{ code: 'hr_manager', name: 'HR Manager' }], permissions: [] }
const store = configureStore({ reducer: { rbac, auth: () => ({ user }) } })
createRoot(document.getElementById('root')).render(<Provider store={store}><MemoryRouter initialEntries={['/hr/employees?employee=E1&tab=compensation']}><HREmployees /></MemoryRouter></Provider>)
