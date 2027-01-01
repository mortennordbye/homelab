import { expect, test, type Page } from "@playwright/test";

// Third-party scripts are blocked below, so their load errors are expected:
// the Cloudflare analytics beacon and the giscus comments on a post.
const ALLOWED = [/cloudflareinsights\.com/, /giscus\.app/];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = `${m.text()} ${m.location().url}`;
    if (!ALLOWED.some((re) => re.test(text))) errors.push(`console: ${text}`);
  });
  return errors;
}

// Third-party requests hang on some runners and would make the suite depend on
// the internet; only the server under test is reachable.
test.beforeEach(async ({ page, baseURL }) => {
  await page.route((url) => !url.href.startsWith(baseURL!), (route) => route.abort());
});

const pages = [
  { path: "/", heading: /Morten/ },
  { path: "/infrastructure/", heading: /The machinery behind the page/ },
  { path: "/api/", heading: /This site has a public API/ },
  { path: "/brand/", heading: /One place for every colour, face and rule/ },
  { path: "/work/k8s-homelab/", heading: /Kubernetes Home Lab/ },
  { path: "/services/platform-engineering/", heading: /Platform Engineering/ },
  { path: "/no/", heading: /i Oslo/ },
  { path: "/no/services/platform-engineering/", heading: /Platform engineering/ },
  { path: "/no/work/k8s-homelab/", heading: /Kubernetes i homelaben/ },
  { path: "/no/infrastructure/", heading: /Maskineriet bak siden/ },
  { path: "/no/blog/", heading: /Notater fra plattformen/ },
  { path: "/no/blog/headroom/", heading: /Headroom er økonomioversikten/ },
  { path: "/blog/", heading: /Notes from the platform/ },
  { path: "/blog/cilium-network-policy-rollout/", heading: /Rolling Out Cilium Network Policies/ },
];

for (const { path, heading } of pages) {
  test(`${path} renders without errors`, async ({ page }) => {
    const errors = collectErrors(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    // Search engines read the one h1 as the page's topic.
    await expect(page.locator("h1")).toHaveCount(1);
    await page.waitForLoadState("load");
    expect(errors).toEqual([]);
  });
}

// English is served without a prefix and Norwegian under /no/, each with its own
// <html lang> and links to the other version.
for (const { path, lang, other } of [
  { path: "/", lang: "en", other: "/no/" },
  { path: "/no/", lang: "nb", other: "/" },
]) {
  test(`${path} is marked ${lang} and links its other language`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<html lang="${lang}"`);
    const otherLang = lang === "en" ? "nb" : "en";
    expect(html).toMatch(new RegExp(`hreflang="${otherLang}" href="(https?://[^"/]+)?${other}"`, "i"));
  });
}

// Site copy joins clauses with a full stop or a linking word, never ":" or ";".
// Code and names (certificates, post titles, marked lang="en") keep theirs.
for (const path of [
  "/",
  "/services/platform-engineering/",
  "/no/",
  "/no/services/platform-engineering/",
  "/services/azure-engineering-and-architecture/",
  "/no/services/azure-engineering-and-architecture/",
  "/no/work/k8s-homelab/",
  "/no/work/betting-platform-cloud-migration/",
  "/no/infrastructure/",
  "/no/blog/",
  "/no/blog/headroom/",
]) {
  test(`${path} has no colons or semicolons in its text`, async ({ page }) => {
    await page.goto(path);
    const text = await page.evaluate(() => {
      const body = document.body.cloneNode(true) as HTMLElement;
      body.querySelectorAll("pre, code, script, style, [lang=en]").forEach((el) => el.remove());
      return body.textContent ?? "";
    });
    const hits = text.match(/.{0,40}[:;](\s|$).{0,20}/gm) ?? [];
    expect(hits, `found ":" or ";" in:\n${hits.join("\n")}`).toEqual([]);
  });
}

test("/no/blog/index.xml is the Norwegian feed", async ({ request }) => {
  const res = await request.get("/no/blog/index.xml");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/rss+xml");
  const xml = await res.text();
  expect(xml).toContain("<language>nb</language>");
  expect(xml).toMatch(/<link>https:\/\/nordbye\.it\/no\/blog\/[a-z0-9-]+\/<\/link>/);
  expect(xml).not.toMatch(/<link>https:\/\/nordbye\.it\/blog\/[a-z0-9-]+\/<\/link>/);
});

