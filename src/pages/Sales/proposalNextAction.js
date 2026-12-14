import { proposalApproved, proposalDate, proposalSubmitted } from './salesProposalRegister.js';

// The single next step for a proposal, shown in the peek pane and the workspace header.
// Rules are checked in order; the first match wins. Inputs are the proposal record, the
// lifecycle actions the page offers for it, and the technical-document status from
// proposalStatus() (null while unknown, or for the legacy builder).
//
// `target` tells the caller what the button does:
//   tab:<name>     open that workspace tab
//   generate       start (or retry) generation with the saved document selection
//   choose-sources open the generation panel to choose tender documents
//   action:<id>    run that lifecycle action through the existing dialog
//   section:first-blocked | section:next-unapproved   open the Write tab at that section
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function proposalNextAction({ record, actions = [], technical = null }) {
  if (!record) return null;
  const has = id => actions.some(action => action.id === id);

  if (proposalSubmitted(record))
    return { key: 'submitted', tone: 'done', title: `Submitted to the client${record.sent_date ? ` on ${proposalDate(record.sent_date)}` : ''}`, text: 'The sent version is kept as evidence.', label: 'View submission', target: 'tab:submit' };
  if (proposalApproved(record) && has('submit_proposal'))
    return { key: 'submit', tone: 'ready', title: 'Approved and ready to send', text: 'Record the recipient and submission evidence.', label: 'Submit to client', target: 'action:submit_proposal' };
  if (proposalApproved(record))
    return { key: 'approved', tone: 'done', title: 'Proposal approved', text: 'Submission becomes available when the proposal is ready to submit.', label: 'View approval', target: 'tab:review' };

  if (technical) {
    if (technical.key === 'generating')
      return { key: 'generating', tone: 'busy', title: 'Generating the draft', text: 'This usually takes a few minutes. You can leave this page; generation continues.', label: '', target: '' };
    if (technical.key === 'failed' && technical.billing)
      return { key: 'retry', tone: 'error', title: 'Error: AI provider account has insufficient credit.', text: 'Action: Contact your administrator to add credits, then retry generation. Drafted sections are kept.', label: 'Retry incomplete sections', target: 'generate' };
    if (technical.key === 'failed')
      return technical.system
        ? { key: 'retry', tone: 'error', title: `${plural(technical.system, 'section')} could not be drafted`, text: 'The writing service did not respond. Your documents and selections are kept.', label: 'Retry generation', target: 'generate' }
        : { key: 'retry', tone: 'error', title: 'Draft generation failed', text: 'Your documents and selections are kept. Try again, or check the selected documents.', label: 'Retry generation', target: 'generate' };
    if (technical.key === 'empty')
      return { key: 'generate', tone: 'todo', title: 'No draft yet', text: 'Choose the tender documents and generate the first draft.', label: 'Generate draft', target: 'choose-sources' };
    if (technical.key === 'attention')
      return { key: 'resolve', tone: 'warn', title: `${plural(technical.blockers, 'issue')} to fix`, text: 'Fix these before the proposal can be submitted.', label: `Resolve ${plural(technical.blockers, 'issue')}`, target: 'section:first-blocked' };
    if (technical.key === 'review')
      return { key: 'review', tone: 'todo', title: `${technical.approved} of ${technical.total} sections approved`, text: 'Review and approve each section of the technical proposal.', label: 'Continue review', target: 'section:next-unapproved' };
  }

  if (has('approve_proposal'))
    return { key: 'approve', tone: 'ready', title: technical?.key === 'ready' ? 'All sections approved' : 'Ready for proposal approval', text: 'Approval is required before the proposal can be sent to the client.', label: 'Approve proposal', target: 'action:approve_proposal' };
  return { key: 'wait', tone: 'todo', title: 'Waiting for proposal approval', text: 'No action is available to you at this stage.', label: '', target: '' };
}
