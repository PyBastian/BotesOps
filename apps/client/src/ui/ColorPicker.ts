export interface ColorSwatch {
  label: string;
  value: string;
}

export interface ColorPickerOptions {
  label: string;
  value?: string;
  defaultValue: string;
  presets?: ColorSwatch[];
  recentLimit?: number;
  enableEyeDropper?: boolean;
  onChange: (value: string | undefined) => void;
}

export function normalizeHex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const candidate = value.trim().replace(/^#/, "");
  if (/^[\da-f]{3}$/i.test(candidate))
    return `#${[...candidate]
      .map((character) => character.repeat(2))
      .join("")}`.toLowerCase();
  return /^[\da-f]{6}$/i.test(candidate)
    ? `#${candidate.toLowerCase()}`
    : undefined;
}

export function hexToRgb(value: unknown) {
  const normalized = normalizeHex(value);
  if (!normalized) return undefined;
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number) {
  const channel = (value: number) =>
    Math.round(Math.max(0, Math.min(255, value)))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const lightness = (maximum + minimum) / 2;
  const delta = maximum - minimum;
  if (!delta) return { h: 0, s: 0, l: lightness * 100 };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue =
    maximum === red
      ? ((green - blue) / delta) % 6
      : maximum === green
        ? (blue - red) / delta + 2
        : (red - green) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  return { h: hue, s: saturation * 100, l: lightness * 100 };
}

export function hslToHex(h: number, s: number, l: number) {
  const hue = ((h % 360) + 360) % 360;
  const saturation = Math.max(0, Math.min(100, s)) / 100;
  const lightness = Math.max(0, Math.min(100, l)) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const segment = hue / 60;
  const second = chroma * (1 - Math.abs((segment % 2) - 1));
  const [red, green, blue] =
    segment < 1
      ? [chroma, second, 0]
      : segment < 2
        ? [second, chroma, 0]
        : segment < 3
          ? [0, chroma, second]
          : segment < 4
            ? [0, second, chroma]
            : segment < 5
              ? [second, 0, chroma]
              : [chroma, 0, second];
  const match = lightness - chroma / 2;
  return rgbToHex(
    (red + match) * 255,
    (green + match) * 255,
    (blue + match) * 255,
  );
}

export class ColorPicker {
  readonly element = document.createElement("fieldset");
  private readonly native = document.createElement("input");
  private readonly hue = document.createElement("input");
  private readonly hex = document.createElement("input");
  private readonly readout = document.createElement("output");
  private readonly error = document.createElement("small");
  private readonly recent = document.createElement("div");
  private readonly recentValues: string[] = [];
  private customValue?: string;
  private disposed = false;

  constructor(private readonly options: ColorPickerOptions) {
    const fallback = normalizeHex(options.defaultValue) ?? "#FFFFFF";
    this.customValue = normalizeHex(options.value);
    this.element.className = "color-picker";
    const legend = document.createElement("legend");
    legend.textContent = options.label;

    const workspace = document.createElement("div");
    workspace.className = "color-picker-workspace";
    const preview = document.createElement("span");
    preview.className = "color-picker-preview";
    preview.setAttribute("aria-hidden", "true");

    this.native.type = "color";
    this.native.className = "color-native-sv";
    this.native.setAttribute(
      "aria-label",
      `${options.label} saturation and value`,
    );
    this.native.oninput = () => this.apply(this.native.value, false);
    this.native.onchange = () => this.remember(this.native.value);

    const hueLabel = document.createElement("label");
    hueLabel.className = "color-hue";
    const hueCaption = document.createElement("span");
    hueCaption.textContent = "Hue";
    this.hue.type = "range";
    this.hue.min = "0";
    this.hue.max = "359";
    this.hue.step = "1";
    this.hue.setAttribute("aria-label", `${options.label} hue`);
    this.hue.oninput = () => {
      const rgb = hexToRgb(this.current())!;
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      this.apply(hslToHex(Number(this.hue.value), hsl.s || 60, hsl.l), false);
    };
    this.hue.onchange = () => this.remember(this.current());
    hueLabel.append(hueCaption, this.hue);

    const hexLabel = document.createElement("label");
    hexLabel.className = "color-hex";
    const hexCaption = document.createElement("span");
    hexCaption.textContent = "Hex";
    this.hex.type = "text";
    this.hex.inputMode = "text";
    this.hex.maxLength = 7;
    this.hex.autocomplete = "off";
    this.hex.spellcheck = false;
    this.hex.setAttribute("aria-label", `${options.label} hexadecimal value`);
    this.hex.oninput = () => {
      const value = normalizeHex(this.hex.value);
      this.error.textContent = value ? "" : "Use #RRGGBB.";
      this.hex.setAttribute("aria-invalid", String(!value));
      if (value) this.apply(value, false, true, false);
    };
    this.hex.onchange = () => {
      const value = normalizeHex(this.hex.value);
      if (value) this.remember(value);
      else this.sync();
    };
    hexLabel.append(hexCaption, this.hex);

    this.readout.className = "color-readout";
    this.error.className = "color-error";
    this.error.setAttribute("role", "alert");
    workspace.append(preview, this.native, hueLabel, hexLabel, this.readout);

    const actions = document.createElement("div");
    actions.className = "color-actions";
    actions.append(
      actionButton("Copy", () => void this.copy()),
      actionButton("Paste", () => void this.paste()),
      actionButton("Reset", () => this.apply(fallback, true)),
      actionButton("Clear custom", () => {
        this.customValue = undefined;
        this.options.onChange(undefined);
        this.sync();
      }),
    );
    if (options.enableEyeDropper !== false && "EyeDropper" in window)
      actions.append(actionButton("Pick from screen", () => void this.pick()));

    if (options.presets?.length) {
      const swatches = document.createElement("div");
      swatches.className = "color-swatches";
      swatches.setAttribute("aria-label", `${options.label} presets`);
      for (const preset of options.presets) {
        const value = normalizeHex(preset.value);
        if (!value) continue;
        swatches.append(this.swatch(preset.label, value));
      }
      this.element.append(legend, workspace, this.error, swatches);
    } else this.element.append(legend, workspace, this.error);
    this.recent.className = "color-swatches color-recent";
    this.recent.hidden = true;
    this.element.append(actions, this.recent);
    preview.style.background = "var(--selected-color)";
    this.element.style.setProperty("--default-color", fallback);
    this.sync();
  }

