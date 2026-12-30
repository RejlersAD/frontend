import test from 'node:test';
import assert from 'node:assert/strict';
import { HR_KPIS, HR_UI, leavingStage } from '../src/config/hrEmployees.config.js';

const day = (offset) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + offset, 15, 12).toISOString(); };
const staff = {
  noticeLater: { status: 'active', employment_status: 'notice_period', resignation_date: day(2) },
  noticeThisMonth: { status: 'active', employment_status: 'notice_period', resignation_date: day(0) },
  terminatedOnNotice: { status: 'active', employment_status: 'notice_period', resignation_date: null },
  resignedStillHere: { status: 'active', employment_status: 'active', resignation_date: day(0) },
  leftThisMonth: { status: 'inactive', employment_status: 'exited', resignation_date: day(0) },
  leftEarlier: { status: 'inactive', employment_status: 'exited', resignation_date: day(-2) },
  suspended: { status: 'inactive', employment_status: 'suspended', resignation_date: null },
  working: { status: 'active', employment_status: 'active', resignation_date: null },
};

test('one metric replaces On notice and Resigned', () => {
  const ids = HR_KPIS.map(kpi => kpi.id);
  assert.ok(ids.includes('leaving') && !ids.includes('notice_period') && !ids.includes('resigned_month'));
  assert.ok(HR_UI.essentialKpiIds.every(id => ids.includes(id)));
});

test('people in either old group are listed once, with their stage', () => {
  const stages = Object.fromEntries(Object.entries(staff).map(([key, person]) => [key, leavingStage(person)]));
  assert.deepEqual(stages, { noticeLater: 'notice', noticeThisMonth: 'notice', terminatedOnNotice: 'notice',
    resignedStillHere: 'notice', leftThisMonth: 'left', leftEarlier: null, suspended: null, working: null });
  assert.equal(HR_KPIS.find(kpi => kpi.id === 'leaving').compute(Object.values(staff)), 5);
});
