import { Buffer } from "node:buffer";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  prepareProposalReview,
  currentDocumentId,
  olderDocumentId,
} from "../fixtures/sales-proposal-review-api";

const pdf = (page) => page.getByRole("region", { name: "Proposal PDF pages" });
const review = (page) =>
  page.getByRole("complementary", { name: "Proposal review comments" });
const mainCanvas = (page) => page.locator(".sppdf-raster-host canvas");
async function ready(page) {
  await expect(mainCanvas(page)).toBeVisible({ timeout: 50000 });
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "1",
  );
}

test("reference layout uses real PDF, selected text anchors and the existing application shell", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalReview(page);
  await ready(page);
  await pdf(page)
    .getByRole("button", { name: "Go to page 2", exact: true })
    .click();
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "2",
  );
  await expect(page.locator(".sppdf-text-layer")).toContainText(
    "Scope of services",
  );
  await review(page)
    .getByRole("button", { name: "Go to comment 1", exact: true })
    .click();
  await expect(review(page)).toContainText("civil / structural engineering");
  await expect(
    review(page).getByRole("tab", { name: /^Open/ }),
  ).toHaveAttribute("aria-selected", "true");
  await page.screenshot({
    path: testInfo.outputPath("proposal-review-reference-1586.png"),
    fullPage: true,
  });
  await review(page)
    .locator("article")
    .filter({ hasText: "civil / structural engineering" })
    .getByRole("button", { name: "Reply", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", {
      name: "Reply to Engineering lead",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("proposal-review-reply-1586.png"),
    fullPage: true,
  });
  const geometry = await page.evaluate(() => {
    const boxes = [".spr-page", ".sppdf-navigation", ".spr-review"].map(
      (selector) => {
        const node = document.querySelector(selector);
        return node
          ? { selector, width: node.getBoundingClientRect().width }
          : { selector };
      },
    );
    return {
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
      documentScrollRange:
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight,
      bodyScrollRange: document.body.scrollHeight - document.body.clientHeight,
      main: (() => {
        const node = document.querySelector("main.main-content");
        const preview = document.querySelector(".spr-page");
        const mainRect = node?.getBoundingClientRect();
        const previewRect = preview?.getBoundingClientRect();
        return node && mainRect && previewRect
          ? {
              scrollTop: node.scrollTop,
              scrollRange: node.scrollHeight - node.clientHeight,
              topGap: previewRect.top - mainRect.top,
              bottomGap: mainRect.bottom - previewRect.bottom,
            }
          : null;
      })(),
      boxes,
      font: getComputedStyle(document.querySelector(".spr-page")).fontFamily,
    };
  });
  expect(geometry.scroll).toBeLessThanOrEqual(geometry.width + 1);
  expect(geometry.documentScrollRange).toBe(0);
  expect(geometry.bodyScrollRange).toBe(0);
  expect(geometry.main).toMatchObject({
    scrollTop: 0,
    scrollRange: 0,
    topGap: 0,
    bottomGap: 0,
  });
  expect(geometry.font).toContain("Sales Proposal Roboto");
  expect(
    geometry.boxes.find((item) => item.selector === ".spr-review").width,
  ).toBeGreaterThanOrEqual(380);
  const axe = await new AxeBuilder({ page })
    .include(".spr-page")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test("proposal register opens the PDF review and returns to the selected proposal", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    entry: "/sales/proposals",
  });
  await page
    .getByRole("link", { name: "Preview & comment", exact: true })
    .first()
    .click();
  await ready(page);
  await expect(
    page.getByRole("heading", {
      name: "FEED Engineering Services",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Back to proposals", exact: true })
    .click();
  const record = page.getByLabel("Selected proposal", { exact: true });
  await expect(record).toBeVisible();
  await expect(record).toContainText("FEED Engineering Services");
  await expect(
    record
      .getByRole("link", { name: "Preview & comment", exact: true })
      .first(),
  ).toHaveAttribute("href", "/sales/proposals/proposal-one/preview");
  expect(state.pageErrors).toEqual([]);
});

test("real outline and thumbnails navigate pages and zoom without fetching another source", async ({
  page,
}) => {
  const state = await prepareProposalReview(page);
  await ready(page);
  await pdf(page).getByRole("tab", { name: "Outline", exact: true }).click();
  await pdf(page)
    .getByRole("button", { name: /Scope of services/ })
    .click();
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "2",
  );
  await expect(page.locator(".sppdf-text-layer")).toContainText(
    "Engineering scope",
  );
  const before = await mainCanvas(page).evaluate(
    (canvas) => canvas.getBoundingClientRect().width,
  );
  await page.getByLabel("PDF zoom", { exact: true }).selectOption("1.25");
  await expect
    .poll(async () =>
      mainCanvas(page).evaluate(
        (canvas) => canvas.getBoundingClientRect().width,
      ),
    )
    .toBeGreaterThan(before);
  await page
    .getByRole("button", { name: "Fit PDF width", exact: true })
    .click();
  await expect(page.getByLabel("PDF zoom", { exact: true })).toHaveValue("1");
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "3",
  );
  expect(
    state.requests.filter((item) => item.path.endsWith("/content/")),
  ).toHaveLength(1);
  expect(state.pageErrors).toEqual([]);
});

test("historical revision shows its own discussion and cannot create new feedback", async ({
  page,
}) => {
  const state = await prepareProposalReview(page);
  await ready(page);
  await page
    .getByLabel("Add a comment", { exact: true })
    .fill("Keep my current revision draft");
  await page
    .getByLabel("Document revision", { exact: true })
    .selectOption(olderDocumentId);
  await expect(review(page)).toContainText("Earlier revisions are read-only");
  await expect(
    page.getByRole("button", { name: "Add comment", exact: true }),
  ).toBeDisabled();
  await expect(review(page)).not.toContainText(
    "civil / structural engineering",
  );
  await page
    .getByLabel("Document revision", { exact: true })
    .selectOption(currentDocumentId);
  await expect(page.getByLabel("Add a comment", { exact: true })).toHaveValue(
    "Keep my current revision draft",
  );
  expect(state.mutations).toEqual([]);
});

