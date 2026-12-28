import { useId, useState } from "react";
import PropTypes from "prop-types";

// Shared by Register Opportunity (manual) and Create opportunity from email.
const KIND_LABEL = {
  exact_open: "Same client and tender reference",
  retender_candidate: "Same tender, closed",
  related_other_client: "Same reference, another client",
  similar_name: "Similar name, same client",
};
const BLOCKING_KINDS = new Set(["exact_open", "email_certain"]);
export const MIN_OVERRIDE_REASON = 10;
const smallButtonClass =
  "rounded-md border border-blue-600 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-500";

export const hasBlockingMatch = (matches) =>
  matches.some((match) => BLOCKING_KINDS.has(match.kind));

export default function SalesPossibleDuplicates({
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
  const blocking = hasBlockingMatch(matches);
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
                  match.reason || KIND_LABEL[match.kind],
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
              {onRetender && match.kind === "retender_candidate" && (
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
      {previous && onRetender && (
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
SalesPossibleDuplicates.propTypes = {
  matches: PropTypes.array.isRequired,
  disabled: PropTypes.bool.isRequired,
  previous: PropTypes.object,
  onRetender: PropTypes.func,
  onOpen: PropTypes.func.isRequired,
  overrideReason: PropTypes.string.isRequired,
  onOverrideReason: PropTypes.func.isRequired,
};
SalesPossibleDuplicates.defaultProps = { previous: null, onRetender: null };
