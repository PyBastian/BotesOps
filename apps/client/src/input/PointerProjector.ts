import { Plane, Raycaster, Vector2, Vector3, type Camera } from "three";
import { sampleOceanSurface, type OceanConfig } from "@game/protocol";
export interface AimPoint {
  x: number;
  y: number;
  z: number;
}
export function getPointerWorldAim(
  pointerX: number,
  pointerY: number,
  camera: Camera,
  canvas: HTMLCanvasElement,
  ocean: OceanConfig,
  time: number,
): AimPoint | null {
  const rect = canvas.getBoundingClientRect();
  if (
    pointerX < rect.left ||
    pointerX > rect.right ||
    pointerY < rect.top ||
    pointerY > rect.bottom
  )
    return null;
  const raycaster = new Raycaster(),
    ndc = new Vector2(
      ((pointerX - rect.left) / rect.width) * 2 - 1,
      -((pointerY - rect.top) / rect.height) * 2 + 1,
    ),
    point = new Vector3();
  raycaster.setFromCamera(ndc, camera);
  if (
    !raycaster.ray.intersectPlane(
      new Plane(new Vector3(0, 1, 0), -ocean.seaLevel),
      point,
    )
  )
    return null;
  return {
    x: point.x,
    y: sampleOceanSurface(point.x, point.z, time, ocean).height,
    z: point.z,
  };
}
