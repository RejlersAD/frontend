import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { CheckCircle2, Download, FilePlus2, Loader2, Trash2, Upload, XCircle } from "lucide-react";
import salesService from "../../services/sales.service";
import SalesCapabilityRegister from "./SalesCapabilityRegister";
import "./SalesProposalRegister.css";
import "./SalesCompanyEvidenceLibrary.css";

// DEC-TP-003: company documents approved once and enclosed in every Technical Proposal.
// The API enforces every permission; the flags returned with the list only shape the controls.

const FIELDS = ["file", "category", "title", "valid_from", "valid_until", "notes", "series", "reason", "detail", "document"];
const errorText = (failure, fallback) => {
  if (failure?.response?.status === 403) {
    return "You do not have access to this Company Evidence Library action. Ask an administrator for the Company Evidence Library service.";
  }
  const data = failure?.response?.data || {};
  for (const field of FIELDS) {
    const value = Array.isArray(data[field]) ? data[field][0] : data[field];
    if (value) return String(value);
  }
  return fallback;
};

const VALIDITY = {
  no_expiry: ["No expiry", "cel-ok"],
  valid: ["Valid", "cel-ok"],
  expiring: ["Expires soon", "cel-warn"],
  expired: ["Expired", "cel-danger"],
};
const STATUS = { draft: "Draft", approved: "Approved", retired: "Retired" };
const EMPTY_FORM = { category: "", title: "", valid_from: "", valid_until: "", notes: "" };
const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : "—");

