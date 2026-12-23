import React from "react";
import { createRoot } from "react-dom/client";
import SalesCompanyEvidenceLibrary from "../../src/pages/Sales/SalesCompanyEvidenceLibrary.jsx";
import "../../src/index.css";

// The library page and its API calls are real; the test answers them with synthetic data.
createRoot(document.getElementById("root")).render(
  <main style={{ maxWidth: 1180, margin: "24px auto" }}>
    <SalesCompanyEvidenceLibrary />
  </main>,
);
