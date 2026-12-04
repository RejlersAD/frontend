import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { prepareProposalRegister, proposalRegisterId, proposalRegisterRow } from '../fixtures/sales-proposal-register-api';

const register = page => page.getByRole('region', { name: 'Proposal register', exact: true });
const selected = page => page.getByLabel('Selected proposal', { exact: true });
const selectRow = (page, index) => register(page).getByRole('button', {
  name: `Select proposal ${proposalRegisterRow(index).quote_number} revision ${proposalRegisterRow(index).version}`, exact: true,
});
const recordRows = page => register(page).locator('tbody tr').filter({ has: page.getByRole('button', { name: /^Select proposal / }) });
const dialog = (page, name) => page.getByRole('dialog', { name, exact: true });
const workspacePage = page => selected(page);
const openWorkspace = async page => { await expect(selected(page).getByRole('tab', { name: 'Overview', exact: true })).toBeVisible(); };
const moreActions = async scope => { await scope.getByLabel('More proposal actions', { exact: true }).click(); };

async function ready(page) {
  await expect(recordRows(page)).toHaveCount(6);
  await expect(selected(page)).toContainText('FEED Engineering Services');
  await expect(selected(page).getByRole('tab', { name: 'Overview', exact: true })).toBeVisible();
  await expect(selected(page)).toContainText('Technical_Proposal.pdf');
}

