import {
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
} from "three";
import type { OceanConfig } from "@game/protocol";
import type { CoastalMaskData } from "../environmentTerrain";

export interface OceanVisualOptions {
  deepColor?: string;
  shallowColor?: string;
  horizonColor?: string;
  absorption?: number;
  transparency?: number;
  fresnelStrength?: number;
  refractionStrength?: number;
  sunReflection?: number;
  crestFoam?: number;
  shorelineFoam?: number;
  causticIntensity?: number;
  seabedDepth?: number;
  seabedShallowColor?: string;
  seabedDeepColor?: string;
}

export interface OceanEnvironmentOptions {
  coastalMask?: CoastalMaskData;
  caustics?: boolean;
  crestFoam?: boolean;
  shorelineFoam?: boolean;
}

const waveFallback = {
  directionX: 1,
  directionZ: 0,
  amplitude: 0,
  wavelength: 1,
  speed: 0,
  phase: 0,
};

function waves(config: OceanConfig) {
  const active = config.components.slice(0, 6);
  return {
    active,
    padded: Array.from(
      { length: 6 },
      (_, index) => active[index] ?? waveFallback,
    ),
  };
}

export class OceanRenderer {
  readonly mesh: Mesh;
  readonly seabed: Mesh;
  private readonly material: ShaderMaterial;
  private fallbackMaterial?: MeshStandardMaterial;
  private readonly maskTexture: DataTexture;
  private readonly causticIntensity: number;
  private readonly crestFoamIntensity: number;
  private readonly shorelineFoamIntensity: number;

