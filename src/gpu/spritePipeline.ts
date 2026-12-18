import { solidPixel } from "../helpers/sprites";
import { spriteInstanceLayout } from "./spriteInstances";
import spriteShader from "./sprites.wgsl?raw";
import { type ITexturePack, packAtlasTexture } from "./texturePack";

export interface ISpritePipeline {
  bindGroupLayout: GPUBindGroupLayout;
  pipeline: GPURenderPipeline;
}

export interface IPackedTexture {
  pack: ITexturePack;
  texture: GPUTexture;
}

interface IAtlas {
  images: readonly CanvasImageSource[];
  texture: IPackedTexture;
}

// Source over with premultiplied colours, as the game's sprite batch blends.
const premultipliedOver: GPUBlendComponent = {
  dstFactor: "one-minus-src-alpha",
  operation: "add",
  srcFactor: "one",
};

const whiteTexel = new Uint8Array([255, 255, 255, 255]);

// The farm and the new-plan previews share 1 device, so they share these.
const pipelines = new WeakMap<
  GPUDevice,
  Map<GPUTextureFormat, ISpritePipeline>
>();
const atlases = new WeakMap<GPUDevice, IAtlas>();

function makePipeline(
  device: GPUDevice,
  format: GPUTextureFormat,
): ISpritePipeline {
  const module = device.createShaderModule({
    code: spriteShader,
    label: "sprites",
  });
  const bindGroupLayout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        buffer: { type: "uniform" },
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
      },
      {
        binding: 1,
        texture: { sampleType: "float" },
        visibility: GPUShaderStage.FRAGMENT,
      },
      {
        binding: 2,
        texture: { sampleType: "float" },
        visibility: GPUShaderStage.FRAGMENT,
      },
      {
        binding: 3,
        texture: { sampleType: "unfilterable-float" },
        visibility: GPUShaderStage.FRAGMENT,
      },
    ],
    label: "sprites",
  });
  const pipeline = device.createRenderPipeline({
    fragment: {
      entryPoint: "fragmentMain",
      module,
      targets: [
        {
          blend: { alpha: premultipliedOver, color: premultipliedOver },
          format,
        },
      ],
    },
    label: "sprites",
    layout: device.createPipelineLayout({
      bindGroupLayouts: [bindGroupLayout],
    }),
    primitive: { topology: "triangle-strip" },
    vertex: {
      buffers: [spriteInstanceLayout],
      entryPoint: "vertexMain",
      module,
    },
  });

  return { bindGroupLayout, pipeline };
}

export function getSpritePipeline(
  device: GPUDevice,
  format: GPUTextureFormat,
): ISpritePipeline {
  const byFormat =
    pipelines.get(device) ?? new Map<GPUTextureFormat, ISpritePipeline>();
  const known = byFormat.get(format);

  if (known !== undefined) {
    return known;
  }

  const made = makePipeline(device, format);

  byFormat.set(format, made);
  pipelines.set(device, byFormat);

  return made;
}

function toCopySource(image: CanvasImageSource): GPUCopyExternalImageSource {
  if (image instanceof SVGImageElement) {
    throw new TypeError("WebGPU cannot copy an SVG image into a texture.");
  }

  return image;
}

// The copy premultiplies the pixels, as the game's textures are.
export function uploadPack(
  device: GPUDevice,
  pack: ITexturePack,
  label: string,
): IPackedTexture {
  const texture = device.createTexture({
    format: "rgba8unorm",
    label,
    size: [pack.width, pack.height],
    usage:
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT |
      GPUTextureUsage.TEXTURE_BINDING,
  });

  for (const { height, image, width, x, y } of pack.places.values()) {
    if (image === solidPixel) {
      device.queue.writeTexture(
        { origin: [x, y], texture },
        whiteTexel,
        { bytesPerRow: whiteTexel.byteLength },
        [width, height],
      );
    } else {
      device.queue.copyExternalImageToTexture(
        { source: toCopySource(image) },
        { origin: [x, y], premultipliedAlpha: true, texture },
        [width, height],
      );
    }
  }

  return { pack, texture };
}

// The loaded images do not change, so the atlas texture is made 1 time for
// each device.
export function getAtlasTexture(
  device: GPUDevice,
  images: readonly CanvasImageSource[],
): IPackedTexture {
  const known = atlases.get(device);

  if (known?.images === images) {
    return known.texture;
  }

  const texture = uploadPack(device, packAtlasTexture(images), "atlas");

  atlases.set(device, { images, texture });

  return texture;
}
