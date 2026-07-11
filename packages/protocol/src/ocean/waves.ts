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
export function createOceanConfig(
  seed: number,
  turbulence: number,
  physics?: OceanPhysicsConfig,
  amplitudeMultiplier = 1,
  speedMultiplier = 1,
): OceanConfig {
  const t = Math.min(1, Math.max(0, turbulence));
  return {
    seed,
    seaLevel: physics?.seaLevel ?? 0,
    turbulence: t,
    components:
      physics?.components.map((component) => ({
        ...component,
        amplitude: component.amplitude * amplitudeMultiplier * (1 + t * 1.8),
        speed: component.speed * speedMultiplier,
      })) ??
      DIRECTIONS.slice(0, 5).map(([x, z], i) => {
        const length = Math.hypot(x, z);
        return {
          directionX: x / length,
          directionZ: z / length,
          amplitude: (0.18 + i * 0.055) * (1 + t * 1.8),
          wavelength: 12 + i * 7,
          speed: 0.7 + i * 0.13 + t * 0.35,
          steepness: 0.12 + t * 0.25,
          phase: (seed * (i + 3) * 0.618) % 6.283,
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
  for (const w of config.components) {
    const k = (Math.PI * 2) / w.wavelength;
    const angle =
      k * (w.directionX * x + w.directionZ * z) - w.speed * time + w.phase;
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    height += w.amplitude * sin;
    nx -= w.directionX * k * w.amplitude * cos;
    nz -= w.directionZ * k * w.amplitude * cos;
    vx += w.directionX * w.amplitude * w.speed * cos * w.steepness;
    vz += w.directionZ * w.amplitude * w.speed * cos * w.steepness;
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
