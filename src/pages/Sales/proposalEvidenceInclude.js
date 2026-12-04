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
  let retried = false;
  for (;;) {
    const analysis = await salesService.getOpportunityAnalysis(dealId);
    const counts = analysis?.counts || {};
    const pending = analysis?.stale ? counts.total || 1 : counts.queued || 0;
    if (!pending && !["queued", "running"].includes(analysis?.status)) {
      if (analysis?.status === "blocked") {
        throw userError("Access to the documents changed. Refresh the page and try again.");
      }
      if (analysis?.status === "failed") {
        // A failed scan (often an interrupted run, not unreadable evidence) is retried once.
        if (!retried) {
          retried = true;
          onStatus?.("Scanning the documents again…");
          await salesService.startOpportunityAnalysis(dealId, true);
          await new Promise((resolve) => setTimeout(resolve, POLL_MS));
          continue;
        }
        throw userError(
          analysis?.error_code === "no_readable_sources"
            ? "None of the documents could be read. Check the uploaded files."
            : "The document scan could not finish. Try again in a few minutes.",
        );
      }
      break;
    }
    if (Date.now() > deadline) throw userError("Reading the documents is taking too long. Try again later.");
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  await salesService.getProposalSourceSelection(dealId); // the selection adds the evidence
  return true;
}
