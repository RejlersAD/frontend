/** Engineering Help, grouped by discipline. See guide.js for the rules on wording. */
import { guide } from './guide.js'

const who = area => `Staff with ${area} access. A qualified engineer must check every result before it is issued.`
const CHECK = 'Compare the result with the source drawing. AI can miss or misread a tag.'
const UPLOAD_PROBLEM = ['The upload is refused', 'Check the file type and size shown on the page.']
const TIME_PROBLEM = ['Processing takes a long time', 'Large drawings need several minutes. Keep the page open, then try a smaller file if it fails.']

const hub = (id, title, summary, purpose, area, extraProblems = []) => guide({
  id, title, summary, purpose, who: who(area),
  steps: ['Find the card for the tool you need.', 'Press Open.', 'Press Help again inside the tool to read its own guide.'],
  buttons: [['Open', 'Opens the tool.'], ['Coming Soon', 'The tool is planned but cannot be used yet.']],
  problems: [['A card cannot be opened', 'It is marked Coming Soon, or your role does not include it.'], ...extraProblems],
})

const DATASHEET_PROBLEMS = [
  UPLOAD_PROBLEM, TIME_PROBLEM,
  ['Some fields are empty', 'The value was not found in the files. Enter it yourself in the Excel file.'],
  ['A tag is missing', 'Check that the drawing is clear, then add the tag yourself.'],
]

