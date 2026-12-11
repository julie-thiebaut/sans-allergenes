import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DataContext } from "../../src/data/DataProvider";
import { RestaurantDetailPage } from "../../src/routes/RestaurantDetailPage";
import { FilterStateProvider } from "../../src/state/FilterStateContext";
import { allFixtureRestaurants } from "../fixtures/restaurants.fixture";
import { StaticMenus } from "../fixtures/menuStore";

function renderDetailPage(initialPath: string) {
  return render(
    <DataContext.Provider value={{ status: "ready", restaurants: allFixtureRestaurants }}>
      <StaticMenus>
        <FilterStateProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
              <Route path="/carte/paris" element={<div>La carte</div>} />
              <Route path="/restaurant/:slug" element={<RestaurantDetailPage />} />
            </Routes>
          </MemoryRouter>
        </FilterStateProvider>
      </StaticMenus>
    </DataContext.Provider>,
  );
}

describe("RestaurantDetailPage (open/close)", () => {
  it("opens and shows the restaurant's menu, allergen info and safety disclaimer", () => {
    renderDetailPage("/restaurant/le-restaurant-complet");
    expect(screen.getByRole("heading", { name: "Le Restaurant Complet" })).toBeInTheDocument();
    expect(screen.getByText("Plat au blé")).toBeInTheDocument();
    expect(screen.getByText(/informations présentées sont indicatives/i)).toBeInTheDocument();
  });

  it("drops the disclaimer when allergen info is unavailable: the red warning says it all", () => {
    renderDetailPage("/restaurant/le-bistrot-sans-info");
    expect(screen.queryByText(/informations présentées sont indicatives/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(
      screen.getByText(/aucune information sur les allergènes n.est disponible/i),
    ).toBeInTheDocument();
  });

  it("asks a restaurant without allergen information to publish them, right under the warning", () => {
    renderDetailPage("/restaurant/le-bistrot-sans-info");
    const button = screen.getByRole("link", { name: "Écrire au restaurant" });
    expect(button.getAttribute("href")).toMatch(/^mailto:bonjour@example\.com\?subject=/);
    expect(decodeURIComponent(button.getAttribute("href") ?? "")).toContain(
      "publier la liste des allergènes",
    );
    expect(screen.getByText(/message prêt à envoyer, adressé au restaurant/)).toBeInTheDocument();
    // Pas la boîte « Une question sur un plat » : il n'y a aucun plat sur lequel poser une question.
    expect(screen.queryByRole("link", { name: "Contacter le restaurant" })).not.toBeInTheDocument();
    // Juste après l'avertissement.
    const warning = screen.getByText(/aucune information sur les allergènes n.est disponible/i);
    expect(warning.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows a not-found message for an unknown slug", () => {
    renderDetailPage("/restaurant/does-not-exist");
    expect(screen.getByText(/restaurant introuvable/i)).toBeInTheDocument();
  });

  it("lists each dish's allergens under the status it actually has", () => {
    renderDetailPage("/restaurant/le-restaurant-complet");

    // "Plat au blé": gluten present, lait may_contain, the other 12 not_declared. Scoped to the
    // dish's own chip lists, since the page's avoidance filter legitimately lists all 14.
    const present = within(screen.getByLabelText("Allergènes présents dans Plat au blé"));
    expect(present.getByText("Gluten")).toBeInTheDocument();
    expect(present.queryByText(/Céleri|Lait/)).not.toBeInTheDocument();

    const traces = within(screen.getByLabelText("Traces possibles dans Plat au blé"));
    expect(traces.getByText("Lait")).toBeInTheDocument();
  });

  it("always carries the disclaimer that missing information is not a guarantee", () => {
    renderDetailPage("/restaurant/le-restaurant-complet");
    expect(
      screen.getByText(/absence d.information ne signifie pas une absence d.allergène/i),
    ).toBeInTheDocument();
  });

  it("puts the disclaimer after the menu, so the dishes come first on a phone", () => {
    renderDetailPage("/restaurant/le-restaurant-complet");
    const dish = screen.getByText("Plat au blé");
    const disclaimer = screen.getByRole("note");
    expect(
      dish.compareDocumentPosition(disclaimer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("filters the menu by allergen without implying the remaining dishes are safe", async () => {
    const user = userEvent.setup();
    renderDetailPage("/restaurant/le-restaurant-complet");
    expect(screen.getByText("Plat au blé")).toBeInTheDocument();

    // Default (mocked) viewport is mobile, so the filter lives behind the sheet button.
    await user.click(screen.getByRole("button", { name: "Filtrer par allergènes" }));
    await user.click(screen.getByRole("checkbox", { name: /gluten/i }));
    await user.click(screen.getByRole("button", { name: /fermer les filtres/i }));

    // Confirmed "present" dish is hidden, and the page says out loud that it hid something.
    expect(screen.queryByText("Plat au blé")).not.toBeInTheDocument();
    expect(screen.getByText(/1 plat masqué/)).toBeInTheDocument();
    // The dish that merely lacks data stays visible — it is not a "safe" result.
    expect(screen.getByText("Salade simple")).toBeInTheDocument();
    expect(screen.queryByText(/\bsafe\b|sûr|sans risque/i)).not.toBeInTheDocument();
  });

  it("invites the visitor to ask the restaurant to clarify its allergens, by e-mail", () => {
    renderDetailPage("/restaurant/le-restaurant-complet");
    // Une seule fois, après la carte : pas de bouton en tête de fiche.
    const button = screen.getByRole("link", { name: "Contacter le restaurant" });
    expect(button.getAttribute("href")).toMatch(/^mailto:service\.client@example\.com\?subject=/);
    expect(screen.getByText(/préciser sa carte des allergènes/)).toBeInTheDocument();
    expect(screen.getByText(/adressé au service client de l.enseigne/)).toBeInTheDocument();
  });

  it("shows no contact box at all when the restaurant publishes no address", () => {
    renderDetailPage("/restaurant/le-mystere");
    expect(screen.queryByText(/une question sur un plat ou un allergène/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /contacter le restaurant/i }),
    ).not.toBeInTheDocument();
  });

  it("sends problem reports to the publisher, never to the restaurant", () => {
    renderDetailPage("/restaurant/le-restaurant-complet");
    const report = screen.getByRole("link", { name: /signaler un problème/i });
    const href = report.getAttribute("href") ?? "";
    expect(href).toMatch(/^mailto:contact@sans-allergenes\.fr\?/);
    expect(decodeURIComponent(href)).toContain(
      "https://sans-allergenes.fr/restaurant/le-restaurant-complet/",
    );
  });

  it("closes back to the map via the back link", async () => {
    const user = userEvent.setup();
    renderDetailPage("/restaurant/le-restaurant-complet");
    await user.click(screen.getByRole("link", { name: /retour à la carte/i }));
    expect(await screen.findByText("La carte")).toBeInTheDocument();
  });
});
