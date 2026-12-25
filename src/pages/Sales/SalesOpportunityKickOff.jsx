import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Download, Presentation, RefreshCw } from "lucide-react";
import salesService from "../../services/sales.service";
import SalesKickOffDeckPreview from "./SalesKickOffDeckPreview";
import { errorMessage } from "./salesKickOff";
import "./SalesOpportunityKickOff.css";

export default function SalesOpportunityKickOff({ record }) {
  const dealId = record.id;
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState(null);
    setError("");
    salesService.getKickOff(dealId, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setState(result); })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(errorMessage(reason, "Could not load the presentation."));
      });
    return () => controller.abort();
  }, [dealId, reload]);

  const meeting = state?.draft || state?.approved;
  const file = meeting?.deck_file;
  const generate = async () => {
    setBusy("generate");
    setError("");
    try {
      let current = meeting;
      if (!current) {
        const started = await salesService.startKickOff(dealId);
        setState(started);
        current = started.draft;
      }
      const updated = await salesService.createKickOffPresentation(
        dealId, current.id, current.status === "draft" ? current.row_version : undefined);
      setState(updated);
    } catch (reason) {
      setError(errorMessage(reason, "Could not generate the presentation."));
    } finally {
      setBusy("");
    }
  };

  const download = async () => {
    setBusy("download");
    setError("");
    try {
      const { blob, filename } = await salesService.downloadOpportunityWorkspaceFile(dealId, file.folder, file.file_id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename || file.name || "KOM-Presentation.pptx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (reason) {
      setError(errorMessage(reason, "Could not download the PowerPoint."));
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="sok-panel" aria-label="KOM Presentation">
      <header className="sok-bar">
        <h3>KOM Presentation</h3>
        {state?.go_decision && meeting && <span>Rev {meeting.revision} · {meeting.status}</span>}
      </header>
      {error && <div className="sok-feedback"><span role="alert">{error}</span>
        <button type="button" className="sor-detail-secondary" onClick={() => setReload(reload + 1)}>Reload</button>
      </div>}
      {!state && !error && <p role="status">Loading presentation…</p>}
      {state && !state.go_decision && <p>The presentation is available after the Go decision.</p>}
      {state?.go_decision && <>
        {file ? <SalesKickOffDeckPreview key={meeting.id + (file.sha256 || file.file_id)}
          dealId={dealId} kom={meeting} /> : <div className="sok-placeholder">
          <Presentation size={32} aria-hidden="true" /><p>No presentation generated yet.</p>
        </div>}
        <div className="sok-controls">
          {state.can_edit && <button type="button" className="sor-detail-secondary" disabled={Boolean(busy)} onClick={generate}>
            {file ? <RefreshCw aria-hidden="true" /> : <Presentation aria-hidden="true" />}
            {busy === "generate" ? "Generating…" : file ? "Refresh Presentation" : "Generate Presentation"}
          </button>}
          <button type="button" className="sor-detail-secondary" disabled={!file || Boolean(busy)} onClick={download}>
            <Download aria-hidden="true" />{busy === "download" ? "Downloading…" : "Download PowerPoint"}
          </button>
        </div>
      </>}
    </section>
  );
}

SalesOpportunityKickOff.propTypes = { record: PropTypes.shape({ id: PropTypes.string.isRequired }).isRequired };
