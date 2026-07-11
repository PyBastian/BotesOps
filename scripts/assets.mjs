import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  cp,
  mkdir,
  readFile,
  readdir,
  stat,
  writeFile,
  copyFile,
  rm,
} from "node:fs/promises";
import { existsSync, createReadStream } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "assets");
const sourcesFile = join(assets, "sources", "sources.json");
const manifestFile = join(root, "assets-manifest.json");
const inventoryFile = join(assets, "inventory.json");
const sources = JSON.parse(await readFile(sourcesFile, "utf8"));

const mkdirp = (path) => mkdir(path, { recursive: true });
const sha256 = async (path) =>
  new Promise((resolveHash, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(path);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolveHash(hash.digest("hex")));
  });
const files = async (directory) => {
  const result = [];
  if (!existsSync(directory)) return result;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...(await files(path)));
    else result.push(path);
  }
  return result;
};
const sourceFor = (id) => sources.find((source) => source.id === id);

async function fetchSources() {
  await mkdirp(join(assets, "raw"));
  await mkdirp(join(assets, "sources", "licenses"));
  for (const source of sources) {
    const raw = join(assets, "raw", source.id);
    const archive = join(raw, source.archiveName);
    await mkdirp(raw);
    if (!existsSync(archive)) {
      const response = await fetch(source.archiveUrl, { redirect: "follow" });
      if (!response.ok)
        throw new Error(`${source.id}: HTTP ${response.status}`);
      await writeFile(archive, Buffer.from(await response.arrayBuffer()));
    }
    const marker = join(raw, ".extracted");
    if (!existsSync(marker)) {
      execFileSync("unzip", ["-q", "-o", archive, "-d", raw]);
      await writeFile(marker, new Date().toISOString());
    }
    const license = (await files(raw)).find((path) =>
      /(^|[\\/])license(\.txt)?$/i.test(path),
    );
    if (license)
      await copyFile(
        license,
        join(assets, "sources", "licenses", `${source.id}.txt`),
      );
    console.log(`${source.id}: ${archive} (${await sha256(archive)})`);
  }
}

function inspectGlb(buffer) {
  if (buffer.readUInt32LE(0) !== 0x46546c67) return {};
  let offset = 12;
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    if (type === 0x4e4f534a) {
      const json = JSON.parse(
        buffer.subarray(offset + 8, offset + 8 + length).toString(),
      );
      const accessors = json.accessors ?? [];
      return {
        nodes: json.nodes?.length ?? 0,
        materials: json.materials?.length ?? 0,
        animations: json.animations?.length ?? 0,
        triangles: Math.round(
          accessors
            .filter((a) => a.type === "SCALAR")
            .reduce((sum, a) => sum + (a.count ?? 0), 0) / 3,
        ),
      };
    }
    offset += 8 + length;
  }
  return {};
}

async function inventory() {
  const result = [];
  for (const source of sources) {
    const directory = join(assets, "raw", source.id);
    for (const path of await files(directory)) {
      const info = await stat(path);
      const record = {
        sourceId: source.id,
        path: relative(root, path),
        bytes: info.size,
        format: extname(path).slice(1).toLowerCase(),
      };
      if (record.format === "glb")
        Object.assign(record, inspectGlb(await readFile(path)));
      result.push(record);
    }
  }
  await writeFile(inventoryFile, `${JSON.stringify(result, null, 2)}\n`);
  console.log(
    `Wrote ${relative(root, inventoryFile)} (${result.length} files)`,
  );
}

