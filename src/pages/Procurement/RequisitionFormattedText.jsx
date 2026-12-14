import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { isRichText } from './requisitionPlainText';
import { cleanRichHtml } from './requisitionRichHtml';
import './RequisitionFormattedText.css';

/** Read-only PR text: formatted when it was formatted, plain text otherwise. */
export default function RequisitionFormattedText({ value, fallback = '—', className = '' }) {
  const rich = isRichText(value);
  const html = useMemo(() => (rich ? cleanRichHtml(value) : ''), [rich, value]);
  if (!rich) return <p className={`${className} whitespace-pre-wrap`}>{value || fallback}</p>;
  // Sanitised above by an allowlist of text, list, link and table tags.
  return <div className={`${className} pr-rich-text`} data-table-typography="preserve" dangerouslySetInnerHTML={{ __html: html }} />;
}

RequisitionFormattedText.propTypes = { value: PropTypes.string, fallback: PropTypes.string, className: PropTypes.string };
