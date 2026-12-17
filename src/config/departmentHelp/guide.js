/**
 * Shape shared by every department's Help guide.
 *
 * One entry per page. The header Help button opens the entry for the page the reader is on; the
 * department's other pages stay one tap away. Write for non-technical staff, name buttons exactly as
 * they appear on screen, and never state company policy here: list it under "Ask your department".
 */
export const guide = ({ id, title, summary, purpose, who, steps, buttons, problems, extra = [] }) => ({
  id,
  title,
  summary,
  sections: [
    { heading: 'What this page is for', body: purpose },
    { heading: 'Who can use it', body: who },
    { heading: 'Main steps', steps, ordered: true },
    ...extra,
    { heading: 'What each button does', table: { columns: ['Button or area', 'What it does'], rows: buttons } },
    { heading: 'Common problems', table: { columns: ['What you see', 'What to do'], rows: problems } },
  ],
})

/** Rules RADAI does not hold. They are named so readers know whom to ask, never guessed. */
export const askDepartment = (id, department, topics) => ({
  id,
  title: `Ask ${department}`,
  summary: 'Company rules and contacts that are not in this guide.',
  sections: [
    { heading: 'Not covered here', body: `This guide explains how the RADAI screens work. It does not set company policy. Ask the ${department} team about the points below.` },
    { heading: 'Points to confirm', steps: topics },
  ],
})
