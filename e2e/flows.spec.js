import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

let problems;
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && !/status of 4\d\d/.test(message.text()) && problems.push(message.text()));
});
test.afterEach(() => expect(problems).toEqual([]));

const row = (page, title) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });

test("find a trend with search, filters and the wave", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page.getByText("Demo data is on.")).toBeVisible();
  await page.getByRole("searchbox").fill("clatter");
  await expect(page.getByRole("heading", { name: "1 trend", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/q=clatter/);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");

  await page.getByRole("button", { name: /^Fading/ }).click();
  await expect(row(page, "#SlowSunday")).toBeVisible();
  await expect(row(page, "Kitchen clatter beat")).toBeHidden();
  await page.getByRole("button", { name: /^Fading/ }).click();

  if (isMobile) await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Platform").selectOption("youtube");
  await expect(page.getByRole("heading", { name: "1 trend", exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Platform")).toHaveValue("");
});

test("two filter changes in quick succession both count", async ({ page }) => {
  await page.goto("/?status=fading");
  await expect(row(page, "#SlowSunday")).toBeVisible();
  // Both happen before the page has time to redraw, as on a slow phone.
  await page.evaluate(() => {
    [...document.querySelectorAll("button[aria-pressed=true]")].find((button) => button.textContent.startsWith("Fading")).click();
    const platform = [...document.querySelectorAll("label")].find((label) => label.textContent.startsWith("Platform")).querySelector("select");
    platform.value = "youtube";
    platform.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page).toHaveURL(/\/\?platform=youtube$/);
  await expect(page.getByRole("heading", { name: "1 trend", exact: true })).toBeVisible();
});

test("open a trend, vote, comment, collect and share it", async ({ page, browser, isMobile }) => {
  await page.goto("/?q=rainy");
  await page.getByRole("link", { name: "Rainy window piano loop", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rainy window piano loop" })).toBeVisible();
  await expect(page).toHaveTitle("Rainy window piano loop · ValidTrend");
  await expect(page.getByText(/^Not cleared for business accounts/)).toBeVisible();

  const hot = page.getByRole("button", { name: /^Still hot/ });
  await hot.click();
  await expect(hot).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(hot).toHaveAttribute("aria-pressed", "true");

  const comment = `Good for study clips, ${isMobile ? "phone" : "desktop"} ${Date.now()}`;
  await page.getByLabel("Your comment").fill(comment);
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText(comment)).toBeVisible();
  await page.getByLabel("Your comment").fill("see www.spam.test");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("Links are not allowed in comments.")).toBeVisible();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  await page.getByLabel("New collection name").fill("Study ideas");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByLabel("Study ideas")).toBeChecked();

  await page.getByRole("link", { name: "My lists" }).click();
  await expect(page.getByText(/since you saved it/)).toBeVisible();
  await page.getByRole("link", { name: "Study ideas" }).click();
  await expect(row(page, "Rainy window piano loop")).toBeVisible();

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(page.url());
  await expect(friend.getByRole("heading", { name: "Collection not available" })).toBeVisible();
  await page.getByRole("button", { name: "Share by link" }).click();
  await expect(page.getByRole("button", { name: "Make private" })).toBeVisible();
  await friend.reload();
  await expect(row(friend, "Rainy window piano loop")).toBeVisible();
  await expect(friend.getByRole("button", { name: "Delete" })).toHaveCount(0);

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page).toHaveURL(/\/lists$/);
});

test("send a trend, approve it as a moderator, then report and hide it", async ({ page, isMobile }) => {
  const title = `Spoon solo ${isMobile ? "phone" : "desktop"} ${Date.now()}`;
  await page.goto("/submit");
  await page.getByLabel("Name of the trend").fill(title);
  await page.getByLabel("Link to an example").fill("https://example.com/not-tiktok");
  await page.getByLabel("Why is it worth trying?").fill("Short percussion clips with kitchen spoons.");
  await page.getByLabel("Niche").selectOption("music");
  await page.getByLabel(/^Countries/).selectOption("NG");
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("That does not look like a TikTok link.")).toBeVisible();
  await expect(page.getByLabel("Link to an example")).toBeFocused();
  await page.getByLabel("Link to an example").fill(`https://www.tiktok.com/music/spoons-${Date.now()}`);
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByRole("heading", { name: "Thanks, it is in the queue" })).toBeFocused();

  await page.goto("/admin");
  await page.getByLabel("Admin password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That password is not right.")).toBeVisible();
  await page.getByLabel("Admin password").fill("e2e-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  const card = page.locator("form.review").filter({ has: page.locator(`input[value="${title}"]`) });
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(card).toHaveCount(0);

  await page.goto(`/?q=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: title, exact: true }).click();
  await expect(page.getByText("No score yet. It needs at least 3 votes, and has 0.")).toBeVisible();
  await page.getByRole("button", { name: "Report this trend" }).click();
  await page.getByLabel("Broken link").check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Thanks. A moderator will look at it.")).toBeVisible();

  await page.goto("/admin");
  await page.locator("div.review").filter({ hasText: title }).getByRole("button", { name: "Hide trend" }).click();
  await expect(page.locator("div.review").filter({ hasText: title })).toHaveCount(0);
  await page.goto(`/?q=${encodeURIComponent(title)}`);
  await expect(page.getByText("Nothing matches these filters")).toBeVisible();
});

test("the theme choice is kept", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("keyboard users can skip to the content and use the wave", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".wave-dot").first()).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.locator(".wave-dot").first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/t\//);
  await expect(page.locator("main")).toBeFocused();
});

test("link previews, cards and feeds come from the server", async ({ request }) => {
  const list = await (await request.get("/api/trends?q=clatter")).json();
  const page = await request.get(list.trends[0].path);
  expect(page.headers()["cache-control"]).toBe("no-cache");
  const html = await page.text();
  expect(html).toContain('<meta property="og:title" content="Kitchen clatter beat · ValidTrend">');
  const card = await request.get(`/api/trends/${list.trends[0].id}/card.png`);
  expect(card.headers()["content-type"]).toBe("image/png");
  expect((await request.get("/t/999999")).status()).toBe(404);
  expect(await (await request.get("/feed.xml")).text()).not.toContain("Kitchen clatter");
});

for (const theme of ["light", "dark"]) {
  test(`pages have no accessibility faults or sideways scroll (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const { trends } = await (await page.request.get("/api/trends?q=clatter")).json();
    for (const path of ["/", trends[0].path, "/submit", "/lists", "/how-it-works", "/developers", "/privacy", "/digest/confirm?token=x", "/admin", "/nowhere"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((fault) => `${path}: ${fault.id} ${fault.nodes[0].target}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
}
