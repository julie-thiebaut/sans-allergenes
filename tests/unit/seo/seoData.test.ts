import { CITY_LIST } from "../../../src/data/cities";
import { describe, expect, it } from "vitest";
import {
  buildHomeMeta,
  buildCityMapMeta,
  buildMapMeta,
  buildRestaurantMeta,
  districtLabel,
} from "../../../src/seo/seoData";
import {
  restaurantWithFullInfo,
  restaurantWithoutAllergenInfo,
} from "../../fixtures/restaurants.fixture";

const SITE_URL = "https://sans-allergenes.fr/";
const catalog = [restaurantWithFullInfo, restaurantWithoutAllergenInfo];

describe("districtLabel", () => {
  it("reads the arrondissement in the postal code, in each language", () => {
    expect(districtLabel({ postalCode: "75001", city: "Paris" }, "fr")).toBe("Paris 1er");
    expect(districtLabel({ postalCode: "75009", city: "Paris" }, "fr")).toBe("Paris 9e");
    expect(districtLabel({ postalCode: "75116", city: "Paris" }, "fr")).toBe("Paris 16e");
    expect(districtLabel({ postalCode: "75001", city: "Paris" }, "en")).toBe("Paris 1st");
    expect(districtLabel({ postalCode: "75002", city: "Paris" }, "en")).toBe("Paris 2nd");
    expect(districtLabel({ postalCode: "75003", city: "Paris" }, "en")).toBe("Paris 3rd");
    expect(districtLabel({ postalCode: "75011", city: "Paris" }, "en")).toBe("Paris 11th");
    expect(districtLabel({ postalCode: "75020", city: "Paris" }, "en")).toBe("Paris 20th");
  });

  it("reads Lyon's arrondissements the same way", () => {
    expect(districtLabel({ postalCode: "69001", city: "Lyon" }, "fr")).toBe("Lyon 1er");
    expect(districtLabel({ postalCode: "69002", city: "Lyon" }, "fr")).toBe("Lyon 2e");
    expect(districtLabel({ postalCode: "69009", city: "Lyon" }, "en")).toBe("Lyon 9th");
  });

  it("reads Marseille's arrondissements the same way", () => {
    expect(districtLabel({ postalCode: "13001", city: "Marseille" }, "fr")).toBe("Marseille 1er");
    expect(districtLabel({ postalCode: "13016", city: "Marseille" }, "fr")).toBe("Marseille 16e");
    expect(districtLabel({ postalCode: "13013", city: "Marseille" }, "en")).toBe("Marseille 13th");
  });

  it("falls back to the city where there is no arrondissement", () => {
    expect(districtLabel({ postalCode: "33000", city: "Bordeaux" }, "fr")).toBe("Bordeaux");
    expect(districtLabel({ postalCode: "59160", city: "Lille" }, "en")).toBe("Lille");
    expect(districtLabel({ postalCode: "31000", city: "Toulouse" }, "fr")).toBe("Toulouse");
    expect(districtLabel({ postalCode: "69100", city: "Villeurbanne" }, "fr")).toBe("Villeurbanne");
  });
});

