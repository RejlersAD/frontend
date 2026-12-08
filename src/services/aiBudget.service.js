import apiClient from './api.service'

// AI budgets (USD) per enterprise project, and API keys restricted to specific projects.
const ROOT = '/ai-budgets/'
const options = { suppressErrorToast: true }
const unwrap = request => request.then(response => response.data)

export const getBudgetAccess = () => unwrap(apiClient.get(`${ROOT}me/`, options))
export const listBudgets = (search = '', signal) => unwrap(apiClient.get(`${ROOT}budgets/`, { ...options, signal, params: search ? { search } : {} }))
export const getBudget = projectId => unwrap(apiClient.get(`${ROOT}budgets/${projectId}/`, options))
export const saveBudget = (projectId, body) => unwrap(apiClient.put(`${ROOT}budgets/${projectId}/`, body, options))
// Extra budget: for this month only (and added to the total cap, when there is one).
export const addExtra = (projectId, body) => unwrap(apiClient.post(`${ROOT}budgets/${projectId}/extra/`, body, options))
export const declineExtra = (projectId, requestId, reason) => unwrap(apiClient.post(`${ROOT}budgets/${projectId}/extra/${requestId}/decline/`, { reason }, options))
export const askExtra = (workspaceId, body) => unwrap(apiClient.post(`${ROOT}workspaces/${workspaceId}/extra/`, body, options))
export const listDedicatedKeys = signal => unwrap(apiClient.get(`${ROOT}dedicated-keys/`, { ...options, signal }))
export const setDedicatedKey = (credentialId, projectIds, reason, move = false) =>
  unwrap(apiClient.put(`${ROOT}dedicated-keys/${credentialId}/`, { project_ids: projectIds, reason, ...(move ? { move: true } : {}) }, options))
export const getKeyCandidates = credentialId => unwrap(apiClient.get(`${ROOT}dedicated-keys/${credentialId}/projects/`, options))
export const getWorkspaceUtilisation = (workspaceId, signal) => unwrap(apiClient.get(`${ROOT}workspaces/${workspaceId}/utilisation/`, { ...options, signal }))

export const budgetError = (error, fallback = 'The request could not be completed.') => {
  const data = error?.response?.data
  if (typeof data?.detail === 'string') return data.detail
  if (data && typeof data === 'object') {
    const first = Object.values(data).flat().find(value => typeof value === 'string')
    if (first) return first
  }
  return error?.message || fallback
}

export const usd = value => value === null || value === undefined || value === '' ? '—'
  : `$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// UI visibility only; the API checks every request. AI Budget Managers and platform administrators.
export const canManageAIBudgets = user => {
  const account = user?.user || user
  if (!account || account.is_active === false) return false
  const roles = user?.roles || account.roles || []
  return account.is_superuser === true || (Array.isArray(roles) && roles.some(role =>
    role?.is_active !== false && ['super_admin', 'admin', 'ict_admin', 'ai_budget_manager'].includes(role?.code || role?.role_code || role)))
}

export const BUDGET_STATES = {
  ok: ['Within budget', 'aib-ok'], warning: ['Near limit', 'aib-warn'], exhausted: ['Used up – paused', 'aib-bad'],
  no_budget: ['No budget', ''], no_cap: ['No cap set', ''], not_enforced: ['Not enforced', ''],
}
