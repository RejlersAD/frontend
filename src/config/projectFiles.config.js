/**
 * Project Files — soft-coded settings.
 *
 * Project folders live in RADAI's private S3 store and are built from the Project Setup Standard
 * (R:\Projects\RADAI\Project Setup Tool). They are shown inside RADAI Intelligence:
 *   - a "Files" tab on every RAD Intelligence project linked to an enterprise project;
 *   - a "Project files" entry under Projects in the RAD Intelligence menu (all project folders you can open,
 *     plus the Project Setup Standard for administrators).
 *
 * Change labels, placement, shortcuts or limits here; no component changes needed.
 * Environment overrides (frontend .env):
 *   VITE_ENABLE_PROJECT_FILES=false        hide Project Files everywhere
 *   VITE_PROJECT_FILES_TAB_AFTER=Knowledge  which RAD Intelligence project tab the Files tab follows
 */
const env = import.meta.env || {}

export const PROJECT_FILES_ENABLED = env.VITE_ENABLE_PROJECT_FILES !== 'false'

export const PROJECT_FILES_PLACEMENT = {
  // RAD Intelligence project tab
  tabName: 'Files',
  tabAfter: env.VITE_PROJECT_FILES_TAB_AFTER || 'Knowledge',
  // RAD Intelligence menu entry and view
  navLabel: 'Project files',
  navTitle: 'Folders and documents of every project you can open',
  view: 'files',
  // Old addresses that now open inside RAD Intelligence
  legacyPath: '/project-files',
  hostPath: '/radai-intelligence',
}

export const PROJECT_FILES_TEXT = {
  consoleTitle: 'Project files',
  consoleSubtitle: "Every project's folders and documents, kept in RADAI's private S3 store. New projects are set up automatically from the Project Setup Standard.",
  standardTitle: 'Project Setup Standard',
  standardHint: 'New projects are built from these folders and templates. Edit "_Setup/Folder Structure.csv" to change the folders.',
  notLinked: 'Link this AI project to an enterprise project (Connections tab) to get its project folder.',
  notLinkedViewer: 'This AI project has no project folder yet. Ask its owner to set one up here.',
  setupTitle: 'Set up the project folder',
  setupIntro: 'Enter the project number or name. If the project is already in RADAI, its folder opens here. If not, RADAI creates it with the standard folders, Deliverables Register, logs and Filing Matrix.',
  setupNumberTaken: 'This number is already used by a project you cannot open, or by a deleted one. Check the number, or ask the project owner to add you.',
  setupNoFolder: 'No folder to open yet. If the project has none, RADAI builds it with every department.',
  setupNote: 'A new project also appears in Projects, with you as owner. Files belong to the project, so they stay even if this AI project is deleted.',
  departmentsTitle: 'Departments in this project',
  departmentsLater: 'You can add or remove departments later with Departments in the Files toolbar.',
  departmentsLink: 'An existing project keeps the folders it has. Change them with Departments in the Files toolbar.',
  departmentsChange: 'Tick the departments this project needs. A new one gets its standard folders and templates. One you untick goes to the trash, but only if nobody has put files in it.',
  departmentsNoProcess: 'Without Process there is no P&ID folder. Put reference P&IDs in 4. Client Input Data.',
  notSetUp: 'This project has no folder yet.',
  notShared: 'You do not have access to this project\'s files. Ask an administrator or the project owner.',
  canEdit: 'You can change these files. Every change is kept as a version or in the trash.',
  canUpload: 'You can upload files and create folders here. An administrator or editor can rename, move or delete.',
  readOnly: 'Read-only for you.',
  emptyNoUpload: 'This folder is empty.',
  emptyUpload: 'This folder is empty. Drop files here or use Upload.',
}

/**
 * "Where does this go?" shortcuts: one click opens the right folder and the file picker.
 * `path` is relative to the project folder and follows the Filing Matrix; a shortcut whose folder
 * does not exist in a project is simply not shown there.
 */
