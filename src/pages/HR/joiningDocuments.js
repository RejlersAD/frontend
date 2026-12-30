// What the candidate still owes, worked out live while they fill the form. The server applies the same
// rule on submission and gives HR its own result, so nothing here decides what HR sees.
export const UAE_QUESTION = 'uae_employer'
export const MAX_FILE_MB = 8

export const DOCUMENT_STATUS = {
  received: 'Received',
  later: 'To be sent later',
  provided: 'Sent with CV',
  not_applicable: 'Not applicable',
  missing: 'Not received',
}

export function documentRows(schema, data, attachments) {
  // Forms submitted before documents were added have no answers; nothing is assumed about them.
  const answers = data.documents
  return (schema.documents || []).map(item => {
    const files = attachments.filter(file => file.kind === item.kind)
    const answer = answers?.[`${item.kind}_status`] || ''
    const skipped = item.uae_only && answers && !answers[UAE_QUESTION]
    const status = files.length ? 'received' : skipped ? 'not_applicable' : answer || 'missing'
    return { ...item, files, answer, skipped, status, note: status === 'later' ? answers?.[`${item.kind}_note`] || '' : '' }
  })
}

export const stillToCome = rows => rows.filter(row => ['later', 'missing'].includes(row.status))

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
