export type SailImageMime = "image/png" | "image/jpeg" | "image/webp";

export interface SailImageLimits {
  maximumSourceBytes: number;
  maximumProcessedBytes: number;
  maximumSourceDimension: number;
  maximumSourcePixels: number;
  outputDimension: number;
  thumbnailDimension: number;
}

export interface ProcessedSailImage {
  blob: Blob;
  thumbnail: Blob;
  hash: string;
  mime: SailImageMime;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  sourceBytes: number;
  processedBytes: number;
  filename: string;
}

export const DEFAULT_SAIL_IMAGE_LIMITS: SailImageLimits = {
  maximumSourceBytes: 8 * 1024 * 1024,
  maximumProcessedBytes: 2 * 1024 * 1024,
  maximumSourceDimension: 8192,
  maximumSourcePixels: 32_000_000,
  outputDimension: 512,
  thumbnailDimension: 128,
};

export class SailImageValidationError extends Error {
  constructor(
    readonly code:
      | "TYPE"
      | "SIGNATURE"
      | "SIZE"
      | "DIMENSIONS"
      | "DECODE"
      | "ENCODE",
    message: string,
  ) {
    super(message);
    this.name = "SailImageValidationError";
  }
}

export function detectImageMime(bytes: Uint8Array): SailImageMime | undefined {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  )
    return "image/png";
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  )
    return "image/jpeg";
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return undefined;
}

export function fitWithin(width: number, height: number, maximum: number) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maximum) ||
    width <= 0 ||
    height <= 0 ||
    maximum <= 0
  )
    return { width: 0, height: 0 };
  const scale = Math.min(1, maximum / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function validateSailImageHeader(
  declaredMime: string,
  bytes: Uint8Array,
) {
  if (
    !(["image/png", "image/jpeg", "image/webp"] as string[]).includes(
      declaredMime,
    )
  )
    throw new SailImageValidationError(
      "TYPE",
      "Choose a PNG, JPEG, or WebP image.",
    );
  const detected = detectImageMime(bytes);
  if (!detected || detected !== declaredMime)
    throw new SailImageValidationError(
      "SIGNATURE",
      "The file contents do not match its image type.",
    );
  return detected;
}

export async function processSailImage(
  file: File,
  overrides: Partial<SailImageLimits> = {},
  signal?: AbortSignal,
): Promise<ProcessedSailImage> {
  const limits = safeLimits(overrides);
  if (file.size <= 0 || file.size > limits.maximumSourceBytes)
    throw new SailImageValidationError(
      "SIZE",
      `Image must be smaller than ${formatBytes(limits.maximumSourceBytes)}.`,
    );
  signal?.throwIfAborted();
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  validateSailImageHeader(file.type, header);
  signal?.throwIfAborted();

  let decoded: CanvasImageSource & { width: number; height: number };
  let close: () => void = () => undefined;
  try {
    if ("createImageBitmap" in globalThis) {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      decoded = bitmap;
      close = () => bitmap.close();
    } else {
      const fallback = await decodeWithImage(file);
      decoded = fallback.image;
      close = fallback.close;
    }
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    throw new SailImageValidationError(
      "DECODE",
      error instanceof Error && error.message
        ? `Image could not be decoded: ${error.message}`
        : "Image could not be decoded.",
    );
  }

  try {
    signal?.throwIfAborted();
    const sourceWidth = decoded.width;
    const sourceHeight = decoded.height;
    if (
      sourceWidth <= 0 ||
      sourceHeight <= 0 ||
      sourceWidth > limits.maximumSourceDimension ||
      sourceHeight > limits.maximumSourceDimension ||
      sourceWidth * sourceHeight > limits.maximumSourcePixels
    )
      throw new SailImageValidationError(
        "DIMENSIONS",
        `Image dimensions exceed ${limits.maximumSourceDimension}px or the decoded-pixel limit.`,
      );

    const output = fitWithin(
      sourceWidth,
      sourceHeight,
      Math.min(1024, limits.outputDimension),
    );
    const canvas = canvasWithSize(output.width, output.height);
    canvas
      .getContext("2d", { alpha: true })!
      .drawImage(decoded, 0, 0, output.width, output.height);
    const blob = await encodeCleanCanvas(canvas);
    if (blob.size > limits.maximumProcessedBytes)
      throw new SailImageValidationError(
        "SIZE",
        `Processed image exceeds ${formatBytes(limits.maximumProcessedBytes)}.`,
      );
    signal?.throwIfAborted();

    const thumbnailCanvas = canvasWithSize(
      limits.thumbnailDimension,
      limits.thumbnailDimension,
    );
    drawCover(thumbnailCanvas, decoded, sourceWidth, sourceHeight);
    const thumbnail = await encodeCleanCanvas(thumbnailCanvas);
    const hash = await sha256(blob);
    return {
      blob,
      thumbnail,
      hash,
      mime: blob.type === "image/webp" ? "image/webp" : "image/png",
      width: output.width,
      height: output.height,
      sourceWidth,
      sourceHeight,
      sourceBytes: file.size,
      processedBytes: blob.size,
      filename: file.name.slice(0, 160),
    };
  } finally {
    close();
  }
}

function safeLimits(overrides: Partial<SailImageLimits>): SailImageLimits {
  const positive = (value: unknown, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.round(value)
      : fallback;
  return {
    maximumSourceBytes: positive(
      overrides.maximumSourceBytes,
      DEFAULT_SAIL_IMAGE_LIMITS.maximumSourceBytes,
    ),
    maximumProcessedBytes: positive(
      overrides.maximumProcessedBytes,
      DEFAULT_SAIL_IMAGE_LIMITS.maximumProcessedBytes,
    ),
    maximumSourceDimension: positive(
      overrides.maximumSourceDimension,
      DEFAULT_SAIL_IMAGE_LIMITS.maximumSourceDimension,
    ),
    maximumSourcePixels: positive(
      overrides.maximumSourcePixels,
      DEFAULT_SAIL_IMAGE_LIMITS.maximumSourcePixels,
    ),
    outputDimension: Math.min(
      1024,
      positive(
        overrides.outputDimension,
        DEFAULT_SAIL_IMAGE_LIMITS.outputDimension,
      ),
    ),
    thumbnailDimension: Math.min(
      256,
      positive(
        overrides.thumbnailDimension,
        DEFAULT_SAIL_IMAGE_LIMITS.thumbnailDimension,
      ),
    ),
  };
}

async function decodeWithImage(file: File) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  try {
    await image.decode();
    return { image, close: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function canvasWithSize(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function drawCover(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
) {
  const scale = Math.max(
    canvas.width / sourceWidth,
    canvas.height / sourceHeight,
  );
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  canvas
    .getContext("2d", { alpha: true })!
    .drawImage(
      source,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );
}

async function encodeCleanCanvas(canvas: HTMLCanvasElement) {
  const encode = (type: "image/webp" | "image/png", quality?: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, quality),
    );
  const webp = await encode("image/webp", 0.88);
  if (webp?.type === "image/webp") return webp;
  const png = await encode("image/png");
  if (png) return png;
  throw new SailImageValidationError("ENCODE", "Image could not be encoded.");
}

async function sha256(blob: Blob) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
