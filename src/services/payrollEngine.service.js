/**
 * Payroll Engine — API service.
 * Base path: /api/v1/payroll-engine/
 */
import apiClient from './api.service'
import { allPages } from '../utils/allPages'

const BASE = '/payroll-engine'
const unwrap = (p) => p.then((r) => r.data)
const listAll = (path, params) =>
  allPages((query) => unwrap(apiClient.get(`${BASE}/${path}/`, { params: query })), params)

const payrollEngineService = {
  // ── Catalog (soft-coded options from backend) ──────────────────────────
  getCatalog: () => unwrap(apiClient.get(`${BASE}/catalog/`)),

  // ── Dashboard ──────────────────────────────────────────────────────────
  getDashboardSummary: (params = {}) =>
    unwrap(apiClient.get(`${BASE}/dashboard-summary/`, { params })),

  // ── Attendance basis for payroll review and release ────────────────────
  // Payroll-ready attendance facts per employee per month.
  getAttendanceSummary: (year, month) =>
    unwrap(apiClient.get(`${BASE}/attendance-summary/`, { params: { year, month } })),
  // Employee self-service: the signed-in employee's own payslips from released runs only
  listMyPayslips: (limit = 12) =>
    unwrap(apiClient.get(`${BASE}/payslips/mine/`, { params: { limit } })),
  downloadMyPayslip: (id) =>
    apiClient.get(`${BASE}/payslips/${id}/mine-download/`, { params: { file: 'pdf' }, responseType: 'blob' }).then((r) => r.data),
  // ValueFrame -> Payroll: proposed pending 'absent' deductions, and sending them
  getValueFrameProposal: (importId) =>
    unwrap(apiClient.get(`${BASE}/valueframe/${importId}/proposal/`)),
  sendValueFrameToPayroll: (importId, payload) =>
    unwrap(apiClient.post(`${BASE}/valueframe/${importId}/send/`, payload)),
  // UAE pay options (joiners, end of service, sick leave...): review, then send to Adjustments
  getPayOption: (key, params) =>
    unwrap(apiClient.get(`${BASE}/pay-options/${key}/`, { params })),
  sendPayOption: (key, payload) =>
    unwrap(apiClient.post(`${BASE}/pay-options/${key}/send/`, payload)),
  listSalaryAdvances: () =>
    unwrap(apiClient.get(`${BASE}/pay-options/salary-advance/`)),
  createSalaryAdvance: (payload) =>
    unwrap(apiClient.post(`${BASE}/pay-options/salary-advance/`, payload)),
  // Work From Home: basic salary only between two dates; every call answers with the whole list
  listWorkFromHome: () =>
    unwrap(apiClient.get(`${BASE}/pay-options/work-from-home/`)),
  addWorkFromHome: (payload) =>
    unwrap(apiClient.post(`${BASE}/pay-options/work-from-home/`, payload)),
  changeWorkFromHome: (id, payload) =>
    unwrap(apiClient.post(`${BASE}/pay-options/work-from-home/${id}/`, payload)),
  saveSkillLevels: (levels) =>
    unwrap(apiClient.post(`${BASE}/pay-options/emiratisation/`, { levels })),
  listCompanyCostItems: () =>
    unwrap(apiClient.get(`${BASE}/pay-options/company-costs/items/`)),
  addCompanyCost: (payload) =>
    unwrap(apiClient.post(`${BASE}/pay-options/company-costs/items/`, payload)),
  removeCompanyCost: (id) =>
    unwrap(apiClient.delete(`${BASE}/pay-options/company-costs/items/${id}/`)),
  downloadCompanyCosts: (params) =>
    apiClient.get(`${BASE}/pay-options/company-costs/`, { params: { ...params, file: 'csv' }, responseType: 'blob' }).then((r) => r.data),
  // Monthly trend, latest run and department breakdown (HR, payroll and finance roles only)
  getPayrollAnalytics: (months) =>
    unwrap(apiClient.get(`${BASE}/analytics/`, { params: months ? { months } : {} })),

  // People to check: payroll against User Management
  // An automatic refresh must not count as activity for the inactivity sign-out
  getRosterCheck: ({ background = false } = {}) =>
    unwrap(apiClient.get(`${BASE}/roster-check/`, background
      ? { silentTimeout: true, suppressErrorToast: true, headers: { 'X-Radai-Background': '1' } } : { suppressErrorToast: true })),
  decideRosterCheck: (id, payload) =>
    unwrap(apiClient.post(`${BASE}/roster-check/${id}/`, payload, { suppressErrorToast: true })),

  // Starting salary of a new joiner, entered in Onboarding. 403 means: do not show salaries at all.
  getStartingSalaryForm: () =>
    unwrap(apiClient.get(`${BASE}/starting-salary/`, { suppressErrorToast: true })),
  getStartingSalary: (userId) =>
    unwrap(apiClient.get(`${BASE}/starting-salary/${userId}/`, { suppressErrorToast: true })),
  saveStartingSalary: (userId, payload) =>
    unwrap(apiClient.post(`${BASE}/starting-salary/${userId}/`, payload, { suppressErrorToast: true })),

  // Increments, promotions, bonuses and pay history of one employee; `preview: true` only calculates
  getCompensation: (employeeId) =>
    unwrap(apiClient.get(`${BASE}/compensation/${employeeId}/`, { suppressErrorToast: true })),
  saveCompensationChange: (employeeId, payload) =>
    unwrap(apiClient.post(`${BASE}/compensation/${employeeId}/`, payload, { suppressErrorToast: true })),
  cancelCompensationChange: (id, reason) =>
    unwrap(apiClient.post(`${BASE}/compensation/records/${id}/cancel/`, { reason }, { suppressErrorToast: true })),

  // ── Employees ──────────────────────────────────────────────────────────
  listEmployees: (params = {}) =>
    listAll('employees', params),

  getEmployee: (id) =>
    unwrap(apiClient.get(`${BASE}/employees/${id}/`)),

  createEmployee: (payload) =>
    unwrap(apiClient.post(`${BASE}/employees/`, payload)),

  updateEmployee: (id, payload) =>
    unwrap(apiClient.patch(`${BASE}/employees/${id}/`, payload)),

  linkRadaiAccount: (id, userId, { transfer = false } = {}) =>
    unwrap(apiClient.post(`${BASE}/employees/${id}/link-radai-account/`, {
      user_id: userId,
      transfer,
    })),

  deleteEmployee: (id) =>
    unwrap(apiClient.delete(`${BASE}/employees/${id}/`)),

  importEmployeesXlsx: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return unwrap(apiClient.post(`${BASE}/employees/import-xlsx/`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }))
  },

  exportEmployeesXlsx: () =>
    apiClient.get(`${BASE}/employees/export-xlsx/`, { responseType: 'blob' })
      .then((r) => r.data),

  // ── Runs ───────────────────────────────────────────────────────────────
  listRuns: (params = {}) =>
    unwrap(apiClient.get(`${BASE}/runs/`, { params })),

  getRun: (id) =>
    unwrap(apiClient.get(`${BASE}/runs/${id}/`)),

  generateRun: ({ year, month, overwrite = false, note = '', working_days = 22 }) =>
    unwrap(apiClient.post(`${BASE}/runs/`, { year, month, overwrite, note, working_days })),

  // Without discardManual the server refuses (409, code "manual_items") when
  // lines entered directly on payslips would be lost.
  deleteRun: (id, { force = false, note = '', discardManual = false } = {}) =>
    unwrap(apiClient.delete(`${BASE}/runs/${id}/`, {
      params: {
        ...(force ? { force: 'true' } : {}),
        ...(discardManual ? { discard_manual: 'true' } : {}),
      },
      data: force ? { force: true, note } : undefined,
    })),

  regenerateRun: (id, payload = {}) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/regenerate/`, payload)),

  // ── External file upload (ValueFrame / Sympa) ──────────────────────────
  uploadExternalFile: (runId, file, fileType = 'valueframe') => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('file_type', fileType)
    return unwrap(apiClient.post(`${BASE}/runs/${runId}/upload-external/`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }))
  },
  listRunUploads: (runId) =>
    unwrap(apiClient.get(`${BASE}/runs/${runId}/uploads/`)),

  refreshRunTotals: (id) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/refresh-totals/`)),

  refreshRunHoursFromTimesheet: (id, { force = false } = {}) =>
    unwrap(apiClient.post(
      `${BASE}/runs/${id}/refresh-hours-from-timesheet/${force ? '?force=true' : ''}`,
    )),

  // `joinersLeaversChecked` confirms the server's warning about people who join or leave
  hrApproveRun: (id, note = '', { joinersLeaversChecked = false } = {}) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/hr-approve/`,
      { note, ...(joinersLeaversChecked ? { joiners_leavers_checked: true } : {}) }, { suppressErrorToast: true })),
  getJoinersLeavers: (id) =>
    unwrap(apiClient.get(`${BASE}/runs/${id}/joiners-leavers/`, { suppressErrorToast: true })),
  addJoinersLeavers: (id, payload) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/joiners-leavers/`, payload, { suppressErrorToast: true })),

  financeApproveRun: (id, note = '') =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/finance-approve/`, { note })),

  releaseRun: (id, note = '') =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/release/`, { note })),

  revertRun: (id, note = '') =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/revert/`, { note })),

  forceRevertRun: (id, note = '') =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/force-revert/`, { note })),

  updateRun: (id, payload) =>
    unwrap(apiClient.patch(`${BASE}/runs/${id}/`, payload)),

  applyBulkDeduction: (id, payload) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/bulk-deduction/`, payload)),

  reverseBulkDeduction: (id) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/bulk-deduction/reverse/`)),

  getRunWorkflowLog: (id) =>
    unwrap(apiClient.get(`${BASE}/runs/${id}/workflow-log/`)),

  runComplianceCheck: (id) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/compliance-check/`)),

  // The server refuses (409, code "already_downloaded") when a changed file would
  // replace one that was downloaded before.
  generatePaymentBatch: (id, batchType = 'wps', { replaceDownloaded = false } = {}) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/payment-batch/`, {
      batch_type: batchType,
      ...(replaceDownloaded ? { replace_downloaded: true } : {}),
    })),

  downloadPaymentFile: (id, batchType = 'wps') =>
    apiClient.get(`${BASE}/runs/${id}/payment-file/`, { params: { batch_type: batchType }, responseType: 'blob' })
      .then((r) => ({ blob: r.data, name: /filename="([^"]+)"/.exec(r.headers?.['content-disposition'] || '')?.[1] }))
      .catch(async (error) => {
        // With responseType blob, a refusal also arrives as a blob: read its reason.
        const body = error?.response?.data
        if (typeof body?.text === 'function') {
          try { error.response.data = JSON.parse(await body.text()) } catch { /* not JSON: keep the status message */ }
        }
        throw error
      }),

  updatePaymentBatchStatus: (id, payload) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/payment-batch-status/`, payload)),

  generateAccountingExport: (id, targetSystem = 'generic') =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/accounting-export/`, { target_system: targetSystem })),

  downloadAccountingFile: (id, targetSystem = 'generic') =>
    apiClient.get(`${BASE}/runs/${id}/accounting-file/`, { params: { target_system: targetSystem }, responseType: 'blob' }).then((r) => r.data),

  markAccountingPosted: (id, payload) =>
    unwrap(apiClient.post(`${BASE}/runs/${id}/accounting-posted/`, payload)),

  downloadRunMasterXlsx: (id) =>
    apiClient.get(`${BASE}/runs/${id}/download-master-xlsx/`, { responseType: 'blob' })
      .then((r) => r.data),

  downloadRunPayslipPack: (id) =>
    apiClient.get(`${BASE}/runs/${id}/download-payslip-pack/`, { responseType: 'blob' })
      .then((r) => r.data),

  uploadRunAdjustments: (id, file) => {
    const fd = new FormData()
    fd.append('file', file)
    return unwrap(apiClient.post(`${BASE}/runs/${id}/upload-adjustments/`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }))
  },

  importFullXlsx: (file, { year, month }) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('year', year)
    fd.append('month', month)
    return unwrap(apiClient.post(`${BASE}/runs/import-full-xlsx/`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }))
  },

  // ── Payslips ───────────────────────────────────────────────────────────
  listPayslips: (params = {}) =>
    listAll('payslips', params),

  getPayslip: (id) =>
    unwrap(apiClient.get(`${BASE}/payslips/${id}/`)),

  updatePayslip: (id, payload) =>
    unwrap(apiClient.patch(`${BASE}/payslips/${id}/`, payload)),

  deletePayslip: (id) =>
    unwrap(apiClient.delete(`${BASE}/payslips/${id}/`)),

  downloadPayslipXlsx: (id) =>
    apiClient.get(`${BASE}/payslips/${id}/download-xlsx/`, { responseType: 'blob' })
      .then((r) => r.data),

  downloadPayslipPdf: (id) =>
    apiClient.get(`${BASE}/payslips/${id}/download-xlsx/`, { params: { file: 'pdf' }, responseType: 'blob' })
      .then((r) => r.data),

  getPayslipChangeHistory: (id, params = {}) =>
    unwrap(apiClient.get(`${BASE}/payslips/${id}/change-history/`, { params })),

  // ── Line items ─────────────────────────────────────────────────────────
  listLineItems: (params = {}) =>
    unwrap(apiClient.get(`${BASE}/line-items/`, { params })),

  createLineItem: (payload) =>
    unwrap(apiClient.post(`${BASE}/line-items/`, payload)),

  updateLineItem: (id, payload) =>
    unwrap(apiClient.patch(`${BASE}/line-items/${id}/`, payload)),

  deleteLineItem: (id) =>
    unwrap(apiClient.delete(`${BASE}/line-items/${id}/`)),

  // ── Adjustments ────────────────────────────────────────────────────────
  listAdjustments: (params = {}) =>
    listAll('adjustments', params),

  createAdjustment: (payload) =>
    unwrap(apiClient.post(`${BASE}/adjustments/`, payload)),

  updateAdjustment: (id, payload) =>
    unwrap(apiClient.patch(`${BASE}/adjustments/${id}/`, payload)),

  deleteAdjustment: (id) =>
    unwrap(apiClient.delete(`${BASE}/adjustments/${id}/`)),

  cancelAdjustment: (id) =>
    unwrap(apiClient.post(`${BASE}/adjustments/${id}/cancel/`)),

  reopenAdjustment: (id) =>
    unwrap(apiClient.post(`${BASE}/adjustments/${id}/reopen/`)),

  bulkCancelAdjustments: (ids) =>
    unwrap(apiClient.post(`${BASE}/adjustments/bulk-cancel/`, { ids })),

  getAdjustmentSummary: (params = {}) =>
    unwrap(apiClient.get(`${BASE}/adjustments/summary/`, { params })),

  // ── Workflow log (read-only) ───────────────────────────────────────────
  listWorkflowLog: (params = {}) =>
    unwrap(apiClient.get(`${BASE}/workflow-log/`, { params })),

  // ── Comparison (external HR file vs run) ───────────────────────────────
  listComparisons: (params = {}) =>
    unwrap(apiClient.get(`${BASE}/comparisons/`, { params })),

  getComparison: (id) =>
    unwrap(apiClient.get(`${BASE}/comparisons/${id}/`)),

  listComparisonRows: (id, params = {}) =>
    unwrap(apiClient.get(`${BASE}/comparisons/${id}/rows/`, { params })),

  uploadComparison: ({ runId, file, sourceLabel = '', sourceProfile = 'auto' }) => {
    const fd = new FormData()
    fd.append('run', runId)
    fd.append('file', file)
    if (sourceLabel)   fd.append('source_label', sourceLabel)
    if (sourceProfile) fd.append('source_profile', sourceProfile)
    return unwrap(apiClient.post(`${BASE}/comparisons/`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }))
  },

  deleteComparison: (id) =>
    unwrap(apiClient.delete(`${BASE}/comparisons/${id}/`)),

  downloadComparisonXlsx: (id) =>
    apiClient.get(`${BASE}/comparisons/${id}/export-xlsx/`, { responseType: 'blob' })
      .then((r) => r.data),

  getComparisonProfiles: () =>
    unwrap(apiClient.get(`${BASE}/comparisons/profiles/`)),
}

/** Helper for triggering browser download from a blob response. */
export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
}

export default payrollEngineService
