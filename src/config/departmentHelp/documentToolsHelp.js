/** Help for P&ID Analysis, PFD Conversion, CRS Documents, Data Mining and DesignIQ. See guide.js for the rules on wording. */
import { guide } from './guide.js'

const who = area => `Staff with ${area} access. A qualified engineer must check every result before it is issued.`
const SLOW = ['The analysis takes a long time', 'Large drawings need several minutes. Check the history later; the work may continue in the background.']

const history = (id, title, purpose, area) => guide({
  id, title, summary: 'Earlier uploads and results.', purpose, who: who(area),
  steps: ['Open Uploads to find a drawing, or Analyses to find a result.', 'Check the status and date.', 'Press PDF or Excel to download the report.'],
  buttons: [['Download', 'Saves the original file.'], ['PDF, Excel', 'Save the stored report. The analysis is not run again.'], ['Delete', 'Permanently removes the file.']],
  problems: [['The stored output could not be downloaded', 'The report was not saved. Open the drawing and run the analysis again.'], ['Failed to load history', 'Refresh the page.']],
})

export const PID_HELP_ARTICLES = [
  guide({
    id: 'pid-report', title: 'P&ID analysis report', summary: 'Read and use the findings for one drawing.',
    purpose: 'Lists the findings by severity, with evidence and the recommended action. Line size comments are suggestions.',
    who: who('P&ID Analysis'),
    steps: ['Start with Critical findings, then Major and Minor.', 'Find the place on the drawing and decide whether the finding is correct.', 'Record your decision and remark.', 'Export the report.'],
    buttons: [['Severity and category filters', 'Shorten the list.'], ['Export', 'Saves the report as a file.']],
    problems: [['A finding is wrong', 'Reject or ignore it with a remark. AI can misread a drawing.'], ['Drawing not found', 'It may have been deleted.'], ['Access denied', 'Ask the owner or an administrator for access.']],
  }),
  history('pid-history', 'P&ID analysis history', 'Lists your earlier P&ID uploads and analyses.', 'P&ID Analysis'),
]

export const PFD_HELP_ARTICLES = [
  guide({
    id: 'pfd-upload', title: 'PFD to P&ID: upload', summary: 'Upload a process flow diagram.',
    purpose: 'The first step of PFD Conversion. RADAI reads the PFD and prepares a proposed P&ID. The proposal is not an approved drawing.',
    who: who('PFD Conversion'),
    steps: ['Upload the PFD as PDF, JPEG or PNG.', 'Add the philosophy document if you have it.', 'Enter the project information and the fluid, pressure and temperature.', 'Start the process and wait for the analysis.'],
    buttons: [['Click to upload PFD', 'Chooses the drawing.'], ['Show, Hide', 'Opens more project information.'], ['Remove', 'Removes the chosen file.']],
    problems: [['File size must be less than 10MB', 'Save a smaller PDF.'], ['Upload failed', 'Check the file type and your connection.'], SLOW],
  }),
  guide({
    id: 'pfd-analysis', title: 'PFD analysis', summary: 'Check what RADAI understood from the PFD.',
    purpose: 'Shows the modules, equipment, connections and the proposed number of P&IDs before a P&ID is generated.',
    who: who('PFD Conversion'),
    steps: ['Compare the identified modules with the PFD.', 'Check the connections and utilities.', 'Select the modules you want to use.', 'Continue to P&ID generation.'],
    buttons: [['Select All, Deselect All', 'Choose the modules.'], ['Start 5-Stage Analysis, Refresh Analysis', 'Run the detailed analysis.'], ['Save & Exit', 'Keeps the analysis for later.'], ['Proceed to Phase 2: P&ID Generation', 'Opens the next step.']],
    problems: [['Isolated modules', 'No connection was found for them. Check the PFD.'], ['Analysis failed', 'Try again with a clearer drawing.']],
  }),
  guide({
    id: 'pfd-convert', title: 'P&ID generation', summary: 'Generate, review and download the proposed P&ID.',
    purpose: 'Creates a proposed P&ID from the analysed PFD, and keeps every version with its review.',
    who: who('PFD Conversion'),
    steps: ['Check the extracted PFD data.', 'Generate the P&ID. It can take 2 to 5 minutes.', 'Review the result and record your review.', 'Download the stored drawing.'],
    buttons: [['Output version', 'Opens an earlier result.'], ['Reload outputs', 'Checks whether a new result is saved.'], ['Regenerate', 'Creates a new version. The earlier version is kept.'], ['Download', 'Saves the stored drawing.']],
    problems: [['Generation failed or its outcome could not be confirmed', 'Press Reload outputs before you try again.'], ['Changes on the canvas are not in the download', 'The canvas does not change the stored drawing.']],
  }),
  guide({
    id: 'pfd-files', title: 'Stored PFD and P&ID files', summary: 'Browse the files in storage.',
    purpose: 'Lists PFD, P&ID and philosophy files in storage, and shows which PFDs are already converted.',
    who: who('PFD Conversion'),
    steps: ['Find the file in the list. On the document management page, enter the project code first.', 'Download it, or convert a PFD to a P&ID.', 'Use View Source PFD to see where a P&ID comes from.'],
    buttons: [['Upload New PFD', 'Adds a PDF, DWG, DXF, PNG or JPG file.'], ['Convert to P&ID', 'Starts the conversion.'], ['Load Documents', 'Shows the files of one project.'], ['Refresh Stats', 'Updates the totals.']],
    problems: [['Failed to load PFD files', 'Refresh the page. If it continues, inform an administrator.'], ['No Source', 'The P&ID is not linked to a PFD.']],
  }),
  history('pfd-history', 'PFD conversion history', 'Lists your earlier PFD uploads and conversions.', 'PFD Conversion'),
]

