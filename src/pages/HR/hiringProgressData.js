export const STAGES = { offer: 'Offer and documents', ready: 'Ready to create', onboarding: 'Onboarding', joined: 'Joined' }
export const HIRING_ACTIONS = { create: 'Create employee', form: 'Review form', candidate: 'Open candidate', joining: 'Confirm arrival', onboarding: 'Open' }
/** Where the next step is done. */
export const hiringRoute = row => ({
  create: `/hr/onboarding?tab=create&candidate=${row.id}`,
  form: `/hr/onboarding?form=${row.id}`,
  candidate: `/hr/talent-acquisition?candidate=${row.id}`,
  joining: '/hr/talent-acquisition?view=joining',
  onboarding: `/hr/onboarding?tab=onboarding&user_id=${row.employee?.user_id}`,
}[row.next_action])
export const progressText = ({ onboarding }) => (!onboarding?.tasks || ['completed', 'cancelled'].includes(onboarding.status) ? ''
  : `${onboarding.done} of ${onboarding.tasks} tasks done${onboarding.overdue ? `, ${onboarding.overdue} overdue` : ''}`)
