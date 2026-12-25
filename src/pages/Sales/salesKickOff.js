// Pure helpers for the opportunity's internal bid kick-off meeting (KOM) tab.

const pad = (value) => String(value).padStart(2, "0");

/** ISO date-time from the API -> value for <input type="datetime-local"> (browser time). */
export function toLocalInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** <input type="datetime-local"> value (browser time) -> ISO with offset for the API, or null. */
export function fromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Editable form state from a draft as the API returns it. */
export function formFromDraft(draft) {
  return {
    meeting_at: toLocalInput(draft?.meeting_at),
    location: draft?.location || "",
    attendees: (draft?.attendees || []).map((row) => ({ name: row.name || "", role: row.role || "" })),
    notes: Object.fromEntries((draft?.agenda || []).map((item) => [item.key, item.notes || ""])),
    decisions: (draft?.decisions || []).map((row) => ({
      id: row.id || "",
      agenda_key: row.agenda_key || "",
      category: row.category || "",
      text: row.text || "",
      reference: row.reference || "",
      justification: row.justification || "",
    })),
    included: Object.fromEntries(
      (draft?.agenda || []).filter((item) => item.optional).map((item) => [item.key, Boolean(item.included)]),
    ),
    compliance: Object.fromEntries(
      Object.entries(draft?.compliance || {}).map(([id, row]) => [id, { status: row.status, note: row.note || "" }]),
    ),
    clarifications: (draft?.clarifications || []).map((row) => ({
      id: row.id || "",
      question: row.question || "",
      include: row.include !== false,
      origin: row.origin || "team",
      source_file: row.source_file || "",
      source_page: row.source_page || "",
    })),
    actions: (draft?.actions || []).map((row) => ({
      id: row.id || "",
      task: row.task || "",
      owner: row.owner || "",
      due: row.due || "",
      status: row.status || "open",
      agenda_key: row.agenda_key || "",
      origin: row.origin || "team",
    })),
  };
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

/** Compliance entries the API keeps: a status other than "open" or a note. */
const keptCompliance = (compliance) =>
  Object.fromEntries(
    Object.entries(compliance).filter(([, row]) => row.status !== "open" || row.note.trim()),
  );

/** Only the changed parts of the form, in the API's PATCH shape (without row_version). */
export function changedFields(draft, form) {
  const saved = formFromDraft(draft);
  const changes = {};
  if (form.meeting_at !== saved.meeting_at) changes.meeting_at = fromLocalInput(form.meeting_at);
  if (form.location !== saved.location) changes.location = form.location;
  const attendees = form.attendees.filter((row) => row.name.trim() || row.role.trim());
  if (!same(attendees, saved.attendees)) changes.attendees = attendees;
  const notes = Object.fromEntries(
    Object.entries(form.notes).filter(([key, value]) => value !== (saved.notes[key] ?? "")),
  );
  if (Object.keys(notes).length) changes.agenda_notes = notes;
  const included = Object.fromEntries(
    Object.entries(form.included || {}).filter(([key, value]) => value !== saved.included[key]),
  );
  if (Object.keys(included).length) changes.agenda_included = included;
  if (!same(form.decisions, saved.decisions)) changes.decisions = form.decisions;
  const compliance = keptCompliance(form.compliance || {});
  if (!same(compliance, keptCompliance(saved.compliance))) changes.compliance = compliance;
  if (!same(form.clarifications, saved.clarifications)) changes.clarifications = form.clarifications;
  if (!same(form.actions, saved.actions)) changes.actions = form.actions;
  return changes;
}

export const emptyAction = () => ({
  id: "",
  task: "",
  owner: "",
  due: "",
  status: "open",
  agenda_key: "",
  origin: "team",
});

export const emptyQuestion = () => ({
  id: "",
  question: "",
  include: true,
  origin: "team",
  source_file: "",
  source_page: "",
});

/** {status key: count} of the listed requirements; a requirement without an entry is "open". */
export function complianceTally(items, compliance) {
  const tally = {};
  (items || []).forEach((row) => {
    const status = compliance?.[row.id]?.status || "open";
    tally[status] = (tally[status] || 0) + 1;
  });
  return tally;
}

export const emptyDecision = () => ({
  id: "",
  agenda_key: "",
  category: "",
  text: "",
  reference: "",
  justification: "",
});

/** A short message from an API error (DRF detail or the first field error). */
export function errorMessage(error, fallback = "The kick-off meeting could not be updated.") {
  const data = error?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  if (Array.isArray(first) && first.length) return String(first[0]);
  if (typeof first === "string") return first;
  return fallback;
}

/** "Draft · Rev 2" or "Approved Rev 1 · Kim Lead · 25 Dec 2026". */
export function statusLine(row, formatDate) {
  if (!row) return "";
  if (row.status === "draft") return `Draft · Rev ${row.revision}`;
  const parts = [`Approved Rev ${row.revision}`];
  if (row.approved_by) parts.push(row.approved_by);
  if (row.approved_at) parts.push(formatDate(row.approved_at));
  return parts.join(" · ");
}
