import apiClient from './api.service'

const base = '/hr/help-desk/'
const quiet = { suppressErrorToast: true }
const enquiry = request => request.then(({ data }) => {
  if (!data?.enquiry) throw new Error('The enquiry could not be loaded. Please retry.')
  return data.enquiry
})

export const hrHelpDeskService = {
  access: () => apiClient.get(`${base}access/`, quiet).then(({ data }) => data?.allowed === true),
  summary: () => apiClient.get(`${base}summary/`, quiet).then(({ data }) => data),
  list: params => apiClient.get(base, { params, ...quiet }).then(({ data }) => data),
  get: id => enquiry(apiClient.get(`${base}${id}/`, quiet)),
  update: (id, changes) => enquiry(apiClient.patch(`${base}${id}/`, changes, quiet)),
  reply: (id, body, isInternal) => enquiry(apiClient.post(`${base}${id}/reply/`, { body, is_internal: isInternal }, quiet)),
  resolve: (id, summary) => enquiry(apiClient.post(`${base}${id}/resolve/`, { summary }, quiet)),
  pass: (id, team, reason) => apiClient.post(`${base}${id}/pass/`, { team, reason }, quiet).then(({ data }) => data),
  moveToTalent: id => apiClient.post(`${base}${id}/talent-acquisition/`, {}, quiet).then(({ data }) => data),
  report: (period, date) => apiClient.get(`${base}report/`, { params: { period, ...(date && { date }) }, ...quiet }).then(({ data }) => data),
  reportFile: (extension, period, date) => apiClient.get(`${base}report/${extension}/`, { params: { period, date }, responseType: 'blob', ...quiet }).then(({ data }) => data),
  // Downloads go through the API client because the file endpoint needs the sign-in header.
  attachment: (id, attachment) => apiClient.get(`/enquiry/${id}/attachments/${attachment}/`, { responseType: 'blob', ...quiet }).then(({ data }) => data),
}
