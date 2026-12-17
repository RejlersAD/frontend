import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/24/outline'

import { useHelpContext } from './HelpContext'
import HelpArticleBrowser from './HelpArticleBrowser'

const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])',
  'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])',
].join(',')

export default function ContextualHelpDrawer() {
  const { helpContext, isOpen, closeHelp } = useHelpContext()
  const panelRef = useRef(null)
  const closeRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.setTimeout(() => closeRef.current?.focus(), 0)

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeHelp()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = [...panelRef.current.querySelectorAll(FOCUSABLE)]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeHelp, isOpen])

  if (!isOpen || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-[80]">
      <button type="button" className="absolute inset-0 h-full w-full cursor-default bg-slate-950/35 backdrop-blur-[1px]" onClick={() => closeHelp()} aria-label="Close contextual help" tabIndex="-1" />
      <aside
        ref={panelRef}
        id="contextual-help-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contextual-help-title"
        className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-slate-200 bg-slate-50 text-slate-900 shadow-2xl sm:w-[min(48rem,75vw)] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      >
        <header className="flex-none border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300">{helpContext.moduleLabel} only</p>
              <h2 id="contextual-help-title" className="mt-1 break-words text-xl font-bold">{helpContext.title}</h2>
            </div>
            <button ref={closeRef} type="button" onClick={() => closeHelp()} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Close help">
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <HelpArticleBrowser key={helpContext.id} articles={helpContext.articles} selectedArticleId={helpContext.selectedArticleId} />
        </div>

        <footer className="flex-none border-t border-slate-200 bg-white px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Content scope: <strong className="text-slate-700 dark:text-slate-200">{helpContext.moduleLabel}</strong> · Press Esc to close
        </footer>
      </aside>
    </div>,
    document.body,
  )
}

