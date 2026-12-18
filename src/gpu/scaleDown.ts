import type { IFarmView } from "./farmRenderer";
import scaleDownShader from "./scaleDown.wgsl?raw";

const pipelines = new WeakMap<
  GPUDevice,
  Map<GPUTextureFormat, GPURenderPipeline>
>();

function makePipeline(device: GPUDevice, format: GPUTextureFormat) {
  const module = device.createShaderModule({
    code: scaleDownShader,
    label: "scale down",
  });

  return device.createRenderPipeline({
    fragment: { entryPoint: "fragmentMain", module, targets: [{ format }] },
    label: "scale down",
    layout: "auto",
    vertex: { entryPoint: "vertexMain", module },
  });
}

function getPipeline(device: GPUDevice, format: GPUTextureFormat) {
  const byFormat =
    pipelines.get(device) ?? new Map<GPUTextureFormat, GPURenderPipeline>();
  const known = byFormat.get(format);

  if (known !== undefined) {
    return known;
  }

  const made = makePipeline(device, format);

  byFormat.set(format, made);
  pipelines.set(device, byFormat);

  return made;
}

// Each output pixel is the mean of the full-size texels that it covers, each
// weighted by the part of it that the pixel covers, so the farm fits a canvas
// of any size in 1 step. The new-plan previews draw only when their size
// changes, so the full-size texture does not stay in GPU memory.
export function drawScaledDown(
  device: GPUDevice,
  output: GPUTexture,
  view: IFarmView,
  drawFullSize: (target: GPUTextureView, view: IFarmView) => void,
) {
  const { format } = output;
  const pipeline = getPipeline(device, format);
  const fullSize = device.createTexture({
    format,
    label: "full size",
    size: [Math.ceil(view.width), Math.ceil(view.height)],
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
  });
  const scale = device.createBuffer({
    label: "scale down",
    size: 8,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM,
  });

  device.queue.writeBuffer(
    scale,
    0,
    new Float32Array([
      fullSize.width / output.width,
      fullSize.height / output.height,
    ]),
  );
  drawFullSize(fullSize.createView(), fullSize);

  const encoder = device.createCommandEncoder({ label: "scale down" });
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      { loadOp: "clear", storeOp: "store", view: output.createView() },
    ],
    label: "scale down",
  });

  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      entries: [
        { binding: 0, resource: { buffer: scale } },
        { binding: 1, resource: fullSize.createView() },
      ],
      label: "scale down",
      layout: pipeline.getBindGroupLayout(0),
    }),
  );
  pass.draw(3);
  pass.end();
  device.queue.submit([encoder.finish()]);
  fullSize.destroy();
  scale.destroy();
}
