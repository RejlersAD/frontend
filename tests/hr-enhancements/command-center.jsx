import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import rbac from '../../src/store/slices/rbacSlice'
import HRCommandCenterView from '../../src/pages/HR/HRCommandCenterView'
import '../../src/index.css'
const store = configureStore({ reducer: { rbac, auth: () => ({ user: { id: 'hr-browser-test' } }) } })
window.visited = []
createRoot(document.getElementById('root')).render(<Provider store={store}><MemoryRouter><HRCommandCenterView monthRollup={{}} pending={{}} now={new Date()} lastUpdated={new Date()} navigate={route => window.visited.push(route)} setAutoRefresh={() => {}} onRefresh={() => {}} onOpenReport={() => {}} /></MemoryRouter></Provider>)
