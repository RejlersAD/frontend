import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { toast } from "react-toastify";
import { CheckCircle2, Loader2, Pencil, Plus, Trash2, XCircle } from "lucide-react";
import salesService from "../../services/sales.service";

// Capability Register: approved statements of what Rejlers delivers, and how. Opportunity
// Analysis uses approved, in-date entries to classify tender requirements; a person still
// confirms them, and the bid recommendation never changes automatically. The API enforces every
// permission; the flags returned with the list only shape the controls.

const FIELDS = ["name", "terms", "delivery", "partner_name", "source_document", "basis", "valid_until",
  "reason", "detail", "capability"];
const errorText = (failure, fallback) => {
  if (failure?.response?.status === 403) {
    return "You do not have access to this Capability Register action. Ask an administrator for the Company Evidence Library service.";
  }
  const data = failure?.response?.data || {};
  for (const field of FIELDS) {
    const value = Array.isArray(data[field]) ? data[field][0] : data[field];
    if (value) return String(value);
  }
  return fallback;
};

const STATUS = { draft: "Draft", approved: "Approved", retired: "Retired" };
const NEEDS_PARTNER = new Set(["partner", "subcontract_only"]);
const EMPTY_FORM = { name: "", terms: "", delivery: "", partner_name: "", source_document: "", basis: "", valid_until: "" };
const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : "—");

const payload = (form) => ({
  name: form.name,
  terms: form.terms.split(/[\n,;]/).map((term) => term.trim()).filter(Boolean),
  delivery: form.delivery,
  partner_name: NEEDS_PARTNER.has(form.delivery) ? form.partner_name : "",
  source_document: form.source_document || null,
  basis: form.basis,
  valid_until: form.valid_until || null,
});

