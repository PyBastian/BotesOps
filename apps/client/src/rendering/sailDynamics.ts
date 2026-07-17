export interface ApparentWind {
  x: number;
  z: number;
  speed: number;
  relativeAngle: number;
}

export function apparentWind(
  wind: {
    directionX: number;
    directionZ: number;
    speed: number;
    gustMultiplier: number;
  },
  velocityX: number,
  velocityZ: number,
  heading: number,
): ApparentWind {
  const x = wind.directionX * wind.speed * wind.gustMultiplier - velocityX;
  const z = wind.directionZ * wind.speed * wind.gustMultiplier - velocityZ;
  const worldAngle = Math.atan2(x, z);
  return {
    x,
    z,
    speed: Math.hypot(x, z),
    relativeAngle: Math.atan2(
      Math.sin(worldAngle - heading),
      Math.cos(worldAngle - heading),
    ),
  };
}

export function sailResponse(
  wind: ApparentWind,
  deployment: number,
  billowStrength = 0.017,
  boomLimit = 0.96,
  maximumBillow = 0.42,
) {
  const amount = Math.max(0, Math.min(1, deployment));
  const speedFactor = Math.max(0, Math.min(1, wind.speed / 12));
  const headwind = Math.max(0, -Math.cos(wind.relativeAngle));
  const lowWind = Math.max(0, Math.min(1, (2.2 - wind.speed) / 2.2));
  const luffAmount = Math.max(
    0,
    Math.min(1, headwind * (0.72 + speedFactor * 0.28) + lowWind * 0.5),
  );
  return {
    boomAngle: Math.max(
      -boomLimit,
      Math.min(boomLimit, Math.sin(wind.relativeAngle) * boomLimit),
    ),
    billow:
      Math.min(maximumBillow, wind.speed * billowStrength) *
      amount *
      (1 - headwind * 0.82),
    luff: wind.speed < 2.2 || Math.abs(wind.relativeAngle) > 2.5,
    pressure: speedFactor * (1 - headwind * 0.7),
    luffAmount,
    windSide: Math.sign(Math.sin(wind.relativeAngle)) || 1,
  };
}
