import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  type Object3D,
  type Scene,
} from "three";
import type {
  PlayerState,
  ProjectileState,
  TargetState,
  PowerupState,
  WindState,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { PlayerEntity } from "./PlayerEntity";

interface ProjectileVisual {
  mesh: Mesh;
  glow: Mesh;
  trail: Line;
  positions: Float32Array;
  count: number;
}
interface PowerupVisual {
  root: Group;
  crystal: Mesh;
  glow: Mesh;
  ring: Mesh;
  halo: Mesh;
}
const POWERUP_COLORS: Record<string, number> = {
  SPEED: 0x62e6ff,
  FIRE_RATE: 0xffd166,
  DAMAGE: 0xff5d73,
  HEALTH: 0x74f39a,
  MAX_AMMO: 0xc18cff,
  INSTA_KILL: 0xff8b3d,
};

export class EntityManager {
  readonly entities = new Map<string, PlayerEntity>();
  readonly projectiles = new Map<string, ProjectileVisual>();
  readonly targets = new Map<string, Mesh>();
  readonly powerups = new Map<string, PowerupVisual>();
  private boatTemplate?: Object3D;
  private cannonTemplate?: Object3D;
  private lastWind?: WindState;
  private visualTime = 0;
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
    if (wind === this.lastWind) return;
    this.lastWind = wind;
    for (const entity of this.entities.values()) entity.setWind(wind);
  }
  step(dt: number) {
    this.visualTime += dt;
    for (const entity of this.entities.values()) entity.step(dt);
    for (const visual of this.projectiles.values()) {
      const phase = Number(visual.mesh.userData.phase ?? 0);
      visual.mesh.rotation.x += dt * (4.5 + phase * 0.03);
      visual.mesh.rotation.z += dt * (3.2 + phase * 0.02);
      visual.mesh.scale.setScalar(
        1 + Math.sin(this.visualTime * 9 + phase) * 0.07,
      );
      visual.glow.position.copy(visual.mesh.position);
      visual.glow.scale.setScalar(
        1.15 + Math.sin(this.visualTime * 10 + phase) * 0.12,
      );
      (visual.glow.material as MeshBasicMaterial).opacity =
        0.12 + Math.abs(Math.sin(this.visualTime * 8 + phase)) * 0.12;
    }
    for (const mesh of this.targets.values()) {
      const phase = Number(mesh.userData.phase ?? 0);
      const baseY = Number(mesh.userData.baseY ?? mesh.position.y);
      const pulse = Math.sin(this.visualTime * 2.2 + phase);
      mesh.position.y = baseY + pulse * 0.08;
      mesh.rotation.y += dt * (0.8 + Math.abs(pulse) * 0.25);
      mesh.scale.set(1 + pulse * 0.035, 1 + pulse * 0.08, 1 + pulse * 0.035);
      const material = mesh.material as MeshStandardMaterial;
      material.emissiveIntensity = 0.45 + Math.max(0, pulse) * 0.35;
    }
    for (const visual of this.powerups.values()) {
      const phase = Number(visual.root.userData.phase ?? 0);
      const pulse = (Math.sin(this.visualTime * 4 + phase) + 1) / 2;
      const baseY = Number(
        visual.root.userData.baseY ?? visual.root.position.y,
      );
      visual.root.position.y = baseY + pulse * 0.18;
      visual.root.rotation.y += dt * 1.4;
      visual.ring.rotation.z += dt * 1.8;
      visual.halo.rotation.x += dt * 0.75;
      visual.halo.rotation.z -= dt * 1.15;
      visual.crystal.scale.setScalar(0.9 + pulse * 0.16);
      visual.glow.scale.setScalar(0.92 + pulse * 0.26);
      (visual.glow.material as MeshBasicMaterial).opacity = 0.08 + pulse * 0.14;
      (visual.crystal.material as MeshStandardMaterial).emissiveIntensity =
        1.15 + pulse * 0.85;
      (visual.ring.material as MeshBasicMaterial).opacity = 0.4 + pulse * 0.35;
      (visual.halo.material as MeshBasicMaterial).opacity = 0.2 + pulse * 0.32;
    }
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
  ) {
    const e = this.entities.get(id);
    if (e) {
      e.setVisualVelocity(p.velocityX ?? 0, p.velocityY ?? 0, p.velocityZ ?? 0);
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
    const glow = new Mesh(
      new SphereGeometry(explosive ? 0.56 : 0.42, 10, 8),
      new MeshBasicMaterial({
        color: explosive ? 0xff8a3d : 0xd8f7ff,
        transparent: true,
        opacity: 0.18,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.userData.phase =
      ((id.charCodeAt(0) + id.charCodeAt(id.length - 1) * 0.7) % 360) *
      (Math.PI / 180);
    m.castShadow = true;
    const positions = new Float32Array(10 * 3);
    const trailGeometry = new BufferGeometry();
    trailGeometry.setAttribute("position", new BufferAttribute(positions, 3));
    trailGeometry.setDrawRange(0, 0);
    const trail = new Line(
      trailGeometry,
      new MeshBasicMaterial({
        color: explosive ? 0xff8a3d : 0xb8c2c5,
        transparent: true,
        opacity: explosive ? 0.74 : 0.42,
      }),
    );
    const visual = { mesh: m, glow, trail, positions, count: 0 };
    this.projectiles.set(id, visual);
    this.scene.add(m, glow, trail);
    this.updateProjectile(id, p);
  }
  updateProjectile(id: string, p: ProjectileState) {
    const visual = this.projectiles.get(id);
    if (!visual) return;
    visual.mesh.position.set(p.x, p.y, p.z);
    visual.glow.position.set(p.x, p.y, p.z);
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
      new MeshStandardMaterial({
        color: 0xe2a24b,
        emissive: 0x5b2708,
        emissiveIntensity: 0.45,
        roughness: 0.65,
      }),
    );
    mesh.name = `EnvironmentalTarget:${id}`;
    mesh.userData.phase =
      ((id.charCodeAt(0) + id.charCodeAt(id.length - 1) * 0.7) % 360) *
      (Math.PI / 180);
    this.targets.set(id, mesh);
    this.scene.add(mesh);
    this.updateTarget(id, target);
  }
  updateTarget(id: string, target: TargetState) {
    const mesh = this.targets.get(id);
    if (!mesh) return;
    mesh.position.set(target.x, target.y, target.z);
    mesh.userData.baseY = target.y;
    mesh.visible = target.health > 0;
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
  addPowerup(id: string, powerup: PowerupState) {
    if (this.powerups.has(id)) return;
    const color = POWERUP_COLORS[powerup.kind] ?? 0xffffff;
    const root = new Group();
    const glow = new Mesh(
      new SphereGeometry(1.05, 12, 8),
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.12,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    const crystal = new Mesh(
      new OctahedronGeometry(0.62, 1),
      new MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.4,
        metalness: 0.45,
        roughness: 0.18,
      }),
    );
    const ring = new Mesh(
      new RingGeometry(0.78, 0.95, 32),
      new LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.65,
        side: DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    const halo = new Mesh(
      new TorusGeometry(1.08, 0.025, 6, 32),
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.35,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.rotation.y = Math.PI / 2;
    root.add(glow, crystal, ring, halo);
    root.userData.phase =
      ((id.charCodeAt(0) + id.charCodeAt(id.length - 1) * 0.7) % 360) *
      (Math.PI / 180);
    root.name = `PowerupDrop:${powerup.kind}:${id}`;
    root.castShadow = true;
    this.powerups.set(id, { root, crystal, glow, ring, halo });
    this.scene.add(root);
    this.updatePowerup(id, powerup);
  }
  updatePowerup(id: string, powerup: PowerupState) {
    const visual = this.powerups.get(id);
    if (!visual) return;
    visual.root.position.set(powerup.x, powerup.y, powerup.z);
    visual.root.userData.baseY = powerup.y;
  }
  removePowerup(id: string) {
    const visual = this.powerups.get(id);
    if (visual) {
      visual.crystal.geometry.dispose();
      (visual.crystal.material as MeshStandardMaterial).dispose();
      visual.glow.geometry.dispose();
      (visual.glow.material as MeshBasicMaterial).dispose();
      visual.ring.geometry.dispose();
      (visual.ring.material as MeshBasicMaterial).dispose();
      visual.halo.geometry.dispose();
      (visual.halo.material as MeshBasicMaterial).dispose();
      visual.root.removeFromParent();
    }
    this.powerups.delete(id);
  }
  removeProjectile(id: string) {
    const visual = this.projectiles.get(id);
    if (visual) {
      visual.mesh.geometry.dispose();
      (visual.mesh.material as MeshStandardMaterial).dispose();
      visual.mesh.removeFromParent();
      visual.glow.geometry.dispose();
      (visual.glow.material as MeshBasicMaterial).dispose();
      visual.glow.removeFromParent();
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
      powerups: this.powerups.size,
    };
  }
  dispose() {
    [...this.entities].forEach(([id]) => this.remove(id));
    [...this.projectiles].forEach(([id]) => this.removeProjectile(id));
    [...this.targets].forEach(([id]) => this.removeTarget(id));
    [...this.powerups].forEach(([id]) => this.removePowerup(id));
  }
}
