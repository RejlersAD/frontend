import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { CheckCircle2, Loader2, Plus, Trash2, XCircle } from "lucide-react";
import salesService from "../../services/sales.service";
import "./SalesProposalRegister.css";
import "./SalesCompanyEvidenceLibrary.css";

// Approved commercial criteria: confidential limits compared with each tender's terms in
// Opportunity Analysis. Same draft -> approved -> retired workflow as the Company Evidence
// Library, behind the separate Commercial Criteria service. The API enforces every permission;
// the flags returned with the list only shape the controls.

const FIELDS = [
  "criterion",
  "accepted_values",
  "limit_value",
  "basis",
  "reason",
  "detail",
];
const errorText = (failure, fallback) => {
  if (failure?.response?.status === 403) {
    return "You do not have access to Commercial Criteria. Ask an administrator for the Commercial Criteria service.";
  }
  const data = failure?.response?.data || {};
  for (const field of FIELDS) {
    const value = Array.isArray(data[field]) ? data[field][0] : data[field];
    if (value) return String(value);
  }
  return fallback;
};

const STATUS = { draft: "Draft", approved: "Approved", retired: "Retired" };
const UNIT = { payment_period: "days", delay_penalty_cap: "%", retention: "%" };
const EMPTY_FORM = {
  criterion: "",
  accepted_values: "",
  limit_value: "",
  basis: "",
};
const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString() : "—";

const payload = (form) =>
  form.criterion === "contract_type"
    ? {
        criterion: form.criterion,
        basis: form.basis,
        accepted_values: form.accepted_values
          .split(/[\n,;]/)
          .map((value) => value.trim())
          .filter(Boolean),
      }
    : {
        criterion: form.criterion,
        basis: form.basis,
        limit_value: form.limit_value,
      };

