import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
// Explicit extension: salesOpportunityAnalysis.js differs only by case.
import SalesOpportunityAnalysis from "../../src/pages/Sales/SalesOpportunityAnalysis.jsx";
import "../../src/index.css";

// Synthetic opportunity records only; the analysis page and its API calls are real.
const record = window.__ANALYSIS_RECORD__;
window.__analysisActions = [];

function ProposalTarget() {
  const location = useLocation();
  return (
    <p role="status" aria-label="Opened proposal route">
      {location.pathname}
      {location.search}
    </p>
  );
}

createRoot(document.getElementById("root")).render(
  <MemoryRouter initialEntries={["/analysis"]}>
    <Routes>
      <Route
        path="/analysis"
        element={
          <main style={{ maxWidth: 1180, margin: "24px auto" }}>
            <SalesOpportunityAnalysis
              record={record}
              onAction={(action) => window.__analysisActions.push(action)}
            />
          </main>
        }
      />
      <Route path="/sales/proposals" element={<ProposalTarget />} />
    </Routes>
  </MemoryRouter>,
);