test('reference register uses real shell, six readable rows and balanced selected workspace', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalRegister(page);
  await ready(page);
  await expect(register(page).getByRole('tab', { name: 'All', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(register(page)).toContainText('1–6 of 6');
  await expect(selected(page).getByRole('list', { name: 'Proposal stage', exact: true })).toBeVisible();
  await expect(selected(page).getByRole('region', { name: 'Next step', exact: true })).toBeVisible();
  await expect(register(page).getByRole('tab', { name: /^Preparation/ })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('proposal-register-reference-1586.png'), fullPage: true });
  const geometry = await page.evaluate(() => {
    const box = selector => {
      const node = document.querySelector(selector), rect = node.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom };
    };
    const reg = document.querySelector('[aria-label="Proposal register"]');
    const cell = reg.querySelector('tbody td');
    const rowButton = reg.querySelector('tbody button');
    const pageBox = box('.spg-page');
    return { main: box('main.main-content'), page: pageBox, register: box('[aria-label="Proposal register"]'),
      workspace: box('[aria-label="Selected proposal"]'), header: box('header:has(nav[aria-label="Primary navigation"])'),
      rowHeights: [...reg.querySelectorAll('tbody tr')].map(row => row.getBoundingClientRect().height),
      titleCellFont: getComputedStyle(cell).fontSize,
      cellFont: getComputedStyle(reg.querySelector('tbody .spg-col-deadline')).fontSize,
      rowFont: getComputedStyle(rowButton).fontSize,
      family: getComputedStyle(document.querySelector('.spg-page')).fontFamily,
      width: innerWidth, scrollWidth: document.documentElement.scrollWidth };
  });
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.header.height).toBe(56);
  expect(geometry.main.x).toBeGreaterThanOrEqual(249);
  expect(geometry.main.x).toBeLessThanOrEqual(251);
  // The peek pane gets more room than the list (3:2), so the next step and documents stay readable.
  expect(geometry.workspace.width / geometry.register.width).toBeGreaterThan(1.3);
  expect(geometry.workspace.width / geometry.register.width).toBeLessThan(1.6);
  for (const height of geometry.rowHeights) expect(height).toBeGreaterThanOrEqual(65);
  for (const height of geometry.rowHeights) expect(height).toBeLessThanOrEqual(70);
  expect(geometry.cellFont).toBe('14px');
  expect(geometry.titleCellFont).toBe('14px');
  expect(geometry.rowFont).toBe('16px');
  expect(geometry.family).toContain('Roboto');
  expect(geometry.register.bottom).toBeLessThanOrEqual(992);
  expect(geometry.workspace.bottom).toBeLessThanOrEqual(992);
  const accessibility = await new AxeBuilder({ page }).include('.spg-page').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(accessibility.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test('status, owner and text filters use all paginated API rows and reset predictably', async ({ page }) => {
  const state = await prepareProposalRegister(page);
  await ready(page);
  expect(state.requests.filter(item => item.path.endsWith('/quotes/') && item.method === 'GET').length).toBeGreaterThanOrEqual(2);
  await register(page).getByRole('tab', { name: 'Draft', exact: true }).click();
  await expect(recordRows(page)).toHaveCount(2);
  await register(page).getByRole('tab', { name: 'In review', exact: true }).click();
  await expect(recordRows(page)).toHaveCount(2);
  await register(page).getByRole('tab', { name: 'Approved', exact: true }).click();
  await expect(recordRows(page)).toHaveCount(1);
  await expect(register(page)).toContainText('Piping Stress Analysis');
  await register(page).getByRole('tab', { name: 'All', exact: true }).click();
  await register(page).getByRole('button', { name: 'Filters', exact: true }).click();
  await register(page).getByRole('combobox', { name: 'Owner', exact: true }).selectOption('12');
  await expect(recordRows(page)).toHaveCount(3);
  await register(page).getByLabel('Search proposals', { exact: true }).fill('Instrumentation');
  await expect(recordRows(page)).toHaveCount(1);
  await expect(register(page)).toContainText('Instrumentation Upgrade');
  await register(page).getByLabel('Search proposals', { exact: true }).fill('no such proposal');
  await expect(recordRows(page)).toHaveCount(0);
  expect(state.mutations).toEqual([]);
});

test('paging, sorting and column selection retain stable proposal identity', async ({ page }) => {
  await prepareProposalRegister(page, { rows: Array.from({ length: 13 }, (_, index) => proposalRegisterRow(index)) });
  await register(page).getByLabel('Columns', { exact: true }).click();
  await register(page).getByLabel('Rows per page', { exact: true }).selectOption('5');
  await register(page).getByLabel('Columns', { exact: true }).click();
  await expect(recordRows(page)).toHaveCount(5);
  const firstPage = await recordRows(page).allTextContents();
  await register(page).getByRole('button', { name: 'Next page', exact: true }).click();
  await expect(recordRows(page)).toHaveCount(5);
  expect(await recordRows(page).allTextContents()).not.toEqual(firstPage);
  await register(page).getByRole('button', { name: 'Previous page', exact: true }).click();
  await expect(recordRows(page)).toHaveText(firstPage);
  await register(page).getByLabel('Columns', { exact: true }).click();
  await register(page).getByRole('checkbox', { name: 'Code', exact: true }).check();
  await register(page).getByRole('button', { name: 'Sort by Code', exact: true }).click();
  expect(await recordRows(page).allTextContents()).not.toEqual(firstPage);
  await register(page).getByLabel('Columns', { exact: true }).click();
  await expect(register(page).locator('thead .spg-col-deadline')).toHaveCount(1);
  await register(page).getByRole('checkbox', { name: 'Deadline', exact: true }).uncheck();
  await expect(register(page).locator('thead .spg-col-deadline')).toHaveCount(0);
  await register(page).getByRole('checkbox', { name: 'Deadline', exact: true }).check();
  await expect(register(page).locator('thead .spg-col-deadline')).toHaveCount(1);
});

test('late proposal details cannot overwrite the next selection and denied details clear evidence', async ({ page }) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const state = await prepareProposalRegister(page, { detailHolds: { [proposalRegisterId(1)]: held } });
  await ready(page);
  await selectRow(page, 1).click();
  await selectRow(page, 4).click();
  await expect(selected(page)).toContainText('Process Safety Study');
  release();
  await expect(selected(page)).not.toContainText('Electrical Design Review');
  state.detailStatuses[proposalRegisterId(5)] = 403;
  await selectRow(page, 5).click();
  await expect(selected(page)).toContainText('no longer available');
  await expect(selected(page)).not.toContainText('Engineering design and execution approach');
  expect(state.mutations).toEqual([]);
});

test('draft creation inherits the opportunity client and retains all input after validation failure', async ({ page }) => {
  const state = await prepareProposalRegister(page, { createStatuses: [400, 200] });
  await ready(page);
  await page.getByRole('button', { name: 'New proposal', exact: true }).click();
  const form = dialog(page, 'Create proposal from opportunity');
  await form.getByLabel('Qualified opportunity', { exact: false }).selectOption('opportunity-1');
  await form.getByLabel(/^Proposal number/).fill('TEST-PROPOSAL-500');
  await form.getByRole('button', { name: 'Create draft proposal', exact: true }).click();
  await expect(form).toContainText('could not be saved');
  await expect(form.getByLabel(/^Proposal number/)).toHaveValue('TEST-PROPOSAL-500');
  await form.getByRole('button', { name: 'Create draft proposal', exact: true }).click();
  await expect(form).toHaveCount(0);
  const payload = state.mutations.filter(item => item.action === 'create').at(-1).body;
  expect(payload.client).toBe('client-1');
  expect(payload.status).toBe('draft');
  expect(payload.version).toBe(1);
  expect(payload.quote_number).toBe('TEST-PROPOSAL-500');
  expect(payload).not.toHaveProperty('total_amount');
});

test('existing edit dialog retains failed changes and submitted proposals remain locked', async ({ page }) => {
  const state = await prepareProposalRegister(page, { patchStatuses: { [proposalRegisterId(0)]: [400, 200] } });
  await ready(page);
  await moreActions(selected(page));
  await selected(page).getByRole('button', { name: 'Edit details', exact: true }).click();
  const record = page.getByRole('dialog');
  await record.getByRole('textbox', { name: 'Scope', exact: true }).fill('Changed scope, retained after failure.');
  await record.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(record.getByRole('textbox', { name: 'Scope', exact: true })).toHaveValue('Changed scope, retained after failure.');
  await expect(record.getByText('Changes could not be saved. Your draft is retained.', { exact: true })).toBeVisible();
  await record.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(record.getByRole('textbox', { name: 'Scope', exact: true })).toHaveCount(0);
  await record.getByRole('button', { name: 'Close record', exact: true }).click();
  await selectRow(page, 3).click();
  await expect(selected(page)).toContainText('Civil Condition Assessment');
  await moreActions(selected(page));
  await expect(selected(page).getByRole('button', { name: 'Edit details', exact: true })).toBeDisabled();
  expect(state.mutations.filter(item => item.action === 'edit')).toHaveLength(2);
});

test('guarded export sends selected scope to the server and reports permission denial', async ({ page }) => {
  const state = await prepareProposalRegister(page);
  await ready(page);
  await register(page).getByRole('button', { name: 'Sort by Proposal', exact: true }).click();
  const orderedLabels = await register(page).getByRole('button', { name: /^Select proposal / }).evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
  const orderedIds = orderedLabels.map(label => state.rows.find(row => label === `Select proposal ${row.quote_number} revision ${row.version}`).id);
  const orderedDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await orderedDownloadPromise;
  expect(state.exports.at(-1).body).toEqual({ ids: orderedIds.join(',') });
  await register(page).getByLabel('Search proposals', { exact: true }).fill('FEED');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('proposal-register.csv');
  expect(state.exports.at(-1).body).toEqual({ ids: proposalRegisterId(0) });
  state.exportStatus = 403;
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(/export|permission/i);
});

test('proposal, PDF review and file versions stay distinct and internal feedback does not approve', async ({ page }) => {
  const state = await prepareProposalRegister(page, { reviewSubmissions: [{ id: 'internal-feedback-1', outcome: 'reviewed',
    note: 'Internal review complete.', actor: { id: 11, name: 'Aisha Noor' }, created_at: '2026-10-01T05:00:00Z' }] });
  await ready(page);
  await expect(selected(page).locator('.spg-revision')).toHaveText('Rev 02');
  await expect(selected(page).locator('.spg-doc-row')).toContainText('PDF v03');
  await expect(selected(page).locator('.spg-stage-current')).toContainText('In review');
  await expect(selected(page).getByRole('button', { name: 'Submit to client', exact: true })).toHaveCount(0);
  await expect(selected(page).getByRole('button', { name: 'Approve proposal', exact: true })).toBeVisible();
  await expect(selected(page)).toContainText('09 Oct 2026');
  await expect(selected(page)).not.toContainText('31 Dec 2026');
  await selected(page).getByText('Supporting documents (6)', { exact: true }).click();
  const folder = selected(page).getByRole('listitem').filter({ hasText: '2. Technical Proposal' });
  await expect(folder.getByLabel('Folder', { exact: true })).toBeVisible();
  await expect(folder.getByRole('link', { name: '2. Technical Proposal', exact: true })).toHaveAttribute('href', /&subfolder=radai-folder-00000000-0000-4000-8000-000000000190$/);
  await expect(selected(page).getByRole('listitem').filter({ hasText: 'Commercial_Proposal.xlsx' })).toContainText('v1');
  await openWorkspace(page);
  await workspacePage(page).getByRole('tab', { name: 'Review', exact: true }).click();
  await expect(workspacePage(page)).toContainText('Not approved yet.');
  await expect(workspacePage(page)).toContainText('Comments are internal feedback and do not grant approval.');
  expect(state.mutations).toEqual([]);
});

test('governed approval and client submission retain failed input and recorded evidence', async ({ page }) => {
  const id = proposalRegisterId(0);
  const state = await prepareProposalRegister(page, { approveStatuses: { [id]: [403, 200] }, submitStatuses: { [id]: [503, 200] } });
  await ready(page);
  await selected(page).getByRole('button', { name: 'Approve proposal', exact: true }).click();
  const approval = dialog(page, 'Review and approve proposal');
  await approval.getByRole('textbox', { name: 'Approval comment', exact: true }).fill('Retain the actual approval comment.');
  await approval.getByRole('button', { name: 'Approve proposal', exact: true }).click();
  await expect(approval).toContainText('not eligible');
  await expect(approval.getByRole('textbox', { name: 'Approval comment', exact: true })).toHaveValue('Retain the actual approval comment.');
  expect(state.rows[0].approved_at).toBeNull();
  await approval.getByRole('button', { name: 'Approve proposal', exact: true }).click();
  await expect(approval).toHaveCount(0);
  await expect(selected(page).locator('.spg-stage-current')).toContainText('Approved');
  await selected(page).getByRole('button', { name: 'Submit to client', exact: true }).click();
  const submission = dialog(page, 'Submit proposal to client');
  await submission.getByLabel(/^Client recipient/).fill('recipient@example.test');
  await submission.getByLabel(/^Submission evidence or reference/).fill('Synthetic receipt 500');
  await submission.getByRole('button', { name: 'Record submission', exact: true }).click();
  await expect(submission).toContainText('could not be recorded');
  await expect(submission.getByLabel(/^Client recipient/)).toHaveValue('recipient@example.test');
  await expect(submission.getByLabel(/^Submission evidence or reference/)).toHaveValue('Synthetic receipt 500');
  await submission.getByRole('button', { name: 'Record submission', exact: true }).click();
  await expect(submission).toHaveCount(0);
  await expect(selected(page).locator('.spg-stage-current')).toContainText('Submitted');
  await openWorkspace(page);
  await workspacePage(page).getByRole('tab', { name: 'Submit', exact: true }).click();
  await expect(workspacePage(page)).toContainText('recipient@example.test');
  await expect(workspacePage(page)).toContainText('Synthetic receipt 500');
  await moreActions(workspacePage(page));
  await expect(workspacePage(page).getByRole('button', { name: 'Edit details', exact: true })).toBeDisabled();
  expect(state.mutations.filter(item => item.action === 'approve')).toHaveLength(2);
  expect(state.mutations.filter(item => item.action === 'submit')).toHaveLength(2);
});

test('preview navigation returns to the same selected proposal with unchanged shell dimensions', async ({ page }) => {
  const state = await prepareProposalRegister(page);
  await ready(page);
  const shell = () => page.evaluate(() => ({ left: document.querySelector('main.main-content').getBoundingClientRect().x,
    header: document.querySelector('header:has(nav[aria-label="Primary navigation"])').getBoundingClientRect().height }));
  const before = await shell();
  await selected(page).getByRole('link', { name: 'Preview & comment', exact: true }).first().click();
  await expect(page.locator('.sppdf-raster-host canvas')).toBeVisible({ timeout: 50000 });
  expect(await shell()).toEqual(before);
  await page.getByRole('link', { name: 'Back to proposals', exact: true }).click();
  await expect(selected(page)).toContainText('FEED Engineering Services');
  await expect(selectRow(page, 0)).toBeVisible();
  expect(await shell()).toEqual(before);
  expect(state.pageErrors).toEqual([]);
});

test('Continue review opens the Preview & comment workspace on the Section review tab', async ({ page }) => {
  test.setTimeout(90000);
  const technicalWorkspace = { builder: 'standard', current: { id: 'v3', version: 3, content: {
    template_version: 'rejlers_authored_v1', build_findings: [], publication_validation: { ready: false, blockers: [] },
    sections: [
      { key: 'cover', title: 'COVER PAGE', kind: 'cover', pages: [1, 1], approved: true, blocks: [], paragraphs: [] },
      { key: 'schedule', title: '2.4 WORK SCHEDULE', kind: 'authored', pages: [2, 2], approved: false, blocks: [], paragraphs: [] },
    ] } } };
  const state = await prepareProposalRegister(page, { technicalWorkspace });
  await ready(page);
  await selected(page).getByRole('button', { name: 'Continue review', exact: true }).first().click();
  await expect(page.getByRole('tab', { name: 'Section review', exact: true })).toHaveAttribute('aria-selected', 'true', { timeout: 50000 });
  expect(state.pageErrors).toEqual([]);
});

test('proposal work happens in the side panel beside the register', async ({ page }) => {
  const state = await prepareProposalRegister(page);
  await ready(page);
  await selectRow(page, 1).click();
  await expect(selected(page).getByRole('heading', { level: 2 })).toHaveText('Electrical Design Review');
  await selected(page).getByRole('tab', { name: 'Review', exact: true }).click();
  await expect(selected(page).getByRole('tab', { name: 'Review', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(register(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open workspace', exact: true })).toHaveCount(0);
  await expect(selectRow(page, 1)).toBeVisible();
  expect(state.pageErrors).toEqual([]);
  expect(state.mutations).toEqual([]);
});

test('failed register retries honestly and an empty register invents no proposals or approval counts', async ({ page }) => {
  const state = await prepareProposalRegister(page, { listStatus: 503, entry: '/sales/proposals' });
  await expect(register(page)).toContainText('Proposals unavailable');
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeDisabled();
  state.listStatus = 200;
  await page.getByRole('button', { name: 'Retry loading', exact: true }).click();
  await ready(page);
  state.rows = [];
  await register(page).getByLabel('Columns', { exact: true }).click();
  await page.getByRole('button', { name: 'Refresh proposals', exact: true }).click();
  await expect(register(page)).toContainText('No proposals yet');
  await expect(register(page)).toContainText('0 proposals');
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeDisabled();
  expect(state.mutations).toEqual([]);
});

test('client and missing-deadline filters never substitute proposal validity for the deadline', async ({ page }) => {
  const rows = Array.from({ length: 6 }, (_, index) => proposalRegisterRow(index));
  rows[1].submission_due_date = null;
  rows[1].deal_details.submission_due_date = null;
  await prepareProposalRegister(page, { rows });
  await ready(page);
  await register(page).getByRole('button', { name: 'Filters', exact: true }).click();
  await register(page).getByLabel('Client', { exact: true }).selectOption('client-2');
  await expect(recordRows(page)).toHaveCount(2);
  await register(page).getByLabel('Deadline filter', { exact: true }).selectOption('missing');
  await expect(recordRows(page)).toHaveCount(1);
  await expect(register(page)).toContainText('Electrical Design Review');
  await selectRow(page, 1).click();
  await expect(selected(page).locator('.spg-facts').filter({ hasText: 'Submission deadline' })).toContainText('Not provided');
  await expect(selected(page).locator('.spg-facts').filter({ hasText: 'Submission deadline' })).not.toContainText('31 Dec');
});

test('intermediate 1024px layout keeps stage, facts and workspace tabs inside the viewport', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1024, height: 960 });
  await prepareProposalRegister(page);
  await ready(page);
  const geometry = await selected(page).evaluate(node => {
    const workspace = node.getBoundingClientRect();
    return { right: workspace.right, viewport: innerWidth, pageWidth: document.documentElement.scrollWidth,
      stages: [...node.querySelectorAll('.spg-stages li')].map(stage => stage.getBoundingClientRect().right),
      facts: [...node.querySelectorAll('.spg-facts div')].map(fact => {
        const label = fact.querySelector('dt'), value = fact.querySelector('dd').getBoundingClientRect();
        const textRange = document.createRange(); textRange.selectNodeContents(label);
        return { name: label.textContent, overlap: [...textRange.getClientRects()].some(rect =>
          rect.right > value.left + 1 && rect.left < value.right - 1 && rect.bottom > value.top + 1 && value.bottom > rect.top + 1) };
      }) };
  });
  await page.screenshot({ path: testInfo.outputPath('proposal-register-1024.png'), fullPage: true });
  await testInfo.attach('intermediate-layout', { body: JSON.stringify(geometry, null, 2), contentType: 'application/json' });
  expect(geometry.pageWidth).toBeLessThanOrEqual(geometry.viewport + 1);
  for (const right of geometry.stages) expect(right).toBeLessThanOrEqual(geometry.right);
  expect(geometry.facts.filter(fact => fact.overlap)).toEqual([]);
  await openWorkspace(page);
  const tabs = await workspacePage(page).evaluate(node => ({ right: node.getBoundingClientRect().right,
    tabs: [...node.querySelectorAll('.spg-workspace-tabs button')].map(tab => tab.getBoundingClientRect().right) }));
  for (const right of tabs.tabs) expect(right).toBeLessThanOrEqual(tabs.right);
  await workspacePage(page).getByRole('tab', { name: 'Submit', exact: true }).click();
  await expect(workspacePage(page).getByRole('heading', { name: 'Client submission', exact: true })).toBeVisible();
  await workspacePage(page).getByRole('tab', { name: 'Overview', exact: true }).click();
  const folder = workspacePage(page).getByRole('link', { name: 'Proposal folder', exact: true });
  await expect(folder).toBeInViewport();
  await expect(folder).toHaveAttribute('href', /opportunities.*record=opportunity-1/);
});

for (const width of [1920, 1366, 390]) test(`proposal register controls remain reachable at ${width}px`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
  const state = await prepareProposalRegister(page);
  await ready(page);
  const overflow = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  expect(overflow.scroll).toBeLessThanOrEqual(overflow.width + 1);
  await expect(selected(page).getByRole('link', { name: 'Preview & comment', exact: true }).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`proposal-register-${width}.png`), fullPage: true });
  await openWorkspace(page);
  const workspaceOverflow = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  expect(workspaceOverflow.scroll).toBeLessThanOrEqual(workspaceOverflow.width + 1);
  await page.screenshot({ path: testInfo.outputPath(`proposal-workspace-${width}.png`), fullPage: true });
  const audit = await new AxeBuilder({ page }).include('.spg-page').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(audit.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});
