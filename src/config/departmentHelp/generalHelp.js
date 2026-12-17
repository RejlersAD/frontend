/** Help for the pages every employee can open. See guide.js for the rules on wording. */
import { guide } from './guide.js'

const EVERYONE = 'Every signed-in employee. You see only your own records and the work you have access to.'

export const GENERAL_HELP_ARTICLES = [
  guide({
    id: 'general-dashboard', title: 'My Work Hub', summary: 'Your work, approvals, leave balance and company updates in one place.',
    purpose: 'Your starting page. It shows tasks that are due, approvals waiting for you, your leave balance, your hours this month and recent activity.',
    who: EVERYONE,
    steps: [
      'Read My work at a glance at the top.',
      'Open My work today and work through your tasks and approvals.',
      'Check the HR calendar and the important notices.',
      'Use Your workspaces to open the modules you work with.',
    ],
    extra: [{ heading: 'Finding your way in RADAI', steps: [
      'Use the menu on the left to open a module. On a phone, open it with the menu button.',
      'Use the search box at the top to go directly to a page.',
      'Press Help on any page to read about that page.',
      'If a module is not in your menu, use Request Access.',
    ] }],
    buttons: [
      ['Refresh', 'Loads the latest records.'],
      ['Customize', 'Chooses which shortcuts and panels you see. The choice is saved on this device.'],
      ['View all', 'Opens the full list in its own page.'],
      ['Review', 'Opens the item that needs your action.'],
      ['Notice details', 'Shows a company notice in full.'],
    ],
    problems: [
      ['Task data unavailable or Approval data unavailable', 'One source did not answer. Press Refresh or Retry.'],
      ['Partial queue coverage', 'Some approval queues did not load, so the number may be too low. Open Approvals to check.'],
      ['Balance not available', 'Your leave balance is not recorded. Ask HR.'],
    ],
  }),
  guide({
    id: 'general-approvals', title: 'Approvals', summary: 'All requests that wait for your decision.',
    purpose: 'Brings the approval queues you are allowed to use together in one list, so that you do not need to check each module.',
    who: 'Staff who are named as approvers. The queues you see depend on your review access.',
    steps: [
      'Choose My approvals to see the requests that wait for you.',
      'Start with the oldest or overdue requests.',
      'Press Review to open the request and read it.',
      'Record your decision on the page that opens.',
    ],
    buttons: [
      ['My approvals, All available', 'Switch between your own requests and every request you may see.'],
      ['Search approvals', 'Finds a request by reference, title or requester.'],
      ['Review', 'Opens the request.'],
      ['Export', 'Downloads the loaded requests that match your search.'],
      ['View analytics', 'Shows which queues are connected and the oldest item.'],
      ['Retry queues', 'Loads the queues that did not answer.'],
    ],
    problems: [
      ['That request is no longer waiting for your decision', 'Someone has already decided, or it has moved to another approver.'],
      ['Review access not assigned', 'Ask a RADAI administrator for the approval access you need.'],
      ['Some queues have more requests than can be loaded at once', 'Open the module itself to see the complete list.'],
    ],
  }),
  guide({
    id: 'general-notifications', title: 'Notification Center', summary: 'Updates and requests sent to you.',
    purpose: 'Lists your notifications. Purchase recommendations and purchase orders can be previewed and decided here when you are the approver.',
    who: EVERYONE,
    steps: [
      'Choose Unread, Urgent or Approvals to shorten the list.',
      'Select a notification to read the details.',
      'Open the linked record, or use Approve or Reject when they are shown.',
      'Mark the notification as read or dismiss it.',
    ],
    buttons: [
      ['Mark all as read', 'Marks every notification as read. No request is approved by this.'],
      ['Filters', 'Filters by priority or category.'],
      ['Preview document', 'Shows the purchase document inside the page.'],
      ['Approve, Reject', 'Record your decision. A reason of at least 10 characters is needed to reject.'],
      ['Dismiss', 'Removes the notification from your list.'],
    ],
    problems: [
      ['Notifications could not be refreshed', 'The list you see is still valid. Press Retry.'],
      ['This PO is routed to you, but your account is not currently authorized to approve it', 'Ask an administrator to check your position and approval permission.'],
      ['Reload latest version', 'The document changed. Reload and read it again before you decide.'],
    ],
  }),
  guide({
    id: 'general-my-requests', title: 'My Requests', summary: 'Ask for help and follow your service requests.',
    purpose: 'The RADAI service desk. Create a request, see who handles it, reply, and confirm when it is solved.',
    who: EVERYONE,
    steps: [
      'Press New request and choose what it is about.',
      'Write a clear subject and explain what you need. Add files if they help.',
      'Press Submit request. RADAI sends it to the right team.',
      'Open the request to read replies and answer questions.',
      'When the work is done, press Confirm resolved, or Not resolved with a comment.',
    ],
    buttons: [
      ['New request', 'Opens the request form.'],
      ['Send it to HR instead', 'Use it for leave, salary, documents, insurance or visa questions. Only HR staff, system administrators and you can read it.'],
      ['Attach image or document', 'Adds up to 5 files of 10 MB each.'],
      ['Send reply', 'Adds your message to the conversation.'],
      ['Confirm resolved', 'Closes the request.'],
      ['Give feedback', 'Rates the service after the request is closed.'],
    ],
    problems: [
      ['Routing pending', 'The team has not been chosen yet. You do not need to send the request again.'],
      ['Waiting for me', 'The team needs an answer from you. Open the request and reply.'],
      ['A file exceeds the 10 MB limit', 'Use a smaller file.'],
      ['No matching requests', 'Press Clear filters.'],
    ],
  }),
  guide({
    id: 'general-requisition-decision', title: 'Decide on a talent requisition', summary: 'Approve or reject a request to recruit.',
    purpose: 'Shows one request for a new position, with the reason, the proposed package and the approval stages.',
    who: 'The approver whose turn it is.',
    steps: [
      'Read the position, the number of positions and the justification.',
      'Check the approval stages to see who has already decided.',
      'Write a comment. It is recommended when you reject.',
      'Press Approve or Reject.',
    ],
    buttons: [
      ['Approve', 'Passes the request to the next stage.'],
      ['Reject', 'Returns the request to the requester with your comments.'],
      ['Back', 'Leaves the page without a decision.'],
    ],
    problems: [
      ['Requisition unavailable', 'The request does not exist or you do not have access to it.'],
      ['There are no decision buttons', 'It is not your turn, or the decision is already recorded.'],
    ],
  }),
  guide({
    id: 'general-request-access', title: 'Request Access', summary: 'Ask for a module that is not in your menu.',
    purpose: 'Lists the modules you do not have yet, and the access requests you have sent.',
    who: EVERYONE,
    steps: [
      'Find the module under Browse Modules.',
      'Press Request Access and write why you need it for your work.',
      'Press Submit Request.',
      'Return later to see whether it is approved or denied.',
      'After approval, refresh the browser or sign in again to see the module.',
    ],
    buttons: [
      ['Request Access', 'Opens the form for one module.'],
      ['Submit Request', 'Sends the request to the Super Administrator.'],
    ],
    problems: [
      ['Request Pending', 'Your request is waiting. You do not need to send it again.'],
      ['Denied', 'Read the admin note. Speak with your manager if you still need the module.'],
      ['The module is approved but not in the menu', 'Sign out and sign in again.'],
    ],
  }),
  guide({
    id: 'general-password', title: 'Change password', summary: 'Set a new password for your account.',
    purpose: 'Changes the password you use to sign in to RADAI.',
    who: EVERYONE,
    steps: [
      'Enter your current password.',
      'Enter a new password with at least 8 characters, an uppercase letter, a lowercase letter, a number and a special character.',
      'Enter the new password again.',
      'Press Change Password, then sign in with the new password.',
    ],
    buttons: [
      ['Change Password', 'Saves the new password.'],
      ['Cancel', 'Leaves the password as it is.'],
    ],
    problems: [
      ['Passwords do not match', 'Enter the same new password in both fields.'],
      ['You do not remember your current password', 'Sign out and use the forgotten password link on the sign-in page.'],
      ['Someone asks for your password', 'Never share it. RADAI support does not need it.'],
    ],
  }),
  guide({
    id: 'general-executive', title: 'Executive dashboards', summary: 'Company performance, projects, pipeline, workforce and risk.',
    purpose: 'A management view of records from Finance, Project Control, Sales, HR and QHSE. It shows information only. Corrections are made in the module the figure comes from.',
    who: 'Managers with executive access. An administrator can give access to each tab separately.',
    steps: [
      'Choose a tab, such as Financial performance or Project portfolio.',
      'Check the currency, the date scope and the time of the last update.',
      'Press a figure or an action to see the records behind it.',
      'Open Metric definitions before you use a figure in a report.',
    ],
    buttons: [
      ['Metric definitions', 'Explains how each figure is calculated and what is not included.'],
      ['Review decisions', 'Shows the items that need attention.'],
      ['Export', 'Downloads the current view.'],
      ['Refresh', 'Loads the latest records.'],
    ],
    problems: [
      ['Not connected', 'RADAI does not hold that information yet. The value is not zero.'],
      ['Totals differ between tabs', 'Compare the currency, dates and scope. Amounts are not converted unless the page says so.'],
      ['A tab is missing', 'Ask an administrator for Executive tab access.'],
    ],
  }),
  guide({
    id: 'general-project-organizer', title: 'Project Organizer', summary: 'Folders that keep your engineering work together.',
    purpose: 'Keeps the projects used by engineering tools, such as the HMB Stream Table Consolidator. Open a project to continue working where you stopped.',
    who: EVERYONE,
    steps: [
      'Search for your project by name, code, client or plant.',
      'Press Select or Open Tool to continue working.',
      'Press New Project if it does not exist.',
    ],
    buttons: [
      ['New Project', 'Creates a project.'],
      ['Open Tool', 'Opens the engineering tool with this project.'],
      ['View Activity', 'Shows what was done in the project.'],
      ['Delete', 'Permanently removes the project. This cannot be undone.'],
    ],
    problems: [
      ['Could not load projects', 'Refresh the page. If it continues, check your connection.'],
      ['No activity logged yet', 'Nobody has worked in this project yet.'],
    ],
  }),
  guide({
    id: 'general-support', title: 'Support and documentation', summary: 'Find answers, and ask the support team.',
    purpose: 'The Support page has frequently asked questions. The Documentation page has general articles by category. To ask for help, use My Requests.',
    who: EVERYONE,
    steps: [
      'Press Help on the page where you have the problem. It explains that page.',
      'Look at the frequently asked questions.',
      'If you still need help, open My Requests and press New request.',
      'Say which page you were on, what you pressed and what message you saw.',
    ],
    buttons: [
      ['Send Message', 'This form does not reach the support team yet. Use My Requests, so that your request is recorded and answered.'],
      ['View FAQs', 'Shows common questions and answers.'],
      ['Back to Dashboard', 'Returns to the page you came from.'],
    ],
    problems: [
      ['Live chat coming soon', 'Chat is not available yet. Use My Requests.'],
      ['You want to follow the answer', 'Use My Requests. It shows the status and the replies.'],
    ],
  }),
]

const PAGES = {
  dashboard: 'general-dashboard', approvals: 'general-approvals', notifications: 'general-notifications',
  'my-enquiries': 'general-my-requests', 'requisition-approvals': 'general-requisition-decision',
  'request-access': 'general-request-access', 'change-password': 'general-password', executive: 'general-executive',
  'project-organizer': 'general-project-organizer', support: 'general-support', documentation: 'general-support',
}

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export const generalHelpTopic = path => PAGES[path.split('/')[1]] || 'general-dashboard'
