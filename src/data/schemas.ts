import { z } from "zod";

/**
 * The 14 EU-regulated allergens (Regulation (EU) No 1169/2011, Annex II).
 * Used as object keys, so identifiers are ASCII/snake_case rather than the French labels
 * (see allergenLabels.ts for the French display strings).
 */
export const ALLERGEN_IDS = [
  "gluten",
  "crustaces",
  "oeufs",
  "poisson",
  "arachides",
  "soja",
  "lait",
  "fruits_a_coque",
  "celeri",
  "moutarde",
  "sesame",
  "sulfites",
  "lupin",
  "mollusques",
] as const;

export const AllergenIdSchema = z.enum(ALLERGEN_IDS);
export type AllergenId = z.infer<typeof AllergenIdSchema>;

/**
 * Safety-critical: this type intentionally has no "safe" / "absent" value.
 * `not_declared` and `unknown` must never be treated as equivalent to "no allergen" —
 * see src/filtering/allergenLogic.ts, the single place allowed to turn this into UI copy.
 */
export const AllergenStatusSchema = z.enum(["present", "may_contain", "not_declared", "unknown"]);
export type AllergenStatus = z.infer<typeof AllergenStatusSchema>;

// z.partialRecord with an enum key does NOT enforce that every key is present, only that any
// keys that ARE present are valid — hence the .refine() forcing all 14 allergens to be
// declared per dish, so a missing key can never be silently mistaken for "no info", and is
// reported with this message rather than a generic one.
export const AllergenMapSchema = z
  .partialRecord(AllergenIdSchema, AllergenStatusSchema)
  .refine((map) => ALLERGEN_IDS.every((id) => id in map), {
    message: "All 14 EU allergens must have an explicit status for every dish",
  });
export type AllergenMap = Record<AllergenId, AllergenStatus>;

export const PriceLevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type PriceLevel = z.infer<typeof PriceLevelSchema>;

/**
 * D'où vient l'information allergènes. La distinction est éditoriale, pas cosmétique :
 * `published` veut dire que n'importe qui peut aller vérifier la source, et c'est cela qui est
 * mis en avant dans l'interface ; `on_request` veut dire que l'information a été communiquée
 * par l'établissement et n'est vérifiable par personne d'autre.
 */
export const SOURCE_KINDS = ["published", "on_request"] as const;
export const SourceKindSchema = z.enum(SOURCE_KINDS);
export type SourceKind = z.infer<typeof SourceKindSchema>;

export const RestaurantSourceSchema = z
  .object({
    label: z.string().min(1),
    url: z.string().url().optional(),
    kind: SourceKindSchema,
  })
  // Une source « publiée » sans URL ne serait pas vérifiable, et une source « sur demande »
  // avec URL serait en fait publiée : les deux cas trahiraient une donnée mal saisie.
  .refine((source) => (source.kind === "published") === Boolean(source.url), {
    message: 'source.kind "published" exige une url, "on_request" interdit d\'en avoir une',
  });

/**
 * Qui lira le message : `restaurant`, l'établissement lui-même ; `enseigne`, le service client de
 * la chaîne. La fiche le dit, pour que personne ne croie écrire au comptoir quand le message part
 * au siège.
 */
export const CONTACT_SCOPES = ["restaurant", "enseigne"] as const;

/**
 * L'adresse e-mail que le restaurant publie sur son site. Un restaurant qui n'offre qu'un
 * formulaire n'en a pas : le message ne pourrait pas être prérempli, et la fiche n'affiche alors
 * aucun encart de contact.
 */
export const RestaurantContactSchema = z
  .object({ email: z.string().email(), scope: z.enum(CONTACT_SCOPES) })
  .strict();
export type RestaurantContact = z.infer<typeof RestaurantContactSchema>;

