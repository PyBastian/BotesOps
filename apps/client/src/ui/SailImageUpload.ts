import { ColorPicker, normalizeHex } from "./ColorPicker";
import {
  formatBytes,
  processSailImage,
  type SailImageMime,
  type SailImageLimits,
} from "./SailImageProcessor";
import { t } from "../i18n";

export const SAIL_IMAGE_FIT_MODES = [
  "COVER",
  "CONTAIN",
  "STRETCH",
  "CENTER_CROP",
] as const;
export type SailImageFit = (typeof SAIL_IMAGE_FIT_MODES)[number];

export interface CustomSailSettings {
  assetId: string;
  fit: SailImageFit;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  mirrorX: boolean;
  mirrorY: boolean;
  opacity: number;
  tint?: string;
  preserveColors: boolean;
}

export interface SailImageUploadOptions {
  value?: CustomSailSettings;
  limits?: Partial<SailImageLimits>;
  allowedMimeTypes?: readonly SailImageMime[];
  fitModes?: readonly SailImageFit[];
  uploadUrl?: string;
  clientToken?: string;
  enableTintEyeDropper?: boolean;
  recentColorCount?: number;
  onChange: (value: CustomSailSettings | undefined) => void;
  onSuccess?: () => void;
  onError?: () => void;
}

const DEFAULT_SETTINGS: Omit<CustomSailSettings, "assetId"> = {
  fit: "COVER",
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  mirrorX: false,
  mirrorY: false,
  opacity: 1,
  preserveColors: true,
};

export class SailImageUpload {
  readonly element = document.createElement("section");
  private readonly input = document.createElement("input");
  private readonly drop = document.createElement("div");
  private readonly preview = document.createElement("img");
  private readonly previewFrame = document.createElement("div");
  private readonly metadata = document.createElement("small");
  private readonly status = document.createElement("p");
  private readonly controls = document.createElement("div");
  private readonly fit = document.createElement("select");
  private readonly tint: ColorPicker;
  private readonly ranges = new Map<
    "scale" | "offsetX" | "offsetY" | "rotation" | "opacity",
    { input: HTMLInputElement; output: HTMLOutputElement }
  >();
  private readonly mirrorX = document.createElement("input");
  private readonly mirrorY = document.createElement("input");
  private readonly preserveColors = document.createElement("input");
  private value?: CustomSailSettings;
  private objectUrl?: string;
  private request?: AbortController;
  private disposed = false;

