import React, { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'

// Searchable help articles. Search looks at the words people read (titles, summaries, headings, text, steps,
// table cells, chart descriptions), word by word, so "line list folder" finds a section with all three words in
// any order. Results are ranked (title > heading > text) and listed by section with the words highlighted;
// picking one opens the article and scrolls to that section.
// Filler words are skipped so "how do I preview a file" searches for "preview" and "file".
const FILLER = new Set(['a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for', 'from', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'the', 'to', 'what', 'when', 'where', 'which', 'why', 'with'])
const words = query => {
  const all = query.toLowerCase().split(/[^\p{L}\p{N}&#.]+/u).map(word => word.replace(/^[.#]+|[.#]+$/g, '')).filter(Boolean)
  const kept = all.filter(word => !FILLER.has(word))
  return kept.length ? kept : all
}
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function sectionText(section) {
  return [section.body, ...(section.steps || []), section.image?.alt,
    ...(section.table ? [...section.table.columns, ...section.table.rows.flat()] : [])].filter(Boolean).join(' • ')
}

function search(articles, terms) {
  const hits = []
  for (const article of articles) {
    const head = `${article.title} ${article.summary}`.toLowerCase()
    for (const section of article.sections) {
      const text = sectionText(section)
      const haystack = `${head} ${section.heading} ${text}`.toLowerCase()
      if (!terms.every(term => haystack.includes(term))) continue
      const score = terms.reduce((sum, term) => sum
        + (article.title.toLowerCase().includes(term) ? 6 : 0)
        + (section.heading.toLowerCase().includes(term) ? 4 : 0)
        + (article.summary.toLowerCase().includes(term) ? 2 : 0)
        + (text.toLowerCase().includes(term) ? 1 : 0), 0)
      hits.push({ article, section, text, score })
    }
  }
  return hits.sort((a, b) => b.score - a.score)
}

function snippet(text, terms) {
  const lower = text.toLowerCase()
  const at = Math.min(...terms.map(term => lower.indexOf(term)).filter(index => index >= 0))
  if (!Number.isFinite(at)) return text.length > 160 ? `${text.slice(0, 160)}…` : text
  const start = Math.max(0, at - 60)
  return `${start ? '…' : ''}${text.slice(start, start + 170)}${start + 170 < text.length ? '…' : ''}`
}

function Highlight({ text, terms }) {
  if (!terms.length || !text) return text || null
  const parts = String(text).split(new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi'))
  return parts.map((part, index) => index % 2
    ? <mark key={index} className="rounded bg-amber-200 px-0.5 text-inherit dark:bg-amber-700/60">{part}</mark> : part)
}
Highlight.propTypes = { text: PropTypes.string, terms: PropTypes.arrayOf(PropTypes.string).isRequired }

function Steps({ ordered, children }) {
  const List = ordered ? 'ol' : 'ul'
  return <List className={`mt-2 ${ordered ? 'list-decimal' : 'list-disc'} space-y-2 pl-5 text-sm leading-5 text-slate-600 dark:text-slate-300`}>{children}</List>
}
Steps.propTypes = { ordered: PropTypes.bool, children: PropTypes.node.isRequired }

// The topics are listed under the article, so the guidance for the current page is read first, also on a phone.
export default function HelpArticleBrowser({ articles, selectedArticleId }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(selectedArticleId)
  const [target, setTarget] = useState(null)
  const articleRef = useRef(null)
  const terms = useMemo(() => words(query), [query])
  const hits = useMemo(() => terms.length ? search(articles, terms) : [], [articles, terms])
  const matchedIds = useMemo(() => new Set(hits.map(hit => hit.article.id)), [hits])
  const topics = terms.length ? articles.filter(item => matchedIds.has(item.id)) : articles
  // Typing clears the picked topic, so the best match shows; a topic or result the reader picks stays open.
  const article = articles.find(item => item.id === selected) || hits[0]?.article || articles.find(item => item.id === selectedArticleId) || articles[0]

  const open = (articleId, heading = null) => { setSelected(articleId); setTarget({ articleId, heading }) }
  useEffect(() => {
    if (!target || target.articleId !== article?.id) return
    if (!target.heading) { articleRef.current?.scrollIntoView({ block: 'start' }); return }
    const node = [...(articleRef.current?.querySelectorAll('[data-help-section]') || [])].find(item => item.dataset.helpSection === target.heading)
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [target, article])

  const control = 'rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 dark:border-slate-700 dark:bg-slate-900'
  const showTerms = target?.heading ? terms : []
  const topicNav = <nav aria-label="Help knowledge topics" className="my-4 flex flex-wrap gap-2">
    {topics.map(item => <button type="button" key={item.id} className={`${control} ${article?.id === item.id ? '!border-blue-500 !bg-blue-50 !text-blue-700 dark:!bg-blue-950 dark:!text-blue-200' : ''}`} aria-current={article?.id === item.id ? 'page' : undefined} onClick={() => open(item.id)}>{item.title}</button>)}
  </nav>
  return <div>
    <label className="block text-xs font-semibold" htmlFor="help-article-search">Search knowledge base</label>
    <div className="relative mt-2">
      <input id="help-article-search" type="text" className={`${control} h-10 w-full pr-16`} placeholder="Search topics, metrics or questions" value={query} autoComplete="off"
        onChange={event => { setQuery(event.target.value); setSelected(event.target.value.trim() ? null : selected); setTarget(null) }}
        onKeyDown={event => {
          if (event.key === 'Enter' && hits[0]) { event.preventDefault(); open(hits[0].article.id, hits[0].section.heading) }
          if (event.key === 'Escape' && query) { event.stopPropagation(); setQuery(''); setTarget(null) }
        }} />
      {query && <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white" onClick={() => { setQuery(''); setTarget(null) }}>Clear</button>}
    </div>

    {terms.length > 0 && <div className="mt-3" aria-live="polite">
      <p className="text-xs text-slate-500 dark:text-slate-400" role="status">{hits.length
        ? `${hits.length} section${hits.length === 1 ? '' : 's'} in ${matchedIds.size} topic${matchedIds.size === 1 ? '' : 's'}. Press Enter to open the best match.`
        : 'No matching guidance. Try fewer or other words.'}</p>
      {hits.length > 0 && <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-1 dark:border-slate-700" aria-label="Search results">
        {hits.slice(0, 30).map(hit => <li key={`${hit.article.id}:${hit.section.heading}`}>
          <button type="button" onClick={() => open(hit.article.id, hit.section.heading)}
            className={`w-full rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ${target?.articleId === hit.article.id && target?.heading === hit.section.heading ? 'bg-blue-50 dark:bg-blue-950' : ''}`}>
            <span className="block font-medium text-slate-900 dark:text-white"><Highlight text={hit.article.title} terms={terms} /> › <Highlight text={hit.section.heading} terms={terms} /></span>
            <span className="mt-0.5 block text-xs leading-5 text-slate-600 dark:text-slate-300"><Highlight text={snippet(hit.text, terms)} terms={terms} /></span>
          </button>
        </li>)}
      </ul>}
    </div>}

    {article && <article ref={articleRef} className="mt-4 scroll-mt-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900" aria-labelledby="help-article-title">
      <h3 id="help-article-title" className="text-lg font-semibold">{article.title}</h3>
      <p className="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300">{article.summary}</p>
      {article.sections.map(section => <section key={section.heading} data-help-section={section.heading} className={`mt-4 scroll-mt-4 ${target?.heading === section.heading ? '-mx-2 rounded-md bg-amber-50 px-2 py-1 dark:bg-amber-950/30' : ''}`}>
        <h4 className="text-base font-semibold"><Highlight text={section.heading} terms={showTerms} /></h4>
        {section.image && <a href={section.image.src} target="_blank" rel="noreferrer" title="Open full size"><img src={section.image.src} alt={section.image.alt} className="mt-2 w-full rounded-lg border border-slate-200 bg-white dark:border-slate-700" loading="lazy" /></a>}
        {section.body && <p className="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300"><Highlight text={section.body} terms={showTerms} /></p>}
        {section.steps?.length > 0 && <Steps ordered={section.ordered}>{section.steps.map(step => <li key={step}><Highlight text={step} terms={showTerms} /></li>)}</Steps>}
        {section.table && <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700" role="region" aria-label={section.heading} tabIndex={0}>
          <table className={`w-full border-collapse text-left text-sm ${section.table.columns.length === 2 ? 'table-fixed' : ''}`}>
            {/* Two-column tables share one split, so the columns line up from section to section. */}
            {section.table.columns.length === 2 && <colgroup><col className="w-2/5 sm:w-1/3" /><col /></colgroup>}
            <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr>{section.table.columns.map((column, index) => <th key={`${column}-${index}`} scope="col" className="px-3 py-2 font-semibold">{column}</th>)}</tr></thead>
            <tbody>{section.table.rows.map(row => <tr key={row.join('|')} className="border-t border-slate-200 align-top dark:border-slate-700">
              {row.map((cell, index) => index === 0
                ? <th key={index} scope="row" className="break-words px-3 py-2 font-semibold text-slate-900 dark:text-white"><Highlight text={cell} terms={showTerms} /></th>
                : <td key={index} className="break-words px-3 py-2 font-normal leading-5 text-slate-600 dark:text-slate-300"><Highlight text={cell} terms={showTerms} /></td>)}
            </tr>)}</tbody>
          </table>
        </div>}
      </section>)}
    </article>}
    {(topics.length > 1 || topics[0]?.id !== article?.id) && topics.length > 0 && <div className="mt-6"><h3 className="text-sm font-semibold">More topics</h3>{topicNav}</div>}
  </div>
}

HelpArticleBrowser.propTypes = {
  selectedArticleId: PropTypes.string.isRequired,
  articles: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired, title: PropTypes.string.isRequired, summary: PropTypes.string.isRequired,
    sections: PropTypes.arrayOf(PropTypes.shape({
      heading: PropTypes.string.isRequired,
      body: PropTypes.string,
      steps: PropTypes.arrayOf(PropTypes.string),
      ordered: PropTypes.bool,
      image: PropTypes.shape({ src: PropTypes.string.isRequired, alt: PropTypes.string.isRequired }),
      table: PropTypes.shape({ columns: PropTypes.arrayOf(PropTypes.string).isRequired, rows: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string)).isRequired }),
    })).isRequired,
  })).isRequired,
}
