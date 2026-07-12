import { gameConfig } from "../config/serverConfig.js";
import { SailAssetStore, type SailAssetMime } from "./SailAssetStore.js";

export const sailAssetStore = new SailAssetStore({
  allowedMimeTypes: gameConfig.workshop.allowed_file_formats as SailAssetMime[],
  maximumSourceBytes: gameConfig.workshop.maximum_source_bytes,
  maximumProcessedBytes: gameConfig.workshop.maximum_processed_bytes,
  maximumDimensions: gameConfig.workshop.maximum_dimensions,
  outputDimensions: gameConfig.workshop.output_dimensions,
  uploadRateLimit: gameConfig.upload_server.upload_rate_limit,
  uploadRateWindowMs:
    gameConfig.upload_server.upload_rate_window_seconds * 1000,
  uploadCountLimit: gameConfig.upload_server.upload_count_limit,
  assetExpiryMs: gameConfig.upload_server.asset_expiry_seconds * 1000,
  storageCapBytes: gameConfig.upload_server.temporary_storage_cap_bytes,
  maximumConcurrentProcessing:
    gameConfig.upload_server.maximum_concurrent_processing,
  cleanupIntervalMs: gameConfig.upload_server.cleanup_interval_seconds * 1000,
});

sailAssetStore.startCleanup();
