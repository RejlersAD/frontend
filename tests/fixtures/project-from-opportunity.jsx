import React from 'react'
import { createRoot } from 'react-dom/client'
import ProjectFormModal from '../../src/pages/Projects/components/ProjectFormModal.jsx'
import '../../src/index.css'

// Create Project form alone; the submitted payload is kept for the test to read. Invented data only.
window.submitted = []
createRoot(document.getElementById('root')).render(
  <ProjectFormModal open mode="create" onClose={() => {}} onSubmit={async payload => { window.submitted.push(payload) }} />,
)
