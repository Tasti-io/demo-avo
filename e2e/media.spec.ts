/**
 * Captures the README images and the social card from the running app. Real captures
 * only: `npm run media` builds, serves and photographs the prepared path.
 * Skipped in the normal e2e run.
 */
import { expect, type Page, test } from "@playwright/test";

test.skip(!process.env.MEDIA, "set MEDIA=1 (npm run media) to capture");
test.describe.configure({ mode: "serial" });

const OUT = "docs/media";

async function open(page: Page, theme: "light" | "dark", reducedMotion: "reduce" | "no-preference" = "reduce") {
  await page.emulateMedia({ colorScheme: theme, reducedMotion });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  // Element captures scroll the page; keep the sticky bar from landing on top of them.
  await page.addStyleTag({ content: ".topbar,.venue-aside{position:static !important}" });
  // Let the staggered entrance finish before anything is photographed.
  await page.waitForTimeout(700);
}

async function runLoop(page: Page, broken = false) {
  await page.getByRole("button", { name: "Closure" }).click();
  await page.getByRole("button", { name: "Ask Avo to draft it" }).click();
  await expect(page.getByTestId("drafts")).toBeVisible();
  await page.getByRole("button", { name: broken ? "approve, but break the handoff" : "Approve and publish" }).click();
  await expect(page.getByTestId("verification")).toHaveAttribute("data-done", "true", { timeout: 15_000 });
  await expect(page.getByTestId("summary")).toBeVisible();
  // Let the venue frame load its page.
  await page.waitForTimeout(600);
}

test("desktop captures", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.setViewportSize({ width: 1440, height: 1000 });

  for (const theme of ["light", "dark"] as const) {
    await open(page, theme);
    await page.screenshot({ path: `${OUT}/hero-${theme}.png` });
    await runLoop(page);
    await page.locator("#tool").screenshot({ path: `${OUT}/verified-${theme}.png` });
  }

  // The broken handoff, caught.
  await open(page, "light");
  await runLoop(page, true);
  await page.locator("#tool").screenshot({ path: `${OUT}/failed-light.png` });

  // How it works, light.
  await open(page, "light");
  await page.locator("#how").screenshot({ path: `${OUT}/how-it-works-light.png` });

  // The thinking state: hold the draft request so the loader and skeletons are on screen.
  await open(page, "light", "no-preference");
  await page.route("**/api/draft", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 4000));
    await route.continue();
  });
  await page.getByRole("button", { name: "Closure" }).click();
  await page.getByRole("button", { name: "Ask Avo to draft it" }).click();
  await page.waitForTimeout(1300);
  await page.locator("#tool").screenshot({ path: `${OUT}/thinking-light.png` });
  await page.unroute("**/api/draft");

  // Social card, 1200 x 630.
  await page.setViewportSize({ width: 1200, height: 630 });
  await open(page, "light");
  await page.screenshot({ path: "public/og.png" });
});

test("mobile capture", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  for (const theme of ["light", "dark"] as const) {
    await open(page, theme);
    await runLoop(page);
    await page.getByTestId("thread").screenshot({ path: `${OUT}/mobile-${theme}.png` });
  }
});
