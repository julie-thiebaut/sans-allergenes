import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { profileFromSummary } from "./allergenSummary";
import { DataLoadError, loadRestaurants } from "./loadRestaurants";
import { loadAllergenSummary } from "./loadMenus";
import type { CatalogRestaurant } from "./types";

export type DataState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; restaurants: CatalogRestaurant[] };

// Exported so tests can supply a fixed DataState directly (e.g. "ready" with fixture
// restaurants) without mocking fetch — mirrors the MapsContext test-wiring pattern.
export const DataContext = createContext<DataState | null>(null);

/**
 * Loads restaurants.json and the allergen summary, the two files every page needs: the
 * allergen-avoidance filtering needs dish-level data across the whole list, and the summary gives
 * it for every menu in one small file (see allergenSummary.ts). A restaurant's full menu is loaded
 * by its page alone (see MenuStore).
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DataState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const [restaurants, summary] = await Promise.all([
          loadRestaurants(),
          loadAllergenSummary(),
        ]);
        if (cancelled) return;

        // A chain's addresses often share one menu: decoded once, shared by all of them.
        const profiles = new Map(
          Object.entries(summary).map(([menuId, entry]) => [menuId, profileFromSummary(entry)]),
        );
        const catalog: CatalogRestaurant[] = restaurants.map((restaurant) => ({
          ...restaurant,
          allergenProfile: restaurant.menuId ? profiles.get(restaurant.menuId) : undefined,
        }));

        setState({ status: "ready", restaurants: catalog });
      } catch (error) {
        if (cancelled) return;
        const message =
          error instanceof DataLoadError
            ? error.message
            : "Une erreur inattendue est survenue lors du chargement des restaurants.";
        setState({ status: "error", message });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return <DataContext.Provider value={state}>{children}</DataContext.Provider>;
}

export function useDataContext(): DataState {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error("useDataContext must be used within a DataProvider");
  }
  return context;
}
