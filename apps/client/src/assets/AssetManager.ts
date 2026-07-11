import { AudioLoader, Group, LoadingManager } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { audioAssets } from "./audioAssets";
import {
  assetBundles,
  assetCatalog,
  type AssetBundle,
  type AssetId,
  type ModelAssetDefinition,
} from "./AssetCatalog";

export interface AssetLoadResult {
  id: AssetId;
  ok: boolean;
  required: boolean;
  error?: Error;
}

export interface AssetProgress {
  loaded: number;
  total: number;
  failed: number;
  pending: number;
}

export class AssetManager {
  readonly loadingManager = new LoadingManager();
  private readonly gltf = new GLTFLoader(this.loadingManager);
  private readonly audio = new AudioLoader(this.loadingManager);
  private readonly models = new Map<string, Promise<Group>>();
  private readonly audioBuffers = new Map<string, Promise<AudioBuffer>>();
  private failed = 0;
  private loaded = 0;
  private total = 0;

  constructor() {
    this.gltf.setMeshoptDecoder(MeshoptDecoder);
    this.loadingManager.onStart = (_url, loaded, total) => {
      this.loaded = loaded;
      this.total = total;
    };
    this.loadingManager.onProgress = (_url, loaded, total) => {
      this.loaded = loaded;
      this.total = total;
    };
    this.loadingManager.onLoad = () => {
      this.loaded = this.total;
    };
    this.loadingManager.onError = () => {
      this.failed++;
    };
  }

  loadModel(id: string): Promise<Group> {
    const cached = this.models.get(id);
    if (cached) return cached;
    const definition = assetCatalog[id as AssetId];
    if (!definition)
      return Promise.reject(new Error(`Unknown model asset: ${id}`));
    const promise = new Promise<Group>((resolve, reject) => {
      this.gltf.load(
        definition.url,
        (gltf) => resolve(this.prepareModel(gltf.scene, definition)),
        undefined,
        (error) => reject(this.assetError(id, error)),
      );
    });
    this.models.set(id, promise);
    return promise;
  }

  loadAudio(id: string): Promise<AudioBuffer> {
    const cached = this.audioBuffers.get(id);
    if (cached) return cached;
    const definition = audioAssets[id];
    if (!definition)
      return Promise.reject(new Error(`Unknown audio asset: ${id}`));
    const url = definition.url;
    const promise = new Promise<AudioBuffer>((resolve, reject) =>
      this.audio.load(url, resolve, undefined, (error) =>
        reject(this.assetError(id, error)),
      ),
    );
    this.audioBuffers.set(id, promise);
    return promise;
  }

  preload(modelIds: string[]): Promise<PromiseSettledResult<Group>[]> {
    return Promise.allSettled(modelIds.map((id) => this.loadModel(id)));
  }

  async loadBundle(bundle: AssetBundle): Promise<AssetLoadResult[]> {
    return Promise.all(
      assetBundles[bundle].map(async (id) => {
        try {
          await this.loadModel(id);
          return { id, ok: true, required: assetCatalog[id].required };
        } catch (error) {
          return {
            id,
            ok: false,
            required: assetCatalog[id].required,
            error: error instanceof Error ? error : new Error(String(error)),
          };
        }
      }),
    );
  }

  progress(): AssetProgress {
    const total = this.total;
    const loaded = this.loaded;
    return {
      loaded,
      total,
      failed: this.failed,
      pending: Math.max(0, total - loaded),
    };
  }

  cloneModel(id: string): Promise<Group> {
    return this.loadModel(id).then((model) => model.clone(true));
  }

  dispose() {
    this.models.clear();
    this.audioBuffers.clear();
  }

  private prepareModel(source: Group, definition: ModelAssetDefinition) {
    source.scale.setScalar(definition.scale);
    source.rotation.set(
      definition.rotation.x,
      definition.rotation.y,
      definition.rotation.z,
    );
    source.traverse((object) => {
      object.castShadow = definition.castShadow;
      object.receiveShadow = definition.receiveShadow;
    });
    return source;
  }

  private assetError(id: string, error: unknown) {
    const message =
      error instanceof Error ? error.message : "unknown load error";
    return new Error(`Asset ${id} could not be loaded: ${message}`);
  }
}
