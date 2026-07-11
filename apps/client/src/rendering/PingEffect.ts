import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";
export class PingEffect {
  readonly mesh: Mesh;
  private age = 0;
  constructor(scene: Scene, x: number, z: number, color: number) {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new Mesh(new RingGeometry(0.45, 0.58, 32), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(x, 0.08, z);
    scene.add(this.mesh);
  }
  update(dt: number): boolean {
    this.age += dt;
    const t = Math.min(1, this.age);
    this.mesh.scale.setScalar(1 + t * 5);
    (this.mesh.material as MeshBasicMaterial).opacity = 1 - t;
    if (t >= 1) {
      this.mesh.geometry.dispose();
      (this.mesh.material as MeshBasicMaterial).dispose();
      this.mesh.removeFromParent();
      return false;
    }
    return true;
  }
}