const PROCESS = [
  hub('eng-process-hub', 'Process Datasheets', 'Choose a process datasheet tool.', 'Opens the tools for pumps, pressure instruments, motor operated valves (MOV) and shutdown valves (SDV).', 'Process Datasheet'),
  guide({
    id: 'eng-smart-datasheet', title: 'Smart Datasheet', summary: 'Create a datasheet from drawings or entered data.',
    purpose: 'One page for MOV equipment, SDV streams, pressure instruments and pump hydraulics. You choose the type, add the files or values, and download the result.',
    who: who('Process Datasheet'),
    steps: ['Choose the datasheet type.', 'Upload the drawings it asks for, or enter the pump values.', 'Generate the datasheet.', CHECK, 'Download the file.'],
    buttons: [['Datasheet type', 'Changes which files and fields are needed.'], ['Generate', 'Starts reading the files.'], ['Download', 'Saves the datasheet.']],
    problems: DATASHEET_PROBLEMS,
  }),
  guide({
    id: 'eng-pump', title: 'Pump Hydraulic Calculation', summary: 'Pump datasheet from the P&ID, HMB and pump curves.',
    purpose: 'Reads pumps and process conditions from your documents, fills the ten-part calculation sheet, and creates an Excel workbook.',
    who: who('Process Datasheet'),
    steps: ['Upload the P&ID. Add the HMB or PFD and the pump curves if you have them.', 'Press Extract & Auto-Fill Datasheet.', 'Review each part of the sheet and correct the values.', 'Check head, power and NPSH.', 'Download the Excel file.'],
    buttons: [['Extract & Auto-Fill Datasheet', 'Reads the files and fills the sheet.'], ['Save to History', 'Keeps a copy of the current values.'], ['Download', 'Saves the workbook.']],
    problems: [...DATASHEET_PROBLEMS, ['NPSH available is less than required', 'The pump can be damaged. Review the suction conditions or the pump selection.']],
  }),
  guide({
    id: 'eng-pump-view', title: 'Pump datasheet', summary: 'Check one saved pump datasheet.',
    purpose: 'Shows a pump datasheet with its operating conditions, calculated values, materials and warnings.',
    who: who('Process Datasheet'),
    steps: ['Read the pump identification and operating conditions.', 'Read the NPSH and efficiency messages.', 'Check the suggested materials against the project specification.'],
    buttons: [['Download or print', 'Save the datasheet with the buttons shown on the page.'], ['Back', 'Returns to the datasheet tools.']],
    problems: [['NPSH margin is low', 'Review the pump selection with the process engineer.'], ['Efficiency is below the normal range', 'The pump may be too large for this duty. Check the pump curve.']],
  }),
  guide({
    id: 'eng-sdv', title: 'SDV Streams Datasheet Generator', summary: 'Shutdown valve data from the P&ID and HMB.',
    purpose: 'Finds shutdown valves on the P&ID, adds process conditions from the HMB, and creates an Excel datasheet.',
    who: who('Process Datasheet'),
    steps: ['Upload the P&ID and the HMB as PDF.', 'Add the Cause & Effect chart if you have it. It improves the trip information.', 'Press Generate SDV Streams Datasheet.', CHECK, 'Download the Excel file.'],
    buttons: [['Generate SDV Streams Datasheet', 'Starts reading the files.'], ['Download', 'Saves the workbook.']],
    problems: DATASHEET_PROBLEMS,
  }),
  guide({
    id: 'eng-mov', title: 'MOV Equipment Datasheet Generator', summary: 'Motor operated valve data from the P&ID and HMB.',
    purpose: 'Finds motor operated valves and fills sections 1 and 2 of the MOV datasheet. You complete sections 3 and 4 yourself.',
    who: who('Process Datasheet'),
    steps: ['Upload the P&ID and the HMB. Both are required, up to 50 MB each.', 'Add another document if it helps.', 'Generate the datasheet.', CHECK, 'Complete sections 3 and 4 in Excel.'],
    buttons: [['Generate MOV Equipment Datasheet', 'Starts reading the files.'], ['Download', 'Saves the workbook.'], ['Back to Process Datasheets', 'Returns to the list of tools.']],
    problems: DATASHEET_PROBLEMS,
  }),
  guide({
    id: 'eng-pressure', title: 'Pressure Instrument Datasheet Generator', summary: 'Pressure instruments from the P&ID.',
    purpose: 'Finds pressure instruments such as PT, PI, PSV and PDT on the P&ID, and creates an Excel datasheet.',
    who: who('Process Datasheet'),
    steps: ['Upload the P&ID as PDF.', 'Add the line list, HMB or instrument index if you have them.', 'Press Generate Pressure Instrument Datasheet.', CHECK, 'Download the Excel file.'],
    buttons: [['Generate Pressure Instrument Datasheet', 'Starts reading the files.'], ['Download', 'Saves the workbook.']],
    problems: DATASHEET_PROBLEMS,
  }),
  guide({
    id: 'eng-pfd-quality', title: 'PFD Quality Checker', summary: 'Check a process flow diagram against fixed rules.',
    purpose: 'Checks equipment tags, stream numbers, title block, safety devices, utilities and HOLD notes on a PFD, and shows the findings on the drawing.',
    who: 'Every signed-in employee. A qualified engineer must check every result before it is issued.',
    steps: ['Create a project or select one.', 'Upload the PFD as PDF, PNG, JPG or TIFF, up to 50 MB.', 'Press Run PFD Quality Check.', 'Open each finding and compare it with the drawing.', 'Correct what is wrong and export the report.'],
    buttons: [['New Project', 'Creates a folder for your drawings.'], ['Run PFD Quality Check', 'Starts the check.'], ['PDF Export, Excel Export', 'Save the report.'], ['Cross-Ref', 'Compares with P&ID information.'], ['Delete Project', 'Permanently removes the project.']],
    problems: [UPLOAD_PROBLEM, TIME_PROBLEM, ['A marker is in the wrong place', 'Read the finding and find the tag on the drawing yourself.']],
  }),
  guide({
    id: 'eng-legends', title: 'Legend Sheet Manager', summary: 'Teach the tools how tags and symbols are written in your project.',
    purpose: 'Keeps the project legends used by the line list, equipment list, instrument index and valve tools. A correct legend gives better results in all of them.',
    who: who('Legend Manager'),
    steps: ['Select your project first.', 'Import the legend workbook, or create a legend for one section.', 'Check that each part of the tag has the right meaning.', 'Save the legend and make it active.'],
    buttons: [['Import Excel Workbook', 'Reads each sheet into its own section.'], ['Upload Pack (AI)', 'Splits one legend pack into all sections. Check the result.'], ['Import from Repository', 'Takes a legend file from the project folder.'], ['Create Legend', 'Starts an empty legend.'], ['Export', 'Saves the legend as a file.'], ['Delete', 'Permanently removes the legend.']],
    problems: [['Select a project before importing', 'Choose the project at the top of the page.'], ['Active: none', 'The tools use the standard legend. Activate your own for better results.'], ['Definition JSON is invalid', 'The technical text has an error. Undo your change or import the file again.']],
  }),
]

