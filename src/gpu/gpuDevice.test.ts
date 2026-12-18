import { gpuState, readyGpu, startGpu, stopGpu } from "./gpuDevice";

class FakeDevice extends EventTarget {
  isDestroyed = false;
  readonly lost: Promise<GPUDeviceLostInfo>;
  readonly #endWith: (reason: GPUDeviceLostReason) => void;

  constructor() {
    super();

    const { promise, resolve } = Promise.withResolvers<GPUDeviceLostInfo>();

    this.lost = promise;
    this.#endWith = (reason) => {
      resolve({ message: `The device is ${reason}.`, reason });
    };
  }

  destroy() {
    this.isDestroyed = true;
    this.#endWith("destroyed");
  }

  lose() {
    this.#endWith("unknown");
  }
}

// Each requestAdapter call gives the next adapter: a device, null for no
// adapter, or an error for a rejection.
type TAdapterResult = Error | FakeDevice | null;

function installFakeGpu(...results: TAdapterResult[]) {
  const adapterOptions: unknown[] = [];
  const deviceArguments: unknown[][] = [];

  const gpu = {
    getPreferredCanvasFormat: () => "bgra8unorm",
    requestAdapter: (options: unknown) => {
      adapterOptions.push(options);

      const result = results.shift() ?? null;

      if (result instanceof Error) {
        return Promise.reject(result);
      }

      return Promise.resolve(
        result === null
          ? null
          : {
              requestDevice: (...args: unknown[]) => {
                deviceArguments.push(args);

                return Promise.resolve(result);
              },
            },
      );
    },
  };

  Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu });

  return { adapterOptions, deviceArguments };
}

const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

function currentGpu() {
  const gpu = readyGpu();

  if (gpu === undefined) {
    throw new Error(`The GPU is ${gpuState().status}, not ready.`);
  }

  return gpu;
}

afterEach(() => {
  stopGpu();
  Reflect.deleteProperty(navigator, "gpu");
  vi.restoreAllMocks();
});

describe("startGpu", () => {
  it("gives no GPU when the browser has no WebGPU", async () => {
    expect(await startGpu()).toEqual({ status: "missing" });
    expect(gpuState()).toEqual({ status: "missing" });
  });

  it("gives no GPU when the browser gives no adapter", async () => {
    installFakeGpu(null);

    expect(await startGpu()).toEqual({ status: "missing" });
  });

  it("gives no GPU, and logs the error, when the adapter request fails", async () => {
    const error = new Error("No GPU process.");
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    installFakeGpu(error);

    expect(await startGpu()).toEqual({ status: "missing" });
    expect(logError).toHaveBeenCalledWith("Could not start WebGPU.", error);
  });

  it("asks for a low-power adapter in compatibility mode, and a plain device", async () => {
    const device = new FakeDevice();
    const { adapterOptions, deviceArguments } = installFakeGpu(device);

    const started = startGpu();

    expect(gpuState()).toEqual({ status: "starting" });

    await started;

    expect(adapterOptions).toEqual([
      { featureLevel: "compatibility", powerPreference: "low-power" },
    ]);
    expect(deviceArguments).toEqual([[]]);
    expect(currentGpu().device).toBe(device);
    expect(currentGpu().format).toBe("bgra8unorm");
  });

  it("gives the same start to a second call", async () => {
    const { adapterOptions } = installFakeGpu(new FakeDevice());

    expect(startGpu()).toBe(startGpu());

    await startGpu();

    expect(adapterOptions).toHaveLength(1);
  });

  it("logs the errors that no error scope catches", async () => {
    const device = new FakeDevice();
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    installFakeGpu(device);
    await startGpu();

    device.dispatchEvent(
      Object.assign(new Event("uncapturederror"), {
        error: { message: "The buffer is too small." },
      }),
    );

    expect(logError).toHaveBeenCalledWith(
      "WebGPU error.",
      "The buffer is too small.",
    );
  });
});

describe("a lost device", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("gets a new adapter and device, with the next generation", async () => {
    const first = new FakeDevice();
    const second = new FakeDevice();
    const { adapterOptions } = installFakeGpu(first, second);

    await startGpu();

    const { generation } = currentGpu();

    first.lose();
    await settle();

    expect(currentGpu().device).toBe(second);
    expect(currentGpu().generation).toBe(generation + 1);
    expect(adapterOptions).toHaveLength(2);
    expect((await startGpu()).status).toBe("ready");
  });

  it("gives no GPU when the browser gives no new adapter", async () => {
    const device = new FakeDevice();

    installFakeGpu(device, null);
    await startGpu();

    device.lose();
    await settle();

    expect(gpuState()).toEqual({ status: "missing" });
  });

  it("gets no new device when it was destroyed", async () => {
    const device = new FakeDevice();
    const { adapterOptions } = installFakeGpu(device, new FakeDevice());

    await startGpu();

    device.destroy();
    await settle();

    expect(currentGpu().device).toBe(device);
    expect(adapterOptions).toHaveLength(1);
  });
});

describe("stopGpu", () => {
  it("destroys the device, and starts no new one", async () => {
    const device = new FakeDevice();
    const { adapterOptions } = installFakeGpu(device, new FakeDevice());

    await startGpu();
    stopGpu();
    await settle();

    expect(device.isDestroyed).toBe(true);
    expect(gpuState()).toEqual({ status: "off" });
    expect(adapterOptions).toHaveLength(1);
  });

  it("destroys the device of a start that was not done", async () => {
    const device = new FakeDevice();

    installFakeGpu(device);

    const started = startGpu();

    stopGpu();

    expect(await started).toEqual({ status: "off" });
    expect(device.isDestroyed).toBe(true);
  });

  it("lets a new start get a new device", async () => {
    const second = new FakeDevice();

    installFakeGpu(new FakeDevice(), second);
    await startGpu();
    stopGpu();
    await startGpu();

    expect(currentGpu().device).toBe(second);
  });
});
