import type { Material, Object3D } from "three";
export function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Object3D & {
      geometry?: { dispose(): void };
      material?: Material | Material[];
    };
    mesh.geometry?.dispose();
    if (Array.isArray(mesh.material))
      mesh.material.forEach((item) => item.dispose());
    else mesh.material?.dispose();
  });
  root.removeFromParent();
}