export const CRS_HELP_ARTICLES = [
  guide({
    id: 'crs-documents', title: 'CRS Documents', summary: 'Turn client comments into a Comment Resolution Sheet.',
    purpose: 'Reads comments from a PDF or Excel file and puts them into the standard Comment Resolution Sheet (CRS).',
    who: who('CRS Documents'),
    steps: ['Press Upload & Process CRS and choose a PDF or Excel file, up to 50 MB.', 'Enter the project, document number, revision, contractor and department.', 'Press Upload & Process.', 'Check the comments, type and discipline.', 'Download the sheet.'],
    buttons: [['Upload & Process CRS', 'Starts a new sheet.'], ['Excel, CSV, JSON, PDF, Word', 'Download the comments in that format.'], ['View Details', 'Opens the document.'], ['View History', 'Shows earlier uploads and exports.'], ['Open in Google Sheets', 'Opens a sheet that was exported there.']],
    problems: [['No comments found in the document', 'The PDF must contain real comments, not only an image of them.'], ['No custom templates found', 'The standard template is used.'], ['Export to Google Sheets fails', 'The connection is not set up. Download Excel instead.']],
  }),
  guide({
    id: 'crs-revisions', title: 'CRS multiple revisions', summary: 'Follow one document through its revisions.',
    purpose: 'Groups all revisions of a document in one chain, and warns when the number of revisions comes near its limit.',
    who: who('CRS Documents'),
    steps: ['Search for the project, document or chain.', 'Look first at Critical Chains and Near Rejection.', 'Press View Details to see every revision.', 'Download the revision you need.'],
    buttons: [['Refresh', 'Loads the latest chains.'], ['Export Excel', 'Saves the chain.'], ['Download', 'Saves one revision.'], ['Back to CRS Documents', 'Returns to the list.']],
    problems: [['No Revision Chains Found', 'Remove the filters or change your search.'], ['Excel not available', 'No sheet was saved for that revision.']],
  }),
  guide({
    id: 'crs-history', title: 'CRS document history', summary: 'Your uploads, exports and activity.',
    purpose: 'Shows the CRS files you uploaded and exported, and your activity in the last 30 days.',
    who: who('CRS Documents'),
    steps: ['Choose Uploads, Exports or Activity.', 'Find the file by name or date.', 'Press Download.'],
    buttons: [['Download', 'Saves the file again.'], ['Back to CRS Documents', 'Returns to the list.']],
    problems: [['No exports yet', 'Process a document and export it first.'], ['Failed to download file', 'Try again. If it continues, inform an administrator.']],
  }),
]

