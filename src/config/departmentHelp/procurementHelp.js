/** Procurement Help (the Help button on /procurement pages). See guide.js for the rules on wording. */
import { askDepartment, guide } from './guide.js'

const access = area => `Staff with ${area} access. If a button is missing or greyed out, your role does not include that action. Ask a RADAI administrator.`

export const PROCUREMENT_HELP_ARTICLES = [
  guide({
    id: 'procurement-dashboard', title: 'Procurement overview', summary: 'PO value, savings, cycle time and suppliers at a glance.',
    purpose: 'The starting page for Procurement. It shows PO value, budget savings, PO value by project, supplier and service, supplier ICV scores and supplier status for the projects and period you choose.',
    who: access('Procurement'),
    steps: [
      'Choose the period, the project and, if you need it, a range of supplier ICV scores.',
      'Press More filters to report on your projects, a department or your own dates.',
      'Press Needs action to see the open work.',
      'In PO value by project, press Supplier or Service to change the list. Then choose what to list, and whether to show the day, month or year.',
      'In PO Overview, choose Daily, Monthly or Yearly, then press a bar to filter the page by it.',
      'Press Open in register or View all suppliers to see the records behind the figures.',
      'Press Clear filters to return to the full report.',
    ],
    extra: [{ heading: 'How a purchase moves through RADAI', steps: [
      'Create a purchase recommendation (PR) and send it for approval.',
      'When it is approved, create the purchase order (PO) from it.',
      'Approve the purchase order and send it to the vendor.',
      'Record the goods receipt, or the service acceptance, when the supplier delivers.',
      'Finance matches the supplier invoice with the order and the receipt.',
    ] }],
    buttons: [
      ['More filters', 'Chooses your projects, one project, a department or the whole portfolio.'],
      ['Export', 'Downloads the full report or the monthly PO value.'],
      ['Refresh report', 'Loads the latest figures now. The page also updates itself every minute while it is open.'],
      ['New requisition', 'Starts a purchase recommendation.'],
      ['Resolve project links', 'Opens Project Links to connect orders to projects.'],
      ['Daily, Monthly, Yearly', 'Change the PO Overview chart. Next to them you can choose the PO value, the number of POs or the running total.'],
    ],
    problems: [
      ['Could not update', 'The page is showing the last figures it received. Check your connection, then press Refresh report.'],
      ['A saving shows a dash', 'The PO has no linked requisition with a budget in AED, or several orders share that requisition.'],
      ['The same service is listed twice', 'Services come from the Product/Service text of the requisition. Use the same wording on each requisition to count them together.'],
      ['A cycle time shows a dash', 'The requisition approval date or the PO issue date is not recorded.'],
      ['An ICV score shows a dash', 'No ICV score is recorded for that supplier. Add it in Vendors.'],
      ['PO values unavailable: an approved FX rate is missing', 'Finance must add the exchange rate for that currency.'],
      ['Your account does not have access to this procurement report', 'Choose a smaller reporting scope or ask for access.'],
    ],
  }),
  guide({
    id: 'procurement-vendors', title: 'Vendors', summary: 'Vendor details, compliance documents and eligibility.',
    purpose: 'The vendor directory. It shows who can be used for purchasing, and what is missing or about to expire.',
    who: access('Vendors'),
    steps: [
      'Search by vendor, code, email, country, category or contact.',
      'Select a vendor to see its details, evidence and eligibility.',
      'Press Edit to add missing information, such as the trade licence, VAT number or ICV certificate.',
      'Check Compliance reviews regularly for certificates that are close to expiry.',
    ],
    extra: [{ heading: 'What eligibility means', table: { columns: ['Label', 'Meaning'], rows: [
      ['Eligible', 'The vendor is active and the tracked conditions are met'],
      ['Conditional', 'The vendor is active, but something is missing, such as a trade licence, VAT number, ICV certificate or ADNOC approval record'],
      ['Not eligible', 'The vendor is not active, or its ICV certificate has expired'],
    ] } }],
    buttons: [
      ['Add vendor', 'Opens the vendor form. Fields marked with * are required.'],
      ['Suggestions and risk check in the vendor form', 'Offer ideas only. Check them before you accept them.'],
      ['Edit', 'Changes the vendor details.'],
      ['Review enrichment', 'Lists missing information. No vendor data is changed automatically.'],
      ['Export', 'Downloads the vendor directory.'],
      ['Delete', 'Permanently removes a vendor. It may be refused when the vendor is used in other records.'],
    ],
    problems: [
      ['The vendor cannot be saved', 'Complete the required fields on every tab, including at least one procurement category.'],
      ['Expired or Expiring', 'Ask the vendor for the new certificate and update its number and expiry date.'],
      ['Two records for the same vendor', 'Check the Duplicates view before you create a new vendor.'],
    ],
  }),
  guide({
    id: 'procurement-recommendations', title: 'Purchase Recommendations', summary: 'The register of purchase recommendations (PR), from draft to purchase order.',
    purpose: 'Lists every purchase recommendation. Three columns tell you where each one stands: Status & age, Current owner and Next step.',
    who: access('Purchase Requisitions'),
    steps: [
      'Use Saved view, the search box or the filters to find a recommendation.',
      'Read Current owner to see who must act, and Next step to see what they must do.',
      'Select the row to see the supplier, amounts, readiness checks and approval history.',
      'Press the suggested action, such as Continue draft, Review now or Create PO.',
    ],
    buttons: [
      ['New recommendation', 'Opens an empty recommendation form.'],
      ['Import signed PDF', 'Reads a signed recommendation, and its order if you add one. Check the captured details before saving.'],
      ['Import Excel', 'Adds recommendations from a workbook.'],
      ['Create PO', 'Copies an approved recommendation into a new purchase order draft.'],
      ['Link PO', 'Connects the recommendation to an existing purchase order.'],
      ['Edit and resubmit', 'Opens a rejected recommendation for correction.'],
      ['Cancel recommendation', 'Stops the recommendation. Pending approvals are no longer needed.'],
      ['Select records', 'Lets you export or approve several recommendations at once.'],
      ['Download PDF, Download Word', 'Save the recommendation as a document.'],
    ],
    problems: [
      ['No one can approve until it is corrected', 'Open the record. An approver is missing, or a signature needs review.'],
      ['Approver not assigned', 'Open the record and choose an approver for that level.'],
      ['Linked order is missing', 'Press Link PO and choose the order.'],
      ['No matching recommendations', 'Press Clear all to remove the filters.'],
      ['Create purchase order is not available', 'Read the readiness checks and correct the item that is not ready.'],
    ],
  }),
  guide({
    id: 'procurement-recommendation-form', title: 'Create or edit a recommendation', summary: 'Describe the need, compare suppliers and send for approval.',
    purpose: 'The form for a purchase recommendation. The document preview is beside the form, so you can see the result while you type.',
    who: access('Purchase Requisitions'),
    steps: [
      'Request: choose Project or General / Internal, the PR number, date, priority, product or service, and the project.',
      'Supplier & pricing: shortlist the suppliers, select one, then enter the price, currency and VAT treatment.',
      'Business justification: explain the recommendation. A single source justification is needed when only one supplier is shortlisted.',
      'Documents: attach quotations and other evidence, up to 10 MB per file.',
      'Approval & submission: choose the approvers, read the warnings and press Send for Approval.',
    ],
    extra: [{ heading: 'Approval levels on the form', table: { columns: ['Level', 'Approver'], rows: [
      ['Level 0', 'Procurement Department'],
      ['Level 1', 'One or more approvers you choose'],
      ['Level 2', 'Manager of Engineering (project, optional) or Vice President (general)'],
      ['Level 3', 'Manager of Projects (project only)'],
      ['Level 4', 'VP Delivery (project only)'],
      ['Level 5', 'CEO, when no purchase order is needed'],
    ] } }],
    buttons: [
      ['Save', 'Saves your work without sending it for approval. Drafts are also saved automatically.'],
      ['Send for Approval', 'Sends the recommendation to the approvers.'],
      ['Create PO', 'On the last step. Once the recommendation is approved, copies its details into a new draft purchase order and opens it.'],
      ['Record signed PDF', 'Attaches a signed copy. RADAI checks that it matches the PR number.'],
      ['Create New (project / department)', 'Adds a project or department reference that is not in the list.'],
      ['PO Applicable?', 'Choose No when the purchase does not need a purchase order.'],
      ['Back, Continue', 'Move between the steps. Your entries are kept.'],
    ],
    problems: [
      ['Warnings are shown, but you can still send', 'Warnings do not stop you. Correct them if you can, because approvers will see the gaps.'],
      ['PR number already exists', 'Use another number, or open the existing recommendation.'],
      ['Management approval is not confirmed', 'RADAI asks for management approval, remarks and evidence when the net value is above AED 100,000.'],
      ['This purchase recommendation changed', 'Someone else saved it. Copy the edits you need, press Reload latest version and enter them again.'],
      ['Vendors could not be loaded', 'Press Retry. If it continues, check your connection.'],
    ],
  }),
  guide({
    id: 'procurement-recommendation-review', title: 'Approve a recommendation', summary: 'Read the recommendation, then approve or reject it.',
    purpose: 'Shows one recommendation with its document preview, details, linked order and approval history.',
    who: 'The approver whose turn it is can decide. Other people with access can read the record.',
    steps: [
      'Read the document preview and the details. Check the supplier, price and justification.',
      'Open Linked PO if an order is already attached.',
      'Check that your saved signature is shown under Your Action Required.',
      'Press Approve, or press Reject and give a reason of at least 10 characters.',
    ],
    buttons: [
      ['Approve', 'Records your decision with your saved signature and moves to the next approver.'],
      ['Reject', 'Returns the recommendation for correction with your reason.'],
      ['Manage signature', 'Opens the page where you save your signature.'],
      ['Send for Discussion', 'Refers a rejected recommendation to the Manager of Engineering or the Manager of Projects.'],
      ['Resend approval requests', 'Sends the missing requests to the approvers again.'],
      ['Submit for Approval', 'Sends a draft to its approvers.'],
      ['Edit and resubmit', 'Opens a rejected recommendation. Every approval level is then required again.'],
    ],
    problems: [
      ['Add a signature before approving', 'Open your profile, choose My Signature and upload a clear image.'],
      ['Action Locked: awaiting review', 'An earlier approver has not decided yet.'],
      ['This recommendation changed', 'Reload the latest version and read it again before you decide.'],
      ['Could not open approval request', 'The request may belong to someone else, or may already be decided. Return to the Approval Center.'],
    ],
  }),
  guide({
    id: 'procurement-orders', title: 'Purchase Orders', summary: 'The register of purchase orders (PO) and uploaded order documents.',
    purpose: 'Lists purchase orders with their status, value and next step. Uploaded PDFs that still need checking are listed here as well.',
    who: access('Purchase Orders'),
    steps: [
      'Choose a saved view, such as Orders to issue, or search by PO, PR, supplier or project.',
      'Select an order to see its supplier, value, readiness and approval record.',
      'Follow the suggested next step, such as Continue draft, Review or Open.',
      'For an uploaded PDF, check the captured details, choose the supplier and recommendation, then complete the reconciliation.',
    ],
    buttons: [
      ['New purchase order', 'Opens an empty order form. An approved recommendation is needed.'],
      ['Import signed PDF', 'Reads an order from a signed PDF. Check the details before saving.'],
      ['Import Excel', 'Adds orders from a workbook.'],
      ['Export register', 'Downloads the list with your current filters.'],
      ['Download order PDF', 'Saves the purchase order document.'],
      ['Delete order', 'Permanently removes the order and its uploaded files. The linked recommendation is kept.'],
    ],
    problems: [
      ['Pending reconciliation', 'The uploaded PDF is saved, but its supplier or recommendation still needs to be matched.'],
      ['Document changes could not be saved', 'Check the highlighted details, such as the VAT treatment, and save again.'],
      ['Purchase orders could not be loaded', 'Press Try again.'],
      ['No matching purchase orders', 'Press Clear all filters.'],
    ],
  }),
  guide({
    id: 'procurement-order-form', title: 'Create a purchase order', summary: 'Turn an approved recommendation into an order.',
    purpose: 'The form for a purchase order. It starts from a purchase recommendation, so most details are filled in for you.',
    who: access('Purchase Orders'),
    steps: [
      'Order & parties: choose the purchase recommendation first. RADAI then proposes the PO number and fills in the supplier.',
      'Scope & pricing: check the title, summary, line items, discounts and VAT. The totals update as you type.',
      'Projects & delivery: choose the project, start and end dates, and delivery terms.',
      'Approval: choose the final signatory.',
      'Press Save draft, then complete the approvals before you send the order to the vendor.',
    ],
    buttons: [
      ['Save draft', 'Saves the order without sending it.'],
      ['+ Add Item', 'Adds a price line.'],
      ['Price basis', 'States whether prices include VAT, exclude VAT or have no VAT. You must confirm it before saving.'],
      ['Load Template', 'Adds standard terms to the order. Read them before you use them.'],
      ['Create New Project', 'Adds a project that is not in the list.'],
      ['Attachments', 'Adds up to 10 new files for each save.'],
    ],
    problems: [
      ['Select an existing purchase recommendation to continue', 'The form opens after you choose a recommendation.'],
      ['This PR belongs to another project', 'Choose a recommendation for the same project.'],
      ['Purchase order number is not accepted', 'Use the number RADAI proposes, or follow the format shown under the field.'],
      ['Your entries were restored. Please reattach files', 'Your text was recovered, but files must be added again.'],
      ['Authorised signatories could not be loaded', 'Press Retry. You can save the draft without a signatory.'],
    ],
  }),
  guide({
    id: 'procurement-order-detail', title: 'Review and send a purchase order', summary: 'Check one order, approve it and send it to the vendor.',
    purpose: 'Shows one purchase order with its PDF, amounts, approvals and history.',
    who: 'The approver whose turn it is can decide. Editing and sending need Purchase Orders access.',
    steps: [
      'Read the PDF preview and check the supplier, scope, amounts and terms.',
      'If it is your turn, press Approve, or press Reject and give a reason.',
      'When every approval is complete, press Send to Vendor.',
      'Record the delivery under Receipts when the supplier delivers.',
    ],
    buttons: [
      ['Approve, Reject', 'Record your decision. A reason is needed to reject.'],
      ['Send to Vendor', 'Emails the order to the vendor’s address.'],
      ['Edit', 'Changes the order.'],
      ['Edit and resubmit', 'Opens a rejected order for correction. Every approval is required again.'],
      ['Original source', 'Shows the signed PDF that was uploaded.'],
      ['Print PDF, Download PDF, Word', 'Save or print the order.'],
    ],
    problems: [
      ['The order was sent, but vendor receipt is not yet confirmed', 'The email left RADAI. Confirm with the vendor that it arrived.'],
      ['The order cannot be sent', 'Complete the approvals, and check that the vendor email and summary are filled in.'],
      ['Number requires correction', 'The PO number does not follow the standard format. Ask Procurement to correct it.'],
      ['The order changed while you were working', 'Reload the record and check it again.'],
    ],
  }),
  guide({
    id: 'procurement-receipts', title: 'Goods Receipts', summary: 'Record deliveries and completed services against an order.',
    purpose: 'Records what was delivered and confirms it. Finance uses the receipt when checking the supplier invoice.',
    who: `${access('Receipts')} The person who records a receipt is responsible for confirming the delivery.`,
    steps: [
      'Press Record receipt and choose the purchase order.',
      'Enter the delivery details, such as the date, delivery note, place and condition.',
      'Enter the quantity received, or the service value, for each line. Copy remaining quantities fills in what is still due.',
      'Read the checklist and press Record receipt.',
      'Open the receipt, check it and press Confirm delivery. This locks the receipt.',
    ],
    buttons: [
      ['Record receipt', 'Starts a new receipt.'],
      ['Reconcile receipt', 'Adds the missing receipt for an order already marked as completed.'],
      ['Set receiving basis', 'Defines the lines to receive when the order has no usable line items.'],
      ['Confirm delivery', 'Confirms the recorded quantities or value. Technical checks are recorded separately.'],
      ['Accept receipt, Reject receipt', 'Record the result of the technical inspection. A reason is needed to reject.'],
      ['Delete receipt', 'Removes a receipt that is not confirmed yet.'],
      ['Export and Print', 'Save the list or print one receipt.'],
    ],
    problems: [
      ['No eligible purchase orders', 'The order must be approved and sent first, and must still have something to receive.'],
      ['Check quantity', 'The quantity is more than the order still allows.'],
      ['Refresh balances before recording', 'Another receipt was saved. Press Refresh receipt balances.'],
      ['Confirm delivery is not available', 'Only the person who recorded the receipt can confirm it.'],
      ['Confirmed receipts cannot be deleted', 'Ask Procurement how to correct a confirmed receipt.'],
    ],
  }),
  guide({
    id: 'procurement-projects', title: 'Procurement projects', summary: 'Project budgets, spending and linked purchase orders.',
    purpose: 'Shows each project with its contract value, budget, spending and purchase orders. Open a project to see its details.',
    who: access('Procurement'),
    steps: [
      'Search for a project, or filter by status, health and type.',
      'Press View Details to open it.',
      'Compare the total budget with the total spent and the remaining budget.',
      'Review the purchase orders listed under the project.',
    ],
    buttons: [
      ['New Project', 'Opens the form for a new project.'],
      ['Reconcile Projects', 'Opens Project Links.'],
      ['Invoice Tracker', 'Opens supplier invoices in Finance. Finance access is needed.'],
      ['Edit Project', 'Changes the project details.'],
      ['Create PO', 'Starts a purchase order for the project.'],
      ['Refresh', 'Loads the latest figures.'],
    ],
    problems: [
      ['No Projects Found', 'Remove the filters, or create the project.'],
      ['An order is missing from the project', 'Connect it in 7.2 Project Links.'],
      ['Near Limit or Over Budget', 'Spending is close to or above the budget. Discuss it with the Project Manager before ordering more.'],
    ],
  }),
  guide({
    id: 'procurement-project-form', title: 'Create or edit a project', summary: 'The project form: name, client, team, dates and value.',
    purpose: 'Adds a project to Procurement, or updates one, so that purchase orders can be connected to it.',
    who: access('Procurement'),
    steps: [
      'Enter the project number, or press Generate Project #.',
      'Enter the project name and client.',
      'Choose the project type, status and Project Manager.',
      'Add the dates, location, contract value and currency.',
      'Press Create Project, or Update Project when you are editing.',
    ],
    buttons: [
      ['Generate Project #', 'Proposes a project number.'],
      ['PM Name (Fallback)', 'Use it only when the Project Manager has no RADAI account.'],
      ['Create Project, Update Project', 'Save the project.'],
      ['Cancel', 'Leaves the form without saving.'],
    ],
    problems: [
      ['Please fix the errors in the form', 'Read the message under each marked field. The end date must be after the start date.'],
      ['Unable to Edit Project', 'The project was not found or is no longer active.'],
    ],
  }),
  guide({
    id: 'procurement-project-links', title: 'Project Links', summary: 'Connect purchase orders to the right project.',
    purpose: 'Shows projects on one side and purchase orders on the other, so that you can connect an order to its project.',
    who: `${access('Procurement')} Connecting an order needs update access.`,
    steps: [
      'Select a project on the left.',
      'Choose Unlinked to see orders without a project, or All POs to review existing links.',
      'Select the purchase order.',
      'Check Current and Target, then press Connect PO to project.',
    ],
    buttons: [
      ['Connect PO to project', 'Saves the link. If the order already has a project, its link is changed.'],
      ['Create PO', 'Starts a new order for the selected project.'],
      ['Open PO', 'Opens the order so that you can check its project reference.'],
      ['Advanced reconciliation', 'Opens the page for requisitions, invoices and cost allocation.'],
      ['Refresh', 'Loads the latest records.'],
    ],
    problems: [
      ['All purchase orders are connected', 'There is nothing left to link. Choose All POs to review the links.'],
      ['Procurement update access is required', 'Ask a RADAI administrator.'],
      ['The order could not be connected', 'Someone may have changed it. Press Refresh records and try again.'],
    ],
  }),
  guide({
    id: 'procurement-reconciliation', title: 'Project Reconciliation', summary: 'Resolve recommendations, orders and invoices without a confirmed project.',
    purpose: 'A review list of procurement records that have no confirmed project. The original documents and amounts are never changed here.',
    who: `${access('Procurement')} Cost allocations need a separate approver.`,
    steps: [
      'Select a record in the review queue.',
      'Press Review source record and read its project reference.',
      'Choose a suggested project, or search all projects. A suggestion still needs your check.',
      'Preview the impact, choose the reason and confirm.',
    ],
    buttons: [
      ['Link entire record', 'Connects the whole record to one project.'],
      ['Allocate cost to WBS', 'Assigns an amount to a part of the project. It is saved as a draft for approval.'],
      ['Open invoice review', 'Opens the invoice in Finance when its value is already allocated.'],
      ['Saved exceptions', 'Shows records that were set aside with a reason.'],
      ['View audit log', 'Shows recent decisions.'],
      ['Previous, Next', 'Move through the queue.'],
    ],
    problems: [
      ['This project has no WBS nodes available', 'Link the entire record, or choose another project.'],
      ['The currencies are different', 'Choose a project with the same currency for a cost allocation.'],
      ['The allocation is waiting for approval', 'Another person must approve it.'],
      ['The review could not be saved', 'Your choices are kept. Try again.'],
    ],
  }),
  askDepartment('procurement-ask', 'Procurement', [
    'Who may approve at each level, and who replaces an approver who is away.',
    'The value limits for quotations, management approval and single-source purchases.',
    'Which vendor documents are mandatory, and who accepts a vendor.',
    'Which standard terms and VAT treatment to use.',
    'Whom to contact in Procurement, and when.',
  ]),
]

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export function procurementHelpTopic(path) {
  const [, , area, record, action] = path.split('/')
  if (area === 'vendors') return 'procurement-vendors'
  if (area === 'requisitions') {
    if (record === 'new' || action === 'edit') return 'procurement-recommendation-form'
    return record ? 'procurement-recommendation-review' : 'procurement-recommendations'
  }
  if (area === 'orders') return record === 'new' ? 'procurement-order-form' : record ? 'procurement-order-detail' : 'procurement-orders'
  if (area === 'receipts') return 'procurement-receipts'
  if (area === 'projects') {
    if (record === 'reconciliation') return action === 'advanced' ? 'procurement-reconciliation' : 'procurement-project-links'
    return record === 'new' || action === 'edit' ? 'procurement-project-form' : 'procurement-projects'
  }
  return 'procurement-dashboard'
}
