// Bakes src/components/place/light/light.bin from the running dev server.
// `make room-light`. playwright-cli takes one bare expression, so no final semicolon.
// Runs as a playwright-cli script: it needs the laptop's GPU.
async (page) => {
  await page.goto("http://localhost:3000/place/");
  await page.waitForFunction(
    () => window.__bakeRoomLight && /click or press any key/i.test(document.body.innerText),
    null,
    { timeout: 60000 },
  );
  await page.keyboard.press("Enter");
  // Every lamp fades up after entry, and a layer is baked with its lamp fully on.
  await page.waitForTimeout(4000);
  const file = page.waitForEvent("download", { timeout: 1200000 });
  await page.evaluate(() => {
    window.__bakeRoomLight().then((data) => {
      const a = document.createElement("a");
      a.href = `data:application/octet-stream;base64,${data}`;
      a.download = "light.bin";
      a.click();
    });
  });
  await (await file).saveAs("src/components/place/light/light.bin");
}
