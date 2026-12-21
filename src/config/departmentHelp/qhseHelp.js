/** QHSE Help. See guide.js for the rules on wording. */
import { askDepartment, guide } from './guide.js'

const QHSE = 'Staff with QHSE access. If a button is missing or greyed out, your role does not include that action. Ask a RADAI administrator.'

export const QHSE_HELP_ARTICLES = [
  guide({
    id: 'qhse-home', title: 'QHSE Command Centre', summary: 'Choose a QHSE module.',
    purpose: 'The starting page for Quality, Health, Safety and Environment. It opens the dashboard, quality, health and safety, projects, summary and AI pages.',
    who: QHSE,
    steps: [
      'Press Open Dashboard for the overview of all running projects.',
      'Or choose a module card, such as Quality Management or Projects.',
    ],
    extra: [{ heading: 'Words used in QHSE', table: { columns: ['Word', 'Meaning'], rows: [
      ['CAR', 'Corrective Action Request. A problem that must be corrected'],
      ['Observation (Obs)', 'A smaller point to improve'],
      ['KPI', 'A measured target for the project'],
      ['Quality plan', 'The document that describes how quality is controlled in the project'],
    ] } }],
    buttons: [
      ['Open Dashboard', 'Opens the overview of running projects.'],
      ['Open module', 'Opens the page described on the card.'],
      ['View Projects', 'Opens the project list.'],
    ],
    problems: [
      ['A dash is shown instead of a figure', 'This page does not calculate the figure. Open the dashboard to see project data.'],
      ['Environmental or Energy is not shown', 'These modules are turned off.'],
    ],
  }),
  guide({
    id: 'qhse-dashboard', title: 'QHSE Dashboard', summary: 'Quality plans, audits, CARs and observations for running projects.',
    purpose: 'Shows which projects need attention, and the trend of audits, corrective actions and observations.',
    who: QHSE,
    steps: [
      'Read the cards for pending quality plans, pending audits, open CARs and open observations.',
      'Press a card to see the projects behind it.',
      'Use the charts to see the trend by month or year.',
    ],
    buttons: [
      ['Full Screen', 'Shows the dashboard on the whole screen, for example in a meeting.'],
      ['Auto-refresh', 'Loads new data every 30 seconds while it is on.'],
      ['Show Sidebar, Hide Sidebar', 'Opens or closes the QHSE page list.'],
    ],
    problems: [
      ['No project data available for summary cards', 'No QHSE project is recorded yet. Add one under Project Management.'],
      ['Client Feedback & Expectation is empty', 'This part is not connected yet.'],
    ],
  }),
  guide({
    id: 'qhse-summary', title: 'Summary View', summary: 'A short overview of all projects, with filters.',
    purpose: 'Compares projects by quality plan, audits, KPIs, CARs, observations, rejections and cost of poor quality.',
    who: QHSE,
    steps: [
      'Filter by year, month, client or KPI status.',
      'Read Critical Issues Overview first.',
      'Open an overview to see the projects in it.',
    ],
    buttons: [
      ['Reset', 'Removes all filters.'],
      ['New Project', 'Adds a QHSE project.'],
      ['Bulk Upload', 'Adds or updates many projects from an Excel file. Projects with the same number are updated.'],
      ['View Details', 'Shows the projects behind a figure.'],
    ],
    problems: [
      ['No projects found', 'Press Reset. The filters may be too narrow.'],
      ['Upload failed', 'Use an .xlsx file with the expected columns.'],
    ],
  }),
  guide({
    id: 'qhse-detailed', title: 'Detailed View', summary: 'The complete quality record of every running project.',
    purpose: 'One table with team, dates, manhours, quality plan, audits, CARs, observations and KPIs for each project.',
    who: QHSE,
    steps: [
      'Search by project number, title, client or person.',
      'Scroll sideways to see all columns.',
      'Press Edit project to correct the record.',
    ],
    buttons: [
      ['Edit project', 'Changes the quality record.'],
      ['Soft Delete', 'Hides the project. It can be restored.'],
      ['Hard Delete', 'Permanently removes the project and its data.'],
      ['Clear search', 'Shows all projects again.'],
    ],
    problems: [
      ['No projects match', 'Check the spelling or press Clear search.'],
      ['A project was removed by mistake', 'After a soft delete, ask an administrator to restore it. A hard delete cannot be undone.'],
    ],
  }),
  guide({
    id: 'qhse-projects', title: 'QHSE project management', summary: 'Create and update the projects tracked by QHSE.',
    purpose: 'Keeps the list of projects with owners, dates, status, completion and quality counts. The other QHSE pages use this data.',
    who: QHSE,
    steps: [
      'Press New Project and complete each section of the form.',
      'Update CARs, observations, audits and completion regularly.',
      'Change the status when the project is finished.',
    ],
    buttons: [
      ['New Project', 'Opens the project form.'],
      ['Edit', 'Changes the project.'],
      ['Export', 'Downloads the list.'],
      ['Delete', 'Removes the project after you confirm. This cannot be undone.'],
    ],
    problems: [
      ['Failed to save project', 'Check the required fields and dates, then try again.'],
      ['No projects match your filters', 'Set the status and priority filters to All.'],
    ],
  }),
  guide({
    id: 'qhse-quality', title: 'Quality Management', summary: 'Audits, compliance and corrective actions.',
    purpose: 'Shows the quality score, audits, open issues and trends for all QHSE projects.',
    who: QHSE,
    steps: [
      'Read Projects Needing Attention on the Overview tab.',
      'Open Audits to see coming and delayed audits.',
      'Open Compliance to see how many CARs and observations are closed.',
      'Open Trends to compare periods.',
    ],
    buttons: [
      ['Refresh', 'Loads the latest project data.'],
      ['Export Report', 'Downloads the quality report.'],
      ['Show All', 'Opens the full list in a panel.'],
    ],
    problems: [
      ['No quality data available', 'Add projects first under QHSE project management.'],
      ['A figure is wrong', 'Correct the project record. This page only calculates from it.'],
    ],
  }),
  guide({
    id: 'qhse-safety', title: 'Health & Safety', summary: 'Safety information and recorded quality counts.',
    purpose: 'Shows health and safety pages by tab: Overview, Incidents, Risk Assessment and Performance.',
    who: QHSE,
    steps: [
      'Read the message at the top. It tells you which records are available.',
      'Open the tab you need.',
      'Use the recorded quality counts as information about projects, not as incident figures.',
    ],
    buttons: [
      ['Refresh', 'Loads the latest records.'],
      ['Export Report', 'Downloads the information on the page.'],
    ],
    problems: [
      ['Safety metrics unavailable', 'RADAI does not hold incident, injury or near miss records yet. It does not mean that there were no incidents.'],
      ['You need to report an incident', 'Follow the company’s QHSE procedure. This page does not record incidents.'],
    ],
  }),
  guide({
    id: 'qhse-ai', title: 'QHSE AI insights', summary: 'Risk signals calculated from project data.',
    purpose: 'Shows projects with a higher risk score, unusual data and recent AI predictions. A prediction is a suggestion and needs a person to check it.',
    who: QHSE,
    steps: [
      'Open Risk Analysis and look at the highest scores.',
      'Open the project record and check the facts.',
      'Agree on an action with the Project Manager or Quality Engineer.',
    ],
    buttons: [
      ['Refresh', 'Loads the latest results.'],
      ['Overview, Risk Analysis, AI Models, Performance', 'Switch between the parts of the page.'],
    ],
    problems: [
      ['Failed to load AI insights', 'Try again later. The other QHSE pages still work.'],
      ['A score looks wrong', 'Check that the project record is complete and up to date.'],
    ],
  }),
  guide({
    id: 'qhse-demo', title: 'QHSE interconnected demo', summary: 'A demonstration of how QHSE modules could work together.',
    purpose: 'Shows how a change in one area, such as quality, could lead to recommendations in other areas. It is a demonstration.',
    who: QHSE,
    steps: [
      'Select a project.',
      'Read the modules and the suggested next steps.',
      'Use the QHSE Dashboard for your daily work.',
    ],
    buttons: [['Select Project', 'Changes the project shown in the demonstration.']],
    problems: [['The figures differ from the QHSE Dashboard', 'Use the dashboard. This page is a demonstration.']],
  }),
  askDepartment('qhse-ask', 'QHSE', [
    'How and when to report an incident or a near miss.',
    'How many days are allowed to close a CAR or an observation.',
    'The audit schedule and the KPI targets.',
    'Whom to contact in QHSE, and when.',
  ]),
]

const PAGES = {
  summary: 'qhse-summary', detailed: 'qhse-detailed', projects: 'qhse-projects', quality: 'qhse-quality',
  'health-safety': 'qhse-safety', 'ai-dashboard': 'qhse-ai',
}

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function qhseHelpTopic(path) {
  const [, , area, page] = path.split('/')
  if (area === 'interconnected-demo') return 'qhse-demo'
  if (area === 'general') return PAGES[page] || 'qhse-dashboard'
  return 'qhse-home'
}
