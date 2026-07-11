import {
  Color,
  BoxGeometry,
  CylinderGeometry,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  DirectionalLight,
  Fog,
  PointLight,
} from "three";
import {
  createOceanConfig,
  PlayerState,
  type PlayerLoadoutSelection,
} from "@game/protocol";
import type { SailState } from "@game/protocol";
import { AssetManager } from "../assets/AssetManager";
import { OceanRenderer } from "./naval/OceanRenderer";
import { PlayerEntity } from "./PlayerEntity";
import { disposeObject } from "./ResourceTracker";

export class CustomizationPreviewRenderer {
  readonly element = document.createElement("canvas");
  readonly ready: Promise<void>;
  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(38, 1, 0.1, 100);
  private readonly scene = new Scene();
  private readonly assets = new AssetManager();
  private readonly ocean: OceanRenderer;
  private readonly player: PlayerEntity;
  private readonly playerState = new PlayerState();
  private angle = 0.65;
  private elevation = 0.55;
  private distance = 10;
  private pointerId?: number;
  private previousX = 0;
  private previousY = 0;
  private inactive = 0;
  private frame = 0;
  private previewSail: SailState = "FULL";

  constructor(
    private readonly container: HTMLElement,
    selection: PlayerLoadoutSelection,
  ) {
    this.element.className = "preview-canvas";
    this.renderer = new WebGLRenderer({
      canvas: this.element,
      antialias: true,
      alpha: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = "srgb";
    this.renderer.toneMapping = 4;
    this.renderer.toneMappingExposure = 1.08;
    this.scene.background = new Color(0x0b2534);
    this.scene.fog = new Fog(0x0b2534, 13, 34);
    this.scene.add(new HemisphereLight(0xd8f5ff, 0x243c4f, 1.8));
    const sun = new DirectionalLight(0xffe4bd, 2.4);
    sun.position.set(-8, 14, 6);
    this.scene.add(sun);
    this.ocean = new OceanRenderer(30, createOceanConfig(17, 0.25));
    this.scene.add(this.ocean.mesh);
    const workshop = new Mesh(
      new CylinderGeometry(5.2, 5.7, 0.45, 12),
      new MeshStandardMaterial({ color: 0x513c2d, roughness: 0.82 }),
    );
    workshop.position.y = -0.38;
    workshop.receiveShadow = true;
    this.scene.add(workshop);
    const dock = new Mesh(
      new BoxGeometry(12, 0.28, 3.2),
      new MeshStandardMaterial({ color: 0x2b2527, roughness: 0.92 }),
    );
    dock.position.set(0, -0.1, -3.4);
    this.scene.add(dock);
    for (const x of [-4.6, 4.6]) {
      const post = new Mesh(
        new BoxGeometry(0.28, 3.8, 0.28),
        new MeshStandardMaterial({ color: 0x19171a, roughness: 0.9 }),
      );
      post.position.set(x, 1.8, -3.4);
      this.scene.add(post);
      const lantern = new PointLight(0xc58a52, 1.8, 8, 2);
      lantern.position.set(x, 3.1, -3.1);
      this.scene.add(lantern);
    }
    Object.assign(this.playerState, {
      // The workshop has its own title; avoid duplicating the in-game nameplate
      // inside the preview scene.
      displayName: "",
      x: 0,
      y: 0.55,
      z: 0,
      color: 0x1677b8,
      invulnerable: false,
      hullColorId: selection.cosmeticProfile.hullColorId,
      secondaryColorId: selection.cosmeticProfile.secondaryColorId,
      trimColorId: selection.cosmeticProfile.trimColorId,
      hullPatternId: selection.cosmeticProfile.hullPatternId,
      emblemId: selection.cosmeticProfile.emblemId,
      weaponFinishId: selection.cosmeticProfile.weaponFinishId,
      sailColorId: selection.sailCosmeticProfile.sailColorId,
      sailPatternId: selection.sailCosmeticProfile.sailPatternId,
      sailEmblemId: selection.sailCosmeticProfile.sailEmblemId,
      ropeColorId: selection.sailCosmeticProfile.ropeColorId,
      sailState: this.previewSail,
      targetSailState: this.previewSail,
      sailDeployment: 1,
    });
    this.player = new PlayerEntity(this.playerState, false);
    this.player.setWind({
      directionX: 0.65,
      directionZ: 0.76,
      speed: 7,
      gustMultiplier: 1.1,
      simulationTime: 0,
    });
    this.scene.add(this.player.root);
    this.setSelection(selection);
    this.ready = Promise.all([
      this.assets
        .loadModel("boat-speed-a")
        .then((model) => this.player.setBoatTemplate(model))
        .catch(() => undefined),
      this.assets
        .loadModel("cannon")
        .then((model) => this.player.setCannonTemplate(model))
        .catch(() => undefined),
    ]).then(() => undefined);
    this.element.addEventListener("pointerdown", this.pointerDown);
    this.element.addEventListener("pointermove", this.pointerMove);
    this.element.addEventListener("pointerup", this.pointerUp);
    this.element.addEventListener("pointercancel", this.pointerUp);
    this.element.addEventListener("wheel", this.wheel, { passive: false });
    window.addEventListener("keydown", this.keydown);
    window.addEventListener("resize", this.resize);
    container.append(this.element);
    this.resize();
    this.frame = requestAnimationFrame(this.render);
    // CustomizationView mounts its host after constructing the renderer.
    // Re-measure on the next frame so the canvas is not left at 1x1.
    requestAnimationFrame(this.resize);
  }

  setSelection(selection: PlayerLoadoutSelection) {
    Object.assign(this.playerState, {
      boatDefinitionId: selection.boatDefinitionId,
      weaponDefinitionId: selection.weaponDefinitionId,
      ammunitionDefinitionId: selection.ammunitionDefinitionId,
      hullColorId: selection.cosmeticProfile.hullColorId,
      secondaryColorId: selection.cosmeticProfile.secondaryColorId,
      trimColorId: selection.cosmeticProfile.trimColorId,
      hullPatternId: selection.cosmeticProfile.hullPatternId,
      emblemId: selection.cosmeticProfile.emblemId,
      weaponFinishId: selection.cosmeticProfile.weaponFinishId,
      sailColorId: selection.sailCosmeticProfile.sailColorId,
      sailPatternId: selection.sailCosmeticProfile.sailPatternId,
      sailEmblemId: selection.sailCosmeticProfile.sailEmblemId,
      ropeColorId: selection.sailCosmeticProfile.ropeColorId,
    });
    this.player.setCosmetics(
      selection.cosmeticProfile,
      selection.sailCosmeticProfile,
    );
    this.setPreviewSail(this.previewSail);
  }

  resetCamera() {
    this.angle = 0.65;
    this.elevation = 0.55;
    this.distance = 10;
    this.inactive = 0;
  }

  firePreview() {
    this.player.fire();
  }

  private resize = () => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  private pointerDown = (event: PointerEvent) => {
    this.pointerId = event.pointerId;
    this.previousX = event.clientX;
    this.previousY = event.clientY;
    this.inactive = 0;
    this.element.setPointerCapture(event.pointerId);
  };

  private pointerMove = (event: PointerEvent) => {
    const bounds = this.element.getBoundingClientRect();
    const aimYaw = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2.2;
    const aimPitch = Math.max(
      0.08,
      Math.min(
        1.05,
        0.42 + (0.5 - (event.clientY - bounds.top) / bounds.height) * 0.8,
      ),
    );
    this.player.setPreviewAim(aimYaw, aimPitch);
    if (this.pointerId !== event.pointerId) return;
    this.angle -= (event.clientX - this.previousX) * 0.008;
    this.elevation = Math.max(
      0.18,
      Math.min(1.15, this.elevation + (event.clientY - this.previousY) * 0.006),
    );
    this.previousX = event.clientX;
    this.previousY = event.clientY;
    this.inactive = 0;
  };

  private pointerUp = (event: PointerEvent) => {
    if (this.pointerId === event.pointerId) this.pointerId = undefined;
  };

  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    this.distance = Math.max(
      6,
      Math.min(17, this.distance + Math.sign(event.deltaY) * 0.7),
    );
    this.inactive = 0;
  };

  private keydown = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() === "q")
      this.setPreviewSail(this.previewSail === "FULL" ? "HALF" : "FURLED");
    if (event.key.toLowerCase() === "e")
      this.setPreviewSail(this.previewSail === "FURLED" ? "HALF" : "FULL");
  };

  private setPreviewSail(state: SailState) {
    this.previewSail = state;
    this.playerState.sailState = state;
    this.playerState.targetSailState = state;
    this.playerState.sailDeployment =
      state === "FURLED" ? 0 : state === "HALF" ? 0.5 : 1;
    this.player.setState(this.playerState);
  }

  private render = (now: number) => {
    const time = now * 0.001;
    this.inactive += 1 / 60;
    if (this.inactive > 1.5 && this.pointerId === undefined)
      this.angle += 0.0018;
    this.camera.position.set(
      Math.sin(this.angle) * this.distance,
      2.2 + Math.sin(this.elevation) * this.distance * 0.42,
      Math.cos(this.angle) * this.distance,
    );
    this.camera.lookAt(new Vector3(0, 0.85, 0));
    this.player.root.rotation.x = Math.sin(time * 0.9) * 0.035;
    this.player.root.rotation.z = Math.cos(time * 0.7) * 0.045;
    this.player.setWind({
      directionX: 0.65,
      directionZ: 0.76,
      speed: 7,
      gustMultiplier: 1.05 + Math.sin(time * 0.8) * 0.12,
      simulationTime: time,
    });
    this.player.step(1 / 60);
    this.ocean.update(time);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
    this.element.removeEventListener("pointerdown", this.pointerDown);
    this.element.removeEventListener("pointermove", this.pointerMove);
    this.element.removeEventListener("pointerup", this.pointerUp);
    this.element.removeEventListener("pointercancel", this.pointerUp);
    this.element.removeEventListener("wheel", this.wheel);
    window.removeEventListener("keydown", this.keydown);
    this.player.dispose();
    this.ocean.dispose();
    disposeObject(this.scene);
    this.assets.dispose();
    this.renderer.dispose();
    this.element.remove();
  }
}
