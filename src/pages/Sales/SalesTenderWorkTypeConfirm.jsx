import { forwardRef, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import salesService from '../../services/sales.service';

const MAX_TYPES = 3;

/**
 * "Confirm type of work": shown when the tender analysis could not tell the type of work with
 * confidence. The person picks one to three work types; the next generation uses their methods.
 * Nothing is confirmed automatically (RADAI_PROPOSAL_RULES §3, §7).
 */
const SalesTenderWorkTypeConfirm = forwardRef(function SalesTenderWorkTypeConfirm({ proposalId, disabled = false }, ref) {
  const [state, setState] = useState({ loading: true, options: [], work: null, error: '' });
  const [chosen, setChosen] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    salesService.getTenderAnalysis(proposalId, { signal: controller.signal })
      .then((data) => {
        const work = data?.analysis?.classification?.work_type || null;
        setState({ loading: false, options: data?.work_type_options || [], work, error: '' });
        setChosen(work?.confirmed?.values || (work?.value ? [work.value] : []));
      })
      .catch((failure) => {
        if (failure?.name !== 'CanceledError') setState({ loading: false, options: [], work: null, error: 'The tender analysis could not be loaded.' });
      });
    return () => controller.abort();
  }, [proposalId]);

  const toggle = (value) => setChosen((items) => (items.includes(value)
    ? items.filter((item) => item !== value)
    : items.length < MAX_TYPES ? [...items, value] : items));

  const confirm = async () => {
    setBusy(true);
    setNotice('');
    try {
      const result = await salesService.confirmTenderWorkType(proposalId, chosen);
      setState((current) => ({ ...current, work: { ...current.work, confirmed: result.confirmed } }));
      setNotice('Confirmed. Generate a new version to write the methods for this type of work.');
    } catch (failure) {
      const data = failure?.response?.data;
      setNotice((Array.isArray(data?.work_types) ? data.work_types[0] : data?.work_types) || data?.detail || 'The type of work could not be confirmed.');
    } finally {
      setBusy(false);
    }
  };

  const { work } = state;
  return (
    <section ref={ref} className="ssr-finding" aria-labelledby="ssr-work-type-title">
      <h3 id="ssr-work-type-title" className="ssr-fix-title">Confirm type of work</h3>
      {state.loading && <p className="spe-muted">Loading the tender analysis…</p>}
      {state.error && <p className="spe-muted" role="alert">{state.error}</p>}
      {!state.loading && !state.error && (
        <>
          <p className="spe-muted">
            {work?.confirmed?.values?.length
              ? `Confirmed by ${work.confirmed.by || 'a reviewer'}: ${work.confirmed.labels.join(', ')}.`
              : `RADAI read the tender as ${work?.label || 'not found'} (${work?.confidence || 'low'} confidence). Choose up to ${MAX_TYPES}.`}
          </p>
          <fieldset className="ssr-bullets" disabled={disabled || busy}>
            <legend className="ssr-sr">Type of work</legend>
            {state.options.map((option) => (
              <label key={option.value} style={{ display: 'block' }}>
                <input type="checkbox" checked={chosen.includes(option.value)} onChange={() => toggle(option.value)} />{' '}
                {option.label}
              </label>
            ))}
          </fieldset>
          <button type="button" className="ssr-fix-action" disabled={disabled || busy || !chosen.length} onClick={confirm}>
            {busy ? 'Confirming…' : 'Confirm'}
          </button>
          {notice && <p className="spe-muted" role="status">{notice}</p>}
        </>
      )}
    </section>
  );
});

SalesTenderWorkTypeConfirm.propTypes = {
  proposalId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  disabled: PropTypes.bool,
};

export default SalesTenderWorkTypeConfirm;
