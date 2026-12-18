import { render, screen } from "@solidjs/testing-library";

import { stopGpu } from "../../gpu/gpuDevice";
import { loadImages } from "./loadImages";
import { StardewValleySeasonalPlanner } from "./StardewValleySeasonalPlanner";

vi.mock("./loadImages", () => ({
  loadImages: vi.fn(() => Promise.resolve([])),
}));
vi.mock("./loadPlans", () => ({
  loadPlans: vi.fn(() => Promise.resolve()),
}));
vi.mock("../../components/PlanView/PlanView", () => ({
  default: () => <div data-testid="planner" />,
}));

const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

// The device is lost when the test says so, and the browser gives no adapter
// after the first.
function installLosableGpu() {
  const { promise: lost, resolve } = Promise.withResolvers<GPUDeviceLostInfo>();
  const device = Object.assign(new EventTarget(), {
    destroy: () => undefined,
    lost,
  });
  let adapters = 1;

  Object.defineProperty(navigator, "gpu", {
    configurable: true,
    value: {
      getPreferredCanvasFormat: () => "bgra8unorm",
      requestAdapter: () => {
        adapters -= 1;

        return Promise.resolve(
          adapters < 0
            ? null
            : { requestDevice: () => Promise.resolve(device) },
        );
      },
    },
  });

  return () => {
    resolve({ message: "The GPU process stopped.", reason: "unknown" });
  };
}

afterEach(() => {
  stopGpu();
  Reflect.deleteProperty(navigator, "gpu");
  vi.restoreAllMocks();
});

describe("<StardewValleySeasonalPlanner />", () => {
  it("shows the no-WebGPU message in place of the planner", async () => {
    render(() => <StardewValleySeasonalPlanner />);

    expect(await screen.findByTestId("no-webgpu")).toBeTruthy();
    expect(screen.queryByTestId("planner")).toBeNull();
  });

  it("shows the no-WebGPU message, not the load error, when the images also fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(loadImages).mockRejectedValueOnce(new Error("Offline."));

    render(() => <StardewValleySeasonalPlanner />);

    expect(await screen.findByTestId("no-webgpu")).toBeTruthy();
  });

  it("shows the planner, and the message after a lost device gets no new adapter", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const loseDevice = installLosableGpu();

    render(() => <StardewValleySeasonalPlanner />);

    expect(await screen.findByTestId("planner")).toBeTruthy();
    expect(screen.queryByTestId("no-webgpu")).toBeNull();

    loseDevice();
    await settle();

    expect(screen.getByTestId("no-webgpu")).toBeTruthy();
    expect(screen.queryByTestId("planner")).toBeNull();
  });
});
