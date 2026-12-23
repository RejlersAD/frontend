import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import rbac from '../../src/store/slices/rbacSlice'
import OnboardingOffboarding from '../../src/pages/HR/OnboardingOffboarding'
import '../../src/index.css'
const store = configureStore({ reducer: { rbac, auth: () => ({ user: { id: 'hr-browser-test' } }) } })
createRoot(document.getElementById('root')).render(<Provider store={store}><MemoryRouter initialEntries={['/hr/onboarding' + window.location.search]}><OnboardingOffboarding /></MemoryRouter></Provider>)
