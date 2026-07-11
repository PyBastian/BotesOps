export interface Point2 {
  x: number;
  y: number;
}

export interface MinimapProjectionOptions {
  centerX: number;
  centerZ: number;
  heading: number;
  headingUp: boolean;
  radius: number;
  worldRadius: number;
}

export function projectWorldToMinimap(
  worldX: number,
  worldZ: number,
  options: MinimapProjectionOptions,
): Point2 {
  const dx = worldX - options.centerX;
  const dz = worldZ - options.centerZ;
  const scale = options.radius / Math.max(1, options.worldRadius);
  if (!options.headingUp)
    return { x: cleanZero(dx * scale), y: cleanZero(-dz * scale) };
  const sine = Math.sin(options.heading);
  const cosine = Math.cos(options.heading);
  return {
    x: cleanZero((dx * cosine - dz * sine) * scale),
    y: cleanZero(-(dx * sine + dz * cosine) * scale),
  };
}

export function clampToCircle(
  point: Point2,
  radius: number,
  markerRadius = 0,
): Point2 & { clamped: boolean } {
  const maximum = Math.max(0, radius - markerRadius);
  const distance = Math.hypot(point.x, point.y);
  if (distance <= maximum || distance === 0)
    return { ...point, clamped: false };
  const scale = maximum / distance;
  return { x: point.x * scale, y: point.y * scale, clamped: true };
}

export function minimapWorldRadius(
  mapSize: number,
  zoom: number,
  fullArena: boolean,
) {
  return fullArena ? mapSize * 0.54 : (mapSize * 0.5) / Math.max(0.1, zoom);
}

export function projectBoundary(
  mapSize: number,
  radius: number,
  worldRadius: number,
) {
  return ((mapSize * 0.5) / Math.max(1, worldRadius)) * radius;
}

export function markerHeading(
  boatHeading: number,
  mapHeading: number,
  headingUp: boolean,
) {
  return normalizeAngle(boatHeading - (headingUp ? mapHeading : 0));
}

export function cannonArcAngles(
  minimumYaw: number,
  maximumYaw: number,
  boatHeading: number,
  mapHeading: number,
  headingUp: boolean,
) {
  const offset = boatHeading - (headingUp ? mapHeading : 0) - Math.PI / 2;
  return {
    start: normalizeAngle(offset + minimumYaw),
    end: normalizeAngle(offset + maximumYaw),
  };
}

export function normalizeAngle(value: number) {
  return Math.atan2(Math.sin(value), Math.cos(value));
}

const cleanZero = (value: number) => (Object.is(value, -0) ? 0 : value);
