import type { CatalogRestaurant } from "../../src/data/types";
import { menuAllergenProfile } from "../../src/filtering/allergenLogic";
import { fullInfoMenu, unknownInfoMenu } from "./menu.fixture";

/** The full menus of the restaurants below, for the pages that load them (see menuStore.ts). */
export const fixtureMenus = [fullInfoMenu, unknownInfoMenu];

export const restaurantWithFullInfo: CatalogRestaurant = {
  id: "rest-full-info",
  name: "Le Restaurant Complet",
  slug: "le-restaurant-complet",
  address: "1 rue de Test",
  postalCode: "75001",
  city: "Paris",
  latitude: 48.8566,
  longitude: 2.3522,
  cuisineTypes: ["Française"],
  vegetarianOptions: true,
  veganOptions: false,
  meatOptions: true,
  allergenInformationAvailable: true,
  isDemoData: true,
  source: {
    label: "Fiche allergènes du restaurant",
    url: "https://example.com/allergenes",
    kind: "published",
  },
  menuId: "menu-full-info",
  allergenProfile: menuAllergenProfile(fullInfoMenu),
  contact: { email: "service.client@example.com", scope: "enseigne" },
};

export const restaurantWithoutAllergenInfo: CatalogRestaurant = {
  id: "rest-no-info",
  name: "Le Bistrot Sans Info",
  slug: "le-bistrot-sans-info",
  address: "2 rue de Test",
  postalCode: "75002",
  city: "Paris",
  latitude: 48.86,
  longitude: 2.34,
  cuisineTypes: ["Française"],
  vegetarianOptions: false,
  veganOptions: false,
  meatOptions: false,
  allergenInformationAvailable: false,
  isDemoData: true,
  contact: { email: "bonjour@example.com", scope: "restaurant" },
};

export const restaurantWithUnknownInfo: CatalogRestaurant = {
  id: "rest-unknown-info",
  name: "Le Mystère",
  slug: "le-mystere",
  address: "3 rue de Test",
  postalCode: "75003",
  city: "Paris",
  latitude: 48.87,
  longitude: 2.35,
  cuisineTypes: ["Fusion"],
  vegetarianOptions: true,
  veganOptions: true,
  meatOptions: false,
  allergenInformationAvailable: true,
  isDemoData: true,
  menuId: "menu-unknown-info",
  allergenProfile: menuAllergenProfile(unknownInfoMenu),
};

export const allFixtureRestaurants: CatalogRestaurant[] = [
  restaurantWithFullInfo,
  restaurantWithoutAllergenInfo,
  restaurantWithUnknownInfo,
];
