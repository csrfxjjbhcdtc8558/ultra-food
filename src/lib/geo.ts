/**
 * Distance helpers. Nothing here talks to a service: the map tiles are free
 * OpenStreetMap tiles and the distance is plain arithmetic on the coordinates
 * the phone reports, so there is no key, no quota and no bill.
 */

export type Point = { lat: number; lng: number };

const EARTH_RADIUS_KM = 6371.0088;

/** Great-circle distance in kilometres. */
export function distanceKm(from: Point, to: Point): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function hasPoint(value: { lat: number | null; lng: number | null }): boolean {
  return typeof value.lat === "number" && typeof value.lng === "number";
}

/** 0.4 km, 3.2 km, 12 km: short, and never "0.00 km" at the doorstep. */
export function formatDistance(km: number, unit: "km" | "mi" = "km"): string {
  const value = unit === "mi" ? km * 0.621371 : km;
  const label = unit === "mi" ? "mi" : "km";
  if (value < 0.1) return `<0.1 ${label}`;
  if (value < 10) return `${value.toFixed(1)} ${label}`;
  return `${Math.round(value)} ${label}`;
}

export function isPoint(value: unknown): value is Point {
  if (!value || typeof value !== "object") return false;
  const point = value as { lat?: unknown; lng?: unknown };
  return (
    typeof point.lat === "number" &&
    typeof point.lng === "number" &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}
