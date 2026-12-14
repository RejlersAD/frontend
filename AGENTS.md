# RADAI frontend instructions

These instructions apply throughout the frontend repository. Read and follow the permanent workspace governance in [../AGENTS.md](../AGENTS.md), [../CONTEXT.md](../CONTEXT.md), [../PROJECT_RULES.md](../PROJECT_RULES.md), [../SYSTEM_OVERVIEW.md](../SYSTEM_OVERVIEW.md), and the canonical [system architecture](../docs/ARCHITECTURE.md). Use [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for frontend-specific implementation guidance. This file supplements, and does not replace, the workspace governance.

The parent workspace and this frontend are distinct Git worktrees. If the parent documents are unavailable in a standalone clone, report the missing adopted governance before making a dependent change; do not invent or silently substitute system contracts.

## System identity

This repository is the frontend of RADAI, an integrated enterprise platform. It is not an independent application.

## Frontend responsibilities

- Preserve the existing React architecture, routing, navigation and design standards.
- Reuse existing components, layouts, hooks, API clients and shared utilities.
- Inspect existing backend contracts before implementing new interfaces.
- Do not create mock business functionality as a substitute for existing backend capabilities.
- Do not duplicate authoritative backend calculations or authorization rules.
- Maintain consistent cross-module navigation and business workflows.
- Verify loading, empty, error, permission and successful-operation states.
- Verify affected frontend and backend integration.

Think system-wide, implement within scope and verify end to end. Do not declare a business capability complete solely because the UI renders successfully.

## 1. Core Principles
* **Context Over Intuition:** Every implementation must strictly align with the established specifications in the `docs/` folder (PRD, Architecture, Data Model, and API Contracts).
* **Incremental Evolution:** Do not overwrite functional code unless explicitly addressing a gap outlined in the repository gap report or decision register.
* **Traceability:** All major structural or logic changes must map back to an authorized decision ID or open feature brief.

## 2. Shared Workflows & Release Management
* All development work must maintain the integrity of existing API contracts and database schema boundaries.
* Before any module or frontend integration is declared complete, it must be verified against the rules outlined in the individual repository `AGENTS.md` file.
* If a conflict arises between a local module implementation and the global architecture guidelines, development must stop until the conflict is surfaced and resolved.
