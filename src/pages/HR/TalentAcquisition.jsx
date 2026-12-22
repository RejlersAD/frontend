import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { fetchCurrentUser } from "../../store/slices/rbacSlice";
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  BriefcaseIcon,
  ChartBarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DocumentTextIcon,
  EllipsisVerticalIcon,
  EnvelopeIcon,
  EyeIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  PlusIcon,
  AcademicCapIcon,
  TableCellsIcon,
  TrashIcon,
  UserGroupIcon,
  UserIcon,
  UserPlusIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { talentAcquisitionService as service } from "../../services/talentAcquisition.service";
import "./TalentAcquisition.css";
import CandidateSubmissionReview from "./CandidateSubmissionReview";
import Modal from "./TalentDialog";
import TalentDeleteDialog, { canDeleteOpening, canDeleteRecruitment } from "./TalentDeleteDialog";

const stages = [
  "Invited",
  "Applied",
  "Interview",
  "Selected",
  "Pending docs",
  "Rejected",
];
// "Hired" is set only by Convert to Employee, so it is shown but never picked by hand.
const HIRED = "Hired";
const blank = {
  name: "",
  email: "",
  position: "",
  department: "",
  status: "Applied",
  mobile: "",
  nationality: "",
  education: "",
  experience: "",
  skills: "",
  interview_notes: "",
  interview_outcome: "",
};
const errorText = (error) => {
  if (error?.response?.status === 403)
    return "HR permission is required to access this recruitment register.";
  const data = error?.response?.data;
  return (
    data?.detail ||
    (data && typeof data === "object"
      ? Object.entries(data)
          .map(
            ([key, value]) =>
              `${key}: ${Array.isArray(value) ? value.join(" ") : String(value)}`,
          )
          .join(" · ")
      : "") ||
    error?.message ||
    "Unable to load recruitment records. Please retry."
  );
};
const initials = (name) =>
  String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
const tone = (status) => status.toLowerCase().replaceAll(" ", "-");
const dateText = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// What a recruiter does next at each stage. Statuses also move on their own: sending a CV form
// sets Invited, a submitted CV sets Applied, a "Suitable" interview outcome sets Selected,
// sending the pre-onboarding form sets Pending docs and Convert to Employee sets Hired.
const NEXT_STEPS = {
  Invited: "Waiting for the candidate to submit the CV form. Resend the link from Candidate forms if needed.",
  Applied: "Review the CV, then set the status to Interview when an interview is arranged.",
  Interview: "Record the interview outcome (Edit candidate). \"Suitable\" moves the candidate to Selected.",
  Selected: "Send the pre-onboarding form from Candidate forms, or click Convert to Employee.",
  "Pending docs": "Waiting for the pre-onboarding form. Verify it in Candidate forms, then Convert to Employee.",
  Hired: "Converted to an employee. Onboarding continues in Employee Lifecycle.",
  Rejected: "No further action. Change the status if the candidate is reconsidered.",
};

function NextStep({ candidate }) {
  // For a Pending docs candidate, conversion is only allowed once the pre-onboarding form is verified.
  const text = candidate.status === "Pending docs" && candidate.conversion?.allowed
    ? "Pre-onboarding form verified. Click Convert to Employee."
    : NEXT_STEPS[candidate.status];
  if (!text) return null;
  return (
    <div className="ta-next-step" role="note">
      <strong>Next step</strong>
      <span>{text}</span>
    </div>
  );
}

NextStep.propTypes = { candidate: PropTypes.object.isRequired };

const longDate = (value) => (value ? dateText(value) : "Not set");

