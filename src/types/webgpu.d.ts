// The DOM types of TypeScript 7 have the WebGPU interfaces, but not these
// parts of them.

// A browser that does not know featureLevel ignores it.
interface GPURequestAdapterOptions {
  featureLevel?: "compatibility" | "core";
}

// With no overload for "webgpu", getContext gives a union of all the contexts.
interface HTMLCanvasElement {
  getContext(contextId: "webgpu"): GPUCanvasContext | null;
}

declare const GPUBufferUsage: {
  readonly COPY_DST: GPUFlagsConstant;
  readonly COPY_SRC: GPUFlagsConstant;
  readonly INDEX: GPUFlagsConstant;
  readonly INDIRECT: GPUFlagsConstant;
  readonly MAP_READ: GPUFlagsConstant;
  readonly MAP_WRITE: GPUFlagsConstant;
  readonly QUERY_RESOLVE: GPUFlagsConstant;
  readonly STORAGE: GPUFlagsConstant;
  readonly UNIFORM: GPUFlagsConstant;
  readonly VERTEX: GPUFlagsConstant;
};

declare const GPUTextureUsage: {
  readonly COPY_DST: GPUFlagsConstant;
  readonly COPY_SRC: GPUFlagsConstant;
  readonly RENDER_ATTACHMENT: GPUFlagsConstant;
  readonly STORAGE_BINDING: GPUFlagsConstant;
  readonly TEXTURE_BINDING: GPUFlagsConstant;
};

declare const GPUShaderStage: {
  readonly COMPUTE: GPUFlagsConstant;
  readonly FRAGMENT: GPUFlagsConstant;
  readonly VERTEX: GPUFlagsConstant;
};
