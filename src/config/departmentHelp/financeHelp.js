/** Finance Help. See guide.js for the rules on wording. */
import { askDepartment, guide } from './guide.js'

const FINANCE = 'Staff with Finance access. If a button is missing or greyed out, your role does not include that action. Ask a RADAI administrator.'

export const FINANCE_HELP_ARTICLES = [
  guide({
    id: 'finance-receivables', title: 'Accounts Receivable', summary: 'What customers owe, and what is overdue.',
    purpose: 'The starting page for Finance. It shows customer balances, overdue amounts, ageing and payments from the published invoice workbook.',
    who: FINANCE,
    steps: [
      'Choose the customer, reporting currency, period and As of date.',
      'Read the main figures and the collection priorities.',
      'Press Review overdue invoices or Open collection queue to act on them.',
      'Use the customer invoice table at the bottom to check single invoices.',
    ],
    buttons: [
      ['As of', 'Calculates the age of the current balances on the date you choose.'],
      ['Refresh data', 'Checks the source workbook for changes and publishes them.'],
      ['Source coverage', 'Shows which records are included and what is missing.'],
      ['View all customers', 'Opens the balance of every customer.'],
      ['Export', 'Downloads the receivables report.'],
    ],
    problems: [
      ['An asterisk beside a total', 'Some balances are missing in the source, so the total is a recorded subtotal.'],
      ['The AED total looks different from a currency rate', 'RADAI uses the AED amount recorded in the workbook. It does not convert with live rates.'],
      ['Workbook refresh is still running', 'Wait. The page checks for the new data by itself.'],
      ['An invoice is missing from the ageing table', 'An invoice without a due date cannot be placed in an age group. Add the due date in the source.'],
    ],
  }),
  guide({
    id: 'finance-incoming', title: 'Incoming Invoices', summary: 'Supplier invoices: check, match and prepare for payment.',
    purpose: 'The register of supplier invoices. Each invoice is read, checked, and matched with its purchase order and receipt before payment.',
    who: FINANCE,
    steps: [
      'Press Import invoice and choose the supplier’s PDF.',
      'Check every captured field, confirm the vendor and correct the amounts.',
      'Select the purchase order and tick I confirm this PO match.',
      'Press Validate and Record.',
      'Work through the Review queue, then the Payment queue.',
    ],
    buttons: [
      ['Import invoice', 'Reads one PDF of up to 20 MB.'],
      ['POs awaiting supplier invoice', 'Shows orders that have no invoice yet.'],
      ['Match purchase order', 'Connects the invoice to a purchase order.'],
      ['View matching evidence', 'Compares the invoice with the order and the accepted receipt.'],
      ['Review & continue', 'Opens the full invoice record.'],
      ['Export', 'Downloads the filtered or selected invoices.'],
    ],
    problems: [
      ['OCR review required', 'The PDF was not read clearly. Compare every field with the PDF.'],
      ['Review required before payment', 'Vendor, currency, amount or receipt does not agree with the order. Open the matching evidence.'],
      ['The match fails because of the receipt', 'Ask Procurement to record and accept the goods receipt.'],
      ['OCR timed out', 'Try again with a clearer PDF.'],
    ],
  }),
  guide({
    id: 'finance-outgoing', title: 'Outgoing Invoices & Collections', summary: 'Customer invoices, due dates and collection.',
    purpose: 'The register of invoices sent to customers. It helps you decide which customer to contact next.',
    who: FINANCE,
    steps: [
      'Choose a queue, such as overdue or due this week.',
      'Select an invoice to see its balance, dates and contact.',
      'Follow the suggested action, for example Email contact.',
      'Open the invoice to record details or add an attachment.',
    ],
    buttons: [
      ['Create invoice', 'Adds a receivable to the register. No email is sent to the customer.'],
      ['Import Excel', 'Publishes the receivables workbook, or adds invoices to the register.'],
      ['Review duplicates', 'Compares invoices with the same ID. You choose the copy to keep.'],
      ['View complete register', 'Shows every invoice, including settled ones.'],
      ['Email contact', 'Opens an email to the recorded project or finance contact.'],
      ['Export', 'Downloads the current list.'],
    ],
    problems: [
      ['Duplicate invoice records need review', 'Press Review duplicates, choose the correct copy and confirm.'],
      ['Invoice creation is not available for your access', 'Ask a RADAI administrator.'],
      ['The upload response did not confirm publication', 'Check the receivables page before you import the file again.'],
    ],
  }),
  guide({
    id: 'finance-invoice-detail', title: 'Invoice details', summary: 'One invoice with its PDF, matching, payments and history.',
    purpose: 'The complete record of one supplier or customer invoice.',
    who: FINANCE,
    steps: [
      'Compare the fields with the original PDF.',
      'For a supplier invoice, read the purchase order and receipt matching.',
      'Record the payment step when it has really happened.',
      'Check the approval and audit history.',
    ],
    buttons: [
      ['Re-run three-way match', 'Checks the invoice against the order and receipt again.'],
      ['Schedule payment, Record payment', 'Record the payment in RADAI. No money is moved.'],
      ['Place on hold, Release hold', 'Stop or continue the payment process.'],
      ['Recompute', 'Calculates the amounts of a customer invoice again.'],
      ['Upload attachment', 'Adds a file to the invoice.'],
      ['Refresh invoice', 'Loads the latest record.'],
    ],
    problems: [
      ['Original PDF unavailable', 'The record exists but the file is missing. Ask a Finance administrator to restore it.'],
      ['No Purchase Order allocation has been confirmed', 'Return to the register and match the purchase order.'],
      ['Review duplicates for invoice ID', 'More than one copy exists. Choose the correct one first.'],
    ],
  }),
  guide({
    id: 'finance-approval', title: 'Approve an invoice', summary: 'Read the invoice, then approve or reject it.',
    purpose: 'The page opened from an approval request. It shows the invoice and records your decision.',
    who: 'The approver named for the current level.',
    steps: [
      'Press Download Invoice PDF and read the invoice.',
      'Check the vendor, the amount and the date.',
      'Write a comment if it helps the next person.',
      'Approve or reject. The next level is informed automatically.',
    ],
    buttons: [
      ['Download Invoice PDF', 'Opens the original invoice.'],
      ['Approve, Reject', 'Record your decision.'],
      ['Go to Finance', 'Opens the Finance page.'],
    ],
    problems: [
      ['Already Processed', 'A decision is already recorded. Nothing more is needed.'],
      ['This approval is not assigned to your account at the current stage', 'Another approver must act, or you are signed in with another account.'],
    ],
  }),
  guide({
    id: 'finance-salary-slips', title: 'Salary Slip Management', summary: 'Salary slips: PDF, approval and email.',
    purpose: 'Lists salary slips with their status, so that they can be approved and sent to employees. Salary information is confidential.',
    who: `${FINANCE} Open this page only when your work needs it.`,
    steps: [
      'Search for the employee or month.',
      'Press Generate PDF and check the slip.',
      'Press Approve.',
      'Send the slip by email, or select several slips and send them together.',
    ],
    buttons: [
      ['Generate PDF', 'Creates the salary slip document.'],
      ['Approve', 'Confirms the slip.'],
      ['Send Email', 'Sends the slip to the employee.'],
      ['Excel', 'Downloads the list. Keep the file in a protected place.'],
    ],
    problems: [
      ['No salary slips found', 'Remove the filters. Payroll runs are managed in HR, under Payroll Management.'],
      ['Failed to send email', 'Check the employee’s email address with HR and try again.'],
    ],
  }),
  askDepartment('finance-ask', 'Finance', [
    'Who approves invoices at each level, and the value limits.',
    'The difference that is accepted between an invoice and its order.',
    'Payment terms, payment days and bank procedures.',
    'When and how customers are reminded.',
    'Whom to contact in Finance, and when.',
  ]),
]

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function financeHelpTopic(path) {
  const [, , area, record] = path.split('/')
  if (area === 'approve') return 'finance-approval'
  if (area === 'salary-slip') return 'finance-salary-slips'
  if (['incoming-invoices', 'outgoing-invoices'].includes(area)) return record ? 'finance-invoice-detail' : area === 'incoming-invoices' ? 'finance-incoming' : 'finance-outgoing'
  return 'finance-receivables'
}
