import { z } from "zod";
import { menuAllergenProfile, type MenuAllergenProfile } from "../filtering/allergenLogic";
import { ALLERGEN_IDS, type AllergenMap, type AllergenStatus, type Menu } from "./schemas";

/**
 * data/allergen-summary.json: what the list and the map need from every menu, in one file instead
 * of one per menu. The full menus weigh tens of megabytes and every page used to load them all;
 * the list only counts, for the allergens a visitor avoids, how many dishes declare them. So each
 * dish is kept as its allergen statuses alone, one letter per allergen in the order of
 * ALLERGEN_IDS — gluten first, mollusques last:
 *
 *   { "menu-kozy": { "dishes": ["P-P---PPTTPP--", …], "drinks": ["------P-------", …] } }
 *
 * The file is generated from the menus at build time (scripts/generate-allergen-summary.ts),
 * never written by hand, and the restaurant's own page still loads its full menu.
 */

/** One letter per status. Every status keeps its own: `-` and `?` must never merge. */
const LETTER_BY_STATUS: Record<AllergenStatus, string> = {
  present: "P",
  may_contain: "T",
  not_declared: "-",
  unknown: "?",
};

const STATUS_BY_LETTER = new Map(
  Object.entries(LETTER_BY_STATUS).map(([status, letter]) => [letter, status as AllergenStatus]),
);

export function encodeAllergens(allergens: AllergenMap): string {
  return ALLERGEN_IDS.map((id) => LETTER_BY_STATUS[allergens[id]]).join("");
}

export function decodeAllergens(code: string): AllergenMap {
  return Object.fromEntries(
    ALLERGEN_IDS.map((id, index) => {
      const status = STATUS_BY_LETTER.get(code[index] ?? "");
      if (!status) throw new Error(`Code d'allergènes invalide : « ${code} »`);
      return [id, status];
    }),
  ) as AllergenMap;
}

const DishCodeSchema = z.string().regex(new RegExp(`^[PT?-]{${ALLERGEN_IDS.length}}$`));

export const AllergenSummarySchema = z.record(
  z.string().min(1),
  z.object({ dishes: z.array(DishCodeSchema), drinks: z.array(DishCodeSchema) }),
);
export type AllergenSummary = z.infer<typeof AllergenSummarySchema>;
type AllergenSummaryEntry = AllergenSummary[string];

export function buildAllergenSummary(menus: readonly Menu[]): AllergenSummary {
  return Object.fromEntries(
    menus.map((menu) => {
      const { dishes, drinks } = menuAllergenProfile(menu);
      return [
        menu.menuId,
        { dishes: dishes.map(encodeAllergens), drinks: drinks.map(encodeAllergens) },
      ];
    }),
  );
}

export function profileFromSummary(entry: AllergenSummaryEntry): MenuAllergenProfile {
  return { dishes: entry.dishes.map(decodeAllergens), drinks: entry.drinks.map(decodeAllergens) };
}
