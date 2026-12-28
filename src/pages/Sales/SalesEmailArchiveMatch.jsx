import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import salesService from "../../services/sales.service";

// Existing opportunities this saved email may belong to. A certain match is
// usually linked automatically when the email arrives; this lets a person
// choose when RADAI is not certain.
export default function SalesEmailArchiveMatch({ intake, classification, disabled, onLinked }) {
  const [result, setResult] = useState({ loading: true, state: "none", matches: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    salesService
      .getEmailOpportunityMatches(intake.id)
      .then((data) => {
        if (active)
          setResult({
            loading: false,
            state: data?.state || "none",
            matches: Array.isArray(data?.matches) ? data.matches : [],
          });
      })
      .catch((error) => {
        if (!active) return;
        setResult({ loading: false, state: "none", matches: [] });
        setMessage(error?.response?.data?.detail || "Opportunity matching is unavailable. Refresh and retry.");
      });
    return () => {
      active = false;
    };
  }, [intake.id]);

  const link = async (match) => {
    setBusy(true);
    setMessage("");
    try {
      await salesService.linkEmailOpportunity(intake.id, {
        opportunity: match.id,
        source_token: intake.source_token,
        classification_code: classification,
        classification_confirmed: true,
      });
      onLinked();
    } catch (error) {
      setMessage(error?.response?.data?.detail || "The link could not be saved. Reload the email and review again.");
    } finally {
      setBusy(false);
    }
  };

  if (!result.loading && !result.matches.length && !message) return null;
  return (
    <section aria-label="Existing opportunity match" className="mb-3 rounded border border-slate-200 p-3 text-sm">
      <p className="font-semibold">Existing opportunity</p>
      {result.loading ? (
        <p role="status" className="mt-1 text-slate-600">Checking existing opportunities…</p>
      ) : (
        <>
          <p className="my-2 text-slate-600">
            {result.state === "certain"
              ? "This email belongs to the opportunity below. Link it instead of creating a new VF code."
              : "This email may belong to one of these opportunities. Choose the right one, or create a new opportunity."}
          </p>
          {!classification && result.matches.length > 0 && (
            <p className="mb-2 text-xs text-slate-600">Confirm the email classification to link it.</p>
          )}
          <ul className="space-y-2">
            {result.matches.map((match) => (
              <li key={match.id} className="flex min-w-0 flex-col gap-2 rounded border border-slate-100 p-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-slate-900">{match.deal_code} · {match.deal_name}</p>
                  <p className="break-words text-xs text-slate-600">
                    {[match.reason, match.client_name, match.stage_display, match.owner_name].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {match.can_open && (
                  <button type="button" className="shrink-0 rounded border px-3 py-1.5 text-xs font-semibold"
                    disabled={disabled || busy || !classification} onClick={() => link(match)}>
                    {busy ? "Linking…" : "Link to this opportunity"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {message && <p role="status" className="mt-2">{message}</p>}
    </section>
  );
}

SalesEmailArchiveMatch.propTypes = {
  intake: PropTypes.shape({ id: PropTypes.string.isRequired, source_token: PropTypes.string }).isRequired,
  classification: PropTypes.string,
  disabled: PropTypes.bool,
  onLinked: PropTypes.func.isRequired,
};
