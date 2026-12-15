import base from './playwright.po-approval.config.js'

export default { ...base, testMatch: ['procurement-dashboard-interactive.spec.js'], outputDir: './test-results-dashboard-interactive', use: { ...base.use, actionTimeout: 20000 } }