function OpeningDetail({ job, saving, onBack, onToggle, onOpenCandidate, onAddCandidate, onDelete }) {
  const request = job.request_details;
  const people = job.candidates || [];
  const byStatus = people.reduce((totals, person) => ({ ...totals, [person.status]: (totals[person.status] || 0) + 1 }), {});
  return (
    <div className="ta-opening-detail">
      <button type="button" className="ta-link-button" onClick={onBack}>
        <ChevronLeftIcon /> All positions
      </button>
      <header>
        <div>
          <h3>{job.title}</h3>
          <p>{job.department || "Department not assigned"}{job.location ? ` · ${job.location}` : ""}</p>
        </div>
        <span className={`ta-badge ${job.is_open ? "ta-selected" : "ta-rejected"}`}>{job.is_open ? "Open" : "Closed"}</span>
      </header>
      <dl className="ta-opening-facts">
        <div><dt>Headcount</dt><dd>{job.positions || 1}</dd></div>
        <div><dt>Hiring manager</dt><dd>{job.hiring_manager || "Not set"}</dd></div>
        <div><dt>Target join date</dt><dd>{longDate(job.target_join_date)}</dd></div>
        <div><dt>Source</dt><dd>{request ? `Man power request ${request.reference}` : "Added by HR"}</dd></div>
        {request && <div><dt>Requested by</dt><dd>{request.requested_by || "Unknown"} · {longDate(request.requested_at)}</dd></div>}
        {request && <div><dt>Fully approved</dt><dd>{longDate(request.approved_at)}</dd></div>}
        {request?.proposed_salary && <div><dt>Proposed salary</dt><dd>{request.proposed_salary}</dd></div>}
        {request?.reason && <div><dt>Reason</dt><dd>{[request.reason, request.reason_detail].filter(Boolean).join(" – ")}</dd></div>}
        {request?.named_candidate && <div><dt>Named candidate</dt><dd>{request.named_candidate}</dd></div>}
      </dl>
      {request?.justification && (
        <section>
          <h4>Justification</h4>
          <p className="ta-notes">{request.justification}</p>
        </section>
      )}
      {request && (
        <section>
          <h4>Approvals</h4>
          <ol className="ta-approval-trail">
            {request.approvals.map((stage, index) => (
              <li key={`${stage.label}-${index}`} className={`ta-approval-${stage.status}`}>
                <strong>{stage.label}</strong>
                <span>
                  {stage.approver || "No approver"} · {stage.status === "approved" ? "Approved" : stage.status === "rejected" ? "Not approved" : "Pending"}
                  {stage.decided_at ? ` · ${longDate(stage.decided_at)}` : ""}
                </span>
                {stage.comment && <small>“{stage.comment}”</small>}
              </li>
            ))}
          </ol>
          <a className="ta-link-button" href={`/requisition-approvals/${request.id}`}>Open the full request</a>
        </section>
      )}
      <section>
        <h4>Candidates for this position ({people.length})</h4>
        {people.length ? (
          <>
            <p className="ta-help">
              {Object.entries(byStatus).map(([status, total]) => `${total} ${status}`).join(" · ")}
            </p>
            <ul className="ta-opening-candidates">
              {people.map((person) => (
                <li key={person.id}>
                  <button type="button" onClick={() => onOpenCandidate(person.id)}>{person.name}</button>
                  <span className={`ta-badge ta-${tone(person.status)}`}>{person.status}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="ta-help">No candidates yet. Add one, or share an application link from Candidate forms.</p>
        )}
      </section>
      <div className="ta-modal-footer">
        {onDelete && (
          <button type="button" className="ta-button ta-danger-outline" disabled={saving} onClick={onDelete}>
            <TrashIcon /> Delete position
          </button>
        )}
        {job.source !== "rejlers_careers" && (
          <button type="button" className="ta-button" disabled={saving} onClick={onToggle}>
            {job.is_open ? "Close position" : "Reopen position"}
          </button>
        )}
        <button type="button" className="ta-button ta-primary" disabled={!job.is_open} onClick={onAddCandidate}>
          <PlusIcon /> Add candidate
        </button>
      </div>
    </div>
  );
}

OpeningDetail.propTypes = {
  job: PropTypes.object.isRequired,
  saving: PropTypes.bool,
  onBack: PropTypes.func.isRequired,
  onToggle: PropTypes.func.isRequired,
  onOpenCandidate: PropTypes.func.isRequired,
  onAddCandidate: PropTypes.func.isRequired,
  onDelete: PropTypes.func,
};

function Avatar({ name, candidateId, photo, large = false }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl("");
    if (!photo?.id || !candidateId) return;
    let active = true, objectUrl;
    service.candidatePhoto(candidateId).then(blob => {
      if (active) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); }
    }).catch(() => {});
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [candidateId, photo?.id]);
  return (
    <span
      className={`ta-avatar${large ? " ta-avatar-large" : ""}`}
      aria-hidden="true"
    >
      {url ? <img src={url} alt="" onError={() => setUrl("")} /> : initials(name)}
    </span>
  );
}
Avatar.propTypes = { name: PropTypes.string, candidateId: PropTypes.number, photo: PropTypes.object, large: PropTypes.bool };

function Section({ title, icon: Icon, children }) {
  return (
    <section className="ta-detail-section">
      <h3>
        <Icon />
        {title}
      </h3>
      {children}
    </section>
  );
}
Section.propTypes = {
  title: PropTypes.string.isRequired,
  icon: PropTypes.elementType.isRequired,
  children: PropTypes.node,
};

