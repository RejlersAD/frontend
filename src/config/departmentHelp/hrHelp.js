/** Human Resource Help (the Help button on /hr pages). See guide.js for the rules on wording. */
import { askDepartment, guide } from './guide.js'

const HR_ACCESS = 'HR staff with HR Management access. If the page says Access Denied, ask a RADAI administrator for that access.'
const PAYROLL_ACCESS = 'Staff with Payroll access. Salary figures are confidential: open only the records you need for your work.'

const EMPLOYEE_PAGES = [
  guide({
    id: 'hr-self-service', title: 'Employee self-service', summary: 'Your own profile, leave, attendance, pay and requests.',
    purpose: 'Your personal HR page. It shows only your own employee record. Managers also see requests from their team that need a decision.',
    who: 'Every employee with a RADAI account.',
    steps: [
      'Open 2.5 Employee self-service in the left menu.',
      'Choose a section, for example Leave, Work & Attendance, Payroll or My Requests.',
      'To ask for leave, open Leave, choose the leave type and dates, read the Leave Impact Preview, attach a document if the type needs one, then press Submit Request.',
      'Follow the request under My leave requests. Your manager reviews it first, then HR. Some leave types use named approvers, and the form shows the order.',
      'For overtime, expenses, travel, equipment or HR letters, open My Requests, choose the type and submit the form.',
    ],
    buttons: [
      ['Change profile picture', 'Replaces your photo. Use a JPEG, PNG or WebP image up to 5 MB.'],
      ['Documents', 'Keeps your personal files, such as certificates.'],
      ['My Signature', 'Saves the signature copied into documents you approve. Older approvals keep the signature used at the time.'],
      ['Leave: Cancel request', 'Cancels a request that is still open. This cannot be undone.'],
      ['Work & Attendance', 'Shows your check-in, check-out and hours from the office attendance system.'],
      ['Payroll: Show salary', 'Shows your pay. It is hidden by default for privacy.'],
      ['Download payslip', 'Downloads a released payslip.'],
      ['Team calendar', 'Shows who is on leave this month.'],
      ['Daily Tracker', 'Records what you worked on and sends it to the person you choose for approval.'],
      ['HR Assistant', 'Answers questions from published HR policies you are allowed to see. If it finds nothing, it tells you to ask HR.'],
    ],
    problems: [
      ['Employee ID Required', 'Your account has no employee number. Ask HR to add it.'],
      ['No attendance records found', 'Your profile may not be connected to the attendance system yet. Contact HR if it continues.'],
      ['Insufficient annual leave balance', 'The request is longer than your balance. Shorten it or ask HR.'],
      ['A supporting document is required', 'Attach a PDF, JPG, PNG or Word file, then submit again.'],
      ['No released payslips yet', 'Payslips appear only after payroll is released.'],
    ],
  }),
  guide({
    id: 'hr-site-visits', title: 'Site visits', summary: 'Ask for a site visit, then check in and out at the site.',
    purpose: 'Records attendance when you work away from the office. The page uses your device location to check that you are at the site.',
    who: 'Every signed-in employee.',
    steps: [
      'Open My Requests and press New Request.',
      'Choose the site and dates, write the purpose, then press Submit Request.',
      'At the site, open Check-In / Out and press Get GPS. Allow location access if your browser asks.',
      'Choose the site and press Check In.',
      'Press Check Out Now when you leave.',
    ],
    buttons: [
      ['Get GPS', 'Reads your current location. It is needed before you can check in.'],
      ['Check In', 'Starts your attendance at the chosen site.'],
      ['Check Out Now', 'Ends your attendance and records the duration.'],
      ['My Requests', 'Lists your site visit requests and their status.'],
      ['History', 'Lists earlier check-ins with times and duration.'],
    ],
    problems: [
      ['Unable to get GPS location', 'Turn on location for your device and browser, then press Get GPS again.'],
      ['A message says accuracy is low, or you are away from the site', 'Check that you chose the right site. Continue only if you really are at that site.'],
      ['No active sites available', 'No site has been set up yet. Ask HR.'],
    ],
  }),
  guide({
    id: 'hr-leave-requests', title: 'Leave request review', summary: 'Open a leave request and approve, reject or refer it.',
    purpose: 'Lists leave requests, newest first, and opens the chosen one with its dates, reason, balance and approval history.',
    who: 'Managers and HR staff who approve leave. You see only the requests you are allowed to see. The decision buttons appear only when it is your turn.',
    steps: [
      'Search by employee name or ID, or open the request from your notification.',
      'Select the request. Check the dates, reason and any supporting document.',
      'Add a comment if useful. A reason is required when you reject.',
      'Press Approve and continue (Approve leave at the last step), or Reject.',
    ],
    buttons: [
      ['Approve and continue', 'Sends the request to the next approver.'],
      ['Approve leave', 'Completes the approval. Annual leave is deducted at this point.'],
      ['Reject', 'Declines the request and records your reason.'],
      ['Refer To', 'Passes the decision to another approver. The request stays pending.'],
      ['Print', 'Prints the request once all approvals are complete.'],
      ['Report back', 'Shows the expected next working day, Monday to Friday.'],
    ],
    problems: [
      ['There are no decision buttons', 'It is not your turn, or the request is already decided. Read Approval progress.'],
      ['No manager assigned', 'HR should add the reporting manager to the employee record.'],
      ['Approval access required', 'The person you want to refer to needs an active RADAI account that can approve leave.'],
    ],
  }),
]

