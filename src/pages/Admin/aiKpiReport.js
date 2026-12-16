import { amount, day, kpiStatus, monthLabel, updatedAt } from './aiKpiFormat';

const MISSING = 'Not recorded';
const share = value => value == null ? MISSING : value / 100;
const staff = value => `${amount(value)} staff`;
const hours = value => value == null ? MISSING : `${amount(value)} h`;

// Totals only: the file is made for sharing, so it holds no staff names.
export function kpiReportRows(data) {
  const { active_users: active, released_hours: released, trained, engineering } = data;
  const { efficiency, cost_per_hour: cost } = engineering;
  const month = released.month ? monthLabel(released.month) : MISSING;
  const restricted = part => part.state === 'restricted' ? 'Restricted' : MISSING;
  return {
    summary: [
      ['Monthly active users', share(active.value), active.target / 100, active.state === 'no_records' ? MISSING : staff(active.gap_count), kpiStatus.active(active)[0], `Last ${data.active_days} days`,
        `${amount(active.numerator)} of ${staff(active.denominator)} with an active account used RADAI.`],
      ['Delivery hours released', share(released.value), released.target / 100, hours(released.gap_hours), kpiStatus.hours(released)[0], month,
        released.state === 'no_records' ? 'No time-saving evidence has been approved.' : released.value == null ? `${hours(released.numerator)} confirmed. The hours worked that month are not loaded.` : `${hours(released.numerator)} confirmed of ${hours(released.denominator)} worked by Delivery.`],
      ['Capacity released (FTE)', released.fte ?? MISSING, released.fte_target, released.fte == null ? MISSING : `${amount(Math.max(released.fte_target - released.fte, 0))} FTE`, kpiStatus.fte(released)[0], month,
        `Confirmed hours divided by ${released.fte_hours} hours per person a month.`],
      ['Staff trained', trained.state === 'no_records' ? MISSING : share(trained.value), trained.target / 100, staff(trained.gap_count), kpiStatus.trained(trained)[0], `Deadline ${day(trained.deadline)}`,
        trained.state === 'no_records' ? 'No training completions have been recorded.' : `${amount(trained.numerator)} of ${staff(trained.denominator)} with an active account completed the RADAI training.`],
    ],
    engineering: [
      ['Engineering efficiency', efficiency.value == null ? restricted(efficiency) : efficiency.value / 100, efficiency.month ? monthLabel(efficiency.month) : '', 'Invoiced hours divided by hours Delivery staff worked. Not proof that AI caused it.'],
      ['Cost per hour', cost.value?.length ? cost.value.map(v => `${v.currency} ${amount(v.per_hour)}`).join(', ') : restricted(cost), cost.month ? monthLabel(cost.month) : '', 'Approved project hours with cost rates, weighted by hours.'],
      ['Estimated hours, not counted', released.estimated_hours, released.estimate_month ? monthLabel(released.estimate_month) : '', 'Approved estimates without a measured baseline.'],
    ],
    forecast: [['Monthly active users', data.forecast.active], ['Delivery hours released', data.forecast.released], ['Staff trained', data.forecast.trained]].flatMap(([name, row]) => row.months.length
      ? row.months.map(next => [name, monthLabel(next.month), share(next.value), share(next.low), share(next.high)])
      : [[name, 'Not enough records', '', '', '']]),
    trend: active.trend.map((row, i) => [`${monthLabel(row.month)}${row.partial ? ' (to date)' : ''}`, share(row.value), share(released.trend[i].value), share(trained.trend[i].value)]),
  };
}

export async function downloadKpiReport(data) {
  const { default: ExcelJS } = await import('exceljs');
  const rows = kpiReportRows(data);
  const book = new ExcelJS.Workbook();
  const heading = row => { row.font = { bold: true, color: { argb: 'FFFFFFFF' } }; row.eachCell(cell => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0757FF' } }; }); };
  const add = (sheet, values, percent) => { const row = sheet.addRow(values); row.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }; percent.forEach(i => { if (typeof values[i - 1] === 'number') row.getCell(i).numFmt = '0.0%'; }); };
  const print = { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } };

  const sheet = book.addWorksheet('KPI summary', print);
  sheet.columns = [30, 16, 12, 16, 22, 24, 64].map(width => ({ width }));
  sheet.addRow(['RADAI KPI report']).font = { bold: true, size: 16 };
  sheet.addRow([`Data as of ${updatedAt(data.generated_at)}, Dubai time`]);
  sheet.addRow([`${data.scope}. ${data.department === 'delivery' ? 'Delivery staff only' : 'All departments'}. Staff means people with an active RADAI account. Released hours are always Delivery only.`]);
  sheet.addRow([]);
  heading(sheet.addRow(['KPI', 'Current', 'Target', 'Gap', 'Status', 'Period', 'Basis']));
  rows.summary.forEach(row => add(sheet, row, row[0].includes('FTE') ? [] : [2, 3]));
  sheet.addRow([]);
  heading(sheet.addRow(['Engineering', 'Current', 'Period', 'Basis']));
  rows.engineering.forEach(row => { add(sheet, row, row[0] === 'Engineering efficiency' ? [2] : []); sheet.mergeCells(sheet.rowCount, 4, sheet.rowCount, 7); });

  const trend = book.addWorksheet('Last six months', print);
  trend.columns = [28, 24, 26, 18].map(width => ({ width }));
  heading(trend.addRow(['Month', 'Monthly active users', 'Delivery hours released', 'Staff trained']));
  rows.trend.forEach(row => add(trend, row, [2, 3, 4]));

  const forecast = book.addWorksheet('Forecast', print);
  forecast.columns = [28, 24, 16, 16, 16].map(width => ({ width }));
  heading(forecast.addRow(['KPI', 'Month', 'Forecast', 'Lowest', 'Highest']));
  rows.forecast.forEach(row => add(forecast, row, [3, 4, 5]));
  forecast.addRow([]);
  forecast.addRow(['A forecast continues the average change of recent complete months; a fall continues as a share of the current value. It is a guide, not a promise.']);

  const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `RADAI-KPI-report-${data.department === 'delivery' ? 'delivery-' : ''}${new Date(data.generated_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
