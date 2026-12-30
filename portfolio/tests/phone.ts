import { type Page } from "@playwright/test";

/** Mesa draws WebGL on the CPU, so the room renders on a runner without a GPU. SwiftShader also can, but slower. */
export const PHONE = {
  launchOptions: { args: ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"] },
  viewport: { width: 390, height: 700 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1,
};

/** Behave like Safari on an iPhone, where Chromium differs. */
function likeIPhone() {
  Reflect.deleteProperty(Document.prototype, "exitPointerLock");
  Reflect.deleteProperty(Element.prototype, "requestPointerLock");
  // iOS gives every touch a new identifier; Chromium reuses 0, which hides a drag that never ended.
  let touches = 0;
  window.addEventListener("touchstart", () => touches++, { capture: true });
  Object.defineProperty(Touch.prototype, "identifier", { get: () => touches });
}

/** Cuts the page off from everything but the server under test, and collects its errors. */
export async function preparePhone(page: Page, baseURL: string) {
  await page.route((url) => !url.href.startsWith(baseURL), (route) => route.abort());
  await page.addInitScript(likeIPhone);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

export async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  return {
    touch,
    // Sent together: with software rendering, a wait between them is longer than a tap may last.
    tap: (x: number, y: number) => Promise.all([touch("touchStart", x, y), touch("touchEnd")]),
    drag: async (dx: number, dy = 0) => {
      await touch("touchStart", 200, 250);
      for (let i = 1; i <= 5; i++) await touch("touchMove", 200 + (i * dx) / 5, 250 + (i * dy) / 5);
      await touch("touchEnd");
    },
  };
}