test("comment retry preserves text, document, version and request identity", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    mutationStatuses: { comment: [503, 200] },
  });
  await ready(page);
  await page.getByRole("button", { name: "Add comment", exact: true }).click();
  await page
    .getByLabel("Add a comment", { exact: true })
    .fill("Please confirm the mechanical interfaces.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(review(page).getByRole("alert")).toContainText(
    "input is retained",
  );
  await expect(page.getByLabel("Add a comment", { exact: true })).toHaveValue(
    "Please confirm the mechanical interfaces.",
  );
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(review(page)).toContainText("Comment saved.");
  await expect(page.getByLabel("Add a comment", { exact: true })).toBeEmpty();
  expect(state.mutations).toHaveLength(2);
  expect(state.mutations[0].body).toEqual(state.mutations[1].body);
  expect(state.mutations[0].path).toContain(currentDocumentId);
  expect(state.mutations[0].body.page_number).toBe(1);
});

test("stale review refresh retains draft and uses the refreshed version", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    mutationStatuses: { comment: [409, 200] },
  });
  await ready(page);
  await page
    .getByLabel("Add a comment", { exact: true })
    .fill("Keep this comment through a concurrent change.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Refresh review, keep my draft" }),
  ).toBeVisible();
  state.documents[0].feedback_version = 4;
  await page
    .getByRole("button", { name: "Refresh review, keep my draft" })
    .click();
  await expect(
    page.getByRole("button", { name: "Post", exact: true }),
  ).toBeEnabled();
  await expect(page.getByLabel("Add a comment", { exact: true })).toHaveValue(
    "Keep this comment through a concurrent change.",
  );
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(review(page)).toContainText("Comment saved.");
  expect(state.mutations[1].body.expected_version).toBe(4);
  expect(state.mutations[1].body.request_id).not.toBe(
    state.mutations[0].body.request_id,
  );
});

test("replies, resolved filtering and review submission persist without approval or client submission", async ({
  page,
}) => {
  const state = await prepareProposalReview(page);
  await ready(page);
  const thread = review(page)
    .locator("article")
    .filter({ hasText: "civil / structural engineering" });
  await thread.getByRole("button", { name: "Reply", exact: true }).click();
  await page
    .getByRole("textbox", { name: /Reply to/ })
    .fill("Civil engineering is included in the revised scope.");
  await page.getByRole("button", { name: "Post reply", exact: true }).click();
  await expect(review(page)).toContainText(
    "Civil engineering is included in the revised scope.",
  );
  await thread.getByRole("button", { name: "Resolve", exact: true }).click();
  await expect(review(page)).toContainText("Comment resolved.");
  await review(page)
    .getByRole("tab", { name: /^Resolved/ })
    .click();
  await expect(review(page)).toContainText("civil / structural engineering");
  await page
    .getByLabel("Review decision", { exact: true })
    .selectOption("request_changes");
  await page
    .getByRole("button", { name: "Submit review", exact: true })
    .click();
  await expect(review(page)).toContainText("Internal review submitted.");
  expect(state.submissions).toHaveLength(1);
  expect(state.submissions[0].outcome).toBe("request_changes");
  expect(state.quote.status).toBe("internal_review");
  expect(
    state.requests.some((item) =>
      /\/(approve|send_to_client)\/$/.test(item.path),
    ),
  ).toBe(false);
});

test("server capability denial blocks forced comment submission and original download", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    capabilities: {
      can_preview: false,
      can_download: false,
      can_bind: false,
      can_comment: false,
      can_resolve: false,
      can_submit: false,
      deny_reason: "You have read-only access to this review.",
    },
  });
  await expect(
    page.getByRole("heading", { name: "PDF preview unavailable" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Add comment", exact: true }),
  ).toBeDisabled();
  await page.locator(".spr-composer").evaluate((form) => form.requestSubmit());
  expect(state.mutations).toEqual([]);
  expect(state.requests.some((item) => item.path.endsWith("/content/"))).toBe(
    false,
  );
});

test("empty proposal can upload with no fixed size cap and bind a private PDF with retained retry", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    documents: [],
    maxUploadBytes: null,
    mutationStatuses: { bind: [503, 200] },
  });
  await expect(
    page.getByRole("heading", { name: "No proposal PDF selected" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Select PDF", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Select proposal PDF" });
  await dialog.getByLabel("PDF source", { exact: true }).selectOption("upload");
  await dialog.getByLabel("PDF file", { exact: true }).setInputFiles({
    name: "Uploaded_review.pdf",
    mimeType: "application/pdf",
    buffer: state.pdf,
  });
  await dialog
    .getByRole("button", { name: "Use this PDF", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("input is retained");
  await expect(dialog).toContainText("Uploaded_review.pdf");
  await dialog
    .getByRole("button", { name: "Use this PDF", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(mainCanvas(page)).toBeVisible({ timeout: 25000 });
  expect(state.uploads).toHaveLength(1);
  expect(state.mutations).toHaveLength(2);
  expect(state.mutations[0].body).toEqual(state.mutations[1].body);
  expect(state.mutations[0].body.expected_document_id).toBeNull();
  expect(state.requests.some((item) => item.path.endsWith("/setup/"))).toBe(
    false,
  );
});

test("proposal upload preserves the selected PDF when a configured size cap rejects it", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    documents: [],
    maxUploadBytes: 10,
  });
  await page.getByRole("button", { name: "Select PDF", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Select proposal PDF" });
  await dialog.getByLabel("PDF source", { exact: true }).selectOption("upload");
  await dialog.getByLabel("PDF file", { exact: true }).setInputFiles({
    name: "Retained.pdf",
    mimeType: "application/pdf",
    buffer: state.pdf,
  });
  await dialog
    .getByRole("button", { name: "Use this PDF", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "larger than the permitted upload size",
  );
  await expect(dialog).toContainText("Retained.pdf");
  expect(state.uploads).toHaveLength(0);
  expect(state.mutations).toHaveLength(0);
});

test("original download uses authenticated content and the server filename", async ({
  page,
}) => {
  const state = await prepareProposalReview(page);
  await ready(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await download).suggestedFilename()).toBe(
    "Proposal_Review_Rev02.pdf",
  );
  expect(
    state.requests.filter((item) => item.path.endsWith("/download/")),
  ).toHaveLength(1);
  expect(state.mutations).toEqual([]);
});

test("PDF failure keeps comments readable and offers a successful retry", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, { contentStatus: 503 });
  await expect(
    page.getByRole("button", { name: "Retry PDF", exact: true }),
  ).toBeVisible();
  await expect(review(page)).toContainText("civil / structural engineering");
  state.contentStatus = 200;
  await page.getByRole("button", { name: "Retry PDF", exact: true }).click();
  await expect(mainCanvas(page)).toBeVisible({ timeout: 25000 });
  expect(state.mutations).toEqual([]);
});

