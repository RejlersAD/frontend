import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Activity, BookOpen, ChevronDown, ClipboardList, Cpu, FileText, Link2, Settings2, Sparkles, Users } from "lucide-react";

// One obvious way into a project's pages from its chat: Project ▾ lists every tab of the project page.
export const PROJECT_PAGES = [
  ["Overview", Sparkles, "Summary, recent chats and quick start"],
  ["Instructions", BookOpen, "How RADAI should answer in this project"],
  ["Knowledge", FileText, "Documents RADAI can cite"],
  ["Register", ClipboardList, "Deliverables, status, progress and SPI"],
  ["Models", Cpu, "AI models members can use"],
  ["Members", Users, "People and their roles"],
  ["Activity", Activity, "Who changed what"],
  ["Connections", Link2, "Linked RADAI project and its live pulse"],
];

export default function RadaiProjectMenu({ projectName, onOpen }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  return (
    <div className="relative" ref={root}>
      <button type="button" onClick={() => setOpen((value) => !value)} className="radai-ai-context-toggle"
        aria-haspopup="menu" aria-expanded={open} aria-label={`Project settings for ${projectName}`} title="Project overview, instructions, knowledge, models, members, activity and connections">
        <Settings2 size={16} /><span className="radai-ai-toggle-label">Project</span><ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" aria-label={`${projectName} pages`}
          className="absolute right-0 top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[var(--rd-border-soft)] bg-[var(--rd-surface)] p-1.5 shadow-xl">
          <div className="truncate px-2.5 pb-1.5 pt-1 text-xs font-semibold text-[var(--rd-text-muted)]" title={projectName}>{projectName}</div>
          {PROJECT_PAGES.map(([tab, Icon, hint]) => (
            <button key={tab} type="button" role="menuitem" onClick={() => { setOpen(false); onOpen(tab); }}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-[var(--rd-surface-subtle)] focus-visible:bg-[var(--rd-surface-subtle)] focus-visible:outline-none">
              <Icon size={16} className="mt-0.5 shrink-0 text-[var(--rd-primary)]" aria-hidden="true" />
              <span className="min-w-0"><span className="block text-sm font-medium">{tab}</span><span className="block truncate text-xs text-[var(--rd-text-muted)]">{hint}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

RadaiProjectMenu.propTypes = { projectName: PropTypes.string.isRequired, onOpen: PropTypes.func.isRequired };