const PIPING = [
  hub('eng-piping-hub', 'Piping Engineering', 'Choose a piping tool.', 'Opens the piping tools, such as the critical line list, valve material take-off and piping datasheets.', 'Piping'),
  hub('eng-piping-datasheet', 'Piping Data Sheets', 'Piping data tools.', 'Lists the piping data tools. Most cards on this page are planned and cannot be opened yet.', 'Piping Datasheet'),
  guide({
    id: 'eng-critical-stress', title: 'Critical Stress Line List', summary: 'Extract stress critical lines from a P&ID.',
    purpose: 'Reads line numbers and their start and end points from a P&ID, and creates a list you can export to Excel.',
    who: 'Every signed-in employee. A qualified engineer must check every result before it is issued.',
    steps: ['Choose the line number format of your project: ADNOC Onshore, General or ADNOC Offshore.', 'Press Upload PDF and choose the P&ID.', 'Wait until the reading is finished. It can take 4 to 5 minutes.', CHECK, 'Press Export Excel.'],
    buttons: [['Upload PDF', 'Starts the extraction for the format you chose.'], ['Export Excel', 'Saves the list.'], ['Back to Data Sheets', 'Returns to the piping tools.']],
    problems: [['No lines, or wrong lines', 'You may have chosen the wrong format. Try again with the correct one.'], UPLOAD_PROBLEM, TIME_PROBLEM],
  }),
]

const ELECTRICAL = [
  hub('eng-electrical-hub', 'Electrical Engineering Documents', 'Find an electrical tool.', 'Lists the electrical datasheets, diagrams, calculations and checking tools, with their status.', 'Electrical Datasheet', [['No documents found', 'Set the category and status filters to All.']]),
  hub('eng-electrical-datasheets', 'Electrical datasheets', 'Choose the equipment type.', 'Opens datasheet tools for transformers, diesel generators, switchgear, UPS and other electrical equipment.', 'Electrical Datasheet'),
  guide({
    id: 'eng-electrical-smart', title: 'Smart electrical datasheet', summary: 'Create an electrical datasheet from project documents.',
    purpose: 'Reads your documents, fills the datasheet for the equipment you choose, and lets you review and export it.',
    who: who('Electrical Datasheet'),
    steps: ['Select Equipment: choose the type.', 'Upload Documents: add the files named for that type.', 'AI Generation: wait for the result.', 'Review & Export: check every value, correct it and export the datasheet.'],
    buttons: [['Select Equipment', 'Changes which documents are needed.'], ['Upload Documents', 'Adds PDF, Excel, Word, text or image files.'], ['Review & Export', 'Opens the result.']],
    problems: DATASHEET_PROBLEMS,
  }),
  guide({
    id: 'eng-electrical-form', title: 'Electrical datasheet form', summary: 'Fill in or edit a datasheet yourself.',
    purpose: 'A form for one electrical datasheet. You can add files and run an AI quality check after the first save.',
    who: who('Electrical Datasheet'),
    steps: ['Enter the tag number, service, location and project.', 'Complete the technical fields.', 'Press Save as Draft.', 'Add the files and run AI Quality Check.', 'Press Submit for Review.'],
    buttons: [['Save as Draft', 'Saves your work.'], ['AI Quality Check', 'Looks for missing or unusual values.'], ['Submit for Review', 'Sends the datasheet for review.'], ['Cancel', 'Leaves without saving.']],
    problems: [['File Upload Available After Save', 'Save the datasheet first.'], ['Failed to save datasheet', 'Complete the required fields.']],
  }),
  guide({
    id: 'eng-electrical-verify', title: 'Electrical equipment verification', summary: 'Compare a datasheet with its calculation.',
    purpose: 'Checks a transformer datasheet against its sizing calculation, or reads documents for generators and switchgear.',
    who: who('Electrical Datasheet'),
    steps: ['Choose the equipment type.', 'Upload the documents named on the page. A transformer needs the Excel datasheet and the calculation PDF.', 'Start the verification.', 'Read every row where the datasheet value and the document value differ.', 'Download the results.'],
    buttons: [['Equipment Type', 'Changes which documents are needed.'], ['Verification Results', 'Shows the value, the source and the explanation for each parameter.'], ['Download', 'Saves the results.']],
    problems: [['Invalid file format', 'Use the file type shown beside the upload field.'], TIME_PROBLEM, ['Confidence is low', 'Check that value yourself in the source document.']],
  }),
  guide({
    id: 'eng-electrical-quality', title: 'Electrical quality checker', summary: 'Quality score and findings for a datasheet.',
    purpose: 'Checks an electrical datasheet, gives a score, and lists errors and warnings.',
    who: who('Electrical Datasheet'),
    steps: ['Press the upload button and choose the datasheet.', 'Choose the equipment type if the page asks for it.', 'Wait for the check to finish.', 'Open the document and work through the errors first, then the warnings.', 'Download the report if you need it.'],
    buttons: [['Upload & Validate', 'Checks the file.'], ['View Details', 'Opens the findings.'], ['Download Excel Report', 'Saves the findings.'], ['Delete Datasheet', 'Removes the file and its result.']],
    problems: [UPLOAD_PROBLEM, ['The score is low', 'Open the findings. Missing document information lowers the score.'], ['Processing Error', 'Save the file again as .xlsx and upload it once more.']],
  }),
]

