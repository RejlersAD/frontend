import base from './playwright.po-approval.config.js'

export default { ...base, testMatch: ['recommendation-register-states.spec.js', 'purchase-recommendations.spec.js'], outputDir: './test-results-recommendation-states' }
