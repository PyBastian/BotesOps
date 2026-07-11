import {
  AmbientLight,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Line,
  LineDashedMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  Scene,
  Shape,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import {
  BASIC_CANNON,
  PROJECTILES,
  boatLocalDirection,
  boatLocalToWorld,
  createOceanConfig,
  sampleOceanSurface,
  type AmmoId,
  type PlayerState,
  type WorldState,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { AssetManager } from "../assets/AssetManager";
import { CameraController } from "./CameraController";
import { EntityManager } from "./EntityManager";
import { OceanRenderer } from "./naval/OceanRenderer";
import { disposeObject } from "./ResourceTracker";
import type { GraphicsSettings } from "../profile/PlayerProfile";

interface ActiveEffect {
  mesh: Mesh;
  age: number;
}

function islandRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value ^ (value >>> 15), 1 | value) + 0x6d2b79f5) | 0;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export class WorldRenderer {
  readonly renderer: WebGLRenderer;
  readonly camera: CameraController;
  readonly entities: EntityManager;
  readonly assets = new AssetManager();
  readonly scene = new Scene();
  readonly initialAssetsReady: Promise<void>;
  private readonly ocean: OceanRenderer;
  private readonly oceanConfig;
  private readonly decorations = new Group();
  private readonly shorelineFoam: Mesh[] = [];
  private readonly effects: ActiveEffect[] = [];
  private readonly effectPool: Mesh[] = [];
  private readonly aimCursor: Mesh;
  private readonly trajectory: Line;
  private readonly state: WorldState;
  private readonly qualityIds: string[];
  private qualityIndex = 0;
  private qualityLowSeconds = 0;
  private qualityHighSeconds = 0;
  private qualityCooldownSeconds = 0;
  private effectsEnabled = true;
  private crestFoamEnabled = true;
  private readonly maximumPixelRatio: number;
  private readonly shadowsAllowed: boolean;

  constructor(
    private readonly container: HTMLElement,
    localId: string,
    state: WorldState,
    private readonly publicConfig?: PublicGameConfig,
    graphicsSettings?: GraphicsSettings,
  ) {
    this.state = state;
    const seaState = publicConfig?.ocean.seaStates[state.seaState];
    this.oceanConfig = createOceanConfig(
      state.oceanSeed || state.mapSeed,
      state.turbulence,
      publicConfig?.ocean.physics,
      seaState?.amplitudeMultiplier ?? 1,
      seaState?.speedMultiplier ?? 1,
    );
    const quality =
      publicConfig?.rendering.qualityPresets[
        publicConfig.rendering.defaultQuality
      ];
    this.qualityIds = publicConfig
      ? Object.keys(publicConfig.rendering.qualityPresets)
      : [];
    this.qualityIndex = Math.max(
      0,
      this.qualityIds.indexOf(publicConfig?.rendering.defaultQuality ?? ""),
    );
    this.maximumPixelRatio = graphicsSettings?.maxPixelRatio ?? 2;
    this.shadowsAllowed = graphicsSettings?.shadowsEnabled ?? true;
    this.renderer = new WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        quality?.pixelRatio ?? 2,
        this.maximumPixelRatio,
      ),
    );
    this.renderer.outputColorSpace = "srgb";
    this.renderer.toneMapping = 4;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled =
      (quality?.shadows ?? true) && this.shadowsAllowed;
    this.effectsEnabled = quality?.effects ?? true;
    this.crestFoamEnabled = quality?.crestFoam ?? true;
    this.renderer.shadowMap.type = 1;
    this.renderer.domElement.className = "game-canvas";
    container.prepend(this.renderer.domElement);

    const sky =
      state.turbulence >= 0.85
        ? 0x07131e
        : state.turbulence >= 0.6
          ? 0x102633
          : state.turbulence >= 0.3
            ? 0x1c3440
            : 0x324a52;
    this.scene.background = new Color(sky);
    this.scene.fog = new Fog(
      sky,
      state.mapSize * (0.2 + (1 - state.turbulence) * 0.12),
      state.mapSize * (0.62 + (1 - state.turbulence) * 0.24),
    );
    this.camera = new CameraController(container);
    this.entities = new EntityManager(this.scene, localId);
    this.ocean = new OceanRenderer(
      state.mapSize,
      this.oceanConfig,
      quality?.waterSegments ?? 128,
      publicConfig?.ocean.visual,
    );
    this.scene.add(this.ocean.mesh, this.decorations);
    this.scene.add(new HemisphereLight(0xa7cbd4, 0x151923, 1.15));
    this.scene.add(new AmbientLight(0x7499a6, 0.32));
    const sun = new DirectionalLight(0xd8e4dc, 1.8);
    sun.position.set(-70, 110, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -120;
    sun.shadow.camera.right = 120;
    sun.shadow.camera.top = 120;
    sun.shadow.camera.bottom = -120;
    this.scene.add(sun);

    this.aimCursor = new Mesh(
      new RingGeometry(0.55, 0.75, 24),
      new MeshBasicMaterial({
        color: 0x72f1b8,
        transparent: true,
        opacity: 0.9,
        side: DoubleSide,
      }),
    );
    this.aimCursor.rotation.x = -Math.PI / 2;
    this.scene.add(this.aimCursor);
    this.trajectory = new Line(
      new BufferGeometry(),
      new LineDashedMaterial({
        color: 0xd5f6ff,
        dashSize: 1,
        gapSize: 0.7,
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.scene.add(this.trajectory);
    this.buildIslands(state);
    this.buildBoundary(state.mapSize);
    this.buildEffectPool(quality?.effects === false ? 6 : 18);

    this.initialAssetsReady = Promise.all([
      this.assets
        .loadModel("boat-speed-a")
        .then((model) => this.entities.setBoatTemplate(model))
        .catch((error) => {
          if (import.meta.env.DEV) console.warn(error);
        }),
      this.assets
        .loadModel("cannon")
        .then((model) => this.entities.setCannonTemplate(model))
        .catch((error) => {
          if (import.meta.env.DEV) console.warn(error);
        }),
    ]).then(() => {
      void this.loadDecorations();
    });

    window.addEventListener("resize", this.resize);
    this.renderer.domElement.addEventListener("wheel", this.wheel, {
      passive: true,
    });
    this.resize();
  }

  private buildIslands(state: WorldState) {
    const rockMatrices: Matrix4[] = [];
    for (const island of state.islands) {
      const shape = new Shape();
      island.vertices.forEach((vertex, index) => {
        const x = vertex.x - island.centerX;
        const z = vertex.z - island.centerZ;
        if (index === 0) shape.moveTo(x, z);
        else shape.lineTo(x, z);
      });
      shape.closePath();
      const sand = new Mesh(
        new ExtrudeGeometry(shape, {
          depth: 0.28,
          bevelEnabled: true,
          bevelSize: 0.55,
          bevelThickness: 0.12,
          steps: 1,
        }),
        new MeshStandardMaterial({ color: 0x75664f, roughness: 0.94 }),
      );
      sand.rotation.x = Math.PI / 2;
      sand.position.set(island.centerX, 0.1, island.centerZ);
      sand.castShadow = false;
      sand.receiveShadow = true;
      this.decorations.add(sand);

      const hill = new Shape();
      island.vertices.forEach((vertex, index) => {
        const x = (vertex.x - island.centerX) * 0.84;
        const z = (vertex.z - island.centerZ) * 0.84;
        if (index === 0) hill.moveTo(x, z);
        else hill.lineTo(x, z);
      });
      hill.closePath();
      const land = new Mesh(
        new ExtrudeGeometry(hill, {
          depth: island.height,
          bevelEnabled: true,
          bevelSize: 0.35,
          bevelThickness: 0.15,
          steps: 1,
        }),
        new MeshStandardMaterial({ color: 0x344c3d, roughness: 0.92 }),
      );
      land.rotation.x = Math.PI / 2;
      land.position.set(island.centerX, island.height + 0.22, island.centerZ);
      land.castShadow = true;
      land.receiveShadow = true;
      this.decorations.add(land);
      const foam = new Mesh(
        new RingGeometry(island.radius * 0.82, island.radius * 1.04, 48),
        new MeshBasicMaterial({
          color: 0xd8f4e6,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
        }),
      );
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(island.centerX, 0.16, island.centerZ);
      this.decorations.add(foam);
      this.shorelineFoam.push(foam);

      const random = islandRandom(island.vegetationSeed);
      for (let i = 0; i < 5; i++) {
        const angle = random() * Math.PI * 2;
        const distance = island.radius * (0.22 + random() * 0.55);
        const matrix = new Matrix4().makeScale(
          0.8 + random() * 0.6,
          0.6 + random() * 0.7,
          0.8 + random() * 0.6,
        );
        matrix.setPosition(
          island.centerX + Math.cos(angle) * distance,
          island.height + 0.38,
          island.centerZ + Math.sin(angle) * distance,
        );
        matrix.multiply(new Matrix4().makeRotationY(random() * Math.PI));
        rockMatrices.push(matrix);
      }
    }
    if (rockMatrices.length) {
      const rocks = new InstancedMesh(
        new DodecahedronGeometry(1, 0),
        new MeshStandardMaterial({ color: 0x4b5553, roughness: 0.96 }),
        rockMatrices.length,
      );
      rockMatrices.forEach((matrix, index) => rocks.setMatrixAt(index, matrix));
      rocks.castShadow = true;
      rocks.receiveShadow = true;
      this.decorations.add(rocks);
    }
  }

  private buildBoundary(size: number) {
    const markers = [new Group(), new Group()];
    const red = new MeshStandardMaterial({
      color: 0xdb5d4d,
      emissive: 0x260b09,
      roughness: 0.44,
    });
    const gold = new MeshStandardMaterial({
      color: 0xd9ae54,
      emissive: 0x2a1c05,
      roughness: 0.44,
    });
    const redMesh = new InstancedMesh(
      new CylinderGeometry(0.25, 0.38, 0.75, 8),
      red,
      20,
    );
    const goldMesh = new InstancedMesh(
      new CylinderGeometry(0.25, 0.38, 0.75, 8),
      gold,
      20,
    );
    const half = size / 2;
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const matrix = new Matrix4().makeTranslation(
        Math.cos(angle) * half,
        0.38,
        Math.sin(angle) * half,
      );
      (i % 2 ? goldMesh : redMesh).setMatrixAt(Math.floor(i / 2), matrix);
    }
    redMesh.castShadow = false;
    goldMesh.castShadow = false;
    markers[0]!.add(redMesh);
    markers[1]!.add(goldMesh);
    this.decorations.add(...markers);
  }

  private buildEffectPool(count: number) {
    for (let i = 0; i < count; i++) {
      const mesh = new Mesh(
        new SphereGeometry(0.4, 10, 8),
        new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
        }),
      );
      mesh.visible = false;
      this.effectPool.push(mesh);
      this.scene.add(mesh);
    }
  }

  private async loadDecorations() {
    const [rock, palm] = await Promise.allSettled([
      this.assets.loadModel("island-rock"),
      this.assets.loadModel("island-palm"),
    ]);
    if (rock.status === "rejected" && import.meta.env.DEV)
      console.warn(rock.reason);
    if (palm.status === "rejected" && import.meta.env.DEV)
      console.warn(palm.reason);
    for (const island of this.state.islands) {
      if (palm.status === "fulfilled") {
        const tree = palm.value.clone(true);
        tree.position.set(
          island.centerX - island.radius * 0.18,
          island.height + 0.18,
          island.centerZ,
        );
        tree.rotation.y = island.vegetationSeed % 6;
        tree.scale.multiplyScalar(0.7 + (island.vegetationSeed % 4) * 0.06);
        this.decorations.add(tree);
      }
      if (rock.status === "fulfilled") {
        const boulder = rock.value.clone(true);
        boulder.position.set(
          island.centerX + island.radius * 0.28,
          island.height + 0.16,
          island.centerZ - island.radius * 0.2,
        );
        boulder.scale.multiplyScalar(0.25);
        this.decorations.add(boulder);
      }
    }
  }

  resize = () => {
    this.renderer.setSize(
      this.container.clientWidth,
      this.container.clientHeight,
    );
    this.camera.resize();
  };

  wheel = (event: WheelEvent) => this.camera.zoom(event.deltaY);

  impact(x: number, y: number, z: number, color = 0xffffff) {
    if (!this.effectsEnabled) return;
    const mesh = this.effectPool.find((item) => !item.visible);
    if (!mesh) return;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.6);
    mesh.visible = true;
    (mesh.material as MeshBasicMaterial).color.setHex(color);
    (mesh.material as MeshBasicMaterial).opacity = 1;
    this.effects.push({ mesh, age: 0 });
  }

  updateAim(
    point: { x: number; y: number; z: number },
    cursorState:
      | "VALID"
      | "OUT_OF_RANGE"
      | "OUTSIDE_WEAPON_ARC"
      | "RELOADING"
      | "OBSTRUCTED",
    boat: PlayerState,
    charge: number,
  ) {
    this.aimCursor.position.set(point.x, point.y + 0.12, point.z);
    const colors = {
      VALID: 0x72f1b8,
      OUT_OF_RANGE: 0x788896,
      OUTSIDE_WEAPON_ARC: 0xffb347,
      RELOADING: 0x8296ff,
      OBSTRUCTED: 0xff5964,
    };
    (this.aimCursor.material as MeshBasicMaterial).color.setHex(
      colors[cursorState],
    );
    const definition =
      this.publicConfig?.ammunition.definitions[boat.ammoId] ??
      PROJECTILES[boat.ammoId as AmmoId];
    const weapon =
      this.publicConfig?.weapons.definitions[boat.weaponDefinitionId] ??
      BASIC_CANNON;
    const speed =
      weapon.minimumMuzzleSpeed +
      (weapon.maximumMuzzleSpeed - weapon.minimumMuzzleSpeed) * charge;
    const pitch = boat.cannonPitch;
    const pose = {
      x: boat.x,
      y: boat.y,
      z: boat.z,
      yaw: boat.rotationY,
      pitch: boat.pitch,
      roll: boat.roll,
    };
    const localDirection = {
      x: Math.sin(boat.cannonYaw) * Math.cos(pitch),
      y: Math.sin(pitch),
      z: Math.cos(boat.cannonYaw) * Math.cos(pitch),
    };
    const direction = boatLocalDirection(pose, localDirection);
    const muzzle = boatLocalToWorld(pose, {
      x: localDirection.x * 2,
      y: 1.2 + localDirection.y * 1.4,
      z: localDirection.z * 2,
    });
    const points: Vector3[] = [];
    const vx = direction.x * speed;
    const vz = direction.z * speed;
    let x = muzzle.x;
    let y = muzzle.y;
    let z = muzzle.z;
    let vy = direction.y * speed;
    for (let i = 0; i < 45; i++) {
      points.push(new Vector3(x, y, z));
      const dt = 0.08;
      x += vx * dt;
      y += vy * dt;
      z += vz * dt;
      vy -= 9.81 * definition.gravityScale * dt;
      const water = sampleOceanSurface(
        x,
        z,
        this.state.simulationTime,
        this.oceanConfig,
      ).height;
      if (
        y <= water ||
        this.state.islands.some(
          (island) =>
            Math.hypot(x - island.centerX, z - island.centerZ) <
              island.radius && y < island.height,
        )
      )
        break;
    }
    this.trajectory.geometry.dispose();
    this.trajectory.geometry = new BufferGeometry().setFromPoints(points);
    this.trajectory.computeLineDistances();
  }

  render(dt: number, time: number) {
    this.updateQuality(dt);
    this.entities.setWind(this.state.wind);
    this.entities.step(dt);
    this.ocean.update(time);
    this.shorelineFoam.forEach((foam, index) => {
      foam.visible = this.crestFoamEnabled;
      foam.rotation.z = time * (0.012 + index * 0.002);
      (foam.material as MeshBasicMaterial).opacity =
        0.14 +
        Math.sin(time * 1.3 + index) * 0.035 +
        this.state.turbulence * 0.06;
    });
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i]!;
      effect.age += dt;
      effect.mesh.scale.setScalar(0.6 + effect.age * 5);
      (effect.mesh.material as MeshBasicMaterial).opacity = 1 - effect.age;
      if (effect.age >= 1) {
        effect.mesh.visible = false;
        this.effects.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camera.camera);
  }

  private updateQuality(dt: number) {
    const settings = this.publicConfig?.rendering;
    if (!settings?.dynamicQuality || this.qualityIds.length < 2) return;
    this.qualityCooldownSeconds = Math.max(0, this.qualityCooldownSeconds - dt);
    const fps = 1 / Math.max(0.001, dt);
    if (fps < settings.minimumAcceptableFps) {
      this.qualityLowSeconds += dt;
      this.qualityHighSeconds = 0;
    } else if (fps >= settings.targetFps) {
      this.qualityHighSeconds += dt;
      this.qualityLowSeconds = 0;
    } else {
      this.qualityLowSeconds = 0;
      this.qualityHighSeconds = 0;
    }
    if (this.qualityCooldownSeconds > 0) return;
    const window = settings.sampleWindowSeconds ?? 2;
    if (this.qualityLowSeconds >= window && this.qualityIndex > 0) {
      this.setQuality(this.qualityIndex - 1);
      this.qualityLowSeconds = 0;
    } else if (
      this.qualityHighSeconds >= window &&
      this.qualityIndex < this.qualityIds.length - 1
    ) {
      this.setQuality(this.qualityIndex + 1);
      this.qualityHighSeconds = 0;
    }
  }

  private setQuality(index: number) {
    const id = this.qualityIds[index];
    const preset = id
      ? this.publicConfig?.rendering.qualityPresets[id]
      : undefined;
    if (!preset) return;
    this.qualityIndex = index;
    this.effectsEnabled = preset.effects;
    this.crestFoamEnabled = preset.crestFoam;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, preset.pixelRatio, this.maximumPixelRatio),
    );
    this.renderer.shadowMap.enabled = preset.shadows && this.shadowsAllowed;
    this.qualityCooldownSeconds =
      this.publicConfig?.rendering.qualityCooldownSeconds ?? 5;
  }

  diagnostics() {
    const progress = this.assets.progress();
    return {
      ...progress,
      triangles: this.renderer.info.render.triangles,
      calls: this.renderer.info.render.calls,
      textures: this.renderer.info.memory.textures,
      geometries: this.renderer.info.memory.geometries,
      effects: `${this.effects.length}/${this.effectPool.length}`,
      shadows: this.renderer.shadowMap.enabled,
    };
  }

  dispose() {
    window.removeEventListener("resize", this.resize);
    this.renderer.domElement.removeEventListener("wheel", this.wheel);
    this.entities.dispose();
    this.aimCursor.geometry.dispose();
    (this.aimCursor.material as MeshBasicMaterial).dispose();
    this.trajectory.geometry.dispose();
    (this.trajectory.material as LineDashedMaterial).dispose();
    this.ocean.dispose();
    disposeObject(this.scene);
    this.assets.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
