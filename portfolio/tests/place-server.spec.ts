import { expect, test } from "@playwright/test";
import { text } from "../src/components/place/server/text";
import { PHONE, finger, preparePhone } from "./phone";

test.use(PHONE);

const LANGS = [
  { lang: "en", path: "/place/", enter: "come in", ready: "drag to look" },
  { lang: "no", path: "/no/place/", enter: "kom inn", ready: "dra for å se deg rundt" },
] as const;

for (const { lang, path, enter, ready } of LANGS) {
  test(`a phone gets into the server and out again from ${path}`, async ({ page, baseURL }) => {
    test.setTimeout(420_000);
    const t = text[lang];
    const errors = await preparePhone(page, baseURL!);
    await page.goto(path);
    await page.getByRole("button", { name: enter }).click();
    await expect(page.getByText(ready)).toBeVisible({ timeout: 150_000 });

    const { touch, tap, drag } = await finger(page);
    /** Far enough to end against something solid. The walk moves at most 0.05 s a frame. */
    const walk = async () => {
      await touch("touchStart", 90, 610);
      await touch("touchMove", 90, 554);
      await page.evaluate(async () => {
        const start = performance.now();
        for (let i = 0; i < 75 || performance.now() - start < 3500; i++) await new Promise(requestAnimationFrame);
      });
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
    await tap(195, 350);
    await expect(server.getByText(t.tapSkip)).toBeHidden({ timeout: 30_000 });

    await server.getByRole("button", { name: t.hardware }).tap();
    await expect(server.getByText("Intel Core i7-8700T")).toBeVisible();
    await server.getByRole("button", { name: t.hardware }).tap();

    // The first project stands to the left of where the visitor lands.
    await drag(-170, 60);
    await expect(server.getByText("logeverylift")).toBeVisible({ timeout: 30_000 });
    await tap(195, 350);
    await expect(server.getByRole("heading", { name: "logeverylift" })).toBeVisible({ timeout: 30_000 });
    await server.locator("div.overflow-y-auto").getByRole("button").first().tap();
    await expect(server.getByRole("heading", { name: "logeverylift" })).toBeHidden({ timeout: 30_000 });

    await back.tap();
    await expect(server).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByText(t.goIn)).toBeVisible({ timeout: 60_000 });
    expect(errors).toEqual([]);
  });

  test(`the ${lang} text in the server follows the copy rules`, () => {
    const lines = Object.values(text[lang]).flatMap((v) => {
      if (typeof v === "string") return [v];
      if (typeof v === "function") return [(v as (...a: unknown[]) => string)(1, 1)];
      return Object.values(v);
    });
    expect(lines.filter((l) => /[:;—]/.test(l))).toEqual([]);
  });
}
