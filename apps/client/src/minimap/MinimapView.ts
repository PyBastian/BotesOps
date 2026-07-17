import type { PlayerState, WorldState } from "@game/protocol";
import type { MinimapSettings } from "../profile/PlayerProfile";
import {
  cannonArcAngles,
  clampToCircle,
  markerHeading,
  minimapWorldRadius,
  projectBoundary,
  projectWorldToMinimap,
} from "./MinimapProjection";
import { t } from "../i18n";

interface RenderedBoat {
  x: number;
  z: number;
  yaw: number;
}

interface WeaponArc {
  minimumRelativeYaw: number;
  maximumRelativeYaw: number;
}

export interface MinimapFrame {
  local: RenderedBoat;
  aim?: { x: number; z: number };
  weapon?: WeaponArc;
  aimValid: boolean;
}

export class MinimapView {
  readonly element = document.createElement("aside");
  private readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d");
  private readonly islandPaths: Path2D[] = [];
  private readonly resizeObserver = new ResizeObserver(() => this.resize());
  private size = 240;
  private lastDraw = 0;
  private expanded = false;
  private mobile = false;
  private expandedChanged?: (expanded: boolean) => void;
  private readonly canvasClicked = () => this.toggleExpanded();

  constructor(
    private readonly state: WorldState,
    private readonly localId: string,
    private readonly settings: MinimapSettings,
    private readonly changed: () => void,
  ) {
    this.element.className = "minimap";
    this.element.dataset.minimap = "true";
    this.element.setAttribute("aria-label", t("Tactical minimap"));
    this.canvas.className = "minimap-canvas";
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute(
      "aria-label",
      t(
        "Tactical chart showing boats, islands, targets, wind, cannon arc, and arena boundary",
      ),
    );
    for (const island of state.islands) {
      const path = new Path2D();
      island.vertices.forEach((vertex, index) =>
        index
          ? path.lineTo(vertex.x, -vertex.z)
          : path.moveTo(vertex.x, -vertex.z),
      );
      path.closePath();
      this.islandPaths.push(path);
    }
    const controls = document.createElement("div");
    controls.className = "minimap-controls";
    controls.append(
      control("−", t("Zoom out"), () => this.zoom(-0.2)),
      control("+", t("Zoom in"), () => this.zoom(0.2)),
      control("N/↑", t("Toggle north-up or heading-up"), () => {
        this.settings.orientation =
          this.settings.orientation === "NORTH_UP" ? "HEADING_UP" : "NORTH_UP";
        this.changed();
        this.lastDraw = 0;
      }),
      control("◎", t("Toggle player-centered or full-arena chart"), () => {
        this.settings.mode =
          this.settings.mode === "PLAYER_CENTERED"
            ? "FULL_ARENA"
            : "PLAYER_CENTERED";
        this.changed();
        this.lastDraw = 0;
      }),
      control("⛶", t("Expand tactical chart"), () => {
        this.toggleExpanded(true);
      }),
    );
    this.element.append(this.canvas, controls);
    this.canvas.addEventListener("click", this.canvasClicked);
    this.resizeObserver.observe(this.element);
  }

  setMobileMode(value: boolean, expandedChanged?: (expanded: boolean) => void) {
    this.mobile = value;
    this.expandedChanged = expandedChanged;
    this.element.dataset.mobile = String(value);
  }

  update(frame: MinimapFrame, now = performance.now()) {
    if (now - this.lastDraw < 1000 / 12) return;
    this.lastDraw = now;
    this.draw(frame);
  }

  dispose() {
    this.canvas.removeEventListener("click", this.canvasClicked);
    this.resizeObserver.disconnect();
    this.element.remove();
  }

  private toggleExpanded = (allowDesktop = false) => {
    if (!allowDesktop && !this.mobile) return;
    this.expanded = !this.expanded;
    this.element.classList.toggle("expanded", this.expanded);
    this.resize();
    this.expandedChanged?.(this.expanded);
  };

  private zoom(delta: number) {
    this.settings.zoom = Math.max(
      0.6,
      Math.min(2.5, this.settings.zoom + delta),
    );
    this.changed();
    this.lastDraw = 0;
  }

  private resize() {
    this.size = Math.max(
      160,
      Math.round(this.element.getBoundingClientRect().width || 240),
    );
    const ratio = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(this.size * ratio);
    this.canvas.height = Math.round(this.size * ratio);
    this.canvas.style.width = `${this.size}px`;
    this.canvas.style.height = `${this.size}px`;
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.lastDraw = 0;
  }

