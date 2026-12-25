import React, { useEffect, useMemo, useState } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import {
  PROJECT_FORM_SECTIONS,
  PROJECT_FORM_API_FIELDS,
  PROJECT_COPY,
} from '../../../config/projectControl.config'
import useModalAccessibility from '../../../hooks/useModalAccessibility'
import SharedRecordTargetSelector from './SharedRecordTargetSelector'
import OpportunitySourceSelector from './OpportunitySourceSelector'
import { getNextProjectCode } from '../../../services/projectControl.service'
import '../SharedRecordsWorkspace.css'

const FIELD_DEFAULTS = Object.fromEntries(
  PROJECT_FORM_SECTIONS.flatMap(section => section.fields.map(f => [f.name, f.defaultValue ?? ''])),
)

// Fill only fields the person has not changed (blank or still the form default).
const fillFromOpportunity = (values, prefill = {}) => {
  const next = { ...values }
  Object.entries(prefill).forEach(([name, value]) => {
    if (!(name in FIELD_DEFAULTS) || value === '' || value === null || value === undefined) return
    const current = values[name]
    if (current === '' || current === null || current === undefined || current === FIELD_DEFAULTS[name]) next[name] = value
  })
  return next
}

const buildInitial = (project) => {
  const base = {}
  PROJECT_FORM_SECTIONS.forEach((section) => {
    section.fields.forEach((f) => {
      base[f.name] = f.defaultValue ?? ''
    })
  })
  if (project) {
    PROJECT_FORM_API_FIELDS.forEach((k) => {
      if (project[k] !== undefined && project[k] !== null) base[k] = project[k]
    })
    base.project_type = project.custom_fields?.project_type || 'engineering'
    base.department = project.custom_fields?.department || ''
  }
  return base
}

const stripBlanks = (values) => {
  const payload = {}
  PROJECT_FORM_API_FIELDS.forEach((k) => {
    const v = values[k]
    if (v === '' || v === null || v === undefined) return
    payload[k] = v
  })
  return payload
}

