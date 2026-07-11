import { audioAssets } from "./audioAssets";

export class AudioManager {
  private readonly pools = new Map<string, HTMLAudioElement[]>();
  private unlocked = false;
  private masterVolume = 1;
  private effectsVolume = 1;
  private uiVolume = 1;

  unlock() {
    this.unlocked = true;
  }

  play(id: string, kind: "ui" | "effect" = "effect", spatialGain = 1) {
    const definition = audioAssets[id];
    if (!definition || !this.unlocked) return;
    const pool = this.pools.get(id) ?? [];
    let sound = pool.find((item) => item.paused || item.ended);
    if (!sound) {
      if (pool.length >= 4) return;
      sound = new Audio(definition.url);
      pool.push(sound);
      this.pools.set(id, pool);
    }
    sound.currentTime = 0;
    sound.volume = Math.min(
      1,
      definition.volume *
        this.masterVolume *
        (kind === "ui" ? this.uiVolume : this.effectsVolume) *
        spatialGain,
    );
    void sound.play().catch(() => undefined);
  }

  setMasterVolume(value: number) {
    this.masterVolume = Math.max(0, Math.min(1, value));
  }
  setEffectsVolume(value: number) {
    this.effectsVolume = Math.max(0, Math.min(1, value));
  }
  setUiVolume(value: number) {
    this.uiVolume = Math.max(0, Math.min(1, value));
  }
  dispose() {
    for (const pool of this.pools.values())
      for (const sound of pool) {
        sound.pause();
        sound.src = "";
      }
    this.pools.clear();
  }
}
