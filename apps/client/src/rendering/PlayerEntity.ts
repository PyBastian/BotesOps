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
  RingGeometry,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  type Material,
  type Object3D,
} from "three";
import {
  DEFAULT_PLAYER_LOADOUT,
  HULL_COLORS,
  SECONDARY_COLORS,
  TRIM_COLORS,
  WEAPON_FINISHES,
  presetValue,
  type BoatCosmeticProfile,
  type SailCosmeticProfile,
  type PlayerState,
  type WindState,
} from "@game/protocol";
import { boatVisuals } from "../assets/AssetCatalog";
import { BOAT_MATERIAL_PROFILES } from "./materialProfiles";
import { disposeObject } from "./ResourceTracker";

function label(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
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
      depthTest: false,
    }),
  );
  sprite.position.y = 3.2;
  sprite.scale.set(5, 1.25, 1);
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

function fallbackBoat(color: number) {
  const group = new Group();
  const hullMaterial = new MeshStandardMaterial({
    color,
    roughness: 0.68,
    metalness: 0.04,
  });
  const trimMaterial = new MeshStandardMaterial({
    color: 0xf4f8f4,
    roughness: 0.5,
  });
  const darkMaterial = new MeshStandardMaterial({
    color: 0x1a2a35,
    roughness: 0.48,
    metalness: 0.25,
  });
  const shape = new Shape();
  shape.moveTo(-0.82, -1.9);
  shape.lineTo(0.82, -1.9);
  shape.lineTo(0.62, 1.1);
  shape.lineTo(0, 1.95);
  shape.lineTo(-0.62, 1.1);
  shape.closePath();
  const hull = new Mesh(
    new ExtrudeGeometry(shape, {
      depth: 0.62,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    }),
    hullMaterial,
  );
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.16;
  hull.name = "FallbackBoatHull";
  const deck = new Mesh(new BoxGeometry(1.2, 0.14, 2.5), trimMaterial);
  deck.position.set(0, 0.62, -0.05);
  deck.scale.set(1, 1, 0.92);
  const stripe = new Mesh(new BoxGeometry(1.28, 0.08, 2.1), darkMaterial);
  stripe.position.set(0, 0.7, -0.25);
  const bow = new Mesh(new CylinderGeometry(0.06, 0.46, 0.8, 5), trimMaterial);
  bow.rotation.x = Math.PI / 2;
  bow.position.set(0, 0.76, 1.35);
  group.add(hull, deck, stripe, bow);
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
  const barrel = new Mesh(new CylinderGeometry(0.13, 0.19, 2.35, 10), metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 1.08;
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

function emblemSprite(id: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#071724";
    context.globalAlpha = 0.82;
    context.beginPath();
    context.arc(48, 48, 38, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = "#f5e6c0";
    context.font = "bold 48px serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(emblemGlyph(id), 48, 50);
  }
  const sprite = new Sprite(
    new SpriteMaterial({
      map: new CanvasTexture(canvas),
      transparent: true,
      depthTest: false,
    }),
  );
  sprite.scale.set(0.65, 0.65, 1);
  sprite.position.set(0, 1.35, 0.4);
  return sprite;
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
  return new CanvasTexture(canvas);
}

export class PlayerEntity {
  readonly root = new Group();
  private readonly visualTiltRoot = new Group();
  private readonly boatModel = new Group();
  private readonly cannonYaw = new Group();
  private readonly cannonPitch = new Group();
  private readonly muzzlePoint = new Group();
  private readonly cosmeticDetails = new Group();
  private readonly mastRoot = new Group();
  private readonly boomPivot = new Group();
  private readonly sailMesh: Mesh;
  private readonly pennant: Mesh;
  private readonly oars: Mesh[] = [];
  private readonly riggingMeshes: Mesh[] = [];
  private sailMark = emblemSprite("NONE");
  private readonly muzzleFlash: Mesh;
  private readonly damageSmoke: Mesh;
  private emblem = emblemSprite(
    DEFAULT_PLAYER_LOADOUT.cosmeticProfile.emblemId,
  );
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
  private wind: WindState = {
    directionX: 1,
    directionZ: 0,
    speed: 0,
    gustMultiplier: 1,
    simulationTime: 0,
  };

  constructor(player: PlayerState, local: boolean) {
    this.root.name = "BoatEntityRoot";
    this.visualTiltRoot.name = "VisualTiltRoot";
    this.boatModel.name = "ImportedBoatModel";
    this.cannonYaw.name = "CannonYawPivot";
    this.cannonPitch.name = "CannonPitchPivot";
    this.muzzlePoint.name = "MuzzlePoint";
    this.boatModel.add(fallbackBoat(player.color));
    this.cannonPitch.add(fallbackCannon());
    this.cannonPitch.position.y = 0.67;
    this.cannonPitch.add(this.muzzlePoint);
    this.muzzlePoint.position.set(0, 0, 2.22);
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
    boom.position.set(0.9, 3.55, -0.15);
    this.sailMesh = new Mesh(
      new PlaneGeometry(2.35, 2.75, 4, 4),
      new MeshStandardMaterial({
        color: 0xd9d1bd,
        roughness: 0.92,
        side: 2,
        transparent: true,
        opacity: 0.08,
      }),
    );
    this.sailMesh.position.set(0.95, 2.25, -0.12);
    this.sailMesh.name = "SailMesh";
    this.boomPivot.position.set(0, 0, -0.15);
    this.boomPivot.add(boom);
    this.mastRoot.add(mast, this.boomPivot, this.sailMesh);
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
    this.muzzlePoint.add(this.muzzleFlash, new PointLight(0xffa43c, 0, 5, 2));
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
    const centralStripe = new Mesh(
      new BoxGeometry(0.28, 0.07, 1.45),
      new MeshStandardMaterial({ color: 0xf5f2e9, roughness: 0.45 }),
    );
    centralStripe.name = "CentralStripe";
    centralStripe.position.set(0, 0.92, -0.08);
    const leftStripe = new Mesh(
      new BoxGeometry(0.12, 0.08, 1.45),
      new MeshStandardMaterial({ color: 0xf5f2e9, roughness: 0.45 }),
    );
    leftStripe.name = "LeftStripe";
    leftStripe.position.set(-0.32, 0.93, -0.08);
    const rightStripe = leftStripe.clone();
    rightStripe.name = "RightStripe";
    rightStripe.position.x = 0.32;
    const trim = new Mesh(
      new TorusGeometry(0.38, 0.055, 8, 16),
      new MeshStandardMaterial({
        color: 0xd5a85e,
        roughness: 0.4,
        metalness: 0.8,
      }),
    );
    trim.name = "TrimAccent";
    trim.rotation.x = Math.PI / 2;
    trim.position.set(0, 0.88, 0.12);
    const figurehead = new Mesh(
      new ConeGeometry(0.16, 0.72, 5),
      new MeshStandardMaterial({
        color: 0x476f66,
        roughness: 0.5,
        metalness: 0.55,
      }),
    );
    figurehead.rotation.x = Math.PI / 2;
    figurehead.position.set(0, 0.66, 2.05);
    figurehead.name = "LeviathanFigurehead";
    const lanternMaterial = new MeshBasicMaterial({ color: 0xd3924d });
    const portLantern = new Mesh(
      new SphereGeometry(0.09, 6, 4),
      lanternMaterial,
    );
    portLantern.position.set(-0.62, 1.02, -1.12);
    const starboardLantern = portLantern.clone();
    starboardLantern.position.x = 0.62;
    this.cosmeticDetails.add(
      centralStripe,
      leftStripe,
      rightStripe,
      trim,
      figurehead,
      portLantern,
      starboardLantern,
      this.emblem,
    );
    this.sailMark.position.set(0.95, 2.25, -0.2);
    this.sailMark.scale.setScalar(0.42);
    this.mastRoot.add(this.sailMark);
    this.visualTiltRoot.add(this.boatModel, this.cannonYaw, this.mastRoot);
    this.visualTiltRoot.add(this.cosmeticDetails);
    this.root.add(
      this.visualTiltRoot,
      this.damageSmoke,
      label(player.displayName),
    );
    if (local) this.visualTiltRoot.add(localMarker);
  }

  setBoatTemplate(template: Object3D) {
    this.boatModel.clear();
    const model = template.clone(true);
    cloneMaterials(model);
    model.position.y = boatVisuals.BALANCED_SKIF.waterlineOffset;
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
    const key = `${Object.values(profile).join("|")}::${Object.values(sailProfile).join("|")}`;
    if (key === this.cosmeticsKey) return;
    this.cosmeticsKey = key;
    this.cosmetics = { ...profile };
    this.sailCosmetics = { ...sailProfile };
    const hullColor = presetValue(HULL_COLORS, profile.hullColorId, 0x1677b8);
    const secondaryColor = presetValue(
      SECONDARY_COLORS,
      profile.secondaryColorId,
      0xf5f2e9,
    );
    const trimColor = presetValue(TRIM_COLORS, profile.trimColorId, 0xd5a85e);
    const materialProfile = BOAT_MATERIAL_PROFILES.BALANCED_SKIF!;
    this.boatModel.traverse((object) => {
      const mesh = object as Object3D & { material?: Material | Material[] };
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const material of materials) {
        const pbr = material as MeshStandardMaterial;
        pbr.color?.setHex(hullColor);
        if ("roughness" in pbr) pbr.roughness = materialProfile.roughness;
        if ("metalness" in pbr) pbr.metalness = materialProfile.metalness;
        if ("envMapIntensity" in pbr)
          pbr.envMapIntensity = materialProfile.envMapIntensity;
      }
    });
    for (const name of ["CentralStripe", "LeftStripe", "RightStripe"]) {
      const stripe = this.cosmeticDetails.getObjectByName(name) as
        | Mesh
        | undefined;
      if (stripe)
        (stripe.material as MeshStandardMaterial).color.setHex(secondaryColor);
    }
    const central = this.cosmeticDetails.getObjectByName("CentralStripe");
    const left = this.cosmeticDetails.getObjectByName("LeftStripe");
    const right = this.cosmeticDetails.getObjectByName("RightStripe");
    if (central && left && right) {
      central.visible =
        profile.hullPatternId === "CENTRAL_STRIPE" ||
        profile.hullPatternId === "WARNING_STRIPE";
      left.visible =
        profile.hullPatternId === "DOUBLE_STRIPE" ||
        profile.hullPatternId === "CAMOUFLAGE";
      right.visible = left.visible;
      if (profile.hullPatternId === "SPLIT_HULL") {
        (central as Mesh).scale.x = 2.8;
        (central as Mesh).material = new MeshStandardMaterial({
          color: secondaryColor,
          roughness: 0.58,
        });
        central.visible = true;
      } else (central as Mesh).scale.x = 1;
    }
    const trim = this.cosmeticDetails.getObjectByName("TrimAccent") as
      | Mesh
      | undefined;
    if (trim) (trim.material as MeshStandardMaterial).color.setHex(trimColor);
    const sailMaterial = this.sailMesh.material as MeshStandardMaterial;
    sailMaterial.color.setHex(sailColor(sailProfile.sailColorId));
    sailMaterial.map?.dispose();
    sailMaterial.map = sailTexture(sailProfile);
    sailMaterial.needsUpdate = true;
    this.sailMark.removeFromParent();
    this.sailMark = emblemSprite(sailProfile.sailEmblemId);
    this.sailMark.position.set(0.95, 2.25, -0.2);
    this.sailMark.scale.setScalar(0.42);
    this.mastRoot.add(this.sailMark);
    const ropeColor =
      sailProfile.ropeColorId === "TARRED"
        ? 0x25201d
        : sailProfile.ropeColorId === "CRIMSON"
          ? 0x7b2636
          : 0xb99568;
    this.riggingMeshes.forEach((mesh) =>
      (mesh.material as MeshStandardMaterial).color.setHex(ropeColor),
    );
    const oldMap = (this.emblem.material as SpriteMaterial).map;
    this.cosmeticDetails.remove(this.emblem);
    oldMap?.dispose();
    this.emblem = emblemSprite(profile.emblemId);
    this.cosmeticDetails.add(this.emblem);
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
          pbr.color?.setHex(finish.value);
          pbr.roughness = finish.roughness;
          pbr.metalness = finish.metalness;
          pbr.envMapIntensity = finish.envMapIntensity;
        }
      }
    });
  }

  fire() {
    this.recoil = 1;
    this.flashAge = 0;
    this.muzzleFlash.visible = true;
    const material = this.muzzleFlash.material as MeshBasicMaterial;
    material.opacity = 1;
    this.muzzleFlash.scale.setScalar(1.4);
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
    this.setCosmetics(
      {
        hullColorId: player.hullColorId,
        secondaryColorId: player.secondaryColorId,
        trimColorId: player.trimColorId,
        hullPatternId: player.hullPatternId,
        emblemId: player.emblemId,
        weaponFinishId: player.weaponFinishId,
      },
      {
        sailColorId: player.sailColorId,
        sailPatternId: player.sailPatternId,
        sailEmblemId: player.sailEmblemId,
        ropeColorId: player.ropeColorId,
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
  }

  setPreviewAim(yaw: number, pitch: number) {
    this.targetCannonYaw = yaw;
    this.targetCannonPitch = pitch;
  }

  setWind(wind: WindState) {
    this.wind = wind;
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
    this.sailMesh.scale.set(
      0.35 + this.sailDeployment * 0.65,
      Math.max(0.04, this.sailDeployment),
      1,
    );
    sailMaterial.opacity = 0.08 + this.sailDeployment * 0.88;
    const windAngle =
      Math.atan2(this.wind.directionX, this.wind.directionZ) -
      this.root.rotation.y;
    this.boomPivot.rotation.y +=
      (Math.max(-0.96, Math.min(0.96, windAngle)) - this.boomPivot.rotation.y) *
      (1 - Math.exp(-6 * dt));
    this.sailMesh.rotation.z =
      Math.sin(this.wind.simulationTime * 2.8) *
        this.wind.gustMultiplier *
        0.025 +
      Math.sin(windAngle) * this.wind.speed * 0.01;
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
    const light = this.muzzlePoint.children.find(
      (child) => child instanceof PointLight,
    ) as PointLight | undefined;
    if (light) light.intensity = Math.max(0, light.intensity - dt * 18);
  }

  setTransform(x: number, z: number, rotation: number) {
    this.root.position.x = x;
    this.root.position.z = z;
    this.root.rotation.y = rotation;
  }

  setConnected() {}
  dispose() {
    disposeObject(this.root);
  }
}
