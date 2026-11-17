import { createSignal } from "solid-js";

import type { TAlphaReader } from "../helpers/atlasAlpha";

const [reader, setReader] = createSignal<TAlphaReader>(() => undefined);

export const readAtlasAlpha: TAlphaReader = (atlas) => reader()(atlas);

export function setAtlasAlphaReader(newReader: TAlphaReader) {
  setReader(() => newReader);
}
