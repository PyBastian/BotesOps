import { createHash } from "node:crypto";
import sharp from "sharp";

export type SailAssetMime = "image/png" | "image/jpeg" | "image/webp";

export interface SailAssetStoreOptions {
  allowedMimeTypes: readonly SailAssetMime[];
  maximumSourceBytes: number;
  maximumProcessedBytes: number;
  maximumDimensions: number;
  outputDimensions: number;
  uploadRateLimit: number;
  uploadRateWindowMs: number;
  uploadCountLimit: number;
  assetExpiryMs: number;
  storageCapBytes: number;
  maximumConcurrentProcessing: number;
  cleanupIntervalMs: number;
  now?: () => number;
}

export interface SailAsset {
  assetId: string;
  bytes: Buffer;
  mimeType: "image/webp";
  width: number;
  height: number;
  references: number;
  expiresAt: number;
}

export interface SailAssetUploadResult {
  assetId: string;
  mimeType: "image/webp";
  width: number;
  height: number;
  bytes: number;
  deduplicated: boolean;
}

interface StoredSailAsset extends SailAsset {
  lastAccessedAt: number;
}

interface ClientUploadState {
  timestamps: number[];
  uploads: number;
  lastSeenAt: number;
}

export class SailAssetError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function detectImageMime(bytes: Uint8Array): SailAssetMime | undefined {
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
    Buffer.from(bytes.subarray(0, 4)).toString("ascii") === "RIFF" &&
    Buffer.from(bytes.subarray(8, 12)).toString("ascii") === "WEBP"
  )
    return "image/webp";
}

export function isValidSailClientToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 16 &&
    value.length <= 128 &&
    /^[a-z0-9_-]+$/i.test(value)
  );
}

export class SailAssetStore {
  private readonly assets = new Map<string, StoredSailAsset>();
  private readonly clients = new Map<string, ClientUploadState>();
  private readonly now: () => number;
  private activeProcessing = 0;
  private storedBytes = 0;
  private cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(private readonly options: SailAssetStoreOptions) {
    this.now = options.now ?? Date.now;
  }

  startCleanup() {
    if (this.cleanupTimer) return;
    this.cleanupTimer = setInterval(
      () => this.cleanup(),
      this.options.cleanupIntervalMs,
    );
    this.cleanupTimer.unref();
  }

