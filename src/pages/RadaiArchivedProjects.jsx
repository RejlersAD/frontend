import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Archive, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { deleteAIProjectPermanently, listArchivedAIProjects, restoreAIProject } from "../services/radaiIntelligence.service";

// Archived RAD Intelligence projects: restore, or delete permanently after typing the name.
// Deleting never touches the linked enterprise project or its Project Files folder.
export default function RadaiArchivedProjects({ onChanged }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [typed, setTyped] = useState("");

  const load = useCallback(() => listArchivedAIProjects()
    .then((data) => setRows(data.results || []))
    .catch(() => setError("Archived projects could not be loaded.")), []);
  useEffect(() => { load(); }, [load]);

  const run = async (id, operation) => {
    setBusy(id); setError("");
    try { await operation(); setDeleting(null); setTyped(""); await load(); await onChanged(); }
    catch (err) { setError(err?.response?.data?.confirm_name?.[0] || err?.response?.data?.detail || "The change could not be made."); }
    finally { setBusy(null); }
  };

  return (
    <section className="mt-5 rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface)] p-5" aria-label="Archived projects">
      <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--ai-ink)]"><Archive size={16} />Archived projects</h2>
      <p className="mt-1 text-sm text-[var(--ai-muted)]">Restore a project, or delete it permanently with its chats, knowledge and instructions. Linked enterprise projects and their Project Files are never deleted.</p>
      {error && <p className="mt-3 text-sm text-[var(--rd-danger)]" role="alert">{error}</p>}
      {rows === null ? <p role="status" className="mt-4 text-sm text-[var(--ai-muted)]"><Loader2 size={14} className="mr-1 inline animate-spin" />Loading…</p>
        : rows.length === 0 ? <p className="mt-4 text-sm text-[var(--ai-muted)]">No archived projects.</p>
          : <ul className="mt-4 divide-y divide-[var(--ai-line)]">{rows.map((row) => (
            <li key={row.id} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-[var(--ai-ink)]">{row.name}</p>
                  <p className="text-xs text-[var(--ai-faint)]">Archived {new Date(row.archived_at).toLocaleString()} · {row.conversations} chat{row.conversations === 1 ? "" : "s"} · {row.documents} file{row.documents === 1 ? "" : "s"}{row.is_owner ? "" : ` · owner ${row.owner_email}`}{row.enterprise_project ? ` · linked to ${row.enterprise_project.code} ${row.enterprise_project.name}` : ""}</p>
                </div>
                <button type="button" className="rd-btn" disabled={busy !== null} onClick={() => run(row.id, () => restoreAIProject(row.id))}><RotateCcw size={14} />Restore</button>
                <button type="button" className="rd-btn text-[var(--rd-danger)]" disabled={busy !== null} onClick={() => { setDeleting(row.id); setTyped(""); }}><Trash2 size={14} />Delete permanently</button>
              </div>
              {deleting === row.id && (
                <form className="mt-3 rounded-lg border border-[var(--rd-danger)]/40 bg-[var(--rd-danger-soft)] p-3 text-sm" onSubmit={(event) => { event.preventDefault(); run(row.id, () => deleteAIProjectPermanently(row.id, typed)); }}>
                  <label htmlFor={`confirm-${row.id}`} className="block text-[var(--ai-ink)]">This cannot be undone. Type <strong>{row.name}</strong> to delete it permanently.</label>
                  <input id={`confirm-${row.id}`} autoFocus value={typed} onChange={(event) => setTyped(event.target.value)} className="rd-input mt-2 w-full" />
                  <div className="mt-2 flex gap-2">
                    <button type="submit" disabled={busy !== null || typed !== row.name} className="rounded-md bg-[var(--rd-danger)] px-3 py-1.5 font-medium text-white disabled:opacity-50">{busy === row.id ? "Deleting…" : "Delete permanently"}</button>
                    <button type="button" className="rounded-md px-3 py-1.5 text-[var(--ai-muted)]" onClick={() => setDeleting(null)}>Cancel</button>
                  </div>
                </form>
              )}
            </li>
          ))}</ul>}
    </section>
  );
}

RadaiArchivedProjects.propTypes = { onChanged: PropTypes.func.isRequired };