export default function SalesCommercialCriteria() {
  const [state, setState] = useState({
    loading: true,
    criteria: [],
    options: [],
    permissions: {},
    error: "",
  });
  const [showRetired, setShowRetired] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState("");
  const [retiring, setRetiring] = useState({ id: "", reason: "" });

  const load = useCallback(async () => {
    try {
      const data = await salesService.getCommercialCriteria(showRetired);
      setState({
        loading: false,
        criteria: data.criteria || [],
        options: data.criterion_options || [],
        permissions: data.permissions || {},
        error: "",
      });
    } catch (failure) {
      setState((previous) => ({
        ...previous,
        loading: false,
        error: errorText(
          failure,
          "The commercial criteria could not be loaded.",
        ),
      }));
    }
  }, [showRetired]);

  useEffect(() => {
    load();
  }, [load]);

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
    const label =
      state.options.find((row) => row.code === form.criterion)?.label ||
      "Criterion";
    if (
      await run(
        "save",
        () => salesService.createCommercialCriterion(payload(form)),
        `${label} added as a draft. Approve it to use it in Opportunity Analysis.`,
      )
    )
      setForm(EMPTY_FORM);
  };

  const { permissions } = state;
  const disabled = Boolean(busy);
  const isContract = form.criterion === "contract_type";
  const unit = UNIT[form.criterion];

  return (
    <div className="spg-page cel-page">
      <header className="spg-page-header">
        <h1>Commercial Criteria</h1>
        <label className="cel-toggle">
          <input
            type="checkbox"
            checked={showRetired}
            onChange={(event) => setShowRetired(event.target.checked)}
          />
          Show retired versions
        </label>
      </header>
      <p className="cel-intro">
        Approved company limits for contract type, payment period, delay
        penalties and retention. Opportunity Analysis compares each
        tender&apos;s stated terms with the approved version: within, outside or
        unknown. A term outside the criteria is a concern for Sales Manager
        review, never an automatic NO-GO. These limits are confidential: only
        users of this service can see them.
      </p>

      {permissions.create && (
        <form
          className="cel-card cel-form"
          onSubmit={submit}
          aria-label="Add a commercial criterion"
        >
          <h2>Add a criterion or a new version</h2>
          <label>
            Criterion
            <select
              required
              value={form.criterion}
              disabled={disabled}
              onChange={(event) =>
                setForm({
                  ...EMPTY_FORM,
                  basis: form.basis,
                  criterion: event.target.value,
                })
              }
            >
              <option value="">Choose a criterion</option>
              {state.options.map((row) => (
                <option key={row.code} value={row.code}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          {isContract && (
            <label className="cel-wide">
              Accepted contract types (comma separated)
              <input
                required
                value={form.accepted_values}
                disabled={disabled}
                placeholder="Each wording a tender may use for an accepted contract type"
                onChange={(event) =>
                  setForm({ ...form, accepted_values: event.target.value })
                }
              />
            </label>
          )}
          {unit && (
            <label>
              Maximum ({unit})
              <input
                required
                type="number"
                min="0"
                max={unit === "days" ? 365 : 100}
                step={unit === "days" ? 1 : 0.01}
                value={form.limit_value}
                disabled={disabled}
                onChange={(event) =>
                  setForm({ ...form, limit_value: event.target.value })
                }
              />
            </label>
          )}
          <label className="cel-wide">
            Basis (policy or decision behind this limit)
            <textarea
              required
              rows={2}
              maxLength={1000}
              value={form.basis}
              disabled={disabled}
              onChange={(event) =>
                setForm({ ...form, basis: event.target.value })
              }
            />
          </label>
          <div className="cel-wide cel-actions">
            <button
              type="submit"
              className="spg-button spg-primary"
              disabled={disabled || !form.criterion}
            >
              {busy === "save" ? (
                <Loader2 size={15} className="cel-spin" aria-hidden="true" />
              ) : (
                <Plus size={15} aria-hidden="true" />
              )}
              Add as draft
            </button>
          </div>
        </form>
      )}

      <section className="cel-card" aria-label="Commercial criteria">
        {state.loading ? (
          <p className="cel-muted" role="status">
            Loading the criteria…
          </p>
        ) : state.error ? (
          <p className="cel-alert" role="alert">
            {state.error}
          </p>
        ) : !state.criteria.length ? (
          <p className="cel-muted">
            No commercial criteria yet. Every commercial term in Opportunity
            Analysis shows as unknown until a criterion is approved.
          </p>
        ) : (
          <div className="cel-table-wrap">
            <table className="cel-table">
              <thead>
                <tr>
                  <th scope="col">Criterion</th>
                  <th scope="col">Limit</th>
                  <th scope="col">Basis</th>
                  <th scope="col">Status</th>
                  <th scope="col">Approved</th>
                  <th scope="col">
                    <span className="cel-sr">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.criteria.map((row) => (
                  <tr
                    key={row.id}
                    className={row.status === "retired" ? "cel-retired" : ""}
                  >
                    <td>
                      <strong>{row.criterion_label}</strong>
                      <span className="cel-muted">version {row.version}</span>
                      {row.retire_reason && (
                        <span className="cel-muted">
                          Retired: {row.retire_reason}
                        </span>
                      )}
                    </td>
                    <td>{row.limit_text}</td>
                    <td>
                      <span className="cel-muted">{row.basis}</span>
                    </td>
                    <td>
                      <span className={`cel-badge cel-status-${row.status}`}>
                        {STATUS[row.status] || row.status}
                      </span>
                    </td>
                    <td>
                      {row.approved_at ? (
                        <span>
                          {formatDate(row.approved_at)}
                          <span className="cel-muted">{row.approved_by}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="cel-actions">
                      {row.status === "draft" && permissions.approve && (
                        <button
                          type="button"
                          className="spg-button spg-primary"
                          disabled={disabled}
                          aria-label={`Approve ${row.criterion_label} version ${row.version}`}
                          onClick={() =>
                            run(
                              `approve:${row.id}`,
                              () =>
                                salesService.approveCommercialCriterion(row.id),
                              `${row.criterion_label} version ${row.version} approved.`,
                            )
                          }
                        >
                          <CheckCircle2 size={15} aria-hidden="true" /> Approve
                        </button>
                      )}
                      {row.status === "draft" && permissions.delete && (
                        <button
                          type="button"
                          className="spg-button"
                          disabled={disabled}
                          aria-label={`Delete draft ${row.criterion_label} version ${row.version}`}
                          onClick={() =>
                            run(
                              `delete:${row.id}`,
                              () =>
                                salesService.deleteCommercialCriterion(row.id),
                              "Draft deleted.",
                            )
                          }
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      )}
                      {row.status === "approved" &&
                        permissions.approve &&
                        (retiring.id === row.id ? (
                          <span className="cel-retire">
                            <input
                              aria-label={`Reason for retiring ${row.criterion_label}`}
                              maxLength={500}
                              value={retiring.reason}
                              placeholder="Reason"
                              onChange={(event) =>
                                setRetiring({
                                  ...retiring,
                                  reason: event.target.value,
                                })
                              }
                            />
                            <button
                              type="button"
                              className="spg-button"
                              disabled={disabled || !retiring.reason.trim()}
                              onClick={async () => {
                                if (
                                  await run(
                                    `retire:${row.id}`,
                                    () =>
                                      salesService.retireCommercialCriterion(
                                        row.id,
                                        retiring.reason.trim(),
                                      ),
                                    `${row.criterion_label} retired.`,
                                  )
                                )
                                  setRetiring({ id: "", reason: "" });
                              }}
                            >
                              Retire
                            </button>
                            <button
                              type="button"
                              className="spg-button"
                              onClick={() =>
                                setRetiring({ id: "", reason: "" })
                              }
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="spg-button"
                            disabled={disabled}
                            aria-label={`Retire ${row.criterion_label}`}
                            onClick={() =>
                              setRetiring({ id: row.id, reason: "" })
                            }
                          >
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
    </div>
  );
}
