import React from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import NotificationBell from '../../src/components/notifications/NotificationBell'
import ApprovalsCommandCenter from '../../src/pages/ApprovalsCommandCenter'
import NotificationPanel from '../../src/pages/NotificationPanel'
import '../../src/index.css'

const actor = { id: 99, is_superuser: true, email: 'administrator@example.test' }
const state = { auth: { isAuthenticated: true, user: actor }, rbac: { currentUser: { ...actor, roles: [{ code: 'super_admin' }] } } }
const store = { getState: () => state, subscribe: () => () => {}, dispatch: () => {} }

createRoot(document.getElementById('sync-test')).render(
  <Provider store={store}><MemoryRouter initialEntries={['/approvals']}>
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="flex items-center gap-6 border-b border-slate-200 bg-white px-6" style={{ height: 56, flex: 'none' }}>
        <Link to="/approvals">Open approvals</Link><Link to="/notifications">Open notifications</Link><NotificationBell />
      </header>
      <main style={{ flex: 1, minHeight: 0 }}><Routes>
        <Route path="/approvals" element={<ApprovalsCommandCenter />} />
        <Route path="/notifications" element={<NotificationPanel />} />
      </Routes></main>
    </div>
  </MemoryRouter></Provider>,
)