  setValue(value?: string) {
    this.customValue = normalizeHex(value);
    this.sync();
  }

  dispose() {
    this.disposed = true;
    this.element.replaceChildren();
  }

  private current() {
    return (
      this.customValue ?? normalizeHex(this.options.defaultValue) ?? "#FFFFFF"
    );
  }

  private apply(
    value: string,
    addRecent: boolean,
    emit = true,
    syncHex = true,
  ) {
    const normalized = normalizeHex(value);
    if (!normalized) return;
    this.customValue = normalized;
    if (addRecent) this.remember(normalized);
    if (emit) this.options.onChange(normalized);
    this.sync(syncHex);
  }

  private sync(syncHex = true) {
    const value = this.current();
    const rgb = hexToRgb(value)!;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    this.native.value = value.toLowerCase();
    this.hue.value = String(Math.round(hsl.h));
    if (syncHex) this.hex.value = value;
    this.hex.setAttribute("aria-invalid", "false");
    this.error.textContent = "";
    this.readout.value = `RGB ${rgb.r}, ${rgb.g}, ${rgb.b} · HSL ${Math.round(hsl.h)}°, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%`;
    this.element.style.setProperty("--selected-color", value);
  }

  private remember(value: string) {
    const normalized = normalizeHex(value);
    if (!normalized) return;
    const existing = this.recentValues.indexOf(normalized);
    if (existing >= 0) this.recentValues.splice(existing, 1);
    this.recentValues.unshift(normalized);
    this.recentValues.length = Math.min(
      this.recentValues.length,
      Math.max(0, this.options.recentLimit ?? 6),
    );
    this.recent.replaceChildren(
      ...this.recentValues.map((recent) => this.swatch(recent, recent)),
    );
    this.recent.hidden = this.recentValues.length === 0;
  }

  private swatch(label: string, value: string) {
    const control = actionButton(label, () => this.apply(value, true));
    control.className = "color-swatch";
    control.style.setProperty("--swatch", value);
    control.title = `${label} · ${value}`;
    control.setAttribute("aria-label", `${label}, ${value}`);
    return control;
  }

  private async copy() {
    try {
      await navigator.clipboard.writeText(this.current());
      this.error.textContent = "Copied.";
    } catch {
      this.error.textContent = "Clipboard access is unavailable.";
    }
  }

  private async paste() {
    try {
      const value = normalizeHex(await navigator.clipboard.readText());
      if (!value) throw new Error("invalid");
      this.apply(value, true);
    } catch {
      this.error.textContent = "Clipboard does not contain a valid hex color.";
    }
  }

  private async pick() {
    const EyeDropper = (
      window as typeof window & {
        EyeDropper?: new () => {
          open(): Promise<{ sRGBHex: string }>;
        };
      }
    ).EyeDropper;
    if (!EyeDropper) return;
    try {
      const result = await new EyeDropper().open();
      if (!this.disposed) this.apply(result.sRGBHex, true);
    } catch {
      // Cancelling the native picker is not an error.
    }
  }
}

function actionButton(label: string, action: () => void) {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = label;
  control.onclick = action;
  return control;
}
