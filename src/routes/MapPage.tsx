import { useMemo, useState } from "react";
import { useNavigationType } from "react-router-dom";
import { ErrorState } from "../components/common/ErrorState";
import { LoadingState } from "../components/common/LoadingState";
import { Navbar } from "../components/layout/Navbar";
import { SplitView } from "../components/layout/SplitView";
import type { City } from "../data/cities";
import { useDataContext } from "../data/DataProvider";
import { Seo } from "../seo/Seo";
import { buildCityMapMeta, buildMapMeta } from "../seo/seoData";
import { MapActionsProvider } from "../state/mapActionsContext";
import { MapBoundsProvider } from "../state/mapBoundsContext";
import { enterMapPage, useMapPageMemory } from "../state/MapPageMemoryContext";
import { SelectionProvider } from "../state/SelectionContext";
import { useUrlFilterSync } from "../state/useUrlFilterSync";
import { useLocale, useMessages } from "../i18n/useLocale";

const ORIGIN = typeof window !== "undefined" ? window.location.origin : "";
const MAP_META = { fr: buildMapMeta(ORIGIN, "fr"), en: buildMapMeta(ORIGIN, "en") };

function MapPageContent({ city }: { city?: City }) {
  useUrlFilterSync();
  const data = useDataContext();
  const t = useMessages();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Navbar />
      {/* Le seul titre de la page : la carte n'en affiche aucun, mais moteurs de recherche et
          lecteurs d'écran en attendent un. */}
      <h1 className="sr-only">{city ? t.mapPage.cityHeading(city.name) : t.mapPage.heading}</h1>
      {data.status === "loading" && <LoadingState label={t.mapPage.loadingRestaurants} />}
      {data.status === "error" && <ErrorState message={data.message} />}
      {data.status === "ready" && <SplitView allRestaurants={data.restaurants} city={city} />}
    </div>
  );
}

function MapPageInstance({ city }: { city?: City }) {
  const locale = useLocale();
  const memory = useMapPageMemory();
  const navigationType = useNavigationType();
  // Once, and before the providers below, which read the memory as they mount.
  useState(() => {
    if (memory) enterMapPage(memory, city?.page ?? null, navigationType === "POP");
  });
  const meta = useMemo(
    () => (city ? buildCityMapMeta(city, ORIGIN, locale) : MAP_META[locale]),
    [city, locale],
  );

  return (
    <SelectionProvider>
      <MapBoundsProvider>
        <MapActionsProvider>
          <Seo meta={meta} />
          <MapPageContent city={city} />
        </MapActionsProvider>
      </MapBoundsProvider>
    </SelectionProvider>
  );
}

/** The map; with a city, at that city's own address, centred on it. */
export function MapPage({ city }: { city?: City }) {
  // Keyed: the router would otherwise keep the previous map when going from one to another.
  return <MapPageInstance key={city?.page ?? "map"} city={city} />;
}
