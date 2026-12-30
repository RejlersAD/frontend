/**
 * RAD Intelligence user guide and reference (the Help button on /radai-intelligence).
 *
 * One source of truth: the in-app Help drawer shows these articles (searchable), and
 * scripts/export-radai-guide.mjs turns the same list into the reference document
 * Documents/RAD Intelligence/RAD_Intelligence_User_Guide.md. Each article: { id, title, summary, sections }, where a section has a
 * heading and any of: body (text), steps (list), table ({ columns, rows }).
 * Keep wording plain: the reader is a working engineer, not a developer.
 */

const article = (id, title, summary, sections) => ({ id, title, summary, sections })

export const RADAI_GUIDE_VERSION = 'December 2026'

export const RADAI_INTELLIGENCE_ARTICLES = [
  article('getting-started', 'Getting started', 'What RAD Intelligence is, and your first five minutes.', [
    { heading: 'What it is', body: 'RAD Intelligence is the AI workspace of RADAI. You chat with an AI model about your engineering projects; answers come from your project\'s own documents and records first, with citations, and RADAI can build draft deliverables (for example a line list from P&IDs) into the project folder. Everything it produces is a DRAFT for engineering check.' },
    { heading: 'The workflow at a glance', image: { src: '/help/radai-intelligence/flow-overview.svg', alt: 'Flow chart: create the project, link the enterprise project, file the documents, ask in the chat, RADAI answers from project evidence; if a deliverable is needed, click Run, RADAI builds a draft revision, the preview opens, the engineer checks every Verify item, then approve and issue.' } },
    { heading: 'Your first five minutes', steps: [
      'Open Projects (left panel) and open your project, or create one with New project.',
      'In the project, open Files and enter the project number. RADAI opens the project\'s folder if it already exists, or creates the project and its folders.',
      'Put your documents in the standard folders (P&IDs in 5. Engineering/5.1 Process/PRO-006 P&IDs, client data in 4. Client Input Data).',
      'Click Chat in this project and ask a question, or open the Engineering tab and pick a deliverable.',
      'Click any file name in an answer to preview it on the right.',
    ] },
    { heading: 'General chat or project chat', table: { columns: ['', 'General chat', 'Project chat'], rows: [
      ['Uses', 'Your question and files you attach', 'The project\'s instructions, Knowledge, project folder, register and your attachments'],
      ['Default model', 'Gemini Flash (low cost). Questions about attached files use Claude Opus 5.5 when it is available', 'The project\'s default model (Models tab)'],
      ['Can build deliverables', 'No', 'Yes (proposes a Run card under the answer)'],
      ['Who can see it', 'Only you', 'Only you, unless you share it; project members see the project, not your chats'],
    ] } },
  ]),

  article('screen-layout', 'The screen at a glance', 'Where everything is.', [
    { heading: 'Areas', table: { columns: ['Area', 'What it is for'], rows: [
      ['Left panel', 'New chat, Search chats, your Projects, Project files, Recent chats (pin, rename, add to project, delete) and Teams & Governance.'],
      ['Toolbar', 'Projects › project name, New chat, Project menu (jump to a project tab), Project context, Full window (Esc leaves it).'],
      ['Chat', 'Your messages and RADAI\'s answers, with model used, sources, actions (Run cards) and generated documents.'],
      ['Composer', 'Type your question; + adds files, connectors, skills or web search; the model picker and the usage meter (tokens and cost) sit on the right.'],
      ['Project context (right)', 'The project instructions and the sources used in this chat.'],
      ['Preview panel (right)', 'Opens when you click a file: line lists, generated documents, cited sources, attachments. Several files open as tabs.'],
    ] } },
    { heading: 'Keyboard', steps: ['Enter sends; Shift+Enter adds a new line.', 'Esc closes the preview panel, a menu, or Full window.', 'Ctrl+K opens Global Search for any RADAI workspace.'] },
  ]),

  article('chatting', 'Chatting with RADAI', 'Ask good questions and read the answers.', [
    { heading: 'Ask well', steps: [
      'Name the document, drawing number or revision when you know it ("P&ID 30-99-00-0103 Rev C").',
      'Say the output you want: a table, a short list, a TQ draft, a comparison.',
      'Attach the file if it is not in the project yet: drag it onto the chat, paste it, or use the + button (PDF, Word, Excel, PowerPoint, CSV, text or pictures, up to 32 MB each). Files stay available for the rest of that chat.',
      'Use a skill for repeat tasks: it gives RADAI a reviewed method and output format.',
    ] },
    { heading: 'How an answer is made', image: { src: '/help/radai-intelligence/flow-answer.svg', alt: 'Flow chart: your question; RADAI gathers instructions, knowledge, project folder passages, register and engineering standard; the chosen model answers with citations, or RADAI moves to the next model with a working key; if no model is left, the message is not saved and the error names each provider and why.' } },
    { heading: 'Read the answer', table: { columns: ['You see', 'Meaning'], rows: [
      ['Model name (e.g. claude-sonnet-5-5)', 'The model that wrote this answer.'],
      ['Switched from Claude', 'Your chosen model could not answer (out of credit, key problem or busy), so RADAI used the next one. Hover to see why.'],
      ['N document sources', 'How many project files or attachments were given to the model.'],
      ['[F3], [F10]', 'Citations: the file with that number in the project folder index. Click the file under Sources considered to preview it.'],
      ['Files read in full', 'All text of the attached files, or of the project files read for an estimate, was given to the model.'],
      ['Pages and drawings seen', 'Claude was given the original pages, so it sees text, symbols, diagrams and scans. Large drawing sheets are also given enlarged. Check important items: small or unclear symbols can still be misread.'],
      ['Read X of Y pages', 'The files were only partly read; ask about one file or section for full coverage.'],
      ['Estimate', 'RADAI used its man-hour estimate method. In a project it reads the scope documents (SOW, kick-off, tender) from the project folder; name files or a folder to use those instead. Unit hours are judgement-based and need the discipline lead\'s review.'],
      ['Generated document', 'A file RADAI wrote (Preview or Download). Always marked not engineering-approved.'],
    ] } },
    { heading: 'Get an Excel, Word or PDF file', steps: [
      'Ask for it, for example "save this estimate in Excel". The file appears under the answer with Preview and Download.',
      'Or use Download as (Excel, Word, PDF, CSV) under any answer.',
      'In Excel, each table is a sheet. Totals and calculations are live formulas where they match the answer; a yellow cell with a comment is a number that does not add up, so check it.',
      'The Notes sheet says which AI model wrote the content and how much of the attached files was read.',
      'To keep it in the project, upload the downloaded file in Files.',
    ] },
    { heading: 'If RADAI does not know', body: 'RADAI answers from the project\'s documents first. When a fact is not there it says which document would contain it and where it should be filed, instead of guessing. Upload that document and ask again.' },
    { heading: 'Manage chats', steps: ['Search chats finds earlier conversations by title.', 'Pin keeps a chat at the top of Recent.', 'Add to project moves a general chat into a project and can save its attachments as project files.', 'Turn this chat into a deliverable starts a document from the conversation.'] },
  ]),

  article('models', 'Choosing the AI model', 'Auto, Claude, OpenAI, Gemini, and what the labels mean.', [
    { heading: 'The model picker', body: 'Pick a platform (Claude, OpenAI, Gemini) and a model, or Auto. Auto picks the best available model and moves on automatically if one fails. A platform marked "Out of credit" or "Not available" cannot answer right now; RADAI will use another one.' },
    { heading: 'Which model when', table: { columns: ['Need', 'Good choice'], rows: [
      ['Reading drawings and tables accurately (P&IDs, line lists)', 'Claude (Sonnet or Opus)'],
      ['Quick questions, summaries, low cost', 'Gemini Flash or Auto'],
      ['Web search for public information', 'Claude (web search runs on Claude only, if your organization allows it)'],
      ['Following your organization\'s rules', 'Only the models on your organization\'s approved list appear (Teams & Governance)'],
    ] } },
    { heading: 'Project models', body: 'A project owner can limit which models the project uses and set its default in the project\'s Models tab. The Models tab also explains why a platform is missing (no key, key disabled, out of credit, blocked by policy).' },
    { heading: 'Cost', body: 'The meter in the composer shows tokens and cost this month (or in this chat). Project AI spend and budget are on the project Overview under AI usage & budget.' },
  ]),

  article('skills', 'Skills', 'Reusable, reviewed methods for common engineering tasks.', [
    { heading: 'What a skill does', body: 'A skill gives RADAI a method and an output format for one kind of job (for example P&ID review or a TQ draft). Pick one under Start with a skill, in + › Skills, or from the project Engineering tab. The request is typed in for you; fill in the [brackets] and send.' },
    { heading: 'Engineering skills', table: { columns: ['Skill', 'Gives you'], rows: [
      ['P&ID review', 'Findings table with severity and drawing location'],
      ['Line list cross-check', 'Lines missing, extra or mismatched between a line list and the P&IDs'],
      ['Build draft line list', 'A new line list revision in the project folder, every line checked twice'],
      ['Tag consistency check', 'Duplicated, malformed or inconsistent tags across documents'],
      ['Technical risk register', 'A structured risk register from documents or notes'],
      ['Handover questions', 'Questions a new engineer should ask when taking over a package'],
      ['RADAI Process deliverables', 'Design basis, line/equipment lists and datasheets the RADAI way, with sources and a TQ list'],
    ] } },
    { heading: 'Your own skills', steps: ['Browse and create skills opens the skill library.', 'Write the method as short instruction lines and an example request.', 'Keep it private or share it with your organization (if your edition allows).', 'Custom skills never override RADAI\'s evidence and safety rules.'] },
  ]),

  article('projects', 'Projects', 'Create a project and understand its tabs.', [
    { heading: 'Create or open', steps: ['Projects › New project: give a name and description.', 'Open a project to see its tabs; Chat in this project starts a project chat.', 'Archive a project from its menu; archived projects can be restored from Archived projects.'] },
    { heading: 'Project tabs', table: { columns: ['Tab', 'What it is for'], rows: [
      ['Overview', 'Next best actions (recommendations), project health, AI usage & budget and recent activity.'],
      ['Engineering', 'Engineering deliverables as cards; each opens a project chat with the request ready.'],
      ['Instructions', 'How RADAI should behave in this project: role, goals, format, terminology, standards, evidence and constraints.'],
      ['Knowledge', 'Reference files RADAI should use; with a linked project folder they live in 4. Client Input Data.'],
      ['Files', 'The project folder (company folder standard): upload, move, preview, access and history.'],
      ['Register', 'The deliverables register, including Primavera P6 (.xer) schedule import.'],
      ['Models', 'Which AI models this project may use and its default; why a platform is unavailable.'],
      ['Members', 'People and roles (Owner, Editor, Viewer).'],
      ['Activity', 'Who did what in the project.'],
      ['Connections', 'Link to the enterprise project (needed for Files, Register and deliverables).'],
    ] } },
    { heading: 'Roles', table: { columns: ['Role', 'Can'], rows: [
      ['Owner', 'Everything, including members, models, sharing and archiving.'],
      ['Editor', 'Edit instructions and knowledge, upload files, run deliverables.'],
      ['Viewer', 'Read the project and its results; chat privately; cannot change files or start runs.'],
    ] } },
  ]),

  article('instructions-knowledge', 'Instructions and Knowledge', 'Teach RADAI about your project.', [
    { heading: 'Instructions', body: 'Seven short sections tell RADAI how to work in this project: AI role and behavior, project goals, response format, company terminology, applicable standards, evidence and citations, special constraints. Every save is a new version. Good instructions are short and specific, for example "Applicable standards: ADNOC AGES, API 520, ASME B31.3".' },
    { heading: 'Knowledge', steps: [
      'With a linked project folder, Knowledge files are stored in the project\'s 4. Client Input Data folder, so there is one copy of each document.',
      'Turn on In chat for the few files RADAI should always read with every question (design basis, project legend); about 24,000 characters of pinned text are used.',
      'All other project files are still searched for each question: RADAI reads the passages that match.',
      'Without a linked folder, Knowledge uses separate uploads (older projects).',
    ] },
  ]),

  article('project-files', 'Project files and the folder standard', 'Where documents go, and how RADAI helps you file them.', [
    { heading: 'The folder standard', body: 'Each project folder follows the company standard (up to 377 folders). The main ones:' },
    { heading: 'Main folders', table: { columns: ['Folder', 'Put here'], rows: [
      ['1. Contract & Commercial', 'Contract, POs, variations, invoices, proposals'],
      ['2. Project Management', 'Schedule (P6 .xer), reports, meetings (MoM), organisation & RACI'],
      ['3. Correspondence', 'Incoming letters and e-mails, TQ-RFI'],
      ['4. Client Input Data', 'Data received from the client, basis of design, surveys, as-builts; also Knowledge files'],
      ['5. Engineering', 'Discipline work, e.g. 5.1 Process › PRO-006 P&IDs and PRO-010 Line List'],
      ['6. Procurement', 'Requisitions, vendor offers, TBE'],
      ['7. Quality', 'Squad checks, audits & NCRs, lessons learned'],
      ['8. Deliverables & Transmittals', 'Transmittals and client comments (CRS)'],
      ['9. Archive', 'Superseded revisions (RADAI moves old line list revisions here)'],
    ] } },
    { heading: 'Departments', steps: [
      'When you create a project in its Files tab, tick the departments the project needs. Only those get folders in 5. Engineering and 8. Deliverables & Transmittals; the common folders are always there.',
      'To change it later, open Files › Departments (project owner, project manager, folder editor or administrator).',
      'A department you untick goes to the trash only when nobody has put files in it. Otherwise it stays.',
    ] },
    { heading: 'Smart filing', steps: [
      'When you upload, RADAI suggests the folder from the file name and the register (for example a CRS goes to Client Comments).',
      'The Overview recommendations flag files in the wrong place and offer to move them.',
      'Files never get deleted by RADAI: removed files go to trash and old revisions to 9. Archive.',
    ] },
    { heading: 'Access', body: 'Project Files follow the linked project\'s members plus folder access an administrator grants (Viewer, Contributor, Editor). They do not follow Teams roles. Administrators can hide test or duplicate projects from the Project files list (nothing is deleted).' },
  ]),

  article('engineering-deliverables', 'Engineering deliverables (Engineering tab)', 'Run deliverables from the chat.', [
    { heading: 'How it works', steps: [
      'Open the project Engineering tab and click Do it in chat on a deliverable (or pick the skill in the chat).',
      'Optional: choose a model in the chat box; Claude reads drawings best.',
      'Send. RADAI checks the project folder (which P&IDs exist, earlier revisions) and explains the plan.',
      'Under the answer, a Run card appears. Click Run.',
      'Follow the progress in the card. When it finishes, the result opens in the preview panel.',
    ] },
    { heading: 'Good to know', steps: [
      'Runs need a linked project (Connections) and Editor or Owner role.',
      'RADAI never claims a run has happened: only you start it with Run.',
      'Results are DRAFTS saved as a new revision; the previous one moves to 9. Archive.',
      'P&IDs import and the P6 schedule import live in the Register tab.',
    ] },
  ]),

  article('line-list', 'Draft line list from P&IDs', 'Folders, revisions and the double check.', [
    { heading: 'Where files go', table: { columns: ['', 'Folder'], rows: [
      ['P&IDs read', '5. Engineering/5.1 Process/PRO-006 P&IDs (PDF, up to 40 per run)'],
      ['Line list saved', '5. Engineering/5.1 Process/PRO-010 Line List as <project no>-PRO-010-<rev>_Line List (DRAFT).xlsx plus a summary'],
      ['Previous revision', '9. Archive'],
      ['P&ID attached in the chat', 'Saved into the P&ID folder first, then read'],
    ] } },
    { heading: 'Two readings of every drawing', body: 'Each drawing is read twice: from its drawing text (or OCR for scanned drawings) and by an AI model (the one chosen in the chat, or on Auto the first one with a working key). The Excel marks every line:' },
    { heading: 'The run, step by step', image: { src: '/help/radai-intelligence/flow-line-list.svg', alt: 'Flow chart: P&IDs from PRO-006 are read twice (drawing text or OCR, and an AI model), line numbers are merged, lines found by both readings are Confirmed twice and the rest Verify, the Excel is saved in PRO-010 with the old revision moved to 9. Archive, and the preview opens.' } },
    { heading: 'Check marks', table: { columns: ['Mark', 'Meaning', 'What to do'], rows: [
      ['Confirmed twice', 'Found by the drawing text and the AI model', 'Spot-check'],
      ['Verify', 'Found by one reading only', 'Check against the drawing'],
      ['no AI check (in the run result)', 'No AI model could read the drawings (no credit, key or busy)', 'Every line is Verify; ask an administrator to fix the AI keys and run again'],
    ] } },
    { heading: 'Not filled in', body: 'From/To, design pressure and temperature need the P&ID routing, the project legend, HMB or datasheets, and are left for the engineer. Line numbers are copied as printed; unreadable text is never guessed.' },
  ]),

  article('preview', 'Previewing documents', 'See files without leaving the chat.', [
    { heading: 'Open a preview', steps: [
      'Click a line list file under a finished run (the purple button), a file under Sources considered, an attachment name, or Preview next to a generated document.',
      'The file opens in the panel on the right; more files open as tabs (up to six).',
      'Widen gives more room; Download saves the original; ✕ or Esc closes the panel.',
    ] },
    { heading: 'What can be previewed', table: { columns: ['Type', 'Shown as'], rows: [
      ['PDF', 'Pages with zoom'],
      ['Excel (.xlsx)', 'Sheets as tables (100 rows per page); line lists also show Confirmed twice / to verify counts'],
      ['Word (.docx)', 'Reading view (layout may differ from Word)'],
      ['Outlook (.msg, .eml)', 'Message with sender, recipients and attachments list'],
      ['Images, text, CSV, ZIP', 'Image, text, or the list of files in the archive'],
    ] } },
    { heading: 'If the panel does not appear', body: 'Reload the page fully once (Ctrl+Shift+R) after an update.' },
  ]),

  article('register-p6', 'Register and P6 schedule import', 'Keep the deliverables register current.', [
    { heading: 'Register', body: 'The Register tab lists the project deliverables with status and dates. Recommendations on the Overview use it to flag late, due-soon and on-hold deliverables and missing inputs.' },
    { heading: 'Import a Primavera P6 schedule (.xer)', steps: [
      'Register › Import P6 schedule (.xer) and choose the file.',
      'RADAI groups activities by deliverable and matches them to register rows (document type, title, numbers, discipline).',
      'Review every proposed match and date; nothing is changed until you apply.',
      'Apply updates planned dates; status only moves forward.',
    ] },
  ]),

  article('recommendations', 'Next best actions (Overview)', 'What the project recommendations mean.', [
    { heading: 'Cards', table: { columns: ['Card', 'Means'], rows: [
      ['Late', 'A deliverable is past its planned date'],
      ['Waiting for inputs', 'On hold for client or other inputs'],
      ['Due soon', 'Due within the coming days'],
      ['Client documents', 'Expected client inputs are missing from 4. Client Input Data'],
      ['Register vs files', 'The register and the project folder disagree (e.g. issued but no file)'],
      ['Tidy up', 'A file is in the wrong folder; Move puts it where it belongs'],
      ['Plan / Set up', 'Undated deliverables, or the project folder is not set up'],
    ] } },
    { heading: 'Priorities', body: 'Do now, This week and Quick win order the work. The health score rises as cards are resolved. Recommendations cost nothing: they are worked out from the register and folder, not by an AI model.' },
  ]),

  article('teams-governance', 'Teams & Governance', 'Share work with teams and set organization rules.', [
    { heading: 'Teams', table: { columns: ['Team role', 'In a shared AI project'], rows: [
      ['Admin, Lead, Engineer', 'The role the project was shared with (Editor or Viewer)'],
      ['Reviewer', 'Always Viewer'],
      ['Guest', 'Always Viewer, until the end date'],
    ] } },
    { heading: 'Organization (administrators)', steps: [
      'Approved AI models: only these appear in everyone\'s model menu.',
      'Web search and other security settings.',
      'Organization roles: Owner, Admin, Security, Auditor.',
      'Audit log (Enterprise edition): who did what, including project file activity.',
      'AI spend & keys links to AI Keys & Budgets.',
    ] },
    { heading: 'Editions', body: 'Some features need the Team or Enterprise edition. If a paid edition has expired, the screen says so; nothing is deleted, and a platform administrator can renew it in Organization & security.' },
  ]),

  article('admin-keys', 'AI keys and budgets (administrators)', 'Keep the AI models working and costs in check.', [
    { heading: 'Keys', steps: [
      'Admin › AI Keys & Budgets holds the Claude, OpenAI and Gemini keys; keys are never shown to users.',
      'When a provider runs out of credit, chats switch to another model and say so; line lists lose their AI check until it is fixed.',
      'The project Models tab shows each platform state (ready, no key, key disabled, out of credit, blocked by policy), so you can see what to fix.',
    ] },
    { heading: 'Budgets', body: 'AI Keys & Budgets sets spending limits. Usage per project shows on its Overview (AI usage & budget), including the AI reading of drawings for line lists. When a project needs more to finish, its team can ask for extra budget there. Managers answer under AI Keys & Budgets, or use Add extra. Extra applies to the current month; a total cap rises by the same amount.' },
  ]),

  article('good-practice', 'Good practice and limits', 'Use AI output safely.', [
    { heading: 'Always', steps: [
      'Treat every answer and file as a DRAFT for engineering check; RADAI never approves a design.',
      'Check citations: open the cited file and confirm the value.',
      'Keep source documents current in the project folder; old revisions belong in 9. Archive.',
      'Use project chats for project work so answers use the right evidence.',
    ] },
    { heading: 'Never', steps: [
      'Paste passwords, keys or personal data that the task does not need.',
      'Issue a RADAI draft to a client without review and approval.',
      'Rely on "Verify" lines without checking the drawing.',
    ] },
  ]),

  article('troubleshooting', 'Troubleshooting', 'Common messages and what to do.', [
    { heading: 'Messages', table: { columns: ['You see', 'Why', 'What to do'], rows: [
      ['No AI model could answer (Claude: out of credit ...)', 'Every model failed; the message lists each one and why', 'Try again later, or ask an administrator to add credit or fix the key'],
      ['... reached its answer limit before it could write the answer', 'The question needs more work than one answer allows', 'Ask for less at once, for example one discipline at a time, or pick another model'],
      ['Switched from Claude', 'Your chosen model could not answer this time', 'Nothing; or pick another model'],
      ['No model available', 'No AI key is set up or none is on the approved list', 'Ask an administrator (AI Keys & Budgets, Teams & Governance)'],
      ['Link this AI project to an enterprise project', 'The project has no project folder yet', 'Project › Connections'],
      ['Run: no AI check', 'No AI model could read the drawings', 'Lines are all Verify; fix the AI keys and run again'],
      ['Run button disabled / 403', 'You are a Viewer, or the project folder is not found', 'Ask the project owner for Editor access'],
      ['The assistant is taking too long', 'The AI models are busy', 'Your message is kept; send it again in a moment'],
      ['Old format (.xls, .doc)', 'Only current Office formats can be read', 'Open it in Office, Save As .xlsx or .docx, and attach that'],
      ['This file is protected', 'It has a password or a sensitivity label that encrypts it', 'Remove the protection, save a copy and attach the copy'],
      ['This answer reached its length limit', 'The answer was longer than one reply allows', 'Ask RADAI to continue, or split the work'],
      ['Preview panel does not open', 'Old page version in the browser', 'Reload fully (Ctrl+Shift+R)'],
      ['A file in the answer is not found', 'It was moved, archived or deleted', 'Look in 9. Archive or the trash in Files'],
    ] } },
  ]),

  article('glossary', 'Glossary', 'Words used in RAD Intelligence.', [
    { heading: 'Terms', table: { columns: ['Term', 'Meaning'], rows: [
      ['Project folder', 'The project\'s files in RADAI (Project files), built from the company folder standard'],
      ['Knowledge', 'Reference files for a project; In chat files are read with every question'],
      ['Skill', 'A reviewed method and output format for one task'],
      ['Run card', 'The box under an answer that starts a deliverable when you click Run'],
      ['Revision', 'A, B, C ... of a RADAI deliverable; older ones move to 9. Archive'],
      ['Confirmed twice / Verify', 'Line found by both readings / by one reading only'],
      ['[F#]', 'Citation number of a file in the project folder index'],
      ['Auto', 'RADAI chooses the model and falls back to the next one if needed'],
      ['DRAFT', 'Not engineering-approved; needs checking before use'],
      ['TQ', 'Technical query to the client or vendor'],
      ['CRS', 'Comment Resolution Sheet'],
    ] } },
  ]),
]
