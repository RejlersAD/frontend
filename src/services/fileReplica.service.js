import apiClient from './api.service'

const ROOT = '/file-replica'
const READ_TIMEOUT_MS = 30000
const unwrap = request => request.then(response => response.data)
const requestOptions = { suppressErrorToast: true }
const readAll = async (path, params = {}, signal) => {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  else signal?.addEventListener('abort', cancel, { once: true })
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('Loading server data timed out. Please retry.')
      error.isTimeout = true
      reject(error)
      controller.abort()
    }, READ_TIMEOUT_MS)
  })
  const load = async () => {
    const items = [], nextPages = new Set()
    let page = 1
    let more = true
    while (more) {
      const data = await unwrap(apiClient.get(`${ROOT}/${path}/`, { ...requestOptions, timeout: READ_TIMEOUT_MS, params: { ...params, page }, signal: controller.signal }))
      items.push(...(Array.isArray(data) ? data : data?.results || []))
      more = Boolean(data?.next)
      if (more && nextPages.has(String(data.next))) throw new Error('The server returned a repeated results page. Please retry.')
      if (more) nextPages.add(String(data.next))
      page += 1
    }
    return items
  }
  try { return await Promise.race([load(), deadline]) }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel) }
}

export const listSources = signal => readAll('sources', {}, signal)
export const listScans = id => unwrap(apiClient.get(`${ROOT}/sources/${id}/scans/`, requestOptions))
export const createSource = body => unwrap(apiClient.post(`${ROOT}/sources/`, body, requestOptions))
export const updateSource = (id, body) => unwrap(apiClient.patch(`${ROOT}/sources/${id}/`, body, requestOptions))
export const rotateToken = id => unwrap(apiClient.post(`${ROOT}/sources/${id}/rotate-token/`, {}, requestOptions))
export const listScopes = (params, signal) => readAll('scopes', params, signal)
export const updateScope = (id, body) => unwrap(apiClient.patch(`${ROOT}/scopes/${id}/`, body, requestOptions))
export const listEntries = (params, signal) => unwrap(apiClient.get(`${ROOT}/entries/`, { ...requestOptions, params, signal }))
export const downloadEntry = (id, inline = false) => unwrap(apiClient.get(`${ROOT}/entries/${id}/download/`, {
  ...requestOptions, responseType: 'blob', params: inline ? { inline: 1 } : undefined,
}))
export const extractEntry = id => unwrap(apiClient.post(`${ROOT}/entries/${id}/extract/`, {}, { ...requestOptions, timeout: 120000 }))
export const listExtractions = (id, signal) => unwrap(apiClient.get(`${ROOT}/entries/${id}/extractions/`, { ...requestOptions, signal }))
export const reviewExtraction = (id, body) => unwrap(apiClient.post(`${ROOT}/extractions/${id}/review/`, body, requestOptions))