test("/en/ is not a second copy of the site", async ({ request }) => {
  const res = await request.get("/en/services/platform-engineering/", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toMatch(/^(https?:\/\/[^/]+)?\/services\/platform-engineering\/$/);
});

test("the former /fun addresses redirect to /place", async ({ request }) => {
  for (const [from, to] of [["/fun", "/place/"], ["/fun/", "/place/"], ["/no/fun/", "/no/place/"], ["/fun.md", "/place.md"]]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(308);
    expect(res.headers().location, from).toBe(to);
    expect((await request.get(to)).status(), to).toBe(200);
  }
});

test("the phone project list shows three per shelf and opens the rest", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const cards = page.locator("#portfolio li h4:visible");
  const before = await cards.count();
  expect(before).toBeLessThanOrEqual(6);
  await page.getByText(/^Show \d+ more projects?$/).first().click();
  expect(await cards.count()).toBeGreaterThan(before);
});

test("the CV folds on a phone and is whole on desktop", async ({ page }) => {
  const certs = page.locator("#resume article h5:visible");
  await page.goto("/");
  const all = await certs.count();
  await page.setViewportSize({ width: 390, height: 844 });
  const folded = await certs.count();
  expect(folded).toBeLessThan(all);
  await page.getByRole("button", { name: /more certificates$/ }).click();
  await expect(certs).toHaveCount(all);
});

test("unknown paths and English-only pages in Norwegian are 404", async ({ request }) => {
  for (const path of ["/no-such-page/", "/no/brand/", "/xx/"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

// WebGL is not guaranteed in CI, so only the page shell is checked.
test("/place/ shell loads without errors", async ({ page }) => {
  const errors = collectErrors(page);
  const res = await page.goto("/place/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "My place" })).toBeAttached();
  await page.waitForLoadState("load");
  expect(errors).toEqual([]);
});

test("/no/place/ shell loads without errors", async ({ page }) => {
  const errors = collectErrors(page);
  const res = await page.goto("/no/place/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Hjemme hos meg" })).toBeAttached();
  await page.waitForLoadState("load");
  expect(errors).toEqual([]);
});

test("/api/v1/infra serves the snapshot", async ({ request }) => {
  const res = await request.get("/api/v1/infra");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toMatchObject({
    source: "snapshot",
    argocd: { sync: expect.any(String), health: expect.any(String) },
    nodes: { ready: expect.any(Number), total: expect.any(Number) },
  });
});

test("every page has a preview image that loads", async ({ page, request }) => {
  for (const path of ["/", "/no/", "/place/", "/blog/", "/services/platform-engineering/", "/work/k8s-homelab/", "/blog/headroom/"]) {
    await page.goto(path);
    const image = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    expect((await request.get(new URL(image!).pathname)).headers()["content-type"], path).toContain("image/");
    await expect(page.locator('meta[property="og:locale"]'), path).toHaveCount(1);
  }
});

test("internal page links use the canonical trailing slash", async ({ page }) => {
  for (const path of ["/", "/no/"]) {
    await page.goto(path);
    const links = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("#")[0]));
    expect(links.filter((l) => !l.endsWith("/") && !/\.\w+$/.test(l)), path).toEqual([]);
  }
});

test("browsers keep a CV for an hour at most", async ({ request }) => {
  for (const path of ["/resume.pdf", "/cv-1111.pdf"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["cache-control"], path).toBe("public, max-age=3600");
  }
});

test("/sitemap.xml gives each page its own change date", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const pages = xml.split("<url>").slice(1);
  const dates = pages.flatMap((p) => p.match(/<lastmod>([^<]+)/)?.[1] ?? []);
  // Only CI has the git dates.
  test.skip(!process.env.CI && dates.length < pages.length, "built without src/lastmod.json");
  expect(dates).toHaveLength(pages.length);
  expect(new Set(dates).size).toBeGreaterThan(3);
});

