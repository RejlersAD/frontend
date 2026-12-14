import { useCallback, useEffect, useRef, useState } from 'react';
import salesService from '../../services/sales.service';
import { billingIncomplete, presentFacts, proposalStatus } from './standardProposalPresentation';

const POLL_MS = 4000;
const busy = job => job && (job.status === 'queued' || job.status === 'running');

// Reads the company-standard technical proposal status for one proposal, follows a running
// generation, and can retry generation with the saved document selection. Returns
// `status: null` for the legacy builder or while the status is unknown.
export default function useTechnicalProposalStatus(quoteId, { enabled = true } = {}) {
  const [state, setState] = useState({ builder: '', content: null, version: null, job: null, loading: Boolean(enabled && quoteId), error: '' });
  const [starting, setStarting] = useState(false);
  const request = useRef(0);

  const load = useCallback(async signal => {
    if (!quoteId) return;
    const current = ++request.current;
    setState(previous => ({ ...previous, loading: true, error: '' }));
    try {
      const saved = await salesService.getTechnicalProposalWorkspace(quoteId, { signal });
      if (saved?.builder !== 'standard') {
        if (current === request.current) setState({ builder: 'legacy', content: null, version: null, job: null, loading: false, error: '' });
        return;
      }
      const latest = await salesService.getStandardProposalJob(quoteId, 'latest', { signal });
      if (current === request.current) setState({ builder: 'standard', content: saved.current?.content || null, version: saved.current?.version || null, job: latest?.job || null, loading: false, error: '' });
    } catch (failure) {
      // Without the technical status the next step falls back to proposal-level actions.
      if (signal?.aborted || current !== request.current || !failure) return;
      setState(previous => ({ ...previous, builder: '', loading: false }));
    }
  }, [quoteId]);

  useEffect(() => {
    if (!enabled || !quoteId) return undefined;
    const controller = new AbortController();
    const requests = request;
    load(controller.signal);
    return () => { controller.abort(); ++requests.current; };
  }, [enabled, quoteId, load]);

  // Follow a running generation, then reload the saved proposal.
  useEffect(() => {
    if (!enabled || !busy(state.job) || !state.job?.id) return undefined;
    const timer = setTimeout(async () => {
      try {
        const next = (await salesService.getStandardProposalJob(quoteId, state.job.id))?.job;
        if (!next) return;
        if (busy(next)) setState(previous => ({ ...previous, job: next }));
        else await load();
      } catch {
        setState(previous => ({ ...previous, job: { ...previous.job } })); // keep polling after a transient failure
      }
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [enabled, quoteId, state.job, load]);

  const generate = useCallback(async () => {
    if (starting) return false;
    setStarting(true);
    setState(previous => ({ ...previous, error: '' }));
    try {
      // Out of AI credit last time: re-draft only the incomplete sections (others keep their approvals).
      const result = await salesService.generateTechnicalProposalWorkspace(quoteId,
        billingIncomplete(state.content) ? { retryIncomplete: true } : {});
      setState(previous => ({ ...previous, job: result?.job || previous.job }));
      return true;
    } catch (failure) {
      setState(previous => ({ ...previous, error: failure?.response?.data?.detail || 'Generation could not be started. Open the workspace to check the selected documents.' }));
      return false;
    } finally { setStarting(false); }
  }, [quoteId, starting, state.content]);

  const status = state.builder === 'standard' ? proposalStatus(state.content, state.job) : null;
  return { ...state, status, facts: presentFacts(state.content?.build_meta?.facts), starting, generate, reload: load };
}