export default function TalentAcquisition() {
  const [candidates, setCandidates] = useState([]);
  const [openings, setOpenings] = useState([]);
  const [openJobId, setOpenJobId] = useState(null);
  const [addingPosition, setAddingPosition] = useState(false);
  const [pendingRequests, setPendingRequests] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const detailBodyRef = useRef(null);
  useEffect(() => {
    if (detailBodyRef.current) detailBodyRef.current.scrollTop = 0;
  }, [selectedId]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("");
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [page, setPage] = useState(1);
  const [columns, setColumns] = useState({ position: true, status: true });
  const [columnMenu, setColumnMenu] = useState(false);
  const [rowMenu, setRowMenu] = useState(null);
  const [modal, setModal] = useState(null);
  const [draft, setDraft] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [documentPreview, setDocumentPreview] = useState(null);
  const [documentError, setDocumentError] = useState("");
  const [documentBusy, setDocumentBusy] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const rbacUser = useSelector((state) => state.rbac?.currentUser);
  useEffect(() => {
    if (!rbacUser) dispatch(fetchCurrentUser());
  }, [dispatch, rbacUser]);
  const canDelete = canDeleteRecruitment(rbacUser);
  const askDelete = (kind, item) => {
    setRowMenu(null);
    setNotice("");
    setDeleting({ kind, item });
  };
  const deleted = ({ kind, item }) => {
    setDeleting(null);
    if (kind === "candidate") {
      setCandidates((previous) => previous.filter((candidate) => candidate.id !== item.id));
      setSelectedId((previous) => (previous === item.id ? null : previous));
      setNotice(`${item.name} was deleted.`);
    } else {
      setOpenings((previous) => previous.filter((job) => job.id !== item.id));
    }
  };
  useEffect(() => () => {
    if (documentPreview?.url) URL.revokeObjectURL(documentPreview.url);
  }, [documentPreview]);
  const openDocument = async (file, preview = false) => {
    setDocumentBusy(file.id); setDocumentError("");
    try {
      const blob = await service.formAttachment(file.invitation, file.id);
      const url = URL.createObjectURL(blob);
      if (preview) { setDocumentPreview({url, name: file.name, contentType: file.content_type}); setModal("document-preview"); }
      else { const anchor = document.createElement("a"); anchor.href = url; anchor.download = file.name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch (failure) { setDocumentError(errorText(failure)); }
    finally { setDocumentBusy(null); }
  };
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [people, jobs] = await Promise.all([
        service.candidates(),
        service.openings(),
      ]);
      setCandidates(people);
      setOpenings(jobs);
      setLoaded(true);
      setSelectedId((previous) =>
        people.some((person) => person.id === previous)
          ? previous
          : (people.find((person) => person.status === "Selected") || people[0])
              ?.id || null,
      );
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const selected = candidates.find((candidate) => candidate.id === selectedId);
  const openJob = openings.find((job) => job.id === openJobId) || null;
  // /hr/talent-acquisition?opening=<id> (from the HR Help Desk) opens that position straight away.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedOpening = Number(searchParams.get("opening")) || null;
  // Open Jobs come from approved Man Power requests and positions HR adds by hand.
  // Careers-website positions keep syncing in the background but are not shown or counted here.
  const jobs = useMemo(
    () => openings.filter((job) => job.source !== "rejlers_careers"),
    [openings],
  );
  const options = (key) =>
    [
      ...new Set(candidates.map((candidate) => candidate[key]).filter(Boolean)),
    ].sort();
  const filtered = useMemo(
    () =>
      candidates.filter(
        (candidate) =>
          `${candidate.name} ${candidate.email} ${candidate.position}`
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (!position || candidate.position === position) &&
          (!status || candidate.status === status) &&
          (!department || candidate.department === department),
      ),
    [candidates, query, position, status, department],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 7));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * 7, currentPage * 7);
  const metrics = [
    {
      label: "Open Jobs",
      count: jobs.filter((job) => job.is_open).length,
      icon: BriefcaseIcon,
      action: () => {
        setDraft({ title: "", department: "", is_open: true });
        setSaveError("");
        setOpenJobId(null);
        setAddingPosition(false);
        setPendingRequests(null);
        setModal("openings");
        service
          .pendingRequests()
          .then(setPendingRequests)
          .catch(() => setPendingRequests([]));
      },
    },
    { label: "Invited", stage: "Invited", icon: EnvelopeIcon },
    { label: "Applied", stage: "Applied", icon: DocumentTextIcon },
    { label: "Interview", stage: "Interview", icon: ChartBarIcon },
    { label: "Selected", stage: "Selected", icon: UserGroupIcon },
    { label: "Pending Docs", stage: "Pending docs", icon: AcademicCapIcon },
    { label: "Hired", stage: "Hired", icon: UserPlusIcon },
  ];
  useEffect(() => {
    if (!loaded || !requestedOpening) return;
    if (openings.some((job) => job.id === requestedOpening)) {
      metrics[0].action();
      setOpenJobId(requestedOpening);
    }
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, requestedOpening]);
  // Convert to Employee opens the Create Employee wizard, filled from the candidate.
  const [convertTarget, setConvertTarget] = useState(null);
  const [convertBusy, setConvertBusy] = useState(false);
  const [convertError, setConvertError] = useState("");
  const startEmployee = (candidate) =>
    navigate(`/hr/onboarding?tab=create&candidate=${candidate.id}`);
  // Ready candidates go straight to the employee wizard; others get a one-click "mark Selected" step.
  const convert = (candidate) => {
    if (candidate.conversion?.allowed) return startEmployee(candidate);
    setConvertError("");
    setConvertTarget(candidate);
  };
  const selectAndConvert = async () => {
    setConvertBusy(true);
    setConvertError("");
    try {
      await service.saveCandidate({ status: "Selected" }, convertTarget.id);
      startEmployee(convertTarget);
    } catch (error) {
      const body = error.response?.data;
      setConvertError(
        body?.status?.[0] ||
          body?.detail ||
          "The candidate could not be marked as Selected. Please try again.",
      );
      setConvertBusy(false);
    }
  };
  const openEmployee = (employee) =>
    navigate(`/hr/onboarding?tab=onboarding&user_id=${employee.user_id}`);
  const edit = (candidate) => {
    setDraft(
      candidate
        ? Object.fromEntries(
            Object.keys(blank).map((key) => [
              key,
              candidate[key] || blank[key],
            ]),
          )
        : { ...blank },
    );
    setEditingId(candidate?.id || null);
    setSaveError("");
    setRowMenu(null);
    setModal("candidate");
  };
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      if (modal === "candidate") {
        const saved = await service.saveCandidate(draft, editingId);
        setCandidates((previous) =>
          editingId
            ? previous.map((candidate) =>
                candidate.id === saved.id ? saved : candidate,
              )
            : [saved, ...previous],
        );
        setSelectedId(saved.id);
        setPage(1);
        setQuery("");
        setPosition("");
        setStatus("");
        setDepartment("");
        setModal(null);
      } else {
        const saved = await service.saveOpening(draft);
        setOpenings((previous) => [...previous, saved]);
        setDraft({ title: "", department: "", is_open: true });
      }
    } catch (failure) {
      setSaveError(errorText(failure));
    } finally {
      setSaving(false);
    }
  };
  const toggleOpening = async (job) => {
    setSaving(true);
    setSaveError("");
    try {
      const saved = await service.saveOpening(
        { is_open: !job.is_open },
        job.id,
      );
      setOpenings((previous) =>
        previous.map((item) => (item.id === saved.id ? saved : item)),
      );
    } catch (failure) {
      setSaveError(errorText(failure));
    } finally {
      setSaving(false);
    }
  };
  const filter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };
  return (
    <div
      className="talent-acquisition"
      data-table-typography="preserve"
      aria-busy={loading}
    >
      <header className="ta-heading">
        <h1>Talent Acquisition</h1>
        <div className="ta-actions">
          <button
            className="ta-button ta-primary"
            onClick={() => edit()}
            disabled={!loaded || loading}
          >
            <PlusIcon />
            New Candidate
          </button>
        </div>
      </header>
      {notice && <div role="status" className="ta-notice">{notice}</div>}
      {error && <div role="alert" className="ta-error">{error} 
        <button className="ta-button" disabled={loading} onClick={load}>Retry</button></div>}
      <section className="ta-metrics" aria-label="Recruitment summary">
        {metrics.map(({ label, stage, count, icon: Icon, action }) => (
          <button
            key={label}
            className={`ta-metric${stage && status === stage ? " ta-metric-active" : ""}`}
            disabled={!loaded || loading}
            aria-pressed={stage ? status === stage : undefined}
            title={stage ? (status === stage ? "Show all candidates" : `Show only ${label} candidates`) : "Open positions and requests"}
            onClick={
              action ||
              (() => {
                // Clicking the active tile again clears the filter.
                setStatus((current) => (current === stage ? "" : stage));
                setPage(1);
              })
            }
          >
            <span className="ta-metric-icon">
              <Icon />
            </span>
            <span>
              <span className="ta-metric-label">{label}</span>
              <strong>
                {loaded
                  ? (count ??
                    candidates.filter((candidate) => candidate.status === stage)
                      .length)
                  : "—"}
              </strong>
            </span>
          </button>
        ))}
      </section>
      <div className={`ta-workspace${selected ? "" : " ta-without-selection"}`}>
        <section className="ta-register" aria-label="Candidate list">
          <header className="ta-register-heading">
            <h2>
              Candidate List <span>({filtered.length})</span>
            </h2>
            {status && (
              <button
                type="button"
                className="ta-filter-chip"
                onClick={() => {
                  setStatus("");
                  setPage(1);
                }}
                aria-label={`Showing ${status} candidates. Clear filter`}
              >
                {status} <XMarkIcon aria-hidden="true" />
              </button>
            )}
            <label className="ta-search ta-list-search">
              <MagnifyingGlassIcon aria-hidden="true" />
              <input type="search" aria-label="Search candidates" placeholder="Search candidates..." value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
            </label>
            <div className="ta-column-wrap">
              <button
                className="ta-button ta-columns"
                aria-expanded={columnMenu}
                onClick={() => setColumnMenu((value) => !value)}
              >
                <TableCellsIcon />
                Columns
                <ChevronDownIcon />
              </button>
              {columnMenu && (
                <div className="ta-column-menu">
                  {Object.keys(columns).map((key) => (
                    <label key={key}>
                      <input
                        type="checkbox"
                        checked={columns[key]}
                        onChange={() =>
                          setColumns((previous) => ({
                            ...previous,
                            [key]: !previous[key],
                          }))
                        }
                      />
                      {key[0].toUpperCase() + key.slice(1)}
                    </label>
                  ))}
                  <button onClick={() => setColumnMenu(false)}>Done</button>
                </div>
              )}
            </div>
          </header>
          <div className="ta-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  {columns.position && <th>Position</th>}
                  {columns.status && <th>Status</th>}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((candidate) => (
                  <tr
                    key={candidate.id}
                    className={
                      selectedId === candidate.id ? "ta-row-selected" : ""
                    }
                  >
                    <td>
                      <button
                        className="ta-person"
                        onClick={() => setSelectedId(candidate.id)}
                        aria-label={`View ${candidate.name}`}
                        aria-pressed={selectedId === candidate.id}
                      >
                        <Avatar name={candidate.name} candidateId={candidate.id} photo={candidate.photo} />
                        <span>
                          <strong>{candidate.name}</strong>
                          <small>{candidate.email}</small>
                        </span>
                      </button>
                    </td>
                    {columns.position && <td>{candidate.position}</td>}
                    {columns.status && (
                      <td>
                        <span
                          className={`ta-badge ta-${tone(candidate.status)}`}
                        >
                          {candidate.status}
                        </span>
                      </td>
                    )}
                    <td>
                      <div className="ta-row-actions">
                        <button onClick={() => setSelectedId(candidate.id)}>
                          View
                        </button>
                        <button
                          onClick={() =>
                            candidate.status === "Selected" &&
                            !candidate.conversion?.employee
                              ? convert(candidate)
                              : edit(candidate)
                          }
                        >
                          {candidate.status === "Selected" &&
                          !candidate.conversion?.employee
                            ? "Convert"
                            : "Edit"}
                        </button>
                        <div className="ta-row-menu-wrap">
                          <button
                            className="ta-icon-button"
                            aria-label={`More actions for ${candidate.name}`}
                            aria-expanded={rowMenu === candidate.id}
                            onClick={() =>
                              setRowMenu(
                                rowMenu === candidate.id ? null : candidate.id,
                              )
                            }
                          >
                            <EllipsisVerticalIcon />
                          </button>
                          {rowMenu === candidate.id && (
                            <div className="ta-row-menu">
                              <button onClick={() => edit(candidate)}>
                                Edit candidate
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedId(candidate.id);
                                  setModal("form-review");
                                  setRowMenu(null);
                                }}
                              >
                                Review submitted forms
                              </button>
                              {canDelete && (
                                <button
                                  className="ta-menu-danger"
                                  onClick={() => askDelete("candidate", candidate)}
                                >
                                  Delete candidate
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td
                      className="ta-empty"
                      colSpan={
                        2 + Number(columns.position) + Number(columns.status)
                      }
                    >
                      <UserGroupIcon />
                      <strong>
                        {loading
                          ? "Loading candidates…"
                          : error && !loaded
                            ? "Candidate register unavailable"
                            : candidates.length
                              ? "No matching candidates"
                              : "Your candidate register is ready"}
                      </strong>
                      <p>
                        {!loading &&
                          !error &&
                          (candidates.length
                            ? "Try a different search or filter."
                            : "Add your first candidate to begin recruitment.")}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="ta-pagination">
            <span>
              {filtered.length
                ? `${(currentPage - 1) * 7 + 1} – ${Math.min(currentPage * 7, filtered.length)}`
                : "0"}{" "}
              of {filtered.length} candidates
            </span>
            <nav aria-label="Candidate pagination">
              <button
                className="ta-page-arrow"
                aria-label="Previous page"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeftIcon />
              </button>
              {Array.from({ length: pages }, (_, index) => index + 1)
                .filter(
                  (number) =>
                    number === 1 ||
                    number === pages ||
                    Math.abs(number - currentPage) <= 1,
                )
                .map((number, index, visible) => (
                  <span key={number}>
                    {index > 0 && number - visible[index - 1] > 1 && (
                      <span className="ta-ellipsis">…</span>
                    )}
                    <button
                      aria-current={currentPage === number ? "page" : undefined}
                      onClick={() => setPage(number)}
                    >
                      {number}
                    </button>
                  </span>
                ))}
              <button
                className="ta-page-arrow"
                aria-label="Next page"
                disabled={currentPage === pages}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRightIcon />
              </button>
            </nav>
          </footer>
        </section>
        {selected && (
          <aside
            className="ta-detail"
            aria-label={`Candidate details: ${selected.name}`}
          >
            <header className="ta-detail-heading">
              <Avatar name={selected.name} candidateId={selected.id} photo={selected.photo} large />
              <div>
                <h2>{selected.name}</h2>
                <p>{selected.position || selected.cv_details?.current_position || "General application"}</p>
                <span className={`ta-badge ta-${tone(selected.status)}`}>
                  {selected.status}
                </span>
                <p className="ta-reference">Ref: {selected.reference}</p>
              </div>
              <button
                className="ta-icon-button ta-close"
                aria-label="Close candidate details"
                onClick={() => setSelectedId(null)}
              >
                <XMarkIcon />
              </button>
            </header>
            <div className="ta-detail-body" ref={detailBodyRef} tabIndex={0} role="region" aria-label="Candidate information">
              <div className="ta-detail-left">
                <NextStep candidate={selected} />
                <Section title="Personal Information" icon={UserIcon}>
                  <dl>
                    {[
                      ["Full Name", selected.name],
                      ["Position Applied", selected.position],
                      ["Nationality", selected.nationality],
                      ...(selected.cv_details?.current_position ? [["Current Position", selected.cv_details.current_position]] : []),
                      ...(selected.cv_details?.current_department ? [["Current Department", selected.cv_details.current_department]] : []),
                      ...(selected.cv_details?.birth_year ? [["Year of Birth", selected.cv_details.birth_year]] : []),
                      ["Email", selected.email],
                      ["Mobile", selected.mobile],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value || "Not provided"}</dd>
                      </div>
                    ))}
                  </dl>
                </Section>
                <Section title="Education" icon={AcademicCapIcon}>
                  <p>{selected.education || "Not provided"}</p>
                </Section>
                <Section title="Experience" icon={BriefcaseIcon}>
                  <p>{selected.experience || "Not provided"}</p>
                </Section>
                {!!selected.cv_details?.languages?.length && <Section title="Languages" icon={AcademicCapIcon}><p>{selected.cv_details.languages.map(row => [row.language, row.proficiency].filter(Boolean).join(" · ")).join("\n")}</p></Section>}
                {selected.cv_details?.achievements && <Section title="Key Achievements" icon={ChartBarIcon}><p>{selected.cv_details.achievements}</p></Section>}
                {selected.cv_details?.certifications && <Section title="Certifications" icon={AcademicCapIcon}><p>{selected.cv_details.certifications}</p></Section>}
                <Section title="Skills" icon={ChartBarIcon}>
                  <div className="ta-skills">
                    {selected.skills ? (
                      selected.skills
                        .split(",")
                        .map((skill) => skill.trim())
                        .filter(Boolean)
                        .map((skill, index) => (
                          <span key={`${skill}-${index}`}>{skill}</span>
                        ))
                    ) : (
                      <p>Not provided</p>
                    )}
                  </div>
                </Section>
              </div>
              <div className="ta-detail-right">
                <Section title="Documents" icon={DocumentTextIcon}>
                  {selected.documents?.length ? <div className="ta-documents">{selected.documents.map(file => <div className="ta-document" key={file.id}>
                    <DocumentTextIcon /><div><strong>{file.name}</strong><small>{file.kind === "photo" ? "Professional photo" : "Submitted CV"} · {Math.ceil(file.size / 1024)} KB</small></div>
                    {(file.content_type === "application/pdf" || file.content_type?.startsWith("image/")) && <button className="ta-icon-button" aria-label={`Preview ${file.name}`} disabled={documentBusy === file.id} onClick={() => openDocument(file, true)}><EyeIcon /></button>}
                    <button className="ta-icon-button" aria-label={`Download ${file.name}`} disabled={documentBusy === file.id} onClick={() => openDocument(file)}><ArrowDownTrayIcon /></button>
                  </div>)}</div> : <div className="ta-document-empty"><DocumentTextIcon /><span>No submitted documents</span></div>}
                  {!!selected.submitted_forms?.length && <button className="ta-button ta-view-submission" onClick={() => setModal("form-review")}>View complete submitted form</button>}
                  {documentError && <p className="ta-error" role="alert">{documentError}</p>}
                </Section>
                <Section title="Interview Notes" icon={DocumentTextIcon}>
                  <div className="ta-notes">
                    {selected.interview_notes || "No interview notes recorded."}
                  </div>
                </Section>
                <Section title="Activities Timeline" icon={ClockIcon}>
                  <ol className="ta-timeline">
                    {selected.timeline?.length ? (
                      selected.timeline.map((event, index) => (
                        <li key={`${event.date}-${index}`}>
                          <span>{event.label}</span>
                          <small>{dateText(event.date)}</small>
                        </li>
                      ))
                    ) : (
                      <li>
                        <span>Candidate created</span>
                        <small>{dateText(selected.created_at)}</small>
                      </li>
                    )}
                  </ol>
                </Section>
              </div>
            </div>
            <footer className="ta-detail-footer">
              <button className="ta-button" onClick={() => edit(selected)}>
                <PencilIcon />
                Edit candidate
              </button>
              {selected.conversion?.employee ? (
                <button
                  className="ta-button ta-primary"
                  onClick={() => openEmployee(selected.conversion.employee)}
                >
                  <UserIcon />
                  View employee {selected.conversion.employee.employee_number}
                </button>
              ) : (
                <button
                  className="ta-button ta-primary"
                  onClick={() => convert(selected)}
                >
                  <UserPlusIcon />
                  Convert to Employee
                </button>
              )}
            </footer>
          </aside>
        )}
      </div>
      {modal === "candidate" && (
        <Modal
          title={editingId ? "Edit candidate" : "New Candidate"}
          onClose={() => {
            if (!saving) setModal(null);
          }}
        >
          <form onSubmit={save}>
            <div className="ta-form-grid">
              {[
                ["name", "Full name", true],
                ["email", "Email", true],
                ["position", "Position applied", true],
                ["department", "Department", true],
                ["mobile", "Mobile"],
                ["nationality", "Nationality"],
              ].map(([key, label, required]) => (
                <label key={key}>
                  {label}
                  {required && " *"}
                  <input
                    list={key === "position" ? "ta-open-positions" : undefined}
                    required={required}
                    maxLength={
                      key === "mobile"
                        ? 40
                        : key === "nationality"
                          ? 100
                          : key === "email"
                            ? 254
                            : 200
                    }
                    type={
                      key === "email"
                        ? "email"
                        : key === "mobile"
                          ? "tel"
                          : "text"
                    }
                    value={draft[key]}
                    onChange={(event) =>
                      setDraft((previous) => ({
                        ...previous,
                        [key]: event.target.value,
                      }))
                    }
                  />
                </label>
              ))}
              <datalist id="ta-open-positions">
                {jobs
                  .filter((job) => job.is_open)
                  .map((job) => (
                    <option key={job.id} value={job.title}>
                      {job.department}
                    </option>
                  ))}
              </datalist>
              <label>
                Status
                <select
                  value={draft.status}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      status: event.target.value,
                    }))
                  }
                >
                  {(draft.status === HIRED ? [HIRED] : stages).map((stage) => (
                    <option key={stage}>{stage}</option>
                  ))}
                </select>
              </label>
              <label>
                Skills (separate with commas)
                <input
                  maxLength={1000}
                  value={draft.skills}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      skills: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Interview outcome
                <select
                  aria-label="Interview outcome"
                  value={draft.interview_outcome}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      interview_outcome: event.target.value,
                    }))
                  }
                >
                  <option value="">Not recorded</option>
                  <option value="suitable">Suitable for pre-onboarding</option>
                  <option value="not_proceeding">Not proceeding</option>
                </select>
              </label>
              {[
                ["education", "Education"],
                ["experience", "Experience"],
                ["interview_notes", "Interview notes"],
              ].map(([key, label]) => (
                <label className="ta-form-wide" key={key}>
                  {label}
                  <textarea
                    maxLength={key === "interview_notes" ? 8000 : 4000}
                    value={draft[key]}
                    onChange={(event) =>
                      setDraft((previous) => ({
                        ...previous,
                        [key]: event.target.value,
                      }))
                    }
                  />
                </label>
              ))}
            </div>
            {saveError && (
              <p role="alert" className="ta-error">
                {saveError}
              </p>
            )}
            <div className="ta-modal-footer">
              <button
                type="button"
                className="ta-button"
                onClick={() => setModal(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button className="ta-button ta-primary" disabled={saving}>
                {saving ? "Saving…" : "Save candidate"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {modal === "openings" && (
        <Modal
          title="Open positions"
          onClose={() => {
            if (!saving) setModal(null);
          }}
        >
          {openJob ? (
            <OpeningDetail
              job={openJob}
              saving={saving}
              onBack={() => setOpenJobId(null)}
              onToggle={() => toggleOpening(openJob)}
              onDelete={canDelete && canDeleteOpening(openJob) ? () => askDelete("opening", openJob) : undefined}
              onOpenCandidate={(id) => {
                setSelectedId(id);
                setModal(null);
                setOpenJobId(null);
              }}
              onAddCandidate={() => {
                edit();
                setDraft((previous) => ({
                  ...previous,
                  position: openJob.title,
                  department: openJob.department,
                }));
                setOpenJobId(null);
              }}
            />
          ) : (
            <>
              <p className="ta-opening-source">
                Open jobs come from approved man power requests. To request staff, go to{" "}
                <a href="/my-enquiries">My requests</a> → Create a request → Human Resources (HR) → Man power request.
                Once every approver has approved, the position appears here automatically.
              </p>
              <h3 className="ta-opening-heading">
                Positions <span>({jobs.filter((job) => job.is_open).length} open)</span>
              </h3>
              <div className="ta-opening-list">
                {jobs.length ? (
                  jobs.map((job) => (
                    <button
                      type="button"
                      key={job.id}
                      className="ta-opening-card"
                      onClick={() => setOpenJobId(job.id)}
                    >
                      <span>
                        <strong>{job.title}</strong>
                        <small>
                          {job.department || "Department not assigned"}
                          {` · ${job.positions || 1} position${(job.positions || 1) === 1 ? "" : "s"}`}
                          {job.requisition_reference ? ` · ${job.requisition_reference}` : " · Added by HR"}
                        </small>
                        <small>
                          {(job.candidates || []).length} candidate
                          {(job.candidates || []).length === 1 ? "" : "s"}
                        </small>
                      </span>
                      <span className={`ta-badge ${job.is_open ? "ta-selected" : "ta-rejected"}`}>
                        {job.is_open ? "Open" : "Closed"}
                      </span>
                      <ChevronRightIcon className="ta-opening-chevron" />
                    </button>
                  ))
                ) : (
                  <p>No open jobs yet. Approved man power requests will appear here.</p>
                )}
              </div>
              <h3 className="ta-opening-heading">
                Waiting for approval <span>({pendingRequests === null ? "…" : pendingRequests.length})</span>
              </h3>
              <div className="ta-opening-list">
                {pendingRequests === null ? (
                  <p>Loading man power requests…</p>
                ) : pendingRequests.length ? (
                  pendingRequests.map((request) => (
                    <a key={request.id} className="ta-opening-card" href={`/requisition-approvals/${request.id}`}>
                      <span>
                        <strong>{request.title}</strong>
                        <small>
                          {request.reference} · {request.department || "Department not set"} · requested by{" "}
                          {request.requested_by || "unknown"} on {dateText(request.requested_at)}
                        </small>
                        <small className="ta-pending-step">
                          Step {request.step} of {request.steps}: waiting for {request.waiting_on}
                          {request.approver ? ` (${request.approver})` : " (no approver assigned yet)"}
                        </small>
                      </span>
                      <span className="ta-badge ta-applied">Pending</span>
                      <ChevronRightIcon className="ta-opening-chevron" />
                    </a>
                  ))
                ) : (
                  <p>No man power requests are waiting for approval.</p>
                )}
              </div>
              {addingPosition ? (
              <form onSubmit={save}>
                <h3>Add position</h3>
                <div className="ta-form-grid">
                  <label>
                    Job title *
                    <input
                      required
                      maxLength={200}
                      value={draft.title}
                      onChange={(event) =>
                        setDraft((previous) => ({
                          ...previous,
                          title: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Department *
                    <input
                      required
                      maxLength={200}
                      value={draft.department}
                      onChange={(event) =>
                        setDraft((previous) => ({
                          ...previous,
                          department: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
                {saveError && (
                  <p className="ta-error" role="alert">
                    {saveError}
                  </p>
                )}
                <div className="ta-modal-footer">
                  <button className="ta-button ta-primary" disabled={saving}>
                    {saving ? "Saving…" : "Add position"}
                  </button>
                </div>
              </form>
              ) : (
                <div className="ta-opening-add">
                  <button type="button" className="ta-button" onClick={() => setAddingPosition(true)}>
                    <PlusIcon />
                    Add a position manually
                  </button>
                </div>
              )}
            </>
          )}
        </Modal>
      )}
      {modal === "form-review" && selectedId && (
        <Modal title="Submitted candidate forms" onClose={() => setModal(null)}>
          <CandidateSubmissionReview candidateId={selectedId} />
        </Modal>
      )}
      {modal === "document-preview" && documentPreview && <Modal title={documentPreview.name} onClose={() => {setModal(null); setDocumentPreview(null);}}><div className="ta-file-preview">{documentPreview.contentType.startsWith("image/") ? <img src={documentPreview.url} alt={documentPreview.name} /> : <iframe title={documentPreview.name} src={documentPreview.url} />}</div></Modal>}
      {convertTarget && (
        <Modal
          title="Convert to Employee"
          onClose={() => !convertBusy && setConvertTarget(null)}
        >
          <div className="ta-workflow-message">
            <span className="ta-metric-icon">
              <UserPlusIcon />
            </span>
            <h3>Hire {convertTarget.name}?</h3>
            <p>
              {convertTarget.name} is currently <strong>{convertTarget.status}</strong>.
              Continuing marks them as <strong>Selected</strong> and opens the new
              employee form with their details already filled in.
            </p>
            <p>
              Nothing is created until you check the details and click
              &quot;Create employee&quot;.
            </p>
            {convertError && (
              <p className="ta-error" role="alert">
                {convertError}
              </p>
            )}
          </div>
          <div className="ta-modal-footer">
            <button
              className="ta-button"
              disabled={convertBusy}
              onClick={() => setConvertTarget(null)}
            >
              Cancel
            </button>
            <button
              className="ta-button ta-primary"
              disabled={convertBusy}
              onClick={selectAndConvert}
            >
              <UserPlusIcon />
              {convertBusy ? "Opening…" : "Mark as Selected and continue"}
            </button>
          </div>
        </Modal>
      )}
      {deleting && (
        <TalentDeleteDialog
          kind={deleting.kind}
          item={deleting.item}
          onClose={() => setDeleting(null)}
          onDeleted={() => deleted(deleting)}
        />
      )}
    </div>
  );
}