export const DATA_MINING_HELP_ARTICLES = [
  guide({
    id: 'data-mining', title: 'Data Mining', summary: 'Combine data from several documents into one file.',
    purpose: 'Takes documents from Wrench, changes and joins their data step by step, and creates one master file.',
    who: who('Data Mining'),
    steps: ['Select Project: choose a project or create one.', 'Add Documents: search Wrench and add the files.', 'Build Pipeline: add steps such as Join, Filter or Clean.', 'Execute & Export: run the steps, check the preview and download the master file.'],
    extra: [{ heading: 'The pipeline steps', table: { columns: ['Step', 'What it does'], rows: [
      ['Join', 'Combines two lists with a shared column'], ['Union', 'Puts lists under each other'], ['Filter', 'Keeps only the rows you need'],
      ['Clean', 'Removes duplicates and treats empty values'], ['Aggregate', 'Counts or adds rows by group'], ['Derive', 'Adds a calculated column'],
      ['Rename, Select', 'Change column names or choose columns'],
    ] } }],
    buttons: [['Create Project', 'Creates a project linked to a Wrench project.'], ['Search Wrench Documents', 'Finds the files of the project.'], ['Execute Pipeline', 'Runs the steps.'], ['Download Master File', 'Saves the result.']],
    problems: [['Failed to load Wrench projects', 'The Wrench connection does not work. Inform an administrator.'], ['No verified export is available', 'The run did not finish. Your documents and steps are kept. Try again.'], ['Rows are missing in the result', 'Check the filter and the column used in Join.']],
  }),
]

