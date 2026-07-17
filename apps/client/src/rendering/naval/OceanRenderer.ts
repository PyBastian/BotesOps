import {
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  FrontSide,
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
  qualityTier?: number;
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
  private readonly extent: number;
  private waterSegments: number;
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
    this.extent = extent;
    this.waterSegments = segments;
    const seabedDepth = visual.seabedDepth ?? 7;
    this.causticIntensity = visual.causticIntensity ?? 0.34;
    this.crestFoamIntensity = visual.crestFoam ?? 0.7;
    this.shorelineFoamIntensity = visual.shorelineFoam ?? 0.74;
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uGustMultiplier: { value: 1 },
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
        uQualityTier: { value: environment.qualityTier ?? 1 },
        uSeed: { value: (config.seed >>> 0) % 100000 },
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
        uniform float uTime, uGustMultiplier, uTurbulence;
        uniform float uSeed;
        uniform int uCount;
        uniform vec2 uDir[6];
        uniform float uAmp[6], uWave[6], uSpeed[6], uPhase[6];
        varying float vHeight;
        varying float vWaveIntensity;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;

        float waveHash(vec2 point) {
          return fract(sin((point.x + uSeed * 0.017) * 127.1 +
            (point.y - uSeed * 0.013) * 311.7) * 43758.5453123);
        }

        vec3 waveNoiseWithSlope(vec2 point) {
          vec2 cell = floor(point);
          vec2 local = fract(point);
          vec2 smoothLocal = local * local * (3.0 - 2.0 * local);
          vec2 smoothSlope = 6.0 * local * (1.0 - local);
          float lowerLeft = waveHash(cell);
          float lowerRight = waveHash(cell + vec2(1.0, 0.0));
          float upperLeft = waveHash(cell + vec2(0.0, 1.0));
          float upperRight = waveHash(cell + vec2(1.0));
          float lower = mix(lowerLeft, lowerRight, smoothLocal.x);
          float upper = mix(upperLeft, upperRight, smoothLocal.x);
          float slopeX = mix(
            lowerRight - lowerLeft,
            upperRight - upperLeft,
            smoothLocal.y
          ) * smoothSlope.x;
          float slopeY = (upper - lower) * smoothSlope.y;
          return vec3(mix(lower, upper, smoothLocal.y), slopeX, slopeY);
        }

        vec3 waveIntensityWithSlope(vec2 point) {
          vec3 broad = waveNoiseWithSlope(point * 0.018);
          vec3 detail = waveNoiseWithSlope(point * 0.052 + vec2(19.7, -11.3));
          float contrast = 0.55 + uTurbulence * 0.45;
          float intensity = 1.0 + ((broad.x - 0.5) * 0.78 +
            (detail.x - 0.5) * 0.24) * contrast;
          vec2 slope = (broad.yz * 0.018 * 0.78 +
            detail.yz * 0.052 * 0.24) * contrast;
          if (intensity <= 0.5 || intensity >= 1.5) slope = vec2(0.0);
          return vec3(clamp(intensity, 0.5, 1.5), slope);
        }

        void main() {
          vec3 point = position;
          vec2 surface = point.xy;
          vec3 waveFieldWithSlope = waveIntensityWithSlope(surface);
          float waveField = waveFieldWithSlope.x;
          float waveSlopeX = waveFieldWithSlope.y;
          float waveSlopeZ = waveFieldWithSlope.z;
          float height = 0.0;
          vec2 gradient = vec2(0.0);
          for (int index = 0; index < 6; index++) {
            if (index >= uCount) break;
            float waveNumber = 6.283185 / uWave[index];
            vec2 direction = normalize(uDir[index]);
            float patchPhase = dot(surface, vec2(0.015, 0.022)) - uTime * 0.16 + uPhase[index] * 1.7;
            float patchScale = 0.86 + 0.14 * sin(patchPhase);
            float patchSlope = 0.14 * cos(patchPhase);
            float phase = waveNumber * dot(direction, surface) - uSpeed[index] * uTime + uPhase[index];
            float wave = sin(phase);
            float amplitude = uAmp[index] * patchScale * waveField;
            height += amplitude * wave;
            gradient += direction * waveNumber * amplitude * cos(phase);
            gradient += vec2(0.015, 0.022) * uAmp[index] * patchSlope * wave;
            gradient += vec2(waveSlopeX, waveSlopeZ) * uAmp[index] * patchScale * wave;
            point.xy += direction * amplitude * (0.06 + uGustMultiplier * 0.035) * cos(phase);
          }
          if (uCount > 0) {
            vec2 chopDirection = normalize(vec2(0.62, -0.78));
            float chopWaveNumber = 6.283185 / 5.2;
            float chopAmplitude = (0.012 + uTurbulence * 0.036) *
              (0.72 + waveField * 0.28);
            float chopPhase = chopWaveNumber * dot(chopDirection, surface) -
              (1.45 + uTurbulence * 0.35) * uTime + uPhase[0] * 0.7;
            float chop = sin(chopPhase);
            height += chopAmplitude * chop;
            gradient += chopDirection * chopWaveNumber * chopAmplitude * cos(chopPhase);
            point.xy += chopDirection * chopAmplitude * (0.08 + uGustMultiplier * 0.025) * cos(chopPhase);
          }
          float ripplePhase = dot(surface, vec2(0.47, -0.31)) - uTime * (1.6 + uGustMultiplier * 0.18);
          float ripple = sin(ripplePhase) * 0.018 * (0.65 + uTurbulence * 0.8);
          height += ripple;
          gradient += vec2(0.47, -0.31) * cos(ripplePhase) * 0.018 * (0.65 + uTurbulence * 0.8);
          point.z = height;
          vec4 world = modelMatrix * vec4(point, 1.0);
          vWaveIntensity = waveField;
          vWorldPosition = world.xyz;
          vHeight = height;
          vNormal = normalize(mat3(modelMatrix) * vec3(-gradient.x, -gradient.y, 1.0));
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform float uTime, uGustMultiplier, uTurbulence, uAbsorption, uTransparency;
        uniform float uFresnelStrength, uRefractionStrength, uSunReflection;
        uniform float uCrestFoam, uShorelineFoam, uCausticIntensity, uSeabedDepth;
        uniform float uMapExtent, uHasCoastalMask, uWakeStrength;
        uniform float uCloudCoverage, uCloudShadowStrength, uQualityTier;
        uniform vec2 uWakePosition, uWakeDirection, uCloudOffset;
        uniform sampler2D uCoastalMask;
        uniform vec3 uDeep, uShallow, uHorizon, uSeabedShallow, uSeabedDeep;
        uniform vec3 uSun, uSunColor;
        varying float vHeight;
        varying float vWaveIntensity;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;

        float oceanNoise(vec2 point) {
          return sin(dot(point, vec2(0.075, 0.018)) + uTime * 0.18) +
            sin(dot(point, vec2(-0.021, 0.062)) - uTime * 0.13);
        }

        float hashNoise(vec2 point) {
          point = fract(point * vec2(123.34, 345.45));
          point += dot(point, point + 34.345);
          return fract(point.x * point.y);
        }

        float valueNoise(vec2 point) {
          vec2 cell = floor(point);
          vec2 local = fract(point);
          local = local * local * (3.0 - 2.0 * local);
          return mix(
            mix(hashNoise(cell), hashNoise(cell + vec2(1.0, 0.0)), local.x),
            mix(hashNoise(cell + vec2(0.0, 1.0)), hashNoise(cell + vec2(1.0)), local.x),
            local.y
          );
        }

        void main() {
          vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
          vec3 normal = normalize(vNormal);
          float horizon = smoothstep(uMapExtent * 0.24, uMapExtent * 0.7, distance(cameraPosition, vWorldPosition));
          float opacity = clamp(1.0 - uTransparency * 0.55, 0.55, 1.0);
          if (uQualityTier < 1.0) {
            vec2 maskUv = clamp(vWorldPosition.xz / uMapExtent + 0.5, vec2(0.001), vec2(0.999));
            float land = texture2D(uCoastalMask, maskUv).b * uHasCoastalMask;
            if (land > 0.5) discard;
            vec3 color = mix(uDeep, uShallow, clamp(0.52 + vHeight * 0.32, 0.0, 1.0));
            color = mix(color, uHorizon, horizon * 0.42);
            color += uSunColor * (max(dot(normal, normalize(uSun)), 0.0) * 0.035);
            gl_FragColor = vec4(color, opacity);
            return;
          }
          vec2 worldUv = vWorldPosition.xz;
          if (uQualityTier < 2.0) {
            vec2 maskUv = clamp(worldUv / uMapExtent + 0.5, vec2(0.001), vec2(0.999));
            vec4 coastal = texture2D(uCoastalMask, maskUv);
            float shallow = coastal.r * uHasCoastalMask;
            float shoreline = coastal.g * uHasCoastalMask;
            float land = coastal.b * uHasCoastalMask;
            if (land > 0.5) discard;
            vec3 color = mix(uDeep, uShallow, clamp(shallow * 0.72 + 0.48 + vHeight * 0.26, 0.0, 1.0));
            float surfaceNoise = sin(dot(worldUv, vec2(0.075, 0.018)) + uTime * 0.18);
            color += mix(uDeep, uShallow, 0.65) * surfaceNoise * 0.018;
            color = mix(color, uHorizon, horizon * 0.48);
            color += uSunColor * (max(dot(normal, normalize(uSun)), 0.0) * 0.04);
            color += vec3(shoreline * uShorelineFoam + pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0) * uFresnelStrength * 0.16);
            opacity = clamp(1.0 - uTransparency * (0.5 + shallow * 0.4), 0.5, 1.0);
            gl_FragColor = vec4(color, opacity);
            return;
          }
          float randomX = valueNoise(worldUv * 0.24 + vec2(uTime * 0.08, -uTime * 0.05)) * 2.0 - 1.0;
          float randomZ = valueNoise(worldUv * 0.19 + vec2(-uTime * 0.04, uTime * 0.07) + vec2(17.3)) * 2.0 - 1.0;
          normal = normalize(normal + vec3(randomX * 0.09, 0.0, randomZ * 0.09));
          float medium = oceanNoise(worldUv);
          float detail = sin(dot(worldUv, vec2(0.21, -0.14)) + uTime * 0.42) +
            sin(dot(worldUv, vec2(-0.17, -0.25)) - uTime * 0.34);
          normal = normalize(normal + vec3(medium * 0.055 + detail * 0.018, 0.0, medium * 0.04));
          vec2 maskUv = worldUv / uMapExtent + 0.5;
          vec2 refractedUv = clamp(
            maskUv + normal.xz * uRefractionStrength / max(32.0, uMapExtent),
            vec2(0.001),
            vec2(0.999)
          );
          vec4 coastal = texture2D(uCoastalMask, refractedUv);
          float shallow = coastal.r * uHasCoastalMask;
          float shoreline = coastal.g * uHasCoastalMask;
          float land = texture2D(uCoastalMask, maskUv).b * uHasCoastalMask;
          if (land > 0.5) discard;
          float depth = mix(uSeabedDepth, 0.55, shallow);
          float absorption = 1.0 - exp(-max(0.001, uAbsorption) * depth * 0.32);
          vec3 water = mix(uShallow, uDeep, absorption);
          water = mix(water, uShallow, shallow * 0.78);
          water += mix(uDeep, uShallow, 0.65) * randomX * 0.035;
          float ripple = sin(worldUv.x * 0.17 + uTime * 0.7) *
            sin(worldUv.y * 0.14 - uTime * 0.53);
          water += uShallow * max(ripple, 0.0) * 0.018;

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
          float sparkle = pow(max(dot(reflect(-normalize(uSun), normal), viewDirection), 0.0), 110.0) *
            (0.55 + 0.45 * sin(worldUv.x * 0.35 - worldUv.y * 0.19 + uTime * (1.5 + uGustMultiplier * 0.2)));
          float waveHighlight = pow(max(dot(normal, halfVector), 0.0), 46.0) * uSunReflection * 0.28;
          float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0) * uFresnelStrength;
          float crestNoise = 0.78 + 0.22 * sin(worldUv.x * 0.42 + worldUv.y * 0.18 + uTime * 1.4);
          float crest = smoothstep(0.38, 0.92, vHeight) * smoothstep(0.22, 0.7, 1.0 - normal.y) * uTurbulence * uCrestFoam * crestNoise * (0.8 + vWaveIntensity * 0.4);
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

          vec3 color = mix(water, uHorizon, horizon * 0.56);
          color += uSunColor * (specular + waveHighlight + sparkle * 0.12 + sunAmount * 0.025);
          color += vec3(fresnel * 0.18 + crest + shoreFoam + wake);
          opacity = clamp(1.0 - uTransparency * (0.45 + shallow * 0.5), 0.5, 1.0);
          gl_FragColor = vec4(color, opacity);
        }
      `,
      side: FrontSide,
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
    this.material.uniforms.uSeed!.value = (config.seed >>> 0) % 100000;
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

  setQuality(
    caustics: boolean,
    crestFoam: boolean,
    shorelineFoam = true,
    qualityTier = 1,
    waterSegments = this.waterSegments,
  ) {
    if (waterSegments !== this.waterSegments) {
      const previousGeometry = this.mesh.geometry;
      this.mesh.geometry = new PlaneGeometry(
        this.extent,
        this.extent,
        waterSegments,
        waterSegments,
      );
      previousGeometry.dispose();
      this.waterSegments = waterSegments;
    }
    this.material.uniforms.uQualityTier!.value = qualityTier;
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

  update(time: number, gustMultiplier = 1) {
    this.material.uniforms.uTime!.value = time;
    this.material.uniforms.uGustMultiplier!.value = Math.max(
      0.35,
      Math.min(2.5, gustMultiplier),
    );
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
