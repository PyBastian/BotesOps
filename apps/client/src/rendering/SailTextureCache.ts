import {
  CanvasTexture,
  ClampToEdgeWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import type { CustomSailImageSettings } from "@game/protocol";
import { imagePlacement } from "./sailTextureTransform";

interface SourceEntry {
  bitmap: Promise<ImageBitmap>;
  references: number;
}

interface TextureEntry {
  texture: Promise<Texture>;
  references: number;
  assetId: string;
}

const sources = new Map<string, SourceEntry>();
const textures = new Map<string, TextureEntry>();

function source(assetId: string) {
  let entry = sources.get(assetId);
  if (!entry) {
    entry = {
      references: 0,
      bitmap: fetch(`/api/sail-assets/${encodeURIComponent(assetId)}`)
        .then((response) => {
          if (!response.ok) throw new Error("Custom sail image is unavailable");
          return response.blob();
        })
        .then((blob) => createImageBitmap(blob)),
    };
    sources.set(assetId, entry);
  }
  entry.references++;
  return entry.bitmap;
}

function keyFor(settings: CustomSailImageSettings) {
  return JSON.stringify(settings);
}

async function renderTexture(settings: CustomSailImageSettings) {
  const bitmap = await source(settings.assetId);
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) throw new Error("Canvas rendering is unavailable");
  const placement = imagePlacement(
    bitmap.width,
    bitmap.height,
    size,
    size,
    settings.fit,
  );
  context.save();
  context.translate(
    size / 2 + settings.offsetX * size * 0.5,
    size / 2 + settings.offsetY * size * 0.5,
  );
  context.rotate((settings.rotation * Math.PI) / 180);
  context.scale(
    settings.scale * (settings.mirrorX ? -1 : 1),
    settings.scale * (settings.mirrorY ? -1 : 1),
  );
  context.globalAlpha = settings.opacity;
  context.drawImage(
    bitmap,
    placement.x - size / 2,
    placement.y - size / 2,
    placement.width,
    placement.height,
  );
  context.restore();
  if (!settings.preserveColors && settings.tint) {
    context.globalCompositeOperation = "source-atop";
    context.globalAlpha = 0.48;
    context.fillStyle = settings.tint;
    context.fillRect(0, 0, size, size);
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function acquireSailTexture(settings: CustomSailImageSettings) {
  const key = keyFor(settings);
  let entry = textures.get(key);
  if (!entry) {
    entry = {
      assetId: settings.assetId,
      references: 0,
      texture: renderTexture(settings),
    };
    entry.texture.catch(() => {
      if (textures.get(key) === entry) textures.delete(key);
      releaseSource(settings.assetId);
    });
    textures.set(key, entry);
  }
  entry.references++;
  return { key, texture: entry.texture };
}

export function releaseSailTexture(key: string) {
  const entry = textures.get(key);
  if (!entry || --entry.references > 0) return;
  textures.delete(key);
  void entry.texture.then((texture) => texture.dispose()).catch(() => {});
  releaseSource(entry.assetId);
}

function releaseSource(assetId: string) {
  const entry = sources.get(assetId);
  if (!entry || --entry.references > 0) return;
  sources.delete(assetId);
  void entry.bitmap.then((bitmap) => bitmap.close()).catch(() => {});
}

export function sailTextureDiagnostics() {
  return { customTextures: textures.size, customTextureSources: sources.size };
}
