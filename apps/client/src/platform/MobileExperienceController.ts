import { t } from "../i18n";

export interface MobileExperienceState {
  mobile: boolean;
  portrait: boolean;
}

type ChangeListener = (state: MobileExperienceState) => void;

export class MobileExperienceController {
  readonly element = document.createElement("aside");
  private readonly listeners = new Set<ChangeListener>();
  private readonly coarsePointer = matchMedia("(pointer: coarse)");
  private readonly noHover = matchMedia("(hover: none)");
  private readonly forcedMobile =
    new URLSearchParams(location.search).get("mobile") === "1";
  private state: MobileExperienceState = { mobile: false, portrait: false };
  private immersiveAttempted = false;
  private immersivePending = false;

  constructor(private readonly root: HTMLElement) {
    this.element.className = "rotate-device-overlay";
    this.element.dataset.rotateDevice = "true";
    this.element.setAttribute("aria-live", "polite");
    const card = document.createElement("div");
    card.className = "rotate-device-card";
    const phone = document.createElement("div");
    phone.className = "rotate-device-phone";
    phone.setAttribute("aria-hidden", "true");
    phone.append(document.createElement("span"));
    const title = document.createElement("strong");
    title.textContent = t("Rotate device");
    const copy = document.createElement("p");
    copy.textContent = t(
      "A Pique is designed for landscape play. Rotate your phone before the sea does it for you.",
    );
    card.append(phone, title, copy);
    this.element.append(card);
    document.body.append(this.element);
    window.addEventListener("resize", this.sync);
    window.addEventListener("orientationchange", this.sync);
    this.coarsePointer.addEventListener("change", this.sync);
    this.noHover.addEventListener("change", this.sync);
    window.visualViewport?.addEventListener("resize", this.sync);
    screen.orientation?.addEventListener("change", this.sync);
    this.sync();
  }

  get mobile() {
    return this.state.mobile;
  }

  get portrait() {
    return this.state.portrait;
  }

  subscribe(listener: ChangeListener) {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  requestImmersive(retry = false) {
    if (this.immersivePending || (this.immersiveAttempted && !retry)) return;
    this.immersiveAttempted = true;
    this.immersivePending = true;
    void this.enterImmersive();
  }

  dispose() {
    window.removeEventListener("resize", this.sync);
    window.removeEventListener("orientationchange", this.sync);
    this.coarsePointer.removeEventListener("change", this.sync);
    this.noHover.removeEventListener("change", this.sync);
    window.visualViewport?.removeEventListener("resize", this.sync);
    screen.orientation?.removeEventListener("change", this.sync);
    this.listeners.clear();
    this.element.remove();
  }

  private async enterImmersive() {
    try {
      if (
        !document.fullscreenElement &&
        document.documentElement.requestFullscreen
      )
        await document.documentElement.requestFullscreen();
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      if (orientation.lock) await orientation.lock("landscape");
    } catch {
      // Browsers may reject fullscreen or orientation locking without breaking entry.
    } finally {
      this.immersivePending = false;
      this.sync();
    }
  }

  private sync = () => {
    const forced =
      this.forcedMobile ||
      new URLSearchParams(location.search).get("mobile") === "1";
    const mobile =
      forced ||
      navigator.maxTouchPoints > 0 ||
      (this.coarsePointer.matches && this.noHover.matches);
    const viewport = window.visualViewport;
    const width = viewport?.width ?? window.innerWidth;
    const height = viewport?.height ?? window.innerHeight;
    const portrait = mobile && height > width;
    const next = { mobile, portrait };
    this.root.dataset.mobile = String(mobile);
    this.root.dataset.mobilePortrait = String(portrait);
    this.element.hidden = !portrait;
    this.element.setAttribute("aria-hidden", String(!portrait));
    if (
      next.mobile === this.state.mobile &&
      next.portrait === this.state.portrait
    )
      return;
    this.state = next;
    this.listeners.forEach((listener) => listener(next));
  };
}