export const DESIGNIQ_HELP_ARTICLES = [
  guide({
    id: 'designiq-home', title: 'DesignIQ', summary: 'Design analysis and engineering lists.',
    purpose: 'The starting page for DesignIQ. It shows your design projects and opens the engineering lists.',
    who: who('DesignIQ'),
    steps: ['Choose a design type to start a new project, or open a recent project.', 'Use Engineering Lists for line, equipment, tie-in and alarm lists.'],
    buttons: [['Start New Design Analysis', 'Creates a project of the type you choose.'], ['View Details', 'Opens a project.'], ['Engineering Lists', 'Opens the lists.']],
    problems: [['Failed to load dashboard data', 'Refresh the page.'], ['The status stays Analyzing', 'Wait a few minutes and refresh.']],
  }),
  guide({
    id: 'designiq-new', title: 'New DesignIQ project', summary: 'Enter the design data and start the analysis.',
    purpose: 'Creates a design project with its parameters and optional files.',
    who: who('DesignIQ'),
    steps: ['Enter the project name and description.', 'Choose a template, or enter the design parameters yourself.', 'Add input files if you have them.', 'Check every suggested value, then press Create Project.'],
    buttons: [['Show Templates', 'Fills the form with standard values.'], ['Create Project', 'Saves the project and starts the analysis.'], ['Cancel', 'Leaves without saving.']],
    problems: [['Please fix validation errors', 'Correct the marked fields. Each field shows its lowest and highest value.'], ['Unsupported file format', 'Use PDF, DWG, Excel or an image.']],
  }),
  guide({
    id: 'designiq-project', title: 'DesignIQ project', summary: 'Findings and suggestions for one design.',
    purpose: 'Shows the design data, the analysis findings and possible improvements.',
    who: who('DesignIQ'),
    steps: ['Read critical and high findings first.', 'Open Optimizations to see suggested improvements.', 'Check each suggestion with the responsible engineer.', 'Export the summary.'],
    buttons: [['Re-analyze', 'Runs the analysis again.'], ['Export Summary', 'Saves the result.'], ['Download Input File, Download Output File', 'Save the project files.']],
    problems: [['No analyses available', 'The analysis is not finished or it failed. Press Re-analyze.'], ['Project not found', 'It was removed, or you do not have access.']],
  }),
  guide({
    id: 'designiq-lists', title: 'Engineering lists', summary: 'Line, equipment, tie-in and alarm lists.',
    purpose: 'Creates a line list from the P&ID and completes it with data from the HMB, PMS, NACE and stress documents.',
    who: who('DesignIQ'),
    steps: ['Choose the list.', 'Select the project format: Onshore, General or Offshore. This decides how line numbers are read.', 'Upload the five documents named on the page.', 'Press Process All 5 Documents and wait.', 'Check the result and download it.'],
    buttons: [['Process All 5 Documents', 'Starts the extraction. It is available after all files are chosen.'], ['Search and Filters', 'Find a line or tag.'], ['Remove', 'Removes a chosen file.']],
    problems: [['No lines are found', 'The project format may be wrong. Choose another one and try again.'], ['Processing timeout', 'The files are very large. Try fewer pages.'], SLOW],
  }),
  guide({
    id: 'designiq-stress', title: 'Stress Critical Line List', summary: 'This upload is not available yet.',
    purpose: 'The page shows the planned upload for stress critical lines. Use the Critical Line List under Piping for this work.',
    who: who('DesignIQ'),
    steps: ['Open Engineering, then Piping, then Critical Line List.', 'Press Help on that page to read its guide.'],
    buttons: [['Upload & Process', 'Shows a message that the function is coming soon.'], ['Back to Line List', 'Returns to the engineering lists.']],
    problems: [['Upload functionality coming soon', 'Use the Critical Line List under Piping.']],
  }),
  guide({
    id: 'designiq-pfd', title: 'PFD verification', summary: 'Check a PFD together with its reference documents.',
    purpose: 'Compares a PFD with documents such as the process description and design basis, and lists missing or wrong information.',
    who: who('DesignIQ'),
    steps: ['Create a project or select one.', 'Upload the reference documents as PDF.', 'Enter the drawing number, title and revision, and upload the PFD.', 'Press Run Analysis and wait 2 to 3 minutes.', 'Approve or reject each issue with a remark, then export the result.'],
    buttons: [['Run Analysis', 'Starts the check.'], ['Approve, Reject', 'Record your decision on the selected issues.'], ['Re-analyze', 'Runs the check again.'], ['Export PDF, Export Excel', 'Save the issues.'], ['Delete Project', 'Permanently removes the project.']],
    problems: [['Please select a PDF file', 'Only PDF files up to 50 MB are accepted.'], ['An issue is not correct', 'Reject it and write why.'], SLOW],
  }),
]

/** The articles and the topic for a page. The path arrives in lower case and without a trailing slash. */
export function documentToolHelp(path) {
  const [, root, area, record] = path.split('/')
  if (root === 'pid') return [PID_HELP_ARTICLES, area === 'history' ? 'pid-history' : 'pid-report']
  if (root === 'pfd') return [PFD_HELP_ARTICLES, { analyze: 'pfd-analysis', analysis: 'pfd-analysis', convert: 'pfd-convert', history: 'pfd-history', 's3-browser': 'pfd-files', 's3-management': 'pfd-files' }[area] || 'pfd-upload']
  if (root === 'crs') return [CRS_HELP_ARTICLES, area === 'multiple-revision' || (record && record !== 'history') ? 'crs-revisions' : record === 'history' ? 'crs-history' : 'crs-documents']
  if (root === 'data-mining') return [DATA_MINING_HELP_ARTICLES, 'data-mining']
  return [DESIGNIQ_HELP_ARTICLES, { new: 'designiq-new', lists: 'designiq-lists', projects: 'designiq-project', 'stress-critical-line-list': 'designiq-stress', 'pfd-verification': 'designiq-pfd' }[area] || 'designiq-home']
}
