/** Administration Help. See guide.js for the rules on wording. */
import { guide } from './guide.js'

const ADMIN = 'RADAI administrators. Some actions are only for a Super Administrator.'

export const ADMIN_HELP_ARTICLES = [
  guide({
    id: 'admin-health', title: 'System Health', summary: 'See whether RADAI and its services work normally.',
    purpose: 'The starting page for administrators. It shows services, incidents, capacity and recent administrative changes.',
    who: ADMIN,
    steps: [
      'Read the main figures: services healthy, active incidents, request success and average response.',
      'Select a service that needs attention to see its last check.',
      'Open Capacity to check storage, memory and disk space.',
      'Open Audit to see who changed what.',
    ],
    buttons: [
      ['Activity time range', 'Chooses the last 24 hours, 7 days or 30 days.'],
      ['Refresh', 'Runs the display again with the latest data.'],
      ['View service', 'Opens the details of one service.'],
      ['View audit log', 'Opens the administrative changes.'],
    ],
    problems: [
      ['Partial data', 'Some checks did not answer. Missing values are shown with a dash, not as zero.'],
      ['Attention required', 'Open the service, read the last check and inform the technical team.'],
      ['Access denied', 'This page needs an administrator role.'],
    ],
  }),
  guide({
    id: 'admin-users', title: 'User Management', summary: 'Create accounts, change access and stop access.',
    purpose: 'The directory of RADAI accounts. Use it to create users, change their details and roles, and activate or deactivate them.',
    who: ADMIN,
    steps: [
      'Search for the person first, so that you do not create a second account.',
      'Create the user and complete Basic Info, Account, Organization and Access.',
      'Give only the roles the person needs for their work.',
      'When someone leaves, deactivate the account. This keeps the history.',
    ],
    buttons: [
      ['Edit', 'Changes details, department, roles and modules.'],
      ['Activate, Deactivate', 'Give or stop access. A deactivated user cannot sign in.'],
      ['Reset Password', 'Sets a temporary password. The user must change it at the next sign-in.'],
      ['Bulk Deactivate Users by Roles', 'Deactivates every active user with the chosen roles. Check the preview first. Super Administrators are excluded.'],
      ['Delete', 'Permanently removes the user. Deactivate instead when you can.'],
      ['Export as CSV, Export as Excel', 'Download the directory. It contains personal data.'],
    ],
    problems: [
      ['The user does not see a new module', 'Ask them to refresh the browser or sign in again.'],
      ['Failed to load the user directory', 'Press Retry. If it continues, check System Health.'],
      ['Please check all fields and try again', 'Read the message under each marked field.'],
    ],
  }),
  guide({
    id: 'admin-user-detail', title: 'User details', summary: 'One account with its roles, modules and activity.',
    purpose: 'Shows the profile, assigned roles, modules and account activity of one user.',
    who: ADMIN,
    steps: [
      'Check the contact and account details.',
      'Open Roles and Modules & Permissions to see what the person can do.',
      'Open Activity Log to see recent account changes.',
    ],
    buttons: [
      ['Edit', 'Changes the user.'],
      ['Reset Password', 'Sets the default password after you confirm. No email is sent, so tell the person yourself. They must change it at the next login.'],
      ['Activate, Deactivate', 'Give or stop access.'],
      ['Delete', 'Permanently removes the user.'],
      ['Back to Users', 'Returns to the directory.'],
    ],
    problems: [
      ['Account activity is unavailable', 'Try again later. The account itself is not affected.'],
      ['User Not Found', 'The account was removed, or the link is wrong.'],
    ],
  }),
  guide({
    id: 'admin-roles', title: 'Roles & Access Management', summary: 'Decide what each role can open and do.',
    purpose: 'Manages roles, the modules they include, the people in each role, and access requests from employees.',
    who: 'Administrators. Only a Super Administrator can manage sensitive roles and decide access requests.',
    steps: [
      'Select a role to see its modules and users.',
      'Change the modules or actions, review the change and save it.',
      'Use Add User to give the role to a person.',
      'Open Access requests and approve or deny each request with a note.',
    ],
    buttons: [
      ['Create access role', 'Adds a new role. Assign its modules afterwards.'],
      ['Review requests', 'Opens the waiting access requests.'],
      ['Executive tab access', 'Chooses who can open each executive tab.'],
      ['Organization structure', 'Shows departments and reporting lines used for access.'],
      ['Sync Role-less Users', 'Gives the Default role to every user without a role.'],
      ['Flush Module Caches', 'Corrects old menus after a role change.'],
      ['Delete', 'Removes the role from every user who has it.'],
    ],
    problems: [
      ['Only Super Administrators can manage this role', 'Ask a Super Administrator.'],
      ['The change is saved but the user sees the old menu', 'Use Flush Module Caches, then ask the user to sign in again.'],
      ['Discard the unsaved access changes?', 'You have changes that are not saved. Save them before you leave.'],
    ],
  }),
  guide({
    id: 'admin-enquiries', title: 'Enquiry Operations', summary: 'Sort, assign and answer service requests.',
    purpose: 'The work list for requests that employees and visitors send to RADAI. It shows what is overdue and who owns each request.',
    who: 'Staff with enquiry management access.',
    steps: [
      'Open My queue, then look at Overdue and Unassigned.',
      'Select a request to see its summary.',
      'Assign an owner and set the priority.',
      'Open the request to answer it.',
    ],
    buttons: [
      ['New enquiry', 'Creates a request for someone.'],
      ['Overdue', 'Shows requests that have passed their deadline.'],
      ['Export', 'Downloads the filtered list, up to 5,000 requests.'],
      ['Delete', 'Permanently removes an unwanted request, after you confirm. It cannot be undone.'],
      ['View service analytics', 'Shows response times and results.'],
      ['Clear filters', 'Shows the complete list again.'],
    ],
    problems: [
      ['Service metrics could not be loaded', 'The list still works. Press Retry metrics.'],
      ['Unrouted', 'No department is recorded. Open the request and assign it.'],
      ['Enquiries changed during export', 'Refresh the page and export again.'],
    ],
  }),
  guide({
    id: 'admin-enquiry-detail', title: 'Answer an enquiry', summary: 'One request with its conversation, owner and workflow.',
    purpose: 'Shows one service request, and lets you reply, assign, escalate and complete it.',
    who: 'Staff with enquiry management access.',
    steps: [
      'Read the original request and the conversation.',
      'Assign a representative if nobody is responsible.',
      'Write to the requester with Send response.',
      'When the work is done, write the completion summary and press Complete request.',
      'The request closes after the requester confirms.',
    ],
    buttons: [
      ['Send response', 'Sends your message to the requester.'],
      ['Add note', 'Saves an internal note. The requester does not see it.'],
      ['Escalate ticket', 'Raises the request. A reason is needed and is recorded.'],
      ['Send to HR Help Desk', 'Moves an HR matter to HR. It becomes confidential and leaves this list.'],
      ['Complete request', 'Sends the result to the requester for confirmation.'],
      ['Delete enquiry', 'Permanently removes the request.'],
    ],
    problems: [
      ['SLA response deadline exceeded', 'Answer now, or escalate with a reason.'],
      ['Manager approval is required before completion', 'An approver must decide first.'],
      ['You do not have access to this enquiry', 'Ask for enquiry management access.'],
    ],
  }),
  guide({
    id: 'admin-wrench', title: 'Wrench Integration', summary: 'The connection to the Wrench document system.',
    purpose: 'Holds the Wrench connection settings, and shows projects, documents and transmittals that RADAI reads from Wrench.',
    who: ADMIN,
    steps: [
      'Enter the server address, server ID and login, then press Save Configuration.',
      'Press Test Connection and wait for the result.',
      'Browse documents or transmittals to confirm that the data arrives.',
      'Run a sync for Documents or Transmittals and check Sync History.',
    ],
    buttons: [
      ['Auto-Detect', 'Looks for the document search address.'],
      ['Save Token', 'Stores a session token that the Wrench team gave you.'],
      ['Run Sync', 'Reads document or transmittal information from Wrench.'],
      ['S3 Export', 'Copies Wrench data to the storage used by RADAI.'],
      ['Refresh sync history', 'Loads the latest results.'],
    ],
    problems: [
      ['Push is unavailable', 'Sending data from RADAI to Wrench does not exist yet.'],
      ['Sync access denied', 'Restore the Wrench access before you try again.'],
      ['The sync outcome could not be confirmed', 'Check Sync History before you run it again.'],
      ['Wrench is taking longer than expected', 'Wait a moment, then press Reload.'],
    ],
  }),
  guide({
    id: 'admin-file-server', title: 'File Server Replica', summary: 'Connect file server folders to RADAI projects.',
    purpose: 'Shows folders from the office file server, and decides which project team can browse them in RADAI.',
    who: ADMIN,
    steps: [
      'Add a connection with the full network path and the included folders.',
      'Start the office connector on a computer that can open the file server.',
      'Refresh this page and select a folder that was found.',
      'Choose the matching project and press Save mapping.',
      'Check who will receive access, confirm it and press Save & enable access.',
    ],
    buttons: [
      ['Add connection', 'Creates a connection to a server folder.'],
      ['Manage connection', 'Changes folders, file size and time between updates.'],
      ['Exclude', 'Stops a folder from being copied and shared.'],
      ['Connector credentials', 'Manages the key used by the office connector. Keep it secret.'],
      ['Synchronization history', 'Shows earlier updates.'],
    ],
    problems: [
      ['Office connector offline', 'RADAI has not heard from the connector. Check the computer it runs on.'],
      ['The connection finds folder names only', 'Include the project folders in Manage connection to read their files.'],
      ['Windows folder permissions are not imported', 'Check restricted folders yourself before you give a project team access.'],
    ],
  }),
  guide({
    id: 'admin-ai-keys', title: 'AI API keys', summary: 'The keys RADAI uses to reach AI providers.',
    purpose: 'Stores the provider keys used by the AI features in RADAI. A saved key is never shown again.',
    who: ADMIN,
    steps: [
      'Press Add API key, choose the provider and enter the key.',
      'Press Test to check that it works.',
      'Press Set default to choose the key that RADAI uses.',
    ],
    buttons: [
      ['Add API key', 'Saves a new key in encrypted form.'],
      ['Test', 'Sends one small test request. The provider may charge for it.'],
      ['Set default', 'Uses this key for the provider.'],
      ['Projects', 'Limits a key to chosen projects.'],
      ['Disable, Remove', 'Stop using a key.'],
      ['Provider settings', 'Turns a provider on or off and chooses the model.'],
    ],
    problems: [
      ['Failed', 'The key is wrong, expired or has no credit. Check it with the provider.'],
      ['Secure credential storage is not configured', 'The server administrator must set the encryption key first.'],
      ['AI stops after a provider is disabled', 'This is expected. Enable the provider again.'],
    ],
  }),
  guide({
    id: 'admin-subscriptions', title: 'Subscription Management', summary: 'Plans, features and user subscriptions.',
    purpose: 'Shows the subscription plans, what each plan includes, and which users are subscribed.',
    who: ADMIN,
    steps: [
      'Read the totals at the top.',
      'Compare the plans: users, storage, projects and API calls.',
      'Open User Subscriptions to see start and end dates.',
    ],
    buttons: [
      ['Refresh', 'Loads the latest data.'],
      ['Django Admin', 'Opens the technical administration page, where plans are changed.'],
    ],
    problems: [
      ['No subscriptions found', 'No user has a subscription yet.'],
      ['You cannot change a plan here', 'Plans are changed by the technical team in Django Admin.'],
    ],
  }),
  guide({
    id: 'admin-activity', title: 'Activity Reports', summary: 'How much RADAI is used, and by whom.',
    purpose: 'Reports recorded activity by user, feature and day for the period you choose.',
    who: ADMIN,
    steps: [
      'Choose the report: Summary, By User, By Feature or Daily.',
      'Choose the period, from today to the year to date.',
      'Read the figures or press Export CSV.',
    ],
    buttons: [
      ['Refresh', 'Loads the latest activity.'],
      ['Limit', 'Sets how many rows are shown.'],
      ['Export CSV', 'Downloads the report. It can contain names.'],
    ],
    problems: [
      ['Admin Access Required', 'This page is for administrators.'],
      ['Failed to load report', 'Press Refresh or choose a shorter period.'],
    ],
  }),
  guide({
    id: 'admin-usage', title: 'Usage Analytics', summary: 'Live use of RADAI: people, requests and speed.',
    purpose: 'Shows who is active now, how many requests RADAI answers, how fast it answers, and the most used features.',
    who: 'Staff with administration access.',
    steps: [
      'Choose Today, Last 7 Days or Last 30 Days.',
      'Read active users, requests and average response.',
      'Check the most used features and departments.',
    ],
    buttons: [
      ['Live', 'Turns the live updates on or off.'],
      ['Refresh', 'Loads the figures again.'],
    ],
    problems: [
      ['Live unavailable or Stalled', 'The page still updates every few minutes. Press Refresh for new figures.'],
      ['Error Loading Dashboard', 'Press Retry.'],
    ],
  }),
  guide({
    id: 'admin-reports', title: 'Report Generator', summary: 'A preview of AI reports, forecasts and analytics.',
    purpose: 'Shows how report templates, scheduled reports, Predictive Insights and Advanced Analytics will look. The figures on these three pages are examples. Do not use them for decisions.',
    who: ADMIN,
    steps: [
      'Open a template to see its layout.',
      'For real figures, use Activity Reports, Usage Analytics or System Health.',
    ],
    buttons: [
      ['Generate Now', 'Shows an example of how a report is created.'],
      ['Predictive Insights', 'Opens example forecasts.'],
      ['Advanced Analytics', 'Opens example measurements.'],
      ['Back to Report Generator', 'Returns to the first page.'],
    ],
    problems: [
      ['The figures do not change or do not match other pages', 'They are examples and are not read from RADAI records.'],
      ['View, Download or Share does nothing', 'These functions are not connected yet.'],
    ],
  }),
  guide({
    id: 'admin-features', title: 'Features API Debug', summary: 'A technical list of the features RADAI offers.',
    purpose: 'Helps the technical team check which features the server returns for your account, and in which category.',
    who: 'The technical team.',
    steps: [
      'Read the statistics to see how many features were returned.',
      'Choose a category and compare the list with the menu.',
    ],
    buttons: [
      ['All Features, Engineering, Finance and other categories', 'Filter the list.'],
      ['Raw API Response', 'Shows the answer from the server.'],
    ],
    problems: [
      ['A feature is missing', 'Check the user’s roles in Roles & Access Management.'],
      ['Error', 'The server did not answer. Check System Health.'],
    ],
  }),
]

const PAGES = {
  users: 'admin-users', roles: 'admin-roles', enquiries: 'admin-enquiries', wrench: 'admin-wrench', 'file-server-replica': 'admin-file-server',
  'ai-api-keys': 'admin-ai-keys', subscriptions: 'admin-subscriptions', reports: 'admin-reports', 'activity-reports': 'admin-activity',
}

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function adminHelpTopic(path) {
  if (path.startsWith('/usage-analytics')) return 'admin-usage'
  if (path.startsWith('/features-debug')) return 'admin-features'
  const [, , area, record] = path.split('/')
  if (record && area === 'users') return 'admin-user-detail'
  if (record && area === 'enquiries') return 'admin-enquiry-detail'
  return PAGES[area] || 'admin-health'
}
