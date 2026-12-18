import type { IMovingPart, ISpriteList } from "../helpers/sprites";
import type { IFarmSprites, IFarmView } from "./farmRenderer";
import type { IGpu } from "./gpuDevice";
import {
  clearRecolourTable,
  createRecolourTable,
  type IRecolourTable,
  tableRows,
  tableWidth,
  texelBytes,
} from "./recolourTable";
import {
  instanceBytes,
  type ISpriteTextures,
  toSpriteInstances,
} from "./spriteInstances";
import {
  getAtlasTexture,
  getSpritePipeline,
  type IPackedTexture,
  type ISpritePipeline,
  uploadPack,
} from "./spritePipeline";
import {
  instanceCapacity,
  mergePartRanges,
  sameImages,
  type TSpriteRange,
} from "./spriteUploads";
import { packMapTexture } from "./texturePack";

type TImages = readonly CanvasImageSource[];

// The map list is first in the instance buffer, and the plan list is after it.
interface IUploaded {
  map?: ISpriteList;
  mapCount: number;
  plan?: ISpriteList;
  planCount: number;
}

export interface ISpriteScene {
  atlas: IPackedTexture;
  bindGroup: GPUBindGroup;
  capacity: number;
  device: GPUDevice;
  generation: number;
  images: TImages;
  instances?: GPUBuffer;
  map: IPackedTexture;
  pipeline: ISpritePipeline;
  sheets: TImages;
  table: IRecolourTable;
  tableTexture: GPUTexture;
  uniforms: GPUBuffer;
  uploaded: IUploaded;
}

type TBindings = Pick<
  ISpriteScene,
  "atlas" | "device" | "map" | "pipeline" | "tableTexture" | "uniforms"
>;

const uniformBytes = 16;
const cornerCount = 4;
const transparent: GPUColor = { a: 0, b: 0, g: 0, r: 0 };
const noUpload: IUploaded = { mapCount: 0, planCount: 0 };

const texturesOf = ({ atlas, map, table }: ISpriteScene): ISpriteTextures => ({
  atlas: atlas.pack,
  map: map.pack,
  table,
});

const uploadSheets = (device: GPUDevice, sheets: TImages) =>
  uploadPack(device, packMapTexture(sheets), "map");

const makeTableTexture = (device: GPUDevice) =>
  device.createTexture({
    format: "rgba32float",
    label: "recolour table",
    size: [tableWidth, tableRows],
    usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
  });

function makeBindGroup({
  atlas,
  device,
  map,
  pipeline,
  tableTexture,
  uniforms,
}: TBindings) {
  return device.createBindGroup({
    entries: [
      { binding: 0, resource: { buffer: uniforms } },
      { binding: 1, resource: atlas.texture.createView() },
      { binding: 2, resource: map.texture.createView() },
      { binding: 3, resource: tableTexture.createView() },
    ],
    label: "farm sprites",
    layout: pipeline.bindGroupLayout,
  });
}

// format is that of the texture that the scene draws into, which is not
// always a canvas.
export function createSpriteScene(
  { device, generation }: IGpu,
  format: GPUTextureFormat,
  images: TImages,
  sheets: TImages,
): ISpriteScene {
  const bindings: TBindings = {
    atlas: getAtlasTexture(device, images),
    device,
    map: uploadSheets(device, sheets),
    pipeline: getSpritePipeline(device, format),
    tableTexture: makeTableTexture(device),
    uniforms: device.createBuffer({
      label: "farm view",
      size: uniformBytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM,
    }),
  };

  return {
    ...bindings,
    bindGroup: makeBindGroup(bindings),
    capacity: 0,
    generation,
    images,
    sheets,
    table: createRecolourTable(),
    uploaded: noUpload,
  };
}

// The atlas texture and the pipeline are shared, so they stay.
export function releaseSpriteScene({
  instances,
  map,
  tableTexture,
  uniforms,
}: ISpriteScene) {
  instances?.destroy();
  map.texture.destroy();
  tableTexture.destroy();
  uniforms.destroy();
}