export default function SalesCompanyEvidenceLibrary() {
  const [state, setState] = useState({ loading: true, documents: [], categories: [], permissions: {}, error: "" });
  const [showRetired, setShowRetired] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [retiring, setRetiring] = useState({ id: "", reason: "" });
  const fileInput = useRef(null);
  const versionInput = useRef(null);
  const versionSeries = useRef("");

  const load = useCallback(async () => {
    try {
      const data = await salesService.getCompanyEvidence(showRetired);
      setState({ loading: false, documents: data.documents || [], categories: data.categories || [],
        permissions: data.permissions || {}, error: "" });
    } catch (failure) {
      setState((previous) => ({ ...previous, loading: false,
        error: errorText(failure, "The Company Evidence Library could not be loaded.") }));
    }
  }, [showRetired]);

  useEffect(() => { load(); }, [load]);

  const run = async (key, task, success) => {
    setBusy(key);
    try {
      await task();
      if (success) toast.success(success);
      await load();
      return true;
    } catch (failure) {
      toast.error(errorText(failure, "The change could not be saved."));
      return false;
    } finally {
      setBusy("");
      setProgress(0);
    }
  };

  const onUploadProgress = (event) => event.total && setProgress(Math.round((100 * event.loaded) / event.total));
  const category = state.categories.find((row) => row.code === form.category);

  const submit = async (event) => {
    event.preventDefault();
    const saved = await run("upload", () => salesService.uploadCompanyEvidence(form, file, { onUploadProgress }),
      `${form.title} uploaded as a draft. Approve it to add it to proposals.`);
    if (saved) {
      setForm(EMPTY_FORM);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const uploadVersion = async (chosen) => {
    const series = versionSeries.current;
    if (versionInput.current) versionInput.current.value = "";
    if (!chosen || !series) return;
    await run(`version:${series}`, () => salesService.uploadCompanyEvidence({ series }, chosen, { onUploadProgress }),
      "New version uploaded as a draft. Check its validity dates, then approve it.");
  };

  const download = async (document) => {
    setBusy(`download:${document.id}`);
    try {
      const { blob, filename } = await salesService.downloadCompanyEvidence(document.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename || document.file_name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      toast.error(errorText(failure, "The document could not be downloaded."));
    } finally {
      setBusy("");
    }
  };

  const { permissions } = state;
  const disabled = Boolean(busy);

  return (
    <div className="spg-page cel-page">
      <header className="spg-page-header">
        <h1>Company Evidence Library</h1>
        <label className="cel-toggle">
          <input type="checkbox" checked={showRetired} onChange={(event) => setShowRetired(event.target.checked)} />
          Show retired versions
        </label>
      </header>
      <p className="cel-intro">
        Approved documents are added to every Technical Proposal automatically, in the section the tender
        structure provides for them. Expired documents are left out and block publication until a renewed
        version is approved. Project-specific evidence (project HSE plan, project organization chart,
        nominated CVs, schedule and declarations) is still provided by each bid team.
      </p>

      {permissions.create && (
        <form className="cel-card cel-form" onSubmit={submit} aria-label="Upload a company document">
          <h2>Upload a company document</h2>
          <label>
            Category
            <select required value={form.category} disabled={disabled}
              onChange={(event) => setForm({ ...form, category: event.target.value })}>
              <option value="">Choose a category</option>
              {state.categories.map((row) => <option key={row.code} value={row.code}>{row.label}</option>)}
            </select>
          </label>
          <label>
            Title
            <input required maxLength={200} value={form.title} disabled={disabled}
              onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label>
            Valid from
            <input type="date" value={form.valid_from} disabled={disabled}
              onChange={(event) => setForm({ ...form, valid_from: event.target.value })} />
          </label>
          <label>
            Valid until{category?.expires ? " (required for approval)" : ""}
            <input type="date" value={form.valid_until} disabled={disabled}
              onChange={(event) => setForm({ ...form, valid_until: event.target.value })} />
          </label>
          <label className="cel-wide">
            Notes
            <textarea rows={2} maxLength={1000} value={form.notes} disabled={disabled}
              onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </label>
          <label className="cel-wide">
            PDF document
            <input ref={fileInput} required type="file" accept=".pdf,application/pdf" disabled={disabled}
              onChange={(event) => setFile(event.target.files?.[0] || null)} />
          </label>
          {category && (
            <p className="cel-muted cel-wide">
              Filed in the {category.folder || category.topic} folder of each bid and enclosed in the first of these
              tender sections: {category.roles.join(", ")}.
            </p>
          )}
          <div className="cel-wide">
            <button type="submit" className="spg-button spg-primary" disabled={disabled || !file}>
              {busy === "upload" ? <Loader2 size={15} className="cel-spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
              {busy === "upload" ? `Uploading ${progress}%` : "Upload as draft"}
            </button>
          </div>
        </form>
      )}

      <input ref={versionInput} type="file" accept=".pdf,application/pdf" hidden aria-label="Upload a new version"
        onChange={(event) => uploadVersion(event.target.files?.[0])} />

      <section className="cel-card" aria-label="Library documents">
        {state.loading ? (
          <p className="cel-muted" role="status">Loading the library…</p>
        ) : state.error ? (
          <p className="cel-alert" role="alert">{state.error}</p>
        ) : !state.documents.length ? (
          <p className="cel-muted">No company documents yet. Upload and approve the company profile, certificates and policies once; every proposal then reuses them.</p>
        ) : (
          <div className="cel-table-wrap">
            <table className="cel-table">
              <thead>
                <tr>
                  <th scope="col">Document</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Validity</th>
                  <th scope="col">Approved</th>
                  <th scope="col"><span className="cel-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {state.documents.map((document) => {
                  const [validityLabel, validityClass] = VALIDITY[document.validity] || ["—", ""];
                  return (
                    <tr key={document.id} className={document.status === "retired" ? "cel-retired" : ""}>
                      <td>
                        <strong>{document.title}</strong>
                        <span className="cel-muted">{document.file_name} · version {document.version} · {document.pages} pages</span>
                        {document.retire_reason && <span className="cel-muted">Retired: {document.retire_reason}</span>}
                      </td>
                      <td>{document.category_label}</td>
                      <td><span className={`cel-badge cel-status-${document.status}`}>{STATUS[document.status] || document.status}</span></td>
                      <td>
                        {document.status === "draft" && permissions.update ? (
                          <input type="date" aria-label={`Valid until for ${document.title}`} defaultValue={document.valid_until || ""}
                            disabled={disabled}
                            onBlur={(event) => event.target.value !== (document.valid_until || "") && run(
                              `dates:${document.id}`,
                              () => salesService.updateCompanyEvidence(document.id, { valid_until: event.target.value || null }),
                              "Validity date saved.")} />
                        ) : (
                          <span>{document.valid_until ? `Until ${formatDate(document.valid_until)}` : "—"}</span>
                        )}
                        <span className={`cel-badge ${validityClass}`}>{validityLabel}</span>
                      </td>
                      <td>
                        {document.approved_at ? (
                          <span>{formatDate(document.approved_at)}<span className="cel-muted">{document.approved_by}</span></span>
                        ) : "—"}
                      </td>
                      <td className="cel-actions">
                        {permissions.export && (
                          <button type="button" className="spg-button" aria-label={`Download ${document.title}`} disabled={disabled}
                            onClick={() => download(document)}>
                            {busy === `download:${document.id}` ? <Loader2 size={15} className="cel-spin" aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
                          </button>
                        )}
                        {document.status === "draft" && permissions.approve && (
                          <button type="button" className="spg-button spg-primary" disabled={disabled}
                            onClick={() => run(`approve:${document.id}`, () => salesService.approveCompanyEvidence(document.id),
                              `${document.title} approved. New proposal builds include it.`)}>
                            <CheckCircle2 size={15} aria-hidden="true" /> Approve
                          </button>
                        )}
                        {document.status === "draft" && permissions.delete && (
                          <button type="button" className="spg-button" aria-label={`Delete draft ${document.title}`} disabled={disabled}
                            onClick={() => run(`delete:${document.id}`, () => salesService.deleteCompanyEvidence(document.id), "Draft deleted.")}>
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        )}
                        {document.status === "approved" && permissions.create && (
                          <button type="button" className="spg-button" disabled={disabled}
                            onClick={() => { versionSeries.current = document.series; versionInput.current?.click(); }}>
                            {busy === `version:${document.series}` ? <Loader2 size={15} className="cel-spin" aria-hidden="true" /> : <FilePlus2 size={15} aria-hidden="true" />}
                            New version
                          </button>
                        )}
                        {document.status === "approved" && permissions.approve && (retiring.id === document.id ? (
                          <span className="cel-retire">
                            <input aria-label={`Reason for retiring ${document.title}`} maxLength={500} value={retiring.reason}
                              placeholder="Reason" onChange={(event) => setRetiring({ ...retiring, reason: event.target.value })} />
                            <button type="button" className="spg-button" disabled={disabled || !retiring.reason.trim()}
                              onClick={async () => {
                                if (await run(`retire:${document.id}`, () => salesService.retireCompanyEvidence(document.id, retiring.reason.trim()),
                                  `${document.title} retired. New proposals no longer include it.`)) setRetiring({ id: "", reason: "" });
                              }}>Retire</button>
                            <button type="button" className="spg-button" onClick={() => setRetiring({ id: "", reason: "" })}>Cancel</button>
                          </span>
                        ) : (
                          <button type="button" className="spg-button" disabled={disabled}
                            onClick={() => setRetiring({ id: document.id, reason: "" })}>
                            <XCircle size={15} aria-hidden="true" /> Retire
                          </button>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SalesCapabilityRegister documents={state.documents} showRetired={showRetired} />
    </div>
  );
}