test("/llms.txt lists the services", async ({ request }) => {
  const text = await (await request.get("/llms.txt")).text();
  expect(text.match(/\/services\/[\w-]+\.md/g)?.length).toBe(3);
});

test("the Markdown copy of a post is plain Markdown", async ({ request }) => {
  const listed = (await (await request.get("/llms.txt")).text()).match(/\/blog\/[\w-]+\.md/g) ?? [];
  expect(listed.length).toBeGreaterThan(5);
  for (const path of listed) {
    const prose = (await (await request.get(path)).text()).replace(/^```[\s\S]*?^```/gm, "");
    expect(prose.match(/<\/?[A-Z][A-Za-z]+[^>]*>/g), path).toBeNull();
  }
});

test("every nordbye.it link in /llms.txt resolves", async ({ request }) => {
  const res = await request.get("/llms.txt");
  expect(res.status()).toBe(200);
  const links = [...(await res.text()).matchAll(/https:\/\/nordbye\.it(\/[^\s)]*[^\s).,])/g)].map((m) => m[1]);
  expect(links.filter((l) => l.endsWith(".md")).length).toBeGreaterThan(10);
  for (const path of new Set(links)) {
    // POST-only; the /mcp test below covers it.
    if (path === "/mcp") continue;
    const r = await request.get(path);
    expect(r.status(), path).toBe(200);
    if (path.endsWith(".md")) expect(r.headers()["content-type"], path).toContain("text/markdown");
  }
});

test("the MCP registry proof file is served as is", async ({ request }) => {
  const res = await request.get("/.well-known/mcp-registry-auth", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(await res.text()).toMatch(/^v=MCPv1; k=ed25519; p=\S+\n$/);
});

test("/mcp lists the tools and answers a call", async ({ request }) => {
  const rpc = (method: string, params?: object) =>
    request.post("/mcp", {
      headers: { accept: "application/json, text/event-stream" },
      data: { jsonrpc: "2.0", id: 1, method, params },
    });
  const list = await (await rpc("tools/list")).json();
  expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual([
    "get_profile",
    "list_case_studies",
    "get_case_study",
    "search_blog",
    "cluster_status",
  ]);
  const call = await (await rpc("tools/call", { name: "get_case_study", arguments: { slug: "k8s-homelab" } })).json();
  expect(call.result.content[0].text).toContain("# Kubernetes Home Lab");
});

// Every post page renders, every image it prints is served, and every table of
// contents link finds its heading. A converted shortcode, a moved image or a
// broken heading id fails here.
test("every post and its images load", async ({ page, request }) => {
  const index = await request.get("/blog/");
  expect(index.status()).toBe(200);
  const slugs = [...new Set([...(await index.text()).matchAll(/href="\/blog\/([a-z0-9-]+)\/"/g)].map((m) => m[1]))];
  expect(slugs.length).toBeGreaterThan(0);
  for (const slug of slugs) {
    const res = await page.goto(`/blog/${slug}/`);
    expect(res?.status(), slug).toBe(200);
    const srcs = await page.locator("article img").evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).getAttribute("src")));
    for (const src of srcs) {
      if (!src?.startsWith("/")) continue;
      expect((await request.get(src)).status(), `${slug}: ${src}`).toBe(200);
    }
    const missing = await page
      .locator(".post-toc-folded a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")!.slice(1)).filter((id) => !document.getElementById(id)));
    expect(missing, `${slug}: table of contents links with no heading`).toEqual([]);
  }
});

test("every project cover on the front page is an SVG file", async ({ page, request }) => {
  await page.goto("/");
  const srcs = await page.locator('#portfolio img[src^="/covers/"]').evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src")!));
  expect(srcs.length).toBeGreaterThan(0);
  for (const src of srcs) {
    const res = await request.get(src);
    expect(res.status(), src).toBe(200);
    expect(res.headers()["content-type"], src).toContain("image/svg+xml");
  }
});

test("/blog/index.xml is a feed with every post", async ({ request }) => {
  const res = await request.get("/blog/index.xml");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("rss");
  expect((await res.text()).match(/<item>/g)?.length).toBeGreaterThan(0);
});
