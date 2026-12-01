import salesService from "../../services/sales.service";

const POLL_MS = 5000;

const userError = (message) => Object.assign(new Error(message), { userMessage: message });
const TIMEOUT_MS = 15 * 60 * 1000;

/**
 * "Add evidence to the PDF" (DEC-TP-001): file the section's evidence in its Technical Proposal
 * folder, wait for the document analysis, and let the saved document selection pick it up.
 * The caller then rebuilds the section.
 */
export async function includeEvidence(proposalId, dealId, sectionKey, onStatus) {
  await salesService.includeProposalEvidence(proposalId, sectionKey, crypto.randomUUID());
  if (!dealId) return true;
  onStatus?.("Reading the documents…");
  const deadline = Date.now() + TIMEOUT_MS;
  for (;;) {
    const analysis = await salesService.getOpportunityAnalysis(dealId);
    const counts = analysis?.counts || {};
    const pending = analysis?.stale ? counts.total || 1 : counts.queued || 0;
    if (!pending && !["queued", "running"].includes(analysis?.status)) {
      if (["failed", "blocked"].includes(analysis?.status)) {
        throw userError("Some documents could not be read. Scan them again from the Write tab.");
      }
      break;
    }
    if (Date.now() > deadline) throw userError("Reading the documents is taking too long. Try again later.");
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  await salesService.getProposalSourceSelection(dealId); // the selection adds the evidence
  return true;
}
