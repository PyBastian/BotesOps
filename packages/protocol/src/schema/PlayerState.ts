import { Schema, type } from "@colyseus/schema";
export class PlayerCustomizationState extends Schema {
  @type("string") hullColor = "";
  @type("string") deckColor = "";
  @type("string") weaponColor = "";
  @type("string") sailColor = "";
  @type("string") ropeColor = "";
  @type("string") customSailAssetId = "";
  @type("string") customSailFit = "COVER";
  @type("number") customSailScale = 1;
  @type("number") customSailOffsetX = 0;
  @type("number") customSailOffsetY = 0;
  @type("number") customSailRotation = 0;
  @type("boolean") customSailMirrorX = false;
  @type("boolean") customSailMirrorY = false;
  @type("number") customSailOpacity = 1;
  @type("string") customSailTint = "";
  @type("boolean") customSailPreserveColors = true;
}

export class PlayerState extends Schema {
  @type("string") id = "";
  @type("string") displayName = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") rotationY = 0;
  @type("number") pitch = 0;
  @type("number") roll = 0;
  @type("number") linearSpeed = 0;
  @type("number") angularSpeed = 0;
  @type("number") velocityX = 0;
  @type("number") velocityY = 0;
  @type("number") velocityZ = 0;
  @type("number") yawVelocity = 0;
  @type("number") pitchVelocity = 0;
  @type("number") rollVelocity = 0;
  @type("number") throttle = 0;
  @type("number") steering = 0;
  @type("number") health = 100;
  @type("number") maxHealth = 100;
  @type("number") cannonYaw = 0;
  @type("number") cannonPitch = 0.35;
  @type("string") weaponId = "BASIC_CANNON";
  @type("string") ammoId = "STANDARD";
  @type("string") boatDefinitionId = "BALANCED_SKIF";
  @type("string") weaponDefinitionId = "BASIC_CANNON";
  @type("string") ammunitionDefinitionId = "STANDARD";
  @type("string") hullColorId = "OCEAN_BLUE";
  /** @deprecated Retained for older clients. */
  @type("string") secondaryColorId = "WHITE";
  /** @deprecated Retained for older clients. */
  @type("string") trimColorId = "BRASS";
  /** @deprecated Retained for older clients. */
  @type("string") hullPatternId = "CENTRAL_STRIPE";
  /** @deprecated Retained for older clients. */
  @type("string") emblemId = "ANCHOR";
  @type("string") weaponFinishId = "DARK_IRON";
  @type("string") sailColorId = "BONE";
  @type("string") sailPatternId = "PLAIN";
  @type("string") sailEmblemId = "NONE";
  @type("string") ropeColorId = "NATURAL";
  @type(PlayerCustomizationState) customization =
    new PlayerCustomizationState();
  @type("string") sailState = "FURLED";
  @type("string") targetSailState = "FURLED";
  @type("number") sailDeployment = 0;
  @type("number") rowingForce = 0;
  @type("number") sailingForce = 0;
  @type("number") crosswindForce = 0;
  @type("number") sailTransitionStartedAtTick = 0;
  @type("boolean") alive = true;
  @type("boolean") invulnerable = true;
  @type("number") respawnAt = 0;
  @type("number") kills = 0;
  @type("number") deaths = 0;
  @type("number") color = 0xffffff;
  @type("boolean") connected = true;
  @type("boolean") grounded = false;
  @type("boolean") inShallowWater = false;
  @type("number") lastProcessedInputSequence = 0;

  get hullColor() {
    return this.customization.hullColor;
  }
  set hullColor(value: string) {
    this.customization.hullColor = value;
  }
  get deckColor() {
    return this.customization.deckColor;
  }
  set deckColor(value: string) {
    this.customization.deckColor = value;
  }
  get weaponColor() {
    return this.customization.weaponColor;
  }
  set weaponColor(value: string) {
    this.customization.weaponColor = value;
  }
  get sailColor() {
    return this.customization.sailColor;
  }
  set sailColor(value: string) {
    this.customization.sailColor = value;
  }
  get ropeColor() {
    return this.customization.ropeColor;
  }
  set ropeColor(value: string) {
    this.customization.ropeColor = value;
  }
  get customSailAssetId() {
    return this.customization.customSailAssetId;
  }
  set customSailAssetId(value: string) {
    this.customization.customSailAssetId = value;
  }
  get customSailFit() {
    return this.customization.customSailFit;
  }
  set customSailFit(value: string) {
    this.customization.customSailFit = value;
  }
  get customSailScale() {
    return this.customization.customSailScale;
  }
  set customSailScale(value: number) {
    this.customization.customSailScale = value;
  }
  get customSailOffsetX() {
    return this.customization.customSailOffsetX;
  }
  set customSailOffsetX(value: number) {
    this.customization.customSailOffsetX = value;
  }
  get customSailOffsetY() {
    return this.customization.customSailOffsetY;
  }
  set customSailOffsetY(value: number) {
    this.customization.customSailOffsetY = value;
  }
  get customSailRotation() {
    return this.customization.customSailRotation;
  }
  set customSailRotation(value: number) {
    this.customization.customSailRotation = value;
  }
  get customSailMirrorX() {
    return this.customization.customSailMirrorX;
  }
  set customSailMirrorX(value: boolean) {
    this.customization.customSailMirrorX = value;
  }
  get customSailMirrorY() {
    return this.customization.customSailMirrorY;
  }
  set customSailMirrorY(value: boolean) {
    this.customization.customSailMirrorY = value;
  }
  get customSailOpacity() {
    return this.customization.customSailOpacity;
  }
  set customSailOpacity(value: number) {
    this.customization.customSailOpacity = value;
  }
  get customSailTint() {
    return this.customization.customSailTint;
  }
  set customSailTint(value: string) {
    this.customization.customSailTint = value;
  }
  get customSailPreserveColors() {
    return this.customization.customSailPreserveColors;
  }
  set customSailPreserveColors(value: boolean) {
    this.customization.customSailPreserveColors = value;
  }
}
