import { Plane, Raycaster, Vector2, Vector3, type Camera } from "three";
import { sampleOceanSurface, type OceanConfig } from "@game/protocol";

const raycaster = new Raycaster();
const ndc = new Vector2();
const point = new Vector3();
const seaPlane = new Plane(new Vector3(0, 1, 0));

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
  ndc.set(
    ((pointerX - rect.left) / rect.width) * 2 - 1,
    -((pointerY - rect.top) / rect.height) * 2 + 1,
  );
  seaPlane.constant = -ocean.seaLevel;
  raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(seaPlane, point)) return null;
  return {
    x: point.x,
    y: sampleOceanSurface(point.x, point.z, time, ocean).height,
    z: point.z,
  };
}