describe("buildRestaurantMeta", () => {
  it("titles a record with allergens after its name, its arrondissement and its menu", () => {
    expect(buildRestaurantMeta(restaurantWithFullInfo, SITE_URL, catalog).title).toBe(
      "Le Restaurant Complet (Paris 1er) : menu et allergènes",
    );
    expect(buildRestaurantMeta(restaurantWithFullInfo, SITE_URL, catalog, "en").title).toBe(
      "Le Restaurant Complet (Paris 1st): menu and allergens",
    );
  });

  it("says in the title when the allergens are not published, without promising a menu", () => {
    const { title } = buildRestaurantMeta(restaurantWithoutAllergenInfo, SITE_URL, catalog);
    expect(title).toBe("Le Bistrot Sans Info (Paris 2e) : allergènes non publiés");
    expect(title).not.toContain("menu");
  });

  it("does not repeat an arrondissement the name already gives", () => {
    const named = { ...restaurantWithFullInfo, name: "Le Restaurant Paris 1er" };
    expect(buildRestaurantMeta(named, SITE_URL, [named]).title).toBe(
      "Le Restaurant Paris 1er : menu et allergènes",
    );
  });

  it("drops the arrondissement rather than run past what a search result shows", () => {
    const long = { ...restaurantWithFullInfo, name: "Le Restaurant Au Nom Vraiment Très Long" };
    expect(buildRestaurantMeta(long, SITE_URL, [long]).title).toBe(
      "Le Restaurant Au Nom Vraiment Très Long : menu et allergènes",
    );
  });

  it("locates the restaurant in its description, within what a search result shows", () => {
    const { description } = buildRestaurantMeta(restaurantWithFullInfo, SITE_URL, catalog);
    expect(description).toBe(
      "Le Restaurant Complet, 1 rue de Test (Paris 1er) : le menu et les allergènes déclarés pour chaque plat. Filtrez les plats selon vos allergies.",
    );
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it("never puts the site's name next to a restaurant's", () => {
    for (const restaurant of catalog) {
      expect(buildRestaurantMeta(restaurant, SITE_URL, catalog).title).not.toContain(
        "Sans Allergènes",
      );
    }
  });

  it("tells the addresses of a chain apart by their arrondissement", () => {
    const elsewhere = {
      ...restaurantWithFullInfo,
      id: "rest-full-info-2",
      address: "5 rue de Test",
      postalCode: "75011",
    };
    const chain = [restaurantWithFullInfo, elsewhere];

    expect(buildRestaurantMeta(restaurantWithFullInfo, SITE_URL, chain).title).toBe(
      "Le Restaurant Complet (Paris 1er) : menu et allergènes",
    );
    expect(buildRestaurantMeta(elsewhere, SITE_URL, chain).title).toBe(
      "Le Restaurant Complet (Paris 11e) : menu et allergènes",
    );
  });

  it("tells two addresses of a chain in one city apart by their street, whatever their postal codes", () => {
    const centre = {
      ...restaurantWithFullInfo,
      address: "46 rue du Test",
      postalCode: "33000",
      city: "Bordeaux",
    };
    const lac = { ...centre, id: "chain-lac", address: "1 avenue du Test", postalCode: "33300" };
    const chain = [centre, lac];

    expect(buildRestaurantMeta(centre, SITE_URL, chain).title).toBe(
      "Le Restaurant Complet, 46 rue du Test : menu et allergènes",
    );
    expect(buildRestaurantMeta(lac, SITE_URL, chain).title).toBe(
      "Le Restaurant Complet, 1 avenue du Test : menu et allergènes",
    );
  });

  it("tells two addresses of a chain in one arrondissement apart by their street", () => {
    const otherAddress = {
      ...restaurantWithFullInfo,
      id: "rest-full-info-2",
      name: "le restaurant complet ",
      address: "5 rue de Test",
    };
    const chain = [restaurantWithFullInfo, otherAddress];

    expect(buildRestaurantMeta(restaurantWithFullInfo, SITE_URL, chain).title).toBe(
      "Le Restaurant Complet, 1 rue de Test : menu et allergènes",
    );
    expect(buildRestaurantMeta(otherAddress, SITE_URL, chain).title).toContain("5 rue de Test");
  });

  it("describes the restaurant by its own site, and this page as its description", () => {
    const { jsonLd } = buildRestaurantMeta(
      { ...restaurantWithFullInfo, websiteUrl: "https://example.com/", phone: "01 23 45 67 89" },
      SITE_URL,
      catalog,
    );

    expect(jsonLd).toMatchObject({
      url: "https://example.com/",
      telephone: "01 23 45 67 89",
      mainEntityOfPage: "https://sans-allergenes.fr/restaurant/le-restaurant-complet/",
    });
  });

  it("leaves out the site and the phone when the record has neither", () => {
    const { jsonLd } = buildRestaurantMeta(restaurantWithoutAllergenInfo, SITE_URL, catalog);

    expect(jsonLd).not.toHaveProperty("url");
    expect(jsonLd).not.toHaveProperty("telephone");
  });
});

describe("buildHomeMeta", () => {
  it("keeps its title and description within what a search result shows", () => {
    for (const locale of ["fr", "en"] as const) {
      const { title, description } = buildHomeMeta(SITE_URL, locale);
      expect(title.length).toBeLessThanOrEqual(65);
      expect(title).not.toContain("Paris");
      expect(description.length).toBeLessThanOrEqual(160);
    }
  });

  it("gives Google the site's name, on the root page only", () => {
    expect(buildHomeMeta(SITE_URL, "fr").jsonLd).toMatchObject({
      "@type": "WebSite",
      name: "Sans Allergènes",
      url: "https://sans-allergenes.fr/",
    });
    expect(buildHomeMeta(SITE_URL, "en").jsonLd).toBeUndefined();
  });
});

describe("buildCityMapMeta", () => {
  it("names the city, within what a search result shows", () => {
    for (const city of CITY_LIST) {
      for (const locale of ["fr", "en"] as const) {
        const { title, description, canonical } = buildCityMapMeta(city, SITE_URL, locale);
        expect(title).toContain(city.name);
        expect(title.length).toBeLessThanOrEqual(65);
        expect(description).toContain(city.name);
        expect(description.length).toBeLessThanOrEqual(160);
        expect(canonical).toMatch(new RegExp(`/${city.name.toLowerCase()}/$`));
      }
    }
  });
});

describe("share image", () => {
  it("is an absolute URL, which is all a site reading the tag can resolve", () => {
    expect(buildMapMeta(SITE_URL).ogImage).toBe("https://sans-allergenes.fr/og-image.png");
    expect(buildRestaurantMeta(restaurantWithFullInfo, SITE_URL, catalog).ogImage).toBe(
      "https://sans-allergenes.fr/og-image.png",
    );
  });
});
