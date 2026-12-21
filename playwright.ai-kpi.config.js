import base from './playwright.po-approval.config.js'

export default { ...base, testMatch: ['ai-kpi-targets.spec.js'], outputDir: './test-results-ai-kpi/run', use: { ...base.use, actionTimeout: 20000 } }
