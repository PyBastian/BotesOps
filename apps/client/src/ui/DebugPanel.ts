export interface DebugValues {
  fps: number;
  room: string;
  session: string;
  players: number;
  tick: number;
  sequence: number;
  acknowledged: number;
  pending: number;
  rtt: number;
  state: string;
  authoritative: { x: number; z: number };
  predicted: { x: number; z: number };
  correction: number;
  assets?: {
    loaded: number;
    failed: number;
    pending: number;
    triangles: number;
    calls: number;
    textures: number;
    geometries: number;
    effects: string;
    clouds: string;
    quality: string;
    qualityReason: string;
    qualityFps: number;
    shadows: boolean;
    renderMs: number;
    aimMs: number;
    frameMs: number;
  };
}
export class DebugPanel {
  readonly element = document.createElement("pre");
  private visible = false;
  constructor() {
    this.element.className = "debug hidden";
    window.addEventListener("keydown", this.toggle);
  }
  update(v: DebugValues) {
    const a = v.assets;
    this.element.textContent = `FPS ${v.fps}\nRoom ${v.room}  Session ${v.session.slice(0, 8)}\nPlayers ${v.players}  Tick ${v.tick}\nInput ${v.sequence}  Ack ${v.acknowledged}  Pending ${v.pending}\nRTT ${v.rtt} ms  ${v.state}\nAuth ${v.authoritative.x.toFixed(2)}, ${v.authoritative.z.toFixed(2)}\nPred ${v.predicted.x.toFixed(2)}, ${v.predicted.z.toFixed(2)}  Δ ${v.correction.toFixed(3)}${a ? `\nAssets ${a.loaded} loaded · ${a.pending} pending · ${a.failed} failed\nRender ${a.triangles} tris · ${a.calls} calls · ${a.textures} tex · ${a.geometries} geo\nFrame CPU ${a.frameMs.toFixed(1)} ms · Aim ${a.aimMs.toFixed(1)} ms · Render ${a.renderMs.toFixed(1)} ms\nQuality ${a.quality} · ${a.qualityFps} FPS · ${a.qualityReason}\nEffects ${a.effects} · Clouds ${a.clouds} · Shadows ${a.shadows ? "on" : "off"}` : ""}`;
  }
  dispose() {
    window.removeEventListener("keydown", this.toggle);
    this.element.remove();
  }
  private toggle = (event: KeyboardEvent) => {
    if (event.code === "F3") {
      event.preventDefault();
      this.visible = !this.visible;
      this.element.classList.toggle("hidden", !this.visible);
    }
  };
}
