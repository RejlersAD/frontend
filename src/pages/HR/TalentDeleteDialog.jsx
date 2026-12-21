import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { talentAcquisitionService as service } from "../../services/talentAcquisition.service";
import "./TalentAcquisition.css";

// Same pattern as components/approvals/ApprovalDeleteDialog. The server decides who may delete and what is refused.
const REMOVALS = {
  candidate: {
    title: "Delete candidate?",
    confirm: "Delete permanently",
    keep: "Keep candidate",
    warning:
      "This permanently deletes the candidate together with their online forms, CV and photo. It cannot be undone.",
    run: (item) => service.deleteCandidate(item.id),
    describe: (item) => [item.reference || `CAN-${String(item.id).padStart(4, "0")}`, item.name, item.position],
  },
  opening: {
    title: "Delete position?",
    confirm: "Delete permanently",
    keep: "Keep position",
    warning:
      "This permanently deletes the position from the register. It cannot be undone. To stop hiring but keep the record, close the position instead.",
    run: (item) => service.deleteOpening(item.id),
    describe: (item) => [item.title, item.department || item.location],
  },
};

const DELETE_ROLES = new Set(["super_admin", "hr_manager", "hr_admin"]);
export const canDeleteRecruitment = (user) =>
  Boolean(user?.is_superuser === true || user?.roles?.some?.((role) => DELETE_ROLES.has(role?.code)));
export const canDeleteOpening = (job) => job?.source === "manual" && !job?.requisition;

const errorText = (value) =>
  typeof value === "string"
    ? value
    : value && typeof value === "object"
      ? Object.values(value).map(errorText).filter(Boolean).join(" ")
      : "";

export default function TalentDeleteDialog({ kind, item, onClose, onDeleted }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const removal = REMOVALS[kind];
  const [heading, ...details] = removal.describe(item).filter(Boolean);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const close = () => {
    if (!busy) onClose();
  };
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await removal.run(item);
    } catch (problem) {
      const status = problem.response?.status;
      const data = problem.response?.data;
      setError(
        status === 403
          ? "You do not have permission to delete this. Ask a Super Admin or HR Manager."
          : (status < 500 && errorText(data?.detail || data)) ||
              "It could not be deleted. Refresh the page and try again.",
      );
      setBusy(false);
      return;
    }
    onDeleted(item);
  };

  return (
    <dialog
      ref={dialog}
      className="ta-dialog ta-delete-dialog"
      aria-labelledby="ta-delete-title"
      aria-describedby="ta-delete-warning"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="ta-modal-heading">
        <h2 id="ta-delete-title">{removal.title}</h2>
        <button type="button" className="ta-icon-button" onClick={close} disabled={busy} aria-label="Close">
          <XMarkIcon aria-hidden="true" />
        </button>
      </div>
      <div className="ta-delete-body">
        <p>
          <strong>{heading}</strong>
          {details.length ? ` · ${details.join(" · ")}` : ""}
        </p>
        <p id="ta-delete-warning" className="ta-delete-warning">
          <ExclamationTriangleIcon aria-hidden="true" />
          <span>{removal.warning}</span>
        </p>
        {error && (
          <p className="ta-delete-error" role="alert">
            {error}
          </p>
        )}
        <div className="ta-modal-footer">
          <button type="button" className="ta-button" onClick={close} disabled={busy} autoFocus>
            {removal.keep}
          </button>
          <button type="button" className="ta-button ta-danger" onClick={remove} disabled={busy}>
            {busy ? "Deleting…" : removal.confirm}
          </button>
        </div>
      </div>
    </dialog>
  );
}
TalentDeleteDialog.propTypes = {
  kind: PropTypes.oneOf(["candidate", "opening"]).isRequired,
  item: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDeleted: PropTypes.func.isRequired,
};
