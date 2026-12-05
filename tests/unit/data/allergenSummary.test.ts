import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AllergenSummarySchema,
  buildAllergenSummary,
  decodeAllergens,
  encodeAllergens,
  profileFromSummary,
} from "../../../src/data/allergenSummary";
import { ALLERGEN_IDS, MenuSchema } from "../../../src/data/schemas";
import type { AllergenId, Menu } from "../../../src/data/types";
import {
  assessDishAgainstAvoidance,
  countDishesDeclaringAvoided,
  menuAllergenProfile,
} from "../../../src/filtering/allergenLogic";
import { isDrinkCategory } from "../../../src/filtering/drinkCategories";
import { makeAllergenMap, menuWithDrinks } from "../../fixtures/menu.fixture";

/**
 * How the list counted before the summary, straight from the full menu: kept here, apart from the
 * code it checks, so the summary is held to what the site did, not to what it does now.
 */
function countFromFullMenu(menu: Menu, avoid: AllergenId[], excludeTraces: boolean) {
  const dishes = { declaring: 0, traces: 0, unknown: 0, total: 0 };
  const drinks = { declaring: 0, traces: 0, unknown: 0, total: 0 };
  for (const category of menu.categories) {
    const count = isDrinkCategory(menu.menuId, category.category) ? drinks : dishes;
    for (const dish of category.dishes) {
      count.total += 1;
      const assessment = assessDishAgainstAvoidance(dish.allergens, avoid);
      if (
        assessment === "contains_avoided" ||
        (excludeTraces && assessment === "may_contain_avoided")
      )
        count.declaring += 1;
      else if (assessment === "may_contain_avoided") count.traces += 1;
      else if (assessment === "incomplete_info_for_avoided") count.unknown += 1;
    }
  }
  return { dishes, drinks };
}

describe("the allergen codes", () => {
  it("give each allergen its letter, in the order of ALLERGEN_IDS", () => {
    expect(encodeAllergens(makeAllergenMap())).toBe("--------------");
    expect(encodeAllergens(makeAllergenMap({ gluten: "present" }))).toBe("P-------------");
    expect(encodeAllergens(makeAllergenMap({ mollusques: "may_contain" }))).toBe("-------------T");
    expect(encodeAllergens(makeAllergenMap({ lait: "unknown" }))).toBe("------?-------");
    expect(ALLERGEN_IDS[6]).toBe("lait");
  });

  it("come back as the statuses they were made from, every status kept apart", () => {
    const statuses = ["present", "may_contain", "not_declared", "unknown"] as const;
    for (const status of statuses) {
      for (const id of ALLERGEN_IDS) {
        const allergens = makeAllergenMap({ [id]: status });
        expect(decodeAllergens(encodeAllergens(allergens))).toEqual(allergens);
      }
    }
  });

  it("refuse a code that is not one letter per allergen", () => {
    expect(() => decodeAllergens("P-")).toThrow();
    expect(() => decodeAllergens("X-------------")).toThrow();
    expect(AllergenSummarySchema.safeParse({ m: { dishes: ["P-"], drinks: [] } }).success).toBe(
      false,
    );
  });
});

describe("the allergen summary", () => {
  it("keeps the drinks apart from the dishes, as the full menu counts them", () => {
    const entry = buildAllergenSummary([menuWithDrinks])[menuWithDrinks.menuId]!;
    expect(entry.dishes).toHaveLength(2);
    expect(entry.drinks).toHaveLength(2);
    expect(profileFromSummary(entry)).toEqual(menuAllergenProfile(menuWithDrinks));
  });
});

/**
 * The safety net: for every menu the site publishes, the list must judge a restaurant from the
 * summary exactly as it would from the full menu. Read from public/data/menus as the build reads
 * them, written to JSON and read back as the site reads the summary file.
 */
describe("the summary of every published menu", () => {
  const menusDir = path.resolve(__dirname, "../../../public/data/menus");
  const menus = readdirSync(menusDir)
    .filter((file) => file.endsWith(".json"))
    .map(
      (file) =>
        MenuSchema.parse(JSON.parse(readFileSync(path.join(menusDir, file), "utf-8"))) as Menu,
    );
  const summary = AllergenSummarySchema.parse(
    JSON.parse(JSON.stringify(buildAllergenSummary(menus))),
  );

  it("covers every menu", () => {
    expect(menus.length).toBeGreaterThan(0);
    expect(Object.keys(summary).sort()).toEqual(menus.map((menu) => menu.menuId).sort());
  });

  it("gives every menu the same allergen profile as the full menu", () => {
    for (const menu of menus) {
      expect(profileFromSummary(summary[menu.menuId]!), menu.menuId).toEqual(
        menuAllergenProfile(menu),
      );
    }
  });

  it("counts the same dishes as the full menu did, allergen by allergen, traces or not", () => {
    const avoidances: AllergenId[][] = [
      ...ALLERGEN_IDS.map((id) => [id]),
      ["gluten", "lait"],
      ["arachides", "fruits_a_coque", "sesame"],
    ];
    for (const menu of menus) {
      const fromSummary = profileFromSummary(summary[menu.menuId]!);
      for (const avoid of avoidances) {
        for (const excludeTraces of [false, true]) {
          expect(
            countDishesDeclaringAvoided(fromSummary, avoid, { excludeTraces }),
            `${menu.menuId} ${avoid.join("+")}${excludeTraces ? " sans traces" : ""}`,
          ).toEqual(countFromFullMenu(menu, avoid, excludeTraces));
        }
      }
    }
  });
});
