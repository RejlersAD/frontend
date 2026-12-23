import { test, expect } from "@playwright/test";

// Commercial Criteria page: confidential limits, own service, library approval workflow. Synthetic data only.
const OPTIONS = [
  { code: "contract_type", label: "Accepted contract types" },
  { code: "payment_period", label: "Maximum payment period (days)" },
  { code: "delay_penalty_cap", label: "Maximum delay-penalty cap (%)" },
  { code: "retention", label: "Maximum retention (%)" },
];
const ALL = { create: true, update: true, approve: true, delete: true };

async function openCriteria(page, permissions = ALL, listStatus = 200) {
  const state = { criteria: [], bodies: [], pageErrors: [] };
  page.on("pageerror", (error) => state.pageErrors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("radai_access_token", "synthetic-criteria-user"));
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) return route.abort();
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    const match = url.pathname.match(/\/sales\/commercial-criteria\/(?:([^/]+)\/)?(?:(approve|retire)\/)?$/);
    if (!match) return route.fulfill({ status: 404, json: { detail: "Not part of this synthetic test." } });
    const [, id, verb] = match;
    const method = request.method();
    if (method === "GET") {
      if (listStatus !== 200) return route.fulfill({ status: listStatus, json: { detail: "Forbidden." } });
      return route.fulfill({ json: { criteria: state.criteria.filter((row) => row.status !== "retired"),
        criterion_options: OPTIONS, permissions } });
    }
    const body = request.postDataJSON() || {};
    if (method === "POST" && !id) {
      state.bodies.push(body);
      const label = OPTIONS.find((row) => row.code === body.criterion).label;
      const version = state.criteria.filter((row) => row.criterion === body.criterion).length + 1;
      const row = { id: `c-${state.criteria.length + 1}`, criterion: body.criterion, criterion_label: label, version,
        limit_text: body.criterion === "contract_type" ? body.accepted_values.join(", ")
          : `${body.limit_value}${body.criterion === "payment_period" ? " days" : "%"}`,
        basis: body.basis, status: "draft", approved_by: null, approved_at: null, retire_reason: "" };
      state.criteria.push(row);
      return route.fulfill({ status: 201, json: row });
    }
    const row = state.criteria.find((item) => item.id === id);
    if (verb === "approve") {
      for (const previous of state.criteria) {
        if (previous.criterion === row.criterion && previous.status === "approved") Object.assign(previous, { status: "retired" });
      }
      Object.assign(row, { status: "approved", approved_by: "Finance Lead", approved_at: "2026-12-23T08:00:00Z" });
    }
    if (verb === "retire") Object.assign(row, { status: "retired", retire_reason: body.reason });
    return route.fulfill({ json: row });
  });
  await page.goto("/tests/fixtures/sales-commercial-criteria.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Commercial Criteria" })).toBeVisible({ timeout: 30000 });
  return state;
}

test("add, approve and supersede payment and contract-type criteria", async ({ page }, testInfo) => {
  const state = await openCriteria(page);
  await expect(page.getByText("never an automatic NO-GO")).toBeVisible();
  const form = page.getByRole("form", { name: "Add a commercial criterion" });
  await form.getByLabel("Criterion").selectOption("payment_period");
  await form.getByLabel("Maximum (days)").fill("60");
  await form.getByLabel("Basis (policy or decision behind this limit)").fill("Finance policy FP-07.");
  await form.getByRole("button", { name: "Add as draft" }).click();
  const table = page.getByRole("region", { name: "Commercial criteria" });
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table.locator("tbody tr").first()).toContainText("60 days");
  await table.getByRole("button", { name: "Approve Maximum payment period (days) version 1" }).click();
  await expect(table.locator("tbody tr").first()).toContainText("Approved");

  await form.getByLabel("Criterion").selectOption("contract_type");
  await form.getByLabel("Accepted contract types (comma separated)").fill("Lump sum, T&M");
  await form.getByLabel("Basis (policy or decision behind this limit)").fill("Board decision 2026-11.");
  await form.getByRole("button", { name: "Add as draft" }).click();
  await expect(table).toContainText("Lump sum, T&M");

  await form.getByLabel("Criterion").selectOption("payment_period");
  await form.getByLabel("Maximum (days)").fill("45");
  await form.getByLabel("Basis (policy or decision behind this limit)").fill("Finance policy FP-07 rev 2.");
  await form.getByRole("button", { name: "Add as draft" }).click();
  await table.getByRole("button", { name: "Approve Maximum payment period (days) version 2" }).click();
  await expect(table.getByText("60 days")).toHaveCount(0);           // version 1 superseded and hidden
  await expect(table).toContainText("45 days");
  expect(state.bodies).toEqual([
    { criterion: "payment_period", basis: "Finance policy FP-07.", limit_value: "60" },
    { criterion: "contract_type", basis: "Board decision 2026-11.", accepted_values: ["Lump sum", "T&M"] },
    { criterion: "payment_period", basis: "Finance policy FP-07 rev 2.", limit_value: "45" },
  ]);
  await page.screenshot({ path: testInfo.outputPath("commercial-criteria.png"), fullPage: true });
  expect(state.pageErrors).toEqual([]);
});

test("a read-only criteria user sees limits without change controls", async ({ page }) => {
  const state = await openCriteria(page, { create: false, update: false, approve: false, delete: false });
  await expect(page.getByRole("form")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Commercial criteria" }).getByRole("button")).toHaveCount(0);
  expect(state.pageErrors).toEqual([]);
});

test("users without the Commercial Criteria service get the access message", async ({ page }) => {
  const state = await openCriteria(page, ALL, 403);
  await expect(page.getByRole("alert")).toContainText("You do not have access to Commercial Criteria");
  expect(state.pageErrors).toEqual([]);
});
