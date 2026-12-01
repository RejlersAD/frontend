import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link2, Lock, Users, X } from "lucide-react";
import { listProjects } from "../services/projectControl.service";

// Owner-only edit of a RAD Intelligence project: name, description, folder, visibility and enterprise link.
export default function RadaiProjectEditDialog({ row, folders, onSave, onClose }) {
  const [form, setForm] = useState({
    name: row.name || "", description: row.description || "", folder: row.folder || "",
    visibility: row.visibility || "private", enterprise_project_id: row.enterprise_project_id ? String(row.enterprise_project_id) : "",
  });
  const [enterprise, setEnterprise] = useState([]);
  const [enterpriseNote, setEnterpriseNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = useRef(null);

  useEffect(() => {
    first.current?.focus();
    const esc = (event) => { if (event.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [busy, onClose]);
  useEffect(() => {
    let live = true;
    listProjects({ page: 1, page_size: 200 })
      .then((result) => { if (live) setEnterprise(Array.isArray(result) ? result : result.results || []); })
      .catch(() => { if (live) setEnterpriseNote("Enterprise projects could not be loaded; the current link is kept."); });
    return () => { live = false; };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true); setError("");
    const payload = { name: form.name.trim(), description: form.description, folder: form.folder.trim(), visibility: form.visibility };
    if (!enterpriseNote) payload.enterprise_project_id = form.enterprise_project_id ? Number(form.enterprise_project_id) : null;
    const message = await onSave(row, payload);
    setBusy(false);
    if (message === true) onClose();
    else setError(typeof message === "string" ? message : "The project could not be saved.");
  };

  const label = "mb-1 block text-xs font-semibold text-[var(--ai-muted)]";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="ai-edit-title"
        className="w-full max-w-xl rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface)] p-5 shadow-[0_20px_50px_var(--ai-shadow-soft)]">
        <div className="flex items-center justify-between">
          <h2 id="ai-edit-title" className="text-lg font-semibold text-[var(--ai-ink)]">Edit project</h2>
          <button type="button" className="radai-ai-icon-btn" aria-label="Close" disabled={busy} onClick={onClose}><X size={17} /></button>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="ai-edit-name" className={label}>Project name</label>
            <input id="ai-edit-name" ref={first} required maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rd-input w-full" />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="ai-edit-desc" className={label}>What will it help with?</label>
            <textarea id="ai-edit-desc" maxLength={4000} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rd-input w-full" />
          </div>
          <div>
            <label htmlFor="ai-edit-folder" className={label}>Folder</label>
            <input id="ai-edit-folder" list="ai-edit-folder-options" maxLength={120} value={form.folder} onChange={(e) => setForm({ ...form, folder: e.target.value })} placeholder="Process" className="rd-input w-full" />
            <datalist id="ai-edit-folder-options">{folders.map((f) => <option key={f} value={f} />)}</datalist>
          </div>
          <fieldset>
            <legend className={label}>Who can see it</legend>
            <div className="grid grid-cols-2 gap-2">
              {[["private", Lock, "Private"], ["shared", Users, "Shared"]].map(([value, Icon, title]) => (
                <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${form.visibility === value ? "border-[var(--ai-focus)] bg-[var(--ai-soft)]" : "border-[var(--ai-line)]"}`}>
                  <input type="radio" name="ai-edit-visibility" value={value} checked={form.visibility === value} onChange={() => setForm({ ...form, visibility: value })} className="sr-only" />
                  <Icon size={15} className="text-[var(--ai-violet)]" /><span className="font-medium text-[var(--ai-ink)]">{title}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="md:col-span-2">
            <label htmlFor="ai-edit-link" className={label}><Link2 size={12} className="mr-1 inline" />Linked enterprise project (its records and Project Files)</label>
            <select id="ai-edit-link" value={form.enterprise_project_id} disabled={Boolean(enterpriseNote)} onChange={(e) => setForm({ ...form, enterprise_project_id: e.target.value })} className="rd-input w-full">
              <option value="">No enterprise project</option>
              {form.enterprise_project_id && !enterprise.some((p) => String(p.id) === form.enterprise_project_id) && <option value={form.enterprise_project_id}>Current project (#{form.enterprise_project_id})</option>}
              {enterprise.map((p) => <option key={p.id} value={String(p.id)}>{p.code ? `${p.code} – ` : ""}{p.name}</option>)}
            </select>
            {enterpriseNote && <p className="mt-1 text-xs text-[var(--ai-faint)]">{enterpriseNote}</p>}
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-[var(--rd-danger)]" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="rd-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" className="radai-ai-new-chat !h-10 px-4 disabled:opacity-50" disabled={busy || !form.name.trim()}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>
    </div>
  );
}

RadaiProjectEditDialog.propTypes = {
  row: PropTypes.object.isRequired, folders: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSave: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired,
};