async function prepare() {
  await rm(join(assets, "selected"), { recursive: true, force: true });
  await rm(join(assets, "processed"), { recursive: true, force: true });
  const selections = [
    [
      "kenney-watercraft-kit",
      "Models/GLB format/Textures/colormap.png",
      "models/boat/Textures/colormap.png",
    ],
    [
      "kenney-pirate-kit",
      "Models/GLB format/Textures/colormap.png",
      "models/pirate/Textures/colormap.png",
    ],
    [
      "kenney-watercraft-kit",
      "Models/GLB format/boat-speed-a.glb",
      "models/boat/boat-speed-a.glb",
    ],
    [
      "kenney-pirate-kit",
      "Models/GLB format/rocks-a.glb",
      "models/pirate/rocks-a.glb",
    ],
    [
      "kenney-pirate-kit",
      "Models/GLB format/palm-detailed-bend.glb",
      "models/pirate/palm-detailed-bend.glb",
    ],
    [
      "kenney-pirate-kit",
      "Models/GLB format/cannon.glb",
      "models/pirate/cannon.glb",
    ],
    ["kenney-ui-audio", "Audio/rollover1.ogg", "audio/rollover1.ogg"],
    ["kenney-ui-audio", "Audio/mouseclick1.ogg", "audio/mouseclick1.ogg"],
    [
      "kenney-interface-sounds",
      "Audio/confirmation_001.ogg",
      "audio/confirmation_001.ogg",
    ],
    ["kenney-interface-sounds", "Audio/error_001.ogg", "audio/error_001.ogg"],
    [
      "kenney-impact-sounds",
      "Audio/impactMetal_medium_001.ogg",
      "audio/impactMetal_medium_001.ogg",
    ],
    [
      "kenney-impact-sounds",
      "Audio/impactWood_medium_001.ogg",
      "audio/impactWood_medium_001.ogg",
    ],
    [
      "kenney-impact-sounds",
      "Audio/impactWood_heavy_004.ogg",
      "audio/impactWood_heavy_004.ogg",
    ],
  ];
  const manifest = [];
  for (const [sourceId, original, output] of selections) {
    const source = sourceFor(sourceId);
    if (!source) throw new Error(`Unknown source ${sourceId}`);
    const sourceRoot = join(assets, "raw", sourceId);
    const input = join(sourceRoot, original);
    if (!existsSync(input)) {
      console.warn(`Skipping unavailable selection: ${sourceId}/${original}`);
      continue;
    }
    const selected = join(assets, "selected", output);
    const processed = join(assets, "processed", output);
    await mkdirp(dirname(selected));
    await mkdirp(dirname(processed));
    await copyFile(input, selected);
    let prepared = selected;
    let inspected = false;
    let optimized = false;
    if (output.endsWith(".glb")) {
      const optimizedPath = `${selected}.optimized.glb`;
      try {
        execFileSync(
          join(root, "node_modules", ".bin", "gltf-transform"),
          ["inspect", selected],
          { cwd: root, stdio: "ignore" },
        );
        inspected = true;
        execFileSync(
          join(root, "node_modules", ".bin", "gltf-transform"),
          ["optimize", selected, optimizedPath, "--compress", "meshopt"],
          { cwd: root, stdio: "ignore" },
        );
        if ((await stat(optimizedPath)).size < (await stat(selected)).size) {
          prepared = optimizedPath;
          optimized = true;
        }
      } catch {
        // glTF Transform is a development aid; a valid small source GLB remains the fallback.
      }
    }
    await copyFile(prepared, processed);
    if (output.endsWith(".glb"))
      await rm(`${selected}.optimized.glb`, { force: true });
    manifest.push({
      id: output.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, ""),
      displayName: basename(original, extname(original)),
      packName: source.packName,
      creator: source.creator,
      officialSourcePage: source.officialSourcePage,
      license: "CC0",
      retrievedAt: new Date().toISOString(),
      originalArchiveName: source.archiveName,
      originalFilePath: original,
      processedFilePath: `assets/processed/${output}`,
      sha256: await sha256(processed),
      modifications: [
        "Selected from the official distribution",
        "Copied into the local processed runtime directory",
        ...(inspected ? ["glTF Transform inspected the model"] : []),
        ...(output.endsWith(".glb")
          ? [
              optimized
                ? "Meshopt-compressed output was smaller and selected"
                : "Source GLB retained because optimization was not smaller",
            ]
          : []),
      ],
      usedFor: output.includes("boat")
        ? ["player boat visual"]
        : output.includes("audio")
          ? ["client feedback audio"]
          : ["deterministic island and cannon decoration"],
    });
  }
  await rm(join(root, "apps", "client", "public", "assets"), {
    recursive: true,
    force: true,
  });
  await cp(
    join(assets, "processed"),
    join(root, "apps", "client", "public", "assets"),
    { recursive: true },
  );
  await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Prepared ${manifest.length} processed assets`);
}

async function verify() {
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  const errors = [];
  for (const record of manifest) {
    if (record.license !== "CC0")
      errors.push(`${record.id}: license is not CC0`);
    const path = join(root, record.processedFilePath);
    if (!existsSync(path))
      errors.push(`${record.id}: missing ${record.processedFilePath}`);
    if (record.processedFilePath.includes("http"))
      errors.push(`${record.id}: remote runtime asset`);
    if (
      existsSync(path) &&
      record.sha256 &&
      record.sha256 !== (await sha256(path))
    )
      errors.push(`${record.id}: sha256 mismatch`);
    if (existsSync(path) && path.endsWith(".glb")) {
      try {
        execFileSync(
          join(root, "node_modules", ".bin", "gltf-transform"),
          ["validate", path],
          { cwd: root, stdio: "ignore" },
        );
      } catch {
        errors.push(`${record.id}: glTF validation failed`);
      }
    }
  }
  const oversized = (await files(join(assets, "processed"))).filter((path) =>
    /\.(png|jpg|jpeg|webp)$/i.test(path),
  );
  for (const path of oversized)
    if ((await stat(path)).size > 8 * 1024 * 1024)
      errors.push(`texture too large: ${relative(root, path)}`);
  if (errors.length)
    throw new Error(`Asset verification failed:\n${errors.join("\n")}`);
  console.log(`Asset verification passed (${manifest.length} records)`);
}

async function report() {
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  console.log(
    JSON.stringify(
      {
        sources: sources.map(
          ({ id, packName, officialSourcePage, license }) => ({
            id,
            packName,
            officialSourcePage,
            license,
          }),
        ),
        manifest,
      },
      null,
      2,
    ),
  );
}

const command = process.argv[2] ?? "report";
if (command === "fetch") await fetchSources();
else if (command === "inventory") await inventory();
else if (command === "prepare") await prepare();
else if (command === "verify") await verify();
else if (command === "report") await report();
else throw new Error(`Unknown assets command: ${command}`);
