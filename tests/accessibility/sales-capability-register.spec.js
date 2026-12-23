import { test, expect } from "@playwright/test";

// Capability Register on the Company Evidence Library page. Synthetic data only.
const DOCUMENT = {
  id: "doc-1", series: "series-1", version: 2, category: "capability", category_label: "Company capability statement",
  sections: ["execution"], folder: "Company", title: "Example service portfolio", file_name: "Portfolio.pdf",
  size: 100, pages: 4, status: "approved", validity: "no_expiry", valid_from: null, valid_until: null, notes: "",
  uploaded_by: "Library Manager", created_at: "2026-12-01T08:00:00Z", approved_by: "Library Manager",
  approved_at: "2026-12-02T08:00:00Z", retired_by: null, retired_at: null, retire_reason: "",
};
const DELIVERY = [
  { code: "in_house", label: "In-house" }, { code: "partner", label: "With partner" },
  { code: "subcontract_only", label: "Subcontract only" }, { code: "not_offered", label: "Not offered" },
];
const ALL = { create: true, update: true, approve: true, delete: true, export: true };

async function openLibrary(page, permissions = ALL, listStatus = 200) {
  const state = { capabilities: [], requests: [], pageErrors: [] };
  page.on("pageerror", (error) => state.pageErrors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("radai_access_token", "synthetic-library-user"));
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) return route.abort();
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    const method = request.method();
    if (url.pathname.endsWith("/sales/company-evidence/")) {
      return route.fulfill({ json: { documents: [DOCUMENT], categories: [], expiry_warning_days: 30, permissions } });
    }
    const match = url.pathname.match(/\/sales\/company-capabilities\/(?:([^/]+)\/)?(?:(approve|retire)\/)?$/);
    if (!match) return route.fulfill({ status: 404, json: { detail: "Not part of this synthetic test." } });
    state.requests.push(`${method} ${match[2] || (match[1] ? "detail" : "list")}`);
    const [, id, verb] = match;
    if (method === "GET") {
      if (listStatus !== 200) return route.fulfill({ status: listStatus, json: { detail: "Forbidden." } });
      return route.fulfill({ json: { capabilities: state.capabilities.filter((row) => row.status !== "retired"),
        delivery_options: DELIVERY, permissions } });
    }
    const body = request.postDataJSON() || {};
    if (method === "POST" && !id) {
      const row = { id: `cap-${state.capabilities.length + 1}`, name: body.name, terms: body.terms,
        delivery: body.delivery, delivery_label: DELIVERY.find((item) => item.code === body.delivery).label,
        partner_name: body.partner_name, basis: body.basis, basis_valid: true, valid_until: body.valid_until,
        source_document: body.source_document ? { id: DOCUMENT.id, title: DOCUMENT.title, version: 2, status: "approved" } : null,
        status: "draft", approved_by: null, approved_at: null, retire_reason: "" };
      state.capabilities.push(row);
      state.lastCreate = body;
      return route.fulfill({ status: 201, json: row });
    }
    const row = state.capabilities.find((item) => item.id === id);
    if (verb === "approve") Object.assign(row, { status: "approved", approved_by: "Sales Manager", approved_at: "2026-12-23T08:00:00Z" });
    if (verb === "retire") Object.assign(row, { status: "retired", retire_reason: body.reason });
    if (method === "DELETE") {
      state.capabilities = state.capabilities.filter((item) => item.id !== id);
      return route.fulfill({ status: 204, body: "" });
    }
    return route.fulfill({ json: row });
  });
  await page.goto("/tests/fixtures/sales-company-evidence-library.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Company Evidence Library" })).toBeVisible({ timeout: 30000 });
  return state;
}

const register = (page) => page.getByRole("region", { name: "Capability Register" });

test("add, approve and retire a capability with a partner and an approved basis document", async ({ page }, testInfo) => {
  const state = await openLibrary(page);
  const section = register(page);
  await expect(section).toContainText("never treated as a gap");
  await expect(section).toContainText("No capabilities in the register yet.");
  const form = section.getByRole("form", { name: "Add a capability" });
  const add = form.getByRole("button", { name: "Add as draft" });
  await form.getByLabel("Capability").fill("Acoustic leak detection");
  await form.getByLabel("Delivery").selectOption("partner");
  await expect(add).toBeDisabled();                       // no basis yet
  await form.getByLabel("Basis document").selectOption("doc-1");
  await form.getByLabel("Other wordings (comma separated)").fill("ALD, leak survey");
  await add.click();
  await expect(form.getByLabel("Partner or subcontractor")).toBeFocused();   // the partner is required
  await form.getByLabel("Partner or subcontractor").fill("Example Partner Co");
  await add.click();
  const rows = section.locator("tbody tr");
  await expect(rows).toHaveCount(1);
  expect(state.lastCreate).toEqual({ name: "Acoustic leak detection", terms: ["ALD", "leak survey"], delivery: "partner",
    partner_name: "Example Partner Co", source_document: "doc-1", basis: "", valid_until: null });
  await expect(rows.first()).toContainText("With partner");
  await expect(rows.first()).toContainText("Example Partner Co");
  await expect(rows.first()).toContainText("Example service portfolio (version 2)");
  await expect(rows.first()).toContainText("Draft");
  await page.screenshot({ path: testInfo.outputPath("register-draft.png"), fullPage: true });

  await section.getByRole("button", { name: "Approve Acoustic leak detection" }).click();
  await expect(rows.first()).toContainText("Approved");
  await expect(rows.first()).toContainText("Sales Manager");
  await expect(section.getByRole("button", { name: "Delete draft Acoustic leak detection" })).toHaveCount(0);
  await section.getByRole("button", { name: "Retire Acoustic leak detection" }).click();
  await section.getByLabel("Reason for retiring Acoustic leak detection").fill("Partner agreement ended");
  await section.getByRole("button", { name: "Retire", exact: true }).click();
  await expect(section).toContainText("No capabilities in the register yet.");
  expect(state.requests).toEqual(["GET list", "POST list", "GET list", "POST approve", "GET list", "POST retire", "GET list"]);
  expect(state.pageErrors).toEqual([]);
});

test("a read-only user sees the register without any change controls", async ({ page }) => {
  const state = await openLibrary(page, { create: false, update: false, approve: false, delete: false, export: false });
  const section = register(page);
  await expect(section).toContainText("No capabilities in the register yet.");
  await expect(section.getByRole("form")).toHaveCount(0);
  await expect(section.getByRole("button")).toHaveCount(0);
  expect(state.pageErrors).toEqual([]);
});

test("a refused register list shows the access message", async ({ page }) => {
  const state = await openLibrary(page, ALL, 403);
  await expect(register(page).getByRole("alert")).toContainText("You do not have access to this Capability Register action");
  expect(state.pageErrors).toEqual([]);
});
