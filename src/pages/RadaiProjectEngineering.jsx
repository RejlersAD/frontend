import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { ArrowRight, CalendarClock, Cpu, Link2, MessageCircle, Sparkles } from 'lucide-react'
import { listAISkills } from '../services/radaiIntelligence.service'

// Project › Engineering: the engineering deliverables RADAI can do for this project. Everything RUNS IN THE CHAT:
// a card opens a project chat with that skill on and its request typed in; the AI checks the project folder and
// proposes the action under its answer, and the AI model chosen in the chat box reads the drawings as a second check.
// The skills come from the server's skill catalog (Engineering category), so a new skill appears here on its own.
const CATEGORY = 'Engineering'

export default function RadaiProjectEngineering({ project, card, muted, onOpenTab, onStartChat }) {
  const [skills, setSkills] = useState(null)
  const linked = Boolean(project.enterprise_project_id)

  useEffect(() => {
    let live = true
    listAISkills().then(result => { if (live) setSkills([...(result.results || []), ...(result.custom || [])].filter(row => row.category === CATEGORY)) })
      .catch(() => { if (live) setSkills([]) })
    return () => { live = false }
  }, [])

  const sectionTitle = 'flex items-center gap-2 text-sm font-semibold'
  return <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
    <div className={card}>
      <div className={sectionTitle}><Sparkles size={16} />Engineering deliverables, done in the chat</div>
      <p className={`mt-1 max-w-3xl text-sm ${muted}`}>Pick a deliverable: a project chat opens with the request ready to send. RADAI checks this project&apos;s files, then proposes the run under its answer.</p>
      <p className={`mt-2 flex items-start gap-2 text-sm ${muted}`}><Cpu size={15} className="mt-0.5 shrink-0" />
        <span>For the best accuracy, choose a model in the chat box (e.g. Claude). It reads every drawing alongside the drawing text. Lines both readings found are marked &ldquo;Confirmed twice&rdquo;; the rest are marked &ldquo;Verify&rdquo; for an engineer to check. On Auto, the first model with a working API key is used.</span></p>
      {!linked && <p className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--rd-warning)]/40 bg-[var(--rd-warning-soft)] px-4 py-2.5 text-sm" role="status">
        <Link2 size={15} />Link this AI project to an enterprise project so RADAI can read and save files in its project folder.
        <button type="button" className="font-medium text-[var(--rd-primary)] hover:underline" onClick={() => onOpenTab('Connections')}>Open Connections</button>
      </p>}
    </div>

    {skills === null ? <p className={`text-sm ${muted}`} role="status">Loading…</p>
      : <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:grid-cols-3">
        {skills.map(skill => <div key={skill.id} className={`${card} flex flex-col`}>
          <div className={sectionTitle}><span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--rd-primary-soft)] text-[var(--rd-primary)]"><MessageCircle size={16} /></span>{skill.name}</div>
          <p className={`mt-2 text-sm ${muted}`}>{skill.description}</p>
          {skill.output && <p className="mt-2 text-xs text-[var(--rd-text-faint)]">Gives: {skill.output}</p>}
          <button type="button" onClick={() => onStartChat(skill.id)} className="mt-auto inline-flex items-center gap-1 pt-4 text-left text-sm font-medium text-[var(--rd-primary)] hover:underline">Do it in chat<ArrowRight size={14} /></button>
        </div>)}
        <div className={`${card} flex flex-col`}>
          <div className={sectionTitle}><span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--rd-primary-soft)] text-[var(--rd-primary)]"><CalendarClock size={16} /></span>Import P6 schedule (.xer)</div>
          <p className={`mt-2 text-sm ${muted}`}>Match Primavera P6 activities to the deliverables register and update planned dates. You review every match before it is applied.</p>
          <button type="button" onClick={() => onOpenTab('Register')} className="mt-auto inline-flex items-center gap-1 pt-4 text-left text-sm font-medium text-[var(--rd-primary)] hover:underline">Open Register<ArrowRight size={14} /></button>
        </div>
      </div>}
  </div>
}

RadaiProjectEngineering.propTypes = {
  project: PropTypes.object.isRequired, card: PropTypes.string, muted: PropTypes.string,
  onOpenTab: PropTypes.func.isRequired, onStartChat: PropTypes.func.isRequired,
}
