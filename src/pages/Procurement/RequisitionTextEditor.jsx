import { useRef } from 'react';
import PropTypes from 'prop-types';
import PurchaseOrderNarrativeEditor from './PurchaseOrderNarrativeEditor';
import { cleanRichHtml, fromEditorHtml, toEditorHtml } from './requisitionRichHtml';
import './RequisitionFormattedText.css';

/** The purchase order editor, for the two formatted fields on a PR. */
export default function RequisitionTextEditor({ name, label, value = '', onChange, placeholder, invalid = false }) {
  // Keep the editor's own HTML for text typed here: handing back a converted
  // copy would replace the content and lose the cursor on every keystroke.
  const typed = useRef({ stored: null, html: '' });
  const html = typed.current.stored === (value || '') ? typed.current.html : toEditorHtml(value);

  return <div className="pr-text-editor">
    <PurchaseOrderNarrativeEditor
      requisition name={name} label={label} placeholder={placeholder} invalid={invalid}
      value={html} cleanPaste={cleanRichHtml}
      onChange={next => {
        const stored = fromEditorHtml(next);
        typed.current = { stored, html: next };
        onChange(stored);
      }}
    />
  </div>;
}

RequisitionTextEditor.propTypes = {
  name: PropTypes.string.isRequired, label: PropTypes.string.isRequired, value: PropTypes.string,
  onChange: PropTypes.func.isRequired, placeholder: PropTypes.string, invalid: PropTypes.bool,
};