  constructor(
    size: number,
    config: OceanConfig,
    segments = 128,
    visual: OceanVisualOptions = {},
    environment: OceanEnvironmentOptions = {},
  ) {
    const { active, padded } = waves(config);
    const mask = environment.coastalMask;
    const maskData = mask?.data ?? new Uint8Array([0, 0, 0, 255]);
    this.maskTexture = new DataTexture(
      maskData,
      mask?.resolution ?? 1,
      mask?.resolution ?? 1,
      RGBAFormat,
      UnsignedByteType,
    );
    this.maskTexture.minFilter = LinearFilter;
    this.maskTexture.magFilter = LinearFilter;
    this.maskTexture.wrapS = ClampToEdgeWrapping;
    this.maskTexture.wrapT = ClampToEdgeWrapping;
    this.maskTexture.needsUpdate = true;
    const extent = mask?.extent ?? size;
    const seabedDepth = visual.seabedDepth ?? 7;
    this.causticIntensity = visual.causticIntensity ?? 0.34;
    this.crestFoamIntensity = visual.crestFoam ?? 0.7;
    this.shorelineFoamIntensity = visual.shorelineFoam ?? 0.74;
    this.material = new ShaderMaterial({
      transparent: false,
      uniforms: {
        uTime: { value: 0 },
        uTurbulence: { value: config.turbulence },
        uDeep: { value: new Color(visual.deepColor ?? 0x063c55) },
        uShallow: { value: new Color(visual.shallowColor ?? 0x16a6b6) },
        uHorizon: { value: new Color(visual.horizonColor ?? 0x72bdc8) },
        uSeabedShallow: {
          value: new Color(visual.seabedShallowColor ?? 0xb8aa84),
        },
        uSeabedDeep: {
          value: new Color(visual.seabedDeepColor ?? 0x263d42),
        },
        uSun: { value: new Vector3(-0.45, 0.82, 0.32).normalize() },
        uSunColor: { value: new Color(0xffe6b0) },
        uAbsorption: { value: visual.absorption ?? 0.38 },
        uTransparency: { value: visual.transparency ?? 0.42 },
        uFresnelStrength: { value: visual.fresnelStrength ?? 0.72 },
        uRefractionStrength: { value: visual.refractionStrength ?? 0.08 },
        uSunReflection: { value: visual.sunReflection ?? 0.82 },
        uCrestFoam: {
          value: environment.crestFoam === false ? 0 : this.crestFoamIntensity,
        },
        uShorelineFoam: {
          value:
            environment.shorelineFoam === false
              ? 0
              : this.shorelineFoamIntensity,
        },
        uCausticIntensity: {
          value: environment.caustics === false ? 0 : this.causticIntensity,
        },
        uSeabedDepth: { value: seabedDepth },
        uMapExtent: { value: extent },
        uCoastalMask: { value: this.maskTexture },
        uHasCoastalMask: { value: mask ? 1 : 0 },
        uWakePosition: { value: new Vector2(100000, 100000) },
        uWakeDirection: { value: new Vector2(0, 1) },
        uWakeStrength: { value: 0 },
        uCloudOffset: { value: new Vector2() },
        uCloudCoverage: { value: 0.32 },
        uCloudShadowStrength: { value: 0.12 },
        uCount: { value: active.length },
        uDir: {
          value: padded.map(
            (wave) => new Vector2(wave.directionX, wave.directionZ),
          ),
        },
        uAmp: { value: padded.map((wave) => wave.amplitude) },
        uWave: { value: padded.map((wave) => wave.wavelength) },
        uSpeed: { value: padded.map((wave) => wave.speed) },
        uPhase: { value: padded.map((wave) => wave.phase) },
      },
      vertexShader: `
        uniform float uTime;
        uniform int uCount;
        uniform vec2 uDir[6];
        uniform float uAmp[6], uWave[6], uSpeed[6], uPhase[6];
        varying float vHeight;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main() {
          vec3 point = position;
          float height = 0.0;
          vec2 gradient = vec2(0.0);
          for (int index = 0; index < 6; index++) {
            if (index >= uCount) break;
            float waveNumber = 6.283185 / uWave[index];
            float phase = waveNumber * dot(uDir[index], point.xy) - uSpeed[index] * uTime + uPhase[index];
            height += uAmp[index] * sin(phase);
            gradient += uDir[index] * waveNumber * uAmp[index] * cos(phase);
          }
          point.z = height;
          vec4 world = modelMatrix * vec4(point, 1.0);
          vWorldPosition = world.xyz;
          vHeight = height;
          vNormal = normalize(mat3(modelMatrix) * vec3(-gradient.x, -gradient.y, 1.0));
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform float uTime, uTurbulence, uAbsorption, uTransparency;
        uniform float uFresnelStrength, uRefractionStrength, uSunReflection;
        uniform float uCrestFoam, uShorelineFoam, uCausticIntensity, uSeabedDepth;
        uniform float uMapExtent, uHasCoastalMask, uWakeStrength;
        uniform float uCloudCoverage, uCloudShadowStrength;
        uniform vec2 uWakePosition, uWakeDirection, uCloudOffset;
        uniform sampler2D uCoastalMask;
        uniform vec3 uDeep, uShallow, uHorizon, uSeabedShallow, uSeabedDeep;
        uniform vec3 uSun, uSunColor;
        varying float vHeight;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;

        float oceanNoise(vec2 point) {
          return sin(dot(point, vec2(0.075, 0.018)) + uTime * 0.18) +
            sin(dot(point, vec2(-0.021, 0.062)) - uTime * 0.13);
        }

        void main() {
          vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
          vec2 worldUv = vWorldPosition.xz;
          float medium = oceanNoise(worldUv);
          float detail = sin(dot(worldUv, vec2(0.21, -0.14)) + uTime * 0.42) +
            sin(dot(worldUv, vec2(-0.17, -0.25)) - uTime * 0.34);
          vec3 normal = normalize(vNormal + vec3(medium * 0.055 + detail * 0.018, 0.0, medium * 0.04));
          vec2 maskUv = worldUv / uMapExtent + 0.5;
          vec2 refractedUv = clamp(
            maskUv + normal.xz * uRefractionStrength / max(32.0, uMapExtent),
            vec2(0.001),
            vec2(0.999)
          );
          vec4 coastal = texture2D(uCoastalMask, refractedUv);
          float shallow = coastal.r * uHasCoastalMask;
          float shoreline = coastal.g * uHasCoastalMask;
          float land = coastal.b * uHasCoastalMask;
          float depth = mix(uSeabedDepth, 0.55, shallow);
          float absorption = 1.0 - exp(-max(0.001, uAbsorption) * depth * 0.32);
          vec3 water = mix(uShallow, uDeep, absorption);
          water = mix(water, uShallow, shallow * 0.78);

          float sedimentNoise = 0.5 + 0.5 * sin(worldUv.x * 0.11 + sin(worldUv.y * 0.07)) *
            sin(worldUv.y * 0.09 - sin(worldUv.x * 0.05));
          vec3 seabed = mix(uSeabedDeep, uSeabedShallow, shallow * (0.82 + sedimentNoise * 0.18));
          float causticA = sin((worldUv.x + medium * 0.8) * 0.8 + uTime * 0.7);
          float causticB = sin((worldUv.y - medium * 0.6) * 0.74 - uTime * 0.55);
          float caustics = pow(max(0.0, causticA * causticB), 3.0) * shallow * uCausticIntensity;
          seabed += uSunColor * caustics;
          float seabedVisibility = shallow * clamp(uTransparency, 0.0, 0.92) * (1.0 - land);
          water = mix(water, seabed, seabedVisibility);

          float sunAmount = max(dot(normal, normalize(uSun)), 0.0);
          vec3 halfVector = normalize(normalize(uSun) + viewDirection);
          float specular = pow(max(dot(reflect(-normalize(uSun), normal), viewDirection), 0.0), 52.0) * uSunReflection;
          float waveHighlight = pow(max(dot(normal, halfVector), 0.0), 46.0) * uSunReflection * 0.28;
          float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0) * uFresnelStrength;
          float crest = smoothstep(0.38, 0.92, vHeight) * smoothstep(0.22, 0.7, 1.0 - normal.y) * uTurbulence * uCrestFoam;
          float shoreFoam = shoreline * (0.72 + 0.28 * sin(uTime * 2.1 + worldUv.x * 0.45 + worldUv.y * 0.37)) * uShorelineFoam;

          vec2 wakeDelta = worldUv - uWakePosition;
          float wakeAlong = dot(wakeDelta, uWakeDirection);
          float wakeSide = dot(wakeDelta, vec2(uWakeDirection.y, -uWakeDirection.x));
          float wakeLength = smoothstep(-18.0, -0.3, wakeAlong) * (1.0 - smoothstep(-0.3, 0.7, wakeAlong));
          float wakeArms = exp(-abs(abs(wakeSide) - max(0.0, -wakeAlong) * 0.24) * 1.8);
          float stern = exp(-dot(wakeDelta, wakeDelta) * 0.7);
          float wake = (wakeArms * wakeLength + stern) * uWakeStrength;

          vec2 cloudUv = worldUv * 0.009 + uCloudOffset;
          float cloudPattern = 0.5 + 0.25 * sin(cloudUv.x * 3.1 + sin(cloudUv.y * 1.7)) +
            0.25 * sin(cloudUv.y * 2.3 - sin(cloudUv.x * 1.2));
          float cloudShadow = smoothstep(1.0 - uCloudCoverage, 1.0, cloudPattern) * uCloudShadowStrength;
          water *= 1.0 - cloudShadow;

          float horizon = smoothstep(uMapExtent * 0.24, uMapExtent * 0.7, distance(cameraPosition, vWorldPosition));
          vec3 color = mix(water, uHorizon, horizon * 0.56);
          color += uSunColor * (specular + waveHighlight + sunAmount * 0.025);
          color += vec3(fresnel * 0.18 + crest + shoreFoam + wake);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
      side: DoubleSide,
    });
    const geometry = new PlaneGeometry(extent, extent, segments, segments);
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.name = "OceanSurface";
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;

    this.seabed = new Mesh(
      new PlaneGeometry(
        extent,
        extent,
        Math.min(48, segments),
        Math.min(48, segments),
      ),
      new MeshStandardMaterial({
        color: visual.seabedDeepColor ?? 0x263d42,
        roughness: 1,
        metalness: 0,
      }),
    );
    this.seabed.name = "OceanSeabed";
    this.seabed.position.z = -seabedDepth;
    this.seabed.receiveShadow = true;
    this.mesh.add(this.seabed);
  }

  setConfig(config: OceanConfig) {
    const { active, padded } = waves(config);
    this.material.uniforms.uTurbulence!.value = config.turbulence;
    this.material.uniforms.uCount!.value = active.length;
    const directions = this.material.uniforms.uDir!.value as Vector2[];
    for (let index = 0; index < padded.length; index++) {
      const wave = padded[index]!;
      directions[index]!.set(wave.directionX, wave.directionZ);
    }
    this.material.uniforms.uAmp!.value = padded.map((wave) => wave.amplitude);
    this.material.uniforms.uWave!.value = padded.map((wave) => wave.wavelength);
    this.material.uniforms.uSpeed!.value = padded.map((wave) => wave.speed);
    this.material.uniforms.uPhase!.value = padded.map((wave) => wave.phase);
  }

  setSun(direction: Vector3, color: Color) {
    (this.material.uniforms.uSun!.value as Vector3).copy(direction).normalize();
    (this.material.uniforms.uSunColor!.value as Color).copy(color);
  }

  setWake(
    x: number,
    z: number,
    velocityX: number,
    velocityZ: number,
    strength = 1,
  ) {
    const speed = Math.hypot(velocityX, velocityZ);
    (this.material.uniforms.uWakePosition!.value as Vector2).set(x, z);
    if (speed > 0.05)
      (this.material.uniforms.uWakeDirection!.value as Vector2).set(
        velocityX / speed,
        velocityZ / speed,
      );
    this.material.uniforms.uWakeStrength!.value = Math.min(
      0.7,
      speed * 0.018 * strength,
    );
  }

  setClouds(x: number, z: number, coverage: number, shadowStrength: number) {
    (this.material.uniforms.uCloudOffset!.value as Vector2).set(x, z);
    this.material.uniforms.uCloudCoverage!.value = Math.max(
      0,
      Math.min(1, coverage),
    );
    this.material.uniforms.uCloudShadowStrength!.value = Math.max(
      0,
      Math.min(1, shadowStrength),
    );
  }

  setQuality(caustics: boolean, crestFoam: boolean, shorelineFoam = true) {
    this.material.uniforms.uCausticIntensity!.value = caustics
      ? this.causticIntensity
      : 0;
    this.material.uniforms.uCrestFoam!.value = crestFoam
      ? this.crestFoamIntensity
      : 0;
    this.material.uniforms.uShorelineFoam!.value = shorelineFoam
      ? this.shorelineFoamIntensity
      : 0;
  }

  useFallbackMaterial() {
    if (this.fallbackMaterial) return;
    this.fallbackMaterial = new MeshStandardMaterial({
      color: 0x0b4656,
      roughness: 0.78,
      metalness: 0.05,
    });
    this.mesh.material = this.fallbackMaterial;
  }

  update(time: number) {
    this.material.uniforms.uTime!.value = time;
  }

  dispose() {
    this.seabed.geometry.dispose();
    (this.seabed.material as MeshStandardMaterial).dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.fallbackMaterial?.dispose();
    this.maskTexture.dispose();
    this.mesh.removeFromParent();
  }
}
