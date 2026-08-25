export interface Coordenada {
  latitude: number;
  longitude: number;
}

const RAIO_TERRA_KM = 6371;

function grausParaRadianos(graus: number): number {
  return (graus * Math.PI) / 180;
}

export function haversine(a: Coordenada, b: Coordenada): number {
  const dLat = grausParaRadianos(b.latitude - a.latitude);
  const dLng = grausParaRadianos(b.longitude - a.longitude);

  const lat1 = grausParaRadianos(a.latitude);
  const lat2 = grausParaRadianos(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  const distanciaKm = 2 * RAIO_TERRA_KM * Math.asin(Math.min(1, Math.sqrt(h)));

  return Math.round(distanciaKm * 10) / 10;
}

export function formatarDistanciaAproximada(distanciaKm: number): string {
  if (distanciaKm < 1) return "menos de 1 km de você";
  if (distanciaKm < 2) return "aprox. 1 km de você";
  return `aprox. ${Math.round(distanciaKm)} km de você`;
}

export function distanciaAproximadaTexto(a: Coordenada, b: Coordenada): string {
  return formatarDistanciaAproximada(haversine(a, b));
}
