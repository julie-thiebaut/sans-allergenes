import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronIcon } from "../components/common/ChevronIcon";
import { LanguageSwitch } from "../components/layout/LanguageSwitch";
import { ErrorState } from "../components/common/ErrorState";
import { LoadingState } from "../components/common/LoadingState";
import { RestaurantDetailView } from "../components/restaurant-detail/RestaurantDetailView";
import { mapPathFor } from "../data/cities";
import { useDataContext } from "../data/DataProvider";
import { useMenu } from "../data/MenuStore";
import type { CatalogRestaurant } from "../data/types";
import { Seo } from "../seo/Seo";
import { buildRestaurantMeta } from "../seo/seoData";
import { useMapPageMemory, wasOpenedFromMapPage } from "../state/MapPageMemoryContext";
import { pagePath } from "../i18n/locale";
import { useLocale, useMessages } from "../i18n/useLocale";

export function RestaurantDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const data = useDataContext();
  const locale = useLocale();
  const t = useMessages();
  const restaurant =
    data.status === "ready" ? data.restaurants.find((r) => r.slug === slug) : undefined;
  // Only a restaurant that publishes its allergens has its menu shown.
  const menu = useMenu(restaurant?.allergenInformationAvailable ? restaurant.menuId : undefined);

  if (data.status === "loading") {
    return <LoadingState />;
  }
  if (data.status === "error") {
    return <ErrorState message={data.message} />;
  }

  if (!restaurant) {
    return (
      <div className="overflow-y-auto p-6">
        <p>{t.restaurant.notFound}</p>
        <Link to={pagePath("map", locale)} className="text-brand-500 underline">
          {t.restaurant.backToMap}
        </Link>
      </div>
    );
  }

  const meta = buildRestaurantMeta(
    restaurant,
    typeof window !== "undefined" ? window.location.origin : "",
    data.restaurants,
    locale,
  );

  return (
    // Own scroll container: the app shell is viewport-height capped for the map/list split,
    // so this ordinary long document has to scroll itself rather than the page. `relative` keeps
    // absolutely positioned descendants (sr-only text) inside it: otherwise they hang off the
    // page at their place at the bottom of the menu and stretch it far below the footer.
    <div className="relative mx-auto w-full max-w-3xl overflow-y-auto p-4">
      <Seo meta={meta} />
      {/* The page has no header: the language link sits on the back link's line. Restaurant pages
          are where search engines land, so a visitor who does not read French must find it here. */}
      <div className="mb-4 flex items-center justify-between gap-4">
        <BackToMapPageLink restaurant={restaurant} />
        <LanguageSwitch className="-mr-2" />
      </div>
      <RestaurantDetailView restaurant={restaurant} menu={menu} />
    </div>
  );
}

/**
 * A real "back" when the restaurant was opened from /carte: stepping back in history returns to
 * that entry (and its filter URL) instead of stacking a new /carte on top of the restaurant, so
 * the browser's own back button doesn't then lead back here. The page itself comes back as it
 * was left through MapPageMemory. Opened any other way (a search engine, a shared link), there
 * is nothing to step back to inside the site: the link opens the map of the restaurant's city. It is
 * also how search engines find the city maps, which nothing else links to.
 */
function BackToMapPageLink({ restaurant }: { restaurant: CatalogRestaurant }) {
  const location = useLocation();
  const navigate = useNavigate();
  const memory = useMapPageMemory();
  const locale = useLocale();
  const t = useMessages();

  return (
    <Link
      to={mapPathFor(restaurant, locale)}
      onClick={(event) => {
        if (!wasOpenedFromMapPage(location.state)) return;
        // Leave a ctrl/cmd/middle click to the browser: it opens /carte in a new tab.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        navigate(-1);
      }}
      className="inline-flex items-center gap-0.5 text-sm text-brand-500 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-brand-500"
    >
      <ChevronIcon direction="left" />
      <span className="underline">
        {memory?.mobileView === "list" ? t.restaurant.backToList : t.restaurant.backToMap}
      </span>
    </Link>
  );
}
