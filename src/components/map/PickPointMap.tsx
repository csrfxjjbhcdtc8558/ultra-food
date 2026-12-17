"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";

/**
 * The donor's pickup point: a draggable pin on the same free OSM tiles. Click
 * the map or drag the pin, or use the phone's own position.
 */
export function PickPointMap({
  center,
  value,
  onChange,
  height = 300,
  labels,
}: {
  center: { lat: number; lng: number };
  value: { lat: number; lng: number } | null;
  onChange: (point: { lat: number; lng: number }) => void;
  height?: number;
  labels: { attribution: string; hint: string; locate: string; locating: string; denied: string };
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [status, setStatus] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let disposed = false;

    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (disposed || !containerRef.current || mapRef.current) return;

      const start = value ?? center;
      const map = L.map(containerRef.current, { center: [start.lat, start.lng], zoom: value ? 14 : 12, scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: labels.attribution }).addTo(map);
      map.zoomControl.setPosition("bottomright");

      const icon = L.divIcon({
        className: "map-pin",
        html: '<span class="map-pin map-pin--offer"><span class="map-pin__body"></span></span>',
        iconSize: [26, 34],
        iconAnchor: [13, 33],
      });

      const marker = L.marker([start.lat, start.lng], { icon, draggable: true });
      marker.addTo(map);
      marker.on("dragend", () => {
        const position = marker.getLatLng();
        onChangeRef.current({ lat: Number(position.lat.toFixed(6)), lng: Number(position.lng.toFixed(6)) });
      });
      map.on("click", (event: { latlng: { lat: number; lng: number } }) => {
        marker.setLatLng(event.latlng);
        onChangeRef.current({ lat: Number(event.latlng.lat.toFixed(6)), lng: Number(event.latlng.lng.toFixed(6)) });
      });

      mapRef.current = map;
      markerRef.current = marker;
      window.setTimeout(() => map.invalidateSize(), 120);
    })();

    return () => {
      disposed = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function locate() {
    if (!navigator.geolocation) {
      setStatus(labels.denied);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: Number(position.coords.latitude.toFixed(6)), lng: Number(position.coords.longitude.toFixed(6)) };
        setLocating(false);
        setStatus(null);
        onChange(point);
        markerRef.current?.setLatLng([point.lat, point.lng]);
        mapRef.current?.setView([point.lat, point.lng], 15);
      },
      () => {
        setLocating(false);
        setStatus(labels.denied);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <div className="stack gap-8">
      <div className="map-shell" style={{ height }}>
        <div ref={containerRef} className="map-canvas" aria-label={labels.hint} />
      </div>
      <div className="row between">
        <span className="tiny faint ltr" dir="ltr">
          {value ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : labels.hint}
        </span>
        <button type="button" className="btn btn--ghost" onClick={locate} disabled={locating}>
          {locating ? labels.locating : labels.locate}
        </button>
      </div>
      {status ? <p className="form-error small">{status}</p> : null}
    </div>
  );
}
