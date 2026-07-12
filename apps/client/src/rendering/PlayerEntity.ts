import {
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  RingGeometry,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  type Material,
  type Object3D,
} from "three";
import {
  DEFAULT_PLAYER_LOADOUT,
  HULL_COLORS,
  SECONDARY_COLORS,
  WEAPON_FINISHES,
  presetValue,
  type BoatCosmeticProfile,
  type SailCosmeticProfile,
  type SailImageFit,
  type PlayerState,
  type WindState,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
import { boatVisuals } from "../assets/AssetCatalog";
import { BOAT_MATERIAL_PROFILES } from "./materialProfiles";
import { disposeObject } from "./ResourceTracker";
import { SAIL_HEIGHT, SAIL_WIDTH, sailBounds } from "./sailGeometry";
import { ChargeIndicator, type ChargeIndicatorState } from "./ChargeIndicator";
import {
  acquireSailTexture,
  releaseSailTexture,
} from "./SailTextureCache";
import { apparentWind, sailResponse } from "./sailDynamics";

function label(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = "600 26px system-ui";
    context.textAlign = "center";
    context.fillStyle = "#f5fbff";
    context.shadowColor = "#061b27";
    context.shadowBlur = 5;
    context.fillText(name, 128, 40);
  }
  const sprite = new Sprite(
    new SpriteMaterial({
      map: new CanvasTexture(canvas),
      transparent: true,
      alphaTest: 0.01,
      depthTest: false,
    }),
  );
  sprite.position.y = 3.2;
  sprite.scale.set(5, 1.25, 1);
  sprite.name = "PlayerNameLabel";
  return sprite;
}

function cloneMaterials(root: Object3D) {
  root.traverse((object) => {
    const mesh = object as Object3D & { material?: Material | Material[] };
    if (Array.isArray(mesh.material))
      mesh.material = mesh.material.map((item) => item.clone());
    else if (mesh.material) mesh.material = mesh.material.clone();
  });
}

function woodTexture(color: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = new Color(color).getStyle();
  context.fillRect(0, 0, 256, 256);
  context.globalAlpha = 0.2;
  context.strokeStyle = "#1b100c";
  context.lineWidth = 2;
  for (let y = -20; y < 280; y += 22) {
    context.beginPath();
    context.moveTo(-10, y);
    context.bezierCurveTo(70, y - 8, 150, y + 9, 266, y - 3);
    context.stroke();
  }
  context.globalAlpha = 1;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1, 2);
  return texture;
}

function woodMaterial(color: number, roughness = 0.88) {
  return new MeshStandardMaterial({
    color: 0xffffff,
    map: woodTexture(color),
    roughness,
    metalness: 0.02,
  });
}

function fallbackBoat() {
  const group = new Group();
  const hullMaterial = woodMaterial(0x593522);
  const deckMaterial = woodMaterial(0x9a6c43, 0.94);
  const trimMaterial = new MeshStandardMaterial({
    color: 0x181518,
    roughness: 0.78,
  });
  const ironMaterial = new MeshStandardMaterial({
    color: 0x252326,
    roughness: 0.58,
    metalness: 0.48,
  });
  const shape = new Shape();
  shape.moveTo(-0.76, -1.62);
  shape.lineTo(0.76, -1.62);
  shape.quadraticCurveTo(1.02, -0.42, 0.7, 0.88);
  shape.quadraticCurveTo(0.43, 1.55, 0, 1.92);
  shape.quadraticCurveTo(-0.43, 1.55, -0.7, 0.88);
  shape.quadraticCurveTo(-1.02, -0.42, -0.76, -1.62);
  shape.closePath();
  const hull = new Mesh(
    new ExtrudeGeometry(shape, {
      depth: 0.62,
      bevelEnabled: true,
      bevelSize: 0.13,
      bevelThickness: 0.14,
      bevelSegments: 2,
    }),
    hullMaterial,
  );
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.12;
  hull.name = "FallbackBoatHull";
  const innerHull = new Mesh(
    new BoxGeometry(1.16, 0.24, 2.55),
    woodMaterial(0x39231a, 0.92),
  );
  innerHull.name = "InnerHull";
  innerHull.position.set(0, 0.48, -0.12);
  const deck = new Mesh(new BoxGeometry(1.25, 0.12, 2.5), deckMaterial);
  deck.name = "Deck";
  deck.position.set(0, 0.66, -0.08);
  const gunwaleGeometry = new BoxGeometry(0.1, 0.1, 2.5);
  const gunwaleLeft = new Mesh(gunwaleGeometry, trimMaterial);
  gunwaleLeft.name = "GunwaleLeft";
  gunwaleLeft.position.set(-0.66, 0.76, -0.08);
  const gunwaleRight = new Mesh(gunwaleGeometry, trimMaterial);
  gunwaleRight.name = "GunwaleRight";
  gunwaleRight.position.set(0.66, 0.76, -0.08);
  const rudder = new Mesh(new BoxGeometry(0.1, 0.62, 0.28), ironMaterial);
  rudder.name = "Rudder";
  rudder.position.set(0, 0.32, -1.55);
  group.add(hull, innerHull, deck, gunwaleLeft, gunwaleRight, rudder);
  return group;
}

