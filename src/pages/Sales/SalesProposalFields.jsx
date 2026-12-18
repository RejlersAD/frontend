import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { BadgeCheck, Search, X } from "lucide-react";
import salesService from "../../services/sales.service";

// Open "[Insert …]" fields of a submission-order Technical Proposal: fill them (people from the
// Employee Master Data, company data suggestions, or by hand) and Finalize. The server checks
// every value, permission and blocker; this panel only collects and shows them.

const KIND_LABEL = {
  person: "Person",
  company: "Company data",
  iso: "ISO certificate",
  software: "Software",
  manual: "Manual entry",
  signature: "Stored CEO signature",
  finalize: "Filled at Finalize",
};

const firstMessage = (failure, fallback) => {
  const data = failure?.response?.data;
  const first = (value) => (Array.isArray(value) ? value[0] : value);
  return first(data?.detail) || first(data?.values) || first(data?.person) || first(data?.q)
    || first(data?.value) || first(data?.issue_date) || first(data?.expected_version) || fallback;
};

function PersonPicker({ quoteId, group, disabled, onChoose }) {
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState([]);
  const [message, setMessage] = useState("");
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (text) => {
    setQuery(text);
    clearTimeout(timer.current);
    if (text.trim().length < 2) {
      setPeople([]);
      setMessage("");
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const result = await salesService.searchTechnicalProposalFieldPeople(quoteId, text.trim());
        setPeople(result.people || []);
        setMessage(result.people?.length ? "" : "No one in the Employee Master Data you can see matches.");
      } catch (failure) {
        setPeople([]);
        setMessage(firstMessage(failure, "People could not be searched."));
      }
    }, 300);
  };

  const inputId = `person-${group}`;
  return (
    <div className="spf-person">
      <label htmlFor={inputId}>
        <Search size={14} aria-hidden="true" /> Choose a person (fills this group&apos;s name, position, work email,
        office telephone and fax together)
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        disabled={disabled}
        placeholder="Type at least 2 letters of the name"
        onChange={(event) => search(event.target.value)}
      />
      {message && <p className="ssp-muted" role="status">{message}</p>}
      {people.length > 0 && (
        <ul className="spf-people">
          {people.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                className="spg-button"
                disabled={disabled}
                onClick={() => onChoose(group, person)}
              >
                {person.name}
                {person.position ? ` · ${person.position}` : ""}
                {person.email ? ` · ${person.email}` : ""}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

PersonPicker.propTypes = {
  quoteId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  group: PropTypes.string.isRequired,
  disabled: PropTypes.bool.isRequired,
  onChoose: PropTypes.func.isRequired,
};

export default function SalesProposalFields({ quoteId, version = null, disabled = false, onQueued, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [values, setValues] = useState({});
  const [openItems, setOpenItems] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await salesService.getTechnicalProposalFields(quoteId));
      setValues({});
    } catch (failure) {
      setError(firstMessage(failure, "The fields could not be loaded."));
    }
  }, [quoteId]);

  useEffect(() => {
    load();
  }, [load, version]);

  const sections = useMemo(() => {
    const groups = new Map();
    for (const field of data?.fields || []) {
      const key = field.section_key;
      if (!groups.has(key)) groups.set(key, { key, number: field.number, title: field.section, fields: [] });
      groups.get(key).fields.push(field);
    }
    return [...groups.values()];
  }, [data]);

  const entered = Object.entries(values).filter(([, value]) => value.trim());
  const locked = disabled || Boolean(busy);
  const fillable = (data?.fields || []).filter((field) => field.fillable).length;

  const queue = async (name, request, after) => {
    setBusy(name);
    setError("");
    try {
      const result = await request();
      after?.(result);
    } catch (failure) {
      const items = failure?.response?.data?.open_items;
      if (Array.isArray(items)) setOpenItems(items);
      setError(firstMessage(failure, "The change could not be made."));
    } finally {
      setBusy("");
    }
  };

  const fill = () =>
    queue("fill", () =>
      salesService.fillTechnicalProposalFields(quoteId, {
        expected_version: data.version,
        reason: `Filled ${entered.length} field${entered.length === 1 ? "" : "s"}`,
        values: entered.map(([id, value]) => ({ id, value })),
      }), (result) => {
      setValues({});
      onQueued(result.job);
    });

  const choosePerson = (group, person) =>
    queue("person", () =>
      salesService.fillTechnicalProposalFields(quoteId, {
        expected_version: data.version,
        reason: `Filled from ${person.name} (Employee Master Data)`,
        person: { employee_id: person.id, group },
      }), (result) => onQueued(result.job));

  const finalize = () =>
    queue("finalize", () =>
      salesService.finalizeTechnicalProposal(quoteId, {
        expected_version: data.version,
        reason: "Finalized for submission",
      }), (result) => {
      setOpenItems(null);
      onQueued(result.job);
    });

  const issue = data?.issue || { stage: "draft" };
  const stage = issue.stage === "final" ? `Rev. ${issue.revision} · issued ${issue.date}` : "Draft";

  return (
    <section className="ssp-card spf-panel" aria-label="Proposal fields">
      <header className="spf-head">
        <div>
          <h4>Fields and Finalize</h4>
          <p className="ssp-muted">
            {data
              ? `${stage} · ${data.fields.length} open field${data.fields.length === 1 ? "" : "s"} (${fillable} to fill here) · `
                + `${data.missing?.length || 0} upload${data.missing?.length === 1 ? "" : "s"} missing · `
                + `${data.open_forms?.length || 0} client form${data.open_forms?.length === 1 ? "" : "s"} open`
              : "Loading…"}
          </p>
        </div>
        <div className="ssp-actions">
          <button type="button" className="spg-button spg-primary" disabled={locked || !entered.length} onClick={fill}>
            {busy === "fill" ? "Saving…"
              : entered.length ? `Fill ${entered.length} field${entered.length === 1 ? "" : "s"}` : "Fill fields"}
          </button>
          <button
            type="button"
            className="spg-button"
            disabled={locked || !data}
            onClick={finalize}
            title="Adds the stamp and issue date and changes Draft to Rev. N; refused while anything else is open"
          >
            <BadgeCheck size={15} aria-hidden="true" />
            {busy === "finalize" ? "Checking…" : "Finalize"}
          </button>
          <button type="button" className="spg-icon-button" aria-label="Close the fields panel" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </header>

      {error && <div className="ssp-alert ssp-alert-error" role="alert">{error}</div>}
      {openItems?.length > 0 && (
        <details className="spf-open" open>
          <summary>{openItems.length} item{openItems.length === 1 ? "" : "s"} still open</summary>
          <ul>
            {openItems.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </details>
      )}
      {data && !data.fields.length && <p className="ssp-muted">No open fields.</p>}

      {sections.map((section) => {
        const pickers = new Set();
        return (
          <details key={section.key} className="spf-section">
            <summary>
              {section.number ? `${section.number} ` : ""}
              {section.title}
              <span className="ssp-tag">{section.fields.length}</span>
            </summary>
            {section.fields.map((field) => {
              const showPicker = field.kind === "person" && !pickers.has(field.group);
              if (showPicker) pickers.add(field.group);
              const inputId = `field-${field.id}`;
              const listId = `${inputId}-suggestions`;
              return (
                <div key={field.id} className="spf-field">
                  {showPicker && (
                    <PersonPicker quoteId={quoteId} group={field.group} disabled={locked} onChoose={choosePerson} />
                  )}
                  <label htmlFor={inputId}>
                    <span>{field.label}</span>
                    {field.context && field.context !== field.label && <small>{field.context}</small>}
                    <span className={`ssp-tag ${field.fillable ? "" : "ssp-tag-check"}`}>{KIND_LABEL[field.kind] || field.kind}</span>
                  </label>
                  {field.fillable ? (
                    <>
                      <input
                        id={inputId}
                        type="text"
                        maxLength={500}
                        disabled={locked}
                        list={field.suggestions?.length ? listId : undefined}
                        value={values[field.id] || ""}
                        placeholder={field.suggestions?.[0]?.value ? `e.g. ${field.suggestions[0].value}` : "Enter the value"}
                        onChange={(event) => setValues((current) => ({ ...current, [field.id]: event.target.value }))}
                      />
                      {field.suggestions?.length > 0 && (
                        <>
                          <datalist id={listId}>
                            {field.suggestions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                          </datalist>
                          <div className="spf-suggestions">
                            {field.suggestions.map((item) => (
                              <button
                                key={item.value}
                                type="button"
                                className="spg-button"
                                disabled={locked}
                                title={`${item.label} (${item.source})`}
                                onClick={() => setValues((current) => ({ ...current, [field.id]: item.value }))}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  ) : (
                    <p className="ssp-muted">
                      {field.kind === "signature"
                        ? "Placed from the signature stored in RADAI on every build."
                        : "Filled when the proposal is finalized."}
                    </p>
                  )}
                </div>
              );
            })}
          </details>
        );
      })}
    </section>
  );
}

SalesProposalFields.propTypes = {
  quoteId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  version: PropTypes.number,
  disabled: PropTypes.bool,
  onQueued: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
