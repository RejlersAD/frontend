import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle2, ChevronLeft, ChevronRight, FileText, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import salesService from '../../services/sales.service';
import { includeEvidence as addEvidence } from "./proposalEvidenceInclude";
import { findingBullets, issueRows, reviewSections } from './standardProposalPresentation';
import SalesProposalEvidence from './SalesProposalEvidence';
import SalesTenderWorkTypeConfirm from './SalesTenderWorkTypeConfirm';

const POLL_MS = 4000;
const STATE_LABEL = { failed: 'Not drafted', blocked: 'Issues to fix', approved: 'Approved', review: 'To review' };
const stateOf = (section) => (section.system.length ? 'failed' : section.blockers.length ? 'blocked' : section.approved ? 'approved' : 'review');
const pageLabel = (pages) => (Array.isArray(pages) ? (pages[0] === pages[1] ? `p. ${pages[0]}` : `pp. ${pages[0]}–${pages[1]}`) : '');
const onPage = (sections, page) => sections.find((item) => item.pages && page >= item.pages[0] && page <= item.pages[1]) || null;
const errorText = (failure, fallback) => {
  const data = failure?.response?.data;
  const first = (value) => (Array.isArray(value) ? value[0] : value);
  return first(data?.expected_version) || first(data?.section_key) || first(data?.reason)
    || first(data?.requirement_reviews) || first(data?.detail) || fallback;
};

function requirementChoices(section, requirement, canConfirmGap) {
  if (!requirement) return [];
  return [
    ['proposal_content', 'Proposal content'],
    ['supporting_evidence', 'Enclosed supporting evidence'],
    ...(section.key === 'qs' ? [['approved_qualification', 'Approved qualification']] : []),
    ...(section.key === 'schedule' ? [['schedule_commitment', 'Schedule commitment']] : []),
    ...(requirement.engineering_deliverable ? [['engineering_deliverable', 'Engineering deliverable']] : []),
    ...(['conditional', 'optional'].includes(requirement.applicability) ? [['not_applicable', 'Not applicable']] : []),
    ...(canConfirmGap && section.kind === 'authored' ? [['confirmed_gap', 'Confirmed missing technical response']] : []),
    ...(requirement.kind === 'commercial' ? [['commercial_workflow', 'Commercial workflow']] : []),
    ...(requirement.kind === 'post_award' ? [['post_award', 'Post-award obligation']] : []),
    ['pending_clarification', 'Pending clarification'],
    ['unresolved_mandatory', 'Unresolved mandatory requirement'],
  ];
}

/**
 * "Section review" panel of the review canvas: approve, return or rewrite the section shown on
 * the current page, next to the PDF. Same commands as the Write tab of the proposal workspace.
 */