const INSTRUMENT = [
  hub('eng-instrument-hub', 'Instrument datasheets', 'Choose an instrument tool.', 'Opens the I/O list, cable block diagram and cable schedule tools. Other cards are planned.', 'Instrument Datasheet'),
  guide({
    id: 'eng-io-generator', title: 'IO List Generator', summary: 'Create an I/O list from the instrument index.',
    purpose: 'Decides the system, signal type and wiring for each instrument tag, and creates the I/O list in Excel.',
    who: who('Instrument Datasheet'),
    steps: ['Stage 1: upload the P&ID to create an instrument index. Skip it if you already have the index.', 'Stage 2: upload the instrument index workbook.', 'Stage 3: check the project settings and generate the list.', CHECK, 'Download the Excel file.'],
    buttons: [['Download Instrument Index (.xlsx)', 'Saves the result of Stage 1.'], ['Excel / CSV Upload', 'Reads an existing index.'], ['Tune & Generate', 'Opens the settings and creates the list.']],
    problems: [['Wrong system or signal type', 'Change the project settings in Stage 3, or correct the row in Excel.'], UPLOAD_PROBLEM, TIME_PROBLEM],
  }),
  guide({
    id: 'eng-cable-block', title: 'Cable Block Diagram', summary: 'Allocate junction boxes, multicore cables and cabinets.',
    purpose: 'Reads instrument tags from a P&ID and proposes the junction box, cable and cabinet for each signal.',
    who: who('Instrument Datasheet'),
    steps: ['Enter the drawing details, plant unit and area.', 'Upload the P&ID PDF, and the legend sheet if you have it.', 'Generate the result.', 'Check each junction box and cable size.', 'Download the Excel file.'],
    buttons: [['Download Cable Schedule (.xlsx)', 'Saves the result.'], ['Plant Unit, IES Area', 'Decide how the junction boxes and cabinets are named.']],
    problems: [UPLOAD_PROBLEM, TIME_PROBLEM, ['Names are wrong', 'Correct the plant unit and area, then generate again.']],
  }),
  guide({
    id: 'eng-cable-schedule', title: 'Cable Schedule Generator', summary: 'Create a cable schedule from the instrument index.',
    purpose: 'Creates rows for field cables and multicore cables, with from, to, type, gland and voltage.',
    who: who('Instrument Datasheet'),
    steps: ['Stage 1: upload the P&ID, or skip it if you already have an instrument index.', 'Stage 2: upload the instrument index workbook.', 'Generate the schedule.', 'Check the cable types and routes.', 'Download the Excel file.'],
    buttons: [['Download Instrument Index (.xlsx)', 'Saves the result of Stage 1.'], ['Generate', 'Creates the schedule.'], ['Download', 'Saves the schedule.']],
    problems: [['A field is required', 'Complete the field named in the message.'], UPLOAD_PROBLEM, TIME_PROBLEM],
  }),
]

