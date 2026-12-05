import type { ReactNode } from "react";
import { MenuStoreContext, type MenuStore } from "../../src/data/MenuStore";
import type { Menu } from "../../src/data/types";
import { fixtureMenus } from "./restaurants.fixture";

/**
 * Menus already loaded, as a restaurant page reads them: tests render the page with its menu in
 * place, as DataContext gives them restaurants without fetching. A menu not listed is missing.
 */
export function staticMenuStore(menus: readonly Menu[] = fixtureMenus): MenuStore {
  const byId = new Map(menus.map((menu) => [menu.menuId, menu]));
  return {
    entry: (menuId) => {
      const menu = byId.get(menuId);
      return menu ? { status: "ready", menu } : { status: "missing" };
    },
    request: () => {},
  };
}

export function StaticMenus({ menus, children }: { menus?: readonly Menu[]; children: ReactNode }) {
  return (
    <MenuStoreContext.Provider value={staticMenuStore(menus)}>{children}</MenuStoreContext.Provider>
  );
}
