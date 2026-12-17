/** Sales Help (the Help button on /sales pages). See guide.js for the rules on wording. */
import { askDepartment, guide } from './guide.js'

const SALES_ACCESS = 'Staff with Sales access. If a button is missing or greyed out, the record is locked at this stage or your role does not include the action.'

export const SALES_HELP_ARTICLES = [
  guide({
    id: 'sales-overview', title: 'Sales overview', summary: 'Pipeline, deadlines and items that need a decision.',
    purpose: 'The starting page for Sales. It shows the weighted pipeline, proposals due, expected wins, and records that need action.',
    who: SALES_ACCESS,
    steps: [
      'Read the figures at the top: weighted pipeline, proposals due, expected wins and at-risk opportunities.',
      'Work through Requires attention and press the action beside each item.',
      'Check Upcoming proposal deadlines.',
      'Use the quick links to open opportunities, proposals, clients, frameworks or forecasts.',
    ],
    extra: [{ heading: 'The sales process in RADAI', table: { columns: ['Stage', 'What happens'], rows: [
      ['5.1 Opportunity', 'Register the enquiry, submit the qualification and record the Go / No-Go decision'],
      ['5.2 Proposal', 'Prepare, review, approve and submit the offer'],
      ['5.3 Client', 'Keep one shared record for each client'],
      ['5.4 Framework', 'Control agreements for repeat work'],
      ['5.5 Forecast', 'Save and approve a view of expected work'],
      ['5.6 Project Handover', 'Pass won work to the Project Manager and create the project'],
    ] } }],
    buttons: [
      ['New opportunity', 'Registers a new enquiry.'],
      ['Email intake', 'Opens client emails that may become opportunities.'],
      ['Connect Outlook', 'Connects your Outlook mailbox to RADAI.'],
      ['Export', 'Downloads the opportunities.'],
      ['Refresh', 'Loads the latest records.'],
      ['View all', 'Opens the full list.'],
    ],
    problems: [
      ['Sales records could not be loaded', 'Press Refresh. If it continues, check your connection.'],
      ['The pipeline looks too low', 'Opportunities without a value or probability add nothing to it. Complete them.'],
      ['No governed exceptions require attention', 'Nothing needs action now.'],
    ],
  }),
  guide({
    id: 'sales-opportunities', title: 'Opportunities', summary: 'Register enquiries, read the tender and decide Go or No-Go.',
    purpose: 'The register of all opportunities. Each one holds the client, deadline, value, owner, documents, analysis and decisions.',
    who: SALES_ACCESS,
    steps: [
      'Press New opportunity, or create one from Email Intake.',
      'Add the owner and submission deadline. Both are needed for the qualification.',
      'Open the workspace and upload the tender documents.',
      'Open Analysis and read the summary, clarifications and source references.',
      'Open the full record and press Submit qualification.',
      'Press Record Go / No-Go, write the justification and save the decision.',
      'After a Go decision, create the proposal.',
    ],
    extra: [{ heading: 'After the proposal is sent', steps: [
      'Press Enter negotiation. At least one submitted proposal is needed.',
      'When the client awards the work, press Submit award and enter the reference, date and value.',
      'Another person presses Approve award. You cannot approve an award you submitted.',
      'The approval creates the project handover.',
      'If the work is lost or cancelled, press Close opportunity and record the reason.',
    ] }],
    buttons: [
      ['Open full record', 'Shows every field and the actions for the current stage.'],
      ['Open workspace', 'Shows the document folders and the upload button.'],
      ['Reverse Go / No-Go decision', 'Changes the recorded decision. A new justification is needed, and the history is kept.'],
      ['Prepare EOI Letter, Prepare Regret Letter', 'Create a letter that matches the recorded decision.'],
      ['Filters, Columns, Saved View', 'Change the list. Saved views stay in this browser.'],
      ['Export', 'Downloads the current view or the selected rows, up to 10,000 opportunities.'],
      ['Delete opportunity', 'Permanently removes the opportunity with its documents and proposals. An opportunity with a project handover cannot be deleted.'],
    ],
    problems: [
      ['Submit qualification is refused', 'Add the missing owner or submission deadline.'],
      ['The justification is too short', 'Write the business reason in more detail.'],
      ['The analysis has not finished', 'The documents are still being read. Refresh the briefing later.'],
      ['The SharePoint connection needs administrator setup', 'Choose RADAI files to upload without SharePoint.'],
      ['The record is read-only', 'Closed, awarded and converted opportunities cannot be edited.'],
    ],
  }),
  guide({
    id: 'sales-proposals', title: 'Proposals', summary: 'Prepare, review, approve and submit proposals.',
    purpose: 'The register of proposals. Select one to see its next step and its four sections: Overview, Write, Review and Submit.',
    who: SALES_ACCESS,
    steps: [
      'Press New proposal, or Start proposal beside an opportunity with a Go decision.',
      'In Write, choose the tender documents, save the selection and generate the draft.',
      'Read every section, correct it and approve it. A generated section is a draft until a person has checked it.',
      'In Review, open Preview & comment to collect and resolve comments.',
      'Complete the price, cost, hours and validity date, then approve the proposal.',
      'In Submit, press Submit to client and record the recipient and evidence.',
    ],
    buttons: [
      ['Start proposal', 'Creates a draft proposal from the opportunity.'],
      ['Generate draft, New version', 'Create or renew the document from the selected tender files.'],
      ['Generate without AI', 'Builds the document from approved company text and tender clauses only.'],
      ['Planning sources', 'Brings the schedule, resources and risks from a Planning workspace.'],
      ['Preview & comment', 'Opens the document with review comments.'],
      ['Review and approve', 'Approves the commercial offer. Comments alone do not approve it.'],
      ['Submit to client', 'Records the submission and locks that version. Send the proposal to the client as you normally do.'],
      ['Export', 'Downloads the list as a file, up to 10,000 proposals.'],
    ],
    problems: [
      ['A proposal cannot be started yet', 'The opportunity needs a Go decision, and the client must be allowed new proposals.'],
      ['Some sections could not be drafted', 'Press Retry incomplete sections. Finished sections are kept.'],
      ['The document selection has unsaved changes', 'Press Save selection, then generate.'],
      ['Approval is refused because fields are missing', 'Complete the scope, deliverables, hours, validity date, price and cost.'],
      ['The proposal cannot be edited', 'Submitted versions are locked. Create a new version.'],
    ],
  }),
  guide({
    id: 'sales-proposal-preview', title: 'Proposal preview and comments', summary: 'Read the proposal PDF, comment and edit sections.',
    purpose: 'Shows the proposal as a PDF with internal comments beside it. Comments are for your team. They are not sent to the client and do not approve the proposal.',
    who: `${SALES_ACCESS} Editing also needs Sales update permission, and the proposal must not be approved or submitted.`,
    steps: [
      'Choose the PDF version and read the pages.',
      'Press Add comment, then select the place on the page.',
      'Write the comment, choose General comment or Required change, and press Post.',
      'Reply to comments and press Resolve when the point is settled.',
      'Finish with Submit review, and choose Request changes or Reviewed.',
    ],
    buttons: [
      ['Viewing, Editing', 'Switch between reading the PDF and editing the section on the page.'],
      ['Review', 'Lists missing or unclear tender requirements, and lets you rewrite a section.'],
      ['Generate new version', 'Creates a new PDF. The current version stays until it is ready.'],
      ['Resolve, Reopen', 'Close a comment or open it again.'],
      ['Add document revision', 'Uploads a PDF to review.'],
      ['Download', 'Saves the PDF.'],
    ],
    problems: [
      ['No proposal PDF selected', 'Choose or upload a PDF, or generate the proposal first.'],
      ['Earlier revisions are read-only', 'Select the current revision to comment.'],
      ['Save or discard your changes first', 'You have unsaved edits. Save them before you change page or mode.'],
      ['AI is unavailable', 'Use Generate without AI, or try again later.'],
    ],
  }),
  guide({
    id: 'sales-clients', title: 'Clients', summary: 'One shared record for each client and its contacts.',
    purpose: 'Keeps the client’s company details, contacts and activity, with links to its opportunities, proposals and frameworks.',
    who: SALES_ACCESS,
    steps: [
      'Search for the client first, so that you do not create it twice.',
      'Press New client if it does not exist.',
      'Select a client and open Contacts, Opportunities, Proposals, Frameworks or Activity.',
      'Add contacts and log calls, meetings and follow-ups.',
    ],
    buttons: [
      ['New client', 'Creates a client record.'],
      ['Add contact', 'Adds a person at the client.'],
      ['Log activity', 'Records a call, meeting, site visit or follow-up.'],
      ['Found in correspondence', 'Lists people from sales letters who are not contacts yet. Nothing is added until you add it.'],
      ['Edit client', 'Changes the client details, including whether new proposals are permitted.'],
      ['Delete client', 'Permanently removes a client that has no linked records.'],
    ],
    problems: [
      ['Export is not available', 'Client export is not part of this page yet.'],
      ['The client cannot be deleted', 'It has linked records. Set its status to Inactive to keep the history.'],
      ['This record changed', 'Someone else saved it. Review the latest client before you try again.'],
      ['New proposals are blocked for this client', 'Check New proposals permitted on the client record.'],
    ],
  }),
  guide({
    id: 'sales-frameworks', title: 'Framework agreements', summary: 'Agreements for repeat work: dates, limits and rates.',
    purpose: 'Keeps each framework agreement with its validity, value ceiling, committed and invoiced amounts, eligible services and recorded rate cards.',
    who: `${SALES_ACCESS} The framework owner cannot approve their own agreement.`,
    steps: [
      'Press New framework and choose the client.',
      'Enter the framework number, dates, value ceiling and terms. It is saved as a Draft.',
      'Add the reference of the signed agreement.',
      'Ask another person to open the full record and press Activate framework.',
      'Check the remaining value and expiry date regularly.',
    ],
    buttons: [
      ['New framework', 'Registers a draft agreement.'],
      ['Edit agreement', 'Changes the agreement fields. Expired and closed agreements cannot be edited.'],
      ['Activate framework', 'Makes the agreement usable. It needs a signed agreement and valid dates.'],
      ['Rates, Eligibility, Call-offs', 'Show the recorded rate cards, limits and call-off procedure.'],
      ['Open full record', 'Shows every field and the available actions.'],
    ],
    problems: [
      ['New call-off and Export are greyed out', 'These functions are not available in RADAI yet.'],
      ['Activation is refused', 'Check that the signed agreement is recorded, that today is within the dates, and that you are not the owner.'],
      ['Not currently eligible', 'The agreement is not active, or its dates have passed.'],
    ],
  }),
  guide({
    id: 'sales-forecasts', title: 'Forecasts', summary: 'Saved monthly views of expected awards, revenue and workload.',
    purpose: 'Calculates a forecast from the opportunities and their stage probabilities, and saves it as a dated snapshot. An approved snapshot cannot be changed.',
    who: `${SALES_ACCESS} The person who prepared a snapshot cannot approve it.`,
    steps: [
      'Press Generate forecast and choose the period.',
      'Check Inputs requiring review. A missing input is left out of the figures.',
      'Open Awards, Revenue, Workload and Performance.',
      'Compare the snapshot with an earlier one.',
      'Ask another person to review it and press Approve snapshot.',
    ],
    buttons: [
      ['Generate forecast', 'Creates a new draft snapshot.'],
      ['Compare versions', 'Shows the difference between two snapshots.'],
      ['Scenario', 'Switches between the saved base, best and worst cases.'],
      ['Edit snapshot', 'Changes a snapshot that is not approved.'],
      ['Approve snapshot', 'Locks the snapshot.'],
      ['Refresh forecast', 'Loads the latest saved record.'],
    ],
    problems: [
      ['Not recorded or Unavailable', 'RADAI does not hold that input, such as monthly phasing, capacity or a target. The figure is not zero.'],
      ['The total is lower than expected', 'Check the value and probability of the opportunities under Opportunities considered.'],
      ['Export is not available', 'Forecast export is not part of this page yet.'],
      ['This snapshot is locked', 'Approved snapshots cannot change. Generate a new one.'],
    ],
  }),
  guide({
    id: 'sales-email-intake', title: 'Email Intake', summary: 'Review client emails and turn real enquiries into opportunities.',
    purpose: 'Shows emails from a connected mailbox with suggested details. Nothing becomes an opportunity until a person confirms it.',
    who: `${SALES_ACCESS} You see only the mailboxes connected to your account.`,
    steps: [
      'Choose the mailbox. Use Connect my Outlook if none is listed.',
      'Select an email and read it together with the detected information.',
      'Choose the email type and press Confirm classification.',
      'Press Create opportunity, check the client, owner, dates and type, then save.',
    ],
    buttons: [
      ['Search all mail', 'Searches every folder in the mailbox.'],
      ['Analyze unread', 'Reviews the incoming unread emails on this page.'],
      ['Evidence', 'Shows the words in the email that support each detected detail.'],
      ['Ask AI', 'Answers a question about the selected email or drafts a reply. Check the answer before you use it.'],
      ['Create opportunity', 'Opens the form with the details from the email. The VF code is assigned when you save.'],
      ['Reject, Mark as duplicate', 'Used for imported enquiries. A reason is recorded.'],
      ['Mailbox setup', 'Adds a shared mailbox. This needs details from a Microsoft administrator.'],
    ],
    problems: [
      ['No connected mailbox is available', 'Connect your Outlook, or ask for access to the shared mailbox.'],
      ['Create opportunity is not available', 'Confirm the email type first.'],
      ['Mailbox page has expired', 'Press Refresh emails.'],
      ['Email AI is disabled', 'A RADAI administrator can turn it on. You can still create the opportunity yourself.'],
      ['Filters show fewer emails than expected', 'Filters and counts apply to the current page only. Use Search all mail.'],
    ],
  }),
  guide({
    id: 'sales-company-evidence', title: 'Company Evidence Library', summary: 'Company certificates, policies and profiles used in every proposal.',
    purpose: 'Keeps approved company documents in one place. Each technical proposal includes them automatically in the section where they belong.',
    who: 'Staff with Company Evidence Library access. Actions you are not allowed to take are refused with a message.',
    steps: [
      'Choose the category and title, then select the PDF.',
      'Enter the validity dates and press Upload as draft.',
      'Check the document and dates, then press Approve.',
      'Before a document expires, upload a new version and approve it.',
    ],
    buttons: [
      ['Upload as draft', 'Adds the document. It is not used in proposals until it is approved.'],
      ['Approve', 'Makes the document available to new proposals.'],
      ['Upload a new version', 'Adds a newer file for the same document.'],
      ['Retire', 'Stops new proposals from using the document. A reason is needed.'],
      ['Show retired versions', 'Shows documents that are no longer used.'],
      ['Delete draft', 'Removes a draft that was never approved.'],
    ],
    problems: [
      ['Expired', 'Expired documents are left out of proposals and block publication. Upload and approve the new version.'],
      ['Expires soon', 'Ask for the renewed document now.'],
      ['Project documents are missing', 'Project plans, nominated CVs and declarations belong to each bid. Add them in the opportunity workspace.'],
      ['You do not have access', 'Ask a RADAI administrator for the Company Evidence Library service.'],
    ],
  }),
  guide({
    id: 'sales-project-handovers', title: 'Project Handover', summary: 'Pass won work to the Project Manager and create the project.',
    purpose: 'Moves approved work from Sales to delivery. RADAI creates the handover when an award is approved. The project can be created only after the Project Manager accepts it.',
    who: `${SALES_ACCESS} Only the handover owner can submit it, and only the nominated Project Manager can accept or return it.`,
    steps: [
      'Open the handover and check the contract value, dates and purchase-order reference.',
      'Press Complete and submit, and confirm every item in the checklist.',
      'The Project Manager presses Accept handover, or Return for correction with a reason.',
      'After acceptance, press Convert to project and enter the project code and name.',
    ],
    extra: [{ heading: 'Checklist items', steps: [
      'Signed contract or authorization to proceed',
      'Final scope and deliverables, and client contacts',
      'Contract value and currency, approved hours and delivery budget',
      'Project dates, billing milestones and payment terms',
      'Risks, assumptions and exclusions',
      'Nominated Project Manager',
    ] }],
    buttons: [
      ['Complete and submit', 'Records the checklist and sends the handover to the Project Manager.'],
      ['Accept handover', 'Moves responsibility to the Project Manager.'],
      ['Return for correction', 'Sends the handover back to Sales with a reason.'],
      ['Convert to project', 'Creates the project record.'],
      ['Edit', 'Changes the purchase-order reference, contract dates and correction notes.'],
    ],
    problems: [
      ['There is no handover for a won opportunity', 'The award must be submitted and approved first.'],
      ['The handover cannot be submitted', 'A checklist item is not confirmed, or you are not the handover owner.'],
      ['The Project Manager cannot accept', 'They must be the nominated Project Manager and have handover approval access.'],
      ['This project code is already in use', 'Enter another reserved code.'],
    ],
  }),
  askDepartment('sales-ask', 'Sales', [
    'Who decides Go or No-Go, and for which values a manager or the CEO must be involved.',
    'Who approves prices and margins.',
    'How client emails should be shared and who watches the shared mailbox.',
    'Who renews company certificates, and how early.',
    'Whom to contact in Sales, and when.',
  ]),
]

const PAGE_TOPICS = {
  opportunities: 'sales-opportunities', proposals: 'sales-proposals', clients: 'sales-clients', frameworks: 'sales-frameworks',
  forecasts: 'sales-forecasts', 'email-intake': 'sales-email-intake', 'company-evidence': 'sales-company-evidence',
  'project-handovers': 'sales-project-handovers',
}

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function salesHelpTopic(path) {
  const [, root, area, record] = path.split('/')
  if (root !== 'sales') return 'sales-overview'
  if (area === 'proposals' && record) return 'sales-proposal-preview'
  return PAGE_TOPICS[area] || 'sales-overview'
}
