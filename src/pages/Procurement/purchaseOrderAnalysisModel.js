// Presentation of the server's order analysis. Every figure is calculated by the
// backend; this file only orders and labels what was returned.
export const ORDER_SORTS = [['cycle_days', 'Longest cycle time'], ['value', 'Highest value'], ['saving', 'Highest saving'], ['po_date', 'Newest first']]

/** Largest first; orders without that figure always go last. */
export function sortOrders(rows, key) {
  const read = row => row[key] == null ? null : key === 'po_date' ? Date.parse(row[key]) : Number(row[key])
  return [...rows].sort((a, b) => {
    const left = read(a), right = read(b)
    if (left == null || right == null) return (left == null) - (right == null) || a.record.localeCompare(b.record)
    return right - left || a.record.localeCompare(b.record)
  })
}
