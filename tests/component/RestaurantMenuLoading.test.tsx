import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "../../src/data/DataProvider";
import { MenuProvider } from "../../src/data/MenuStore";
import { RestaurantDetailPage } from "../../src/routes/RestaurantDetailPage";
import { FilterStateProvider } from "../../src/state/FilterStateContext";
import { fullInfoMenu } from "../fixtures/menu.fixture";
import { allFixtureRestaurants } from "../fixtures/restaurants.fixture";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderWithMenuFetch(fetchImpl: typeof fetch) {
  vi.stubGlobal("fetch", vi.fn(fetchImpl));
  render(
    <DataContext.Provider value={{ status: "ready", restaurants: allFixtureRestaurants }}>
      <MenuProvider>
        <FilterStateProvider>
          <MemoryRouter initialEntries={["/restaurant/le-restaurant-complet"]}>
            <Routes>
              <Route path="/restaurant/:slug" element={<RestaurantDetailPage />} />
            </Routes>
          </MemoryRouter>
        </FilterStateProvider>
      </MenuProvider>
    </DataContext.Provider>,
  );
  return vi.mocked(fetch);
}

describe("a restaurant page loading its menu", () => {
  it("loads that menu alone, and says it is loading until it comes", async () => {
    const fetchSpy = renderWithMenuFetch(
      async () => new Response(JSON.stringify(fullInfoMenu), { status: 200 }),
    );

    // Never "published elsewhere" while the menu is on its way.
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText(/publie ses informations allergènes/i)).not.toBeInTheDocument();

    expect(await screen.findByText("Plat au blé")).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]![0])).toMatch(/data\/menus\/menu-full-info\.json$/);
  });

  it("falls back to the source when the menu cannot be loaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderWithMenuFetch(async () => new Response("", { status: 404 }));

    expect(await screen.findByText(/publie ses informations allergènes/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /source publiée/i })).toBeInTheDocument();
    expect(screen.queryByText("Plat au blé")).not.toBeInTheDocument();
  });
});
