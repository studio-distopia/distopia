import { expect, test, type Page } from "@playwright/test";

// Home page (/)

test("has the correct page title", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Home \/ Discordサーバー用掲示板/);
});

test("shows the Login button for unauthenticated users", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Login")).toBeVisible();
});

test("renders the search input", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#search-input")).toBeVisible();
});

test("shows the latest-guilds section heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("最近更新されたサーバー")).toBeVisible();
});

test("shows the active-guilds section heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("アクティブなサーバー")).toBeVisible();
});

test("pressing Enter in the search box navigates to /search with the term", async ({ page }) => {
  await page.goto("/");
  // Retried because keyup/click events fired before hydration are dropped.
  await expect(async () => {
    await page.locator("#search-input").fill("playwright");
    await page.locator("#search-input").press("Enter");
    await page.waitForURL(/\/search/, { timeout: 1000, waitUntil: "commit" });
  }).toPass();
  expect(page.url()).toContain("/search");
  expect(page.url()).toContain("playwright");
});

test("clicking the search button navigates to /search", async ({ page }) => {
  await page.goto("/");
  await page.locator("#search-input").fill("button-click");
  // The search button is a <label> wrapping the search input; click the PrimaryButton text
  await expect(async () => {
    await page.getByText("検索").click();
    await page.waitForURL(/\/search/, { timeout: 1000, waitUntil: "commit" });
  }).toPass();
  expect(page.url()).toContain("/search");
});

// The real tags replace window.adsbygoogle with their own object once they run, so block them:
// these tests check what the page hands to the tag, not Google's behavior.
async function blockGoogleTags(page: Page) {
  await page.route(/googlesyndication\.com|googletagmanager\.com/, (route) => route.abort());
}

test("loads nothing third-party before a cookie choice, and everything after consent", async ({
  page,
}) => {
  await blockGoogleTags(page);
  await page.goto("/");
  const banner = page.getByRole("region", { name: "Cookieの利用について" });
  await expect(banner).toBeVisible();
  await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(0);
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);

  await banner.getByRole("button", { name: "同意する" }).click();
  await expect(banner).toBeHidden();
  await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(1);
  // partytown rewrites the tag's type once processed and may add its own copy of a script it
  // failed to fetch, so only require that the GA tag got added.
  await expect(page.locator('script[src*="googletagmanager"]').first()).toBeAttached();
  expect(
    await page.evaluate(
      () =>
        (window as { adsbygoogle?: { requestNonPersonalizedAds?: number } }).adsbygoogle
          ?.requestNonPersonalizedAds,
    ),
  ).toBeUndefined();

  await page.reload();
  await expect(banner).toBeHidden();
});

test("serves only non-personalized ads after cookie consent is denied", async ({ page }) => {
  await blockGoogleTags(page);
  await page.goto("/");
  await page.getByRole("button", { name: "拒否する" }).click();
  await page.reload();
  await expect(page.getByRole("region", { name: "Cookieの利用について" })).toBeHidden();
  await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(1);
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        (window as { adsbygoogle?: { requestNonPersonalizedAds?: number } }).adsbygoogle
          ?.requestNonPersonalizedAds,
    ),
  ).toBe(1);
});

test("defers to Google's CMP for EEA visitors", async ({ page }) => {
  await blockGoogleTags(page);
  await page.setExtraHTTPHeaders({ "cf-ipcountry": "DE" });
  await page.goto("/");
  await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Cookieの利用について" })).toBeHidden();
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        (window as { adsbygoogle?: { requestNonPersonalizedAds?: number } }).adsbygoogle
          ?.requestNonPersonalizedAds,
    ),
  ).toBeUndefined();
});
