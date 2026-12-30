// Read-only projections of the existing attendance responses. These do not
// establish shift schedules, capacity, approved leave or attendance targets.
const identity = (row) => {
  for (const key of ['employee_code', 'employee_number', 'radai_user_id', 'user_id', 'email']) {
    const value = String(row?.[key] ?? '').trim().toLowerCase();
    if (value) return `${key}:${value}`;
  }
  return null;
};

const distinctRows = (rows) => {
  const seen = new Set();
  return rows.filter((row) => {
    const key = identity(row);
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const explicitCount = (rows, field, expected) => rows.every((row) => typeof row[field] === 'boolean')
  ? rows.filter((row) => row[field] === expected).length : null;

export const attendanceAvailability = (response) => {
  if (!response) return { available: false, reason: 'Attendance records have not been loaded.' };
  if (response.configured === false) return {
    available: false,
    reason: response.reason ? 'The attendance source is unavailable.' : 'The attendance source is not configured.',
  };
  if (response.error || response.available === false || !Array.isArray(response.rows) ||
      response.rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
    return { available: false, reason: 'Attendance records are unavailable.' };
  }
  return { available: true, reason: null };
};

export const buildDailyObservation = (response) => {
  const availability = attendanceAvailability(response);
  if (!availability.available) return { ...availability, present: null, late: null, onTime: null, partial: null, rows: [] };
  const rows = distinctRows(response.rows);
  return {
    ...availability, rows, present: rows.length,
    late: explicitCount(rows, 'is_late', true),
    onTime: explicitCount(rows, 'is_late', false),
    partial: explicitCount(rows, 'is_full_day', false),
  };
};

export const buildAttendancePattern = (monthly, today = new Date(), days = 7) => {
  const end = today instanceof Date ? new Date(today) : new Date(today);
  if (Number.isNaN(end.getTime())) return [];
  end.setHours(12, 0, 0, 0);
  const length = Math.min(30, Math.max(1, Number.isFinite(Number(days)) ? Math.floor(Number(days)) : 7));
  const availability = attendanceAvailability(monthly);
  const observations = new Map();
  if (availability.available) {
    monthly.rows.forEach((row) => {
      const employee = identity(row);
      if (!employee || !Array.isArray(row.days_detail)) return;
      row.days_detail.forEach((detail) => {
        if (!detail || typeof detail !== 'object' || !detail.first_in) return;
        const date = String(detail.date || '').slice(0, 10);
        // A recorded timestamp/time proves a check-in; arbitrary nonempty text does not.
        const firstIn = String(detail.first_in);
        const timeOnly = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(firstIn);
        const timestamp = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(firstIn) && !Number.isNaN(Date.parse(firstIn));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (!timeOnly && !timestamp)) return;
        if (!observations.has(date)) observations.set(date, new Map());
        const employees = observations.get(date);
        if (!employees.has(employee)) employees.set(employee, detail);
      });
    });
  }
  return Array.from({ length }, (_, index) => {
    const day = new Date(end);
    day.setDate(day.getDate() - (length - index - 1));
    const date = dateKey(day);
    const rows = [...(observations.get(date)?.values() || [])];
    const available = availability.available && rows.length > 0;
    return {
      date, available,
      present: available ? rows.length : null,
      onTime: available ? explicitCount(rows, 'is_late', false) : null,
      late: available ? explicitCount(rows, 'is_late', true) : null,
      scheduled: null, rate: null,
      reason: available ? null : availability.reason || 'No recorded check-in evidence for this date.',
    };
  });
};

// "Active Employees" is the Payroll page's rule: payroll is switched on. A working login is not
// enough, because leavers, shared accounts and duplicate records can still have one.
export const isActiveEmployee = (employee) => employee?.on_payroll === true;

// Codes are compared without spaces, case or leading zeros, which the sources write differently.
const codeKey = (value) => String(value ?? '').trim().toUpperCase().replace(/^0+(?=.)/, '');
const emailKey = (value) => String(value ?? '').trim().toLowerCase();

/** An attendance response with only active employees' rows, so every figure on the page is about the same people. */
export const activeEmployeesOnly = (response, workforce) => {
  if (!attendanceAvailability(response).available) return response;
  const codes = new Set(), emails = new Set(), users = new Set();
  workforce.filter(isActiveEmployee).forEach((employee) => {
    if (codeKey(employee.employee_number)) codes.add(codeKey(employee.employee_number));
    if (emailKey(employee.email)) emails.add(emailKey(employee.email));
    if (employee.user_id) users.add(String(employee.user_id));
  });
  const rows = distinctRows(response.rows.filter((row) => codes.has(codeKey(row.employee_code)) ||
    ['radai_email', 'email', 'office_email'].some((key) => emails.has(emailKey(row[key]))) ||
    (row.radai_user_id != null && users.has(String(row.radai_user_id)))));
  return { ...response, rows, ...(response.summary && { summary: {
    ...response.summary,
    currently_in: rows.filter((row) => row.is_in === true).length,
    currently_out: rows.filter((row) => row.is_in === false).length,
    late_today: rows.filter((row) => row.is_late).length,
    total_seen_today: rows.filter((row) => row.punch_time).length,
  } }) };
};
