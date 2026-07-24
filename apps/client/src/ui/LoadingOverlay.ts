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
      "Checking whether the hull still floats",
      "Calling the cursed current",
      "Tightening wet ropes",
      "Loading the cannon badly",
      "Pretending this was a good idea",
    ]) {
      const item = document.createElement("span");
      item.textContent = t(label);
      this.element.append(item);
    }
    this.detail.textContent = t("Loading what keeps the boat afloat");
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
          ? t("Loading what keeps the boat afloat")
          : t("Straight into the cursed current");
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
