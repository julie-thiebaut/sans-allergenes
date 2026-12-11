import { useEffect, useRef, useState } from "react";
import type { CatalogRestaurant } from "../../data/types";
import {
  ADDRESS_SEARCH_ZOOM,
  PARIS_CENTER,
  PARIS_DEFAULT_ZOOM,
  type LatLngLiteral,
  type MapMarkerHandle,
  type MapsAdapter,
} from "../../maps/MapsAdapter";
import { useMessages } from "../../i18n/useLocale";
import { useMapsContext } from "../../maps/useMapsContext";
import { useMapActionsContext } from "../../state/mapActionsContext";
import { useMapBoundsContext } from "../../state/mapBoundsContext";
import { useMapPageMemory } from "../../state/MapPageMemoryContext";
import { useSelectionContext } from "../../state/SelectionContext";
import { LoadingState } from "../common/LoadingState";
import { MapFallback } from "./MapFallback";
import { MapSelectionPreviewCard } from "./MapSelectionPreviewCard";

interface MapViewProps {
  restaurants: CatalogRestaurant[];
  /** Show the marker-selection preview card. Only needed where the synced restaurant list
   * isn't visible alongside the map (mobile) — on desktop the list already highlights and
   * scrolls to the selected restaurant, so the overlay would be redundant. Defaults to true
   * so standalone/test usage still shows it. */
  showSelectionPreview?: boolean;
  /** Where the map opens when it has not been left anywhere yet. Must be a stable object. */
  initialCenter?: LatLngLiteral;
}

export function MapView({
  restaurants,
  showSelectionPreview = true,
  initialCenter = PARIS_CENTER,
}: MapViewProps) {
  const { configState, createAdapter } = useMapsContext();
  const { setBounds } = useMapBoundsContext();
  const { hoveredId, selectedId, setSelectedId } = useSelectionContext();
  const { registerActions } = useMapActionsContext();
  const memory = useMapPageMemory();
  const t = useMessages();

  const containerRef = useRef<HTMLDivElement>(null);
  const adapterRef = useRef<MapsAdapter | null>(null);
  const markerHandlesRef = useRef<Map<string, MapMarkerHandle>>(new Map());
  const [mapStatus, setMapStatus] = useState<"pending" | "ready" | "failed">("pending");

  // Mount the adapter only once Maps is confirmed enabled — this is the sole call site for
  // createAdapter(), so the real Google Maps script never loads on the disabled path.
  useEffect(() => {
    if (configState !== "enabled") return;
    let cancelled = false;

    void (async () => {
      try {
        const adapter = await createAdapter();
        if (cancelled || !containerRef.current) return;
        // Back where the user left it, whether they went to a restaurant or to the list view —
        // both unmount this map.
        await adapter.mount(
          containerRef.current,
          memory?.camera ?? { center: initialCenter, zoom: PARIS_DEFAULT_ZOOM },
        );
        if (cancelled) {
          adapter.unmount();
          return;
        }
        adapterRef.current = adapter;
        setMapStatus("ready");
      } catch (error) {
        console.error("Échec du chargement de la carte Google Maps", error);
        if (!cancelled) setMapStatus("failed");
      }
    })();

    return () => {
      cancelled = true;
      adapterRef.current?.unmount();
      adapterRef.current = null;
    };
  }, [configState, createAdapter, memory, initialCenter]);

  // Markers + bounds listener, once the map has actually mounted.
  useEffect(() => {
    const adapter = adapterRef.current;
    if (mapStatus !== "ready" || !adapter) return;

    const unsubscribeBounds = adapter.onBoundsChanged((bounds) => {
      setBounds(bounds);
      if (memory) memory.camera = adapter.getCamera();
    });
    const handles = adapter.setMarkers(
      restaurants.map((restaurant) => ({
        id: restaurant.id,
        position: { lat: restaurant.latitude, lng: restaurant.longitude },
        label: restaurant.name,
      })),
      (id) => setSelectedId(id),
    );
    markerHandlesRef.current = new Map(handles.map((handle) => [handle.id, handle]));

    return () => {
      unsubscribeBounds();
      handles.forEach((handle) => handle.remove());
      markerHandlesRef.current = new Map();
    };
  }, [mapStatus, restaurants, setBounds, setSelectedId, memory]);

  // Highlight the hovered/selected marker — size/outline change, not color alone.
  useEffect(() => {
    markerHandlesRef.current.forEach((handle, id) => {
      handle.setHighlighted(id === hoveredId || id === selectedId);
    });
  }, [hoveredId, selectedId]);

  // Publish autocomplete-and-zoom actions for the navbar's address search to call — only
  // while this MapView is actually mounted with a ready adapter (e.g. not the mobile list view).
  useEffect(() => {
    const adapter = adapterRef.current;
    if (mapStatus !== "ready" || !adapter) return;

    registerActions({
      getAddressSuggestions: (input) => adapter.getAddressSuggestions(input),
      selectSuggestion: async (placeId) => {
        const location = await adapter.resolvePlace(placeId);
        if (!location) return false;
        adapter.setCenter(location, ADDRESS_SEARCH_ZOOM);
        return true;
      },
    });

    return () => registerActions(null);
  }, [mapStatus, registerActions]);

  if (configState === "disabled" || mapStatus === "failed") {
    return <MapFallback />;
  }

  const selectedRestaurant = restaurants.find((restaurant) => restaurant.id === selectedId);

  return (
    <div className="relative h-full">
      {(configState === "loading" || mapStatus === "pending") && (
        <div className="absolute inset-0 flex items-center justify-center bg-neutral-50">
          <LoadingState label={t.map.loading} />
        </div>
      )}
      <div ref={containerRef} className="h-full w-full rounded-lg" aria-label={t.map.label} />
      {mapStatus === "ready" && showSelectionPreview && selectedRestaurant && (
        <MapSelectionPreviewCard
          restaurant={selectedRestaurant}
          onDismiss={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
