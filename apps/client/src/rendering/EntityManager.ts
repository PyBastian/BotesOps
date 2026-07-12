import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Line,
  LineBasicMaterial,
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
import type { PublicGameConfig } from "@game/config/public";
import { PlayerEntity } from "./PlayerEntity";

interface ProjectileVisual {
  mesh: Mesh;
  trail: Line;
  positions: Float32Array;
  count: number;
}

export class EntityManager {
  readonly entities = new Map<string, PlayerEntity>();
  readonly projectiles = new Map<string, ProjectileVisual>();
  readonly targets = new Map<string, Mesh>();
  private boatTemplate?: Object3D;
  private cannonTemplate?: Object3D;
  constructor(
    private scene: Scene,
    private localId: string,
    private readonly publicConfig?: PublicGameConfig,
  ) {}
  add(id: string, p: PlayerState) {
    if (this.entities.has(id)) return;
    const e = new PlayerEntity(p, id === this.localId, this.publicConfig);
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
  setLocalCharge(
    charge: number,
    state: "CHARGING" | "RELOADING" | "HIDDEN",
    reducedMotion = false,
  ) {
    this.entities
      .get(this.localId)
      ?.setChargeIndicator(charge, state, reducedMotion);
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
      e.setVisualVelocity(
        p.velocityX ?? state.velocityX,
        p.velocityY ?? state.velocityY,
        p.velocityZ ?? state.velocityZ,
      );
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
    m.castShadow = true;
    const positions = new Float32Array(10 * 3);
    const trailGeometry = new BufferGeometry();
    trailGeometry.setAttribute("position", new BufferAttribute(positions, 3));
    trailGeometry.setDrawRange(0, 0);
    const trail = new Line(
      trailGeometry,
      new LineBasicMaterial({
        color: explosive ? 0xff8a3d : 0xb8c2c5,
        transparent: true,
        opacity: explosive ? 0.74 : 0.42,
      }),
    );
    const visual = { mesh: m, trail, positions, count: 0 };
    this.projectiles.set(id, visual);
    this.scene.add(m, trail);
    this.updateProjectile(id, p);
  }
  updateProjectile(id: string, p: ProjectileState) {
    const visual = this.projectiles.get(id);
    if (!visual) return;
    visual.mesh.position.set(p.x, p.y, p.z);
    const maximum = visual.positions.length / 3;
    for (let index = Math.min(visual.count, maximum - 1); index > 0; index--) {
      visual.positions[index * 3] = visual.positions[(index - 1) * 3]!;
      visual.positions[index * 3 + 1] = visual.positions[(index - 1) * 3 + 1]!;
      visual.positions[index * 3 + 2] = visual.positions[(index - 1) * 3 + 2]!;
    }
    visual.positions[0] = p.x;
    visual.positions[1] = p.y;
    visual.positions[2] = p.z;
    visual.count = Math.min(maximum, visual.count + 1);
    visual.trail.geometry.setDrawRange(0, visual.count);
    visual.trail.geometry.getAttribute("position").needsUpdate = true;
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
    const visual = this.projectiles.get(id);
    if (visual) {
      visual.mesh.geometry.dispose();
      (visual.mesh.material as MeshStandardMaterial).dispose();
      visual.mesh.removeFromParent();
      visual.trail.geometry.dispose();
      (visual.trail.material as LineBasicMaterial).dispose();
      visual.trail.removeFromParent();
    }
    this.projectiles.delete(id);
  }
  diagnostics() {
    return {
      boats: this.entities.size,
      activeWakes: this.entities.size,
      activeTrails: this.projectiles.size,
      projectiles: this.projectiles.size,
    };
  }
  dispose() {
    [...this.entities].forEach(([id]) => this.remove(id));
    [...this.projectiles].forEach(([id]) => this.removeProjectile(id));
    [...this.targets].forEach(([id]) => this.removeTarget(id));
  }
}