  private draw(frame: MinimapFrame) {
    const context = this.context;
    if (!context) return;
    const center = this.size / 2;
    const radius = center - 10;
    const fullArena = this.settings.mode === "FULL_ARENA";
    const headingUp = this.settings.orientation === "HEADING_UP" && !fullArena;
    const mapHeading = headingUp ? frame.local.yaw : 0;
    const centerX = fullArena ? 0 : frame.local.x;
    const centerZ = fullArena ? 0 : frame.local.z;
    const worldRadius = minimapWorldRadius(
      this.state.mapSize,
      this.settings.zoom,
      fullArena,
    );
    const projection = {
      centerX,
      centerZ,
      heading: mapHeading,
      headingUp,
      radius,
      worldRadius,
    };
    context.clearRect(0, 0, this.size, this.size);
    context.save();
    context.globalAlpha = this.settings.opacity;
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.clip();
    const chart = context.createRadialGradient(
      center,
      center,
      5,
      center,
      center,
      radius,
    );
    chart.addColorStop(0, "#172d34");
    chart.addColorStop(0.72, "#0a1a22");
    chart.addColorStop(1, "#050b10");
    context.fillStyle = chart;
    context.fillRect(0, 0, this.size, this.size);
    this.drawGrid(context, center, radius);
    this.drawWorld(context, center, radius, projection, frame);
    context.restore();
    this.drawInstrument(context, center, radius, mapHeading, frame.local);
  }

