/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/24/outline'
import payrollService from '../../services/payroll.service'
import { leaveApiError } from '../../config/hrLeave.config'

const ACTION = { update: 'Will be updated', create: 'New leave record', skip: 'Left out' }
const FILTERS = [['all', 'All'], ['update', 'Updated'], ['create', 'New'], ['skip', 'Left out']]
const days = (value) => (value == null ? '—' : Number(value).toFixed(2))

// Import the HR annual leave workbook: the preview works everything out without saving,
// and saving is only possible for the same file once the preview has been seen.
export default function LeaveWorkbookImportDialog({ year, onClose, onImported }) {
  const [file, setFile] = useState(null)
  const [plan, setPlan] = useState(null)
  const [busy, setBusy] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const closeButton = useRef(null)

  useEffect(() => { closeButton.current?.focus() }, [])
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  const runPreview = async (chosen) => {
    setFile(chosen); setPlan(null); setError(''); setConfirming(false)
    if (!chosen) return
    setBusy('preview')
    try {
      setPlan(await payrollService.importLeaveWorkbook({ file: chosen, year }))
    } catch (e) {
      setError(leaveApiError(e, 'The workbook could not be checked.'))
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    setBusy('apply'); setError('')
    try {
      setDone(await payrollService.importLeaveWorkbook({ file, year, mode: 'apply', fileHash: plan.file_hash }))
      onImported?.()
    } catch (e) {
      setError(leaveApiError(e, 'The import could not be saved. Nothing was changed.'))
      setConfirming(false)
    } finally {
      setBusy('')
    }
  }

  const term = search.trim().toLowerCase()
  const rows = (plan?.rows || []).filter((row) => (filter === 'all' || row.action === filter)
    && (!term || `${row.employee_name} ${row.employee_number || ''} ${row.employee_code || ''} ${row.sheet}`.toLowerCase().includes(term)))
  const changes = plan ? plan.update + plan.create : 0

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <section className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="leave-import-title">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="leave-import-title" className="text-base font-semibold text-slate-900">Import leave workbook · {year}</h2>
            <p className="mt-0.5 text-sm text-slate-600">One sheet per employee, matched by the employee number in cell B2.</p>
          </div>
          <button ref={closeButton} type="button" aria-label="Close" disabled={Boolean(busy)} onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100"><XMarkIcon className="h-5 w-5" /></button>
        </header>

        {done ? (
          <div className="space-y-4 p-5">
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              Import saved: {done.update} {done.update === 1 ? 'balance' : 'balances'} updated and {done.create} new leave {done.create === 1 ? 'record' : 'records'} created. {done.skip} {done.skip === 1 ? 'sheet was' : 'sheets were'} left out.
            </p>
            <div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Done</button></div>
          </div>
        ) : (
          <>
            <div className="min-h-0 space-y-4 overflow-y-auto p-5">
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
                <li>The workbook sets each person&apos;s carry forward, leave taken and encashed per month, and joining date (cell E1). RADAI works out earned days from that joining date.</li>
                <li>Only people listed on the summary sheet are imported.</li>
                <li>Leave approved in RADAI that the workbook does not show is kept.</li>
                <li>Sheets that cannot be matched safely are left out and listed with the reason. Nothing is saved until you confirm.</li>
              </ul>
              <label className="block text-sm font-medium text-slate-800">
                Workbook (.xlsx)
                <input type="file" accept=".xlsx" aria-label="Leave workbook" disabled={Boolean(busy)}
                  onChange={(event) => runPreview(event.target.files?.[0] || null)}
                  className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-blue-700" />
              </label>

              {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              {busy === 'preview' && <p role="status" className="py-6 text-center text-sm text-slate-500">Checking every sheet… this can take a minute for a large workbook.</p>}
              {plan && (
                <>
                  <p className="text-sm text-slate-800">
                    <strong>{plan.sheets}</strong> employee sheets: <strong>{plan.update}</strong> will be updated, <strong>{plan.create}</strong> will get a new leave record, and <strong>{plan.skip}</strong> {plan.skip === 1 ? 'is' : 'are'} left out.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {FILTERS.map(([id, label]) => (
                      <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${filter === id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                        {label} ({id === 'all' ? plan.sheets : plan[id]})
                      </button>
                    ))}
                    <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search employee" placeholder="Search employee" className="ml-auto w-56 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                  <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-600"><tr>
                        <th scope="col" className="px-3 py-2 font-semibold">Employee</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Carry forward</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Taken</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Balance now</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Balance after</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Result</th>
                      </tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((row) => (
                          <tr key={row.sheet} className={row.action === 'skip' ? 'bg-amber-50/40' : ''}>
                            <td className="px-3 py-2 text-slate-900">
                              {row.employee_name}
                              <span className="ml-2 text-xs text-slate-500">{row.employee_code || row.employee_number || `sheet "${row.sheet}"`}</span>
                              {row.notes.length > 0 && <span className="block text-xs text-slate-500">{row.notes.join(' ')}</span>}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{days(row.carryforward)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{days(row.taken)}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{days(row.before)}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">{days(row.after)}</td>
                            <td className="px-3 py-2 text-xs text-slate-600">{ACTION[row.action]}{row.reason && <span className="block text-amber-800">{row.reason}</span>}</td>
                          </tr>
                        ))}
                        {!rows.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No sheets to show.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
              {confirming && <p className="mr-auto text-sm font-medium text-slate-800">Save {changes} leave {changes === 1 ? 'balance' : 'balances'} for {year}?</p>}
              <button type="button" disabled={Boolean(busy)} onClick={confirming ? () => setConfirming(false) : onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">{confirming ? 'Go back' : 'Cancel'}</button>
              <button type="button" disabled={Boolean(busy) || !plan || !changes} onClick={confirming ? save : () => setConfirming(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                {busy === 'apply' ? 'Saving…' : confirming ? 'Yes, save' : 'Save import'}
              </button>
            </footer>
          </>
        )}
      </section>
    </div>,
    document.body,
  )
}
