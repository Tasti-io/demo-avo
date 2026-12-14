/**
 * The smoke test: the page loads, a sentence goes through the whole loop (draft, approve,
 * signed publish, a real fetch of the venue page, the report), the broken handoff is
 * caught, and the frame works in both themes and at phone width. Live drafting is off,
 * so drafts are prepared ones; everything after the draft runs for real over HTTP.
 */
import { expect, type Page, test } from "@playwright/test";

test.skip(Boolean(process.env.MEDIA), "media capture run");

async function draftClosure(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Closure" }).click();
  await expect(page.getByLabel("Tell Avo what you want announced")).toHaveValue(/closed saturday/);
  await page.getByRole("button", { name: "Ask Avo to draft it" }).click();
  const drafts = page.getByTestId("drafts");
  await expect(drafts).toBeVisible();
  return drafts;
}

test("one sentence becomes three drafts, then a verified banner", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Say it once.");
  await expect(page.getByTestId("mode")).toHaveAttribute("data-live", "false");
  await expect(page.getByTestId("mode")).toHaveText("Prepared drafts");

  const drafts = await draftClosure(page);
  await expect(drafts).toHaveAttribute("data-source", "prepared");
  await expect(drafts).toHaveAttribute("data-kind", "closure");
  await expect(page.getByTestId("notice")).toContainText("live drafting is off right now");

  await expect(page.getByTestId("draft-website")).toHaveText(
    "Closed Saturday for a private event. Back Sunday at 8:00.",
  );
  await expect(page.getByTestId("draft-meta")).toContainText("same bread, same coffee");
  await expect(page.getByTestId("draft-google_business")).toContainText("Harbour & Co will be closed on Saturday");
  for (const k of ["website", "meta", "google_business"]) {
    await expect(page.getByTestId(`surface-${k}`).locator("[data-status]")).toHaveAttribute("data-status", "drafted");
  }

  await page.getByRole("button", { name: "Approve and publish" }).click();

  const verification = page.getByTestId("verification");
  await expect(verification).toHaveAttribute("data-done", "true", { timeout: 15_000 });
  await expect(verification).toHaveAttribute("data-verified", "true");
  await expect(page.getByTestId("check-website")).toContainText("fetched the page and found the exact words");
  await expect(page.getByTestId("check-meta")).toContainText("nothing was sent");
  await expect(page.getByTestId("check-google_business")).toContainText("nothing was sent");
  await expect(page.getByTestId("surface-website").locator("[data-status]")).toHaveAttribute("data-status", "verified");
  await expect(page.getByTestId("surface-meta").locator("[data-status]")).toHaveAttribute("data-status", "queued");
  await expect(page.getByTestId("summary")).toHaveAttribute("data-verified", "true");
  await expect(page.getByTestId("summary")).toContainText("the words are on the page");

  // The public page beside the chat really carries the banner.
  const venue = page.frameLocator('iframe[title="The venue\'s public page"]');
  await expect(venue.locator("[data-announcement]")).toHaveText(
    "Closed Saturday for a private event. Back Sunday at 8:00.",
  );
});

test("a broken handoff is caught and reported as failed silently", async ({ page }) => {
  await draftClosure(page);
  await page.getByRole("button", { name: "approve, but break the handoff" }).click();

  const verification = page.getByTestId("verification");
  await expect(verification).toHaveAttribute("data-done", "true", { timeout: 15_000 });
  await expect(verification).toHaveAttribute("data-verified", "false");
  await expect(page.getByTestId("check-website")).toContainText(
    "fetched the page and the words are not on it (signature does not match)",
  );
  await expect(page.getByTestId("surface-website").locator("[data-status]")).toHaveText("Failed silently");
  await expect(page.getByTestId("summary")).toContainText("not on it");
  await expect(page.getByTestId("venue-caption")).toContainText("corrupted signature");

  const venue = page.frameLocator('iframe[title="The venue\'s public page"]');
  await expect(venue.getByRole("heading", { name: "Harbour & Co" })).toBeVisible();
  await expect(venue.locator("[data-announcement]")).toHaveCount(0);
});

test("discard sends nothing", async ({ page }) => {
  await draftClosure(page);
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByTestId("discarded")).toHaveText("Discarded. Nothing was sent anywhere.");
  await expect(page.getByRole("button", { name: "Approve and publish" })).toHaveCount(0);
  await expect(page.getByTestId("venue-caption")).toHaveText("no announcement published yet");
});

test("typing a sentence and pressing Enter drafts it", async ({ page }) => {
  await page.goto("/");
  const box = page.getByLabel("Tell Avo what you want announced");
  await expect(page.getByRole("button", { name: "Ask Avo to draft it" })).toBeDisabled();
  await box.fill("open until 9pm on fridays from this week");
  await expect(page.getByText("40 / 280")).toBeVisible();
  await box.press("Enter");
  await expect(page.getByTestId("drafts")).toHaveAttribute("data-kind", "hours");
  await expect(page.getByTestId("draft-website")).toHaveText("Open until 21:00 on Fridays from this week.");
});

test("an essay is answered with prepared drafts and the reason", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Tell Avo what you want announced").fill(`closed ${"very ".repeat(60)}soon`);
  await page.getByRole("button", { name: "Ask Avo to draft it" }).click();
  await expect(page.getByTestId("notice")).toContainText("a demo takes up to 280");
});

test("the venue page stands on its own", async ({ page }) => {
  const res = await page.goto("/venue");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Harbour & Co" })).toBeVisible();
  await expect(page.getByText("This venue is invented")).toBeVisible();
  await expect(page.locator("[data-announcement]")).toHaveCount(0);
});

test("the theme toggle switches and remembers", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
});

test("how it works and the footer frame the tool", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /One model call/ })).toBeAttached();
  await expect(page.getByRole("listitem").filter({ hasText: "Go and look" }).first()).toBeAttached();
  await expect(page.getByText("Code publishes, and code checks.")).toBeAttached();
  await expect(page.getByText("Harbour & Co is invented. The machinery is not.", { exact: false })).toBeAttached();
  await expect(page.getByRole("link", { name: "All demos" }).first()).toHaveAttribute("href", "https://demo.tasti.io");
});

test("nothing overflows sideways", async ({ page }) => {
  await draftClosure(page);
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByTestId("verification")).toHaveAttribute("data-done", "true", { timeout: 15_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
