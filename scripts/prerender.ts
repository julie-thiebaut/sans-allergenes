import { chromium, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CITIES } from "../src/data/cities";
import { RestaurantListSchema } from "../src/data/schemas";
import { LOCALES, pagePath, restaurantPath, type Locale, type PageKey } from "../src/i18n/locale";
import { alternateLinks } from "../src/seo/Seo";
import {
  buildAllergensOnlineNoteMeta,
  buildCityMapMeta,
  buildHomeMeta,
  buildLegalMeta,
  buildMapMeta,
  buildPrivacyMeta,
  buildRestaurantMeta,
  OG_LOCALES,
  type PageMeta,
} from "../src/seo/seoData";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const BASE_PATH = process.env.BASE_PATH ?? "/";
const PORT = 4173;
const SERVER_ORIGIN = `http://localhost:${PORT}`;
const SITE_URL = (process.env.SITE_URL ?? `${SERVER_ORIGIN}${BASE_PATH}`).replace(/\/?$/, "/");
const READY_TIMEOUT_MS = 30_000;
const PAGE_TIMEOUT_MS = 15_000;
/** Browser pages working at once: one per core, and at least one per language. */
const WORKERS = Math.min(Math.max(availableParallelism(), LOCALES.length), 8);
/** What every photo hosted elsewhere is answered with during the crawl. */
const BLANK_IMAGE = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

function startPreviewServer(): ChildProcess {
  // shell: true is required for `spawn` to resolve the npx.cmd shim reliably on Windows
  // (direct spawn of .cmd files can fail with EINVAL depending on the Node/Windows version).
  return spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], {
    cwd: ROOT_DIR,
    env: process.env,
    stdio: "inherit",
    shell: true,
  });
}

function stopPreviewServer(server: ChildProcess): void {
  // With shell: true, server.pid is the shell's PID, not vite's — killing just that PID can
  // leave the actual preview server (and its held port) running. taskkill /T kills the whole
  // process tree on Windows; elsewhere a plain kill() is enough since spawn() doesn't need a
  // shell there.
  if (process.platform === "win32" && server.pid) {
    spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    server.kill();
  }
}

async function waitForServerReady(url: string, timeoutMs: number): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // server not up yet, keep polling
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Le serveur de prévisualisation (${url}) n'a pas répondu à temps.`);
}

