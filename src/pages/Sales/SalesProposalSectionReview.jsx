import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { AlertTriangle, CheckCircle2, FileText, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import salesService from '../../services/sales.service';
import { includeEvidence as addEvidence } from "./proposalEvidenceInclude";
import { reviewSections } from './standardProposalPresentation';
import SalesProposalEvidence from './SalesProposalEvidence';

const POLL_MS = 4000;
const STATE_LABEL = { failed: 'Not drafted', blocked: 'Issues to fix', approved: 'Approved', review: 'To review' };
const stateOf = (section) => (section.system.length ? 'failed' : section.blockers.length ? 'blocked' : section.approved ? 'approved' : 'review');
const pageLabel = (pages) => (Array.isArray(pages) ? (pages[0] === pages[1] ? `p. ${pages[0]}` : `pp. ${pages[0]}–${pages[1]}`) : '');
const onPage = (sections, page) => sections.find((item) => item.pages && page >= item.pages[0] && page <= item.pages[1]) || null;
const errorText = (failure, fallback) => {
  const data = failure?.response?.data;
  const first = (value) => (Array.isArray(value) ? value[0] : value);
  return first(data?.expected_version) || first(data?.section_key) || first(data?.reason) || first(data?.detail) || fallback;
};

/**
 * "Section review" panel of the review canvas: approve, return or rewrite the section shown on
 * the current page, next to the PDF. Same commands as the Write tab of the proposal workspace.
 */
export default function SalesProposalSectionReview({ proposalId, dealId = '', workspace, pageNumber, onGoToPage, onUpdated, onReviewed, focus = '' }) {
  const current = workspace?.current;
  const sections = useMemo(() => reviewSections(current?.content), [current]);
  const [chosen, setChosen] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pageSection = onPage(sections, pageNumber);
  const section = sections.find((item) => item.key === chosen) || pageSection || sections[0] || null;
  const index = section ? sections.indexOf(section) : -1;
  const running = Boolean(job && ['queued', 'running'].includes(job.status));
  const locked = Boolean(busy) || running;

  // Follow the page while no review note is being written.
  useEffect(() => { if (!note && pageSection) setChosen(pageSection.key); }, [note, pageSection]);

  // Opened from "Continue review" / "Resolve issues": go to that section once the PDF can show it.
  const focusTarget = useMemo(() => {
    if (focus === 'next-unapproved') return sections.find((item) => !item.approved) || null;
    if (focus === 'first-blocked') return sections.find((item) => item.blockers.length || item.system.length)
      || sections.find((item) => !item.approved) || null;
    return null;
  }, [focus, sections]);
  const focused = useRef(false);
  useEffect(() => {
    if (focused.current || !focusTarget) return;
    setChosen(focusTarget.key);
    if (!focusTarget.pages || pageNumber === focusTarget.pages[0]) { focused.current = true; return; }
    onGoToPage(focusTarget.pages[0]);   // retried until the PDF has loaded enough pages
  }, [focusTarget, pageNumber, onGoToPage]);

  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(async () => {
      try {
        const next = (await salesService.getStandardProposalJob(proposalId, job.id)).job;
        setJob(next);
        if (next.status === 'succeeded') {
          const message = `Rewritten as proposal version ${next.result_version}. The updated PDF is now shown.`;
          setNotice(message);
          setNote('');
          onUpdated(message);   // the new PDF reopens on this page
        } else if (next.status === 'failed') {
          setError('The section could not be rewritten. Your note is kept; try again.');
        }
      } catch {
        setJob((previous) => ({ ...previous }));   // keep polling after a transient failure
      }
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [running, job, proposalId, onUpdated]);

  const select = (target) => {
    if (!target) return;
    setChosen(target.key); setError(''); setNotice('');
    if (target.pages) onGoToPage(target.pages[0]);
  };
  const act = async (name, action, success) => {
    setBusy(name); setError(''); setNotice('');
    try {
      await action();
      if (success) setNotice(success);
      return true;
    } catch (failure) {
      setError(failure?.userMessage || errorText(failure, 'The action could not be completed. Refresh and try again.'));
      return false;
    } finally {
      setBusy('');
    }
  };
  const review = (approved) => act('review', async () => {
    await salesService.reviewTechnicalProposalWorkspace(proposalId, {
      expected_version: current.version, section_key: section.key, approved, reason: note.trim(),
      compliance_matrix: current.content?.compliance_matrix || [],
    });
    setNote('');
    onReviewed();   // the PDF is unchanged: refresh the section states only
  }, approved ? `${section.title} approved.` : `${section.title} returned for changes.`);
  const rewrite = () => act('rewrite', async () => {
    const result = await salesService.regenerateTechnicalProposalSection(proposalId, section.key, {
      expected_version: current.version, reason: note.trim(),
    });
    setJob(result.job);
  });
  // Uploaded company evidence (project references, CVs, org charts) is enclosed when the section is rebuilt.
  const includeEvidence = () => act('rewrite', async () => { // resolves true when added
    await addEvidence(proposalId, dealId, section.key, setNotice);
    setNotice('');
    const result = await salesService.regenerateTechnicalProposalSection(proposalId, section.key, {
      expected_version: current.version, reason: note.trim() || 'Company evidence updated',
    });
    setJob(result.job);
  });
  const evidenceKeys = new Set(current?.evidence_sections || []);
  const replacingKeys = new Set(current?.evidence_replaces || []);

  if (!current) return <p className="spe-muted spe-pad">The Technical Proposal has not been generated yet.</p>;
  if (!section) return <p className="spe-muted spe-pad">This proposal has no sections to review.</p>;
  const approved = sections.filter((item) => item.approved).length;
  const state = stateOf(section);

  return (
    <div className="spe-panel">
      <p className="spe-muted">{approved} of {sections.length} sections approved · version {current.version}</p>
      <div className="spe-section-pick">
        <label htmlFor="ssr-section">Section</label>
        <select id="ssr-section" value={section.key} disabled={locked}
          onChange={(event) => select(sections.find((item) => item.key === event.target.value))}>
          {sections.map((item) => (
            <option key={item.key} value={item.key}>
              {item.approved ? '✓ ' : ''}{item.title} {pageLabel(item.pages) && `(${pageLabel(item.pages)})`}
            </option>
          ))}
        </select>
      </div>
      <div className="ssr-head">
        <small>Section {index + 1} of {sections.length} · {section.kindLabel}</small>
        <span className={`ssr-tag ssr-${state}`}>{STATE_LABEL[state]}</span>
      </div>
      {state === 'failed' && (
        <p className="spe-muted">Not drafted.</p>
      )}
      <div>
        <h3 className="ssr-label">Based on</h3>
        {section.sources.length ? (
          <ul className="ssr-sources">
            {section.sources.map((name) => <li key={name}><FileText size={13} aria-hidden="true" />{name}</li>)}
          </ul>
        ) : (
          <p className="spe-muted">{section.kind === 'authored' ? 'No tender source was cited.' : `${section.kindLabel}.`}</p>
        )}
      </div>
      {(section.blockers.length > 0 || section.checks.length > 0) && (
        <ul className="ssr-issues" aria-label="Section issues">
          {[...section.blockers.map((item) => ['blocker', item]), ...section.checks.map((item) => ['check', item])]
            .map(([kind, item], position) => (
              <li key={position} className={`ssr-issue-${kind}`}>
                <AlertTriangle size={13} aria-hidden="true" />
                <span><strong>{item.title}</strong>{item.detail ? ` ${item.detail}` : ''}</span>
              </li>
            ))}
        </ul>
      )}
      {(section.kind === 'evidence' || evidenceKeys.has(section.key)) && (
        <SalesProposalEvidence
          key={section.key}
          quoteId={proposalId}
          section={section}
          replaces={replacingKeys.has(section.key)}
          disabled={locked}
          onInclude={includeEvidence}
        />
      )}
      <label className="ssr-note" htmlFor="ssr-note">
        Review note
      </label>
      <textarea id="ssr-note" rows={3} maxLength={500} value={note} disabled={locked}
        placeholder="For example: checked against the tender scope, or: use months instead of weeks"
        onChange={(event) => setNote(event.target.value)} />
      {running && (
        <p className="spe-progress" role="status"><Loader2 size={15} className="ssp-spin" aria-hidden="true" />
          Rewriting {section.title}… this usually takes a few minutes. You can keep reviewing other pages.</p>
      )}
      {error && <p className="spr-inline-error" role="alert">{error}</p>}
      {notice && <p className="spr-inline-success" role="status"><CheckCircle2 size={14} aria-hidden="true" /> {notice}</p>}
      <div className="ssr-actions">
        {section.approved ? (
          <button type="button" className="spr-button" disabled={locked || !note.trim()} onClick={() => review(false)}>
            <RotateCcw size={15} aria-hidden="true" />{busy === 'review' ? 'Saving…' : 'Return for changes'}
          </button>
        ) : (
          <button type="button" className="spr-button spr-button-primary" disabled={locked || !note.trim()} onClick={() => review(true)}>
            <CheckCircle2 size={15} aria-hidden="true" />{busy === 'review' ? 'Saving…' : 'Approve section'}
          </button>
        )}
        {section.kind === 'authored' && (
          <button type="button" className="spr-button" disabled={locked || !note.trim()} onClick={rewrite}>
            <RefreshCw size={15} aria-hidden="true" />{busy === 'rewrite' ? 'Starting…' : 'Rewrite section'}
          </button>
        )}
      </div>
      {!note.trim() && <p className="spe-muted">Add a review note to approve, return or rewrite.</p>}
      <div className="ssr-nav">
        <button type="button" className="spr-button" disabled={locked || index <= 0} onClick={() => select(sections[index - 1])}>Previous</button>
        <button type="button" className="spr-button" disabled={locked || index >= sections.length - 1} onClick={() => select(sections[index + 1])}>Next</button>
      </div>
    </div>
  );
}

SalesProposalSectionReview.propTypes = {
  proposalId: PropTypes.string.isRequired,
  dealId: PropTypes.string,
  workspace: PropTypes.shape({ current: PropTypes.object }),
  pageNumber: PropTypes.number.isRequired,
  onGoToPage: PropTypes.func.isRequired,
  onUpdated: PropTypes.func.isRequired,
  onReviewed: PropTypes.func.isRequired,
  /** 'next-unapproved' or 'first-blocked': the section to open first. */
  focus: PropTypes.string,
};