test("actual PDF text selection creates a normalized page anchor that survives zoom", async ({
  page,
}) => {
  const state = await prepareProposalReview(page);
  await ready(page);
  await pdf(page)
    .getByRole("button", { name: "Go to page 2", exact: true })
    .click();
  const selectScope = async () => {
    const span = page
      .locator(".sppdf-text-layer span")
      .filter({ hasText: "The services include process, piping, electrical" })
      .first();
    await expect(span).toBeAttached();
    await span.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      node
        .closest(".sppdf-paper")
        .dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
    await expect(page.locator(".spr-composer-anchor")).toContainText(
      "The services include process",
    );
  };
  await selectScope();
  const initialWidth = await mainCanvas(page).evaluate(
    (canvas) => canvas.getBoundingClientRect().width,
  );
  await page.getByLabel("PDF zoom", { exact: true }).selectOption("1.5");
  await expect
    .poll(() =>
      mainCanvas(page).evaluate(
        (canvas) => canvas.getBoundingClientRect().width,
      ),
    )
    .toBeGreaterThan(initialWidth * 1.2);
  await selectScope();
  await page
    .getByLabel("Add a comment", { exact: true })
    .fill("Review this selected engineering scope.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(review(page)).toContainText("Comment saved.");
  const payload = state.mutations[0].body;
  expect(payload.page_number).toBe(2);
  expect(payload.anchor.quote).toContain("The services include process");
  expect(payload.anchor.rects.length).toBeGreaterThan(0);
  for (const rectangle of payload.anchor.rects) {
    expect(rectangle.x).toBeGreaterThanOrEqual(0);
    expect(rectangle.y).toBeGreaterThanOrEqual(0);
    expect(rectangle.width).toBeGreaterThan(0);
    expect(rectangle.height).toBeGreaterThan(0);
    expect(rectangle.x + rectangle.width).toBeLessThanOrEqual(1.000001);
    expect(rectangle.y + rectangle.height).toBeLessThanOrEqual(1.000001);
  }
});

test("late old-revision PDF cannot replace the current document", async ({
  page,
}) => {
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  const state = await prepareProposalReview(page, {
    contentHolds: { [olderDocumentId]: hold },
  });
  await ready(page);
  await page
    .getByLabel("Document revision", { exact: true })
    .selectOption(olderDocumentId);
  await expect
    .poll(() =>
      state.requests.some(
        (item) =>
          item.path.includes(olderDocumentId) &&
          item.path.endsWith("/content/"),
      ),
    )
    .toBe(true);
  await page
    .getByLabel("Document revision", { exact: true })
    .selectOption(currentDocumentId);
  release();
  await expect(mainCanvas(page)).toBeVisible({ timeout: 25000 });
  await expect(
    page.getByLabel("Document revision", { exact: true }),
  ).toHaveValue(currentDocumentId);
  await expect(review(page)).toContainText("civil / structural engineering");
  expect(state.mutations).toEqual([]);
});

test("revoked review access clears displayed evidence and retry restores the retained draft", async ({
  page,
}) => {
  const state = await prepareProposalReview(page, {
    mutationStatuses: { comment: [403] },
  });
  await ready(page);
  await page
    .getByLabel("Add a comment", { exact: true })
    .fill("Retain this draft while access is checked.");
  state.reviewStatus = 403;
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Retry review", exact: true }),
  ).toBeVisible();
  await expect(mainCanvas(page)).toHaveCount(0);
  await expect(review(page)).not.toContainText(
    "civil / structural engineering",
  );
  state.reviewStatus = 200;
  await page.getByRole("button", { name: "Retry review", exact: true }).click();
  await expect(page.getByLabel("Add a comment", { exact: true })).toHaveValue(
    "Retain this draft while access is checked.",
  );
  expect(state.mutations).toHaveLength(1);
});

