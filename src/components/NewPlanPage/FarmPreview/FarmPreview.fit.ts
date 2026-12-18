import type { IFarmView } from "../../../gpu/farmRenderer";
import type { IDeviceSize, IPixelSize } from "../../../helpers/deviceSize";

// The part of the box that the farm fills with object-fit: contain, in whole
// device pixels. undefined when the box is too small for 1 pixel.
export function fitToBox(
  box: IPixelSize,
  view: IFarmView,
): IPixelSize | undefined {
  const scale = Math.min(box.width / view.width, box.height / view.height);
  const width = Math.round(view.width * scale);
  const height = Math.round(view.height * scale);

  return width > 0 && height > 0 ? { height, width } : undefined;
}

// The browser puts a box on whole CSS pixels of the transformed space around
// it, which are not whole device pixels, so a canvas that is a part of the box
// gets a size that is a little wrong, and the browser scales it again. The
// canvas is 1 CSS pixel for each of its pixels, and its own scale makes each
// of them 1 device pixel on screen.
export const fitStyle = (canvas: IPixelSize, box: IDeviceSize) => ({
  height: `${canvas.height}px`,
  transform: `translate(-50%, -50%) scale(${1 / box.scale})`,
  width: `${canvas.width}px`,
});
