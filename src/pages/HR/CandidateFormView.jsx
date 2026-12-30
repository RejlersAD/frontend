import PropTypes from 'prop-types'
import { cvSections } from './candidateCvUtils'
import { DOCUMENT_STATUS, documentRows } from './joiningDocuments'

export default function CandidateFormView({ schema, data, attachments = [], showDocuments = true }) {
  const sections = schema.kind === 'cv' || schema.sections.some(section => section.key === 'competence') ? cvSections(schema) : schema.sections
  return <div className="cf-review">{sections.map(section => {
    if (section.key === 'relatives' && !data.relatives_question?.has_relatives) return null
    if (section.key === 'documents') return showDocuments && <section key="documents"><h3>{section.title}</h3><div className="cf-review-row"><dl>{documentRows(schema, data, attachments).map(row => <div key={row.kind}><dt>{row.label}</dt><dd>{row.files.map(file => file.name).join('\n') || (row.note ? `${DOCUMENT_STATUS[row.status]}: ${row.note}` : row.status === 'missing' ? 'Not provided' : DOCUMENT_STATUS[row.status])}</dd></div>)}</dl></div></section>
    const values = section.repeatable ? data[section.key] || [] : [data[section.key] || {}]
    return <section key={section.viewKey || section.key}><h3>{section.title}</h3>{values.length ? values.map((row, index) => <div className="cf-review-row" key={index}>{section.repeatable && <h4>Entry {index + 1}</h4>}<dl>{section.fields.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{typeof row[field.key] === 'boolean' ? row[field.key] ? 'Yes' : 'No' : row[field.key] || 'Not provided'}</dd></div>)}</dl></div>) : <p>No entries</p>}</section>
  })}{schema.declaration && <section><h3>Company-template declaration</h3><p>{schema.declaration.replace(/\{([^}]+)\}/g, (_, key) => data.beneficiary?.[key] || '________')}</p><p>{schema.signature_note}</p></section>}</div>
}
CandidateFormView.propTypes = { schema: PropTypes.object.isRequired, data: PropTypes.object.isRequired, attachments: PropTypes.array, showDocuments: PropTypes.bool }