const HR_PAGES = [
  guide({
    id: 'hr-dashboard', title: 'HR dashboard', summary: 'Today’s workforce, attendance, people movements and payroll at a glance.',
    purpose: 'The starting page for HR. It brings together the employee directory, attendance, leave, onboarding and payroll, so that you can see what needs action today.',
    who: HR_ACCESS,
    steps: [
      'Read the workforce summary at the top.',
      'Check Employees requiring attention and press Review beside a name.',
      'Work through the Decision queue. It lists items that need a person to decide.',
      'Use the calendar and People movements to prepare for joiners, leavers and leave.',
    ],
    extra: [{ heading: 'Employee privacy', body: 'Open and change personal information only when your work needs it. Use the approval steps in RADAI, and do not share employee records outside the system.' }],
    buttons: [
      ['Refresh', 'Loads the latest figures.'],
      ['Export', 'Downloads the dashboard figures.'],
      ['Add employee', 'Opens the steps for creating a new employee.'],
      ['4.6 Talent Acquisition', 'Opens the recruitment page.'],
      ['4.7 HR Help Desk', 'Opens employee questions to HR. Only people who can read them see this button.'],
      ['Open Payroll & Salary', 'Opens Payroll Management.'],
      ['View chart data', 'Shows the numbers behind a chart as a table.'],
    ],
    problems: [
      ['Some data unavailable', 'One source did not answer. Press Refresh.'],
      ['Attendance data is temporarily unavailable', 'The attendance system cannot be reached. The figures shown may be old.'],
      ['No payroll runs yet', 'Create the monthly run in Payroll Management first.'],
    ],
  }),
  guide({
    id: 'hr-employees', title: 'Employees', summary: 'Find, add, edit and import employee records.',
    purpose: 'The employee directory. It holds each person’s profile, department, manager, documents and account.',
    who: `${HR_ACCESS} Some actions, such as managing access, need extra permission.`,
    steps: [
      'Search by name, employee ID or email, or press a number at the top, such as New joiners.',
      'Select a person to see a summary.',
      'Press Open full profile for leave, documents, performance, pay and access.',
      'Press Edit employee, make the change and save.',
      'Press Add employee for one new person, or Import for many people.',
    ],
    extra: [
      { heading: 'Add a new employee', steps: [
        'Press Add employee and complete Personal details, including the reporting manager.',
        'Complete Organisation (company, department, job title) and Employment (joining date, branch, probation).',
        'Read the duplicate check. If the same name exists, confirm that this is a different person.',
        'On Review & create, check the details and press Create employee. The employee number is assigned for you and onboarding starts.',
        'Save draft keeps your entries on this device. The photo is not kept in a draft.',
      ] },
      { heading: 'Import a list', steps: [
        'Press Import and download the Excel template.',
        'Choose the file (CSV or Excel, up to 5 MB) and press Preview import.',
        'Correct the rows marked Needs correction. They are left out of the import.',
        'Press Import valid rows. Blank cells keep the existing value. No welcome emails are sent.',
      ] },
    ],
    buttons: [
      ['Directory, Organization, Timesheets', 'Switch between the employee list, the organisation structure and attendance.'],
      ['Filters and Columns', 'Narrow the list and choose what it shows.'],
      ['Export', 'Downloads the employee list.'],
      ['Documents', 'Opens the person’s files.'],
      ['Manage access', 'Opens the person’s roles and access.'],
      ['Deactivate account…', 'Records a resignation or termination and the last working day, and opens an offboarding case. You choose whether sign-in stops now or when offboarding is complete.'],
    ],
    problems: [
      ['No employees match your search or filters', 'Press Reset all filters.'],
      ['An existing identity uses this email', 'Open the existing record, or choose another address if it is a different person.'],
      ['A salary increase asks for a note, or is refused', 'Add the reason. RADAI refuses an increase above its allowed limit.'],
      ['The reporting manager is not saved', 'Choose the manager from the search results. Typing the name is not enough.'],
    ],
  }),
  guide({
    id: 'hr-payroll', title: 'Payroll Management', summary: 'The payroll page: key figures, attendance status and the payroll tabs.',
    purpose: 'The working page for monthly payroll. The top shows key figures and whether attendance is up to date. Below are the tabs: Payroll runs, Employees, Adjustments, Comparison and Excel Hub. A UAE pay tab appears only when it has been switched on.',
    who: PAYROLL_ACCESS,
    steps: [
      'Check that attendance for the month is up to date.',
      'Open Employees and clear the People to check list.',
      'Open Adjustments and confirm the extra earnings and deductions for the month.',
      'Open Payroll runs, create the month and review the payslips.',
      'Record the HR approval and the Finance approval, then release the run.',
    ],
    buttons: [
      ['The figures at the top', 'Open the records behind that number.'],
      ['Payroll runs', 'Create, check and approve a month.'],
      ['Employees', 'The people on payroll, and the People to check list.'],
      ['Adjustments', 'One-off earnings and deductions waiting for a payroll month.'],
      ['Comparison', 'Compares a run with a file from another system, such as ValueFrame or Sympa, and lists the differences.'],
      ['Excel Hub', 'Creates or rebuilds a draft month from the master payroll Excel file.'],
      ['Leave overview', 'Shows leave taken, leave earned and low balances for the year.'],
    ],
    problems: [
      ['Attendance data unavailable', 'Wait until the attendance system is back before you create the run. Hours would be missing.'],
      ['You cannot see a tab or button', 'Your role does not include it. Ask a RADAI administrator.'],
      ['There is no UAE pay tab', 'The UAE pay options are switched off on this system.'],
    ],
  }),
  guide({
    id: 'hr-payroll-runs', title: 'Payroll runs and payslips', summary: 'Create a month, check payslips, approve, release and export.',
    purpose: 'A payroll run holds all payslips for one month. It moves from Draft to HR Approved, Finance Approved and Released. Payslips are edited while the run is a Draft.',
    who: `${PAYROLL_ACCESS} People with the matching role record the HR approval and the Finance approval.`,
    steps: [
      'Open Payroll runs, choose the month and press Generate Run, or choose Import from File to use the master Excel file.',
      'Open the run and press Run compliance check. Correct the errors it lists.',
      'Open the payslips and check salary, earnings and deductions.',
      'When the figures are right, record the HR approval, then the Finance approval.',
      'Create the payment files, then release the run. Employees can see their payslips after release.',
    ],
    buttons: [
      ['Generate Run', 'Creates draft payslips from the current salaries, leave and attendance.'],
      ['Rebuild if a draft exists', 'Reads salaries, leave and attendance again. Bonuses, deductions and lines added by hand are kept. Salary figures or days typed on a payslip are replaced.'],
      ['Run compliance check', 'Checks identity, bank and net-pay details, and lists errors and warnings.'],
      ['Deduction', 'Applies a percentage deduction across the run. Basic salary is never reduced.'],
      ['Import Files', 'Updates hours and salary data from a ValueFrame or Sympa file. Draft only.'],
      ['Refresh Hours', 'Updates the Hours column from attendance. Pay does not change.'],
      ['WPS and Banking', 'Create the payment files after Finance approval. People without an IBAN are listed so that you can correct them.'],
      ['Accounting Journal', 'Downloads the balanced payroll entry for the accounting system.'],
      ['Master XLSX and Payslip Pack', 'Download the full payroll sheet or the payslips.'],
      ['Revert to Draft', 'Opens the run for changes. It must then be approved again.'],
      ['Delete', 'Removes a Draft run and its payslips. Items from the Adjustments tab go back to waiting. Lines typed directly on payslips are lost.'],
    ],
    problems: [
      ['Available after Finance approves this run', 'Payment files need the Finance approval first.'],
      ['Someone is missing from a payment file', 'Read the list under the file: no IBAN, paid by cash or cheque, or nothing to pay. Correct it and generate the file again.'],
      ['Only Draft runs can be deleted', 'Revert the run to Draft first.'],
      ['This approval is no longer available to you', 'Someone else moved the run forward. Refresh the page.'],
      ['A leaver is still in the draft', 'Delete that payslip, then press Stop pay for the person on the Employees tab.'],
    ],
  }),
  guide({
    id: 'hr-payroll-employees', title: 'Payroll employees', summary: 'Who is paid, and the People to check list.',
    purpose: 'Lists everyone on payroll with salary, bank and account details. People to check shows where payroll does not match User Management, for example a leaver who is still paid. Pay never starts or stops by itself.',
    who: 'HR and payroll staff can see the list. Only payroll administrators can make the changes.',
    steps: [
      'Open the Employees tab and read People to check.',
      'Work through each group. Give a reason when you leave someone out or keep paying.',
      'Select an employee to see salary, bank details and payslip history.',
      'Press Edit payroll profile to change pay or bank details. Change the name, department or job title in the employee profile.',
    ],
    extra: [{ heading: 'People to check: the four groups', table: { columns: ['Group', 'Meaning', 'What you can do'], rows: [
      ['Leaving or disabled', 'On payroll, but leaving or without an active account', 'Keep paying (with a reason) or Stop pay'],
      ['Not on payroll', 'Active account, but not paid', 'Add to payroll, or Leave out (with a reason)'],
      ['No account', 'On payroll without a RADAI account, or possibly listed twice', 'Link account, Keep paying or Stop pay'],
      ['No HR record', 'Active account without an HR record, so payroll cannot see the person', 'Open account and complete the record'],
    ] } }],
    buttons: [
      ['Check again', 'Compares the lists again. This also happens automatically.'],
      ['Already decided', 'Shows people with a recorded decision.'],
      ['Link RADAI account', 'Connects a payroll record to an employee account. Check carefully, because salary and payslips follow the link.'],
      ['Stop pay', 'Takes the person off future payroll. Earlier payslips are kept.'],
      ['Import XLSX', 'Adds or updates payroll employees from Excel.'],
      ['Export roster', 'Downloads the payroll list.'],
      ['Include inactive', 'Also shows people who are no longer paid.'],
    ],
    problems: [
      ['May be paid twice', 'Two payroll records look like the same person. Compare them, link the correct one and stop pay for the other.'],
      ['Only payroll administrators can make these changes', 'Ask a payroll administrator to decide.'],
      ['Pay for their final month is not approved yet', 'Finish the final month first, then stop pay.'],
    ],
  }),
  guide({
    id: 'hr-payroll-adjustments', title: 'Payroll adjustments', summary: 'Extra earnings and deductions waiting for a payroll month.',
    purpose: 'Holds one-off items, such as a bonus or a deduction, until the run for that month uses them. Overtime to be paid and ValueFrame gaps also arrive here.',
    who: PAYROLL_ACCESS,
    steps: [
      'Open the Adjustments tab and choose the month.',
      'Press New Adjustment, complete the employee, type, amount and month, then press Create Adjustment.',
      'Create or rebuild the draft run for that month so that its payslips include the item.',
    ],
    buttons: [
      ['New Adjustment', 'Adds an earning or deduction for the current month or a later one.'],
      ['Edit adjustment', 'Changes an item that is still pending.'],
      ['Cancel adjustment', 'Keeps the record, but the item will not be used.'],
      ['Delete adjustment', 'Removes the item permanently.'],
    ],
    problems: [
      ['Locked (applied)', 'A payroll run has already used the item, so it cannot be edited here.'],
      ['A new item is not on the payslip', 'The draft was created earlier. Rebuild the draft for that month.'],
      ['A past month is refused', 'Use the current month or a later one.'],
    ],
  }),
  guide({
    id: 'hr-payroll-uae-pay', title: 'UAE pay options', summary: 'Joiners, leavers, end of service, sick leave and other UAE calculations.',
    purpose: 'Calculates amounts for review. Nothing is paid or deducted from this tab: accepted items go to Adjustments and follow the normal payroll approvals. The tab is hidden while the options are switched off.',
    who: 'Payroll staff can review the figures. Sending items to Adjustments needs a payroll role that allows it.',
    steps: [
      'Choose the option, month and year. The screen states the rule it uses.',
      'Read the Why and Calculation columns for each person.',
      'Select only the people you have checked.',
      'Press Send to Adjustments, then create or rebuild the draft run for that month.',
    ],
    extra: [{ heading: 'The options', table: { columns: ['Option', 'What it shows'], rows: [
      ['Joiners & leavers', 'A deduction for days outside employment in the first or last month'],
      ['End of service', 'The end-of-service amount for a leaver. You can type a different daily salary'],
      ['Final leave', 'Payment for unused leave on the last working day'],
      ['Sick leave', 'Deductions based on the sick days recorded in the year'],
      ['Social insurance', 'The employee share for UAE nationals. You type the rate'],
      ['Salary advances', 'An advance and its equal monthly recoveries'],
      ['Company costs', 'The monthly cost of each person, for accounting. Payslips do not change'],
      ['Emiratisation', 'UAE nationals as a share of all staff and of skilled staff'],
    ] } }],
    buttons: [
      ['Calculate', 'Works out the figures with the rate you typed.'],
      ['Send to Adjustments', 'Adds the selected items to the payroll month. The same item is never added twice.'],
      ['Open Adjustments, Open draft', 'Go to the next step.'],
      ['Download for accounting', 'Saves the company cost figures.'],
      ['Set skill levels', 'Records the skill levels used in the Emiratisation figures.'],
    ],
    problems: [
      ['Your role cannot send items to payroll', 'Ask someone with that role to send the items after you have checked them.'],
      ['The payroll month is refused', 'It is in the past or already approved. Use an open month.'],
      ['An amount looks wrong', 'Check the salary, joining date, last working day and leave records. HR must confirm the rule itself.'],
    ],
  }),
  guide({
    id: 'hr-attendance', title: 'Attendance Management', summary: 'Daily, monthly and yearly attendance, corrections and the ValueFrame check.',
    purpose: 'Shows attendance and hours from the office attendance system, together with HR corrections. Payroll uses this information, so check it before each payroll run.',
    who: PAYROLL_ACCESS,
    steps: [
      'The page opens on Monthly matrix, which shows the hours of each employee for each day.',
      'Open Overview to see late records, open sessions and departments that need attention on one date.',
      'Open Daily to see check-in and check-out for one day.',
      'To correct a day, select it in Monthly matrix, enter the hours and explain the correction.',
      'At month end, use ValueFrame check to compare booked time with attendance.',
    ],
    extra: [{ heading: 'ValueFrame check', steps: [
      'Export the monthly Wage Type Report from ValueFrame as an Excel (.xlsx) file.',
      'Press Upload ValueFrame report. RADAI reads the month from the report.',
      'Review the people with a gap. Client-site work can explain a month without attendance.',
      'Press Send to Payroll to create pending deductions for the gaps you confirmed. Nothing is deducted until payroll applies them in a run.',
    ] }],
    buttons: [
      ['Upload daily hours', 'Adds hours from a file.'],
      ['Sync leave', 'Updates leave records from the HR leave Excel workbook you choose.'],
      ['Public holidays', 'Shows and maintains the holidays used in the calendar.'],
      ['Columns: Detailed totals', 'Adds days, leave balances, normal hours and the difference.'],
      ['Export and Reports', 'Download attendance as Excel or PDF, depending on the report.'],
      ['Yearly', 'Shows recorded attendance for each month. A missing month is not counted as zero.'],
      ['Refresh', 'Loads the latest attendance.'],
    ],
    problems: [
      ['The attendance source is not configured or is unavailable', 'Try again later, then ask a RADAI administrator. Do not run payroll on missing hours.'],
      ['Incomplete data', 'Some months have no records, so a full-year rate cannot be given.'],
      ['Recorded OT (Unapproved)', 'These are recorded extra hours, not approved overtime. Overtime is approved as a request.'],
      ['Not in biometric system', 'No matching person was found in the attendance system. Check the employee number in ValueFrame.'],
    ],
  }),
  guide({
    id: 'hr-leave', title: 'Leave Management', summary: 'Leave balances, requests, overtime and encashment.',
    purpose: 'Shows employee leave balances and the requests that need a decision. The Encashment section also holds overtime requests.',
    who: PAYROLL_ACCESS,
    steps: [
      'Use Overview to see balances, pending requests and who is on leave today.',
      'Open Requests and select one. Check the dates, balance and document.',
      'Approve, reject or request clarification.',
      'Press New request to file leave for an employee. Choose the person from the list so that the right employee code is used.',
      'Open Encashment for overtime requests and the leave encashment run.',
    ],
    extra: [{ heading: 'Overtime', steps: [
      'Employees ask for overtime in self-service, under My Requests.',
      'The manager reviews the request first, then HR or Finance.',
      'After approval, press Apply. Choose encashment (paid in a payroll month) or off day (added to annual leave).',
    ] }],
    buttons: [
      ['View employee leave balances', 'Lists balances by employee, department and branch.'],
      ['Edit carry forward', 'Changes the days brought over from last year.'],
      ['Approve', 'Completes your review step. Annual leave is deducted at the final approval.'],
      ['Request clarification', 'Sends the request to another authorised reviewer with your note.'],
      ['Cancel request', 'Cancels an open request. This cannot be undone.'],
      ['Run encashment', 'Encashes unused leave for everyone eligible in the chosen period. This cannot be undone, so check the preview first.'],
      ['Export', 'Downloads the list you are looking at.'],
    ],
    problems: [
      ['More than one employee has this name', 'Enter the employee code.'],
      ['The leave type needs a supporting document', 'Attach the file before you submit.'],
      ['Employees had no salary and the payout was set to AED 0', 'Add the missing salaries in Payroll before you run encashment for a period.'],
      ['Already run', 'Encashment for that period is complete and cannot be run again.'],
      ['Approved leave must be changed', 'RADAI has no button to withdraw approved leave. Ask the HR team how to correct it.'],
    ],
  }),
  guide({
    id: 'hr-onboarding', title: 'Onboarding and offboarding', summary: 'Checklists for people who join or leave.',
    purpose: 'Follows each joiner and leaver through a set of stages, so that documents, accounts, equipment and clearance are complete.',
    who: 'Staff with onboarding access. HR staff with edit access can manage every onboarding stage. In offboarding, the team that owns a stage updates it.',
    steps: [
      'On Overview, look at overdue tasks and upcoming dates.',
      'Employee workflows lists everyone, from new hires to completed cases. Use the stage buttons above the list to see one group.',
      'For someone at Pre-onboarding form, press Review form, check the answers and press Verify submission. Then press Create employee.',
      'Open a person and work through the checklist. The next stage opens when the current one is complete.',
      'Press Start Checklist to create the standard tasks for a stage, then mark each task complete.',
      'For a leaver, press Start offboarding. Choose the person, exit reason and last working day, then the project managers, HR coordinator and HR final approver.',
      'Complete access, equipment, interview and settlement before you close the case.',
    ],
    buttons: [
      ['Create invitation link', 'Creates a link to a candidate form. The link works for 3 days.'],
      ['Review form', 'Opens the form the person completed. You can verify it or ask for a correction.'],
      ['Create employee', 'Opens the new employee form with the details from the verified form filled in.'],
      ['Start workflow', 'Starts onboarding or offboarding.'],
      ['Manage templates', 'Shows the standard checklist tasks. They cannot be edited here.'],
      ['Assign owner', 'Chooses the person who coordinates the case.'],
      ['Sync Workflows', 'Creates the onboarding cases that are missing.'],
      ['Print summary', 'Prints the case.'],
      ['Reject (offboarding)', 'Refuses the exit because the person is on an active project. A reason is required.'],
      ['Delete workflow', 'Permanently removes the case and its checklists. The employee account is kept.'],
    ],
    problems: [
      ['Stage locked', 'Finish every task in the stage before it.'],
      ['View Only', 'Another team owns this stage, or the case is closed.'],
      ['This employee already has an active offboarding process', 'Open the existing case.'],
      ['Ongoing project assignment requires confirmation', 'Agree the release with the Project Manager first.'],
      ['The print window does not open', 'Allow pop-ups for RADAI in your browser.'],
    ],
  }),
  guide({
    id: 'hr-talent', title: 'Talent Acquisition', summary: 'Open positions, candidates and their forms.',
    purpose: 'Keeps the list of open positions and candidates, from application to the handover to onboarding.',
    who: HR_ACCESS,
    steps: [
      'Add or review the open position.',
      'Press New Candidate, or send the candidate a form link.',
      'Select the candidate, review the CV, then record the interview notes and outcome.',
      'Verify the submitted form, or ask for a correction.',
      'Choose the next status from the Status list: Shortlisted, Interview, Selected, Management Approval, Offer Sent, then Offer Accepted or Offer Declined.',
      'When the candidate is selected or accepts the offer, press Convert to Employee. Onboarding and Joined then follow the onboarding case.',
    ],
    buttons: [
      ['Create invitation link', 'Creates a private link to the CV form or the pre-onboarding form. It works for 3 days.'],
      ['Hiring to joining', 'On the HR Dashboard, counts people at each stage and lists new hires who need a next step.'],
      ['Open positions', 'Shows how many places are filled, which positions are late or at risk, and the next step for each one.'],
      ['Joining watch', 'Lists people who accepted an offer, how likely they are to drop out and why. Record check-ins, the joining date and a backup candidate here.'],
      ['Withdrew or did not join', 'Records the outcome, reopens the position and stops onboarding. You choose whether to close the account.'],
      ['Status', 'Changes the candidate’s status. Statuses that cannot be chosen yet show the reason.'],
      ['Review submitted forms', 'Opens the forms the candidate sent.'],
      ['Request correction', 'Asks the candidate to correct the form, with your note.'],
      ['Verify submission', 'Records that HR has checked the form.'],
      ['Convert', 'Explains the handover to onboarding. It does not create an account or payroll record.'],
      ['Sync positions now', 'Updates positions from the careers website.'],
      ['Close position, Reopen', 'Change whether a position is open.'],
    ],
    problems: [
      ['HR permission is required', 'Ask a RADAI administrator for HR Management access.'],
      ['Offer Sent asks who approved', 'Enter the name of the manager who approved the hire. It is kept in the timeline.'],
      ['Joined cannot be chosen', 'It is available from the employee’s joining date.'],
      ['The candidate’s link does not work', 'It may have expired after 3 days. Create a new one.'],
      ['Automatic sync disabled', 'Use Sync positions now, or ask a RADAI administrator.'],
    ],
  }),
  guide({
    id: 'hr-help-desk', title: 'HR Help Desk', summary: 'Answer confidential questions that employees send to HR.',
    purpose: 'Collects the HR questions employees raise in My Requests. Only HR staff, Super Administrators and the person who asked can read them.',
    who: 'HR staff with HR Management access, and Super Administrators. Other employees ask HR through 2.6 My Requests.',
    steps: [
      'Start with Needs action. It lists open questions that are waiting for HR.',
      'Open an enquiry and press Assign to me.',
      'Write your answer under Reply to employee and press Send reply.',
      'When the matter is finished, press Resolve and describe what was done.',
      'The employee then confirms the answer or reopens the enquiry.',
    ],
    buttons: [
      ['Reply to employee', 'Sends a message the employee can read.'],
      ['Internal HR note', 'Saves a note that only HR can read.'],
      ['Resolve', 'Records the answer and asks the employee to confirm.'],
      ['Pass to another team', 'Moves the enquiry out of HR. The new team sees the request and replies, but not the internal HR notes.'],
      ['Queue and Filters', 'Choose which enquiries are listed, for example Overdue.'],
      ['Report', 'Opens the weekly and monthly report.'],
    ],
    problems: [
      ['HR Help Desk is for HR staff only', 'You are not recorded as HR staff with access. Ask a RADAI administrator.'],
      ['This enquiry is no longer in the HR Help Desk', 'It may have been passed to another team.'],
      ['The message was not sent', 'Press Send reply again.'],
    ],
  }),
  guide({
    id: 'hr-help-desk-report', title: 'HR Help Desk report', summary: 'What HR received and handled, by week or month.',
    purpose: 'Counts the enquiries received, handled and still open, how quickly HR answered, and the topics people asked about.',
    who: 'The same people as the HR Help Desk. Downloading also needs HR export access.',
    steps: [
      'Choose Weekly or Monthly.',
      'Move to the period you want.',
      'Read the main figures, then the tables by topic and by HR colleague.',
      'Press Excel or Download PDF to save the report.',
    ],
    buttons: [
      ['Weekly, Monthly', 'Change the period. Weeks run Monday to Sunday, in UAE time.'],
      ['Excel, Download PDF', 'Save the report. The files do not contain the names of employees who asked, or their messages.'],
      ['How the figures are counted', 'Explains each figure.'],
      ['Requests', 'Returns to the enquiries.'],
    ],
    problems: [
      ['You cannot download the report', 'Ask a RADAI administrator for HR export access.'],
      ['The current period looks low', 'It is marked “so far” until the week or month ends.'],
    ],
  }),
]

