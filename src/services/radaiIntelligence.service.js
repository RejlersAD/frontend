import apiClient, { apiClientLongTimeout } from './api.service'
import { STORAGE_KEYS } from '../config/app.config'

const base = projectId => `/projects/${encodeURIComponent(projectId)}/`
const unwrap = request => request.then(response => response.data)

export const getProjectInstructions = projectId => unwrap(apiClient.get(`${base(projectId)}ai-instructions/`))
export const saveProjectInstructions = (projectId, payload) => unwrap(apiClient.put(`${base(projectId)}ai-instructions/`, payload))
export const getProjectActivity = projectId => unwrap(apiClient.get(`${base(projectId)}ai-activity/`))
export const listProjectKnowledge = (projectId, q = '', page = 1) => unwrap(apiClient.get(`${base(projectId)}ai-knowledge/`, { params: { ...(q ? { q } : {}), page } }))
export const linkProjectDocument = (projectId, documentId) => unwrap(apiClient.post(`${base(projectId)}ai-knowledge/`, { project_document_id: documentId }))
export const linkCrsRevision = (projectId, revisionId) => unwrap(apiClient.post(`${base(projectId)}ai-knowledge/`, { crs_revision_id: revisionId }))
export const getKnowledgeSource = (projectId, sourceId) => unwrap(apiClient.get(`${base(projectId)}ai-knowledge/${sourceId}/`))
export const unlinkKnowledgeSource = (projectId, sourceId) => unwrap(apiClient.delete(`${base(projectId)}ai-knowledge/${sourceId}/`))
export const retryKnowledgeSource = (projectId, sourceId) => unwrap(apiClient.post(`${base(projectId)}ai-knowledge/${sourceId}/process/`, {}))

const conversations = projectId => `${base(projectId)}ai-conversations/`
export const listConversations = (projectId, params = {}) => unwrap(apiClient.get(conversations(projectId), { params }))
export const createConversation = projectId => unwrap(apiClient.post(conversations(projectId), {}))
export const getConversation = (projectId, id) => unwrap(apiClient.get(`${conversations(projectId)}${id}/`))
export const renameConversation = (projectId, id, title) => unwrap(apiClient.patch(`${conversations(projectId)}${id}/`, { title }))
export const archiveConversation = (projectId, id) => unwrap(apiClient.delete(`${conversations(projectId)}${id}/`))
export const sendConversationMessage = (projectId, id, question, requestId, tool = null) => unwrap(apiClient.post(`${conversations(projectId)}${id}/send/`, { question, request_id: requestId, ...(tool ? { tool } : {}) }, { timeout: 90000 }))
export const listEngineeringEvidence = projectId => unwrap(apiClient.get('/pid-checker-v2/engineering-evidence/', { params: { project_id: projectId } }))
export const getEngineeringReview = extractionId => unwrap(apiClient.get(`/pid-checker-v2/engineering-evidence/${encodeURIComponent(extractionId)}/review/`))
export const validateEngineeringEvidence = (extractionId, lineListId) => unwrap(apiClient.post(`/pid-checker-v2/engineering-evidence/${encodeURIComponent(extractionId)}/validate/`, { line_list_id: lineListId }))
export const submitEngineeringReview = extractionId => unwrap(apiClient.post(`/pid-checker-v2/engineering-evidence/${encodeURIComponent(extractionId)}/submit/`, {}))
export const listLineLists = () => unwrap(apiClient.get('/pid-checker-v2/line-lists/'))
export const compareKnowledgeRevisions = (projectId, leftId, rightId) => unwrap(apiClient.post(`${base(projectId)}ai-compare/`, { left_source_id: leftId, right_source_id: rightId }))
export const listEPCWorkItems = projectId => unwrap(apiClient.get('/project-control/epc-work-items/', { params: { project: projectId } }))

