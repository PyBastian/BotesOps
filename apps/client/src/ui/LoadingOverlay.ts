import type { AssetProgress } from "../assets/AssetManager";

export class LoadingOverlay {
  readonly element = document.createElement("div");
  private readonly detail = document.createElement("p");
  private readonly bar = document.createElement("progress");

  constructor() {
    this.element.className = "loading-overlay";
    this.element.innerHTML = "<strong>Preparing the arena</strong><span>Connecting to room</span><span>Loading boat</span><span>Loading environment</span><span>Loading audio</span>";
    this.detail.textContent = "Loading boat and cannon visuals";
    this.bar.max = 1;
    this.bar.value = 0;
    this.element.append(this.detail, this.bar);
  }

  update(progress: AssetProgress) {
    this.bar.value = progress.total ? progress.loaded / progress.total : 0;
    this.detail.textContent = progress.failed ? "Using a safe visual fallback" : progress.pending ? "Loading boat and cannon visuals" : "Arena ready";
  }

  finish() {
    this.element.classList.add("is-ready");
    window.setTimeout(() => this.element.remove(), 420);
  }
}