  constructor(private readonly options: SailImageUploadOptions) {
    this.value = sanitizeSettings(options.value);
    this.element.className = "custom-sail-upload";
    const heading = document.createElement("div");
    heading.className = "custom-sail-heading";
    const title = document.createElement("strong");
    title.textContent = t("Custom Sail Image");
    const note = document.createElement("small");
    note.textContent = t(
      "PNG, JPEG, or WebP · processed locally before upload",
    );
    heading.append(title, note);

    this.input.type = "file";
    this.input.accept = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
    this.input.className = "visually-hidden";
    this.input.tabIndex = -1;
    this.input.setAttribute("aria-label", t("Choose a custom sail image"));
    this.input.onchange = () => {
      const file = this.input.files?.[0];
      if (file) void this.process(file);
    };

    this.drop.className = "sail-drop-zone";
    this.drop.tabIndex = 0;
    this.drop.setAttribute("role", "button");
    this.drop.setAttribute(
      "aria-label",
      t("Drop a sail image or choose a file"),
    );
    this.drop.textContent = t("Drop image here or choose file");
    this.drop.onclick = () => this.input.click();
    this.drop.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        this.input.click();
      }
    };
    this.drop.ondragover = (event) => {
      event.preventDefault();
      this.drop.classList.add("dragging");
    };
    this.drop.ondragleave = () => this.drop.classList.remove("dragging");
    this.drop.ondrop = (event) => {
      event.preventDefault();
      this.drop.classList.remove("dragging");
      const file = event.dataTransfer?.files[0];
      if (file) void this.process(file);
    };

    this.previewFrame.className = "sail-image-preview";
    this.preview.alt = t("Custom sail crop preview");
    this.preview.hidden = true;
    this.previewFrame.append(this.preview);
    this.metadata.className = "sail-image-metadata";
    this.status.className = "sail-upload-status";
    this.status.setAttribute("role", "status");
    this.status.setAttribute("aria-live", "polite");

    this.controls.className = "sail-image-controls";
    this.controls.append(this.selectField());
    this.controls.append(
      this.rangeField(t("Scale"), "scale", 0.25, 4, 0.01),
      this.rangeField(t("Horizontal position"), "offsetX", -1, 1, 0.01),
      this.rangeField(t("Vertical position"), "offsetY", -1, 1, 0.01),
      this.rangeField(t("Rotation"), "rotation", -180, 180, 1),
      this.rangeField(t("Opacity"), "opacity", 0, 1, 0.01),
      this.checkField(t("Mirror horizontally"), this.mirrorX, "mirrorX"),
      this.checkField(t("Mirror vertically"), this.mirrorY, "mirrorY"),
      this.checkField(
        t("Preserve image colors"),
        this.preserveColors,
        "preserveColors",
      ),
    );

    this.tint = new ColorPicker({
      label: t("Image tint"),
      value: this.value?.tint,
      defaultValue: "#FFFFFF",
      recentLimit: options.recentColorCount,
      enableEyeDropper: options.enableTintEyeDropper,
      onChange: (tint) => this.patch({ tint }),
    });
    this.tint.element.classList.add("compact-color-picker");
    this.controls.append(this.tint.element);

    const actions = document.createElement("div");
    actions.className = "sail-upload-actions";
    actions.append(
      actionButton(t("Replace"), () => this.input.click()),
      actionButton(t("Remove"), () => this.remove()),
      actionButton(t("Reset adjustments"), () => this.resetAdjustments()),
    );
    this.element.append(
      heading,
      this.drop,
      this.input,
      this.previewFrame,
      this.metadata,
      this.status,
      this.controls,
      actions,
    );
    this.syncControls();
    if (this.value) {
      this.preview.src = `/api/sail-assets/${encodeURIComponent(this.value.assetId)}`;
      this.preview.hidden = false;
      this.metadata.textContent = `Asset ${this.value.assetId.slice(0, 12)}…`;
    }
    this.updatePreview();
  }

  setValue(value?: CustomSailSettings) {
    const previousAssetId = this.value?.assetId;
    this.value = sanitizeSettings(value);
    if (!this.value) {
      this.releaseObjectUrl();
      this.preview.removeAttribute("src");
      this.preview.hidden = true;
      this.metadata.textContent = "";
    } else if (!this.objectUrl || previousAssetId !== this.value.assetId) {
      if (previousAssetId !== this.value.assetId) this.releaseObjectUrl();
      this.preview.src = `/api/sail-assets/${encodeURIComponent(this.value.assetId)}`;
      this.preview.hidden = false;
      this.metadata.textContent = `Asset ${this.value.assetId.slice(0, 12)}…`;
    }
    this.syncControls();
    this.updatePreview();
  }

  dispose() {
    this.disposed = true;
    this.request?.abort();
    this.releaseObjectUrl();
    this.tint.dispose();
    this.input.value = "";
    this.element.replaceChildren();
  }

  private async process(file: File) {
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    this.setStatus(t("Processing image…"), false, true);
    try {
      if (
        this.options.allowedMimeTypes?.length &&
        !this.options.allowedMimeTypes.includes(file.type as SailImageMime)
      )
        throw new Error("This server does not allow that image format.");
      const image = await processSailImage(
        file,
        this.options.limits,
        request.signal,
      );
      request.signal.throwIfAborted();
      this.releaseObjectUrl();
      this.objectUrl = URL.createObjectURL(image.blob);
      this.preview.src = this.objectUrl;
      this.preview.hidden = false;
      this.metadata.textContent = `${image.filename} · ${image.sourceWidth}×${image.sourceHeight} · ${formatBytes(image.sourceBytes)} → ${image.width}×${image.height} · ${formatBytes(image.processedBytes)} · ${image.hash.slice(0, 10)}…`;
      this.updatePreview();
      this.setStatus(t("Uploading sanitized image…"), false, true);

      const response = await fetch(
        this.options.uploadUrl ?? "/api/sail-assets",
        {
          method: "POST",
          headers: {
            "Content-Type": image.mime,
            "X-Sail-Client-Token":
              this.options.clientToken ?? sailUploadClientToken(),
          },
          body: image.blob,
          signal: request.signal,
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        assetId?: unknown;
        error?: unknown;
      };
      if (!response.ok)
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : `Upload failed (${response.status}).`,
        );
      if (
        typeof result.assetId !== "string" ||
        !/^[\da-f]{64}$/i.test(result.assetId)
      )
        throw new Error("Upload response did not include a valid asset ID.");
      this.value = {
        ...DEFAULT_SETTINGS,
        ...this.value,
        assetId: result.assetId.toLowerCase(),
      };
      this.syncControls();
      this.options.onChange({ ...this.value });
      this.setStatus(t("Custom sail uploaded."));
      this.options.onSuccess?.();
    } catch (error) {
      if (request.signal.aborted || this.disposed) return;
      this.setStatus(
        error instanceof Error ? t(error.message) : t("Image upload failed."),
        true,
      );
      this.options.onError?.();
    } finally {
      if (this.request === request) this.request = undefined;
    }
  }

  private selectField() {
    const label = document.createElement("label");
    label.className = "workshop-field";
    const caption = document.createElement("span");
    caption.textContent = t("Fit");
    const modes = this.options.fitModes?.length
      ? this.options.fitModes
      : SAIL_IMAGE_FIT_MODES;
    for (const mode of modes) {
      const option = document.createElement("option");
      option.value = mode;
      option.textContent = t(
        mode
          .toLowerCase()
          .replaceAll("_", " ")
          .replace(/^./, (letter) => letter.toUpperCase()),
      );
      this.fit.append(option);
    }
    this.fit.onchange = () =>
      this.patch({ fit: this.fit.value as SailImageFit });
    label.append(caption, this.fit);
    return label;
  }

  private rangeField(
    label: string,
    key: "scale" | "offsetX" | "offsetY" | "rotation" | "opacity",
    minimum: number,
    maximum: number,
    step: number,
  ) {
    const wrapper = document.createElement("label");
    wrapper.className = "sail-adjustment";
    const caption = document.createElement("span");
    caption.textContent = label;
    const output = document.createElement("output");
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(minimum);
    input.max = String(maximum);
    input.step = String(step);
    input.setAttribute("aria-label", label);
    input.oninput = () => this.patch({ [key]: Number(input.value) });
    wrapper.append(caption, output, input);
    this.ranges.set(key, { input, output });
    return wrapper;
  }

  private checkField(
    label: string,
    input: HTMLInputElement,
    key: "mirrorX" | "mirrorY" | "preserveColors",
  ) {
    const wrapper = document.createElement("label");
    wrapper.className = "sail-check";
    input.type = "checkbox";
    input.onchange = () => this.patch({ [key]: input.checked });
    wrapper.append(input, document.createTextNode(label));
    return wrapper;
  }

  private patch(patch: Partial<CustomSailSettings>) {
    if (!this.value) return;
    this.value = sanitizeSettings({ ...this.value, ...patch });
    if (!this.value) return;
    this.options.onChange({ ...this.value });
    this.syncControls();
    this.updatePreview();
  }

  private remove() {
    this.request?.abort();
    this.request = undefined;
    this.value = undefined;
    this.releaseObjectUrl();
    this.preview.removeAttribute("src");
    this.preview.hidden = true;
    this.metadata.textContent = "";
    this.input.value = "";
    this.options.onChange(undefined);
    this.setStatus(t("Custom sail removed."));
    this.syncControls();
  }

  private resetAdjustments() {
    if (!this.value) return;
    this.value = { assetId: this.value.assetId, ...DEFAULT_SETTINGS };
    this.options.onChange({ ...this.value });
    this.syncControls();
    this.updatePreview();
    this.setStatus(t("Image adjustments reset."));
  }

  private syncControls() {
    const value = this.value ?? { assetId: "", ...DEFAULT_SETTINGS };
    this.controls.classList.toggle("disabled", !this.value);
    this.fit.value = value.fit;
    for (const [key, control] of this.ranges) {
      control.input.value = String(value[key]);
      control.input.disabled = !this.value;
      control.output.value =
        key === "rotation"
          ? `${Math.round(value[key])}°`
          : key === "opacity"
            ? `${Math.round(value[key] * 100)}%`
            : value[key].toFixed(2);
    }
    this.fit.disabled = !this.value;
    this.mirrorX.checked = value.mirrorX;
    this.mirrorY.checked = value.mirrorY;
    this.preserveColors.checked = value.preserveColors;
    this.mirrorX.disabled = !this.value;
    this.mirrorY.disabled = !this.value;
    this.preserveColors.disabled = !this.value;
    this.tint.setValue(value.tint);
  }

  private updatePreview() {
    const value = this.value ?? { assetId: "", ...DEFAULT_SETTINGS };
    this.preview.style.objectFit =
      value.fit === "CONTAIN"
        ? "contain"
        : value.fit === "STRETCH"
          ? "fill"
          : "cover";
    this.preview.style.transform = `translate(${value.offsetX * 50}%, ${value.offsetY * 50}%) rotate(${value.rotation}deg) scale(${value.scale * (value.mirrorX ? -1 : 1)}, ${value.scale * (value.mirrorY ? -1 : 1)})`;
    this.preview.style.opacity = String(value.opacity);
    this.previewFrame.style.setProperty(
      "--sail-image-tint",
      normalizeHex(value.tint) ?? "#FFFFFF",
    );
    this.previewFrame.classList.toggle(
      "tinted",
      Boolean(value.tint && !value.preserveColors),
    );
  }

  private setStatus(message: string, error = false, loading = false) {
    this.status.textContent = t(message);
    this.status.classList.toggle("error", error);
    this.element.classList.toggle("loading", loading);
  }

  private releaseObjectUrl() {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = undefined;
  }
}

