import { decisionText } from '../../utils/salesDecisionTerminology.js';
import { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClockIcon,
  EnvelopeIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  TrophyIcon,
} from "@heroicons/react/24/outline";
import salesService from "../../services/sales.service";
import SalesMailboxConnectionDialog from "./SalesMailboxConnectionDialog";
import SalesOpportunityRegistrationDialog from "./SalesOpportunityRegistrationDialog";
import { opportunityTotalState } from "./salesOpportunityRegistration";

const PIPELINE = [
  ["qualified", "Qualified", "from-sky-200 to-sky-300 text-slate-900"],
  ["bid", "Go decision", "from-sky-300 to-blue-400 text-slate-900"],
  ["proposal", "Proposal", "from-blue-400 to-blue-500 text-white"],
  ["submitted", "Submitted", "from-blue-500 to-blue-700 text-white"],
  ["negotiation", "Negotiation", "from-blue-700 to-blue-900 text-white"],
];
const KPI_TONES = {
  blue: {
    card: "border-blue-200 bg-gradient-to-br from-white to-blue-50/70",
    icon: "bg-blue-100/80 text-blue-700",
    value: "text-blue-950",
  },
  violet: {
    card: "border-violet-200 bg-gradient-to-br from-white to-violet-50/70",
    icon: "bg-violet-100/80 text-violet-700",
    value: "text-violet-950",
  },
  emerald: {
    card: "border-emerald-200 bg-gradient-to-br from-white to-emerald-50/70",
    icon: "bg-emerald-100/80 text-emerald-700",
    value: "text-emerald-950",
  },
  rose: {
    card: "border-rose-200 bg-gradient-to-br from-white to-rose-50/80",
    icon: "bg-rose-100/80 text-rose-700",
    value: "text-rose-950",
  },
};
const list = (data) =>
  Array.isArray(data) ? data : (data?.results ?? data?.clients ?? []);
const dueDays = (value) =>
  value
    ? Math.ceil((new Date(`${value}T23:59:59`) - new Date()) / 86400000)
    : null;
const dateLabel = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "Not set";
const dueLabel = (due) => {
  if (due === null) return "—";
  if (due < 0) return `${-due}d overdue`;
  if (due === 0) return "Today";
  return due === 1 ? "1 day" : `${due} days`;
};
const SEVERITY_PILL = {
  High: "bg-rose-50 text-rose-700 ring-rose-200",
  Medium: "bg-amber-50 text-amber-800 ring-amber-200",
};

// "4 of 4 unpriced": opportunities in the total that have no estimated value yet.
function UnpricedBadge({ total }) {
  if (!total.unpriced) return null;
  return (
    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
      {total.unpriced} of {total.count} unpriced
    </span>
  );
}
UnpricedBadge.propTypes = {
  total: PropTypes.shape({ unpriced: PropTypes.number, count: PropTypes.number }).isRequired,
};