for (const width of [1366, 390])
  test(`proposal review remains usable without document overflow at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const state = await prepareProposalReview(page);
    await expect(mainCanvas(page)).toBeAttached({ timeout: 30000 });
    await expect(
      review(page).getByRole("heading", { name: "Review comments" }),
    ).toBeAttached();
    const bounds = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(bounds.scroll).toBeLessThanOrEqual(bounds.width + 1);
    await page.screenshot({
      path: testInfo.outputPath(`proposal-review-${width}.png`),
      fullPage: true,
    });
    if (width === 390) {
      await review(page)
        .getByRole("heading", { name: "Review comments" })
        .scrollIntoViewIfNeeded();
      await expect(
        review(page).getByRole("heading", { name: "Review comments" }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Submit review", exact: true })
        .scrollIntoViewIfNeeded();
      await expect(
        page.getByRole("button", { name: "Submit review", exact: true }),
      ).toBeInViewport();
      await page.screenshot({
        path: testInfo.outputPath("proposal-review-mobile-comments.png"),
        fullPage: true,
      });
    }
    expect(state.pageErrors).toEqual([]);
  });

const technicalWorkspace = () => ({
  builder: "standard",
  current: {
    id: "v3",
    version: 3,
    content: {
      template_version: "rejlers_authored_v1",
      layout: {
        header_lines: ["Technical Proposal", "Confidential"],
        footer_lines: [
          "Rejlers International Engineering Solutions AB",
          "Abu Dhabi",
        ],
      },
      sections: [
        {
          key: "cover",
          title: "COVER PAGE",
          kind: "cover",
          pages: [1, 1],
          override: false,
          blocks: [
            {
              type: "paragraph",
              text: "PROPOSAL",
              align: "center",
              runs: [{ text: "PROPOSAL", bold: true, size: 14 }],
            },
            {
              type: "paragraph",
              text: "VF-2026-0142",
              align: "center",
              runs: [{ text: "VF-2026-0142", bold: true, size: 20 }],
            },
          ],
        },
        {
          key: "schedule",
          title: "2.4 WORK SCHEDULE",
          kind: "authored",
          pages: [2, 2],
          blocks: [
            { type: "part", text: "WORK SCHEDULE" },
            {
              type: "paragraph",
              text: "The work is completed within 26 weeks.",
              citations: ["T1"],
            },
            {
              type: "table",
              text: "",
              columns: ["Activity", "Duration"],
              rows: [["FEED", "26 weeks"]],
              citations: ["T1"],
            },
          ],
        },
      ],
    },
  },
});

test("reviewer records the requirement decision with the proposal paragraph used as evidence", async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const workspace = technicalWorkspace();
  const content = workspace.current.content;
  const requirementId = "TR-SCHEDULE";
  content.requirement_coverage = { schema: "tender_intelligence_v1" };
  content.requirement_matrix = [{
    id: requirementId, requirement_text: "The bidder shall confirm its project duration.",
    source_file: "Request for Tender.pdf", source_location: "Page 23", suggested_sections: ["schedule"],
  }];
  content.sections.find(({ key }) => key === "schedule").paragraphs = [{
    id: "PAR-PLAN", kind: "paragraph", text: "The work is completed within 26 weeks.",
  }];
  const state = await prepareProposalReview(page, { technicalWorkspace: workspace });
  await ready(page);
  await page.getByRole("tab", { name: "Section review", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Section review" });
  await panel.getByLabel("Choose section", { exact: true }).selectOption("schedule");
  await panel.getByText("Record a tender requirement decision", { exact: true }).click();
  await panel.getByLabel("Tender requirement", { exact: true }).selectOption(requirementId);
  await panel.getByLabel("Disposition", { exact: true }).selectOption("schedule_commitment");
  await panel.getByLabel("Proposal evidence", { exact: true }).selectOption("PAR-PLAN");
  await panel.getByLabel("Review note", { exact: true }).fill("Checked the delivery duration against the RFT.");
  await panel.getByRole("button", { name: "Approve section", exact: true }).click();
  await expect(panel.getByText("2.4 WORK SCHEDULE approved.")).toBeVisible();
  const approval = state.mutations.find((item) => item.action === "section-review");
  expect(approval.body).toMatchObject({
    expected_version: 3, section_key: "schedule", approved: true,
    requirement_reviews: [{ requirement_id: requirementId, disposition: "schedule_commitment", basis: "PAR-PLAN" }],
  });
  expect(approval.body).not.toHaveProperty("compliance_matrix");
});

test("standard proposals can be edited in the canvas and the PDF is rebuilt as the next version", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalReview(page, {
    technicalWorkspace: technicalWorkspace(),
  });
  await ready(page);
  await page.getByRole("tab", { name: "Edit content", exact: true }).click();
  const editor = page.getByRole("complementary", {
    name: "Edit proposal content",
  });
  await expect(editor.getByLabel("Section", { exact: true })).toHaveValue(
    "schedule",
  );
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "2",
  );
  await expect(
    editor.getByText("WORK SCHEDULE", { exact: true }),
  ).toBeVisible();
  await editor
    .getByLabel("Paragraph 2 text")
    .fill("The work is completed within six months of kick-off.");
  await editor.getByLabel("Table 3 row 1 column 2").fill("6 months");
  await expect(
    editor.getByRole("button", { name: "Save & update PDF" }),
  ).toBeEnabled();
  await expect(editor.getByLabel("Reason for the edit")).toHaveValue(
    /The work is completed within six months of kick-off\.[\s\S]*FEED \| 6 months/,
  );
  await editor
    .getByLabel("Reason for the edit")
    .fill("Client asked for months");
  await editor.getByRole("button", { name: "Save & update PDF" }).click();
  await expect(
    editor.getByRole("status").filter({ hasText: "Updating the PDF" }),
  ).toBeVisible();
  await expect(
    editor.getByText("Saved as proposal version 4.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const edit = state.mutations.find((item) => item.action === "edit");
  expect(edit.path).toContain("/workspace/sections/schedule/content/");
  expect(edit.body).toMatchObject({
    expected_version: 3,
    reason: "Client asked for months",
  });
  expect(edit.body.blocks.map((block) => [block.type, block.ref])).toEqual([
    ["part", 0],
    ["paragraph", 1],
    ["table", 2],
  ]);
  expect(edit.body.blocks[2].rows).toEqual([["FEED", "6 months"]]);
  const axe = await new AxeBuilder({ page })
    .include(".spr-review")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test("signature and stamp placement is switched ON and OFF from the new version panel", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const workspace = technicalWorkspace();
  workspace.current.signing_place = true;
  workspace.current.signing_switched = { by: "Test Reviewer", at: "2030-03-01T09:00:00Z" };
  const state = await prepareProposalReview(page, { technicalWorkspace: workspace });
  await ready(page);
  await page.getByRole("tab", { name: "New version", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "New proposal version" });
  const toggle = panel.getByRole("switch", { name: /Signature and stamp/ });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(panel.getByText("a missing one is flagged, never substituted", { exact: false })).toBeVisible();
  await expect(panel.getByText("Switched ON by Test Reviewer", { exact: false })).toBeVisible();
  const shownVersion = workspace.current.version;
  await toggle.click();
  await expect(panel.getByText("is ready", { exact: false })).toBeVisible({ timeout: 20000 });
  const signing = state.mutations.find((item) => item.action === "signing");
  expect(signing.body).toEqual({
    expected_version: shownVersion,
    reason: "Signature and stamp placement OFF",
    place: false,
  });
  expect(state.pageErrors).toEqual([]);
});

test("signature and stamp switch is OFF until a person switches it ON", async ({ page }) => {
  await page.setViewportSize({ width: 1586, height: 992 });
  await prepareProposalReview(page, { technicalWorkspace: technicalWorkspace() });
  await ready(page);
  await page.getByRole("tab", { name: "New version", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "New proposal version" });
  await expect(panel.getByRole("switch", { name: /Signature and stamp/ })).toHaveAttribute("aria-checked", "false");
  await expect(panel.getByText("left empty, in the same layout", { exact: false })).toBeVisible();
});

test("edit panel resizes, keeps unsaved edits across sizes and edits whole tables without clipping", async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1586, height: 992 });
  await page.addInitScript(() => window.localStorage.removeItem("radai.proposalReview.panelWidth"));
  const workspace = technicalWorkspace();
  const long = "Bid process and commercial contact for all tender clarifications, submissions and post-bid meetings, reachable during business hours";
  workspace.current.content.sections[1].blocks[2] = {
    type: "table",
    text: "",
    columns: ["Detail", "Accounting and finance contact", "Bid process and tender contact"],
    rows: [
      ["Name", "[Insert name]", long],
      ["Position", "[Insert position]", "Bid Manager"],
      ["Telephone", "[Insert telephone]", "+971 2 639 7440"],
    ],
    citations: ["T1"],
  };
  const state = await prepareProposalReview(page, { technicalWorkspace: workspace });
  await ready(page);
  await page.getByRole("tab", { name: "Edit content", exact: true }).click();
  const editor = page.getByRole("complementary", { name: "Edit proposal content" });
  const panelWidth = () => editor.evaluate((element) => Math.round(element.getBoundingClientRect().width));
  const pdfWidth = () => page.locator(".spr-document").evaluate((element) => Math.round(element.getBoundingClientRect().width));
  const sizes = editor.getByRole("group", { name: "Panel size" });

  // Rows grow to show the whole cell: nothing is clipped inside the field.
  const longCell = editor.getByLabel("Table 3 row 1 column 3", { exact: true });
  await expect(longCell).toHaveValue(long);
  const clipped = (locator) => locator.evaluate((element) => element.scrollHeight > element.clientHeight + 1);
  expect(await clipped(longCell)).toBe(false);
  // The panel itself never scrolls sideways.
  const panelScroll = await editor.locator(".spe-panel").evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(panelScroll).toBeLessThanOrEqual(1);

  // An unsaved edit, then every panel size: the edit is kept.
  await editor.getByLabel("Table 3 row 2 column 3", { exact: true }).fill("Senior Bid Manager");
  const compact = await panelWidth();
  const compactPdf = await pdfWidth();
  await sizes.getByRole("button", { name: "Expanded" }).click();
  await expect(sizes.getByRole("button", { name: "Expanded" })).toHaveAttribute("aria-pressed", "true");
  expect(await panelWidth()).toBeGreaterThan(compact + 100);
  expect(await pdfWidth()).toBeLessThan(compactPdf - 100);
  await expect(mainCanvas(page)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("edit-panel-expanded.png") });
  await sizes.getByRole("button", { name: "Full editor" }).click();
  await expect(page.locator(".spr-document")).toBeHidden();
  const bodyWidth = await page.locator(".spr-body").evaluate((element) => Math.round(element.getBoundingClientRect().width));
  expect(await panelWidth()).toBeGreaterThanOrEqual(bodyWidth - 2);
  await page.screenshot({ path: testInfo.outputPath("edit-panel-full.png") });
  await sizes.getByRole("button", { name: "Compact" }).click();
  await expect(page.locator(".spr-document")).toBeVisible();
  expect(Math.abs((await panelWidth()) - compact)).toBeLessThanOrEqual(2);
  await expect(editor.getByLabel("Table 3 row 2 column 3", { exact: true })).toHaveValue("Senior Bid Manager");

  // Drag the panel's left border; the PDF takes the remaining width.
  const handle = editor.getByRole("separator", { name: /Resize the side panel/ });
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x - 240, box.y + 220, { steps: 6 });
  await page.mouse.up();
  await expect.poll(panelWidth).toBeGreaterThan(compact + 200);
  await expect(sizes.getByRole("button", { name: "Expanded" })).toHaveAttribute("aria-pressed", "true");
  await handle.focus();
  await page.keyboard.press("Home");
  await expect.poll(panelWidth).toBeLessThanOrEqual(compact + 2);

  // Columns resize from their header border (editor display only).
  const column = editor.locator(".spe-table th").nth(1);
  const before = await column.evaluate((element) => element.getBoundingClientRect().width);
  const columnHandle = editor.getByRole("separator", { name: "Resize column 2" });
  const columnBox = await columnHandle.boundingBox();
  await page.mouse.move(columnBox.x + columnBox.width / 2, columnBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(columnBox.x + 80, columnBox.y + 5, { steps: 4 });
  await page.mouse.up();
  expect(await column.evaluate((element) => element.getBoundingClientRect().width)).toBeGreaterThan(before + 40);

  // Expand table: a large editor on the same unsaved state.
  await editor.getByRole("button", { name: "Expand Table 3" }).click();
  const dialog = page.getByRole("dialog", { name: "Table 3" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Table 3 row 2 column 3", { exact: true })).toHaveValue("Senior Bid Manager");
  await dialog.getByLabel("Table 3 row 3 column 2", { exact: true }).fill("+971 2 639 7441");
  await dialog.getByRole("button", { name: "Insert a row below Table 3 row 1" }).click();
  await dialog.getByLabel("Table 3 row 2 column 1", { exact: true }).fill("Mobile");
  await dialog.getByRole("button", { name: "Move Table 3 row 2 down" }).click();
  await dialog.getByRole("button", { name: "Remove Table 3 row 4" }).click();
  const dialogAxe = await new AxeBuilder({ page }).include(".spe-table-dialog").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(dialogAxe.violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("edit-table-expanded.png") });
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await expect(editor.getByLabel("Table 3 row 3 column 1", { exact: true })).toHaveValue("Mobile");

  // Save stays reachable at the end of a long scroll, and saves the existing block structure.
  await editor.getByLabel("Reason for the edit").fill("Contact details completed");
  await editor.locator(".spe-panel").evaluate((element) => { element.scrollTop = 0; });
  await expect(editor.getByRole("button", { name: "Save & update PDF" })).toBeInViewport();
  await editor.getByRole("button", { name: "Save & update PDF" }).click();
  await expect(editor.getByText("Saved as proposal version 4.", { exact: false })).toBeVisible({ timeout: 20000 });
  const edit = state.mutations.find((item) => item.action === "edit");
  expect(edit.body.blocks[2]).toMatchObject({
    type: "table",
    ref: 2,
    columns: ["Detail", "Accounting and finance contact", "Bid process and tender contact"],
    rows: [
      ["Name", "[Insert name]", long],
      ["Position", "[Insert position]", "Senior Bid Manager"],
      ["Mobile", "", ""],
    ],
  });
  expect(JSON.stringify(edit.body)).not.toContain("width");
  const bounds = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.width + 1);
  expect(state.pageErrors).toEqual([]);
});

test("sections are approved and rewritten from the review canvas, following the PDF page", async ({
  page,
}) => {
  test.setTimeout(90000); // the rewrite is followed through job polling
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalReview(page, {
    technicalWorkspace: technicalWorkspace(),
  });
  await ready(page);
  await page.getByRole("tab", { name: "Section review", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Section review" });
  await expect(panel.getByLabel("Section", { exact: true })).toHaveValue(
    "cover",
  );
  await panel.getByRole("button", { name: "Next", exact: true }).click();
  await expect(panel.getByLabel("Section", { exact: true })).toHaveValue(
    "schedule",
  );
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "2",
  );
  await expect(
    panel.getByRole("button", { name: "Approve section" }),
  ).toBeDisabled();
  await panel
    .getByLabel("Review note", { exact: false })
    .fill("Checked against the tender schedule");
  await panel.getByRole("button", { name: "Approve section" }).click();
  await expect(panel.getByText("2.4 WORK SCHEDULE approved.")).toBeVisible();
  const approval = state.mutations.find(
    (item) => item.action === "section-review",
  );
  expect(approval.body).toMatchObject({
    expected_version: 3,
    section_key: "schedule",
    approved: true,
    reason: "Checked against the tender schedule",
  });
  await panel
    .getByLabel("Review note", { exact: false })
    .fill("Use months instead of weeks");
  await panel.getByRole("button", { name: "Rewrite section" }).click();
  await expect(
    panel.getByText("Rewritten as proposal version 4.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const rewrite = state.mutations.find((item) => item.action === "regenerate");
  expect(rewrite.path).toContain("/workspace/sections/schedule/regenerate/");
  expect(rewrite.body).toMatchObject({
    expected_version: 3,
    reason: "Use months instead of weeks",
  });
  const axe = await new AxeBuilder({ page })
    .include(".spr-review")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test('"Continue review" opens the preview on the Section review tab at the next section to approve', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const workspace = technicalWorkspace();
  workspace.current.content.sections[0].approved = true; // the cover is done: the schedule is next
  const state = await prepareProposalReview(page, {
    technicalWorkspace: workspace,
    entry:
      "/sales/proposals/proposal-one/preview?panel=sections&focus=next-unapproved",
  });
  const panel = page.getByRole("complementary", { name: "Section review" });
  await expect(panel).toBeVisible({ timeout: 70000 });
  await expect(
    page.getByRole("tab", { name: "Section review", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(panel.getByLabel("Section", { exact: true })).toHaveValue(
    "schedule",
    { timeout: 20000 },
  );
  await expect(page.getByLabel("Page number", { exact: true })).toHaveValue(
    "2",
  );
  // After the jump the panel follows the reader again.
  await page.getByLabel("Page number", { exact: true }).fill("1");
  await page.getByLabel("Page number", { exact: true }).press("Enter");
  await expect(panel.getByLabel("Section", { exact: true })).toHaveValue(
    "cover",
  );
  expect(state.pageErrors).toEqual([]);
});

test("New version lists missing content with suggestions, rewrites a section with it and regenerates", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const workspace = technicalWorkspace();
  Object.assign(workspace.current.content, {
    requirement_matrix: [
      {
        id: "TR-1",
        requirement_text: "The Contractor shall submit a HAZOP report.",
        source_file: "TOR.pdf",
      },
    ],
    compliance_matrix: [
      {
        requirement_id: "TR-1",
        compliance_status: "To be confirmed",
        authority: "Tender Bulletin 2",
      },
    ],
    build_findings: [
      {
        severity: "WARN",
        code: "OPEN_POINT",
        message: "Work schedule: site access dates are not stated",
        section: "schedule",
      },
    ],
  });
  const state = await prepareProposalReview(page, {
    technicalWorkspace: workspace,
    technicalPlan: {
      plan: [],
      facts: {},
      findings: [
        {
          severity: "ERROR",
          code: "EVIDENCE_REQUIRED",
          message: "Previous Experience: company evidence required",
        },
      ],
    },
  });
  await ready(page);
  await page.getByRole("tab", { name: "New version", exact: true }).click();
  const panel = page.getByRole("complementary", {
    name: "New proposal version",
  });
  const requirements = panel.getByRole("region", {
    name: "Tender requirements not addressed",
  });
  await expect(requirements).toContainText(
    "The Contractor shall submit a HAZOP report.",
  );
  await expect(requirements).toContainText("Tender Bulletin 2");
  await expect(
    panel.getByRole("region", {
      name: "Information the writer could not find",
    }),
  ).toContainText("site access dates");
  await expect(
    panel.getByRole("region", { name: "Before the next version" }),
  ).toContainText("company evidence required");
  await expect(
    panel.getByText("Enclose the company evidence", { exact: false }),
  ).toBeVisible();
  await requirements.getByRole("button", { name: "Rewrite with this" }).click();
  await expect(
    panel.getByText("Proposal version 4 is ready.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const rewrite = state.mutations.find((item) => item.action === "regenerate");
  expect(rewrite.path).toContain("/workspace/sections/schedule/regenerate/");
  expect(rewrite.body).toMatchObject({
    expected_version: 3,
    reason:
      "Address this tender requirement: The Contractor shall submit a HAZOP report.",
  });
  await panel.getByRole("button", { name: "Generate new version" }).click();
  await expect(
    panel.getByText("Proposal version 5 is ready.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  expect(state.mutations.some((item) => item.action === "generate")).toBe(true);
  await panel.getByRole("button", { name: "Generate without AI" }).click();
  await expect(
    panel.getByText("Proposal version 6 is ready.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  expect(
    state.mutations
      .filter((item) => item.action === "generate")
      .map((item) => item.body),
  ).toEqual([{}, { author: "deterministic" }]);
  const axe = await new AxeBuilder({ page })
    .include(".spr-review")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test("Generate without AI shows why it was refused and can refresh the documents and retry", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalReview(page, {
    technicalWorkspace: technicalWorkspace(),
    generateErrors: [
      {
        status: 400,
        json: { analysis: ["Refresh it before proposal generation."] },
      },
    ],
  });
  await ready(page);
  await page.getByRole("tab", { name: "New version", exact: true }).click();
  const panel = page.getByRole("complementary", {
    name: "New proposal version",
  });
  await panel.getByRole("button", { name: "Generate without AI" }).click();
  // The server's reason is shown, not a generic message.
  await expect(panel.getByRole("alert")).toContainText(
    "Refresh it before proposal generation.",
  );
  await panel
    .getByRole("button", { name: "Refresh documents and retry" })
    .click();
  await expect(
    panel.getByText("Proposal version 4 is ready.", { exact: false }),
  ).toBeVisible({ timeout: 40000 });
  const actions = state.mutations
    .map((item) => item.action)
    .filter((action) => action !== "edit");
  expect(actions).toEqual([
    "generate-refused",
    "analysis",
    "selection",
    "generate",
  ]);
  expect(
    state.mutations.find((item) => item.action === "selection").body,
  ).toEqual({ source_keys: ["upload:tender-1", "upload:tender-2"] });
  expect(
    state.mutations.find((item) => item.action === "generate").body,
  ).toEqual({ author: "deterministic" });
  expect(state.pageErrors).toEqual([]);
});

test("company evidence for Previous Experience is uploaded and added to the PDF from Section review", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const workspace = technicalWorkspace();
  workspace.current.evidence_sections = ["experience"];
  workspace.current.content.sections.splice(1, 0, {
    key: "experience",
    title: "2.1 PREVIOUS EXPERIENCE",
    kind: "evidence",
    pages: [2, 2],
    attachments: [],
    blocks: [
      { type: "placeholder", text: "[Company evidence to be inserted]" },
    ],
    findings: [
      {
        severity: "ERROR",
        code: "EVIDENCE_REQUIRED",
        message:
          "Previous Experience: company evidence required (Relevant project references)",
      },
    ],
  });
  workspace.current.content.sections[2].pages = [3, 3];
  const state = await prepareProposalReview(page, {
    technicalWorkspace: workspace,
  });
  await ready(page);
  await page.getByRole("tab", { name: "Section review", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Section review" });
  await panel.getByLabel("Section", { exact: true }).selectOption("experience");
  await expect(
    panel.getByText("Previous Experience needs company evidence", {
      exact: false,
    }),
  ).toBeVisible();
  await panel.locator('input[type="file"]').setInputFiles({
    name: "FEED Experience List.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 evidence"),
  });
  await expect(panel.getByText("FEED Experience List.pdf")).toBeVisible();
  await panel.getByRole("button", { name: "Add PREVIOUS EXPERIENCE" }).click();
  await expect(
    panel.getByText("Rewritten as proposal version 4.", { exact: false }),
  ).toBeVisible({ timeout: 30000 });
  const rebuild = state.mutations.find((item) => item.action === "regenerate");
  expect(rebuild.path).toContain("/workspace/sections/experience/regenerate/");
  expect(rebuild.body).toMatchObject({
    expected_version: 3,
    reason: "Company evidence updated",
  });
  expect(
    state.mutations.some((item) => item.action === "evidence-upload"),
  ).toBe(true);
  expect(
    state.mutations.some((item) => item.action === "evidence-include"),
  ).toBe(true);
  expect(state.pageErrors).toEqual([]);
});

test("comment-only PDFs keep the review panel without an edit tab", async ({
  page,
}) => {
  await prepareProposalReview(page);
  await ready(page);
  await expect(
    page.getByRole("tab", { name: "Edit content", exact: true }),
  ).toHaveCount(0);
  await expect(review(page)).toBeVisible();
});

test("generated proposals open as a Word-style editable document saved through the section API", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalReview(page, {
    technicalWorkspace: technicalWorkspace(),
  });
  const toolbar = page.getByLabel("Proposal document controls");
  await ready(page); // opens as the generated PDF (Viewing)
  await page.getByLabel("Document mode").selectOption("editing");
  await expect(toolbar.getByRole("status")).toHaveText(/Saved/);
  // The cover is a generated page that can now be edited too.
  await expect(
    page.getByText("Generated cover page: edit it directly.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Go to page 2" }).click();

  const content = page.getByLabel("2.4 WORK SCHEDULE content");
  await expect(content).toBeVisible();
  await expect(
    content.getByText("WORK SCHEDULE", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Unavailable", { exact: true })).toBeVisible();

  // Find counts matches across paragraphs and table cells.
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByLabel("Find", { exact: true }).fill("weeks");
  await expect(page.getByText("1 of 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close find" }).click();

  // Reword the sourced paragraph, add a new paragraph, change a table cell.
  await content.getByText("The work is completed within 26 weeks.").click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Mobilisation starts at kick-off.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Reviewer note on the schedule.");
  await content.getByRole("cell", { name: "26 weeks" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.type("6 months");
  await expect(toolbar.getByRole("status")).toHaveText(/Unsaved changes/);

  // Comment on selected text: the quote becomes the comment anchor.
  await content.getByText("Reviewer note on the schedule.").dblclick();
  await page.getByRole("tab", { name: "Review", exact: true }).click();
  await page.getByRole("button", { name: "New comment" }).click();
  await page
    .getByLabel("Add a comment")
    .fill("Confirm the schedule with the client.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Comment saved.")).toBeVisible();
  const comment = state.mutations.find((item) => item.action === "comment");
  expect(comment.body).toMatchObject({
    page_number: 2,
    context: "2.4 WORK SCHEDULE",
    anchor: { rects: [] },
  });
  expect(comment.body.anchor.quote.length).toBeGreaterThan(0);

  await page.getByRole("tab", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save & update PDF" }).first().click();
  await page.getByLabel("Reason for the edit").fill("Client asked for months");
  await page
    .locator(".spde-save-bar")
    .getByRole("button", { name: "Save & update PDF" })
    .click();
  await expect(
    page.getByText("Saved as proposal version 4.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const edit = state.mutations.find((item) => item.action === "edit");
  expect(edit.path).toContain("/workspace/sections/schedule/content/");
  expect(edit.body).toMatchObject({
    expected_version: 3,
    reason: "Client asked for months",
  });
  expect(edit.body.blocks.map((block) => [block.type, block.ref])).toEqual([
    ["part", 0],
    ["paragraph", 1],
    ["paragraph", undefined],
    ["table", 2],
  ]);
  expect(edit.body.blocks[1].text).toBe(
    "The work is completed within 26 weeks. Mobilisation starts at kick-off.",
  );
  expect(edit.body.blocks[3].rows).toEqual([["FEED", "6 months"]]);

  await expect(content).toBeVisible();
  await expect(toolbar.getByRole("status")).toHaveText(/Saved/);
  // Page thumbnails stay beside the editor; a generated page shows the way back to editable content.
  await expect(
    page.getByRole("button", { name: "Go to page 2" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Go to page 3" }).click();
  await expect(
    page.getByText("Page 3 is built automatically", { exact: false }),
  ).toBeVisible();
  await expect(mainCanvas(page)).toBeVisible(); // generated-only pages stay visible as the PDF page
  await page.getByRole("button", { name: "Go to page 2" }).click();
  await expect(content).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("proposal-document-editor.png"),
  });
  const axe = await new AxeBuilder({ page })
    .include(".spde")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test("document editor formatting, header and footer, and generated pages are saved for the PDF", async ({
  page,
}) => {
  test.setTimeout(150000); // three saves, each polled until the rebuilt version is shown
  await page.setViewportSize({ width: 1586, height: 992 });
  const state = await prepareProposalReview(page, {
    technicalWorkspace: technicalWorkspace(),
  });
  await ready(page);
  await page.getByLabel("Document mode").selectOption("editing");

  // Generated cover page: editable, saved as a manual version of the page.
  const cover = page.getByLabel("COVER PAGE content");
  await expect(cover.getByText("PROPOSAL", { exact: true })).toBeVisible();
  await cover.getByText("PROPOSAL", { exact: true }).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" DOCUMENT");
  await page.getByRole("tab", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save & update PDF" }).first().click();
  await page.getByLabel("Reason for the edit").fill("Cover wording");
  await page
    .locator(".spde-save-bar")
    .getByRole("button", { name: "Save & update PDF" })
    .click();
  await expect(
    page.getByText("Saved as proposal version 4.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const coverEdit = state.mutations.find((item) => item.action === "edit");
  expect(coverEdit.path).toContain("/workspace/sections/cover/content/");
  expect(coverEdit.body.blocks[0]).toMatchObject({
    type: "paragraph",
    text: "PROPOSAL DOCUMENT",
    align: "center",
    ref: 0,
  });
  expect(coverEdit.body.blocks[0].runs).toEqual([
    { text: "PROPOSAL DOCUMENT", bold: true, size: 14 },
  ]);

  // Character and paragraph formatting in an authored section.
  await page.getByRole("button", { name: "Go to page 2" }).click();
  const content = page.getByLabel("2.4 WORK SCHEDULE content");
  await content.getByText("The work is completed within 26 weeks.").dblclick();
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await page.getByLabel("Font size", { exact: true }).selectOption("12");
  await page.getByRole("button", { name: "Centre", exact: true }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page
    .getByRole("button", { name: "Numbered list", exact: true })
    .click();
  await page.keyboard.type("First step");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second step");
  await page.getByLabel("Section title").fill("Programme of works");
  await page.getByRole("slider", { name: "Left indent" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("tab", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save & update PDF" }).first().click();
  await page.getByLabel("Reason for the edit").fill("Format the schedule");
  await page
    .locator(".spde-save-bar")
    .getByRole("button", { name: "Save & update PDF" })
    .click();
  await expect(
    page.getByText("Saved as proposal version 5.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const edit = state.mutations.filter((item) => item.action === "edit").pop();
  expect(edit.body.title).toBe("Programme of works");
  const paragraph = edit.body.blocks.find(
    (block) => block.type === "paragraph",
  );
  expect(paragraph).toMatchObject({ align: "center", ref: 1 });
  expect(paragraph.runs.some((run) => run.bold && run.size === 12)).toBe(true);
  const list = edit.body.blocks.find((block) => block.type === "bullets");
  expect(list).toMatchObject({
    items: ["First step", "Second step"],
    markers: ["number", "number"],
  });

  // Header and footer text for every page.
  await page.getByRole("tab", { name: "Layout", exact: true }).click();
  await page.getByRole("button", { name: "Edit header & footer" }).click();
  await page.getByLabel("Header line 2").fill("Strictly Confidential");
  await page
    .getByLabel("Footer line 2")
    .fill("Abu Dhabi, United Arab Emirates");
  await page.getByRole("tab", { name: "File", exact: true }).click();
  await page.getByRole("button", { name: "Save & update PDF" }).first().click();
  await page
    .getByLabel("Reason for the header and footer change")
    .fill("Client classification");
  await page
    .locator(".spde-save-bar")
    .getByRole("button", { name: "Save & update PDF" })
    .click();
  await expect(
    page.getByText("Saved as proposal version 6.", { exact: false }),
  ).toBeVisible({ timeout: 20000 });
  const layout = state.mutations.find((item) => item.action === "layout");
  expect(layout.body).toMatchObject({
    expected_version: 5,
    reason: "Client classification",
    layout: {
      header_lines: ["Technical Proposal", "Strictly Confidential"],
      footer_lines: [
        "Rejlers International Engineering Solutions AB",
        "Abu Dhabi, United Arab Emirates",
      ],
    },
  });
  const axe = await new AxeBuilder({ page })
    .include(".spde")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(state.pageErrors).toEqual([]);
});

test("long sections are laid out on separate A4 pages with header and footer on each", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1586, height: 992 });
  const workspace = technicalWorkspace();
  workspace.current.content.sections.push({
    key: "execution",
    title: "3. EXECUTION PLAN",
    kind: "authored",
    pages: [3, 6],
    blocks: [
      { type: "part", text: "METHOD STATEMENT" },
      ...Array.from({ length: 30 }, (_, index) => ({
        type: "paragraph",
        text: `Paragraph ${index + 1}: Rejlers will carry out the engineering activities described in the scope of work, coordinate interfaces with the Company and record every deliverable in the document register.`,
      })),
      {
        type: "table",
        text: "",
        columns: ["Deliverable", "Discipline", "Status"],
        rows: Array.from({ length: 40 }, (_, index) => [
          `Deliverable ${index + 1}`,
          "Process",
          "Draft",
        ]),
      },
    ],
  });
  await prepareProposalReview(page, { technicalWorkspace: workspace });
  await ready(page);
  await page.getByLabel("Document mode").selectOption("editing");
  await page.getByRole("button", { name: "Go to page 3" }).click();
  const content = page.getByLabel("3. EXECUTION PLAN content");
  await expect(
    content.getByText("Paragraph 30:", { exact: false }),
  ).toBeAttached();
  await expect(page.locator(".spde-page")).toHaveCount(
    await page.locator(".spde-page").count(),
  );
  await expect
    .poll(async () => page.locator(".spde-page").count())
    .toBeGreaterThanOrEqual(3);
  await expect(page.locator(".spde-page-number").first()).toContainText(
    "Page 1 of",
  );
  await expect
    .poll(async () => page.locator(".spde-content .spde-page-break").count())
    .toBeGreaterThanOrEqual(2);
  // No block starts inside a footer, header or gap: every block top is within a page's text area.
  const misplaced = await page.evaluate(() => {
    const sheet = document.querySelector(".spde-sheet");
    const zoom = Number(getComputedStyle(sheet).zoom) || 1;
    const origin = sheet.getBoundingClientRect().top;
    const units = [
      ...document.querySelectorAll(
        ".spde-content > p, .spde-content > h1, .spde-content tr, .spde-content li",
      ),
    ];
    return units.filter((element) => {
      const rect = element.getBoundingClientRect();
      const padding =
        parseFloat(
          getComputedStyle(
            element.matches("tr") ? element.firstElementChild : element,
          ).paddingTop,
        ) || 0;
      const top =
        (rect.top - origin) / zoom +
        (element.classList.contains("spde-page-break") ? padding : 0);
      const offset = top % (1123 + 24);
      return offset < 112 - 2 || offset > 1123 - 100;
    }).length;
  });
  expect(misplaced).toBe(0);
  await page.locator(".spde-stage").evaluate((stage) => {
    stage.scrollTop = 1420;
  });
  await page.screenshot({ path: testInfo.outputPath("proposal-a4-pages.png") });
});
