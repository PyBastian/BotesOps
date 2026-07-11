import { PerspectiveCamera, Vector3 } from "three";
export class CameraController {
  readonly camera = new PerspectiveCamera(55, 1, 0.1, 1200);
  private target = new Vector3();
  private distance = 20;
  constructor(private container: HTMLElement) {
    this.resize();
  }
  resize() {
    this.camera.aspect =
      this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera.updateProjectionMatrix();
  }
  follow(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    dt: number,
    aim?: { x: number; y: number; z: number },
    precision = false,
  ) {
    const aimX = aim ? Math.max(-8, Math.min(8, (aim.x - x) * 0.12)) : 0,
      aimZ = aim ? Math.max(-8, Math.min(8, (aim.z - z) * 0.12)) : 0,
      distance = precision ? this.distance * 0.72 : this.distance;
    const desired = new Vector3(
        x - Math.sin(yaw) * distance + aimX * 0.25,
        y + 10 + pitch * 0.16,
        z - Math.cos(yaw) * distance + aimZ * 0.25,
      ),
      t = 1 - Math.exp(-5 * dt);
    this.camera.position.lerp(desired, t);
    this.target.lerp(
      new Vector3(
        x + Math.sin(yaw) * 7 + aimX,
        y + 1,
        z + Math.cos(yaw) * 7 + aimZ,
      ),
      t,
    );
    this.camera.lookAt(this.target);
    this.camera.rotation.z += roll * 0.035;
  }
  zoom(delta: number) {
    this.distance = Math.max(
      12,
      Math.min(30, this.distance + Math.sign(delta) * 2),
    );
  }
}