export const FILING_SHORTCUTS = [
  { id: 'client-input', label: 'Client documents', path: '4. Client Input Data', hint: 'Data, drawings and specifications received from the client' },
  { id: 'incoming', label: 'Incoming letters', path: '3. Correspondence/Incoming', hint: 'Letters and emails from the client' },
  { id: 'tq-rfi', label: 'TQ / RFI', path: '3. Correspondence/TQ-RFI', hint: 'Technical queries and requests for information' },
  { id: 'crs', label: 'Client comments (CRS)', path: '8. Deliverables & Transmittals/Client Comments (CRS)', hint: 'Comment resolution sheets on deliverables' },
  { id: 'mom', label: 'Meeting minutes', path: '2. Project Management/Meetings (MoM)', hint: 'Minutes of meetings' },
  { id: 'contract', label: 'Contract', path: '1. Contract & Commercial', hint: 'Contract, purchase order, variations' },
]

/** The department whose folder holds the P&IDs that lists are drafted from; leaving it out shows a hint. */
export const SOURCE_DRAWINGS_DEPARTMENT = 'Process'

/** Project status as shown when a project already in RADAI is recognised. */
export const PROJECT_STATUS_LABELS = { planning: 'Planning', active: 'Active', on_hold: 'On hold', completed: 'Completed', cancelled: 'Cancelled' }

export const UPLOAD_LIMITS = {
  maxFilesPerUpload: 50, // backend accepts at most 50 per request
  maxFileBytes: 1024 * 1024 * 1024, // 1 GB, enforced by the backend too
}

export const CHANGE_LABELS = {
  setup: 'Set up from standard', setup_failed: 'Setup failed', create_folder: 'Created folder', upload: 'Uploaded',
  new_version: 'New version', restore_version: 'Restored version', rename: 'Renamed', move: 'Moved', delete: 'Deleted',
  restore: 'Restored from trash', grant: 'Granted access', revoke: 'Removed access', job: 'Started an action',
  chat_pin: 'Used in chat', chat_unpin: 'No longer used in chat', knowledge_move: 'Moved from Knowledge',
  departments: 'Changed departments',
  hide: 'Hidden from Project Files', show: 'Shown in Project Files',
}

/**
 * Actions RADAI Intelligence chat may PROPOSE (fenced ```radai_action {"op": ...}``` blocks in an answer).
 * The person starts each one; it runs on the server with their own permissions. The backend has the
 * matching list in apps/file_replica/automation.py; an op missing here is not shown.
 */
export const PROJECT_ACTIONS = {
  line_list: {
    kind: 'line_list',
    title: 'Build draft line list from P&IDs',
    allLabel: 'All P&IDs in 5.1 Process › PRO-006 P&IDs',
    outputLabel: '5.1 Process › PRO-010 Line List',
    pidFolderLabel: '5.1 Process › PRO-006 P&IDs',
    pollMs: 4000,
  },
  // Any other deliverable folder of the project. Title, files to read and output folder come from the server (jobs/plan/).
  deliverable: { kind: 'deliverable', title: 'Draft deliverable', pollMs: 4000 },
}

/**
 * Clouds on drawings: what an action counts. Same keys as CHOICES in backend apps/file_replica/clouds.py. The meaning of
 * a colour is read from each drawing's own legend (usually red = scope, blue = revision).
 */
export const CLOUD_CHOICES = [
  { value: 'all', label: 'Everything (clouds marked)', hint: 'Lists everything; a Cloud column shows what is inside a scope or revision cloud.' },
  { value: 'scope', label: 'Scope clouds only', hint: 'Lists what is inside the project scope clouds. The rest goes to a separate "Outside clouds" sheet.' },
  { value: 'revision', label: 'Revision clouds only', hint: 'Lists what changed in this revision. Sheets without a revision cloud are skipped.' },
  { value: 'hold', label: 'Hold clouds only', hint: 'Lists what is on hold.' },
]

// RAD Intelligence chat: stop waiting for an answer after this long (the server already limits each AI model).
export const CHAT_STALL_LIMIT_MS = Number(env.VITE_RADAI_CHAT_STALL_LIMIT_MS) || 4 * 60 * 1000