const aiBase = '/ai-workspaces/'
// General chat (no project) always offers Gemini Flash; a project offers the models its owner chose.
export const listAIChatModels = (projectId) => unwrap(apiClient.get(`${aiBase}models/`, { params: projectId ? { project: projectId } : {} }))
// Latest chat models each configured provider offers (for a project owner to choose from).
export const listAIModelCatalog = projectId => unwrap(apiClient.get(`${aiBase}models/catalog/`, { timeout: 60000, params: projectId ? { project: projectId } : {} }))
// Tokens and estimated cost (AED and USD): this chat, your month, and the project for its owner.
// What the signed-in person may use: full (general chat, new projects) or only the projects they were added to.
export const getAIAccess = () => unwrap(apiClient.get(`${aiBase}access/`, { suppressErrorToast: true }))
export const getAIUsage = (params) => unwrap(apiClient.get(`${aiBase}usage/`, { params, suppressErrorToast: true }))
const aiProject = id => `${aiBase}${encodeURIComponent(id)}/`
const aiConversations = id => id ? `${aiProject(id)}conversations/` : `${aiBase}general/conversations/`
export const listAIProjects = () => unwrap(apiClient.get(aiBase))
export const createAIProject = payload => unwrap(apiClient.post(aiBase, payload))
export const getAIProject = id => unwrap(apiClient.get(aiProject(id)))
export const updateAIProject = (id, payload) => unwrap(apiClient.patch(aiProject(id), payload))
export const archiveAIProject = id => unwrap(apiClient.delete(aiProject(id)))
// Archived projects: the owner (or an administrator) can restore them or delete them permanently.
export const listArchivedAIProjects = () => unwrap(apiClient.get(`${aiBase}archived/`))
export const restoreAIProject = id => unwrap(apiClient.post(`${aiProject(id)}restore/`, {}))
export const deleteAIProjectPermanently = (id, confirmName) => unwrap(apiClient.delete(`${aiProject(id)}permanent/`, { data: { confirm_name: confirmName } }))
export const listAIMembers = id => unwrap(apiClient.get(`${aiProject(id)}members/`))
export const addAIMember = (id, payload) => unwrap(apiClient.post(`${aiProject(id)}members/`, payload))
// Owner: add an AI project member to the linked RADAI project's team (opens Project Files and the register for them).
export const addAIMemberToProjectTeam = (id, userId) => unwrap(apiClient.post(`${aiProject(id)}members/${encodeURIComponent(userId)}/project-team/`))
// RADAI engineering standard (rulebook as AI-project instructions) from R:\Projects\RADAI.
export const getEngineeringStandard = () => unwrap(apiClient.get(`${aiBase}engineering-standard/`))
// Engineering register of the linked project (R: Deliverables Register kept live in RADAI).
// Next best actions for the linked project (late / waiting / missing documents, where files belong, health score).
export const getAIAdvisor = id => unwrap(apiClient.get(`${aiProject(id)}advisor/`, { suppressErrorToast: true }))
export const getAIRegister = id => unwrap(apiClient.get(`${aiProject(id)}register/`, { suppressErrorToast: true }))
export const seedAIRegister = id => unwrap(apiClient.post(`${aiProject(id)}register/`, { action: 'seed' }))
export const importAIRegister = (id, file) => { const body = new FormData(); body.append('file', file); return unwrap(apiClientLongTimeout.post(`${aiProject(id)}register/import/`, body)) }
// Primavera P6 schedule (.xer): preview the matches first, then apply the rows a person accepts.
export const previewAIRegisterSchedule = (id, file) => { const body = new FormData(); body.append('file', file); return unwrap(apiClientLongTimeout.post(`${aiProject(id)}register/schedule/`, body)) }
export const applyAIRegisterSchedule = (id, file, rows) => unwrap(apiClientLongTimeout.post(`${aiProject(id)}register/schedule/`, { action: 'apply', file, rows }))
export const getAIRegisterManagers = id => unwrap(apiClient.get(`${aiProject(id)}register/project-managers/`, { suppressErrorToast: true }))
export const updateAIRegisterRow = (id, docId, body) => unwrap(apiClient.patch(`${aiProject(id)}register/${encodeURIComponent(docId)}/`, body))
// Enterprise project link: live pulse of the linked RADAI project, and copying its documents into knowledge.
export const getAIProjectPulse = id => unwrap(apiClient.get(`${aiProject(id)}project-pulse/`, { suppressErrorToast: true }))
export const importAIProjectDocument = (id, documentId) => unwrap(apiClientLongTimeout.post(`${aiProject(id)}project-pulse/documents/`, { document_id: documentId }))
export const removeAIMember =(id, userId) => unwrap(apiClient.delete(`${aiProject(id)}members/${encodeURIComponent(userId)}/`))
export const searchAIEmployees = (search, signal) => unwrap(apiClient.get('/users/employees/active_employees/', {
  params: { search: search.trim().split(/\s+/)[0], minimal: 'true' }, signal, suppressErrorToast: true,
}))
export const getAIInstructions = id => unwrap(apiClient.get(`${aiProject(id)}instructions/`))
export const saveAIInstructions = (id, payload) => unwrap(apiClient.put(`${aiProject(id)}instructions/`, payload))
export const getAIActivity = id => unwrap(apiClient.get(`${aiProject(id)}activity/`))
export const listAIKnowledge = (id, q = '') => unwrap(apiClient.get(`${aiProject(id)}knowledge/`, { params: q ? { q } : {} }))
export const uploadAIKnowledge = (id, file) => { const body = new FormData(); body.append('file', file); return unwrap(apiClient.post(`${aiProject(id)}knowledge/`, body)) }
export const getAIKnowledge = (id, documentId) => unwrap(apiClient.get(`${aiProject(id)}knowledge/${documentId}/`))
export const downloadAIKnowledge = (id, documentId) => apiClient.get(`${aiProject(id)}knowledge/${documentId}/download/`, { responseType: 'blob' })
export const archiveAIKnowledge = (id, documentId) => unwrap(apiClient.delete(`${aiProject(id)}knowledge/${documentId}/`))
export const listAIConversations = (id, q = '') => unwrap(apiClient.get(aiConversations(id), { params: q ? { q } : {} }))
// Recent chats across general chat and all your projects, newest first (each row carries its project).
export const listRecentAIConversations = (q = '', limit = 50) => unwrap(apiClient.get(`${aiBase}conversations/recent/`, { params: { limit, ...(q ? { q } : {}) } }))
export const createAIConversation = id => unwrap(apiClient.post(aiConversations(id), {}))
export const getAIConversation = (id, conversationId) => unwrap(apiClient.get(`${aiConversations(id)}${conversationId}/`))
export const updateAIConversation = (id, conversationId, title) => unwrap(apiClient.patch(`${aiConversations(id)}${conversationId}/`, { title }))
export const archiveAIConversation = (id, conversationId) => unwrap(apiClient.delete(`${aiConversations(id)}${conversationId}/`))
export const shareAIConversation = (id, conversationId, userId) => unwrap(apiClient.post(`${aiProject(id)}conversations/${conversationId}/share/`, { user_id: userId }))
export const sendAIMessage = (id, conversationId, question, requestId, provider, model, attachmentIds = [], webSearch = false, skillId = null) => unwrap(apiClient.post(`${aiConversations(id)}${conversationId}/send/`, { question, request_id: requestId, provider, model, attachment_ids: attachmentIds, ...(webSearch ? { web_search: true } : {}), ...(skillId ? { skill_id: skillId } : {}) }, { timeout: 240000 }))
// Same request as sendAIMessage, but the answer text arrives as it is generated:
// the server writes {"type":"delta","text"} lines, then one "done" (the usual payload) or "error" line.
// Sign-in problems (401/403) are re-sent through sendAIMessage so the usual refresh and sign-out handling
// applies; the request ID makes that safe. Resolves with the same payload as sendAIMessage.
export const streamAIMessage = async (id, conversationId, question, requestId, provider, model, attachmentIds = [], webSearch = false, skillId = null, { onDelta, onWait, signal } = {}) => {
  const body = { question, request_id: requestId, provider, model, attachment_ids: attachmentIds, stream: true, ...(webSearch ? { web_search: true } : {}), ...(skillId ? { skill_id: skillId } : {}) }
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
  const fallback = () => sendAIMessage(id, conversationId, question, requestId, provider, model, attachmentIds, webSearch, skillId)
  const response = await fetch(`${apiClient.defaults.baseURL || ''}${aiConversations(id)}${conversationId}/send/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson, application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal,
  })
  if (response.status === 401 || response.status === 403) return fallback()
  const fail = (status, data) => Object.assign(new Error(data?.detail || 'The assistant could not answer.'), { response: { status, data } })
  if (!response.ok) throw fail(response.status, await response.json().catch(() => ({})))
  if (!(response.headers.get('content-type') || '').includes('ndjson') || !response.body) return response.json()
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done })
    const lines = buffer.split('\n')
    buffer = done ? '' : lines.pop()
    for (const line of lines) {
      if (!line.trim()) continue
      const event = JSON.parse(line)
      if (event.type === 'delta') onDelta?.(event.text)
      else if (event.type === 'wait') onWait?.()  // still thinking; the connection is alive
      else if (event.type === 'done') return event
      else if (event.type === 'error') throw fail(event.status || 502, { detail: event.detail })
    }
    if (done) throw fail(502, { detail: 'The answer was interrupted. Open the chat again to check whether it was saved.' })
  }
}
export const listAISkills = () => unwrap(apiClient.get(`${aiBase}skills/`))
export const createAISkill = payload => unwrap(apiClient.post(`${aiBase}skills/`, payload))
export const updateAISkill = (skillId, payload) => unwrap(apiClient.patch(`${aiBase}skills/${encodeURIComponent(skillId)}/`, payload))
export const deleteAISkill = skillId => unwrap(apiClient.delete(`${aiBase}skills/${encodeURIComponent(skillId)}/`))

export const uploadAIAttachment = (projectId, conversationId, file) => {
  const body = new FormData()
  body.append('file', file)
  return unwrap(apiClientLongTimeout.post(`${aiConversations(projectId)}${conversationId}/attachments/`, body))
}

// Add to project: move a general chat into a project and/or save its attached files as project knowledge.
export const addChatToProject = (currentProjectId, conversationId, payload) => unwrap(apiClientLongTimeout.post(`${aiConversations(currentProjectId)}${conversationId}/add-to-project/`, payload))

// Connectors: records from other RADAI modules, attached to a conversation like an upload.
export const listAIConnectors = () => unwrap(apiClient.get(`${aiBase}connectors/`))
export const searchAIConnector = (connector, q, signal) => unwrap(apiClient.get(`${aiBase}connectors/${encodeURIComponent(connector)}/search/`, { params: q ? { q } : {}, signal, suppressErrorToast: true }))
export const connectAIAttachment = (projectId, conversationId, connector, itemId) => unwrap(apiClientLongTimeout.post(`${aiConversations(projectId)}${conversationId}/attachments/connect/`, { connector, item_id: itemId }))

export const downloadAIAttachment = (projectId, conversationId, attachmentId) => apiClient.get(
  `${aiConversations(projectId)}${conversationId}/attachments/${attachmentId}/download/`,
  { responseType: 'blob' },
)

export const generateAIDocument = (projectId, conversationId, payload) => unwrap(apiClient.post(`${aiConversations(projectId)}${conversationId}/documents/`, payload, { timeout: 120000 }))

export const downloadAIGeneratedDocument = (projectId, conversationId, docId) => apiClient.get(
  `${aiConversations(projectId)}${conversationId}/documents/${docId}/download/`,
  { responseType: 'blob' },
)

// One answer as an Excel, Word, PDF or CSV file, built by the server from the saved text.
export const downloadAIAnswerFile = (projectId, conversationId, messageId, type, design) => apiClient.get(
  `${aiConversations(projectId)}${conversationId}/messages/${messageId}/file/`,
  { params: { type, design }, responseType: 'blob', timeout: 120000, suppressErrorToast: true },
)