function fallbackCannon() {
  const group = new Group();
  const metal = new MeshStandardMaterial({
    color: 0x182732,
    roughness: 0.34,
    metalness: 0.78,
  });
  const wood = new MeshStandardMaterial({ color: 0x6f432e, roughness: 0.72 });
  const base = new Mesh(new CylinderGeometry(0.56, 0.68, 0.3, 12), wood);
  const barrel = new Mesh(new CylinderGeometry(0.13, 0.19, 1.45, 10), metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 0.68;
  const collar = new Mesh(new CylinderGeometry(0.2, 0.2, 0.22, 10), metal);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.28;
  group.add(base, barrel, collar);
  return group;
}

function setOpacity(root: Object3D, opacity: number) {
  root.traverse((object) => {
    const mesh = object as Object3D & { material?: Material | Material[] };
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const material of materials) {
      if ("opacity" in material) material.opacity = opacity;
      if ("transparent" in material) material.transparent = opacity < 1;
    }
  });
}

function angleDelta(target: number, current: number) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

function emblemGlyph(id: string) {
  return (
    {
      NONE: "",
      ANCHOR: "⚓",
      WAVE: "≈",
      SKULL: "☠",
      COMPASS: "✥",
      SHARK: "⌁",
      LIGHTNING: "ϟ",
      SHIELD: "⬟",
      EYE: "◉",
      KRAKEN: "✣",
      BROKEN_COMPASS: "⌘",
      MOON: "☾",
      HARPOON: "†",
    }[id] ?? ""
  );
}

function sailColor(id: string) {
  return (
    {
      BONE: 0xd9d1bd,
      ASH: 0x999999,
      STORM_BLUE: 0x446d7d,
      MUTED_CRIMSON: 0x7b2636,
      DARK_GREEN: 0x355f4a,
      WEATHERED_BLACK: 0x15181d,
    }[id] ?? 0xd9d1bd
  );
}

function woodTone(id: string) {
  return (
    {
      OCEAN_BLUE: 0x5b3826,
      DEEP_RED: 0x6c3025,
      FOREST_GREEN: 0x3b412d,
      WARM_YELLOW: 0x8c663b,
      GRAPHITE: 0x28221e,
      IVORY: 0x9b7650,
      PURPLE: 0x4e3030,
      ORANGE: 0x8a4a2b,
    }[id] ?? 0x5b3826
  );
}

function colorValue(value: string | undefined, fallback: number) {
  return value && /^#[0-9a-f]{6}$/i.test(value)
    ? Number.parseInt(value.slice(1), 16)
    : fallback;
}