const DIGITIZATION = [
  hub('eng-digitization-hub', 'Digitization tools', 'Tools that turn documents into data.', 'Lists tools for digitizing datasheets, indexes and cross-checks, with their status.', 'Digitization'),
  guide({
    id: 'eng-non-teff', title: 'Non-TEFF Metadata', summary: 'Collect document information into a master index.',
    purpose: 'Reads document number, title, revision, tags and other information from PDF, Excel, Word and DWG files.',
    who: 'Every signed-in employee. You see your own extractions. Administrators see all.',
    steps: ['Select or create a project.', 'Choose Single File, or Bulk Master Index for a folder.', 'Upload the files and wait for the result.', 'Check and correct the fields.', 'Export the index.'],
    buttons: [['Single File', 'Reads one document.'], ['Bulk Master Index', 'Reads many documents into one list.'], ['History', 'Opens earlier results again.'], ['Manage all projects', 'Opens the project list.'], ['Delete', 'Permanently removes a result.']],
    problems: [['No metadata', 'The document may be a poor scan. Try a clearer copy.'], ['Could not load history', 'Press Refresh or open the page again.'], TIME_PROBLEM],
  }),
  guide({
    id: 'eng-extraction-projects', title: 'Extraction projects', summary: 'Group your extractions by engineering project.',
    purpose: 'Manages the projects used by Non-TEFF Metadata and Spec Customization.',
    who: 'Every signed-in employee. You see the projects you created. Administrators see all.',
    steps: ['Search for the project.', 'Press New Project if it does not exist, and enter the name, code, client and plant.', 'Press Open to continue with its extractions.'],
    buttons: [['New Project', 'Creates a project.'], ['Edit', 'Changes the details or status.'], ['Delete', 'Removes the project. Its extractions stay, without a project.'], ['Back to Extractor', 'Returns to the tool.']],
    problems: [['Could not load projects', 'Refresh the page and try again.'], ['You cannot see a colleague’s project', 'This is expected. Ask the owner or an administrator.']],
  }),
  guide({
    id: 'eng-s3d', title: 'SmartPlant 3D and Paper Specification', summary: 'Turn piping specifications into data for SmartPlant 3D.',
    purpose: 'Reads a piping specification document, lets you review the components, and prepares files for SmartPlant 3D. Parts marked Coming Soon cannot be used yet.',
    who: who('Spec Customization'),
    steps: ['Open Paper Specification.', 'Upload the specification document.', 'Review the extracted classes and components against the document.', 'Correct what is wrong.', 'Publish or export the approved result.'],
    buttons: [['Paper Specification', 'Opens the extraction and review.'], ['Valve Standards Reference', 'Opens the ASME B16.34 tables.'], ['Coming Soon', 'The function is planned.']],
    problems: [UPLOAD_PROBLEM, TIME_PROBLEM, ['A component is not matched', 'Choose the correct reference yourself, or leave it for review.']],
  }),
  guide({
    id: 'eng-valve-standards', title: 'Valve Standards Reference', summary: 'Look up valve, material and flange tables.',
    purpose: 'Shows reference tables such as pressure-temperature ratings, wall thickness, allowable stress and flange dimensions. It is for looking up values only.',
    who: 'Every signed-in employee.',
    steps: ['Choose the table you need.', 'Choose the material group or class.', 'Read the value and check its unit.', 'Confirm the value in the official standard before you use it in a design.'],
    buttons: [['Group No.', 'Loads the ratings for one material group.'], ['Reference Standards', 'Shows which standard each table comes from.'], ['Temp, P.Unit', 'Show the units of the table.']],
    problems: [['The rating table is empty', 'Select a Group No. first. The complete table is too large to show.'], ['Face-to-face dimensions are missing', 'They belong to ASME B16.10, which is not loaded in RADAI.']],
  }),
]

