import { pagePath, type Locale, type PageKey } from "../i18n/locale";
import { PARIS_CENTER, type LatLngLiteral } from "../maps/MapsAdapter";
import type { Restaurant } from "./types";

/** The cities whose map has an address of its own (/carte/paris/), for searches naming the city. */
export type CityPageKey = Extract<
  PageKey,
  "mapParis" | "mapLyon" | "mapBordeaux" | "mapLille" | "mapToulouse" | "mapMarseille" | "mapNantes"
>;

export interface City {
  page: CityPageKey;
  /** As written in the restaurants' `city` field, and the same in both languages. */
  name: string;
  center: LatLngLiteral;
}

export const CITIES: Record<CityPageKey, City> = {
  mapParis: { page: "mapParis", name: "Paris", center: PARIS_CENTER },
  mapLyon: { page: "mapLyon", name: "Lyon", center: { lat: 45.7605, lng: 4.84 } },
  mapBordeaux: { page: "mapBordeaux", name: "Bordeaux", center: { lat: 44.85, lng: -0.587 } },
  mapLille: { page: "mapLille", name: "Lille", center: { lat: 50.633, lng: 3.059 } },
  mapToulouse: { page: "mapToulouse", name: "Toulouse", center: { lat: 43.603, lng: 1.444 } },
  mapMarseille: { page: "mapMarseille", name: "Marseille", center: { lat: 43.296, lng: 5.385 } },
  mapNantes: { page: "mapNantes", name: "Nantes", center: { lat: 47.218, lng: -1.553 } },
};

export const CITY_LIST: readonly City[] = Object.values(CITIES);

/** The address of the map showing a restaurant: its city's own map, or the whole one. */
export function mapPathFor(restaurant: Pick<Restaurant, "city">, locale: Locale): string {
  const city = CITY_LIST.find(({ name }) => name === restaurant.city);
  return pagePath(city?.page ?? "map", locale);
}
