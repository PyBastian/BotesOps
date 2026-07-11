import type { AssetProgress } from "../assets/AssetManager";

export class LoadingOverlay {
  readonly element = document.createElement("div");
  private readonly detail = document.createElement("p");
  private readonly bar = document.createElement("progress");
  private readonly startedAt = performance.now();
  private removalTimer = 0;

  constructor() {
    this.element.className = "loading-overlay";
    this.element.role = "status";
    this.element.setAttribute("aria-live", "polite");
    this.element.innerHTML =
      "<strong>Reading the captain’s charts</strong><span>Synchronizing the arena</span><span>Raising the mast</span><span>Preparing the cannon</span><span>Calling the wind</span>";
    this.detail.textContent = "Loading essential vessel assets";
    this.bar.max = 1;
    this.bar.value = 0;
    this.element.append(this.detail, this.bar);
  }

  update(progress: AssetProgress) {
    this.bar.value = progress.total ? progress.loaded / progress.total : 0;
    this.detail.textContent = progress.failed
      ? "One asset failed — using a safe visual fallback"
      : performance.now() - this.startedAt > 15_000 && progress.pending
        ? "The cursed waters are slow to answer — still loading"
        : progress.pending
          ? "Loading essential vessel assets"
          : "Entering the cursed waters";
  }

  finish() {
    this.element.classList.add("is-ready");
    this.removalTimer = window.setTimeout(() => this.element.remove(), 420);
  }

  dispose() {
    clearTimeout(this.removalTimer);
    this.element.remove();
  }
}