function writeTable({ device, table, tableTexture }: ISpriteScene) {
  if (table.dirty === undefined) {
    return;
  }

  const [from, to] = table.dirty;
  const rowBytes = tableWidth * texelBytes;

  device.queue.writeTexture(
    { origin: [0, from], texture: tableTexture },
    table.data,
    { bytesPerRow: rowBytes, offset: from * rowBytes },
    [tableWidth, to - from],
  );
  table.dirty = undefined;
}

function writeSprites(
  scene: ISpriteScene,
  list: ISpriteList,
  at: number,
  [from, to]: TSpriteRange = [0, list.sprites.length],
) {
  if (scene.instances === undefined || from === to) {
    return;
  }

  scene.device.queue.writeBuffer(
    scene.instances,
    (at + from) * instanceBytes,
    toSpriteInstances(list.sprites, texturesOf(scene), from, to),
  );
}

function replaceSheets(scene: ISpriteScene, sheets: TImages) {
  scene.map.texture.destroy();
  scene.map = uploadSheets(scene.device, sheets);
  scene.sheets = sheets;
  scene.bindGroup = makeBindGroup(scene);
  scene.uploaded = noUpload;
}

function growInstances(scene: ISpriteScene, count: number) {
  scene.instances?.destroy();
  scene.capacity = instanceCapacity(count);
  scene.instances = scene.device.createBuffer({
    label: "farm sprites",
    size: scene.capacity * instanceBytes,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.VERTEX,
  });
  scene.uploaded = noUpload;
}

// A list that is on the GPU keeps its upload. The plan goes again when the map
// before it changes its length, because then the plan moves.
export function uploadSprites(
  scene: ISpriteScene,
  { map, plan, sheets }: IFarmSprites,
) {
  if (!sameImages(scene.sheets, sheets)) {
    replaceSheets(scene, sheets);
  }

  const mapCount = map.sprites.length;
  const planCount = plan.sprites.length;

  if (mapCount + planCount > scene.capacity) {
    growInstances(scene, mapCount + planCount);
  }

  const { uploaded } = scene;

  if (map !== uploaded.map) {
    writeSprites(scene, map, 0);
  }

  if (plan !== uploaded.plan || mapCount !== uploaded.mapCount) {
    writeSprites(scene, plan, mapCount);
  }

  scene.uploaded = { map, mapCount, plan, planCount };
  finishTable(scene);
}

// The rows of old colours stay until the table is full. Then the table starts
// again, and all the sprites go again so that they point to the new rows.
function finishTable(scene: ISpriteScene) {
  const { map, mapCount, plan } = scene.uploaded;

  if (scene.table.overflow) {
    clearRecolourTable(scene.table);

    if (map !== undefined) {
      writeSprites(scene, map, 0);
    }

    if (plan !== undefined) {
      writeSprites(scene, plan, mapCount);
    }

    scene.table.overflow = false;
  }

  writeTable(scene);
}

function findUpload({ uploaded }: ISpriteScene, list: ISpriteList) {
  if (list === uploaded.map) {
    return 0;
  }

  return list === uploaded.plan ? uploaded.mapCount : undefined;
}

export function uploadMovingParts(
  scene: ISpriteScene,
  list: ISpriteList,
  parts: readonly IMovingPart[],
) {
  const at = findUpload(scene, list);

  if (at === undefined) {
    return;
  }

  for (const range of mergePartRanges(parts)) {
    writeSprites(scene, list, at, range);
  }

  finishTable(scene);
}

export function drawSprites(
  scene: ISpriteScene,
  target: GPUTextureView,
  { height, width }: IFarmView,
  time: number,
) {
  const { device, instances, uploaded } = scene;
  const count = uploaded.mapCount + uploaded.planCount;
  const encoder = device.createCommandEncoder({ label: "farm" });

  device.queue.writeBuffer(
    scene.uniforms,
    0,
    new Float32Array([width, height, time, 0]),
  );

  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        clearValue: transparent,
        loadOp: "clear",
        storeOp: "store",
        view: target,
      },
    ],
    label: "farm",
  });

  if (count > 0 && instances !== undefined) {
    pass.setPipeline(scene.pipeline.pipeline);
    pass.setBindGroup(0, scene.bindGroup);
    pass.setVertexBuffer(0, instances);
    pass.draw(cornerCount, count);
  }

  pass.end();
  device.queue.submit([encoder.finish()]);
}
