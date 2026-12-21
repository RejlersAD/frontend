// Turns a failed payroll request into a sentence the person can act on.
// Refusals arrive as {error}, {detail}, a list, or {field: [messages]}.
const BY_STATUS = {
  403: 'You do not have permission for this payroll action.',
  404: 'This payroll record was not found. Refresh the page and try again.',
  409: 'This action is not available at the current payroll stage.',
}

function firstText(data) {
  if (typeof data === 'string') return /^\s*</.test(data) ? '' : data.trim()
  if (Array.isArray(data)) return data.map(firstText).find(Boolean) || ''
  // Failed downloads arrive as a Blob, which cannot be read here.
  if (!data || typeof data !== 'object' || (typeof Blob !== 'undefined' && data instanceof Blob)) return ''
  return firstText(data.error) || firstText(data.detail) || Object.values(data).map(firstText).find(Boolean) || ''
}

export function payrollError(error) {
  const status = error?.response?.status
  if (!status) return error?.message || 'The request could not be completed.'
  if (status >= 500) return 'RADAI had a problem completing this. Try again, and report it if it happens again.'
  return firstText(error.response.data) || BY_STATUS[status] || 'The request could not be completed.'
}