  private drawGrid(
    context: CanvasRenderingContext2D,
    center: number,
    radius: number,
  ) {
    context.strokeStyle = "#8f744238";
    context.lineWidth = 1;
    for (const scale of [0.33, 0.66, 1]) {
      context.beginPath();
      context.arc(center, center, radius * scale, 0, Math.PI * 2);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(center - radius, center);
    context.lineTo(center + radius, center);
    context.moveTo(center, center - radius);
    context.lineTo(center, center + radius);
    context.stroke();
  }

  private drawWorld(
    context: CanvasRenderingContext2D,
    center: number,
    radius: number,
    projection: Parameters<typeof projectWorldToMinimap>[2],
    frame: MinimapFrame,
  ) {
    const scale = radius / projection.worldRadius;
    context.save();
    context.translate(center, center);
    context.rotate(projection.headingUp ? -projection.heading : 0);
    context.scale(scale, scale);
    context.translate(-projection.centerX, projection.centerZ);
    const half = this.state.mapSize / 2;
    context.strokeStyle = "#b99b5d";
    context.lineWidth = 1.2 / scale;
    context.strokeRect(-half, -half, this.state.mapSize, this.state.mapSize);
    context.fillStyle = "#3d4941";
    context.strokeStyle = "#82927c";
    context.lineWidth = 0.75 / scale;
    for (const path of this.islandPaths) {
      context.fill(path);
      context.stroke(path);
    }
    context.restore();

    for (const target of this.state.targets.values()) {
      if (target.health <= 0) continue;
      const point = projectWorldToMinimap(target.x, target.z, projection);
      this.dot(context, center + point.x, center + point.y, 2.5, "#d7ae68");
    }
    for (const projectile of this.state.projectiles.values()) {
      const point = projectWorldToMinimap(
        projectile.x,
        projectile.z,
        projection,
      );
      if (Math.hypot(point.x, point.y) <= radius)
        this.dot(context, center + point.x, center + point.y, 1.7, "#f1c47c");
    }

    const localPoint = projectWorldToMinimap(
      frame.local.x,
      frame.local.z,
      projection,
    );
    if (this.settings.showCannonArc && frame.weapon) {
      const arc = cannonArcAngles(
        frame.weapon.minimumRelativeYaw,
        frame.weapon.maximumRelativeYaw,
        frame.local.yaw,
        projection.heading,
        projection.headingUp,
      );
      context.beginPath();
      context.moveTo(center + localPoint.x, center + localPoint.y);
      context.arc(
        center + localPoint.x,
        center + localPoint.y,
        Math.min(radius * 0.72, 70),
        arc.start,
        arc.end,
      );
      context.closePath();
      context.fillStyle = frame.aimValid ? "#68a7b71c" : "#b13c4618";
      context.strokeStyle = frame.aimValid ? "#68a7b777" : "#b13c4677";
      context.fill();
      context.stroke();
    }
    if (frame.aim) {
      const aim = clampToCircle(
        projectWorldToMinimap(frame.aim.x, frame.aim.z, projection),
        radius,
        7,
      );
      context.strokeStyle = frame.aimValid ? "#b8e7e6" : "#d56b73";
      context.setLineDash([3, 3]);
      context.beginPath();
      context.moveTo(center + localPoint.x, center + localPoint.y);
      context.lineTo(center + aim.x, center + aim.y);
      context.stroke();
      context.setLineDash([]);
    }
    for (const player of this.state.players.values()) {
      const local = player.id === this.localId;
      const source = local ? frame.local : player;
      const point = clampToCircle(
        projectWorldToMinimap(source.x, source.z, projection),
        radius,
        7,
      );
      const heading = markerHeading(
        local ? frame.local.yaw : player.rotationY,
        projection.heading,
        projection.headingUp,
      );
      const health =
        player.maxHealth > 0 ? player.health / player.maxHealth : 0;
      this.boat(
        context,
        center + point.x,
        center + point.y,
        heading,
        local,
        health,
        point.clamped,
        player,
      );
    }

    const edge = Math.max(Math.abs(frame.local.x), Math.abs(frame.local.z));
    const warning = Math.max(
      0,
      Math.min(1, (edge - (this.state.mapSize / 2 - 25)) / 20),
    );
    if (warning > 0) {
      context.strokeStyle = `rgba(177,60,70,${0.35 + warning * 0.55})`;
      context.lineWidth = 2 + warning * 3;
      context.beginPath();
      context.arc(
        center,
        center,
        projectBoundary(this.state.mapSize, radius, projection.worldRadius),
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
  }

  private drawInstrument(
    context: CanvasRenderingContext2D,
    center: number,
    radius: number,
    mapHeading: number,
    local: RenderedBoat,
  ) {
    context.save();
    context.translate(center, center);
    context.rotate(-mapHeading);
    context.fillStyle = "#d7d0bd";
    context.font = "700 11px Georgia, serif";
    context.textAlign = "center";
    context.fillText("N", 0, -radius + 16);
    context.restore();
    const wind =
      Math.atan2(this.state.wind.directionX, this.state.wind.directionZ) -
      mapHeading;
    context.save();
    context.translate(center, center);
    context.rotate(wind);
    context.strokeStyle = "#68a7b7cc";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, radius * 0.34);
    context.lineTo(0, radius * 0.55);
    context.lineTo(-4, radius * 0.49);
    context.moveTo(0, radius * 0.55);
    context.lineTo(4, radius * 0.49);
    context.stroke();
    context.restore();
    context.strokeStyle = "#8f7442";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#b8c8c7";
    context.font = "600 9px ui-monospace, monospace";
    context.textAlign = "center";
    context.fillText(
      `${t(this.settings.mode === "FULL_ARENA" ? "ARENA" : this.settings.orientation === "NORTH_UP" ? "NORTH" : "HEADING")} · ${this.settings.zoom.toFixed(1)}×`,
      center,
      this.size - 32,
    );
    void local;
  }

  private boat(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    heading: number,
    local: boolean,
    health: number,
    clamped: boolean,
    player: PlayerState,
  ) {
    context.save();
    context.translate(x, y);
    context.rotate(heading);
    context.beginPath();
    context.moveTo(0, -8);
    context.lineTo(5.5, 6);
    context.lineTo(0, 3.5);
    context.lineTo(-5.5, 6);
    context.closePath();
    context.fillStyle = local ? "#d9ffff" : "#b13c46";
    context.strokeStyle = clamped ? "#f1c47c" : "#05070d";
    context.lineWidth = 1.5;
    context.fill();
    context.stroke();
    context.restore();
    context.strokeStyle =
      health < 0.3 ? "#f58d9c" : local ? "#68a7b7" : "#8f7442";
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(
      x,
      y,
      9,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.max(0, health),
    );
    context.stroke();
    if (this.settings.showLabels && !clamped && !local && player.displayName) {
      context.fillStyle = "#d7d0bd";
      context.font = "600 8px ui-sans-serif, sans-serif";
      context.textAlign = "center";
      context.fillText(player.displayName.slice(0, 12), x, y + 17);
    }
  }

  private dot(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
  ) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function control(label: string, description: string, action: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.title = description;
  button.setAttribute("aria-label", description);
  button.onclick = action;
  return button;
}