export function sanitizeSettings(
  value: CustomSailSettings | undefined,
): CustomSailSettings | undefined {
  if (!value || !/^[\da-f]{64}$/i.test(value.assetId)) return undefined;
  const fit = SAIL_IMAGE_FIT_MODES.includes(value.fit)
    ? value.fit
    : DEFAULT_SETTINGS.fit;
  const number = (
    candidate: unknown,
    fallback: number,
    min: number,
    max: number,
  ) =>
    typeof candidate === "number" && Number.isFinite(candidate)
      ? Math.max(min, Math.min(max, candidate))
      : fallback;
  return {
    assetId: value.assetId.toLowerCase(),
    fit,
    scale: number(value.scale, 1, 0.25, 4),
    offsetX: number(value.offsetX, 0, -1, 1),
    offsetY: number(value.offsetY, 0, -1, 1),
    rotation: number(value.rotation, 0, -180, 180),
    mirrorX: value.mirrorX === true,
    mirrorY: value.mirrorY === true,
    opacity: number(value.opacity, 1, 0, 1),
    tint: normalizeHex(value.tint),
    preserveColors: value.preserveColors !== false,
  };
}

function sailUploadClientToken() {
  const key = "tidefire:sail-upload-client";
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && /^[\w-]{16,128}$/.test(existing)) return existing;
    const token = crypto.randomUUID();
    sessionStorage.setItem(key, token);
    return token;
  } catch {
    return crypto.randomUUID();
  }
}

function actionButton(label: string, action: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.onclick = action;
  return button;
}