function sailTexture(profile: SailCosmeticProfile) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const context = canvas.getContext("2d")!;
  const color = new Color(sailColor(profile.sailColorId));
  context.fillStyle = color.getStyle();
  context.fillRect(0, 0, 160, 160);
  context.globalAlpha = 0.28;
  context.strokeStyle = "#071724";
  context.lineWidth = 10;
  if (profile.sailPatternId === "VERTICAL_STRIPE")
    for (let x = 20; x < 160; x += 42) context.strokeRect(x, 0, 12, 160);
  if (profile.sailPatternId === "SPLIT_CLOTH") {
    context.fillStyle = "#071724";
    context.fillRect(0, 0, 80, 160);
  }
  if (profile.sailPatternId === "FADED_CHEVRON") {
    context.beginPath();
    context.moveTo(0, 40);
    context.lineTo(80, 95);
    context.lineTo(160, 40);
    context.stroke();
  }
  if (profile.sailPatternId === "WEATHERED_BORDER")
    context.strokeRect(8, 8, 144, 144);
  if (profile.sailPatternId === "DARK_GEOMETRIC_MARK") {
    context.beginPath();
    context.arc(80, 80, 46, 0, Math.PI * 2);
    context.stroke();
    context.strokeRect(48, 48, 64, 64);
  }
  context.globalAlpha = 1;
  const glyph = emblemGlyph(profile.sailEmblemId);
  if (glyph) {
    context.fillStyle = "#071724";
    context.font = "bold 54px serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(glyph, 80, 80);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export class PlayerEntity {
  readonly root = new Group();
  private readonly visualTiltRoot = new Group();
  private readonly boatModel = new Group();
  private readonly cannonYaw = new Group();
  private readonly cannonPitch = new Group();
  private readonly muzzlePoint = new Group();
  private readonly mastRoot = new Group();
  private readonly boomPivot = new Group();
  private readonly sailMesh: Mesh;
  private readonly furledSail: Mesh;
  private readonly pennant: Mesh;
  private readonly oars: Mesh[] = [];
  private readonly riggingMeshes: Mesh[] = [];
  private readonly sailReefBand: Mesh;
  private readonly muzzleFlash: Mesh;
  private readonly muzzleSmoke: Mesh;
  private readonly muzzleShockwave: Mesh;
  private readonly muzzleSparks: Mesh[] = [];
  private readonly damageSmoke: Mesh;
  private readonly wakeRoot = new Group();
  private readonly wakeMeshes: Mesh[] = [];
  private readonly spray: Mesh[] = [];
  private readonly chargeIndicator?: ChargeIndicator;
  private customSailTextureKey?: string;
  private customSailRequest = 0;
  private cosmetics: BoatCosmeticProfile = {
    ...DEFAULT_PLAYER_LOADOUT.cosmeticProfile,
  };
  private sailCosmetics: SailCosmeticProfile = {
    ...DEFAULT_PLAYER_LOADOUT.sailCosmeticProfile,
  };
  private cosmeticsKey = "";
  private targetCannonYaw = 0;
  private targetCannonPitch = 0.35;
  private recoil = 0;
  private flashAge = 1;
  private targetSailDeployment = 0;
  private sailDeployment = 0;
  private velocityX = 0;
  private velocityY = 0;
  private velocityZ = 0;
  private turnRate = 0;
  private alive = true;
  private connected = true;
  private wind: WindState = {
    directionX: 1,
    directionZ: 0,
    speed: 0,
    gustMultiplier: 1,
    simulationTime: 0,
  };

  constructor(
    player: PlayerState,
    local: boolean,
    private readonly publicConfig?: PublicGameConfig,
  ) {
    this.root.name = "BoatEntityRoot";
    this.visualTiltRoot.name = "VisualTiltRoot";
    this.boatModel.name = "ImportedBoatModel";
    this.cannonYaw.name = "CannonYawPivot";
    this.cannonPitch.name = "CannonPitchPivot";
    this.muzzlePoint.name = "MuzzlePoint";
    const proceduralBoat = fallbackBoat();
    proceduralBoat.position.y = publicConfig?.boatVisual.waterlineOffset ?? 0;
    this.boatModel.add(proceduralBoat);
    this.cannonPitch.add(fallbackCannon());
    this.cannonPitch.position.y = 0.67;
    this.cannonPitch.add(this.muzzlePoint);
    this.muzzlePoint.position.set(0, 0, 1.45);
    this.cannonYaw.add(this.cannonPitch);

    const mast = new Mesh(
      new CylinderGeometry(0.07, 0.1, 4.4, 8),
      new MeshStandardMaterial({ color: 0x2b211b, roughness: 0.8 }),
    );
    mast.name = "MastRigging";
    mast.position.set(0, 2.7, -0.15);
    const boom = new Mesh(
      new CylinderGeometry(0.045, 0.055, 2.65, 8),
      new MeshStandardMaterial({ color: 0x2b211b, roughness: 0.8 }),
    );
    boom.name = "BoomRigging";
    boom.rotation.z = Math.PI / 2;
    boom.position.set(0, 3.55, -0.15);
    const clothSegments = Math.max(
      6,
      Math.min(24, publicConfig?.boatVisual.clothSubdivisions ?? 10),
    );
    this.sailMesh = new Mesh(
      new PlaneGeometry(
        SAIL_WIDTH,
        SAIL_HEIGHT,
        clothSegments,
        Math.max(5, Math.round(clothSegments * 0.78)),
      ),
      new MeshStandardMaterial({
        color: 0xd9d1bd,
        roughness: 0.92,
        side: 2,
        transparent: true,
        opacity: 0.08,
      }),
    );
    this.sailMesh.position.set(0, 2.25, -0.12);
    this.sailMesh.name = "SailMesh";
    this.sailReefBand = new Mesh(
      new BoxGeometry(SAIL_WIDTH, 0.12, 0.05),
      new MeshStandardMaterial({
        color: 0xd9d1bd,
        roughness: 0.94,
        transparent: true,
      }),
    );
    this.sailReefBand.name = "SailReefBand";
    this.sailReefBand.position.set(0, 3.45, -0.16);
    this.furledSail = new Mesh(
      new CylinderGeometry(0.11, 0.15, SAIL_WIDTH, 10, 5),
      new MeshStandardMaterial({
        color: 0xd9d1bd,
        roughness: 0.96,
        side: 2,
      }),
    );
    this.furledSail.name = "FurledSailCloth";
    this.furledSail.rotation.z = Math.PI / 2;
    this.furledSail.position.set(0, 3.48, -0.12);
    this.boomPivot.position.set(0, 0, -0.15);
    this.boomPivot.add(boom);
    this.mastRoot.add(
      mast,
      this.boomPivot,
      this.sailMesh,
      this.sailReefBand,
      this.furledSail,
    );
    this.pennant = new Mesh(
      new ConeGeometry(0.08, 0.5, 4),
      new MeshBasicMaterial({ color: 0x7b2636 }),
    );
    this.pennant.position.set(0, 4.93, -0.15);
    this.mastRoot.add(this.pennant);
    for (const side of [-1, 1]) {
      const oar = new Mesh(
        new CylinderGeometry(0.035, 0.05, 1.5, 6),
        new MeshStandardMaterial({ color: 0x6a4931, roughness: 0.8 }),
      );
      oar.name = "OarRigging";
      oar.rotation.z = side * 0.9;
      oar.position.set(side * 0.9, 0.8, -0.2);
      this.oars.push(oar);
      this.mastRoot.add(oar);
    }
    this.riggingMeshes.push(mast, boom, ...this.oars);

    const localMarker = new Mesh(
      new RingGeometry(1.05, 1.14, 24),
      new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        side: 2,
      }),
    );
    localMarker.rotation.x = -Math.PI / 2;
    localMarker.position.y = 0.12;
    localMarker.name = "PlayerMarkerAnchor";

    this.muzzleFlash = new Mesh(
      new SphereGeometry(0.34, 8, 6),
      new MeshBasicMaterial({ color: 0xffc15a, transparent: true, opacity: 0 }),
    );
    this.muzzleFlash.visible = false;
    this.muzzleSmoke = new Mesh(
      new SphereGeometry(0.26, 7, 5),
      new MeshBasicMaterial({
        color: 0xb8afa4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.muzzleSmoke.visible = false;
    this.muzzleShockwave = new Mesh(
      new RingGeometry(0.12, 0.22, 18),
      new MeshBasicMaterial({
        color: 0xffd993,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: 2,
      }),
    );
    this.muzzleShockwave.visible = false;
    const sparkGeometry = new SphereGeometry(0.035, 4, 3);
    for (let index = 0; index < 7; index++) {
      const spark = new Mesh(
        sparkGeometry,
        new MeshBasicMaterial({
          color: index % 2 ? 0xff8b38 : 0xffe0a0,
          transparent: true,
          opacity: 0,
        }),
      );
      spark.visible = false;
      this.muzzleSparks.push(spark);
    }
    this.muzzlePoint.add(
      this.muzzleFlash,
      this.muzzleSmoke,
      this.muzzleShockwave,
      ...this.muzzleSparks,
      new PointLight(0xffa43c, 0, 7, 2),
    );
    this.damageSmoke = new Mesh(
      new SphereGeometry(0.7, 8, 6),
      new MeshBasicMaterial({
        color: 0x2a3033,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.damageSmoke.position.set(0, 2.1, -0.35);
    this.damageSmoke.visible = false;

    const wakeMaterial = new MeshBasicMaterial({
      color: 0xd9f8f1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: 2,
    });
    for (const [name, width, length, x, z] of [
      ["BowWake", 1.7, 2.2, 0, 1.55],
      ["SternWake", 1.35, 3.4, 0, -2.1],
      ["PortSideFoam", 0.42, 2.6, -0.8, -0.1],
      ["StarboardSideFoam", 0.42, 2.6, 0.8, -0.1],
    ] as const) {
      const wake = new Mesh(
        new PlaneGeometry(width, length, 1, 3),
        wakeMaterial.clone(),
      );
      wake.name = name;
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(x, -0.42, z);
      this.wakeMeshes.push(wake);
      this.wakeRoot.add(wake);
    }
    const sprayGeometry = new SphereGeometry(0.065, 5, 4);
    for (let index = 0; index < 10; index++) {
      const droplet = new Mesh(
        sprayGeometry,
        new MeshBasicMaterial({
          color: 0xcff7f4,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      droplet.name = `WakeSpray:${index}`;
      droplet.visible = false;
      this.spray.push(droplet);
      this.wakeRoot.add(droplet);
    }
    this.visualTiltRoot.add(this.boatModel, this.cannonYaw, this.mastRoot);
    this.root.add(
      this.visualTiltRoot,
      this.damageSmoke,
      this.wakeRoot,
      label(player.displayName),
    );
    if (local) {
      this.visualTiltRoot.add(localMarker);
      this.chargeIndicator = new ChargeIndicator();
      const position = publicConfig?.combat.chargeIndicatorPosition;
      if (position)
        this.chargeIndicator.sprite.position.set(
          position.x,
          position.y,
          position.z,
        );
      const size = publicConfig?.combat.chargeIndicatorSize ?? 1;
      this.chargeIndicator.sprite.scale.multiplyScalar(size);
      this.root.add(this.chargeIndicator.sprite);
    }
    this.root.scale.setScalar(publicConfig?.boatVisual.scale ?? 1);
  }

  setBoatTemplate(template: Object3D) {
    this.boatModel.clear();
    const model = template.clone(true);
    cloneMaterials(model);
    model.position.y =
      this.publicConfig?.boatVisual.waterlineOffset ??
      boatVisuals.BALANCED_SKIF.waterlineOffset;
    model.name = "ImportedBoatModel";
    this.boatModel.add(model);
    this.cosmeticsKey = "";
    this.setCosmetics(this.cosmetics);
  }

  setCannonTemplate(template: Object3D) {
    this.cannonPitch.clear();
    const model = template.clone(true);
    cloneMaterials(model);
    model.name = "CannonModel";
    this.cannonPitch.add(model, this.muzzlePoint);
    this.muzzlePoint.position.set(0, 0.08, 1.65);
    this.cosmeticsKey = "";
    this.setCosmetics(this.cosmetics);
  }

  setCosmetics(
    profile: BoatCosmeticProfile,
    sailProfile: SailCosmeticProfile = this.sailCosmetics,
  ) {
    const key = JSON.stringify([profile, sailProfile]);
    if (key === this.cosmeticsKey) return;
    this.cosmeticsKey = key;
    this.cosmetics = { ...profile };
    this.sailCosmetics = { ...sailProfile };
    const hullColor = colorValue(
      profile.hullColor,
      presetValue(HULL_COLORS, profile.hullColorId, 0x5b3826),
    );
    const secondaryColor = presetValue(
      SECONDARY_COLORS,
      profile.secondaryColorId,
      0xf5f2e9,
    );
    const deckColor = colorValue(profile.deckColor, secondaryColor);
    const materialProfile = BOAT_MATERIAL_PROFILES.BALANCED_SKIF!;
    const proceduralWood = Boolean(
      this.boatModel.getObjectByName("FallbackBoatHull"),
    );
    this.boatModel.traverse((object) => {
      const mesh = object as Object3D & { material?: Material | Material[] };
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const material of materials) {
        const pbr = material as MeshStandardMaterial;
        if (
          proceduralWood &&
          ["FallbackBoatHull", "InnerHull", "Deck"].includes(object.name)
        ) {
          pbr.map?.dispose();
          pbr.map = woodTexture(
            object.name === "Deck"
              ? deckColor
              : colorValue(profile.hullColor, woodTone(profile.hullColorId)),
          );
          pbr.color.setHex(0xffffff);
          pbr.needsUpdate = true;
        } else pbr.color?.setHex(hullColor);
        if ("roughness" in pbr)
          pbr.roughness = proceduralWood
            ? object.name === "Deck"
              ? 0.94
              : 0.88
            : materialProfile.roughness;
        if ("metalness" in pbr)
          pbr.metalness = proceduralWood ? 0.03 : materialProfile.metalness;
        if ("envMapIntensity" in pbr)
          pbr.envMapIntensity = materialProfile.envMapIntensity;
      }
    });
    const sailMaterial = this.sailMesh.material as MeshStandardMaterial;
    const sailBase = colorValue(
      sailProfile.sailColor,
      sailColor(sailProfile.sailColorId),
    );
    sailMaterial.color.setHex(sailBase);
    if (this.customSailTextureKey) {
      releaseSailTexture(this.customSailTextureKey);
      this.customSailTextureKey = undefined;
    } else sailMaterial.map?.dispose();
    sailMaterial.map = sailTexture(sailProfile);
    sailMaterial.needsUpdate = true;
    for (const material of [
      this.sailReefBand.material,
      this.furledSail.material,
    ] as MeshStandardMaterial[])
      material.color.setHex(sailBase);
    const ropeColor = colorValue(
      sailProfile.ropeColor,
      sailProfile.ropeColorId === "TARRED"
        ? 0x25201d
        : sailProfile.ropeColorId === "CRIMSON"
          ? 0x7b2636
          : 0xb99568,
    );
    this.riggingMeshes.forEach((mesh) =>
      (mesh.material as MeshStandardMaterial).color.setHex(ropeColor),
    );
    const finish =
      WEAPON_FINISHES.find((item) => item.id === profile.weaponFinishId) ??
      WEAPON_FINISHES[0]!;
    this.cannonPitch.traverse((object) => {
      const mesh = object as Object3D & { material?: Material | Material[] };
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const material of materials) {
        const pbr = material as MeshStandardMaterial;
        if ("roughness" in pbr) {
          pbr.color?.setHex(
            colorValue(profile.weaponColor, finish.value),
          );
          pbr.roughness = finish.roughness;
          pbr.metalness = finish.metalness;
          pbr.envMapIntensity = finish.envMapIntensity;
        }
      }
    });
    const custom = sailProfile.customSail;
    if (custom?.assetId) {
      const request = ++this.customSailRequest;
      const acquired = acquireSailTexture(custom);
      this.customSailTextureKey = acquired.key;
      void acquired.texture
        .then((texture) => {
          if (
            request !== this.customSailRequest ||
            this.customSailTextureKey !== acquired.key
          )
            return;
          sailMaterial.map?.dispose();
          sailMaterial.map = texture;
          sailMaterial.color.setHex(0xffffff);
          sailMaterial.needsUpdate = true;
          (this.furledSail.material as MeshStandardMaterial).map = texture;
          (this.furledSail.material as MeshStandardMaterial).needsUpdate = true;
        })
        .catch(() => {
          if (this.customSailTextureKey === acquired.key) {
            releaseSailTexture(acquired.key);
            this.customSailTextureKey = undefined;
          }
        });
    } else this.customSailRequest++;
  }

  fire() {
    this.recoil = 1;
    this.flashAge = 0;
    this.muzzleFlash.visible = true;
    const material = this.muzzleFlash.material as MeshBasicMaterial;
    material.opacity = 1;
    this.muzzleFlash.scale.setScalar(1.4);
    this.muzzleSmoke.visible = true;
    this.muzzleSmoke.position.z = 0.15;
    this.muzzleSmoke.scale.setScalar(0.7);
    (this.muzzleSmoke.material as MeshBasicMaterial).opacity = 0.72;
    this.muzzleShockwave.visible = true;
    this.muzzleShockwave.scale.setScalar(0.6);
    (this.muzzleShockwave.material as MeshBasicMaterial).opacity = 0.9;
    this.muzzleSparks.forEach((spark, index) => {
      const angle = (index / this.muzzleSparks.length) * Math.PI * 2;
      spark.position.set(Math.cos(angle) * 0.08, Math.sin(angle) * 0.08, 0.12);
      spark.visible = true;
      (spark.material as MeshBasicMaterial).opacity = 1;
    });
    const light = this.muzzlePoint.children.find(
      (child) => child instanceof PointLight,
    ) as PointLight | undefined;
    if (light) light.intensity = 3;
  }

  setState(player: PlayerState) {
    this.root.position.set(player.x, player.y, player.z);
    this.root.rotation.set(player.pitch, player.rotationY, player.roll, "YXZ");
    this.targetCannonYaw = player.cannonYaw;
    this.targetCannonPitch = player.cannonPitch;
    this.targetSailDeployment = player.sailDeployment;
    this.velocityX = player.velocityX;
    this.velocityY = player.velocityY;
    this.velocityZ = player.velocityZ;
    this.turnRate = player.yawVelocity;
    this.alive = player.alive;
    this.connected = player.connected;
    this.setCosmetics(
      {
        hullColorId: player.hullColorId,
        secondaryColorId: player.secondaryColorId,
        trimColorId: player.trimColorId,
        hullPatternId: player.hullPatternId,
        emblemId: player.emblemId,
        weaponFinishId: player.weaponFinishId,
        hullColor: player.hullColor || undefined,
        deckColor: player.deckColor || undefined,
        weaponColor: player.weaponColor || undefined,
      },
      {
        sailColorId: player.sailColorId,
        sailPatternId: player.sailPatternId,
        sailEmblemId: player.sailEmblemId,
        ropeColorId: player.ropeColorId,
        sailColor: player.sailColor || undefined,
        ropeColor: player.ropeColor || undefined,
        customSail: player.customSailAssetId
          ? {
              assetId: player.customSailAssetId,
              fit: player.customSailFit as SailImageFit,
              scale: player.customSailScale,
              offsetX: player.customSailOffsetX,
              offsetY: player.customSailOffsetY,
              rotation: player.customSailRotation,
              mirrorX: player.customSailMirrorX,
              mirrorY: player.customSailMirrorY,
              opacity: player.customSailOpacity,
              tint: player.customSailTint || undefined,
              preserveColors: player.customSailPreserveColors,
            }
          : undefined,
      },
    );
    this.root.visible = true;
    this.visualTiltRoot.position.y = player.alive ? 0 : -1.5;
    this.visualTiltRoot.rotation.z = player.alive ? 0 : 0.7;
    const damage =
      1 -
      Math.max(0, Math.min(1, player.health / Math.max(1, player.maxHealth)));
    this.damageSmoke.visible = player.alive && damage > 0.28;
    const smokeMaterial = this.damageSmoke.material as MeshBasicMaterial;
    smokeMaterial.opacity = Math.max(0, (damage - 0.28) * 0.48);
    smokeMaterial.color.setHex(damage > 0.72 ? 0x563126 : 0x2a3033);
    this.damageSmoke.scale.setScalar(0.65 + damage * 0.9);
    setOpacity(
      this.visualTiltRoot,
      player.connected ? (player.invulnerable ? 0.68 : 1) : 0.32,
    );
    if (!this.alive || !this.connected)
      this.chargeIndicator?.set(0, "HIDDEN");
  }

  setPreviewAim(yaw: number, pitch: number) {
    this.targetCannonYaw = yaw;
    this.targetCannonPitch = pitch;
  }

  setWind(wind: WindState) {
    this.wind = wind;
  }

  setVisualVelocity(x: number, y: number, z: number) {
    this.velocityX = x;
    this.velocityY = y;
    this.velocityZ = z;
  }

  setChargeIndicator(
    charge: number,
    state: ChargeIndicatorState,
    reducedMotion = false,
  ) {
    this.chargeIndicator?.set(
      charge,
      this.alive && this.connected ? state : "HIDDEN",
      reducedMotion,
    );
  }

  step(dt: number) {
    const smoothing = 1 - Math.exp(-14 * dt);
    this.cannonYaw.rotation.y +=
      angleDelta(this.targetCannonYaw, this.cannonYaw.rotation.y) * smoothing;
    this.cannonPitch.rotation.x +=
      (-this.targetCannonPitch - this.cannonPitch.rotation.x) * smoothing;
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.cannonPitch.position.z = -this.recoil * 0.2;
    this.sailDeployment +=
      (this.targetSailDeployment - this.sailDeployment) *
      (1 - Math.exp(-10 * dt));
    const sailMaterial = this.sailMesh.material as MeshStandardMaterial;
    const deployment = Math.max(0.04, this.sailDeployment);
    const bounds = sailBounds(this.sailDeployment);
    this.sailMesh.scale.set(1, deployment, 1);
    this.sailMesh.position.y = bounds.centerY;
    this.sailMesh.visible = this.sailDeployment > 0.08;
    this.furledSail.visible = this.sailDeployment < 0.16;
    this.furledSail.scale.set(1, 1 + (1 - this.sailDeployment) * 0.25, 1);
    this.sailReefBand.visible =
      this.sailDeployment >= 0.08 && this.sailDeployment < 0.98;
    this.sailReefBand.position.y = bounds.minY;
    sailMaterial.opacity = this.sailCosmetics.customSail?.opacity ?? 0.96;
    const apparent = apparentWind(
      this.wind,
      this.velocityX,
      this.velocityZ,
      this.root.rotation.y,
    );
    const boatVisual = this.publicConfig?.boatVisual;
    const response = sailResponse(
      apparent,
      deployment,
      (boatVisual?.sailBillow ?? 0.32) / 18.8,
      ((boatVisual?.boomLimitDegrees ?? 55) * Math.PI) / 180,
      boatVisual?.sailBillow ?? 0.32,
    );
    const windAngle = apparent.relativeAngle;
    this.boomPivot.rotation.y +=
      (response.boomAngle - this.boomPivot.rotation.y) *
      (1 - Math.exp(-6 * dt));
    const geometry = this.sailMesh.geometry;
    const positions = geometry.getAttribute("position");
    const halfWidth = SAIL_WIDTH / 2;
    const billow = response.billow;
    const luff = response.luff;
    const uvs = geometry.getAttribute("uv");
    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index);
      const normalizedX = Math.max(-1, Math.min(1, x / halfWidth));
      const normalizedY = Math.max(
        0,
        Math.min(1, positions.getY(index) / SAIL_HEIGHT + 0.5),
      );
      const clothShape =
        Math.sin((normalizedX * 0.5 + 0.5) * Math.PI) *
        Math.sin(normalizedY * Math.PI);
      const flutterStrength = luff
        ? (boatVisual?.sailLuff ?? 0.3) * 0.32
        : (boatVisual?.sailFlutter ?? 0.12) * 0.21;
      const flutter =
        Math.sin(
          this.wind.simulationTime * (luff ? 8.5 : 3.2) +
            normalizedX * 4.4 +
            normalizedY * 2.1,
        ) * flutterStrength;
      positions.setZ(
        index,
        Math.sign(windAngle || 1) * billow * clothShape + flutter * deployment,
      );
      uvs.setY(index, 1 - (1 - normalizedY) * deployment);
    }
    positions.needsUpdate = true;
    uvs.needsUpdate = true;
    this.pennant.rotation.z =
      Math.sin(this.wind.simulationTime * 5) * 0.12 * this.wind.gustMultiplier;
    this.damageSmoke.position.y =
      2.05 + Math.sin(this.wind.simulationTime * 1.4) * 0.12;
    this.damageSmoke.rotation.y += dt * 0.22;
    this.oars.forEach((oar, index) => {
      oar.rotation.x =
        Math.sin(this.wind.simulationTime * 8 + index * Math.PI) * 0.18;
    });
    this.flashAge += dt * 8;
    const material = this.muzzleFlash.material as MeshBasicMaterial;
    material.opacity = Math.max(0, 1 - this.flashAge);
    this.muzzleFlash.scale.setScalar(1.4 + this.flashAge * 2);
    if (material.opacity <= 0) this.muzzleFlash.visible = false;
    const fireFade = Math.max(0, 1 - this.flashAge * 0.62);
    const smokeMaterial = this.muzzleSmoke.material as MeshBasicMaterial;
    smokeMaterial.opacity = fireFade * 0.58;
    this.muzzleSmoke.position.z += dt * 1.8;
    this.muzzleSmoke.scale.setScalar(0.7 + this.flashAge * 0.34);
    if (smokeMaterial.opacity <= 0) this.muzzleSmoke.visible = false;
    const shockwaveMaterial = this.muzzleShockwave
      .material as MeshBasicMaterial;
    shockwaveMaterial.opacity = Math.max(0, 0.9 - this.flashAge * 1.35);
    this.muzzleShockwave.scale.setScalar(0.6 + this.flashAge * 0.9);
    if (shockwaveMaterial.opacity <= 0) this.muzzleShockwave.visible = false;
    this.muzzleSparks.forEach((spark, index) => {
      const angle = (index / this.muzzleSparks.length) * Math.PI * 2;
      spark.position.x += Math.cos(angle) * dt * 2.5;
      spark.position.y += Math.sin(angle) * dt * 2.5;
      spark.position.z += dt * 3.4;
      const sparkMaterial = spark.material as MeshBasicMaterial;
      sparkMaterial.opacity = Math.max(0, 1 - this.flashAge * 1.8);
      if (sparkMaterial.opacity <= 0) spark.visible = false;
    });
    const light = this.muzzlePoint.children.find(
      (child) => child instanceof PointLight,
    ) as PointLight | undefined;
    if (light) light.intensity = Math.max(0, light.intensity - dt * 18);
    this.updateWake(dt);
    this.chargeIndicator?.step(this.wind.simulationTime);
  }

  private updateWake(dt: number) {
    const speed = Math.hypot(this.velocityX, this.velocityZ);
    const velocityAngle = Math.atan2(this.velocityX, this.velocityZ);
    this.wakeRoot.rotation.y = angleDelta(velocityAngle, this.root.rotation.y);
    const intensity = this.alive ? Math.min(1, speed / 10) : 0;
    this.wakeMeshes.forEach((wake, index) => {
      const turnFoam = index > 1 ? Math.min(0.3, Math.abs(this.turnRate) * 0.2) : 0;
      const material = wake.material as MeshBasicMaterial;
      material.opacity =
        (intensity * (index === 0 ? 0.35 : 0.22) + turnFoam) *
        (this.publicConfig?.boatVisual.wakeStrength ?? 1);
      wake.scale.y = 0.75 + intensity * (index === 1 ? 1.8 : 0.55);
      wake.scale.x = 0.75 + intensity * 0.55;
    });
    const impact = Math.max(0, -this.velocityY - 1.2);
    const active = Math.min(
      this.spray.length,
      Math.floor(
        (speed * 0.45 + impact * 2 + Math.abs(this.turnRate) * 2) *
          (this.publicConfig?.boatVisual.sprayStrength ?? 0.8),
      ),
    );
    this.spray.forEach((droplet, index) => {
      droplet.visible = index < active && this.alive;
      if (!droplet.visible) return;
      const side = index % 2 ? 1 : -1;
      const phase = this.wind.simulationTime * (4 + index * 0.13) + index;
      droplet.position.set(
        side * (0.45 + (index % 3) * 0.16),
        -0.15 + Math.abs(Math.sin(phase)) * (0.35 + impact * 0.08),
        1.2 - (index % 4) * 0.32,
      );
      const opacity = Math.max(0, 0.72 - (phase % 1) * 0.3);
      (droplet.material as MeshBasicMaterial).opacity = opacity;
      droplet.scale.setScalar(0.6 + Math.abs(Math.sin(phase)) * 0.7);
    });
    void dt;
  }

  setTransform(x: number, z: number, rotation: number) {
    this.root.position.x = x;
    this.root.position.z = z;
    this.root.rotation.y = rotation;
  }

  setConnected() {}
  dispose() {
    this.customSailRequest++;
    if (this.customSailTextureKey)
      releaseSailTexture(this.customSailTextureKey);
    else (this.sailMesh.material as MeshStandardMaterial).map?.dispose();
    this.boatModel.traverse((object) => {
      if (!["FallbackBoatHull", "InnerHull", "Deck"].includes(object.name))
        return;
      const material = (object as Mesh).material as MeshStandardMaterial;
      material.map?.dispose();
    });
    const nameLabel = this.root.getObjectByName("PlayerNameLabel") as
      | Sprite
      | undefined;
    (nameLabel?.material as SpriteMaterial | undefined)?.map?.dispose();
    this.chargeIndicator?.dispose();
    disposeObject(this.root);
  }
}