function Panel({ title, action, children }) {
  return (
    <section className="flex flex-col rounded-md border border-slate-200 bg-white">
      <header className="flex min-h-12 items-center justify-between px-5 py-3">
        <h2 className="text-base font-bold text-[#102a47]">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
function Initials({ name }) {
  const value = String(name || "Unassigned")
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
      {value}
    </span>
  );
}
Panel.propTypes = {
  title: PropTypes.string.isRequired,
  action: PropTypes.node,
  children: PropTypes.node.isRequired,
};
Panel.defaultProps = { action: null };
Initials.propTypes = { name: PropTypes.string };
Initials.defaultProps = { name: "Unassigned" };

export default function EnterpriseSalesWorkspace() {
  const navigate = useNavigate();
  const [opportunities, setOpportunities] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [modal, setModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mailboxDialogOpen, setMailboxDialogOpen] = useState(() =>
    new URLSearchParams(window.location.search).has("outlook"),
  );
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [deals, proposals] = await Promise.all([
        salesService.getDeals({ page_size: 500 }),
        salesService.getQuotes({ page_size: 500 }),
      ]);
      setOpportunities(list(deals));
      setQuotes(list(proposals));
    } catch (requestError) {
      setError(
        requestError?.response?.data?.detail ||
          "Sales records could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const quoteByDeal = useMemo(
    () => new Map(quotes.map((quote) => [String(quote.deal), quote])),
    [quotes],
  );
  const active = opportunities.filter((row) =>
    ["lead", "qualified", "proposal", "negotiation", "award_pending"].includes(
      row.stage,
    ),
  );
  const weightedOf = (row) => row.weighted_value;
  const weighted = opportunityTotalState(active, weightedOf);
  const proposalDue = active.filter((row) => {
    const days = dueDays(row.submission_due_date);
    return days !== null && days >= 0 && days <= 7;
  }).length;
  const quarter = Math.floor(new Date().getMonth() / 3);
  const wins = opportunities
    .filter((row) => {
      const closed = row.actual_close_date && new Date(row.actual_close_date);
      return (
        ["awarded", "converted"].includes(row.stage) &&
        closed &&
        closed.getFullYear() === new Date().getFullYear() &&
        Math.floor(closed.getMonth() / 3) === quarter
      );
    });

  const exceptions = useMemo(() => {
    const result = [];
    opportunities.forEach((row) => {
      const due = dueDays(row.submission_due_date);
      const base = { row, due, owner: row.owner_name || "Unassigned" };
      if (
        due !== null &&
        due <= 3 &&
        ["qualified", "proposal"].includes(row.stage)
      )
        result.push({
          ...base,
          issue: "Tender deadline approaching",
          severity: due <= 1 ? "High" : "Medium",
          action: "Review",
        });
      if (row.stage === "qualified" && row.bid_decision === "pending")
        result.push({
          ...base,
          issue: "Go/No-Go decision overdue",
          severity: due !== null && due < 0 ? "High" : "Medium",
          action: "Decide",
        });
      if (row.stage === "proposal" && !quoteByDeal.has(String(row.id)))
        result.push({
          ...base,
          issue: "Engineering estimate missing",
          severity: "Medium",
          action: "Add estimate",
        });
      if (row.stage === "award_pending")
        result.push({
          ...base,
          issue: "Award approval pending",
          severity: "High",
          action: "Review",
        });
    });
    return result.sort((a, b) => (a.due ?? 999) - (b.due ?? 999));
  }, [opportunities, quoteByDeal]);
  // The table shows the three most urgent, which keeps this card level with the Weighted pipeline card;
  // the footer and the at-risk count cover every item.
  const shownExceptions = exceptions.slice(0, 3);
  const atRisk = exceptions.filter((item) => item.severity === "High").length;
  const winsTotal = opportunityTotalState(wins, (row) => row.award_value ?? row.actual_value);
  const [selectedStage, setSelectedStage] = useState(null);

  const stages = PIPELINE.map(([id, label, classes]) => {
    const rows = opportunities.filter((row) => {
      const quote = quoteByDeal.get(String(row.id));
      if (id === "qualified")
        return row.stage === "qualified" && row.bid_decision !== "pending";
      if (id === "bid")
        return row.stage === "qualified" && row.bid_decision === "pending";
      if (id === "proposal")
        return (
          row.stage === "proposal" &&
          (!quote ||
            [
              "draft",
              "scope_development",
              "estimation",
              "internal_review",
              "approval",
              "ready_to_submit",
            ].includes(quote.status))
        );
      if (id === "submitted")
        return (
          row.stage === "proposal" &&
          ["submitted", "sent", "viewed"].includes(quote?.status)
        );
      return row.stage === "negotiation";
    });
    return {
      id,
      label,
      classes,
      rows,
      total: opportunityTotalState(rows, weightedOf),
    };
  });
  const selected = stages.find((stage) => stage.id === selectedStage) || null;
  const deadlines = active
    .filter((row) => row.submission_due_date)
    .sort((a, b) => a.submission_due_date.localeCompare(b.submission_due_date))
    .slice(0, 4);
  const showScope = deadlines.some((row) => row.scope_type);
  const statuses = [
    [
      "In preparation",
      quotes.filter((row) =>
        ["draft", "scope_development", "estimation"].includes(row.status),
      ).length,
      ClockIcon,
      "text-blue-600",
    ],
    [
      "Internal approval",
      quotes.filter((row) =>
        ["internal_review", "approval", "ready_to_submit"].includes(row.status),
      ).length,
      ExclamationTriangleIcon,
      "text-amber-500",
    ],
    [
      "Submitted",
      quotes.filter((row) => ["submitted", "sent"].includes(row.status)).length,
      CheckCircleIcon,
      "text-emerald-600",
    ],
    [
      "Clarification",
      quotes.filter((row) =>
        ["clarification", "negotiation"].includes(row.status),
      ).length,
      ArrowRightIcon,
      "text-slate-700",
    ],
    [
      "Award decision",
      opportunities.filter((row) => row.stage === "award_pending").length,
      TrophyIcon,
      "text-amber-500",
    ],
  ];

  const exportCsv = () => {
    const safe = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const body = opportunities.map((row) =>
      [
        row.deal_code,
        row.deal_name,
        row.client_name,
        row.stage,
        row.estimated_value,
        row.currency,
        row.submission_due_date,
        row.owner_name,
      ]
        .map(safe)
        .join(","),
    );
    const url = URL.createObjectURL(
      new Blob(
        [
          [
            "Opportunity,Title,Client,Stage,Value,Currency,Deadline,Owner",
            ...body,
          ].join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sales-opportunities.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-full bg-slate-100 text-slate-950">
      <main className="min-w-0">
        <div className="space-y-4 p-5">
          <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#102a47]">
                Sales &amp; Proposals
              </h1>
              <p className="text-sm text-slate-600">
                Manage consulting opportunities, tenders, proposals and project
                handovers
              </p>
            </div>
            <div className="flex flex-wrap gap-2 lg:justify-end">
              <button
                type="button"
                onClick={() => navigate("/sales/email-intake")}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#102a47] hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <EnvelopeIcon className="h-4 w-4 text-blue-700" />
                Email intake
              </button>
              <button
                type="button"
                onClick={() => setMailboxDialogOpen(true)}
                className="inline-flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <EnvelopeIcon className="h-4 w-4" />
                Connect Outlook
              </button>
              <button
                onClick={load}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
              >
                <ArrowPathIcon
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
              <button
                onClick={exportCsv}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                Export
              </button>
              <button
                onClick={() => setModal(true)}
                className="inline-flex items-center gap-2 rounded-md bg-[#f04b2f] px-5 py-2 text-sm font-semibold text-white hover:bg-[#d83f26] focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
              >
                <PlusIcon className="h-5 w-5" />
                New opportunity
              </button>
            </div>
          </header>
          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              [
                ChartBarIcon,
                "Weighted pipeline",
                weighted.short || weighted.value,
                `${active.length} active opportunities`,
                "blue",
                "/sales/opportunities",
                weighted,
              ],
              [
                CalendarDaysIcon,
                "Proposals due",
                proposalDue,
                "Next 7 days",
                "violet",
                "/sales/proposals",
              ],
              [
                TrophyIcon,
                "Expected wins",
                winsTotal.short || winsTotal.value,
                winsTotal.state === "empty" ? "No wins this quarter" : "This quarter",
                "emerald",
                "/sales/opportunities",
                winsTotal,
              ],
              [
                ExclamationTriangleIcon,
                "At-risk opportunities",
                atRisk,
                "Action required",
                "rose",
                "/sales/opportunities",
              ],
            ].map(([Icon, label, value, hint, tone, path, total]) => (
              <button
                type="button"
                key={label}
                onClick={() => navigate(path)}
                className={`flex min-h-24 gap-4 rounded-xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${KPI_TONES[tone].card}`}
              >
                <span
                  className={`h-fit rounded-lg p-2.5 ${KPI_TONES[tone].icon}`}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {label}
                  </p>
                  <p
                    className={`mt-1 truncate text-2xl font-bold tabular-nums ${KPI_TONES[tone].value}`}
                    title={String(total?.value ?? value)}
                  >
                    {value}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    {hint}
                    {total && <UnpricedBadge total={total} />}
                  </p>
                </div>
              </button>
            ))}
          </section>

          <div className="grid gap-3 xl:grid-cols-[1.05fr_.95fr]">
            <Panel
              title="Requires attention"
              action={
                <button
                  onClick={() => navigate("/sales/opportunities")}
                  className="text-xs font-semibold text-blue-600 underline"
                >
                  View all
                </button>
              }
            >
              <div className="flex flex-1 flex-col gap-3 px-5 pb-5">
                <table className="w-full table-fixed text-sm">
                  <colgroup>
                    <col />
                    <col className="w-9 2xl:w-44" />
                    <col className="w-[5.25rem]" />
                    <col className="w-[4.25rem]" />
                    <col className="w-[5.75rem]" />
                  </colgroup>
                  <thead className="border-b border-slate-200 text-left text-slate-500">
                    <tr>
                      <th className="truncate py-2 pr-3 font-semibold">Client / Project</th>
                      <th className="relative pr-2 font-semibold">
                        <span className="sr-only 2xl:not-sr-only">Owner</span>
                      </th>
                      <th className="whitespace-nowrap pr-2 font-semibold">Due</th>
                      <th className="whitespace-nowrap pr-2 font-semibold">Severity</th>
                      <th className="relative whitespace-nowrap font-semibold">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {shownExceptions.map((item, index) => (
                      // The whole row opens the record; the action button is its keyboard-reachable control.
                      <tr
                        key={`${item.row.id}-${index}`}
                        onClick={() => navigate(`/sales/opportunities?record=${item.row.id}`)}
                        className="cursor-pointer align-middle transition-colors hover:bg-slate-50"
                      >
                        <td className="py-2 pr-3">
                          <span className="flex min-w-0 items-center gap-2">
                            <b className="max-w-[50%] shrink-0 truncate" title={item.row.client_name}>{item.row.client_name}</b>
                            <span
                              title={item.issue}
                              className="inline-flex min-w-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200"
                            >
                              <ExclamationTriangleIcon
                                aria-hidden="true"
                                className={`h-3 w-3 shrink-0 ${item.severity === "High" ? "text-rose-600" : "text-amber-500"}`}
                              />
                              <span className="min-w-0 truncate">{item.issue}</span>
                            </span>
                          </span>
                          <small className="block truncate text-slate-500" title={item.row.deal_name}>
                            {item.row.deal_name}
                          </small>
                        </td>
                        <td className="relative pr-2" title={item.owner}>
                          <span className="flex min-w-0 items-center gap-2">
                            <Initials name={item.owner} />
                            <span className="sr-only 2xl:not-sr-only 2xl:truncate">{item.owner}</span>
                          </span>
                        </td>
                        <td className={`whitespace-nowrap pr-2 text-[13px] tabular-nums ${item.due !== null && item.due <= 1 ? "font-semibold text-rose-600" : ""}`}>
                          {dueLabel(item.due)}
                        </td>
                        <td className="whitespace-nowrap pr-2">
                          <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${SEVERITY_PILL[item.severity] || SEVERITY_PILL.Medium}`}>
                            {item.severity}
                          </span>
                        </td>
                        <td className="whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation(); // the row would open the same record a second time
                              navigate(`/sales/opportunities?record=${item.row.id}`);
                            }}
                            aria-label={`${item.action}: ${item.issue}, ${item.row.client_name || ""}`}
                            className="rounded border border-slate-300 bg-white px-1.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            {item.action}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!shownExceptions.length && (
                      <tr>
                        <td
                          colSpan="5"
                          className="py-8 text-center text-slate-500"
                        >
                          No governed exceptions require attention.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {exceptions.length > 0 && (
                  <div className="mt-auto flex items-center justify-between gap-3 rounded-sm bg-slate-50 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block font-semibold text-[#102a47]">
                        {exceptions.length} open {exceptions.length === 1 ? "item" : "items"}
                      </span>
                      <small className="text-slate-500">
                        Showing {shownExceptions.length} of {exceptions.length}
                      </small>
                    </span>
                    <span className="flex shrink-0 gap-2">
                      {[
                        ["High", atRisk],
                        ["Medium", exceptions.length - atRisk],
                      ]
                        .filter(([, count]) => count > 0)
                        .map(([severity, count]) => (
                        <span
                          key={severity}
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset ${SEVERITY_PILL[severity]}`}
                        >
                          {count} {severity}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
              </div>
            </Panel>
            <Panel title="Weighted pipeline">
              <div className="flex flex-1 flex-col px-5 pb-5">
                <div className="flex overflow-hidden rounded-sm" role="group" aria-label="Filter the pipeline by stage">
                  {stages.map((stage, index) => (
                    <button
                      type="button"
                      key={stage.id}
                      aria-pressed={selectedStage === stage.id}
                      onClick={() => setSelectedStage((current) => (current === stage.id ? null : stage.id))}
                      style={{
                        clipPath:
                          index === 0
                            ? "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)"
                            : index === stages.length - 1
                              ? "polygon(0 0, 100% 0, 100% 100%, 0 100%, 12px 50%)"
                              : "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%, 12px 50%)",
                      }}
                      className={`min-w-0 flex-1 bg-gradient-to-r px-2 py-3 text-center text-[13px] font-semibold leading-tight 2xl:px-3 2xl:text-sm transition-opacity hover:brightness-105 focus:outline-none focus-visible:underline focus-visible:brightness-110 ${index ? "-ml-2 pl-5" : ""} ${selected && selected.id !== stage.id ? "opacity-50" : ""} ${stage.classes}`}
                    >
                      {stage.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-5">
                  {stages.map((stage) => (
                    <button
                      type="button"
                      key={stage.id}
                      onClick={() => setSelectedStage((current) => (current === stage.id ? null : stage.id))}
                      aria-label={`${stage.label}: ${stage.total.value}, ${stage.rows.length} opportunities`}
                      className={`min-h-[3.75rem] min-w-0 rounded-sm px-1 py-2.5 text-left transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${selectedStage === stage.id ? "bg-blue-50/70" : ""}`}
                    >
                      <span className="block truncate text-base font-bold tabular-nums text-[#102a47]" title={stage.total.value}>
                        {stage.total.short || stage.total.value}
                      </span>
                      <span className="block truncate text-[13px] tabular-nums text-slate-500">
                        {stage.rows.length} opps
                        {stage.total.unpriced > 0 && stage.total.state !== "unpriced" && (
                          <span className="text-amber-700"> · {stage.total.unpriced} unpriced</span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex min-h-[5.25rem] flex-1 flex-col justify-center rounded-sm bg-slate-50 px-4 py-3 text-sm">
                  {selected ? (
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-[#102a47]">
                          {selected.label}
                          <span className="font-normal text-slate-500"> · {selected.rows.length} opportunities · </span>
                          <span className="tabular-nums">{selected.total.value}</span>
                        </p>
                        <span className="flex shrink-0 items-center gap-3 text-xs font-semibold">
                          <button type="button" onClick={() => navigate("/sales/opportunities")} className="text-blue-600 underline">
                            View in register
                          </button>
                          <button type="button" onClick={() => setSelectedStage(null)} className="text-slate-500 hover:text-slate-800">
                            Clear
                          </button>
                        </span>
                      </div>
                      {selected.rows.length ? (
                        <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                          {selected.rows.slice(0, 4).map((row) => (
                            <li key={row.id} className="min-w-0">
                              <button
                                type="button"
                                onClick={() => navigate(`/sales/opportunities?record=${row.id}`)}
                                title={`${row.client_name || ""} — ${row.deal_name || ""}`}
                                className="block w-full truncate text-left text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                              >
                                <b className="font-semibold">{row.client_name}</b>
                                <span className="text-slate-600"> · {row.deal_name}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-slate-500">No opportunities in this stage.</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <span>
                        <span className="block font-semibold text-[#102a47]">Total weighted pipeline</span>
                        <small className="text-slate-500">{active.length} active opportunities</small>
                      </span>
                      <span className="flex min-w-0 flex-col items-end gap-1 border-l border-slate-200 pl-4">
                        <b className="truncate text-xl tabular-nums text-[#102a47]" title={weighted.value}>
                          {weighted.value}
                        </b>
                        <UnpricedBadge total={weighted} />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </Panel>
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.35fr_.65fr]">
            <Panel
              title="Upcoming proposal deadlines"
              action={
                <button
                  onClick={() => navigate("/sales/proposals")}
                  className="text-xs font-semibold text-blue-600 underline"
                >
                  View all
                </button>
              }
            >
              <div className="px-5 pb-4">
                <table className="w-full table-fixed text-sm">
                  <colgroup>
                    <col />
                    <col className="w-32 2xl:w-44" />
                    {showScope && <col className="w-28" />}
                    <col className="w-28" />
                    <col className="w-9 2xl:w-48" />
                    <col className="w-32 2xl:w-36" />
                  </colgroup>
                  <thead className="border-b border-slate-200 text-left text-slate-500">
                    <tr>
                      <th className="truncate py-2 pr-3 font-semibold">Opportunity</th>
                      <th className="truncate pr-3 font-semibold">Client</th>
                      {showScope && <th className="truncate pr-3 font-semibold">Scope</th>}
                      <th className="whitespace-nowrap pr-3 font-semibold">Deadline</th>
                      <th className="relative pr-3 font-semibold">
                        <span className="sr-only 2xl:not-sr-only">Owner</span>
                      </th>
                      <th className="whitespace-nowrap font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {deadlines.map((row) => (
                      // Same as Requires attention: the row opens the record, the name is the keyboard control.
                      <tr
                        key={row.id}
                        onClick={() => navigate(`/sales/opportunities?record=${row.id}`)}
                        className="cursor-pointer align-middle transition-colors hover:bg-slate-50"
                      >
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            title={row.deal_name}
                            onClick={(event) => {
                              event.stopPropagation(); // the row would open the same record a second time
                              navigate(`/sales/opportunities?record=${row.id}`);
                            }}
                            className="block w-full truncate rounded-sm text-left font-medium text-slate-900 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                          >
                            {row.deal_name}
                          </button>
                        </td>
                        <td className="truncate pr-3" title={row.client_name}>{row.client_name}</td>
                        {showScope && (
                          <td className="truncate pr-3 capitalize">
                            {row.scope_type?.replaceAll("_", " ") || "—"}
                          </td>
                        )}
                        <td className="whitespace-nowrap pr-3 tabular-nums">{dateLabel(row.submission_due_date)}</td>
                        <td className="relative pr-3" title={row.owner_name || "Unassigned"}>
                          <span className="flex min-w-0 items-center gap-2">
                            <Initials name={row.owner_name} />
                            <span className="sr-only 2xl:not-sr-only 2xl:truncate">{row.owner_name || "Unassigned"}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          <span className="flex min-w-0 items-center gap-1">
                            <ClockIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-blue-600" />
                            <span className="truncate">
                              {row.stage === "proposal"
                                ? "In preparation"
                                : row.stage === "lead" ? "Open" : decisionText(row.stage_display)}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))}
                    {!deadlines.length && (
                      <tr>
                        <td
                          colSpan={showScope ? 6 : 5}
                          className="py-8 text-center text-slate-500"
                        >
                          No upcoming proposal deadlines.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel title="Proposal status">
              <div className="divide-y divide-slate-200 px-5 pb-3">
                {statuses.map(([label, count, Icon, color]) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 py-2 text-sm"
                  >
                    <Icon className={`h-5 w-5 ${color}`} />
                    <span>{label}</span>
                    <b className="ml-auto">{count}</b>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
          <nav
            aria-label="Sales quick links"
            className="flex flex-wrap items-center border-y border-slate-200 bg-slate-50/70 px-2 text-sm"
          >
            <span className="mr-2 flex min-h-10 items-center gap-2 px-3 text-xs font-bold uppercase tracking-wide text-slate-600">
              <BriefcaseIcon className="h-4 w-4 text-slate-500" />
              Quick links
            </span>
            {[
              ["View all opportunities", "opportunities"],
              ["Proposals", "proposals"],
              ["Clients", "clients"],
              ["Framework agreements", "frameworks"],
              ["Forecasts", "forecasts"],
              ["Email intake", "email-intake"],
            ].map(([label, id]) => (
              <button
                key={id}
                onClick={() => navigate(`/sales/${id}`)}
                className="flex min-h-10 min-w-36 flex-1 items-center justify-center gap-1 border-l border-slate-200 px-3 font-semibold text-blue-700 transition-colors hover:bg-blue-50 hover:text-blue-900 focus:outline-none focus-visible:bg-blue-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
              >
                {label}
                <ChevronRightIcon className="h-4 w-4" />
              </button>
            ))}
          </nav>
        </div>
      </main>
      {modal && <SalesOpportunityRegistrationDialog onClose={() => setModal(false)} onCreated={(record) => { setModal(false); navigate(`/sales/opportunities?record=${encodeURIComponent(record.id)}`); }} />}
      <SalesMailboxConnectionDialog
        open={mailboxDialogOpen}
        onClose={() => setMailboxDialogOpen(false)}
      />
    </div>
  );
}

