import { AllergenSummarySchema, type AllergenSummary } from "./allergenSummary";
import { MenuSchema, type Menu } from "./schemas";

/**
 * Loads one restaurant's full menu, for its page. A menu failing to load (network hiccup, etc.)
 * is logged and comes back undefined: the page then says the menu is unavailable instead of
 * failing whole.
 */
export async function loadMenu(
  menuId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Menu | undefined> {
  const url = `${import.meta.env.BASE_URL}data/menus/${menuId}.json`;
  try {
    const response = await fetchImpl(url);
    if (!response.ok) {
      console.error(`Échec du chargement du menu ${menuId} : HTTP ${response.status}`);
      return undefined;
    }
    const json: unknown = await response.json();
    const result = MenuSchema.safeParse(json);
    if (!result.success) {
      console.error(`Menu ${menuId} invalide : ${result.error.message}`);
      return undefined;
    }
    // result.data's static type is Zod's own Partial<Record<...>>-based inference (see
    // the Dish/Menu type comment in schemas.ts); the .refine() above already guarantees
    // all 14 allergen keys are present, so this cast just realigns with that guarantee.
    return result.data as Menu;
  } catch (error) {
    console.error(`Erreur réseau lors du chargement du menu ${menuId}`, error);
    return undefined;
  }
}

/**
 * Loads every menu's allergen profile, for the list and the map (see allergenSummary.ts). On
 * failure the list still shows every restaurant, each flagged as having no information to count —
 * never as having nothing to avoid.
 */
export async function loadAllergenSummary(
  fetchImpl: typeof fetch = fetch,
): Promise<AllergenSummary> {
  const url = `${import.meta.env.BASE_URL}data/allergen-summary.json`;
  try {
    const response = await fetchImpl(url);
    if (!response.ok) {
      console.error(`Échec du chargement du résumé des allergènes : HTTP ${response.status}`);
      return {};
    }
    const result = AllergenSummarySchema.safeParse(await response.json());
    if (!result.success) {
      console.error(`Résumé des allergènes invalide : ${result.error.message}`);
      return {};
    }
    return result.data;
  } catch (error) {
    console.error("Erreur réseau lors du chargement du résumé des allergènes", error);
    return {};
  }
}
