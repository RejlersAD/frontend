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
  };
}

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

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
  if (!same(form.decisions, saved.decisions)) changes.decisions = form.decisions;
  return changes;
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
