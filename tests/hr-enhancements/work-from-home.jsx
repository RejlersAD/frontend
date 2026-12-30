import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import rbac from '../../src/store/slices/rbacSlice'
import Payroll from '../../src/pages/HR/Payroll'
import '../../src/index.css'
// The real payroll page; the spec answers its requests with made-up people.
const user = { id: 'hr-1', is_superuser: false, roles: [{ code: 'hr_manager', name: 'HR Manager' }], permissions: [] }
const store = configureStore({ reducer: { rbac, auth: () => ({ user }) } })
createRoot(document.getElementById('root')).render(<Provider store={store}><MemoryRouter initialEntries={['/hr/payroll']}><Payroll /></MemoryRouter></Provider>)
