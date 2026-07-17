import type { AssetProgress } from "../assets/AssetManager";
import { t } from "../i18n";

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
    for (const label of [
      "Reading the captain’s charts",
      "Synchronizing the arena",
      "Raising the mast",
      "Preparing the cannon",
      "Calling the wind",
    ]) {
      const item = document.createElement("span");
      item.textContent = t(label);
      this.element.append(item);
    }
    this.detail.textContent = t("Loading essential vessel assets");
    this.bar.max = 1;
    this.bar.value = 0;
    this.element.append(this.detail, this.bar);
  }

  update(progress: AssetProgress) {
    this.bar.value = progress.total ? progress.loaded / progress.total : 0;
    this.detail.textContent = progress.failed
      ? t("One asset failed — using a safe visual fallback")
      : performance.now() - this.startedAt > 15_000 && progress.pending
        ? t("The cursed waters are slow to answer — still loading")
        : progress.pending
          ? t("Loading essential vessel assets")
          : t("Entering the cursed waters");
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
