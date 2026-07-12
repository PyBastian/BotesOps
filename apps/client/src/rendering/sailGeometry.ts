export const SAIL_CENTER_X = 0;
export const SAIL_CENTER_Y = 2.25;
export const SAIL_WIDTH = 2.35;
export const SAIL_HEIGHT = 2.45;

export interface SailBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerY: number;
}

export function sailBounds(deployment: number): SailBounds {
  const amount = Math.max(0.04, Math.min(1, deployment));
  const height = SAIL_HEIGHT * amount;
  const centerY = SAIL_CENTER_Y + (1 - amount) * (SAIL_HEIGHT / 2);
  return {
    minX: SAIL_CENTER_X - SAIL_WIDTH / 2,
    maxX: SAIL_CENTER_X + SAIL_WIDTH / 2,
    minY: centerY - height / 2,
    maxY: centerY + height / 2,
    centerY,
  };
}
