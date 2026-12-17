"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker, LayerGroup } from "leaflet";

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  tone?: "offer" | "me";
};

/**
 * OpenStreetMap tiles through Leaflet. No API key, no account, no billing:
 * the tiles are the free OSM raster tiles and everything else (markers,
 * distance, sorting) is computed in the page.
 *
 * Leaflet is loaded in the browser only, because it touches `window` while it
 * initialises and this app is a static export.
 */
export function OfferMap({
  points,
  center,
  zoom = 12,
  height = 320,
  labels,
  onSelect,
  fitToPoints = false,
}: {
  points: MapPoint[];
  center: { lat: number; lng: number };
  zoom?: number;
  height?: number;
  labels: { attribution: string; you: string };
  onSelect?: (id: string) => void;
  fitToPoints?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const pointsKey = points.map((point) => `${point.id}:${point.lat}:${point.lng}:${point.title}`).join("|");

  useEffect(() => {
    let disposed = false;

    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (disposed || !containerRef.current) return;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          center: [center.lat, center.lng],
          zoom,
          scrollWheelZoom: false,
          zoomControl: true,
        });
        map.zoomControl.setPosition("bottomright");
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: labels.attribution,
        }).addTo(map);
        layerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
      }

      const map = mapRef.current;
      const layer = layerRef.current;
      if (!map || !layer) return;

      layer.clearLayers();
      const bounds: Array<[number, number]> = [];

      for (const point of points) {
        const icon = L.divIcon({
          className: "map-pin",
          html: `<span class="map-pin map-pin--${point.tone ?? "offer"}"><span class="map-pin__body"></span></span>`,
          iconSize: [26, 34],
          iconAnchor: [13, 33],
          tooltipAnchor: [0, -28],
        });
        const marker = L.marker([point.lat, point.lng], { icon, title: point.title, keyboard: true });
        marker.on("click", () => onSelectRef.current?.(point.id));
        if (point.subtitle) marker.bindTooltip(point.subtitle, { direction: "top", offset: [0, -10] });
        layer.addLayer(marker);
        bounds.push([point.lat, point.lng]);
      }

      if (fitToPoints && bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
      else if (bounds.length > 0) map.setView(bounds[0], Math.max(zoom, 13));
      else map.setView([center.lat, center.lng], zoom);

      window.setTimeout(() => map.invalidateSize(), 120);
    })();

    return () => {
      disposed = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey, center.lat, center.lng, zoom, fitToPoints]);

  useEffect(
    () => () => {
      mapRef.current?.remove();
      mapRef.current = null;
    },
    [],
  );

  return (
    <div className="map-shell" style={{ height }}>
      <div ref={containerRef} className="map-canvas" aria-label={labels.you} />
    </div>
  );
}
