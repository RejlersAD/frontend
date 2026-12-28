import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import salesService from "../../services/sales.service";
import SalesEmailOpportunityForm from "./SalesEmailOpportunityForm";
import useSalesEmailClients from "./useSalesEmailClients";
import {
  OPEN_EMAIL_STATUSES,
  businessDate,
  emailSourcePath,
  openEmailSources,
  registrationFields,
} from "./salesOpportunityRegistration";

const records = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];

function RegistrationEmailSource({ disabled, onUse }) {
  const headingId = useId();
  const selectId = useId();
  const [emails, setEmails] = useState([]);
  const [choice, setChoice] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all(
      OPEN_EMAIL_STATUSES.map((status) =>
        salesService.getEmailIntakes({
          status,
          page_size: 50,
          ordering: "-received_at",
        }),
      ),
    )
      .then((pages) => {
        if (active) setEmails(openEmailSources(pages.flatMap(records)));
      })
      .catch(() => {
        /* No email access or no saved emails: manual registration stays available. */
      });
    return () => {
      active = false;
    };
  }, []);
  if (!emails.length) return null;
  return (
    <section
      aria-labelledby={headingId}
      className="mb-4 rounded-lg border border-blue-100 bg-blue-50/60 p-3"
    >
      <h3 id={headingId} className="text-sm font-semibold text-[#102a47]">
        From an email
      </h3>
      <p className="mt-0.5 text-xs leading-5 text-slate-600">
        Start from a saved email so the proposal deadline, client and scope
        are filled in from it. You confirm the email type first.
      </p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <label htmlFor={selectId} className="sr-only">
          Saved email
        </label>
        <select
          id={selectId}
          value={choice}
          disabled={disabled}
          onChange={(event) => setChoice(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">Select a saved email</option>
          {emails.map((email) => (
            <option key={email.id} value={email.id}>
              {[
                email.subject || "(no subject)",
                email.sender_name || email.sender_email,
                businessDate(email.received_at),
              ]
                .filter(Boolean)
                .join(" · ")}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={disabled || !choice}
          onClick={() => onUse(choice)}
          className="rounded-md border border-blue-600 bg-white px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-500"
        >
          Use this email
        </button>
      </div>
    </section>
  );
}
RegistrationEmailSource.propTypes = {
  disabled: PropTypes.bool.isRequired,
  onUse: PropTypes.func.isRequired,
};

const DUPLICATE_KIND_LABEL = {
  exact_open: "Same client and tender reference",
  retender_candidate: "Same tender, closed",
  related_other_client: "Same reference, another client",
  similar_name: "Similar name, same client",
};
const MIN_OVERRIDE_REASON = 10;
const smallButtonClass =
  "rounded-md border border-blue-600 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-500";

export function PossibleDuplicates({
  matches,
  disabled,
  previous,
  onRetender,
  onOpen,
  overrideReason,
  onOverrideReason,
}) {
  const headingId = useId();
  const reasonId = useId();
  const [confirming, setConfirming] = useState(false);
  if (!matches.length && !previous) return null;
  const blocking = matches.some((match) => match.kind === "exact_open");
  return (
    <section
      aria-labelledby={headingId}
      className={`mb-4 rounded-lg border p-3 ${blocking ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"}`}
    >
      <h3 id={headingId} className="text-sm font-semibold text-[#102a47]">
        {blocking
          ? "This tender may already be registered"
          : "Related opportunities"}
      </h3>
      <p className="mt-0.5 text-xs leading-5 text-slate-600">
        {blocking
          ? "Open the existing opportunity, or confirm this is a different one and give a reason."
          : "Check these before a new VF code is created."}
      </p>
      <ul className="mt-2 space-y-2">
        {matches.map((match) => (
          <li
            key={match.id}
            className="flex min-w-0 flex-col gap-2 rounded-md bg-white p-2 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="break-words font-semibold text-slate-900">
                {match.deal_code} · {match.deal_name}
              </p>
              <p className="break-words text-slate-600">
                {[
                  DUPLICATE_KIND_LABEL[match.kind],
                  match.client_name,
                  match.client_reference,
                  match.stage_display,
                  match.owner_name,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {match.can_open && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onOpen(match)}
                  className={smallButtonClass}
                >
                  Open
                </button>
              )}
              {match.kind === "retender_candidate" && (
                <button
                  type="button"
                  disabled={disabled || previous?.id === match.id}
                  onClick={() => onRetender(match)}
                  className={smallButtonClass}
                >
                  {previous?.id === match.id
                    ? "Re-tender selected"
                    : "Register as re-tender"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {previous && (
        <p className="mt-2 text-xs text-slate-700">
          Will be registered as a re-tender of {previous.deal_code}.{" "}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRetender(null)}
            className="font-semibold text-blue-700 underline"
          >
            Undo
          </button>
        </p>
      )}
      {blocking &&
        (confirming || overrideReason ? (
          <div className="mt-3 text-xs font-semibold text-slate-700">
            <label htmlFor={reasonId}>
              Why is this a different opportunity?
            </label>
            <textarea
              id={reasonId}
              value={overrideReason}
              disabled={disabled}
              maxLength={500}
              rows={2}
              onChange={(event) => onOverrideReason(event.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
            <span className="block font-normal text-slate-600">
              At least {MIN_OVERRIDE_REASON} characters. Saved in the
              opportunity history.
            </span>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setConfirming(true)}
            className={`${smallButtonClass} mt-3`}
          >
            This is a different opportunity
          </button>
        ))}
    </section>
  );
}
PossibleDuplicates.propTypes = {
  matches: PropTypes.array.isRequired,
  disabled: PropTypes.bool.isRequired,
  previous: PropTypes.object,
  onRetender: PropTypes.func.isRequired,
  onOpen: PropTypes.func.isRequired,
  overrideReason: PropTypes.string.isRequired,
  onOverrideReason: PropTypes.func.isRequired,
};
PossibleDuplicates.defaultProps = { previous: null };

export default function SalesOpportunityRegistrationDialog({
  onClose,
  onCreated,
}) {
  const navigate = useNavigate();
  const clients = useSalesEmailClients();
  const [clientChoice, setClientChoice] = useState("");
  const [state, setState] = useState({
    saving: false,
    error: "",
    fieldErrors: {},
  });
  const [frameworks, setFrameworks] = useState([]);
  const inFlight = useRef(false);
  const requestId = useRef(null);
  if (!requestId.current) requestId.current = crypto.randomUUID();
  const panelRef = useRef(null);
  const [lookup, setLookup] = useState({ client_reference: "", deal_name: "" });
  const [duplicates, setDuplicates] = useState([]);
  const [previous, setPrevious] = useState(null);
  const [overrideReason, setOverrideReason] = useState("");
  const knownClient = clients.records.some(
    (client) => client.id === clientChoice,
  )
    ? clientChoice
    : "";
  const onFormInput = (event) => {
    const { elements } = event.currentTarget;
    const next = {
      client_reference: elements.namedItem("client_reference")?.value || "",
      deal_name: elements.namedItem("deal_name")?.value || "",
    };
    setLookup((current) =>
      current.client_reference === next.client_reference &&
      current.deal_name === next.deal_name
        ? current
        : next,
    );
  };
  useEffect(() => {
    const reference = lookup.client_reference.trim();
    const name = lookup.deal_name.trim();
    if (!/\d/.test(reference) && (!knownClient || name.length < 6)) {
      setDuplicates((current) => (current.length ? [] : current));
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      salesService
        .getPossibleDuplicates(
          {
            ...(knownClient ? { client: knownClient } : {}),
            client_reference: reference,
            deal_name: name,
          },
          { signal: controller.signal },
        )
        .then((data) =>
          setDuplicates(Array.isArray(data?.matches) ? data.matches : []),
        )
        .catch(() => {
          /* Advisory only: the server checks again when saving. */
        });
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [knownClient, lookup]);
  useEffect(() => {
    setPrevious((current) =>
      current &&
      duplicates.some(
        (match) =>
          match.id === current.id && match.kind === "retender_candidate",
      )
        ? current
        : null,
    );
  }, [duplicates]);
  const showDuplicates = (message) => {
    setState({ saving: false, fieldErrors: {}, error: message });
    requestAnimationFrame(() => {
      const form = panelRef.current?.closest("form");
      if (form) form.scrollTop = 0;
    });
  };
  const duplicateMessage =
    "This tender may already be registered. Open the existing opportunity, or confirm this is a different one and give a reason.";
  useEffect(() => {
    let active = true;
    salesService
      .getFrameworks({ status: "active", page_size: 500 })
      .then((data) => {
        if (active)
          setFrameworks(Array.isArray(data) ? data : data?.results || []);
      })
      .catch(() => {
        /* Frameworks are optional; registration remains available. */
      });
    return () => {
      active = false;
    };
  }, []);
  const submit = async (event) => {
    event.preventDefault();
    if (
      inFlight.current ||
      clients.loading ||
      clients.error ||
      !clients.records.some((client) => client.id === clientChoice)
    )
      return;
    const form = new FormData(event.currentTarget);
    const reason = overrideReason.trim();
    if (
      duplicates.some((match) => match.kind === "exact_open") &&
      reason.length < MIN_OVERRIDE_REASON
    ) {
      showDuplicates(duplicateMessage);
      return;
    }
    inFlight.current = true;
    setState({ saving: true, error: "", fieldErrors: {} });
    try {
      const record = await salesService.createDeal({
        ...registrationFields(form),
        registration_request_id: requestId.current,
        deal_name: form.get("deal_name"),
        client: clientChoice,
        client_reference: form.get("client_reference"),
        description: form.get("description"),
        scope_type: form.get("scope_type") || "",
        framework: form.get("framework") || null,
        estimated_hours: form.get("estimated_hours") || null,
        project_duration_months: form.get("project_duration_months") || null,
        ...(previous ? { previous_opportunity: previous.id } : {}),
        ...(reason ? { duplicate_override_reason: reason } : {}),
      });
      onCreated(record);
    } catch (error) {
      const data = error?.response?.data;
      if (
        error?.response?.status === 409 &&
        data?.code === "opportunity_may_exist"
      ) {
        setDuplicates(Array.isArray(data.matches) ? data.matches : []);
        showDuplicates(data.detail || duplicateMessage);
        return;
      }
      const fieldErrors = Object.fromEntries(
        Object.entries(data || {})
          .filter(
            ([, value]) =>
              typeof value === "string" ||
              (Array.isArray(value) && typeof value[0] === "string"),
          )
          .map(([key, value]) => [
            key,
            Array.isArray(value) ? value[0] : value,
          ]),
      );
      setState({
        saving: false,
        fieldErrors,
        error:
          error?.response?.status === 409
            ? "This registration changed or was already saved with different details. Your entries are retained; review the existing opportunity before retrying."
            : data?.detail ||
              "Opportunity could not be registered. Your entries are retained; review the details and retry.",
      });
    } finally {
      inFlight.current = false;
    }
  };
  return (
    <SalesEmailOpportunityForm
      manual
      onFormInput={onFormInput}
      reviewPanel={
        <>
          <div ref={panelRef}>
            <PossibleDuplicates
              matches={duplicates}
              disabled={state.saving}
              previous={previous}
              onRetender={setPrevious}
              onOpen={(match) => {
                onClose();
                navigate(
                  `/sales/opportunities?record=${encodeURIComponent(match.id)}`,
                );
              }}
              overrideReason={overrideReason}
              onOverrideReason={setOverrideReason}
            />
          </div>
          <RegistrationEmailSource
            disabled={state.saving}
            onUse={(id) => {
              onClose();
              navigate(emailSourcePath(id));
            }}
          />
        </>
      }
      clients={clients.records}
      clientChoice={clientChoice}
      onClientChange={setClientChoice}
      onSubmit={submit}
      onClose={onClose}
      submitting={state.saving}
      error={state.error}
      fieldErrors={state.fieldErrors}
      loadingClients={clients.loading}
      clientError={clients.error}
      onRetryClients={clients.load}
      frameworks={frameworks}
    />
  );
}
SalesOpportunityRegistrationDialog.propTypes = {
  onClose: PropTypes.func.isRequired,
  onCreated: PropTypes.func.isRequired,
};

