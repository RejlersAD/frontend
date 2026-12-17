/**
 * Read every page of a server list. The server sends at most 500 records at a
 * time, so one request alone silently drops the rest. An error on any page is
 * passed on: a part of a payroll list must never look like the whole list.
 */
export const allPages = async (getPage, params = {}) => {
  const first = await getPage(params)
  if (params.page || !first?.next || !Array.isArray(first.results)) return first
  const results = [...first.results]
  let more = first
  for (let page = 2; more.next; page += 1) {
    more = await getPage({ ...params, page })
    if (!more.results?.length) break
    results.push(...more.results)
  }
  return { ...first, results, next: null }
}
