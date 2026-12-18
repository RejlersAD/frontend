import { useState } from "react";
import PropTypes from "prop-types";

export default function SalesRftStructureCorrection({ check, disabled, onGenerate }) {
  const sources = check.structure_sources;
  const structure = check.rft_structure;
  // No known bid structure: the order was derived (tender instructions or company standard order)
  // and is shown for the user to check and adjust.
  const derived = Boolean(check.structure_notice || structure?.derived);
  const [governing, setGoverning] = useState(structure?.rft_source || "");
  const [reason, setReason] = useState("");
  const [outline, setOutline] = useState(() => (structure?.sections || []).map((row) =>
    [row.number, derived ? row.title : row.source_title, row.location, row.instructions, row.source_key].join("\t")
  ).join("\n"));
  const [error, setError] = useState("");

  const submit = () => {
    const sections = outline.trim().split(/\r?\n/).map((line) => {
      const [number, title, location = "", instructions = "", source = ""] = line.split("\t");
      return {
        number: (number || "").trim(), title: (title || "").trim(), location: location.trim(), instructions,
        source_key: source.trim() || (derived && !location.trim() ? "" : governing),
      };
    });
    if (sections.some((row) => !row.number || !row.title || (!derived && !row.location)
        || (derived && row.source_key && !row.location))) {
      setError(derived
        ? "Enter the number and title of every item, and a source location for any item that cites the tender."
        : "Enter the number, exact title, and source location for every section.");
      return;
    }
    setError("");
    onGenerate({
      snapshot: check.snapshot,
      governing_source_key: governing,
      reason: reason.trim(),
      sections,
      ...(derived ? { derived: true } : {}),
    });
  };

  return (
    <details className="ssp-section-body" open={check.structure_error || derived ? true : undefined}>
      <summary>{derived ? "Check and adjust the proposal order" : "Correct the RFT structure"}</summary>
      {check.structure_error && <p className="ssp-alert ssp-alert-warn" role="alert">{check.structure_error}</p>}
      {check.structure_notice && <p className="ssp-alert ssp-alert-warn" role="status">{check.structure_notice}</p>}
      <label>
        {derived ? "Tender document for the order (optional)" : "Governing RFT"}
        <select value={governing} disabled={disabled} onChange={(event) => setGoverning(event.target.value)}>
          <option value="">{derived ? "None" : "Choose the selected RFT"}</option>
          {sources.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
        </select>
      </label>
      <p className="ssp-muted">
        {derived
          ? "One item per line: number, title, and optionally the source location, instructions and source key. Reorder, rename, add or remove lines as needed."
          : "Paste one section per line from a spreadsheet. Use columns for number, exact title, source location, instructions, and optional source key. Use the amendment’s key for any amended row."}
      </p>
      <details>
        <summary>Source keys for corrections</summary>
        <ul>{sources.map((item) => <li key={item.key}>{item.name} <code>{item.key}</code></li>)}</ul>
      </details>
      <label>
        {derived ? "Proposal order" : "Reviewed outline"}
        <textarea rows={derived ? 10 : 5} value={outline} disabled={disabled} onChange={(event) => setOutline(event.target.value)} />
      </label>
      <label>
        {derived ? "Reason for the change" : "Reason for correction"}
        <textarea rows={2} value={reason} maxLength={500} disabled={disabled} onChange={(event) => setReason(event.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="spg-button spg-primary" onClick={submit}
        disabled={disabled || (!derived && !governing) || !outline.trim() || !reason.trim()}>
        {derived ? "Generate with this order" : "Generate with reviewed structure"}
      </button>
    </details>
  );
}

SalesRftStructureCorrection.propTypes = {
  check: PropTypes.shape({
    snapshot: PropTypes.string.isRequired,
    structure_sources: PropTypes.array.isRequired,
    structure_error: PropTypes.string,
    structure_notice: PropTypes.string,
    rft_structure: PropTypes.object,
  }).isRequired,
  disabled: PropTypes.bool,
  onGenerate: PropTypes.func.isRequired,
};