export default function SalesCapabilityRegister({ documents = [], showRetired = false }) {
  const [state, setState] = useState({ loading: true, capabilities: [], delivery: [], permissions: {}, error: "" });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState("");
  const [retiring, setRetiring] = useState({ id: "", reason: "" });

  const load = useCallback(async () => {
    try {
      const data = await salesService.getCompanyCapabilities(showRetired);
      setState({ loading: false, capabilities: data.capabilities || [], delivery: data.delivery_options || [],
        permissions: data.permissions || {}, error: "" });
    } catch (failure) {
      setState((previous) => ({ ...previous, loading: false,
        error: errorText(failure, "The Capability Register could not be loaded.") }));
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
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const saved = editing
      ? await run("save", () => salesService.updateCompanyCapability(editing, payload(form)), `${form.name} saved.`)
      : await run("save", () => salesService.createCompanyCapability(payload(form)),
        `${form.name} added as a draft. Approve it to use it in Opportunity Analysis.`);
    if (saved) {
      setForm(EMPTY_FORM);
      setEditing("");
    }
  };

  const edit = (row) => {
    setEditing(row.id);
    setForm({ name: row.name, terms: row.terms.join(", "), delivery: row.delivery, partner_name: row.partner_name,
      source_document: row.source_document?.id || "", basis: row.basis, valid_until: row.valid_until || "" });
  };

  const { permissions } = state;
  const disabled = Boolean(busy);
  const approvedDocuments = documents.filter((row) => row.status === "approved");
  const showForm = editing ? permissions.update : permissions.create;

  return (
    <section className="cel-card cel-register" aria-labelledby="cel-register-title">
      <h2 id="cel-register-title">Capability Register</h2>
      <p className="cel-muted">
        State once what Rejlers delivers and how, with its basis. Opportunity Analysis uses approved entries to mark
        tender requirements as verified, with a partner, subcontracting needed or a capability gap. A requirement
        with no approved entry or document stays unknown; it is never treated as a gap.
      </p>

      {showForm && (
        <form className="cel-form" onSubmit={submit} aria-label={editing ? "Edit a capability" : "Add a capability"}>
          <label>
            Capability
            <input required maxLength={200} value={form.name} disabled={disabled}
              onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label>
            Delivery
            <select required value={form.delivery} disabled={disabled}
              onChange={(event) => setForm({ ...form, delivery: event.target.value })}>
              <option value="">Choose how Rejlers delivers it</option>
              {state.delivery.map((row) => <option key={row.code} value={row.code}>{row.label}</option>)}
            </select>
          </label>
          {NEEDS_PARTNER.has(form.delivery) && (
            <label>
              Partner or subcontractor
              <input required maxLength={200} value={form.partner_name} disabled={disabled}
                onChange={(event) => setForm({ ...form, partner_name: event.target.value })} />
            </label>
          )}
          <label>
            Valid until
            <input type="date" value={form.valid_until} disabled={disabled}
              onChange={(event) => setForm({ ...form, valid_until: event.target.value })} />
          </label>
          <label className="cel-wide">
            Other wordings (comma separated)
            <input value={form.terms} disabled={disabled} placeholder="Wordings a tender may use for the same capability"
              onChange={(event) => setForm({ ...form, terms: event.target.value })} />
          </label>
          <label>
            Basis document
            <select value={form.source_document} disabled={disabled}
              onChange={(event) => setForm({ ...form, source_document: event.target.value })}>
              <option value="">No document</option>
              {approvedDocuments.map((row) => (
                <option key={row.id} value={row.id}>{row.title} (version {row.version})</option>
              ))}
            </select>
          </label>
          <label>
            Written reason
            <textarea rows={2} maxLength={1000} value={form.basis} disabled={disabled}
              onChange={(event) => setForm({ ...form, basis: event.target.value })} />
          </label>
          <p className="cel-muted cel-wide">Give an approved library document, a written reason, or both.</p>
          <div className="cel-wide cel-actions">
            <button type="submit" className="spg-button spg-primary"
              disabled={disabled || !form.name.trim() || !form.delivery || (!form.source_document && !form.basis.trim())}>
              {busy === "save" ? <Loader2 size={15} className="cel-spin" aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              {editing ? "Save draft" : "Add as draft"}
            </button>
            {editing && (
              <button type="button" className="spg-button" onClick={() => { setEditing(""); setForm(EMPTY_FORM); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {state.loading ? (
        <p className="cel-muted" role="status">Loading the register…</p>
      ) : state.error ? (
        <p className="cel-alert" role="alert">{state.error}</p>
      ) : !state.capabilities.length ? (
        <p className="cel-muted">No capabilities in the register yet.</p>
      ) : (
        <div className="cel-table-wrap">
          <table className="cel-table" aria-label="Capability Register entries">
            <thead>
              <tr>
                <th scope="col">Capability</th>
                <th scope="col">Delivery</th>
                <th scope="col">Basis</th>
                <th scope="col">Status</th>
                <th scope="col">Approved</th>
                <th scope="col"><span className="cel-sr">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {state.capabilities.map((row) => (
                <tr key={row.id} className={row.status === "retired" ? "cel-retired" : ""}>
                  <td>
                    <strong>{row.name}</strong>
                    {row.terms.length > 0 && <span className="cel-muted">Also: {row.terms.join(", ")}</span>}
                    {row.valid_until && <span className="cel-muted">Until {formatDate(row.valid_until)}</span>}
                    {row.retire_reason && <span className="cel-muted">Retired: {row.retire_reason}</span>}
                  </td>
                  <td>
                    {row.delivery_label}
                    {row.partner_name && <span className="cel-muted">{row.partner_name}</span>}
                  </td>
                  <td>
                    {row.source_document && (
                      <span>{row.source_document.title} (version {row.source_document.version})</span>
                    )}
                    {row.basis && <span className="cel-muted">{row.basis}</span>}
                    {!row.basis_valid && (
                      <span className="cel-badge cel-danger">Basis document retired or expired</span>
                    )}
                  </td>
                  <td><span className={`cel-badge cel-status-${row.status}`}>{STATUS[row.status] || row.status}</span></td>
                  <td>
                    {row.approved_at ? (
                      <span>{formatDate(row.approved_at)}<span className="cel-muted">{row.approved_by}</span></span>
                    ) : "—"}
                  </td>
                  <td className="cel-actions">
                    {row.status === "draft" && permissions.update && (
                      <button type="button" className="spg-button" aria-label={`Edit draft ${row.name}`} disabled={disabled}
                        onClick={() => edit(row)}>
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                    )}
                    {row.status === "draft" && permissions.approve && (
                      <button type="button" className="spg-button spg-primary" disabled={disabled}
                        aria-label={`Approve ${row.name}`}
                        onClick={() => run(`approve:${row.id}`, () => salesService.approveCompanyCapability(row.id),
                          `${row.name} approved. Opportunity Analysis now uses it.`)}>
                        <CheckCircle2 size={15} aria-hidden="true" /> Approve
                      </button>
                    )}
                    {row.status === "draft" && permissions.delete && (
                      <button type="button" className="spg-button" aria-label={`Delete draft ${row.name}`} disabled={disabled}
                        onClick={() => run(`delete:${row.id}`, () => salesService.deleteCompanyCapability(row.id), "Draft deleted.")}>
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    )}
                    {row.status === "approved" && permissions.approve && (retiring.id === row.id ? (
                      <span className="cel-retire">
                        <input aria-label={`Reason for retiring ${row.name}`} maxLength={500} value={retiring.reason}
                          placeholder="Reason" onChange={(event) => setRetiring({ ...retiring, reason: event.target.value })} />
                        <button type="button" className="spg-button" disabled={disabled || !retiring.reason.trim()}
                          onClick={async () => {
                            if (await run(`retire:${row.id}`, () => salesService.retireCompanyCapability(row.id, retiring.reason.trim()),
                              `${row.name} retired.`)) setRetiring({ id: "", reason: "" });
                          }}>Retire</button>
                        <button type="button" className="spg-button" onClick={() => setRetiring({ id: "", reason: "" })}>Cancel</button>
                      </span>
                    ) : (
                      <button type="button" className="spg-button" disabled={disabled} aria-label={`Retire ${row.name}`}
                        onClick={() => setRetiring({ id: row.id, reason: "" })}>
                        <XCircle size={15} aria-hidden="true" /> Retire
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

SalesCapabilityRegister.propTypes = {
  documents: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    title: PropTypes.string,
    version: PropTypes.number,
    status: PropTypes.string,
  })),
  showRetired: PropTypes.bool,
};
