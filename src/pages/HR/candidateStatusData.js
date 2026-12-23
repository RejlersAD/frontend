// Candidate statuses in the order HR works through them. The rules for moving between them live on the
// server (apps/hr_core/recruitment_status.py) and arrive with each candidate as `status_options`.
export const ALL_STATUSES = [
  "Invited", "Applied", "Shortlisted", "Interview", "Selected", "Management Approval", "Offer Sent",
  "Offer Accepted", "Offer Declined", "Pending docs", "Hired", "Onboarding", "Joined", "Rejected",
  "Withdrew", "Did Not Join", "Left Early",
];
/** Recorded in Joining watch only; their tiles appear once someone has the status. */
export const ENDED = ["Withdrew", "Did Not Join", "Left Early"];
/** A new candidate starts at one of these; later statuses are reached step by step. */
export const NEW_CANDIDATE_STATUSES = ["Invited", "Applied", "Shortlisted", "Interview", "Selected", "Pending docs"];
/** An approval or offer is still open, or the person dropped out, so they cannot be hired from here. */
export const CANNOT_CONVERT = ["Management Approval", "Offer Sent", "Offer Declined", ...ENDED];

export const statusTone = (status) => String(status || "").toLowerCase().replaceAll(" ", "-");

// What a recruiter does next at each stage. Some statuses also move on their own: sending a CV form sets
// Invited, a submitted CV sets Applied, a "Suitable" interview outcome sets Selected, sending the
// pre-onboarding form sets Pending docs, Convert to Employee sets Hired, and the onboarding case then
// sets Onboarding and Joined.
const NEXT_STEPS = {
  Invited: "Waiting for the candidate to submit the CV form. Resend the link from Candidate forms if needed.",
  Applied: "Review the CV. Set Shortlisted if the profile fits.",
  Shortlisted: "Arrange the interview, then set the status to Interview.",
  Interview: "Record the interview outcome (Edit candidate). \"Suitable\" moves the candidate to Selected.",
  Selected: "Ask management to approve the hire and set Management Approval. If no approval or offer step is needed, send the pre-onboarding form or click Convert to Employee.",
  "Management Approval": "Waiting for management. When they approve, set Offer Sent and enter who approved. If they decline, set Selected or Rejected.",
  "Offer Sent": "Waiting for the candidate's answer. Set Offer Accepted or Offer Declined.",
  "Offer Accepted": "Agree the joining date and name a backup in Joining watch. Then send the pre-onboarding form, or click Convert to Employee.",
  Withdrew: "They will not join. See Joining watch for the backup candidate and the next step.",
  "Did Not Join": "They did not arrive. See Joining watch for the backup candidate and the next step.",
  "Left Early": "They left soon after joining. See Joining watch for the backup candidate and the next step.",
  "Offer Declined": "Set Offer Sent for a revised offer, Management Approval if it needs a new approval, or Rejected to close.",
  "Pending docs": "Waiting for the pre-onboarding form. Verify it in Candidate forms, then Convert to Employee.",
  Hired: "Converted to an employee. The status moves to Onboarding when their onboarding checklist starts.",
  Onboarding: "Onboarding is in progress. The status moves to Joined when the checklist is complete, from the joining date.",
  Joined: "The employee has joined. Recruitment is complete.",
  Rejected: "No further action. Change the status if the candidate is reconsidered.",
};
// Conversion is only allowed for a Pending docs candidate once the pre-onboarding form is verified.
export const nextStep = (candidate) =>
  candidate.status === "Pending docs" && candidate.conversion?.allowed
    ? "Pre-onboarding form verified. Click Convert to Employee."
    : NEXT_STEPS[candidate.status];