export default function ProjectFormModal({
  open,
  mode = 'create',          // 'create' | 'edit'
  project = null,
  onClose,
  onSubmit,                 // async (payload) => savedProject
}) {
  const initial = useMemo(() => buildInitial(project), [project])
  const [values, setValues] = useState(initial)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [selectedClient, setSelectedClient] = useState(null)
  const [opportunity, setOpportunity] = useState(null)
  const [suggestedCode, setSuggestedCode] = useState('')
  const dialogRef = useModalAccessibility(open, onClose, submitting)

  useEffect(() => {
    if (open) {
      setValues(initial)
      setServerError(null)
      setFieldErrors({})
      setSelectedClient(null)
      setOpportunity(null)
      setSuggestedCode('')
    }
  }, [open, initial])

  // Create: Project Code starts with the next company number; people can change it.
  useEffect(() => {
    if (!open || mode !== 'create') return undefined
    const controller = new AbortController()
    getNextProjectCode({ signal: controller.signal })
      .then(({ code }) => {
        if (controller.signal.aborted || !code) return
        setSuggestedCode(code)
        setValues(prev => (prev.code ? prev : { ...prev, code }))
      })
      .catch(() => {})   // no suggestion: the field stays empty and required, as before
    return () => controller.abort()
  }, [open, mode])

  if (!open) return null

  const setField = (name, value) => setValues((prev) => ({
    ...prev, [name]: value,
    ...(mode === 'create' && name === 'project_type' && value !== 'engineering' && !prev.scope_type ? { scope_type: 'other' } : {}),
  }))

  const chooseOpportunity = (choice) => {
    setOpportunity(choice)
    if (!choice) return
    setValues(prev => fillFromOpportunity(prev, choice.prefill))
    setSelectedClient(choice.client)
    if (choice.client?.label) setField('client_name', choice.client.label)
  }

  const validate = () => {
    const errs = {}
    PROJECT_FORM_SECTIONS.forEach((s) =>
      s.fields.forEach((f) => {
        if (f.required && (values[f.name] === '' || values[f.name] === null || values[f.name] === undefined)) {
          errs[f.name] = `${f.label} is required`
        }
      })
    )
    if (values.start_date && values.end_date && values.end_date < values.start_date) {
      errs.end_date = 'End date must be after start date'
    }
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    setServerError(null)
    try {
      const fields = stripBlanks(values)
      // The suggested number is assigned again by the server at save, so two people never get the same one.
      if (mode === 'create' && suggestedCode && fields.code === suggestedCode) delete fields.code
      await onSubmit({
        ...fields,
        // From an opportunity the server sets the client from it; otherwise the chosen client record.
        ...(mode === 'create' && opportunity ? { source_opportunity_id: opportunity.id }
          : mode === 'create' && selectedClient ? { client_id: selectedClient.id } : {}),
        custom_fields: {
          ...project?.custom_fields,
          project_type: values.project_type,
          department: String(values.department || '').trim(),
        },
      })
      onClose?.()
    } catch (err) {
      // DRF field-level error dict support
      const data = err?.response?.data
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const fe = {}
        Object.entries(data).forEach(([k, v]) => {
          fe[k] = Array.isArray(v) ? v.join(', ') : String(v)
        })
        setFieldErrors((prev) => ({ ...prev, ...fe }))
        setServerError(data.detail || fe.source_opportunity_id || fe.client_id || 'Please correct the highlighted fields.')
      } else {
        setServerError(err?.message || 'Failed to save project.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div ref={dialogRef} tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="project-form-title" className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="project-form-title" className="text-lg font-semibold text-slate-900">
            {mode === 'edit' ? PROJECT_COPY.editTitle : PROJECT_COPY.createTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-500"
            aria-label="Close"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-6">
            {serverError && (
              <div role="alert" className="rounded border border-rose-200 bg-rose-50 text-rose-700 px-3 py-2 text-sm">
                {serverError}
              </div>
            )}

            {mode === 'create' && <div><OpportunitySourceSelector value={opportunity} disabled={submitting} onChange={chooseOpportunity} /></div>}

            {PROJECT_FORM_SECTIONS.map((section) => (
              <fieldset key={section.id} className="border-t border-slate-100 pt-4 first:border-0 first:pt-0">
                <legend className="text-sm font-semibold text-slate-700 mb-3">{section.title}</legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {mode === 'create' && section.fields.some(field => field.name === 'client_name') && <div className="sm:col-span-3"><SharedRecordTargetSelector kind="client" value={selectedClient} disabled={submitting || Boolean(opportunity)} onChange={client => { setSelectedClient(client); if (client) setField('client_name', client.label) }} /></div>}
                  {section.fields.map((field) => {
                    const f = mode === 'create' && field.name === 'code' && suggestedCode
                      ? { ...field, help: 'Next free number. You can change it.' } : field
                    return (
                    <div
                      key={f.name}
                      className={f.colSpan === 3 ? 'sm:col-span-3' : f.colSpan === 2 ? 'sm:col-span-2' : ''}
                    >
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {f.label} {f.required && <span className="text-rose-500">*</span>}
                      </label>
                      <FieldInput
                        field={f}
                        value={values[f.name]}
                        onChange={(v) => setField(f.name, v)}
                        aria-label={f.label}
                        aria-required={f.required || undefined}
                        aria-invalid={Boolean(fieldErrors[f.name])}
                        aria-describedby={(f.help || fieldErrors[f.name]) ? `project-field-${f.name}-description` : undefined}
                        disabled={submitting || Boolean(f.name === 'client_name' && selectedClient)}
                      />
                      {f.help && !fieldErrors[f.name] && (
                        <p id={`project-field-${f.name}-description`} className="mt-1 text-xs text-slate-500">{f.help}</p>
                      )}
                      {fieldErrors[f.name] && (
                        <p id={`project-field-${f.name}-description`} className="mt-1 text-xs text-rose-700">{fieldErrors[f.name]}</p>
                      )}
                    </div>
                    )
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded disabled:opacity-60"
              disabled={submitting}
            >
              {submitting ? PROJECT_COPY.saving : PROJECT_COPY.saveProject}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function FieldInput({ field, value, onChange, ...accessibilityProps }) {
  const common = 'w-full rounded border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'
  const v = value ?? ''
  switch (field.type) {
    case 'textarea':
      return (
        <textarea
          {...accessibilityProps}
          className={common}
          rows={field.rows || 3}
          placeholder={field.placeholder || ''}
          value={v}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'select':
      return (
        <select {...accessibilityProps} className={common} value={v} onChange={(e) => onChange(e.target.value)}>
          <option value="">— select —</option>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )
    case 'date':
      return (
        <input
          {...accessibilityProps}
          type="date"
          className={common}
          value={v}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'number':
      return (
        <input
          {...accessibilityProps}
          type="number"
          className={common}
          min={field.min}
          max={field.max}
          step={field.step || 1}
          value={v}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
      )
    case 'currency':
      return (
        <input
          {...accessibilityProps}
          type="number"
          className={common}
          min={0}
          step="0.01"
          placeholder="0.00"
          value={v}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    default:
      return (
        <input
          {...accessibilityProps}
          type="text"
          className={common}
          placeholder={field.placeholder || ''}
          value={v}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
}

