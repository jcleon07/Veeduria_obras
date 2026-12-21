import type { Geometry, GeometryKind } from "../types/api.types";

// Orden de Leaflet y de Google Maps: [lat, lng]. GeoJSON usa [lng, lat] (ver toGeoJSON).
export type LatLng = [number, number];
// Lo que el usuario escribe en cada fila del formulario, como texto
export type CoordRow = { lat: string; lng: string };
export const EMPTY_ROW: CoordRow = { lat: "", lng: "" };

// Límites aproximados de Bogotá (incluye Sumapaz). El backend no revisa rangos.
const BOGOTA = { minLat: 3.7, maxLat: 4.9, minLng: -74.5, maxLng: -73.9 };

// Acepta "4.63" y "4,63"
export function parseCoord(value: string): number | null {
    const text = value.trim().replace(",", ".");
    const n = Number(text);
    return text !== "" && Number.isFinite(n) ? n : null;
}

export function validateLat(value: string): boolean {
    const n = parseCoord(value);
    return n !== null && n >= BOGOTA.minLat && n <= BOGOTA.maxLat;
}

export function validateLng(value: string): boolean {
    const n = parseCoord(value);
    return n !== null && n >= BOGOTA.minLng && n <= BOGOTA.maxLng;
}

// null si alguna fila está vacía o fuera de Bogotá
export function rowsToPoints(rows: CoordRow[]): LatLng[] | null {
    if (!rows.every((r) => validateLat(r.lat) && validateLng(r.lng))) return null;
    return rows.map((r) => [parseCoord(r.lat)!, parseCoord(r.lng)!]);
}

// GeoJSON que espera el backend: POINT -> Point, LINE -> LineString (mínimo 2 puntos)
export function toGeoJSON(kind: GeometryKind, points: LatLng[]): Geometry {
    return kind === "POINT"
        ? { type: "Point", coordinates: [points[0][1], points[0][0]] }
        : { type: "LineString", coordinates: points.map(([lat, lng]) => [lng, lat]) };
}
export function toLatLngs(geometry: Geometry): LatLng[] {
    /** Convierte [longitud, latitud] del backend a [latitud, longitud] de Leaflet. */
    const coordinates = geometry.type === "Point" ? [geometry.coordinates] : geometry.coordinates;
    return coordinates.map(([lng, lat]) => [lat, lng]);
}