const DESIGN = [
  hub('eng-mechanical', 'Mechanical datasheets', 'Planned mechanical tools.', 'Lists the planned tools for vessels, heat exchangers, rotating equipment and other mechanical work.', 'Mechanical Datasheet'),
  hub('eng-civil', 'Civil datasheets', 'Planned civil tools.', 'Lists the planned tools for foundations, structures, drainage, roads and retaining walls.', 'Civil Datasheet'),
]

const GROUPS = [PROCESS, PIPING, ELECTRICAL, INSTRUMENT, DIGITIZATION, DESIGN]
export const ENGINEERING_HELP_ARTICLES = GROUPS.flat()
/** A discipline's own tools, so readers are not given the other disciplines' lists. */
export const engineeringHelpArticles = topic => GROUPS.find(group => group.some(item => item.id === topic)) || PROCESS

const RULES = [
  [/^\/engineering\/legends|\/pid-checker-v2\/legends$/, 'eng-legends'],
  [/^\/engineering\/process\/datasheet\/smart$/, 'eng-smart-datasheet'],
  [/^\/engineering\/process\/datasheet\/pfd$/, 'eng-pump'],
  [/^\/engineering\/process\/datasheet\/view\//, 'eng-pump-view'],
  [/^\/engineering\/process\/datasheet\/streams$/, 'eng-sdv'],
  [/^\/engineering\/process\/datasheet\/equipment$/, 'eng-mov'],
  [/^\/engineering\/process\/datasheet\/pressure-instrument$/, 'eng-pressure'],
  [/^\/engineering\/process\/pfd-quality-checker/, 'eng-pfd-quality'],
  [/^\/engineering\/piping\/datasheet\/critical-stress-lines$/, 'eng-critical-stress'],
  [/^\/engineering\/piping\/datasheet$/, 'eng-piping-datasheet'],
  [/^\/engineering\/piping/, 'eng-piping-hub'],
  [/^\/engineering\/electrical$/, 'eng-electrical-hub'],
  [/^\/engineering\/electrical\/datasheet$/, 'eng-electrical-datasheets'],
  [/^\/engineering\/electrical\/datasheet\/smart-generator$/, 'eng-electrical-smart'],
  [/^\/engineering\/electrical\/(datasheet\/smart|transformer-verification)$/, 'eng-electrical-verify'],
  [/^\/engineering\/electrical\/datasheet\/(unified|quality)-checker/, 'eng-electrical-quality'],
  [/^\/engineering\/electrical\/datasheet\//, 'eng-electrical-form'],
  [/^\/engineering\/instrument\/datasheet\/io-list\/generator$/, 'eng-io-generator'],
  [/^\/engineering\/instrument\/datasheet\/cable-block-diagram$/, 'eng-cable-block'],
  [/^\/engineering\/instrument\/datasheet\/cable-schedule$/, 'eng-cable-schedule'],
  [/^\/engineering\/instrument/, 'eng-instrument-hub'],
  [/^\/engineering\/digitization\/(non-teff-metadata|spec-customization)\/projects$/, 'eng-extraction-projects'],
  [/^\/engineering\/digitization\/non-teff-metadata$/, 'eng-non-teff'],
  [/^\/engineering\/digitization\/valve-standards$/, 'eng-valve-standards'],
  [/^\/engineering\/digitization\/(smart-plant-3d|spec-customization)$/, 'eng-s3d'],
  [/^\/engineering\/digitization/, 'eng-digitization-hub'],
  [/^\/engineering\/mechanical/, 'eng-mechanical'],
  [/^\/engineering\/civil/, 'eng-civil'],
]

/** The topic for a page. The path arrives in lower case and without a trailing slash. */
export const engineeringHelpTopic = path => RULES.find(([rule]) => rule.test(path))?.[1] || 'eng-process-hub'
