import type { SailImageFit } from "@game/protocol";

export interface SailImageTransform {
  fit: SailImageFit;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  mirrorX: boolean;
  mirrorY: boolean;
  opacity: number;
}

export interface ImagePlacement {
  width: number;
  height: number;
  x: number;
  y: number;
}

export function imagePlacement(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  fit: SailImageFit,
): ImagePlacement {
  if (fit === "STRETCH")
    return { x: 0, y: 0, width: targetWidth, height: targetHeight };
  const sourceAspect = sourceWidth / Math.max(1, sourceHeight);
  const targetAspect = targetWidth / Math.max(1, targetHeight);
  const contain = fit === "CONTAIN";
  const width =
    contain === sourceAspect > targetAspect
      ? targetWidth
      : targetHeight * sourceAspect;
  const height =
    contain === sourceAspect <= targetAspect
      ? targetHeight
      : targetWidth / sourceAspect;
  return {
    width,
    height,
    x: (targetWidth - width) / 2,
    y: (targetHeight - height) / 2,
  };
}

