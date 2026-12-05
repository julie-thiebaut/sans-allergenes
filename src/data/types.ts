export type {
  AllergenId,
  AllergenMap,
  AllergenStatus,
  AppConfig,
  DietTag,
  Dish,
  Menu,
  MenuCategory,
  PriceLevel,
  Restaurant,
  RestaurantContact,
  SourceKind,
} from "./schemas";

export { ALLERGEN_IDS, DIET_TAGS, SOURCE_KINDS } from "./schemas";

export type { MenuAllergenProfile } from "../filtering/allergenLogic";

import type { MenuAllergenProfile } from "../filtering/allergenLogic";
import type { Restaurant } from "./schemas";

/**
 * A restaurant as the list and the map know it: its record, and its menu's allergen profile,
 * enough to count what each dish declares. Undefined when it has no menu, or when the summary
 * could not be loaded. The full menu is the restaurant page's to load (see MenuStore).
 */
export type CatalogRestaurant = Restaurant & { allergenProfile?: MenuAllergenProfile };
