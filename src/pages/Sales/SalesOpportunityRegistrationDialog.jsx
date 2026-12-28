import { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import salesService from "../../services/sales.service";
import SalesEmailOpportunityForm from "./SalesEmailOpportunityForm";
import SalesPossibleDuplicates, {
  MIN_OVERRIDE_REASON,
  hasBlockingMatch,
} from "./SalesPossibleDuplicates";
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
      hasBlockingMatch(duplicates) &&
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
            <SalesPossibleDuplicates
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

