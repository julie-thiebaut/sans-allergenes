import type { CatalogRestaurant } from "../../data/types";
import { isPointWithinBounds, type MapBoundsLiteral } from "../../maps/MapsAdapter";

export function mapBoundsToRestaurantIds(
  bounds: MapBoundsLiteral,
  restaurants: CatalogRestaurant[],
): Set<string> {
  return new Set(
    restaurants
      .filter((restaurant) =>
        isPointWithinBounds({ lat: restaurant.latitude, lng: restaurant.longitude }, bounds),
      )
      .map((restaurant) => restaurant.id),
  );
}
