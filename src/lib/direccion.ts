/** Vacía o solo coordenadas ("GPS: -12.0, -76.9"): no dice dónde fue. Igual que en el servidor. */
export const sinDireccion = (d?: string | null) => !d?.trim() || /^(gps:?\s*)?-?\d+[.,]\d+\s*,/i.test(d.trim());

/** Calle y zona de un punto del mapa; vacío si no se pudo averiguar. */
export async function direccionDe(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=es`,
      { headers: { 'Accept-Language': 'es' }, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return '';
    const json = await res.json();
    const a = json.address ?? {};
    const parts: string[] = [];
    const road = a.road ?? a.pedestrian ?? a.footway ?? a.path ?? '';
    if (road) parts.push(road);
    if (a.house_number) parts.push(a.house_number);
    const area = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? '';
    if (area) parts.push(area);
    const city = a.city ?? a.town ?? a.village ?? a.municipality ?? '';
    if (city && city !== area) parts.push(city);
    return parts.join(', ') || json.display_name || '';
  } catch {
    return '';
  }
}
