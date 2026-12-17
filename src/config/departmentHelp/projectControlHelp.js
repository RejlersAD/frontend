/** Project Control Help. See guide.js for the rules on wording. */
import { askDepartment, guide } from './guide.js'

const PROJECT = 'Staff with Project Control access. You see the projects you are allowed to open. Some actions need project approval permission.'

export const PROJECT_CONTROL_HELP_ARTICLES = [
  guide({
    id: 'projects-portfolio', title: 'Project Portfolio', summary: 'All your projects with health, baseline and owner.',
    purpose: 'The starting page for Project Control. It lists the projects you can open and shows which ones need a review.',
    who: PROJECT,
    steps: [
      'Read the totals: projects that need review, approved baselines and missing owners.',
      'Search by project name, code, client or owner.',
      'Press Open to go to the project workspace.',
      'Press Create project if the project does not exist.',
    ],
    buttons: [
      ['Create project', 'Opens the project form.'],
      ['Import projects', 'Adds projects from a file.'],
      ['Export projects', 'Downloads the list.'],
      ['Columns', 'Chooses which columns are shown.'],
      ['Shared records', 'Connects client, project and employee references between modules.'],
    ],
    problems: [
      ['A project is missing', 'Clear the filters. If it is still missing, ask the Project Manager to add you to the project.'],
      ['Missing owner', 'Open the project and choose a project owner.'],
      ['Baseline unavailable', 'No approved schedule baseline exists yet. Create one in Plan & Baseline.'],
    ],
  }),
  guide({
    id: 'projects-overview', title: 'Project overview', summary: 'Progress, cost, milestones, risks and recent activity of one project.',
    purpose: 'Shows the position of one project. It reads from the other tabs, so correct a figure in the tab where it belongs.',
    who: PROJECT,
    steps: [
      'Check the data date. It tells you how recent the figures are.',
      'Work through Priority actions.',
      'Compare planned and actual progress.',
      'Open the tab you need, such as Schedule, Cost & Commercial or Milestones.',
    ],
    extra: [{ heading: 'Figures on this page', table: { columns: ['Figure', 'Meaning'], rows: [
      ['SPI', 'Schedule performance. Below 1.00 means the project is behind the plan'],
      ['CPI', 'Cost performance. Below 1.00 means the work costs more than planned'],
      ['EAC', 'Estimate at completion. The expected final cost'],
      ['Baseline', 'The approved plan that progress is compared with'],
      ['Data date', 'The date up to which progress and cost are included'],
    ] } }],
    buttons: [
      ['Add', 'Adds a milestone, risk, issue, change, estimate or document.'],
      ['Edit project details', 'Changes the name, owner, dates and other details.'],
      ['Export', 'Downloads the report of the open tab.'],
      ['Activity & Audit', 'Shows who changed what.'],
      ['Back to projects', 'Returns to the portfolio.'],
    ],
    problems: [
      ['Progress history unavailable', 'No reporting period is locked yet. See Controls & Periods.'],
      ['Not recorded', 'The information is not entered. Open the related tab to add it.'],
      ['Risk register unavailable', 'Refresh the page, or check your access with the Project Manager.'],
    ],
  }),
  guide({
    id: 'projects-schedule', title: 'Plan & Baseline (Schedule)', summary: 'Compare the schedule with its approved baseline.',
    purpose: 'Shows schedule health, late activities, the next six weeks and the milestone outlook. It also opens the planning workspace where a schedule is built.',
    who: PROJECT,
    steps: [
      'Choose the schedule version and check whether its baseline is approved.',
      'Read Schedule exceptions and the critical and late activities.',
      'Use Six-week look-ahead to prepare the coming work.',
      'Open the full schedule to change activities or dates.',
    ],
    extra: [{ heading: 'From documents to a baseline', steps: [
      'Open Document Intelligence and upload the scope of work and other source documents.',
      'Check the planning inputs and assumptions, then generate the schedule.',
      'Review activities, logic and resources in the planner.',
      'Calculate the schedule and have it approved.',
      'Save the baseline. An approved baseline is locked; later changes need a new revision.',
    ] }],
    buttons: [
      ['Set up schedule', 'Starts a schedule for a project that has none.'],
      ['Document Intelligence', 'Reads the project documents used for planning.'],
      ['Master Schedule', 'Opens the schedule in the planner.'],
      ['Compare', 'Chooses the baseline to compare with.'],
      ['Build recovery scenario', 'Tests how lost time could be recovered. It does not change the approved plan.'],
      ['Review schedule data', 'Shows missing dates and other gaps.'],
    ],
    problems: [
      ['Baseline data required', 'Approve a baseline first.'],
      ['Progress update required', 'Enter progress in the planner before you read the performance figures.'],
      ['This account cannot access the schedule workspace', 'Ask an administrator for planning access.'],
    ],
  }),
  guide({
    id: 'projects-planner', title: 'Planner workspace', summary: 'Build, calculate and approve the schedule.',
    purpose: 'The working page for planners. It holds activities, logic, resources, progress, assurance and exports for one planning project.',
    who: `${PROJECT} Approving a schedule or baseline needs project approval permission.`,
    steps: [
      'Choose the schedule version. A read-only version needs New Revision before you can edit it.',
      'Change activities and press Save.',
      'Press Recalculate CPM to update dates, float and the critical path.',
      'Open Schedule Assurance and solve the findings.',
      'Press Approve Schedule, then Save Baseline.',
    ],
    buttons: [
      ['Save & Calculate', 'Saves your changes and calculates the dates.'],
      ['New Revision', 'Creates a version that can be edited.'],
      ['Daily Field Update', 'Records daily progress.'],
      ['Delay & recovery', 'Analyses delays and recovery plans.'],
      ['Integrations & Exports', 'Downloads the schedule and planning documents.'],
      ['Reset', 'Replaces all activity links with the generated ones. Your manual links are lost.'],
      ['Evidence', 'Shows which source document supports a planning value.'],
    ],
    problems: [
      ['The schedule changed while you had unsaved activity edits', 'Your values are kept. Compare them with the new version before you save.'],
      ['Schedule approval is unavailable', 'Open Governance to see what is missing or who must approve.'],
      ['No schedule has been generated yet', 'Open the Schedule Generation Wizard.'],
      ['Background scheduling job in progress', 'Wait until the calculation has finished.'],
    ],
  }),
  guide({
    id: 'projects-commercial', title: 'Cost & Commercial', summary: 'Contract, budget, commitments, cost and payments.',
    purpose: 'Combines amounts from Project Control, Procurement and Finance for one project, and shows where cost needs attention.',
    who: PROJECT,
    steps: [
      'Check the currency and the data date.',
      'Compare the budget with commitments and verified actual cost.',
      'Read Commercial exceptions and press Review beside an item.',
      'Open the WBS table to find the work area that causes the difference.',
    ],
    buttons: [
      ['Open commercial controls', 'Opens the page for budgets and cost entries.'],
      ['Time range', 'Filters history and postings. It does not change the current totals.'],
      ['Commercial audit trail', 'Shows every recorded commercial event.'],
      ['Export commercial', 'Downloads the commercial records.'],
    ],
    problems: [
      ['Review currencies', 'Some records use another currency and are not added together.'],
      ['Over budget', 'Actual cost is above the approved budget for that work area. Discuss it with the Project Manager.'],
      ['An invoice or order is missing', 'Check that it is linked to this project in Procurement and verified in Finance.'],
    ],
  }),
  guide({
    id: 'projects-cost-detail', title: 'Cost Detail', summary: 'WBS budgets and posted cost.',
    purpose: 'Creates and approves budgets for parts of the work (WBS), and shows the cost entries posted against them.',
    who: PROJECT,
    steps: [
      'Press Create WBS Budget and choose a work area, or add a new one.',
      'Enter the amount and save the draft.',
      'Have the budget approved. Only approved budgets count in the figures.',
      'Press Sync from Finance to load the latest cost.',
    ],
    extra: [{ heading: 'Words used for cost', table: { columns: ['Word', 'Meaning'], rows: [
      ['Budget', 'The approved amount for the work'],
      ['Commitment', 'An approved order that is not fully paid yet'],
      ['Actual cost', 'Cost that is posted to the project'],
      ['Remaining budget', 'Budget minus actual cost. Commitments are shown separately'],
      ['EAC', 'Estimate at completion. The expected final cost'],
    ] } }],
    buttons: [
      ['Create WBS Budget', 'Adds a draft budget.'],
      ['Approve', 'Posts the budget to the cost records.'],
      ['Sync from Finance', 'Loads verified Finance cost.'],
    ],
    problems: [
      ['The budget does not appear in the figures', 'It is still a draft. Approve it.'],
      ['Sources were excluded because their currency differs', 'Check the currency on the order or invoice.'],
      ['Finance sync failed', 'Try again later, or inform the administrator.'],
    ],
  }),
  guide({
    id: 'projects-milestones', title: 'Milestones', summary: 'Important dates with owner, forecast and evidence.',
    purpose: 'Tracks contract and project milestones, compares target, forecast and actual dates, and shows what evidence is linked.',
    who: PROJECT,
    steps: [
      'Press Add milestone, or Import from schedule.',
      'Give each milestone an owner and a target date.',
      'Update the forecast when you expect another date.',
      'Link the evidence when the milestone is reached.',
    ],
    buttons: [
      ['Add milestone', 'Creates a milestone.'],
      ['Import from schedule', 'Copies milestones from the project schedule.'],
      ['Update forecast', 'Records a new expected date. The approved date does not change.'],
      ['Review missing milestones', 'Shows milestones with missing information.'],
      ['Export milestone report', 'Downloads the milestones.'],
    ],
    problems: [
      ['Milestone setup is incomplete', 'Add the dates, acceptance criteria and evidence.'],
      ['The baseline date cannot be changed', 'Approved dates are locked. They change only with a new schedule baseline.'],
    ],
  }),
  guide({
    id: 'projects-risks', title: 'Risks & Changes', summary: 'Risks, issues and change requests.',
    purpose: 'Keeps the risk and issue register and the list of changes, with their effect on cost and schedule.',
    who: PROJECT,
    steps: [
      'Add a risk when something may happen, or an issue when it has happened.',
      'Rate the probability and impact from 1 to 5 and choose an owner.',
      'Write the response and the due date.',
      'Add a change when the scope, cost or time must change.',
    ],
    buttons: [
      ['Add risk, Add issue, Add change', 'Create a new record.'],
      ['Add update', 'Records progress on the response.'],
      ['My actions', 'Shows the actions assigned to you.'],
      ['Unassessed risks', 'Shows risks without a rating.'],
    ],
    problems: [
      ['Not assessed', 'Add the probability and impact.'],
      ['A change is approved but the budget is the same', 'The register does not update the budget or baseline. Change them in their own tabs.'],
    ],
  }),
  guide({
    id: 'projects-estimates', title: 'Estimates', summary: 'Cost estimates in controlled versions.',
    purpose: 'Keeps estimates with quantities, rates and assumptions, and compares versions.',
    who: PROJECT,
    steps: [
      'Press New estimate and choose Blank estimate, Copy version or Import Excel.',
      'Check the quantities, rates and totals.',
      'Write the basis, assumptions and exclusions.',
      'Solve the estimate checks, then approve the version.',
    ],
    buttons: [
      ['New estimate', 'Creates an estimate or a new version.'],
      ['Add cost item', 'Adds a line to a draft.'],
      ['Compare with', 'Shows the difference from another version.'],
      ['Review estimate checks', 'Lists missing rates and other gaps.'],
      ['Export estimate', 'Downloads the estimate.'],
    ],
    problems: [
      ['This estimate is read only', 'Approved versions are locked. Use Copy version to make changes.'],
      ['Rate coverage is low', 'Some items have no rate. Filter the items and complete them.'],
    ],
  }),
  guide({
    id: 'projects-documents', title: 'Project documents', summary: 'Files that belong to the project.',
    purpose: 'Stores project files, such as contracts, drawings, reports and minutes, and shows files from the server folder.',
    who: PROJECT,
    steps: [
      'Press Add document, choose the type and select the file.',
      'Give the document a clear title.',
      'Use the search, type and date filters to find it again.',
      'Open Server files to browse the project folder on the file server.',
    ],
    buttons: [
      ['Add document', 'Uploads a file.'],
      ['Edit metadata', 'Changes the title or type.'],
      ['Open document, Download file', 'Show or save the file.'],
      ['Delete', 'Removes the document. Check first that the project does not need to keep it.'],
      ['Export register', 'Downloads the document list.'],
    ],
    problems: [
      ['Revision control is not configured', 'RADAI does not track document revisions, client review or transmittals here.'],
      ['Virus scan status: not verified', 'Open files only from people you trust.'],
      ['No server files are shown', 'An administrator must connect the project folder.'],
    ],
  }),
  guide({
    id: 'projects-periods', title: 'Controls & Periods', summary: 'Control accounts and monthly reporting periods.',
    purpose: 'Decides who is responsible for each part of the work, and closes each reporting period so that its figures no longer change.',
    who: `${PROJECT} Approval needs another person than the one who submits.`,
    steps: [
      'Create a Control Account for an approved WBS area and choose its manager.',
      'Submit it and have it approved.',
      'Open a reporting period and enter the approved hours.',
      'Reconcile the period and solve the exceptions.',
      'Lock the period.',
    ],
    buttons: [
      ['New Control Account', 'Creates a draft account.'],
      ['Submit, Approve, Close', 'Move the account to its next state.'],
    ],
    problems: [
      ['Data entry is blocked', 'No period is open, or the period is locked.'],
      ['Reconciliation found blocking exceptions', 'Correct the hours or cost named in the list, then reconcile again.'],
      ['A locked period must change', 'An authorised person can reopen it with a reason. The earlier version is kept.'],
    ],
  }),
  guide({
    id: 'projects-exceptions', title: 'Portfolio Exceptions', summary: 'Projects that need management attention first.',
    purpose: 'Checks all your projects for missing controls, late periods and cost or schedule problems, and puts the most serious first.',
    who: PROJECT,
    steps: [
      'Start with Critical projects, then High projects.',
      'Open a project row to read each exception and the accountable person.',
      'Press Open action to go to the page where it can be corrected.',
      'Press Refresh to confirm that it is solved.',
    ],
    buttons: [
      ['Resolve top issue', 'Opens the page for the most serious exception.'],
      ['Open action', 'Opens the page for one exception.'],
      ['Apply, Reset', 'Use or remove the filters.'],
    ],
    problems: [
      ['No sealed snapshot', 'No reporting period is locked yet for this project.'],
      ['The exception stays after the correction', 'Check that the change is approved, then press Refresh.'],
    ],
  }),
  guide({
    id: 'projects-epc', title: 'EPC lifecycle', summary: 'Project setup, baseline, evidence and accepted progress.',
    purpose: 'Follows engineering, procurement and construction work from setup to accepted progress. Progress counts only after a reviewer accepts the evidence.',
    who: PROJECT,
    steps: [
      'Complete Project setup and press Save EPC setup.',
      'Link the WBS to the schedule activities.',
      'Press Capture EPC baseline when the schedule and budgets are approved.',
      'Create work items with an owner, a reviewer and acceptance criteria.',
      'Add the evidence. The reviewer accepts it or returns it.',
    ],
    buttons: [
      ['Save EPC setup', 'Saves the delivery scope and creates the four main WBS parts.'],
      ['Link schedule activity', 'Connects work to the schedule.'],
      ['Capture EPC baseline', 'Keeps a fixed copy of the approved plan and budgets.'],
      ['New EPC work item', 'Creates a piece of work to follow.'],
      ['Refresh lifecycle', 'Loads the latest records.'],
    ],
    problems: [
      ['Setup required', 'Complete the project code, client, owner, dates and currency.'],
      ['No project documents are available', 'Upload the evidence in the Documents tab first.'],
    ],
  }),
  guide({
    id: 'projects-shared-records', title: 'Shared records', summary: 'Connect the same client, project or person across modules.',
    purpose: 'Finds records that mean the same client, project or employee but are not connected yet.',
    who: PROJECT,
    steps: [
      'Choose the source and the status Unlinked / needs review.',
      'Select a record and read its original reference.',
      'Choose the matching shared record and write the reason.',
      'Press Save connections.',
    ],
    buttons: [
      ['Refresh queue', 'Loads the latest records.'],
      ['Save connections', 'Saves the link.'],
      ['Retry same request', 'Checks a save whose result is not known.'],
    ],
    problems: [
      ['This connection is read-only', 'Your role does not include this change.'],
      ['Refresh the record', 'Someone else changed it. Review the latest details and save again.'],
    ],
  }),
  guide({
    id: 'projects-planned', title: 'AI Take-Off and EVM Forecast', summary: 'Functions that are not available yet.',
    purpose: 'AI Take-Off and EVM Forecast are planned for later. The pages are shown for information only.',
    who: PROJECT,
    steps: ['Use Estimates for quantities and cost.', 'Use Cost & Commercial and Plan & Baseline for performance.'],
    buttons: [['Back to projects', 'Returns to the portfolio.']],
    problems: [['The page is empty', 'This is expected. The function is not available yet.']],
  }),
  askDepartment('projects-ask', 'Project Control', [
    'Who approves a schedule, a baseline, a budget and a change.',
    'The reporting calendar and the date each period closes.',
    'The limits for CPI, SPI and budget differences that need action.',
    'Who can add people to a project.',
    'Whom to contact in Project Control, and when.',
  ]),
]

const VIEWS = {
  overview: 'projects-overview', 'project-dashboard': 'projects-overview', 'plan-baseline': 'projects-schedule', milestones: 'projects-milestones',
  'commercial-dashboard': 'projects-commercial', 'cost-dashboard': 'projects-cost-detail', risk: 'projects-risks', estimates: 'projects-estimates',
  documents: 'projects-documents', 'controls-periods': 'projects-periods', 'portfolio-exceptions': 'projects-exceptions', 'epc-lifecycle': 'projects-epc',
  'shared-records': 'projects-shared-records', 'ai-takeoff': 'projects-planned', evm: 'projects-planned', portfolio: 'projects-portfolio',
}

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function projectControlHelpTopic(path, params) {
  if (/^\/(planning|proposal)-workspace\//.test(path)) return 'projects-planner'
  if (path.startsWith('/planning-packages')) return 'projects-schedule'
  const view = params.get('view')
  return view ? VIEWS[view] || 'projects-portfolio' : 'projects-overview'
}