const ASK_HR = askDepartment('hr-ask', 'HR', [
  'How many days each type of leave gives, and how public holidays are counted.',
  'The rules for carry forward, encashment and end of service.',
  'Who approves leave, overtime and exits when the usual approver is away.',
  'The payroll cut-off, approval and payment dates of each month.',
  'Whom to contact in HR, and when.',
])

export const HR_HELP_ARTICLES = [...HR_PAGES, ...EMPLOYEE_PAGES, ASK_HR]
/** Pages that are open to every employee list only the topics every employee can use. */
const EMPLOYEE_HELP_ARTICLES = [...EMPLOYEE_PAGES, ASK_HR]
const EMPLOYEE_TOPICS = new Set(EMPLOYEE_PAGES.map(item => item.id))

const PAYROLL_TAB_TOPICS = {
  runs: 'hr-payroll-runs', employees: 'hr-payroll-employees', adjustments: 'hr-payroll-adjustments', 'uae-pay': 'hr-payroll-uae-pay',
}
const PAGE_TOPICS = {
  employees: 'hr-employees', attendance: 'hr-attendance', leave: 'hr-leave', overtime: 'hr-leave',
  'leave-requests': 'hr-leave-requests', onboarding: 'hr-onboarding', 'talent-acquisition': 'hr-talent',
  'help-desk': 'hr-help-desk', employeprofile: 'hr-self-service', 'site-visits': 'hr-site-visits',
}

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function hrHelpTopic(path, params) {
  if (path === '/hr/payroll') {
    if (params.get('run')) return 'hr-payroll-runs'
    if (!['salary', 'engine'].includes(params.get('tab'))) return 'hr-payroll'
    return PAYROLL_TAB_TOPICS[params.get('engineTab') || 'employees'] || 'hr-payroll'
  }
  if (path === '/hr/help-desk/report') return 'hr-help-desk-report'
  return PAGE_TOPICS[path.split('/')[2]] || 'hr-dashboard'
}

export const hrHelpArticles = topic => EMPLOYEE_TOPICS.has(topic) ? EMPLOYEE_HELP_ARTICLES : HR_HELP_ARTICLES
