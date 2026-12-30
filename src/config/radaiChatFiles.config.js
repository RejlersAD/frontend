// RADAI Intelligence chat: files people can attach, and files an answer can be downloaded as.
export const CHAT_FILE_LIMIT_MB = 32
export const CHAT_FILE_TYPES = ['pdf', 'docx', 'xlsx', 'xlsm', 'pptx', 'csv', 'txt', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp']
export const CHAT_FILE_ACCEPT = CHAT_FILE_TYPES.map(type => `.${type}`).join(',')
export const CHAT_FILE_MAX = 10  // files the server reads for one question
const IMAGES = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp']
// Formats people still try, with the format to save as. Same list as LEGACY_HINTS in backend intelligence_knowledge.py.
const SAVE_AS = { xls: 'Excel Workbook (.xlsx)', xlsb: 'Excel Workbook (.xlsx)', doc: 'Word Document (.docx)', docm: 'Word Document (.docx)', ppt: 'PowerPoint Presentation (.pptx)' }

const extension = name => (/\.([^.]+)$/.exec(name || '')?.[1] || '').toLowerCase()
export const isImageFile = name => IMAGES.includes(extension(name))

/** Why a file can't be attached, or '' when it can. */
export function chatFileProblem(file) {
  const type = extension(file.name)
  if (SAVE_AS[type]) return `${file.name}: old format. Open it, choose File > Save As > ${SAVE_AS[type]}, then attach that file.`
  if (!CHAT_FILE_TYPES.includes(type)) return `${file.name}: this type can't be read. Use PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), CSV, text or a picture (PNG, JPG).`
  if (!file.size) return `${file.name}: the file is empty.`
  if (file.size > CHAT_FILE_LIMIT_MB * 1024 * 1024) return `${file.name}: larger than ${CHAT_FILE_LIMIT_MB} MB.`
  return ''
}

export const ANSWER_FILE_TYPES = [
  { id: 'xlsx', label: 'Excel' },
  { id: 'docx', label: 'Word' },
  { id: 'pdf', label: 'PDF' },
  { id: 'csv', label: 'CSV' },
]
