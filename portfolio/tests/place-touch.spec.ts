import { expect, test, type Page } from "@playwright/test";
import { PHONE, finger, preparePhone } from "./phone";

test.use(PHONE);

/** Share of the picture, 0 to 1, that a drag across the room changes. */
async function turnedByDrag(page: Page, drag: () => Promise<void>) {
  const before = (await page.screenshot()).toString("base64");
  await drag();
  await page.waitForTimeout(1000);
  const after = (await page.screenshot()).toString("base64");
  return page.evaluate(async (shots) => {
    const [a, b] = await Promise.all(
      shots.map(async (s) => {
        const img = new Image();
        img.src = `data:image/png;base64,${s}`;
        await img.decode();
        const c = new OffscreenCanvas(img.width, img.height).getContext("2d")!;
        c.drawImage(img, 0, 0);
        return c.getImageData(0, 0, img.width, img.height).data;
      }),
    );
    let changed = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) changed++;
    }
    return changed / (a.length / 4);
  }, [before, after]);
}

test("on a phone the camera still turns after a card is closed", { tag: "@3d" }, async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const errors = await preparePhone(page, baseURL!);

  await page.goto("/place/");
  await page.getByRole("button", { name: "come in" }).click();
  await expect(page.getByText("drag to look")).toBeVisible({ timeout: 150_000 });

  const { tap, drag } = await finger(page);

  // Turn towards the repositories on the shelf until one is within reach.
  await expect(async () => {
    await drag(-40);
    await expect(page.getByText("tap to read")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 90_000 });
  await tap(195, 350);
  const card = page.locator("div.overflow-y-auto", { has: page.locator("h2") });
  await expect(card).toBeVisible({ timeout: 15_000 });

  await card.getByRole("button").first().tap();
  await expect(card).toBeHidden({ timeout: 15_000 });
  expect(await turnedByDrag(page, () => drag(120)), "share of the picture that changed").toBeGreaterThan(0.1);
  expect(errors).toEqual([]);
});
