import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Sparkles } from 'lucide-react';
import analyticsService from '../../services/analyticsService';
import { amount, updatedAt } from './aiKpiFormat';

const QUESTIONS = ['Explain my KPIs in simple words', 'What should I do first to reach my targets?', 'Write a short update for my manager'];

export default function AIKpiAssistant({ department, available }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ask = async text => {
    setQuestion(text); setBusy(true); setError(''); setAnswer(null);
    try { setAnswer(await analyticsService.askAIKpis({ question: text, department })); }
    catch (err) { setError(err?.response?.status === 429 ? 'You have asked many questions this hour. Try again later.' : err?.response?.data?.detail || 'The AI service did not answer. Try again.'); }
    finally { setBusy(false); }
  };
  return <section className="kt-panel" aria-labelledby="kt-ask"><header><h3 id="kt-ask"><Sparkles aria-hidden="true" /> Ask RADAI AI</h3><p className="kt-note">Get your KPI figures explained in plain language. Only KPI totals and your question go to the AI service, never staff names, cost rates or invoiced hours.</p></header>
    <div className="kt-ask">{!available ? <p className="kt-empty">The AI service is not set up, so questions are not available. The figures and forecast above still work.</p> : <>
      <div className="kt-actions">{QUESTIONS.map(text => <button key={text} type="button" disabled={busy} onClick={() => ask(text)}>{text}</button>)}</div>
      <form onSubmit={e => { e.preventDefault(); ask(question.trim()); }}><input type="text" aria-label="Your KPI question" placeholder="Or type your own question. Do not include staff names." value={question} maxLength={500} onChange={e => setQuestion(e.target.value)} /><button type="submit" className="kt-primary" disabled={busy || question.trim().length < 3}>{busy ? 'Thinking…' : 'Ask'}</button></form>
      <div aria-live="polite" aria-busy={busy}>{busy && <p className="kt-note">Reading your KPI figures. This can take up to a minute.</p>}{answer && <article className="kt-answer"><p>{answer.summary}</p>
        {answer.points.length > 0 && <><h4>What the figures show</h4><ul>{answer.points.map(text => <li key={text}>{text}</li>)}</ul></>}
        {answer.actions.length > 0 && <><h4>Suggested next steps</h4><ol>{answer.actions.map(text => <li key={text}>{text}</li>)}</ol></>}
        {answer.unverified.length > 0 && <p className="kt-warn"><strong>Check these numbers:</strong> {answer.unverified.map(amount).join(', ')}. They are not in the KPI figures.</p>}
        <p className="kt-note">Written by AI from the figures at {updatedAt(answer.figures_at)}, Dubai time. Check it before you share it.</p></article>}</div>
      {error && <p className="kt-error" role="alert">{error}</p>}</>}</div></section>;
}
AIKpiAssistant.propTypes = { department: PropTypes.string.isRequired, available: PropTypes.bool };
