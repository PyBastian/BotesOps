import {
  audioAssets,
  type AudioAssetDefinition,
  type AudioLayerDefinition,
} from "./audioAssets";

export interface SpatialPlaybackOptions {
  gain?: number;
  distance?: number;
  maxDistance?: number;
  pan?: number;
}

interface AudioGraph {
  source: MediaElementAudioSourceNode;
  panner?: StereoPannerNode;
}

export class AudioManager {
  private readonly pools = new Map<string, HTMLAudioElement[]>();
  private readonly graphs = new Map<HTMLAudioElement, AudioGraph>();
  private readonly timers = new Set<number>();
  private context?: AudioContext;
  private unlocked = false;
  private disposed = false;
  private masterVolume = 1;
  private effectsVolume = 1;
  private uiVolume = 1;
  private maximumSimultaneousSounds = 24;
  private pitchVariation = 0.2;
  private volumeVariation = 0.2;
  private spatialAttenuation = 0.045;

  unlock() {
    if (this.disposed) return;
    this.unlocked = true;
    if (!this.context) {
      const AudioContextConstructor =
        (
          window as typeof window & {
            webkitAudioContext?: typeof AudioContext;
          }
        ).AudioContext ??
        (
          window as typeof window & {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;
      try {
        if (AudioContextConstructor)
          this.context = new AudioContextConstructor();
      } catch {
        // HTMLAudioElement playback remains available without Web Audio.
      }
    }
    void this.context?.resume().catch(() => undefined);
  }

  play(
    id: string,
    kind: "ui" | "effect" = "effect",
    spatial: number | SpatialPlaybackOptions = 1,
  ) {
    const definition = audioAssets[id];
    if (!definition || !this.unlocked || this.disposed) return;
    const layers: AudioLayerDefinition[] = [
      { url: definition.url, volume: 1 },
      ...(definition.layers ?? []),
    ];
    for (const [index, layer] of layers.entries()) {
      const play = () =>
        this.playLayer(definition, layer, index, kind, spatial);
      if (layer.delayMs) {
        const timer = window.setTimeout(() => {
          this.timers.delete(timer);
          if (!this.disposed) play();
        }, layer.delayMs);
        this.timers.add(timer);
      } else play();
    }
  }

  setMasterVolume(value: number) {
    this.masterVolume = unit(value);
  }
  setEffectsVolume(value: number) {
    this.effectsVolume = unit(value);
  }
  setUiVolume(value: number) {
    this.uiVolume = unit(value);
  }
  setMaximumSimultaneousSounds(value: number) {
    if (Number.isFinite(value))
      this.maximumSimultaneousSounds = Math.max(1, Math.round(value));
  }
  setRandomization(pitch: number, volume: number) {
    this.pitchVariation = variation(pitch, 0.04);
    this.volumeVariation = variation(volume, 0.06);
  }
  setSpatialAttenuation(value: number) {
    this.spatialAttenuation = Math.max(
      0.001,
      Math.min(1, Number.isFinite(value) ? value : 0.045),
    );
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const timer of this.timers) window.clearTimeout(timer);
    this.timers.clear();
    for (const pool of this.pools.values())
      for (const sound of pool) {
        sound.pause();
        sound.removeAttribute("src");
        sound.load();
      }
    for (const graph of this.graphs.values()) {
      graph.source.disconnect();
      graph.panner?.disconnect();
    }
    this.graphs.clear();
    this.pools.clear();
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
  }

  private playLayer(
    definition: AudioAssetDefinition,
    layer: AudioLayerDefinition,
    index: number,
    kind: "ui" | "effect",
    spatial: number | SpatialPlaybackOptions,
  ) {
    if (this.activeCount() >= this.maximumSimultaneousSounds) return;
    const key = `${definition.id}:${index}`;
    const pool = this.pools.get(key) ?? [];
    let sound = pool.find((item) => item.paused || item.ended);
    if (!sound) {
      if (pool.length >= (definition.concurrency ?? 4)) return;
      sound = new Audio(layer.url);
      sound.preload = "auto";
      pool.push(sound);
      this.pools.set(key, pool);
    }

    const options = typeof spatial === "number" ? { gain: spatial } : spatial;
    const distanceGain = definition.spatial
      ? attenuation(
          options.distance ?? 0,
          options.maxDistance ?? definition.maxDistance ?? 100,
          this.spatialAttenuation,
        )
      : 1;
    const randomVolume =
      1 +
      signedRandom() *
        Math.min(definition.volumeVariation ?? 0.04, this.volumeVariation);
    sound.volume = unit(
      definition.volume *
        layer.volume *
        this.masterVolume *
        (kind === "ui" ? this.uiVolume : this.effectsVolume) *
        unit(options.gain ?? 1) *
        distanceGain *
        randomVolume,
    );
    sound.preservesPitch = false;
    sound.playbackRate = Math.max(
      0.6,
      Math.min(
        1.6,
        1 +
          (layer.pitchOffset ?? 0) +
          signedRandom() *
            Math.min(definition.pitchVariation ?? 0.035, this.pitchVariation),
      ),
    );
    const graph = this.ensureGraph(sound);
    if (graph?.panner)
      graph.panner.pan.setValueAtTime(
        Math.max(-1, Math.min(1, options.pan ?? 0)),
        this.context?.currentTime ?? 0,
      );
    try {
      sound.currentTime = 0;
    } catch {
      // Some browsers defer seeking until metadata is available.
    }
    void sound.play().catch(() => undefined);
  }

  private ensureGraph(sound: HTMLAudioElement) {
    const existing = this.graphs.get(sound);
    if (existing) return existing;
    if (!this.context) return undefined;
    try {
      const source = this.context.createMediaElementSource(sound);
      const panner = this.context.createStereoPanner?.();
      if (panner) {
        source.connect(panner);
        panner.connect(this.context.destination);
      } else source.connect(this.context.destination);
      const graph = { source, panner };
      this.graphs.set(sound, graph);
      return graph;
    } catch {
      return undefined;
    }
  }

  private activeCount() {
    let active = 0;
    for (const pool of this.pools.values())
      for (const sound of pool) if (!sound.paused && !sound.ended) active++;
    return active;
  }
}

function unit(value: number) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
}

function signedRandom() {
  return Math.random() * 2 - 1;
}

function variation(value: number, fallback: number) {
  return Math.max(0, Math.min(0.5, Number.isFinite(value) ? value : fallback));
}

function attenuation(distance: number, maximum: number, curve: number) {
  if (!Number.isFinite(distance) || distance <= 0) return 1;
  if (!Number.isFinite(maximum) || maximum <= 0 || distance >= maximum)
    return 0;
  return (1 - distance / maximum) / (1 + distance * curve);
}
