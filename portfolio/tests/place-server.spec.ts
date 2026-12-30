import { expect, test } from "@playwright/test";
import { text as fjord } from "../src/components/place/fjord/text";
import { text } from "../src/components/place/server/text";
import { PHONE, finger, preparePhone } from "./phone";

test.use(PHONE);

const LANGS = [
  { lang: "en", path: "/place/", enter: "come in", ready: "drag to look" },
  { lang: "no", path: "/no/place/", enter: "kom inn", ready: "dra for å se deg rundt" },
] as const;

for (const { lang, path, enter, ready } of LANGS) {
  test(`a phone gets into the server and out again from ${path}`, { tag: "@3d" }, async ({ page, baseURL }) => {
    test.setTimeout(1_200_000);
    const t = text[lang];
    const errors = await preparePhone(page, baseURL!);
    await page.goto(path);
    await page.getByRole("button", { name: enter }).click();
    await expect(page.getByText(ready)).toBeVisible({ timeout: 150_000 });

    const { touch, tap, drag } = await finger(page);
    /** Counted in frames, since the walk moves at most 0.05 s a frame. 75 end against something solid. */
    const walk = async (frames = 75) => {
      await touch("touchStart", 90, 610);
      await touch("touchMove", 90, 554);
      await page.evaluate(async (n) => {
        const start = performance.now();
        for (let i = 0; i < n || performance.now() - start < n * 47; i++) await new Promise(requestAnimationFrame);
      }, frames);
      await touch("touchEnd");
    };
    // To the stove, to the far end of the TV bench, and back along it to the lantern.
    await walk();
    await drag(217);
    await walk();
    for (let i = 0; i < 3; i++) await drag(-210);
    await walk();
    // Then down and left, at the machine.
    for (let i = 0; i < 3; i++) await drag(210, 78);
    await expect(page.getByText(t.goIn)).toBeVisible({ timeout: 30_000 });
    await tap(195, 350);

    const server = page.getByTestId("server");
    const back = server.getByRole("button", { name: t.back });
    await expect(back).toBeVisible({ timeout: 150_000 });
    await expect(server.getByText(t.tapSkip)).toBeVisible();
    // iOS ends the page when both scenes are in memory.
    await expect(page.locator("#place-lock-target canvas")).toHaveCount(0);
    await tap(195, 350);
    await expect(server.getByText(t.tapSkip)).toBeHidden({ timeout: 30_000 });

    await server.getByRole("button", { name: t.hardware }).tap();
    await expect(server.getByText("Intel Core i7-8700T")).toBeVisible();
    await server.getByRole("button", { name: t.hardware }).tap();

    // Left, up to the first project.
    await drag(100);
    await expect(async () => {
      await walk(6);
      await expect(server.getByText(t.read)).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 90_000 });
    await tap(195, 350);
    const card = server.locator("div.overflow-y-auto", { has: page.locator("h2") });
    await expect(card).toBeVisible({ timeout: 30_000 });
    await card.getByRole("button").first().tap();
    await expect(card).toBeHidden({ timeout: 30_000 });

    await back.tap();
    await expect(server).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByText(t.goIn)).toBeVisible({ timeout: 150_000 });
    expect(errors).toEqual([]);
  });

  test(`the ${lang} text in the server and the fjord follows the copy rules`, () => {
    const lines = Object.values({ ...text[lang], fjord: { ...fjord[lang] } }).flatMap((v) => {
      if (typeof v === "string") return [v];
      if (typeof v === "function") return [(v as (...a: unknown[]) => string)(1, 1)];
      return Object.values(v);
    });
    expect(lines.filter((l) => /[:;—]/.test(l))).toEqual([]);
  });
}
