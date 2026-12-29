import React from 'react';

/** Marks a Pass Through requisition beside its PR number; the number itself never changes. */
export default function PassThroughBadge() {
  return <span title="Pass Through" className="mx-1 inline-flex shrink-0 items-center rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700">PT<span className="sr-only"> (Pass Through)</span></span>;
}
