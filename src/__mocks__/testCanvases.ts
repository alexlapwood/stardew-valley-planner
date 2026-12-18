// The "webgpu" overload of getContext (src/types/webgpu.d.ts) is its last
// overload, so a spy on the prototype itself takes that type.
export const canvasPrototype: {
  getContext(contextId: string): RenderingContext | null;
} = HTMLCanvasElement.prototype;
