import { Color, DirectionalLight, Vector3 } from "three";

export function calculateSunDirection(elevationDegrees: number) {
  const elevation =
    (Math.max(-5, Math.min(89, elevationDegrees)) * Math.PI) / 180;
  const azimuth = -0.86;
  return new Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(azimuth),
  ).normalize();
}

export function createSunLight(
  direction: Vector3,
  color: Color,
  turbulence: number,
  mapSize: number,
) {
  const sun = new DirectionalLight(color, 2.05 * (1 - turbulence * 0.3));
  sun.position.copy(direction).multiplyScalar(180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const shadowExtent = Math.min(180, mapSize * 0.55);
  sun.shadow.camera.left = -shadowExtent;
  sun.shadow.camera.right = shadowExtent;
  sun.shadow.camera.top = shadowExtent;
  sun.shadow.camera.bottom = -shadowExtent;
  sun.shadow.camera.far = 420;
  return sun;
}
