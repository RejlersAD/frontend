import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import salesService from "../../services/sales.service";
import SalesProposalPdfViewer from "./SalesProposalPdfViewer";
import { errorMessage } from "./salesKickOff";

export default function SalesKickOffDeckPreview({ dealId, kom }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    setUrl("");
    setError("");
    setPage(1);
    setPages(0);
    salesService.getKickOffPresentationPreview(dealId, kom.id, { signal: controller.signal })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(errorMessage(reason, "Could not load the slide preview."));
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [dealId, kom.id, retry]);

  return <div className="sok-viewer">
    <div className="sok-screen">
      {error ? <div className="sok-placeholder"><p role="alert">{error}</p>
        <button type="button" className="sor-detail-secondary" onClick={() => setRetry(retry + 1)}>Retry preview</button>
      </div> : url ? <SalesProposalPdfViewer url={url} documentKey={kom.id} title={kom.deck_file.name}
        ariaLabel="Presentation slides" pageNumber={page} onPageChange={setPage}
        onDocumentLoad={({ numPages }) => setPages(numPages)} onError={setError} />
        : <p className="sok-placeholder" role="status">Loading slides…</p>}
    </div>
    {pages > 0 && !error && <nav className="sok-pager" aria-label="Slide navigation">
      <button type="button" className="sor-detail-secondary" aria-label="Previous slide" disabled={page <= 1}
        onClick={() => setPage(page - 1)}><ChevronLeft aria-hidden="true" /></button>
      <span aria-live="polite">Slide {page} of {pages}</span>
      <button type="button" className="sor-detail-secondary" aria-label="Next slide" disabled={page >= pages}
        onClick={() => setPage(page + 1)}><ChevronRight aria-hidden="true" /></button>
    </nav>}
  </div>;
}

SalesKickOffDeckPreview.propTypes = {
  dealId: PropTypes.string.isRequired,
  kom: PropTypes.shape({ id: PropTypes.string.isRequired, deck_file: PropTypes.object.isRequired }).isRequired,
};
