import { createSignal } from "solid-js";

import type { IMapClock } from "../helpers/mapClock";

export const [farmClock, setFarmClock] = createSignal<IMapClock>();