  dispose() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    this.cleanupTimer = undefined;
    this.assets.clear();
    this.clients.clear();
    this.storedBytes = 0;
  }

  has(assetId: string) {
    return this.assets.has(assetId);
  }

  get(assetId: string): SailAsset | undefined {
    const asset = this.assets.get(assetId);
    if (!asset) return;
    const now = this.now();
    asset.lastAccessedAt = now;
    if (asset.references === 0)
      asset.expiresAt = now + this.options.assetExpiryMs;
    return asset;
  }

  retain(assetId: string) {
    const asset = this.assets.get(assetId);
    if (!asset) return false;
    asset.references++;
    asset.lastAccessedAt = this.now();
    return true;
  }

  release(assetId: string) {
    const asset = this.assets.get(assetId);
    if (!asset) return;
    asset.references = Math.max(0, asset.references - 1);
    if (asset.references === 0)
      asset.expiresAt = this.now() + this.options.assetExpiryMs;
  }

  stats() {
    return {
      assetCount: this.assets.size,
      storedBytes: this.storedBytes,
      activeProcessing: this.activeProcessing,
      referencedAssets: [...this.assets.values()].filter(
        (asset) => asset.references > 0,
      ).length,
    };
  }

  cleanup() {
    const now = this.now();
    for (const [assetId, asset] of this.assets)
      if (asset.references === 0 && asset.expiresAt <= now)
        this.deleteAsset(assetId);
    for (const [clientId, state] of this.clients)
      if (state.lastSeenAt + this.options.assetExpiryMs <= now)
        this.clients.delete(clientId);
  }

  async upload(
    source: Buffer,
    declaredMimeType: string,
    clientToken: string,
  ): Promise<SailAssetUploadResult> {
    if (!isValidSailClientToken(clientToken))
      throw new SailAssetError(
        400,
        "invalid_client_token",
        "A valid X-Sail-Client-Token header is required.",
      );
    if (source.length === 0)
      throw new SailAssetError(400, "empty_upload", "The image body is empty.");
    if (source.length > this.options.maximumSourceBytes)
      throw new SailAssetError(
        413,
        "source_too_large",
        "The sail image exceeds the source byte limit.",
      );
    this.checkUploadAllowance(clientToken);
    const declared = declaredMimeType.split(";", 1)[0]?.trim().toLowerCase();
    const detected = detectImageMime(source);
    if (!detected || !this.options.allowedMimeTypes.includes(detected))
      throw new SailAssetError(
        415,
        "unsupported_image_type",
        "Only PNG, JPEG, and WebP sail images are accepted.",
      );
    if (declared !== detected)
      throw new SailAssetError(
        415,
        "mime_mismatch",
        "The image Content-Type does not match its file signature.",
      );
    if (this.activeProcessing >= this.options.maximumConcurrentProcessing)
      throw new SailAssetError(
        503,
        "processing_busy",
        "Sail image processing is busy; try again shortly.",
      );
    this.activeProcessing++;
    try {
      const image = sharp(source, {
        failOn: "error",
        limitInputPixels:
          this.options.maximumDimensions * this.options.maximumDimensions,
      });
      const metadata = await image.metadata();
      if (
        !metadata.width ||
        !metadata.height ||
        metadata.width > this.options.maximumDimensions ||
        metadata.height > this.options.maximumDimensions ||
        (metadata.pages ?? 1) !== 1
      )
        throw new SailAssetError(
          422,
          "invalid_dimensions",
          "The decoded sail image dimensions are not allowed.",
        );
      if (metadata.format !== detected.replace("image/", ""))
        throw new SailAssetError(
          415,
          "decoder_mismatch",
          "The decoded image format does not match its file signature.",
        );
      const output = await image
        .rotate()
        .resize({
          width: this.options.outputDimensions,
          height: this.options.outputDimensions,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 86, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      if (output.data.length > this.options.maximumProcessedBytes)
        throw new SailAssetError(
          413,
          "processed_too_large",
          "The processed sail image exceeds the byte limit.",
        );
      const assetId = createHash("sha256").update(output.data).digest("hex");
      const existing = this.assets.get(assetId);
      if (existing) {
        existing.lastAccessedAt = this.now();
        if (existing.references === 0)
          existing.expiresAt = this.now() + this.options.assetExpiryMs;
        return this.result(existing, true);
      }
      this.makeStorageRoom(output.data.length);
      const now = this.now();
      const asset: StoredSailAsset = {
        assetId,
        bytes: output.data,
        mimeType: "image/webp",
        width: output.info.width,
        height: output.info.height,
        references: 0,
        expiresAt: now + this.options.assetExpiryMs,
        lastAccessedAt: now,
      };
      this.assets.set(assetId, asset);
      this.storedBytes += output.data.length;
      return this.result(asset, false);
    } catch (error) {
      if (error instanceof SailAssetError) throw error;
      throw new SailAssetError(
        422,
        "invalid_image",
        "The sail image could not be decoded safely.",
      );
    } finally {
      this.activeProcessing--;
    }
  }

  private checkUploadAllowance(clientToken: string) {
    const now = this.now();
    const state = this.clients.get(clientToken) ?? {
      timestamps: [],
      uploads: 0,
      lastSeenAt: now,
    };
    state.timestamps = state.timestamps.filter(
      (timestamp) => timestamp + this.options.uploadRateWindowMs > now,
    );
    if (state.timestamps.length >= this.options.uploadRateLimit)
      throw new SailAssetError(
        429,
        "rate_limited",
        "Too many sail image uploads; try again later.",
      );
    if (state.uploads >= this.options.uploadCountLimit)
      throw new SailAssetError(
        429,
        "upload_limit_reached",
        "This workshop session has reached its sail upload limit.",
      );
    state.timestamps.push(now);
    state.uploads++;
    state.lastSeenAt = now;
    this.clients.set(clientToken, state);
  }

  private makeStorageRoom(incomingBytes: number) {
    this.cleanup();
    const candidates = [...this.assets.values()]
      .filter((asset) => asset.references === 0)
      .sort((first, second) => first.lastAccessedAt - second.lastAccessedAt);
    for (const asset of candidates) {
      if (this.storedBytes + incomingBytes <= this.options.storageCapBytes)
        break;
      this.deleteAsset(asset.assetId);
    }
    if (this.storedBytes + incomingBytes > this.options.storageCapBytes)
      throw new SailAssetError(
        507,
        "storage_capacity",
        "Temporary sail image storage is full.",
      );
  }

  private deleteAsset(assetId: string) {
    const asset = this.assets.get(assetId);
    if (!asset) return;
    this.storedBytes -= asset.bytes.length;
    this.assets.delete(assetId);
  }

  private result(
    asset: StoredSailAsset,
    deduplicated: boolean,
  ): SailAssetUploadResult {
    return {
      assetId: asset.assetId,
      mimeType: asset.mimeType,
      width: asset.width,
      height: asset.height,
      bytes: asset.bytes.length,
      deduplicated,
    };
  }
}
