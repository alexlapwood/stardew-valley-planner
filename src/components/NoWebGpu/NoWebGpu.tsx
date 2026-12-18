import "./NoWebGpu.css";

import BigText from "../BigText/BigText";

const title = "This browser cannot draw the farm";
const body = "The planner needs WebGPU. Update your device's browser.";

// BigText draws its letters as sprites, so the label gives the text to screen
// readers.
export default function NoWebGpu() {
  return (
    <div class="NoWebGpu">
      <div
        aria-label={`${title}. ${body}`}
        class="NoWebGpu--panel sdv-panel-big"
        data-testid="no-webgpu"
        role="alert"
      >
        <div class="NoWebGpu--title">
          <span class="NoWebGpu--icon">🌾</span>
          <BigText>{title}</BigText>
        </div>
        <BigText>{body}</BigText>
      </div>
    </div>
  );
}
