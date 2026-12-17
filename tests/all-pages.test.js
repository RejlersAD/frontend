import test from 'node:test'
import assert from 'node:assert/strict'
import { allPages } from '../src/utils/allPages.js'

// A made-up server that, like RADAI, sends at most 500 records at a time.
const server = (total, calls = []) => async (params) => {
  calls.push(params)
  const start = ((params.page || 1) - 1) * 500
  const results = Array.from({ length: total }, (_, id) => ({ id })).slice(start, start + 500)
  return { count: total, next: start + 500 < total ? 'more' : null, results }
}

test('every record arrives, once', async () => {
  for (const total of [0, 498, 500, 501, 1203]) {
    const data = await allPages(server(total), { is_active: 'true' })
    assert.equal(data.results.length, total)
    assert.equal(new Set(data.results.map((row) => row.id)).size, total)
    assert.equal(data.next, null)
  }
})

test('filters go with every page, and a short list needs one request', async () => {
  const calls = []
  await allPages(server(501, calls), { run: 7 })
  assert.deepEqual(calls, [{ run: 7 }, { run: 7, page: 2 }])
  const one = []
  await allPages(server(500, one))
  assert.equal(one.length, 1)
})

test('one chosen page and plain lists are left alone', async () => {
  assert.equal((await allPages(server(501), { page: 2 })).results.length, 1)
  assert.deepEqual(await allPages(async () => [1, 2]), [1, 2])
})

test('a failed page is an error, not a short list', async () => {
  await assert.rejects(allPages(async ({ page }) => {
    if (page) throw new Error('down')
    return { next: 'more', results: [1] }
  }), /down/)
})
