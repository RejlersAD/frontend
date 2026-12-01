import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { CheckCircle2, FolderInput, Loader2 } from "lucide-react";
import salesService from "../../services/sales.service";

const errorText = (failure, fallback) => {
  const data = failure?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  const value = Object.values(data).map((item) => (Array.isArray(item) ? item[0] : item))
    .find((item) => typeof item === "string" && item);
  return value || fallback;
};

/**
 * The bid's Technical Proposal folder (DEC-TP-001, Sales Proposal Engineering layout).
 * A new bid starts from a chosen past bid's folder, restructured into one document per topic;
 * every generation then writes the proposal into it (identification, chapters, registers).
 */
export default function SalesProposalFolderSource({ quoteId, disabled = false }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const request = useRef(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await salesService.getTechnicalProposalFolderSource(quoteId);
      setState(data);
      setSource((previous) => previous || data.candidates?.[0]?.deal_id || "");
    } catch (failure) {
      setError(errorText(failure, "The Technical Proposal folder could not be checked."));
    }
  }, [quoteId]);
  useEffect(() => { load(); }, [load]);

  const run = async (action) => {
    if (busy) return;
    setBusy(true);
    setError("");
    request.current = request.current || crypto.randomUUID();
    try {
      setResult(await action(request.current));
      request.current = null;
      await load();
    } catch (failure) {
      setError(errorText(failure, "The folder could not be copied. Try again."));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };
  const copy = () => source && run((id) => salesService.copyTechnicalProposalFolder(quoteId, source, id));
  const [progress, setProgress] = useState(0);
  const zipInput = useRef(null);
  const uploadZip = (file) => file && run((id) => salesService.uploadTechnicalProposalFolderZip(quoteId, file, id, {
    onUploadProgress: (event) => setProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
  }));

  if (!state && !error) return <p className="ssp-muted">Checking the Technical Proposal folder…</p>;
  return (
    <div className="ssp-folder-source">
      {state?.has_folder ? (
        <p className="ssp-muted">
          <CheckCircle2 size={14} aria-hidden="true" /> {state.folder} · {state.files} files
        </p>
      ) : (
        <>
          {state?.candidates?.length > 0 && (
            <div className="ssp-actions">
              <label className="sr-only" htmlFor="ssp-folder-source">Past bid to start from</label>
              <select id="ssp-folder-source" value={source} disabled={disabled || busy}
                onChange={(event) => setSource(event.target.value)}>
                {state.candidates.map((item) => (
                  <option key={item.deal_id} value={item.deal_id}>
                    {item.deal_code} – {item.deal_name} ({item.files} files)
                  </option>
                ))}
              </select>
              <button type="button" className="spg-button spg-primary" disabled={disabled || busy || !source} onClick={copy}>
                {busy ? <Loader2 size={15} className="ssp-spin" aria-hidden="true" /> : <FolderInput size={15} aria-hidden="true" />}
                {busy ? "Copying…" : "Copy folder"}
              </button>
            </div>
          )}
          <div className="ssp-actions">
            <input ref={zipInput} type="file" accept=".zip" hidden aria-label="Past bid's Technical Proposal folder (ZIP)"
              onChange={(event) => { uploadZip(event.target.files?.[0]); event.target.value = ""; }} />
            <button type="button" className="spg-button" disabled={disabled || busy} onClick={() => zipInput.current?.click()}>
              <FolderInput size={15} aria-hidden="true" />
              {busy && progress ? `Uploading ${progress}%` : "Upload a past bid's folder (ZIP)"}
            </button>
            <button type="button" className="spg-button" disabled={disabled || busy}
              onClick={() => run((id) => salesService.createTechnicalProposalFolderFromTemplate(quoteId, id))}>
              Create from the Rejlers template
            </button>
          </div>
        </>
      )}
      {result && (
        <p className="ssp-muted" role="status">
          {result.copied} files added{result.findings?.length ? ` · ${result.findings.length} to check` : ""}
        </p>
      )}
      {error && <p className="ssp-alert ssp-alert-error" role="alert">{error}</p>}
    </div>
  );
}

SalesProposalFolderSource.propTypes = {
  quoteId: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
};
