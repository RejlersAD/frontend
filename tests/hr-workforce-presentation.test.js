import test from 'node:test';
import assert from 'node:assert/strict';
import { activeEmployeesOnly, attendanceAvailability, buildDailyObservation, buildAttendancePattern, isActiveEmployee } from '../src/pages/HR/hrWorkforcePresentation.js';

const today = new Date(2026, 8, 24, 12);
const report = (rows) => ({ configured: true, rows });

test('unavailable and success-shaped connection failures never become zero attendance', () => {
  for (const input of [null, {}, { configured: false, rows: [] }, { configured: false, reason: 'unreachable', rows: [] }, { rows: [], error: 'denied' }, report([null])]) {
    assert.equal(attendanceAvailability(input).available, false);
    const result = buildDailyObservation(input);
    for (const key of ['present', 'late', 'onTime', 'partial']) assert.equal(result[key], null);
  }
});

test('recorded empty daily response supports zero but missing flags remain unknown', () => {
  const empty = buildDailyObservation(report([]));
  assert.equal(empty.present, 0);
  assert.equal(empty.late, 0);
  const result = buildDailyObservation(report([
    { employee_code: ' A ', is_late: true, is_full_day: false },
    { employee_code: 'a', is_late: true, is_full_day: false },
    { employee_code: 'b' },
  ]));
  assert.equal(result.present, 2);
  assert.equal(result.late, null);
  assert.equal(result.onTime, null);
  assert.equal(result.partial, null);
});

test('monthly chart counts unique recorded check-ins and preserves gaps across a month boundary', () => {
  const input = report([
    { employee_code: 'one', days_detail: [
      { date: '2026-09-24', first_in: '2026-09-24T08:00:00', is_late: false },
      { date: '2026-09-24', first_in: '2026-09-24T09:00:00', is_late: false },
      { date: '2026-09-23', first_in: null, hours: 9 },
    ] },
    { employee_code: 'two', days_detail: [{ date: '2026-09-24', first_in: '09:15:00', is_late: true }] },
  ]);
  const result = buildAttendancePattern(input, today, 30);
  assert.equal(result.length, 30);
  assert.equal(result[0].date, '2026-08-26');
  assert.equal(result[0].present, null);
  assert.equal(result.at(-2).present, null);
  assert.equal(result.at(-1).present, 2);
  assert.equal(result.at(-1).late, 1);
  assert.equal(result.at(-1).onTime, 1);
  for (const item of result) {
    assert.equal(item.scheduled, null);
    assert.equal(item.rate, null);
  }
});

test('monthly flags, missing identities and invalid timestamp evidence are not invented', () => {
  const input = report([
    { employee_code: 'a', days_detail: [{ date: '2026-09-24', first_in: '2026-09-24T08:00:00' }] },
    { employee_code: 'b', days_detail: [{ date: '2026-09-24', first_in: 'unavailable' }] },
    { days_detail: [{ date: '2026-09-24', first_in: '08:00:00' }] },
  ]);
  const result = buildAttendancePattern(input, today, 1)[0];
  assert.equal(result.present, 1);
  assert.equal(result.late, null);
  assert.equal(result.onTime, null);
  assert.equal(buildAttendancePattern(report([]), today, 1)[0].present, null);
  assert.equal(buildAttendancePattern({ configured: false, rows: [] }, today, 1)[0].present, null);
});

test('active employees follow payroll, and attendance counts only them', () => {
  const people = [
    { employee_number: '00822', email: 'a@example.test', user_id: 1, status: 'inactive', on_payroll: true },
    { employee_number: 'B-2', email: 'B@Example.test', user_id: 2, status: 'active', on_payroll: true },
    { employee_number: 'C-3', email: 'c@example.test', user_id: null, status: 'active', on_payroll: true },
    { employee_number: 'D-4', email: 'd@example.test', user_id: 4, status: 'active', on_payroll: false },
  ];
  assert.equal(people.filter(isActiveEmployee).length, 3);
  assert.equal(isActiveEmployee({ status: 'active' }), false);
  const punch = (extra) => ({ punch_time: '2026-09-24T08:30:00', is_in: true, is_late: false, ...extra });
  const live = { ...report([
    punch({ employee_code: '822 ' }), punch({ employee_code: '91', radai_email: 'b@example.test', is_in: false, is_late: true }),
    { employee_code: 'c-3', punch_time: null, is_in: null }, punch({ employee_code: 'D-4', radai_user_id: 4 }), punch({ employee_code: 'VISITOR', email: '' }),
  ]), summary: { currently_in: 3, total_seen_today: 4, matched_to_radai: 2 } };
  const result = activeEmployeesOnly(live, people);
  assert.equal(result.rows.length, 3);
  assert.deepEqual(result.summary, { currently_in: 1, currently_out: 1, late_today: 1, total_seen_today: 2, matched_to_radai: 2 });
  const failed = { configured: false, rows: [] };
  assert.equal(activeEmployeesOnly(failed, people), failed);
});