export const itemsFrom = data => Array.isArray(data) ? data : data?.results || []
export const replicaError = (error, fallback = 'The request could not be completed.') => {
  const data = error?.response?.data
  if (typeof data?.detail === 'string') return data.detail
  if (typeof data?.error === 'string') return data.error
  if (data && !(data instanceof Blob) && typeof data === 'object') {
    return Object.entries(data).map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(', ') : value}`).join('; ')
  }
  return error?.message || fallback
}

// Navigation is a convenience; the API independently enforces administrative access.
export const canManageReplica = user => {
  const account = user?.user || user
  const roles = user?.roles || account?.roles || []
  return account?.is_superuser === true || (Array.isArray(roles) && roles.some(role =>
    role?.is_active !== false && ['super_admin', 'admin', 'ict_admin'].includes(role?.code || role?.role_code || role))
  )
}

// ---- RADAI-managed project files (S3 is the master; administrators have full control)
// Project Files lists projects created in RADAI; includeHidden adds synced, placeholder and admin-hidden ones (with why).
export const managedOverview = (includeHidden = false) => unwrap(apiClient.get(`${ROOT}/managed/overview/`, { ...requestOptions, params: includeHidden ? { include_hidden: '1' } : {} }))
export const setProjectHidden = (projectId, hidden) => unwrap(apiClient.post(`${ROOT}/managed/projects/${projectId}/visibility/`, { hidden }, requestOptions))
export const importStandardZip = file => { const body = new FormData(); body.append('file', file); return unwrap(apiClient.post(`${ROOT}/managed/standard/import/`, body, { ...requestOptions, timeout: 300000 })) }
export const importBuiltInStandard = () => unwrap(apiClient.post(`${ROOT}/managed/standard/import/`, { source: 'default' }, { ...requestOptions, timeout: 300000 }))
export const setupAllProjects = () => unwrap(apiClient.post(`${ROOT}/managed/setup-all/`, {}, requestOptions))
// Departments (disciplines) of the Project Setup Standard; a new project sends its choice in custom_fields.
export const DEPARTMENTS_FIELD = 'project_files_departments'
export const departmentCatalogue = () => unwrap(apiClient.get(`${ROOT}/managed/departments/`, requestOptions))
export const scopeDepartments = scope => unwrap(apiClient.get(`${ROOT}/scopes/${scope}/departments/`, requestOptions)).then(data => data.departments)
export const changeDepartments = (scope, departments) => unwrap(apiClient.post(`${ROOT}/scopes/${scope}/departments/`, { departments }, { ...requestOptions, timeout: 300000 }))
export const setupProjectFiles = (projectId, departments = null) => unwrap(apiClient.post(`${ROOT}/managed/projects/${projectId}/setup/`, departments ? { departments } : {}, { ...requestOptions, timeout: 300000 }))
export const listManagedScopes = (purpose = 'projects', signal) => readAll('scopes', { purpose }, signal)
export const getScope = id => unwrap(apiClient.get(`${ROOT}/scopes/${id}/`, requestOptions))
export const listFolder = (scope, parentPath, signal) => readAll('entries', { scope, parent_path: parentPath }, signal)
export const listTrash = (scope, signal) => readAll('entries', { scope, trash: 1 }, signal)
export const createFolder = (scope, parentPath, name) => unwrap(apiClient.post(`${ROOT}/entries/folder/`, { scope, parent_path: parentPath, name }, requestOptions))
export const uploadFiles = (scope, parentPath, files, onUploadProgress) => {
  const body = new FormData()
  body.append('scope', scope)
  body.append('parent_path', parentPath)
  Array.from(files).forEach(file => body.append('file', file))
  return unwrap(apiClient.post(`${ROOT}/entries/upload/`, body, { ...requestOptions, timeout: 600000, onUploadProgress }))
}
export const renameEntry = (id, name) => unwrap(apiClient.post(`${ROOT}/entries/${id}/rename/`, { name }, requestOptions))
// Folder advice for files about to be uploaded: {name: {path, folder, reason, confidence, doc_id, rename} | null}.
export const suggestPlacement = (scope, names) => unwrap(apiClient.post(`${ROOT}/scopes/${scope}/placement/`, { names }, requestOptions)).then(data => data.suggestions || {})
// Project knowledge: files pinned "Use in chat" are given to RAD Intelligence with every question.
export const setUseInChat = (id, value) => unwrap(apiClient.post(`${ROOT}/entries/${id}/chat/`, { use_in_chat: value }, requestOptions))
export const listPinned = (scope, signal) => readAll('entries', { scope, use_in_chat: '1' }, signal)
export const moveEntry = (id, parentPath) => unwrap(apiClient.post(`${ROOT}/entries/${id}/move/`, { parent_path: parentPath }, requestOptions))
export const deleteEntry = id => unwrap(apiClient.post(`${ROOT}/entries/${id}/delete/`, {}, requestOptions))
export const restoreEntry = id => unwrap(apiClient.post(`${ROOT}/entries/${id}/restore/`, {}, requestOptions))
export const listVersions = id => unwrap(apiClient.get(`${ROOT}/entries/${id}/versions/`, requestOptions))
export const restoreVersion = (id, version) => unwrap(apiClient.post(`${ROOT}/entries/${id}/restore-version/`, { version }, requestOptions))
export const downloadVersion = (id, version) => unwrap(apiClient.get(`${ROOT}/entries/${id}/download/`, { ...requestOptions, responseType: 'blob', params: { version } }))
export const listGrants = scope => unwrap(apiClient.get(`${ROOT}/scopes/${scope}/access/`, requestOptions))
export const grantAccess = (scope, user, role) => unwrap(apiClient.post(`${ROOT}/scopes/${scope}/access/`, { user, role }, requestOptions))
export const revokeAccess = (scope, user) => unwrap(apiClient.delete(`${ROOT}/scopes/${scope}/access/${user}/`, requestOptions))
export const listChanges = scope => unwrap(apiClient.get(`${ROOT}/scopes/${scope}/audit/`, requestOptions))
export const searchEmployees = (search, signal) => unwrap(apiClient.get('/users/employees/active_employees/', {
  ...requestOptions, signal, params: { search: search.trim().split(/\s+/)[0], minimal: 'true' },
}))
export const findProjectScope = (projectId, signal) => readAll('scopes', { purpose: 'projects', project: projectId }, signal)
export const listJobs = (scope, signal) => readAll('jobs', { scope }, signal)
export const planDeliverable = (scope, action) => {
  const params = new URLSearchParams({ scope, doc_id: action.doc_id || '' })
  ;(action.sources || []).forEach(name => params.append('source', name))
  ;(action.attachments || []).forEach(name => params.append('attachment', name))
  if (action.check) params.append('check', '1')
  if (action.against) params.append('against', action.against)
  return unwrap(apiClient.get(`${ROOT}/jobs/plan/?${params}`, requestOptions))
}
export const getJob = id => unwrap(apiClient.get(`${ROOT}/jobs/${id}/`, requestOptions))
export const startJob = (scope, kind, params = {}, origin = {}) => unwrap(apiClient.post(`${ROOT}/jobs/`, { scope, kind, params, origin }, requestOptions))
