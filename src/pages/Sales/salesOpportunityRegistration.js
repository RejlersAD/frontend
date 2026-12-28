export const businessDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
};

export const detectedOpportunityType = (information, classification) => {
  const value = String(
    classification ||
      information?.classification?.code ||
      information?.request_type_code ||
      "",
  ).toLowerCase();
  if (["rfq", "request_for_quotation"].includes(value)) return "rfq";
  if (["eoi", "expression_of_interest"].includes(value)) return "eoi";
  // Specific request types route the same way as "tender" (RFT) but keep their name.
  if (["rft", "itt", "rfp"].includes(value)) return value;
  if (["tender_opportunity", "tender", "proposal_request"].includes(value))
    return "tender";
  if (["direct_enquiry", "direct_inquiry"].includes(value))
    return "direct_enquiry";
  return "";
};

export const initialProposalDeadline = (information, classification) => {
  // Changing a review classification cannot change the meaning of a sourced EOI date.
  const sourceTypes = [
    classification,
    information?.classification?.code,
    information?.request_type_code,
  ];
  if (
    sourceTypes.some((value) => detectedOpportunityType(null, value) === "eoi")
  )
    return "";
  return information?.deadline_date || information?.due_date || "";
};

export const OPEN_EMAIL_STATUSES = ["received", "under_review"];

// Saved emails that can still become an opportunity. The email form fills the
// details after the reviewer confirms the classification; nothing is created here.
export const openEmailSources = (rows) => {
  const unique = new Map(
    (Array.isArray(rows) ? rows : [])
      .filter((row) => row?.id)
      .map((row) => [row.id, row]),
  );
  return [...unique.values()]
    .filter(
      (row) =>
        row.can_create_opportunity === true &&
        OPEN_EMAIL_STATUSES.includes(row.status) &&
        !row.opportunity,
    )
    .sort((a, b) =>
      String(b.received_at || "").localeCompare(String(a.received_at || "")),
    );
};

export const emailSourcePath = (id) =>
  `/sales/email-intake?${new URLSearchParams({ view: "imported", email: id })}`;

export const registrationFields = (form) => ({
  opportunity_type: form.get("opportunity_type"),
  open_date: form.get("open_date") || undefined,
  owner: form.get("owner") || undefined,
  estimated_value: form.get("estimated_value") || null,
  currency: form.get("currency") || "",
  expected_close_date: form.get("expected_close_date") || null,
  submission_due_date: form.get("submission_due_date") || null,
});

export const opportunityMoney = (value, currency) => {
  if (value === null || value === undefined || value === "")
    return "Not provided";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Not provided";
  const plain = new Intl.NumberFormat("en-AE", {
    maximumFractionDigits: 2,
  }).format(amount);
  if (!currency) return `${plain} (currency not provided)`;
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency))
    return `${plain} (currency not verified)`;
  try {
    return new Intl.NumberFormat("en-AE", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${plain} (currency not verified)`;
  }
};

export const opportunityTotal = (rows, valueOf) => {
  const known = rows.filter(
    (row) =>
      valueOf(row) !== null &&
      valueOf(row) !== undefined &&
      valueOf(row) !== "" &&
      Number.isFinite(Number(valueOf(row))),
  );
  if (!known.length) return "Not provided";
  if (known.length !== rows.length)
    return `Incomplete — ${rows.length - known.length} opportunities missing values`;
  const currencies = new Set(known.map((row) => row.currency || ""));
  if (currencies.size !== 1 || currencies.has(""))
    return "Currency totals unavailable";
  return opportunityMoney(
    known.reduce((sum, row) => sum + Number(valueOf(row)), 0),
    [...currencies][0],
  );
};

/**
 * A money total with its state, for dashboards: says why there is no figure instead of "Not provided".
 * state: "empty" (no records), "unpriced" (no record has a value), "mixed" / "no_currency" (the
 * priced records cannot be added up), "priced" (a total; `unpriced` records may still lack a value).
 */
export const opportunityTotalState = (rows, valueOf) => {
  const count = rows.length;
  const known = rows.filter((row) => {
    const value = valueOf(row);
    return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
  });
  const unpriced = count - known.length;
  if (!count) return { state: "empty", value: "—", count, unpriced };
  if (!known.length) return { state: "unpriced", value: "Unpriced", count, unpriced };
  const currencies = new Set(known.map((row) => row.currency || ""));
  if (currencies.has("")) return { state: "no_currency", value: "Currency not set", count, unpriced };
  if (currencies.size !== 1) return { state: "mixed", value: "Mixed currencies", count, unpriced };
  const sum = known.reduce((total, row) => total + Number(valueOf(row)), 0);
  const currency = [...currencies][0];
  return { state: "priced", value: opportunityMoney(sum, currency), short: compactMoney(sum, currency), count, unpriced };
};

// "AED 1.25M" for narrow places (the full amount stays available as `value`).
const compactMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat("en-AE", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return opportunityMoney(amount, currency);
  }
};