export default function SalesProposalSectionReview({ proposalId, dealId = '', workspace, pageNumber, onGoToPage, onUpdated, onReviewed, onEdit = null, focus = '' }) {
  const current = workspace?.current;
  const sections = useMemo(() => reviewSections(current?.content), [current]);
  const [chosen, setChosen] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [decision, setDecision] = useState(null);
  const uploadRef = useRef(null);
  const noteRef = useRef(null);
  const workTypeRef = useRef(null);
  const pageSection = onPage(sections, pageNumber);
  const section = sections.find((item) => item.key === chosen) || pageSection || sections[0] || null;
  const index = section ? sections.indexOf(section) : -1;
  const running = Boolean(job && ['queued', 'running'].includes(job.status));
  const locked = Boolean(busy) || running;
  const draft = decision?.section === section?.key ? decision : null;
  const selected = current?.content?.requirement_matrix?.find((item) => item.id === draft?.requirement_id);
  const assessment = current?.content?.compliance_matrix?.find((row) => row.requirement_id === selected?.id);
  const confirmingGap = draft?.disposition === 'confirmed_gap';
  const clauseBasis = confirmingGap || ['not_applicable', 'pending_clarification', 'unresolved_mandatory'].includes(draft?.disposition);
  const workflowBasis = ['commercial_workflow', 'post_award'].includes(draft?.disposition);
  const contentSection = current?.content?.sections?.find((item) => item.key === section?.key);
  const allowedSection = ['authored', 'evidence', 'not_applicable'].includes(section?.kind);
  const intelligence = current?.content?.requirement_coverage?.schema === 'tender_intelligence_v1';
  const clauseSearch = query.trim().toLowerCase();
  const matching = useMemo(() => (current?.content?.requirement_matrix || []).filter((row) => clauseSearch
    ? `${row.id} ${row.requirement_text} ${row.source_file} ${row.package_keys?.join(' ')}`.toLowerCase().includes(clauseSearch)
    : row.suggested_sections?.includes(section?.key) || contentSection?.requirement_ids?.includes(row.id)),
  [current, section?.key, contentSection, clauseSearch]);
  const basisOptions = draft?.disposition === 'supporting_evidence'
    ? (contentSection?.attachments || []).filter((item) => item.reuse_status !== 'pending_approval')
      .map((item) => [item.id, item.name])
    : (contentSection?.paragraphs || []).filter((item) => item.kind !== 'generated' && item.text)
      .map((item) => [item.id, item.text.replace(/\s+/g, ' ').slice(0, 160)]);
  const readyDecision = Boolean(draft?.disposition && (clauseBasis || draft.basis?.trim()));

  // Follow the page while no review note is being written.
  useEffect(() => { if (!note && pageSection) setChosen(pageSection.key); }, [note, pageSection]);

  // Opened from "Continue review" / "Resolve issues": go to that section once the PDF can show it.
  const focusTarget = useMemo(() => {
    if (focus === 'next-unapproved') return sections.find((item) => !item.approved) || null;
    if (focus === 'first-blocked') return sections.find((item) => item.blockers.length || item.system.length)
      || sections.find((item) => !item.approved) || null;
    // Opened from the Write tab's Preview: go to the section selected there.
    return (focus && sections.find((item) => item.key === focus)) || null;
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
          const message = `Saved as proposal version ${next.result_version}. The updated PDF is now shown.`;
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
    setDecision(null); setQuery('');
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
      ...(!intelligence ? { compliance_matrix: current.content?.compliance_matrix || [] } : {}),
      ...((approved || confirmingGap) && readyDecision ? { requirement_reviews: [{ requirement_id: draft.requirement_id,
        disposition: draft.disposition, basis: clauseBasis ? draft.requirement_id : draft.basis.trim(), note: note.trim() }] } : {}),
    });
    setNote('');
    setDecision(null);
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
      expected_version: current.version, reason: note.trim() || 'Company evidence updated', evidence_only: true,
    });
    setJob(result.job);
  });
  const evidenceKeys = new Set(current?.evidence_sections || []);
  const canUpload = Boolean(section && (section.kind === 'evidence' || evidenceKeys.has(section.key)));
  const bullets = useMemo(() => findingBullets(section), [section]);
  const rows = useMemo(() => issueRows(section, { canUpload }), [section, canUpload]);
  // Each issue's action: Write opens the section in the Edit tab, Upload goes to the section's
  // document upload, Review to the reviewer decision.
  const resolve = (action) => {
    if (action === 'Write' && onEdit) { onEdit(); return; }
    const target = action === 'Upload' ? uploadRef.current : action === 'Confirm' ? workTypeRef.current : noteRef.current;
    const panel = target?.closest('.spe-panel');   // scroll the review panel only, never the page
    if (panel) panel.scrollTo({ top: panel.scrollTop + target.getBoundingClientRect().top - panel.getBoundingClientRect().top - 24, behavior: 'smooth' });
    if (action !== 'Upload' && action !== 'Confirm') noteRef.current?.focus({ preventScroll: true });
  };
  const replacingKeys = new Set(current?.evidence_replaces || []);

  if (!current) return <p className="spe-muted spe-pad">The Technical Proposal has not been generated yet.</p>;
  if (!section) return <p className="spe-muted spe-pad">This proposal has no sections to review.</p>;
  const approved = sections.filter((item) => item.approved).length;
  const state = stateOf(section);
  const remaining = sections.length - approved;

  return (
    <div className="spe-panel">
      <div className="ssr-topbar" aria-label="Section navigation">
        <button type="button" className="ssr-nav-button" aria-label="Previous section" disabled={locked || index <= 0} onClick={() => select(sections[index - 1])}><ChevronLeft size={16} aria-hidden="true" /></button>
        <strong>Section {index + 1} of {sections.length}</strong>
        <button type="button" className="ssr-nav-button" aria-label="Next section" disabled={locked || index >= sections.length - 1} onClick={() => select(sections[index + 1])}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
      <div className="ssr-progress" aria-label={`${approved} of ${sections.length} sections approved`}>
        <div><strong>Review progress</strong><span>{remaining} {remaining === 1 ? 'section' : 'sections'} remaining</span></div>
        <div className="ssr-progress-track" aria-hidden="true"><span style={{ width: `${sections.length ? (approved / sections.length) * 100 : 0}%` }} /></div>
        <small>{approved} / {sections.length} approved · version {current.version}</small>
      </div>
      <div className="spe-section-pick">
        <label htmlFor="ssr-section" className="ssr-section-title">{section.title}</label>
        <div className="ssr-section-meta"><span>{pageLabel(section.pages) || 'Pages not assigned'}</span><span className={`ssr-tag ssr-${state}`}>{STATE_LABEL[state]}</span></div>
        <select id="ssr-section" value={section.key} disabled={locked}
          aria-label="Choose section"
          onChange={(event) => select(sections.find((item) => item.key === event.target.value))}>
          {sections.map((item) => (
            <option key={item.key} value={item.key}>
              {'  '.repeat(item.depth - 1)}{item.approved ? '✓ ' : ''}{item.title} {pageLabel(item.pages) && `(${pageLabel(item.pages)})`}
            </option>
          ))}
        </select>
      </div>
      {section.rft && (
        <details className="ssr-evidence-used">
          <summary>RFT instructions <small>{section.rft.location}</small></summary>
          <p className="spe-muted">{section.rft.source}</p>
          {section.rft.instructions && <p className="spe-muted">{section.rft.instructions}</p>}
          {section.rft.applicability && section.rft.applicability !== section.rft.instructions && (
            <p className="spe-muted">{section.rft.applicability}</p>
          )}
        </details>
      )}
      {state === 'failed' && (
        <p className="spe-muted">Not drafted.</p>
      )}
      {rows.length > 0 ? (
        <section className="ssr-finding" aria-labelledby="ssr-finding-title">
          <h3 id="ssr-finding-title" className="ssr-fix-title">Issues to fix <span className="ssr-times">{rows.length}</span></h3>
          <ul className="ssr-fix-list" aria-label="Issues to fix in this section">
            {rows.map((row) => (
              <li key={`${row.action}-${row.label}`} className={`ssr-fix ssr-fix-${row.kind}`}>
                <span className="ssr-fix-label" title={row.findings.map((item) => item.text).join('\n')}>
                  {row.kind === 'blocker' && <span className="ssr-sr">Blocker: </span>}{row.label}
                  {row.count > 1 && <span className="ssr-times"> ×{row.count}</span>}
                </span>
                <button type="button" className="ssr-fix-action" disabled={locked} onClick={() => resolve(row.action)}>
                  {row.action}
                </button>
              </li>
            ))}
          </ul>
          <details className="ssr-fix-details">
            <summary>Details</summary>
            <ul className="ssr-bullets">
              {bullets.map((item) => (
                <li key={`${item.kind}-${item.text}`}>
                  {item.text}{item.count > 1 && <span className="ssr-times"> ×{item.count}</span>}
                  {item.details.map((detail) => <p key={detail}>{detail}</p>)}
                </li>
              ))}
            </ul>
            {section.pages && <button type="button" className="spe-link" onClick={() => onGoToPage(section.pages[0])}>View source page</button>}
          </details>
        </section>      ) : (
        <section className="ssr-finding ssr-finding-clear"><CheckCircle2 size={18} aria-hidden="true" /><div><h3>No AI issues flagged</h3><p>Review the section and supporting evidence before approving.</p></div></section>
      )}
      {rows.some((row) => row.action === 'Confirm') && (
        <SalesTenderWorkTypeConfirm ref={workTypeRef} proposalId={proposalId} disabled={locked} />
      )}
      <details className="ssr-evidence-used">
        <summary><span>Evidence used <strong>({section.sources.length})</strong></span><small>Tender source files used by AI</small></summary>
        {section.sources.length ? (
          <ul className="ssr-sources">
            {section.sources.map((name) => <li key={name}><FileText size={13} aria-hidden="true" />{name}</li>)}
          </ul>
        ) : (
          <p className="spe-muted">No tender source was cited for this section.</p>
        )}
      </details>
      {canUpload && (
        <div ref={uploadRef}><SalesProposalEvidence
          key={section.key}
          quoteId={proposalId}
          section={section}
          replaces={replacingKeys.has(section.key)}
          disabled={locked}
          onInclude={includeEvidence}
          reviewMode
        /></div>
      )}
      <section className="ssr-decision" aria-labelledby="ssr-decision-title">
        <h3 id="ssr-decision-title">Reviewer decision</h3>
        <p>{section.approved ? 'This section is approved. Add a note to return it for changes.' : 'Confirm the finding, then approve or request a rewrite.'}</p>
        {intelligence && allowedSection && (
          <details className="ssr-evidence-used ssr-requirement-review">
            <summary>Record a tender requirement decision</summary>
            <label className="ssr-note" htmlFor="ssr-requirement-search">Find a requirement</label>
            <input id="ssr-requirement-search" type="search" value={query} disabled={locked}
              placeholder="Search ID, source, work package or text" onChange={(event) => setQuery(event.target.value)} />
            <label className="ssr-note" htmlFor="ssr-requirement">Tender requirement</label>
            <select id="ssr-requirement" value={draft?.requirement_id || ''} disabled={locked}
              onChange={(event) => setDecision({ section: section.key, requirement_id: event.target.value, disposition: '', basis: '' })}>
              <option value="">Select a requirement</option>
              {selected && !matching.slice(0, 30).includes(selected) && <option value={selected.id}>{selected.id}</option>}
              {matching.slice(0, 30).map((row) => <option value={row.id} key={row.id}>
                {row.requirement_text.slice(0, 115)}
              </option>)}
            </select>
            {matching.length > 30 && <p className="spe-muted">Showing 30 of {matching.length}. Search to narrow the list.</p>}
            {selected && <>
              <p>{selected.requirement_text}</p>
              <p className="spe-muted">{selected.source_file} · {selected.source_location}{selected.clause_location ? ` · Clause ${selected.clause_location}` : ''}</p>
              <label className="ssr-note" htmlFor="ssr-disposition">Disposition</label>
              <select id="ssr-disposition" value={draft.disposition} disabled={locked}
                onChange={(event) => setDecision({ ...draft, disposition: event.target.value, basis: '' })}>
                <option value="">Select a disposition</option>
                {requirementChoices(section, selected, assessment?.can_confirm_gap).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              {assessment?.possible_coverage && <p>Check existing text in {assessment.possible_coverage.section}: {assessment.possible_coverage.excerpt}</p>}
              {confirmingGap && <p>Confirm only after checking the whole draft. This returns the section for changes and does not approve it.</p>}
              {draft.disposition && !clauseBasis && <>
                <label className="ssr-note" htmlFor="ssr-basis">{workflowBasis ? 'Workflow reference' : 'Proposal evidence'}</label>
                {workflowBasis ? <input id="ssr-basis" maxLength={200} value={draft.basis} disabled={locked}
                  onChange={(event) => setDecision({ ...draft, basis: event.target.value })} /> : (
                  <select id="ssr-basis" value={draft.basis} disabled={locked}
                    onChange={(event) => setDecision({ ...draft, basis: event.target.value })}>
                    <option value="">{basisOptions.length ? 'Select the relevant evidence' : 'No matching evidence in this section'}</option>
                    {basisOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                )}
              </>}
            </>}
          </details>
        )}
        <label className="ssr-note" htmlFor="ssr-note">Review note</label>
        <textarea id="ssr-note" ref={noteRef} rows={3} maxLength={500} value={note} disabled={locked}
          placeholder="Record the evidence checked or explain the required change"
          onChange={(event) => setNote(event.target.value)} />
        <div className="ssr-actions">
          {confirmingGap ? (
            <button type="button" className="spr-button" disabled={locked || !note.trim() || !assessment?.can_confirm_gap}
              onClick={() => review(false)}>Confirm gap and return for changes</button>
          ) : section.approved ? (
            readyDecision ? (
              <button type="button" className="spr-button spr-button-primary" disabled={locked || !note.trim()}
                onClick={() => review(true)}><CheckCircle2 size={15} aria-hidden="true" />Save requirement decision</button>
            ) : <button type="button" className="spr-button" disabled={locked || !note.trim()} onClick={() => review(false)}><RotateCcw size={15} aria-hidden="true" />{busy === 'review' ? 'Saving…' : 'Return for changes'}</button>
          ) : (
            <button type="button" className="spr-button spr-button-primary" disabled={locked || !note.trim() || (selected && !readyDecision)} onClick={() => review(true)}><CheckCircle2 size={15} aria-hidden="true" />{busy === 'review' ? 'Saving…' : 'Approve section'}</button>
          )}
          {section.kind === 'authored' && (!selected || assessment?.disposition === 'confirmed_gap'
            && assessment.review?.section_key === section.key) && (
            <button type="button" className="spr-button" disabled={locked || !note.trim()} onClick={rewrite}><RefreshCw size={15} aria-hidden="true" />{busy === 'rewrite' ? 'Starting…' : 'Request rewrite'}</button>
          )}
        </div>
        {!note.trim() && <p className="spe-muted">A review note is required for an auditable decision.</p>}
      </section>
      {running && (
        <p className="spe-progress" role="status"><Loader2 size={15} className="ssp-spin" aria-hidden="true" />
          Rewriting {section.title}… this usually takes a few minutes. You can keep reviewing other pages.</p>
      )}
      {error && <p className="spr-inline-error" role="alert">{error}</p>}
      {notice && <p className="spr-inline-success" role="status"><CheckCircle2 size={14} aria-hidden="true" /> {notice}</p>}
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
  /** Opens the section in the Edit tab (the Write action of an issue). */
  onEdit: PropTypes.func,
  /** 'next-unapproved' or 'first-blocked': the section to open first. */
  focus: PropTypes.string,
};
