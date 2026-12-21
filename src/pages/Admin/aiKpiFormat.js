// Shared display formats for the AI KPI section. Business time is Asia/Dubai.
export const amount = value => value == null ? 'Not recorded' : new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(value);
export const day = value => value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : 'Not recorded';
export const monthLabel = (value, month = 'long') => value ? new Date(`${value}-01T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', month, year: 'numeric' }) : 'Not recorded';
export const shiftMonth = (value, count) => { const total = Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1 + count; return `${Math.floor(total / 12)}-${String(total % 12 + 1).padStart(2, '0')}`; };
export const updatedAt = value => new Date(value).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const dubaiToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
export const hoursOf = minutes => `${amount(minutes / 60)} h`;

// [label, tone] for each KPI, shared by the cards and the downloaded report.
const reached = ok => ok ? ['Target reached', 'good'] : ['Below target', 'warn'];
const PACES = { reached: ['Target reached', 'good'], on_pace: ['On pace', 'good'], behind: ['Behind pace', 'warn'], overdue: ['Deadline passed', 'warn'] };
const NONE = ['No records yet', 'none'];
export const kpiStatus = {
  active: kpi => kpi.state === 'no_records' ? NONE : reached(!kpi.gap_count),
  hours: kpi => kpi.state === 'no_records' ? NONE : kpi.state === 'no_worked_hours' ? ['Hours worked missing', 'none'] : reached(kpi.value >= kpi.target),
  fte: kpi => kpi.fte == null ? NONE : reached(kpi.fte >= kpi.fte_target),
  trained: kpi => kpi.state === 'no_records' ? NONE : PACES[kpi.pace],
};
