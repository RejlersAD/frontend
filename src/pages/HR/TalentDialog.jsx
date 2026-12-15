import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { XMarkIcon } from "@heroicons/react/24/outline";
import "./TalentAcquisition.css";

// Shared by Talent Acquisition and the onboarding invitation link.
export default function TalentDialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      className="ta-dialog"
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="ta-modal-heading">
        <h2>{title}</h2>
        <button
          type="button"
          className="ta-icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <XMarkIcon />
        </button>
      </div>
      {children}
    </dialog>
  );
}
TalentDialog.propTypes = {
  title: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node,
};
