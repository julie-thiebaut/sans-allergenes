import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { loadMenu } from "./loadMenus";
import type { Menu } from "./types";

export type MenuEntry =
  { status: "loading" } | { status: "ready"; menu: Menu } | { status: "missing" };

export interface MenuStore {
  /** The menu as far as it is loaded; undefined until something asks for it. */
  entry(menuId: string): MenuEntry | undefined;
  /** Starts loading the menu, once: asking again for a menu loaded or loading does nothing. */
  request(menuId: string): void;
}

// Exported so tests can supply menus directly (see tests/fixtures/menuStore.ts), as DataContext
// lets them supply restaurants.
export const MenuStoreContext = createContext<MenuStore | null>(null);

/**
 * The full menus, loaded one at a time by the restaurant pages that show them, and kept for the
 * visit: going back to a restaurant already opened does not load its menu again. The list and
 * the map never need them, only the allergen summary (see DataProvider).
 */
export function MenuProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<ReadonlyMap<string, MenuEntry>>(new Map());
  const requested = useRef(new Set<string>());

  const request = useCallback((menuId: string) => {
    if (requested.current.has(menuId)) return;
    requested.current.add(menuId);
    setEntries((current) => new Map(current).set(menuId, { status: "loading" }));
    void loadMenu(menuId).then((menu) => {
      setEntries((current) =>
        new Map(current).set(menuId, menu ? { status: "ready", menu } : { status: "missing" }),
      );
    });
  }, []);

  const store = useMemo<MenuStore>(
    () => ({ entry: (menuId) => entries.get(menuId), request }),
    [entries, request],
  );

  return <MenuStoreContext.Provider value={store}>{children}</MenuStoreContext.Provider>;
}

/**
 * The menu `menuId` names, loading it if needed; undefined when there is none to load. Until the
 * load starts it reads as loading, never as missing: a page must not say "no menu" for a menu it
 * has not asked for yet.
 */
export function useMenu(menuId: string | undefined): MenuEntry | undefined {
  const store = useContext(MenuStoreContext);
  if (!store) throw new Error("useMenu must be used within a MenuProvider");

  useEffect(() => {
    if (menuId) store.request(menuId);
  }, [menuId, store]);

  if (!menuId) return undefined;
  return store.entry(menuId) ?? { status: "loading" };
}
