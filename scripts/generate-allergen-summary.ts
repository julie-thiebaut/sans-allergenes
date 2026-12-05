import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAllergenSummary } from "../src/data/allergenSummary";
import { MenuSchema, type Menu } from "../src/data/schemas";

/**
 * Writes public/data/allergen-summary.json from the menus beside it, before `vite dev` and
 * `vite build` (see package.json): the list and the map read it instead of every menu. It is
 * never committed, so it can never lag behind the menus it is made from. A menu that does not
 * parse stops the build: the summary must not quietly leave a restaurant out.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "public", "data");
const MENUS_DIR = path.join(DATA_DIR, "menus");
const OUT_FILE = path.join(DATA_DIR, "allergen-summary.json");

async function main(): Promise<void> {
  const files = (await readdir(MENUS_DIR)).filter((file) => file.endsWith(".json")).sort();
  const menus = await Promise.all(
    files.map(async (file) => {
      const json: unknown = JSON.parse(await readFile(path.join(MENUS_DIR, file), "utf-8"));
      // Validated as the site validates a menu it loads; same cast, same reason (see loadMenus.ts).
      return MenuSchema.parse(json) as Menu;
    }),
  );

  const summary = buildAllergenSummary(menus);
  await writeFile(OUT_FILE, JSON.stringify(summary), "utf-8");

  const dishes = Object.values(summary).reduce(
    (total, entry) => total + entry.dishes.length + entry.drinks.length,
    0,
  );
  console.log(`✅ allergen-summary.json : ${menus.length} menus, ${dishes} plats et boissons.`);
}

main().catch((error: unknown) => {
  console.error("❌ Échec de la génération du résumé des allergènes :", error);
  process.exit(1);
});