export const RestaurantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be lowercase kebab-case"),
  address: z.string().min(1),
  postalCode: z.string().regex(/^\d{5}$/, "postalCode must be a 5-digit French postal code"),
  city: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  cuisineTypes: z.array(z.string().min(1)).min(1),
  description: z.string().optional(),
  websiteUrl: z.string().url().optional(),
  phone: z.string().optional(),
  contact: RestaurantContactSchema.optional(),
  priceLevel: PriceLevelSchema.optional(),
  /**
   * Autres documents allergènes publiés par l'établissement, en plus de celui qui a alimenté
   * les données. `source` dit d'où viennent les allergènes affichés ici ; ceci dit ce que
   * l'enseigne publie par ailleurs — typiquement sa fiche PDF quand la carte a été transcrite
   * depuis les fiches produit. Les deux méritent d'être proposés au visiteur.
   */
  additionalSources: z.array(RestaurantSourceSchema).optional(),
  /**
   * Avertissement affiché en rouge quand la déclaration de l'établissement ne couvre PAS toute
   * sa carte : fiche périmée, sections entières absentes. Séparé de `description` parce que
   * ce n'est pas de la présentation, c'est une mise en garde.
   *
   * Les plats non couverts ne sont jamais listés : afficher « aucun allergène signalé » les
   * ferait passer pour déclarés sans allergène, alors qu'ils ne sont pas déclarés du tout.
   */
  allergenCoverageNotice: z.string().min(1).optional(),
  vegetarianOptions: z.boolean(),
  veganOptions: z.boolean(),
  /** Déduit des noms de plats par le pipeline d'import : aucun restaurant n'écrit « carné ». */
  meatOptions: z.boolean(),
  imageUrl: z.string().optional(),
  allergenInformationAvailable: z.boolean(),
  /**
   * Enseigne d'au moins 50 restaurants en France ou de 100 dans le monde (règle de Julie,
   * 23 novembre 2026 ; chiffres relevés par le pipeline d'import). La case « Masquer les grandes
   * chaînes » retire ces fiches. Absent = pas une grande chaîne.
   */
  bigChain: z.literal(true).optional(),
  lastVerifiedAt: z.string().datetime().optional(),
  source: RestaurantSourceSchema.optional(),
  menuId: z.string().optional(),
  /** Marks clearly-fictional demo entries. Absent/false = not demo data. */
  isDemoData: z.literal(true).optional(),
});
export type Restaurant = z.infer<typeof RestaurantSchema>;

export const RestaurantListSchema = z
  .array(RestaurantSchema)
  .refine((list) => new Set(list.map((r) => r.id)).size === list.length, {
    message: "Restaurant ids must be unique",
  })
  .refine((list) => new Set(list.map((r) => r.slug)).size === list.length, {
    message: "Restaurant slugs must be unique",
  });

/**
 * Diet labels as published by the restaurant. Deliberately limited to these two: "sans gluten"
 * and "sans lactose" are allergen claims, and allergen claims belong in `allergens`, where the
 * status vocabulary forbids ever asserting that something is free of an allergen.
 */
export const DIET_TAGS = ["vegetarien", "vegan"] as const;
export const DietTagSchema = z.enum(DIET_TAGS);
export type DietTag = z.infer<typeof DietTagSchema>;

export const DishSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  // Optional: the operator-published allergen sheets this data comes from are allergen/nutrition
  // documents, not price lists. A dish with no published price shows none, rather than a 0 €.
  price: z.number().nonnegative().optional(),
  allergens: AllergenMapSchema,
  tags: z.array(DietTagSchema).optional(),
  description: z.string().optional(),
});
// Zod infers z.partialRecord(enumKey, value) as Partial<Record<...>> (it can't statically guarantee
// every enum key is present, only validate the ones that are — that's exactly why the .refine()
// above enforces it at runtime). Override the field here so the *type* matches what's actually
// guaranteed once validation has run, instead of forcing `?? "unknown"` fallbacks everywhere
// this is consumed.
export type Dish = Omit<z.infer<typeof DishSchema>, "allergens"> & { allergens: AllergenMap };

export const MenuCategorySchema = z.object({
  category: z.string().min(1),
  dishes: z.array(DishSchema).min(1),
});
export type MenuCategory = Omit<z.infer<typeof MenuCategorySchema>, "dishes"> & { dishes: Dish[] };

export const MenuSchema = z.object({
  menuId: z.string().min(1),
  restaurantId: z.string().min(1),
  categories: z.array(MenuCategorySchema).min(1),
});
export type Menu = Omit<z.infer<typeof MenuSchema>, "categories"> & { categories: MenuCategory[] };

export const ConfigSchema = z.object({
  googleMapsEnabled: z.boolean(),
});
export type AppConfig = z.infer<typeof ConfigSchema>;