function joinUrlPath(...segments: string[]): string {
  const joined = segments
    .map((segment) => segment.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  return `/${joined}/`.replace(/\/+/g, "/");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function injectHeadTags(html: string, meta: PageMeta): string {
  const tags = [
    `<title data-seo-managed="true">${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" data-seo-managed="true" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" data-seo-managed="true" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" data-seo-managed="true" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" data-seo-managed="true" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" data-seo-managed="true" />`,
    `<meta property="og:type" content="website" data-seo-managed="true" />`,
    `<meta property="og:site_name" content="Sans Allergènes" data-seo-managed="true" />`,
    `<meta property="og:locale" content="${OG_LOCALES[meta.locale]}" data-seo-managed="true" />`,
    ...LOCALES.filter((locale) => locale !== meta.locale).map(
      (locale) =>
        `<meta property="og:locale:alternate" content="${OG_LOCALES[locale]}" data-seo-managed="true" />`,
    ),
    ...alternateLinks(meta).map(
      ({ hreflang, href }) =>
        `<link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}" data-seo-managed="true" />`,
    ),
    meta.ogImage
      ? `<meta property="og:image" content="${escapeHtml(meta.ogImage)}" data-seo-managed="true" />`
      : "",
    meta.ogImage?.startsWith("https://")
      ? `<meta property="og:image:secure_url" content="${escapeHtml(meta.ogImage)}" data-seo-managed="true" />`
      : "",
    meta.ogImageType
      ? `<meta property="og:image:type" content="${escapeHtml(meta.ogImageType)}" data-seo-managed="true" />`
      : "",
    meta.ogImageWidth
      ? `<meta property="og:image:width" content="${meta.ogImageWidth}" data-seo-managed="true" />`
      : "",
    meta.ogImageHeight
      ? `<meta property="og:image:height" content="${meta.ogImageHeight}" data-seo-managed="true" />`
      : "",
    meta.ogImageAlt
      ? `<meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt)}" data-seo-managed="true" />`
      : "",
    `<meta name="twitter:card" content="${meta.ogImage ? "summary_large_image" : "summary"}" data-seo-managed="true" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" data-seo-managed="true" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" data-seo-managed="true" />`,
    meta.ogImage
      ? `<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" data-seo-managed="true" />`
      : "",
    meta.ogImageAlt
      ? `<meta name="twitter:image:alt" content="${escapeHtml(meta.ogImageAlt)}" data-seo-managed="true" />`
      : "",
    meta.jsonLd
      ? `<script type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, "\\u003c")}</script>`
      : "",
  ]
    .filter(Boolean)
    .join("\n    ");

  // The captured HTML already has a <title> and a <meta name="description"> — the static
  // defaults from index.html, possibly already updated in place by the client-side <Seo>
  // component. Strip both before injecting our own so the final page has exactly one of each.
  const cleaned = html
    .replace(/<title\b[^>]*>.*?<\/title>/is, "")
    .replace(/<(?:meta|link)\b[^>]*\bdata-seo-managed=["']true["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']description["'][^>]*>/i, "")
    .replace(/<link\s+rel=["']canonical["'][^>]*>/i, "")
    // The language of the page, as the client set it, but stated here so it never depends on it.
    .replace(/<html\b[^>]*>/i, `<html lang="${meta.locale}">`);
  return cleaned.replace("</head>", `    ${tags}\n  </head>`);
}

interface RouteToRender {
  urlPath: string;
  outFile: string;
  meta: PageMeta;
  /** A restaurant page, reached from inside the app instead of by a full load. */
  isRestaurant?: boolean;
  /** A restaurant page that shows its menu, which the page loads after the rest of its data. */
  showsMenu?: boolean;
}

// __prerender=1 forces MapsProvider straight to "disabled" — this build step must never
// fetch config.json or touch the real Google Maps script.
function prerenderPath(urlPath: string): string {
  return `${joinUrlPath(BASE_PATH, urlPath)}?__prerender=1`;
}

async function openPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT_MS);
  // tsx wraps every named function in a call to its own __name helper, including those sent to
  // the page by showRestaurant, where the helper does not exist.
  await page.addInitScript({ content: "globalThis.__name = (fn) => fn;" });
  // Photos hosted by the restaurants are answered here rather than downloaded. Answered, not
  // blocked: ImageWithPlaceholder replaces a photo that fails to load, and the page would go out
  // without it.
  await page.route(
    (url) => url.origin !== SERVER_ORIGIN,
    (route) =>
      route.request().resourceType() === "image"
        ? route.fulfill({ contentType: "image/svg+xml", body: BLANK_IMAGE })
        : route.continue(),
  );
  return page;
}

/** Loads the whole app at this address, and waits for its data and translations. */
async function loadApp(page: Page, urlPath: string): Promise<void> {
  // No "networkidle": it waits half a second of silence on every page. The page says itself when
  // it is complete (data-ssr-ready).
  await page.goto(`${SERVER_ORIGIN}${prerenderPath(urlPath)}`, { waitUntil: "load" });
  await page.waitForSelector('body[data-ssr-ready="true"]');
}

/**
 * Shows a restaurant in an app already loaded, as a click on a link would, so the restaurant list
 * is not downloaded, parsed and validated again for each of thousands of pages. Goes through an
 * address without a page first, so the restaurant's page is built from nothing, as on a full
 * load: updated in place, its elements could keep their attributes in another order.
 */
async function showRestaurant(page: Page, route: RouteToRender): Promise<string> {
  const { html, menuStatus } = await page.evaluate(
    async ({ emptyPath, targetPath, canonicalPath, timeoutMs }) => {
      const goTo = (address: string) => {
        window.history.replaceState(null, "", address);
        window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
      };
      const until = (isDone: () => boolean, what: string) =>
        new Promise<void>((resolve, reject) => {
          if (isDone()) {
            resolve();
            return;
          }
          const observer = new MutationObserver(() => {
            if (!isDone()) return;
            clearTimeout(timer);
            observer.disconnect();
            resolve();
          });
          const timer = setTimeout(() => {
            observer.disconnect();
            reject(new Error(`${what} : délai dépassé (${targetPath})`));
          }, timeoutMs);
          observer.observe(document, { subtree: true, childList: true, attributes: true });
        });
      const article = () => document.querySelector("article[data-menu-status]");

      goTo(emptyPath);
      await until(() => !article(), "Page précédente toujours affichée");
      document.head.querySelector('link[rel="canonical"]')?.removeAttribute("href");

      goTo(targetPath);
      // <Seo> names the page it belongs to once that page is in the document.
      const canonical = `${window.location.origin}${canonicalPath}`;
      await until(
        () =>
          document.head.querySelector('link[rel="canonical"]')?.getAttribute("href") ===
            canonical &&
          Boolean(article()) &&
          article()?.getAttribute("data-menu-status") !== "loading",
        "Fiche incomplète",
      );
      return {
        html: `<!DOCTYPE html>${document.documentElement.outerHTML}`,
        menuStatus: article()?.getAttribute("data-menu-status"),
      };
    },
    {
      emptyPath: prerenderPath(`${pagePath("home", route.meta.locale)}__prerender-empty`),
      targetPath: prerenderPath(route.urlPath),
      canonicalPath: route.urlPath,
      timeoutMs: PAGE_TIMEOUT_MS,
    },
  );
  // A page without the menu it should show would go out reading "not transcribed here".
  if (route.showsMenu && menuStatus !== "ready") {
    throw new Error(`Le menu de ${route.urlPath} n'a pas pu être chargé.`);
  }
  return html;
}

async function main(): Promise<void> {
  const restaurantsRaw = await readFile(path.join(DIST_DIR, "data", "restaurants.json"), "utf-8");
  const restaurants = RestaurantListSchema.parse(JSON.parse(restaurantsRaw));

  const pageMetaBuilders: Record<PageKey, (siteUrl: string, locale: Locale) => PageMeta> = {
    home: buildHomeMeta,
    map: buildMapMeta,
    mapParis: (siteUrl, locale) => buildCityMapMeta(CITIES.mapParis, siteUrl, locale),
    mapLyon: (siteUrl, locale) => buildCityMapMeta(CITIES.mapLyon, siteUrl, locale),
    mapBordeaux: (siteUrl, locale) => buildCityMapMeta(CITIES.mapBordeaux, siteUrl, locale),
    mapLille: (siteUrl, locale) => buildCityMapMeta(CITIES.mapLille, siteUrl, locale),
    mapToulouse: (siteUrl, locale) => buildCityMapMeta(CITIES.mapToulouse, siteUrl, locale),
    mapMarseille: (siteUrl, locale) => buildCityMapMeta(CITIES.mapMarseille, siteUrl, locale),
    mapNantes: (siteUrl, locale) => buildCityMapMeta(CITIES.mapNantes, siteUrl, locale),
    legal: buildLegalMeta,
    privacy: buildPrivacyMeta,
    allergensOnlineNote: buildAllergensOnlineNoteMeta,
  };

  // "/en/map/" → dist/en/map/index.html
  const outFileFor = (urlPath: string) =>
    path.join(DIST_DIR, ...urlPath.split("/").filter(Boolean), "index.html");

  const routes: RouteToRender[] = LOCALES.flatMap((locale) => [
    ...(Object.keys(pageMetaBuilders) as PageKey[]).map((page): RouteToRender => ({
      urlPath: pagePath(page, locale),
      outFile: outFileFor(pagePath(page, locale)),
      meta: pageMetaBuilders[page](SITE_URL, locale),
    })),
    ...restaurants.map((restaurant): RouteToRender => ({
      urlPath: restaurantPath(restaurant.slug, locale),
      outFile: outFileFor(restaurantPath(restaurant.slug, locale)),
      meta: buildRestaurantMeta(restaurant, SITE_URL, restaurants, locale),
      isRestaurant: true,
      showsMenu: restaurant.allergenInformationAvailable && Boolean(restaurant.menuId),
    })),
  ]);

  const server = startPreviewServer();
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  });

  // Rendered HTML is collected in memory and only written to disk AFTER every route has been
  // crawled. Writing dist/index.html mid-crawl would corrupt the crawl itself: vite preview
  // falls back to index.html for any path that doesn't have a real file yet, so overwriting it
  // early would make every not-yet-visited restaurant route serve the home page's prerendered
  // (already meta-tagged) HTML as its starting document, stacking a second set of head tags on
  // top instead of a clean template.
  const renderedPages: Array<{ outFile: string; html: string }> = [];
  const keep = (route: RouteToRender, html: string) => {
    renderedPages.push({ outFile: route.outFile, html: injectHeadTags(html, route.meta) });
    console.log(`Prérendu : ${route.urlPath}`);
  };

  try {
    await waitForServerReady(`${SERVER_ORIGIN}${BASE_PATH}`, READY_TIMEOUT_MS);

    // The home page, the maps and the notes each get a full load of their own: the maps change
    // the address and the filters, which must not carry over to another page.
    const page = await openPage(browser);
    for (const route of routes.filter((route) => !route.isRestaurant)) {
      await loadApp(page, route.urlPath);
      keep(route, await page.content());
    }
    await page.close();

    // Then the restaurants, several at a time. A browser page stays in one language, so an app
    // opened in French never holds the English translations.
    const queues = LOCALES.map((locale) =>
      routes.filter((route) => route.isRestaurant && route.meta.locale === locale),
    );
    await Promise.all(
      Array.from({ length: WORKERS }, async (_, worker) => {
        const queue = queues[worker % queues.length];
        const first = queue?.[0];
        if (!queue || !first) return;
        const page = await openPage(browser);
        await loadApp(page, first.urlPath);
        for (let route = queue.shift(); route; route = queue.shift()) {
          keep(route, await showRestaurant(page, route));
        }
        await page.close();
      }),
    );
  } finally {
    await browser.close();
    stopPreviewServer(server);
  }

  for (const { outFile, html } of renderedPages) {
    await mkdir(path.dirname(outFile), { recursive: true });
    await writeFile(outFile, html, "utf-8");
  }

  console.log(`✅ Prérendu terminé (${routes.length} pages).`);
}

main().catch((error: unknown) => {
  console.error("❌ Échec du prérendu :", error);
  process.exit(1);
});
