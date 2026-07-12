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
  return {
    boomAngle: Math.max(
      -boomLimit,
      Math.min(boomLimit, wind.relativeAngle),
    ),
    billow: Math.min(maximumBillow, wind.speed * billowStrength) * amount,
    luff: wind.speed < 2.2 || Math.abs(wind.relativeAngle) > 2.5,
  };
}
