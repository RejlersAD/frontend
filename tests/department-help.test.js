import test from 'node:test'
import assert from 'node:assert/strict'
import { ADMIN_HELP_ARTICLES, adminHelpTopic } from '../src/config/departmentHelp/adminHelp.js'
import { CRS_HELP_ARTICLES, DATA_MINING_HELP_ARTICLES, DESIGNIQ_HELP_ARTICLES, PFD_HELP_ARTICLES, PID_HELP_ARTICLES, documentToolHelp } from '../src/config/departmentHelp/documentToolsHelp.js'
import { ENGINEERING_HELP_ARTICLES, engineeringHelpArticles, engineeringHelpTopic } from '../src/config/departmentHelp/engineeringHelp.js'
import { FINANCE_HELP_ARTICLES, financeHelpTopic } from '../src/config/departmentHelp/financeHelp.js'
import { GENERAL_HELP_ARTICLES, generalHelpTopic } from '../src/config/departmentHelp/generalHelp.js'
import { HR_HELP_ARTICLES, hrHelpArticles, hrHelpTopic } from '../src/config/departmentHelp/hrHelp.js'
import { PROCUREMENT_HELP_ARTICLES, procurementHelpTopic } from '../src/config/departmentHelp/procurementHelp.js'
import { PROJECT_CONTROL_HELP_ARTICLES, projectControlHelpTopic } from '../src/config/departmentHelp/projectControlHelp.js'
import { QHSE_HELP_ARTICLES, qhseHelpTopic } from '../src/config/departmentHelp/qhseHelp.js'
import { SALES_HELP_ARTICLES, salesHelpTopic } from '../src/config/departmentHelp/salesHelp.js'
import { HELP_PAGES } from './fixtures/department-help.js'

const GUIDES = [
  ADMIN_HELP_ARTICLES, CRS_HELP_ARTICLES, DATA_MINING_HELP_ARTICLES, DESIGNIQ_HELP_ARTICLES, PFD_HELP_ARTICLES, PID_HELP_ARTICLES, ENGINEERING_HELP_ARTICLES,
  FINANCE_HELP_ARTICLES, GENERAL_HELP_ARTICLES, HR_HELP_ARTICLES, PROCUREMENT_HELP_ARTICLES, PROJECT_CONTROL_HELP_ARTICLES, QHSE_HELP_ARTICLES, SALES_HELP_ARTICLES,
]
const topicFor = address => {
  const { pathname, searchParams } = new URL(address, 'http://radai.test')
  const path = pathname.toLowerCase()
  if (path === '/profile') return 'hr-self-service'
  if (path.startsWith('/finance/sales')) return salesHelpTopic(path)
  switch (path.split('/')[1]) {
    case 'hr': return hrHelpTopic(path, searchParams)
    case 'sales': return salesHelpTopic(path)
    case 'procurement': return procurementHelpTopic(path)
    case 'finance': return financeHelpTopic(path)
    case 'qhse': return qhseHelpTopic(path)
    case 'engineering': return engineeringHelpTopic(path)
    case 'projects': case 'planning-workspace': case 'proposal-workspace': return projectControlHelpTopic(path, searchParams)
    case 'admin': case 'usage-analytics': case 'features-debug': return adminHelpTopic(path)
    case 'pid': case 'pfd': case 'crs': case 'data-mining': case 'designiq': return documentToolHelp(path)[1]
    default: return generalHelpTopic(path)
  }
}

test('every page opens its own Help entry, and every entry belongs to a page', () => {
  const written = new Set(GUIDES.flat().map(item => item.id))
  for (const { path, topic } of HELP_PAGES) {
    assert.equal(topicFor(path), topic, path)
    assert.ok(written.has(topic), `${topic} is written`)
  }
  const opened = new Set(HELP_PAGES.map(page => page.topic))
  // Payroll tabs have their own test. The invoice approval page is opened from an email and has no menu or Help button.
  const OPENED_ELSEWHERE = /^hr-payroll-|^finance-approval$/
  assert.deepEqual([...written].filter(id => !opened.has(id) && !id.endsWith('-ask') && !OPENED_ELSEWHERE.test(id)), [])
})

test('engineering pages list only their own discipline', () => {
  for (const item of ENGINEERING_HELP_ARTICLES) assert.ok(engineeringHelpArticles(item.id).includes(item), item.id)
  assert.ok(engineeringHelpArticles('eng-sdv').every(item => !item.id.startsWith('eng-electrical')))
})

test('every payroll tab has its own entry', () => {
  for (const [tab, topic] of [['runs', 'hr-payroll-runs'], ['employees', 'hr-payroll-employees'], ['adjustments', 'hr-payroll-adjustments'], ['uae-pay', 'hr-payroll-uae-pay']]) {
    assert.equal(topicFor(`/hr/payroll?tab=salary&engineTab=${tab}`), topic)
  }
})

test('no entry is empty, and nothing in it is repeated', () => {
  const ids = GUIDES.flat().map(item => item.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const item of GUIDES.flat()) {
    assert.ok(item.title && item.summary, item.id)
    const headings = item.sections.map(section => section.heading)
    assert.equal(new Set(headings).size, headings.length, item.id)
    if (!item.id.endsWith('-ask')) {
      for (const heading of ['What this page is for', 'Who can use it', 'Main steps', 'What each button does', 'Common problems']) assert.ok(headings.includes(heading), `${item.id}: ${heading}`)
    }
    for (const section of item.sections) {
      const name = `${item.id}: ${section.heading}`
      assert.ok(section.body || section.steps?.length || section.table?.rows.length, name)
      if (section.steps) assert.equal(new Set(section.steps).size, section.steps.length, name)
      for (const row of section.table?.rows || []) assert.ok(row.length === section.table.columns.length && row.every(cell => cell?.trim()), name)
      if (section.table) assert.equal(new Set(section.table.rows.map(row => row[0])).size, section.table.rows.length, name)
    }
  }
})

test('pages open to every employee do not list HR-only topics', () => {
  const ids = hrHelpArticles('hr-self-service').map(item => item.id)
  assert.ok(ids.includes('hr-self-service'))
  assert.ok(!ids.some(id => id.startsWith('hr-payroll') || id === 'hr-employees'))
})
