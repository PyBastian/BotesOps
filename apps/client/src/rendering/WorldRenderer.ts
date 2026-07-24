import {
  AmbientLight,
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PointLight,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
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
import { createSkyDome } from "./environment/SkyRenderer";
import { calculateSunDirection, createSunLight } from "./environment/SunLight";
import { disposeObject } from "./ResourceTracker";
import { sailTextureDiagnostics } from "./SailTextureCache";
import { sampleBallisticTrajectory } from "./ballisticTrajectory";
import type { GraphicsSettings } from "../profile/PlayerProfile";
import {
  buildIslandTerrainData,
  buildOuterTerrainData,
  buildShorelineRibbonData,
  generateCoastalMask,
  generateOuterCoastline,
  normalizeTerrainSettings,
  sampleIslandTerrainHeight,
  terrainRandom,
  type EnvironmentTerrainSettings,
  type GeometryData,
  type TerrainIsland,
  type TerrainPoint,
} from "./environmentTerrain";

interface ActiveEffect {
  mesh: Mesh;
  age: number;
  duration: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  spin: number;
  shape: "burst" | "ring" | "debris";
}

interface CloudInstance {
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  rotation: number;
  drift: number;
}

const DEFAULT_SKY = {
  zenithColor: "#24759a",
  horizonColor: "#9bc5c4",
  sunColor: "#ffd08a",
  sunElevation: 4,
  sunDiskDegrees: 2.2,
  sunHaloDegrees: 16,
  sunDiskStrength: 2.4,
  sunHaloStrength: 0.58,
  cloudCoverage: 0.46,
  cloudSpeed: 0.8,
  cloudScale: 1.15,
  cloudShadowStrength: 0.22,
  stormMultiplier: 1.9,
};

function appendGeometry(target: GeometryData, source: GeometryData) {
  const offset = target.positions.length / 3;
  target.positions.push(...source.positions);
  target.colors.push(...source.colors);
  target.indices.push(...source.indices.map((index) => index + offset));
}

function geometryFromData(data: GeometryData) {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(data.positions, 3),
  );
  geometry.setAttribute("color", new Float32BufferAttribute(data.colors, 3));
  geometry.setIndex(data.indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function wrap(value: number, range: number) {
  const span = range * 2;
  return ((((value + range) % span) + span) % span) - range;
}

export class WorldRenderer {
  readonly renderer: WebGLRenderer;
  readonly camera: CameraController;
  readonly entities: EntityManager;
  readonly assets = new AssetManager();
  readonly scene = new Scene();
  readonly initialAssetsReady: Promise<void>;
  private readonly firstFrameReady: Promise<void>;
  private resolveFirstFrame!: () => void;
  private rejectFirstFrame!: (error: unknown) => void;
  private firstFrameSettled = false;
  private firstFrameError: unknown;
  private readonly ocean: OceanRenderer;
  private readonly oceanConfig;
  private readonly decorations = new Group();
  private readonly localId: string;
  private readonly terrainSettings: EnvironmentTerrainSettings;
  private readonly terrainIslands: TerrainIsland[];
  private readonly coastline: TerrainPoint[];
  private readonly renderExtent: number;
  private readonly skySettings: PublicGameConfig["sky"];
  private readonly sunDirection = new Vector3();
  private readonly sunColor = new Color();
  private readonly cloudInstances: CloudInstance[] = [];
  private readonly cloudMatrix = new Matrix4();
  private readonly cloudScale = new Vector3();
  private readonly cloudPosition = new Vector3();
  private shorelineFoam!: Mesh;
  private skyDome!: Mesh;
  private cloudTop!: InstancedMesh;
  private cloudBottom!: InstancedMesh;
  private maximumCloudCount = 0;
  private readonly effects: ActiveEffect[] = [];
  private readonly effectPool: Mesh[] = [];
  private readonly impactLight: PointLight;
  private impactLightPower = 0;
  private readonly aimCursor: Mesh;
  private readonly trajectory: Line;
  private readonly trajectoryPositions: Float32Array;
  private readonly trajectoryPips: InstancedMesh;
  private readonly trajectoryEndpoint: Mesh;
  private readonly trajectoryMatrix = new Matrix4();
  private readonly trajectoryPosition = new Vector3();
  private trajectoryPointCount = 0;
  private trajectoryAnimation = 0;
  private aimCalculationElapsed = Number.POSITIVE_INFINITY;
  private lastRenderTimeMs = 0;
  private lastAimTimeMs = 0;
  private readonly state: WorldState;
  private readonly qualityIds: string[];
  private qualityIndex = 0;
  private maximumQualityIndex = 0;
  private qualityLowSeconds = 0;
  private qualityHighSeconds = 0;
  private qualityCooldownSeconds = 0;
  private qualityFps = 60;
  private qualityReason = "initial preset";
  private shadowRefreshSeconds = 0;
  private effectsEnabled = true;
  private crestFoamEnabled = true;
  private readonly crestFoamAllowed: boolean;
  private readonly shorelineFoamAllowed: boolean;
  private readonly causticsAllowed: boolean;
  private readonly maximumPixelRatio: number;
  private readonly shadowsAllowed: boolean;
  private readonly resizeObserver = new ResizeObserver(() => this.resize());
  private disposed = false;

  constructor(
    private readonly container: HTMLElement,
    localId: string,
    state: WorldState,
    private readonly publicConfig?: PublicGameConfig,
    graphicsSettings?: GraphicsSettings,
  ) {
    this.firstFrameReady = new Promise<void>((resolve, reject) => {
      this.resolveFirstFrame = resolve;
      this.rejectFirstFrame = reject;
    });
    this.state = state;
    this.localId = localId;
    this.terrainSettings = normalizeTerrainSettings(publicConfig?.environment);
    this.terrainIslands = [...state.islands].map((island) => ({
      centerX: island.centerX,
      centerZ: island.centerZ,
      radius: island.radius,
      height: island.height,
      shapeSeed: island.shapeSeed,
      vegetationSeed: island.vegetationSeed,
      vertices: [...island.vertices].map((vertex) => ({
        x: vertex.x,
        z: vertex.z,
      })),
    }));
    this.coastline = generateOuterCoastline(
      state.mapSize,
      state.mapSeed,
      this.terrainSettings,
    );
    this.renderExtent =
      state.mapSize + this.terrainSettings.boundaryCoastlineWidth * 5;
    this.skySettings = publicConfig?.sky ?? DEFAULT_SKY;
    const seaState = publicConfig?.ocean.seaStates[state.seaState];
    this.oceanConfig = createOceanConfig(
      state.oceanSeed || state.mapSeed,
      state.turbulence,
      publicConfig?.ocean.physics,
      seaState?.amplitudeMultiplier ?? 1,
      seaState?.speedMultiplier ?? 1,
    );
    let quality =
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
    this.maximumQualityIndex = Math.max(0, this.qualityIds.length - 1);
    this.maximumPixelRatio = graphicsSettings?.maxPixelRatio ?? 2;
    this.shadowsAllowed = graphicsSettings?.shadowsEnabled ?? true;
    this.crestFoamAllowed = graphicsSettings?.crestFoamEnabled ?? true;
    this.shorelineFoamAllowed = graphicsSettings?.shorelineFoamEnabled ?? true;
    this.causticsAllowed = graphicsSettings?.causticsEnabled ?? true;
    this.renderer = new WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    const context = this.renderer.getContext();
    const debugInfo = context.getExtension("WEBGL_debug_renderer_info");
    const rendererName = debugInfo
      ? String(context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
      : "";
    if (
      this.qualityIndex > 0 &&
      /swiftshader|llvmpipe|software renderer/i.test(rendererName)
    ) {
      this.qualityIndex = 0;
      this.maximumQualityIndex = 0;
      const softwareQualityId = this.qualityIds[0];
      quality = softwareQualityId
        ? publicConfig?.rendering.qualityPresets[softwareQualityId]
        : quality;
    }
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        quality?.pixelRatio ?? 2,
        this.maximumPixelRatio,
      ),
    );
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.enabled =
      (quality?.shadows ?? true) && this.shadowsAllowed;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.effectsEnabled = quality?.effects ?? true;
    this.crestFoamEnabled =
      (quality?.crestFoam ?? true) && this.crestFoamAllowed;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.domElement.className = "game-canvas";
    container.prepend(this.renderer.domElement);

    const horizon = new Color(this.skySettings.horizonColor).multiplyScalar(
      1 - state.turbulence * 0.18,
    );
    this.scene.background = horizon;
    this.camera = new CameraController(container);
    this.entities = new EntityManager(this.scene, localId, publicConfig);
    const maskResolution = Math.max(
      96,
      Math.min(256, (quality?.waterSegments ?? 96) * 2),
    );
    const coastalMask = generateCoastalMask(
      this.renderExtent,
      this.coastline,
      this.terrainIslands,
      this.terrainSettings.shallowWaterWidth,
      maskResolution,
    );
    this.ocean = new OceanRenderer(
      this.renderExtent,
      this.oceanConfig,
      quality?.waterSegments ?? 128,
      publicConfig?.ocean.visual,
      {
        coastalMask,
        caustics: (quality?.caustics ?? false) && this.causticsAllowed,
        crestFoam: this.crestFoamEnabled,
        shorelineFoam: this.shorelineFoamAllowed,
        qualityTier: this.qualityIndex,
      },
    );
    this.scene.add(this.ocean.mesh, this.decorations);
    this.buildTerrain();
    this.buildAtmosphere(
      graphicsSettings?.environmentQuality ?? "HIGH",
      this.qualityIds[this.qualityIndex] ??
        publicConfig?.rendering.defaultQuality ??
        "medium",
    );
    this.buildLighting();
    this.impactLight = new PointLight(0xffb45c, 0, 12, 2);
    this.impactLight.name = "ImpactFlashLight";
    this.scene.add(this.impactLight);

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
    const trajectorySegments = Math.max(
      12,
      Math.min(128, publicConfig?.combat.trajectorySegments ?? 48),
    );
    this.trajectoryPositions = new Float32Array(trajectorySegments * 3);
    const trajectoryGeometry = new BufferGeometry();
    trajectoryGeometry.setAttribute(
      "position",
      new BufferAttribute(this.trajectoryPositions, 3).setUsage(
        DynamicDrawUsage,
      ),
    );
    trajectoryGeometry.setDrawRange(0, 0);
    this.trajectory = new Line(
      trajectoryGeometry,
      new LineBasicMaterial({
        color: 0xd5f6ff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    this.trajectory.frustumCulled = false;
    this.trajectoryPips = new InstancedMesh(
      new SphereGeometry(0.1, 6, 4),
      new MeshBasicMaterial({
        color: 0xd5f6ff,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
      12,
    );
    this.trajectoryPips.count = 0;
    this.trajectoryPips.instanceMatrix.setUsage(DynamicDrawUsage);
    this.trajectoryEndpoint = new Mesh(
      new RingGeometry(0.26, 0.42, 18),
      new MeshBasicMaterial({
        color: 0x72f1b8,
        transparent: true,
        opacity: 0.85,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    this.trajectoryEndpoint.rotation.x = -Math.PI / 2;
    this.trajectoryEndpoint.visible = false;
    this.scene.add(
      this.trajectory,
      this.trajectoryPips,
      this.trajectoryEndpoint,
    );
    this.buildEffectPool(quality?.effects === false ? 6 : 18);

    this.initialAssetsReady = Promise.all([
      this.assets
        .loadModel("cannon")
        .then((model) => {
          if (!this.disposed) this.entities.setCannonTemplate(model);
        })
        .catch((error) => {
          if (import.meta.env.DEV)
            console.warn("[BoatOps:Assets] Cannon fallback", error);
        }),
    ]).then(() => {
      void this.loadDecorations().catch((error) => {
        if (import.meta.env.DEV)
          console.warn(
            "[BoatOps:Assets] Optional decorations unavailable",
            error,
          );
      });
    });

    this.resizeObserver.observe(container);
    this.renderer.domElement.addEventListener("wheel", this.wheel, {
      passive: true,
    });
    this.resize();
  }

  async initialize() {
    if (this.disposed) throw new Error("World renderer is disposed");
    this.resize();
    if (
      this.renderer.domElement.width <= 0 ||
      this.renderer.domElement.height <= 0
    )
      throw new Error("Gameplay viewport has zero size");
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    try {
      this.renderer.compile(this.scene, this.camera.camera);
    } catch (error) {
      console.error(
        "[BoatOps:Shaders] Scene compilation failed; using fallbacks",
        error,
      );
      this.scene.background = new Color(this.skySettings.horizonColor);
      this.skyDome.visible = false;
      this.ocean.useFallbackMaterial();
    }
  }

  waitForFirstFrame(timeoutMs = 5000) {
    if (this.firstFrameSettled)
      return this.firstFrameError
        ? Promise.reject(this.firstFrameError)
        : Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () =>
          reject(new Error("Gameplay renderer did not produce a first frame")),
        timeoutMs,
      );
      this.firstFrameReady.then(
        () => {
          window.clearTimeout(timer);
          resolve();
        },
        (error) => {
          window.clearTimeout(timer);
          reject(error);
        },
      );
    });
  }

  failFirstFrame(error: unknown) {
    if (this.firstFrameSettled) return;
    this.firstFrameSettled = true;
    this.firstFrameError = error;
    this.rejectFirstFrame(error);
  }

  private buildTerrain() {
    const terrain: GeometryData = { positions: [], colors: [], indices: [] };
    appendGeometry(
      terrain,
      buildOuterTerrainData(
        this.coastline,
        this.terrainSettings,
        this.state.mapSeed,
      ),
    );
    appendGeometry(
      terrain,
      buildIslandTerrainData(this.terrainIslands, this.terrainSettings),
    );
    const terrainMesh = new Mesh(
      geometryFromData(terrain),
      new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.94,
        metalness: 0,
      }),
    );
    terrainMesh.name = "CoastalTerrain";
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    this.decorations.add(terrainMesh);

    const foamContours = [
      this.coastline,
      ...this.terrainIslands.map((island) => island.vertices),
    ];
    this.shorelineFoam = new Mesh(
      geometryFromData(buildShorelineRibbonData(foamContours)),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    this.shorelineFoam.name = "ContourShorelineFoam";
    this.shorelineFoam.renderOrder = 2;
    this.decorations.add(this.shorelineFoam);

    const rockMatrices: Matrix4[] = [];
    for (const island of this.terrainIslands) {
      const random = terrainRandom(island.vegetationSeed);
      const count = Math.round(this.terrainSettings.rockDensity * 18);
      for (let index = 0; index < count; index++) {
        const angle = random() * Math.PI * 2;
        const distance = island.radius * (0.22 + random() * 0.53);
        const x = island.centerX + Math.cos(angle) * distance;
        const z = island.centerZ + Math.sin(angle) * distance;
        const scale = 0.42 + random() * 0.78;
        const matrix = new Matrix4().makeRotationY(random() * Math.PI);
        matrix.scale(
          new Vector3(
            scale * (0.8 + random() * 0.45),
            scale * (0.62 + random() * 0.55),
            scale * (0.8 + random() * 0.45),
          ),
        );
        matrix.setPosition(
          x,
          sampleIslandTerrainHeight(island, x, z, this.terrainSettings) +
            scale * 0.35,
          z,
        );
        rockMatrices.push(matrix);
      }
    }
    const outerRandom = terrainRandom(this.state.mapSeed ^ 0x298db);
    const outerRockCount = Math.round(this.terrainSettings.rockDensity * 28);
    for (let index = 0; index < outerRockCount; index++) {
      const coast =
        this.coastline[Math.floor(outerRandom() * this.coastline.length)]!;
      const radius = Math.hypot(coast.x, coast.z) || 1;
      const offset =
        this.terrainSettings.wetSandWidth +
        this.terrainSettings.beachWidth +
        this.terrainSettings.boundaryCoastlineWidth *
          (0.18 + outerRandom() * 0.58);
      const x = coast.x + (coast.x / radius) * offset;
      const z = coast.z + (coast.z / radius) * offset;
      const scale = 0.65 + outerRandom() * 1.25;
      const matrix = new Matrix4().makeRotationY(outerRandom() * Math.PI);
      matrix.scale(
        new Vector3(scale, scale * (0.68 + outerRandom() * 0.7), scale),
      );
      matrix.setPosition(
        x,
        this.terrainSettings.outerLandHeight * 0.48 + scale * 0.32,
        z,
      );
      rockMatrices.push(matrix);
    }
    if (rockMatrices.length) {
      const rocks = new InstancedMesh(
        new DodecahedronGeometry(1, 0),
        new MeshStandardMaterial({ color: 0x66786f, roughness: 0.97 }),
        rockMatrices.length,
      );
      rocks.name = "TerrainRocks";
      rockMatrices.forEach((matrix, index) => rocks.setMatrixAt(index, matrix));
      rocks.castShadow = true;
      rocks.receiveShadow = true;
      this.decorations.add(rocks);
    }
  }

  private buildAtmosphere(
    environmentQuality: GraphicsSettings["environmentQuality"],
    qualityId: string,
  ) {
    this.skyDome = createSkyDome(
      this.skySettings,
      this.sunDirection,
      this.sunColor,
      this.state.turbulence,
    );
    this.scene.add(this.skyDome);

    const cap =
      environmentQuality === "LOW"
        ? 16
        : environmentQuality === "MEDIUM"
          ? 30
          : 46;
    this.maximumCloudCount = cap;
    const geometry = new SphereGeometry(1, 12, 8);
    const upper = new MeshBasicMaterial({
      color: new Color(this.skySettings.sunColor).lerp(
        new Color(0xffffff),
        0.68,
      ),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const lower = new MeshBasicMaterial({
      color: new Color(this.skySettings.horizonColor).lerp(
        new Color(0x71858a),
        0.36,
      ),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    });
    this.cloudBottom = new InstancedMesh(geometry, lower, cap);
    this.cloudTop = new InstancedMesh(geometry, upper, cap);
    this.cloudBottom.name = "CloudUndersides";
    this.cloudTop.name = "SunlitCloudTops";
    this.cloudBottom.frustumCulled = false;
    this.cloudTop.frustumCulled = false;
    this.cloudBottom.instanceMatrix.setUsage(DynamicDrawUsage);
    this.cloudTop.instanceMatrix.setUsage(DynamicDrawUsage);
    const random = terrainRandom(this.state.mapSeed ^ 0x71c10d);
    const range = this.renderExtent * 0.58;
    for (let index = 0; index < cap; index++) {
      const angle = random() * Math.PI * 2;
      const distance = range * (0.28 + random() * 0.72);
      this.cloudInstances.push({
        x: Math.cos(angle) * distance,
        y: 11 + random() * 7,
        z: Math.sin(angle) * distance,
        width: (16 + random() * 22) * this.skySettings.cloudScale,
        depth: (9 + random() * 14) * this.skySettings.cloudScale,
        rotation: random() * Math.PI,
        drift: 0.72 + random() * 0.62,
      });
    }
    this.setCloudCount(qualityId);
    this.updateClouds(0);
    this.scene.add(this.cloudBottom, this.cloudTop);
  }

  private buildLighting() {
    this.sunDirection.copy(
      calculateSunDirection(this.skySettings.sunElevation),
    );
    this.sunColor.set(this.skySettings.sunColor);
    this.ocean.setSun(this.sunDirection, this.sunColor);
    this.scene.add(
      new HemisphereLight(
        new Color(this.skySettings.zenithColor),
        new Color(0x31525b),
        1.38,
      ),
      new AmbientLight(0xa7cbd2, 0.38),
    );
    this.scene.add(
      createSunLight(
        this.sunDirection,
        this.sunColor,
        this.state.turbulence,
        this.state.mapSize,
      ),
    );
  }

  private effectiveCloudCoverage() {
    return Math.min(
      0.92,
      this.skySettings.cloudCoverage *
        (1 + this.state.turbulence * (this.skySettings.stormMultiplier - 1)),
    );
  }

  private setCloudCount(qualityId: string) {
    const qualityMaximum = qualityId.toLowerCase().includes("low")
      ? 14
      : qualityId.toLowerCase().includes("high")
        ? 44
        : 28;
    const count = Math.min(
      this.maximumCloudCount,
      Math.max(
        6,
        Math.round(
          qualityMaximum * (0.55 + this.effectiveCloudCoverage() * 0.45),
        ),
      ),
    );
    this.cloudBottom.count = count;
    this.cloudTop.count = count;
  }

  private updateClouds(time: number) {
    const range = this.renderExtent * 0.58;
    const wind = this.state.wind;
    const movement =
      time * this.skySettings.cloudSpeed * Math.max(0.35, wind.gustMultiplier);
    const cameraX = this.camera.camera.position.x;
    const cameraZ = this.camera.camera.position.z;
    for (let index = 0; index < this.cloudBottom.count; index++) {
      const cloud = this.cloudInstances[index]!;
      const x =
        cameraX +
        wrap(cloud.x + wind.directionX * movement * cloud.drift, range);
      const z =
        cameraZ +
        wrap(cloud.z + wind.directionZ * movement * cloud.drift, range);
      const bob = Math.sin(time * 0.22 + cloud.rotation * 2.7) * 0.42;
      this.cloudMatrix
        .makeRotationY(cloud.rotation)
        .scale(
          this.cloudScale.set(
            cloud.width * 0.5,
            1.25 + cloud.depth * 0.035,
            cloud.depth * 0.5,
          ),
        );
      this.cloudMatrix.setPosition(this.cloudPosition.set(x, cloud.y + bob, z));
      this.cloudBottom.setMatrixAt(index, this.cloudMatrix);
      this.cloudMatrix
        .makeRotationY(cloud.rotation + 0.04)
        .scale(
          this.cloudScale.set(
            cloud.width * 0.56,
            1.55 + cloud.depth * 0.04,
            cloud.depth * 0.54,
          ),
        );
      this.cloudMatrix.setPosition(
        this.cloudPosition.set(x, cloud.y + 0.85 + bob, z),
      );
      this.cloudTop.setMatrixAt(index, this.cloudMatrix);
    }
    this.cloudBottom.instanceMatrix.needsUpdate = true;
    this.cloudTop.instanceMatrix.needsUpdate = true;
    this.ocean.setClouds(
      wind.directionX * movement * 0.005,
      wind.directionZ * movement * 0.005,
      this.effectiveCloudCoverage(),
      this.skySettings.cloudShadowStrength,
    );
  }

  private buildEffectPool(count: number) {
    for (let i = 0; i < count; i++) {
      const shape = i % 3 === 0 ? "ring" : i % 3 === 1 ? "debris" : "burst";
      const mesh = new Mesh(
        shape === "ring"
          ? new RingGeometry(0.32, 0.48, 20)
          : shape === "debris"
            ? new DodecahedronGeometry(0.16, 0)
            : new SphereGeometry(0.4, 10, 8),
        new MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: DoubleSide,
        }),
      );
      mesh.userData.effectShape = shape;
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
      console.warn("[BoatOps:Assets] Island rock unavailable", rock.reason);
    if (palm.status === "rejected" && import.meta.env.DEV)
      console.warn("[BoatOps:Assets] Island palm unavailable", palm.reason);
    if (this.disposed) return;
    for (const island of this.terrainIslands) {
      const random = terrainRandom(island.vegetationSeed ^ 0x18aef);
      const palmModel = palm.status === "fulfilled" ? palm.value : undefined;
      const treeCount = palmModel
        ? 1 + (random() < this.terrainSettings.vegetationDensity ? 1 : 0)
        : 0;
      for (let index = 0; index < treeCount; index++) {
        const tree = palmModel!.clone(true);
        const angle = random() * Math.PI * 2;
        const distance = island.radius * (0.14 + random() * 0.34);
        const x = island.centerX + Math.cos(angle) * distance;
        const z = island.centerZ + Math.sin(angle) * distance;
        tree.position.set(
          x,
          sampleIslandTerrainHeight(island, x, z, this.terrainSettings),
          z,
        );
        tree.rotation.y = random() * Math.PI * 2;
        tree.scale.multiplyScalar(0.78 + random() * 0.34);
        this.decorations.add(tree);
      }
      if (
        rock.status === "fulfilled" &&
        random() < Math.min(1, this.terrainSettings.rockDensity * 3.2)
      ) {
        const boulder = rock.value.clone(true);
        const angle = random() * Math.PI * 2;
        const distance = island.radius * (0.34 + random() * 0.36);
        const x = island.centerX + Math.cos(angle) * distance;
        const z = island.centerZ + Math.sin(angle) * distance;
        boulder.position.set(
          x,
          sampleIslandTerrainHeight(island, x, z, this.terrainSettings),
          z,
        );
        boulder.rotation.y = random() * Math.PI * 2;
        boulder.scale.multiplyScalar(0.18 + random() * 0.12);
        this.decorations.add(boulder);
      }
    }
  }

  resize = () => {
    const width = Math.floor(this.container.clientWidth);
    const height = Math.floor(this.container.clientHeight);
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height);
    this.camera.resize();
  };

  wheel = (event: WheelEvent) => this.camera.zoom(event.deltaY);

  impact(x: number, y: number, z: number, color = 0xffffff) {
    if (!this.effectsEnabled) return;
    const kind =
      color === 0xb9f7ff
        ? "water"
        : color === 0x8b6846
          ? "land"
          : color === 0xff6b22
            ? "explosion"
            : "hit";
    this.impactLight.position.set(x, y + 0.65, z);
    this.impactLight.color.setHex(
      kind === "water"
        ? 0x9feeff
        : kind === "land"
          ? 0xffb16b
          : kind === "explosion"
            ? 0xff7138
            : 0xffd38a,
    );
    this.impactLightPower = Math.max(
      this.impactLightPower,
      kind === "explosion" ? 5.5 : kind === "land" ? 2.8 : 2.2,
    );
    this.impactLight.intensity = this.impactLightPower;
    const shapes: ActiveEffect["shape"][] =
      kind === "water"
        ? ["ring", "burst", "burst"]
        : kind === "land"
          ? ["ring", "debris", "debris", "debris"]
          : kind === "explosion"
            ? ["ring", "burst", "burst", "debris", "debris"]
            : ["burst", "debris"];
    for (const [index, shape] of shapes.entries()) {
      const mesh = this.effectPool.find(
        (item) => !item.visible && item.userData.effectShape === shape,
      );
      if (!mesh) continue;
      const angle = index * 2.399 + x * 0.17 + z * 0.11;
      const outward = shape === "ring" ? 0 : 0.35 + index * 0.08;
      mesh.position.set(
        x + Math.cos(angle) * outward,
        y + (shape === "ring" ? 0.05 : 0.18),
        z + Math.sin(angle) * outward,
      );
      mesh.rotation.set(shape === "ring" ? -Math.PI / 2 : 0, angle, 0);
      mesh.scale.setScalar(shape === "ring" ? 0.55 : 0.75);
      mesh.visible = true;
      (mesh.material as MeshBasicMaterial).color.setHex(color);
      (mesh.material as MeshBasicMaterial).opacity = 1;
      this.effects.push({
        mesh,
        age: 0,
        duration: kind === "explosion" ? 1.2 : shape === "debris" ? 0.9 : 1,
        velocityX: Math.cos(angle) * outward * (kind === "explosion" ? 5 : 2.6),
        velocityY:
          shape === "ring"
            ? 0
            : (kind === "water" ? 3.8 : kind === "explosion" ? 4.5 : 2.3) +
              index * 0.3,
        velocityZ: Math.sin(angle) * outward * (kind === "explosion" ? 5 : 2.6),
        spin: 2.5 + index * 0.7,
        shape,
      });
    }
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
    dt = 1 / 60,
  ) {
    this.aimCursor.visible = true;
    this.trajectoryPips.visible = true;
    this.aimCursor.position.set(point.x, point.y + 0.12, point.z);
    this.aimCalculationElapsed += Math.min(0.1, Math.max(0, dt));
    if (this.aimCalculationElapsed < 1 / 30) return;
    this.aimCalculationElapsed = 0;
    const startedAt = performance.now();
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
    const result = sampleBallisticTrajectory(
      {
        origin: muzzle,
        velocity: {
          x: direction.x * speed + boat.velocityX * 0.35,
          y: direction.y * speed + boat.velocityY * 0.15,
          z: direction.z * speed + boat.velocityZ * 0.35,
        },
        gravity: 9.81 * definition.gravityScale,
        drag: definition.drag,
        stepSeconds: 0.08,
        maximumSegments: this.trajectoryPositions.length / 3,
        waterHeight: (x, z) =>
          sampleOceanSurface(x, z, this.state.simulationTime, this.oceanConfig)
            .height,
        obstructed: (x, y, z) =>
          this.state.islands.some(
            (island) =>
              Math.hypot(x - island.centerX, z - island.centerZ) <
                island.radius && y < island.height,
          ),
      },
      this.trajectoryPositions,
    );
    this.trajectoryPointCount = result.count;
    this.trajectory.geometry.setDrawRange(0, result.count);
    this.trajectory.geometry.getAttribute("position").needsUpdate = true;
    const trajectoryColors = {
      VALID: result.hit === "OBSTRUCTION" ? 0xff5964 : 0xd5f6ff,
      OUT_OF_RANGE: 0x788896,
      OUTSIDE_WEAPON_ARC: 0xffb347,
      RELOADING: 0x8296ff,
      OBSTRUCTED: 0xff5964,
    };
    const trajectoryColor = trajectoryColors[cursorState];
    (this.trajectory.material as LineBasicMaterial).color.setHex(
      trajectoryColor,
    );
    (this.trajectory.material as LineBasicMaterial).opacity =
      cursorState === "VALID" ? 0.5 : cursorState === "RELOADING" ? 0.16 : 0.3;
    (this.trajectoryPips.material as MeshBasicMaterial).color.setHex(
      trajectoryColor,
    );
    (this.trajectoryEndpoint.material as MeshBasicMaterial).color.setHex(
      result.hit === "WATER" && cursorState === "VALID"
        ? 0x72f1b8
        : trajectoryColor,
    );
    this.trajectoryEndpoint.position.set(
      result.endX,
      result.endY + 0.1,
      result.endZ,
    );
    this.trajectoryEndpoint.visible = result.count > 1;
    this.trajectory.visible = result.count > 1;
    this.trajectoryPips.count = Math.min(
      12,
      Math.max(0, Math.floor(result.count / 3)),
    );
    this.lastAimTimeMs = performance.now() - startedAt;
  }

  hideAim() {
    this.aimCursor.visible = false;
    this.trajectory.visible = false;
    this.trajectoryPips.visible = false;
    this.trajectoryPips.count = 0;
    this.trajectoryEndpoint.visible = false;
    this.trajectoryPointCount = 0;
  }

  private updateTrajectoryAnimation(dt: number) {
    if (this.trajectoryPointCount < 2 || !this.trajectory.visible) return;
    this.trajectoryAnimation =
      (this.trajectoryAnimation +
        dt * (this.publicConfig?.combat.trajectoryAnimationSpeed ?? 1.2)) %
      1;
    const pointMaximum = this.trajectoryPointCount - 1;
    for (let index = 0; index < this.trajectoryPips.count; index++) {
      const progress =
        (index / Math.max(1, this.trajectoryPips.count) +
          this.trajectoryAnimation) %
        1;
      const point = Math.min(pointMaximum, Math.floor(progress * pointMaximum));
      const offset = point * 3;
      const scale = 0.95 - progress * 0.48;
      this.trajectoryMatrix.makeScale(scale, scale, scale);
      this.trajectoryMatrix.setPosition(
        this.trajectoryPosition.set(
          this.trajectoryPositions[offset]!,
          this.trajectoryPositions[offset + 1]!,
          this.trajectoryPositions[offset + 2]!,
        ),
      );
      this.trajectoryPips.setMatrixAt(index, this.trajectoryMatrix);
    }
    this.trajectoryPips.instanceMatrix.needsUpdate = true;
    this.trajectoryEndpoint.scale.setScalar(
      1 + Math.sin(this.trajectoryAnimation * Math.PI * 2) * 0.08,
    );
  }

  render(dt: number, time: number) {
    const startedAt = performance.now();
    this.updateQuality(dt);
    this.entities.setWind(this.state.wind);
    this.entities.step(dt);
    this.ocean.update(time, this.state.wind.gustMultiplier);
    const local = this.state.players.get(this.localId);
    if (local?.alive) {
      this.ocean.setWake(
        local.x,
        local.z,
        local.velocityX,
        local.velocityZ,
        this.publicConfig?.boatVisual.wakeStrength ?? 1,
      );
      this.updateTrajectoryAnimation(dt);
    } else {
      this.ocean.setWake(100000, 100000, 0, 0, 0);
      this.aimCursor.visible = false;
      this.trajectory.visible = false;
      this.trajectoryPips.count = 0;
      this.trajectoryEndpoint.visible = false;
    }
    this.skyDome.position.copy(this.camera.camera.position);
    this.updateClouds(time);
    this.shorelineFoam.visible = this.shorelineFoamAllowed;
    (this.shorelineFoam.material as MeshBasicMaterial).opacity =
      0.16 + Math.sin(time * 1.3) * 0.035 + this.state.turbulence * 0.06;
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i]!;
      effect.age += dt;
      const progress = effect.age / effect.duration;
      effect.mesh.position.x += effect.velocityX * dt;
      effect.mesh.position.y += effect.velocityY * dt;
      effect.mesh.position.z += effect.velocityZ * dt;
      if (effect.shape === "ring") {
        effect.mesh.scale.setScalar(0.55 + progress * 7);
      } else if (effect.shape === "debris") {
        effect.velocityY -= 7.5 * dt;
        effect.mesh.rotation.x += effect.spin * dt;
        effect.mesh.rotation.z += effect.spin * 0.73 * dt;
        effect.mesh.scale.setScalar(Math.max(0.1, 0.9 - progress * 0.55));
      } else {
        effect.velocityY -= 3.2 * dt;
        effect.mesh.scale.set(
          0.65 + progress * 2.6,
          0.65 + progress * 4.2,
          0.65 + progress * 2.6,
        );
      }
      (effect.mesh.material as MeshBasicMaterial).opacity = Math.max(
        0,
        1 - progress,
      );
      if (progress >= 1) {
        effect.mesh.visible = false;
        this.effects.splice(i, 1);
      }
    }
    this.impactLightPower *= Math.exp(-12 * dt);
    this.impactLight.intensity = this.impactLightPower;
    if (this.renderer.shadowMap.enabled) {
      this.shadowRefreshSeconds += dt;
      if (this.shadowRefreshSeconds >= 1 / 30) {
        this.shadowRefreshSeconds %= 1 / 30;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera.camera);
    this.lastRenderTimeMs = performance.now() - startedAt;
    if (!this.firstFrameSettled) {
      this.firstFrameSettled = true;
      this.renderer.domElement.dataset.firstFrame = "true";
      this.resolveFirstFrame();
    }
  }

  private updateQuality(dt: number) {
    const settings = this.publicConfig?.rendering;
    if (!settings?.dynamicQuality || this.qualityIds.length < 2) return;
    this.qualityCooldownSeconds = Math.max(0, this.qualityCooldownSeconds - dt);
    const fps = 1 / Math.max(0.001, dt);
    this.qualityFps += (Math.min(120, fps) - this.qualityFps) * 0.06;
    if (this.qualityFps < settings.minimumAcceptableFps) {
      this.qualityLowSeconds += dt;
      this.qualityHighSeconds = 0;
    } else if (this.qualityFps >= settings.targetFps) {
      this.qualityHighSeconds += dt;
      this.qualityLowSeconds = 0;
    } else {
      this.qualityLowSeconds = 0;
      this.qualityHighSeconds = 0;
    }
    if (this.qualityCooldownSeconds > 0) return;
    const window = settings.sampleWindowSeconds ?? 2;
    if (this.qualityLowSeconds >= window && this.qualityIndex > 0) {
      this.setQuality(
        this.qualityIndex - 1,
        `${Math.round(this.qualityFps)} FPS below ${settings.minimumAcceptableFps}`,
      );
      this.qualityLowSeconds = 0;
    } else if (
      this.qualityHighSeconds >= window * 4 &&
      this.qualityIndex < this.maximumQualityIndex
    ) {
      this.setQuality(
        this.qualityIndex + 1,
        `${Math.round(this.qualityFps)} FPS sustained above ${settings.targetFps}`,
      );
      this.qualityHighSeconds = 0;
    }
  }

  private setQuality(index: number, reason: string) {
    const id = this.qualityIds[index];
    const preset = id
      ? this.publicConfig?.rendering.qualityPresets[id]
      : undefined;
    if (!preset) return;
    this.qualityIndex = index;
    this.qualityReason = reason;
    this.effectsEnabled = preset.effects;
    this.crestFoamEnabled = preset.crestFoam && this.crestFoamAllowed;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, preset.pixelRatio, this.maximumPixelRatio),
    );
    this.renderer.shadowMap.enabled = preset.shadows && this.shadowsAllowed;
    this.renderer.shadowMap.needsUpdate = this.renderer.shadowMap.enabled;
    this.ocean.setQuality(
      preset.caustics && this.causticsAllowed,
      this.crestFoamEnabled,
      this.shorelineFoamAllowed,
      this.qualityIndex,
      preset.waterSegments,
    );
    this.setCloudCount(id ?? "medium");
    this.qualityCooldownSeconds =
      this.publicConfig?.rendering.qualityCooldownSeconds ?? 5;
  }

  diagnostics() {
    const progress = this.assets.progress();
    return {
      ...progress,
      ...this.entities.diagnostics(),
      ...sailTextureDiagnostics(),
      triangles: this.renderer.info.render.triangles,
      calls: this.renderer.info.render.calls,
      textures: this.renderer.info.memory.textures,
      geometries: this.renderer.info.memory.geometries,
      renderMs: this.lastRenderTimeMs,
      aimMs: this.lastAimTimeMs,
      effects: `${this.effects.length}/${this.effectPool.length}`,
      clouds: `${this.cloudTop.count}/${this.maximumCloudCount}`,
      quality: this.qualityIds[this.qualityIndex] ?? "default",
      qualityReason: this.qualityReason,
      qualityFps: Math.round(this.qualityFps),
      shadows: this.renderer.shadowMap.enabled,
    };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener("wheel", this.wheel);
    this.entities.dispose();
    this.aimCursor.geometry.dispose();
    (this.aimCursor.material as MeshBasicMaterial).dispose();
    this.trajectory.geometry.dispose();
    (this.trajectory.material as LineBasicMaterial).dispose();
    this.trajectoryPips.geometry.dispose();
    (this.trajectoryPips.material as MeshBasicMaterial).dispose();
    this.trajectoryEndpoint.geometry.dispose();
    (this.trajectoryEndpoint.material as MeshBasicMaterial).dispose();
    this.ocean.dispose();
    disposeObject(this.scene);
    this.assets.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
