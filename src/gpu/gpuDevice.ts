import { type Accessor, createSignal } from "solid-js";

export interface IGpu {
  device: GPUDevice;
  format: GPUTextureFormat;
  // Each new device gets the next number, so that a renderer knows that it
  // must make its buffers and textures again.
  generation: number;
}

// "missing" is a browser that cannot give a device, so the planner cannot
// draw.
export type TGpuState =
  | { gpu: IGpu; status: "ready" }
  | { status: "missing" }
  | { status: "off" }
  | { status: "starting" };

interface IOpenedDevice {
  device: GPUDevice;
  format: GPUTextureFormat;
}

// Compatibility mode gives WebGPU to more Android devices (OpenGL ES 3.1),
// and a device that can do core WebGPU still gets a core adapter.
const adapterOptions: GPURequestAdapterOptions = {
  featureLevel: "compatibility",
  powerPreference: "low-power",
};

const [state, setState] = createSignal<TGpuState>({ status: "off" });

let connection: Promise<TGpuState> | undefined;
let generation = 0;
// A stop during a start makes the device of that start stale.
let run = 0;

export const gpuState: Accessor<TGpuState> = state;

export function readyGpu() {
  const current = state();

  return current.status === "ready" ? current.gpu : undefined;
}

// A browser with no WebGPU, or a page that is not a secure context, has no
// navigator.gpu, but the DOM types say that it is always there.
async function openDevice(): Promise<IOpenedDevice | undefined> {
  const { gpu } = navigator as Partial<NavigatorGPU>;

  if (gpu === undefined) {
    return undefined;
  }

  const adapter = await gpu.requestAdapter(adapterOptions);

  if (adapter === null) {
    return undefined;
  }

  return {
    device: await adapter.requestDevice(),
    format: gpu.getPreferredCanvasFormat(),
  };
}

function isCurrentDevice(device: GPUDevice) {
  return readyGpu()?.device === device;
}

// A device that is "destroyed" was stopped on purpose, so it gets no new one.
// After many losses the browser gives no adapter, so this does not loop.
function watchDevice(device: GPUDevice) {
  device.addEventListener("uncapturederror", (event) => {
    console.error("WebGPU error.", event.error.message);
  });

  void device.lost.then(({ message, reason }) => {
    if (reason === "destroyed" || !isCurrentDevice(device)) {
      return;
    }

    console.warn("The GPU device was lost, so a new one starts.", message);
    connection = connect(run);
  });
}

async function connect(thisRun: number): Promise<TGpuState> {
  setState({ status: "starting" });

  let opened: IOpenedDevice | undefined;

  try {
    opened = await openDevice();
  } catch (error) {
    console.error("Could not start WebGPU.", error);
  }

  if (thisRun !== run) {
    opened?.device.destroy();

    return state();
  }

  if (opened === undefined) {
    setState({ status: "missing" });

    return state();
  }

  generation += 1;
  watchDevice(opened.device);

  const ready: TGpuState = {
    gpu: { ...opened, generation },
    status: "ready",
  };

  setState(ready);

  return ready;
}

// A second call gives the same start, so the page and the renderers can each
// ask for the GPU.
export function startGpu() {
  if (connection === undefined) {
    connection = connect(run);
  }

  return connection;
}

export function stopGpu() {
  const gpu = readyGpu();

  run += 1;
  connection = undefined;
  setState({ status: "off" });
  gpu?.device.destroy();
}
