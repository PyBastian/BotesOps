export interface WaveComponent {
  directionX: number;
  directionZ: number;
  amplitude: number;
  wavelength: number;
  speed: number;
  steepness: number;
  phase: number;
}
export interface OceanConfig {
  seed: number;
  seaLevel: number;
  turbulence: number;
  components: WaveComponent[];
}
export interface OceanPhysicsConfig {
  seaLevel: number;
  components: WaveComponent[];
}
export interface OceanSample {
  height: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  horizontalVelocityX: number;
  horizontalVelocityZ: number;
}
const DIRECTIONS = [
  [1, 0.2],
  [-0.3, 1],
  [0.7, -0.8],
  [-1, -0.5],
  [0.2, 1],
  [-0.8, 0.4],
] as const;

const seededRandom = (seed: number) => {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
};

function hashNoise(x: number, z: number, seed: number) {
  const value =
    Math.sin((x + seed * 0.017) * 127.1 + (z - seed * 0.013) * 311.7) *
    43758.5453123;
  return value - Math.floor(value);
}

function valueNoise(x: number, z: number, seed: number) {
  const cellX = Math.floor(x),
    cellZ = Math.floor(z);
  let localX = x - cellX,
    localZ = z - cellZ;
  localX = localX * localX * (3 - 2 * localX);
  localZ = localZ * localZ * (3 - 2 * localZ);
  const lower =
      hashNoise(cellX, cellZ, seed) +
      (hashNoise(cellX + 1, cellZ, seed) - hashNoise(cellX, cellZ, seed)) *
        localX,
    upper =
      hashNoise(cellX, cellZ + 1, seed) +
      (hashNoise(cellX + 1, cellZ + 1, seed) -
        hashNoise(cellX, cellZ + 1, seed)) *
        localX;
  return lower + (upper - lower) * localZ;
}

export function sampleWaveIntensity(
  x: number,
  z: number,
  seed: number,
  turbulence: number,
) {
  const noiseSeed = (seed >>> 0) % 100000;
  const broad = valueNoise(x * 0.018, z * 0.018, noiseSeed),
    detail = valueNoise(x * 0.052 + 19.7, z * 0.052 - 11.3, noiseSeed + 37),
    contrast = 0.55 + Math.min(1, Math.max(0, turbulence)) * 0.45;
  return Math.max(
    0.5,
    Math.min(
      1.5,
      1 + ((broad - 0.5) * 0.78 + (detail - 0.5) * 0.24) * contrast,
    ),
  );
}

export function createOceanConfig(
  seed: number,
  turbulence: number,
  physics?: OceanPhysicsConfig,
  amplitudeMultiplier = 1,
  speedMultiplier = 1,
): OceanConfig {
  const t = Math.min(1, Math.max(0, turbulence));
  const random = seededRandom(seed);
  const varyDirection = (x: number, z: number) => {
    const angle = Math.atan2(z, x) + (random() - 0.5) * 0.42;
    return { directionX: Math.cos(angle), directionZ: Math.sin(angle) };
  };
  return {
    seed,
    seaLevel: physics?.seaLevel ?? 0,
    turbulence: t,
    components:
      physics?.components.map((component) => ({
        ...component,
        ...varyDirection(component.directionX, component.directionZ),
        amplitude:
          component.amplitude *
          amplitudeMultiplier *
          (1 + t * 0.9) *
          (0.9 + random() * 0.2),
        wavelength: component.wavelength * (0.93 + random() * 0.14),
        speed: component.speed * speedMultiplier * (0.94 + random() * 0.12),
        phase: (component.phase + random() * Math.PI * 2) % (Math.PI * 2),
      })) ??
      DIRECTIONS.slice(0, 5).map(([x, z], i) => {
        return {
          ...varyDirection(x, z),
          amplitude:
            (0.18 + i * 0.055) * (1 + t * 0.9) * (0.9 + random() * 0.2),
          wavelength: (12 + i * 7) * (0.93 + random() * 0.14),
          speed: (0.7 + i * 0.13 + t * 0.35) * (0.94 + random() * 0.12),
          steepness: 0.12 + t * 0.25,
          phase: random() * Math.PI * 2,
        };
      }),
  };
}
export function sampleOceanSurface(
  x: number,
  z: number,
  time: number,
  config: OceanConfig,
): OceanSample {
  if (![x, z, time].every(Number.isFinite))
    return {
      height: config.seaLevel,
      normalX: 0,
      normalY: 1,
      normalZ: 0,
      horizontalVelocityX: 0,
      horizontalVelocityZ: 0,
    };
  let height = config.seaLevel,
    nx = 0,
    nz = 0,
    vx = 0,
    vz = 0;
  const waveIntensity = sampleWaveIntensity(
      x,
      z,
      config.seed,
      config.turbulence,
    ),
    waveSlopeX =
      sampleWaveIntensity(x + 0.5, z, config.seed, config.turbulence) -
      sampleWaveIntensity(x - 0.5, z, config.seed, config.turbulence),
    waveSlopeZ =
      sampleWaveIntensity(x, z + 0.5, config.seed, config.turbulence) -
      sampleWaveIntensity(x, z - 0.5, config.seed, config.turbulence);
  for (const w of config.components) {
    const k = (Math.PI * 2) / w.wavelength;
    const patchPhase = x * 0.015 + z * 0.022 - time * 0.16 + w.phase * 1.7;
    const patch = 0.86 + 0.14 * Math.sin(patchPhase);
    const patchSlope = 0.14 * Math.cos(patchPhase);
    const angle =
      k * (w.directionX * x + w.directionZ * z) - w.speed * time + w.phase;
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    const amplitude = w.amplitude * patch * waveIntensity;
    height += amplitude * sin;
    nx -=
      w.directionX * k * amplitude * cos +
      (w.amplitude * patchSlope * 0.015 + w.amplitude * patch * waveSlopeX) *
        sin;
    nz -=
      w.directionZ * k * amplitude * cos +
      (w.amplitude * patchSlope * 0.022 + w.amplitude * patch * waveSlopeZ) *
        sin;
    vx += w.directionX * amplitude * w.speed * cos * w.steepness;
    vz += w.directionZ * amplitude * w.speed * cos * w.steepness;
  }
  if (config.components.length) {
    const chopDirectionX = 0.62 / Math.hypot(0.62, -0.78),
      chopDirectionZ = -0.78 / Math.hypot(0.62, -0.78),
      chopWavelength = 5.2,
      chopSpeed = 1.45 + config.turbulence * 0.35,
      chopAmplitude =
        (0.012 + config.turbulence * 0.036) * (0.72 + waveIntensity * 0.28),
      chopAngle =
        ((Math.PI * 2) / chopWavelength) *
          (chopDirectionX * x + chopDirectionZ * z) -
        chopSpeed * time +
        (config.components[0]?.phase ?? 0) * 0.7,
      chopSin = Math.sin(chopAngle),
      chopCos = Math.cos(chopAngle),
      chopK = (Math.PI * 2) / chopWavelength;
    height += chopAmplitude * chopSin;
    nx -= chopDirectionX * chopK * chopAmplitude * chopCos;
    nz -= chopDirectionZ * chopK * chopAmplitude * chopCos;
    vx += chopDirectionX * chopAmplitude * chopSpeed * chopCos * 0.35;
    vz += chopDirectionZ * chopAmplitude * chopSpeed * chopCos * 0.35;
  }
  const length = Math.hypot(nx, 1, nz);
  return {
    height,
    normalX: nx / length,
    normalY: 1 / length,
    normalZ: nz / length,
    horizontalVelocityX: vx,
    horizontalVelocityZ: vz,
  };
}
