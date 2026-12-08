const EARTH_MEAN_RADIUS_KM = 6371.0088;

function toRadians(degrees: number): number {
  return degrees * Math.PI / 180;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function isValidMaidenheadLocator(locator: string): boolean {
  return /^[A-R]{2}[0-9]{2}(?:[A-X]{2})?$/i.test(locator);
}

export function maidenheadCenter(locator: string): Coordinates {
  if (!isValidMaidenheadLocator(locator)) {
    throw new Error(`Invalid Maidenhead locator: ${locator}`);
  }

  const normalized = locator.toUpperCase();
  const squareWest =
    -180 + (normalized.charCodeAt(0) - 65) * 20 + Number(normalized[2]) * 2;
  const squareSouth =
    -90 + (normalized.charCodeAt(1) - 65) * 10 + Number(normalized[3]);

  if (normalized.length === 4) {
    return { latitude: squareSouth + 0.5, longitude: squareWest + 1 };
  }

  return {
    latitude: squareSouth + (2 * (normalized.charCodeAt(5) - 65) + 1) / 48,
    longitude: squareWest + (2 * (normalized.charCodeAt(4) - 65) + 1) / 24,
  };
}

export function distanceBetweenLocatorsKm(from: string, to: string): number {
  const start = maidenheadCenter(from);
  const end = maidenheadCenter(to);
  const startLatitude = toRadians(start.latitude);
  const endLatitude = toRadians(end.latitude);
  const latitudeDelta = endLatitude - startLatitude;
  const longitudeDelta = toRadians(end.longitude - start.longitude);

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2;

  return 2 * EARTH_MEAN_RADIUS_KM * Math.asin(Math.sqrt(haversine));
}

export function initialBearingBetweenLocators(from: string, to: string): number {
  const start = maidenheadCenter(from);
  const end = maidenheadCenter(to);
  const startLatitude = toRadians(start.latitude);
  const endLatitude = toRadians(end.latitude);
  const longitudeDelta = toRadians(end.longitude - start.longitude);

  const y = Math.sin(longitudeDelta) * Math.cos(endLatitude);
  const x =
    Math.cos(startLatitude) * Math.sin(endLatitude) -
    Math.sin(startLatitude) * Math.cos(endLatitude) * Math.cos(longitudeDelta);
  const degrees = Math.atan2(y, x) * 180 / Math.PI;

  return (degrees + 360) % 360;
}
