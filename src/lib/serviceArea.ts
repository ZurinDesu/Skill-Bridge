// Tandag City + Tago service area. Same idea as FairMeter's service_area.php:
// the area is a set of CIRCLES (center + radius in km). The red overlay on the map and the
// validity check both use these same circles: clear = allowed, red = restricted.
// TO ADJUST: change lat/lng to move a circle, km to resize it. Keep in sync with the SQL trigger.
export type ServiceArea = 'Tandag City' | 'Tago';

export interface ServiceZone {
  area: ServiceArea;
  lat: number;
  lng: number;
  km: number;
}

export const SERVICE_ZONES: ServiceZone[] = [
  { area: 'Tandag City', lat: 9.0783, lng: 126.1986, km: 6 },
  { area: 'Tago', lat: 9.022, lng: 126.23, km: 4.5 },
];

export const SERVICE_AREA_LIST = 'Tandag City and Tago';

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371.0088;
  const t = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * t) / 2) ** 2 +
    Math.cos(lat1 * t) * Math.cos(lat2 * t) * Math.sin(((lng2 - lng1) * t) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Returns the area name if the point is inside a zone, otherwise null. Nearest zone center wins on overlap. */
export function checkServiceArea(lat: number, lng: number): ServiceArea | null {
  let best: { area: ServiceArea; d: number } | null = null;
  for (const z of SERVICE_ZONES) {
    const d = distanceKm(lat, lng, z.lat, z.lng);
    if (d <= z.km && (!best || d < best.d)) best = { area: z.area, d };
  }
  return best ? best.area : null;
}
