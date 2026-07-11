import {
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  type Object3D,
  type Scene,
} from "three";
import type {
  PlayerState,
  ProjectileState,
  TargetState,
  WindState,
} from "@game/protocol";
import { PlayerEntity } from "./PlayerEntity";
export class EntityManager {
  readonly entities = new Map<string, PlayerEntity>();
  readonly projectiles = new Map<string, Mesh>();
  readonly targets = new Map<string, Mesh>();
  private boatTemplate?: Object3D;
  private cannonTemplate?: Object3D;
  constructor(
    private scene: Scene,
    private localId: string,
  ) {}
  add(id: string, p: PlayerState) {
    if (this.entities.has(id)) return;
    const e = new PlayerEntity(p, id === this.localId);
    if (this.boatTemplate) e.setBoatTemplate(this.boatTemplate);
    if (this.cannonTemplate) e.setCannonTemplate(this.cannonTemplate);
    this.entities.set(id, e);
    this.scene.add(e.root);
  }
  setBoatTemplate(template: Object3D) {
    this.boatTemplate = template;
    for (const entity of this.entities.values())
      entity.setBoatTemplate(template);
  }
  setCannonTemplate(template: Object3D) {
    this.cannonTemplate = template;
    for (const entity of this.entities.values())
      entity.setCannonTemplate(template);
  }
  fire(id: string) {
    this.entities.get(id)?.fire();
  }
  update(id: string, p: PlayerState) {
    this.entities.get(id)?.setState(p);
  }
  setWind(wind: WindState) {
    for (const entity of this.entities.values()) entity.setWind(wind);
  }
  step(dt: number) {
    for (const entity of this.entities.values()) entity.step(dt);
  }
  setPredicted(
    id: string,
    p: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      roll: number;
      velocityX?: number;
      velocityY?: number;
      velocityZ?: number;
    },
    state: PlayerState,
  ) {
    const e = this.entities.get(id);
    if (e) {
      e.setState(state);
      e.root.position.set(p.x, p.y, p.z);
      e.root.rotation.set(p.pitch, p.yaw, p.roll, "YXZ");
    }
  }
  remove(id: string) {
    this.entities.get(id)?.dispose();
    this.entities.delete(id);
  }
  addProjectile(id: string, p: ProjectileState) {
    const explosive = p.definitionId === "EXPLOSIVE";
    const m = new Mesh(
      new OctahedronGeometry(explosive ? 0.35 : 0.25, 1),
      new MeshStandardMaterial({
        color: explosive ? 0xff7a35 : 0x222b32,
        emissive: explosive ? 0x662200 : 0,
      }),
    );
    this.projectiles.set(id, m);
    this.scene.add(m);
    this.updateProjectile(id, p);
  }
  updateProjectile(id: string, p: ProjectileState) {
    this.projectiles.get(id)?.position.set(p.x, p.y, p.z);
  }
  addTarget(id: string, target: TargetState) {
    if (this.targets.has(id)) return;
    const mesh = new Mesh(
      new CylinderGeometry(0.45, 0.55, 1.1, 12),
      new MeshStandardMaterial({ color: 0xe2a24b, roughness: 0.65 }),
    );
    mesh.name = `EnvironmentalTarget:${id}`;
    this.targets.set(id, mesh);
    this.scene.add(mesh);
    this.updateTarget(id, target);
  }
  updateTarget(id: string, target: TargetState) {
    const mesh = this.targets.get(id);
    if (!mesh) return;
    mesh.position.set(target.x, target.y, target.z);
    mesh.visible = target.health > 0;
    mesh.rotation.y += 0.01;
  }
  removeTarget(id: string) {
    const mesh = this.targets.get(id);
    if (mesh) {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
      mesh.removeFromParent();
    }
    this.targets.delete(id);
  }
  removeProjectile(id: string) {
    const m = this.projectiles.get(id);
    if (m) {
      m.geometry.dispose();
      (m.material as MeshStandardMaterial).dispose();
      m.removeFromParent();
    }
    this.projectiles.delete(id);
  }
  dispose() {
    [...this.entities].forEach(([id]) => this.remove(id));
    [...this.projectiles].forEach(([id]) => this.removeProjectile(id));
    [...this.targets].forEach(([id]) => this.removeTarget(id));
  }
}
